// «Гравис, повелитель тяжести», облик «Лунная ночь»: та же картина, другая палитра (ledge_sunset.ts → PALETTES.moon,
// gravis-figure.ts → COLORS.moon). Галерея показывает её как облик основной картины (gravis.gallery.json → variants).
import base from '../gravis/gravis';
import { usePalette } from '../gravis/ledge_sunset';
import { useColors } from '../gravis/gravis-figure';
import type { Creature } from '../../tools/creatures/types';

usePalette('moon');
useColors('moon');
const variant: Creature = { ...base, id: 'gravis_moon' };
export default variant;
