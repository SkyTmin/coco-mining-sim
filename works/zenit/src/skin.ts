// Зенит: краски и чешуя. День — медь и пламя с бирюзовой патиной гребня, крылья из витража. Ночь (Затмение) —
// чёрный сапфир с серебряной каймой, крылья — звёздное стекло. Чешуя переворачивается волной от груди.
import { hex, type RGB } from '../engine/all';
import { hs, tone, type Mat, type Tones } from '../engine/rig';

export const P = (s: string): Tones => s.split(' ').map(hex);
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), fr = (x: number) => x - Math.floor(x);
/** 0 — Зенит, 1 — Затмение; где сейчас волна переворота чешуи; сколько солнца набрано в крылья; часы. */
export let night = 0; let front = -1, heat = 0, clock = 0;
export function look(form: number, hot = 0, t = 0): void { const k = cl((form - 0.05) / 0.9); night = k * k * (3 - 2 * k); front = form * 1.3 - 0.15; heat = hot; clock = t; }
export interface Duo { day: Mat; night: Mat }
const flipA: Mat = { T: P('#ffb03a #ffd884 #fff6d8 #ffffff'), glow: 0.9, soft: true }, flipB: Mat = { T: P('#a898ff #dfe2ff #ffffff #ffffff'), glow: 0.9, soft: true };
/** Чем покрыта часть на расстоянии d от груди: ещё день, сама волна или уже ночь. */
export function M(m: Duo, d: number): Mat { if (front <= -0.1) return m.day; if (front >= 1.15) return m.night; if (d < front - 0.07) return m.night; if (d < front) return d < front - 0.035 ? flipB : flipA; return m.day; }

