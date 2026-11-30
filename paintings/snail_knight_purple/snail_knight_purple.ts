// «Улитка в доспехах», облик «Пурпурный кодекс»: та же картина, другая палитра (vellum_page.ts → PALETTES.purple).
// Галерея показывает её как облик основной картины (snail_knight.gallery.json → variants), отдельной картиной не висит.
import base from '../snail_knight/snail_knight';
import { usePalette } from '../snail_knight/vellum_page';
import type { Creature } from '../../tools/creatures/types';

usePalette('purple');
const variant: Creature = { ...base, id: 'snail_knight_purple' };
export default variant;
