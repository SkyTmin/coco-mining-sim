// Шарф: от спиц через колени на пол, петлями по ковру, на подоконник, за окно и витками вокруг шеи жирафа. И сам жираф.
import { bone, hide, sheet, spline } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, cross, curve, dot, eye, F3, frame, hash, mul, norm, onHead, sat, smoothLine, sub, TAU, type Mat, type V3 } from './kit';
import { BASE } from './pangolin';
import { knit, M, T } from './skin';
const W = 2.9;
const strip = (r: Rig, P: V3[], w0: V3, off: number, wd = W, u0 = 0): void => { let w = w0, L = u0; const uv: [number, number][][] = [], G = P.map((p, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])); w = norm(sub(w, mul(d, dot(w, d)))); if (i) L += Math.hypot(...sub(p, P[i - 1])); const n = cross(w, d); uv.push([-1, -0.5, 0, 0.5, 1].map((k) => [L - off, (k + 1) * wd])); return [-1, -0.5, 0, 0.5, 1].map((k) => add(add(p, w, k * wd), n, -0.35 * k * k)); }); const m: Mat = { T: T.yarn, alt: (q) => knit(q[0], q[1]) }; sheet(r, G, m, m, (i, j) => uv[i][j], 1); };
/** Полоса по комнате. cross — перекрестье спиц; pull — натяг. */
export function scarf(r: Rig, X: V3, off: number, slack: number): void {
  r.tag = 'шарф'; const B = BASE, k = slack; const P: V3[] = [add(X, [0, 0, -0.2]), add(B.p(15.6, 0, 8.4), [0, 0, 0]), B.p(17.6, 0, 1.5), B.p(18.2, 0, -7), B.p(19.6, 0, -13.2), [-1.5, 20, 0.7], [4, 28, 0.8 + k * 0.6], [13, 30, 0.7], [18, 22, 1.0 + k], [22, 14, 0.8], [31, 15, 0.7 + k * 0.8], [37, 8, 0.8], [35, -4, 0.8 + k], [32, -14, 0.7], [33, -23, 0.8], [33.4, -27.6, 4], [33.6, -28.4, 12], [33.8, -28.4, 20], [34, -29.8, 24.6], [34.8, -34, 24.4], [36, -38, 23]];
  strip(r, smoothLine(P, 104), B.s, off);
}
export type GPose = 'gx' | 'gy' | 'gz' | 'gyaw' | 'gpitch' | 'groll' | 'glx' | 'gly' | 'glid' | 'ear' | 'jaw' | 'gt' | 'gtx' | 'gty' | 'gtz' | 'shiv';
const cells = (u: number, v: number): number => { const i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const d = Math.hypot(i + x + 0.2 + 0.6 * hash(i + x, j + y) - u, j + y + 0.2 + 0.6 * hash(j + y, i + x + 7) - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
const HIDE: Mat = { T: T.gir, alt: (q) => (cells(q[0] / 4.6, q[1] / 4.2) > 0.2 ? T.spot : null) };
export interface GOut { muz: V3; head: V3; nose: V3 }
export function giraffe(r: Rig, A: Record<GPose, number>, t: number, off: number): GOut {
  r.skin = 3000; const sh = A.shiv * 0.35 * Math.sin(t * 60), G = new F3([A.gx + sh, A.gy, A.gz], [1, 0, 0], [0, 1, 0], [0, 0, 1]), H = F3.yaw(Math.PI - 0.62 + A.gyaw, G.o).pitch(0.34 + A.gpitch).roll(A.groll);
  // шея снизу из-за подоконника
  r.tag = 'шея'; const N: V3[] = [[39, -50, -8], [38.6, -47, 10], [37.6, -43.5, 25], [35.4, -39, 38], add(H.p(-7.5, 0, 1), [3.4, -5.5, -5]), H.p(-3.4, 0, -0.6)], R = [7.4, 7, 6.4, 5.8, 5.0, 4.4], at = (u: number) => spline(N, u), rad = (u: number) => { const x = u * 5, i = Math.min(4, Math.floor(x)); return R[i] + (R[i + 1] - R[i]) * (x - i); };
  hide(r, bone(smoothLine(N, 14), Array.from({ length: 15 }, (_, i) => { const q = rad(i / 14); return [q * 0.86, q, q] as [number, number, number]; }), [-0.5, 1, 0]), { n: 20, m: 40, mat: HIDE });
  // грива
  if (!r.thin) for (let i = 0; i < 20; i++) { const u = 0.42 + i * 0.029, c = at(u), d = norm(sub(at(u + 0.02), c)), b = norm(cross(d, [0, 1, 0.1])), sg = b[0] > 0 ? 1 : -1, p = add(c, b, sg * rad(u) * 0.86); r.spike(p, add(mul(b, sg), d, 0.5), 2.6, 0.9, { T: T.spot }, 4, i); }
  // витки шарфа
  r.tag = 'шарф'; { const n = 120, turns = 5.4, G2: V3[][] = [], uv: [number, number][][] = []; for (let i = 0; i <= n; i++) { const k = i / n, u = 0.36 + k * 0.42, c = at(u), d = norm(sub(at(u + 0.01), at(u - 0.01))), s = norm(cross(d, [0, 1, 0.01])), f = cross(s, d), a = -1.2 + k * turns * TAU, rr = rad(u) + 0.7 + 0.5 * Math.sin(k * 40); G2.push([-1, -0.5, 0, 0.5, 1].map((j) => add(add(add(c, s, Math.cos(a) * (rr * 0.95 + 0.7 * (1 - j * j))), f, Math.sin(a) * (rr + 0.7 * (1 - j * j))), d, j * 2.7))); uv.push([-1, -0.5, 0, 0.5, 1].map((j) => [k * turns * 38 - off, (j + 1) * W])); } const m: Mat = { T: T.yarn, alt: (q) => knit(q[0], q[1]) }; sheet(r, G2, m, m, (i, j) => uv[i][j], -1); }
  // голова
  r.tag = 'жираф'; r.hull('жираф', H.p(0, 0, 0), H.p(10, 0, -1.5), 3.6, 2.6); const jaw = Math.max(0, A.jaw); r.ell(H, [-0.6, 0, 0], [5.4, 4.3, 4.6], { T: T.gir, alt: (q) => (cells(q[0] * 1.5 + 4, q[2] * 1.4 + q[1]) > 0.24 && q[0] < 0.35 ? T.spot : null) });
  hide(r, bone([H.p(1, 0, 0), H.p(5.5, 0, 0.2), H.p(10, 0, -0.7), H.p(13.8, 0, -1.5)], [[4.1, 4.2, 3.6], [3.3, 3.0, 2.4], [3.0, 2.3, 1.5], [2.5, 1.7, 1.2]], H.u), { n: 18, m: 18, cap1: true, mat: (u) => (u > 0.52 ? { T: T.muz } : { T: T.gir }) }); r.ell(H, [12.7, 0, -1.4], [2.7, 3.2, 2.2], { T: T.muz });
  const J = H.at(4, 0, -2.4).pitch(jaw * 0.5); hide(r, bone([J.p(0, 0, 0), J.p(4.5, 0, -0.3), J.p(8.4, Math.sin(t * TAU) * jaw * 0.5, -0.4)], [[2.4, 1.2, 1.5], [2.0, 0.9, 1.2], [1.9, 0.8, 1.0]], H.u), { n: 14, m: 10, cap1: true, mat: { T: T.muz, bias: -0.15 } });
  for (const s of [-1, 1]) { r.ell(H, [14.6, s * 1.35, -0.6], [0.6, 0.55, 0.42], M.ink); const o0 = H.p(-1.4, s * 1.9, 3.6), o1 = H.p(-2.6, s * 2.3, 8.0); r.cap(o0, o1, 1.15, 0.95, { T: T.gir }); r.ell(frame(o1, H.v(0, 0, 1), H.f), [0.5, 0, 0], [1.4, 1.5, 1.5], { T: T.spot, fur: 0.5 }); if (hash(s, 3) > 0) r.ell(frame(o1, H.v(0, 0, 1), H.f), [1.5, 0, 0], [0.7, 1.4, 1.4], { T: T.snow });
    const eb = H.p(-3.4, s * 3.5, 2.2), et = H.p(-5.2, s * (9.8 - A.ear * 1.6), 2.6 - A.ear * 5); hide(r, bone([eb, add(add(eb, sub(et, eb), 0.5), H.u, 0.7), et], [[0.9, 0.5, 0.5], [2.2, 0.6, 0.6], [0.3, 0.2, 0.2]], H.v(1, 0, 0.3)), { n: 12, m: 10, cap1: true, mat: (_t, a) => (Math.sin(a) > 0.1 ? { T: T.muz } : { T: T.gir }) });
    const q = onHead(H, [5.4, 4.3, 4.6], s * 0.95, 0.18), E = frame(add(q.p, q.n, 0.0), norm(add(q.n, H.f, 0.35)), H.u), lid = sat(A.glid); eye(r, E, 2.0, 2.0, { lx: A.glx * s, ly: A.gly, lid: Math.max(0.04, lid), white: M.eye, iris: M.iris, pupil: M.pupil, skin: { T: T.gir, bias: -0.2 }, ink: M.ink, pk: 1.25 }); for (let k = 0; k < 4; k++) { const v = (k - 1.2) * 0.62, z = (1 - 2 * lid) * 1.75; r.cap(E.p(1.1, v, z), E.p(2.6, v * 1.7, z + 0.9), 0.2, 0.08, M.ink); } }
  r.ell(H, [15.1, 0, 0.55], [0.8, 1.5, 0.8], { T: T.slip, bias: 0.1 }); r.ell(H, [-1.2, 0, 4.3], [2.6, 2.4, 0.9], { T: T.snow }); r.ell(H, [4.2, 0.3, 3.3], [2.4, 1.6, 0.5], { T: T.snow });
  const muz = H.p(13.6, 0, -3.4); if (A.gt > 0.02) { r.tag = 'язык'; const b: V3 = [A.gtx, A.gty, A.gtz], e = add(muz, sub(b, muz), sat(A.gt)), md = add(add(muz, sub(e, muz), 0.5), H.f, 2.5 * sat(A.gt)); curve(r, smoothLine([muz, md, e], 12), 1.0, 0.55, { T: T.blue, spec: true }); }
  void cross; return { muz, head: H.o, nose: H.p(15.4, 0, -0.6) };
}
/** Клубок: нитки намотаны в три слоя. */
export function yarnBall(r: Rig, c: V3, R: number, roll: number): void { r.tag = 'клубок'; r.skin = 4000; const F = F3.yaw(0.4, c).pitch(roll); r.ell(F, [0, 0, 0], [R, R, R], { T: T.yarn, alt: (q) => { const k = q[0] > 0.2 ? q[1] * 5 + q[2] * 2 : q[2] > 0.1 ? q[0] * 5 - q[1] * 2.4 : q[1] * 2 - q[2] * 5.2, w = k - Math.floor(k); return w < 0.26 ? [T.yarn[0], T.yarn[0], T.yarn[1], T.yarn[2]] : null; } }); }
