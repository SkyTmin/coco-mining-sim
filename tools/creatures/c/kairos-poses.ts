// Pose book of Кайрос. Times are frames at 24 fps. Hand goals (hLf/hLs/hLu, hRf/hRs/hRu) are offsets from the hanging
// paw in the body frame (forward, outward, up); the IK keeps both arm bones at their length, so a goal out of reach
// is simply not reached. `spent` is how much of the chest sand has poured into the belly (0 = chest full).
// The story beats in `beats` are shared with the effects (kairos-fx.ts): the nest, the eggs, the wind and the
// backwards world read the same numbers, so moving a beat moves the body and the world together.
import { keyframer, type Lane, type Track } from '../kit/pet-moves';
import { everyday } from '../rig/figure';
import type { Animation } from '../types';

export const clips: Record<string, Animation> = {
  ...everyday,
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  happy: { seconds: 2 },
  trick: { seconds: 30 },
};

/** «Миг назад»: the gust knocks the nest down; he turns the world back with his sand; he saves it by hand. Then he
 * sits down under the tree, empty: the sand left in his belly runs out into the roots, and on it the orchard lives a
 * whole year in a few breaths. In spring the blossom falls on him and turns back into sand, filling his chest; in
 * summer the chick, grown, flies away, and he walks home. */
export const beats = {
  trick: {
    notice: 20, // he looks up at the nest
    gust: 30, // the first gust starts (world time)
    slip: 50, // the nest slides off the fork
    land: 64, // the nest hits the ground, the eggs crack
    resolve: 74, // he decides: palms together
    snap: 86, // the tick: time stops and turns
    rewindEnd: 178, // the last grain: the world runs forward again
    worldFrom: -54, // the world time he turned back to (well before the gust)
    runStart: 198,
    runEnd: 226,
    press: 236, // paws on the nest, pressing it into the fork
    gust2: 262, // the gust again — the nest holds
    calm: 292,
    release: 300, // he lets go of the nest
    chick: 310, // a chick pokes its head out of an egg
    walkStart: 320, // tired, he walks to the trunk
    walkEnd: 368,
    sit: 382, // sat down with his back to the trunk
    autumn: 388, // the year on his sand: autumn, winter, spring, summer
    winter: 456,
    spring: 524,
    summer: 592,
    fly: 616, // the grown bird leaves the nest
    stand: 660,
    homeStart: 672,
    homeEnd: 716,
  },
  // A pinch of time: a leaf falls, one grain of sand drops, the leaf jumps back up to its twig.
  fidget_a: { leafFall: 6, grain: 30, leafBack: 34, leafHome: 52 },
};

/** How far he runs to stand under the fork, field pixels; where he sits against the trunk. */
export const RUN_DX = 30,
  RUN_DY = -6,
  SIT_DX = 98,
  SIT_DY = -8;
/** Hands: palms together in front of the chest; arms wide and up (conducting time). */
const palms = (lift = 0) => ({ hLf: 4.4, hLs: -6.0, hLu: 5.2 + lift, hRf: 4.4, hRs: -6.0, hRu: 5.2 + lift });
const wide = (k = 1) => ({ hLf: 0.4 * k, hLs: 3.2 * k, hLu: 15 * k, hRf: 0.4 * k, hRs: 3.2 * k, hRu: 15 * k });
const toTree = { yaw: -1.15 };
/** At the fork: three-quarter view, so the face shows over the nest he holds. */
const toNest = { yaw: -0.6, gaze: 0.25 };
/** Both paws forward at shoulder height, on the rim of the nest. */
const reachFwd = (press = 0) => ({ hLf: 8.4 + 0.5 * press, hLs: -3.4, hLu: 9.6, hRf: 8.4 + 0.5 * press, hRs: -2.8, hRu: 9.0 });
/** Turned towards the tree but still showing the face. */
const lunge = { yaw: -0.55 };
const t = beats.trick;
/** Sitting against the trunk: knees up, paws resting on them. */
const sitHands = { hLf: 3.6, hLs: -4.4, hLu: 1.0, hRf: 3.6, hRs: -4.4, hRu: 0.8 };
/** Seen from the side, facing the nest on his left: legs out on the grass, knees up, back leaning on the trunk. */
const sitting = { spent: 1, yaw: 1.6, dx: SIT_DX, dy: SIT_DY, squat: 11, stepL: 8.5, stepR: 7.5, pitch: -0.08, ...sitHands };
const rewindFrames = t.rewindEnd - t.snap;

