// Pose book of Кайрос. Times are frames at 24 fps. Hand goals (hLf/hLs/hLu, hRf/hRs/hRu) are offsets from the hanging
// paw in the body frame (forward, outward, up); the IK keeps both arm bones at their length, so a goal out of reach
// is simply not reached. `spent` is how much of the upper bulb's sand the rewind pours (0 = as the painting begins);
// `glassTurn` turns the glass on its pins (π = turned over) and `year` runs the turned glass back to the start level.
// The story beats in `beats` are shared with the effects (kairos-fx.ts): the nest, the eggs, the wind and the
// backwards world read the same numbers, so moving a beat moves the body and the world together.
import { keyframer, type Lane, type Track } from '../../tools/creatures/kit/pet-moves';
import { everyday } from '../../tools/creatures/rig/figure';
import type { Animation } from '../../tools/creatures/types';

export const clips: Record<string, Animation> = {
  ...everyday,
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  happy: { seconds: 2 },
  fidget_b: { seconds: 3 },
  sleep: { seconds: 3, loop: true },
  sleep_in: { seconds: 1.5 },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1 },
  // A film cut [owner 29.11]: the end of the walk to the trunk is left out — a leaf swinging nearer each time covers the
  // camera, and behind it he already sits against the trunk. Not earlier: the nest and the chick are his to
  // finish («мы прервали его, надо позже сделать склейку»). The story is 1128 frames; 28 (392 → sit) are cut.
  trick: { seconds: (1080 + 48 - 28) / 24, cuts: [{ at: 392, to: 420 }] }, // story 1128 frames (see HOLD)
};

/** «Миг назад»: the gust knocks the nest down; he turns the world back with his sand; he saves it by hand. Then he
 * sits down under the tree, empty, turns the hourglass in his belly over and dozes while it measures out a whole year:
 * in summer the mother bird feeds the chicks; in autumn she and the young fly away for the winter; in winter the
 * nest is empty under snow; in spring one of those chicks, grown, comes back with a mate to the same nest, lays eggs,
 * sits on them, flies off and sits again. Then, in late spring, the sand stands where it stood at the start, and he
 * wakes and walks home; the bird flies off and the painting begins again with those eggs. */
/** After the cut the leaf stays on the lens and slowly slides off (kit/cut.ts, about 1.8 s), then he only sits for half a
 * second («пусть 0.5 секунд ничего не делает») before he takes the glass: everything from `grip` on is this much later
 * than in the story as first drawn. */
const HOLD = 48;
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
    walkStart: 324, // tired, he walks to the trunk
    walkEnd: 404,
    sit: 420, // sat down with his back to the trunk
    grip: 428 + HOLD, // paws on the pins of the glass
    turn: 434 + HOLD, // the glass turns over (20 frames)
    tap: 462 + HOLD, // one tap on the waist: the sand begins to run
    summer: 476 + HOLD, // about four seconds a season, days and nights flickering over; the mother feeds the chicks
    autumn: 578 + HOLD, // the mother and the young fly away for the winter
    leave: 636 + HOLD,
    winter: 680 + HOLD,
    spring: 782 + HOLD, // the grown chick comes back with a mate
    back: 798 + HOLD,
    sitEggs: 830 + HOLD, // she sits; the mate goes
    up: 864 + HOLD, // she gets up: eggs; she flies off
    again: 892 + HOLD, // and comes back to sit again
    wake: 920 + HOLD, // late spring: the sand stands where it began
    stand: 952 + HOLD,
    homeStart: 964 + HOLD,
    homeEnd: 1060 + HOLD,
    away: 1064 + HOLD, // she flies off the eggs; the painting starts again
    end: 1080 + HOLD, // the last frame of the story: it closes the loop on the first
  },
  // A pinch of time: a leaf falls, one grain of sand drops, the leaf jumps back up to its twig.
  fidget_a: { leafFall: 6, grain: 30, leafBack: 34, leafHome: 52 },
};

