// Мурлен: краски и узоры. Днём — дымчатый кот в бархате, изумруде и золоте. В лунной форме шкура синеет, полоски
// загораются, плащ становится ночным небом с созвездиями.
import { clamp, hex, hyp, type RGB, type V3 } from '../engine/all';
import { hash, mixc } from '../engine/old';
import { tone, type Mat } from '../engine/rig';

const P = (s: string): RGB[] => s.split(' ').map(hex), TAU = Math.PI * 2;
export const INK: RGB = [16, 8, 30], WHITE: RGB = [255, 255, 255], STAR: RGB = hex('#fff0b8');
/** Насколько он в лунной форме: 0…1, и часы для мерцания. */
export let lunar = 0; export let clock = 0;
const list: { m: Mat; day: RGB[]; night: RGB[]; g0: number; g1: number; r0?: RGB }[] = [], R1 = hex('#a8ecff');
const two = (day: RGB[], night: RGB[], o: Partial<Mat> = {}, g1 = o.glow ?? 0): Mat => { const m: Mat = { T: day, ...o }; list.push({ m, day, night, g0: o.glow ?? 0, g1, r0: o.rim }); return m; };
export function look(form: number, t = clock): void {
  const k = clamp((form - 0.12) / 0.8); lunar = k * k * (3 - 2 * k); clock = t;
  for (const d of list) { d.m.T = lunar <= 0 ? d.day : lunar >= 1 ? d.night : d.day.map((c, i) => mixc(c, d.night[Math.min(i, d.night.length - 1)], lunar)); if (d.g0 || d.g1) d.m.glow = d.g0 + (d.g1 - d.g0) * lunar; if (d.r0) d.m.rim = mixc(d.r0, R1, lunar); }
}
/** Пятиконечная звезда радиуса r. */
export const star5 = (u: number, w: number, r: number): boolean => { const a = Math.atan2(w, u) - Math.PI / 2, k = Math.abs((((a / TAU) * 5) % 1 + 1.5) % 1 - 0.5) * 2; return hyp(u, w) < (r * 0.4) / (0.4 + 0.6 * k); };
const moon5 = (u: number, w: number, r: number) => hyp(u, w) < r && hyp(u - r * 0.42, w - r * 0.18) > r * 0.78;
const R = hex('#ffb27a');
const fur = P('#1a1c38 #313760 #525e92 #7a8cbc #a8bbde #e2eefc'), furHi = P('#313760 #525e92 #6e7fb2 #97aad2 #c4d4ee #ffffff'), furDk = P('#13142c #262a50 #40497a #6071a4 #8496c6 #b4c6e6'), bar = P('#0e0e22 #1c1d3e #30355e #485284 #6a78ac');
const nf = P('#080c30 #131c5c #223690 #3a60c4 #6a9cf0 #b4e2ff'), nfHi = P('#131c5c #223690 #2f52b4 #5484e0 #8cc0ff #e2f8ff'), nfDk = P('#050824 #0d1548 #1a2a78 #2c48a4 #4a74cc #7cb0f4'), nbar = P('#5ab0f0 #8cd8ff #c2f2ff #f0fdff #ffffff');
const cream = P('#6a5a84 #9e8eb0 #d2c4d4 #f2e8ea #fffcf6'), silver = P('#4a5cac #7e98dc #b8d0f8 #e6f4ff #ffffff');
const glove = P('#6c5a88 #a496bc #d6cce0 #f6f2f8 #ffffff');
export const G = { gold: P('#5a2c08 #a5650f #e8a828 #ffdb62 #fff8cc'), silver: P('#3a3e60 #6c7498 #a8b2d0 #dfe6f6 #ffffff') };
const moonGold = P('#4a5ab4 #86a4f0 #c4dcff #f2faff #ffffff');
export const M = {
  fur: two(fur, nf, { fur: 1.15, rim: R }), furHi: two(furHi, nfHi, { rim: R, low: 0.5 }), furDk: two(furDk, nfDk, { fur: 1.1, rim: R }), lock: two(fur, nf, { rim: R, low: 0.5 }), lockDk: two(furDk, nfDk, { low: 0.5 }), lid: two(furHi, nfHi, {}),
  bar: two(bar, nbar, { fur: 1.1 }, 0.7), barLock: two(bar, nbar, { low: 0.5 }, 0.7),
  cream: two(cream, silver, { fur: 1.0 }, 0.12), creamHi: two(cream, silver, { low: 0.5, bias: 0.12 }, 0.12), creamDk: two(cream, silver, { low: 0.5, bias: -0.32 }, 0.06),
  inner: two(P('#5a1a3c #9a3a5c #d8687e #ff9ea4 #ffd0c8'), P('#5a2a9c #9450d8 #c884ff #ecb8ff #ffffff'), { glow: 0.08 }, 0.5), innerDk: two(P('#360c28 #6a2244 #a8465e #d87a86'), P('#30187a #6438b8 #9a64ec #c89cff'), {}, 0.35),
  ring: { T: P('#0e0a24 #1a1438 #2a2250 #40366e') } as Mat, nose: { T: P('#6a1c3c #b04464 #e87a8c #ffb4b4 #ffffff'), spec: true } as Mat, mouth: { T: P('#2a0620 #4e1036 #7a2048 #a03858') } as Mat, tongue: { T: P('#8a2a4a #d05870 #f48c92 #ffc0b8') } as Mat, tooth: { T: P('#a8a0c8 #dcd8ee #ffffff #ffffff') } as Mat, pad: { T: P('#8a3a58 #d06a80 #f49ca0 #ffd0c8') } as Mat,
  shirt: two(P('#7a6c9c #a99cc6 #d8cfe6 #f7f2fa #ffffff'), P('#4c5cae #7c94dc #b4c8f6 #e4efff #ffffff'), { low: 0.5 }, 0.08), shirtDk: two(P('#6a5c8c #9184b0 #beb2d2 #e0d8ea'), P('#3c4a98 #6278c4 #92aae6 #c4d8fa'), { low: 0.5 }), glove: two(glove, silver, { low: 0.55 }, 0.14), gloveDk: two(P('#5a4a76 #877a9e #b6aac8 #d8d0e2'), P('#3c4a98 #6278c4 #92aae6 #c4d8fa'), { low: 0.5 }),
  red: { T: P('#3c0824 #7a1236 #bc2546 #ec4c5a #ff9a88'), low: 0.6 } as Mat, redDk: { T: P('#280518 #560c2a #8c1a3a #bc3448'), low: 0.6 } as Mat,
  gold: { T: G.gold, spec: true } as Mat, goldDk: { T: G.gold, bias: -0.35 } as Mat, silver: { T: G.silver, spec: true } as Mat, trim: two(G.gold, moonGold, { spec: true }, 0.35),
  silk: { T: P('#0c0820 #1a1436 #2c2454 #4c4082 #a79ce0'), spec: true, rim: hex('#ff9a6a') } as Mat, silkHi: { T: P('#1a1436 #342a62 #5a4c96 #8a7cc8 #e0d8ff'), spec: true } as Mat, silkIn: { T: P('#08040f #14081c #260c26 #3c1230') } as Mat,
  dove: { T: P('#7c7cb4 #b4b8e2 #e2e6fa #ffffff #ffffff'), low: 0.6 } as Mat, doveDk: { T: P('#60609a #9498cc #c6cbec #eef0fc'), low: 0.5 } as Mat, beak: { T: P('#a04a10 #e88a24 #ffc25a #ffe9a8') } as Mat,
  black: { T: P('#0a0818 #181430 #2c2650 #4a4278 #a89ee0'), spec: true } as Mat, ivory: two(P('#9a8a9c #cfc2cc #f4ecea #ffffff'), P('#7aa0ff #b8dcff #ecfaff #ffffff'), { spec: true }, 0.75),
  light: { T: P('#7aa4ff #b4dcff #eafaff #ffffff #ffffff'), glow: 0.9 } as Mat, starGold: two(G.gold, P('#e8b850 #ffe28a #fff6cc #ffffff #ffffff'), { spec: true }, 0.8), jade: { T: P('#04322c #0a6450 #18a070 #56dc98 #c4ffd8'), spec: true } as Mat,
};
// ——— Жилет: ромбы с золотой ниткой ———
const VEST = P('#04302c #085c4a #10906a #2cc286 #8cf0b4'), NVEST = P('#062a5a #0c4e8c #1484b4 #40c4dc #b0fbff');
export const WAIST: Mat = { T: VEST, get glow() { return 0.25 * lunar; }, pat: (q, l) => { const T = lunar > 0.5 ? NVEST : VEST, a = q[0] / 3.1, b = q[1] / 2.7, u = a + b, v = a - b, x = u - Math.floor(u), y = v - Math.floor(v), e = Math.min(x, 1 - x, y, 1 - y); if (hyp(Math.min(x, 1 - x), Math.min(y, 1 - y)) < 0.13) return G.gold[l > 0.3 ? 3 : 2]; if (e < 0.075) return tone(T, l + 0.45); const k = (Math.floor(u) + Math.floor(v)) & 1; return tone(T, l - (k ? 0.22 : 0)); } };
// ——— Плащ ———
const VELVET = P('#080b34 #111860 #1c2c94 #2e48bc #5a7ae0'), CRIM = P('#30061e #680e32 #aa1e42 #e2444e #ff947c'), NIGHT = P('#04061f #0a1144 #152368 #223a94 #3c5cc0');
/** u — вбок, v — вниз. Вышитые звёзды и полумесяцы ступенькой. */
const velvet = (q: V3, l: number): RGB => {
  const j = Math.floor(q[1] / 7.5), x = q[0] / 7.5 + (j & 1) * 0.5, i = Math.floor(x), a = (x - i - 0.5) * 7.5, b = (q[1] / 7.5 - j - 0.5) * 7.5; if (q[1] > 3 && (((i + j * 2) % 3 + 3) % 3 === 0 ? moon5(a, -b, 1.75) : star5(a, -b, 1.7))) return G.gold[l > 0.45 ? 4 : l > 0.05 ? 3 : 2];
  return tone(VELVET, l);
};
/** Ночное небо: созвездия на ниточках, млечная полоса. */
export const heaven = (q: V3, l: number): RGB => {
  const a = q[0] / 5.2, b = q[1] / 5.2, i = Math.floor(a), j = Math.floor(b), at = (i: number, j: number): [number, number] => [i + 0.2 + 0.6 * hash(i + 60, j + 90, 1), j + 0.2 + 0.6 * hash(i + 60, j + 90, 2)], [x, y] = at(i, j), tw = 0.5 + 0.5 * Math.sin(clock * 3 + hash(i + 60, j + 90, 3) * 40), u = Math.abs(a - x), v = Math.abs(b - y);
  if ((Math.min(u, v) < 0.075 && Math.max(u, v) < 0.16 + 0.24 * tw) || hyp(u, v) < 0.13) return tw > 0.35 ? WHITE : STAR;
  for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const from = di + dj > 0 ? [i, j] : [i + di, j + dj]; if (hash(from[0] + 60, from[1] + 90, di ? 5 : 6) > 0.5) continue; const [s, t] = at(i + di, j + dj), dx = s - x, dy = t - y, k = clamp(((a - x) * dx + (b - y) * dy) / (dx * dx + dy * dy)); if (hyp(a - x - dx * k, b - y - dy * k) < 0.05) return hex('#6f96ee'); }
  const m = Math.sin(a * 0.9 + b * 0.7) * 0.5 + 0.5; if (hash(Math.floor(q[0] * 2.2) + 400, Math.floor(q[1] * 2.2) + 400, 8) < 0.05 * m) return hex('#a8c8ff'); return tone(NIGHT, l + 0.05 + m * 0.35);
};
const swap = (day: (q: V3, l: number) => RGB, night: (q: V3, l: number) => RGB) => (q: V3, l: number): RGB => (lunar > 0.02 && hash(Math.floor(q[0] * 1.4) + 300, Math.floor(q[1] * 1.4) + 300, 5) < lunar ? night(q, l) : day(q, l));
const crimson = (q: V3, l: number): RGB => tone(CRIM, l + (Math.sin(q[0] * 2.4) > 0.86 ? 0.25 : 0));
export const CLOTH: Mat = { T: VELVET, get glow() { return 0.3 * lunar; }, pat: swap(velvet, heaven) }, LINING: Mat = { T: CRIM, get glow() { return 0.2 * lunar; }, pat: swap(crimson, (q, l) => tone(P('#1a1458 #342a90 #5a4ccc #9284f4 #d4ccff'), l + 0.1)) };
// ——— Глаз: янтарь лучами и щель зрачка; в лунной форме — два месяца ———
const AM = P('#5a1c08 #b0520c #f29418 #ffc638 #fff49a'), AMN = P('#1c6ab8 #48b4f0 #98ecff #e0ffff #ffffff');
export const eye = (s: number, lx: number, ly: number, wide: number, lid: number): Mat => ({ T: AM, get glow() { return 0.28 + 0.5 * lunar; }, pat: (q) => {
  const z = q[2], cx = lx * 0.3 + 0.08 * s, u = q[1] - cx, w = z - ly * 0.24 + 0.02, d = hyp(u, w), A = lunar > 0.5 ? AMN : AM, top = 1 - 2 * lid;
  if (hyp(q[1] - cx + 0.3, z - 0.42) < 0.21 || hyp(q[1] - cx - 0.34, z + 0.4) < 0.1) return WHITE;
  if (lunar > 0.5 ? hyp(u, w) < 0.52 && hyp(u + 0.24, w - 0.1) > 0.42 : hyp(u / (0.25 + 0.2 * wide), w / 0.74) < 1) return lunar > 0.5 ? hex('#1a3a9c') : w < -0.35 ? [74, 24, 60] : INK;
  if (hyp(q[1], z) > 0.88) return A[0]; if (top - z < 0.22) return A[1]; const ray = Math.sin(Math.atan2(w, u) * 12 + 1) > 0.45 && d > 0.45; return A[w > 0.4 ? (ray ? 2 : 1) : w > 0.02 ? (ray ? 3 : 2) : w > -0.45 ? (ray ? 4 : 3) : 4]; } });
