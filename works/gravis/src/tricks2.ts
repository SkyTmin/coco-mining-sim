import type { V3 } from '../engine/math';
// Приёмы второй формы. Тот же приём стыков: всё поверх покоя второй формы (`f2Base`), первый и последний ключ
// пустые. Мир к концу клипа такой же, как в начале: что взято — отдано, что упало — убрано.
import {F3 } from '../engine/rig';
type Animation = { seconds: number; loop?: boolean };
import { hex as hx } from '../engine/math';
import { f2Base, mothF2 } from './form2';
import { type Dust, bump, clamp, cycEnd, feetFor, field, finish, fromField, keyed, lerp, REST_YAW, smooth, sockets, TAU, type GFrame, type Keys, type Moth } from './poses';

export const trick2Clips: Record<string, Animation> = {
  'trick-f2': { seconds: 8 },
  'trick_b-f2': { seconds: 8 },
};

const vadd = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vl = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ============================================================ «Колодец» (8 с, 192 кадра)
// 0–20    приподнимается в воздухе, правую лапу вперёд ладонью вверх, взгляд на неё.
// 22–46   над лапой рождается чёрная точка и растёт; фон вокруг гнётся.
// 46–112  колодец тянет: песок с карниза поднимается тремя рукавами по спирали, у центра быстрее; крошки камня
//         летят следом. Камни колец сходят с орбит. Мотылька затягивает — он бьётся крыльями против тяги.
// 106–112 Гравис замечает мотылька и сжимает лапу —
// 112–115 схлопывание. 115–118 три кадра тишины: всё замерло. 118–140 лаймовая волна: пыль, уши, кольца, мотылька
//         отбрасывает кувырком.
// 120–132 там, где был колодец, осталась крошечная плотная бусина — всё проглоченное. Падает ему на лапу.
// 138–152 смотрит на неё, сдувает пыль с лапы; бусина слетает и встаёт в кольцо. 152–191 — покой, мотылёк
//         возвращается, пошатываясь.
const WELL: Keys = [
  [0, {}],
  [14, { rear: 0.42, frX: 24, frZ: 70, pawPitch_fr: -0.9, flX: 6, flZ: 52, headYaw: 0.55, headPitch: -0.15, eyeX: 0.45, eyeY: 0.5, pupil: 0.6, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.6 }],
  [22, { rear: 0.38, frX: 25, frZ: 70, pawPitch_fr: -1, flX: 6, flZ: 51, headYaw: 0.5, headPitch: -0.1, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.1, earL: 1, earR: 1, whisk: 0.7 }],
  // колодец растёт — смотрит заворожённо
  [46, { rear: 0.4, frX: 26, frZ: 71, pawPitch_fr: -1, flX: 6, flZ: 51, headYaw: 0.55, headPitch: -0.12, eyeX: 0.5, eyeY: 0.6, pupil: 0.9, lid: 0, earL: 1, earR: 1, whisk: 0.8, glow: 1 }],
  // тянет: отклоняется назад, держит лапу, уши прижимает от напряжения
  [80, { rear: 0.5, pitch: 0.04, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 4, flZ: 52, headYaw: 0.6, headPitch: -0.05, eyeX: 0.5, eyeY: 0.6, pupil: 0.8, lid: 0.25, earL: 0.2, earR: 0.2, whisk: -0.2, mouth: 0.1, glow: 1 }],
  [104, { rear: 0.52, pitch: 0.05, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 4, flZ: 52, headYaw: 0.7, headPitch: -0.1, eyeX: 0.2, eyeY: 0.7, pupil: 0.8, lid: 0.3, earL: 0, earR: 0, whisk: -0.3, mouth: 0.12, glow: 1 }],
  // замечает мотылька
  [108, { rear: 0.5, pitch: 0.03, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 5, flZ: 52, headYaw: 0.45, headPitch: -0.2, eyeX: 0.8, eyeY: 0.9, pupil: 1, lid: 0, earL: 0.9, earR: 0.9, whisk: 0.8, mouth: 0.05 }],
  // сжимает лапу: схлопывание
  [113, { rear: 0.36, pitch: -0.02, frX: 9, frZ: 58, pawPitch_fr: 0.4, flX: 6, flZ: 52, headYaw: 0.5, headPitch: -0.25, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.4 }],
  [118, { rear: 0.36, pitch: -0.02, frX: 9, frZ: 58, pawPitch_fr: 0.4, flX: 6, flZ: 52, headYaw: 0.5, headPitch: -0.25, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.4 }],
  // волна: уши назад, шерсть сдувает
  [123, { rear: 0.3, pitch: 0.06, frX: 10, frZ: 58, pawPitch_fr: -0.6, flX: 5, flZ: 50, headYaw: 0.6, headPitch: 0.05, eyeX: 0.3, eyeY: 0.5, pupil: 0.5, lid: 0.7, earL: -0.7, earR: -0.7, whisk: -0.6, ringWob: 1, ringTilt: 0.2 }],
  [134, { rear: 0.32, pitch: 0.02, frX: 12, frZ: 60, pawPitch_fr: -0.9, flX: 5, flZ: 50, headYaw: 0.55, headPitch: -0.05, eyeX: 0.5, eyeY: 0.7, pupil: 0.5, lid: 0.3, earL: 0.4, earR: 0.4, whisk: 0.2, ringWob: 0.5, ringTilt: 0.08 }],
  // смотрит на бусину, сдувает пыль
  [142, { rear: 0.34, frX: 13, frZ: 62, pawPitch_fr: -0.95, flX: 5, flZ: 50, headYaw: 0.5, headPitch: 0.1, neck: -0.05, eyeX: 0.5, eyeY: 0.9, pupil: 0.55, lid: 0.3, earL: 0.6, earR: 0.6, whisk: 0.3, ringWob: 0.2 }],
  [148, { rear: 0.34, frX: 13, frZ: 62, pawPitch_fr: -0.95, flX: 5, flZ: 50, headYaw: 0.5, headPitch: 0.12, neck: -0.05, eyeX: 0.5, eyeY: 0.9, pupil: 0.5, lid: 0.55, earL: 0.6, earR: 0.6, whisk: -0.2, mouth: 0.35, breathe: -1.5 }],
  [154, { rear: 0.3, frX: 12, frZ: 60, pawPitch_fr: -0.8, flX: 5, flZ: 50, headYaw: 0.75, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5, whisk: 0.3, mouth: 0 }],
  // царственно, как будто так и было
  [170, { headYaw: 1.1, headPitch: -0.7, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5 }],
  [191, {}],
];
const BORN = 22,
  FULL = 46,
  CLENCH = 112,
  GONE = 115,
  WAVE = 118;
