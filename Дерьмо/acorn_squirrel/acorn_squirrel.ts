import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { squirrelEffects } from './acorn_squirrel-fx';
import { clips } from './acorn_squirrel-poses';
import { squirrelFrame } from './acorn_squirrel-skin';

const card = readCreatureCard('acorn_squirrel');
const squirrel: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  animations: clips,
  frame: squirrelFrame(card),
  effects: squirrelEffects,
  titles: {
    hatch: 'Спрыгивает с ветки',
    look: 'Прислушивается',
    fidget_a: 'Умывается',
    fidget_b: 'Цокает на кусты',
    happy: 'Прыжок с пируэтом',
    trick: 'Клад на зиму',
  },
};
export default squirrel;
