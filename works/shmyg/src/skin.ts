// Шмыг: краски и узоры. Две жизни: сирень и лоскуты днём, а во сне шкура становится ночным небом, где мерцают звёзды.
import { clamp, hex, hyp, type RGB, type V3 } from '../engine/all';
import { hash, mixc } from '../engine/old';
import { tone, type Mat } from '../engine/rig';

const P = (s: string): RGB[] => s.split(' ').map(hex);
export const INK: RGB = [18, 10, 40], WHITE: RGB = [255, 255, 255], STAR: RGB = hex('#ffeeb0'), SPARK: RGB = hex('#ffe07a');
/** Насколько он уже во сне: 0…1, и часы для мерцания. */
export let dream = 0; export let clock = 0;
const list: { m: Mat; day: RGB[]; night: RGB[]; g0: number; g1: number; r0?: RGB; r1?: RGB }[] = [];
const two = (day: RGB[], night: RGB[], o: Partial<Mat> = {}, g1 = o.glow ?? 0): Mat => { const m: Mat = { T: day, ...o }; list.push({ m, day, night, g0: o.glow ?? 0, g1, r0: o.rim, r1: o.rim ? hex('#a8f0ff') : undefined }); return m; };
export function look(form: number, t = clock): void {
  const k = clamp((form - 0.12) / 0.8); dream = k * k * (3 - 2 * k); clock = t;
  for (const d of list) { d.m.T = dream <= 0 ? d.day : dream >= 1 ? d.night : d.day.map((c, i) => mixc(c, d.night[Math.min(i, d.night.length - 1)], dream)); if (d.g0 || d.g1) d.m.glow = d.g0 + (d.g1 - d.g0) * dream; if (d.r0) d.m.rim = mixc(d.r0, d.r1!, dream); }
}
/** Звёзды в шкуре: у каждой свой ритм, крупные — крестиком. S — шаг сетки. */
const stars = (S: number, dens: number, need = 0.05) => (q: V3): RGB | null => {
  if (dream < need) return null; const a = q[0] / S, b = q[1] / S, i = Math.floor(a), j = Math.floor(b), h = hash(i + 700, j + 900, 7); if (h > dens * dream) return null;
  const x = Math.abs(a - i - 0.3 - 0.4 * hash(i + 700, j + 900, 1)), y = Math.abs(b - j - 0.3 - 0.4 * hash(i + 700, j + 900, 2)), tw = 0.5 + 0.5 * Math.sin(clock * 3.2 + h * 170), big = h < dens * 0.3 ? 1 : 0.55, m = Math.min(x, y), M = Math.max(x, y);
  return (m < 0.085 && M < (0.16 + 0.24 * tw) * big) || hyp(x, y) < 0.13 * big ? (tw > 0.45 ? WHITE : STAR) : null;
};
const fur = P('#2a1a56 #46327e #6a50b2 #9076d6 #b49cf0 #dccffe'), furHi = P('#46327e #6a50b2 #8a70d2 #ac92ee #cbb8fc #f0e8ff'), furDk = P('#1e1242 #34246a #503c94 #7058be #9078da #b4a0f0');
const nf = P('#0a0f34 #14205e #203a92 #315cc4 #5490ec #9ad0ff'), nfHi = P('#14205e #203a92 #315cc4 #4a82e4 #74b0fa #c0e6ff'), nfDk = P('#060a26 #0e1648 #182a74 #26469e #3a66c4 #6496e8');
const cream = P('#8a5e86 #c094a6 #e8c4ba #fbe6d2 #fffaf0'), silver = P('#5464b0 #8ca2e2 #c2d6fa #eaf4ff #ffffff'), R = hex('#ff9ed6');
const inner = P('#7a2468 #b8468c #ea74ac #ffa2c0 #ffd2dc'), innerN = P('#b03a98 #f06cc4 #ff9cda #ffccec #ffffff');
const wool = P('#7a74b4 #aca8dc #d6d4f4 #f4f2ff #ffffff');
export const G = { gold: P('#5a3408 #a06a14 #e2a82c #ffd95e #fff6c4'), sand: P('#a86a14 #f0b434 #ffe07a #fff6cc #ffffff') };
export const M = {
  fur: two(fur, nf, { fur: 0.95, rim: R, pat: stars(1.5, 0.4) }), furHi: two(furHi, nfHi, { rim: R, low: 0.35 }), furDk: two(furDk, nfDk, { fur: 0.9, rim: R, pat: stars(1.5, 0.4) }), lock: two(fur, nf, { rim: R, low: 0.35 }), lockDk: two(furDk, nfDk, { low: 0.35 }), lid: two(furHi, nfHi, {}),
  cream: two(cream, silver, { fur: 0.85 }, 0.12), creamHi: two(cream, silver, { low: 0.35, bias: 0.12 }, 0.12), creamDk: two(cream, silver, { low: 0.35, bias: -0.3 }, 0.06),
  indigo: two(P('#120a34 #22145a #382688 #5440b2 #7a68d6'), P('#050820 #0b133e #15235e #24408c #3a66c0'), { fur: 0.8 }), indigoHi: two(P('#22145a #382688 #5440b2 #7a68d6 #a496f2'), P('#0b133e #15235e #24408c #3a66c0 #6a9ae8'), { low: 0.35 }), ring: two(P('#120a34 #1e1250 #30207a #48349c'), P('#050820 #0a1038 #121e58 #1e3682'), {}),
  inner: two(inner, innerN, { glow: 0.12 }, 0.55), innerDk: two(P('#5a164e #942f78 #cc5698 #f084ae'), P('#8a2888 #d04cb4 #f47cd0 #ffb0e4'), { glow: 0.05 }, 0.4),
  nose: { T: P('#7a2450 #c04c78 #f0809c #ffbcc4 #ffffff'), spec: true } as Mat, mouth: { T: P('#2a0620 #4e1036 #7a2048 #a03858') } as Mat, tongue: { T: P('#8a2a4a #d05870 #f48c92 #ffc0b8') } as Mat, tooth: { T: P('#a8a0c8 #dcd8ee #ffffff #ffffff') } as Mat, pad: { T: P('#8a3a68 #d06a90 #f49cae #ffd0d0') } as Mat, claw: { T: P('#3a2a5a #6a5a90 #b0a4d0 #ffffff'), spec: true } as Mat,
  gold: { T: G.gold, spec: true } as Mat, goldDk: { T: G.gold, bias: -0.35 } as Mat, wood: { T: P('#3a1626 #6e2c2c #a8543a #dc8c50 #ffc88a'), spec: true } as Mat, leather: { T: P('#341322 #64283a #9c4a3c #cc7c48 #f0b878'), grain: 0.7 } as Mat, leatherDk: { T: P('#240c1c #421a2c #6c3032 #9c5440'), grain: 0.7 } as Mat,
  moon: { T: P('#d88a28 #ffc648 #ffe68c #fffad6 #ffffff'), glow: 0.62 } as Mat, sand: { T: G.sand, glow: 0.9 } as Mat, sandDk: { T: G.sand, glow: 0.7, bias: -0.35 } as Mat,
  wool: { T: wool, soft: true } as Mat, woolHi: { T: wool, soft: true, bias: 0.22 } as Mat, woolDk: { T: wool, soft: true, bias: -0.36 } as Mat, face: { T: P('#1a0e36 #32205c #523886 #7856aa'), } as Mat, hoof: { T: P('#0e0820 #1e1238 #34225a #54407c') } as Mat,
  fence: { T: G.sand, glow: 0.15, grain: 0.5 } as Mat, fenceDk: { T: P('#7a440c #c08424 #f0bc48 #ffe28a'), grain: 0.5 } as Mat,
};
/** Луна с кратерами. Точка — на единичном шаре. */
export const MOON: Mat = { ...M.moon, pat: (q, l) => { for (const [x, z, w] of [[-0.35, 0.35, 0.26], [0.4, -0.15, 0.32], [-0.1, -0.5, 0.2], [0.3, 0.55, 0.15]]) if (hyp(q[0] - x, q[2] - z) < w) return M.moon.T[l > 0.4 ? 1 : 0]; return null; } };
// ——— Лоскутный плащ ———
const PATCH: RGB[][] = ['#0e1c4a #1c3a7a #2f62ae #4e90dc #92c8ff', '#0c3448 #146070 #1f9692 #4cc8ac #a8f0cc', '#42124c #762472 #b43e90 #e86ea6 #ffb0c4', '#4a1c3c #8e3a42 #d86a48 #ffa45c #ffdca0', '#26145a #44289a #6a48cc #9674f0 #c8b0ff'].map(P), THREAD = hex('#ffe7a8');
const star5 = (u: number, w: number, r: number): boolean => { const a = Math.atan2(w, u) + Math.PI / 2, k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1.5) % 1 - 0.5) * 2; return hyp(u, w) < (r * 0.4) / (0.4 + 0.6 * k); };
/** u — номер лоскута вбок, v — ряд. Швы крестиком, у каждого лоскута свой рисунок. */
const quilt = (q: V3, l: number): RGB => {
  const i = Math.floor(q[0]), j = Math.floor(q[1]), a = q[0] - i, b = q[1] - j, n = (i * 2 + j * 3 + 40) % 5, T = PATCH[n], e = Math.min(a, 1 - a, b, 1 - b), side = Math.min(a, 1 - a) < Math.min(b, 1 - b); let L = l;
  if (e < 0.11) { const w = side ? b : a, c = Math.floor(w * 5), f = w * 5 - c - 0.5, g = (side ? (a < 0.5 ? a : a - 1) : b < 0.5 ? b : b - 1) * 7; if (Math.abs(Math.abs(f) - Math.abs(g)) < 0.16 && Math.abs(f) < 0.42) return l > -0.1 ? THREAD : G.gold[2]; L -= 0.34; }
  else { const k = n; if (k === 0 && star5(a - 0.5, b - 0.5, 0.3)) return G.gold[l > 0.45 ? 4 : l > 0 ? 3 : 2]; if (k === 1 && hyp((a * 3) % 1 - 0.5, (b * 3) % 1 - 0.5) < 0.24) L += 0.5; if (k === 2 && Math.sin((a + b) * 21) > 0.35) L += 0.4; if (k === 3 && (Math.floor(a * 5) + Math.floor(b * 5)) % 2) L -= 0.4; if (k === 4 && hyp(a - 0.5, b - 0.5) < 0.27 && hyp(a - 0.62, b - 0.44) > 0.23) return G.gold[l > 0.45 ? 4 : l > 0 ? 3 : 2]; }
  return tone(T, L);
};
const NIGHT = P('#05082a #0c1450 #18267c #2a42a8 #4a6cd4');
/** Подкладка: ночное небо с созвездиями на ниточках. Во сне она снаружи. */
const lining = (q: V3, l: number): RGB => {
  const a = q[0] * 1.6, b = q[1] * 1.6, i = Math.floor(a), j = Math.floor(b), at = (i: number, j: number): [number, number] => [i + 0.2 + 0.6 * hash(i + 60, j + 90, 1), j + 0.2 + 0.6 * hash(i + 60, j + 90, 2)], [x, y] = at(i, j), tw = 0.5 + 0.5 * Math.sin(clock * 3 + hash(i + 60, j + 90, 3) * 40), u = Math.abs(a - x), v = Math.abs(b - y);
  if ((Math.min(u, v) < 0.06 && Math.max(u, v) < 0.16 + 0.2 * tw) || hyp(u, v) < 0.12) return tw > 0.4 ? WHITE : STAR;
  for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const from = di + dj > 0 ? [i, j] : [i + di, j + dj]; if (hash(from[0] + 60, from[1] + 90, di ? 5 : 6) > 0.55) continue; const [s, t] = at(i + di, j + dj), dx = s - x, dy = t - y, k = clamp(((a - x) * dx + (b - y) * dy) / (dx * dx + dy * dy)); if (hyp(a - x - dx * k, b - y - dy * k) < 0.045) return NIGHT[4]; }
  return tone(NIGHT, l + 0.1);
};
const swap = (day: (q: V3, l: number) => RGB, night: (q: V3, l: number) => RGB) => (q: V3, l: number): RGB => (dream > 0.02 && hash(Math.floor(q[0] * 6) + 300, Math.floor(q[1] * 6) + 300, 5) < dream ? night(q, l) : day(q, l));
export const CLOTH: Mat = { T: PATCH[0], pat: swap(quilt, lining) }, LINING: Mat = { T: NIGHT, pat: swap(lining, quilt) }, HOOD: Mat = { T: PATCH[2], pat: (q, l) => (dream > 0.5 ? lining([q[0] * 0.3, q[1] * 0.3, 0], l) : Math.abs(((q[1] / 2.4) % 1 + 1) % 1 - 0.5) < 0.07 ? THREAD : tone(PATCH[2], l)) }, HEM: Mat = { T: G.gold, spec: true };
// ——— Купол зонта: u — поперёк клина −1…1, v — от макушки к краю ———
const VIO = P('#1c0f4e #36207e #5836b4 #8258e2 #b48cff'), PLU = P('#40104e #742480 #ac40a6 #e06cc0 #ffaad8');
export const gore = (i: number, open: number): Mat => { const T = i % 2 ? VIO : PLU, sh = open > 0.35; return { T, get glow() { return 0.28 * dream; }, pat: (q, l) => {
  const u = q[0], v = q[1], w = u * v * 5.2, z = v * 11; if (v > 0.93) return G.gold[l > 0.4 ? 3 : l > -0.1 ? 2 : 1]; if (v > 0.86 && v < 0.89) return THREAD; if (!sh) return Math.abs(u) > 0.8 ? tone(T, l - 0.4) : null;
  if (i % 2 ? hyp(w, z - 7) < 1.5 && hyp(w - 0.7, z - 6.7) > 1.25 : star5(w, z - 7, 1.7)) return G.gold[l > 0.3 ? 4 : l > -0.1 ? 3 : 2]; if (hyp(w - 1.1, z - 4.4) < 0.24 || hyp(w + 1.5, z - 9) < 0.26 || hyp(w + 0.5, z - 3) < 0.2) return STAR; return null; } } as Mat; };
