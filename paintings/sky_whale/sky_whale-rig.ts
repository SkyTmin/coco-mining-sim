import { skySwimmerFrame } from '../../tools/creatures/bodies/sky-swimmer';
import type { CreatureCard } from '../../tools/creatures/bodies/card-data';
import type { JointPose } from '../../tools/creatures/technique';
import type { MotionPlan } from '../../tools/creatures/types';
import { drawAltan, beaconLight } from './sky_whale-skin';
export function whaleFrame(
  card: CreatureCard,
  route: MotionPlan,
  gesture?: (anim: string, t: number) => JointPose,
) {
  return skySwimmerFrame(card, route, { draw: drawAltan, pose: gesture, light: beaconLight });
}
