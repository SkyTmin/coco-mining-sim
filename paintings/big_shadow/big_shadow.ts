import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './big_shadow-poses';
import { shadowFrame } from './big_shadow-skin';

const card = readCreatureCard('big_shadow');
const shadow: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: shadowFrame({ animations: clips }),
  titles: {
    hatch: 'Свечу зажгли',
    look: 'Косится на птичку',
    fidget_a: 'Зевает',
    fidget_b: 'Расправляет крыло',
    happy: 'Рык',
    tired: 'Свеча коптит',
    sleep_in: 'Свеча оплывает',
    sleep_out: 'Проснулся',
    wake_startled: 'Сквозняк',
    trick: 'Задуть свечу',
  },
};
export default shadow;
