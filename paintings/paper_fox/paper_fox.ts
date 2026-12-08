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
  reelGroups: [['idle'], ['look'], ['fidget_a'], ['fidget_b'], ['happy'], ['tired'], ['sleep_in', 'sleep', 'wake_startled'], ['sleep_out']],
  titles: {
    hatch: 'Оживлённый лист',
    look: 'Ухо-закладка',
    fidget_a: 'Складочка',
    fidget_b: 'Сквозняк',
    happy: 'Веер',
    tired: 'Устал',
    sleep_in: 'Сворачивается',
    sleep_out: 'Потягивается гармошкой',
    wake_startled: 'Треск свечи',
    'idle-f2': 'Бумажный фонарь',
    'happy-f2': 'Павлиний веер',
  },
};
export default paperFox;
