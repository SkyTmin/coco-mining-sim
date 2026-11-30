import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './snail_knight-poses';
import { snailFrame } from './snail_knight-skin';

const card = readCreatureCard('snail_knight');
const snail: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: snailFrame({ animations: clips }),
  // Раковина катится колесом по краю страницы — поверх золотой рамки.
  overClips: ['trick_b'],
  titles: {
    hatch: 'Её рисуют',
    look: 'Смотрит на тебя',
    fidget_a: 'Объедает буквы',
    fidget_b: 'Прячет рожок',
    happy: 'Радуется',
    tired: 'Устала',
    sleep_in: 'Прячется спать',
    sleep_out: 'Проснулась',
    wake_startled: 'Вздрогнула',
    trick: 'Перо переписчика',
    trick_b: 'Колесом по рамке',
    phase: 'Посвящение в рыцари',
    'idle-f2': 'Рыцарь на страже',
    'happy-f2': 'Победа',
    'trick-f2': 'Заяц с топором',
    'trick_b-f2': 'Сама дописывает строку',
    show: 'Появление: её рисуют',
  },
};
export default snail;
