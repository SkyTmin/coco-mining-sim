// Краски «Котла»: бирюзовая ночь и фиолетовый песок против раскалённой меди. Краб сине-лиловый, как пальмовый вор.
import { tint } from '../engine/palette';
import { hex, type RGB } from '../engine/all';
import type { Mat } from '../engine/rig';
import { P } from './kit';
export const INK: RGB = tint('ночь');
export const T = {
  cop: P('янтарь0 янтарь1 янтарь2 янтарь3 янтарь4 янтарь5'), pat: P('бирюза1 бирюза2 бирюза3 бирюза4 бирюза5'), soot: P('ночь янтарь0 янтарь1 дерево2 дерево3'), hot: P('коралл2 коралл3 янтарь3 золото3 золото5'),
  crab: P('синь0 синь1 синь2 синь3 синь4 синь5'), belly: P('янтарь2 янтарь3 янтарь4 янтарь5 кость5'), tip: P('янтарь1 янтарь2 янтарь3 янтарь4 янтарь5'), wood: P('дерево0 дерево1 дерево2 дерево3 дерево4'),
  por: P('камень3 камень4 камень5 белый белый'), blue: P('синь1 синь2 синь3 синь4'), brass: P('янтарь1 золото2 золото3 золото4 золото5'), tea: P('янтарь1 янтарь2 янтарь3 янтарь4'), steam: P('камень3 камень4 камень5 белый'),
  jel: P('коралл2 коралл3 коралл4 коралл5 белый'), jy: P('янтарь2.6 янтарь3 янтарь4 янтарь5 белый'), jt: P('бирюза2 бирюза3 бирюза4 бирюза5 белый'), urch: P('синь0 синь1 синь2 синь3 синь4'), star: P('янтарь1 янтарь2 янтарь3 янтарь4 янтарь5'), oct: P('коралл1 коралл2.6 коралл3.6 коралл4.4 коралл5'), shell: P('дерево2 дерево4 кость4 кость5 белый'), slug: P('бирюза1 бирюза2 бирюза3 бирюза4'), rock: P('бирюза0 бирюза1 бирюза1.8 камень3 камень4'),
};
export const flat = (c: RGB): Mat => ({ T: [c, c, c, c], soft: true });
export const M = {
  crab: { T: T.crab, spec: true, rim: tint('янтарь4') } as Mat, belly: { T: T.belly } as Mat, tip: { T: T.tip, spec: true } as Mat, brass: { T: T.brass, spec: true } as Mat, wood: { T: T.wood, grain: 0.6 } as Mat, por: { T: T.por, spec: true } as Mat,
  eye: { T: P('камень4 кость5 белый белый') } as Mat, iris: { T: P('янтарь1 янтарь2 янтарь3 янтарь4') } as Mat, pupil: { T: P('#08021c #10062c #180c3c #241450') } as Mat, ink: flat(INK), hot: { T: T.hot, glow: 0.8 } as Mat, steam: { T: T.steam, soft: true, bias: 0.15 } as Mat, tea: { T: T.tea, spec: true, bias: 0.2 } as Mat,
};
