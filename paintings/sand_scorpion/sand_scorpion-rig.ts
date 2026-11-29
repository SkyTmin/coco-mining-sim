import { arachnidFrame } from '../../tools/creatures/bodies/arachnid';
import type { CreatureCard } from '../../tools/creatures/bodies/card-data';
import type { MotionPlan } from '../../tools/creatures/types';
import type { JointPose } from '../../tools/creatures/technique';
import { drawAnkhar } from './sand_scorpion-skin';

export function scorpionFrame(
  card: CreatureCard,
  route: MotionPlan,
  gesture?: (anim: string, t: number) => JointPose,
) {
  return arachnidFrame(card, route, { draw: drawAnkhar, pose: gesture });
}