function rewindTrack(): Track {
  // While the sand pours, the body stays still and stretched like a conductor; the arms breathe with the flow.
  const keys: Track = [];
  for (let f = t.snap + 6; f < t.rewindEnd; f += 8) {
    const k = (f - t.snap) / rewindFrames;
    keys.push([f, { ...wide(1 + 0.08 * Math.sin(k * 12)), lean: -0.6, nod: -0.22, earL: -0.35, earR: -0.35, spent: k, pour: 1, glow: 1,
      tailSway: 0.25 * Math.sin(k * 9), squat: 0.4 }]);
  }
  return keys;
}
const tracks: Record<string, Track> = {
  idle: [[0, {}], [20, { nod: -0.04, earL: 0.08 }], [40, { gaze: -0.1, tilt: 0.04 }], [56, { earR: 0.12 }], [72, {}]],
  look: [[0, {}], [6, { earL: -0.25, earR: -0.25 }], [12, { gaze: 0.6, yaw: 0.2, nod: -0.1 }], [20, { gaze: 0.62, yaw: 0.22, blink: 1 }],
    [22, { gaze: 0.62, yaw: 0.22 }], [30, { gaze: -0.4, yaw: -0.1, tilt: 0.06 }], [36, {}]],
  happy: [[0, {}], [5, { squat: 1.4, smile: 1 }], [10, { jump: 4, smile: 1, mouth: 0.6, ...wide(0.7), earL: -0.4, earR: -0.4 }],
    [16, { jump: 0.5, smile: 1, ...wide(0.5) }], [20, { squat: 1, smile: 1 }], [30, { smile: 0.8, tilt: 0.1 }], [48, {}]],
  // A pinch of time. He watches a leaf fall, lifts one paw, lets one grain drop — and the leaf jumps back up.
  fidget_a: [[0, {}], [8, { gaze: -0.5, nod: -0.3, earL: -0.2 }], [20, { gaze: -0.35, nod: 0.25, earR: -0.2 }],
    // He taps the brass waist with one finger: one grain falls through.
    [26, { gaze: -0.3, nod: 0.35, hRf: 2.8, hRs: -5.2, hRu: 1.6, curl: 1 }],
    [29, { gaze: -0.3, nod: 0.38, hRf: 2.6, hRs: -6.2, hRu: 0.4, curl: 1, pour: 0.8, glow: 0.9 }],
    [32, { gaze: -0.4, nod: 0.1, hRf: 3.0, hRs: -4.8, hRu: 1.8, curl: 1, pour: 0, glow: 0.7, earL: -0.3, earR: -0.3 }],
    [38, { gaze: -0.45, nod: -0.25, earL: -0.35, earR: -0.35, glow: 0.4 }],
    [44, { gaze: -0.4, nod: -0.4, smile: 0.8, hRf: 1, hRu: 1 }], [56, { smile: 1, tilt: 0.12 }], [72, {}]],
  trick: [
    [0, {}],
    [t.notice, { gaze: 0.55, nod: -0.32, smile: 0.4 }],
    [t.gust, { gaze: 0.55, nod: -0.32, earL: 0.25, earR: 0.25, tailSway: -0.3 }],
    [t.slip - 4, { gaze: 0.55, nod: -0.34, earL: -0.45, earR: -0.45, mouth: 0.6 }],
    // One lunge: he steps towards it, but the nest is too far and too fast.
    [t.slip + 2, { ...lunge, fwd: 2.2, lean: 1.2, stepL: 3.4, liftL: 1.8, gaze: -0.3, nod: 0.05, hLf: 6, hLs: -3, hLu: 9, earL: -0.6, earR: -0.6, mouth: 0.8 }],
    [t.land - 2, { ...lunge, fwd: 2.6, lean: 1.4, stepL: 3.8, gaze: -0.25, nod: 0.45, hLf: 6, hLs: -2.5, hLu: 7, earL: -0.6, earR: -0.6, mouth: 0.9 }],
    [t.land + 6, { ...lunge, fwd: 2.2, lean: 0.5, stepL: 3.8, nod: 0.5, earL: 0.6, earR: 0.6, mouth: 0.2 }],
    [t.resolve - 2, { ...lunge, fwd: 1.8, nod: 0.2, earL: 0.4, earR: 0.4, blink: 1 }],
    [t.resolve + 4, { yaw: -0.4, fwd: 0.8, squat: 0.6, nod: -0.05, earL: -0.2, earR: -0.2, ...palms(), glow: 0.3 }],
    [t.snap - 3, { yaw: -0.25, squat: 1.2, nod: 0.08, earL: -0.3, earR: -0.3, ...palms(0.5), glow: 0.7, blink: 1 }],
    [t.snap, { yaw: -0.2, squat: 0.2, lean: -0.4, nod: -0.2, ...wide(), glow: 1, pour: 1, flash: 0.4, earL: -0.5, earR: -0.5 }],
    [t.snap + 3, { yaw: -0.2, squat: 0.3, lean: -0.5, nod: -0.21, ...wide(), glow: 1, pour: 1, earL: -0.5, earR: -0.5, spent: 0.02 }],
    ...rewindTrack(),
    [t.rewindEnd, { spent: 1, pour: 0.3, glow: 0.4, ...wide(0.8), lean: -0.4, squat: 0.4 }],
    // Empty chest: heavy at the bottom, he sags and wobbles.
    [t.rewindEnd + 8, { spent: 1, squat: 2.2, nod: 0.45, roll: 0.12, earL: 0.6, earR: 0.6, tailSway: 0.3 }],
    [t.rewindEnd + 14, { spent: 1, squat: 1.6, nod: 0.3, roll: -0.1, earL: 0.5, earR: 0.5 }],
    [t.runStart - 2, { spent: 1, yaw: -0.8, nod: -0.2, earL: -0.3, earR: -0.3, gaze: -0.3 }],
    [t.runEnd, { spent: 1, ...toTree, dx: RUN_DX, dy: RUN_DY, nod: -0.4, earL: -0.3, earR: -0.3 }],
    [t.press - 4, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, rise: 0.4, nod: 0.1, ...reachFwd() }],
    [t.press + 6, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, rise: 0.2, lean: 0.4, nod: 0.2, ...reachFwd(1), smile: 0.3 }],
    // The gust again: he leans into it and keeps both paws on the nest.
    [t.gust2, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, lean: 0.9, nod: 0.25, ...reachFwd(1), blink: 1, earL: 0.7, earR: 0.7, tailSway: -0.6 }],
    [t.gust2 + 16, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, lean: 1.1, nod: 0.25, ...reachFwd(1), blink: 1, earL: 0.8, earR: 0.8, tailSway: -0.7 }],
    [t.calm, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, nod: 0.15, ...reachFwd(0.4), smile: 0.6 }],
    [t.release, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, lean: -0.3, nod: 0.1, smile: 0.5 }],
    // The chick: he sees it, and for a moment forgets how empty he is.
    [t.chick - 2, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, nod: -0.05, smile: 0.6 }],
    [t.chick + 8, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, nod: -0.1, smile: 1, mouth: 0.4, earL: -0.4, earR: -0.4 }],
    // Tired: heavy steps, head low, ears down, a small sway.
    [t.walkStart, { spent: 1, yaw: -0.25, dx: RUN_DX, dy: RUN_DY, squat: 1.0, nod: 0.35, roll: 0.06, earL: 0.6, earR: 0.6, smile: 0.3 }],
    [t.walkStart + 24, { spent: 1, yaw: -0.25, dx: (RUN_DX + SIT_DX) / 2, dy: (RUN_DY + SIT_DY) / 2, squat: 1.2, nod: 0.4, roll: -0.06, earL: 0.7, earR: 0.7 }],
    [t.walkEnd, { spent: 1, yaw: 0.2, dx: SIT_DX, dy: SIT_DY, squat: 1.0, nod: 0.35, roll: 0.04, earL: 0.7, earR: 0.7 }],
    // Down with his back to the trunk: knees up, paws on the knees.
    [t.sit - 6, { spent: 1, yaw: 1.2, dx: SIT_DX, dy: SIT_DY, squat: 6.5, stepL: 4, stepR: 3, pitch: -0.1, nod: 0.3, ...sitHands, earL: 0.7, earR: 0.7 }],
    [t.sit, { ...sitting, nod: 0.25, earL: 0.7, earR: 0.7, blink: 0.5 }],
    // Autumn and winter: he dozes while the sand runs out of him into the roots.
    [t.autumn, { ...sitting, drain: 0, trickle: 1, nod: 0.35, blink: 0.6 }],
    [t.autumn + 34, { ...sitting, drain: 0.45, trickle: 1, nod: 0.5, blink: 1 }],
    [t.winter, { ...sitting, drain: 0.7, trickle: 1, nod: 0.55, blink: 1, earL: 0.9, earR: 0.9 }],
    [t.winter + 40, { ...sitting, drain: 1, trickle: 0.6, nod: 0.6, blink: 1, earL: 0.9, earR: 0.9, roll: 0.05 }],
    // Spring: the blossom falls on his glass and runs in as sand; he fills up and wakes.
    [t.spring, { ...sitting, drain: 1, trickle: 0, nod: 0.55, blink: 1, earL: 0.8, earR: 0.8 }],
    [t.spring + 20, { ...sitting, spent: 0.8, drain: 1, glow: 0.5, nod: 0.45, blink: 1, earL: 0.6, earR: 0.6 }],
    [t.summer - 14, { ...sitting, spent: 0.1, drain: 1, glow: 0.7, nod: 0.1, blink: 0, earL: -0.2, earR: -0.2, smile: 0.4 }],
    [t.summer, { ...sitting, spent: 0, drain: 0, glow: 0.3, nod: -0.25, gaze: -0.15, smile: 0.7, earL: -0.4, earR: -0.4 }],
    // Summer: he watches the grown bird circle over him and fly away to the left.
    [t.fly, { ...sitting, spent: 0, nod: -0.45, gaze: -0.1, smile: 0.8, earL: -0.5, earR: -0.5 }],
    [t.fly + 22, { ...sitting, spent: 0, nod: -0.55, gaze: 0.25, smile: 1, mouth: 0.4, earL: -0.5, earR: -0.5 }],
    [t.stand - 6, { ...sitting, spent: 0, nod: -0.3, gaze: -0.5, smile: 0.8 }],
    [t.stand, { spent: 0, yaw: 1.4, dx: SIT_DX, dy: SIT_DY, squat: 1.2, lean: 0.3, smile: 0.7 }],
    [t.homeStart, { spent: 0, yaw: 1.5, dx: SIT_DX, dy: SIT_DY, smile: 0.7 }],
    [t.homeEnd - 6, { yaw: 1.2, smile: 0.6 }],
    [t.homeEnd + 4, { smile: 0.5 }],
    [720, { smile: 0.4 }],
  ],
};
/** Lanes: the rewind spins the gear backwards; the run and the walk home step the legs; the somersault. */
function steps(from: number, to: number, count: number): Record<string, Lane> {
  const L: Lane = [[from, 0]],
    R: Lane = [[from, 0]],
    LL: Lane = [[from, 0]],
    RL: Lane = [[from, 0]],
    bob: Lane = [[from, 0]];
  const span = (to - from) / count;
  for (let i = 0; i < count; i++) {
    const a = from + i * span,
      m = a + span / 2,
      b = a + span;
    const lane = i % 2 ? R : L,
      lift = i % 2 ? RL : LL;
    lane.push([a, -1.6], [b, 1.6]);
    lift.push([a, 0], [m, 2.2], [b, 0]);
    bob.push([m, 0.9], [b, 0]);
  }
  for (const lane of [L, R]) lane.push([to + 4, 0]);
  return { gaitL: L, gaitR: R, gliftL: LL, gliftR: RL, hop: bob };
}
const run = steps(t.runStart, t.runEnd, 4),
  tired = steps(t.walkStart, t.walkEnd, 5),
  home = steps(t.homeStart, t.homeEnd, 6);
const merge = (...lanes: Lane[]): Lane => lanes.flat().sort((a, b) => a[0] - b[0]);
const lanes: Record<string, Record<string, Lane>> = {
  trick: {
    // 28 teeth back in the rewind, 2 forward as the spring sand fills him: 30 teeth in all, so the spokes meet the loop.
    gearSpin: [[0, 0], [t.snap, 0], [t.snap + 4, 0.6], [t.rewindEnd - 6, 14.1], [t.rewindEnd, 14.66], [t.spring + 30, 14.66], [t.summer, 15.708], [720, 15.708]],
    gaitL: merge(run.gaitL, tired.gaitL.slice(1), home.gaitL.slice(1)),
    gaitR: merge(run.gaitR, tired.gaitR.slice(1), home.gaitR.slice(1)),
    gliftL: merge(run.gliftL, tired.gliftL.slice(1), home.gliftL.slice(1)),
    gliftR: merge(run.gliftR, tired.gliftR.slice(1), home.gliftR.slice(1)),
    hop: merge(run.hop, tired.hop.slice(1), home.hop.slice(1)),
  },
};
export const gesture = keyframer({ tracks, lanes, linear: new Set(['gearSpin']) });
