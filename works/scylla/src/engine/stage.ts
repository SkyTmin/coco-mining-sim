// Сборка кадра. Порядок слоёв — договор трёх ролей:
//   1. Мир: фон (вода, дальний риф, песок, тёмное нутро норы)       world.paintBack
//   2. Техники: следы на песке (вмятины, борозды, осыпь)              fx.paintFloor
//   3. Предметы Мира и герой — по глубине (y мира), тень героя под ним  world.props + body.paintHero
//   4. Техники: в воде (пузыри, вспышки, муть, осколки в полёте)      fx.paintAbove
//   5. Мир: передний план (взвесь, ближние водоросли)                 world.paintFront
//   6. Мир: свет и цвет (каустика, сумерки, ночь, облик «его глазами») world.grade
//   7. Свечение поверх цвета: светящееся у героя (lit) и у Техник     fx.paintLight
// Точки тела героя — в S.pts после body.paintHero (Техники и мозг берут их оттуда).

import { renderRig, setCamera, type Rig } from './rig';
import { Px } from './px';
import { DOOR, type Points, type Scene, toScreen, CAM_SE } from './state';
import * as body from '../body';
import * as fx from '../fx';
import * as world from '../world';

setCamera(CAM_SE);

export interface HeroFrame {
  /** Холст героя и где его левый верхний угол на картине. */
  img: Px;
  x: number;
  y: number;
  /** Светящееся (тот же размер и место), рисуется после цвета мира. */
  lit?: Px | null;
  /** Точки тела в пикселях картины. */
  pts?: Partial<Points>;
  /** Глубина пикселя героя к зрителю (как у renderRig): для честного перекрытия с предметами. */
  z?: Float32Array;
  /** Тень под героем: центр (пиксели картины), полуоси, сила 0…1. Нет — без тени. */
  shadow?: { x: number; y: number; rx: number; ry: number; k: number } | null;
}

export interface Drawable {
  /** Глубина: y мира (больше — ближе к зрителю, рисуется позже). */
  y: number;
  draw: (px: Px) => void;
}

/**
 * Отсечка тела в норе для renderRig: оставляет то, что над песком, и то, что видно сквозь
 * отверстие входа. Координаты рига — от точки героя на песке (z = 0 — поверхность песка).
 */
export function doorKeep(S: Scene): ((x: number, y: number, z: number) => boolean) | undefined {
  const h = S.hero;
  if (h.sink <= 0.001) return undefined;
  const hx = DOOR.x - h.x;
  const hy = DOOR.y - h.y;
  const ce = Math.sqrt(1 - CAM_SE * CAM_SE);
  const r2 = (DOOR.r - 0.5) ** 2;
  return (x, y, z) => {
    if (z >= 0) return true;
    const gy = y + (-z / CAM_SE) * ce;
    return (x - hx) ** 2 + (gy - hy) ** 2 < r2;
  };
}

/** Нарисовать риг в точку героя: вернуть кадр в координатах картины. */
export function rigToFrame(
  rig: Rig,
  S: Scene,
  w: number,
  h: number,
  ax: number,
  ay: number,
  opt: Parameters<typeof renderRig>[5] = {},
): HeroFrame & { z: Float32Array } {
  const out = renderRig(rig, w, h, ax, ay, opt);
  const [sx, sy] = toScreen(S.hero.x, S.hero.y);
  return { img: out.p, lit: out.lit, x: Math.round(sx - ax), y: Math.round(sy - ay), z: out.z };
}

function shadow(px: Px, s: NonNullable<HeroFrame['shadow']>): void {
  for (let y = Math.floor(s.y - s.ry); y <= s.y + s.ry; y++)
    for (let x = Math.floor(s.x - s.rx); x <= s.x + s.rx; x++) {
      const u = (x + 0.5 - s.x) / s.rx;
      const v = (y + 0.5 - s.y) / s.ry;
      const d = u * u + v * v;
      if (d > 1) continue;
      // Две ступени, без размытия: ядро темнее, кайма светлее.
      const k = d < 0.45 ? s.k : s.k * 0.55;
      px.mul(x, y, 1 - k * 0.5, 1 - k * 0.45, 1 - k * 0.3);
    }
}

/** Собрать кадр картины в out. */
export function compose(S: Scene, out: Px): void {
  world.paintBack(out, S);
  fx.paintFloor(out, S);
  const hero = body.paintHero(S);
  if (hero.pts) Object.assign(S.pts, hero.pts);
  const items: Drawable[] = world.props(S).slice();
  const heroItem: Drawable = {
    y: S.hero.y,
    draw: (px) => {
      if (hero.shadow) shadow(px, hero.shadow);
      px.blit(hero.img, hero.x, hero.y);
    },
  };
  items.push(heroItem);
  items.sort((a, b) => a.y - b.y);
  // Предмет ближе героя по песку рисуется поверх, но длинное тело тянется вперёд и вверх:
  // после каждого такого предмета возвращаем пиксели героя, которые к зрителю ближе него
  // (глубина пикселя героя против глубины предмета на песке + его половина высоты).
  const ce = Math.sqrt(1 - CAM_SE * CAM_SE);
  let heroDrawn = false;
  for (const it of items) {
    it.draw(out);
    if (it === heroItem) {
      heroDrawn = true;
      continue;
    }
    if (heroDrawn && hero.z && Math.abs(it.y - S.hero.y) < 90) restoreHero(out, hero, (it.y - S.hero.y) * ce + 1.5);
  }
  fx.paintAbove(out, S);
  world.paintFront(out, S);
  world.grade(out, S);
  if (hero.lit) out.blitAdd(hero.lit, hero.x, hero.y, 1);
  fx.paintLight(out, S);
  closeUp(out, S);
}

