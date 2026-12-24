import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [30, 10, 58];
export const T = {
  red: P('#7c0840 #c4143c #f83434 #ff6c44 #ffb884'), skin: P('#4c9c78 #8cd47c #c8f48c #ecffb8 #ffffe4'), blk: P('#1c0c40 #301858 #482878 #7048a4 #a888d8'), gold: P('#a44c10 #e08c10 #ffc424 #fff07c #ffffe0'), wht: P('#a898e0 #dcd4fc #ffffff #ffffff #ffffff'), pink: P('#d83878 #ff6c94 #ff9cb0 #ffd0d4 #fff0ec'),
  ber: P('#1c0840 #38105c #601c88 #a03cb8 #f0a0f0'), rip: P('#7c0848 #c81450 #f83c58 #ff8078 #ffd0c0'), unr: P('#2c8048 #6cbc38 #b0e848 #e4fc90 #fcffdc'), leaf: P('#08485c #0c7c60 #28b458 #84e458 #dcfc98'), iris: P('#1c0c40 #301858 #382068 #382068'), nose: P('#b83c68 #f0687c #ff9c8c #ffd0b0 #fff4e0'), wood: P('#4c1450 #883060 #cc6458 #f8a468 #ffe0a4'), stl: P('#4c4c98 #8c94d0 #c8d4f4 #f4fcff #ffffff'),
  bird: P('#2c3088 #4858b8 #7088e0 #a4c0fc #e0f0ff'), brst: P('#c43818 #ff6c20 #ffa03c #ffd078 #fff0c0'), snl: P('#b06898 #f0a8b0 #ffd8c0 #fff4e0 #ffffff'), shl: P('#106890 #18a0b8 #40dcd0 #a0fce0 #f0fff4'), bee: P('#b06c08 #f0b010 #ffe030 #fff890 #ffffe0'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o }), W: RGB = [255, 255, 255];
export const M = { ink: m([INK, INK, INK, INK]), red: m(T.red), skin: m(T.skin), blk: m(T.blk), boot: m(T.blk, { spec: true }), gold: m(T.gold, { spec: true }), wht: m(T.wht), pink: m(T.pink), ber: m(T.ber, { spec: true }), rip: m(T.rip, { spec: true }), unr: m(T.unr, { spec: true }), leaf: m(T.leaf), iris: m(T.iris), nose: m(T.nose, { spec: true }), wood: m(T.wood), stl: m(T.stl, { spec: true }), bird: m(T.bird), brst: m(T.brst), snl: m(T.snl), shl: m(T.shl, { spec: true }), bee: m(T.bee), pure: m([W, W, W, W]) };
