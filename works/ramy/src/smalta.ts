// Рама «Жар-птица на остановке»: окно старого автобуса изнутри. Резинка, поручень с ручками, шторки с помпонами, компостер и молоточек.
import { tint } from '../engine/palette';
import { hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { box2, cone, ell, type Flat, FR, R, shape, slab, spin } from './kit';
const RED = R('алый0', 'алый1', 'алый2', 'алый3', 'алый4'), CR = R('кость1', 'кость2', 'кость3', 'кость4', 'кость5'), RUB = R('ночь', 'ночь', 'фиалка0', 'фиалка1', 'фиалка2'), ST = R('камень1', 'камень3', 'камень4', 'камень5', 'белый'), GD = R('янтарь1', 'янтарь2', 'золото2', 'золото4', 'золото5'), BL = R('синь0', 'синь1', 'синь2', 'синь3', 'синь4'), CO = R('коралл0', 'коралл1', 'коралл2', 'коралл3', 'коралл4'), LE = R('янтарь0', 'янтарь0.7', 'янтарь1.4', 'янтарь2', 'янтарь3'), WH = R('кость3', 'кость4', 'кость5', 'белый', 'белый');
export const opening = { w: 520, h: 400 }; export const ink: RGB = tint('ночь');
const W = 260, H = 200, IN = box2(W, H, 26), hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [], rim = (d: number, r: number, y: number, m: Ramp) => shape([0, 0, 0], FR, 470, (q, x, z) => (hyp(IN(x, z) - d, q - y) - r) * 0.8, m);
  // стенка автобуса: сверху кремовая, снизу красная с полоской смальты
  const TILE = [BL, BL, GD, CO, BL, GD, BL, CR];
  o.push(shape([0, 0, 0], FR, 470, (q, x, z) => { const d = Math.max(-IN(x, z) + 1, box2(W + 62, H + 62, 44)(x, z)), e = Math.abs(q) - 9; return (Math.min(Math.max(d, e) + 3, 0) + hyp(Math.max(d + 3, 0), Math.max(e + 3, 0)) - 3) * 0.8; }, CR, (q) => {
    const x = q[1], z = q[2]; if (z > -118) return Math.abs(z + 114) < 3.4 ? ST[3] : null;
    if (z < -H - 22 && z > -H - 46 && Math.abs(x) < 174) { const u = (x + 174) / 12, v = (z + H + 46) / 12, f = (a: number) => a - Math.floor(a); if (f(u) < 0.13 || f(v) < 0.13) return RUB[1]; const i = Math.floor(u), j = Math.floor(v), h = hash(i, j), k = (i + (j ? 0 : 1)) % 4 === 0 ? GD : TILE[Math.floor(h * 8)]; return k[2 + (hash(j, i) > 0.5 ? 1 : 0)]; }
    return RED; }));
  o.push(rim(6, 7.5, 9, RUB), rim(16, 3, 9, ST), shape([0, 0, 0], FR, 470, (q, x, z) => (hyp(box2(W + 60, H + 60, 42)(x, z), q - 4) - 4.6) * 0.8, ST));
  for (const [x, z] of [[-W - 40, -H - 40], [W + 40, -H - 40], [-W - 42, H + 40], [W + 42, H + 40]]) o.push(ell([x, 10, z], FR, [4, 6, 6], ST));
  // шторки с помпонами: собраны по бокам, дышат от сквозняка
  for (const s of [-1, 1]) { const X = s * (W + 24), top = H + 26, bot = -H + 62, L = top - bot, wid = (z: number) => { const v = (top - z) / L, k = v < 0.62 ? 34 - 20 * Math.sin((v / 0.62) * Math.PI * 0.5) ** 2 : 14 + 17 * Math.sin(((v - 0.62) / 0.38) * Math.PI * 0.5); return k; }, sw = (z: number) => 3.4 * Math.sin(T + z * 0.012 + s) * Math.max(0, (top - z) / L - 0.62) * 2.4;
    o.push(shape([X, 20, (top + bot) / 2], FR, 190, (q, x, z0) => { const z = z0 + (top + bot) / 2, w = wid(z), u = (x - sw(z)) / w, a = Math.abs(x - sw(z)) - w, b = Math.abs(z0) - L / 2; return Math.max(a, b, Math.abs(q - 3 * Math.cos(u * 12)) - 4) * 0.6; }, CO, (q) => { const z = q[2] + (top + bot) / 2, w = wid(z), u = (q[1] - sw(z)) / w; if (z < bot + 13 && z > bot + 8) return GD[3]; const a = u * 3.2, b = z / 26; return hyp(a - Math.round(a), (b - Math.round(b)) * 1.6) < 0.2 ? GD[4] : null; }));
    const zt = top - L * 0.62; o.push(slab([X + sw(zt), 28, zt], FR, 30, box2(17, 5, 3), 5, GD), ell([X + sw(zt), 33, zt], FR, [5, 6, 6], BL));
    for (let i = -2; i <= 2; i++) o.push(ell([X + sw(bot) * 1.15 + i * 13, 22, bot - 6 + 1.6 * Math.sin(T * 2 + i)], FR, [6, 6.2, 6.6], i & 1 ? WH : GD)); }
  // поручень и ручки, все качаются вместе, как в повороте
  const ZB = H + 50; o.push(cone([-W - 44, 34, ZB], [W + 44, 34, ZB], 6, 6, ST)); for (const x of [-W - 44, -125, 0, 125, W + 44]) o.push(ell([x, 34, ZB], FR, [9, 9, 9], ST), cone([x, 8, ZB + 4], [x, 34, ZB], 5, 5, ST));
  [-186, -64, 64, 186].forEach((x, i) => { const a = 0.2 * Math.sin(T + i * 0.12) + 0.05 * Math.sin(T * 2 + i), M = spin(a), p = (u: number, v: number): V3 => [x + M.s[0] * u + M.u[0] * v, 36, ZB + M.s[2] * u + M.u[2] * v];
    o.push(slab(p(0, -9), M, 26, box2(6, 15, 3), 4, LE, (q) => (Math.abs(Math.abs(q[1]) - 4) < 0.7 && Math.sin(q[2] * 1.7) > 0 ? CR[3] : null)), slab([x, 36, ZB], M, 16, box2(8, 9, 4), 9, LE));
    const tri: Flat = (u, v) => Math.max(v - 14, Math.abs(u) * 0.86 - 0.5 * v - 12) - 4; o.push(shape(p(0, -39), M, 40, (q, u, v) => (hyp(tri(u, -v), q) - 3.8) * 0.75, i % 2 ? RED : WH)); });
  // компостер с билетом
  { const C: V3 = [W + 24, 24, -H - 6]; o.push(slab(C, FR, 60, box2(25, 34, 7), 15, WH), slab([C[0], 40, C[2] + 12], FR, 30, box2(18, 9, 3), 3, BL), slab([C[0], 43, C[2] + 10], FR, 24, box2(14, 2.4, 1), 2, RUB), slab([C[0], 40, C[2] - 16], FR, 24, box2(15, 9, 3), 3, RED)); const k = Math.max(0, Math.sin(T)) * 5; o.push(slab([C[0] + 1, 44, C[2] + 33 - k], spin(-0.09), 34, (x, z) => Math.max(box2(12, 22, 1)(x, z), 2.4 - hyp(x + 4, z + 6), 2.4 - hyp(x - 4, z + 1), 2.4 - hyp(x + 4, z - 5)), 1.6, GD, (q) => (q[2] > 12 && q[2] < 17 ? RED[2] : null))); o.push(cone([C[0] + 27, 26, C[2] + 4], [C[0] + 36, 30, C[2] + 20 - k * 2.4], 3, 3, ST), ell([C[0] + 37, 31, C[2] + 22 - k * 2.6], FR, [6, 6, 6], RED)); }
  // молоточек на случай, если автобус так и не остановится
  { const x = -W - 24, z = -H - 4; o.push(slab([x, 12, z], FR, 60, box2(23, 36, 7), 5, BL), cone([x, 24, z - 28], [x, 24, z + 16], 4.4, 4, RED), cone([x - 15, 24, z + 17], [x + 12, 24, z + 17], 7, 6, RED), cone([x + 12, 24, z + 17], [x + 21, 24, z + 17], 4.6, 0.8, ST)); for (const q of [-14, 4]) o.push(slab([x, 27, z + q], FR, 18, box2(9, 3, 1.4), 4, ST)); }
  return o;
}
