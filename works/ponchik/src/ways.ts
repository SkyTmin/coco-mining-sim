// Сцены во всю глубину кухни: «сад» (дверь, сад за окном, стекло) и «дозор» (рыцарь марширует вокруг кухни к стеклу).
// Дороги в единицах книги поз. Z — на сколько земля под Пончиком ниже пола: сад за окном уходит вниз по склону.
import { reach, type JointPose } from '../engine/old';
import type { Lane, Track } from './keys';
import { clips, F2, FACE, KITCHEN as KT, lanes, ON, pathLanes, REST, run, SWITCHES, tracks } from './poses';

type P2 = [number, number];
interface Span { a: number; b: number; at: (u: number) => { x: number; y: number; z?: number; yaw?: number }; walk?: boolean }
const hand = (n: 'L' | 'R', x: number, y: number, z: number) => reach('hand' + n, [x, y, z]), mHand = (n: 'L' | 'R', x: number, y: number, z: number) => reach('mHand' + n, [x, y, z]);
const both = (x: number, y: number, z: number): JointPose => ({ ...hand('R', x, y, z), ...hand('L', x, -y, z) }), mBoth = (x: number, y: number, z: number): JointPose => ({ ...mHand('R', x, y, z), ...mHand('L', x, -y, z) });
const sm = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const stay = (a: number, b: number, p: P2, yaw: number, z = 0): Span => ({ a, b, at: () => ({ x: p[0], y: p[1], z, yaw }) });
/** Гладкая дорога через точки с ровным шагом. */
const way = (a: number, b: number, pts: P2[]): Span => {
  const L: P2[] = [], g = (i: number): P2 => pts[Math.max(0, Math.min(pts.length - 1, i))], N = 40; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < N; k++) { const u = k / N, q = [g(i - 1), g(i), g(i + 1), g(i + 2)], c = (n: 0 | 1) => 0.5 * (2 * q[1][n] + (q[2][n] - q[0][n]) * u + (2 * q[0][n] - 5 * q[1][n] + 4 * q[2][n] - q[3][n]) * u * u + (3 * q[1][n] - q[0][n] - 3 * q[2][n] + q[3][n]) * u ** 3); L.push([c(0), c(1)]); } L.push(pts[pts.length - 1]);
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const all = D[D.length - 1], at = (d: number): P2 => { d = Math.max(0, Math.min(all, d)); let i = 1; while (i < D.length - 1 && D[i] < d) i++; const u = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * u, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u]; };
  return { a, b, walk: true, at: (u) => { const d = all * u, p = at(d), q = at(d + 2.5), o = at(d - 2.5); return { x: p[0], y: p[1], yaw: Math.atan2(q[1] - o[1], q[0] - o[0]) - 1 }; } };
};
const TB = KT.table, ON_TB: P2 = [TB.x + 0.5, TB.y - 1], HOME: P2 = [0, 0], SILL: P2 = [18.2, -60.5], GLASS: P2 = [7, 45], M_LEAP: P2 = [-14, 30], M_GLASS: P2 = [-9, 56], HIDE: P2 = [-38, -5], DOOR: P2 = [-7, -28];
/** Такты «сада»: дверь, крышка, булочка, окно. */
export const garden = { open: [40, 48], shut: [78, 86], lid: [222, 286], lidHome: 300, bun: 228, face: 246, seen: 262, gone: 276, slam: 286, close: [328, 340], drop: 372, eat: 382, end: 444 };
export function gardenDoor(f: number): number { const g = garden; if (f < g.open[0]) return 0; if (f < g.shut[1]) return 2.75 * sm((f - g.open[0]) / 8) * (1 - sm((f - g.shut[0]) / 8)); if (f < g.slam) return 0; if (f < g.slam + 3) return (2.95 * (f - g.slam)) / 3; return (2.8 + 0.15 * Math.exp(-(f - g.slam - 3) / 3) * Math.cos((f - g.slam - 3) * 1.4)) * (1 - sm((f - g.close[0]) / 12)); }

