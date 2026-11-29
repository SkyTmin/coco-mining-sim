import { readCreatureCard } from '../../tools/creatures/bodies/card-data';
import type { Creature } from '../../tools/creatures/types';
import { clips } from './kairos-poses';
import { kairosFigure } from './kairos-skin';
import { kairosEffects } from './kairos-fx';

const card = readCreatureCard('kairos');
const kairos: Creature = {
  id: card.id,
  rarity: card.rarity,
  theme: card.theme,
  portraitOrigin: [75, 138],
  animations: { ...clips },
  frame: kairosFigure,
  effects: kairosEffects,
  titles: {
    fidget_a: 'Щепотка времени',
    fidget_b: 'Протирает стекло',
    trick: 'Миг назад',
    look: 'Прислушивается к саду',
  },
};
export default kairos;
