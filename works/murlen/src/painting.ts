import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Murlen } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
// Кому положено входить друг в друга: перчатка держит палочку и поля, цилиндр сидит на голове, плечо растёт из груди. Остальное ошибка.
const joined: [string, string][] = [['тело', 'голова'], ['тело', 'хвост'], ['голова', 'цилиндр'], ['ногаЛ', 'ногаП'], ...two((s) => [['тело', 'нога' + s], ['тело', 'рука' + s], ['рука' + s, 'кисть' + s], ['хвост', 'нога' + s], ['палочка', 'кисть' + s], ['цилиндр', 'кисть' + s]])];
export default { title: 'Мурлен', create: (seed: number) => new Murlen(seed), joined, loop: { sec: ROUND, n: 2, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
