// Магазин обоев: пять полос с рулонов под потолком, жердь-вешалка на стойках, ведро клея, корзина рулонов, стремянка.
import { tint } from '../engine/palette';
import { H, project, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { bone, hide } from '../engine/body';
import { add, curve, EYE, F3, hash, lathe, P, pick, S, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { M, PZ, T } from './skin';
import { C, EDGE, ink, strip } from './wall';
export const ROUND = 4;
const FL = P('синь0.4 синь1 кость4 кость5 синь4'), PAP = P('кость4 кость5'), DK = P('ночь синь0');
/** Где кончается каждая полоса: свисают по-разному. */
const END = [330, 318, 334, 312, 326];
const BACK = -15;
/** Где на стене наклейка: туда бьёт язык. */
const FLW = (() => { const c = project([35.5 * S, -14 * S, 66 * S]); return [Math.round(c[0]), Math.round(c[1])] as const; })();
export function spot(x: number, y: number, r: V3): Spot {
  const t = (BACK - EYE[1]) / r[1], i = strip(x), u = x - EDGE[i], w = EDGE[i + 1] - EDGE[i], e = END[i] + 3 * Math.sin(u / 11 + i);
  if (y > 344) { const d = 1 + (y - 344) / 26, gx = Math.floor((x - W / 2) / (30 * d) + 40), gy = Math.floor(Math.log2(d) * 3.2); return [t, y < 346 ? DK[0] : (gx + gy) & 1 ? FL[(x + y) % 7 ? 2 : 3] : FL[1], false]; }
  if (y > e) return [t, y > e && y < e + 5 ? DK[0] : y > 336 ? FL[0] : DK[1], false];
  if (y > e - 13) { const v = (e - y) / 13; return [t - 2, v < 0.1 ? tint('кость2') : v < 0.75 ? PAP[(x + i) % 9 < 1 ? 0 : 1] : tint('кость3'), false]; } // завиток изнанкой наружу
  if (u < 2 && i) return [t, DK[0], false]; if (u >= w - 2 && i < 4) return [t, PAP[0], false];
  if (y < 22) { const k = Math.abs(y - 10) / 12; if (k > 1) return [t, DK[0], false]; const c = C[ink(i, x, Math.asin(Math.max(-1, Math.min(1, (y - 10) / 12))) * 13 + 200)]; const q = k > 0.8 ? 0.55 : y < 7 ? 1.18 : 1; return [t - 3, [Math.min(255, c[0] * q), Math.min(255, c[1] * q), Math.min(255, c[2] * q)], false]; } if (y < 28) return [t, DK[0], false];
  { const a = x - FLW[0], b = y - FLW[1], d = Math.hypot(a, b), k = 6.4 + 2.6 * Math.cos(Math.atan2(b, a) * 5); if (d < k + 1.4) return [t, d < 2.6 ? C[3] : d < k ? C[2] : [255, 248, 228], false]; } // цветок-наклейка, похожий на муху только издалека
  return [t, C[ink(i, x, y)], true];
}
export function props(r: Rig): void {
  r.skin = 6000; r.tag = 'жердь'; r.cap([-41, 1, PZ - 1.2], [41, 1, PZ - 1.2], 1.5, 1.5, { T: T.brs, spec: true }); for (const s of [-1, 1]) { r.ball([s * 41, 1, PZ - 1.2], 2.5, M.brs); r.cap([s * 36, 1, PZ - 1.2], [s * 36, 1, 16], 1.1, 1.1, M.brs); r.ball([s * 36, 1, PZ - 1.2], 2.1, M.brs); r.ball([s * 36, 1, 28], 1.7, M.brs); for (const k of [-1, 1]) curve(r, [[s * 36, 1, 19], [s * 36 + k * 3, 2, 16.6], [s * 36 + k * 5.4, 3, 13.6]], 1.0, 0.8, M.brs); }
  // ведро клея с кистью
  r.skin = 6200; const B = F3.yaw(1.4, [-24, 5, 13]); lathe(r, B, [[0, 4.4], [1, 4.8], [8, 5.8], [8.7, 6.1], [8.2, 5.4]], M.tin, { n: 24, cap0: true }); r.ell(B, [0, 0, 8.1], [5.4, 5.4, 0.7], M.pst); for (const [a, l] of [[0.2, 5], [1.0, 3], [-0.7, 3.6]]) r.cap(B.p(Math.cos(a) * 5.9, Math.sin(a) * 5.9, 8.4), B.p(Math.cos(a) * 5.5, Math.sin(a) * 5.5, 8.4 - l), 0.9, 1.0, M.pst); r.cap([-23, 6, 21], [-18, 8, 30], 0.8, 0.95, M.wood); r.cap([-23.4, 5.8, 20.6], [-24, 5.4, 18], 1.6, 2.2, { T: T.hat });
  // корзина рулонов
  r.skin = 6300; const K = F3.yaw(1.57, [23, 4, 13]); [[-3.4, 0, 0, -0.16], [0.4, -2, 1, 0.04], [3.6, 0.6, 2, 0.2], [0, 2.4, 4, 0.02]].forEach(([x, y, k, a], j) => { const b: V3 = [23 + x, 4 + y, 14], d: V3 = [Math.sin(a), 0, Math.cos(a)], L = 14 + (j * 5) % 7; r.cap(b, add(b, d, L), 2.1, 2.1, { T: [C[0], C[0], C[1], C[1]], alt: (_q, p) => { const c = C[ink(k, EDGE[k] + (p[0] / 2 - x) * 5.3 + 60, p[2] * 2.6)]; return [[c[0] * 0.6, c[1] * 0.5, c[2] * 0.7], c, c, [c[0] + (255 - c[0]) * 0.3, c[1] + (255 - c[1]) * 0.3, c[2] + (255 - c[2]) * 0.3]].map((q) => q.map(Math.round) as unknown as RGB); } }); r.ell(F3.yaw(0, add(b, d, L + 1.6)), [0, 0, 0], [1.9, 1.9, 0.7], M.wht); r.ell(F3.yaw(0, add(b, d, L + 2.0)), [0, 0, 0], [0.8, 0.8, 0.5], M.ink); });
  hide(r, bone([K.p(0, 0, 0), K.p(0, 0, 2), K.p(0, 0, 8.4), K.p(0, 0, 9.6)], [[6.2, 5.2, 5.2], [6.8, 5.8, 5.8], [8, 6.8, 6.8], [8.2, 7, 7]], K.f), { n: 26, m: 14, cap0: true, mat: { T: T.wood, alt: (q) => ((Math.floor(q[1] * 4.2) + Math.floor(q[0] * 5)) & 1 ? [T.wood[1], T.wood[2], T.wood[3], T.wood[4]] : null) } });
}
/** По кругу: ценники качаются на верёвочках, в луче кружит пыль. */
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), u = (t / ROUND) * Math.PI * 2, put = (x: number, y: number, c: RGB) => { x = Math.round(x); y = Math.round(y); const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !st.set[i]) d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
  for (let i = 0; i < 5; i++) { const x0 = EDGE[i] + 20 + (i & 1) * 34, a = 0.12 * Math.sin(u + i * 1.3), c = Math.cos(a), s = Math.sin(a), q = (x: number, y: number, k: RGB) => put(x0 + x * c - y * s, 27 + x * s + y * c, k); for (let y = 0; y < 12; y++) q(0, y, PAP[1]); for (let y = 10; y < 32; y += 0.7) for (let x = -9; x <= 9; x += 0.7) { if (y < 15 && Math.abs(x) > y - 8) continue; const e = Math.abs(x) > 8 || y > 30.5 || (y < 15 && Math.abs(x) > y - 9.4); q(x, y, e ? DK[0] : Math.hypot(x, y - 14) < 1.5 ? DK[0] : (y > 18 && y < 26 && ((i + 1) & 1 ? Math.abs(Math.abs(x + 3) - 0) < 1 : Math.abs(Math.hypot((x + 3) * 1.4, y - 22) - 3) < 1)) || (y > 18 && y < 26 && Math.abs(Math.hypot((x - 3) * 1.3, y - 22) - 3) < 1) ? tint('алый2.5') : PAP[1]); } }
  for (let i = 0; i < 16; i++) { const v = (hash(i, 1) + t / ROUND) % 1, x = hash(i, 2) * W + 14 * Math.sin(v * 6.28 + i), y = 40 + ((hash(i, 3) * 260 + v * 26) % 270), k = Math.sin(v * Math.PI); if (k > 0.35) put(x, y, FL[3]); }
  void pick;
}
