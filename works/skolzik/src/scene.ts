// Ванная как каток ар-деко: шахматный мокрый кафель, борт ванны с львиными лапами, золотые лучи, душ вместо прожектора, шторка вместо кулис.
import { H, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { sheet } from '../engine/body';
import { bay, curve, EYE, F3, hash, lathe, nz, P, pick, sat, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import { RIM } from './guests';
import type { Still } from './show';
import { M, T } from './skin';
export const ROUND = 4, WALL = -62;
const NV = P('#0c0a40 #141058 #1c1c78 #2c3498 #4454b8'), GD = P('#8c3c10 #d08414 #f8bc28 #ffe868'), AQ = P('#0c5c90 #1080a4 #1cacb8 #48d4cc #98f4e0 #e0fff4'), WH = P('#7c90d4 #a8c4ec #d4ecfc #f4ffff #ffffff');
const Q0 = { x: 232, y: 44 };
export function floor(p: V3): RGB { const s = 11.5, a = p[0] / s + 0.5, b = p[1] / s, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, e = Math.min(u, 1 - u, v, 1 - v), lt = Math.max(0, 1 - Math.hypot(p[0] / 46, (p[1] - 6) / 34)), odd = (i + j) & 1; if (e < 0.03) return NV[2]; const R = odd ? AQ : WH, gl = nz((p[0] + p[1] * 0.4) / 5, p[1] / 2.2) > 0.72 ? 0.8 : 0, bev = u < 0.09 || v > 0.91 ? 0.9 : u > 0.92 || v < 0.08 ? -0.9 : 0; return R[Math.min(R.length - 1, Math.max(0, Math.floor(1.0 + lt * 2.2 + gl + bev + (hash(i, j) - 0.5) * 0.7)))]; }
export function spot(x: number, y: number, r: V3): Spot {
  if (r[2] < 0) { const t = -EYE[2] / r[2], p: V3 = [EYE[0] + r[0] * t, EYE[1] + r[1] * t, 0]; if (p[1] > WALL) return [t, floor(p), true]; }
  const t = (WALL - EYE[1]) / r[1], dx = x - Q0.x, dy = y - Q0.y, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), k = Math.floor(((a + Math.PI) / TAU) * 36), edge = ((((a + Math.PI) / TAU) * 36) % 1), ring = d % 46; if (edge < 0.7 / (d * 0.0175) * 0.6 || (ring < 2.4 && d > 40)) return [t, GD[ring < 2.4 ? 2 : 1], false]; const v = (k & 1 ? 2.3 : 0.9) + (d < 46 ? 0.8 : 0) - d / 330 + (((k + Math.floor(d / 46)) & 1) ? 0.5 : 0); return [t, pick(NV, v, x, y, 0.3), false];
}
export const props = (r: Rig): void => {
  r.skin = 6000; r.tag = 'ванна'; const Y = -47; // борт ванны: вогнутая стенка, валик сверху, золотые каннелюры
  const N = 40, xs = Array.from({ length: N + 1 }, (_, i) => (i / N) * 100 - 50), prof: [number, number][] = [[RIM - 0.6, 1], [RIM - 4, -1.6], [RIM - 12, -2.2], [RIM - 20, -0.6], [7, 2], [5, 1]]; sheet(r, prof.map(([z, f]) => xs.map((x) => [x, Y + 6 + f, z] as V3)), { ...M.wht, alt: (q) => { const u = ((q[0] % 10) + 10) % 10; return q[1] > 22.4 && q[1] < 24.4 ? T.gold : q[1] < 21 && q[1] > 5 && (u < 0.9 || Math.abs(u - 2.4) < 0.3) ? T.gold : null; } }, M.wht, (i, j) => [xs[j] + 50, i === 0 ? 0 : RIM - prof[i][0]], 1);
  curve(r, xs.filter((_, i) => i % 4 === 0).map((x) => [x, Y + 5, RIM] as V3), 2.6, 2.6, M.wht); r.poly([[-50, Y + 5, RIM + 1], [50, Y + 5, RIM + 1], [50, Y - 12, RIM + 1], [-50, Y - 12, RIM + 1]], M.aqua, 0.2);
  for (const x of [-33, 33]) { const F = F3.yaw(Math.PI / 2, [x, Y + 7, 4]); r.ell(F, [0, 0, 3], [3, 4.4, 4.4], M.gold); r.ell(F, [2.6, 0, -1.6], [3.6, 4, 2.4], M.gold); for (const k of [-1, 0, 1]) r.ell(F, [5.6, k * 2.4, -2.2], [1.5, 1.2, 1.6], M.gold); }
  // душ-прожектор
  r.tag = 'душ'; const D: V3 = [0, -50, 68]; curve(r, smoothLine([[0, -58, 86], [0, -54, 80], [0, -51, 74]], 8), 1.3, 1.3, M.gold); lathe(r, new F3(D, [0, 1, 0], [1, 0, 0], [0, 0, 1]), [[0, 8.2], [1.2, 8.8], [2.6, 7.6], [5, 3.2], [7, 1.8]], M.gold, { n: 26, m: 16, cap0: true });
  // шторка: золотая, складками, по краям, на кольцах
  r.tag = 'штора'; for (const s of [-1, 1]) { const C = 26, R = 12, G = Array.from({ length: R + 1 }, (_, i) => Array.from({ length: C + 1 }, (_, j) => { const v = i / R, u = j / C, tie = Math.exp(-(((v - 0.62) / 0.16) ** 2)), w = 25 * (1 - 0.52 * tie) + 3 * v, x = 53 - u * w, y = -20 + 2.6 * Math.sin(u * TAU * 4.5) * (1 - tie * 0.5) + 3 * v; return [s * x, y, 84 - v * 84 + (i === R ? 0.4 + 0.9 * Math.sin(u * 28) : 0)] as V3; })); sheet(r, G, { T: P('#b02460 #f0486c #ff7c80 #ffb498 #ffe8c8'), alt: (q) => (q[1] > 79 ? T.gold : Math.abs(q[1] - 76.5) < 0.6 ? T.gold : null) }, M.loof, (i, j) => [j, (i / R) * 84], -s); const tz = 84 - 0.62 * 84; curve(r, smoothLine([[s * 54, -14, tz + 3], [s * 45, -14.4, tz + 0.5], [s * 39.4, -16.5, tz - 1]], 8), 1.1, 1.1, M.gold); r.ball([s * 40, -14, tz - 2.4], 1.9, M.gold); for (let i = 0; i < 6; i++) r.cap([s * (39 + i * 0.5), -14, tz - 3.4], [s * (38.6 + i * 0.7), -13.6, tz - 8.6], 0.4, 0.5, M.gold); }
  r.cap([-56, -20, 77.5], [56, -20, 77.5], 0.01, 0.01, M.gold);
};
/** По кругу: мерцают лучи прожектора, пузыри вдоль стены. */
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), put = (x: number, y: number, c: RGB) => { x = Math.floor(x); y = Math.floor(y); const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !st.set[i]) d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
  for (let i = 0; i < 9; i++) { const s = 70 + hash(i, 3) * 330, u = (t / ROUND + hash(i, 5)) % 1, y = 150 - u * 160, R = 3 + Math.floor(hash(i, 7) * 5), x = s + 5 * Math.sin(u * TAU * 2 + i); for (let v = -R; v <= R; v++) for (let w = -R; w <= R; w++) { const q = Math.hypot(v, w); if (q <= R && q > R - 1.2) put(x + w, y + v, AQ[4]); else if (Math.hypot(w + R * 0.35, v + R * 0.35) < 1.2) put(x + w, y + v, WH[4]); } }
  void bay; void sat;
}
