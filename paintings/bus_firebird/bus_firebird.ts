import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './bus_firebird-poses';
import { firebirdFrame } from './bus_firebird-skin';

const card = readCreatureCard('bus_firebird');
const firebird: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: firebirdFrame({ animations: clips }),
  titles: {
    hatch: 'Мозаику выложили',
    look: 'Смотрит на дорогу',
    fidget_a: 'Чистит перо',
    fidget_b: 'Распускает хвост',
    happy: 'Взмах',
    tired: 'Жара',
    sleep_in: 'Голову под крыло',
    sleep_out: 'Проснулась',
    wake_startled: 'Сигналит машина',
    trick: 'Автобус',
  },
};
export default firebird;
