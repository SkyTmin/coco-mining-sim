import { P, type Mat, type RGB } from './kit';
export const INK: RGB = [28, 8, 44];
export const T = {
  sc: P('#2c0c44 #54185c #8c2c64 #c8505c #f49058 #ffd890'), face: P('#a04c70 #d88088 #f8b8a0 #ffdcc4 #fff4e4'), claw: P('#a07090 #dcb8b0 #fcecd0 #ffffff'), yarn: P('#54042c #940c34 #d81c3c #ff484c #ff8c74 #ffc4a4'), yel: P('#a04c10 #e08c18 #ffc83c #fff090'),
  chair: P('#04242c #08483c #107450 #2ca860 #80e080 #d4ffb0'), wood: P('#30102c #5c203c #904040 #c86c44 #f4a860'), gold: P('#6c2420 #b45818 #f0a020 #ffd858 #fff8c8'), lace: P('#9088c8 #ccc4f0 #f4ecff #ffffff'),
  gir: P('#9c5058 #dc9458 #f8c874 #ffe8a0 #fffad8'), spot: P('#481c38 #7c2c38 #b44c34 #e07c3c'), muz: P('#8c5470 #c48890 #ecbcac #ffe4d0'), blue: P('#241060 #44209c #7044d0 #a87cf0'), snow: P('#6c7ccc #a4bcf0 #dcf0ff #ffffff #ffffff'),
  slip: P('#641468 #a42888 #ec50a0 #ff94c0 #ffd4e4'), teal: P('#04283c #0c4858 #147478 #30a490 #7cd8b0'), por: P('#5868b8 #98a8e0 #dce4fa #ffffff #ffffff'), tea: P('#8c2c10 #c8541c #f08c2c #ffc454'), moth: P('#6c5078 #a888a0 #dcc4c0 #fff0dc'), tongue: P('#8c1458 #d83874 #ff789c #ffc0cc'), shade: P('#d86c1c #ffb03c #ffe078 #fff8c0 #ffffff'),
};
const m = (t: RGB[], o: Partial<Mat> = {}): Mat => ({ T: t, ...o });
export const M = { sc: m(T.sc, { spec: true, low: 0.35 }), face: m(T.face), claw: m(T.claw, { spec: true }), ink: m([INK, INK, INK, INK]), eye: m(P('#b8a8e0 #f0ecff #ffffff #ffffff')), iris: m(P('#501830 #7c2838 #b0483c #d87c48')), pupil: m([INK, INK, INK, INK]), gold: m(T.gold, { spec: true }), wood: m(T.wood, { spec: true }), chair: m(T.chair, { grain: 0.7 }), tongue: m(T.tongue, { spec: true }) };
/** Вязка: петли-галочки рядами, жёлтая полоса каждые 12 петель. u вдоль, v поперёк. */
export const PER = 9; export const knit = (u: number, v: number): RGB[] => { const k = ((u % PER) + PER) % PER, c = Math.floor(v / 1.15), f = v / 1.15 - c, w = (k + Math.abs(f - 0.5) * 1.3) / 0.9, h = w - Math.floor(w), Q = k > 6.9 && k < 8.4 ? T.yel : T.yarn, d = h < 0.24 || f < 0.12; return Q === T.yel ? (d ? [Q[0], Q[0], Q[1], Q[1]] : [Q[1], Q[1], Q[2], Q[3]]) : d ? [Q[0], Q[0], Q[1], Q[1], Q[2]] : [Q[0], Q[1], Q[2], Q[3], Q[4]]; };