/** Чешуя: ряды щитков внахлёст, остриём к хвосту. ru — длина ряда, cv — ширина щитка; у каждого тень под краем, светлая кайма и киль. */
function scaled(T: Tones, ru: number, cv: number, edge: Tones | null, o: Partial<Mat> = {}, dir = 1): Mat {
  return { T, low: 0.5, ...o, pat: (q, l) => {
    let u = (q[0] * dir) / ru + 400, row = Math.floor(u), fu = u - row; const x = (r: number) => q[1] / cv + (r & 1) * 0.5 + 400; let c = x(row), k = Math.floor(c), v = (c - k - 0.5) * 2; const cut = v * v * 0.62;
    if (fu < cut) { row--; fu += 1; c = x(row); k = Math.floor(c); v = (c - k - 0.5) * 2; if (fu - 1 > cut - 0.3) return tone(T, l * 0.8 - 0.42); }
    const e = fu - v * v * 0.62; let s = l + (hs(row, k) - 0.5) * 0.16 + 0.12 - fu * 0.3; if (e < 0.2) { if (edge && l > 0.12) return tone(edge, l); s += 0.26; } else if (Math.abs(v) < 0.18 && fu < 0.7) s += 0.12;
    return tone(T, s);
  } };
}
/** Брюшные щитки: поперечные пластины со швом. */
const plates = (T: Tones, seam: RGB, dim: RGB, o: Partial<Mat> = {}): Mat => ({ T, low: 0.5, ...o, pat: (q, l) => { const f = fr(q[0] / 1.75 + 50); if (f < 0.17) return l > 0.05 ? seam : dim; return tone(T, l + 0.12 - (f - 0.17) * 0.42); } });
const flat = (T: Tones, o: Partial<Mat> = {}): Mat => ({ T, ...o });
const COPPER = P('#2b0716 #5f0e1c #9c2119 #d6481b #fb8a34 #ffd680'), COPPER_D = P('#1c0614 #3d0a1c #6a1420 #9c2a1e #cc5226 #f0903e'), SAPH = P('#05061a #0e1238 #1b2464 #3044a0 #6684de #d6e4ff'), SAPH_D = P('#040414 #0a0c2a #131a4a #222f78 #4058b0 #8ea6ec');
const RIM: RGB = hex('#ffe9a8'), RIMN: RGB = hex('#c8d2ff'), EDGE_N = P('#3a3c86 #6a72c8 #a8b6f8 #e6ecff');
export const S: Record<string, Duo> = {
  scale: { day: scaled(COPPER, 2.3, 2.5, null, { rim: RIM }), night: scaled(SAPH, 2.3, 2.5, EDGE_N, { rim: RIMN }) },
  fine: { day: scaled(COPPER, 1.55, 1.75, null, { rim: RIM }), night: scaled(SAPH, 1.55, 1.75, EDGE_N, { rim: RIMN }) },
  limb: { day: scaled(COPPER, 2.0, 2.1, null, { rim: RIM }, -1), night: scaled(SAPH, 2.0, 2.1, EDGE_N, { rim: RIMN }, -1) },
  back: { day: scaled(COPPER_D, 2.3, 2.5, null, { rim: RIM }), night: scaled(SAPH_D, 2.3, 2.5, EDGE_N, { rim: RIMN }) },
  belly: { day: plates(P('#5a2a38 #97604f #d2a273 #f5d8a4 #fff4d2'), hex('#c8842a'), hex('#4a1c2a')), night: plates(P('#07061a #100f2a #1c1c44 #34386e #6a72b4'), hex('#9aa4ff'), hex('#2a2660')) },
  lip: { day: flat(P('#7a2c26 #b8603c #eaa262 #ffd596 #fff0c4')), night: flat(P('#141340 #2a2c70 #5056a8 #8e98e4 #e0e6ff')) },
  fin: { day: flat(P('#06283a #0b5563 #1a948f #56d2b4 #c8ffe0'), { low: 0.4 }), night: flat(P('#1a1450 #3a2c94 #6a5ad8 #a8a0ff #f0f0ff'), { glow: 0.25, low: 0.4 }) },
  finDk: { day: flat(P('#04182a #073c4c #106a70 #2ea698 #7ee0c0'), { low: 0.4 }), night: flat(P('#0e0a34 #241c68 #463aa6 #7a6ee4 #c4c0ff'), { glow: 0.2, low: 0.4 }) },
  web: { day: { T: P('#0a4454 #147a80 #35b8a4 #8cecc8 #e4fff0'), glow: 0.2, pat: (q, l) => { const s = Math.abs(Math.sin(q[1] * 9)); return s < 0.2 ? hex('#073c4c') : tone(P0.web, l * 0.6 + 0.3 + q[0] * 0.3); } }, night: { T: P('#1a1450 #3a2c94 #6a5ad8 #a8a0ff'), glow: 0.4, pat: (q, l) => { const s = Math.abs(Math.sin(q[1] * 9)); return s < 0.2 ? hex('#d8dcff') : tone(P0.webN, l * 0.6 + q[0] * 0.4); } } },
  horn: { day: ringed(P('#3a1c22 #7a4a38 #bc8a58 #ecc98c #fff2cc')), night: ringed(P('#16143a #34346e #6068b0 #a2ace8 #f4f6ff')) },
  bone: { day: flat(P('#5a2c2a #a06a48 #dcae74 #ffe2ac #fffbe4')), night: flat(P('#1c1a4a #3c3e84 #7278c4 #b2baf4 #ffffff')) },
};
const P0 = { web: P('#0a4454 #147a80 #35b8a4 #8cecc8 #e4fff0'), webN: P('#1a1450 #3a2c94 #6a5ad8 #a8a0ff') };
function ringed(T: Tones): Mat { return { T, pat: (q, l) => { const f = fr(q[0] * 4.2); return tone(T, l + 0.15 - (f < 0.24 ? 0.5 : 0) + (f > 0.24 && f < 0.5 ? 0.16 : 0)); } }; }
const one = (m: Mat): Duo => ({ day: m, night: m });
export const GOLD: Mat = { T: P('#4a1e10 #8c4a14 #d08a1e #ffc83e #fff0a0'), spec: true }, GOLD_D: Mat = { T: P('#2e1210 #5c2c12 #985a18 #d09428 #ffd868'), spec: true };
export const goldDuo: Duo = one(GOLD), CLAW: Duo = { day: { T: P('#140810 #33161e #6a3a34 #b88462 #ffe6bc'), spec: true }, night: { T: P('#100c28 #2c2a60 #6a6cb8 #b8c0f4 #ffffff'), spec: true } }, SOCKET: Duo = { day: { T: P('#16060e #340a14 #5c141a #8c281e') }, night: { T: P('#04040f #0a0a24 #14143e #22265c') } }, TOOTH: Mat = { T: P('#a07a5e #dcc09a #fff6e0 #ffffff') };
export const GEM: Duo = { day: { T: P('#083848 #0f8088 #38d0c0 #c8fff0'), glow: 0.3, spec: true }, night: { T: P('#3a2c94 #7a6ee4 #c4c0ff #ffffff'), glow: 0.7, spec: true } };
export const MOUTH: Mat = { T: P('#1c0410 #3c0a1c #741628 #a83036') }, TONGUE: Mat = { T: P('#5c1226 #a8303c #e8606a #ffa8a0') }, FIREMAT: Mat = { T: P('#d0400e #ff8a20 #ffd060 #fff4c8'), glow: 0.95, soft: true }, CORONA_D: Mat = { T: P('#3c2f9c #5c4ac8 #8272ee #a898ff'), glow: 0.9, soft: true }, CORONA: Mat = { T: P('#7a68e8 #b4a8ff #dfe2ff #ffffff'), glow: 0.95, soft: true };
export const MOON: Duo = { day: { T: P('#4a5c84 #8498bc #bcd0e4 #ecf6fa #ffffff'), spec: true }, night: { T: P('#6a5ad8 #a8a0ff #e0e4ff #ffffff'), glow: 0.6, spec: true } };
export const INK: RGB = hex('#16060e'), GLASS: Mat = { T: P('#c87a1e #ffc04a #ffe9a0 #fffbe8'), glow: 0.35, spec: true }, GLASS_D: Mat = { T: P('#4a6a86 #8ab4c8 #c8ecec #ffffff'), glow: 0.1, spec: true };

