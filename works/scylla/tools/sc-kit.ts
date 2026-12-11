// Набор для сценариев листов: шаги, расстановка героя, гости. Общий для всех ролей.

import { Brain, scripted, type Step } from '../src/engine/brain';
import { DOOR } from '../src/engine/state';
import type { ActName } from '../src/engine/acts';
import type { ActData } from '../src/engine/state';

export { scripted };

export const st = (name: ActName, data: ActData | ((b: Brain) => ActData) = {}, dur?: number): Step => ({
  name,
  plan: (S) => (typeof data === 'function' ? data(cur!) : { yaw0: S.hero.yaw, ...data }),
  dur: dur ? () => dur : undefined,
});
export let cur: Brain | null = null;

/** Герой на песке в точке, курс yaw. */
export function out(b: Brain, x: number, y: number, yaw: number) {
  cur = b;
  b.S.hero.x = x;
  b.S.hero.y = y;
  b.S.hero.yaw = yaw;
  b.S.hero.sink = 0;
  b.S.hero.base = 'out';
  b.endBase = 'out';
}
export function inDoor(b: Brain, yaw: number, base: 'door' | 'hid') {
  cur = b;
  b.S.hero.x = DOOR.x;
  b.S.hero.y = DOOR.y;
  b.S.hero.yaw = yaw;
  b.S.hero.base = base;
  b.endBase = base;
}

export interface Scenario {
  ru: string;
  secs: number;
  make: () => Brain;
  crop?: [number, number, number, number];
  cols?: number;
}

export const prey = (b: Brain, kind: 'snail' | 'crab' | 'clam', x: number, y: number, mode: 'stop' | 'filter' = 'stop') => b.spawn(kind, x, y, mode);

