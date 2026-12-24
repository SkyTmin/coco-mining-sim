// Из чего собирают рамы. Оси предмета на стене: f — к зрителю, s — вправо, u — вверх.
import { tint } from '../engine/palette';
import { clamp, cone, ell, hex, hyp, shape, type Dec, type M3, type Prim, type Ramp, type V3 } from '../engine/all';
export const R = (...h: string[]): Ramp => h.map((c) => (c[0] === '#' ? hex(c) : tint(c)));
export const FR: M3 = { f: [0, 1, 0], s: [1, 0, 0], u: [0, 0, 1] };
/** Предмет, повёрнутый на стене на угол a (против часовой). */
export const spin = (a: number, tip = 0): M3 => { const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tip), st = Math.sin(tip); return { f: [-s * st, ct, c * st], s: [c, 0, s], u: [-s * ct, -st, c * ct] }; };
export type Flat = (x: number, z: number) => number; // плоская фигура: расстояние до края, внутри минус
export const box2 = (w: number, h: number, r = 0): Flat => (x, z) => { const a = Math.abs(x) - w + r, b = Math.abs(z) - h + r; return Math.min(Math.max(a, b), 0) + hyp(Math.max(a, 0), Math.max(b, 0)) - r; };
export const arch2 = (w: number, bot: number, z0: number): Flat => (x, z) => (z > z0 ? hyp(x, z - z0) - w : Math.max(Math.abs(x) - w, bot - z));
/** Валик вдоль края фигуры: на расстоянии d от края, радиус r. */
export const bead = (f: Flat, d: number, r: number, y: number, mat: Ramp, dec?: Dec, m = FR, c: V3 = [0, 0, 0]): Prim => shape(c, m, 330, (q, x, z) => (hyp(f(x, z) - d, q - y) - r) * 0.8, mat, dec);
/** Плоская доска вдоль края: от d0 до d1, толщина h, скруглённые кромки. */
export const band = (f: Flat, d0: number, d1: number, h: number, mat: Ramp, dec?: Dec, y = 0): Prim => shape([0, 0, 0], FR, 330, (q, x, z) => { const a = Math.abs(f(x, z) - (d0 + d1) / 2) - (d1 - d0) / 2 + 2, b = Math.abs(q - y) - h + 2; return (Math.min(Math.max(a, b), 0) + hyp(Math.max(a, 0), Math.max(b, 0)) - 2) * 0.8; }, mat, dec);
/** Фигура, вырезанная из листа толщиной h. */
export const slab = (c: V3, m: M3, br: number, f: Flat, h: number, mat: Ramp, dec?: Dec, r = 1.4): Prim => shape(c, m, br, (q, x, z) => { const a = f(x, z) + r, b = Math.abs(q) - h + r; return (Math.min(Math.max(a, b), 0) + hyp(Math.max(a, 0), Math.max(b, 0)) - r) * 0.8; }, mat, dec);
export const gear = (r: number, n: number, hole: number): Flat => (x, z) => { const a = Math.atan2(z, x), d = hyp(x, z), t = clamp(Math.cos(a * n) * 2.4, -1, 1); return Math.max(d - r - t * r * 0.11, hole - d) * 0.85; };
export const hexa = (r: number, hole: number): Flat => (x, z) => Math.max(Math.abs(z) - r, Math.abs(x) * 0.866 + Math.abs(z) * 0.5 - r, hole - hyp(x, z));
export { cone, ell, shape };
