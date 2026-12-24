import { tint } from '../engine/palette';
import { P, type Mat, type RGB } from './kit';
export const INK: RGB = tint('ночь');
export const T = {
  own: P('трава1 трава2 трава3 трава4 трава5'), bel: P('трава2 трава3 трава4 трава5 белый'), rib: P('трава3 трава4 трава5 белый'), pnk: P('янтарь1 янтарь2 янтарь3 янтарь4 янтарь5'), lip: P('трава1 трава1.5 трава2 трава3'),
  tng: P('алый1 алый2 алый3 алый4 алый5'), fly: P('синь0 фиалка1 фиалка2 фиалка3 фиалка4'), wng: P('лазурь4 лазурь5 белый белый'), hat: P('дерево1 дерево2 янтарь3 янтарь4 янтарь5'), brs: P('янтарь1 золото2 золото3 золото4 золото5'), wood: P('дерево1 дерево2 дерево3 дерево4 дерево5'), tin: P('камень1 камень3 камень4 камень5 белый'), wht: P('камень4 камень5 белый белый белый'), pst: P('камень4 камень5 белый белый белый'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { ink: m([INK, INK, INK, INK]), eye: m(P('камень4 кость5 белый белый')), brs: m(T.brs, { spec: true }), hat: m(T.hat), fly: m(T.fly, { spec: true }), tng: m(T.tng, { spec: true }), wood: m(T.wood), tin: m(T.tin, { spec: true }), wht: m(T.wht), pst: m(T.pst, { spec: true }), lens: m(P('лазурь3.5 лазурь4 лазурь5 белый')) };
export const PZ = 40; // верх жерди
