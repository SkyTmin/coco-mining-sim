import { tint } from '../engine/palette';
import { hash, P, type Mat, type RGB, type V3 } from './kit';
export const INK: RGB = tint('ночь');
export const T = {
  moon: P('фиалка3.6 кость4 золото4.4 золото5 белый'), crat: P('янтарь2 янтарь3 янтарь4 янтарь4.5 янтарь5'), lid: P('фиалка2 фиалка3 фиалка4 фиалка4.6'), bag: P('фиалка2 фиалка3 фиалка3.6 фиалка4'),
  cap: P('бирюза1 бирюза2 бирюза3 бирюза4 бирюза5'), crm: P('фиалка4 кость4 кость5 белый белый'), quilt: P('фиалка0 фиалка1 фиалка2 фиалка3 фиалка4'), gold: P('янтарь1 золото2 золото3 золото4 золото5'), coral: P('коралл1 коралл2 коралл3 коралл4 коралл5'),
  mint: P('бирюза1 бирюза2 бирюза3 бирюза4 бирюза5'), wood: P('дерево1 янтарь1.6 янтарь2.6 янтарь3.6 янтарь5'), sheep: P('фиалка3 фиалка4 фиалка5 белый белый'), blk: P('ночь фиалка0 фиалка1 фиалка2'), grey: P('синь0 камень2 камень3 камень4 камень5'),
  water: P('бирюза2 бирюза3 бирюза4 бирюза5 белый'), fish: P('коралл2 коралл3 янтарь3 янтарь4 янтарь5'), suit: P('камень3 камень4 камень5 белый белый'), visor: P('фиалка1 пион2 коралл3 янтарь4 золото5'), pink: P('коралл2 коралл3 коралл4 коралл4.6 коралл5'), tick: P('кость3 кость4 кость5 белый белый'), tkb: P('фиалка2 фиалка3 фиалка4 фиалка4.5 фиалка5'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { ink: m([INK, INK, INK, INK]), crm: m(T.crm), gold: m(T.gold, { spec: true }), coral: m(T.coral), mint: m(T.mint, { spec: true }), wood: m(T.wood, { spec: true }), blk: m(T.blk), grey: m(T.grey), sheep: m(T.sheep, { grain: 0.9 }), water: m(T.water, { spec: true }), fish: m(T.fish, { spec: true }), suit: m(T.suit, { spec: true }), visor: m(T.visor, { spec: true }), pink: m(T.pink), lid: m(T.lid), bag: m(T.bag), cap: m(T.cap), plush: m(T.moon, { fur: 0.9, grain: 1.1 }), wht: m([[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]]) };
/** Кратеры — заплатки, пришитые стежками; панели мяча — швом. q на единичном шаре. */
const CR: [number, number, number, number][] = [[0.9, 0.02, 0.43, 0.15], [0.62, 0.74, 0.22, 0.17], [0.66, -0.72, 0.16, 0.13], [0.72, -0.66, -0.12, 0.07], [0.8, 0.12, -0.6, 0.1], [0.62, 0.62, 0.52, 0.2], [0.42, -0.82, -0.12, 0.17], [0.5, 0.72, -0.42, 0.13], [0.62, -0.46, 0.66, 0.15], [0.3, -0.62, 0.72, 0.1], [0.72, 0.28, -0.66, 0.12], [0.1, 0.97, 0.1, 0.18], [0.66, 0.1, 0.76, 0.09]];
export const patch = (q: V3): RGB[] | null => {
  for (const [a, b, c, r] of CR) { const n = Math.hypot(a, b, c), d = Math.hypot(q[0] - a / n, q[1] - b / n, q[2] - c / n); if (d < r + 0.045) { const g = Math.atan2(q[2] - c / n, q[1] - b / n), st = Math.sin(g * Math.round(r * 95)) > 0.1; if (d > r - 0.035) return st ? T.crm : d < r ? T.crat : null; return T.crat; } }
  const w = Math.abs(q[1]) - 0.8 * Math.sqrt(Math.max(0, 1 - q[2] * q[2] * 0.9)); if (Math.abs(w) < 0.02 && q[0] > -0.2) return Math.sin(q[2] * 44) > -0.1 ? T.lid : null; return null;
};
/** Одеяло: стёжка ромбом, золотые созвездия крестиками, кремовая кайма. */
const STAR: [number, number, number][] = [[-24, 9, 1.5], [-17, 13, 1], [-12, 8, 1.2], [-6, 14, 1.7], [2, 10, 1], [8, 16, 1.4], [15, 10, 1.2], [22, 14, 1.6], [28, 8, 1], [-20, 23, 1.2], [-11, 21, 1], [-3, 25, 1.4], [6, 24, 1], [13, 21, 1.6], [21, 25, 1.2], [-27, 31, 1.6], [-16, 33, 1], [-7, 34, 1.2], [4, 33, 1.6], [12, 34, 1], [24, 33, 1.4], [30, 22, 1], [-32, 18, 1.3]];
const LN: [number, number][] = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14], [15, 16], [16, 17], [18, 19], [19, 20], [3, 10], [5, 13]];
export const quilt = (q: V3): RGB[] | null => { const u = q[0], v = q[1]; if (v < 2.6) return Math.abs(v - 1.3) < 0.35 && Math.sin(u * 3.2) > -0.2 ? T.coral : T.crm;
  for (const [a, b, r] of STAR) { const x = u - a, y = v - b, d = Math.abs(x) + Math.abs(y); if (d > r * 2) continue; if (Math.min(Math.abs(x), Math.abs(y)) < 0.42 + 0.25 * Math.max(0, r - d) || d < r * 0.8) return T.gold; }
  for (const [i, j] of LN) { const [a, b] = STAR[i], [c, d] = STAR[j], L = Math.hypot(c - a, d - b), t = ((u - a) * (c - a) + (v - b) * (d - b)) / L; if (t < 2.4 || t > L - 2.4) continue; if (Math.abs(((u - a) * (d - b) - (v - b) * (c - a)) / L) < 0.32 && t % 2 < 1.15) return T.crm; }
  const e = (((u + v) / 7.5) % 1 + 1) % 1, f = (((u - v) / 7.5) % 1 + 1) % 1; return e < 0.075 || f < 0.075 ? [T.quilt[0], T.quilt[0], T.quilt[1], T.quilt[2], T.quilt[3]] : null; };
void hash;
