import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [16, 6, 44];
export const T = {
  blk: P('#0a0628 #121248 #1c2c74 #2c5cb0 #74b8ec'), grn: P('#04143c #064058 #0a7c70 #2cc890 #c0ffb4'), vio: P('#14083c #3c1090 #7430d0 #bc68f8 #f4c0ff'), blu: P('#080c44 #0c2c8c #1c60d8 #48acfc #c0f0ff'), wh: P('#7464b8 #b8a4e4 #f0e0f8 #ffffff #ffffff'),
  pat: P('#0a2848 #0e4c60 #188074 #40b490 #94e4b4 #e0fcd4'), brz: P('#301040 #6c2440 #ac4c38 #e08840 #ffc870 #fff4c0'), gold: P('#6c1c38 #b84c20 #f49c18 #ffd440 #fff8b8'), sil: P('#403c84 #7480c0 #b8c8f0 #f4faff #ffffff'), red: P('#5c0838 #a81440 #ec3048 #ff7868 #ffc0a0'),
  st1: P('#38143c #6c2c44 #a85848 #dc9458 #f8cc84'), st2: P('#28103c #502048 #84405c #b86c68 #e4a87c'), beak: P('#0c0830 #1c1c50 #383c80 #747cc4 #c8d0ff'), leg: P('#100c38 #201c58 #3c3c88 #7474c4'), tongue: P('#84144c #d43468 #ff7488 #ffb4b0'),
  por: P('#5868b8 #98a8e0 #dce4fa #ffffff #ffffff'), yarn: P('#54042c #a40c38 #e02440 #ff5c5c #ffb09c'), wood: P('#481830 #943c38 #d87c3c #fcb864 #fff0b8'), sun: P('#f08018 #ffb020 #ffdc48 #fff490 #ffffe0'), gem: P('#0c4c5c #10a08c #48f0b0 #d0ffe0 #ffffff'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { gold: m(T.gold, { spec: true }), sil: m(T.sil, { spec: true }), beak: m(T.beak, { spec: true }), leg: m(T.leg, { spec: true }), ink: m([INK, INK, INK, INK]), eye: m(P('#c0b0e8 #f4f0ff #ffffff #ffffff')), iris: m(P('#7c2c10 #c45c10 #f8a020 #ffd860')), pupil: m([INK, INK, INK, INK]), red: m(T.red, { spec: true }), tongue: m(T.tongue) };
