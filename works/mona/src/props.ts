// Вещи: чемодан, тарелка с зелёным, шут на руке, кисточка, крем на стекле, крошечная беглянка на дороге.
import { add, at, basis, joint, mix, mixV, cone, ell, H, hex, hyp, part, project, shape, W, type M3, type Prim, type Px, type Ramp, type RGB, type V3 } from '../engine/all';
import { GOLD, HAIR, INK, R, SKIN } from './hero';
const LEA = R('#2a0c18', '#6a1c26', '#a83a2c', '#e07a4a'), GRN = R('#1c5a2a', '#3a9a34', '#7ad84a', '#d0ff8a'), RED = R('#4a0a1c', '#981c2c', '#d8403a', '#ff8a6a'), PALE = R('#7a4a4a', '#c89078', '#f4d0a8', '#fff2d8'), CRM = R('#a8785a', '#e4c090', '#fff0cc', '#ffffff');
const BLUE = R('#123050', '#1f6a94', '#3cb0c8', '#b8f4e0'), WING = R('#5a2030', '#a8483a', '#ec9a4a', '#ffe09a');
const box = (f: number, s: number, u: number, r: number) => (a: number, b: number, c: number) => { const x = Math.max(Math.abs(a) - f, 0), y = Math.max(Math.abs(b) - s, 0), z = Math.max(Math.abs(c) - u, 0); return hyp(x, y, z) - r; };
const LIPS = R('#7a1c34', '#b83a3c', '#e8604a', '#ff9a70'), LIPD = R('#4a0c24', '#7a1c30', '#b03a3c', '#d86a50'), STRIPE = R('#5a5a78', '#a8a490', '#f0e6c0', '#fffbe8'), NAVY = R('#0a0c22', '#161c3c', '#26305c', '#4a5a8c'), CAP = R('#2a0c1c', '#6a1828', '#b02c30', '#ec6a48'), ROPE = R('#3a2018', '#7a4a28', '#c08a44', '#f0cc80');
/** Снятая улыбка: две губы с загнутыми концами. w — растянута, curve: 1 — улыбка, −1 — вверх ногами. */
export function lips(c: V3, m: M3, w: number, curve: number, k = 1): Prim[] {
  const o: Prim[] = [], N = 8, pt = (i: number, d: number): V3 => { const y = (i / N) * 2 - 1; return at(c, m, [-y * y * 2.2 * k, y * 9.6 * w * k, ((y * y * 4.2 * curve) / (w * w) + d * (1 - y * y) * 1.9 - 1.2 * curve) * k]); };
  for (let i = 0; i < N; i++) { const r = (j: number) => (1.1 + 1.15 * Math.sqrt(1 - ((j / N) * 2 - 1) ** 2)) * k / Math.sqrt(w); o.push(cone(pt(i, 1), pt(i + 1, 1), r(i) * 0.86, r(i + 1) * 0.86, LIPD, 0.2), cone(pt(i, -1), pt(i + 1, -1), r(i), r(i + 1), LIPS, 0.2)); }
  return part('улыбка', o);
}
export interface Thief { p: V3; yaw: number; roll: number; hand: V3; hook: V3; foot: V3; box: number; look: [number, number]; scare: number; kick: number; worn: number; head: number }
/** Вор на верёвке. p — пояс, top — откуда верёвка, hand — свободная рука, box — насколько открыт ларец. */
export function thief(a: Thief): Prim[] {
  const m = basis(a.yaw, 0, a.roll), M = basis(a.yaw + a.look[0] * 0.5, a.look[1] * 0.3, a.roll * 0.5 + a.head), o: Prim[] = [], c = a.p;
  const chest = at(c, m, [0, 0, 11]), hd = at(c, m, [1.5, 0, 25.5]), st: (q: V3) => Ramp | null = (q) => (Math.sin(q[2] * 1.05) > 0 ? null : NAVY);
  o.push(ell(at(c, m, [0, 0, 8]), m, [7, 8, 10.5], STRIPE, 0, st), ell(at(c, m, [0, 0, 0]), m, [7, 7.8, 6], NAVY, 2));
  // ноги обхватили верёвку
  const kn = [at(c, m, [7, 6.5, -8]), at(c, m, [7, -6.5, -8])], ft = [add(a.foot, [3, 1, 2 - a.kick * 2]), add(a.foot, [-3, 2, -1 + a.kick * 2])];
  for (const i of [0, 1]) { const s = i ? -1 : 1; o.push(cone(at(c, m, [1, s * 4, -2]), kn[i], 4.4, 3.8, NAVY, 1), cone(kn[i], ft[i], 3.7, 2.8, NAVY, 0.6), ell(add(ft[i], [0, 2, -1.6]), m, [5, 3, 2.6], LEA)); }
  // голова: маска, усы, кепка
  o.push(ell(hd, M, [8.4, 8.8, 9], SKIN, 0, (q) => {
    if (q[0] < 0.5) return null; const y = Math.abs(q[1]) - 3.5, z = q[2] - 1.4;
    if (Math.abs(z) < 3.1) { const e = hyp(y, z * 1.05); if (e < 2.25 + a.scare * 0.5) return hyp(q[1] - Math.sign(q[1]) * 3.5 - a.look[0] * 1.1, z - a.look[1] * 0.9) < 1.05 ? INK : hex('#fffbe8'); return INK; } return null; }));
  o.push(ell(at(hd, M, [8.6, 0, -1.6]), M, [2.7, 2.3, 2.2], R('#6a2832', '#b8583c', '#ec8a56', '#ffb484'), 0.8));
  if (a.worn) o.push(...lips(at(hd, M, [9.6, 0, -5.8]), M, 1, 1, 0.92)); else for (const s of [1, -1]) o.push(cone(at(hd, M, [8.4, 0, -4.4]), at(hd, M, [7.8, s * 5, -5.4]), 1.9, 2.1, HAIR, 0.6), cone(at(hd, M, [7.8, s * 5, -5.4]), at(hd, M, [6.6, s * 9.4, -2.2]), 2, 0.8, HAIR, 0.6));
  o.push(ell(at(hd, M, [-1, 0, 6]), M, [9.8, 10, 5.2], CAP, 1), ell(at(hd, M, [6.5, 0, 4.6]), M, [6.4, 7, 1.7], CAP, 0.6), ell(at(hd, M, [-1, 0, 11]), M, [1.7, 1.7, 1.4], GOLD));
  for (const s of [1, -1]) o.push(ell(at(hd, M, [0, s * 8.6, -1]), M, [2, 1.6, 2.6], SKIN, 0.5));
  // руки: одна держит верёвку, другая свободна
  for (const i of [0, 1]) { const s = i ? -1 : 1, sh = at(chest, m, [0, s * 7.6, 4]), g = i ? a.hand : at(a.hook, basis(0), [0, 1.5, 0]), d = [g[0] - sh[0], g[1] - sh[1], g[2] - sh[2]] as V3, l = hyp(d[0], d[1], d[2]), L = Math.max(11.5, l / 1.96), e = joint(sh, g, L, L, [i ? 0 : 0.2 * s, 0.4, -1]); o.push(cone(sh, e, 3.6, 3.1, STRIPE, 0.8, (q, n, p) => { void q; void n; return Math.sin((p[2] + p[0]) * 1.05) > 0 ? null : NAVY; }), cone(e, g, 3.1, 2.6, STRIPE, 0.5, (q, n, p) => { void q; void n; return Math.sin((p[2] + p[0]) * 1.05) > 0 ? null : NAVY; }), ell(g, m, [3.4, 3.4, 3.4], SKIN), cone(g, add(g, [d[0] / l * 4, d[1] / l * 4, d[2] / l * 4]), 1.8, 1.4, SKIN, 1)); }
  part('вор', o);
  // ларец на ремне: тот самый сундук
  const bc = at(c, m, [3, -12.5, -3]), lid = basis(a.yaw, -a.box * 1.3, a.roll); const bx = [cone(at(chest, m, [6.4, 5, 4]), at(bc, m, [2, 3, 5]), 1, 1, LEA), shape(bc, m, 14, box(3.6, 6.4, 3.4, 1.3), LEA, (q) => (Math.abs(Math.abs(q[1]) - 4) < 0.9 || Math.abs(q[1]) > 6.6 ? GOLD : hyp(q[1], q[2] - 2) < 1.5 ? GOLD : null)), shape(at(at(bc, m, [-4.5, 0, 5.2]), lid, [4.5, 0, 1]), lid, 12, box(3.6, 6.4, 0.7, 1.3), LEA, (q) => (Math.abs(Math.abs(q[1]) - 4) < 0.9 || Math.abs(q[1]) > 6.6 ? GOLD : null))];
  return [...o, ...part('ларец', bx)];
}
/** Верёвка: от края картины через его кулак и дальше вниз; хвост колышется. */
export function rope(P: V3[]): Prim[] {
  const end = P[P.length - 1], tw = (_q: V3, _n: V3, p: V3) => (Math.sin(p[2] * 1.5 + p[0] * 1.1) > 0.35 ? [ROPE[0], ROPE[0], ROPE[1], ROPE[2]] : null);
  const o = P.slice(1).map((b, i) => cone(P[i], b, 1.55, 1.55, ROPE, 0.4, tw)); o.push(ell(end, basis(0), [2.6, 2.6, 3], ROPE)); return part('верёвка', o);
}
const HULL = R('#14203a', '#3a5068', '#86a4a0', '#eafcd8'), HULL2 = R('#0c1428', '#24344e', '#4a6a78', '#96b8a8'), GLOW = R('#6a9a2a', '#b8e85a', '#f0ffa8', '#ffffff');
export interface Ship { p: V3; m: M3; k: number; spin: number; gas: number; al: { up: number; x: number; hands: number; scare: number; look: number; hide: number } }
/** Тарелка: два яруса, заклёпки, огни, люк снизу и живой пришелец в кабине. gas — сияние люка. */
export function saucer(a: Ship): Prim[] {
  const { p: c, m, k, spin, al } = a, o: Prim[] = [], ang = (q: V3) => Math.atan2(q[1], q[0]);
  o.push(ell(c, m, [13.5 * k, 13.5 * k, 3.1 * k], HULL, 0, (q) => { const r = hyp(q[0], q[1]) / k, z = q[2] / k, w = (ang(q) * 12) / Math.PI + spin, f = w - Math.floor(w); if (r > 10.6 && Math.abs(z) < 1.5) return Math.abs(f - 0.5) < 0.3 ? [hex('#ffe060'), hex('#ff6a4a'), hex('#7af0c8')][((Math.floor(w) % 3) + 3) % 3] : HULL2; if (z > 0 && Math.abs(r - 9.9) < 0.3) return HULL2; if (z > 0 && Math.abs(f - 0.5) < 0.09 && r > 6) return HULL2; return null; }));
  o.push(ell(at(c, m, [0, 0, -2.4 * k]), m, [8.2 * k, 8.2 * k, 3.4 * k], HULL2, 0.8 * k), ell(at(c, m, [0, 0, -5 * k]), m, [4.4 * k, 4.4 * k, 1.5 * k], a.gas > 0.5 ? GLOW : GOLD, 0.3));
  o.push(shape(at(c, m, [0, 0, 2.7 * k]), m, 9 * k, (f, s, u) => hyp(hyp(f, s) - 7 * k, u) - 1.1 * k, GOLD));
  if (k > 1.3) for (let i = 0; i < 10; i++) { const w = (i / 10) * 6.283 + spin * 0.26; o.push(ell(at(c, m, [Math.cos(w) * 9 * k, Math.sin(w) * 9 * k, 2.15 * k]), m, [0.7 * k, 0.7 * k, 0.5 * k], GOLD)); }
  part('тарелка', o);
  const h = at(c, m, [0.4 * k, al.x * k, (5.6 + al.up - al.hide * 3.4) * k]), H2 = { f: m.f, s: m.s, u: m.u }, g: Prim[] = [ell(at(h, H2, [0, 0, -4 * k]), m, [2 * k, 2.2 * k, 3 * k], GRN, 1), ell(h, m, [3.3 * k, 4 * k, 3 * k], GRN, 0.6, (q) => {
    if (q[0] < 0) return null; const y = Math.abs(q[1]) / k - 1.75, z = q[2] / k, e = hyp(y * 0.9 + z * 0.25, z * 0.8); if (e < 1.15 + al.scare * 0.35) return hyp(y + 0.3 - al.look * 0.3 * Math.sign(q[1]), z - 0.5) < 0.42 ? hex('#fffbe8') : INK; const mw = 0.7 + al.scare * 0.2, mz = z + 1.85; if (Math.abs(q[1]) / k < mw && Math.abs(mz) < 0.3 + al.scare * 0.45) return INK; return null; })];
  for (const s of [1, -1]) { const t = at(h, m, [0, s * 2.2 * k, 4.6 * k]); g.push(cone(at(h, m, [0, s * 1.4 * k, 2.2 * k]), t, 0.5 * k, 0.4 * k, GRN, 0.3), ell(t, m, [0.95 * k, 0.95 * k, 0.95 * k], GLOW)); const sh = at(h, m, [0.6 * k, s * 2 * k, -3.4 * k]), hn = at(at(c, m, [0, 0, 5.4 * k]), m, [mix(3, 5.4, al.hands) * k, s * mix(3.2, 3.6, al.hands) * k, mix(-2, 0.8, al.hands) * k]); g.push(cone(sh, hn, 0.8 * k, 0.7 * k, GRN, 0.4), ell(hn, m, [0.8 * k, 1.35 * k, 1.35 * k], GRN)); }
  return [...o, ...part('пришелец', g)];
}
/** Стекло кабины: рисуется поверх, пришелец виден сквозь него. */
export function dome(px: Px, a: Ship): void {
  const c = at(a.p, a.m, [0, 0, 4 * a.k]), q = project(c), r = 7 * a.k * q[3], top = project(at(a.p, a.m, [0, 0, 10.6 * a.k])), dx = top[0] - q[0], dy = top[1] - q[1], l = hyp(dx, dy) || 1, near = q[2] - 7.4 * a.k;
  for (let y = Math.floor(q[1] - r); y <= q[1] + r; y++) for (let x = Math.floor(q[0] - r); x <= q[0] + r; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const X = x - q[0], Y = y - q[1], d = hyp(X, Y); if (d > r || (X * dx + Y * dy) / l < -r * 0.2 || px.z[y * W + x] < near) continue; if (d > r - 1.3) px.set(x, y, hex('#c8ffd8')); else if (hyp(X + r * 0.42, Y + r * 0.42) < r * 0.17 || (Math.abs(d - r * 0.76) < 0.9 && X > 0 && Y < -r * 0.1 && Y > -r * 0.6)) px.set(x, y, hex('#ffffff')); else px.blend(x, y, hex('#8affc8'), 0.2); }
}
const ROCK = R('#0e2632', '#1c4850', '#34705f', '#7cac6a'), SNOW = R('#4a7a78', '#8ab49a', '#e4f0c0', '#ffffff');
/** Украденная гора: стоит на c, рост h. */
export function mountain(c: V3, h: number, tilt = 0): Prim[] {
  const m = basis(Math.PI / 2, 0, tilt), o: Prim[] = [], d = (top: number) => (q: V3, _n: V3, p: V3): Ramp | null => { void q; const z = (p[0] - c[0]) * m.u[0] + (p[1] - c[1]) * m.u[1] + (p[2] - c[2]) * m.u[2]; return z > h * top + Math.sin(p[0] * 2.2) * h * 0.05 ? SNOW : Math.sin(p[0] * 1.3 + z * 0.35) > 0.72 ? [ROCK[0], ROCK[0], ROCK[1], ROCK[2]] : null; };
  for (const [x, y, k, w] of [[0, 0, 1, 0.3], [-0.24, 0.05, 0.6, 0.2], [0.25, 0.08, 0.52, 0.2], [0.1, 0.18, 0.36, 0.17]]) o.push(cone(at(c, m, [y * h, x * h, h * w * 0.62]), at(c, m, [y * h * 0.5, x * h * 0.8, h * k]), h * w * 0.62, h * 0.035, ROCK, 0.8, d(0.66)));
  return part('гора', o);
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