/** Сколько кадров «стояло» время: три кадра тишины, потом мир догоняет к 176-му кадру. */
const lagOf = (f: number) => (f < GONE ? 0 : f < WAVE ? f - GONE : (WAVE - GONE) * (1 - smooth((f - WAVE) / 58)));
/** Размер колодца (единицы героя, радиус ядра). */
const holeR = (f: number) =>
  f < BORN ? 0 : f < FULL ? 4.2 * smooth((f - BORN) / (FULL - BORN)) * (1 + 0.25 * bump(f, 36, FULL)) : f < CLENCH ? 4.2 + 0.4 * Math.sin(f * 0.4) : f < GONE ? 4.2 * (1 - (f - CLENCH) / (GONE - CLENCH)) ** 2 : 0;

export function wellFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const lag = lagOf(f);
  const fe = f - lag; // часы мира: стоят в тишине
  const fr = f2Base(fe / 24, D);
  const clock = (fe / 24 / D) * Math.round(D / 3) * 3;
  fr.pose = keyed(WELL, f, fr.pose);
  const P = sockets(fr.pose, REST_YAW, feetFor(fr.pose));
  const paw = P.paw_fr;
  // колодец висит над лапой и впереди морды — на фоне неба, морда открыта
  const hole: V3 = vadd(paw, [10, -4, 12]);
  const rh = holeR(f);
  const pull = smooth((f - FULL + 8) / 16) * (f < CLENCH ? 1 : 0);
  // кольца: камни сходят с орбит, пока тянет
  if (f < WAVE) fr.pose.ringWob = (fr.pose.ringWob ?? 0) + 0.55 * pull;

  // ---- песок рукавами: с карниза по спирали в колодец, у центра быстрее
  const dust: NonNullable<GFrame['world']>['dust'] = [];
  const stones: NonNullable<GFrame['stones']> = [];
  const streams: { p: V3; a: number; u: number; clump: number }[] = [];
  const G = F3.yaw(REST_YAW, [0, 0, 0]);
  const base: V3 = [hole[0], hole[1] + 8, 0]; // точка на карнизе под колодцем (единицы героя)
  const spiral = (u: number, a0: number, r0: number): V3 => {
    const k = (1 - u) ** 1.6;
    const ang = a0 + 5.5 * (1 - (1 - u) ** 0.6) + u * u * 6;
    const rr = r0 * k + rh * 0.8;
    const h = lerp(0, hole[2], smooth(u));
    const c = vl([base[0], base[1], 0], hole, smooth(u));
    return [c[0] + Math.cos(ang) * rr, c[1] + Math.sin(ang) * rr * 0.8, h + Math.sin(ang) * rr * 0.35 * u];
  };
  if (pull > 0.01) {
    // три рукава: сплошная струя песка, по ней бегут сгустки к центру (видно, куда течёт); рукава сами
    // поворачиваются, у ядра закручиваются туже и разгораются лаймом. Рисуются поверх (`after`).
    for (let arm = 0; arm < 3; arm++) {
      const a0 = arm * (TAU / 3) + fe * 0.03;
      const grow = clamp((fe - FULL + 10 - arm * 4) / 18); // рукав дорастает от земли до ядра
      for (let j = 0; j <= 160; j++) {
        const u = j / 160;
        if (u > grow) break;
        const clump = 0.5 + 0.5 * Math.sin(u * 26 - fe * 0.55 + arm);
        streams.push({ p: spiral(u, a0, 30 + arm * 3), a: pull * (0.45 + 0.55 * clump) * Math.min(1, u * 6), u, clump });
      }
    }
    // крошки камня: вырваны из карниза (там тают ямки), летят медленнее песка
    for (let i = 0; i < 7; i++) {
      const start = FULL + i * 8;
      const life = clamp((fe - start) / 46);
      if (life <= 0 || life >= 1) continue;
      const P3 = spiral(life, i * 2.3, 24 + i * 2);
      stones.push({ at: P3, spin: fe * 0.4 + i, r: 0.55 + (i % 3) * 0.2 });
    }
  }
  // ямки, откуда вырваны крошки: тают к концу клипа
  const prints: { at: [number, number]; a: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const start = FULL + i * 8;
    if (f < start) continue;
    const a = 0.7 * (1 - smooth((f - 130 - i * 4) / 30));
    if (a <= 0.02) continue;
    const s0 = spiral(0, i * 2.3, 24 + i * 2);
    prints.push({ at: field([s0[0], s0[1], 0]), a });
  }
  // ---- волна: пыль кольцом по земле, от точки под колодцем
  if (f >= WAVE && f < WAVE + 22) {
    const age = f - WAVE,
      c = field([hole[0], hole[1], 0]);
    for (let i = 0; i < 40; i++) {
      const an = (i / 40) * TAU,
        rr = 10 + age * 6;
      dust.push({ at: [c[0] + Math.cos(an) * rr, c[1] + Math.sin(an) * rr * 0.3], a: 0.85 * (1 - age / 22), light: 0.9 });
    }
  }
  fr.world = { ...fr.world, dust: [...(fr.world?.dust ?? []), ...dust], prints };

  // ---- бусина: всё проглоченное, сжатое в крошку. Падает на лапу, потом её сдувает в кольцо.
  if (f >= WAVE) {
    const drop = smooth((f - WAVE) / 10);
    const onPaw = vadd(paw, [0, 0, 1.2]);
    let at = vl(hole, onPaw, drop * drop);
    if (f > 150) {
      const k = smooth((f - 150) / 14);
      const goal = P.ringFront ?? hole;
      at = vl(onPaw, goal, k);
      at = [at[0], at[1], at[2] + Math.sin(Math.PI * k) * 10];
    }
    if (f < 166) stones.push({ at, spin: f * 0.3, r: 0.75 });
  }
  fr.stones = stones;

  // ---- мотылёк: затягивает по спирали, бьётся; волна отбрасывает кувырком; возвращается, пошатываясь
  const ring = mothF2(clock);
  let moth: Moth = ring;
  const sucked = (ff: number): Moth => {
    const u = clamp((ff - 64) / (CLENCH - 64));
    const ang = 0.5 + (ff - 64) * (0.07 + u * 0.12);
    const rr = 24 * (1 - u) + 7;
    const at: V3 = [hole[0] + Math.cos(ang) * rr, hole[1] + Math.sin(ang) * rr * 0.6, hole[2] + Math.sin(ang) * rr * 0.4 + 4];
    return { at, head: REST_YAW + ang + Math.PI, flap: ff * (0.42 + u * 0.6), rest: 0, bank: 0.6 }; // крыльями против тяги
  };
  if (f >= 64 && f < WAVE) {
    const k = smooth(clamp((f - 64) / 24));
    const sk = sucked(Math.min(f, CLENCH + 3));
    moth = { ...sk, at: vl(ring.at, sk.at, k), head: lerp(ring.head, sk.head, k) };
  } else if (f >= WAVE && f < 186) {
    const u = clamp((f - WAVE) / 20);
    const far: V3 = [hole[0] - 40, hole[1] - 28, hole[2] + 30];
    const from = sucked(CLENCH + 3).at;
    const flung = vl(from, far, 1 - (1 - u) ** 2);
    const back = smooth((f - 138) / 44);
    const wob = Math.sin(f * 0.7) * 3 * (1 - back) * u;
    const at = vl(flung, ring.at, back);
    moth = { at: [at[0], at[1] + wob, at[2] + Math.cos(f * 0.5) * 2 * (1 - back) * u], head: lerp(REST_YAW + 3.6 + (f - WAVE) * 0.35 * (1 - u), ring.head, back), flap: f * 0.6, rest: 0, bank: lerp(1.2 * Math.sin(f * 0.4), ring.bank ?? 0, back) };
  }
  fr.moth = moth;

  // ---- сдувает пыль с лапы: облачко от лапы в сторону
  if (f >= 146 && f < 158) {
    const k = (f - 146) / 12;
    fr.props = (r, pts) => {
      const p0 = pts.paw_fr;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        const q: V3 = [p0[0] + 3 + k * 14 + Math.cos(a) * k * 4, p0[1] - k * 4 + Math.sin(a) * k * 3, p0[2] + 2 + k * 3 + Math.sin(a * 2) * k * 2];
        if (i / 9 < 1 - k * 0.8) r.dot(q, hx('#ffd8a0'), 0.2, 0.9, 0.3);
      }
    };
  }

  fr.fx = {};
  if (rh > 0.05 || streams.length || (f >= CLENCH && f < WAVE)) fr.fx.well = { at: hole, R: rh, streams };
  if (f >= WAVE && f < WAVE + 18) fr.fx.wave = { at: hole, age: f - WAVE };
  return finish(fr);
}

