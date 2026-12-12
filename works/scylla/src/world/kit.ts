// «Мир»: общий набор — цвета, шум, ступени тона, ИК ноги. Всё детерминировано: шум — от
// целых координат и семени (как `hash`/`vnoise`/`voronoi` в f15-art.ts эталона), никакого
// Math.random.

import type { RGBA, Tones, V3 } from '../engine/rig';
import { vadd, vdot, vlen, vmul, vnorm, vsub } from '../engine/rig';

export const TAU = Math.PI * 2;

export const hx = (h: string, a = 255): RGBA => {
  const v = parseInt(h.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255, a];
};
export const tn = (a: string, b: string, c: string, d: string): Tones => [hx(a), hx(b), hx(c), hx(d)];
export const mixc = (a: RGBA | readonly number[], b: RGBA | readonly number[], k: number): RGBA => [
  Math.round(a[0] + (b[0] - a[0]) * k),
  Math.round(a[1] + (b[1] - a[1]) * k),
  Math.round(a[2] + (b[2] - a[2]) * k),
  255,
];
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const sstep = (a: number, b: number, t: number) => smooth(clamp01((t - a) / (b - a || 1e-9)));

/** Целочисленный хеш 0…1 (как в f15-art.ts). */
export function h3(x: number, y: number, s: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Гладкий шум по решётке `sc`. */
export function vnoise(x: number, y: number, sc: number, s: number): number {
  const fx = x / sc;
  const fy = y / sc;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const u = smooth(fx - ix);
  const v = smooth(fy - iy);
  const a = h3(ix, iy, s);
  const b = h3(ix + 1, iy, s);
  const c = h3(ix, iy + 1, s);
  const d = h3(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const fbm = (x: number, y: number, sc: number, s: number) =>
  vnoise(x, y, sc, s) * 0.55 + vnoise(x, y, sc / 2, s + 1) * 0.3 + vnoise(x, y, sc / 4, s + 2) * 0.15;

/** Ячейки Вороного: расстояния до ближайшей и второй точки (в долях решётки). */
export function voronoi(x: number, y: number, sc: number, s: number, wrap = 0): { d1: number; d2: number; id: number } {
  const fx = x / sc;
  const fy = y / sc;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const gx = ix + i;
      const gy = iy + j;
      const kx = wrap ? ((gx % wrap) + wrap) % wrap : gx;
      const ky = wrap ? ((gy % wrap) + wrap) % wrap : gy;
      const cx = gx + 0.15 + h3(kx, ky, s) * 0.7;
      const cy = gy + 0.15 + h3(kx, ky, s + 7) * 0.7;
      const d = Math.hypot(fx - cx, fy - cy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = h3(kx, ky, s + 3);
      } else if (d < d2) d2 = d;
    }
  return { d1, d2, id };
}

/** Ступень тона по свету (те же пороги, что у рига). */
export const band = (T: Tones, l: number): RGBA => (l > 0.78 ? T[3] : l > 0.38 ? T[2] : l > -0.02 ? T[1] : T[0]);

/** Колено двухзвенной ноги: от бедра `a` к стопе `c`, сгиб в сторону `bend` (как ik2 в f15-art.ts). */
export function ik2(a: V3, c: V3, l1: number, l2: number, bend: V3): V3 {
  const d = vsub(c, a);
  const L = Math.max(0.01, Math.min(vlen(d), l1 + l2 - 0.01));
  const u = vnorm(d);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const b = vnorm(vsub(bend, vmul(u, vdot(bend, u))));
  return vadd(vadd(a, vmul(u, x)), vmul(b, h));
}

/** Кеш с вытеснением старых (простая очередь вставки). */
export class Lru<V> {
  private m = new Map<string, V>();
  constructor(private cap: number) {}
  get(k: string, make: () => V): V {
    let v = this.m.get(k);
    if (v !== undefined) return v;
    v = make();
    this.m.set(k, v);
    if (this.m.size > this.cap) {
      const first = this.m.keys().next().value as string;
      this.m.delete(first);
    }
    return v;
  }
}
