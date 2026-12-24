// Рама «Тень больше хозяина»: гирлянда красных бумажных птичек, сверху свеча, и от неё за каждой птичкой встаёт чёрный дракон. Последнюю птичку ещё вырезают.
import { tint } from '../engine/palette';
import { hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { box2, cone, ell, type Flat, FR, R, shape, slab, spin } from './kit';
const GR = R('изумруд0', 'изумруд0.7', 'изумруд1.3', 'изумруд2', 'изумруд3'), RED = R('алый1', 'алый2', 'алый3', 'алый4', 'алый5'), RD2 = R('алый0', 'алый1', 'алый2', 'алый3', 'алый4'), GD = R('янтарь1', 'янтарь2', 'золото2', 'золото4', 'золото5'), BL = R('ночь', 'ночь', 'ночь', 'синь0', 'изумруд1'), ST = R('камень1', 'камень3', 'камень4', 'камень5', 'белый'), WAX = R('кость2', 'кость3', 'кость4', 'кость5', 'белый'), F1 = R('янтарь3', 'янтарь3', 'янтарь3', 'янтарь3', 'янтарь3'), F2 = R('золото4', 'золото4', 'золото5', 'золото5', 'белый');
export const opening = { w: 480, h: 408 }; export const ink: RGB = tint('ночь');
const W = 240, H = 204, IN = box2(W, H, 5);
/** Фигура по точкам: расстояние до края, внутри минус. */
const cut = (P: [number, number][]): Flat => (x, z) => { let d = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j], ex = bx - ax, ez = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), q = hyp(x - ax - ex * u, z - az - ez * u); if (q < d) d = q; if (az > z !== bz > z && x < (ex * (z - az)) / ez + ax) c = !c; } return c ? -d : d; };
const BIRD = cut([[-31, 7], [-20, 13], [-13, 19], [-5, 13], [2, 4], [14, 4], [25, 21], [33, 14], [24, -5], [8, -14], [-7, -12], [-15, 0]]), WING = cut([[-6, 0], [2, 7], [20, 1], [28, -9], [19, -8], [20, -14], [11, -10], [8, -16], [1, -9]]);
const DRAG = cut([[-46, 7], [-33, 14], [-28, 30], [-25, 17], [-17, 29], [-17, 13], [-9, 5], [-12, 40], [-3, 50], [2, 40], [13, 47], [14, 35], [27, 36], [23, 24], [33, 20], [20, 6], [31, -3], [41, 5], [42, 17], [35, 14], [43, 29], [52, 15], [47, 14], [46, -1], [32, -15], [6, -20], [-13, -14], [-20, 1], [-30, 5], [-44, 0], [-34, 7]]), EYE = cut([[-31, 10.5], [-25.5, 13], [-25, 9.5]]);
const at = (f: Flat, k: number): Flat => (x, z) => f(x / k, z / k) * k;
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [];
  // доска с обоями и латунные кромки
  const plate = (a: number, b: number, h: number, mat: Ramp, dec: (q: V3) => Ramp | RGB | null) => shape([0, 0, 0], FR, 420, (q, x, z) => { const d = Math.abs(IN(x, z) - (a + b) / 2) - (b - a) / 2 + 2, e = Math.abs(q) - h + 2; return (Math.min(Math.max(d, e), 0) + hyp(Math.max(d, 0), Math.max(e, 0)) - 2) * 0.8; }, mat, dec), rim = (d: number, r: number, y: number) => shape([0, 0, 0], FR, 420, (q, x, z) => (hyp(IN(x, z) - d, q - y) - r) * 0.8, GD);
  o.push(plate(2, 46, 10, GR, (q) => { const x = q[1], z = q[2], a = Math.abs(x) - W, b = Math.abs(z) - H, u = b > 0 && a < b ? x : z, v = (Math.max(a, b) - 24) / 15, s = Math.sin(u / 13.6); return Math.abs(v - s * 0.8) < 0.13 || Math.abs(v + s * 0.8) < 0.13 ? GR[3] : null; }), rim(3, 4.6, 10), rim(47, 4.2, 6));
  // птички; их тени-драконы откинуты прочь от свечи и дышат
  const B: [number, number][] = [[-196, H + 24], [-110, H + 24], [110, H + 24], [196, H + 24], [-W - 25, 118], [-W - 25, 22], [-W - 25, -74], [-W - 22, -168], [W + 25, 118], [W + 25, 22], [-132, -H - 25], [-44, -H - 25], [44, -H - 25], [132, -H - 25]];
  B.forEach(([x, z], i) => { const dx = x, dz = z - 330, d = hyp(dx, dz), g = 10 + d * 0.016, dn = z < -H ? 17 : 0, k = 0.84 + d * 0.0005 + 0.03 * Math.sin(T + i * 0.9), f = i % 2 ? 1 : -1, wob = 0.05 * Math.sin(T + i * 1.3), wing = 0.62 + 0.38 * Math.cos(T * 2 + i * 1.1);
    o.push(slab([x + (dx / d) * g, 9, z + (dz / d) * g + 5 - dn], spin(wob), 62, at(DRAG, k), 4.5, BL, (q) => (EYE(q[1] / k, q[2] / k) < 0 ? GD[3] : null)));
    o.push(slab([x, 20, z - 2], spin(wob * 1.6), 36, at(BIRD, 0.92), 3, f > 0 ? RED : RD2, (q) => { const a = q[1] / 0.92, b = q[2] / 0.92; if (hyp(a + 14, b - 11.5) < 2.7) return BL[0]; if (hyp(a + 14, b - 11.5) < 4.6) return WAX[4]; if (a < -20) return GD[3]; return Math.abs(b - 0.75 * a + 2) < 0.8 && a < 6 ? RD2[1] : null; }));
    o.push(slab([x, 25, z - 2], spin(wob * 1.6 + 0.25 * (1 - wing)), 34, (a, b) => WING(a, b / wing) * Math.min(1, wing), 2, f > 0 ? RD2 : RED)); });
  // свеча на верхней кромке
  const Z = H + 50; o.push(slab([0, 14, Z], FR, 60, box2(40, 5, 4), 16, GD), shape([0, 16, Z + 9], FR, 30, (q, x, z) => Math.max(hyp(x, q) - 17 + 3 * Math.sin(z * 0.35), Math.abs(z) - 8) * 0.8, GD), shape([0, 16, Z + 34], FR, 40, (q, x, z) => (Math.max(hyp(x, q) - 11.5, Math.abs(z) - 19)) * 0.9, WAX));
  for (const [x, l] of [[-9, 16], [-2, 25], [8, 12]]) o.push(cone([x, 26, Z + 52], [x, 27, Z + 52 - l], 3, 3.6, WAX)); { const s = 1.6 * Math.sin(T * 2), h = 26 + 2 * Math.sin(T * 3); o.push(cone([0, 18, Z + 54], [s * 0.2, 18, Z + 60], 1.4, 1.2, BL), cone([0, 18, Z + 64], [s, 18, Z + 58 + h], 7.4, 0.8, F1), cone([0, 25, Z + 63], [s * 0.6, 24, Z + 56 + h * 0.62], 4.2, 0.6, F2)); }
  // ножницы режут последнюю птичку
  const a = 0.1 + 0.12 * (0.5 + 0.5 * Math.cos(T * 2)), C: V3 = [W + 38, 26, -H + 30]; for (const s of [-1, 1]) { const M = spin(0.16 + s * a), y = 26 + s * 3; o.push(slab([C[0], y, C[2]], M, 110, cut([[-6 * s, -12], [-9 * s, 8], [-5 * s, 60], [2 * s, 92], [5 * s, 60], [6 * s, -10]]), 2.6, ST, (q) => ((q[1] * s > 3.4 ? ST[4] : null)))); const g = (u: number, v: number): V3 => [C[0] + M.s[0] * u + M.u[0] * v, y, C[2] + M.s[2] * u + M.u[2] * v]; o.push(cone(g(0, -8), g(9 * s, -34), 5.6, 5, GD), shape(g(18 * s, -56), M, 40, (q, u, v) => (hyp(hyp(u, v * 0.72) - 15, q) - 5) * 0.75, GD)); }
  o.push(ell([C[0], 34, C[2]], FR, [5, 7, 7], GD));
  // недорезанный красный лист и катушка с ниткой
  o.push(slab([W + 26, 17, -58], spin(-0.05), 60, (x, z) => Math.max(box2(29, 34)(x, z), -at(BIRD, 0.78)(x + 1, z - 8), 1.6 - Math.abs(x - 4) - Math.max(0, z + 12) * 9), 1.6, RED));
  { const x = -W - 14, z = -H - 26; for (const s of [-1, 1]) o.push(slab([x, 24, z + s * 19], FR, 32, box2(23, 4.4, 3), 14, WAX)); o.push(shape([x, 24, z], FR, 30, (q, u, v) => Math.max(hyp(u, q) - 16 - 0.9 * Math.cos(v * 1.25), Math.abs(v) - 17) * 0.8, RED)); let p: V3 = [x + 14, 34, z - 8]; for (let i = 1; i <= 34; i++) { const u = i / 34, n: V3 = [x + 14 + u * 400, 30 - 8 * u, z - 20 - 7 * Math.sin(u * 17 + T) * Math.min(1, u * 5) - 6 * Math.sin(u * 3.1)]; o.push(cone(p, n, 1.7, 1.7, RED)); p = n; } }
  return o;
}
