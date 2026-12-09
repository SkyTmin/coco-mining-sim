// Все клипы Фальца — из списка, который пишет кукла (frames/clips.json), и их зеркала `l-` (лис смотрит влево).
import type { Animation } from '../../tools/creatures/types';
import { META } from './paper_fox-skin';

const base: Record<string, Animation> = {};
for (const [name, m] of Object.entries(META)) base[name] = { seconds: m.frames / 24, ...(m.loop ? { loop: true } : {}) };

export const clips: Record<string, Animation> = {
  ...base,
  ...Object.fromEntries(Object.entries(base).map(([k, v]) => ['l-' + k, { ...v }])),
};
