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
  items.push({
    y: S.hero.y,
    draw: (px) => {
      if (hero.shadow) shadow(px, hero.shadow);
      px.blit(hero.img, hero.x, hero.y);
    },
  });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw(out);
  fx.paintAbove(out, S);
  world.paintFront(out, S);
  world.grade(out, S);
  if (hero.lit) out.blitAdd(hero.lit, hero.x, hero.y, 1);
  fx.paintLight(out, S);
}
