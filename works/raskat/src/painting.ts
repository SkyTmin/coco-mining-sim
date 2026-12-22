import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Raskat } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
// Кому положено входить друг в друга. Наруч сидит на руке, кулак держит копьё, плечо растёт из груди — остальное ошибка.
const joined: [string, string][] = [['тело', 'голова'], ['тело', 'хвост'], ['барабан', 'барабан'], ['ногаЛ', 'ногаП'], ['копьё', 'земля'], ...two((s) => [['тело', 'нога' + s], ['тело', 'рука' + s], ['рука' + s, 'наруч' + s], ['рука' + s, 'кисть' + s], ['наруч' + s, 'кисть' + s], ['хвост', 'нога' + s]]), ['копьё', 'кистьП']];
export default { title: 'Раскат', create: (seed: number) => new Raskat(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
