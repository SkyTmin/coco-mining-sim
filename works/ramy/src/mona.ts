// Рама «Моны Шализы»: раскрытый дорожный сундук. В таком украденная картина пролежала два года. Крышка откинута назад, в подкладке открытки, на углу висит кепка вора.
import { at, clamp, hex, hyp, type Dec, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, R, shape, slab, spin } from './kit';
const LEA = R('#2a0c1c', '#651a28', '#9c3230', '#d8683e', '#ffb070'), LEA2 = R('#1c0816', '#43121f', '#6d2027', '#9c3a30'), GOLD = R('#5a2c12', '#b8701c', '#f0b83a', '#fff0a0', '#ffffff'), AMB = R('#3a1a14', '#8a4a1c', '#d08a30', '#f6c860'), LIN = R('#081c26', '#12343c', '#1f5450', '#3f8468'), LIN2 = R('#0c2a30', '#1c4a4a', '#317060', '#64a878'), WOOD = R('#1e0f16', '#4a2620', '#7e4828', '#b87a3c'), PAPER = R('#8a6a50', '#d0b080', '#f6e4b4', '#fffbe0'), CAP = R('#2a0c1c', '#6a1828', '#b02c30', '#ec6a48'), ROPE = R('#3a2018', '#7a4a28', '#c08a44', '#f0cc80'), STEEL = R('#1c2438', '#48586a', '#90a89a', '#e8f4c8');
export const opening = { w: 256, h: 320 };
export const ink: RGB = hex('#0a0412');
const F = box2(128, 160, 4), OUT = 33, SX = [-66, 66], TOP = 193;
// цифры 1911 для бирки: 3×5
const DIG: Record<string, string> = { '1': '010110010010111', '9': '111101111001111' };
const ink1911 = (x: number, z: number, k: number): boolean => { const u = Math.floor(x / k + 8), v = Math.floor(3 - z / k); if (v < 0 || v > 4 || u < 0 || u > 15) return false; const n = Math.floor(u / 4), c = u % 4; return c < 3 && DIG['1911'[n]][v * 3 + c] === '1'; };
/** Наклейки путешественника: середина, радиус, рисунок. */
const stick = (x: number, z: number): Ramp | RGB | null => {
  { const u = x + 146, v = z - 62, d = hyp(u, v); if (d < 12) return d > 10.4 ? PAPER : v > 3 ? LIN2 : Math.abs(u) < (3 - v) * 0.42 && v > -9 ? hex('#fff0a0') : hex('#d8503a'); } // круглая: гора на закате
  { const u = x - 146, v = z + 78, a = u * 0.94 + v * 0.34, b = v * 0.94 - u * 0.34; if (Math.abs(a) < 11 && Math.abs(b) < 14) { if (Math.abs(a) > 9.4 || Math.abs(b) > 12.4) return PAPER; const w = b > 8 ? 0.7 : b > 1 ? 1.6 : b > -5 ? 3 : 5.4; if (Math.abs(a) < w && !(b < -6 && Math.abs(a) < 2.6)) return hex('#2a1020'); return b > -4 ? hex('#f0b050') : hex('#c8663a'); } } // башня
  { const u = x + 146, v = z + 118, q = Math.abs(u) * 0.9 + Math.abs(v) * 0.62; if (q < 10.5) return q > 8.6 ? PAPER : Math.floor((v + 20) / 4) % 2 ? hex('#e8e0b8') : hex('#2f7fa0'); }
  return null;
};
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [], sw = Math.sin(T) * 0.13, sw2 = Math.sin(T + 1.1) * 0.1;
  // борта: кожа с тиснением и царапинами
  const skin: Dec = (q) => { const [, x, z] = q, d = F(x, z); const s = stick(x, z); if (s) return s as Ramp; if (Math.abs(d - 7) < 0.7 || Math.abs(d - 28) < 0.7) return Math.sin((Math.abs(x) > Math.abs(z) * 0.8 ? z : x) * 0.9) > -0.2 ? AMB : LEA2; if (Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.23 - x * 0.11) > 0.9) return LEA2; return null; };
  o.push(band(F, 2, OUT, 15, LEA, skin), bead(F, OUT - 1, 3.2, 8, LEA2));
  // внутренняя кромка: дерево и латунный кант
  o.push(band(F, -2, 5, 9, WOOD, (q) => (Math.sin((Math.abs(q[1]) > 126 ? q[2] : q[1]) * 0.21 + Math.sin(q[1] * 0.05) * 2) > 0.86 ? [WOOD[0], WOOD[0], WOOD[1], WOOD[2]] : null)), bead(F, 5, 2, 15, GOLD));
  // крышка откинута назад: видна подкладка
  const lid = (x: number, z: number) => { const v = z - TOP, w = 158 - v * 0.12; return Math.max(Math.abs(x) - w, -v, v - 58 + (Math.max(0, Math.abs(x) - w + 12) ** 2) * 0.05) * 0.95; };
  o.push(slab([0, -13, 0], FR, 330, lid, 5, LEA, (q) => { const [, x, z] = q, d = lid(x, z); if (d < -9) { const a = (x + z) / 13, b = (x - z) / 13, fa = Math.abs(a - Math.round(a)), fb = Math.abs(b - Math.round(b)); if (fa < 0.12 && fb < 0.12) return GOLD; return fa < 0.055 || fb < 0.055 ? [LIN[0], LIN[0], LIN[1], LIN[1]] : LIN2; } if (d < -7.6) return GOLD; return Math.abs(d + 3.6) < 0.6 && Math.sin(x * 0.9 + z * 0.9) > -0.2 ? AMB : null; }));
  // карман подкладки: резинка, под ней открытки и портрет усача
  const card = (x: number, z: number, a: number, w: number, h: number, d: Dec): void => { const m = spin(a); o.push(slab([x, -6.5, z], m, 34, box2(w, h, 1), 1.2, PAPER, (q, n, p) => (Math.max(Math.abs(q[1]) - w, Math.abs(q[2]) - h) > -1.8 ? null : d(q, n, p)))); };
  card(-88, 222, 0.16, 20, 15, (q) => { const [, x, z] = q; return z > 3 + Math.sin(x * 0.3) * 2 ? hex('#f0b050') : z > -4 + Math.abs(((x + 30) % 12) - 6) * 0.9 - 2 ? hex('#2f6a68') : Math.sin(z * 2 + x * 0.4) > 0.5 ? hex('#7ac8b8') : hex('#1f4e60'); });
  card(-46, 221, -0.12, 14, 18, (q) => { const [, x, z] = q; if (hyp(x, z - 3) < 7.6) { if (z > 6.6) return hex('#b02c30'); if (Math.abs(z - 4) < 1.7) return hyp(Math.abs(x) - 3, z - 4) < 1.2 ? hex('#fffbe0') : hex('#1a0c1c'); if (Math.abs(z + 0.4 + Math.abs(x) * 0.12) < 1.5 && Math.abs(x) < 6.4) return hex('#1a0c1c'); return hex('#e8b060'); } if (z < -4 && Math.abs(x) < 9) return Math.floor((z + 40) / 2.4) % 2 ? hex('#26305c') : hex('#f0e6c0'); return hex('#c8a05a'); }); // тот самый усач
  card(66, 221, -0.1, 23, 14, (q) => (ink1911(q[1], q[2], 2.6) ? hex('#7a1c28') : Math.abs(q[2] + 10) < 0.8 ? hex('#b89868') : null));
  o.push(shape([0, -4.4, 0], FR, 170, (f, x, z) => Math.max(hyp(f, z - 207.5 - Math.sin(x * 0.05) * 0.8) - 1.7, Math.abs(x) - 146) * 0.9, AMB));
  // петли крышки
  for (const x of [-112, 0, 112]) { o.push(slab([x, 11, 185], FR, 20, box2(11, 7, 2), 5.4, GOLD, (q) => (hyp(Math.abs(q[1]) - 6.4, q[2] + 1) < 1.7 ? [GOLD[0], GOLD[0], GOLD[0], GOLD[1]] : null)), cone([x - 11, 12, 193], [x + 11, 12, 193], 3.6, 3.6, GOLD)); }
  // латунные углы с заклёпками
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    o.push(shape([0, 0, 0], FR, 330, (f, x, z) => { const d = F(x, z), u = 163 - sx * x, v = 195 - sz * z, l = u + v - 46 + Math.sin(clamp(u / 46) * Math.PI) * 5; return Math.max(Math.abs(d - 18.6) - 15.8, Math.abs(f) - 17.4, l * 0.7) * 0.8; }, GOLD, (q) => { const u = 163 - sx * q[1], v = 195 - sz * q[2]; for (const [a, b] of [[8, 8], [26, 8], [8, 26]]) { const d = hyp(u - a, v - b); if (d < 3.1) return d < 1.5 ? GOLD[3] as never : [GOLD[0], GOLD[0], GOLD[1], GOLD[2]]; } const l = u + v - 46 + Math.sin(clamp(u / 46) * Math.PI) * 5; return l > -4 && l < -2 ? [GOLD[0], GOLD[0], GOLD[1], GOLD[1]] : null; }));
  }
  // ремни: сверху целые, снизу расстёгнуты и висят с пряжкой
  for (const [i, x] of SX.entries()) {
    const holes: Dec = (q) => (Math.abs(Math.abs(q[1]) - 6.4) < 0.7 ? LEA2 : null);
    o.push(slab([x, 15, 178], FR, 20, box2(8, 15, 1), 2.6, AMB, holes), slab([x, 15, -178], FR, 20, box2(8, 16, 1), 2.6, AMB, holes));
    const m = spin((i ? sw : sw2) * 0.9, 0), a: V3 = [x, 15, -192]; o.push(slab(at(a, m, [0, 0, -17]), m, 26, (u, v) => Math.max(box2(8, 19, 2)(u, v), (-v + Math.abs(u) * 0.9 - 21) * 0.7), 1.8, AMB, (q) => (hyp(q[1], ((q[2] + 40) % 9) - 4.5) < 1.3 && q[2] < 4 ? LEA2[0] as never : Math.abs(Math.abs(q[1]) - 6.4) < 0.7 ? LEA2 : null)));
    o.push(shape([x, 19, -171], FR, 18, (f, u, v) => hyp(box2(10, 7.5, 2)(u, v), f) - 1.9, GOLD), cone([x, 20, -179], [x, 21, -165], 1.3, 1.1, GOLD));
  }
  // накладка замка и ключ на верёвочке
  o.push(slab([0, 15, -178], FR, 26, (x, z) => Math.min(box2(15, 11, 3)(x, z), hyp(x, z + 9) - 10), 3, GOLD, (q) => (hyp(q[1], q[2] - 1) < 3 || (Math.abs(q[1]) < 1.3 && q[2] < 1 && q[2] > -8) ? ink : hyp(Math.abs(q[1]) - 11, q[2] - 7) < 1.5 ? [GOLD[0], GOLD[0], GOLD[1], GOLD[1]] : null)));
  // ручки по бокам
  for (const s of [1, -1]) { const P: V3[] = [[s * 161, 10, 24], [s * 173, 13, 17], [s * 176, 14, 0], [s * 173, 13, -17], [s * 161, 10, -24]]; for (let i = 1; i < P.length; i++) o.push(cone(P[i - 1], P[i], i === 1 ? 3.6 : 4.8, i === 4 ? 3.6 : 4.8, LEA2, 1.5, (q, n, p) => { void q; void n; return Math.sin(p[2] * 0.9) > 0.8 ? AMB : null; })); for (const z of [24, -24]) o.push(slab([s * 157, 13, z], FR, 14, box2(7, 6, 2), 4, GOLD, (q) => (hyp(q[1], q[2]) < 1.8 ? [GOLD[0], GOLD[0], GOLD[1], GOLD[1]] : null))); }
  { // бирка на правой ручке
    const a: V3 = [176, 19, -2], m = spin(sw * 1.5), k = at(a, m, [0, 0, -12]); o.push(cone(a, k, 1, 1, ROPE), slab(at(k, m, [0, 0, -19]), m, 30, (x, z) => Math.max(box2(17, 19, 2)(x, z), (z + Math.abs(x) - 26) * 0.7, 2.6 - hyp(x, z - 14)), 1.5, PAPER, (q) => (hyp(q[1], q[2] - 14) < 4.4 ? GOLD : ink1911(q[1], q[2] + 1, 1.9) ? hex('#7a1c28') : Math.abs(q[2] + 13) < 0.7 && Math.abs(q[1]) < 11 ? hex('#b89868') : null))); }
  { // ключ на левой
    const a: V3 = [-176, 19, -2], m = spin(sw2 * 1.7), k = at(a, m, [0, 0, -18]); o.push(cone(a, k, 1, 1, ROPE), shape(at(k, m, [0, 0, -6]), m, 12, (f, x, z) => hyp(hyp(x, z) - 5, f) - 1.9, STEEL), cone(at(k, m, [0, 0, -11]), at(k, m, [0, 0, -31]), 1.9, 1.9, STEEL), slab(at(k, m, [4, 0, -28]), m, 9, (x, z) => Math.max(box2(4, 4, 0.5)(x, z), -Math.max(Math.abs(z) - 1, 1 - x)), 1.6, STEEL)); }
  { // кепка вора на углу крышки
    const c: V3 = [140, 6, 233], m = spin(-0.3 + sw * 0.12); o.push(ell(at(c, m, [0, 0, 3]), m, [15, 27, 11.5], CAP, 0, (q) => (Math.abs(q[1] - 7 + q[2] * 0.4) < 0.7 || Math.abs(q[1] + 10 - q[2] * 0.4) < 0.7 ? [CAP[0], CAP[0], CAP[1], CAP[2]] : null)), slab(at(c, m, [-1, 3, -6.5]), m, 26, box2(19, 3.4, 3), 12, CAP, (q) => (Math.abs(q[2] - 2) < 0.6 ? CAP[0] as never : null)), ell(at(c, m, [-15, 8, -8.5]), m, [13, 14, 3.4], LEA2, 1), ell(at(c, m, [2, 0, 14.6]), m, [3.4, 3.4, 2.6], GOLD)); }
  return o;
}
