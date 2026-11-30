// «Жар-птица на остановке», облик «Красный модерн»: та же картина, другая палитра (smalt_stop.ts → PALETTES.redModern).
// Галерея показывает её как облик основной картины (bus_firebird.gallery.json → variants), отдельной картиной не висит.
import base from '../bus_firebird/bus_firebird';
import { usePalette } from '../bus_firebird/smalt_stop';
import type { Creature } from '../../tools/creatures/types';

usePalette('redModern');
const variant: Creature = { ...base, id: 'bus_firebird_red' };
export default variant;
