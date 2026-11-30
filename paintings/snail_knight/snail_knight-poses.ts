// Позы и сюжеты «Улитки в доспехах», кадры при 24 к/с. Канал без ключа берёт покой (snailRest / knightRest).
// Улитка (форма 1): см. SnailPose в snail_knight-body.ts. Рыцарь (форма 2): KnightPose.
// Сюжетные дорожки (lanes): eat — сколько букв объедено, rewrite — строка переписывается, qx/qy — кончик пера
// писца на поле, roll — путь раковины по рамке (0…1), hareX/hareHop/hareAxe/axeFly/axeX — заяц и топор,
// write — новая строка рыцаря, glow — зачарование раковины в превращении, rise/armor/helm/lanceIn — рыцарь
// выходит из раковины, flash — вспышка, draw/gold/paint — рисунок проступает (появление и показ).
import { keyframer, type Track } from '../../tools/creatures/kit/pet-moves';
import type { Animation } from '../../tools/creatures/types';
import { knightRest, snailRest } from './snail_knight-body';

export const clips: Record<string, Animation> = {
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  turn: { seconds: 4, loop: true },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  fidget_b: { seconds: 2.5 },
  happy: { seconds: 2 },
  hatch: { seconds: 2 },
  sleep_in: { seconds: 1.5 },
  sleep: { seconds: 3, loop: true },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1 },
  tired: { seconds: 1.5 },
  trick: { seconds: 8 },
  trick_b: { seconds: 8 },
  phase: { seconds: 3 },
  'idle-f2': { seconds: 3, loop: true },
  'happy-f2': { seconds: 2 },
  'trick-f2': { seconds: 7 },
  'trick_b-f2': { seconds: 7 },
  show: { seconds: 6 },
  peek: { seconds: 2.5 },
};
export const F2 = new Set(['idle-f2', 'happy-f2', 'trick-f2', 'trick_b-f2', 'show']);

