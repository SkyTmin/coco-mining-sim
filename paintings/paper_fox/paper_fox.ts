import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './paper_fox-clips';
import { paperFoxFrame } from './paper_fox-skin';
import { foxProps } from './paper_fox-world';

const card = readCreatureCard('paper_fox');
const paperFox: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: paperFoxFrame(),
  props: foxProps,
  reelGroups: [['hatch'], ['idle'], ['walk'], ['turn'], ['look'], ['fidget_a'], ['fidget_b'], ['happy'], ['tired'],
    ['sleep_in', 'sleep', 'wake_startled'], ['sleep_out'], ['transform', 'idle-f2'], ['happy-f2'], ['look-f2'],
    ['fidget_b-f2'], ['walk-f2'], ['turn-f2'], ['trick-f2'], ['trick_b-f2'], ['revert'], ['trick'], ['trick_b'], ['peek'], ['show']],
  titles: {
    hatch: 'Оживлённый лист',
    walk: 'Шаг',
    turn: 'Разворот листом',
    look: 'Ухо-закладка',
    fidget_a: 'Складочка',
    fidget_b: 'Сквозняк',
    happy: 'Веер',
    tired: 'Устал',
    sleep_in: 'Сворачивается',
    sleep: 'Спит, журавлики на спине',
    sleep_out: 'Потягивается гармошкой',
    wake_startled: 'Треск свечи',
    transform: 'Глоток огня',
    'idle-f2': 'Бумажный фонарь',
    'happy-f2': 'Павлиний веер',
    'look-f2': 'Ухо-закладка (фонарь)',
    'fidget_b-f2': 'Сквозняк (фонарь)',
    'walk-f2': 'Шаг фонаря',
    'turn-f2': 'Разворот фонаря',
    revert: 'Отдаёт огонь свече',
    trick: 'Журавлик',
    trick_b: 'Чернильные следы',
    'trick-f2': 'Тысяча журавлей',
    'trick_b-f2': 'Энсо',
    peek: 'Нос к стеклу',
    show: 'Бумажный самолётик',
  },
};
export default paperFox;
