// «ТЕХНИКИ» — отклик мира на действия героя: контакт удара в два слоя (след на песке и свет в
// воде), кавитационный пузырь и его схлопывание (вспышка и ударная волна-линза), осколки,
// муть песка, крошки, струя песка из норы, вышибленная затворка, следы ног и борозда хвоста,
// которые остаются на песке и медленно заглаживаются. Каждый пиксель — от события мозга
// (S.events) или точки тела (S.pts); время отклика — время мира S.wt (в рапиде ×0,05).
//
//   paintFloor — слой 2: следы на песке (память роли, fx/floor.ts)
//   paintAbove — слой 4: в воде поверх героя (fx/strike.ts — удар, fx/water.ts — остальное)
//   paintLight — слой 7: вспышка схлопывания, планктон от толчка воды, тряска кадра

import type { Px } from './engine/px';
import type { Scene } from './engine/state';
import { floorLayer } from './fx/floor';
import { lightLayer } from './fx/light';
import { M, sync } from './fx/memo';
import { strikeAbove, strikeLight } from './fx/strike';
import { slowAbove } from './fx/slow';
import { schedule, waterAbove } from './fx/water';

export function paintFloor(px: Px, S: Scene): void {
  sync(S);
  for (const r of M.fresh) schedule(S, r);
  floorLayer(px, S);
}

export function paintAbove(px: Px, S: Scene): void {
  waterAbove(px, S);
  slowAbove(px, S);
  strikeAbove(px, S);
}

export function paintLight(px: Px, S: Scene): void {
  strikeLight(px, S);
  lightLayer(px, S);
}
