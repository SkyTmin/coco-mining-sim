// Краски «Котла»: бирюзовая ночь и фиолетовый песок против раскалённой меди. Краб сине-лиловый, как пальмовый вор.
import { hex, type RGB } from '../engine/all';
import type { Mat } from '../engine/rig';
import { P } from './kit';
export const INK: RGB = [16, 6, 40];
export const T = {
  cop: P('#4a0e34 #8e2434 #d0502c #fa8838 #ffc070 #fff0c0'), pat: P('#0c3a50 #147070 #2ca890 #74dcb0 #ccfadc'), soot: P('#1c0828 #34102c #5c2030 #8c3a34 #c06040'), hot: P('#c02c1c #f4581c #ff9428 #ffd050 #fff6b8'),
  crab: P('#1c0c5c #34209c #5a3cd0 #8a68f0 #c0a8ff #f0e8ff'), belly: P('#7a3478 #b85c94 #f094a4 #ffc8b8 #fff0e0'), tip: P('#8c1c48 #d83c50 #ff7c5c #ffb488 #ffe8c8'), wood: P('#2c1030 #58243c #8c4444 #c4745c #f0b088'),
  por: P('#5868b8 #98a8e0 #dce4fa #ffffff #ffffff'), blue: P('#18247c #2840b4 #4064dc #7898f4'), brass: P('#5c2028 #a4541c #e89c20 #ffd454 #fff8c4'), tea: P('#8c2c10 #c8541c #f08c2c #ffc454'), steam: P('#7c60c8 #b08ce0 #e4bcf0 #ffe8f8'),
  jel: P('#e04c9c #ff7cb0 #ffb0c0 #ffe4d0 #fffbe8'), jy: P('#f08c20 #ffb43c #ffdc70 #fff4b0 #ffffff'), jt: P('#1ca8a8 #3cd8c0 #90f8d8 #dcfff0 #ffffff'), urch: P('#2c0838 #5c1450 #9c2468 #dc4c84 #ff94ac'), star: P('#8c2030 #d8482c #ff8434 #ffbc50 #ffeca0'), oct: P('#8c1c5c #cc3c78 #f86c8c #ffa4a4 #ffdcd0'), shell: P('#6c3c7c #b87498 #f0b8b0 #ffe8d0 #ffffff'), slug: P('#1c5c50 #38947c #78c89c #c4f0c0'), rock: P('#1a1050 #2c2078 #4a3c9c #7864bc #b098dc'),
};
export const flat = (c: RGB): Mat => ({ T: [c, c, c, c], soft: true });
export const M = {
  crab: { T: T.crab, spec: true, rim: hex('#ff9c54') } as Mat, belly: { T: T.belly } as Mat, tip: { T: T.tip, spec: true } as Mat, brass: { T: T.brass, spec: true } as Mat, wood: { T: T.wood, grain: 0.6 } as Mat, por: { T: T.por, spec: true } as Mat,
  eye: { T: P('#d0a8c8 #fff0dc #ffffff #ffffff') } as Mat, iris: { T: P('#7c1c08 #c84c0c #ff9018 #ffd040') } as Mat, pupil: { T: P('#08021c #10062c #180c3c #241450') } as Mat, ink: flat(INK), hot: { T: T.hot, glow: 0.8 } as Mat, steam: { T: T.steam, soft: true, bias: 0.15 } as Mat, tea: { T: T.tea, spec: true, bias: 0.2 } as Mat,
};