const M: JointPose = { mOn: 0 }, MR: JointPose = { mOn: 0, mRun: 1 }, GONE: JointPose = { hidden: 1, noShadow: 1 }, JOG: JointPose = { gait: 1, ...both(4, 8, 12) }, BACK: JointPose = { bamboo: 1, bambooEar: 1 };
const DASH: JointPose = { ...BACK, wheel: 1, pitch: 0.26, lean: 1.2, ...both(-2, 9, 10), earBack: 1, browIn: 1, mouth: 0.6, teeth: 1 }, SEEK: JointPose = { ...BACK, ...both(8.4, 7.6, 19), browIn: 0.8, pop: 0.35, lean: 0.8 };
const HUSH: JointPose = { ...mHand('R', 3.3, 0.25, 2.9), ...mHand('L', 1.4, -2.2, 0.2), mSmile: 1, mSmirk: 1 }, MUNCH = (k: number): JointPose => ({ mSit: 1, mBun: 1, mLid: 1, ...mHand('R', 2.7 + 0.3 * k, 0.9, 2.2 + 0.6 * k), ...mHand('L', 0.6, -2.8, 0.4), mSquint: 0.7, mSmile: 1, mMouth: 0.5 * k, mNod: 0.12 * k });
const PEEP: JointPose = { mBun: 1, ...mHand('R', 1.6, 2.2, 2.6), ...mHand('L', 2.2, -1.4, 0.4), mPop: 0.3, mBrowUp: 1 };
const sad: Track = [
  [0, { ...REST }],
  // дожевал последний стебель: лапы пустые
  [8, { ...REST, chew: 1, lid: 0.5, smile: 0.6 }],
  [11, { ...ON, ...both(7.2, 4.2, 13), lookY: -0.8, nod: 0.18, pop: 0.3, browUp: 0.6, mLookY: -0.6, mNod: 0.4 }],
  [20, { ...ON, ...both(7.4, 5.6, 12), lookY: -0.8, nod: 0.2, browSad: 0.8, mLookY: -0.6, mNod: 0.4 }],
  [24, { ...ON, ...JOG, browIn: 0.3, mSmirk: 1, ...mBoth(1.0, 3.3, -1.0) }],
  [34, { ...JOG, mOn: 1, mSmirk: 1, mJump: -0.3, ...mBoth(1.6, 2.4, 3) }],
  [37, { ...JOG, ...M, mJump: 1, ...mBoth(1.6, 2.4, 3.4), mSmirk: 1 }],
  [46, { gait: 0, ...hand('R', 8, 4, 16), ...hand('L', 4, -8, 12), ...M, mPitch: 0.4, ...mBoth(2, 2.6, -1.6) }],
  // дверь узкая: застрял, поднажал, выскочил
  [52, { gait: 1, ...both(3, 6, 13), sqz: -0.1, pitch: 0.2, ...M, ...mBoth(1.4, 2, 0), mGaze: 0.5 }],
  [57, { gait: 1, ...both(4, 5, 17), sqx: -0.36, sqz: -0.17, sqy: 0.12, pitch: 0.3, pop: 0.8, ...M, mSquint: 0.6, mMouth: 0.7, mGaze: 0.5, ...mHand('R', 2.8, 0.4, 2.8), ...mHand('L', 1.2, -2, 0) }],
  [61, { gait: 0.6, ...both(4, 5, 18), sqx: -0.32, sqz: -0.15, sqy: 0.08, pitch: 0.3, pop: 0.9, roll: 0.09, ...M, mSquint: 0.8, mMouth: 1, mGaze: 0.5, ...mHand('R', 2.8, 0.4, 2.8), ...mHand('L', 1.2, -2, 0) }],
  [65, { gait: 0.6, ...both(4, 5, 18), sqx: -0.4, sqz: -0.17, sqy: 0.08, pitch: 0.34, pop: 0.9, roll: -0.09, ...M, mSquint: 0.8, mMouth: 0.8, mGaze: 0.5, ...mHand('R', 2.8, 0.4, 2.8), ...mHand('L', 1.2, -2, 0) }],
  [70, { ...JOG, sqx: -0.2, sqz: -0.16, pitch: 0.24, ...M, mSmile: 1, mSmirk: 1, mGaze: 0.5, ...mBoth(1.4, 2, 0) }],
  [84, { ...JOG, ...M, mSmile: 1, mSmirk: 1, mGaze: 0.2, ...mBoth(1.8, 1.2, 1.4) }],
  // панда за окном, обезьянка бежит к стеклу
  [90, { ...GONE, ...M, mJump: 0.6, ...mBoth(1.6, 2.4, 3) }],
  [98, { ...JOG, ...MR, mSmile: 1 }],
  [124, { ...JOG, ...MR, mSmile: 1 }],
  [130, { ...JOG, ...M, ...mBoth(2.4, 2.4, 3.4), mPitch: -0.2, mSmile: 1 }],
  [138, { ...GONE, ...M, ...mBoth(2.9, 1.7, 2.6), mPop: 0.4, mBrowUp: 1, mGaze: -0.35, mLookX: -0.7 }],
  [146, { ...GONE, ...M, ...mBoth(2.9, 1.7, 2.9), mPop: 0.4, mBrowUp: 1, mGaze: 0.4, mLookX: 0.7 }],
  [153, { ...JOG, ...M, ...HUSH, mBrowUp: 0.6 }],
  [166, { ...JOG, ...M, ...HUSH, mTilt: 0.16 }],
  [172, { ...JOG, ...M, ...HUSH, mWink: 1, mTilt: 0.16 }],
  [178, { ...JOG, ...M, ...mHand('R', 2.2, 2.4, 3.8), ...mHand('L', 1.2, -2.2, 0), mSmile: 1 }],
  [184, { gait: 0, ...both(6, 3, 21), ...MR, mSmile: 1 }],
  // роща: ухватил стебель и трясёт
  [190, { ...both(7, 3, 22), pitch: -0.16, ...MR, mSmile: 1 }],
  [195, { ...both(7, 3, 20), pitch: 0.14, ...MR, mSmile: 1 }],
  [200, { ...both(7, 3, 22), pitch: -0.2, ...MR, mSmile: 1 }],
  [205, { ...BACK, ...both(5, 8, 20), pitch: 0.05, jump: 3, air: 1, ...M, mJump: 1, ...mBoth(1.8, 2.4, 3) }],
  [213, { ...BACK, ...JOG, ...M, ...mBoth(2.2, 1.2, 2.4), mTongue: 1, mSmile: 1 }],
  [220, { ...BACK, ...JOG, ...M, ...mHand('L', 2.8, -1.2, 1.6), ...mHand('R', 2.2, 1.6, 2), mTongue: 1, mSmile: 1 }],
  [225, { ...BACK, ...JOG, ...M, mLid: 1, ...mHand('L', 0.8, -2.8, 2.4), ...mHand('R', 3.2, 0.8, 0), mPitch: 0.3, mTongue: 1 }],
  [229, { ...BACK, ...JOG, ...M, mLid: 1, mBun: 1, ...mHand('L', 0.8, -2.8, 1.4), ...mHand('R', 2.2, 2, 3.4), mPop: 0.3, mSmile: 1 }],
  [236, { ...BACK, ...JOG, ...M, ...MUNCH(1) }],
  [241, { ...GONE, ...M, ...MUNCH(0) }],
  // лицо во всё окно
  [246, { ...BACK, ...both(6, 9, 16), browUp: 0.8, ...M, ...MUNCH(1) }],
  [251, { ...BACK, ...both(8, 8.6, 21), browUp: 0.8, pop: 0.2, ...M, ...MUNCH(0) }],
  [256, { ...BACK, ...both(8, 8.6, 21.5), gaze: -0.5, lookX: -0.7, pop: 0.9, browUp: 1, mouth: 0.5, ...M, ...MUNCH(1) }],
  [262, { ...BACK, ...both(8, 8.6, 21), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.4, ...M, ...MUNCH(0) }],
  [266, { ...BACK, ...hand('L', 8, -8.6, 21), ...hand('R', 9.6, 6.6, 24), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.5, ...M, mSit: 1, mBun: 1, mLid: 1, ...mHand('R', 2.4, 1.4, 1.8), ...mHand('L', 0.6, -2.8, 0.4), mPop: 0.9, mBrowUp: 1, mGaze: 0.9 }],
  [274, { ...BACK, ...hand('L', 8, -8.6, 21), ...hand('R', 9.6, 6.6, 22), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.5, ...M, mSit: 1, mBun: 1, mLid: 1, ...mHand('R', 2.0, 1.8, 1.4), ...mHand('L', 0.6, -2.8, 0.4), mPop: 1, mBrowUp: 1, mGaze: 0.9 }],
  [282, { ...GONE, ...M, mJump: 0.4, mBun: 1, mLid: 1, ...mHand('R', 1.6, 2.2, 3), ...mHand('L', 1, -2.6, 2.4), mPop: 0.8, mBrowUp: 1, mGaze: 0.4 }],
  // вылетает из двери и тормозит у стекла
  [286, { ...DASH, sqx: -0.3, sqz: -0.17, ...M, mJump: 1, mBun: 1, mLid: 0, ...mHand('R', 1.6, 2.2, 3), ...mHand('L', 1.6, -2.6, 3.4), mPop: 0.9, mMouth: 0.8 }],
  [292, { ...DASH, ...MR, mBun: 1, ...mHand('R', 1.2, 2, 2.6), mMouth: 0.8 }],
  [312, { ...DASH, ...M, ...PEEP }],
  [320, { ...DASH, pitch: -0.18, ...both(6, 9.5, 19), ...M, ...PEEP }],
  [326, { ...SEEK, sqz: -0.08, gaze: 0, ...M, ...PEEP }],
  [334, { ...SEEK, gaze: 0.5, lookX: 0.8, ...M, ...PEEP, mGaze: -0.4 }],
  [340, { ...SEEK, gaze: 0.5, lookX: 0.8, blink: 1, ...M, ...PEEP }],
  [348, { ...SEEK, gaze: -0.5, lookX: -0.8, ...MR, mRun: 0.5, ...PEEP }],
  [356, { ...SEEK, gaze: 0, browIn: 0.3, browSad: 0.6, ...M, mJump: -0.5, ...PEEP }],
  [362, { ...SEEK, gaze: 0, browSad: 0.6, mOn: 0.3, ...PEEP, mSmile: 1 }],
  [367, { ...BACK, ...both(6, 8.6, 14), sqz: -0.07, pop: 0.7, browUp: 1, lookY: 0.9, mOn: 1, mBun: 1, ...mHand('R', 3.2, 0.8, 0.6), ...mHand('L', 1.0, -3.2, -0.8), mSmile: 1 }],
  // мир: булочка сама падает ему в рот
  [372, { ...BACK, ...both(5, 8.8, 13), mouth: 0.9, browUp: 0.8, lookY: 0.8, mOn: 1, mBun: 0, ...mHand('R', 3.6, 0.4, -0.4), ...mHand('L', 1.0, -3.2, -0.8), mSmile: 1 }],
  [381, { ...BACK, ...both(6, 7, 13), mouth: 1, wide: 1, browUp: 0.6, mOn: 1, ...mBoth(1.6, 2, -0.6), mSmile: 1, mNod: 0.4 }],
  [385, { ...BACK, ...both(6.4, 6, 12), chew: 1, lid: 0.9, smile: 1, mOn: 1, ...mBoth(1.6, 2, -0.6), mSmile: 1, mNod: 0.3 }],
  [398, { ...BACK, ...both(6.4, 6, 12), chew: 1, lid: 0.8, smile: 1, mOn: 1, ...mBoth(2.0, 0.6, 1.4), mSquint: 0.6, mSmile: 1 }],
  [404, { ...BACK, ...JOG, chew: 1, lid: 0.3, smile: 1, mOn: 1, ...mBoth(1.0, 3.3, -1.0) }],
  [432, { ...BACK, ...JOG, smile: 1, mOn: 1, ...mBoth(1.0, 3.3, -1.0) }],
  [438, { ...REST, chew: 0, toMouth: 0.5, smile: 0.5 }],
  [444, { ...REST }],
];
const sadP = pathLanes([
  stay(0, 20, HOME, 0), run(22, 42, HOME, DOOR), stay(43, 48, DOOR, FACE.away), run(49, 56, DOOR, [-7, -45], true, -Math.PI / 2 - 1), run(57, 66, [-7, -45], [-7, -50], true, -Math.PI / 2 - 1), run(67, 74, [-7, -50], [-7, -72], true, -Math.PI / 2 - 1), run(75, 89, [-7, -72], [30, -80]),
  run(97, 137, [12, -262], [76, -274]), run(148, 180, [16, -412], [49, -420]), stay(181, 206, [49, -420], -1), run(208, 240, [49, -420], [100, -412]),
  stay(246, 281, SILL, Math.PI / 2 - 1), stay(284, 285, [-7, -72], Math.PI / 2 - 1), way(286, 318, [[-7, -72], [-7, -42], [-2, -14], [5, 20], GLASS]), stay(320, 396, GLASS, Math.PI / 2 - 1.05), way(402, 432, [GLASS, [20, 30], [12, 6], HOME]), stay(438, 444, HOME, 0),
]);
const hopTo = (a: number, b: number, p: P2, z0: number, q: P2, z1: number, h: number, yaw: number): Span => ({ a, b, at: (u) => ({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, z: z0 + (z1 - z0) * u + h * 4 * u * (1 - u), yaw }) });
const sadM = pathLanes([
  stay(0, 35, HOME, 0), hopTo(37, 47, [-6, -23], 27, ON_TB, TB.top, 7, FACE.left), stay(48, 88, ON_TB, FACE.right, TB.top), hopTo(90, 98, ON_TB, TB.top, [-18, -12], 0, 6, FACE.us), way(99, 124, [[-18, -12], [-18, 8], M_LEAP]), hopTo(126, 134, M_LEAP, 0, M_GLASS, 19, 5, FACE.us), stay(135, 178, M_GLASS, FACE.us, 19), hopTo(180, 187, M_GLASS, 19, [-14, 34], 0, 3, FACE.us), way(188, 204, [[-14, 34], [-18, 10], [-18, -12]]), hopTo(205, 213, [-18, -12], 0, ON_TB, TB.top, 8, FACE.away),
  stay(214, 230, ON_TB, FACE.right + 0.25, TB.top), stay(234, 284, ON_TB, FACE.us - 0.35, TB.top), hopTo(286, 293, ON_TB, TB.top, [-34, -13], 0, 7, FACE.left), run(294, 300, [-34, -13], HIDE), stay(302, 341, HIDE, FACE.us), way(342, 356, [HIDE, [-27, 6], [-16, 24], [-8, 32]]), hopTo(357, 367, [-8, 32], 0, GLASS, 30, 6, 0), stay(368, 444, HOME, 0),
] as Span[], true);
/** Склон за окном: на этой высоте ступни ложатся на гребень ближнего холма. */
const Z: Lane = [[0, 0], [90, 0], [92, -31.5], [140, -32.5], [146, -69.5], [240, -71.6], [244, -22], [246, -22], [254, 0], [274, 0], [281, -24], [283, 0], [444, 0]];

