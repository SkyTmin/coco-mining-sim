// Вещи: чемодан, тарелка с зелёным, шут на руке, кисточка, крем на стекле, крошечная беглянка на дороге.
import { add, at, basis, mixV, cone, ell, H, hex, hyp, part, project, shape, W, type M3, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import { GOLD, HAIR, INK, R, SKIN, SLEEVE } from './hero';
const LEA = R('#2a0c18', '#6a1c26', '#a83a2c', '#e07a4a'), TIN = R('#1c2438', '#48586a', '#90a89a', '#e8f4c8'), GLASS = R('#2a6a5a', '#4ea878', '#8ce09a', '#e4ffd0'), GRN = R('#1c5a2a', '#3a9a34', '#7ad84a', '#d0ff8a'), RED = R('#4a0a1c', '#981c2c', '#d8403a', '#ff8a6a'), PALE = R('#7a4a4a', '#c89078', '#f4d0a8', '#fff2d8'), CRM = R('#a8785a', '#e4c090', '#fff0cc', '#ffffff');
const BLUE = R('#123050', '#1f6a94', '#3cb0c8', '#b8f4e0'), WING = R('#5a2030', '#a8483a', '#ec9a4a', '#ffe09a');
const box = (f: number, s: number, u: number, r: number) => (a: number, b: number, c: number) => { const x = Math.max(Math.abs(a) - f, 0), y = Math.max(Math.abs(b) - s, 0), z = Math.max(Math.abs(c) - u, 0); return hyp(x, y, z) - r; };
/** Чемодан висит под ручкой p. */
export function trunk(p: V3, tilt: number): Prim[] {
  const m = basis(Math.PI / 2 + 0.25, 0, tilt), c = at(p, m, [0, 0, -17]);
  return part('чемодан', [shape(c, m, 27, box(4, 16, 10, 2.5), LEA, (q) => (Math.abs(Math.abs(q[1]) - 8) < 1.8 ? GOLD : Math.abs(q[1]) > 13.5 && Math.abs(q[2]) > 7.5 ? GOLD : Math.abs(q[2] - 3) < 0.7 ? LEA[0] : q[0] > 4 && hyp(q[1] - 1, q[2] + 4) < 3.6 ? TIN : null)), cone(at(c, m, [0, -5, 13]), at(c, m, [0, -4, 17]), 1.6, 1.6, LEA), cone(at(c, m, [0, 5, 13]), at(c, m, [0, 4, 17]), 1.6, 1.6, LEA), cone(at(c, m, [0, -4, 17]), at(c, m, [0, 4, 17]), 1.8, 1.8, LEA)]);
}
/** Тарелка с пришельцем: spin — огоньки, m — наклон. */
export function saucer(c: V3, m: M3, k: number, spin: number, scared: number): Prim[] {
  const o = [ell(c, m, [13 * k, 13 * k, 3.8 * k], TIN, 0, (q) => { const a = Math.atan2(q[1], q[0]) * 8 / Math.PI + spin; return hyp(q[0], q[1]) > 9.4 * k && Math.abs(q[2]) < 1.8 * k && a - Math.floor(a) < 0.5 ? (Math.floor(a) & 1 ? hex('#ffd850') : hex('#ff6a4a')) : null; }), ell(at(c, m, [0, 0, -2.6 * k]), m, [6 * k, 6 * k, 2.4 * k], GLASS, 0)];
  const h = at(c, m, [0, 0, 5 * k]); o.push(shape(at(c, m, [0, 0, 2.6 * k]), m, 8 * k, (f, s, u) => hyp(f, s, u) - 6.8 * k, GLASS, (q) => {
    const x = q[1] / k, z = q[2] / k - 2.4; if (q[0] < 0) return null; if (hyp(x, z * 0.9) < 3.7) { if (hyp(Math.abs(x) - 1.6, z - 0.2) < 1.25 + scared * 0.3) return INK; if (Math.abs(x) < 0.9 + scared * 0.5 && Math.abs(z + 2.2) < 0.5 + scared * 0.5) return INK; return GRN; } return null; }));
  void h; return part('тарелка', o);
}
/** Шут, надетый на руку: p — запястье, m — куда смотрит, w — качание бубенцов, arms — взмах ручек. */
export function jester(p: V3, m: M3, w: number, open: number, arms: number): Prim[] {
  const h = at(p, m, [2, 0, 24]), Y = R('#5a2c12', '#b8741c', '#f0bc3a', '#fff2a0'), o: Prim[] = [cone(p, at(p, m, [0, 0, 15]), 8.4, 6.2, RED, 0, (q) => { void q; return null; }), ell(at(p, m, [0, 0, 5]), m, [8.6, 8.8, 10], RED, 2, (q) => (q[1] > 0 ? Y : null))];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; o.push(cone(at(p, m, [0, 0, 15.5]), at(p, m, [Math.cos(a) * 9, Math.sin(a) * 9, 12.4]), 2.8, 1.2, i & 1 ? Y : RED, 0.6)); }
  o.push(ell(h, m, [8.6, 8.8, 9.6], PALE, 0, (q) => { if (q[0] < 1) return null; const y = Math.abs(q[1]) - 3.6, z = q[2] - 1.2; if (hyp(y, z) < 1.7) return hyp(y + 0.5, z - 0.7) < 0.7 ? hex('#fffbe8') : INK; if (Math.abs(y) < 0.6 && Math.abs(z) < 4) return RED; const mz = q[2] + 4 - q[1] * q[1] * 0.1; if (Math.abs(q[1]) < 5 && mz < 0.7 && mz > -0.7 - open * 3.2 * (1 - (q[1] / 5) ** 2)) return INK; if (hyp(Math.abs(q[1]) - 5.6, q[2] + 2.2) < 1.8) return RED; return null; }), cone(at(h, m, [8, 0, -0.5]), at(h, m, [12.4, 0, -1.4]), 1.8, 2.4, RED, 1));
  for (const s of [1, -1]) { const C = s > 0 ? Y : RED, a = at(h, m, [-1, s * 3, 6.5]), b = at(h, m, [-1.5, s * (11 + w * s), 13]), c = at(h, m, [0, s * 17.5 + w * 3, 6 - Math.abs(w)]); o.push(ell(at(h, m, [-1.5, s * 2.6, 4]), m, [8.6, 7.4, 7.6], C, 1), cone(a, b, 5.4, 3.8, C, 2), cone(b, c, 3.8, 1.5, C, 1), ell(c, m, [2.5, 2.5, 2.5], GOLD)); const u = at(p, m, [4, s * 7, 10]), v = at(p, m, [9, s * (13 - arms * 3), 10 + arms * 9]); o.push(cone(u, v, 3, 2.5, C, 1), ell(v, m, [3, 3, 3], PALE)); }
  return part('шут', o);
}
export const brush = (a: V3, b: V3): Prim[] => part('кисточка', [cone(a, add(a, [(b[0] - a[0]) * 0.8, (b[1] - a[1]) * 0.8, (b[2] - a[2]) * 0.8]), 1.3, 1.9, BLUE), cone(mixV(a, b, 0.68), mixV(a, b, 0.8), 2.2, 2.4, GOLD), cone(mixV(a, b, 0.82), b, 2.5, 0.8, HAIR)]);
/** Бровь, которая стала мотыльком. */
export function moth(c: V3, flap: number, i: number): Prim[] {
  const o: Prim[] = [cone(add(c, [0, 0.6, -5]), add(c, [0, 0.6, 4]), 1.8, 2.2, HAIR), cone(add(c, [0, 1, 5]), add(c, [3, 1, 9]), 0.7, 0.6, HAIR), cone(add(c, [0, 1, 5]), add(c, [-3, 1, 9]), 0.7, 0.6, HAIR)];
  for (const s of [1, -1]) for (const low of [0, 1]) { const a = Math.max(0.15, Math.cos(flap)), k = low ? 0.68 : 1, d: V3 = [s * a, -Math.sin(flap) * 0.9, 0], n: V3 = [s * Math.sin(flap) * 0.9, a, 0]; o.push(ell(add(add(c, d, 7.6 * k), [0, 0, low ? -5 : 3]), { f: d, s: [0, 0, 1], u: n }, [7.4 * k, 6 * k, 1.3], WING, 0.5, (q) => (hyp(q[0] - 1, q[1]) < 1.3 * k ? INK : Math.abs(hyp(q[0] - 1, q[1]) - 3.2 * k) < 0.5 ? WING[3] : null))); }
  return part('мотылёк' + i, o);
}
export const cream = (c: V3, r: number): Prim => ({ ...ell(c, basis(0), [r, r, r], CRM), g: 'крем' });

