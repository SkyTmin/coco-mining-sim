import type { Painting } from '../engine/frame';
import { Kvadrat } from './sim';
export default { title: 'Чёрный Квадратыч', create: (seed: number) => new Kvadrat(seed), joined: [] } satisfies Painting;
