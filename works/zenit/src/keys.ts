// Книга поз: дорожки с ключами по кадрам. Поведение то же, что в старой мастерской, поэтому трюки переехали один в один.
import type { JointPose } from '../engine/old';
export type Lane = [number, number][];
export type Track = [number, JointPose][];
const smooth = (x: number) => x * x * (3 - 2 * x);
interface Spec { tracks: Record<string, Track>; lanes?: Record<string, Record<string, Lane>>; switches?: ReadonlySet<string>; linear?: ReadonlySet<string> }
export function keyframer({ tracks, lanes = {}, switches = new Set(), linear = new Set() }: Spec) {
  const value = (name: string, K: Lane, f: number): number => {
    if (f <= K[0][0]) return K[0][1]; const i = K.findIndex(([t]) => t >= f); if (i < 0) return K[K.length - 1][1];
    const [a, va] = K[i - 1], [b, vb] = K[i]; if (switches.has(name)) return f >= b ? vb : va; const u = (f - a) / (b - a); return va + (vb - va) * (linear.has(name) ? u : smooth(u));
  };
  return (clip: string, t: number): JointPose => {
    const K = tracks[clip]; if (!K) throw Error('нет сцены ' + clip); const f = t * 24, i = K.findIndex(([q]) => q >= f); let p: JointPose = {};
    if (i <= 0) p = { ...K[i === 0 ? 0 : K.length - 1][1] };
    else { const [a, A] = K[i - 1], [b, B] = K[i], u = smooth((f - a) / (b - a)); for (const n of new Set([...Object.keys(A), ...Object.keys(B)])) { const x = A[n] ?? 0, y = B[n] ?? 0; p[n] = switches.has(n) ? (f >= b ? y : x) : x * (1 - u) + y * u; } }
    for (const [n, l] of Object.entries(lanes[clip] ?? {})) p[n] = value(n, l, f); return p;
  };
}

/** Сальто: дорожки поворота, высоты и приседа по правилам старой мастерской. */
export interface SomersaultSpec {
  /** Frame of the launch (feet leave the floor). */
  at: number;
  /** Airborne frames. 10–14 reads as a snap flip at 24 fps. */
  air: number;
  /** -1 = backwards (head first back), +1 = forwards. */
  dir?: -1 | 1;
  /** Whole turns. Default 1. */
  turns?: number;
  /** Apex height in the pet's jump units. */
  height: number;
  /** Crouch depth before and after. */
  crouch: number;
  /** Pitch at rest, kept exactly at both ends. Default 0. */
  rest?: number;
}
export function somersault({ at, air, dir = -1, turns = 1, height, crouch, rest = 0 }: SomersaultSpec): Record<string, Lane> {
  const land = at + air;
  const spin = dir * turns * Math.PI * 2;
  const arc: Lane = [];
  for (let k = 0; k <= 4; k++) {
    const u = k / 4;
    arc.push([at + air * u, height * 4 * u * (1 - u)]);
  }
  return {
    // the turn starts a frame after the launch and is complete a frame before the landing
    pitch: [
      [at, rest],
      [at + 1, rest],
      [land - 1, rest + spin],
      [land + 9, rest + spin],
    ],
    jump: [[at - 4, 0], ...arc, [land + 9, 0]],
    crouch: [
      [at - 4, 0],
      [at - 1, crouch],
      [at + 1, 0],
      [land, 0],
      [land + 2, crouch * 0.8],
      [land + 8, 0],
    ],
  };
}
