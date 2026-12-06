// Кадр Грависа: поза из книги поз → риг (кот, пластины, ошейник, отвес, камень, мотылёк) → слой размером с поле
// плюс рама (как у улитки), точка ног — домашняя точка. Пока герой дома, пиксель слоя — это пиксель поля, поэтому
// след мира (вмятины, пыль, стёртая и сдвинутая галька, круги на луже) рисуется здесь же, в настоящих местах сцены.
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { proj, renderRig, Rig, type V3 } from '../../tools/creatures/rig/f15-rig';
import { pointsOnlyActive, scaleFigure } from '../../tools/creatures/rig/figure';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, Creature, XY } from '../../tools/creatures/types';
import { drawGravis, drawMoth, drawPebble, gravisMats } from './gravis-figure';
import { frameOf, REST_YAW, S } from './gravis-poses';
import { HOME, W, H } from './ledge_sunset';
import { paintWorld } from './gravis-world';

export const B = 18,
  LW = W + 2 * B,
  LH = H + 2 * B;
export const ANCHOR: XY = [HOME[0] + B, HOME[1] + B];
const INK = hx('#120c16');

export function gravisFrame({ animations }: { animations: Creature['animations'] }) {
  return (anim: string, t: number, side: number): BodyFrame => {
    const spec = animations[anim];
    const fr = frameOf(anim, t, side, spec?.seconds ?? 3, !!spec?.loop);
    const rig = new Rig();
    const built = drawGravis(rig, fr.pose, fr.yaw, fr.feet, fr.tail);
    const M = gravisMats(fr.pose.form ?? 0, 0);
    const points: Record<string, V3> = { ...built.points };
    // предмет может «сесть» на точку тела: мотылёк на нос, камень в лапу — точка берётся из только что построенной позы
    const stick = (at: V3, to?: { socket: string; k: number; off?: V3 }): V3 => {
      if (!to || !to.k || !points[to.socket]) return at;
      const q = points[to.socket],
        o = to.off ?? [0, 0, 0];
      const goal: V3 = [q[0] + o[0], q[1] + o[1], q[2] + o[2]];
      return [at[0] + (goal[0] - at[0]) * to.k, at[1] + (goal[1] - at[1]) * to.k, at[2] + (goal[2] - at[2]) * to.k];
    };
    if (fr.pebble) {
      const at = stick(fr.pebble.at, fr.pebble.stick);
      drawPebble(rig, at, fr.pebble.spin, M);
      points.pebble = at;
    }
    for (const extra of fr.stones ?? []) drawPebble(rig, extra.at, extra.spin, M, extra.r);
    if (fr.moth) {
      const at = stick(fr.moth.at, fr.moth.stick);
      drawMoth(rig, at, fr.moth.head, fr.moth.flap, fr.moth.rest, M, fr.moth.bank ?? 0);
      points.moth = at;
    }
    fr.props?.(rig, points, M);
    // герой крупный: всё, что построено в его единицах, увеличено вокруг точки ног; `zoom` — подошёл к стеклу
    const zoom = fr.pose.zoom ?? 0;
    if (zoom && fr.zoomKeep?.length) {
      const keep = new Rig();
      keep.prims = rig.prims.filter((q) => q.t && fr.zoomKeep!.includes(q.t));
      scaleFigure(keep, {}, 1 / (1 + zoom));
      // их точки (мотылёк, галька) тоже не растут
      for (const tag of fr.zoomKeep) if (points[tag]) points[tag] = points[tag].map((v) => v / (1 + zoom)) as V3;
    }
    scaleFigure(rig, points, S * (1 + zoom));
    const body = new Px(LW, LH);
    let lit: Px | null = null;
    let over: Px | undefined;
    const pts: Record<string, XY> = {};
    for (const [k, P] of Object.entries(points)) {
      const [x, y] = proj(P, ANCHOR[0], ANCHOR[1]);
      pts[k] = [x, y];
    }
    if (!pointsOnlyActive()) {
      // мир под героем: тень, вмятины, пыль — до тела
      paintWorld(body, fr, B);
      const out = renderRig(rig, LW, LH, ANCHOR[0], ANCHOR[1], { outline: INK, inner: 3.6 });
      blitOver(body, out.p);
      lit = out.lit;
      if (fr.overAll) {
        over = new Px(LW, LH);
        blitOver(over, out.p);
      } else if (fr.overTags?.length) {
        // поверх рамы — только эти части (лапы на нижней раме, голова), остальное тело остаётся за рамой
        const front = new Rig();
        front.prims = rig.prims.filter((q) => q.t && fr.overTags!.includes(q.t));
        over = new Px(LW, LH);
        blitOver(over, renderRig(front, LW, LH, ANCHOR[0], ANCHOR[1], { outline: INK, inner: 3.6 }).p);
      }
      fr.after?.(body, B);
      if (fr.overAfter) {
        over ??= new Px(LW, LH);
        fr.overAfter(over, B, pts);
      }
    }
    return {
      px: body,
      lit,
      over,
      anchor: ANCHOR,
      eye: pts.eyeR ?? null,
      points: pts,
      primitives: rig.size,
      rig,
      joints: points,
      groundShadow: { radius: 0, opacity: 0, reflectionOpacity: 0 },
      planted: fr.planted,
    };
  };
}
function blitOver(dst: Px, src: Px) {
  for (let i = 0; i < src.data.length; i += 4) {
    if (!src.data[i + 3]) continue;
    dst.data[i] = src.data[i];
    dst.data[i + 1] = src.data[i + 1];
    dst.data[i + 2] = src.data[i + 2];
    dst.data[i + 3] = 255;
  }
}
export { REST_YAW };
