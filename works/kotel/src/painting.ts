// Пустая сцена: серый шар на серой земле, чтобы видеть, что всё работает. Выбросить целиком и придумать своё.
import { groundAt, H, W } from '../engine/camera';
import type { Px } from '../engine/draw';
import type { Body, Life, Painting } from '../engine/frame';
import { basis, hex, type RGB, type V3 } from '../engine/math';
import { ell, part } from '../engine/shapes';

const GREY = ['#555555', '#777777', '#999999', '#bbbbbb'].map(hex), INK = hex('#222222');

class Empty implements Life {
  T = 0; now = 'пусто'; log = ['0.0 пусто']; shade: RGB = [0.7, 0.7, 0.7];
  tick(): void { this.T += 1 / 24; }
  bodies(): Body[] { return [{ ink: INK, prims: part('шар', [ell([0, 0, 24], basis(0), [24, 24, 24], GREY)]) }]; }
  marks(): Record<string, V3> { return { шар: [0, 0, 24] }; }
  back(px: Px): void {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.set(x, y, groundAt(x, y) ? [200, 200, 200] : [225, 225, 225]);
  }
}
export default { title: 'Без названия', create: () => new Empty(), joined: [] } satisfies Painting;
