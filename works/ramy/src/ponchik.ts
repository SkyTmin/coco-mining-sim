// Рама «Пончика и Шустрика»: из живого бамбука, связанного красным шнуром. Хозяин её уже погрыз: справа сверху выеден целый кусок, и дыру залатали поварёшкой. Наверху его шлем-кастрюля, внизу пароварка: крышка приподнимается, оттуда смотрят.
import { add, at, clamp, hex, hyp, mix, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, R, shape, slab, spin } from './kit';
const GR = R('#0c3c1c', '#1c7430', '#3cb040', '#8ce454', '#e4ffa0'), GD = R('#0c3034', '#125848', '#209058', '#58cc74', '#c0f8b0'), YL = R('#54380c', '#94701c', '#d0b038', '#f4e070', '#fffcc8'), PULP = R('#a08848', '#dcc87c', '#fcf0b8', '#fffce4', '#ffffff');
const RED = R('#4c0818', '#981824', '#e03430', '#ff7458', '#ffc8a0'), LAC = R('#2c0418', '#600c20', '#a81c28', '#e0442c', '#ff9450'), BR = R('#5c2410', '#ac6414', '#f0ac28', '#ffe484', '#fffce0'), DARK = R('#0c0818', '#1c1430', '#342450', '#584080', '#9478bc');
const STEEL = R('#30305c', '#5c6498', '#a0b0d4', '#e4ecfc', '#ffffff'), WOOD = R('#48200c', '#884414', '#cc7c2c', '#f4b45c', '#ffe4a4'), BASK = R('#5c3008', '#a4681c', '#dca43c', '#fcdc7c', '#fff8c8'), GOLD = R('#7c2c04', '#c86410', '#f8a020', '#ffd858', '#fff8b0'), BUN = R('#b08478', '#e4c4a8', '#fcecd4', '#fffaf0', '#ffffff'), CHIL = R('#58081c', '#b01420', '#f03c28', '#ff9868', '#ffe0c0'), GARL = R('#745c84', '#b8a4c4', '#ece0ec', '#ffffff', '#ffffff');
export const opening = { w: 448, h: 336 };
export const ink: RGB = hex('#0a0616');
const F = box2(224, 168, 4), n = (x: number, y = 0) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Стебель: колена с перетяжками, полоса света вдоль, крапинки и волокна. */
function stalk(o: Prim[], a: V3, b: V3, r: number, M: Ramp, s: number, end0 = true, end1 = true): void {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map((v) => v / L) as V3, m = Math.max(1, Math.round(L / 62)); let p = 0; const P = (k: number): V3 => add(a, u.map((v) => v * k) as V3);
  for (let i = 0; i < m; i++) {
    const q = i === m - 1 ? L : ((i + 1 + (n(s, i) - 0.5) * 0.35) * L) / m, l = q - p, p0 = p, hor = Math.abs(u[0]) > Math.abs(u[2]), dec: Dec = (w) => { const x = (w[0] - a[0]) * u[0] + (w[1] - a[1]) * u[1] + (w[2] - a[2]) * u[2] - p0, v = hor ? w[2] - a[2] : w[0] - a[0], g = n(Math.floor(x / 6) + s * 7 + i * 31, Math.floor(v / 1.5)); return x < 4.6 ? [M[0], M[0], M[0], M[1]] : x < 7 || x > l - 6 ? [M[1], M[2], M[3], M[4]] : g > 0.9 ? [M[0], M[0], M[1], M[1]] : g < 0.07 ? [M[2], M[2], M[3], M[3]] : [M[0], M[1], M[2], v * (hor ? 1 : -1) > r * 0.1 && v * (hor ? 1 : -1) < r * 0.55 ? M[3] : M[2]]; };
    o.push(cone(P(p), P(q), r, r * 0.97, M, 0, dec)); if (i) { o.push(shape(P(p), FR, r + 6, (f, x, z) => hyp(hyp(f, hor ? z : x) - r + 0.2, hor ? x : z) - 2.5, M, () => [M[1], M[3], M[4], M[4]])); } p = q;
  }
  for (const [k, on, g] of [[0, end0, -1], [L, end1, 1]] as const) if (on) { o.push(cone(P(k - g * 2), P(k + g * 1.4), r + 0.9, r + 0.7, M, 1), ell(P(k + g * 1), FR, [Math.abs(u[0]) > 0.5 ? 1.6 : r * 0.72, r * 0.72, Math.abs(u[2]) > 0.5 ? 1.6 : r * 0.72], PULP)); }
}
/** Листья пучком: три-четыре пера, дышат на сквозняке. */
function leaves(o: Prim[], c: V3, dir: number, k: number, T: number, s: number, cnt = 3): void {
  for (let i = 0; i < cnt; i++) { const a = dir + (i - (cnt - 1) / 2) * 0.62 + Math.sin(T + s + i * 1.3) * 0.09, l = (40 - Math.abs(i - (cnt - 1) / 2) * 6) * k, m = spin(a), M = (i + s) & 1 ? GR : GD; o.push(slab(at(c, m, [2 + i * 1.6, 0, l * 0.55]), m, l, (x, z) => { const h = z / (l * 0.55); return Math.max(Math.abs(x) - 5.6 * k * Math.pow(Math.max(0, 1 - Math.abs(h + 0.18) ** 2.2), 0.8), Math.abs(z) - l * 0.55); }, 1.3, M, (q) => (Math.abs(q[1]) < 0.7 ? [M[3], M[3], M[4], M[4]] : q[1] > 0 ? [M[1], M[2], M[2], M[3]] : [M[0], M[1], M[2], M[2]]), 0.6)); }
}
/** Обмотка шнуром вокруг пары стеблей: витки, узел и кисть. */
function lash(o: Prim[], c: V3, a: number, w: number, r: number, T: number, tail: boolean, s = 0): void {
  const m = spin(a); for (let i = -2; i <= 2; i++) o.push(cone(at(c, m, [r + 1, -w, i * 4.2 + 1.2]), at(c, m, [r + 1, w, i * 4.2 - 1.2]), 2.5, 2.5, RED, 1, (q) => (mod(q[0] + q[1] * 1.2 + i, 5) < 1.4 ? [RED[0], RED[1], RED[1], RED[2]] : null)));
  if (!tail) return; const k = at(c, m, [r + 5, 0, 0]); o.push(ell(k, spin(0.4), [4, 5.6, 5], RED, 1, (q) => (Math.abs(q[1] + q[2] * 0.5) < 1 ? RED[1] : null)));
  for (const g of [-1, 1]) { const e = Math.sin(T + s + g) * 1.6, p1: V3 = [k[0] + g * 7 + e * 0.5, k[1] + 2, k[2] - 12], p2: V3 = [k[0] + g * 8 + e, k[1] + 2, k[2] - 22]; o.push(cone(k, p1, 1.7, 1.7, RED), cone(p1, add(p1, [0, 0, -3]), 2.6, 2.6, BR), cone(add(p1, [0, 0, -3]), p2, 2.4, 4, RED, 0, (q) => (mod(q[1] * 1.1 + 40, 2.2) < 0.9 ? RED[1] : null))); }
}
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [];
  // ——— красный лаковый кант у самой картины: золотой меандр ———
  o.push(band(F, -3, 13, 6, LAC, (q) => { const x = q[1], z = q[2], d = F(x, z), side = Math.abs(x) / 224 > Math.abs(z) / 168, s = side ? z : x, k = mod(s + 6, 24), e = d - 1.5; if (e < 0.4 || e > 9.2) return null; const g = (k < 1.9) || (e > 7.4 && k < 14) || (k > 12.2 && k < 14 && e > 2.6) || (e < 4.2 && e > 2.4 && k > 5.5 && k < 14) || (k > 5.5 && k < 7.3 && e > 2.4 && e < 6) || (e < 2.2 && (k < 1.9 || k > 17)) || (k > 17 && k < 18.8); return g ? [BR[1], BR[2], BR[2], BR[3]] : null; }), bead(F, -1.8, 1.9, 6, BR), bead(F, 13, 2.2, 4, BR));
  // ——— стебли: по два на сторону, концы торчат за углы ———
  const zi = 192, zo = 211, xi = 249, xo = 268;
  stalk(o, [-300, 0, zi], [296, 0, zi], 9, GR, 1); stalk(o, [-286, -3, zo], [112, -3, zo], 8, GD, 2, true, false);
  stalk(o, [-292, 0, -zi], [302, 0, -zi], 9, GD, 3); stalk(o, [-304, -3, -zo], [288, -3, -zo], 8.4, YL, 4);
  stalk(o, [-xi, 7, 236], [-xi, 7, -240], 9, GD, 5); stalk(o, [-xo, 4, 224], [-xo, 4, -232], 8, YL, 6);
  stalk(o, [xi, 7, 228], [xi, 7, -244], 9, GR, 7); stalk(o, [xo, 4, 58], [xo, 4, -228], 8.2, GD, 8, false, true);
  // ——— погрызено: рваные концы с мякотью и следами зубов ———
  const bite = (c: V3, a: number, r: number, M: Ramp, s: number) => { const m = spin(a), P = (f: number, x: number, z: number) => at(c, m, [f, x, z]);
    o.push(shape(c, m, 26, (f, x, z) => { const e = 10 + Math.sin(x * 0.9 + s) * 1.2 - Math.max(0, 6.2 - hyp(x - r * 0.45, z - 13)) * 1.2 - Math.max(0, 5.4 - hyp(x + r * 0.5, z - 11)) * 1.2; return Math.max(hyp(f, x) - r, z - e, -z - 8) * 0.7; }, M, (q) => (q[2] > 1.5 + Math.sin(q[1] * 1.4 + s) * 1.6 ? (mod(q[1] * 1.3 + 30, 3.2) < 1 ? [PULP[0], PULP[1], PULP[1], PULP[2]] : PULP.slice(0, 4)) : null)));
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * r * 0.5; o.push(cone(P(r * 0.5, x, 3), P(r * 0.5 + 2, x * 1.5 + (n(i, s) - 0.5) * 4, 14 + n(i, s + 2) * 7), 1.5, 0.4, PULP)); } };
  bite([114, -3, zo], -Math.PI / 2 + Math.PI, 8.4, GD, 1); bite([xo, 4, 60], 0, 8.4, GD, 3);
  // надкус на внутреннем стебле
  for (const [x, z] of [[206, zi + 9], [215, zi + 8], [224, zi + 9.5]] as const) o.push(ell([x, 5, z - 1], FR, [6.5, 5.4, 5], PULP, 1, (q) => (mod(q[1] * 1.2 + q[2] + 30, 3) < 0.9 ? PULP[1] : null)));
  // ——— заплатка: поварёшка на двух обмотках ———
  { const a: V3 = [262, 14, 38], b: V3 = [296, 16, 176]; const d = Math.atan2(-(b[0] - a[0]), b[2] - a[2]), m = spin(d); void m; o.push(cone(a, b, 4.6, 3.7, WOOD, 1, (q) => (mod(q[1] * 1.4 + Math.sin(q[0] * 0.12) * 2 + 40, 4) < 1 ? [WOOD[0], WOOD[1], WOOD[1], WOOD[2]] : null))); const h: V3 = add(b, [5, 1, 21]), hm = spin(d); o.push(shape(h, hm, 32, (f, x, z) => Math.max((hyp(x / 17, z / 23, f / 8) - 1) * 8, -((hyp(x / 13, (z - 1) / 18.5, (f - 7) / 7.5) - 1) * 7.5)), WOOD, (q) => (hyp(q[1] / 13, (q[2] - 1) / 18.5) < 1 && q[0] > 0 ? [WOOD[0], WOOD[1], WOOD[1], WOOD[2]] : mod(q[1] * 0.8 + 40, 5) < 0.9 ? WOOD[2] : null)), ell(add(a, [-1, 0, -3]), FR, [5.6, 5.6, 6.4], WOOD, 1)); lash(o, [xo - 3, 8, 47], -0.1, 13, 11, T, true, 2); lash(o, [272, 10, 88], -0.24, 9, 9, T, false); }
  // ——— узлы на углах ———
  for (const [x, z, s] of [[-258, 201, 0], [257, 198, 1], [-258, -201, 2], [258, -201, 3]] as const) for (const g of [1, -1]) lash(o, [x, 8 + (g > 0 ? 2 : 0), z], g * Math.PI * 0.25, 19, 9, T, g > 0 && s !== 1, s);
  // ——— листья ———
  leaves(o, [-160, 10, 214], 0.5, 1, T, 1, 4); leaves(o, [-206, 8, 216], -0.35, 0.8, T, 4); leaves(o, [-278, 12, 96], 1.5, 0.95, T, 2, 4); leaves(o, [276, 12, -84], -1.35, 1, T, 3, 4); leaves(o, [276, 12, -150], -2, 0.75, T, 6); leaves(o, [150, 10, -216], Math.PI + 0.4, 0.8, T, 5, 3); leaves(o, [176, 8, 203], -0.55, 0.62, T, 7, 2);
  // ——— слева связка: перцы и чеснок ———
  { const top: V3 = [-264, 17, 62], sw = Math.sin(T) * 0.035, m = spin(sw), P = (f: number, x: number, z: number) => at(top, m, [f, x, z]); o.push(cone(P(0, 0, 14), P(0, 0, -118), 1.6, 1.6, WOOD, 0), ell(P(2, 0, 14), FR, [3.6, 4.4, 4.4], BR)); for (let i = 0; i < 9; i++) { const g = i & 1 ? 1 : -1, z = -4 - i * 12; if (i % 3 === 1) { const c = P(5, g * 7, z - 2); o.push(ell(c, spin(g * 0.3), [8, 8.6, 8], GARL, 1, (q) => (Math.abs(mod(q[1] + 30, 5) - 2.5) < 0.5 ? GARL[1] : null)), cone(at(c, spin(g * 0.3), [0, 0, 6]), at(c, spin(g * 0.3), [0, -g * 2, 13]), 2.6, 1, GARL)); } else { const a = P(4, g * 3, z + 3), b = P(6, g * 11, z - 7), c = P(5, g * 13, z - 20); o.push(cone(a, add(a, [g * 2, 0, -2]), 4.2, 4.6, GR, 1), cone(a, b, 4.2, 4.6, CHIL, 1), cone(b, c, 4.6, 0.7, CHIL, 1)); } } }
  // ——— наверху шлем-кастрюля: решётка забрала, половник вместо плюмажа ———
  { const e = Math.sin(T) * 1.2, c: V3 = [0, 16, 212 + Math.abs(e) * 0.4], m = spin(e * 0.018), P = (f: number, x: number, z: number) => at(c, m, [f, x, z]); const pot = (f: number, x: number, z: number) => Math.max(hyp(f, x) - 37, z - 18, -z - 14);
    for (const g of [1, -1]) { const mm = spin(g * 0.95); void mm; const q0 = P(-6, -g * 34, -14), q1 = P(-6, g * 52, 34); if (g > 0) { o.push(cone(q0, q1, 3.8, 3.4, WOOD, 1), ell(P(-6, 61, 39), spin(-1.05), [6, 11, 15], WOOD)); } else { o.push(cone(q0, q1, 3.6, 3.6, WOOD, 1), slab(P(-6, -62, 41), spin(1.05), 26, box2(13, 17, 3), 2, STEEL, (q) => (q[1] < -9 ? STEEL[4] : hyp(q[1] - 7, q[2] - 11) < 2.4 ? DARK[0] : null))); } }
    o.push(shape(c, m, 48, (f, x, z) => pot(f, x, z) * 0.8 - 1, STEEL, (q) => (q[2] > 14 ? STEEL[3] : Math.abs(q[2] - 6) < 1 ? [STEEL[0], STEEL[0], STEEL[1], STEEL[1]] : null)), shape(P(0, 0, -13), m, 52, (f, x, z) => hyp(hyp(f, x) - 38.5, z) - 3, STEEL), shape(P(0, 0, 18), m, 50, (f, x, z) => (hyp(f / 36, x / 36, z / 15) - 1) * 13, STEEL, (q) => (hyp(q[1] + 12, q[2] - 8) < 4 ? STEEL[4] : null)), ell(P(0, 0, 34), FR, [5, 5, 4.4], BR));
    for (let i = -3; i <= 3; i++) { const a = i * 0.36; o.push(ell(P(Math.cos(a) * 38, Math.sin(a) * 38, 0), FR, [2, 2.2, 2.2], BR)); }
    for (const g of [1, -1]) o.push(shape(P(0, g * 43, 0), m, 16, (f, x, z) => hyp(Math.max(Math.abs(x) - 3, 0) + 0, hyp(f, z) - 6) - 2.4, WOOD));
    { const k = Math.sin(T * 2) * 0.05, mm = spin(k + e * 0.018); const b = P(0, 0, 37); o.push(cone(b, at(b, mm, [0, 0, 24]), 2, 2, STEEL), shape(at(b, mm, [0, 0, 30]), mm, 18, (f, x, z) => Math.max(hyp(f, x, z - 5) - 12, z - 4, -(hyp(f, x, z - 6) - 9.6)), STEEL)); }
    // уши торчат из-под кастрюли
    for (const g of [1, -1]) { const q = P(-8, g * 40, -10), tw = Math.max(0, Math.sin(T * 3 + g)) * 0.12, em = spin(-g * (0.9 + tw)); o.push(ell(at(q, em, [0, 0, 8]), em, [7, 13, 13], DARK, 1, (w) => (hyp(w[1], w[2] + 1) < 7.4 ? R('#7c4470', '#b46c90', '#e8a0ac', '#ffd0cc')[w[2] > 0 ? 2 : 1] : null))); for (let i = -2; i <= 2; i++) { const a = i * 0.42, u = at(q, em, [0, Math.sin(a) * 11, 8 + Math.cos(a) * 11]); o.push(cone(u, at(q, em, [1, Math.sin(a) * 19, 8 + Math.cos(a) * 19]), 3.6, 0.5, DARK)); } } }
  // ——— внизу пароварка: крышка приподнимается, внутри зелёные глаза ———
  { const c: V3 = [0, 22, -215], up = clamp(Math.sin(T) * 1.7 - 0.5), lift = up * 12, bask: Dec = (q) => { const a = Math.atan2(q[1], Math.max(0.1, q[0])) * 14, k = Math.floor(a / 4), v = Math.floor((q[2] + 40) / 3.4); return mod(k + v, 2) ? [BASK[0], BASK[0], BASK[1], BASK[2]] : [BASK[1], BASK[2], BASK[3], BASK[3]]; }, tub = (z: number, r: number, h: number) => { o.push(shape([c[0], 0, c[2] + z], FR, r + 8, (f, x, y) => { const d = hyp(f, x) - r, e = Math.abs(y) - h; return (Math.min(Math.max(d, e), 0) + hyp(Math.max(d, 0), Math.max(e, 0)) - 1.4) * 0.8; }, BASK, bask)); for (const g of [1, -1]) o.push(shape([c[0], 0, c[2] + z + g * h], FR, r + 8, (f, x, y) => hyp(hyp(f, x) - r - 1, y) - 2, WOOD)); };
    tub(-15, 39, 9); tub(6, 39, 8.4);
    // щель под крышкой: темнота, глаза и лапы Шустрика
    o.push(shape([0, 0, c[2] + 17], FR, 44, (f, x, y) => Math.max(hyp(f, x) - 35, Math.abs(y) - lift * 0.62 - 1) * 0.8, DARK, () => DARK[0]));
    if (up > 0.15) { const z = c[2] + 13 + lift * 0.62; for (const g of [1, -1]) { o.push(ell([g * 7.4, 37, z], FR, [4, 5.8, 5.6 * up + 0.4], GARL, 1), ell([g * 7.4 + Math.sin(T * 2) * 1.8, 40.4, z], FR, [2.4, 3, 3.6 * up + 0.2], R('#0c5c2c', '#1c9c44', '#5cdc70', '#d0ffc0')), ell([g * 7.4 + Math.sin(T * 2) * 1.8, 42.2, z], FR, [1.4, 1.5, 2.2 * up], DARK, 1, () => DARK[0])); for (let i = -1; i <= 1; i++) o.push(ell([g * 23 + i * 4, 40, c[2] + 15.6], FR, [3, 2.3, 4], R('#28204c', '#4c4078', '#7c70ac', '#b8b0dc'))); } o.push(ell([0, 34, z + 1], FR, [3, 15.5, 7 * up], GOLD, 0)); }
    const q: V3 = [0, 0, c[2] + 18 + lift], tm = spin(up * 0.08); o.push(shape(q, tm, 48, (f, x, z) => Math.max((hyp(f / 40, x / 40, z / 13) - 1) * 11, -z), BASK, (w) => { const r = hyp(w[0], w[1]), a = Math.atan2(w[1], w[0] + 0.01) * 13; return mod(Math.floor(r / 4) + Math.floor(a / 3), 2) ? [BASK[0], BASK[0], BASK[1], BASK[2]] : [BASK[1], BASK[2], BASK[3], BASK[3]]; }), shape(q, tm, 48, (f, x, z) => hyp(hyp(f, x) - 39.6, z - 1) - 2.4, WOOD), ell(at(q, tm, [0, 0, 14]), FR, [4.6, 4.8, 4], RED));
    // пирожки по бокам, на одном откушено
    for (const g of [1, -1]) { const b: V3 = [g * 64, 14, -205], bm = spin(-g * 0.14 + Math.sin(T + g) * 0.03); o.push(shape(b, bm, 26, (f, x, z) => { const d = (hyp(f / 14, x / 18, (z + (z < 0 ? 0 : -1)) / (z > 0 ? 15 : 10)) - 1) * 11; return g > 0 ? Math.max(d, 8 - hyp(x - 15, z - 7)) : d; }, BUN, (w) => { if (g > 0 && hyp(w[1] - 15, w[2] - 7) < 8.9) return w[2] < 5 ? CHIL[1] : PULP[2]; const a = Math.atan2(w[1], w[2] - 9), r = hyp(w[1], w[2] - 11); return r < 10 && w[2] > -2 && Math.abs(mod(a * 3.6 + r * 0.16 + 30, 1.6) - 0.8) < 0.2 ? BUN[1] : hyp(w[1], w[2] - 12) < 2.2 ? CHIL[2] : null; })); } }
  void mix; return o;
}
