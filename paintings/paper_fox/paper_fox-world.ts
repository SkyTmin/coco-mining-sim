// Мир на фоне поля (не двигается с лисом): тёмная комната второго облика — свеча погашена, свет только от лиса
// и луны; треск воска в свече, когда лис вздрагивает во сне. Рисуется пером `backdrop` под героем.
import type { FxInput } from '../../tools/creatures/types';
import { Px } from '../../tools/creatures/rig/px';
import { paintDark, W, H } from './desk_night';
import { foxFrame } from './paper_fox-skin';
import { candleCrack } from './paper_fox-ambient';

const darkCache = new Map<number, ReturnType<Px['canvas']>>();
/** Тёмная комната; дым над фитилём — 24 фазы по кругу (одинаковые кадры атлас хранит один раз). */
function darkRoom(phase: number, smoke: number) {
  const key = phase * 10 + Math.round(smoke * 9);
  let c = darkCache.get(key);
  if (!c) {
    const p = new Px(W, H);
    paintDark(p, (phase / 24) * 3, smoke);
    c = p.canvas();
    darkCache.set(key, c);
  }
  return c;
}

export function foxProps(input: FxInput) {
  const f = Math.round(input.t * 24);
  let name = input.anim;
  if (!name || name === 'life' || name === 'showreel') return;
  let fr;
  try {
    fr = foxFrame(name, f);
  } catch {
    return;
  }
  const dark = fr.dark ?? 0;
  if (dark > 0.5) input.backdrop.img(darkRoom(f % 24, dark >= 1 ? 0.35 : 1), 0, 0);
  if (name.startsWith('l-')) name = name.slice(2);
  if (name === 'wake_startled') {
    const px = new Px(W, H);
    candleCrack(px, f);
    input.backdrop.img(px.canvas(), 0, 0);
  }
}
