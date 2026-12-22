// Самое начало: бактерия и клетки. Ядро у клетки ведёт себя как глаз: с него и начинается характер.
import { add, basis, cone, ell, hyp, mix, mixV, norm, part, type Dec, type Prim, type V3 } from '../engine/all';
import { S } from './beast';
import { BLUE, CREAM, GREEN, INK, PINK, RED, TEAL, YEL } from './paint';
const FR = basis(Math.PI / 2, 0.1);
/** Палочка с жгутиками. a — курс на экране, len — вытянулась перед делением. */
export function germ(c: V3, a: number, g: number, t: number, spin: number): Prim[] {
  const f: V3 = [Math.cos(a), 0, Math.sin(a)], u: V3 = [-Math.sin(a), 0, Math.cos(a)], o: Prim[] = [];
  const dec: Dec = (_q, _n, p) => { const x = (p[0] - c[0]) * f[0] + (p[2] - c[2]) * f[2], y = (p[0] - c[0]) * u[0] + (p[2] - c[2]) * u[2]; const w = Math.sin(x * 0.55 + t * 3) * 3.4 * g; if (Math.abs(x) < 15 * g && (Math.abs(y - w) < 1.4 || Math.abs(y + w) < 1.4)) return RED; return Math.abs(y) > 7.4 * g ? BLUE : null; };
  o.push(...part('бактерия', [cone(add(c, f, -13 * g), add(c, f, 13 * g), 11 * g, 11 * g, TEAL, 0, dec)]));
  for (let i = -1; i <= 1; i++) { let p = add(add(c, f, -22 * g), u, i * 4 * g); for (let k = 1; k <= 7; k++) { const w = Math.sin(k * 1.05 - t * (spin ? 26 : 17) + i * (spin ? 2 : 0.25)) * (spin ? 8 : 4.5) * g * Math.min(1, k / 3), q = add(add(c, f, (-22 - k * 5.4 * (spin ? 0.7 : 1)) * g), u, i * (4 + (spin ? k * 1.5 : 0)) * g + w); o.push(...part('жгутик', [cone(p, q, 1.5 * g, 1.2 * g, YEL)])); p = q; } }
  for (let k = 0; k < 14; k++) { const x = -15 + (k % 7) * 5, e = k < 7 ? 1 : -1, b = add(add(c, f, x * g), u, e * 10 * g); o.push(...part('жгутик', [cone(b, add(add(b, u, e * 6 * g), f, Math.sin(t * 7 + k) * 1.6 * g), 0.9 * g, 0.6 * g, GREEN)])); }
  return o;
}
interface Blob { c: V3; r: number }
const L2: V3[] = [[-1, 0, 0.1], [1, 0, -0.1]], L4: V3[] = [[0, 0.3, 1], [0, -0.3, -1]], L8: V3[] = [[-0.3, 1, 0], [0.3, -1, 0]];
/** Восемь клеток из одной: s — сколько раз разделилась (0…3), w — насколько вытянулись в червя. */
export function cells8(o: V3, R: number, s: number, w: number, t: number, look: [number, number], lid: number, worm: V3): Prim[] {
  const bs: Blob[] = [], e = (k: number) => { const v = Math.min(1, Math.max(0, s - k)); return v * v * (3 - 2 * v); }, a = e(0), b = e(1), c = e(2), r = R * Math.pow(2, -(a + b + c) / 3), rot = t * 0.35;
  for (let i = 0; i < 8; i++) {
    let p: V3 = add(add(add([0, 0, 0], L2[i >> 2], r * 0.86 * a), L4[(i >> 1) & 1], r * 0.82 * b), L8[i & 1], r * 0.8 * c); const cs = Math.cos(rot * c), sn = Math.sin(rot * c); p = [p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2]];
    const k = i / 7, sp = S.червь.spine, j = Math.min(5, Math.floor((1 - k) * 6)), f = (1 - k) * 6 - j, hx = mix(sp[j][0], sp[j + 1][0], f), hz = mix(sp[j][1], sp[j + 1][1], f), hr = mix(sp[j][2], sp[j + 1][2], f), tx = i === 0 ? 48 : hx, tr = i === 0 ? 10 : hr;
    const B = basis(0.32), q = add(add(worm, B.f, tx), B.u, hz); bs.push({ c: mixV(add(o, p), add(q, [0, 0, Math.sin(t * 5 + i) * 2 * (1 - Math.abs(2 * w - 1))]), w), r: mix(r, tr, w) });
  }
  return part('клетка', bs.map((q, i) => ell(q.c, FR, [q.r, q.r, q.r], GREEN, 3 + w * 4, skin(q.r, i, t, look, lid, w))));
}
const PIN = [PINK, YEL, BLUE, PINK, YEL, BLUE, PINK, YEL];
const skin = (r: number, i: number, t: number, look: [number, number], lid: number, w: number): Dec => (q, n) => {
  const u = q[1] / r, v = q[2] / r, front = n[1] > 0; if (!front) return TEAL; const h = hyp(u, v); if (h > 0.84) return TEAL;
  const dx = u + look[0] * 0.3, dy = v - look[1] * 0.3, d = hyp(dx, dy), k = 1 - w * (i ? 1 : 0.35);
  if (d < 0.5 * k) { if (dy > 0.5 - lid * 1.02) return TEAL; if (hyp(dx - 0.1, dy - 0.12) < 0.1 * k) return CREAM; return d < 0.3 * k ? INK : CREAM; }
  for (let m = 0; m < 5; m++) { const a = m * 1.26 + i + t * 0.25, x = Math.cos(a) * 0.68, y = Math.sin(a) * 0.68; if (hyp(u - x, v - y) < 0.09 + (m % 2) * 0.03) return PIN[(m + i) % 8]; }
  return null;
};
void norm;
