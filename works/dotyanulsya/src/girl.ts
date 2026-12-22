// Девочка с фонарём: последняя в роду, кто тянется к свету, и первая, кто им делится.
import { add, at, basis, cone, cross, dir, ell, hyp, inv, joint, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type V3 } from '../engine/all';
import { INK, MINT, R, WHITE } from './paint';
const FACE = R('#a84860', '#e8886c', '#ffc498', '#ffe4c0', '#fff4e0'), HAIR = R('#3c0c2c', '#741c30', '#b83c30', '#ec7038', '#ffb060'), COAT = R('#a03c2c', '#dc7c20', '#ffc030', '#ffe874', '#fffbd0'), PANT = R('#24184c', '#383070', '#545098', '#8088c8'), BOOT = R('#5c0c34', '#a41c3c', '#e03c40', '#ff7c5c', '#ffc8a8'), HATC = R('#1c3c5c', '#246878', '#389c8c', '#7cd4a8', '#d8ffdc'), MET = R('#40306c', '#7068a0', '#b0b0d0', '#ecf0f8', '#ffffff');
export interface GirlPose { o: V3; yaw: number; bend: number; hy: number; hp: number; hr: number; lid: number; gaze: [number, number]; smile: number; hand: [V3, V3]; knee: number; t: number }
export function girl(P: GirlPose): { prims: Prim[]; hc: V3; hands: V3[] } {
  const o: Prim[] = [], B = basis(P.yaw), w = (x: number, y: number, z: number): V3 => at(P.o, B, [x, y, z]), hip = w(0, 0, mix(27, 15, P.knee)), C = basis(0, -P.bend, 0, B), c = (x: number, y: number, z: number): V3 => at(hip, C, [x, y, z]);
  // стоит на одном колене
  const legs: [V3, V3, V3][] = P.knee > 0.5 ? [[c(0, 5, 0), w(13, 7, 15.5), w(11, 7.5, 3)], [c(0, -5, 0), w(4, -7, 3.6), w(-12, -7, 3.4)]] : [[c(0, 5, 0), w(3, 5.5, 14), w(0, 6, 3)], [c(0, -5, 0), w(2, -5.5, 14), w(-1, -6, 3)]];
  for (const [i, [a, k, f]] of legs.entries()) { o.push(...part('нога' + i, [cone(a, k, 6, 5, PANT, 2), cone(k, f, 5, 4.4, PANT, 1.5), cone(mixV(k, f, 0.62), f, 5.6, 5, BOOT, 0), ...(i && P.knee > 0.5 ? [cone(f, add(add(f, B.f, -4), [0, 0, 1], 3), 5, 3.6, BOOT, 2)] : [cone(f, add(add(f, B.f, 8), [0, 0, 1], -0.4), 4.6, 3.8, BOOT, 2)])])); }
  // дождевик колоколом, карман с кистью
  const coat: Dec = (_q, _n, p) => { const q = inv(C, sub(p, hip)); if (q[0] > 4 && Math.abs(q[1] + 0.5) < 0.6) return COAT[0]; if (q[0] > 5 && Math.abs(q[1] - 2.4) < 1.3 && Math.abs((((q[2] + 1) % 7) + 7) % 7 - 3.5) < 1.2) return BOOT; if (q[2] < -3.4 && q[2] > -4.8) return COAT[1]; if (Math.abs(q[2] - 5) < 0.6 && q[1] > 5.5) return COAT[0]; return null; };
  o.push(...part('тело', [cone(c(0, 0, -3), c(0.5, 0, 17), 12.4, 8.2, COAT, 2, coat), ell(c(0, 0, -4), C, [13.4, 13.4, 4.4], COAT, 3, coat)]));
  o.push(...part('кисть', [cone(c(6, 9.5, 5), c(8, 11, 12), 0.9, 0.9, BOOT), cone(c(8, 11, 12), c(8.6, 11.4, 15), 1.9, 1.6, FACE)]));
  // рюкзак со спальником
  o.push(...part('рюкзак', [ell(c(-12, 0, 9), C, [6.5, 9, 10], HATC, 0, (q) => (Math.abs(q[2] - 1) < 0.7 || (Math.abs(q[1]) < 2.4 && q[2] < 1 && q[2] > -4) ? HATC[0] : null)), cone(c(-12, -9, 20), c(-12, 9, 20), 4.2, 4.2, BOOT, 0, (_q, _n, p) => { const y = inv(C, sub(p, hip))[1]; return Math.abs(Math.abs(y) - 5) < 0.9 ? COAT : null; })]));
  // голова крупная, взгляд снизу вверх
  const hm = basis(P.hy, P.hp, P.hr, C), hc = add(c(2.5, 0, 22), hm.u, 12.5), H = (x: number, y: number, z: number): V3 => at(hc, hm, [x, y, z]);
  const face: Dec = (_q, _n, p) => {
    const q = inv(hm, sub(p, hc)), x = q[0], y = q[1], z = q[2], a = Math.abs(y); if (x < 1) return null;
    const u = (a - 5.6) / 3.5, v = (z - 0.6) / 4.7, top = 1 - P.lid * 1.8;
    if (hyp(u, v) < 1.12) { if (v > top) return v < top + 0.35 ? INK : null; if (hyp(u, v) > 0.92) return v > 0.1 ? INK : WHITE; const s = y > 0 ? 1 : -1, gx = u * s - P.gaze[0], gy = v - P.gaze[1]; if (Math.abs(gx + 0.12) + Math.abs(gy - 0.2) < 0.36) return MINT[4]; if (hyp(gx, gy) < 0.62) return INK; if (hyp(gx, gy) < 0.8) return HATC[1]; return WHITE; }
    if (Math.abs(z - 7.6 - (a - 5.6) * -0.12) < 0.7 && Math.abs(a - 5.6) < 2.8) return HAIR[0];
    if (hyp(a - 9, z + 5) < 2.2) return R('#c04858', '#f07c70', '#ff9c84', '#ffbc9c');
    if (((a > 6.6 && a < 7.6) || (a > 4 && a < 5)) && Math.abs(z + 4.4 + (a > 5.5 ? 0.9 : 0)) < 0.55) return FACE[1]; // веснушки
    const m = z + 7.4 - (y * y) * 0.09 * P.smile; if (Math.abs(y) < 3.8 && m > -0.5 - (P.smile > 0.7 ? 1.4 * (1 - (y / 3.8) ** 2) : 0) && m < 0.5) return m < -0.4 ? BOOT[2] : INK; return null;
  };
  o.push(...part('голова', [ell(hc, hm, [12.4, 12.6, 12], FACE, 0, face), ell(H(12.4, 0, -2.6), hm, [1.8, 1.7, 1.4], FACE, 1.5)]), ...part('шея', [cone(c(1, 0, 16), c(2, 0, 22), 4, 4, FACE, 0)]));
  // рыжие волосы и две косички
  const hr = ell(H(-1.6, 0, 1.4), hm, [13.4, 13.9, 13.2], HAIR, 1, (q) => (Math.sin(q[1] * 1.3 + q[2] * 0.3) > 0.72 ? HAIR[1] : null)); hr.cuts = [{ n: norm([1, 0, -0.62]), d: 2.6 }]; o.push(...part('волосы', [hr]));
  for (const e of [1, -1]) { let p = H(-3, e * 12.5, -5); for (let k = 0; k < 4; k++) { const q = add(add(p, hm.s, e * (1.6 - k * 0.5)), [0, 0, 1], -4.6); o.push(...part('волосы', [ell(mixV(p, q, 0.5), basis(0, 0, e * 0.3 * (k % 2 ? 1 : -1), hm), [3.4 - k * 0.3, 3.5 - k * 0.3, 3.4], HAIR, 0.6)])); p = q; } o.push(...part('волосы', [ell(p, hm, [2, 2.6, 1.2], MINT.slice(0, 4) as unknown as typeof HAIR, 0), cone(p, add(p, [0, 0, 1], -4.4), 2, 0.7, HAIR, 0.4)])); }
  // панама с налобным фонариком
  o.push(...part('шляпа', [{ ...ell(H(-1.6, 0, 6.5), hm, [14.2, 14.6, 11.4], HATC, 1, (q) => (q[2] < 2.6 ? BOOT : null)), cuts: [{ n: [0, 0, -1], d: 0 }] }, { ...shape(H(-1.4, 0, 6.4), hm, 22, (f, s, u) => { const d = hyp(f, s), z = u + (d - 12) * 0.16; return Math.max(d - 20, Math.abs(z) - 1.1, 11 - d) * 0.7; }, HATC), cuts: undefined }]));
  // руки
  const hands: V3[] = []; [1, -1].forEach((e, i) => { const sh = c(1.5, e * 8.4, 13.5), h = P.hand[i], el = joint(sh, h, 13.5, 13.5, dir(B, [-0.2, e * 0.5, -1])), f = norm(sub(h, el)), s = norm(cross([0, 0, 1], f)); hands[i] = h; o.push(...part('рукав' + i, [cone(sh, el, 4.8, 4.2, COAT, 1.5), cone(el, add(h, f, -2.5), 4.2, 3.9, COAT, 0.8, (_q, _n, p) => { const d = hyp(p[0] - h[0], p[1] - h[1], p[2] - h[2]); return d < 5.4 ? COAT[3] : null; })]), ...part('ладонь' + i, [ell(h, { f, s, u: cross(f, s) } as M3, [3.6, 3.2, 2.9], FACE, 0), ...[-1.8, 0, 1.8].map((k) => cone(add(h, s, k), add(add(h, s, k * 1.05), f, 4.4), 1.35, 1.1, FACE, 0.5))])); });
  return { prims: o, hc, hands };
}
const disc = (c: V3, m: M3, r: number, h: number): Prim => shape(c, m, r + 2, (f, s, u) => Math.max(hyp(f, s) - r, Math.abs(u) - h) * 0.9, MET);
/** Фонарь: внутри та самая звезда. Висит на дужке в точке p. */
export function lamp(p: V3, sw: number): Prim[] {
  const m = basis(0.5, 0, sw), q = (x: number, y: number, z: number): V3 => at(p, m, [x, y, z]), o: Prim[] = [], bow = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return q(0, Math.cos(a) * 6.6, -7.6 + Math.sin(a) * 7.8); });
  o.push(...part('фонарь', [...bow.slice(1).map((b, i) => cone(bow[i], b, 0.8, 0.8, MET)), disc(q(0, 0, -7.6), m, 3.2, 1.6), disc(q(0, 0, -10), m, 7.6, 1.2), disc(q(0, 0, -27.5), m, 7.8, 1.7), ...[2.3, 5.4].map((a) => cone(q(Math.cos(a) * 7, Math.sin(a) * 7, -10), q(Math.cos(a) * 7, Math.sin(a) * 7, -27), 0.6, 0.6, MET))]));
  const g = ell(q(0, 0, -18.7), m, [6.3, 6.3, 8.2], MINT.slice(1) as unknown as typeof MET, 0, (v) => (hyp(v[1], v[2]) > 5.6 ? MINT[1] : MINT[2])); g.flat = true; g.noShadow = true; o.push(...part('свет', [g])); return o;
}