export interface Blob { x: number; y: number; r: number; v: number; pink: boolean }
/** Крем на стекле: капли сливаются, тень справа снизу. */
export function smear(px: Px, bs: Blob[]): void {
  if (!bs.length) return; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const b of bs) { x0 = Math.min(x0, b.x - b.r * 1.8); x1 = Math.max(x1, b.x + b.r * 1.8); y0 = Math.min(y0, b.y - b.r * 1.8); y1 = Math.max(y1, b.y + b.r * 1.8); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
  const C = [hex('#fff4d8'), hex('#f0d2a0'), hex('#c4925e')], P = [hex('#ff9a86'), hex('#d85048'), hex('#982a38')];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { let f = 0, gx = 0, gy = 0, best = 0, pink = false; for (const b of bs) { const dx = x - b.x, dy = y - b.y, d = dx * dx + dy * dy + 0.5, q = (b.r * b.r) / d, v = q * q; f += v; gx += (dx * v) / d; gy += (dy * v) / d; if (v > best) { best = v; pink = b.pink; } } if (f < 1) continue; const e = f < 1.35 ? 2 : 0, l = f > 6 ? 0 : (gx * 0.6 + gy) * 6 / f, p = pink ? P : C; px.set(x, y, e === 2 ? (l > 0.1 ? p[2] : p[1]) : l > 0.55 ? p[1] : p[0]); }
}
const LEATHER = hex('#a83a2c'), LEATHER2 = hex('#5a1622'), DR = hex('#4c9a84'), DR2 = hex('#26605c'), HR = hex('#5a2220'), SK = hex('#f0c070'), SL = hex('#e0a030');
/** Крошечная она на дороге: s — рост в долях, d — куда идёт, st — шаг, face — обернулась к нам. */
export function runaway(px: Px, X: number, Y: number, s: number, d: number, st: number, face: boolean, wave: number): void {
  const col = (u: number, v: number): RGB | null => {
    if (face ? hyp(u, (v - 21.6) * 0.95) < 3.3 && v < 23.6 : hyp(u - d * 1.9, v - 21.4) < 2.3) { if (face && Math.abs(Math.abs(u) - 1.5) < 0.75 && Math.abs(v - 21.8) < 0.8) return INK; return SK; }
    if (hyp(u, v - 22) < 4.9 || (Math.abs(u + (face ? 0 : d)) < 3.6 && v > 15 && v < 22)) return HR;
    if (wave > 0 && hyp(u + 6 + wave, v - 19) < 1.7) return SK; if (wave > 0 && Math.abs(u + 5) < 1.5 && v > 13 && v < 18) return SL;
    if (hyp(u - d * 4.6, v - 9.6) < 1.8) return SL;
    if (v > 2.6 && v < 17 && Math.abs(u) < 2.4 + (17 - v) * 0.23) return u * d > 1 ? DR : DR2;
    if (v <= 3 && v >= 0 && (Math.abs(u - Math.sin(st) * 3) < 1.5 || Math.abs(u + Math.sin(st) * 3) < 1.5)) return DR2;
    if (Math.abs(u - d * 7.5) < 4.4 && v > 1.6 && v < 8) return Math.abs(Math.abs(u - d * 7.5) - 2) < 0.6 ? SL : v > 6.8 ? LEATHER2 : LEATHER;
    return null;
  };
  for (let y = Math.floor(-2); y < 29 * s; y++) for (let x = Math.floor(-14 * s); x <= 14 * s; x++) { const u = x / s, v = y / s, c = col(u, v); if (c) px.set(Math.round(X) + x, Math.round(Y) - y, c); else if (col(u + 1 / s, v) || col(u - 1 / s, v) || col(u, v - 1 / s) || col(u, v + 1 / s)) px.set(Math.round(X) + x, Math.round(Y) - y, INK); }
}
/** Торт на лету: коржи, крем, вишня. k — поворот, r — половина ширины. */
export function pie(px: Px, X: number, Y: number, r: number, k: number): void {
  const c = Math.cos(k), s = Math.sin(k), n = Math.ceil(r * 1.9), P = ['#fff4d8', '#f0d2a0', '#c87a3a', '#8a4420', '#d8403a', '#ff9a86'].map(hex);
  const col = (u: number, v: number): RGB | null => {
    if (hyp(u - 0.05, v - 0.86) < 0.2) return hyp(u + 0.02, v - 0.94) < 0.07 ? P[5] : P[4];
    for (let i = -2; i <= 2; i++) if (hyp(u - i * 0.4, v - 0.56) < 0.22) return v < 0.5 ? P[1] : P[0];
    if (Math.abs(u) < 0.98 && v > -0.62 && v < 0.55) { const w = 0.2 + Math.sin(u * 9) * 0.13; if (v > w) return P[0]; if (Math.abs(v + 0.12) < 0.08) return P[4]; if (v < -0.5) return P[1]; return u > 0.6 ? P[3] : P[2]; }
    return Math.abs(u) < 1.3 && v > -0.76 && v <= -0.62 ? P[1] : null;
  };
  for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const f = (a: number, b: number) => col((a * c + b * s) / r, (a * s - b * c) / r), q = f(x, y); if (q) px.set(Math.round(X) + x, Math.round(Y) + y, q); else if (f(x + 1, y) || f(x - 1, y) || f(x, y + 1) || f(x, y - 1)) px.set(Math.round(X) + x, Math.round(Y) + y, INK); }
}
export { SKIN, project };
