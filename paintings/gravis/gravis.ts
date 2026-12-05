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
  titles: {},
};
export default gravis;
