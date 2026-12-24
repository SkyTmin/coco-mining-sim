// Море в барабане. Вода считается по точкам: луч от стекла вглубь, пока не войдёт в волну. k — отжим: 0 море лежит, 1 размазано кольцом по стенкам.
import { type Px, W, H } from '../engine/all';
import { RAY } from '../engine/camera';
import { bay, EYE, fbm, hash, mix, nz, S, sat, TAU, type RGB, type V3 } from './kit';
import { INK, T } from './skin';
export const YG = -3, YB = -50, ZC = 45.5, R = 32, RR = 21.5, ROUND = 4;
export interface Sea { k: number; amp: number; rot: number; blur: number; lvl: number }
export const CALM: Sea = { k: 0, amp: 1, rot: 0, blur: 0, lvl: ZC - 9 };
const cusp = (u: number) => 1 - 2 * Math.abs(Math.sin(u / 2)); // острый гребень, пологая подошва
export const wave = (s: number, y: number, t: number, a: number): number => { const w = (t / ROUND) * TAU, q = s / RR; return a * (2.5 * cusp(q * 4 + y * 0.055 - w) + 1.2 * Math.sin(q * 6 - y * 0.12 + w * 2 + 1) + 0.55 * Math.sin(q * 11 + y * 0.3 - w * 3)); };
export const bowl = (q: Sea) => { const ra = RR / Math.max(0.008, q.k), hb = mix(q.lvl, ZC - RR, Math.min(1, q.k * 1.15)); return { ra, zs: hb + ra }; };
/** Точка на воде: s — вдоль волны, y — в глубину. Даёт место, «вверх» и «вправо». */
export function afloat(s: number, y: number, t: number, q: Sea, lift = 0): { p: V3; u: V3; s: V3 } { const { ra, zs } = bowl(q), h = wave(s, y, t, q.amp), d = 2.4, tilt = Math.atan2(wave(s + d, y, t, q.amp) - wave(s - d, y, t, q.amp), 2 * d) * 0.7, a = (s - Math.round(s / (TAU * RR)) * TAU * RR) / ra, l = ra - h - lift, c = a + tilt; return { p: [Math.sin(a) * l, y, zs - Math.cos(a) * l], u: [-Math.sin(c), 0, Math.cos(c)], s: [Math.cos(c), 0, Math.sin(c)] }; }
// точки кадра, где видно стекло
let hole: Int32Array | null = null; export const zGlass = new Float32Array(W * H), seaD = new Float32Array(W * H), seaC: Uint8Array = new Uint8Array(W * H * 3), front = new Uint8Array(W * H);
export function holes(set: Uint8Array): Int32Array { if (hole) return hole; const L: number[] = []; for (let i = 0; i < W * H; i++) { const t = (YG - EYE[1]) / RAY[i * 3 + 1], x = EYE[0] + RAY[i * 3] * t, z = EYE[2] + RAY[i * 3 + 2] * t; if (Math.hypot(x, z - ZC) < R + 1 && !set[i]) { L.push(i); zGlass[i] = t * S; } } return (hole = Int32Array.from(L)); }
const st = (Q: RGB[], v: number, x: number, y: number, k = 0.7) => Q[Math.max(0, Math.min(Q.length - 1, Math.floor(v + (bay(x, y) - 0.5) * k)))];
/** Небо — задняя стенка барабана: дырочки-звёзды, ступица-луна. */
function sky(x: number, z: number, X: number, Y: number, q: Sea, t: number): RGB {
  const dz = z - ZC, r = Math.hypot(x, dz), c = Math.cos(q.rot), s = Math.sin(q.rot), a = x * c + dz * s, b = dz * c - x * s;
  if (r < 9.5) { if (r > 8.8) return T.gold[2]; const cr = [[-3, 3, 2.4], [3.6, 1, 1.7], [-1, -4, 1.9], [4, 5.4, 1.1], [-5.8, -1.4, 1.1]].some(([p, w, e]) => Math.hypot(a - p, b - w) < e); return cr ? T.gold[2] : st(T.gold, 3.7 + (x * -0.05 + dz * 0.08), X, Y, 0.8); }
  const halo = sat(1 - (r - 9.5) / 13); if (q.blur > 0.25) { const k = Math.floor(r / 1.25), h = hash(k, 3), w = (Math.atan2(b, a) / TAU + 1 + h) % 1; if (h > 0.45 && w < 0.2 + 0.5 * q.blur) return h > 0.82 ? T.gold[3] : T.sea[6]; return st(T.sky, 1 + halo * 1.6, X, Y, 0.9); }
  const g = 4.7, j = Math.floor(b / (g * 0.866) + 0.5), i = Math.floor(a / g - (j & 1) * 0.5 + 0.5), p = a - (i + (j & 1) * 0.5) * g, w = b - j * g * 0.866, h = hash(i, j), e = Math.hypot(p, w);
  if (e < 0.5 + h * 0.5) { const tw = Math.sin((t / ROUND) * TAU * (h > 0.5 ? 1 : 2) + h * 40); return h > 0.8 ? (tw > -0.4 ? T.wht[4] : T.gold[4]) : h > 0.45 ? T.sea[tw > 0.3 ? 7 : 6] : T.sea[4]; }
  return st(T.sky, 1.25 + halo * 2 + (fbm(a / 9, b / 9) - 0.5) * 1.6, X, Y, 0.9); }
