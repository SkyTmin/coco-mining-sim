// «Шторм на сорок градусов», облик «Девятый вал»: та же картина, другая палитра (night_laundromat.ts → PALETTES.ninthWave).
// Галерея показывает её как облик основной картины (forty_storm.gallery.json → variants), отдельной картиной не висит.
import base from '../forty_storm/forty_storm';
import { usePalette } from '../forty_storm/night_laundromat';
import type { Creature } from '../../tools/creatures/types';

usePalette('ninthWave');
const variant: Creature = { ...base, id: 'forty_storm_ninth' };
export default variant;
