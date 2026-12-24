// Плакат из учебника физики: жёлтая стена, плюс и минус, между ними бегут линии поля. Пол — миллиметровка с опилками.
import { H, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { curve, EYE, F3, hash, lathe, nz, P, pick, sat, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { M, T } from './skin';
export const ROUND = 4, WALL = -40, LAMP: V3 = [-41, -24, 27];
const YE = P('#f0a000 #ffc008 #ffd21c #ffe044'), LN = P('#f08410 #ffffff'), PA = P('#d8d0f8 #f0ecff #fffdf4 #ffffff'), GR = P('#d4f0fc #7cccf0'), RL = P('#0c8c84 #14b49c #30d8b0');
const PZ = 57, PX = 37, PR = 11.5;
/** Поле двух полюсов на стене: [номер линии с дробью, расстояние до линии, сколько пройдено вдоль]. */
function field(X: number, Z: number): [number, number] { const a = Math.atan2(Z - PZ, X + PX), b = Math.atan2(Z - PZ, X - PX), r1 = Math.hypot(X + PX, Z - PZ), r2 = Math.hypot(X - PX, Z - PZ), N = 22, q = ((((a - b) / TAU) * N) % 1 + 1) % 1, g = (2 * PX) / (r1 * r2), d = (Math.min(q, 1 - q) / N) * TAU / g; return [d, Math.log(r1 / r2) * 1.7]; }
export function spot(x: number, y: number, r: V3): Spot {
  if (r[2] < 0) { const t = -EYE[2] / r[2], p: V3 = [EYE[0] + r[0] * t, EYE[1] + r[1] * t, 0]; if (p[1] > WALL) { const m = (v: number, s: number) => { const q = (((v / s) % 1) + 1) % 1; return Math.min(q, 1 - q) * s; }, big = Math.min(m(p[0] + 4, 12), m(p[1], 12)), sm = Math.min(m(p[0] + 4, 2.4), m(p[1], 2.4)); if (big < 0.2) return [t, GR[1], true]; if (sm < 0.13 + Math.max(0, 14 - p[1]) * 0.003) return [t, GR[0], true]; return [t, nz(p[0] / 9, p[1] / 7) > 0.78 ? PA[1] : PA[2], true]; } }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t;
  if (Z < 6.5) { const k = (((X * 0.5) % 1) + 1) % 1, n = Math.floor(X * 0.5), h = n % 5 === 0 ? 3.6 : 2; if (Z > 5.9) return [t, RL[2], true]; if (Z > 5.9 - h && k < 0.2) return [t, PA[2], true]; return [t, Z < 0.9 ? RL[0] : RL[1], true]; }
  for (const s of [-1, 1]) { const u = X - s * PX, v = Z - PZ, d = Math.hypot(u, v); if (d < PR) { const R = s < 0 ? T.red : T.blu, on = (Math.abs(v) < 1.9 && Math.abs(u) < 6.6) || (s < 0 && Math.abs(u) < 1.9 && Math.abs(v) < 6.6); if (on) return [t, [255, 255, 255], false]; if (d > PR - 1.1) return [t, R[1], false]; const dots = Math.hypot((((u + v) / 2.2) % 1 + 1) % 1 - 0.5, (((u - v) / 2.2) % 1 + 1) % 1 - 0.5); return [t, dots < sat((u + v + 4) / 24) * 0.75 ? R[1] : R[2], false]; } if (d < PR + 1.3) return [t, PA[2], false]; }
  const [d] = field(X, Z); return [t, d < 0.42 ? LN[0] : pick(YE, 2.55 - Math.abs(X) / 70 + (Z - 40) / 140, x, y, 0.5), true];
}
let lines: Float32Array | null = null;
/** По кругу: белые штрихи бегут от плюса к минусу. */
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H);
  if (!lines) { lines = new Float32Array(W * H).fill(-99); for (let i = 0; i < W * H; i++) { const X = st.pos[i * 3] / 2, Y = st.pos[i * 3 + 1] / 2, Z = st.pos[i * 3 + 2] / 2; if (st.set[i] || Math.abs(Y - WALL) > 0.4 || Z < 7 || Math.hypot(Math.abs(X) - PX, Z - PZ) < PR + 1.6) continue; const [q, l] = field(X, Z); if (q < 0.5) lines[i] = l + 40; } }
  const c = 0xffffffff; for (let i = 0; i < W * H; i++) if (lines[i] > -90) { const q = lines[i] - t / ROUND * 4; if (q - Math.floor(q) < 0.34) d[i] = c; }
}
/** Катушка с лампочкой слева, батарейка справа. */
export const props = (r: Rig): void => {
  r.skin = 6000; r.tag = 'батарейка'; const B = new F3([42, -25, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  lathe(r, B, [[0, 8], [0.6, 8.6], [2, 8.6], [22, 8.6], [23.4, 8.6], [24.2, 7.6]], { ...M.pink, alt: (q) => (q[0] < 2.2 || q[0] > 23 ? T.gold : q[0] > 16.4 && q[0] < 17.6 ? T.wht : null) }, { n: 30, m: 40, cap1: true }); lathe(r, B, [[24, 3.2], [26, 3.2], [26.6, 2.4]], M.gold, { n: 16, m: 6, cap1: true }); { const z = (a: number, u: number): V3 => [42 + a, -25 + Math.sqrt(Math.max(0, 8.6 ** 2 - a * a)) + 0.4, u]; r.poly([z(1.6, 15), z(-3.4, 8.6), z(-0.4, 8.6)], M.yel, 0.4); r.poly([z(-1.8, 3.4), z(3.2, 9.8), z(0.2, 9.8)], M.yel, 0.4); }
  r.tag = 'катушка'; const C = new F3([LAMP[0], LAMP[1], 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]); lathe(r, C, [[0, 9.4], [1.6, 9.6], [2.2, 9]], M.mint, { n: 28, m: 6, cap1: true }); lathe(r, C, [[14, 9], [14.6, 9.6], [16.2, 9.4]], M.mint, { n: 28, m: 6, cap1: true, cap0: true }); for (let i = 0; i < 10; i++) for (let k = 0; k < 14; k++) { const g = (j: number): V3 => C.p(Math.sin((j / 14) * Math.PI - 0) * 7.6, Math.cos((j / 14) * Math.PI) * 7.6, 2.9 + i * 1.16 + (j / 14) * 0.4); r.cap(g(k), g(k + 1), 0.72, 0.72, M.cop); }
  lathe(r, C, [[16, 3.4], [18, 3.4], [21, 3.2]], { ...M.gold, alt: (q) => (Math.floor(q[0] * 1.2) & 1 ? T.cop : null) }, { n: 18, m: 12, cap1: true }); curve(r, smoothLine([[LAMP[0] + 7.4, LAMP[1] + 2, 13], [LAMP[0] + 11, LAMP[1] + 4, 17], [LAMP[0] + 7, LAMP[1] + 4, 21], [LAMP[0] + 3, LAMP[1] + 2, 18.6]], 12), 0.42, 0.42, M.red);
};
/** Лампочка: живёт отдельно, светится от магнита. */
export function lamp(r: Rig, g: number): void { r.skin = 6500; r.tag = 'лампа'; const C = F3.yaw(Math.PI / 2, [LAMP[0], LAMP[1], LAMP[2]]); r.ell(C, [0, 0, 0], [5.8, 5.8, 6.4], g > 0.25 ? M.lit : M.bulb); if (g <= 0.25) { curve(r, [[-2, -1], [-1.4, 2.4], [-0.5, 0.4], [0.5, 2.4], [1.4, 0.4], [2, -1]].map(([s, u]) => C.p(5.7, s, u)), 0.36, 0.36, M.cop); } else for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, l = 3 + 7 * sat(g) * (i & 1 ? 0.6 : 1); if (Math.sin(a) < -0.6) continue; r.cap(C.p(0, Math.cos(a) * 8.4, Math.sin(a) * 9), C.p(0, Math.cos(a) * (8.4 + l), Math.sin(a) * (9 + l)), 0.75, 0.4, M.lit); } }