// ——— Карты: u, v −1…1 по лицу карты ———
const PAPER = P('#a894a8 #dccfce #fbf4ea #ffffff'), RUBY = P('#6a0c2c #b81c40 #ec3a50 #ff7a74'), COAL = P('#0e0a22 #1e1a3c #352e60 #54498c'), BACK = P('#160a40 #2c1a78 #4a32b4 #7a5ce4');
const heart = (u: number, w: number, r: number) => { const x = Math.abs(u) / r, y = w / r; return y > 0.1 ? hyp(x - 0.48, y - 0.22) < 0.54 : x < 0.98 + y * 0.92 - 0.05 && y > -0.98; };
const spade = (u: number, w: number, r: number) => heart(u, -(w - r * 0.12), r * 0.86) || (Math.abs(u) < r * (0.12 + Math.max(0, -w / r - 0.5) * 0.7) && w < 0 && w > -r);
export type Suit = 'heart' | 'spade' | 'star' | 'moon' | 'door' | 'cat';
const small = (kind: Suit, u: number, w: number, r: number, l: number): RGB | null => { const L = l > 0.3 ? 2 : l > -0.2 ? 1 : 0; if (kind === 'heart') return heart(u, w, r) ? RUBY[L + 1] : null; if (kind === 'spade') return spade(u, w, r) ? COAL[L] : null; if (kind === 'moon') return moon5(u, w, r) ? BACK[L + 1] : null; return star5(u, w, r * 1.15) ? G.gold[L + 1] : null; };
/** Кот в цилиндре — рисунок на карте-двери, пока он внутри. */
const portrait = (u: number, w: number, l: number): RGB | null => {
  const L = (k: number) => (l > 0.2 ? k : Math.max(0, k - 1)), au = Math.abs(u); // u ±0.68, w ±1
  if (w > 0.34 && w < 0.4 && au < 0.33) return P('#1a1436 #2c2454')[L(1)]; if (w >= 0.4 && w < 0.8 && au < 0.19 + (w - 0.4) * 0.09) return w < 0.48 ? RUBY[L(2)] : P('#1a1436 #2c2454 #4c4082')[u < -0.08 && u > -0.14 ? 2 : L(1)];
  if (star5(u, w - 0.44, 0.055)) return G.gold[3];
  const ear = au > 0.14 && w > 0.2 && w < 0.52 - Math.abs(au - 0.31) * 2.2; if (ear) return au > 0.23 && au < 0.36 && w < 0.42 - Math.abs(au - 0.3) * 2 ? M.inner.T[2] : fur[L(3)];
  if (hyp(u / 0.34, (w - 0.14) / 0.27) < 1) { for (const s of [-1, 1]) { const x = u - s * 0.15, y = w - 0.15; if (hyp(x / 0.085, y / 0.08) < 1) return hyp(x / 0.025, y / 0.07) < 1 ? INK : AM[3]; if (s > 0 && Math.abs(hyp(x, y) - 0.115) < 0.014) return G.gold[3]; } if (hyp(u / 0.05, (w - 0.045) / 0.03) < 1) return M.nose.T[2]; if (hyp(u / 0.16, (w + 0.0) / 0.1) < 1) return Math.abs(w + 0.035 - au * 0.3) < 0.012 && au < 0.1 ? cream[0] : cream[L(4)]; return w > 0.28 && Math.abs((au * 11) % 1 - 0.5) < 0.2 ? bar[2] : fur[L(3)]; }
  if (w < -0.08 && w > -0.2 && au < 0.18 && au * 0.6 > Math.abs(w + 0.14) - 0.02) return RUBY[L(2)];
  if (w < -0.1 && w > -0.74) { const k = (-0.1 - w) / 0.64; if (au < 0.05 + 0.02 * k && w > -0.36) return cream[4]; if (au < 0.2 - 0.03 * k && w > -0.6) return Math.abs(au - 0.06 - 0.02 * k) < 0.014 ? G.gold[3] : VEST[L(2)]; if (au < 0.27 + 0.26 * k) return Math.abs(au - 0.25 - 0.26 * k) < 0.02 ? G.gold[3] : au < 0.2 + 0.1 * k ? CRIM[L(2)] : star5(((u * 9) % 1 + 1) % 1 - 0.5, ((w * 9) % 1 + 1) % 1 - 0.5, 0.26) ? G.gold[2] : VELVET[L(2)]; }
  return null;
};
export const face = (kind: Suit): Mat => ({ T: PAPER, pat: (q, l) => {
  const u = q[0] * 0.68, w = q[1], e = Math.min(0.68 - Math.abs(u), 1 - Math.abs(w)), big = kind === 'door' || kind === 'cat';
  if (e < (big ? 0.022 : 0.05)) return PAPER[l > 0 ? 1 : 0]; if (!big) { const cu = u * Math.sign(w) , cw = Math.abs(w); if (hyp(cu + 0.44, 0) < 0.2 && cw > 0.6) return small(kind, cu + 0.44, cw - 0.76, 0.15, l) ?? tone(PAPER, l); return small(kind, u, w, 0.42, l) ?? tone(PAPER, l + 0.2); }
  if ((e > 0.05 && e < 0.075) || (e > 0.095 && e < 0.107)) return G.gold[l > 0.2 ? 3 : 2];
  const cu = 0.68 - Math.abs(u), cw = 1 - Math.abs(w); if (cu < 0.29 && cw < 0.29 && cu > 0.107 && cw > 0.107) { if (moon5((cu - 0.2) * Math.sign(-u), (cw - 0.2) * Math.sign(-w), 0.062)) return RUBY[2]; if (hyp(cu - 0.107, cw - 0.107) < 0.2 && hyp(cu - 0.107, cw - 0.107) > 0.18) return G.gold[2]; }
  if (kind === 'cat') { const p = portrait(u, w, l); if (p) return p; }
  const a = Math.atan2(w, u), d = hyp(u, w); if (kind === 'door') { if (star5(u, w, 0.44)) { const k = ((a - Math.PI / 2) / TAU * 10 % 1 + 1) % 1; return !star5(u, w, 0.385) ? G.gold[1] : G.gold[k < 0.5 ? 3 : 2]; } if (star5(u, w, 0.5)) return COAL[1]; }
  if (e > 0.107 && Math.abs(((a / TAU * 24) % 1 + 1) % 1 - 0.5) < 0.25 && d > (kind === 'cat' ? 0.2 : 0.5)) return tone(P('#c8a890 #f0d8b0 #fff0cc #fff8e0'), l); if (d > 0.56 && d < 0.585 && e > 0.107) return RUBY[2];
  return tone(PAPER, l + 0.2); } });
