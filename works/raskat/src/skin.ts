// Раскат: краски и детали. Две жизни одной палитры: гроза (индиго, серебро, бирюза) и Буря (фиолетовая бездна, белое золото).
import { hex, type RGB } from '../engine/all';
import { mixc } from '../engine/old';
import type { Mat } from '../engine/rig';

const P = (s: string): RGB[] => s.split(' ').map(hex);
const fur = P('#0f1030 #1b1f4c #2a306c #3d468e #5661b2 #8290dc'), furHi = P('#1b1f4c #2a306c #3d468e #5661b2 #7683d2 #a6b4f4'), dark = P('#0a0a22 #12143a #1c2050 #2a2f6a #3c4488 #5a66b4');
const abyss = P('#08050f #130c22 #21153a #342252 #4c3474 #7452a6'), abyssHi = P('#130c22 #21153a #342252 #4c3474 #6a4a9a #a07ad6'), abyssDk = P('#040208 #0c0716 #160d28 #24163e #38245a #5a3f86');
const silver = P('#3c4468 #67709a #99a3c6 #cdd5ea #ffffff'), silverHi = P('#5a6388 #8b95ba #bcc5de #e8edfa #ffffff'), silverN = P('#453a66 #7566a0 #aa9ad0 #dccff2 #ffffff');
const cloud = P('#10152a #1c2542 #2c3a60 #435583 #6a80b0 #a9bfe4'), cloudN = P('#0c0618 #1a0f30 #2e1b50 #482c78 #7048aa #b48cec');
const crystal = P('#1c5468 #3a94a8 #74d0dc #c4f6fa #ffffff'), blaze = P('#a85a10 #e8a428 #ffd85c #fff4b8 #ffffff');
const gold = P('#4a2a0a #86500f #c8862a #f4c058 #fff2bc'), copper = P('#3a1810 #6e3216 #a85a24 #dc9040 #ffd490');
const lacquer = P('#2c070c #521014 #861a1c #bc3224 #ea6a40'), skin = P('#6a5238 #9c8058 #cdb084 #eedaaa #fff8dc');
export const VEIN = P('#0c6a80 #22b8cc #6cf2f0 #f0ffff'), BLAZE = P('#e08a1c #ffcf4a #fff0a0 #ffffff');
export const INK: RGB = [6, 6, 22], WHITE: RGB = [255, 255, 255];

const list: { m: Mat; day: RGB[]; night: RGB[]; g0: number; g1: number; r0?: RGB; r1?: RGB }[] = [];
const two = (day: RGB[], night: RGB[], o: Partial<Mat> = {}, g1 = o.glow ?? 0): Mat => { const m: Mat = { T: day, ...o }; list.push({ m, day, night, g0: o.glow ?? 0, g1, r0: o.rim, r1: o.rim ? hex('#c9a4ff') : undefined }); return m; };
const R: RGB = hex('#7ee6ee');
export const M = {
  fur: two(fur, abyss, { fur: 1.25, rim: R }), furHi: two(furHi, abyssHi, { rim: R, low: 0.5 }), furDk: two(dark, abyssDk, { fur: 1.1, rim: R }), lock: two(fur, abyss, { rim: R, low: 0.5 }), lockDk: two(dark, abyssDk, { low: 0.5 }),
  silver: two(silver, silverN, { fur: 1.1 }), silverHi: two(silverHi, silverN, { low: 0.4 }), silverDk: two(silver, silverN, { bias: -0.3, low: 0.4 }),
  crystal: two(crystal, crystal.map((c) => mixc(c, [255, 250, 220], 0.35)), { spec: true, glow: 0.3 }, 0.62), core: two(blaze, blaze, { glow: 0.9 }),
  gold: { T: gold, spec: true } as Mat, goldDk: { T: gold, bias: -0.35 } as Mat, copper: { T: copper, spec: true } as Mat,
  cloud: two(cloud, cloudN, { soft: true }), cloudHi: two(cloud, cloudN, { soft: true, bias: 0.24 }), cloudDk: two(cloud, cloudN, { soft: true, bias: -0.34 }),
  lacquer: two(lacquer, P('#4a0c14 #8a1a1c #c8321e #f46a2c #ffbc60'), { spec: true }, 0.18), head: two(skin, P('#c07a14 #ffcf4a #ffe88c #fff8d0 #ffffff'), {}, 0.5),
  claw: { T: P('#14141c #33333f #6a6a7c #b8b8c8 #ffffff'), spec: true } as Mat, pad: { T: P('#0e0c18 #1c182a #30283e #4c4058') } as Mat, nose: { T: P('#06060c #12121e #262638 #5a5a78'), spec: true } as Mat,
  lip: { T: P('#08060e #100c18 #1a1424 #2a2036') } as Mat, mouth: { T: P('#1a040c #3a0c1a #641a2c #8a2c40') } as Mat, tongue: { T: P('#6a1a30 #a03048 #d05468 #f08c94') } as Mat, fang: { T: P('#8a90ac #c8cede #f2f5fc #ffffff') } as Mat,
  socket: { T: [INK, INK, [14, 12, 34], [24, 20, 48]] } as Mat, eye: two(P('#a86a08 #e8a418 #ffd84a #fff6a8'), P('#ffd84a #fff6a8 #ffffff #ffffff'), { glow: 0.85 }, 1), pupil: { T: [INK, INK, INK, INK] } as Mat,
  rock: { T: P('#1a1d32 #2f3656 #4e5880 #7c88b2 #b4c0e2'), grain: 1.1 } as Mat, rockDk: { T: P('#10121f #1f2440 #353d60 #525d86 #7c88b2'), grain: 1.1 } as Mat,
  lash: { T: P('#1a0e0a #34201a #5a3a2a #8a6040') } as Mat,
};
/** Насколько он уже Буря: 0…1. */
export let storm = 0;
export function look(form: number): void {
  const k = Math.max(0, Math.min(1, (form - 0.1) / 0.8)); storm = k * k * (3 - 2 * k);
  for (const d of list) { d.m.T = storm <= 0 ? d.day : storm >= 1 ? d.night : d.day.map((c, i) => mixc(c, d.night[Math.min(i, d.night.length - 1)], storm)); if (d.g0 || d.g1) d.m.glow = d.g0 + (d.g1 - d.g0) * storm; if (d.r0) d.m.rim = mixc(d.r0, d.r1!, storm); }
}
/** Цвет жилы: бирюза, в Буре — белое золото. */
export const vein = (l: number): RGB => { const i = Math.max(0, Math.min(3, Math.round(l * 3))); return mixc(VEIN[i], BLAZE[i], storm); };
