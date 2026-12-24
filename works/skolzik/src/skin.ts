import { nz, P, type Mat, type RGB, type V3 } from './kit';
export const INK: RGB = [22, 12, 66];
export const T = {
  soap: P('#a01880 #e83c98 #ff78b4 #ffacd0 #ffe4f0'), vein: P('#c4549c #f890bc #ffc4dc #ffe4f0 #ffffff'), sdk: P('#801470 #b8207c #e0408c #f468a0'), foam: P('#84a8e4 #c8e0fc #ffffff #ffffff #ffffff'), glove: P('#a89cd8 #dcdcfc #ffffff #ffffff #ffffff'), blk: P('#0c0834 #1c1458 #34288c #6458c4 #b0a8f0'),
  gold: P('#a0480c #e09010 #ffc820 #fff070 #ffffe0'), sil: P('#38487c #7490bc #b8d4e8 #f0fcff #ffffff'), navy: P('#0c0c44 #141864 #20308c #3454bc'), aqua: P('#0c6c98 #14a4b8 #3cd8d0 #94f8e4 #e8fff8'), wht: P('#98a8dc #d0e0f8 #ffffff #ffffff #ffffff'),
  loof: P('#b02c0c #f05818 #ff8c30 #ffc060 #fff0b0'), duck: P('#c87408 #f8ac10 #ffdc28 #fff484 #fffde0'), beak: P('#a82410 #f04c1c #ff8038 #ffb878'), plg: P('#5c0c1c #a01c24 #d83c30 #f87858 #ffc0a0'), wood: P('#703010 #b05c20 #e49440 #ffcc80 #fff0c8'), grn: P('#0c5c4c #14a068 #50dc80 #b0fca8 #f0ffe0'), rose: P('#700c30 #c81438 #f43c50 #ff8890'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { ink: m([INK, INK, INK, INK]), soap: m(T.soap, { spec: true }), sdk: m(T.sdk), foam: m(T.foam), glove: m(T.glove), blk: m(T.blk, { spec: true }), gold: m(T.gold, { spec: true }), sil: m(T.sil, { spec: true }), aqua: m(T.aqua, { spec: true }), wht: m(T.wht, { spec: true }), loof: m(T.loof), duck: m(T.duck, { spec: true }), beak: m(T.beak, { spec: true }), plg: m(T.plg, { spec: true }), wood: m(T.wood), grn: m(T.grn, { spec: true }), rose: m(T.rose), pure: m([[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]]), lid: m(T.sdk) };
/** Мрамор мыла: белые прожилки завитками. */
export const marble = (q: V3): RGB[] | null => { const u = q[0] * 0.24, v = q[1] * 0.2, w = Math.sin(u * 2.2 + 2.6 * nz(u * 1.3 + 9, v * 1.3 + 4) * 2 + v * 1.4); return w > 0.8 ? T.vein : w < -0.93 ? T.sdk.concat([T.soap[3]]) : null; };
