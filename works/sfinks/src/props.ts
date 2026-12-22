// Зеркальце и «Грустный горшок» из нашего музея: целый и в осколках.
import { add, at, basis, cone, ell, hyp, mix, part, shape, type Dec, type M3, type Prim, type Ramp, type V3 } from '../engine/all';
import { CLAY, CREAM, GOLD, INK, NAVY, RED } from './paint';
export function mirror(c: V3, m: M3, face: Dec): Prim[] { return part('зеркало', [shape(c, m, 36, (f, s, u) => Math.max(hyp(s, u / 1.15) - 24, Math.abs(f) - 2.4) * 0.85, GOLD, (q, n, p) => (Math.abs(q[0]) > 1 && hyp(q[1], q[2] / 1.15) < 20 ? face([q[0], q[1] / 1.3, q[2] / 1.3], n, p) : null)), cone(at(c, m, [0, 0, -26]), at(c, m, [0, 0, -56]), 3, 3.6, GOLD), ell(at(c, m, [0, 0, -58]), m, [4.6, 4.6, 4.6], RED)]); }
export const PK = 0.27; // размер горшка
const prof = (u: number) => (u > 52 ? 19 + (u - 52) * 0.75 : u > 26 ? 19 + Math.pow((52 - u) / 26, 1.6) * 26 : 45 * Math.sqrt(Math.max(0, 1 - Math.pow((26 - u) / 108, 2))));
export interface Mood { x: number; y: number; fear: number; mad: number } // куда смотрит, испуг, злость
const body = (f: number, s: number, u: number) => Math.max(hyp(f, s) - prof(Math.max(-78, Math.min(74, u / PK))) * PK, Math.abs(u + 2 * PK) - 76 * PK, u > 62 * PK ? 11 * PK - hyp(f, s) : -1) * 0.75;
const deco = (d: Mood): Dec => (q0) => {
  const u = q0[2] / PK, a = Math.atan2(q0[1], q0[0]); if (Math.abs(u - 34) < 3 || Math.abs(u + 26) < 3 || u > 66) return NAVY;
  if (u > -23 && u < 31) { const x = a * 40, z = u - 6, s = x > 0 ? 1 : -1, e = Math.abs(x) - 15, R = 8.5 + d.fear * 2.5, g = hyp(e, z - 5); if (g < R) return hyp(x - s * 15 - d.x * 4, z - 5 - d.y * 4) < 3.8 - d.fear ? INK : CREAM[2]; if (g < R + 1.8) return INK; if (hyp(x / (6 + d.mad * 5), (z + 15 + (d.mad * x * x) / 30) / (5 - d.mad * 2.6 + d.fear * 2)) < 1) return INK; if (Math.abs(z - 20 + (Math.abs(x) - 15) * (0.35 - d.mad * 1.1)) < 2.2 && Math.abs(e) < 9) return NAVY; }
  if (u < -30 && u > -54) return (Math.floor((a * 45 + 200) / 11) + Math.floor(u / 10)) & 1 ? NAVY : null; return null;
};
/** Целый горшок: c — середина, дно на 34 ниже, край на 31 выше. */
export function pot(c: V3, m: M3, d: Mood, y = 1): Prim[] {
  const n: M3 = { f: m.f, s: m.s, u: m.u }, o: Prim[] = [{ ...shape(c, n, 38, (f, s, u) => body(f * Math.sqrt(y), s * Math.sqrt(y), u / y) * Math.min(1, y), CLAY, (q, a, b) => deco(d)([q[0], q[1], q[2] / y], a, b)) }], h = (s: number, u: number) => at(c, m, [0, s * PK, u * PK * y]); let a = h(20, 58);
  for (let i = 1; i <= 8; i++) { const t = i / 8, b = h(20 + Math.sin(t * Math.PI * 0.93) * 34 + t * 21, 58 - t * 42); o.push(cone(a, b, 6 * PK, 6 * PK, CLAY, 1)); a = b; } return part('горшок', o);
}
const MUD: Ramp = [CLAY[0], CLAY[0], CLAY[1], CLAY[1], CLAY[1]];
/** Восемь черепков: четыре дольки вокруг, верх и низ. */
export const SHARD = Array.from({ length: 8 }, (_, i) => { const a = (i % 4) * (Math.PI / 2) + 0.5 + (i > 3 ? 0.6 : 0), z = i > 3 ? 1 : 0; return { a, b: a + Math.PI / 2, z, mid: [Math.cos(a + Math.PI / 4) * 21 * PK, Math.sin(a + Math.PI / 4) * 21 * PK, (z ? 36 : -33) * PK] as V3 }; });
/** Черепок i серединой в точке p; горшок целый, когда p = c + середина. */
export function shard(i: number, p: V3, m: M3, d: Mood): Prim[] {
  const S = SHARD[i], c = at(p, m, [-S.mid[0], -S.mid[1], -S.mid[2]]), D = deco(d);
  return part('черепок', [{ ...shape(c, m, 38, (f, s, u) => Math.max(body(f, s, u), prof(Math.max(-78, Math.min(74, u / PK))) * PK * 0.62 - 1 - hyp(f, s)), CLAY, (q, n, w) => (hyp(q[0], q[1]) < prof(Math.max(-78, Math.min(74, q[2] / PK))) * PK - 1.4 ? MUD : D(q, n, w))), cuts: [{ n: [Math.sin(S.a), -Math.cos(S.a), 0], d: 0 }, { n: [-Math.sin(S.b), Math.cos(S.b), 0], d: 0 }, { n: [0, 0, S.z ? -1 : 1], d: (S.z ? -7 : 7) * PK }] }]);
}
void add; void basis; void mix;
