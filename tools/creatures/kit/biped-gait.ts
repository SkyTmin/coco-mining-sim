// The biped walk, shape only: when the foot stands, rolls, lifts and hangs, when the hips are low and high, and which
// side the weight is on. A skin scales these curves to its own sizes. Found on Kairos [owner 29.11: «ходит нелепо…
// с ходьбой самые большие проблемы, особенно у двуногих»] and measured by `ws gait`:
//   - the hips are lowest just after a foot lands (the «down» pose) and highest as the free foot passes («passing»);
//   - at the end of the stance the heel rises (push-off from the toes); in the air the foot hangs toes-down and
//     travels forward, it does not kick up behind;
//   - the body shifts and rolls over the standing foot, the head stays level against the roll.
// The older shared step (`strideFoot` in motion.ts, `support.roll` in bodies/armed-biped.ts) stays as it is: accepted
// paintings use it and keep their walk [owner 29.11: old paintings stay as they are]. New bipeds use this one.
import { TAU } from './f11-mobkit';

const wrap = (x: number) => ((x % 1) + 1) % 1;
export const smoothstep = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export interface BipedFoot {
  /** Along the walk, in stride units × stride: + ahead of the hips. */
  forward: number;
  /** 0 on the ground … 1 at the top of the swing. */
  lift: number;
  planted: boolean;
  /** Heel rise of the push-off: 0 flat … 1 on the toes; it rises at the end of the stance and settles early in the swing. */
  push: number;
  /** 0 … 1 through the swing: the foot hangs toes-down under the ankle. */
  hang: number;
}

/** One foot. `offset` 0 for the left foot, 0.5 for the right. Phase 0: the foot lands in front. */
export function bipedFoot(phase: number, offset: number, stride: number): BipedFoot {
  const w = wrap(phase + offset);
  if (w < 0.5)
    return { forward: stride * (0.25 - w), lift: 0, planted: true, push: smoothstep((w / 0.5 - 0.55) / 0.45), hang: 0 };
  const u = 2 * (w - 0.5);
  return {
    // cubic swing with the same rearward velocity at toe-off and touchdown (as strideFoot)
    forward: stride * (-0.25 - 0.5 * u + 3 * u * u - 2 * u * u * u),
    lift: Math.sin(Math.PI * u) ** 2,
    planted: false,
    push: 1 - smoothstep(u / 0.3),
    hang: Math.sin(Math.PI * Math.min(1, u / 0.85)),
  };
}

/** Hips: −1 lowest (just after each landing) … +1 highest (passing), twice a cycle. Scale it by the bob height;
 * add a little constant ride so the standing leg is nearly straight instead of walking in a crouch. */
export const bipedBob = (phase: number) => -Math.cos(TAU * (2 * phase - 0.07));

/** The side the weight is on: −1 over the left foot … +1 over the right, once a cycle. Multiply by a shift and a roll
 * along the body's side axis (s < 0 is the left in this rig); roll the head by minus the body roll. */
export const bipedWeight = (phase: number) => -Math.sin(TAU * phase);
