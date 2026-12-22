// Кости рекса. Те же суставы, что у живого, поэтому поза узнаётся сразу: он так и остался тянуться.
import { add, at, basis, cone, cross, dir, ell, hyp, inv, len, mix, mixV, norm, part, sub, type Dec, type Prim, type V3 } from '../engine/all';
import { h2, INK, R } from './paint';
import { grow, HS, type Joints, type RexPose } from './rex';
export const BONE = R('#84506c', '#cc9888', '#f4d4a8', '#fff4d8', '#ffffff'), BONED = R('#542c50', '#885468', '#c89484', '#ecc8a0', '#fff0d0');
const FARB = R('#2c1444', '#442454', '#5c3460', '#74486c', '#8c5c78');
const HOLE = R('#1c0c30', '#1c0c30', '#241038', '#301848');
/** Где висит фонарь: его свет ложится мятой на всё, что к нему повёрнуто. */
export const LAMP: { p: V3; on: number } = { p: [0, 0, 0], on: 0 };
const COLD = R('#1c6c94', '#30b4b4', '#84f4d0', '#d4ffec', '#ffffff');
const COLD2 = R('#54a0a0', '#84dcc4', '#c4f8d8', '#f0fff0', '#ffffff');
/** Свет фонаря: 0 нет, 1 слабый, 2 сильный. */
const near = (n: V3, p: V3): number => { if (!LAMP.on) return 0; const v = sub(LAMP.p, p), l = len(v); return (LAMP.on - 1) * 3 + ((n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / l + 0.25) * 1.9 - l / 44 + (h2(Math.floor(p[0]), Math.floor(p[2]), 31) - 0.5) * 0.12; };
export const cold = (n: V3, p: V3): typeof COLD | null => { const g = near(n, p); return g > 0.95 ? COLD2 : g > 0.3 ? COLD : null; };
const crack: Dec = (_q, n, p) => cold(n, p) ?? (h2(Math.floor(p[0] / 2), Math.floor(p[2] / 2 + p[1] * 0.3), 9) > 0.94 ? BONED : null);
export function bones(j: Joints, P: RexPose): Prim[] {
  const o: Prim[] = [], B = j.B, side = B.s, hm = j.hm, jm = j.jm;
  /** Кость: тонкая посередине, с шишками на концах. */
  const bone = (g: string, a: V3, b: V3, r: number) => { const m = mixV(a, b, 0.5); o.push(...part(g, [cone(a, m, r * 1.35, r * 0.8, BONE, 1.5, crack), cone(m, b, r * 0.8, r * 1.25, BONE, 1.5, crack), ell(add(a, side, r * 0.6), B, [r * 1.3, r * 1.2, r * 1.3], BONE, 2, crack), ell(add(b, side, -r * 0.5), B, [r * 1.3, r * 1.2, r * 1.3], BONE, 2, crack)])); };
  // позвонки цепочкой с остистыми отростками
  const ch: [V3, number][] = [[j.T[0], 1.2], [j.T[1], 1.8], [j.T[2], 2.6], [j.T[3], 3.6], [add(j.T[4], [0, 0, 1], 7), 4.8], [add(j.hip, dir(B, [-10, 0, 10])), 5.8], [add(j.gut, dir(B, [-15, 0, 6])), 5.8], [add(j.ch, dir(B, [-13, 0, 6])), 5.4], [add(j.nk, dir(B, [-7, 0, 2])), 4.8], [add(j.hc, dir(hm, [-15, 0, -4])), 4.4]];
  for (let i = 0; i < ch.length - 1; i++) { const [a, ra] = ch[i], [b, rb] = ch[i + 1], L = len(sub(b, a)), n = Math.max(2, Math.round(L / (mix(ra, rb, 0.5) * 1.9))), f = norm(sub(b, a)), up = norm(cross(f, side)); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, r = mix(ra, rb, u), c = mixV(a, b, u); o.push(...part('хребет', [cone(add(c, f, -r * 0.55), add(c, f, r * 0.55), r * 0.95, r * 0.95, BONE, 0, crack), cone(c, add(add(c, up, r * 2.5), f, -r * 0.5), r * 0.62, r * 0.35, BONE, 1)])); } }
  // рёбра дугами от хребта к груди
  for (let i = 0; i < 7; i++) { const u = i / 6, top = mixV(ch[6][0], ch[7][0], u * 1.25 - 0.1), bot = mixV(add(j.gut, dir(B, [22, 0, -2])), add(j.ch, dir(B, [19, 0, -8])), u), wd = mix(17, 22, Math.sin(u * 2.6)); for (const e of [1, -1]) { let p = add(top, side, e * 3); for (let k = 1; k <= 6; k++) { const t = k / 6, c = mixV(top, bot, t), q = add(add(c, side, e * (Math.sin(t * Math.PI * 0.94) * wd + 2)), [0, 0, 1], -Math.sin(t * 3.14) * 4); o.push(...part('рёбра', [cone(p, q, 1.75 - t * 0.4, 1.7 - t * 0.45, e > 0 ? BONE : FARB, 0.3, e > 0 ? crack : undefined)])); p = q; } } }
  o.push(...part('таз', [cone(add(j.hip, dir(B, [-18, 7, 9])), add(j.hip, dir(B, [9, 9, 12])), 5.5, 6.5, BONE, 2, crack), cone(add(j.hip, dir(B, [-3, 11, 6])), add(j.hip, dir(B, [14, 8, -18])), 3.6, 2.6, BONE, 3), cone(add(j.hip, dir(B, [-6, 11, 4])), add(j.hip, dir(B, [-22, 8, -14])), 3.2, 2, BONE, 3)]));
  j.legs.forEach(([r, k, a, b], i) => { bone('бедро', r, k, 5); bone('голень', add(k, side, i ? 0 : 1), a, 4.2); for (const s of [-2.6, 0, 2.6]) o.push(...part('стопа', [cone(add(a, side, s), add(b, side, s * 1.5), 2, 2.1, BONE, 0.6)])); for (const t of [-0.62, 0, 0.62]) { const d = norm(add(add([0, 0, 0], B.f, Math.cos(t)), side, Math.sin(t))), L = t ? 16 : 20; let p = add(b, d, 1); for (const u of [0.42, 0.75, 1]) { const q = add(add(b, d, L * u), [0, 0, 1], u < 0.5 ? 1.5 : -1); o.push(...part('стопа', [cone(p, q, 2.6, 2, BONE, 0.2), ell(q, B, [2.6, 2.6, 2.4], BONE, 0.5)])); p = q; } o.push(...part('стопа', [cone(p, add(add(p, d, 9), [0, 0, 1], -2.5), 2.4, 0.5, BONED, 0)])); } });
  j.arms.forEach(([s, e, h], i) => { bone('рука', s, e, 2.3); bone('рука', e, h, 2); const f = norm(sub(h, e)), up = norm(cross(f, cross([0, 0, 1], f))), sd = cross(up, f); if (!i) o.push(...part('лопатка', [cone(s, add(s, dir(B, [-26, 2, 14])), 3.6, 3, BONE, 1)])); for (const k of [1, -1]) { const g = norm(add(add(f, sd, k * 0.5), up, 0.08)), a = add(h, sd, k * 1.8), b = add(a, g, 8), c = add(b, norm(add(g, up, 0.25)), 5); o.push(...part('пальцы', [cone(a, b, 1.6, 1.3, BONE, 0.3, crack), ell(b, B, [1.9, 1.9, 1.9], BONE, 0.4), cone(b, c, 1.4, 1.2, BONE, 0.3, crack), cone(c, add(c, norm(add(g, up, -0.4)), 6), 1.7, 0.4, BONED, 0)])); } });
  // череп: окна, глазница, зубы
  const H = (x: number, y: number, z: number): V3 => at(j.hc, hm, [x, y, z]), J = (x: number, y: number, z: number): V3 => at(j.j0, jm, [x, y, z]), n0 = o.length;
  const sk: Dec = (_q, n, p) => { const q = inv(hm, sub(p, j.hc)), x = q[0], z = q[2], y = Math.abs(q[1]); if (y > 4) { if (hyp((x - 10.5) / 6.4, (z - 7.5) / 6.8) < 1) return HOLE; if (hyp((x - 24) / 6.4, (z - 2.6 + (x - 24) * 0.2) / 4.2) < 1) return HOLE; if (hyp((x + 6) / 4, (z - 1) / 6.4) < 1) return HOLE; if (hyp((x - 38) / 3, (z - 5) / 2.2) < 1) return HOLE; if (Math.abs(x - 17 - Math.sin(z) * 0.8) < 0.5 && z < 0) return BONED; } const cl = cold(n, p); if (cl) return cl; return h2(Math.floor(x / 2), Math.floor(z / 2), 11) > 0.93 ? BONED : BONE; };
  o.push(...part('череп', [ell(H(-1, 0, 4), hm, [16, 14.5, 14], BONE, 5, sk), cone(H(8, 0, 2), H(37, 0, 0.6), 12.4, 8.6, BONE, 6, sk), cone(H(4, 10, 15.5), H(17, 8.5, 13.5), 3.4, 2.6, BONE, 2, sk), cone(H(0, 10, -5), H(30, 6, -5.4), 4, 3.8, BONE, 3, sk)]));
  o.push(...part('челюсть', [cone(J(0, 9, -1), J(33, 3, -3.6), 4, 4.4, BONE, 2, crack), cone(J(0, -9, -1), J(33, -3, -3.6), 4, 4.4, BONED, 2)]));
  for (const e of [1, -1]) { for (let i = 0; i < 6; i++) { const x = 13 + i * 5, y = e * mix(9.5, 5.6, i / 5); o.push(...part('зубы', [cone(H(x, y, -7), H(x + 0.8, y, -11 - (i % 2) * 2.4), 1.9, 0.5, BONE)])); if (i > 1) o.push(...part('зубы', [cone(J(x - 1, y * 0.9, 0), J(x - 0.4, y * 0.9, 4 + (i % 2) * 1.6), 1.6, 0.5, BONE)])); } }
  for (let i = n0; i < o.length; i++) o[i] = grow(o[i], j.hc, HS);
  void INK; void P; return o;
}
