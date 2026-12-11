// Сценарии роли «Мир» — правит только эта роль. Имена: world-…
// Пример: 'world-x': { ru: '…', secs: 6, make: () => scripted(11, (b) => out(b, 140, 190, 0), [st('idle')]) }

import type { Scenario } from './sc-kit';

export const WORLD_SC: Record<string, Scenario> = {};
