// Рама «Шторм на сорок градусов»: четыре махровых полотенца, скатанных валиком и схваченных прищепками, снизу сушатся носки без пары, сбоку пузыри.
import { tint } from '../engine/palette';
import { hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { cone, ell, FR, R, shape, slab, box2, spin } from './kit';
const WH = R('синь2', 'кость3', 'кость4', 'кость5', 'белый'), BL = R('синь0', 'синь1', 'синь2', 'синь3', 'синь4'), RD = R('алый0', 'алый1', 'алый2', 'алый3', 'алый4'), GD = R('янтарь1', 'янтарь2', 'золото2', 'золото4', 'золото5'), GN = R('изумруд1', 'трава1', 'трава2', 'трава3', 'трава4'), WD = R('дерево0', 'дерево1.6', 'дерево3', 'дерево4', 'кость4'), ST = R('камень1', 'камень3', 'камень4', 'камень5', 'белый'), FO = R('синь4', 'синь5', 'кость5', 'белый', 'белый');
export const opening = { w: 480, h: 520 }; export const ink: RGB = tint('ночь');
const W = 240, H = 260, C = 27, RR = 25;
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [];
  // валик: махра топорщится, полосы поперёк, на торце виден завиток
  const roll = (x: number, z: number, L: number, hor: boolean, A: Ramp, B: Ramp) => { const m = hor ? FR : spin(Math.PI / 2); o.push(shape([x, 0, z], m, L + 30, (q, u, v) => { const r = hyp(q, v), f = 0.7 * Math.sin(u * 0.9) * Math.sin(Math.atan2(q, v) * 14 + u * 0.4), k = Math.abs(u) > L - 74 && Math.abs(u) < L - 46 ? 3.2 : 0; return (hyp(Math.max(r - RR + 5 + k + f, 0), Math.max(Math.abs(u) - L + 5, 0)) - 5 + Math.min(0, Math.max(r - RR + 5, Math.abs(u) - L + 5))) * 0.75; }, A, (p) => { const u = Math.abs(p[1]), r = hyp(p[0], p[2]); if (u > L - 2.6) { const s = (r / 6.2 - Math.atan2(p[0], p[2]) / 6.283 + 9) % 1; return s < 0.24 ? BL[0] : s < 0.62 ? null : B; } if (u > L - 42 && u < L - 34) return B; if (u > L - 31 && u < L - 14) return B; const g = ((u % 74) + 74) % 74; return u < L - 80 && (g < 5 || (g > 9 && g < 28)) ? B : null; })); };
  roll(0, H + C - 2, W + 74, true, WH, BL); roll(0, -H - C + 2, W + 74, true, WH, BL); roll(-W - C + 2, 0, H + 12, false, BL, WH); roll(W + C - 2, 0, H + 12, false, BL, WH);
  // прищепки держат углы
  const peg = (x: number, z: number, a: number, k: number, m: Ramp, y = 30) => { const M = spin(a), g = (u: number, v: number, d = 0): V3 => [x + (M.s[0] * u + M.u[0] * v) * k, y + d, z + (M.s[2] * u + M.u[2] * v) * k]; for (const s of [-1, 1]) o.push(slab(g(s * 6.2, 0), spin(a + s * 0.09), 44 * k, box2(5 * k, 34 * k, 4 * k), 7 * k, m)); o.push(cone(g(-9, 6, 8), g(9, 6, 8), 3 * k, 3 * k, ST), cone(g(-9, 1, 8), g(9, 1, 8), 2.6 * k, 2.6 * k, ST)); };
  for (const [x, z, a] of [[-W - C, H + C, 0.78], [W + C, H + C, -0.78], [-W - C, -H - C, 2.36], [W + C, -H - C, -2.36]] as const) peg(x, z, a, 1.15, RD);
  // верёвка под рамой и носки без пары, каждый качается сам
  const y0 = -H - 62, sag = (x: number) => y0 - 14 * (1 - (x / (W + 30)) ** 2); let p: V3 = [-W - 34, 10, -H - 34]; for (let i = 0; i <= 24; i++) { const x = -W - 30 + ((W + 30) * i) / 12, n: V3 = [x, 10, sag(x)]; o.push(cone(p, n, 2, 2, WD)); p = n; } o.push(cone(p, [W + 34, 10, -H - 34], 2, 2, WD));
  ([[-196, RD, GD, 1, 1], [-118, GN, WH, 0.86, -1], [-40, WH, RD, 1.08, 1], [40, BL, GD, 0.92, 1], [122, GD, RD, 1, -1], [198, WH, BL, 0.84, -1]] as [number, Ramp, Ramp, number, number][]).forEach(([x, A, B, k, d], i) => { const a = 0.1 * Math.sin(T + i * 1.7) + 0.03 * Math.sin(T * 2 + i), z = sag(x), c = Math.cos(a), s = Math.sin(a), g = (u: number, v: number): V3 => [x + (u * c - v * s) * k, 12, z + (u * s + v * c) * k];
    const Q: [number, number][] = [[0, -2], [0, -12], [0, -21], [0, -30], [0.4, -39], [2 * d, -47], [8 * d, -53], [16 * d, -55], [25 * d, -55]]; for (let j = 1; j < Q.length; j++) o.push(cone(g(...Q[j - 1]), g(...Q[j]), 11.4 * k, 11.4 * k, j === 1 || j === 5 || j === 8 ? B : j & 1 ? B : A)); peg(x, z + 2, a, 0.44, WD, 26); });
  // пузыри: поднимаются вдоль боков и лопаются
  for (let i = 0; i < 12; i++) { const s = i & 1 ? 1 : -1, u = (t * (i % 3 === 0 ? 2 : 1) + i * 0.29) % 1, r = (5 + ((i * 7) % 9)) * Math.min(1, u * 5, (1 - u) * 14), z = -H + 10 + u * (2 * H + 40), x = s * (W + 24 + 17 * Math.sin(u * 9 + i * 2)); if (r < 1.5) continue; const q: V3 = [x, 34 + (i % 4) * 3, z]; o.push(ell(q, FR, [r, r, r], FO, 0, (e) => { const h = hyp(e[1] + r * 0.36, e[2] - r * 0.36); return h < r * 0.2 ? FO[4] : hyp(e[1], e[2]) > r * 0.74 ? FO[3] : hyp(e[1] - r * 0.3, e[2] + r * 0.36) < r * 0.24 ? RD[4] : FO[1]; })); }
  // кусок мыла и пена на верхнем валике
  { const M = spin(-0.12), c: V3 = [128, 26, H + 48]; o.push(slab(c, M, 60, box2(36, 14, 12), 15, GN, (q) => (Math.abs(hyp(q[1] * 0.42, q[2]) - 9) < 1 ? GN[4] : null))); for (const [x, z, r] of [[96, -7, 12], [108, 9, 9], [150, 12, 10], [164, -4, 13], [180, -9, 8], [82, -12, 8], [134, 16, 8]] as const) o.push(ell([x, 34, H + 46 + z], FR, [r, r, r * (1 + 0.05 * Math.sin(T + x))], FO)); }
  return o;
}
