import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [28, 10, 52];
export const T = {
  own: P('#0c5c50 #189c58 #68d840 #c4f848 #f8ffb0'), bel: P('#108868 #58d068 #c8f460 #f4ffa0 #ffffe0'), rib: P('#108c98 #18c4c0 #78f0d0 #d0fff0'), pnk: P('#8c1c6c #d8388c #ff70a8 #ffb0c4 #ffe4e8'), lip: P('#0c4c50 #147c50 #50bc3c #a8e840'),
  tng: P('#a01850 #e83c68 #ff7c88 #ffb8b0 #ffe8e0'), fly: P('#180c4c #30207c #5c40c0 #9c80f4 #dcd0ff'), wng: P('#80b8d8 #b8e4f0 #e8fcff #ffffff'), hat: P('#6c3018 #a85c28 #dc9440 #fcc878 #fff0c0'), brs: P('#78341c #b86c1c #f0ac30 #ffe070 #fffcd0'), wood: P('#4c1c40 #843c48 #bc6c50 #e8a068 #fcd49c'), tin: P('#403c80 #7070b0 #a8b0dc #e0ecfc #ffffff'), wht: P('#a898c8 #dcd4ec #ffffff #ffffff #ffffff'), pst: P('#b8a0c8 #e4d8ec #fffcf0 #ffffff #ffffff'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { ink: m([INK, INK, INK, INK]), eye: m(P('#c8b8e0 #fffce8 #ffffff #ffffff')), brs: m(T.brs, { spec: true }), hat: m(T.hat), fly: m(T.fly, { spec: true }), tng: m(T.tng, { spec: true }), wood: m(T.wood), tin: m(T.tin, { spec: true }), wht: m(T.wht), pst: m(T.pst, { spec: true }), lens: m(P('#58c8e0 #90ecf4 #d0ffff #ffffff')) };
export const PZ = 40; // верх жерди
