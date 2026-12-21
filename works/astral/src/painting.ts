import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Astral } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
const joined: [string, string][] = [
  ['тело', 'нога'], ['тело', 'хвост'], ['тело', 'голова'], ['нога', 'хвост'], ['голова', 'камень'], ['голова', 'торквес'], ['тело', 'торквес'],
  ...two((s) => [['тело', 'плечо' + s], ['плечо' + s, 'рука' + s], ['рука' + s, 'лапа' + s], ['рука' + s, 'браслет' + s], ['плечо' + s, 'браслет' + s], ['лапа' + s, 'браслет' + s], ['голова', 'ухо' + s], ['камень', 'ухо' + s], ['плечо' + s, 'торквес'], ['голова', 'плечо' + s]]),
  // вода не твёрдая
  ...['тело', 'нога', 'хвост', 'менгир0', 'менгир1', 'менгир2', 'менгир3', 'менгир4', 'менгир5'].map((x): [string, string] => [x, 'земля']),
  // рыбу он ест
  ['рыба', 'голова'],
];
export default { title: 'Астрал', create: (seed: number) => new Astral(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
