// Краски «Маршала»: закат розовый и абрикосовый, лёд ультрамариновый, плащ шафрановый, как у Давида в Мальмезоне.
import { tint } from '../engine/palette';
import { hex, type RGB } from '../engine/all';
import type { Mat } from '../engine/rig';
import { P } from './kit';
export const INK: RGB = tint('ночь'), PINK = tint('лазурь4');
export const T = {
  black: P('ночь синь0 синь0.8 синь1.5 синь3'), white: P('камень3 камень4 камень5 белый белый'), gold: P('янтарь1 янтарь2 золото3 золото4 золото5'), beak: P('коралл1 янтарь2 янтарь3 янтарь4 янтарь5'),
  coat: P('синь0 синь1 синь2 синь3 синь4'), red: P('алый1 алый2 алый3 алый3.6 алый4'), saf: P('янтарь1 янтарь2 янтарь3 золото3 золото4'), lin: P('алый1 алый2 алый3 алый3.6'),
  hide: P('дерево0 дерево1 дерево2 дерево3 дерево4 дерево5'), nose: P('дерево0 дерево1 дерево2 дерево3'), ivory: P('кость3 кость4 кость5 белый'), snow: P('лазурь3.6 лазурь4.4 лазурь5 белый белый'),
  fish: P('лазурь1 лазурь2 лазурь3 лазурь4 лазурь5'), rope: P('дерево1 дерево2 янтарь3 янтарь4'), felt: P('ночь синь0 синь0.6 синь1 синь2'), mouth: P('алый0 алый1 алый2 алый3'), boot: P('ночь дерево0 дерево1 дерево2 дерево4'),
};
export const M = {
  black: { T: T.black, fur: 0.5, rim: PINK } as Mat, sleek: { T: T.black, rim: PINK } as Mat, white: { T: T.white, fur: 0.5 } as Mat, gold: { T: T.gold, spec: true } as Mat, goldD: { T: T.gold, bias: -0.25 } as Mat, beak: { T: T.beak, spec: true } as Mat,
  coat: { T: T.coat, grain: 0.4, rim: tint('синь4') } as Mat, red: { T: T.red } as Mat, hide: { T: T.hide } as Mat, nose: { T: T.nose, spec: true } as Mat, ivory: { T: T.ivory, spec: true } as Mat, snow: { T: T.snow, bias: 0.12 } as Mat,
  rope: { T: T.rope } as Mat, mouth: { T: T.mouth } as Mat, boot: { T: T.boot, spec: true } as Mat, eye: { T: P('камень4 кость5 белый белый') } as Mat, iris: { T: P('янтарь1 янтарь2 янтарь2.6 янтарь3.4') } as Mat, pupil: { T: P('#08031c #0c0628 #140c38 #20164c') } as Mat, ink: { T: [INK, INK, INK, INK], soft: true } as Mat,
  crestT: { T: T.saf, low: 0.4, bias: 0.15 } as Mat, crestD: { T: T.saf, low: 0.4, bias: -0.3 } as Mat, plumeT: { T: T.red, low: 0.4, bias: 0.15 } as Mat, plumeD: { T: T.red, low: 0.4, bias: -0.3 } as Mat, ice: { T: P('лазурь3 лазурь4 лазурь5 белый'), spec: true, bias: 0.1 } as Mat,
};
