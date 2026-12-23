// Перо старых эффектов. Рисует теми же командами и в тех же старых координатах, но точками новой картины: здесь K = 1: точки
// точка — K новых, поэтому круги, молнии и трещины выходят вдвое тоньше и чётче. Прозрачность — узором, без мыла.
import { H, W } from './camera';
import type { Px } from './draw';
import { hash } from './old';

export const K = 0.765;
export type XY = [number, number];
const TAU = Math.PI * 2, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], memo = new Map<string, [number, number, number]>();
const rgb = (c: string): [number, number, number] => { let v = memo.get(c); if (!v) { const h = c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c; v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; if (v.some(Number.isNaN)) throw Error('цвет ' + c); memo.set(c, v); } return v; };
export class Pen {
  private c: [number, number, number] = [0, 0, 0]; private a = 1;
  /** oy, sy: земля лежит положе, чем в старой картине, — высоты сжаты к линии ног. add — свет складывается. mask: рисовать только здесь. */
  constructor(public px: Px, public oy = 0, public sy = 1, public add = false, public mask?: (i: number) => boolean) {}
  col(c: string, a = 1): void { this.c = rgb(c); this.a = a < 0 ? 0 : a > 1 ? 1 : a; }
  alpha(a: number): void { this.a = a < 0 ? 0 : a > 1 ? 1 : a; }
  /** Молчит: считаем только свет и вспышки, а точки не ставим. */
  mute = false;
  /** Мягкое сияние: настоящая прозрачность вместо сетки точек. */
  soft = false;
  /** Дальше рисуем лежащее на земле у высоты y: сжато, как лежит пол в этой картине. floor — где пол. */
  flat(y: number, sy = 0.42): this { this.oy = y; this.sy = sy; this.mask = this.floor; return this; }
  tall(): this { this.sy = 1; this.mask = undefined; return this; }
  floor?: (i: number) => boolean;
  /** Точка закрыта вещью, которая стоит ближе к зрителю, чем занятие. */
  hide?: (i: number) => boolean;
  /** Куда сдвинута сцена: занятие нарисовано для исходного места, а герой сейчас глубже или ближе. Масштаб и сдвиг в старых точках. */
  view: [number, number, number] = [1, 0, 0];
  X(x: number): number { return (x * this.view[0] + this.view[1]) * K; }
  Y(y: number): number { return ((this.oy + (y - this.oy) * this.sy) * this.view[0] + this.view[2]) * K; }
  /** Точка новой картины. */
  at(x: number, y: number): void {
    if (this.mute || x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if ((this.mask && !this.mask(i)) || this.hide?.(i)) return;
    let a = this.a; if (a < 1 && !this.soft) { a = Math.floor(a * 4 + (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 4; if (a <= 0) return; }
    const o = i * 4, d = this.px.data, c = this.c; if (this.add) { d[o] += c[0] * a; d[o + 1] += c[1] * a; d[o + 2] += c[2] * a; } else if (a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; } else { d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a; }
  }
  /** Новые точки внутри прямоугольника старых координат. */
  rect(x: number, y: number, w: number, h: number): void { if (this.mute) return; const x0 = Math.max(0, Math.round(this.X(x))), x1 = Math.min(W, Math.max(x0 + 1, Math.round(this.X(x + w)))), y0 = Math.max(0, Math.round(this.Y(y))), y1 = Math.min(H, Math.max(y0 + 1, Math.round(this.Y(y + h)))); for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) this.at(u, v); }
  span(x: number, y: number, w: number): void { this.rect(x, y, w, 1); }
  dot(x: number, y: number, w = 1, h = 1): void { this.rect(x, y, w, h); }
  line(x0: number, y0: number, x1: number, y1: number, keep?: (i: number) => boolean): void {
    if (this.mute) return;
    let x = Math.round(this.X(x0) + 0.5), y = Math.round(this.Y(y0) + 0.5); const xe = Math.round(this.X(x1) + 0.5), ye = Math.round(this.Y(y1) + 0.5), dx = Math.abs(xe - x), dy = Math.abs(ye - y), sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1, flat = dx > dy; let e = dx - dy;
    for (let n = 0; n < 2400; n++) { if (!keep || keep(Math.floor(n / K))) { this.at(x, y); if (this.sy === 1) { if (flat) this.at(x, y + 1); else this.at(x + 1, y); } } if (x === xe && y === ye) break; const e2 = 2 * e; if (e2 > -dy) { e -= dy; x += sx; } if (e2 < dx) { e += dx; y += sy; } }
  }
  lineS(x0: number, y0: number, x1: number, y1: number, c: string, a: number, sh = 0.5): void { if (sh > 0) { this.col('#1d2130', a * sh); this.line(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5); } this.col(c, a); this.line(x0, y0, x1, y1); }
  /** Многоугольник: пары старых координат. */
  poly(q: number[]): void { if (this.mute) return; const n = q.length / 2, X: number[] = [], Y: number[] = []; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { X.push(this.X(q[i * 2])); const y = this.Y(q[i * 2 + 1]); Y.push(y); lo = Math.min(lo, y); hi = Math.max(hi, y); } for (let v = Math.max(0, Math.floor(lo)); v <= Math.min(H - 1, Math.ceil(hi)); v++) { const c = v + 0.5, xs: number[] = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((Y[i] <= c && Y[j] > c) || (Y[j] <= c && Y[i] > c)) xs.push(X[i] + ((c - Y[i]) / (Y[j] - Y[i])) * (X[j] - X[i])); } if (!xs.length) continue; const a = Math.max(0, Math.ceil(Math.min(...xs) - 0.5)), b = Math.min(W - 1, Math.floor(Math.max(...xs) - 0.5)); for (let u = a; u <= b; u++) this.at(u, v); } }
  oval(x: number, y: number, rx: number, ry: number): void { if (this.mute) return; const cx = this.X(x), cy = this.Y(y), a = rx * K * this.view[0], b = ry * K * this.sy * this.view[0]; for (let v = Math.max(0, Math.floor(cy - b)); v <= Math.min(H - 1, Math.ceil(cy + b)); v++) { const q = 1 - ((v + 0.5 - cy) / b) ** 2; if (q <= 0) continue; const w = a * Math.sqrt(q); for (let u = Math.max(0, Math.ceil(cx - w - 0.5)); u <= Math.min(W - 1, Math.floor(cx + w - 0.5)); u++) this.at(u, v); } }
}
// ——— те же имена, что в старой мастерской ———
export const progress = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export function fillPoly(p: Pen, q: number[], _dither = false): void { p.poly(q); }
export function disc(p: Pen, x: number, y: number, r: number, _dither = false): void { if (r < 0.5) p.dot(x, y); else p.oval(x, y, r, r); }
export function ellFill(p: Pen, at: XY, rx: number, ry: number, c: string, a: number): void { if (a <= 0 || rx < 0.1 || ry < 0.1) return; p.col(c, a); p.oval(at[0], at[1], rx, ry); }
export function oval(p: Pen, at: XY, rx: number, ry: number, c: string, a: number, from = 0, to = TAU): void { if (a <= 0 || rx < 0.1 || ry < 0.1) return; const n = Math.max(8, Math.ceil(Math.max(rx, ry) * (to - from) * 0.9)); p.col(c, a); let x = at[0] + rx * Math.cos(from), y = at[1] + ry * Math.sin(from); for (let i = 1; i <= n; i++) { const q = from + ((to - from) * i) / n, u = at[0] + rx * Math.cos(q), v = at[1] + ry * Math.sin(q); p.line(x, y, u, v); x = u; y = v; } }
export function shard(p: Pen, x: number, y: number, dx: number, dy: number, w: number, lit: string, sh: string, a = 1): void { const l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w, bx = x - dx * 0.5, by = y - dy * 0.5; p.col(sh, a); p.poly([x + dx, y + dy, x + nx, y + ny, bx, by, x - nx, y - ny]); p.col(lit, a); p.poly([x + dx, y + dy, x - nx, y - ny, bx, by]); }
export function star(p: Pen, cx: number, cy: number, r: number, n: number, rot: number): void { const k = K * p.view[0], R = Math.ceil(r * k) + 1, X = Math.round(p.X(cx)), Y = Math.round(p.Y(cy)); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const d = Math.hypot(u, v) / k; if (d > r) continue; const s = Math.abs(Math.cos(((Math.atan2(v, u) - rot) * n) / 2)) ** 3; if (d <= r * (0.4 + 0.6 * s)) p.at(X + u, Y + v); } }
export function flare(p: Pen, x: number, y: number, L: number, c: string, a: number): void { p.col(c, a); p.line(x - L, y, x + L, y); p.line(x, y - L * 0.7, x, y + L * 0.7); if (L > 2) { p.col('#ffffff', a); p.oval(x, y, 1.1, 1.1); } }
export { hash, TAU };
/** Что получает художник эффектов: перья по слоям, точки героя, такт занятия. */
export interface FxInput { backdrop: Pen; under: Pen; above: Pen; lens: Pen; light: Pen; anim: string; t: number; duration: number; w: number; h: number; feet: XY; points: Record<string, XY>; pointAt(t: number, name: string): XY; propAt?: (prop: string, at: XY) => void; /** Свет на весь мир и вспышка — числом, а не точками. */ light0?: (x: number, y: number, r: number, k: number) => void; flash?: (k: number) => void }
