// Рама «Дотянулся»: слева позвонки и костяная лапа рекса, справа лестница раскопа и рука девочки. Обе тянутся к одной звезде, между ними остаётся чуть-чуть.
import { add, basis, cross, hex, hyp, mix, norm, sub, type Dec, type M3, type Prim, type RGB, type V3 } from '../engine/all';
import { box2, cone, ell, FR, R, shape, slab } from './kit';
const BONE = R('#84506c', '#cc9888', '#f4d4a8', '#fff4d8', '#ffffff'), BONED = R('#5c3458', '#94606c', '#cc9888', '#f4d4a8', '#fff0d0'), WOOD = R('#5c2444', '#b05840', '#e89048', '#ffc880', '#fff0c0'), ROPE = R('#6c3c5c', '#b88468', '#ecc890', '#fff0c8'), COAT = R('#a03c2c', '#dc7c20', '#ffc030', '#ffe874', '#fffbd0'), FACE = R('#a84860', '#e8886c', '#ffc498', '#ffe4c0', '#fff4e0'), MINT = R('#1c6c94', '#30b4b4', '#84f4d0', '#e4fff0', '#ffffff');
const L = [R('#38203c', '#5c2c4c', '#84405c', '#b06070'), R('#6c3440', '#a85840', '#dc8848', '#ffb870'), R('#4c2050', '#702c5c', '#984864', '#c87078'), R('#241c58', '#342c74', '#504894', '#7c78b8')], GREEN = R('#1c4468', '#24686c', '#4c9468', '#a8c464');
export const ink: RGB = hex('#180a2c'), opening = { w: 288, h: 384 };
const n = (x: number, s: number) => { const v = Math.sin(x * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const sm = (x: number, s: number) => { const i = Math.floor(x), f = x - i; return mix(n(i, s), n(i + 1, s), f * f * (3 - 2 * f)); };
export const STAR: V3 = [0, 20, 246];
/** Срез земли: слои по высоте с волной. */
const earth: Dec = (_q, _n, p) => { const x = p[0], z = p[2], w = (sm(x * 0.03, 5) - 0.5) * 12, v = -(z + 196) + w, k = v < 9 ? 0 : v < 27 ? 1 : v < 42 ? 2 : 3, r = [0, 9, 27, 42][k]; if (v - r < 1.3 && k) return L[k][3]; const i = Math.floor(x / 11 + (k & 1) * 0.5), j = Math.floor(z / 7); return n(i + j * 31, 8) > 0.86 ? L[k].slice(1).concat([L[k][3]]) : Math.abs((((v * 1 + sm(x * 0.05, 9) * 9) % 7) + 7) % 7 - 3) < 0.5 && sm(x * 0.09, j) > 0.5 ? L[k][0] : L[k]; };
const spiral = (r: number): Dec => (q) => { const d = hyp(q[1], q[2]), a = Math.atan2(q[2], q[1]), s = (((d / r) * 2.9 - a / 6.283) % 1 + 1) % 1; return s < 0.2 ? BONED[0] : Math.sin(a * 15 - d * 0.5) > 0.5 && d > r * 0.3 ? BONED : BONE; };
export function prims(t: number): Prim[] {
  const o: Prim[] = [], tau = Math.PI * 2, pulse = Math.sin(tau * t), up: V3 = [0, 0, 1];
  // тонкая тёмная кромка у картины
  o.push(shape([0, 0, 0], FR, 262, (f, x, z) => { const a = Math.abs(box2(146, 194)(x, z)) - 3, b = Math.abs(f - 4) - 5; return Math.max(a, b); }, R('#24103c', '#48205c', '#702c68', '#a03c6c')));
  // ——— основание: кусок земли ———
  o.push(shape([0, 4, -224], FR, 212, (f, x, z) => { const Z = z - 224, side = 186 + (sm(Z * 0.09, x > 0 ? 3 : 4) - 0.5) * 16, top = -195 + (Math.abs(x) > 144 ? (Math.abs(x) - 144) * 0.3 : 0) + (sm(x * 0.08, 6) - 0.5) * 3, bot = -248 + (sm(x * 0.05, 7) - 0.5) * 14 + Math.pow(Math.abs(x) / 186, 3) * 16; return Math.max(Math.abs(x) - side, Z - top, bot - Z, Math.abs(f) - 12 - (sm(x * 0.07, 11) + sm(Z * 0.1, 12)) * 4) * 0.6; }, L[1], earth));
  for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, x = s * (150 + n(i, 21) * 36), z = -193 + (Math.abs(x) - 144) * 0.3, h = 6 + n(i, 22) * 9; o.push(cone([x, 12 + n(i, 23) * 8, z - 2], [x + (n(i, 24) - 0.5) * 11, 16, z + h], 1.7, 0.6, GREEN)); }
  o.push(ell([-96, 20, -220], FR, [6, 17, 17], BONE, 0, spiral(17)), ell([-62, 20, -230], FR, [5, 9, 9], BONE, 0, spiral(9)));
  // трилобит и зуб
  o.push(ell([112, 20, -220], basis(Math.PI / 2, 0, 0.3), [6, 12, 17], BONED, 0, (q) => (Math.abs(Math.abs(q[1]) - 4) < 0.7 || (q[2] < 6 && (((q[2] + 40) % 4.4) < 1.2)) ? BONED[0] : q[1] > 0 ? BONE : BONED)));
  for (let i = 0; i < 5; i++) o.push(cone([64 - i * 2.4, 19, -212 - i * 5], [62 - i * 2.4, 19, -218 - i * 5], 6 - i * 1.1, 5.2 - i * 1.1, i ? BONE : BONED, 2));
  // капля в самом низу
  o.push({ ...ell([0, 20, -224], FR, [5, 9, 9], MINT, 4), flat: true }, { ...cone([0, 20, -221], [0, 20, -206], 7, 0.8, MINT, 4), flat: true });
  // ——— слева позвоночник, он же столб ———
  const N = 15; for (let i = 0; i < N; i++) { const u = i / (N - 1), z = -182 + u * 338, x = -165 + Math.sin(u * 5.2) * 3.5, r = 13.5 - u * 3.4, m = basis(0, 0, Math.cos(u * 5.2) * 0.06); void m; o.push(cone([x, 6, z - 2.6], [x, 6, z + 2.6], r, r * 0.9, BONE, 0, (_q, nn, p) => (Math.abs(p[2] - z) < 1 && nn[1] > 0.4 && n(Math.floor(p[0] / 3), i) > 0.5 ? BONED : null)), cone([x, 3, z + 7], [x, 3, z + 17], r * 0.62, r * 0.62, BONED, 0), cone([x - 6, 8, z], [x - r - 13, 10, z - 9], 4.6, 1.6, BONE, 2), ell([x + 2, 15, z], FR, [5, 4, 5], BONE, 3)); }
  /** Кость с шишками. */
  const bone = (a: V3, b: V3, r: number) => { const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], d = norm(sub(b, a)), s = norm(cross(d, [0, 1, 0])); o.push(cone(a, m, r * 1.3, r * 0.78, BONE, 2), cone(m, b, r * 0.78, r * 1.2, BONE, 2)); for (const e of [1, -1]) o.push(ell(add(a, s, e * r * 0.7), FR, [r, r, r], BONE, 2), ell(add(b, s, e * r * 0.65), FR, [r * 0.95, r * 0.95, r * 0.95], BONE, 2)); };
  const wr = 1.6 * pulse, sh: V3 = [-160, 10, 168], el: V3 = [-122, 12, 216], hd: V3 = [-70 + wr, 16, 230 + wr * 0.3]; bone(sh, el, 9); bone(el, hd, 7);
  for (const [a, l] of [[0.42, 34], [-0.32, 31]] as const) { const d: V3 = [Math.cos(a), 0.05, Math.sin(a)], b = add(add(hd, d, 7), up, a * 6), c = add(b, d, l * 0.45), e = add(c, norm([Math.cos(a * 0.5), 0, Math.sin(a * 0.5)]), l * 0.32); o.push(cone(b, c, 5, 4, BONE, 0.5), ell(c, FR, [5.2, 5.2, 5.2], BONE, 1), cone(c, e, 4.4, 3.8, BONE, 0.5), cone(e, add(e, norm([0.9, 0, -a * 0.8]), 15), 5, 0.9, BONED, 0)); }
  // ——— справа лестница раскопа ———
  for (const e of [1, -1]) o.push(cone([165 + e * 14, 4, -190], [165 + e * 12, 4, 182 + e * 5], 5.6, 4.8, WOOD, 0, (_q, _n, p) => (Math.abs((((p[0] * 1.7 + Math.sin(p[2] * 0.05) * 3) % 5) + 5) % 5 - 2.5) < 0.5 && sm(p[2] * 0.08, e + 3) > 0.45 ? WOOD[0] : null)));
  for (let i = 0; i < 12; i++) { const z = -168 + i * 29.5; o.push(cone([146, 11, z + (n(i, 31) - 0.5) * 3], [184, 11, z + (n(i, 32) - 0.5) * 3], 4.6, 4.6, WOOD, 0, (_q, _n, p) => (((p[0] * 0.21 + z) % 3 + 3) % 3 < 0.16 ? WOOD[0] : null))); for (const e of [1, -1]) for (const k of [-1, 1]) o.push(cone([165 + e * 13 - 6, 15.5, z - k * 5], [165 + e * 13 + 6, 15.5, z + k * 5], 2, 2, ROPE, 0.4)); }
  // рука девочки: рукав дождевика и живые пальцы
  const w2 = -1.6 * pulse, s2: V3 = [168, -20, 112], e2: V3 = [130, 8, 206], h2: V3 = [66 + w2, 18, 231 + w2 * 0.2], fold: Dec = (_q, _n, p) => (Math.abs((((p[0] + p[2] * 0.6) % 13) + 13) % 13 - 6) < 0.7 && n(Math.floor(p[2] / 5), 41) > 0.4 ? COAT[1] : null);
  o.push(cone(s2, e2, 15, 14, COAT, 4, fold), cone(e2, [86, 17, 226], 14, 13, COAT, 3, fold), cone([92, 17, 223], [83, 17, 227], 14.6, 14.6, COAT, 0, () => COAT.slice(1).concat([COAT[4]])), cone([84, 17, 227], h2, 8, 8.4, FACE, 2), ell(add(h2, [-1, 0, 0.1], 3), basis(Math.PI / 2, 0, 0), [7, 11, 9.5], FACE, 4));
  for (const [a, l, dz] of [[0.34, 17, 6.5], [0.1, 23, 2], [-0.12, 21, -3], [-0.36, 16, -7]] as const) { const d: V3 = [-Math.cos(a), 0.04, Math.sin(a)], b: V3 = [h2[0] - 9, 19, h2[2] + dz], c = add(b, d, l * 0.55); o.push(cone(b, c, 3.6, 3.3, FACE, 0.7), cone(c, add(c, norm([-Math.cos(a - 0.12), 0, Math.sin(a - 0.12)]), l * 0.5), 3.3, 2.8, FACE, 0.7)); }
  o.push(cone([h2[0] + 1, 22, h2[2] - 5], [h2[0] - 10, 25, h2[2] - 17], 4.2, 3.4, FACE, 1));
  // ——— верхняя балка: под руками, чтобы картине было на чём висеть ———
  o.push(cone([-162, -2, 198], [162, -2, 198], 7.5, 7.5, WOOD, 0, (_q, _n, p) => (Math.abs((((p[2] * 1.3 + Math.sin(p[0] * 0.05) * 3) % 5) + 5) % 5 - 2.5) < 0.5 && sm(p[0] * 0.07, 2) > 0.45 ? WOOD[0] : null)));
  for (const x of [-140, 142]) for (let k = -2; k <= 2; k++) o.push(cone([x + k * 3.6, 5, 190], [x + k * 3.6 + 2, 5, 206], 2.1, 2.1, ROPE, 0.3));
  // ——— звезда: четыре луча, дышит светом ———
  const R1 = 31 + pulse * 2, star = (x: number, z: number) => { const a = Math.abs(x), b = Math.abs(z), s = Math.sqrt(a) + Math.sqrt(b); return (s - Math.sqrt(R1)) * 3.1; }, star2 = (x: number, z: number) => { const a = Math.abs(x + z) / 1.414, b = Math.abs(x - z) / 1.414; return (Math.sqrt(a) + Math.sqrt(b) - Math.sqrt(15 + pulse)) * 2.4; }, M: M3 = FR;
  o.push({ ...slab(STAR, M, 36, (x, z) => Math.min(star(x, z), star2(x, z), hyp(x, z) - 8), 4, MINT, (q) => { const d = Math.min(star(q[1], q[2]), hyp(q[1], q[2]) - 8); return hyp(q[1], q[2]) < 6 || d < -3.4 ? MINT[4] : d < -1.6 ? MINT[3] : MINT[2]; }, 1), flat: true });
  return o;
}
