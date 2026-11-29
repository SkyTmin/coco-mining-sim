// Ключевые позы бельчонка Шустрика, кадры при 24 к/с. `down` 0 — сидит столбиком, 1 — на четырёх лапах (канал,
// которого нет в ключе, раскадровщик считает нулём — поэтому покой у всех каналов 0); `tall` —
// вытянулся на задних; `curl` — клубком во сне; `hold` — держит жёлудь; `pawUp` — лапки у рта; `dig`/`digPhase` —
// копает; `x`/`y` — сдвиг по полю (пиксели); `jump`/`crouch` у прыжков — из hops() (присед и пружинка сами).
//
// Трюк «Клад на зиму» — история со склейкой «прошло время» [владелец 29.11: «как снимаются фильмы»]. С дубовой ветки
// падает жёлудь; бельчонок подскакивает к нему, вертит, оглядывается (не видит ли кто) — и смотрит прямо на зрителя;
// закапывает, накрывает листком, гордо садится, расчёсывает хвост и задрёмывает. Лист с ветки мечется всё ближе и
// закрывает кадр — склейка: «позже». Он уже у пня, голодный: роет — пусто; прыгает к другому месту — пусто; разводит
// лапками, глядя на зрителя; принюхивается — замечает свой листок, роет там, достаёт жёлудь, грызёт и скачет домой.
import { hops, keyframer, type Lane, type Track } from '../../tools/creatures/kit/pet-moves';
import { everyday } from '../../tools/creatures/rig/figure';
import type { Animation } from '../../tools/creatures/types';

/** Story beats of the trick (story frames); the effects read the same numbers. */
export const T = {
  rustle: 6, fall: 16, land: 26, notice: 18,
  hop: 32, hopAir: 8, // to the acorn: x 0 → SPOT
  grab: 46, lift: 52, look: 66, camera: 80, digStart: 96, digEnd: 124, drop: 128, cover: 134, covered: 150,
  proud: 156, groom: 176, doze: 214,
  cut: 268, after: 270, // the jump: frames 268–269 are never shown
  sniffA: 274, digA: 318, digAEnd: 334, hopB: 346, hopB2: 362, digB: 380, digBEnd: 394, shrug: 400, sniff: 418,
  notice2: 428, hopS: 436, digS: 452, digSEnd: 466, pull: 468, raised: 476, eat: 488, eaten: 532, pat: 540,
  hopHome: 556, end: 576,
};
export const SPOT = 26; // the stash, field px right of home
export const SPOT_A = 30; // by the stump (empty)
export const SPOT_B = -22; // left, toward the oak (empty)

export const clips: Record<string, Animation> = {
  ...everyday,
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  fidget_b: { seconds: 2.5 },
  happy: { seconds: 2 },
  hatch: { seconds: 2.5 },
  sleep: { seconds: 3, loop: true },
  sleep_in: { seconds: 1.5 },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1 },
  tired: { seconds: 1.5 },
  trick: { seconds: (T.end - (T.after - T.cut)) / 24, cuts: [{ at: T.cut, to: T.after }] },
};

export const sleeping = { curl: 1, lids: 1 };
const sitTall = { tall: 0.5, nod: -0.12 };
const holding = { hold: 1, pawUp: 0.45, nod: 0.12 };
const digging = { down: 1, dig: 1, nod: 0.35, ears: 0.2 };
const stand4 = { down: 0.85, nod: 0.1 };

