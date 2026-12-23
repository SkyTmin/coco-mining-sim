import type { Px } from '../engine/draw';
import type { Life, Mode, Painting } from '../engine/frame';
import { Gravis } from './sim';
import { compose, scenery, type View } from './stage';
import { ROUND } from './world';
// Кому положено входить друг в друга: ноги растут из тела, шея из груди, отвес висит на ошейнике. Остальное ошибка.
const legs = ['ПЛ', 'ПП', 'ЗЛ', 'ЗП'].map((n) => 'нога' + n), joined: [string, string][] = [['тело', 'шея'], ['шея', 'голова'], ['тело', 'голова'], ['тело', 'хвост'], ['шея', 'отвес'], ...legs.map((l) => ['тело', l] as [string, string]), ['ногаЗЛ', 'хвост'], ['ногаЗП', 'хвост'], ['ногаПЛ', 'шея'], ['ногаПП', 'шея'], ['ногаПЛ', 'ногаПП'], ['ногаЗЛ', 'ногаЗП']];
export default { title: 'Гравис', create: (seed: number) => new Gravis(seed), joined, loop: { sec: ROUND, n: 2, paint: scenery }, compose: (s: Life, px: Px, m: Mode = 'full', p: Px[] = []) => compose(s as unknown as View, px, m, p) } satisfies Painting;
