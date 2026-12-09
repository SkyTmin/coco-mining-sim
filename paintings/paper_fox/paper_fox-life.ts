// Жизнь Фальца импровизирует (tools/creatures/viewer/improv.mjs, данные — paper_fox.behavior.json). План движения
// нужен инструменту только как система координат: длина шага (точки поля за круг шага) и курс покоя.
import type { MotionPlan } from '../../tools/creatures/types';
import { HOME } from './desk_night';

const plan: MotionPlan = {
  stride: 34.3,
  yaw: Math.PI / 4,
  story: true,
  beats: [{ seconds: 12, at: [HOME[0] / 256, HOME[1] / 208], anim: 'idle' }],
};
export default plan;
