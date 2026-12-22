import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Shmyg } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f), L = [0, 1, 2, 3];
// Овцы в башне и в куче — шерсть, она мнётся; на ките все сидят, утопая в одеяле.
const joined: [string, string][] = [
  // Земля уходит вниз, когда он летит; забор и фонарь уходят вместе с ней. Барашек на макушке утопает в шерсти.
  ['фонарь', 'земля'], ['забор', 'земля'], ['кит', 'земля'], ['голова', 'барашек0'], ['ухоП', 'барашек0'], ['ухоЛ', 'барашек0'],
  ...L.map((i): [string, string] => ['барашек' + i, 'земля']),
  ['тело', 'хвост'], ['хвост', 'месяц'], ['тело', 'голова'], ['тело', 'мешочек'],
  ...two((s) => [['тело', 'нога' + s], ['тело', 'плечо' + s], ['плечо' + s, 'рука' + s], ['рука' + s, 'лапа' + s], ['голова', 'ухо' + s], ['зонт', 'лапа' + s], ['голова', 'плечо' + s], ['мешочек', 'нога' + s]]),
  ...L.flatMap((i) => [...L.filter((j) => j > i).map((j): [string, string] => ['барашек' + i, 'барашек' + j]), ['барашек' + i, 'кит'] as [string, string]]),
  ...['ногаЛ', 'ногаП', 'хвост', 'тело'].map((s): [string, string] => [s, 'кит']),
];
export default { title: 'Шмыг', create: (seed: number) => new Shmyg(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