export function trick2Frame(anim: string, t: number, D: number): GFrame | undefined {
  if (anim === 'trick-f2') return wellFrame(t, D);
  if (anim === 'trick_b-f2') return meteorFrame(t, D);
  return undefined;
}

// ============================================================ «Метеор» (8 с, 192 кадра)
// 0–24    смотрит в небо: там, впереди и высоко, зажигается звезда. Зрачки — шариками.
// 24–40   медленно тянет к ней лапу, будто цепляет когтем.
// 40–46   рывок лапой вниз — и звезда срывается.
// 46–78   метеор падает по дуге с огненным хвостом, всё быстрее; Гравис ведёт его взглядом, мотылёк прячется за ухо.
// 78      удар: вспышка, кратер, комья разлетаются, кольцо пыли бежит по карнизу, волна отдувает ему уши и усы.
// 82–110  валун лежит в кратере, раскалённый, дымит и остывает.
// 110–124 Гравис протягивает к нему лапу: валун поднимается, трещины из оранжевых становятся лаймовыми.
// 124–130 сжимает лапу — валун рассыпается песком; песок и разлетевшиеся комья ссыпаются в кратер и засыпают его.
// 150–176 свежий песок светлеет и сливается с карнизом. Мотылёк возвращается на круг. 176–191 — покой.
const METEOR: Keys = [
  [0, {}],
  [10, { headYaw: 0.5, headPitch: -0.75, eyeX: 0.4, eyeY: -0.6, pupil: 0.6, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.5 }],
  [24, { headYaw: 0.4, headPitch: -1.05, eyeX: 0.4, eyeY: -0.9, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.7 }],
  // тянет лапу к звезде
  [36, { rear: 0.5, frX: 20, frZ: 90, pawPitch_fr: 0.6, flX: 8, flZ: 60, headYaw: 0.38, headPitch: -1.1, eyeX: 0.4, eyeY: -1, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.8 }],
  [40, { rear: 0.54, frX: 21, frZ: 93, pawPitch_fr: 0.9, flX: 8, flZ: 61, headYaw: 0.38, headPitch: -1.12, eyeX: 0.4, eyeY: -1, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.8 }],
  // рывок вниз
  [45, { rear: 0.12, pitch: 0.06, frX: 16, frZ: 40, pawPitch_fr: 1.1, flX: 4, flZ: 46, headYaw: 0.45, headPitch: -0.95, eyeX: 0.4, eyeY: -0.8, pupil: 1, lid: 0.05, earL: 0.7, earR: 0.7, whisk: 0.5, mouth: 0.15 }],
  // ведёт взглядом падение
  [60, { rear: 0.08, frX: 8, frZ: 20, flX: 3, flZ: 16, headYaw: 0.55, headPitch: -0.85, eyeX: 0.6, eyeY: -0.5, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.6 }],
  [76, { rear: 0.04, frX: 4, frZ: 13, headYaw: 0.5, headPitch: -0.15, eyeX: 0.7, eyeY: 0.6, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.7 }],
  // удар: волна
  [81, { x: -3, roll: -0.05, headYaw: 0.75, headPitch: -0.05, eyeX: 0.4, eyeY: 0.4, pupil: 0.5, lid: 0.75, earL: -0.8, earR: -0.8, whisk: -0.8, mouth: 0.1, ringWob: 1, ringTilt: 0.18 }],
  [90, { x: -1, roll: 0.02, headYaw: 0.6, headPitch: -0.2, eyeX: 0.7, eyeY: 0.6, pupil: 0.6, lid: 0.3, earL: 0.2, earR: 0.2, whisk: 0.1, ringWob: 0.5, ringTilt: 0.06 }],
  [104, { headYaw: 0.55, headPitch: -0.25, eyeX: 0.7, eyeY: 0.7, pupil: 0.55, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.3, ringWob: 0.15 }],
  // поднимает валун
  [116, { rear: 0.25, frX: 24, frZ: 44, pawPitch_fr: -1, headYaw: 0.5, headPitch: -0.3, eyeX: 0.7, eyeY: 0.7, pupil: 0.8, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.5, glow: 1 }],
  [124, { rear: 0.28, frX: 24, frZ: 46, pawPitch_fr: -1.05, headYaw: 0.5, headPitch: -0.32, eyeX: 0.7, eyeY: 0.6, pupil: 0.8, lid: 0.2, earL: 0.9, earR: 0.9, whisk: 0.5, glow: 1 }],
  // сжимает
  [128, { rear: 0.22, frX: 20, frZ: 42, pawPitch_fr: 0.5, headYaw: 0.5, headPitch: -0.3, eyeX: 0.7, eyeY: 0.6, pupil: 0.6, lid: 0.4, earL: 0.7, earR: 0.7, whisk: 0.4 }],
  [146, { rear: 0.1, frX: 10, frZ: 24, pawPitch_fr: 0.2, headYaw: 0.6, headPitch: -0.3, eyeX: 0.6, eyeY: 0.6, pupil: 0.5, lid: 0.35, earL: 0.6, earR: 0.6 }],
  [172, { headYaw: 1.1, headPitch: -0.7, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5 }],
  [191, {}],
];
export const HIT: [number, number] = [205, 165]; // поле: место удара на карнизе
export const FALL0 = 45,
  IMPACT = 78,
  LIFT0 = 110,
  CRUSH = 127,
  FILL1 = 150;