/** How far he runs to stand under the fork, field pixels; where he sits against the trunk. */
export const RUN_DX = 30,
  RUN_DY = -6,
  SIT_DX = 108,
  SIT_DY = -8;
/** Hands: palms together in front of the chest; arms wide and up (conducting time). */
// Far enough forward that the forearms pass in front of the chest bulb, not through it (clipSurface, 29.11).
const palms = (lift = 0) => ({ hLf: 6.4, hLs: -6.0, hLu: 5.2 + lift, hRf: 6.4, hRs: -6.0, hRu: 5.2 + lift });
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
/** In the lotus the paws rest on the brass pins of the waist (his arms are too short to reach the knees). */
const sitHands = { hLf: -0.6, hLs: -0.6, hLu: 0.2, hRf: -0.6, hRs: -0.6, hRu: 0.2, curl: 0.6 };
/** In the lotus against the trunk, facing the room (owner 29.11: «пусть сидит в позе лотоса как астрал»). */
/** Paws on the pins of the glass at the waist. */
const pins = { hLf: -1.0, hLs: -0.6, hLu: 0, hRf: -1.0, hRs: -0.6, hRu: 0, curl: 1 };
/** The glass stays turned over for the rest of the year (half a turn looks like none). */
const turned = { glassTurn: Math.PI };
const sitting = { spent: 1, yaw: 0.25, dx: SIT_DX, dy: SIT_DY, squat: 8.5, stepL: 0, stepR: 0, pitch: -0.08, ...sitHands };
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
/** Asleep at home: he sits where he stands, side-on towards the tree, chin on the chest. The glass is not turned,
 * so no sand runs: while he sleeps, his time stands still. */
