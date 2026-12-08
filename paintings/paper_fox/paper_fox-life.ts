// Жизнь Фальца импровизирует (tools/creatures/viewer/improv.mjs, данные — paper_fox.behavior.json). План движения
// нужен инструменту только как система координат: длина шага (мир, за круг) и курс покоя.
import type { MotionPlan } from '../../tools/creatures/types';
import { FOX } from './fox-figure';
import { HOME } from './desk_night';
import { WALK } from './paper_fox-poses';

const plan: MotionPlan = {
  stride: WALK.stride * FOX,
  yaw: Math.PI / 4,
  story: true,
  beats: [{ seconds: 12, at: [HOME[0] / 256, HOME[1] / 208], anim: 'idle' }],
};
export default plan;