// ——— крыло-витраж ———
const PANE: Tones[] = [P('#c06a12 #ffae24 #ffd858 #fff4b0'), P('#a84410 #f07a18 #ffae34 #ffe07a'), P('#8a1c16 #d8401c #ff7a2c #ffb860'), P('#6c1024 #b8202c #ee4a34 #ff9058'), P('#4c0c30 #8c163c #cc2c48 #ff6e60')], DEEP = P('#06283a #0a4a60 #126e80 #1f9a9a'), TEAL = P('#06414e #0f8c90 #3cd2bc #c0fff0'), ROSE = P('#6a1450 #b83478 #f470a0 #ffc4d0'), HOT = P('#ff9a20 #ffd050 #fff0a8 #ffffff');
const VOID: Tones[] = [P('#0c1040 #1c2878 #3450c0 #7a9cf4'), P('#0a0c34 #181f66 #2a3ea6 #5a78e0'), P('#080a28 #141852 #222f88 #4460c8'), P('#06071e #101240 #1c2470 #3448a8'), P('#050516 #0c0c30 #181a56 #2c3488')];
const LEAD = hex('#2a0a18'), LEAD_HI = hex('#8c4a1c'), LEADN = hex('#02020c'), LEADN_HI = hex('#5a62c0'), GOLDC = hex('#ffd060'), STAR = hex('#f4f6ff'), STAR2 = hex('#a8b4ff');
const RINGS = [0, 0.13, 0.27, 0.42, 0.58, 0.75, 0.9, 1.01], CUTS = [1, 2, 2, 3, 3, 4, 5];
/** q = [доля от запястья к краю, номер полотнища + доля поперёк]. Свинцовые прожилки, цветные стёкла, в середине полотнища — солнце. */
function glass(q: number[], l: number, nt: boolean): RGB {
  const t = cl(q[0]), k = Math.floor(q[1]), v = cl(q[1] - k), L = 33, wd = 3 + t * 21, wav = t + Math.sin(v * Math.PI) * 0.035; let b = 0; while (b < 6 && wav > RINGS[b + 1]) b++;
  const n = CUTS[b], off = b & 1 ? 0.5 : 0, c = v * n + off, i = Math.floor(c), f = c - i, dT = Math.min(wav - RINGS[b], RINGS[b + 1] - wav) * L, dV = (Math.min(f, 1 - f) / n) * wd, out = v < 0.02 || v > 0.98;
  const lit = cl(l * 0.42 + 0.46), dy = (t - 0.665) * L, dx = (v - 0.5) * wd, R = Math.hypot(dx, dy);
  // солнце (ночью — луна) в круглом стекле посреди полотнища
  if (R < 4.6 && k < 3) { if (R > 3.9) return nt ? LEADN : LEAD; if (R > 3.1) return nt ? STAR2 : GOLDC; const a = Math.atan2(dy, dx), ray = Math.abs(fr((a / Math.PI) * 4 + 0.5) - 0.5) * 2; if (nt) return Math.hypot(dx - 1.1, dy - 0.5) > 2.5 && R < 2.9 ? STAR : VOID[1][lit > 0.6 ? 2 : 1]; const hotStar = R < 1.35 || (R < 3.1 && ray < 0.95 - (R - 1.2) * 0.5); return hotStar ? tone(R < 1.35 ? HOT : PANE[0], lit + 0.2) : tone(DEEP, lit - 0.1); }
  if (!out && (dT < 0.3 || dV < 0.3)) { if (nt) return dT < 0.3 && lit > 0.45 ? LEADN_HI : LEADN; return heat > 1 - t ? GOLDC : lit > 0.72 && dT < 0.16 ? LEAD_HI : LEAD; }
  const h = hs(i + k * 7, b + 3), mid = cl(Math.min(dT, dV) / 2.2) * 0.42 - 0.12, s = lit + mid + (h - 0.5) * 0.2;
  if (nt) { const gx = Math.floor(dx / 1.1), gy = Math.floor(dy / 1.1), st = hs(gx + k * 31, gy); if (st > 0.955) { const tw = 0.5 + 0.5 * Math.sin(clock * 5 + st * 900); return tw > 0.35 ? STAR : STAR2; } return tone(VOID[Math.min(4, b)], s - 0.12); }
  if (heat > 0 && t > 1 - heat * 1.02) return tone(HOT, s + 0.15);
  if (b === 6) return tone(i & 1 ? TEAL : PANE[4], s); if (b === 3 && h > 0.6) return tone(ROSE, s); return tone(PANE[Math.min(4, b)], s);
}
export const WING: Duo = { day: { T: PANE[2], glow: 0.35, soft: false, low: 0.5, pat: (q, l) => glass(q, l, false) }, night: { T: VOID[2], glow: 0.35, low: 0.5, pat: (q, l) => glass(q, l, true) } };
/** Крыло переворачивается от запястья к краю, стекло за стеклом, а не всё разом. */
export const WINGFLIP: Mat = { T: PANE[2], glow: 0.35, low: 0.5, pat: (q, l) => { const d = 0.6 + 0.4 * cl(q[0]) + (hs(Math.floor(q[1] * 5), Math.floor(q[0] * 8)) - 0.5) * 0.12; if (front > d || front >= 1.14) return glass(q, l, true); if (front > d - 0.06 && front > -0.1) return tone(HOT, l * 0.4 + 0.6); return glass(q, l, false); } };
/** Перепонка у плеча: простые стёкла без солнца. */
const arm = (q: number[], l: number, nt: boolean): RGB => { const u = q[0] * 0.24 + 40, v = q[1] * 0.24 + 40 + (Math.floor(u) & 1) * 0.5, a = Math.min(fr(u), 1 - fr(u)), b = Math.min(fr(v), 1 - fr(v)), h = hs(Math.floor(u), Math.floor(v)), s = cl(l * 0.42 + 0.44) + (h - 0.5) * 0.3 + Math.min(a, b) * 0.4; if (Math.min(a, b) < 0.075) return nt ? LEADN : LEAD; return tone(nt ? VOID[1 + Math.floor(h * 3)] : heat > 0.8 ? HOT : PANE[1 + Math.floor(h * 3)], s); };
export const WEB: Duo = { day: { T: PANE[2], glow: 0.35, low: 0.5, pat: (q, l) => arm(q, l, false) }, night: { T: VOID[2], glow: 0.35, low: 0.5, pat: (q, l) => arm(q, l, true) } };

