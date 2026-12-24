import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [34, 14, 74];
export const T = {
  wind: P('#0c3c9c #1470cc #30b8e0 #98f0ec #ffffff'), storm: P('#180c44 #30206c #5c3c9c #9c70d0 #f0d8ff'),
  plate: P('#8ca4dc #d4e4f8 #ffffff #ffffff #ffffff'), rose: P('#b04c88 #f0a8c0 #fff0e8 #ffffff #ffffff'), blue: P('#0c2c88 #1c48b8 #3c70e0 #6c9cf4'), pink: P('#901c60 #d43c80 #f86c98 #ffa8b8'),
  btn: P('#140830 #241450 #3c2478 #7c60c0 #e8d8ff'), hat: P('#180c40 #2c1868 #483098 #8068d0 #d8c8ff'), red: P('#700c3c #c01c38 #f04038 #ff8058 #ffd0a0'), yel: P('#b84c10 #f09014 #ffcc20 #fff068 #fffcd8'), wool: P('#0c5c4c #189c68 #58d070 #c0f088 #f8ffd0'), wht: P('#a898d0 #dcd4f0 #fffcf0 #ffffff #ffffff'),
  wood: P('#7c3018 #b86428 #ec9c48 #ffd088 #fff4d0'), gold: P('#8c3c10 #d08818 #ffc830 #fff080 #ffffe0'), brick: P('#4c1450 #842858 #bc4058 #e4685c #ff9c78'), dress: P('#9c1868 #e03c88 #ff78a8 #ffb0c0 #ffe8e8'), cop: P('#0c4c5c #148c80 #48c8a0 #a8f0c0 #f0fff0'), brs: P('#8c5020 #c88838 #f4c870 #fff0b8'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { ink: m([INK, INK, INK, INK]), btn: m(T.btn, { spec: true }), hat: m(T.hat, { spec: true }), red: m(T.red), yel: m(T.yel, { spec: true }), wool: m(T.wool), wht: m(T.wht), wood: m(T.wood), gold: m(T.gold, { spec: true }), brick: m(T.brick), cop: m(T.cop, { spec: true }), dress: m(T.dress), brs: m(T.brs) };
export const RZ = 15; // конёк крыши
