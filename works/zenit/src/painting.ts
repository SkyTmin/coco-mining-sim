import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Zenit } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
const two = (f: (s: string) => [string, string][]): [string, string][] => ['Л', 'П'].flatMap(f);
// Кому положено входить друг в друга: лапа растёт из тела, шея из груди, крыло из спины; сложенные крылья лежат на спине одно на другом. Остальное — ошибка.
const joined: [string, string][] = [['тело', 'шея'], ['тело', 'хвост'], ['шея', 'голова'], ['шея', 'хвост'], ['крылоЛ', 'крылоП'], ...two((s) => [['тело', 'нога' + s], ['хвост', 'нога' + s], ['тело', 'рука' + s], ['рука' + s, 'кисть' + s], ['нога' + s, 'стопа' + s], ['тело', 'крыло' + s], ['шея', 'рука' + s]])];
export default { title: 'Зенит', create: (seed: number) => new Zenit(seed), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