// ——— глаз, жемчужина ———
const IRIS = P('#8a2008 #e06a10 #ffb422 #ffe86a #fffbd0'), IRISN = P('#5c4ac8 #a898ff #dfe2ff #ffffff');
export function eye(look: number, up: number, wide: number, back: number): Mat {
  return { T: IRIS, glow: 0.7, pat: (q) => { const y = q[1] - look * 0.3, z = q[2] - up * 0.22, r = Math.hypot(y, z * 0.8); if (night > 0.5) return r > 0.82 ? IRISN[1] : r > 0.55 ? IRISN[2] : IRISN[3];
    if (Math.hypot(q[1] - back * 0.34, q[2] - 0.42) < 0.2) return [255, 255, 255]; if (Math.abs(q[1]) > 0.93 || r > 0.97) return hex('#3a0a08'); const slit = (0.1 + wide * 0.16) * Math.sqrt(Math.max(0, 1 - (z * 1.05) ** 2)); if (Math.abs(y) < slit) return INK; if (Math.abs(y) < slit + 0.07) return IRIS[0];
    const st = Math.sin(Math.atan2(z, y) * 19 + r * 3) * 0.6; let v = 3.3 - r * 2.2 - z * 1.3 + st * 0.55; return IRIS[Math.max(1, Math.min(4, Math.round(v)))]; } };
}
const SUNT = P('#e8640c #ffa01c #ffd050 #fff2a8 #ffffff');
export const PEARL = (dark: boolean): Mat => dark ? { T: P('#02020a #06061a #0e0e30 #202458'), glow: 0.05, spec: true } : { T: SUNT, glow: 0.95, soft: true, pat: (q) => { const r = Math.hypot(q[1], q[2]), a = Math.atan2(q[2], q[1]), w = Math.sin(a * 3 + r * 7 - clock * 2.4) + Math.sin(a * 5 - r * 4 + clock * 1.7) * 0.6; return SUNT[Math.max(0, Math.min(4, Math.round(3.9 - r * 3.1 + w * 0.7)))]; } };
