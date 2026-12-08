// Трюки Фальца у предметов стола (наполняется ниже по ходу работы).
import type { Animation } from '../../tools/creatures/types';
import type { FFrame } from './paper_fox-poses';

export const trickClips: Record<string, Animation> = {};
export function trickFrame(_name: string, _f: number): FFrame | null {
  return null;
}
