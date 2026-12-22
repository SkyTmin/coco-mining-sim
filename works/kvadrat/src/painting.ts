import type { Painting } from '../engine/frame';
import { Kvadrat } from './sim';
// кисть собрана из трёх частей, а «земли» у картины нет: холст висит
export default { title: 'Чёрный квадрат', create: (seed: number) => new Kvadrat(seed), joined: [['щетина', 'обойма'], ['обойма', 'ручка'], ...['щетина', 'обойма', 'ручка'].map((x): [string, string] => [x, 'земля'])] } satisfies Painting;
