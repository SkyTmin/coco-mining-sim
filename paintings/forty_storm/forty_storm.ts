import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './forty_storm-poses';
import { washerFrame } from './forty_storm-skin';

const card = readCreatureCard('forty_storm');
const washer: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: washerFrame(card),
  titles: {
    hatch: 'Набирает воду',
    look: 'Фонарь шарит по стеклу',
    fidget_a: 'Мимо проплывает носок',
    fidget_b: 'Тонет монетка',
    happy: 'Волна бьёт в стекло',
    tired: 'Барабан притих',
    sleep_in: 'Стирка закончилась',
    sleep_out: 'Новая стирка',
    wake_startled: 'Щёлкнул замок',
    trick: 'Отжим: шторм в барабане',
  },
};
export default washer;
