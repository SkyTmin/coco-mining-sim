// Комната вышита крестиком по канве: малиновые обои, окно с холмом и волками. Где была Луна, нитки спороты, видна голая канва.
import { tint } from '../engine/palette';
import { H, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { box, curve, F3, fbm, hash, lathe, P, pick, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import { stuff } from './guests';
import { BED, BX } from './moon';
import type { Still } from './show';
import { M, T } from './skin';
export const ROUND = 4;
const Q = 4, WALL = P('фиалка0.7 фиалка1 фиалка1.3 фиалка1.8 фиалка3 фиалка4'), LINEN = P('фиалка4 кость4 кость5'), SKY = P('синь0 синь0.5 синь1 синь1.6 синь2.4'), HILL = P('бирюза0 бирюза1 бирюза2 бирюза3'), WLF: RGB = tint('ночь');
const GN: RGB[] = [tint('бирюза1.6'), tint('бирюза2.5')], PE: RGB[] = [tint('фиалка3.5'), tint('янтарь4')];
const MOTIF = ['.......a.......', '......aba......', '......aba......', '...c..aba..c...', '..ccc..a..ccc..', '.ccdcc.e.ccdcc.', '..ccc.eee.ccc..', '...c.eefee.c...', '..e.eeffeee.e..', '.eee.efffe.eee.', 'eefee.efe.eefee', '.eee.efffe.eee.', '..e.eeffeee.e..', '...c.eefee.c...', '..ccc.eee.ccc..', '.ccdcc.e.ccdcc.', '..ccc..a..ccc..', '...c..aba..c...', '......aba......', '......aba......', '.......a.......', '...............'];
const KEY: Record<string, number> = { a: 4, b: 5, c: 4, d: 5, e: 3, f: 5 };
const WIN = { x: 16, y: 22, w: 13, h: 24 }, HOLE = { x: 17, y: 13, r: 5.4 };
/** Цвет стежка в клетке (i, j); null — голая канва. t — секунда круга. */
function stitch(i: number, j: number, t: number): RGB | null {
  const dx = i - WIN.x, dy = j - WIN.y, arch = dy < -8 ? Math.hypot(dx, (dy + 8) * 1.0) : Math.abs(dx), lim = 13.5, inW = arch < lim && dy < WIN.h - 6 && dy > -21;
  if (inW) { const e = Math.max(arch - (lim - 2.2), dy - (WIN.h - 8.6)); if (e > 0) return ((i + j) & 3) === 0 ? T.mint[3] : e > 1.2 ? T.mint[1] : T.mint[2]; if (Math.abs(dx) < 1 && dy > -6 && dy < 0 && false) return T.mint[2];
    const dh = Math.hypot(i - HOLE.x, j - HOLE.y); if (dh < HOLE.r) return null; if (dh < HOLE.r + 1 && hash(i, j) > 0.45) return null;
    const hz = 32 + 1.6 * Math.sin(i / 5 + 0.6) - 2; // волки сидят на холме мордами вверх
    for (const [wx, d, k] of [[8, 1, 0], [24, -1, 1]] as const) { const wy = Math.round(30 + 1.6 * Math.sin(wx / 5 + 0.6)), up = Math.floor(t + k) % 2, W0 = up ? WUP : WDN, a = (i - wx) * d + 4, b = 9 - (wy - j); if (b >= 0 && b < 10 && a >= 0 && a < 9) { const ch = W0[b][a]; if (ch === 'x') return WLF; if (ch === 'o') return T.gold[3]; } }
    if (j > hz) return HILL[Math.min(3, Math.max(0, Math.floor(1.2 + (hz + 3 - j) * 0.5 + hash(i, j) * 1.4)))]; const h = hash(i * 3.3, j * 1.7); if (h > 0.965) { const ph = Math.sin(((t / ROUND) * Math.floor(1 + h * 200 % 2) + h * 40) * TAU); return ph > 0.2 ? T.gold[4] : ph > -0.4 ? T.gold[2] : SKY[4]; } return SKY[Math.min(4, Math.max(0, Math.floor((j / 34) * 3.2 + 0.2 + fbm(i / 5, j / 3) * 1.0)))]; }
  if (arch < lim + 1.2 && dy < WIN.h - 5 && dy > -22) return WALL[0]; if (dy >= WIN.h - 6 && dy < WIN.h - 4 && Math.abs(dx) < 15) return dy === WIN.h - 6 ? T.mint[3] : T.mint[1];
  const cx = i - 51, cy = j - 40, glow = Math.max(0, 1 - Math.hypot(cx, cy * 1.05) / 52), c = Math.floor((i + 200 * 16) / 16), a = (i + 3200) % 16, b = (j + (c & 1) * 11 + 440) % 22, m = a < 15 ? KEY[MOTIF[b][a]] : undefined, k = 1.5 + glow * 1.6; if (m === undefined) return WALL[Math.floor(k + (((i * 3 + j) % 7) === 0 ? 0.35 : 0))]; const lit = glow > 0.32; return m === 3 ? (lit ? GN[1] : GN[0]) : m === 4 ? (lit ? WALL[5] : WALL[4]) : lit ? PE[1] : PE[0];
}
const WUP = ['.......xx', '......xx.', '..x..xox.', '...xxxx..', '...xxxx..', '..xxxx...', '..xxxx...', '.xxxxx...', 'x.xxxxx..', '.xxxxxxx.'], WDN = ['.........', '...x.x...', '...xxxx..', '...xoxxxx', '...xxxx..', '..xxxx...', '..xxxx...', '.xxxxx...', '..xxxxx..', 'xxxxxxxx.'];
const px4 = (x: number, y: number, c: RGB | null): RGB => { const u = x & 3, v = y & 3; if (!c) return u === 0 && v === 0 ? LINEN[0] : u === 0 || v === 0 ? LINEN[1] : LINEN[2]; if ((u === 0 && v === 0) || (u === 3 && v === 3 && false)) return [c[0] * 0.55, c[1] * 0.5, c[2] * 0.68]; if (u === v || u + v === 3) return [Math.min(255, c[0] * 1.12 + 8), Math.min(255, c[1] * 1.12 + 8), Math.min(255, c[2] * 1.12 + 8)]; return u === 0 || v === 0 ? [c[0] * 0.78, c[1] * 0.74, c[2] * 0.84] : c; };
export function spot(x: number, y: number, r: V3): Spot { const cam = 170; void cam; const t = Math.min(4000, wallAt(r)); return [t, px4(x, y, stitch(x >> 2, y >> 2, 0)), true]; }
import { EYE } from './kit';
const wallAt = (r: V3) => (-34 - EYE[1]) / r[1];
/** Кровать: спинка с пуговицами, матрас в полоску, рейка с резьбой, шишки. */
export const props = (r: Rig): void => {
  stuff(r); r.skin = 6500; r.tag = 'кровать'; const F = new F3([BX, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), top = (x: number) => 40 + 13 * Math.sqrt(Math.max(0, 1 - (x / 31) ** 2)) - (Math.abs(x) > 24 ? 3 : 0);
  { const N = 24, pt = (i: number, k: number): V3 => { const x = (i / N) * 62 - 31; return [BX + x, -23, k ? top(x) : 0]; }; for (let i = 0; i < N; i++) r.poly([pt(i, 0), pt(i + 1, 0), pt(i + 1, 1), pt(i, 1)], { T: T.mint, alt: (_q, p) => { const x = p[0] / 2 - BX, z = p[2] / 2, a = (((x + z) / 11) % 1 + 1) % 1, b = (((x - z) / 11) % 1 + 1) % 1; return top(x) - z < 4.2 ? null : a < 0.06 || b < 0.06 ? [T.mint[0], T.mint[0], T.mint[1], T.mint[1], T.mint[2]] : [T.mint[0], T.mint[1], T.mint[1], T.mint[2], T.mint[3]]; } }, -0.1); const E = Array.from({ length: 33 }, (_, i) => { const x = (i / 32) * 62 - 31; return [BX + x, -22, top(x) - 1] as V3; }); curve(r, E, 1.9, 1.9, M.mint); for (let a = -3; a <= 3; a++) for (let b = 0; b < 6; b++) { const x = a * 11 + (b & 1) * 5.5, z = 18 + b * 5.5; if (Math.abs(x) < 28 && z < top(x) - 5) r.ell(F3.yaw(Math.PI / 2, [BX + x, -22.4, z]), [0, 0, 0], [0.8, 1.1, 1.1], M.gold); } }
  const PIL = F3.yaw(Math.PI / 2, [BX, -15, 26]); r.ell(PIL.at(0, 13, 3).roll(0.25), [0, 0, 0], [6, 14, 10], { T: T.crm, grain: 2 }); r.ell(PIL.at(0, -13, 3).roll(-0.25), [0, 0, 0], [6, 14, 10], { T: T.crm, grain: 2 });
  const tk = { T: T.tick, alt: (_q: V3, p: V3) => { const u = ((((p[0] / 2 + 100) % 4.4) + 4.4) % 4.4); return u < 1.3 ? T.tkb : u > 2.4 && u < 2.8 ? T.tkb : null; } }; box(r, F, [-20, -29, 3.4], [28, 29, BED], tk); curve(r, [[BX - 29, 28.2, BED - 0.4], [BX + 29, 28.2, BED - 0.4]], 0.7, 0.7, M.coral); curve(r, [[BX - 29, 28.4, 4.2], [BX + 29, 28.4, 4.2]], 0.7, 0.7, M.coral); for (let i = 0; i < 8; i++) r.ell(F3.yaw(Math.PI / 2, [BX - 25.4 + i * 7.25, 28.3, 8.7]), [0, 0, 0], [0.7, 1, 1], M.coral);
  box(r, F, [26, -30, -14], [30, 30, 3.4], { ...M.mint }); for (let i = 0; i < 9; i++) { const c = F3.yaw(Math.PI / 2, [BX - 24 + i * 6, 30.2, -2.4]); r.ell(c, [0, 0, 0], [0.8, 2.3, 2.3], i & 1 ? M.gold : M.coral); } for (const s of [-1, 1]) lathe(r, new F3([BX + s * 31, 29.5, -14], [0, 1, 0], [1, 0, 0], [0, 0, 1]), [[0, 2.6], [20, 2.6], [21, 3.6], [22.4, 3.6], [23.2, 2.0], [25, 3.4], [27.4, 3.6], [29.4, 2.2], [30.2, 0.4]], M.mint, { n: 18, m: 40, cap1: true });
  // нитка от распоротой дырки
  const h: V3 = [-29.5, -33.4, 57]; curve(r, smoothLine([h, [-25, -32, 48], [-29, -31, 42], [-22, -30, 38], [-19, -26, 45]], 26), 0.35, 0.35, M.gold); void H; void hash;
};
export function live(px: Px, t: number, st: Still): void { const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H); for (let j = 0; j < 46; j++) for (let i = 0; i < 32; i++) { const c = stitch(i, j, t); if (!c) continue; for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) { const k = (j * 4 + v) * W + i * 4 + u; if (st.set[k] || st.shut[k]) continue; const q = px4(u, v, c); d[k] = 0xff000000 | (Math.round(q[2]) << 16) | (Math.round(q[1]) << 8) | Math.round(q[0]); } } }
