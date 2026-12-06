// «Гравис, повелитель тяжести», облик «Золотой рассвет»: та же картина, другая палитра (ledge_sunset.ts → PALETTES.dawn,
// gravis-figure.ts → COLORS.dawn). Галерея показывает её как облик основной картины (gravis.gallery.json → variants).
import base from '../gravis/gravis';
import { usePalette } from '../gravis/ledge_sunset';
import { useColors } from '../gravis/gravis-figure';
import type { Creature } from '../../tools/creatures/types';

usePalette('dawn');
useColors('dawn');
const variant: Creature = { ...base, id: 'gravis_dawn' };
export default variant;
