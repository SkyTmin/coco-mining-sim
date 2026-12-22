import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Shmyg } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
// Кому положено входить друг в друга: лапа держит рукоять, мешочек висит на бедре, плечо растёт из груди. Остальное ошибка.
const joined: [string, string][] = [['тело', 'голова'], ['тело', 'хвост'], ['тело', 'мешочек'], ['зонт', 'рукоять'], ['ногаЛ', 'ногаП'], ...two((s) => [['тело', 'нога' + s], ['тело', 'рука' + s], ['рука' + s, 'кисть' + s], ['хвост', 'нога' + s], ['рукоять', 'кисть' + s], ['мешочек', 'нога' + s]])];
export default { title: 'Шмыг', create: (seed: number) => new Shmyg(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