const tracks: Record<string, Track> = {
  idle: [[0, {}], [16, { headTurn: 0.18, nod: -0.06 }], [38, { headTurn: 0.16, nod: -0.04 }], [44, { headTurn: -0.08, tilt: 0.08 }],
    [62, { headTurn: -0.04 }], [72, {}]],
  look: [[0, {}], [3, { crouch: 0.8, ears: 0.2 }], [7, { tall: 1, nod: -0.22, ears: -0.25 }],
    [11, { tall: 1, headTurn: 0.75, nod: -0.16, ears: -0.2 }], [19, { tall: 1, headTurn: 0.72, nod: -0.14, whisk: 1 }],
    [22, { tall: 1, headTurn: -0.62, tilt: 0.1, nod: -0.12 }], [29, { tall: 0.9, headTurn: -0.58, tilt: 0.08 }], [36, {}]],
  // «Умывается»: лапки к мордочке, трёт щёки по очереди, потом перебирает хвост
  fidget_a: [[0, {}], [5, { pawUp: 0.6, nod: 0.1 }], [8, { pawUp: 1, nod: 0.25, lids: 0.5 }],
    [12, { pawUp: 1, liftL: 1.3, liftR: -0.3, nod: 0.3, lids: 0.7, tilt: 0.1 }], [16, { pawUp: 1, liftL: -0.3, liftR: 1.3, nod: 0.22, lids: 0.7, tilt: -0.1 }],
    [20, { pawUp: 1, liftL: 1.3, liftR: -0.3, nod: 0.3, lids: 0.7, tilt: 0.1 }], [24, { pawUp: 1, liftL: -0.3, liftR: 1.3, nod: 0.22, lids: 0.7, tilt: -0.1 }],
    [28, { pawUp: 1, liftL: 1.0, liftR: 0.2, nod: 0.3, lids: 0.6 }], [33, { pawUp: 0.6, nod: 0.1, wonder: 0.3 }],
    [40, { pawUp: 0.3, headTurn: -0.95, nod: 0.45, tailSway: -0.5, lean: -1 }], [46, { pawUp: 0.5, headTurn: -1.0, nod: 0.5, tailSway: -0.6, lean: -1, chew: 1 }],
    [50, { pawUp: 0.5, headTurn: -0.95, nod: 0.42, tailSway: -0.45, lean: -1 }], [54, { pawUp: 0.5, headTurn: -1.0, nod: 0.5, tailSway: -0.6, lean: -1, chew: 1 }],
    [58, { pawUp: 0.4, headTurn: -0.9, nod: 0.4, tailSway: -0.4, lean: -0.8 }], [64, { headTurn: 0.1 }], [72, {}]],
  // «Цокает и машет хвостом» — белка ругается на кого-то в кустах: присела, хвост бьёт волной, рот открыт
  fidget_b: [[0, {}], [4, { crouch: 1, ears: 0.3, headTurn: 0.35 }], [6, { crouch: 0.6, tailSway: 0.9, fluff: 1, headTurn: 0.4, chew: 1 }],
    [9, { crouch: 0.8, tailSway: -0.7, fluff: 1, headTurn: 0.4 }], [12, { crouch: 0.6, tailSway: 0.8, fluff: 1, headTurn: 0.4, chew: 1 }],
    [15, { crouch: 0.8, tailSway: -0.6, fluff: 1, headTurn: 0.4 }], [18, { crouch: 0.6, tailSway: 0.7, fluff: 1, headTurn: 0.42, chew: 1 }],
    [21, { crouch: 0.7, tailSway: -0.4, fluff: 0.8, headTurn: 0.42 }], [30, { tall: 0.5, headTurn: 0.45, nod: -0.1, fluff: 0.5, ears: -0.2 }],
    [40, { tall: 0.5, headTurn: 0.42, nod: -0.12, fluff: 0.3, tilt: 0.12 }], [46, { headTurn: 0.1, tilt: 0.05 }], [60, {}]],
  // «Двойной прыжок с пируэтом»: два прыжка, на втором оборот в воздухе
  happy: [[0, {}], [4, { pawUp: 0.3 }], [10, { down: 0.3, pawUp: 0.8, fluff: 0.8, ears: -0.3, wonder: 0.3 }], [18, { down: 0.2, pawUp: 0.6, fluff: 0.6 }],
    [28, { down: 0.4, pawUp: 1, fluff: 1, ears: -0.4, wonder: 0.4 }], [38, { down: 0.1, pawUp: 0.5, fluff: 0.5 }], [48, {}]],
  // «Спрыгивает с ветки»: падает сверху распластавшись, гасит удар лапами, отряхивается, садится
  hatch: [[0, { down: 1, tall: 0, fluff: 1, ears: -0.6, wonder: 0.5, nod: -0.3 }], [13, { down: 1, fluff: 1, ears: -0.5, nod: -0.2 }],
    [15, { down: 1, ears: -0.2, nod: 0.2 }], [24, { down: 0.8, nod: 0.1 }], [27, { down: 0.7, roll: 0.25, tailSway: 0.6, fluff: 0.6, lids: 0.6 }],
    [30, { down: 0.7, roll: -0.25, tailSway: -0.6, fluff: 0.6, lids: 0.6 }], [33, { down: 0.7, roll: 0.2, tailSway: 0.5, fluff: 0.4, lids: 0.5 }],
    [36, { down: 0.6, roll: -0.1, tailSway: -0.2 }], [44, { down: 0, tall: 0.4, nod: -0.1, headTurn: 0.3 }], [52, { headTurn: 0.1 }], [60, {}]],
  tired: [[0, {}], [8, { nod: 0.3, lids: 0.6, crouch: 0.5 }], [20, { nod: 0.38, lids: 0.75, crouch: 0.6, chew: 0.6 }], [28, { nod: 0.1, lids: 0.3 }], [36, {}]],
  sleep_in: [[0, {}], [6, { nod: -0.3, chew: 1, lids: 0.6, pawUp: 0.3 }], [11, { nod: -0.25, chew: 1, lids: 0.8 }], [16, { nod: 0.1, lids: 0.8 }],
    [24, { curl: 0.55, lids: 0.9 }], [31, sleeping], [36, sleeping]],
  sleep_out: [[0, sleeping], [5, { ...sleeping, lids: 0.6 }], [12, { curl: 0.4, lids: 0.4, nod: -0.1 }],
    [18, { tall: 0.8, pawUp: 0.3, nod: -0.35, chew: 1, lids: 0.6 }], [24, { tall: 0.6, nod: -0.3, chew: 1, lids: 0.5 }], [30, { lids: 0.1 }], [36, {}]],
  wake_startled: [[0, sleeping], [2, { ...sleeping, lids: 0 }], [6, { jump: 4, tall: 1, fluff: 1, ears: -0.8, wonder: 1 }],
    [10, { jump: 1.2, tall: 0.8, fluff: 1, wonder: 1, headTurn: 0.5 }], [14, { crouch: 0.6, fluff: 0.7, headTurn: -0.4, wonder: 0.5 }],
    [19, { fluff: 0.2, headTurn: -0.1 }], [24, {}]],
  trick: [
    [0, {}], [T.rustle, { headTurn: 0.05 }], [T.notice, { ears: -0.3, headTurn: 0.45, nod: -0.45, tall: 0.4 }],
    [T.land - 2, { ears: -0.2, headTurn: 0.5, nod: 0.15, wonder: 0.6, tall: 0.3 }], [T.land + 3, { ears: -0.3, headTurn: 0.45, nod: 0.25, wonder: 0.7, tall: 0.2 }],
    [T.hop, { down: 0.45, nod: 0.2 }], [T.hop + 4, { down: 0.7, fluff: 0.4 }], [T.hop + T.hopAir + 2, { down: 0.8, nod: 0.3 }],
    [T.grab, { down: 0.9, nod: 0.5, reach: 2.2 }], [T.lift, { ...holding, hold: 1 }], [T.lift + 6, { ...holding, nod: 0.2, whisk: 1 }],
    [T.lift + 12, { ...holding, nod: 0.25, tilt: 0.15 }], [T.look, { ...holding, headTurn: -0.85, nod: 0.05 }], [T.look + 8, { ...holding, headTurn: -0.82, tilt: -0.08 }],
    [T.camera - 3, { ...holding, headTurn: 0.55, nod: 0.02 }], [T.camera, { ...holding, headTurn: 0.38, nod: 0.05, wonder: 0.4 }],
    [T.camera + 6, { ...holding, headTurn: 0.38, nod: 0.06, wonder: 0.35 }], [T.digStart - 4, { down: 0.8, nod: 0.35, hold: 0 }],
    [T.digStart, { ...digging, digPhase: 0 }], [T.digEnd, { ...digging, digPhase: 4.5 }], [T.drop, { ...stand4, nod: 0.55, reach: 1.6 }],
    [T.cover, { down: 1, dig: 0.6, digPhase: 5, nod: 0.4 }], [T.covered, { down: 1, dig: 0.6, digPhase: 7.5, nod: 0.4 }],
    [T.proud, { down: 0, tall: 0.6, nod: -0.18, headTurn: 0.25, fluff: 0.3 }], [T.proud + 12, { down: 0, tall: 0.5, nod: -0.15, headTurn: 0.3 }],
    [T.groom, { headTurn: -0.95, nod: 0.45, tailSway: -0.5, lean: -1, pawUp: 0.4 }], [T.groom + 8, { headTurn: -1.0, nod: 0.5, tailSway: -0.6, lean: -1, pawUp: 0.5, chew: 1 }],
    [T.groom + 16, { headTurn: -0.95, nod: 0.42, tailSway: -0.45, lean: -1, pawUp: 0.5 }], [T.groom + 24, { headTurn: -1.0, nod: 0.5, tailSway: -0.6, lean: -1, pawUp: 0.5, chew: 1 }],
    [T.groom + 32, { headTurn: 0, nod: 0.1 }], [T.doze, { nod: 0.32, lids: 0.8, slump: 0.4 }], [T.doze + 14, { nod: 0.1, lids: 0.3 }],
    [T.doze + 28, { nod: 0.38, lids: 0.9, slump: 0.5 }], [T.cut - 1, { nod: 0.42, lids: 1, slump: 0.6 }],
    // after the cut: later, by the stump; hungry, sniffing the ground
    [T.after, { ...stand4, nod: 0.45, whisk: 1, headTurn: 0.2 }], [T.sniffA, { ...stand4, nod: 0.5, whisk: -0.5, headTurn: 0.15 }],
    [T.sniffA + 14, { ...stand4, nod: 0.45, whisk: 1, headTurn: -0.2 }], [T.sniffA + 28, { down: 0.4, nod: -0.05, headTurn: 0.1, pawUp: 0.3 }],
    [T.digA - 4, { down: 0.7, nod: 0.35 }], [T.digA, { ...digging, digPhase: 0 }], [T.digAEnd, { ...digging, digPhase: 2.5 }],
    [T.digAEnd + 6, { down: 0.4, nod: 0.3, tilt: 0.3, headTurn: 0.2, wonder: 0.4 }], [T.hopB - 2, { down: 0.5, nod: 0.1, headTurn: -0.3 }],
    [T.hopB + 4, { down: 0.7, fluff: 0.3 }], [T.hopB2 + 4, { down: 0.7, fluff: 0.3 }], [T.digB - 4, { down: 0.7, nod: 0.35 }],
    [T.digB, { ...digging, digPhase: 0 }], [T.digBEnd, { ...digging, digPhase: 2.5 }],
    // the shrug, to the viewer: «ну и где?»
    [T.shrug, { down: 0, tall: 0.4, headTurn: 0.4, tilt: -0.2, reachL: 1.4, reachR: 1.4, liftL: 1.2, liftR: 1.2, wonder: 0.6 }],
    [T.shrug + 12, { down: 0, tall: 0.4, headTurn: 0.4, tilt: -0.24, reachL: 1.5, reachR: 1.5, liftL: 1.3, liftR: 1.3, wonder: 0.6 }],
    [T.sniff, { down: 0, tall: 0.6, nod: -0.3, whisk: 1, headTurn: 0.1 }], [T.sniff + 6, { down: 0, tall: 0.6, nod: -0.25, whisk: -0.6, headTurn: 0.3 }],
    [T.notice2, { down: 0, tall: 0.9, nod: 0.1, headTurn: 0.55, ears: -0.4, wonder: 1 }], [T.hopS - 2, { down: 0.5, nod: 0.2, headTurn: 0.3 }],
    [T.hopS + 5, { down: 0.7, fluff: 0.6 }], [T.digS - 6, { down: 0.7, nod: 0.4 }], [T.digS, { ...digging, digPhase: 0 }], [T.digSEnd, { ...digging, digPhase: 2.5 }],
    [T.pull, { down: 0.9, nod: 0.5, reach: 1.8 }],
    [T.raised, { down: 0, tall: 1, hold: 1, pawUp: 1, nod: -0.35, fluff: 0.8, ears: -0.4, wonder: 0.6 }], [T.raised + 8, { down: 0, tall: 1, hold: 1, pawUp: 1, nod: -0.32, fluff: 0.8 }],
    [T.eat, { ...holding, pawUp: 1, nod: 0.2, cheeks: 0.6 }], [T.eat + 12, { ...holding, pawUp: 1, nod: 0.25, cheeks: 0.8, tilt: 0.12 }],
    // halfway he looks at the viewer, cheeks full, and his tail gives a happy flick
    [T.eat + 20, { ...holding, pawUp: 1, nod: 0.05, cheeks: 1, headTurn: 0.4, tailSway: 0.5 }], [T.eat + 30, { ...holding, pawUp: 1, nod: 0.08, cheeks: 1, headTurn: 0.38, tailSway: -0.2 }],
    [T.eaten, { ...holding, pawUp: 1, nod: 0.2, cheeks: 1 }],
    [T.eaten + 2, { pawUp: 0.8, nod: 0.25, cheeks: 0.8 }], [T.pat - 2, { down: 0.8, nod: 0.4 }], [T.pat + 4, { down: 1, dig: 0.6, digPhase: 0, nod: 0.4 }],
    [T.pat + 10, { down: 1, dig: 0.6, digPhase: 1, nod: 0.4 }], [T.hopHome - 2, { down: 0.5, nod: 0.1, headTurn: -0.2, cheeks: 0.4 }],
    [T.hopHome + 4, { down: 0.7, fluff: 0.3 }], [T.hopHome + 14, { down: 0.2, nod: 0 }], [T.end, {}],
  ],
};

