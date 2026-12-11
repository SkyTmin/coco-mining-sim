// «ТЕХНИКИ» — отклик мира на действия героя: контакт удара в два слоя (след на песке и вспышка
// в воде), кавитационный пузырь, осколки, муть песка, крошки, полёт брошенного, рапид.
// ЗАГОТОВКА сводящего — роль «Техники» переписывает файл целиком (docs/brief-fx.md).

import type { Px } from './engine/px';
import type { Scene } from './engine/state';
import { toScreen } from './engine/state';

export function paintFloor(px: Px, S: Scene): void {
  void px;
  void S;
}

export function paintAbove(px: Px, S: Scene): void {
  for (const e of S.events) {
    const age = S.wt - e.wt;
    if (e.type === 'hit' && age < 0.25) {
      const [x, y] = toScreen(e.x, e.y, e.z ?? 0);
      px.ellipse(x, y, 6 - age * 20, 4 - age * 12, [255, 255, 255, 200]);
    }
  }
}

export function paintLight(px: Px, S: Scene): void {
  void px;
  void S;
}
