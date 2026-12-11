// Сценарии роли «Техники» — правит только эта роль. Имена: fx-…
// Пример: 'fx-x': { ru: '…', secs: 6, make: () => scripted(11, (b) => out(b, 140, 190, 0), [st('idle')]) }

import type { Scenario } from './sc-kit';

export const FX_SC: Record<string, Scenario> = {};