/** x lanes: field px right of home, moving only in the air (linear). */
const xs: Lane = [
  [0, 0], [T.hop, 0], [T.hop + T.hopAir, SPOT], [T.cut - 1, SPOT], [T.after, SPOT_A],
  [T.hopB, SPOT_A], [T.hopB + 10, (SPOT_A + SPOT_B) / 2], [T.hopB2, (SPOT_A + SPOT_B) / 2], [T.hopB2 + 10, SPOT_B],
  [T.hopS, SPOT_B], [T.hopS + 12, SPOT], [T.hopHome, SPOT], [T.hopHome + 10, 0], [T.end, 0],
];
// the stash and home are in front (no y move); a small way back toward the stump and the oak
const ys: Lane = [[0, 0], [T.cut - 1, 0], [T.after, -9], [T.hopB, -9], [T.hopB2 + 10, -3], [T.hopS, -3], [T.hopS + 12, 0], [T.end, 0]];
const trickHops = hops([
  { at: T.hop, air: T.hopAir, height: 5 },
  { at: T.hopB, air: 10, height: 6 }, { at: T.hopB2, air: 10, height: 6 },
  { at: T.hopS, air: 12, height: 7 }, { at: T.hopHome, air: 10, height: 6 },
]);
const happyHops = hops([{ at: 10, air: 10, height: 7 }, { at: 28, air: 12, height: 9, give: 3 }]);
// hatch: the drop from the branch above the frame (y up = negative), the legs take it with a deep give
const hatchY: Lane = Array.from({ length: 15 }, (_, f) => [f, -96 * (1 - (f / 14) ** 2)] as [number, number]);
const hatchGive: Lane = [[0, 0], [14, 0], [15, 2.4], [17, 3.4], [21, 2.2], [26, 0.6], [30, 0]];

export const poseAt = keyframer({
  tracks,
  strict: true,
  fixed: { sleep: sleeping },
  linear: new Set(['x', 'y', 'turn', 'acornSpin', 'chewing']),
  linearTracks: new Set(['digPhase']),
  lanes: {
    trick: {
      x: xs, y: ys, jump: trickHops.jump, crouch: trickHops.crouch,
      acornSpin: [[T.lift, 0], [T.lift + 14, Math.PI * 2], [T.eat, Math.PI * 2], [T.eaten, Math.PI * 6]],
      chewing: [[T.eat, 0], [T.eaten, 22]],
    },
    happy: { jump: happyHops.jump, crouch: happyHops.crouch, turn: [[0, 0], [28, 0], [40, Math.PI * 2], [48, Math.PI * 2]] },
    hatch: { y: hatchY, crouch: hatchGive },
  },
});
