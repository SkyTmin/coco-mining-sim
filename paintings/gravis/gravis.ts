import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './gravis-poses';
import { gravisFrame } from './gravis-skin';

const card = readCreatureCard('gravis');
const gravis: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: gravisFrame({ animations: clips }),
  titles: {
    hatch: 'Из метеорита',
    look: 'Медленное моргание',
    fidget_a: 'Мотылёк на носу',
    fidget_b: 'Не встану',
    happy: 'Кувырок',
    tired: 'Устал',
    sleep_in: 'Сворачивается калачиком',
    sleep_out: 'Потягивается',
    wake_startled: 'Вздрогнул',
    trick: 'Невесомость, но кот',
    trick_b: 'Спихнуть со скалы',
    phase: 'Стал серьёзным',
    'idle-f2': 'Повелитель тяжести',
    'happy-f2': 'Бог, но кот',
    'trick-f2': 'Колодец',
    'trick_b-f2': 'Метеор',
    show: 'Появление: спускается с неба',
    peek: 'Нос к стеклу',
    prepare_walk: 'Готовится шагнуть',
  },
};
export default gravis;