/**
 * Рапид — крупный план. Пока время тормозит, сверху и снизу въезжают чёрные киношные полосы;
 * когда время встало — монтажная склейка на удар вдвое крупнее (целые пиксели, без мыла);
 * когда время трогается — склейка обратно, полосы уезжают. Центр — середина между головой
 * героя и целью (обе в кадре), неподвижен всё окно.
 */
const SLOW_IN0 = 0.9;
const ZOOM_IN = 1.2;
const ZOOM_OUT = 4.6;
const SLOW_OUT1 = 5.2;
const BAR = 18;
let zoomBuf: Px | null = null;
let zoomAt: { n: number; cx: number; cy: number } | null = null;
function closeUp(out: Px, S: Scene): void {
  const a = S.act;
  if (a.name !== 'slowmo' || a.t < SLOW_IN0 || a.t >= SLOW_OUT1) return;
  if (a.t >= ZOOM_IN && a.t < ZOOM_OUT) zoom(out, S);
  // Полосы: въезд за время торможения, выезд за время разгона.
  const k = a.t < ZOOM_IN ? (a.t - SLOW_IN0) / (ZOOM_IN - SLOW_IN0) : a.t < ZOOM_OUT ? 1 : 1 - (a.t - ZOOM_OUT) / (SLOW_OUT1 - ZOOM_OUT);
  const bh = Math.round(BAR * Math.max(0, Math.min(1, k)));
  const d = out.data;
  for (let y = 0; y < bh; y++)
    for (const yy of [y, out.h - 1 - y])
      for (let x = 0; x < out.w; x++) {
        const j = (yy * out.w + x) * 4;
        d[j] = 8;
        d[j + 1] = 10;
        d[j + 2] = 16;
        d[j + 3] = 255;
      }
}

function zoom(out: Px, S: Scene): void {
  const a = S.act;
  if (!zoomAt || zoomAt.n !== a.n) {
    // Цель — где она лежит сейчас; голова — экранная точка с высотой.
    const q = S.world.prey.find((o) => o.id === a.data.id);
    const [tx, ty] = toScreen(q ? q.x : (a.data.tx ?? S.hero.x), q ? q.y : (a.data.ty ?? S.hero.y), 3);
    const h = S.pts.head;
    const hx = h.x;
    const hy = h.y - h.z * Math.sqrt(1 - CAM_SE * CAM_SE);
    zoomAt = { n: a.n, cx: Math.round((tx + hx) / 2), cy: Math.round((ty + hy) / 2) + 2 };
  }
  const w = out.w >> 1;
  const hh = out.h >> 1;
  const x0 = Math.max(0, Math.min(out.w - w, zoomAt.cx - (w >> 1)));
  const y0 = Math.max(0, Math.min(out.h - hh, zoomAt.cy - (hh >> 1)));
  if (!zoomBuf || zoomBuf.w !== out.w || zoomBuf.h !== out.h) zoomBuf = new Px(out.w, out.h);
  zoomBuf.data.set(out.data);
  const s = zoomBuf.data;
  const d = out.data;
  for (let y = 0; y < out.h; y++) {
    const sy = y0 + (y >> 1);
    for (let x = 0; x < out.w; x++) {
      const i = (sy * out.w + x0 + (x >> 1)) * 4;
      const j = (y * out.w + x) * 4;
      d[j] = s[i];
      d[j + 1] = s[i + 1];
      d[j + 2] = s[i + 2];
      d[j + 3] = 255;
    }
  }
}

/** Вернуть пиксели героя, у которых глубина к зрителю больше d. */
function restoreHero(out: Px, hero: HeroFrame, d: number): void {
  const img = hero.img;
  const z = hero.z!;
  const w = img.w;
  const src = img.data;
  const dst = out.data;
  for (let y = 0; y < img.h; y++) {
    const oy = y + hero.y;
    if (oy < 0 || oy >= out.h) continue;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (z[i] <= d) continue;
      const a = src[i * 4 + 3];
      if (!a) continue;
      const ox = x + hero.x;
      if (ox < 0 || ox >= out.w) continue;
      const j = (oy * out.w + ox) * 4;
      if (a === 255) {
        dst[j] = src[i * 4];
        dst[j + 1] = src[i * 4 + 1];
        dst[j + 2] = src[i * 4 + 2];
      } else out.set(ox, oy, [src[i * 4], src[i * 4 + 1], src[i * 4 + 2], a]);
    }
  }
}
