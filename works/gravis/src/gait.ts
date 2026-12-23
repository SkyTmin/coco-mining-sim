// The four-legged walk, shape only: when each foot stands and swings, in the order real walking animals use
// (Hildebrand's gait diagram; measured by `ws gait` on four-legged paintings). One side lands hind, then fore, a quarter
// of the cycle later («lateral sequence»: horse, dog, cat, deer at a walk), the other side half a cycle after that:
//   hindL 0 → foreL 0.25 → hindR 0.5 → foreR 0.75.
// Each foot stands for `duty` of the cycle (0.75 by default: three feet carry most of the time, never fewer than two).
// The older shared steps (`step` in bodies/light-quadruped.ts, `strideFoot` in bodies/heavy-quadruped.ts) put the
// diagonal feet down together — a trot in a clip called walk; accepted paintings keep them [owner 29.11: old paintings
// stay as they are]. New four-legged bodies take their feet from here.
const smoothstep = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

const wrap = (x: number) => ((x % 1) + 1) % 1;

export type QuadLeg = 'hindL' | 'foreL' | 'hindR' | 'foreR';

/** When each foot lands, as a share of the cycle. `lag`: fore after hind on the same side (0.25 a walk; 0.5 a trot). */
export const quadOffsets = (lag = 0.25): Record<QuadLeg, number> => ({ hindL: 0, foreL: lag, hindR: 0.5, foreR: 0.5 + lag });

export interface QuadFoot {
  /** Along the walk × stride: + ahead of the hip. */
  forward: number;
  /** 0 on the ground … 1 at the top of the swing. */
  lift: number;
  planted: boolean;
  /** 0 … 1 through the swing, for folding the lower leg (hock or wrist) as it travels. */
  swing: number;
}

/** One foot at `phase` (0 … 1 over the cycle). It lands in front at its offset and moves back at an even speed while it
 * stands, so it stays still on the ground as the body passes over it. */
export function quadFoot(phase: number, leg: QuadLeg, stride: number, duty = 0.75, lag = 0.25): QuadFoot {
  const w = wrap(phase - quadOffsets(lag)[leg]);
  if (w < duty) return { forward: stride * (0.5 - w / duty), lift: 0, planted: true, swing: 0 };
  const u = (w - duty) / (1 - duty);
  // the foot first lifts, then travels, reaches its place by 80 % of the swing and comes straight down: travelling while
  // it is almost on the ground reads as a slide (ws gate foot-slide, 29.11)
  return { forward: stride * (-0.5 + smoothstep(Math.max(0, Math.min(1, (u - 0.12) / 0.68)))), lift: Math.sin(Math.PI * u) ** 2, planted: false, swing: u };
}

/** The body dips a little each time a forefoot lands (twice a cycle) and rolls toward the side with two feet down. */
export const quadBob = (phase: number, lag = 0.25) => -Math.cos(4 * Math.PI * (phase - lag - 0.05));
export const quadRoll = (phase: number) => -Math.sin(2 * Math.PI * (phase - 0.125));