const nap = { yaw: 0.1, squat: 8.5, stepL: 0, stepR: 0, pitch: -0.14, ...sitHands, nod: 0.5, blink: 1, earL: 0.6, earR: 0.6 };
/** Circles of the right paw on the chest bulb (polishing the glass). */
const rub = (k: number) => ({ hRf: 5.6 + 0.5 * Math.cos(k), hRs: -5.4 + 1.1 * Math.sin(k), hRu: 9.4 + 1.2 * Math.sin(k), curl: 0.6 });
const tracks: Record<string, Track> = {
  idle: [[0, {}], [20, { nod: -0.04, earL: 0.08 }], [40, { gaze: -0.1, tilt: 0.04 }], [56, { earR: 0.12 }], [72, {}]],
  look: [[0, {}], [6, { earL: -0.25, earR: -0.25 }], [12, { gaze: 0.6, yaw: 0.2, nod: -0.1 }], [20, { gaze: 0.62, yaw: 0.22, blink: 1 }],
    [22, { gaze: 0.62, yaw: 0.22 }], [30, { gaze: -0.4, yaw: -0.1, tilt: 0.06 }], [36, {}]],
  happy: [[0, {}], [5, { squat: 1.4, smile: 1 }], [10, { jump: 4, smile: 1, mouth: 0.6, ...wide(0.7), earL: -0.4, earR: -0.4 }],
    [16, { jump: 0.5, smile: 1, ...wide(0.5) }], [20, { squat: 1, smile: 1 }], [30, { smile: 0.8, tilt: 0.1 }], [48, {}]],
  // A pinch of time. He watches a leaf fall, lifts one paw, lets one grain drop — and the leaf jumps back up.
  fidget_a: [[0, {}], [8, { gaze: -0.5, nod: -0.3, earL: -0.2 }], [20, { gaze: -0.35, nod: 0.25, earR: -0.2 }],
    // He taps the brass waist with one finger: one grain falls through.
    [26, { gaze: -0.3, nod: 0.35, hRf: 4.2, hRs: -5.2, hRu: 1.6, curl: 1 }],
    [29, { gaze: -0.3, nod: 0.38, hRf: 4.4, hRs: -6.2, hRu: 0.6, curl: 1, pour: 0.8, glow: 0.9 }],
    [32, { gaze: -0.4, nod: 0.1, hRf: 3.6, hRs: -4.8, hRu: 1.8, curl: 1, pour: 0, glow: 0.7, earL: -0.3, earR: -0.3 }],
    [38, { gaze: -0.45, nod: -0.25, earL: -0.35, earR: -0.35, glow: 0.4 }],
    [44, { gaze: -0.4, nod: -0.4, smile: 0.8, hRf: 1, hRu: 1 }], [56, { smile: 1, tilt: 0.12 }], [72, {}]],
  // «Протирает стекло»: he breathes on the chest bulb, wipes the mist off in circles and admires the clean glint.
  fidget_b: [[0, {}], [8, { nod: 0.4, gaze: 0.05, earL: -0.15, hRf: 1.0, hRu: 1.6 }],
    [13, { nod: 0.45, mouth: 0.7, fog: 1, earL: -0.2, earR: -0.1, hRf: 2.6, hRs: -3.0, hRu: 4.4, curl: 0.3 }],
    [17, { nod: 0.42, mouth: 0.2, fog: 1, ...rub(0) }],
    [23, { nod: 0.44, fog: 0.75, ...rub(2.1) }], [29, { nod: 0.44, fog: 0.5, ...rub(4.2) }],
    [35, { nod: 0.43, fog: 0.25, ...rub(6.3) }], [41, { nod: 0.42, fog: 0, ...rub(8.4) }],
    [45, { nod: 0.34, hRf: 5.0, hRs: -4.2, hRu: 6.2, curl: 0.3, shine: 0 }], [50, { nod: 0.3, hRf: 2.0, hRu: 2.0, shine: 0.3 }], [56, { nod: 0.25, smile: 0.8, shine: 1, tilt: 0.08 }],
    [62, { smile: 0.8, tilt: 0.1, earL: -0.2, earR: -0.2 }], [72, {}]],
  // Sleep: a yawn, then down he sits against nothing in particular; the breath lifts the chin a little.
  sleep_in: [[0, {}], [6, { nod: -0.25, mouth: 1, blink: 0.6, ...palms(1) }], [12, { nod: -0.1, mouth: 0.4, blink: 0.4 }],
    [26, { ...nap, squat: 7, nod: 0.35, blink: 0.8 }], [35, nap]],
  sleep: [[0, nap], [36, { ...nap, nod: 0.56, earL: 0.7, earR: 0.7 }], [72, nap]],
  sleep_out: [[0, nap], [8, { ...nap, nod: 0.2, blink: 0.3, earL: 0, earR: 0 }],
    [16, { ...nap, nod: -0.25, blink: 0, mouth: 0.8, ...palms(1) }],
    // Up first, still side-on, leaning over the feet; then he turns back to the room.
    [23, { yaw: 0.2, squat: 4, stepL: 2.5, stepR: 2, lean: 0.8, pitch: 0.1, nod: -0.1 }],
    [29, { squat: 1, yaw: 0.6, smile: 0.5, lean: 0.3 }], [35, {}]],
  // Startled awake: ears up, eyes wide, he springs up and looks round to see what time it is.
  wake_startled: [[0, nap], [3, { ...nap, nod: -0.3, blink: 0, earL: -0.6, earR: -0.6, glow: 0.4 }],
    // Forward over the feet first (the thighs leave the seat), then the hop.
    [7, { yaw: 0.25, squat: 5, stepL: 3.2, stepR: 2.6, lean: 0.9, pitch: 0.12, nod: -0.25, earL: -0.6, earR: -0.6, mouth: 0.4 }],
    [12, { yaw: 0.4, jump: 2.5, nod: -0.2, earL: -0.6, earR: -0.6, ...wide(0.5), mouth: 0.5 }],
    [17, { yaw: 0.3, squat: 1.2, gaze: 0.4, earL: -0.3, earR: -0.3 }], [23, {}]],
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
    [t.chick + 4, { spent: 1, ...toNest, dx: RUN_DX, dy: RUN_DY, nod: -0.1, smile: 1, mouth: 0.4, earL: -0.4, earR: -0.4 }],
    // Tired: profile to the right, heavy slow steps, head low, ears down.
    [t.walkStart - 6, { spent: 1, yaw: -1.05, dx: RUN_DX, dy: RUN_DY, squat: 0.8, nod: 0.3, earL: 0.6, earR: 0.6, smile: 0.3 }],
    [t.walkStart, { spent: 1, yaw: -1.05, dx: RUN_DX, dy: RUN_DY, squat: 1.0, lean: 0.4, nod: 0.35, earL: 0.6, earR: 0.6 }],
    [t.walkEnd, { spent: 1, yaw: -1.05, dx: SIT_DX, dy: SIT_DY, squat: 1.0, lean: 0.4, nod: 0.35, earL: 0.7, earR: 0.7 }],
    // He turns, and slides down with his back to the trunk: legs out.
    [t.walkEnd + 8, { spent: 1, yaw: 1.2, dx: SIT_DX, dy: SIT_DY, squat: 2.0, nod: 0.3, earL: 0.7, earR: 0.7 }],
    [t.sit - 6, { spent: 1, yaw: 0.5, dx: SIT_DX, dy: SIT_DY, squat: 7, stepL: 4.5, stepR: 3.5, pitch: -0.05, nod: 0.3, ...sitHands, earL: 0.7, earR: 0.7 }],
    [t.sit, { ...sitting, nod: 0.3, earL: 0.7, earR: 0.7 }],
    // He looks down at his empty glass, takes it by the pins and turns it over.
    [t.grip, { ...sitting, ...pins, nod: 0.55, earL: 0.3, earR: 0.3 }],
    [t.turn, { ...sitting, ...pins, nod: 0.6, glassTurn: 0 }],
    [t.turn + 10, { ...sitting, ...pins, hLu: 1.0, hRu: -1.0, nod: 0.62, glassTurn: 1.75, earL: -0.2, earR: -0.2 }],
    [t.turn + 20, { ...sitting, ...pins, nod: 0.6, glassTurn: Math.PI }],
    // One tap on the waist, as in «Щепотка времени»: the sand begins to run.
    [t.tap - 4, { ...sitting, ...turned, hRf: 4.2, hRs: -5.2, hRu: 1.6, curl: 1, nod: 0.55 }],
    [t.tap, { ...sitting, ...turned, hRf: 4.4, hRs: -6.2, hRu: 0.6, curl: 1, nod: 0.55, pour: 0.4, glow: 0.5 }],
    [t.tap + 8, { ...sitting, ...turned, nod: 0.4, pour: 0.4, smile: 0.3, blink: 0.5 }],
    // The year: he dozes, the thread of sand runs, the gear ticks; his head sinks further as the year goes on.
    [t.summer, { ...sitting, ...turned, year: 0.02, pour: 0.4, nod: 0.45, blink: 1 }],
    [t.autumn, { ...sitting, ...turned, year: 0.25, pour: 0.4, nod: 0.5, blink: 1, roll: 0.03 }],
    [t.winter, { ...sitting, ...turned, year: 0.5, pour: 0.4, nod: 0.55, blink: 1, earL: 0.9, earR: 0.9, roll: 0.05 }],
    [t.spring, { ...sitting, ...turned, year: 0.75, pour: 0.4, nod: 0.55, blink: 1, earL: 0.8, earR: 0.8, roll: 0.04 }],
    [t.wake - 6, { ...sitting, ...turned, year: 0.99, pour: 0.4, nod: 0.5, blink: 1, earL: 0.6, earR: 0.6 }],
    // Late spring: the sand stands where it began; the thread stops, he wakes.
    [t.wake, { ...sitting, ...turned, year: 1, pour: 0, glow: 0.3, nod: 0.2, blink: 0, earL: 0, earR: 0 }],
    [t.wake + 14, { ...sitting, ...turned, year: 1, nod: -0.3, gaze: -0.2, smile: 0.8, earL: -0.4, earR: -0.4 }],
    [t.stand - 8, { ...sitting, ...turned, year: 1, nod: -0.35, gaze: -0.3, smile: 0.9 }],
    // Up over the feet: lean forward first, so the thighs come out from under the glass, not through it.
    [t.stand - 3, { ...turned, year: 1, yaw: 0.4, dx: SIT_DX, dy: SIT_DY, squat: 5.5, stepL: 3.4, stepR: 2.8, lean: 0.9, pitch: 0.12, smile: 0.8 }],
    [t.stand, { ...turned, year: 1, yaw: 0.9, dx: SIT_DX, dy: SIT_DY, squat: 1.2, lean: 0.3, smile: 0.7 }],
    // Home: profile to the left, light easy steps.
    [t.homeStart, { ...turned, year: 1, yaw: 2.14, dx: SIT_DX, dy: SIT_DY, smile: 0.7 }],
    [t.homeEnd, { ...turned, year: 1, yaw: 2.14, smile: 0.6 }],
    // At home he turns back to the tree and watches the bird leave the new eggs.
    [t.homeEnd + 10, { ...turned, year: 1, yaw: -0.5, gaze: 0.4, nod: -0.25, smile: 0.7 }],
    [t.away + 8, { ...turned, year: 1, yaw: -0.4, gaze: 0.2, nod: -0.4, smile: 1, mouth: 0.3 }],
    [t.away + 10, { ...turned, year: 1, smile: 0.5 }],
    [t.end, { ...turned, year: 1 }],
  ],
};
/** Lanes: the rewind spins the gear backwards; the walks drive the skin's own gait (`walkPhase` in whole steps
 * of the cycle, `walkAmt` how much of the gait shows, `walkStride` the stride in rig units). */
