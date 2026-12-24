// Рама «Прищура»: четыре рулона обоев. В рулонах прячется его родня: хамелеоны закрашены в узор, видны только глаза.
// Они открываются по очереди и косятся на картину. Семья умеет лучше.
import { at, hex, hyp, type Prim, type RGB, type V3 } from '../engine/all';
import { band, box2, cone, ell, FR, R, shape, slab, spin } from './kit';
const C = '#14606c #1c8080 #f07868 #ffd090 #682464 #8c3478 #b04c88 #1c2468 #30409c #f4e4b8 #7c1c40 #a82c48 #1c5850 #e8b040 #2c0c38 #c86418 #e88c28 #fcc048 #5c2424'.split(' ').map(hex), m = (a: number, b: number) => ((a % b) + b) % b;
const BR = R('#78341c', '#b86c1c', '#f0ac30', '#ffe070', '#fffcd0'), WD = R('#4c1c40', '#843c48', '#bc6c50', '#e8a068', '#fcd49c'), PAP = R('#a890a8', '#e8dcc8', '#fff8e4', '#ffffff', '#ffffff'), INK = R('#1c0a34', '#1c0a34', '#2c1450', '#44246c', '#5c3c88'), RED = R('#600c38', '#a01c40', '#e03c48', '#ff7c68', '#ffc8b0'), ST = R('#403c80', '#7070b0', '#a8b0dc', '#e0ecfc', '#ffffff'), GR = R('#0c5c50', '#189c58', '#68d840', '#c4f848', '#f8ffb0'), FUR = R('#a86030', '#e09c50', '#fcd080', '#fff0b8', '#ffffff'), GLS = R('#208868', '#48c878', '#98f090', '#d8ffb8', '#ffffff');
export const opening = { w: 448, h: 384 }; export const ink: RGB = hex('#1c0a34');
const W = 224, H = 192, F = box2(W, H, 2);
/** Узоры: 0 цветы, 1 полоска, 2 горох, 4 зигзаг. */
const pat = (i: number, x: number, y: number): RGB => {
  if (i === 0) { const r = Math.floor(y / 26), a = m(x + (r & 1) * 15, 31) - 15, b = m(y, 26) - 13, d = Math.hypot(a, b), g = Math.atan2(b, a); return C[d < 2.6 ? 3 : d < 6.4 + 2.6 * Math.cos(g * 5 + r) ? 2 : Math.abs(a - 11) + Math.abs(b - 9) < 3 ? 1 : 0]; }
  if (i === 1) { const k = m(x, 22); return C[k < 10 ? 4 : k < 12 ? 6 : k < 20 ? (Math.hypot(k - 15.5, m(y, 20) - 10) < 2.6 ? 6 : 5) : 6]; }
  if (i === 2) { const r = Math.floor(y / 15), a = m(x + (r & 1) * 9, 18) - 9, b = m(y, 15) - 7.5; return C[Math.hypot(a, b) < 4.3 ? 9 : 7]; }
  const z = m(y + Math.abs(m(x, 28) - 14), 24); return C[z < 5 ? 18 : z < 9 ? 17 : z < 17 ? 15 : 16];
};
/** Свет на рулоне: четыре ступени, тень в фиолетовый. */
const lit = (c: RGB, s: number): RGB => (s > 0.86 ? c.map((v) => v + (255 - v) * 0.45) : s > 0.55 ? c.map((v) => v + (255 - v) * 0.16) : s > -0.35 ? c : s > -0.75 ? [c[0] * 0.72, c[1] * 0.62, c[2] * 0.82] : [c[0] * 0.48, c[1] * 0.38, c[2] * 0.6]).map(Math.round) as unknown as RGB;
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [], Rr = 25;
  o.push(band(F, -3, 8, 6, BR));
  // рулоны: два стоят, два лежат
  const roll = (a: V3, b: V3, i: number) => { const v = Math.abs(a[0] - b[0]) < 1, M = R(...['#1c0a34', '#604080', '#a080b0', '#d8c0d8', '#ffffff']); o.push(cone(a, b, Rr, Rr, M, 0, (q) => { const c = v ? q[0] - a[0] : q[2] - a[2], u = Math.asin(Math.max(-1, Math.min(1, c / Rr))) * Rr, w = c / Rr, s = v ? -w * 0.9 + 0.35 : w * 0.95 + 0.1; return lit(v ? pat(i, u + 200, 400 - q[2]) : pat(i, q[0] + 400, 200 - u), s); }));
    for (const [p, d] of [[a, -1], [b, 1]] as [V3, number][]) { const e: V3 = v ? [p[0], p[1], p[2] + d * (Rr - 5)] : [p[0] + d * (Rr - 5), p[1], p[2]]; const f = shape(e, FR, 40, (q, x, z) => { const ax = v ? z : x, rr = hyp(v ? x : z, q); return Math.max(rr - Rr - 1.5, Math.abs(ax) - 7); }, PAP, (q) => (m(Math.floor((v ? q[2] : q[1]) + 7), 3) === 0 ? PAP[1] : null)); o.push(f, cone(e, v ? [e[0], e[1], e[2] + d * 15] : [e[0] + d * 15, e[1], e[2]], 11, 9, BR)); } };
  roll([-W - 28, 10, -H + 6], [-W - 28, 10, H + 10], 0); roll([W + 28, 10, -H + 6], [W + 28, 10, H + 10], 4); roll([-W - 14, 22, H + 30], [W + 14, 22, H + 30], 1); roll([-W - 26, 22, -H - 30], [W + 26, 22, -H - 30], 2);
  // хвост нижнего рулона свисает волной
  o.push(slab([70, 20, -H - 62], FR, 90, (x, z) => Math.max(Math.abs(x) - 62, Math.abs(z) - 20 - 3 * Math.sin(x / 12 + T)), 2, PAP, (q) => (q[2] < -13 + 3 * Math.sin(q[1] / 12 + T) ? null : lit(pat(2, q[1] + 470, 262 - q[2]), q[2] > 8 ? -0.9 : 0)), 1), cone([10, 24, -H - 82], [130, 24, -H - 82], 4.5, 4.5, PAP));
  // родня в узоре: гребень, башенка глаза и зрачок; веко открывается в свою очередь
  const kin = (x: number, y: number, z: number, i: number, ph: number, r: number, dir: number) => { const u = m(t - ph, 1), op = u < 0.3 ? Math.min(1, u / 0.03, (0.3 - u) / 0.03) : 0, look = u < 0.1 ? -1 : u < 0.2 ? 1 : 0, c: V3 = [x, y, z], v = i === 0 || i === 4, own = (q: V3): RGB => lit(v ? pat(i, q[1] + x + 230, 400 - z - q[2]) : pat(i, x + q[1] + 400, 200 - (z - (i === 1 ? H + 30 : -H - 30)) - q[2]), 0.3 + 0.8 * (q[2] - q[1] * 0.4) / r);
    o.push(shape(c, FR, r * 1.6, (f, a, b) => (hyp(hyp(f, a), b) - r) * 0.95, INK, own)); for (let k = 0; k < 5; k++) { const g = 0.7 + k * 0.45; o.push(cone([x + Math.cos(g) * r * 0.95, y - 1, z + Math.sin(g) * r * 0.95], [x + Math.cos(g + 0.15) * (r + 5), y - 1, z + Math.sin(g + 0.15) * (r + 5)], 2.4, 0.7, INK, 0, (q) => lit(v ? pat(i, q[0] + 230, 400 - q[2]) : pat(i, q[0] + 400, 200 - (q[2] - (i === 1 ? H + 30 : -H - 30))), 0.4))); }
    const e: V3 = [x + dir * 2, y + r * 0.72, z]; o.push(ell(e, FR, [r * 0.42, r * 0.62, 0.6 + op * r * 0.52], op > 0.1 ? PAP : INK)); if (op > 0.4) o.push(ell([e[0] + look * r * 0.24 + dir * 1.4, e[1] + r * 0.3, e[2] - 0.6], FR, [r * 0.24, r * 0.3, r * 0.32 * op], INK), ell([e[0] + look * r * 0.24 + dir * 1.4 - 1.6, e[1] + r * 0.52, e[2] + 1.6], FR, [1, 1.4, 1.4], PAP)); };
  kin(-W - 24, 32, 60, 0, 0.05, 13, 1); kin(W + 25, 32, -10, 4, 0.38, 14, -1); kin(-40, 42, H + 34, 1, 0.68, 12, 1); kin(-120, 42, -H - 26, 2, 0.22, 12, 1); kin(-88, 42, -H - 26, 2, 0.24, 9, 1);
  // малярный валик
  { const mm = spin(-0.5), c: V3 = [W + 46, 40, H + 4], P = (x: number, z: number): V3 => at(c, mm, [0, x, z]); o.push(cone(P(-17, 16), P(17, 16), 9.5, 9.5, FUR, 0, (q) => (Math.sin(q[0] * 1.9 + Math.sin(q[2]) * 2) > 0.8 ? FUR[1] : null)), cone(P(17, 16), P(27, 16), 2, 2, ST), cone(P(27, 16), P(27, 0), 2, 2, ST), cone(P(27, 0), P(0, -4), 2, 2, ST), cone(P(0, -4), P(0, -14), 2.2, 2.2, ST), cone(P(0, -14), P(0, -46), 5, 6.4, RED)); }
  // ножницы щёлкают
  { const a = 0.24 + 0.2 * Math.abs(Math.sin(T * 2)), c: V3 = [-W - 44, 40, -H + 30]; for (const s of [-1, 1]) { const mm = spin(0.35 + s * a), P = (x: number, z: number): V3 => at(c, mm, [s * 1.6, x, z]); o.push(slab(P(0, 24), mm, 34, (x, z) => Math.max(Math.abs(x) - 5.5 + (z + 26) * 0.085, Math.abs(z) - 26), 1.7, ST, (q) => (q[1] * s < -1.6 ? ST[3] : null)), cone(P(0, 0), P(s * 7, -12), 3, 3, RED), shape(P(s * 12, -23), mm, 24, (f, x, z) => hyp(hyp(x / 0.8, z) - 11, f) - 3.2, RED)); } o.push(ell([c[0], c[1] + 4, c[2]], FR, [2, 3.4, 3.4], BR)); }
  // уровень: пузырёк бегает, рама висит чуть криво
  { const c: V3 = [70, 47, H + 30], mm = spin(-0.03), P = (x: number, z: number, f = 0): V3 => at(c, mm, [f, x, z]), b = 13 * Math.sin(T); o.push(slab(c, mm, 62, box2(52, 10, 3), 5, BR, (q) => (Math.abs(Math.abs(q[1]) - 38) < 1.2 ? BR[0] : null), 2), cone(P(-20, 0, 4), P(20, 0, 4), 5.6, 5.6, GLS), ell(P(b, 1.6, 9), FR, [2, 5, 2.8], PAP)); for (const s of [-1, 1]) o.push(cone(P(s * 8, -5, 8), P(s * 8, 5, 8), 0.9, 0.9, INK), ell(P(s * 38, 0, 5), FR, [1.4, 4.6, 4.6], INK)); }
  // рулетка
  { const c: V3 = [W - 10, 48, -H - 26]; o.push(slab(c, FR, 34, box2(18, 17, 6), 9, GR, (q) => (hyp(q[1], q[2]) < 10.5 && hyp(q[1], q[2]) > 8 ? GR[0] : hyp(q[1], q[2]) < 5 ? BR[2] : null), 3)); const L = 46 + 14 * Math.sin(T); o.push(slab([c[0] + 16 + L / 2, 47, c[2] - 13], FR, L, box2(L / 2, 3.6), 1, BR, (q) => (m(q[1] + L / 2, 5) < 1.1 && q[2] > -0.5 ? INK[0] : BR[3]), 0.4), slab([c[0] + 16 + L, 48, c[2] - 15], FR, 10, box2(1.6, 6), 2, ST)); }
  // ярлык
  { const a = 0.12 * Math.sin(T + 1), mm = spin(a), p: V3 = [-W + 24, 48, H + 14], P = (x: number, z: number): V3 => at(p, mm, [0, x, z]); o.push(cone(p, P(0, -16), 0.9, 0.9, INK), slab(P(0, -34), mm, 34, (x, z) => Math.max(Math.abs(x) - 15, Math.abs(z) - 19, Math.abs(x) + z - 25), 1.6, PAP, (q) => { const x = q[1], z = q[2]; if (hyp(x, z - 13) < 2.4) return INK[0]; return hyp(x + 5, z - 2) < 4 || hyp(x - 5, z + 11) < 4 ? (hyp(x + 5, z - 2) < 1.6 || hyp(x - 5, z + 11) < 1.6 ? null : RED[2]) : Math.abs(x * 0.86 - (z + 4.5) * 0.5) < 1.2 && Math.abs(z + 4.5) < 9.5 ? RED[2] : null; }, 0.6)); }
  void WD; return o;
}
