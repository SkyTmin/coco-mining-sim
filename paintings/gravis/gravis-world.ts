// След мира под героем — то, что рисуется в слое героя до его тела: тень, вмятины лап, пыль, сдвинутая галька,
// круги на луже. Координаты: x, y — пиксели поля (слой сдвинут на раму B), всё живёт внутри клипа и к его концу
// исчезает (кроме того, что совпадает со сценой).
import { hx, mixc } from '../../tools/creatures/kit/f11-mobkit';
import type { RGBA } from '../../tools/creatures/rig/f15-rig';
import type { Px } from '../../tools/creatures/rig/px';
import { groundAt, paintPebble, palette } from './ledge_sunset';
import type { GFrame } from './gravis-poses';

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x: number, y: number) => BAYER[((y & 3) << 2) + (x & 3)] / 16;

/** Затемнить пиксель слоя полупрозрачным цветом (тень ложится на сцену под слоем). */
function shade(px: Px, x: number, y: number, c: RGBA, a: number) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= px.w || y >= px.h || a <= 0) return;
  const i = (y * px.w + x) * 4;
  if (px.data[i + 3] === 255) return;
  px.data[i] = c[0];
  px.data[i + 1] = c[1];
  px.data[i + 2] = c[2];
  px.data[i + 3] = Math.round(clamp(a) * 255);
}
/** Непрозрачный пиксель поля в слое. */
export function put(px: Px, x: number, y: number, c: RGBA) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= px.w || y >= px.h) return;
  px.set(x, y, c);
}

export function paintWorld(px: Px, fr: GFrame, B: number) {
  const P = palette();
  const dark = P.rock[0];
  // стёртое: место, откуда сдвинули гальку, закрашено чистым карнизом
  for (const [x, y, r] of fr.world?.erase ?? [])
    for (let yy = Math.floor(y - r - 1); yy <= y + r + 2; yy++)
      for (let xx = Math.floor(x - r - 1); xx <= x + r + 1; xx++) put(px, xx + B, yy + B, groundAt(xx, yy));
  // тень: мягкий овал, плотнее в середине, светлеет, когда герой в воздухе
  for (const s of fr.shadows ?? []) {
    const [cx, cy] = s.at;
    for (let y = Math.floor(cy - s.ry - 1); y <= cy + s.ry + 1; y++)
      for (let x = Math.floor(cx - s.rx - 1); x <= cx + s.rx + 1; x++) {
        const d = ((x - cx) / s.rx) ** 2 + ((y - cy) / s.ry) ** 2;
        if (d > 1) continue;
        const a = s.a * (d < 0.45 ? 1 : 0.62);
        if (dith(x, y) < 0.92) shade(px, x + B, y + B, dark, a);
      }
  }
  // вмятины лап: тёмная серповидная ямка и светлый валик песка вокруг
  for (const m of fr.world?.prints ?? []) {
    const [x, y] = m.at,
      a = m.a;
    if (a <= 0.02) continue;
    for (let dx = -2; dx <= 2; dx++) {
      shade(px, x + dx + B, y + B, P.rock[1], 0.55 * a);
      if (Math.abs(dx) < 2) shade(px, x + dx + B, y - 1 + B, P.rock[2], 0.4 * a);
    }
    shade(px, x - 3 + B, y + B, P.sand[2], 0.6 * a);
    shade(px, x + 3 + B, y + B, P.sand[2], 0.6 * a);
    shade(px, x + B, y + 1 + B, P.sand[2], 0.5 * a);
  }
  // пыль: светлые пылинки, поднимаются и тают
  for (const d of fr.world?.dust ?? []) {
    const c = mixc(P.sand[2], P.dust, d.light ?? 0.3);
    shade(px, d.at[0] + B, d.at[1] + B, c, d.a);
  }
  // сдвинутая галька — нарисована на новом месте как часть мира, тем же пером, что и сцена; тень — отдельно
  for (const [x, y, r] of fr.world?.stones ?? []) paintPebble((xx, yy, c) => put(px, xx + B, yy + B, c), x, y, r, P, false);
  // круги по луже
  for (const w of fr.world?.ripples ?? []) {
    const [cx, cy] = w.at;
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      const x = cx + Math.cos(a) * w.r,
        y = cy + Math.sin(a) * w.r * 0.32;
      shade(px, x + B, y + B, hx('#f6d6b0'), w.a * (0.5 + 0.5 * Math.sin(a * 3)));
    }
  }
}
