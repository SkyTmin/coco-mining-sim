// «Тень больше хозяина», облик «Ваянг»: та же картина, другая палитра (candle_wall.ts → PALETTES.wayang).
// Галерея показывает её как облик основной картины (big_shadow.gallery.json → variants), отдельной картиной не висит.
import base from '../big_shadow/big_shadow';
import { usePalette } from '../big_shadow/candle_wall';
import type { Creature } from '../../tools/creatures/types';

usePalette('wayang');
const variant: Creature = { ...base, id: 'big_shadow_wayang' };
export default variant;
