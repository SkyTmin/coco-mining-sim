// Краски «Маршала»: закат розовый и абрикосовый, лёд ультрамариновый, плащ шафрановый, как у Давида в Мальмезоне.
import { hex, type RGB } from '../engine/all';
import type { Mat } from '../engine/rig';
import { P } from './kit';
export const INK: RGB = [26, 8, 52], PINK = hex('#ff7a9c');
export const T = {
  black: P('#0d0830 #1b1450 #2c2674 #4b469c #8078c8'), white: P('#7a5cae #b494d0 #efd2e0 #fff6ee #ffffff'), gold: P('#7a2a1c #c05e1c #f4a41c #ffd84a #fff8c0'), beak: P('#8c1c28 #d8481c #ff8a1c #ffc040 #fff0a0'),
  coat: P('#120c5c #1c1e8c #2a3cc4 #4a72ee #94c0ff'), red: P('#5c0a3c #a01244 #e0283c #ff6048 #ffb088'), saf: P('#a02c2c #e0601c #ff9e14 #ffcc30 #fff08c'), lin: P('#6a0c44 #a8143c #dc3038 #ff6a48'),
  hide: P('#3c1450 #6a2a64 #9c4a74 #cc7886 #f4b49c #ffe0c0'), nose: P('#2c0c3c #521c50 #7c3460 #b0647c'), ivory: P('#9a6a8c #e0b8a8 #fff0cc #ffffff'), snow: P('#4a54c0 #8c8ce4 #dcc4f0 #fff0f0 #ffffff'),
  fish: P('#1c2a78 #2c5cac #50a4d4 #a8e4ec #ffffff'), rope: P('#5a2430 #9c5034 #d89048 #ffd08c'), felt: P('#0c0830 #181248 #282068 #3c3c94 #6470d0'), mouth: P('#3c0428 #6c0c34 #a41c40 #d84850'), boot: P('#160824 #30123c #582450 #a05c84 #ffd0e0'),
};
export const M = {
  black: { T: T.black, fur: 0.5, rim: PINK } as Mat, sleek: { T: T.black, rim: PINK } as Mat, white: { T: T.white, fur: 0.5 } as Mat, gold: { T: T.gold, spec: true } as Mat, goldD: { T: T.gold, bias: -0.25 } as Mat, beak: { T: T.beak, spec: true } as Mat,
  coat: { T: T.coat, grain: 0.4, rim: hex('#e07cc8') } as Mat, red: { T: T.red } as Mat, hide: { T: T.hide } as Mat, nose: { T: T.nose, spec: true } as Mat, ivory: { T: T.ivory, spec: true } as Mat, snow: { T: T.snow, bias: 0.12 } as Mat,
  rope: { T: T.rope } as Mat, mouth: { T: T.mouth } as Mat, boot: { T: T.boot, spec: true } as Mat, eye: { T: P('#c0a0d8 #ecdcf0 #ffffff #ffffff') } as Mat, iris: { T: P('#5c1010 #a02c14 #e06018 #ffa030') } as Mat, pupil: { T: P('#08031c #0c0628 #140c38 #20164c') } as Mat, ink: { T: [INK, INK, INK, INK], soft: true } as Mat,
  crestT: { T: T.saf, low: 0.4, bias: 0.15 } as Mat, crestD: { T: T.saf, low: 0.4, bias: -0.3 } as Mat, plumeT: { T: T.red, low: 0.4, bias: 0.15 } as Mat, plumeD: { T: T.red, low: 0.4, bias: -0.3 } as Mat, ice: { T: P('#3c5cd8 #78a4f4 #c0e4ff #ffffff'), spec: true, bias: 0.1 } as Mat,
};
