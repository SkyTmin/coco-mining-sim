// Жители картины: простые фигуры из краски. Плоские сверху, с завалом по краю, как густой мазок.
import { clamp, hyp, type Ramp } from '../engine/all';
import { BLUE, COAL, GREEN, ORANGE, PINK, RED, TEAL, VIO, YEL } from './paint';
export type Kind = 'брус' | 'круг' | 'клин' | 'крест';
export type Spot = [number, number, number, number, number]; // x, y, поворот, полуширина, полувысота
export interface Fig { kind: Kind; ramp: Ramp; x: number; y: number; vx: number; vy: number; a: number; va: number; w: number; h: number; sq: number; round: number; lid: number; gx: number; gy: number; under: boolean; g1: Spot; g2: Spot; seed: number; fear: number }
const F = (kind: Kind, ramp: Ramp, g1: Spot, g2: Spot) => ({ kind, ramp, g1, g2 });
// g1 — тесная пёстрая картина, g2 — фигуры летят по диагонали на просторе
export const CAST = [
  F('брус', YEL, [92, 118, -0.5, 58, 13], [122, 176, -0.62, 82, 11]), F('брус', BLUE, [232, 92, 0.42, 20, 58], [92, 96, -0.62, 40, 15]), F('клин', GREEN, [82, 232, 0.15, 44, 42], [246, 78, 0.35, 30, 32]), F('круг', PINK, [226, 222, 0, 40, 40], [66, 236, 0, 24, 24]),
  F('брус', ORANGE, [160, 60, 1.2, 14, 46], [206, 122, -0.62, 46, 7]), F('брус', TEAL, [172, 262, -0.22, 54, 12], [214, 208, -0.62, 38, 10]), F('клин', VIO, [252, 156, -0.6, 32, 32], [150, 268, 2.4, 22, 22]), F('крест', COAL, [122, 184, 0.3, 32, 32], [262, 256, -0.32, 25, 25]),
  F('круг', ORANGE, [58, 58, 0, 27, 27], [178, 52, 0, 15, 15]), F('брус', GREEN, [262, 280, 0.6, 30, 9], [58, 164, -0.62, 24, 6]), F('брус', PINK, [40, 160, 0.1, 11, 42], [252, 170, -0.62, 27, 5]), F('круг', YEL, [208, 148, 0, 19, 19], [104, 40, 0, 11, 11]),
  F('брус', RED, [156, 152, -0.14, 31, 31], [158, 134, -0.2, 27, 27]), // красный квадрат — самый смелый
];
export const HERO = CAST.length - 1;
export const mk = (i: number): Fig => ({ ...CAST[i], x: 160, y: 160, vx: 0, vy: 0, a: 0, va: 0, w: 1, h: 1, sq: 0, round: 1, lid: 1, gx: 0, gy: 0, under: false, seed: i, fear: 0 });
/** Насколько точка внутри (плюс — внутри), в точках экрана. */
export function depth(f: Fig, x: number, y: number): number {
  const c = Math.cos(f.a), s = Math.sin(f.a), dx = x - f.x, dy = y - f.y; let u = Math.abs(dx * c + dy * s), v = dy * c - dx * s; const w = f.w * (1 + f.sq), h = f.h * (1 - f.sq), rr = Math.min(w, h);
  if (f.kind === 'круг') return (1 - hyp(u / w, v / h)) * rr;
  if (f.kind === 'клин') { const d = Math.min(h - v, ((v + h) * w - u * 2 * h) / hyp(w, 2 * h)); const o = (1 - hyp(u / w, v / h)) * rr; return d + (o - d) * f.round; }
  v = Math.abs(v); const r = 3 + (rr - 3) * f.round, box = (a: number, b: number) => { const q = Math.min(r, a, b), p = u - a + q, t = v - b + q; return q - hyp(Math.max(p, 0), Math.max(t, 0)) - Math.min(Math.max(p, t), 0); };
  if (f.kind === 'крест') { const k = 0.36 + 0.64 * f.round; return Math.max(box(w, h * k), box(w * k, h)); }
  return box(w, h);
}
export const reach = (f: Fig) => hyp(f.w, f.h) * (1 + Math.abs(f.sq)) + 2;
/** Глаза: полуразмер и где они на фигуре. */
export const eye = (f: Fig) => clamp(Math.min(f.w, f.h) * 0.36, 2, 9);
