// Стол у стены: изумрудные обои, свет одной свечи кольцами, на столе то, из чего сделали птичку.
import { type Px, W, H } from '../engine/all';
import type { Rig } from '../engine/rig';
import { add, bay, curve, EYE, F3, fbm, hash, lathe, mix, nz, sat, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { INK, M, T } from './skin';
export const ROUND = 4, WALL = -46, FRONT = 37, CAN: V3 = [-33, 10, 0], WICK = 20.5, POST: V3 = [11, -7, 0], TOP = 26;
const HOT = [-9, 31];
const step = (T: RGB[], v: number, x: number, y: number, k: number) => T[Math.max(0, Math.min(T.length - 1, Math.floor(v + (bay(x, y) - 0.5) * k)))];
/** Узор обоев: решётка из плавных ромбов, внутри птица-лист. +1 светлее, −1 темнее. */
function damask(X: number, Z: number): number {
  const w = 21, h = 30, r = Math.floor(Z / h), u0 = X / w + (r & 1 ? 0.5 : 0), u = (u0 - Math.floor(u0) - 0.5) * w, v = (Z / h - r - 0.5) * h, e = 5.2 + 5.2 * Math.cos((v / h) * TAU);
  if (Math.abs(Math.abs(u) - e) < 0.42) return 1; if (Math.abs(Math.abs(u) - e + 1.5) < 0.22) return 1;
  const a = Math.atan2(v, u), d = Math.hypot(u, v), p = 3 + 2.7 * Math.abs(Math.cos(a * 2.5 + 0.785)) ** 0.7; if (d < 1.1) return -1; if (d < p) return Math.abs(Math.sin(a * 2.5 + 0.785)) < 0.14 && d > 1.6 ? -1 : 1; if (d > p + 1 && d < p + 1.5 && Math.abs(v) < 5) return 1;
  const l = Math.hypot(u, Math.abs(v) - 8.4); if (l < 1.3 - Math.abs(u) * 0.2) return 1; return 0; }
/** Сколько света в точке стены, ступенями 0…9. */
export const glow = (X: number, Z: number) => { const a = Math.atan2(Z - HOT[1], X - HOT[0]), d = Math.hypot((X - HOT[0]) * 0.94, (Z - HOT[1]) * 1.06) * (1 + 0.035 * Math.sin(a * 9 + 1) + 0.03 * Math.sin(a * 5)); return 9.7 - d / 9.6; };
export function spot(x: number, y: number, r: V3): Spot {
  if (r[2] < 0) { const t = -EYE[2] / r[2], X = EYE[0] + r[0] * t, Y = EYE[1] + r[1] * t; if (Y > WALL && Y < FRONT) {
    const d = Math.hypot(X - CAN[0], (Y - CAN[1]) * 1.15), lv = 7.6 - d / 12.5 + 1.2 * Math.max(0, 1 - Math.hypot(X - HOT[0], Y - WALL) / 40), k = Math.floor((Y + 100) / 13.4), v = (Y + 100) / 13.4 - k;
    { const c = Math.cos(-0.22), s = Math.sin(-0.22), u = (X - 47) * c + (Y + 20) * s, w = -(X - 47) * s + (Y + 20) * c; if (Math.abs(u) < 15 && Math.abs(w) < 13) { if (cut(u + 1, w)) { if (cut(u + 1, w - 0.9)) return [t, step(T.table, lv - 0.6, x, y, 0.6), true]; return [t, T.redd[0], true]; } const e = 15 - Math.abs(u) < 0.5 || 13 - Math.abs(w) < 0.6; return [t, e ? T.red[4] : Math.abs(((u + w * 0.0) / 7.5) % 1) < 0.05 ? T.red[1] : step(T.red, 1.35 + lv * 0.24, x, y, 0.4), true]; } if (Math.abs(u - 0.8) < 15 && Math.abs(w - 1) < 13) return [t, T.table[0], true]; }
    if (v < 0.05) return [t, step(T.table, lv - 2.4, x, y, 0.4), true]; const g = Math.sin(Y * 3.1 + 4 * nz(X * 0.045 + k * 7, v * 2.6)), kn = Math.hypot((X - (hash(k, 2) - 0.5) * 110) * 0.42, (v - 0.5) * 13.4); return [t, step(T.table, lv + (kn < 3.4 ? (Math.floor(kn * 1.3) & 1 ? -1 : 0.3) : g > 0.8 ? -0.95 : g < -0.86 ? 0.55 : 0) + (hash(k, 5) - 0.5) * 0.5, x, y, 0.55), true]; }
    if (Y >= FRONT) { const t2 = (FRONT - EYE[1]) / r[1], Z = EYE[2] + r[2] * t2, X2 = EYE[0] + r[0] * t2; const q = Math.sin(Z * 2.6 + 3 * nz(X2 * 0.05, Z * 0.3)); return [t2, Z > -1.3 ? T.table[5] : Z > -2 ? T.table[2] : step(T.table, 2.2 - Math.abs(X2 + 20) / 60 + (q > 0.7 ? -1 : 0) + Z * 0.05, x, y, 0.5), false]; } }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t, L = glow(X, Z); if (Z < 0.8) return [t, T.wall[0], false];
  return [t, step(T.wall, L + damask(X, Z) * 0.8 + (fbm(X / 7, Z / 7) - 0.5) * 0.8, x, y, 0.62), false];
}
/** Дырка в красном листе — из неё и вырезали птичку. */
const HOLE: [number, number][] = [[-11, -1], [-7.4, -4.4], [-4, -2], [0, -7.4], [6.6, -8], [4.4, -3], [11, -3.4], [12, 1.6], [5, 1.4], [0.6, 5], [-4.4, 4], [-7, 0.2]];
const cut = (x: number, y: number) => { let c = false; for (let i = 0, j = HOLE.length - 1; i < HOLE.length; j = i++) { const a = HOLE[i], b = HOLE[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/** По кругу: пылинки плывут в свете свечи. */
export function live(px: Px, t: number, st: Still): void { const u = t / ROUND; for (let i = 0; i < 22; i++) { const q = (u + hash(i, 4)) % 1, x = Math.round((0.12 + hash(i, 1) * 0.6) * W + Math.sin((q + hash(i, 6)) * TAU) * 9), y = Math.round((0.2 + hash(i, 2) * 0.5) * H - q * 16 + 8), o = y * W + x; if (q < 0.12 || q > 0.88 || st.set[o]) continue; px.set(x, y, T.wall[9]); if (i % 3 === 0) px.set(x + 1, y, T.wall[9]); } }
export const flat = (o: V3) => new F3(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]);
export const props = (r: Rig): void => {
  // свеча в латунном блюдце с ушком
  r.skin = 6000; r.tag = 'свеча'; const C = flat(CAN); lathe(r, C, [[0, 9], [0.5, 10.4], [2.2, 12.2], [2.7, 12], [1.3, 9.6], [1.2, 5]], M.brass, { n: 34, m: 14, cap1: true }); lathe(r, C, [[1, 4.6], [2, 5], [4.6, 4.4], [6.4, 5.4], [7, 5.2]], M.brass, { n: 24, m: 10, cap1: true });
  { const Q: V3[] = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [CAN[0] - 15 + Math.cos(a) * 3.8, CAN[1] + 2, 4.2 + Math.sin(a) * 3.4]; }); curve(r, Q, 0.85, 0.85, M.brass); }
  lathe(r, C, [[6.4, 3.6], [16.6, 3.5], [17.6, 3.7], [17.9, 3.1], [17.1, 1]], M.wax, { n: 22, m: 14, cap1: true }); for (const [a, l, w] of [[1.1, 7, 0.95], [1.9, 4.4, 0.8], [2.6, 8.6, 1], [0.3, 5.4, 0.85], [3.6, 6, 0.9]]) { const p = (z: number, k = 0): V3 => [CAN[0] + Math.cos(a) * (3.5 + k), CAN[1] + Math.sin(a) * (3.5 + k), z]; r.cap(p(17.6), p(17.8 - l, 0.25), w * 0.7, w, M.wax); r.ball(p(17.5 - l, 0.35), w * 1.2, M.wax); }
  // катушка — подставка птички
  r.tag = 'катушка'; const S = flat(POST); lathe(r, S, [[0, 7.6], [0.5, 8], [2.2, 8], [2.8, 6.4]], M.pale, { n: 30, m: 8, cap1: true }); lathe(r, S, [[11.2, 6.4], [11.8, 8], [13.4, 8], [13.9, 7.6]], M.pale, { n: 30, m: 8, cap1: true }); r.cap([POST[0], POST[1], 13.9], [POST[0], POST[1], 14.3], 1.4, 1.2, M.ink); for (let i = 0; i < 10; i++) for (let k = 0; k < 16; k++) { const g = (j: number): V3 => S.p(Math.sin((j / 16) * Math.PI) * 6.2, Math.cos((j / 16) * Math.PI) * 6.2, 3.2 + i * 0.86 + (j / 16) * 0.5); r.cap(g(k), g(k + 1), 0.6, 0.6, i % 3 === 1 ? M.redd : M.thread); }
  r.tag = 'нитка'; curve(r, smoothLine([add(POST, [6.2, 0.6, 4]), add(POST, [8.8, 6, 0.6]), [15, 9, 0.35], [24, 15, 0.35], [19, 24, 0.35], [8, 21, 0.35], [2, 25, 0.35], [-6, 24, 0.35]], 60), 0.42, 0.36, M.red);
  // ножницы раскрыты на столе
  r.tag = 'ножницы'; { const O: V3 = [40, 14, 0.9]; for (const [a, z] of [[2.62, 0], [3.42, 0.7]] as [number, number][]) { const d: V3 = [Math.cos(a), Math.sin(a) * -1, 0], n: V3 = [-d[1], d[0], 0], s = z ? 1 : -1, p = (l: number, w: number): V3 => [O[0] + d[0] * l + n[0] * w, O[1] + d[1] * l + n[1] * w, O[2] + z]; r.poly([p(-3, -1.5 * s), p(0, -1.9 * s), p(12, -1.3 * s), p(21, 0.5 * s), p(-1, 1.3 * s)], M.steel, 0.2); r.poly([p(0, -1.9 * s), p(12, -1.3 * s), p(21, 0.5 * s), p(12, -0.5 * s), p(0, -0.7 * s)], M.wht, 0.5); const Q: V3[] = Array.from({ length: 15 }, (_, i) => { const b = (i / 14) * TAU; return add(p(-10.6 + Math.cos(b) * 4.4, -2.7 * s + Math.sin(b) * 3.1), [0, 0, 0.6]); }); curve(r, [p(-2, -0.4 * s), p(-6.6, -1.8 * s)], 1.4, 1.2, M.brass); curve(r, Q, 1.05, 1.05, M.brass); } r.ball(add(O, [0, 0, 1.4]), 1.1, M.gold); }
  // коробок и две спички, одна горелая
  r.tag = 'коробок'; { const F = F3.yaw(0.32, [-56, -23, 0]), q = (a: number, b: number, c: number): V3 => F.p(a, b, c), g = (P: V3[], m: typeof M.box, b = 0) => r.poly(P, m, b); g([q(-9, 5.6, 0), q(9, 5.6, 0), q(9, 5.6, 5.4), q(-9, 5.6, 5.4)], M.redd); g([q(-9, -5.6, 5.4), q(9, -5.6, 5.4), q(9, 5.6, 5.4), q(-9, 5.6, 5.4)], M.box); g([q(9, 5.6, 0), q(9, -5.6, 0), q(9, -5.6, 5.4), q(9, 5.6, 5.4)], M.pale); g([q(-6.8, -3.8, 5.45), q(6.8, -3.8, 5.45), q(6.8, 3.8, 5.45), q(-6.8, 3.8, 5.45)], M.paper, 0.3); g([q(-1, -3, 5.5), q(3.4, 0, 5.5), q(-1, 3, 5.5), q(-4.6, 0, 5.5)], M.red, 0.5); g([q(9, 4.8, 0.6), q(13, 4.8, 0.6), q(13, 4.8, 4.8), q(9, 4.8, 4.8)], M.pale); g([q(9, -4.8, 4.8), q(13, -4.8, 4.8), q(13, 4.8, 4.8), q(9, 4.8, 4.8)], M.wood); for (let i = 0; i < 5; i++) { r.cap(q(8.6, -3.6 + i * 1.7, 4.9), q(12, -3.6 + i * 1.7, 5), 0.42, 0.42, M.pale); r.ball(q(12.4, -3.6 + i * 1.7, 5), 0.78, M.tip); } }
  // обрезки
  r.tag = 'обрезок'; for (const [x, y, a, l] of [[26, 4, 0.5, 4], [31, 27, 2, 3.4], [-8, 5, 1.1, 3], [56, 6, 0.1, 3.6], [20, -22, 2.6, 3]]) { const c = Math.cos(a) * l, s = Math.sin(a) * l; r.poly([[x - c, y - s, 0.3], [x + s * 0.5, y - c * 0.5, 1.5], [x + c, y + s, 0.4], [x - s * 0.4, y + c * 0.4, 0.2]], M.red, 0.3, undefined, M.redd); }
};
/** Горелая спичка: лежит на столе, пока дракон её не утащит. a — поворот, b — наклон вверх. */
export const LIE: V3 = [-13, 21, 0.5], LIEA = 0.24;
export function match(r: Rig, p: V3, a: number, b: number): void { r.tag = 'спичка'; const d: V3 = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; r.cap(p, add(p, d, 9), 0.45, 0.45, M.pale); r.cap(add(p, d, 9), add(p, d, 12), 0.5, 0.62, M.ink); }
/** Пламя: k — рост, g — наклон порывом (−1 от дракона … 1), y — тлеет один фитиль. */
export function flame(r: Rig, t: number, k: number, g: number): void {
  r.tag = 'пламя'; const b: V3 = [CAN[0], CAN[1], 17.4], u = t / ROUND * TAU; r.cap(b, [b[0] + 0.3, b[1], 19.4], 0.42, 0.36, M.ink); if (k < 0.06) { r.ball([b[0] + 0.3, b[1], 19.6], 0.5, { ...M.flame, T: [T.tip[3], T.tip[3], T.tip[3], T.tip[3]] }); return; }
  const w = 0.5 * Math.sin(u * 5) + 0.35 * Math.sin(u * 9 + 1), h = (9.6 + 0.8 * Math.sin(u * 7)) * k, x = (z: number) => (w * 0.5 + g * 9) * Math.max(0, z / 9.6) ** 1.7, lay = (c: RGB, q: number, up: number, z0: number, f: number) => { const m = { T: [c, c, c, c], glow: 1, soft: true }; let p: V3 | null = null, pr = 0; for (let i = 0; i <= 9; i++) { const e = i / 9, z = z0 + e * h * up, R = q * Math.sin(Math.PI * Math.min(1, (e * 0.86 + 0.14) ** 0.72)) * (1 - e * 0.25) * Math.sqrt(Math.min(1.15, k)), n: V3 = [b[0] + 0.3 + x(z), b[1] + f, 18.4 + z * (1 - Math.abs(g) * 0.42)]; if (p) r.cap(p, n, Math.max(0.12, pr), Math.max(0.12, R), m); p = n; pr = R; } };
  lay(T.flame[0], 2.7, 1.12, -0.4, 0); lay(T.flame[2], 2.0, 0.86, -0.1, 1.4); lay(T.flame[4], 1.15, 0.52, 0.3, 2.6); }
void mix; void sat; void INK;
