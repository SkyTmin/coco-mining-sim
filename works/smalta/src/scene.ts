// Остановка: бетонная складчатая крыша, стена с мозаикой, скамейка, дорога и степь под закатом.
import { type Px, W, H } from '../engine/all';
import type { Rig } from '../engine/rig';
import { add, bay, box, curve, EYE, F3, fbm, hash, lathe, mix, nz, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { INK, M, T } from './skin';
import { HOLE, HEADW } from './bird';
import { BENCH, CELL, COLS, HALF, HOME, KERB, ROUND, ROWS, WALL, Z0 } from './place';
const st = (R: RGB[], v: number, x: number, y: number, k = 0.7) => R[Math.max(0, Math.min(R.length - 1, Math.floor(v + (bay(x, y) - 0.5) * k)))];
const RY = 12, EDGE = 52, fold = (x: number) => 69 + 7 * Math.abs(((((x / 26 + 0.5) % 2) + 2) % 2) - 1); // низ складки крыши
/** Плитка мозаики в клетке: краска и ступень. */
function tile(i: number, j: number): [RGB[], number] {
  const h = hash(i, j * 3 + 1), b = Math.min(i, j, COLS - 1 - i, ROWS - 1 - j); if (b === 0) return [T.gold, 1 + h * 2]; if (b === 1) return (i + j) & 1 ? [T.wht, 1.4 + h * 2] : [T.red, 1 + h * 2]; if (b === 2) return [T.gold, 0.6 + h * 1.6];
  const x = (i - COLS / 2 + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL, dx = x - HOME[0] - 2, dz = z - HOME[2] - 2, a = Math.atan2(dz, dx), d = Math.hypot(dx, dz * 1.2);
  // колосья в нижних углах, звёзды сверху, волны внизу
  for (const s of [-1, 1]) { const u = x - s * 31, v = z - 20; if (v > -3 && v < 17) { const c = Math.sin(v * 0.12) * 3 * -s; if (Math.abs(u - c) < 0.9) return [T.gold, 1.2 + h * 2]; if (v > 3 && Math.abs(Math.abs(u - c) - 2.4) < 1 && (Math.floor(v / 1.75) & 1) === 0) return [T.gold, 2 + h * 2]; if (v > 3 && Math.abs(Math.abs(u - c) - 3.6) < 0.7 && (Math.floor(v / 1.75) & 1) === 1) return [T.amb, 2 + h * 2]; } }
  if (z < 21 && Math.sin(x * 0.42 + (z - 14) * 0.2) > (z - 17) * 0.5) return [T.lap, 5 + h]; const star = [[-30, 55], [28, 56], [33, 41], [-36, 44], [-22, 60], [16, 60]].some(([p, q]) => Math.abs(x - p) + Math.abs(z - q) < 2.6); if (star) return [T.wht, 2 + h * 2];
  const ray = Math.cos(a * 11) > 0 ? 1 : 0; return [T.lap, (d < 25 ? 4.4 : 3) + ray * 1.05 - d * 0.018 + (h - 0.5) * 1.5]; }
const con = (u: number, v: number, l: number, x: number, y: number) => { const g = fbm(u / 5, v / 5), p = hash(Math.floor(u * 1.7), Math.floor(v * 1.7)); return st(T.con, l + (g - 0.5) * 1.5 - (p > 0.965 ? 1.4 : 0), x, y, 0.6); };
export function spot(x: number, y: number, r: V3): Spot {
  let best = 1e9, c: RGB = INK, on = true; const E = EYE, hit = (t: number, f: () => RGB | null, sh = true) => { if (t > 0 && t < best) { const q = f(); if (q) { best = t; c = q; on = sh; } } }, at = (t: number): V3 => [E[0] + r[0] * t, E[1] + r[1] * t, E[2] + r[2] * t];
  // передняя кромка крыши и её верх
  { const t = (RY - E[1]) / r[1], p = at(t), z = fold(p[0]); hit(t, () => { if (Math.abs(p[0]) > EDGE || p[2] < z || p[2] > z + 6) return null; const v = p[2] - z; return v > 5.2 ? T.con[6] : v < 0.7 ? T.con[1] : con(p[0], p[2] * 2, 4.6 - (Math.floor((p[0] / 26 + 0.5) % 2) ? 0.7 : 0) - (Math.abs((((p[0] % 13) + 13) % 13) - 6.5) < 0.22 ? 1.4 : 0), x, y); }, false); }
  // дальше видно только то, что под крышей
  const tr = (RY - E[1]) / r[1], pr = at(tr), under = Math.abs(pr[0]) > EDGE || pr[2] < fold(pr[0]);
  // стена
  { const t = (WALL - E[1]) / r[1], p = at(t); hit(t, () => { if (!under || Math.abs(p[0]) > HALF + 3 || p[2] < 0 || p[2] > 96) return null; const shade = p[2] + 17 > fold(p[0] - 28) - 2 ? 1 : 0, i = Math.floor(p[0] / CELL + COLS / 2), j = Math.floor((p[2] - Z0) / CELL); if (i < 0 || j < 0 || i >= COLS || j >= ROWS) return con(p[0], p[2], 4.2 - shade * 2.1 - (p[2] < BENCH ? 1.6 : 0), x, y); const u = (p[0] / CELL + COLS / 2 - i) * 6.2, v = ((p[2] - Z0) / CELL - j) * 6.2; if (HOLE.has(`${i},${j}`)) return u < 1 || v < 1 ? st(T.con, 2.2 - shade, x, y, 0.3) : con(p[0] * 1.6, p[2] * 1.6, 3.7 - shade * 1.6 + (hash(i, j) - 0.5), x, y); if (u < 0.9 || v < 0.9) return shade ? T.lap[0] : T.con[0]; const [R, l] = tile(i, j), gl = hash(i + 5, j + 9) > 0.93 && u + v < 5.4 && !shade; return gl ? T.wht[4] : R[Math.max(0, Math.min(R.length - 1, Math.floor(l - shade * 1.5 + (u + (6 - v) < 4 ? 0 : 0) - (u > 5.2 || v < 1.8 ? 0.55 : 0))))]; }); }
  // боковые щёки
  for (const s of [-1, 1]) { const X = s * (HALF + 3), t = (X - E[0]) / r[0], p = at(t); hit(t, () => (!under || p[1] < WALL || p[1] > -2 || p[2] < 0 || p[2] > 96 ? null : con(p[1], p[2], s > 0 ? 4.4 : 1.9, x, y))); const t2 = (-2 - E[1]) / r[1], q = at(t2); hit(t2, () => (q[0] * s < HALF + 3 || q[0] * s > HALF + 9 || !under || q[2] < 0 || q[2] > 90 ? null : con(q[0], q[2], q[2] > fold(q[0]) - 8 ? 2.4 : 4.7, x, y))); }
  // скамейка
  { const t = (BENCH - E[2]) / r[2], p = at(t); hit(t, () => (Math.abs(p[0]) > 40 || p[1] < WALL || p[1] > -11 ? null : con(p[0], p[1], 5.2, x, y))); const t2 = (-11 - E[1]) / r[1], q = at(t2); hit(t2, () => (Math.abs(q[0]) > 40 || q[2] > BENCH || q[2] < 7.6 ? null : q[2] > 10.5 ? T.con[6] : con(q[0], q[2] * 2, 3.9, x, y))); const t3 = (-13 - E[1]) / r[1], w = at(t3); hit(t3, () => (Math.abs(Math.abs(w[0]) - 29) > 4 - w[2] * 0.12 || w[2] > 7.6 || w[2] < 0 ? null : con(w[0], w[2], 3.3, x, y))); }
  // пол, бордюр, дорога
  if (r[2] < 0) { const t = -E[2] / r[2], p = at(t); hit(t, () => { if (p[1] > KERB) return null; if (Math.abs(p[0]) < 58 && p[1] > WALL - 6) { const u = (p[0] + 300) / 15, v = (p[1] + 300) / 13.5; if (u % 1 < 0.035 || v % 1 < 0.03) return st(T.con, 1.4, x, y, 0.4); return p[1] > KERB - 1.3 ? T.con[6] : con(p[0], p[1], 4 + (hash(Math.floor(u), Math.floor(v)) - 0.5) * 0.9 - (p[1] < -13 && Math.abs(p[0]) < 40 ? 1.8 : 0), x, y); } const d = Math.min(1, (KERB - p[1]) / 600), g = nz(p[0] * 0.5, p[1] * 0.06) + 0.5 * nz(p[0] * 0.05, p[1] * 0.02); return st(T.step, 1.6 + g * 1.7 + d * 1.6, x, y, 0.9); }, true); const t2 = (-2.6 - E[2]) / r[2], q = at(t2); hit(t2, () => { if (q[1] < KERB) return null; if (Math.abs(q[1] - 58) < 1.5 && (((q[0] + 9) % 44) + 44) % 44 < 25) return st(T.con, 5.2 - fbm(q[0], q[1]) * 1.2, x, y, 0.6); return st(T.road, 2.35 + fbm(q[0] / 3, q[1] / 3) * 1.3 - (q[1] < 28 ? 0.9 : 0) + (hash(x, y) > 0.94 ? 0.8 : 0), x, y, 0.7); }); const t3 = (KERB - E[1]) / r[1], w = at(t3); hit(t3, () => (w[2] > 0 || w[2] < -2.6 ? null : con(w[0], w[2] * 2, 3.2 - (Math.abs((((w[0] % 16) + 16) % 16) - 8) < 0.2 ? 1.6 : 0), x, y))); }
  if (best < 1e8) return [best, c, on];
  return [2000, sky(x, y, r), false];
}
const SUN: [number, number] = [-0.236, 0.024];
function sky(x: number, y: number, r: V3): RGB { const a = r[0] / -r[1], e = r[2] / Math.hypot(r[0], r[1]); const d = Math.hypot(a - SUN[0], (e - SUN[1])); 
  { const h = 0.012 + 0.006 * nz(a * 9, 2) + 0.004 * nz(a * 40, 5); if (e < h) return st(T.step, 1.8 + (e / h) * 0.6, x, y, 0.6); for (const [p, s] of [[-0.205, 1], [-0.187, 0.8], [0.196, 0.9], [0.209, 1.15], [0.222, 0.85]]) { const v = (e - h) / (0.062 * s), w = 0.0056 * s * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.14)) * (0.85 + 0.3 * nz(v * 14, p * 90)); if (v > 0 && v < 1 && Math.abs(a - p) < w) return a - p < -w * 0.2 ? T.step[2] : T.step[0]; } }
  if (d < 0.031) return T.sun[d < 0.026 ? 1 : 0]; const cl = fbm(a * 7 + 3, e * 34), c2 = fbm(a * 11 + 30, e * 60), band = 7.9 - e * 20 - Math.max(0, d - 0.03) * 5.6; if (cl > 0.56 + e * 0.2 && e > 0.03) return st(T.sky, band + (c2 > 0.52 ? 1.7 : -1.1), x, y, 0.8); return st(T.sky, band, x, y, 1); }
