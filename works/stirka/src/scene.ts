// Ночная прачечная: зелёный кафель, старая машина, верёвка с носками, у которых нет пары.
import { type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { add, bay, box, curve, EYE, F3, fbm, hash, lathe, smoothLine, spline, TAU, type RGB, type Spot, type V3 } from './kit';
import { INK, M, T } from './skin';
import { R, ZC } from './sea';
export const TOP = 104, MW = 53, BACK = -46, WALL = -56;
const st = (Q: RGB[], v: number, x: number, y: number, k = 0.7) => Q[Math.max(0, Math.min(Q.length - 1, Math.floor(v + (bay(x, y) - 0.5) * k)))];
const round = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, r: number) => { const a = Math.max(x0 + r - x, x - x1 + r, 0), b = Math.max(z0 + r - z, z - z1 + r, 0); return Math.min(Math.max(x0 - x, x - x1, z0 - z, z - z1), 0) + Math.hypot(a, b) - (a || b ? r : 0); };
/** Место экрана и его цифр на панели. */
export const LED = { x0: 0, x1: 26, z0: 89.5, z1: 98.5 };
export function spot(x: number, y: number, r: V3): Spot {
  let best = 1e9, c: RGB = INK, on = true; const E = EYE, hit = (t: number, f: () => RGB | null, sh = true) => { if (t > 0 && t < best) { const q = f(); if (q) { best = t; c = q; on = sh; } } }, at = (t: number): V3 => [E[0] + r[0] * t, E[1] + r[1] * t, E[2] + r[2] * t];
  // перед машины
  { const t = -E[1] / r[1], [X, , Z] = at(t); hit(t, () => { const e = round(X, Z, -MW, MW, 3, TOP, 5); if (e > 0) return null; const d = Math.hypot(X, Z - ZC); if (d < R + 1.5) return null; if (e > -0.55) return T.mach[7];
      const lamp = 6.2 - Math.hypot(X + 26, Z - 92) * 0.034 + (fbm(X / 14, Z / 14) - 0.5) * 0.7; if (Z > 86.2 && Z < 87) return T.mach[1]; if (Z >= 85.4 && Z <= 86.2) return T.mach[7];
      if (Z > 87) { // панель
        const s = round(X, Z, LED.x0, LED.x1, LED.z0, LED.z1, 1.4); if (s < 0) return s > -0.7 ? T.mach[0] : T.sky[0]; if (s < 0.6) return T.mach[7]; const k = round(X, Z, -48, -19, 89, 99, 1.6); if (Math.abs(k) < 0.4) return T.mach[1]; if (k < 0) { if (round(X, Z, -40, -27, 91, 94, 1.4) < 0) return Z > 93 ? T.mach[0] : T.mach[2]; if (Math.hypot(X + 44, Z - 96) < 1.1) return T.sea[5]; return st(T.mach, lamp + 0.4, x, y); }
        for (const [bz, i] of [[98, 0], [94, 1], [90, 2]] as const) { const q = Math.hypot(X - 29.6, Z - bz); if (q < 1.6) return q > 1.1 ? T.mach[1] : [T.red[3], T.gold[3], T.sea[5]][i]; } { const q = Math.hypot(X - 41.5, Z - 94), a = Math.atan2(X - 41.5, Z - 94); if (q > 7.3 && q < 8.6 && Math.abs((a / TAU) * 12 - Math.round((a / TAU) * 12)) < 0.1) return a > 0.2 && a < 0.8 ? T.red[2] : T.mach[1]; } return st(T.mach, lamp - 1.1, x, y); }
      const sh = Math.hypot(X - 3.6, Z - ZC + 4) < R + 8.8 ? 1.5 : 0; // тень кольца
      if (Z < 12) { if (Z > 11.4) return T.mach[1]; if (X > 24 && X < 46 && Z > 5 && Z < 10) return Math.abs(X - 35) < 9.6 && Math.abs(Z - 7.5) < 2.1 ? st(T.mach, lamp - 1.4, x, y) : T.mach[1]; if (X < -18 && X > -46 && Z > 5.4 && Z < 9.6 && ((X + 100) % 3) < 1.1) return T.mach[0]; }
      { const w = X + 43, v = Z - 22, q = Math.hypot(w, v); if (q < 6) { if (q > 5.3) return T.sea[1]; const an = Math.abs(w) < 0.65 && v < 3 && v > -3.4, ring = Math.abs(Math.hypot(w, v - 3.4) - 1) < 0.45, bar = Math.abs(v - 1.4) < 0.5 && Math.abs(w) < 2, arc = Math.abs(Math.hypot(w, v + 0.2) - 3.3) < 0.6 && v < -0.8; return an || ring || bar || arc ? T.sea[1] : T.wht[4]; } } // наклейка с якорем
      if (Math.abs(X - 47) < 0.25 + 0.3 * hash(3, Math.floor(Z)) && Z > 14 && Z < 31 && hash(Math.floor(Z * 1.4), 2) > 0.3) return T.cat[2]; // потёк ржавчины
      return st(T.mach, lamp - Math.max(0, sh), x, y); }); }
  // крышка
  { const t = (TOP - E[2]) / r[2], p = at(t); if (r[2] < 0) hit(t, () => (Math.abs(p[0]) > MW || p[1] > 0 || p[1] < BACK ? null : p[1] > -1.2 ? T.mach[7] : st(T.mach, 5.6 + p[0] * -0.014 + p[1] * 0.02, x, y))); }
  // пол и стена
  { const t = -E[2] / r[2], p = at(t); if (r[2] < 0) hit(t, () => { if (p[1] < WALL) return null; const i = Math.floor((p[0] + 300) / 13), j = Math.floor((p[1] + 300) / 13), k = (i + j) & 1, under = Math.abs(p[0]) < MW - 1 && p[1] < -1; return under ? T.wall[0] : T.floor[k ? 2 + (hash(x >> 1, y) > 0.8 ? 1 : 0) : 0]; }); }
  { const t = (WALL - E[1]) / r[1], p = at(t); hit(t, () => { if (p[2] < 0) return null; const w = 15, h = 7.6, j = Math.floor(p[2] / h), X = p[0] / w + (j & 1) * 0.5 + 40, i = Math.floor(X), u = (X - i) * w, v = p[2] - j * h, q = hash(i, j), lamp = 3.9 - Math.hypot(p[0] + 30, (p[2] - 128) * 1.1) * 0.021; if (u < 0.7 || v < 0.7) return st(T.wall, lamp - 1.7, x, y, 0.4); if (v > h - 1 || u < 1.4) return st(T.wall, lamp + 1.1, x, y, 0.5); const gl = u > 3 && u < 6.5 && v > 3.6 && v < 5.6 && q > 0.45 && u - v < 1.2; return st(T.wall, lamp + (q - 0.5) * 1.3 + (gl ? 1.2 : 0), x, y, 0.8); }); }
  { const t = -E[1] / r[1], p = at(t); if (Math.hypot(p[0], p[2] - ZC) < R + 1.5) return [1000, T.sky[0], false]; }
  return [best, c, on];
}
const seg = [0b1110111, 0b0010010, 0b1011101, 0b1011011, 0b0111010, 0b1101011, 0b1101111, 0b1010010, 0b1111111, 0b1111011]; // a tl tr mid bl br bottom
/** Цифры на экране: семь палочек, как у настоящих. */
export function digits(px: Px, set: Uint8Array, to: (p: V3) => V3, text: string, dim = false): void { const A = to([LED.x0, 0, LED.z1]), B = to([LED.x1, 0, LED.z0]), W0 = W, w = 11, g = 6, n = [...text].reduce((a, c) => a + (c === '°' ? 9 : w + g), -g); let x = Math.round((A[0] + B[0]) / 2 - n / 2); const y = Math.round((A[1] + B[1]) / 2 - 10), dot = (X: number, Y: number, on: boolean) => { const i = Y * W0 + X; if (!set[i]) px.set(X, Y, on ? T.led[dim ? 1 : 2] : T.sky[0]); };
  for (let j = -5; j < 25; j++) for (let i = -36; i < 36; i++) dot(Math.round((A[0] + B[0]) / 2) + i, y + j, false);
  for (const c of text) { if (c === '°') { for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if ((a === 0 || a === 4 || b === 0 || b === 4) && !((a === 0 || a === 4) && (b === 0 || b === 4))) dot(x + a, y + b, true); x += 9; continue; } const s = c === '-' ? 0b0001000 : c === ' ' ? 0 : seg[+c], h = 10, L: [number, number, number, number, number][] = [[2, 0, w - 4, 2, 64], [0, 2, 2, h - 3, 32], [w - 2, 2, 2, h - 3, 16], [2, h - 1, w - 4, 2, 8], [0, h + 1, 2, h - 3, 4], [w - 2, h + 1, 2, h - 3, 2], [2, 2 * h - 2, w - 4, 2, 1]]; for (const on of [false, true]) for (const [a, b, l, m, bit] of L) if (!!(s & bit) === on) for (let q = 0; q < l; q++) for (let e = 0; e < m; e++) dot(x + a + q, y + b + e, on); x += w + g; } }
