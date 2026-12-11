// Сценарии роли «Тело» — правит только эта роль. Имена: body-…
// Пример: 'body-x': { ru: '…', secs: 6, make: () => scripted(11, (b) => out(b, 140, 190, 0), [st('idle')]) }

import type { Scenario } from './sc-kit';

export const BODY_SC: Record<string, Scenario> = {};