const hidden = { hide: 1, stalkFar: 0, stalkNear: 0, feelers: 0 };
const snailTracks: Record<string, Track> = {
  // «Смотрит на тебя»: оба рожка поворачиваются к зрителю, голова чуть приподнята.
  look: [[0, {}], [8, { swayNear: -0.3, swayFar: 0.25, lookX: -0.1, lookY: -0.5, rise: 0.08, smile: 0.8 }],
    [16, { swayNear: -0.32, swayFar: 0.22, lookX: -0.1, lookY: -0.5, rise: 0.08, smile: 0.8, blink: 1 }],
    [18, { swayNear: -0.32, swayFar: 0.22, lookX: -0.1, lookY: -0.5, rise: 0.08, smile: 0.8 }], [28, { swayNear: -0.28, swayFar: 0.25, lookX: 0, lookY: -0.5, rise: 0.08, smile: 0.9 }], [36, {}]],
  // «Объедает буквы»: шея тянется к нижней строке, три укуса, жуёт; строка сама переписывается заново.
  fidget_a: [[0, {}], [14, { rise: 1, reach: 4, nod: 0.2, lookX: 0.4, lookY: -0.6 }], [18, { rise: 1, reach: 6, mouth: 1, nod: 0.2, lookY: -0.6 }],
    [21, { rise: 1, reach: 6, mouth: 0, nod: 0.25, lookY: -0.6 }], [25, { rise: 1, reach: 9, mouth: 1, nod: 0.2, lookY: -0.6 }],
    [28, { rise: 1, reach: 9, mouth: 0, nod: 0.25, lookY: -0.6 }], [32, { rise: 1, reach: 12, mouth: 1, nod: 0.2, lookY: -0.6 }],
    [35, { rise: 1, reach: 12, mouth: 0, nod: 0.25, blush: 1, smile: 1 }], [48, { rise: 0.1, reach: 2, mouth: 0.4, smile: 1, blush: 1 }],
    [52, { rise: 0, mouth: 0, smile: 1, blush: 1 }], [56, { mouth: 0.4, smile: 1, blush: 1 }], [60, { mouth: 0, smile: 1, blush: 0.8, lookX: 0.2, lookY: -0.7 }],
    [66, { smile: 0.2, lookX: 0.2, lookY: -0.7 }], [72, {}]],
  // «Прячет рожок»: усики щупают страницу, ближний рожок втягивается внутрь (как палец перчатки) и медленно вылезает.
  fidget_b: [[0, {}], [8, { feelers: 1.4, nod: 0.25 }], [12, { feelers: 1.4, nod: 0.3, stalkNear: 1 }], [19, { feelers: 0.6, nod: 0.3, stalkNear: 0, smile: -0.3, swayFar: 0.35, lookX: -0.6 }],
    [30, { feelers: 0.8, nod: 0.2, stalkNear: 0, smile: -0.2, swayFar: 0.4, lookX: -0.7 }], [52, { stalkNear: 1, swayFar: 0.1, lookX: 0.3, smile: 0.5 }], [60, {}]],
  // «Радуется» (тап): рожки пружинят, раковина подпрыгивает, золото вспыхивает.
  happy: [[0, {}], [5, { swayFar: -0.35, swayNear: 0.35, shellDy: -3, smile: 1, blush: 1, mouth: 0.6, burnish: 0 }],
    [11, { swayFar: 0.25, swayNear: -0.2, shellDy: 0, smile: 1, blush: 1, mouth: 0.6 }], [17, { swayFar: -0.2, swayNear: 0.25, shellDy: -2, smile: 1, blush: 1, mouth: 0.3 }],
    [24, { swayFar: 0.12, swayNear: -0.1, shellDy: 0, smile: 1, blush: 1, burnish: 1 }], [34, { swayFar: -0.05, smile: 1, blush: 0.8 }], [48, {}]],
  hatch: [[0, {}], [48, {}]],
  // Засыпает: рожки втягиваются, голова уходит в раковину, устье затягивается плёнкой.
  sleep_in: [[0, {}], [10, { stalkFar: 0.2, stalkNear: 0.2, blink: 1, smile: 0.2 }], [26, hidden], [36, hidden]],
  sleep: [[0, hidden], [72, hidden]],
  sleep_out: [[0, hidden], [10, { hide: 0.55, stalkFar: 0, stalkNear: 0.3, feelers: 0.5, blink: 1 }], [24, { stalkFar: 0.8, stalkNear: 1, blink: 0, smile: 0.3 }], [36, {}]],
  // Вздрогнула: выстрелила из раковины, рожки торчком, глаза круглые.
  wake_startled: [[0, hidden], [5, { hide: 0, stalkFar: 1.15, stalkNear: 1.15, swayFar: -0.2, swayNear: 0.2, lookY: 0.9, lookX: 0, smile: -0.6, mouth: 1 }],
    [14, { stalkFar: 1.05, stalkNear: 1.05, lookY: 0.4, smile: -0.2, mouth: 0.4 }], [24, {}]],
  // «Устала»: рожки поникли, веки опущены, голова клонится.
  tired: [[0, {}], [12, { stalkFar: 0.75, stalkNear: 0.75, swayFar: 0.5, swayNear: 0.55, blink: 1, smile: -0.2, nod: 0.4, feelers: 0.4 }],
    [24, { stalkFar: 0.75, stalkNear: 0.75, swayFar: 0.55, swayNear: 0.6, blink: 1, smile: -0.2, nod: 0.45, feelers: 0.4 }], [36, {}]],
  // «Перо переписчика»: сверху спускается рука монаха с пером — вычеркнуть улитку с полей. Улитка прячется,
  // перо трижды стучит по раковине, сдаётся и уходит; улитка выглядывает одним глазом, вылезает и улыбается.
  trick: [[0, {}], [16, { lookY: 0.9, lookX: 0.2, stalkNear: 1.1, stalkFar: 1.1, smile: -0.4 }], [36, { lookY: 0.9, lookX: 0, smile: -0.8, mouth: 0.6 }],
    [46, hidden], [56, { ...hidden, tilt: 0.12, shellDx: -2 }], [60, { ...hidden, tilt: 0 }], [68, { ...hidden, tilt: 0.14, shellDx: -2 }], [72, { ...hidden }],
    [80, { ...hidden, tilt: 0.16, shellDx: -3 }], [86, { ...hidden }], [124, hidden],
    [140, { hide: 0.72, stalkFar: 0, stalkNear: 0.55, feelers: 0, lookY: 0.8, lookX: 0.3 }], [150, { hide: 0.72, stalkFar: 0, stalkNear: 0.6, lookY: 0.8, lookX: -0.4 }],
    [162, { hide: 0, smile: 1, blush: 1, swayFar: -0.2, swayNear: 0.2 }], [172, { smile: 1, blush: 1, mouth: 0.6, swayFar: 0.15, swayNear: -0.1 }], [192, {}]],
  // «Колесом по рамке»: прячется, раковина катится по краю страницы вдоль золотой рамки — вправо, вверх, по
  // верху вниз головой, вниз — и обратно домой; улитка вылезает с закрученными глазами.
  trick_b: [[0, {}], [12, hidden], [174, hidden], [184, { hide: 0, stalkFar: 0.9, stalkNear: 0.9, swayFar: -0.3, swayNear: 0.3, smile: 0.4 }],
    [192, {}]],
  // «Разглядывает тебя вблизи»: оба глаза на рожках тянутся к зрителю — через раму, огромные; моргает, убирает.
  peek: [[0, {}], [10, { stalkFar: 0.3, stalkNear: 0.3, rise: 0.25, lookX: 0, lookY: -0.6, smile: 0.8 }], [50, { stalkFar: 0.3, stalkNear: 0.3, rise: 0.25, smile: 0.9, blush: 1 }], [60, {}]],
  // Превращение: прячется, раковина дрожит и наливается фиолетовым зачарованием, вспышка — из раковины встаёт рыцарь.
  phase: [[0, {}], [10, { stalkFar: 1.1, stalkNear: 1.1, smile: 0.2, lookY: 0.4 }], [22, hidden], [40, { ...hidden, tilt: 0.08 }], [72, hidden]],
};
const knightTracks: Record<string, Track> = {
  // «Победа» (тап): подскок, копьё вверх, рожки пружинят.
  'happy-f2': [[0, {}], [8, { crouch: 0.6, lance: 0.05 }], [14, { hop: 6, lance: -0.1, thrust: 10, sway: 0.3 }], [22, { crouch: 0.3, sway: -0.2 }],
    [30, { lance: 0.1, sway: 0.15 }], [48, {}]],
  // «Заяц с топором»: справа скачет заяц-рыцарь с топором; рыцарь берёт копьё наперевес, сшибка — топор вылетает,
  // кувыркаясь, и втыкается в полосу; заяц удирает, рыцарь кланяется.
  'trick-f2': [[0, {}], [24, { lookX: 1, sway: 0.2 }], [40, { lance: 1.35, crouch: 0.5, lookX: 1 }], [52, { lance: 1.35, crouch: 0.2, step: 10, thrust: 6, lookX: 1 }],
    [58, { lance: 1.3, step: 12, thrust: 12, lookX: 1 }], [70, { lance: 1.2, step: 10, thrust: 0, lookX: 0.6, lookY: 0.8 }], [96, { lance: 1, step: 8, lookY: -0.3, lookX: 0.5 }],
    [100, { lance: 1, step: 8, hop: 3, stalks: 1.15, lookY: 0.2 }], [112, { lance: 0.5, step: 6, lookX: 1 }], [130, { lance: 0.18, step: 4 }],
    [142, { lean: 0.55, lance: 0.4, step: 4, blink: 1 }], [150, { lean: 0.55, lance: 0.4, step: 4, blink: 1 }], [168, {}]],
  // «Вензель»: перо из копья становится пером писца, рыцарь сам дописывает строку, ставит киноварный росчерк —
  // буквы вспыхивают зачарованием; кланяется, строка впитывается в пергамент.
  'trick_b-f2': [[0, {}], [20, { quillPen: 1, lookX: 0.6, lookY: -0.6 }], [28, { quillPen: 1, step: 2, lookY: -0.7 }], [110, { quillPen: 1, step: 12, lookY: -0.7 }],
    [122, { quillPen: 1, step: 12, salute: 0.3, lookY: -0.2, lookX: -0.4 }], [136, { quillPen: 0, step: 8, lean: 0.55, blink: 1 }],
    [148, { step: 6, lean: 0.55, blink: 1 }], [168, {}]],
  // Показ: рисунок проступает — контур пером, золото, краски; глаза открываются, рыцарь салютует копьём.
  show: [[0, { blink: 1 }], [92, { blink: 1 }], [96, {}], [108, { salute: 1, lance: 0.05, lookX: -0.2, lookY: -0.3 }], [144, { salute: 1, lance: 0.05, lookX: -0.2, lookY: -0.3 }]],
};
const lanes: Record<string, Record<string, [number, number][]>> = {
  fidget_a: { eat: [[0, 0], [20, 0], [21, 1], [27, 1], [28, 2], [34, 2], [35, 3], [72, 3]], rewrite: [[0, 0], [54, 0], [70, 1], [72, 1]] },
  trick: {
    qx: [[0, 232], [20, 230], [44, 150], [56, 132], [60, 138], [68, 132], [72, 138], [80, 130], [88, 140], [100, 160], [124, 240], [192, 240]],
    qy: [[0, -40], [20, -30], [44, 96], [56, 116], [60, 106], [68, 116], [72, 106], [80, 117], [88, 104], [100, 70], [124, -40], [192, -40]],
  },
  trick_b: { roll: [[0, 0], [14, 0], [170, 1], [192, 1]] },
  peek: { zoom: [[0, 0], [6, 0], [20, 1], [44, 1], [56, 0], [60, 0]], wink: [[0, 0], [30, 0], [31, 1], [34, 1], [35, 0], [60, 0]] },
  phase: { glow: [[0, 0], [22, 0], [40, 1], [44, 1], [50, 0], [72, 0]], flash: [[0, 0], [38, 0], [42, 1], [52, 0], [72, 0]],
    rise: [[0, 0], [41, 0], [56, 1], [72, 1]], armor: [[0, 0], [46, 0], [60, 1], [72, 1]], helm: [[0, 1], [50, 1], [60, 0], [72, 0]],
    lanceIn: [[0, 0], [54, 0], [64, 1], [72, 1]] },
  'trick-f2': {
    hareX: [[0, 200], [12, 170], [40, 104], [52, 100], [56, 92], [64, 100], [96, 102], [102, 104], [140, 200], [168, 200]],
    hareHop: [[0, 0], [168, 0]], hareAxe: [[0, 0.3], [30, 1], [52, 1], [56, 0.2], [168, 0.2]],
    axeFly: [[0, 0], [56, 0], [57, 0.01], [96, 1], [168, 1]], scared: [[0, 0], [58, 0], [62, 1], [96, 1], [100, 1], [168, 1]],
    axeFade: [[0, 0], [146, 0], [160, 1], [168, 1]], spark: [[0, 0], [55, 0], [57, 1], [66, 0], [96, 0], [97, 0.6], [104, 0], [168, 0]],
  },
  'trick_b-f2': { write: [[0, 0], [28, 0], [110, 1], [168, 1]], swash: [[0, 0], [110, 0], [120, 1], [168, 1]],
    shine: [[0, 0], [118, 0], [124, 1], [140, 0.4], [168, 0.4]], soak: [[0, 0], [146, 0], [166, 1], [168, 1]] },
  hatch: { draw: [[0, 0.02], [20, 1], [48, 1]], gold: [[0, 0], [16, 0], [28, 1], [48, 1]], paint: [[0, 0], [22, 0], [40, 1], [48, 1]] },
  show: { draw: [[0, 0], [34, 1], [144, 1]], gold: [[0, 0], [30, 0], [56, 1], [144, 1]], paint: [[0, 0], [54, 0], [86, 1], [144, 1]],
    flash: [[0, 0], [88, 0], [92, 1], [104, 0], [144, 0]], quillHand: [[0, 1], [80, 1], [96, 0], [144, 0]] },
};
const pick = (keep: (clip: string) => boolean) => Object.fromEntries(Object.entries(lanes).filter(([clip]) => keep(clip)));
const lanesOf = (l: Record<string, Record<string, [number, number][]>>) => new Set(Object.values(l).flatMap((c) => Object.keys(c)));
const f1Lanes = pick((c) => !c.endsWith('-f2') && c !== 'show'), f2Lanes = pick((c) => c.endsWith('-f2') || c === 'show');
const linearOf = (l: typeof lanes) => new Set(['roll', 'axeFly', 'write', 'draw', 'qx', 'qy', 'hareX'].filter((n) => lanesOf(l).has(n)));
export const snailPose = keyframer({ tracks: snailTracks, strict: true, rest: snailRest as unknown as Record<string, number>, lanes: f1Lanes,
  linear: linearOf(f1Lanes), switches: new Set(['eat']) });
export const knightPose = keyframer({ tracks: knightTracks, strict: true, rest: knightRest as unknown as Record<string, number>, lanes: f2Lanes,
  linear: linearOf(f2Lanes) });
