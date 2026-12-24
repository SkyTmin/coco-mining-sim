import { tint } from '../engine/palette';
import { P, type Mat, type RGB } from './kit';
export const INK: RGB = tint('ночь');
export const T = {
  red: P('алый1 алый2 алый3 алый3.5 алый4'), blu: P('синь1 синь2 синь3 синь4 синь5'), stl: P('камень2 камень3.5 камень5 белый белый'), wht: P('камень4 камень5 белый белый белый'), arm: P('ночь синь0 синь1 синь2 синь4'), fil: P('ночь синь0 синь1 камень3 камень4'), fil2: P('синь0 синь1 камень2 камень4 камень5'), iris: P('ночь синь0 синь1 синь1'), lip: P('алый1 алый2 алый3 алый4'), chk: P('алый3 алый3.5 алый4 алый4.5'),
  cop: P('янтарь1 янтарь2 янтарь3 янтарь4 янтарь5'), gold: P('янтарь1 золото2 золото3 золото4 золото5'), mint: P('дерево1 дерево2 дерево3 дерево4 дерево5'), cream: P('кость3 кость4 кость5 белый белый'), bulb: P('камень4 камень5 белый белый белый'), lit: P('золото3 золото4 золото5 белый белый'), pink: P('синь2 синь3 синь4 синь5 белый'), yel: P('янтарь2.6 золото2.7 золото3.3 золото4 золото5'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o }), W: RGB = [255, 255, 255];
export const M = { ink: m([INK, INK, INK, INK]), red: m(T.red, { spec: true }), blu: m(T.blu, { spec: true }), stl: m(T.stl, { spec: true }), wht: m(T.wht), arm: m(T.arm, { spec: true }), fil: m(T.fil), fil2: m(T.fil2), iris: m(T.iris), lip: m(T.lip), chk: m(T.chk), cop: m(T.cop, { spec: true }), gold: m(T.gold, { spec: true }), mint: m(T.mint, { spec: true }), cream: m(T.cream), bulb: m(T.bulb, { spec: true }), lit: m(T.lit, { glow: 0.9 }), pink: m(T.pink, { spec: true }), yel: m(T.yel), pure: m([W, W, W, W]) };
