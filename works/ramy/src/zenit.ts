// Рама «Зенита»: по ней кругом бежит день, а за ним ночь. Медь и сапфир меняются чешуя за чешуёй, наверху два витражных крыла и солнце,
// на которое раз за круг наезжает луна. Лапы держат картину за нижние углы, хвост с полумесяцем качается под жемчужиной.
import { add, at, clamp, hex, hyp, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, R, shape, slab, spin, type Flat } from './kit';
const CU = R('#3a0a10', '#86200f', '#cc4a18', '#f48a30', '#ffd888'), SA = R('#080a30', '#1a2470', '#3450b4', '#6c8cec', '#d0dcff'), GO = R('#5c2408', '#a8580c', '#eca020', '#ffd85c', '#fffbd0'), MO = R('#241c5c', '#4c40a0', '#8478e0', '#bcb4ff', '#ffffff');
const TE = R('#06303c', '#0c6468', '#1cac9c', '#64e8c8', '#d4fff0'), VI = R('#1c0c48', '#44208c', '#7c44d0', '#b488ff', '#ecdcff'), HO = R('#5c3820', '#a87c4c', '#e4c088', '#fff0c8', '#ffffff'), HN = R('#2c2c64', '#6870b8', '#a8b4f0', '#e4ecff', '#ffffff'), LEAD = R('#1c0610', '#2c0a18', '#401020', '#5c1c2c', '#8c3c3c'), LEAN = R('#04041a', '#0a0a2c', '#141448', '#242868', '#4c54a0');
const GLD: Ramp[] = [R('#a01838', '#d02848', '#f04860', '#ff7c84', '#ffc4b8'), R('#b83010', '#e85018', '#ff7c28', '#ffac50', '#ffe0a0'), R('#c47008', '#f0a018', '#ffc83c', '#ffe47c', '#fffcd4'), R('#a02878', '#d84898', '#ff78b8', '#ffa8d0', '#ffe0ec'), R('#0c7c7c', '#18b0a4', '#48dcc4', '#98f8e0', '#e4fff8')];
const GLN: Ramp[] = [R('#141c70', '#2034a0', '#3454d0', '#6484f0', '#b4c8ff'), R('#1c1858', '#302c88', '#4c48bc', '#7c78e8', '#c0bcff'), R('#40208c', '#6034bc', '#8854e4', '#b48cff', '#e8d8ff'), R('#101448', '#1c2468', '#2c3c94', '#4c64c4', '#9cb0f4'), R('#3c80c8', '#64b0ec', '#9cdcff', '#d0f4ff', '#ffffff')];
export const opening = { w: 440, h: 384 };
export const ink: RGB = hex('#0a0418');
const W = 220, H = 192, F = box2(W, H, 6), TAU = Math.PI * 2, mod = (a: number, b: number) => ((a % b) + b) % b, rnd = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
let th = 0;
/** Сколько до границы дня и ночи: плюс — день. Граница крутится вокруг картины один раз за круг. */
const day = (x: number, z: number) => Math.cos(Math.atan2(z, x) - th) * 160;
const duo = (d: Ramp, n: Ramp, x: number, z: number): Ramp => { const k = day(x, z); return Math.abs(k) < 1.8 ? GO.map(() => GO[4]) : k > 0 ? d : n; };
/** Черепица чешуи: край тёмный, под ним светлый ободок. */
const scale = (M: Ramp, u: number, v: number, s: number): Ramp | null => { const r = Math.floor(v / s), x = mod(u / s + (r & 1) * 0.5, 1) - 0.5, y = mod(v / s, 1), e = hyp(x * 1.05, y * 0.9), hue = rnd(Math.floor(u / s + (r & 1) * 0.5), r); return e > 0.44 && e < 0.58 ? [M[0], M[0], M[1], M[1], M[2]] : e > 0.32 && e <= 0.44 ? [M[1], M[2], M[3], M[4], M[4]] : hue > 0.8 ? [M[1], M[2], M[3], M[3], M[4]] : hue < 0.16 ? [M[0], M[1], M[1], M[2], M[3]] : null; };
/** Плоский многоугольник: расстояние до края. */
const poly = (P: [number, number][]): Flat => (x, z) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const e = [P[j][0] - P[i][0], P[j][1] - P[i][1]], w = [x - P[i][0], z - P[i][1]], k = clamp((w[0] * e[0] + w[1] * e[1]) / (e[0] * e[0] + e[1] * e[1])), b = hyp(w[0] - e[0] * k, w[1] - e[1] * k); d = Math.min(d, b); const c0 = z >= P[i][1], c1 = z < P[j][1], c2 = e[0] * w[1] > e[1] * w[0]; if ((c0 && c1 && c2) || (!c0 && !c1 && !c2)) s = -s; } return s * d; };
/** Крыло: плечо, запястье, четыре пальца, между ними стекло в свинцовом переплёте. g — сторона, k — взмах. */
function wing(o: Prim[], g: number, k: number, T: number): void {
  const root: V3 = [g * 232, -2, 150], m = spin(-g * k), P = (x: number, z: number, f = 0): V3 => at(root, m, [f, g * x, z]), wr: [number, number] = [2, 78];
  const tip: [number, number][] = [[-46, 158], [18, 172], [68, 134], [84, 78], [70, 14]], hole: [number, number][] = [[-10, 128], [34, 126], [58, 88], [54, 40]];
  const out: [number, number][] = []; tip.forEach((q, i) => { out.push(q); if (i < 4) for (let j = 1; j < 6; j++) { const u = j / 6, a = hole[i], b = tip[i + 1]; out.push([(1 - u) ** 2 * q[0] + 2 * u * (1 - u) * a[0] + u * u * b[0], (1 - u) ** 2 * q[1] + 2 * u * (1 - u) * a[1] + u * u * b[1]]); } });
  const fl = poly(([[2, -6], [-12, 40], wr, ...out] as [number, number][]).map(([x, z]) => [g * x, z] as [number, number]));
  const dec: Dec = (q) => {
    const x = q[1] * g - wr[0], z = q[2] - wr[1], a = Math.atan2(z, x), r = hyp(x, z), w = at(root, m, q), night = day(w[0], w[2]) < 0, L = night ? LEAN : LEAD, G = night ? GLN : GLD;
    // медальон: солнце или месяц в стекле
    const mx = q[1] * g - 47, mz = q[2] - 108, mr = hyp(mx, mz); if (mr < 15) { if (mr > 12.4) return night ? MO : GO; const pet = 6 + 4 * Math.cos(Math.atan2(mz, mx) * 8); return night ? (hyp(mx - 4, mz - 3) > 7.6 && mr < 9.6 ? MO.map(() => MO[4]) : G[0]) : mr < Math.max(4.4, pet) ? GO.map((_, i) => GO[Math.min(4, i + 1)]) : TE; }
    if (fl(q[1], q[2]) > -2.2) return night ? MO : GO; const row = Math.floor(r / 17 + 0.35 * Math.sin(a * 3)), seg = a * (3 + row * 1.5) + row * 0.5; if (mod(r / 17 + 0.35 * Math.sin(a * 3), 1) < 0.13 || mod(seg, 1) * r / (3 + row * 1.5) < 2) return L;
    const c = Math.floor(rnd(Math.floor(seg), row) * 4), M = G[row > 4 && rnd(Math.floor(seg), row + 9) > 0.6 ? 4 : r < 34 ? 2 : c], sh = Math.sin(r * 0.05 - T * 2 + a * 2) > 0.72 ? 1 : 0; return M.map((_, i) => M[Math.min(4, i + 1 + sh)]);
  };
  o.push(slab(root, m, 210, fl, 2.4, CU, dec, 0.8));
  const bone = (a: V3, b: V3, r0: number, r1: number, d: Ramp, n: Ramp) => o.push(cone(a, b, r0, r1, d, 1, (q) => duo(d, n, q[0], q[2])));
  tip.forEach((q, i) => { const b = P(...wr, 4), e = P(q[0], q[1], 4), mid: V3 = [(b[0] + e[0]) / 2, b[1] + 4, (b[2] + e[2]) / 2 + 3]; bone(b, mid, 4.6, 3.6, HO, HN); bone(mid, e, 3.6, 1.6, HO, HN); const kn = ell(mid, FR, [4.4, 4.6, 4.6], HO, 1, (w) => duo(HO, HN, mid[0] + w[1], mid[2] + w[2])); o.push(kn); if (i < 5) { const u = 0.16, c0: V3 = [b[0] + (mid[0] - b[0]) * u * 2, b[1] + 1, b[2] + (mid[2] - b[2]) * u * 2], c1: V3 = [b[0] + (mid[0] - b[0]) * 0.62, b[1] + 2, b[2] + (mid[2] - b[2]) * 0.62]; bone(c0, c1, 5.6, 5, GO, GO); } });
  // плечо в чешуе
  const s0 = P(15, -92, -4), s1 = P(12, 14, 10), s2 = P(...wr, 5), sk = (a: V3, b: V3, r0: number, r1: number) => o.push(cone(a, b, r0, r1, CU, 1, (q) => { const M = duo(CU, SA, q[0], q[2]); return scale(M, q[0] * 1.1 + 50, q[2], 8) ?? M; }));
  sk(s0, s1, 11, 16); sk(s1, s2, 15, 8.5); for (const [z, l] of [[-40, 15], [-14, 19], [12, 22]] as const) o.push(cone(P(26, z, 2), P(26 + l, z + l * 0.7, 0), 4.6, 0.7, HO, 1, (q) => duo(HO, HN, q[0], q[2]))); o.push(ell(P(...wr, 7), FR, [9, 10, 10], CU, 1, (w) => duo(CU, SA, s2[0] + w[1], s2[2] + w[2]))); bone(P(-1, 82, 9), P(-20, 102, 13), 4.6, 0.8, HO, HN);
}
/** Лапа: держит нижний угол, когти заходят на картину. */
function paw(o: Prim[], g: number, T: number): void {
  const c: V3 = [g * 236, 15, -204], sk = (a: V3, b: V3, r0: number, r1: number) => o.push(cone(a, b, r0, r1, CU, 1, (q) => { const M = duo(CU, SA, q[0], q[2]); return scale(M, q[0], q[2] + 400, 7) ?? M; }));
  sk([g * 258, -20, -104], [g * 297, -4, -206], 15, 17); sk([g * 297, -4, -206], [g * 288, 4, -256], 18, 17); sk([g * 288, 4, -256], add(c, [g * 14, 0, -20]), 17, 14); o.push(cone([g * 297, -6, -214], [g * 322, -8, -196], 6, 0.8, HO, 1, (q) => duo(HO, HN, q[0], q[2])), cone([g * 276, 10, -246], [g * 266, 11, -237], 19, 18.4, GO, 1, (q) => { const N = duo(GO, MO, q[0], q[2]); return mod(q[0] * 0.8 + q[2] * 0.6, 9) < 2 ? [N[0], N[1], N[1], N[2], N[3]] : N; }));
  o.push(ell(add(c, [g * 5, 0, -7]), spin(-g * 0.7), [15, 20, 20], CU, 1, (w) => { const p = at(add(c, [g * 5, 0, -7]), spin(-g * 0.7), w), M = duo(CU, SA, p[0], p[2]); return scale(M, p[0], p[2] + 400, 7) ?? M; }));
  for (let i = 0; i < 4; i++) {
    const a = 0.12 + i * 0.44, tap = i === (g > 0 ? 1 : 2) ? Math.max(0, Math.sin(T * 3 + g)) ** 6 * 5 : 0, d: V3 = [-g * Math.cos(a), 0, Math.sin(a)], p0 = add(c, [d[0] * 12, 3, d[2] * 12]), p1 = add(c, [d[0] * 27, 9 + tap, d[2] * 27]), p2 = add(c, [d[0] * 40, 3 + tap, d[2] * 40]), p3 = add(c, [d[0] * 56, -6 + tap, d[2] * 56 - 2]);
    sk(p0, p1, 8.6, 7.6); sk(p1, p2, 7.6, 6); o.push(cone(p2, p3, 5.2, 0.9, HO, 1, (q) => duo(HO, HN, q[0], q[2])));
  }
}
export function prims(t: number): Prim[] {
  const T = t * TAU, o: Prim[] = []; th = Math.PI / 2 + T; // в начале круга наверху день
  // ——— кант у картины: часовые деления ———
  o.push(band(F, -3, 11, 5, GO, (q) => { const x = q[1], z = q[2], N = duo(GO, MO, x, z), e = F(x, z), side = Math.abs(x) / W > Math.abs(z) / H, s = side ? z : x, k = mod(s + 6, 24), l = mod(s + 6, 6); if (e < -0.6 || e > 8.6) return N; return (k < 2.4 && e > 1) || (l < 1.2 && e > 5) ? [N[0], N[0], N[0], N[1], N[1]] : N; }, 2));
  // ——— чешуйчатое тело рамы ———
  o.push(band(F, 10, 42, 9, CU, (q) => { const x = q[1], z = q[2], e = F(x, z), M = duo(CU, SA, x, z), side = Math.abs(x) - W > Math.abs(z) - H, u = side ? z : x; return scale(M, u + 600, (side ? e : e) + 40, 11) ?? M; }, 0));
  o.push(bead(F, 27, 15, 1, CU, (q) => { const x = q[1], z = q[2], e = F(x, z), M = duo(CU, SA, x, z), side = Math.abs(x) - W > Math.abs(z) - H; return scale(M, (side ? z : x) + 600, e + 40, 11) ?? M; }));
  o.push(bead(F, 43, 4, 2, GO, (q) => { const N = duo(GO, MO, q[1], q[2]); return mod(q[1] + q[2], 12) < 2 ? [N[0], N[1], N[1], N[2], N[2]] : N; }));
  // ——— гребень по бокам и снизу ———
  const fin = (x: number, z: number, a: number, l: number) => { const m = spin(a); o.push(slab([x, 0, z], m, l + 4, poly([[-9, -6], [9, -6], [-3, l]]), 2.6, TE, (q) => { const N = duo(TE, VI, x, z); return mod(q[1] * 1.4 + q[2] * 0.5, 5) < 1.2 ? [N[0], N[1], N[1], N[2], N[2]] : N; }, 0.8)); };
  for (const g of [1, -1]) for (let i = 0; i < 11; i++) fin(g * (W + 47), 112 - i * 25, -g * Math.PI / 2, 17 + 5 * Math.sin(i * 1.7) + 1.5 * Math.sin(T + i * 0.7));
  for (const g of [1, -1]) wing(o, g, 0.035 * Math.sin(T) + 0.02 * Math.sin(T * 2 + 1), T);
  for (const g of [1, -1]) paw(o, g, T);
  // ——— солнце и луна: луна ходит по латунному кольцу, спереди закрывает солнце, сзади возвращается ———
  { const c: V3 = [0, 14, 262], a = T, mx = -Math.sin(a) * 74, my = -Math.cos(a) * 46, mz = -Math.sin(a) * -10, cov = my > 0 ? clamp(1.25 - Math.abs(mx) / 34) : 0, tilt: M3 = spin(0.13, 0);
    for (const g of [1, -1]) o.push(cone([g * 14, 0, 232], [g * 20, 2, 226], 8, 11, GO, 1, (q) => duo(GO, MO, q[0], q[2])), cone([g * 60, 4, 236], [g * 34, 8, 250], 5, 3, GO, 1, (q) => duo(GO, MO, q[0], q[2])));
    for (let i = 0; i < 16; i++) { const b = (i / 16) * TAU + T / 16, l = (i & 1 ? 47 : 57) + 2 * Math.sin(T * 2 + i) + cov * (i & 1 ? 7 : 12), d: V3 = [Math.cos(b), 0, Math.sin(b)]; if (d[2] > -0.6) o.push(cone(add(c, [d[0] * 34, -3, d[2] * 34]), add(c, [d[0] * l, -3, d[2] * l]), i & 1 ? 4.4 : 6, 0.7, GO, 1, () => (cov > 0.55 ? MO.map((_, j) => MO[Math.min(4, j + 2)]) : null))); }
    o.push(ell(c, FR, [15, 34, 34], GO, 1, (q) => { const r = hyp(q[1], q[2]), v = Math.atan2(q[2], q[1]); if (r > 29) return [GO[1], GO[2], GO[3], GO[3], GO[4]]; if (r > 26.6) return GO.map(() => GO[1]); const s = r - 15 - 4 * Math.cos(v * 8 + T); return s > 0 && s < 2.2 ? GO.map(() => GO[2]) : GO.map((_, i) => GO[Math.min(4, i + 2)]); }));
    o.push(shape(c, tilt, 96, (f, x, z) => { const r = hyp(x / 74, f / 46), e = (r - 1) * 52; return hyp(e, z) - 1.9; }, GO));
    const q: V3 = add(c, [mx, my + 6, mz]); o.push(ell(q, FR, [30, 30, 30], LEAN, 1, (w) => { const r = hyp(w[1], w[2]), cr = Math.min(hyp(w[1] - 9, w[2] - 8) - 7, hyp(w[1] + 11, w[2] + 5) - 5, hyp(w[1] - 3, w[2] + 14) - 4); return r > 27.4 ? MO.map((_, i) => MO[Math.min(4, i + 1)]) : cr < 0 ? (cr > -1.6 ? [LEAN[2], LEAN[3], LEAN[4], LEAN[4], LEAN[4]] : [LEAN[0], LEAN[0], LEAN[1], LEAN[2], LEAN[2]]) : [LEAN[1], LEAN[2], LEAN[3], LEAN[4], MO[1]]; }));
  }
  // ——— внизу хвост: петля под рамой, жемчужина в середине, полумесяц справа ———
  { const N = 22, sw = Math.sin(T), Q = (u: number): V3 => [-204 + 352 * u, -26 + 46 * Math.min(1, u * 4) + 4 * Math.sin(u * 5), -214 - 72 * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2) + 22 * u ** 4 + sw * 5 * u * u]; let p = Q(0);
    for (let i = 1; i <= N; i++) { const u = i / N, q = Q(u), r0 = 15 - 9.5 * (i - 1) / N, r1 = 15 - 9.5 * u; o.push(cone(p, q, r0, r1, CU, 1, (w) => { const M = duo(CU, SA, w[0], w[2]); return scale(M, w[0] + 600, w[2] - (p[2] + q[2]) / 2 * 0 + 600, 8) ?? M; })); if (i > 1 && i < N - 1) fin(q[0], q[2] + r1 * 0.55, 0.35 + (q[2] - p[2]) * 0.05, r1 + 5); p = q; }
    const e = Q(1), m = spin(-1.12 + sw * 0.08), c = at(e, m, [0, 0, 46]); o.push(cone(at(e, m, [0, 0, -4]), at(e, m, [0, 0, 16]), 6.6, 7.4, GO, 1, (w) => duo(GO, MO, w[0], w[2])), ell(at(e, m, [5, 0, 7]), FR, [4, 4, 4], TE));
    o.push(slab(c, m, 40, (x, z) => Math.max(hyp(x, z) - 33, 22 - hyp(x, z - 9)), 4.4, MO, (w) => { const r = hyp(w[1], w[2]); return r > 29.5 ? MO.map(() => MO[4]) : mod(Math.atan2(w[2], w[1]) * 9, 2) < 0.3 ? [MO[0], MO[1], MO[1], MO[2], MO[3]] : MO.map((_, i) => MO[Math.min(4, i + 1)]); }, 1.6));
    const pz: V3 = [0, 34, -252], gl = 0.5 + 0.5 * Math.sin(T * 2); for (const g of [1, -1]) for (let i = 0; i < 3; i++) { const b = -Math.PI / 2 + g * (0.5 + i * 0.62), d: V3 = [Math.cos(b), 0, Math.sin(b)]; o.push(cone(add(pz, [d[0] * 27, -8, d[2] * 27]), add(pz, [d[0] * 17, 12, d[2] * 17]), 4.4, 1.2, GO, 1, (w) => duo(GO, MO, w[0], w[2]))); }
    o.push(shape(pz, FR, 34, (f, x, z) => hyp(hyp(x, z) - 24, f) - 4, GO, (w) => duo(GO, MO, w[1], pz[2] + w[2])), ell(pz, FR, [21, 21, 21], GO, 1, (w) => { const d = day(w[1], pz[2] + w[2]) > 0, r = hyp(w[1] + 5, w[2] - 6), s = Math.sin(Math.atan2(w[2], w[1]) * 3 + r * 0.35 - T * 2); const M = d ? GO : VI; return r < 5 + gl * 2 ? M.map(() => (d ? GO[4] : MO[4])) : s > 0.55 ? M.map((_, i) => M[Math.min(4, i + 2)]) : M.map((_, i) => M[Math.min(4, i + 1)]); })); }
  return o;
}
