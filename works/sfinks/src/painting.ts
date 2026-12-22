import type { Painting } from '../engine/frame';
import { Sphinx } from './sim';
export default { title: 'Сфинкс Носокрад', create: (seed: number) => new Sphinx(seed), joined: [] } satisfies Painting;
