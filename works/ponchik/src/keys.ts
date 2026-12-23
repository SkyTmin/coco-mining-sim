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
