// «Шторм на сорок градусов», облик «Натриевый фонарь»: та же картина, другая палитра (night_laundromat.ts → PALETTES.sodium).
// Галерея показывает её как облик основной картины (forty_storm.gallery.json → variants), отдельной картиной не висит.
import base from '../forty_storm/forty_storm';
import { usePalette } from '../forty_storm/night_laundromat';
import type { Creature } from '../../tools/creatures/types';

usePalette('sodium');
const variant: Creature = { ...base, id: 'forty_storm_sodium' };
export default variant;