export const UNDER: Mat = { T: P('#12093a #24145e #3c2488 #5a3cb4'), pat: (q, l) => (q[1] > 0.93 ? G.gold[l > 0.2 ? 2 : 1] : null) };
/** Полоска колпака. */
export const CAP: Mat = { T: wool, pat: (q, l) => { const k = Math.floor(q[0] / 1.55); if (((k % 2) + 2) % 2) { const x = (q[0] / 1.55 - k - 0.5) * 1.55, y = ((q[1] / 2.6) % 1 + 1) % 1 - 0.5; if (star5(x, y * 2.6, 0.62)) return G.gold[3]; return tone(PLU, l); } return null; } };
export const STRAP: Mat = { T: M.leatherDk.T, pat: (q) => (Math.abs(Math.abs(q[1]) - 0.68) < 0.12 && ((q[0] / 1.1) % 1 + 1) % 1 < 0.6 ? G.gold[3] : null) };
/** Глаз: янтарь лучами, тёмный ободок, большой зрачок, блик звёздочкой. q — точка на единичном шаре. */
const AM = P('#5a2408 #a85810 #e89420 #ffc83c #fff08c'), AMN = P('#a85810 #f0a824 #ffd850 #fff4a0 #ffffff');
export const eye = (s: number, lx: number, ly: number, wide: number, lid: number): Mat => ({ T: AM, get glow() { return 0.3 + 0.4 * dream; }, pat: (q) => {
  const x = q[1] * s, z = q[2], u = q[1] - lx * 0.3 - 0.06 * s, w = z - ly * 0.26 + 0.02, d = hyp(u, w), A = dream > 0.5 ? AMN : AM, top = 1 - 2 * lid; void x;
  if (star5(q[1] - lx * 0.18 + 0.34, -(z - 0.4), 0.27) || hyp(q[1] - lx * 0.18 - 0.36, z + 0.42) < 0.1) return WHITE;
  const p = dream > 0.5 ? star5(u, -w, 0.62 - 0.1 * wide) : hyp(u / 0.44, w / 0.58) < 1 - 0.28 * wide; if (p) return w < -0.2 && dream < 0.5 ? [58, 26, 96] : INK;
  if (hyp(q[1], z) > 0.88) return A[0]; if (top - z < 0.2) return A[1]; const ray = Math.sin(Math.atan2(w, u) * 11 + 1) > 0.45 && d > 0.5; return A[w > 0.42 ? 1 : w > 0.05 ? (ray ? 3 : 2) : w > -0.45 ? (ray ? 4 : 3) : 4]; } });
/** Завитки шерсти барашка и облаков. */
export const curl = (m: Mat, dir: number, ph: number): Mat => ({ ...m, pat: (q, l) => { const x = q[0] * dir, y = q[2], d = hyp(x, y); if (d > 0.97 || d < 0.14) return null; const k = d * 1.9 - Math.atan2(y, x) / (Math.PI * 2) + ph, f = k - Math.floor(k), T = m.T; return f < 0.2 ? T[l > 0.45 ? 2 : l > 0.1 ? 1 : 0] : f < 0.42 ? T[l > 0.5 ? 4 : l > 0 ? 3 : 2] : null; } });
