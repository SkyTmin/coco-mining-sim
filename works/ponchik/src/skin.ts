// Краски героев. Панда: белое уходит в сиреневую тень, чёрное в тёмно-фиолетовую. Обезьянка: золото с кирпичной тенью
// и голубое лицо. Алое и лазурь держат одежду: фартук у одного, жилет у другого.
import { hex, type RGB, type V3 } from '../engine/all';
import { tone, type Mat, type Tones } from '../engine/rig';
export const P = (s: string): RGB[] => s.split(' ').map(hex);
export const INK: RGB = [18, 8, 30];
export const T = {
  white: P('#6b5a9e #9d8fca #cfc8ea #f3eff8 #ffffff'), black: P('#0b0718 #171030 #271c4a #3f3270 #6f60ac'), heat: P('#5c0c2c #a41c38 #e4483c #ff8458 #ffc890'),
  gold: P('#64181a #ac4418 #ea8620 #ffbe3e #fff09a'), mane: P('#94401a #dc8226 #ffc048 #ffe68c #fffbe2'), wetGold: P('#3c0e14 #702814 #a85418 #d88a30 #ffd890'), flour: P('#8078ac #b4aed4 #e2deee #ffffff #ffffff'),
  blue: P('#1a3a86 #3268c6 #5ca6ee #a6deff #ecfaff'), cream: P('#9a7c74 #ceb49c #f2e2c4 #fffbea #ffffff'), pink: P('#8a2850 #d05a7c #f896a4 #ffc8c8 #fff0ea'), hand: P('#120e26 #241e44 #403868 #6a6098 #a49cc8'),
  bam: P('#163c1e #2c6a26 #54a030 #92d048 #e0ff8c'), node: P('#10301a #1f5222 #3a7c2a #6aac3c'), leaf: P('#0c3a26 #1a6630 #36963a #78cc48 #ccf680'), bun: P('#9c7a88 #d8bcae #f8e8d2 #fffaf0 #ffffff'),
  red: P('#4a0a24 #8c1230 #d42c34 #ff5a42 #ffa474'), brass: P('#5a2210 #9c5414 #dc9424 #ffd058 #fff6c4'), teal: P('#0c2e4c #145878 #1f8ea4 #4cc8c8 #b8f6e4'), indigo: P('#120f3a #22205e #383a94 #5c66cc #a0b0f8'),
  iron: P('#14132a #2c2c4e #54587e #8c94b4 #ccd6e8 #ffffff'), dark: P('#0c0a1c #1c1a34 #34345a #585c84 #9aa2c4'), steel: P('#2e3056 #5c648e #98a6c8 #d6e2f2 #ffffff'), wood: P('#3c1816 #74381e #b06a2c #e2a04c #ffdc94'),
  clay: P('#401420 #7a2a24 #b84c2c #ec8244 #ffc484'), honey: P('#7a2c08 #c4660c #f8a01c #ffd248 #fff6b0'), jar: P('#2c1036 #54205a #8c3a78 #c8689c #ffb0c8'), towel: P('#1c2c70 #2f55b4 #4c8ce4 #8cc6ff #dcf4ff'), basket: P('#5a2c12 #96581e #cc9038 #f2c868 #fff2b4'),
  water: P('#123a78 #1f68b4 #38a0e0 #86dcfa #f0ffff'), porcelain: P('#6a7cb0 #a4b8dc #dcebf8 #ffffff #ffffff'), mouth: P('#24041c #4c0c2a #7e1c38 #a83848'), tongue: P('#8c2048 #d84868 #ff8488 #ffc4b8'),
};
export const INKM: Mat = { T: [INK, INK, INK, INK], soft: true };
export const M = {
  black: { T: T.black, fur: 0.62, rim: hex('#7ac8d8') } as Mat, blackT: { T: T.black, low: 0.5, bias: 0.1 } as Mat, blackD: { T: T.black, low: 0.5, bias: -0.3 } as Mat, whiteT: { T: T.white, low: 0.5, bias: 0.1 } as Mat, whiteD: { T: T.white, low: 0.5, bias: -0.32 } as Mat,
  heatT: { T: T.heat, low: 0.5, bias: 0.1 } as Mat, heatD: { T: T.heat, low: 0.5, bias: -0.32 } as Mat, sleek: { T: T.black, rim: hex('#7ac8d8') } as Mat, lid: { T: T.black, bias: 0.12 } as Mat,
  pink: { T: T.pink } as Mat, nose: { T: P('#0a0614 #1c1230 #3c2c58 #7c6c9c'), spec: true } as Mat, claw: { T: P('#6e6488 #bcb4d0 #f6f2fa #ffffff'), spec: true } as Mat, tooth: { T: P('#a898b8 #e8e0ee #ffffff #ffffff') } as Mat, mouth: { T: T.mouth } as Mat, tongue: { T: T.tongue, spec: true } as Mat,
  eye: { T: P('#a49cc8 #e2def2 #ffffff #ffffff') } as Mat, iris: { T: P('#3a1410 #7c3414 #c46a1c #f0a83a'), bias: -0.05 } as Mat, irisM: { T: P('#0c3a2a #1a7044 #36ac54 #8ae878'), bias: -0.05 } as Mat, pupil: { T: P('#06030e #0c0818 #160e28 #241a3c') } as Mat,
  red: { T: T.red } as Mat, redS: { T: T.red, spec: true } as Mat, brass: { T: T.brass, spec: true } as Mat, iron: { T: T.iron, spec: true } as Mat, dark: { T: T.dark } as Mat, steel: { T: T.steel, spec: true } as Mat, wood: { T: T.wood, grain: 0.5 } as Mat, bam: { T: T.bam, spec: true } as Mat, node: { T: T.node } as Mat,
  leaf: { T: T.leaf } as Mat, bun: { T: T.bun } as Mat, honey: { T: T.honey, spec: true } as Mat, bump: { T: P('#a83c60 #ec7c90 #ffb8b8 #ffe8e0 #ffffff'), spec: true } as Mat, welt: { T: P('#8c1838 #d43c50 #ff7c78 #ffb8a4') } as Mat, porcelain: { T: T.porcelain, spec: true } as Mat,
  gold: { T: T.gold, fur: 0.5 } as Mat, goldT: { T: T.gold, low: 0.45, bias: 0.12 } as Mat, goldD: { T: T.gold, low: 0.45, bias: -0.3 } as Mat, face: { T: T.blue } as Mat, cream: { T: T.cream, fur: 0.4 } as Mat, hand: { T: T.hand } as Mat, basket: { T: T.basket } as Mat, water: { T: T.water, spec: true } as Mat,
  flour: { T: P('#a49cc8 #dcd8ec #ffffff #ffffff'), soft: true } as Mat, steam: { T: P('#c8bce0 #ece6f4 #ffffff #ffffff'), soft: true, bias: 0.2 } as Mat, dust: { T: P('#7a4a68 #b07c80 #dcb098 #f4d8b4'), soft: true } as Mat,
};
/** Полоса, рваная прядями: зубцы шириной w и высотой h. */
export const jag = (x: number, w: number, h: number): number => { const k = x / w - Math.floor(x / w), n = Math.floor(x / w), q = Math.sin(n * 91.7) * 43758.5; return (1 - Math.abs(k - 0.5) * 2) * h * (0.55 + 0.45 * (q - Math.floor(q))); };
export const paint = (T2: Tones, l: number): RGB => tone(T2, l);
export type { V3 };
