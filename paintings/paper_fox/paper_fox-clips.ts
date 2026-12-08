// Все клипы Фальца: ходьба на 16 курсов в обоих обликах, бытовые и покой второго облика для курсов 2 и 6 (`l-` —
// зеркало), трюки у предметов.
import type { Animation } from '../../tools/creatures/types';
import { HEADINGS, WALK } from './paper_fox-poses';
import { ambientClips } from './paper_fox-ambient';
import { form2Clips } from './paper_fox-form2';
import { trickClips } from './paper_fox-tricks';

const walks: Record<string, Animation> = {};
for (let h = 0; h < HEADINGS; h++) {
  walks['walk_h' + h] = { seconds: WALK.frames / 24 };
  walks['walkf2_h' + h] = { seconds: WALK.frames / 24 };
}
const mirrored = (set: Record<string, Animation>) => Object.fromEntries(Object.entries(set).map(([k, v]) => ['l-' + k, { ...v }]));

export const clips: Record<string, Animation> = {
  ...ambientClips,
  ...mirrored(ambientClips),
  ...form2Clips,
  ...mirrored(form2Clips),
  ...walks,
  ...trickClips,
};