/** По кругу: травинки у обочины и солнечные блики по мозаике. */
const GL = Array.from({ length: 40 }, (_, k) => [3 + Math.floor(hash(k, 1) * (COLS - 6)), 3 + Math.floor(hash(k, 2) * 18), hash(k, 3)] as [number, number, number]).filter(([i, j]) => !HOLE.has(`${i},${j}`));
export function live(px: Px, t: number, s: Still, to: (p: V3) => V3): void { const u = t / ROUND; for (const [i, j, h] of GL) { const q = (u + h) % 1; if (q > 0.16) continue; const c = to([(i - COLS / 2 + 0.5) * CELL, WALL, Z0 + (j + 0.5) * CELL]), X = Math.round(c[0]), Y = Math.round(c[1]), k = q > 0.05 && q < 0.11 ? 2 : 1; for (let a = -k; a <= k; a++) for (const [p, w] of [[X + a, Y], [X, Y + a]]) if (p >= 0 && p < W && w >= 0 && w < H && !s.set[w * W + p]) px.set(p, w, T.wht[4]); } }
export const flat = (o: V3) => new F3(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]);
export const props = (r: Rig): void => {
  r.skin = 6000; // знак остановки слева
  r.tag = 'знак'; r.cap([-60, 6, 0], [-60, 6, 50], 0.9, 0.8, M.steel); { const F = new F3([-60, 7.2, 50], [0, 1, 0], [1, 0, 0], [0, 0, 1]), q = (a: number, b: number, d = 0) => F.p(d, a, b), pl = (P: [number, number][], m: typeof M.blu, d: number) => r.poly(P.map(([a, b]) => q(a, b, d)), m, d * 0.6, P.map(() => [0, 1, 0.1] as V3)); pl([[-8, -9], [8, -9], [8, 9], [-8, 9]], M.gold, 0); pl([[-7, -8], [7, -8], [7, 8], [-7, 8]], M.blu, 0.3); pl([[-5, -3.4], [5, -3.4], [5, 3.6], [4.2, 4.6], [-4.4, 4.6], [-5, 3.6]], M.wht, 0.6); for (const a of [-4, -0.8, 2.3]) pl([[a, 0], [a + 2, 0], [a + 2, 3], [a, 3]], M.case, 0.9); for (const a of [-3, 3]) { const n = 10; pl(Array.from({ length: n }, (_, i) => [a + Math.cos((i / n) * TAU) * 1.6, -3.8 + Math.sin((i / n) * TAU) * 1.6] as [number, number]), M.ink, 1); } }
  // урна и одуванчики в щелях
  r.tag = 'урна'; lathe(r, flat([54, -1 + 5, 0]), [[0, 4.6], [0.6, 5], [2, 4.2], [9, 5.6], [10.4, 6.2], [11, 5.8], [10.2, 4.6]], M.cream, { n: 22, m: 12 });
  r.tag = 'трава'; for (const [x, y, n] of [[-22, 12, 5], [38, 23, 6], [-54, 20, 7], [60, 21, 6], [6, 23.4, 4]]) for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * 2, h = 4 + 3 * hash(x, i), b: V3 = [x + a * 1.6, y, 0]; curve(r, smoothLine([b, [b[0] + a * 1.2, y, h * 0.6], [b[0] + a * 3.4, y + 0.6, h]], 4), 0.42, 0.14, i % 3 ? M.grass : M.gold); if (i === 1 || i === 4) { const p: V3 = [b[0] + a * 0.8, y, h + 2.6]; r.cap(b, p, 0.3, 0.26, M.grass); r.ball(p, 1.35, M.gold); r.ball(add(p, [-0.4, 0.8, 0.5]), 0.6, M.wht); } }
};
void box; void mix; void HEADW;