/** Комья из кратера: вылет по дуге, лежат, потом ссыпаются обратно в кратер. */
const CHUNKS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.4; // TAU из поз ещё не готов при загрузке модуля (круговой импорт)
  const d = 14 + ((i * 5) % 7) * 2;
  return { a, d, h: 10 + ((i * 3) % 5) * 3, r: 0.5 + ((i * 7) % 4) * 0.18 };
});

export function meteorFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const clock = cycEnd(t, D) * 3;
  const fr = f2Base(t, D);
  fr.pose = keyed(METEOR, f, fr.pose);
  const hit3 = fromField(HIT[0], HIT[1]);

  // ---- комья
  const stones: NonNullable<GFrame['stones']> = [];
  if (f >= IMPACT && f < FILL1) {
    CHUNKS.forEach((c, i) => {
      const fly = clamp((f - IMPACT) / 14);
      const back = smooth((f - CRUSH - 4 - i * 1.5) / 12);
      const land: V3 = [hit3[0] + Math.cos(c.a) * c.d, hit3[1] + Math.sin(c.a) * c.d * 0.8, 0];
      let at = vl(hit3, land, fly);
      at = [at[0], at[1], Math.sin(Math.PI * fly) * c.h + c.r];
      if (back > 0) at = vl(at, [hit3[0], hit3[1], -c.r], back);
      if (back < 0.98) stones.push({ at, spin: fly * 6 + i + back * 4, r: c.r });
    });
  }
  // ---- валун: лежит в кратере, поднимается к лапе, рассыпается
  const lift = smooth((f - LIFT0) / 14) * (f < CRUSH ? 1 : 0);
  fr.stones = stones;

  // ---- мир: пыль кольцом по карнизу, дым, ямки от комьев
  const dust: Dust[] = [...(fr.world?.dust ?? [])];
  if (f >= IMPACT && f < IMPACT + 26) {
    const age = f - IMPACT;
    for (let i = 0; i < 56; i++) {
      const an = (i / 56) * TAU,
        rr = 8 + age * 4.2;
      dust.push({ at: [HIT[0] + Math.cos(an) * rr, HIT[1] + Math.sin(an) * rr * 0.32], z: age * 0.4, a: 0.9 * (1 - age / 26), light: 0.55 });
    }
  }
  fr.world = { ...fr.world, dust };

  // ---- мотылёк: прячется за ухо, пока падает метеор, выглядывает, возвращается на круг
  const ring = mothF2(clock);
  const hideK = f < 48 ? 0 : f < 58 ? smooth((f - 48) / 10) : f < 140 ? 1 : 1 - smooth((f - 140) / 36);
  const peek = bump(f, 96, 112);
  fr.moth = { ...ring, stick: { socket: 'head', k: hideK, off: [-7 + peek * 3, -7, 6 + peek * 4] }, flap: lerp(ring.flap, f * 0.15, hideK), rest: hideK > 0.9 && f > 62 && f < 138 ? 1 : 0, bank: lerp(ring.bank ?? 0, -0.6, hideK) };

  fr.fx = { meteor: { f, lift } };
  return finish(fr);
}
