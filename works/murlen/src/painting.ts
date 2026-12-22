import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Murlen } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
// Мыши сидят в яме перед сценой, ниже досок: это место в зале, а не проход.
const joined: [string, string][] = [
  ...[0, 1, 2, 3, 4, 5, 6].map((i): [string, string] => ['мышь' + i, 'земля']),
  ['тело', 'хвост'], ['тело', 'голова'], ['тело', 'бант'], ['голова', 'бант'], ['голова', 'цилиндр'], ['голова', 'монокль'],
  ...two((s) => [['тело', 'нога' + s], ['тело', 'плечо' + s], ['плечо' + s, 'рука' + s], ['рука' + s, 'лапа' + s], ['голова', 'ухо' + s], ['цилиндр', 'ухо' + s], ['палочка', 'лапа' + s], ['голова', 'плечо' + s], ['бант', 'плечо' + s]]),
];
export default { title: 'Мурлен', create: (seed: number) => new Murlen(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