let key = '';
/** Посчитать море на момент t в запас: цвет, глубина, что видно сквозь стекло сбоку. */
export function swell(set: Uint8Array, t: number, q: Sea): void {
  const K = [t.toFixed(3), q.k, q.amp, q.rot, q.blur, q.lvl].join(); if (K === key) return; key = K; const { ra, zs } = bowl(q), w0 = (t / ROUND) * TAU, L = holes(set), over = (x: number, y: number, z: number) => { const d = Math.hypot(x, zs - z), s = Math.atan2(x, zs - z) * ra; return d - ra + wave(s, y, t, q.amp); };
  for (let n = 0; n < L.length; n++) { const i = L[n], X = i % W, Y = (i / W) | 0, rx = RAY[i * 3], ry = RAY[i * 3 + 1], rz = RAY[i * 3 + 2], at = (tt: number): V3 => [EYE[0] + rx * tt, EYE[1] + ry * tt, EYE[2] + rz * tt]; let t0 = zGlass[i] / S, p = at(t0), v = over(p[0], p[1], p[2]), c: RGB; front[i] = 0;
    if (v > 0) { // вода прижата к стеклу
      front[i] = 1; seaD[i] = zGlass[i]; const s = Math.atan2(p[0], zs - p[2]) * ra, sun = Math.sin(s * 0.33 + v * 0.42 + Math.sin(v * 0.25 + w0) * 1.2) * 0.55 + Math.sin(s * 0.17 - v * 0.2 - w0) * 0.5; c = v < 0.75 ? T.wht[4] : v < 1.5 ? T.sea[7] : v < 2.6 ? T.sea[5] : st(T.sea, 4.5 - v * 0.105 + sun * 0.8, X, Y, 0.9);
      for (let b = 0; b < 3; b++) { const col = Math.floor(s / 5 + b * 7), h = hash(col, b), u = ((t / ROUND) * (h > 0.5 ? 1 : 2) + h) % 1, by = 26 * (1 - u), bx = (col - b * 7 + 0.5) * 5 + Math.sin(u * 14 + h * 9) * 1.1, e = Math.hypot(s - bx, v - by), rr = 0.7 + h * 0.8; if (h > 0.35 && e < rr) c = e > rr - 0.5 ? T.sea[7] : T.sea[5]; } }
    else { const t1 = (YB - EYE[1]) / ry, N = 15; let a = t0, b = -1; for (let j = 1; j <= N; j++) { const tt = t0 + ((t1 - t0) * j) / N; p = at(tt); if (over(p[0], p[1], p[2]) > 0) { b = tt; break; } if (Math.hypot(p[0], p[2] - ZC) > R + 3) { a = tt; break; } a = tt; }
      if (b < 0) { p = at(a); seaD[i] = 1e6; if (Math.hypot(p[0], p[2] - ZC) > R + 1.5) { const th = Math.atan2(p[0], p[2] - ZC) + q.rot, d = -p[1] / 4.6, e = Math.hypot(d - Math.round(d), (th / TAU) * 46 - Math.round((th / TAU) * 46)); c = e < 0.22 && q.blur < 0.3 ? T.sea[5] : T.sky[1]; } else { p = at(t1); c = sky(p[0], p[2], X, Y, q, t); } }
      else { for (let j = 0; j < 5; j++) { const m = (a + b) / 2; p = at(m); if (over(p[0], p[1], p[2]) > 0) b = m; else a = m; } p = at(b); seaD[i] = b * S; const s = Math.atan2(p[0], zs - p[2]) * ra, y = p[1], h = wave(s, y, t, 1), gx = wave(s + 0.7, y, t, 1) - wave(s - 0.7, y, t, 1), gy = wave(s, y + 0.8, t, 1) - wave(s, y - 0.8, t, 1), far = (YG - y) / (YG - YB), f = nz(s * 0.55 + 40, y * 0.35) * 0.6 + nz(s * 1.7, y * 0.9 + 9) * 0.4, moon = q.k < 0.2 && Math.abs(p[0]) < 5 + far * 3 && far > 0.25 && Math.sin(y * 1.9 + s * 0.6 + w0 * 2) > 0.35;
        c = q.amp > 0.4 && h > 2.75 + f * 1.4 ? T.sea[8] : h > 2.1 + f * 1.5 ? T.sea[7] : moon ? T.gold[4] : st(T.sea, 3.5 + gx * -0.85 + gy * -0.75 + h * 0.24 - far * 1.1, X, Y, 0.7); } }
    seaC[i * 3] = c[0]; seaC[i * 3 + 1] = c[1]; seaC[i * 3 + 2] = c[2]; }
}
export function pour(px: Px, set: Uint8Array): void { const d = px.data, L = holes(set); for (let n = 0; n < L.length; n++) { const i = L[n]; d[i * 4] = seaC[i * 3]; d[i * 4 + 1] = seaC[i * 3 + 1]; d[i * 4 + 2] = seaC[i * 3 + 2]; } }
/** После героев: что под водой — под водой. Кот снаружи, его не трогаем. */
export function drown(px: Px, set: Uint8Array): void { const d = px.data, L = holes(set); for (let n = 0; n < L.length; n++) { const i = L[n], z = px.z[i]; if (!px.obj[i] || z < zGlass[i] || z < seaD[i]) continue; const X = i % W, Y = (i / W) | 0, o = i * 4, deep = (z - seaD[i]) / S; if (front[i]) { const l = (d[o] * 0.3 + d[o + 1] * 0.55 + d[o + 2] * 0.15) / 255, k = sat(1.05 - deep / 46), c = T.sea[Math.max(0, Math.min(7, Math.floor(0.8 + l * 5.6 * k + (bay(X, Y) - 0.5) * 0.8)))]; if (bay(X, Y) < k + 0.15) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; continue; } } else if (deep < 1.6 && bay(X, Y) > 0.3 + deep * 0.4) continue; d[o] = seaC[i * 3]; d[o + 1] = seaC[i * 3 + 1]; d[o + 2] = seaC[i * 3 + 2]; px.obj[i] = 0; } }
void INK;
