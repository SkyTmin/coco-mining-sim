// Вещи и помощники: цилиндр с настоящей дыркой, палочка, кролик-хозяин цилиндра, голуби, мыши в первом ряду.
import { add, at, basis, clamp, cone, cross, ell, hex, hyp, mix, mixV, norm, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { BAND, BLACK, INK, PINK, WHITE } from './hero';
import { GOLD, h2 } from './world';
import type { Quad } from './mesh';

const R = (...h: string[]): Ramp => h.map(hex), GD = GOLD as Ramp;
export interface Hat { c: V3; m: M3 } // c — середина полей, m.u — от полей к донышку
export const HAT = { r: 12.6, h: 23, w: 19.5 };
const LIN = R('#5a0830', '#a01238', '#e8323e', '#ff7a5a'), DEEP: RGB[] = ['#0a0626', '#16104a', '#2a1c78'].map(hex);
/** Цилиндр полый: внутри алый атлас, а глубже небо со звёздами, дна нет. T — секунда, open — светится ли нутро. */
export function hatPrims(h: Hat, T: number, open = 0): Prim[] {
  const { r, h: H1, w } = HAT;
  const fn = (x: number, y: number, z: number): number => {
    const d = hyp(x, y), R0 = r - 1.4 * Math.sin(clamp(z / H1) * Math.PI) + clamp(z / H1) * 0.9, out = Math.max(d - R0, z - H1, -z - 0.6), inn = Math.max(d - R0 + 1.9, z - H1 + 1.4);
    const curl = (y * y) / (w * w) * 3.6, bz = z - curl + 0.4, brim = Math.max(d - w, Math.abs(bz) - 1.25, r - 1.9 - d);
    return Math.min(Math.max(out, -inn), brim) * 0.72;
  };
  const dec: Dec = (q, n) => {
    const d = hyp(q[0], q[1]), z = q[2], a = Math.atan2(q[1], q[0]);
    if (d < r - 0.8 && z < H1 - 1.2) { if (z < 5.5) return LIN; if (z < 6.6) return GD[2]; const s = h2(Math.floor(a * 7 + 60), Math.floor(z * 0.8)); return s > 0.86 ? (Math.sin(T * 3.14 + s * 90) > 0 ? GD[3] : GD[2]) : open > 0.5 && z < 9 ? GD[1] : DEEP[z < 10 ? 2 : z < 15 ? 1 : 0]; }
    if (z > 2.2 && z < 8.2 && d < r + 2) return z < 3 || z > 7.4 ? GD : BAND; if (d > w - 1.5) return GD; void n; return null;
  };
  const out: Prim[] = [{ ...shape(h.c, h.m, 31, fn, BLACK, dec), g: 'цилиндр' }];
  // карта за лентой
  out.push({ ...shape(at(h.c, h.m, [r - 1, 5.5, 7.6]), basis(0.36, -0.08, 0.3, h.m), 9, (x, y, z) => Math.max(Math.abs(x) - 0.5, Math.abs(y) - 3.4, Math.abs(z) - 5) * 0.8, WHITE, (q) => (hyp(Math.abs(q[1]) - 0.9, q[2] - 2) < 1.05 || (Math.abs(q[1]) < 1.9 - (1.6 - q[2]) * 0.8 && q[2] < 1.9 && q[2] > -1) ? BAND[1] : null)), g: 'цилиндр' });
  return out;
}
export function wandPrims(o: V3, d: V3, L = 34, glow = 0): Prim[] {
  const p = (s: number): V3 => add(o, d, s), out: Prim[] = [cone(p(-9), p(L - 9), 1.25, 1.25, BLACK), cone(p(-9), p(-4.5), 1.6, 1.6, WHITE), cone(p(L - 13.5), p(L - 9), 1.6, 1.6, WHITE), cone(p(-4.3), p(-3.6), 1.9, 1.9, GD), cone(p(L - 14.4), p(L - 13.7), 1.9, 1.9, GD)];
  if (glow > 0.05) out.push({ ...ell(p(L - 8.6), basis(0), [2 + glow * 2, 2 + glow * 2, 2 + glow * 2], [GD[2] as RGB, GD[3] as RGB, GD[4] as RGB, GD[4] as RGB]), flat: true });
  return out.map((q) => ({ ...q, g: 'палочка' }));
}

// ——— кролик: круглый, белый, вечно недоволен ———
const BUN = R('#b87a9c', '#efc4d0', '#fff3ee', '#ffffff'), BINK = hex('#4a1640');
export interface Bun { c: V3; m: M3; s: number; ear: [number, number]; lid: number; gx: number; brow: number; mouth: number; paws: [V3, V3] | null; body: number; chew: number }
export function bunPrims(b: Bun): Prim[] {
  const s = b.s, m = b.m, P = (x: number, y: number, z: number): V3 => at(b.c, m, [x * s, y * s, z * s]), E = (x: number, y: number, z: number, r: V3, mat: Ramp = BUN, k = 0, dec?: Dec, mm = m): Prim => ell(P(x, y, z), mm, [r[0] * s, r[1] * s, r[2] * s], mat, k * s, dec);
  const face: Dec = (q0) => {
    const x = q0[0] / s, y = q0[1] / s, z = q0[2] / s; if (x < 1) return null; const sg = y > 0 ? 1 : -1, u = (Math.abs(y) - 4.6) / 2.5, v = (z - 1.2) / 3;
    if (Math.abs(u) < 1.2 && Math.abs(v) < 1.2) { const d = hyp(u, v); if (d > 1.15) return null; const cut = 1 - b.lid * 1.7 + u * -b.brow * 0.35; if (v > cut) return v < cut + 0.32 ? BINK : BUN; if (d > 1) return BINK; const iu = u * sg - b.gx * 0.4; if (hyp(iu + 0.3, v - 0.35) < 0.26) return WHITE[3]; return hyp(iu, v) < 0.78 ? BINK : hex('#e0364a'); }
    return null;
  };
  const out: Prim[] = [E(0, 0, 0, [8.6, 9.6, 8.6], BUN, 0, face)];
  for (const q of [1, -1]) out.push(E(6.6, q * 2.2, -2.8, [3, 3, 2.5], BUN, 0.8), E(1.5, q * 7.4, -3, [4, 3.8, 4], BUN, 2));
  out.push(E(9.3, 0, -1.2, [1, 1.5, 1], PINK), ...(b.mouth > 0.05 ? [E(8, 0, -5.4 - b.mouth, [2, 1.7, 0.5 + b.mouth * 1.9], [BINK, BINK, BINK, BINK] as Ramp)] : []));
  out.push({ ...cone(P(8.4, 0.75, -4.4 + b.chew * 0.5), P(8.6, 0.75, -6.4 + b.chew * 0.5), 0.8 * s, 0.8 * s, WHITE) }, { ...cone(P(8.4, -0.75, -4.4 + b.chew * 0.5), P(8.6, -0.75, -6.4 + b.chew * 0.5), 0.8 * s, 0.8 * s, WHITE) });
  for (const q of [1, -1]) out.push(cone(P(8.2, q * 2.2, 5 - b.brow * 1.6), P(6.8, q * 6.6, 5 + b.brow * 1.5), 0.85 * s, 0.6 * s, [BINK, BINK, BINK, BINK] as Ramp));
  for (const i of [0, 1]) { const q = i ? -1 : 1, e = b.ear[i], a: V3 = P(-1, q * 4, 7), mid = P(-1.6 + Math.abs(e) * 1, q * (5 + e * 5), 17 - Math.abs(e) * 2), tip = P(-1 + Math.abs(e) * 4, q * (5.4 + e * 13), 26 - Math.abs(e) * 13); out.push(cone(a, mid, 2.6 * s, 3.6 * s, BUN, 1), cone(mid, tip, 3.6 * s, 1.8 * s, BUN, 1), cone(add(a, m.f, 1.9 * s), add(mid, m.f, 2.5 * s), 1.2 * s, 1.9 * s, PINK), cone(add(mid, m.f, 2.5 * s), add(mixV(mid, tip, 0.7), m.f, 2 * s), 1.9 * s, 1 * s, PINK)); }
  if (b.body > 0) { out.push(E(-0.6, 0, -13, [7.6, 8.4, 9], BUN, 3)); out.push(E(7, 0, -8.6, [1.6, 1.8, 1.6], BAND)); for (const q of [1, -1]) out.push(shape(P(6.8, q * 3.6, -8.6), m, 5 * s, (x, y, z) => Math.max(Math.abs(x) - 1.2 * s, Math.abs(z) - (0.9 + clamp((q * y / s + 2.6) / 5.2) * 2.2) * s, Math.abs(y) - 2.6 * s) * 0.7, BAND)); }
  if (b.body > 1) for (const q of [1, -1]) out.push(E(3, q * 5.4, -21.4, [6.6, 3.4, 2.4], BUN, 1));
  if (b.paws) for (const i of [0, 1]) { const p = b.paws[i], q = i ? -1 : 1; if (b.body > 0) out.push(cone(P(2, q * 6.6, -9), p, 2.6 * s, 2.4 * s, BUN, 1)); out.push(ell(p, m, [2.8 * s, 3 * s, 2.5 * s], BUN, 0.5)); }
  return out.map((p) => ({ ...p, g: 'кролик' }));
}

// ——— голуби ———
const DOVE = R('#7f8fc8', '#cfd8f6', '#ffffff', '#ffffff');
export interface Dove { p: V3; d: V3; f: number; fold: number; s: number }
export const doveM = (b: Dove): M3 => { const f = norm(b.d), s = norm(cross([0, 0, 1], f)); return { f, s, u: cross(f, s) }; };
export function dovePrims(b: Dove, i: number): Prim[] {
  const m = doveM(b), s = b.s, sit = b.fold, o = b.p, P = (x: number, y: number, z: number) => at(o, m, [x * s, y * s, z * s]);
  const hd = P(5.4 - sit * 1.6, 0, 1.6 + sit * 3.4), out: Prim[] = [ell(o, sit > 0.5 ? basis(0, 0.5, 0, m) : m, [6.4 * s, 3.4 * s, 3.4 * s], DOVE, 1), ell(hd, m, [2.9 * s, 2.7 * s, 2.7 * s], DOVE, 1, (q) => (hyp(q[0] / s - 1, q[2] / s - 0.6) < 0.85 && Math.abs(q[1] / s) > 1.4 ? INK : null)), cone(add(hd, m.f, 2.3 * s), add(hd, add([0, 0, 0], m.f, 4.6 * s), 1), 1.1 * s, 0.3 * s, GD)];
  if (sit > 0.5) for (const q of [1, -1]) out.push(ell(P(-0.8, q * 2.8, 0.2), basis(0, 0.5, 0, m), [5.6 * s, 1.4 * s, 2.7 * s], DOVE));
  return out.map((p) => ({ ...p, g: 'голубь' + i }));
}
/** Крылья и хвост — перья из тонких листов. */
export function doveQuads(b: Dove): Quad[] {
  const m = doveM(b), s = b.s, out: Quad[] = [], P = (x: number, y: number, z: number) => at(b.p, m, [x * s, y * s, z * s]), uv: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  if (b.fold > 0.5 && b.d[2] > 0.7) return out;
  out.push({ p: [P(-4, 1.4, 0.4), P(-4, -1.4, 0.4), P(-12, -4.4, 0.2 - b.fold * 4), P(-12, 4.4, 0.2 - b.fold * 4)], uv });
  if (b.fold < 0.5) { const a = Math.sin(b.f) * 0.95 + 0.2, a2 = a + Math.sin(b.f - 1.1) * 0.7; for (const q of [1, -1]) { const y1 = 2 + Math.cos(a) * 6.6, z1 = 1 + Math.sin(a) * 6.6, y2 = y1 + Math.cos(a2) * 8.4, z2 = z1 + Math.sin(a2) * 8.4; out.push({ p: [P(4.2, q * 1.6, 1.2), P(5.6, q * y1, z1), P(-3.4, q * y1, z1), P(-4.6, q * 1.6, 0.6)], uv }, { p: [P(5.6, q * y1, z1), P(2.6, q * (y1 + (y2 - y1) * 0.62), z1 + (z2 - z1) * 0.62), P(-3.6, q * (y1 + (y2 - y1) * 0.5), z1 + (z2 - z1) * 0.5), P(-3.4, q * y1, z1)], uv }, { p: [P(2.6, q * (y1 + (y2 - y1) * 0.62), z1 + (z2 - z1) * 0.62), P(-3.4, q * (y2 + 1), z2 + Math.sin(a2)), P(-5.4, q * (y1 + (y2 - y1) * 0.78), z1 + (z2 - z1) * 0.78), P(-3.6, q * (y1 + (y2 - y1) * 0.5), z1 + (z2 - z1) * 0.5)], uv }); } }
  return out;
}

// ——— мыши: первый ряд, видны спины ———
const MOUSE = [R('#1c0a30', '#2f1444', '#5a2a5c', '#e08a68'), R('#180c38', '#281a50', '#4a3474', '#c890a0'), R('#260a24', '#44162e', '#6e2a38', '#f0a058')];
const MEAR = R('#4a1436', '#862a4a', '#c85a5a', '#ffa878'), HATS = [BAND, R('#04323a', '#0a6058', '#149a78', '#5fdc9c'), GD];
export interface Mouse { x: number; y: number; z: number; s: number; tint: number; yaw: number; nod: number; ears: number; clap: number; arms: number; hat: number; hop: number }
export const MOUSE_INK = hex('#14041c');
export function mousePrims(q: Mouse, i: number): Prim[] {
  const s = q.s, m = basis(-Math.PI / 2 + q.yaw, 0.08 + q.nod, 0), c: V3 = [q.x, q.y, q.z + q.hop], P = (x: number, y: number, z: number, o = c) => at(o, m, [x * s, y * s, z * s]), M1 = MOUSE[q.tint], b0 = basis(-Math.PI / 2), out: Prim[] = [];
  out.push(ell(add(c, [0, 2, -15 * s]), b0, [8 * s, 10 * s, 10.5 * s], M1, 2)); out.push(ell(c, m, [8.6 * s, 8.4 * s, 7.8 * s], M1, 1)); out.push(cone(P(5, 0, -1.5), P(13, 0, -2.5), 4.4 * s, 1.5 * s, M1, 1.5), ell(P(14, 0, -2.4), m, [1.7 * s, 1.7 * s, 1.6 * s], MEAR));
  for (const k of [1, -1]) { const e = basis(k * 0.3, 0, k * -(0.35 + q.ears * 0.35), m), ec = P(-0.6, k * 7.4, 8.4 + q.ears * 1.4); out.push(ell(ec, e, [1.7 * s, 6 * s, 6.3 * s], M1, 0.6), ell(at(ec, e, [1.2 * s, 0, 0]), e, [1.3 * s, 4.4 * s, 4.7 * s], MEAR)); }
  if (q.arms > 0.05) for (const k of [1, -1]) { const a = add(c, [k * 8 * s, 0, -9 * s]), gap = (0.6 + 0.4 * Math.sin(q.clap)) * 6 * s, e: V3 = add(c, [k * mix(9, gap / s + 1.5, q.arms) * s, -7 * s, mix(-10, 3, q.arms) * s]); out.push(cone(a, e, 2.2 * s, 1.8 * s, M1, 1), ell(e, b0, [2.4 * s, 2.4 * s, 2.6 * s], MEAR)); }
  if (q.hat === 1) { const o = P(-1, 0, 7.4); out.push(ell(o, m, [7.4 * s, 7.4 * s, 1.2 * s], HATS[0]), ell(at(o, m, [0, 0, 2 * s]), m, [4.6 * s, 4.6 * s, 4.4 * s], HATS[0])); }
  if (q.hat === 2) { const o = P(-2, 6, 8.4); for (const k of [1, -1]) out.push(ell(at(o, m, [0, k * 3 * s, 0]), m, [1.4 * s, 3 * s, 2.3 * s], HATS[2])); out.push(ell(o, m, [1.8 * s, 1.6 * s, 1.6 * s], HATS[2])); }
  if (q.hat === 3) { const o = P(0, 0, 6.6); out.push(cone(o, at(o, m, [0, 0, 11 * s]), 4.4 * s, 0.6 * s, HATS[1], 0, (_a, _b, w) => (Math.sin(w[2] * 1.7) > 0.3 ? GD : null)), ell(at(o, m, [0, 0, 11.4 * s]), m, [1.8 * s, 1.8 * s, 1.8 * s], HATS[0])); }
  const rim = (r: Ramp): Dec => (_q, n) => r[n[2] > 0.72 || -n[1] > 0.55 ? 3 : n[2] > 0.3 ? 2 : n[2] > -0.35 ? 1 : 0];
  return out.map((p) => ({ ...p, g: 'мышь' + i, noShadow: true, dec: p.dec ?? (p.mat === M1 ? rim(M1) : undefined) }));
}
export const MICE: [number, number, number, number, number, number][] = [ // x, y, высота, размер, цвет, шапка
  [-75, 86, 32, 1.12, 0, 0], [-50, 94, 21, 1.02, 1, 2], [-26, 88, 15, 0.98, 2, 0], [-2, 97, 7, 0.76, 0, 3], [21, 88, 13, 0.96, 1, 1], [46, 94, 20, 1.04, 2, 0], [71, 86, 31, 1.12, 0, 2],
];
void sub;