/** Рубашка карты: ромбы и луна. */
export const BACKS: Mat = { T: BACK, pat: (q, l) => { const u = q[0] * 0.68, w = q[1], e = Math.min(0.68 - Math.abs(u), 1 - Math.abs(w)); if (e < 0.05) return PAPER[l > 0 ? 2 : 1]; if (e < 0.085) return G.gold[2]; if (hyp(u, w) < 0.33) return moon5(u, w, 0.25) ? G.gold[3] : hyp(u, w) > 0.29 ? G.gold[2] : BACK[0]; const a = (u + w) * 5, b = (u - w) * 5; return Math.min(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b))) < 0.1 ? BACK[3] : tone(BACK, l); } };
/** Шёлковые платки: у каждого свой цвет и узор. */
const SILKS = ['#5a0a2c #a81a40 #e02c48 #f85a5c #ff9c84', '#7a3208 #c97a16 #f0a420 #ffc840 #ffe88c', '#04403c #0a7a60 #12a070 #34c88c #90f0b8', '#101c6c #2440b4 #3864e0 #5c90fa #a4ccff', '#34106c #6426b0 #8c3cd8 #b468f0 #dca4ff'].map(P);
export const silkCloth = (i: number): Mat => { const T = SILKS[i % 5], U = SILKS[(i + 1) % 5]; return { T, low: 0.6, pat: (q, l) => { const x = q[0], y = q[1], e = Math.min(x, y, 1 - x, 1 - y); if (e < 0.09) return tone(U, l); const a = x * 3 - Math.floor(x * 3) - 0.5, b = y * 3 - Math.floor(y * 3) - 0.5; return (i % 2 ? hyp(a, b) < 0.22 : star5(a, b, 0.32)) ? T[l > 0 ? 4 : 3] : tone(T, l); } }; };
/** Мраморный лунный камень на пряжке. */
export const MOONSTONE: Mat = { T: P('#8a9ce0 #c4d4ff #f0f6ff #ffffff #ffffff'), glow: 0.35, spec: true };