function walk(from: number, to: number, cycles: number, px: number): Record<string, Lane> {
  return {
    walkPhase: [[from, 0], [to, cycles]],
    walkAmt: [[from - 3, 0], [from + 3, 1], [to - 3, 1], [to + 3, 0]],
    walkStride: [[from - 3, px / cycles / 2.5], [to + 3, px / cycles / 2.5]],
  };
}
const run = walk(t.runStart, t.runEnd, 1.5, Math.hypot(RUN_DX, RUN_DY)),
  tired = walk(t.walkStart, t.walkEnd, 3, Math.hypot(SIT_DX - RUN_DX, SIT_DY - RUN_DY)),
  home = walk(t.homeStart, t.homeEnd, 4.5, Math.hypot(SIT_DX, SIT_DY));
const merge = (...lanes: Lane[]): Lane => lanes.flat().sort((a, b) => a[0] - b[0]);
// Between walks the phase holds at a whole cycle (feet together) and the amount is zero.
const phaseLane = (): Lane => {
  const out: Lane = [[0, 0]];
  let base = 0;
  for (const w of [run, tired, home]) {
    const [[a], [b, n]] = w.walkPhase;
    out.push([a, base], [b, base + n]);
    base += n;
  }
  return out;
};
const lanes: Record<string, Record<string, Lane>> = {
  trick: {
    // 28 teeth back in the rewind; 2 more as the glass turns over: 30 in all, so the spokes meet the loop.
    gearSpin: [[0, 0], [t.snap, 0], [t.snap + 4, 0.6], [t.rewindEnd - 6, 14.1], [t.rewindEnd, 14.66], [t.turn, 14.66], [t.turn + 20, 15.708], [t.end, 15.708]],
    walkPhase: phaseLane(),
    walkAmt: [[0, 0], ...merge(run.walkAmt, tired.walkAmt, home.walkAmt)],
    walkStride: [[0, 1], ...merge(run.walkStride, tired.walkStride, home.walkStride)],
  },
};
export const gesture = keyframer({
  tracks,
  lanes,
  linear: new Set(['gearSpin', 'walkPhase', 'walkStride']),
  // the travel of a walk is even, so the feet do not slide
  linearTracks: new Set(['dx', 'dy']),
  strict: true,
});
