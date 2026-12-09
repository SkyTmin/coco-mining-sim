// Мир на фоне поля (не двигается с лисом): тёмная комната второго облика — свеча погашена, свет только от лиса
// и луны; треск воска в свече, когда лис вздрагивает во сне. Рисуется пером `backdrop` под героем.
import type { FxInput } from '../../tools/creatures/types';
import { Px } from '../../tools/creatures/rig/px';
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { paintDark, paintFlame, paintLitBare, W, H, WICK } from './desk_night';
import { clipOf, darkOf, frameIndex } from './paper_fox-skin';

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

/** Треск свечи: из фитиля вылетают три искры, пламя на миг вспыхивает. Кадры `from`…`from + 12`. */
export function candleCrack(px: Px, f: number, from = 2) {
  if (f < from || f > from + 12) return;
  const g = f - from;
  const k = 1 - g / 12;
  const [wx, wy] = WICK;
  const spark = hx('#fff2b0'),
    hot = hx('#ffb347');
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.6;
    const d = 2 + g * (1.2 + i * 0.3);
    const x = Math.round(wx + Math.cos(a) * d),
      y = Math.round(wy - 6 + Math.sin(a) * d + g ** 2 * 0.05);
    px.set(x, y, [...(i === 1 ? spark : hot).slice(0, 3), Math.round(255 * k)] as any);
  }
  if (g < 4)
    for (let dy = -14; dy < -4; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) > 3 - (dy + 14) * 0.15) continue;
        px.set(wx + dx, wy + dy, [255, 226, 150, Math.round(90 * k)] as any);
      }
}

export function foxProps(input: FxInput) {
  const name = input.anim;
  if (!name || name === 'life' || name === 'showreel') return;
  let clip;
  try {
    clip = clipOf(name);
  } catch {
    return;
  }
  const f = frameIndex(clip.meta, input.t);
  const dark = darkOf(name, input.t);
  const flame = Array.isArray(clip.meta.flame) ? clip.meta.flame[f] ?? 1 : 1;
  if (flame < 1) {
    // у свечи: лис втягивает пламя (оно тянется к нему и тает) или отдаёт его обратно (разгорается в темноте)
    const p = new Px(W, H);
    if (dark > 0.5) paintDark(p, (f / 24) % 3, 0.35);
    else paintLitBare(p, (f / 24) % 3);
    const pull = clip.meta.pull ? 1 - flame : 0;
    paintFlame(p, (f / 24) % 3, { k: flame, lean: 4 * pull, stretch: 1 + 0.9 * pull });
    input.backdrop.img(p.canvas(), 0, 0);
  } else if (dark > 0.5) input.backdrop.img(darkRoom(f % 24, dark >= 1 ? 0.35 : 1), 0, 0);
  if (clip.name === 'wake_startled') {
    const px = new Px(W, H);
    candleCrack(px, f);
    input.backdrop.img(px.canvas(), 0, 0);
  }
}
