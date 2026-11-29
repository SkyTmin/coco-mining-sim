// The orchard of Кайрос is laid out in a 256×208 "design" field (the size it was first drawn at). As an epic painting
// it shows in the epic field (208×160): every design point maps to the field by one uniform scale K and a small lift
// OY (a few rows of sky are cut). The scene paints at design size and is resampled; the effects keep their design
// coordinates and draw through mapped pens; the figure itself is drawn at the epic size by its own rig, so the body
// keeps crisp pixels. One place for the numbers keeps the three in step.
import { Px } from '../../tools/creatures/rig/px';
import type { FxInput, XY } from '../../tools/creatures/types';

export const DESIGN: [number, number] = [256, 208];
export const FIELD: [number, number] = [208, 160];
export const K = FIELD[0] / DESIGN[0];
export const OY = Math.round((DESIGN[1] * K - FIELD[1]) * 0.75);
export const toField = (x: number, y: number): XY => [x * K, y * K - OY];
export const toDesign = (x: number, y: number): XY => [x / K, (y + OY) / K];

/** Nearest-neighbour copy of a design-size painting into a field-size one; transparent pixels are skipped. */
export function resample(src: Px, dst: Px, opaqueOnly = false) {
  for (let Y = 0; Y < dst.h; Y++)
    for (let X = 0; X < dst.w; X++) {
      const [x, y] = toDesign(X + 0.5, Y + 0.5);
      const sx = Math.min(src.w - 1, Math.max(0, Math.floor(x))),
        sy = Math.min(src.h - 1, Math.max(0, Math.floor(y)));
      const i = (sy * src.w + sx) * 4,
        j = (Y * dst.w + X) * 4;
      if (opaqueOnly && src.data[i + 3] === 0) continue;
      dst.data[j] = src.data[i];
      dst.data[j + 1] = src.data[i + 1];
      dst.data[j + 2] = src.data[i + 2];
      dst.data[j + 3] = src.data[i + 3];
    }
}

type Pen = FxInput['backdrop'];
/** A pen that takes design coordinates. Sprites keep their own pixel size and stay centred where they were. */
function designPen(pen: Pen): Pen {
  const X = (x: number) => x * K,
    Y = (y: number) => y * K - OY;
  const proxy = {
    col: (c: string, a?: number) => pen.col(c, a),
    alpha: (a: number) => pen.alpha(a),
    dot: (x: number, y: number, w = 1, h = 1) => pen.dot(X(x), Y(y), Math.max(1, Math.round(w * K)), Math.max(1, Math.round(h * K))),
    rect: (x: number, y: number, w: number, h: number) => pen.rect(X(x), Y(y), w * K, h * K),
    span: (x: number, y: number, w: number) => pen.span(X(x), Y(y), Math.max(1, Math.round(w * K))),
    line: (x0: number, y0: number, x1: number, y1: number, keep?: (i: number) => boolean) => pen.line(X(x0), Y(y0), X(x1), Y(y1), keep),
    img: (c: Parameters<Pen['img']>[0], x: number, y: number) =>
      pen.img(c, Math.round(X(x + c.width / 2) - c.width / 2), Math.round(Y(y + c.height / 2) - c.height / 2)),
  };
  return proxy as unknown as Pen;
}
export type DesignFx = FxInput & { readonly raw: FxInput };
/** The effect input in design coordinates: pens, sockets, feet, ground and size. `raw` keeps the field ones. */
export function designFx(f: FxInput): DesignFx {
  const points: Record<string, XY> = {};
  for (const [k, v] of Object.entries(f.points)) points[k] = toDesign(v[0], v[1]);
  return {
    ...f,
    raw: f,
    backdrop: designPen(f.backdrop),
    light: designPen(f.light),
    under: designPen(f.under),
    above: designPen(f.above),
    w: DESIGN[0],
    h: DESIGN[1],
    feet: toDesign(f.feet[0], f.feet[1]),
    points,
    ground: (x: number) => toDesign(0, f.ground(x * K))[1],
    pointAt: (time: number, name: string) => {
      const p = f.pointAt(time, name);
      return toDesign(p[0], p[1]);
    },
  };
}
