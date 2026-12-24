import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [22, 20, 82];
export const T = {
  fur: P('#4c1c50 #8c3448 #c85c34 #f08c3c #fcc070'), dk: P('#341448 #642850 #984434 #c86c3c'), crm: P('#b07898 #e4b8a4 #fce4bc #fffaea #ffffff'), pad: P('#4c1c50 #7c3458 #b05c68 #d88c88'), nose: P('#1c1050 #341c60 #5c3478 #b888b8'),
  red: P('#7c1040 #c02038 #ec4430 #ff8450 #ffc898'), wht: P('#8c90c8 #c8cce8 #f4f4f4 #ffffff #ffffff'), crab: P('#80103c #c82434 #f44c2c #ff8c44 #ffd494'), sil: P('#3c4090 #7c88c4 #c0d0ec #f4fcff #ffffff'), gold: P('#8c3420 #cc6c18 #f4ac24 #fcdc58 #fffcc8'),
  clam: P('#403c80 #6c70b0 #a0a8d4 #dce0f0 #ffffff'), meat: P('#a83c60 #e87078 #fca8a0 #ffdcc8'), stn: P('#2c3468 #4c5c88 #7c90a8 #b4c8cc #e8f4e8'), duck: P('#c06010 #f0a010 #ffd428 #fff080 #ffffd8'), beak: P('#b03010 #f06018 #ff9838 #ffc878'),
  grp: P('#602048 #a83858 #ec6c5c #ffa878 #ffe0b0'), gsp: P('#ec6c5c #ffa878 #ffe0b0 #fff8dc'), sar: P('#1c2c74 #2c5cb0 #58a8e0 #b0ecf4 #ffffff'), sbl: P('#8898d0 #c8d8f0 #ffffff #ffffff'), klp: P('#0c3c38 #187040 #4ca83c #a0d850 #e8f890'), lem: P('#c88010 #f0c020 #fff050 #ffffb0 #ffffff'), pearl: P('#a088d0 #dcc8f0 #ffffff #ffffff #ffffff'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { fur: m(T.fur, { fur: 0.55 }), dk: m(T.dk, { fur: 0.5 }), crm: m(T.crm, { fur: 0.45 }), pad: m(T.pad), nose: m(T.nose, { spec: true }), red: m(T.red, { spec: true }), wht: m(T.wht), crab: m(T.crab, { spec: true }), sil: m(T.sil, { spec: true }), gold: m(T.gold, { spec: true }), ink: m([INK, INK, INK, INK]), eye: m(P('#c0c8f0 #ffffff #ffffff #ffffff')), iris: m(P('#401848 #6c2c38 #a85020 #e89030')), pupil: m([INK, INK, INK, INK]), stn: m(T.stn), lem: m(T.lem), pearl: m(T.pearl, { spec: true }), tongue: m(P('#a02850 #e85868 #ff9088 #ffc0b0')) };
export const WL = 40;