/** Носок-одиночка на верёвке. */
function lone(r: Rig, p: V3, s: number, a: number, A: typeof M.red, B: typeof M.red, k: number): void { const F = new F3(p, [Math.sin(a) * 0.3, 1, 0], [Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]), Q = [F.p(0, 0, 0), F.p(0, 0.3 * k, -7 * s), F.p(0.2, 1 * k, -12 * s), F.p(0.6, 5.4 * k, -14.6 * s)], n = 11; for (let i = 0; i < n; i++) r.cap(spline(Q, i / n), spline(Q, (i + 1) / n), 2.7 * s + (i === 7 ? 0.5 : 0), 2.7 * s, i === 0 || i >= n - 2 || (i & 1) === 1 ? A : B); r.tag = 'прищепка'; box(r, F, [-1, -0.8, -1.2], [3.2, 0.8, 4.4], M.wood); r.tag = 'носки'; }
export const props = (r: Rig): void => {
  r.skin = 6000; 
  r.tag = 'кольцо'; { const N = 84, g = (q: number, y: number, a: number): V3 => [Math.sin(a) * q, y, ZC + Math.cos(a) * q]; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU; r.cap(g(R + 4.8, 1, a), g(R + 4.8, 1, b), 3.6, 3.6, M.steel); r.cap(g(R + 0.7, -0.6, a), g(R + 0.7, -0.6, b), 1.5, 1.5, M.navy); } }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; r.ball([Math.sin(a) * (R + 5), 4.4, ZC + Math.cos(a) * (R + 5)], 0.9, M.navy); }
  r.tag = 'ручка'; r.cap([R + 6, 5.4, ZC + 6], [R + 6, 5.4, ZC - 6], 2.6, 2.6, M.red); r.tag = 'петля'; for (const z of [9, -9]) box(r, new F3([-R - 9, 1, ZC + z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [-2, -1, -3], [3, 2.4, 3], M.steel);
  r.tag = 'крутилка'; lathe(r, new F3([41.5, 0, 94], [1, 0, 0], [0, 0, 1], [0, 1, 0]), [[0, 6.6], [1.4, 6.6], [1.8, 5.6], [5, 5.2], [5.6, 4.4]], M.steel, { n: 26, m: 10, cap1: true }); r.cap([42.9, 5.8, 95.6], [44.5, 5.8, 97.4], 0.6, 0.6, M.red);
  // верёвка с одиночками
  r.tag = 'верёвка'; const L = (x: number): V3 => [x, WALL + 8, 143 + (x * x) / 900]; for (let i = 0; i < 14; i++) r.cap(L(-78 + i * 12), L(-66 + i * 12), 0.4, 0.4, M.wood); r.tag = 'носки'; ([[-66, 1, 0.05, M.red, M.gold, 1], [-47, 0.86, -0.06, M.grn, M.cream, -1], [38, 0.9, 0.05, M.navy, M.rib, 1], [56, 1.05, -0.04, M.gold, M.red, -1], [70, 0.8, 0.06, M.cream, M.blu, 1]] as const).forEach(([x, s, a, A, B, k]) => lone(r, add(L(x), [0, 1, -1]), s, a, A, B, k));
  // порошок стоит справа за котом, полотенце слева
  r.tag = 'пачка'; { const F = F3.yaw(1.25, [44, -30, TOP]); box(r, F, [-6, -9, 0], [6, 9, 25], M.blu); const q = (a: number, b: number) => F.p(6.1, a, b); r.poly([q(-9, 6), q(9, 6), q(9, 9), q(-9, 9)], M.red, 0.3); r.poly(Array.from({ length: 14 }, (_, i) => q(Math.cos((i / 14) * TAU) * 6.4, 16 + Math.sin((i / 14) * TAU) * 6)), M.wht, 0.4); r.poly([q(-5.6, 14), q(-3, 18), q(-1, 15), q(1.4, 19), q(3, 15), q(5.6, 17), q(5, 12.6), q(0, 10.6), q(-5, 12.6)], M.navy, 0.6); }
  r.tag = 'кольцо'; void curve; void smoothLine;
};