// ——— «дозор» ———
const K: JointPose = { ...F2, pitch: -0.05, gaze: 0.25, ...hand('R', 2.8, 9.8, 12.4), ...hand('L', 6.2, -5.4, 12.2), spoonFwd: -0.4, spoonOut: 0.45, mOn: 0, mStick: 1, mLid: 1, mStickFwd: 0.4, mBrowIn: 0.6, mSmirk: 0.5, ...mHand('R', 2.4, 1.8, 1.0), ...mHand('L', 2.2, -1.6, -0.4) }, MF: P2 = [21, 8];
const MARCH = (k: number, m = 1): JointPose => ({ ...K, visor: 1, gaze: 0, gait: 1, pitch: -0.1, browIn: 1, ...hand('R', 3.4, 9.4, 13.5 + k), mRun: 0.55 * m, mPitch: -0.18, mStickFwd: -0.2, mSmile: 1, mSquint: 0.4 });
const ATT: JointPose = { ...K, visor: 1, gaze: 0, pitch: -0.14, browIn: 1 }, OPEN: JointPose = { ...K, visor: 0, gaze: 0, lean: 1.4, pitch: 0.16, pop: 0.35, browIn: 0.7, mStickFwd: -0.7, ...mHand('L', 1.2, -3.0, 0.9) };
export const watch = { halt: 184, clang: 192, visor: 204, bump: 226, end: 324 };
const dozor: Track = [
  [0, { ...K }], [6, { ...K, visor: 1, gaze: 0, pitch: -0.14 }], [12, { ...K, visor: 1, gaze: 0, pitch: -0.14, crouch: 0.6 }], ...Array.from({ length: 21 }, (_, i): [number, JointPose] => [16 + i * 8, MARCH(i % 2 ? 1.6 : 0, i < 2 ? 0.4 : 1)]),
  // стой! щёлк — забрало вверх, рассматривает нас
  [184, { ...ATT, crouch: 1.4, sqz: -0.06, mRun: 0.55, mSmile: 1 }], [190, { ...ATT, ...hand('R', 6.4, 1.6, 15.4), spoonFwd: 0.1, spoonOut: 0, mRun: 0.55, mSmile: 1 }], [193, { ...ATT, ...hand('R', 6.8, 0.2, 13.6), spoonFwd: 0.1, spoonOut: 0, mRun: 0.55, mSmile: 1 }], [200, { ...ATT, ...hand('R', 4, 6, 21), spoonDown: 0.5, mRun: 0.55, mSmile: 1 }],
  [205, { ...OPEN, ...hand('R', 3.4, 7.6, 21), spoonDown: 0.5, mRun: 0.55, mGaze: 0.7, mSmile: 1 }], [212, { ...OPEN, gaze: -0.3, lookX: -0.6, mRun: 0.55, mGaze: 0.8, mSmile: 1 }], [220, { ...OPEN, gaze: 0.3, lookX: 0.6, lid: 0.3, mRun: 0.55, mGaze: 0.8, mSmile: 1 }],
  // обезьянка засмотрелась и врезалась в спину
  [226, { ...OPEN, pitch: 0.34, lean: 2.4, pop: 0.9, browIn: 0, browUp: 1, mouth: 0.6, ...both(6, 10, 15), helmetSlide: 0.4, mRun: 0, mPop: 0.9, mMouth: 0.8, mPitch: -0.3, mJump: 1 }], [232, { ...OPEN, pitch: 0.2, lean: 1.6, helmetSlide: 0.85, mouth: 0.3, ...both(5, 9.6, 14), mSit: 1, mDizzy: 1, mPitch: -0.3 }],
  [240, { ...OPEN, pitch: 0.05, lean: 0.4, helmetSlide: 0.8, ...hand('R', 3, 5.2, 21.5), spoonDown: 0.6, mSit: 1, mDizzy: 1, mPitch: -0.2 }], [246, { ...OPEN, pitch: 0, lean: 0, helmetSlide: 0, ...hand('R', 2.6, 8.8, 21), spoonDown: 0.6, gaze: 0.7, lookX: 0.8, mSit: 1, mDizzy: 0, mShut: 0.3 }],
  [252, { ...K, mStickFwd: -0.7, ...mHand('L', 1.2, -3.0, 0.9), gaze: 0.75, lookX: 0.8, browIn: 1, mPitch: -0.2, mPop: 0.4, mSmile: 1 }], [260, { ...K, mStickFwd: -0.7, ...mHand('L', 1.2, -3.0, 0.9), gaze: 0.75, lookX: 0.8, browIn: 1, lid: 0.35, mPitch: -0.24, mBrowIn: 1, mSmile: 0, mSmirk: 0 }], [266, { ...K, mStickFwd: -0.7, gaze: 0, visor: 1 }], [272, MARCH(0)], [280, MARCH(1.6)], [288, MARCH(0)], [296, MARCH(1.6)], [306, { ...ATT }], [316, { ...K, visor: 1 }], [324, { ...K }],
];
const POST: P2 = [2, 43], ROUTE: P2[] = [[0, 0], [16, -16], [6, -34], [-6, -30], [-7, -8], [-16, 14], [-11, 32], POST];
const dozorP = pathLanes([stay(0, 12, HOME, 0), way(14, 180, ROUTE), stay(184, 266, POST, Math.PI / 2 - 1), way(270, 304, [POST, [16, 34], [12, 10], HOME]), stay(312, 324, HOME, 0)] as Span[]);
const dozorM = pathLanes([stay(0, 14, MF, FACE.left), way(20, 224, [MF, [20, -12], [8, -34], [-6, -31], [-7, -8], [-16, 14], [-14, 24], [-6, 30]]), hopTo(226, 231, [-6, 30], 0, [-17, 30], 0, 4, FACE.us), stay(232, 268, [-17, 30], FACE.usRight), way(286, 317, [[-17, 30], [4, 29], [18, 20], MF]), stay(319, 324, MF, FACE.left)] as Span[], true);

SWITCHES.add('Zw'); Object.assign(tracks, { сад: sad, 'дозор-f2': dozor }); Object.assign(lanes, { сад: { ...sadP, ...sadM, Z }, 'дозор-f2': { ...dozorP, ...dozorM } }); clips.сад = { seconds: garden.end / 24 }; clips['дозор-f2'] = { seconds: watch.end / 24 };
