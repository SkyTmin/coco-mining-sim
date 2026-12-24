// Гости караула: зарянка-воришка, улитка-туристка с фотоаппаратом, пчела.
import { bone, hide } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, curve, eye, F3, mix, sat, smoothLine, TAU, type V3 } from './kit';
import { M, T } from './skin';
export type GPose = 'bx' | 'by' | 'bz' | 'bh' | 'bp' | 'bfl' | 'bfat' | 'blid' | 'bsq' | 'sx' | 'sy' | 'sh' | 'scam' | 'sex' | 'sey' | 'slid' | 'sjaw' | 'ssq' | 'sst' | 'stg' | 'px' | 'py' | 'pz' | 'pon' | 'prl';
export function bird(r: Rig, A: Record<GPose, number>, t: number): V3 {
  r.skin = 3000; r.tag = 'птица'; const k = 1 + A.bfat * 0.35, B = F3.yaw(A.bh, [A.bx, A.by, A.bz + 5.2 * k]).pitch(A.bp - 0.25), q = A.bsq; if (A.bx > 74) return B.o;
  r.hull('птица', B.p(0, 0, 0.5), B.p(0.1, 0, 0.6), 3.2); r.ell(B, [0, 0, 0], [4.6 * k, 4.3 * k / Math.sqrt(q), 4.3 * k * q], M.bird); r.ell(B, [1.1 * k, 0, -0.5 * k], [3.8 * k, 3.7 * k / Math.sqrt(q), 3.9 * k * q], M.brst); r.ell(B, [1.4 * k, 0, -2.3 * k], [2.8 * k, 2.9 * k, 2.2 * k], M.wht);
  const H = B.at(2.4 * k, 0, 3.6 * k * q); r.ell(H, [0, 0, 0], [3.2, 3.1, 3], M.bird); r.ell(H, [0.8, 0, -0.5], [2.7, 2.7, 2.4], M.brst); for (const s of [1, -1]) eye(r, H.at(2.0, s * 1.6, 0.8), 1.15, 1.3, { lx: 0, ly: 0, lid: sat(A.blid), white: M.wht, iris: M.ink, pupil: M.ink, skin: M.bird, ink: M.ink }); r.cap(H.p(2.8, 0, -0.3), H.p(5.4, 0, -0.8), 1.0, 0.15, M.gold);
  for (const s of [1, -1]) { const fl = A.bfl > 0.1 ? Math.sin(t * TAU * 7) * 1.1 * A.bfl : -0.9, w = B.at(-0.4, s * 3.7 * k, 1.2).roll(s * (1.35 + (A.bfl > 0.1 ? fl - 1.35 : -0.05))); for (let i = 0; i < 4; i++) r.ell(w, [-1.2 - i * 1.0, s * (1 + i * (A.bfl > 0.1 ? 1.4 : 0.35)), 0.2 - i * 0.1], [2.6 - i * 0.2, 1.9, 0.6], i & 1 ? M.bird : { T: [T.bird[0], T.bird[1], T.bird[2], T.bird[2]] }); }
  r.ell(B, [-5.4 * k, 0, 0.6], [3.4, 1.3, 0.6], M.bird); for (const s of [1, -1]) r.cap(B.p(0.4, s * 1.5, -3.4 * k * q), add(B.p(0.8, s * 1.6, -4 * k), [0, 0, -1.4]), 0.45, 0.4, M.gold);
  return B.o;
}
export function snail(r: Rig, A: Record<GPose, number>, t: number): V3 {
  r.skin = 3500; const G = F3.yaw(A.sh, [A.sx, A.sy, 0]); if (Math.abs(A.sx) > 78) return G.p(4, 0, 14); r.tag = 'улитка'; const w = Math.sin(t * TAU) * 0.4, k = A.ssq, hU = 13.5 + A.sst * 3;
  const Q = smoothLine([G.p(-12, 0, 0.8), G.p(-6, 0, 1.6), G.p(1 + w, 0, 2.2), G.p(5, 0, 5 * k), G.p(5.6, 0, (hU - 4) * k), G.p(6.4, 0, hU * k)], 24); hide(r, bone(Q, Q.map((_, i) => { const u = i / 24, e = u < 0.5 ? mix(0.8, 3.8, sat(u * 3.2)) : mix(3.8, 3.4, (u - 0.5) * 2); return [e, e * (u < 0.4 ? 0.8 : 1), e] as [number, number, number]; }), G.v(1, 0, 0.6)), { n: 18, m: 40, cap0: true, cap1: true, mat: M.snl }); r.hull('улитка', G.p(5.2, 0, 7), G.p(6, 0, hU * k - 1), 3);
  const H = G.at(6.4, 0, hU * k); r.ell(H, [0.4, 0, 0], [3.9, 3.9, 3.6], M.snl); for (const s of [1, -1]) r.ell(H, [2.9, s * 2.7, -0.9], [0.9, 1.0, 0.7], M.pink);
  { const j = sat(A.sjaw), up = (q: number) => H.p(4.1 - q * q * 0.8, q * 2, -1.5 + q * q * 0.9), dn = (q: number) => H.p(4.1 - q * q * 0.8, q * 2, -1.5 + q * q * 0.9 - (0.1 + j * 1.8) * (1 - q * q)); r.poly([...[-1, -0.5, 0, 0.5, 1].map(up), ...[1, 0.5, 0, -0.5, -1].map(dn)], M.ink, 0.3); curve(r, [-1, -0.5, 0, 0.5, 1].map(up), 0.3, 0.3, M.ink); if (A.stg > 0.05) r.ell(H, [4.6, 0.3, -2.6 - A.stg], [0.6, 0.9, 1.6 * A.stg], M.rip); }
  // глаза на стебельках
  for (const s of [1, -1]) { const e = H.p(1.4 + A.sex * -s * 1.0, s * (2.8 + 0.3 * Math.sin(t * TAU + s) - A.sex * 1.2), 9 + A.sey * s * 2.2); curve(r, smoothLine([H.p(0.8, s * 1.6, 2.4), H.p(0.6, s * 2.6, 6), e], 6), 0.95, 0.8, M.snl); eye(r, new F3(e, H.f, H.s, H.u), 1.9, 2.1, { lx: A.sex * s, ly: 0, lid: sat(A.slid), white: M.wht, iris: M.iris, pupil: M.ink, skin: M.snl, ink: M.ink }); }
  // раковина-рюкзак: закрученная труба
  r.tag = 'раковина'; const C = G.at(-4.5, 0, 9.4 * k); r.hull('улитка', C.p(0, -0.5, 0), C.p(0, 0.5, 0), 5.4); const sp: V3[] = [], n = 40; for (let i = 0; i <= n; i++) { const u = i / n, a = -0.5 - u * TAU * 2.2, R = 5.4 * (1 - u) ** 1.1 + 0.2; sp.push(C.p(Math.cos(a) * R, (u - 0.2) * 3.4, Math.sin(a) * R)); } for (const sd of [1, -1]) for (let i = 1; i <= n; i++) { const u = i / n, p = sp[i - 1], q = sp[i], c = C.o, m = (v: V3): V3 => (sd > 0 ? v : add(v, C.s, -2 * ((v[0] - c[0]) * C.s[0] + (v[1] - c[1]) * C.s[1] + (v[2] - c[2]) * C.s[2]))); r.cap(m(p), m(q), 3.5 * (1 - u * 0.62), 3.5 * (1 - u * 0.62), i % 5 === 0 ? M.pink : M.shl); }
  // панамка и фотоаппарат
  r.tag = 'панама'; r.ell(H, [-0.4, 0, 3.0], [3.4, 3.4, 2.2], M.bee, (q) => q[2] < -0.1); r.ell(H, [0, 0, 2.8], [5.2, 5.2, 0.6], M.bee);
  if (A.scam > 0.03) { r.tag = 'фото'; const c = H.at(mix(3.2, 6.8, A.scam), 0, mix(-6, 0.6, A.scam)), bx = (a: V3, b: V3, m: typeof M.blk) => { const v = (i: number, j: number, k2: number) => c.p(i ? b[0] : a[0], j ? b[1] : a[1], k2 ? b[2] : a[2]); r.poly([v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)], m); r.poly([v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], m); r.poly([v(1, 1, 0), v(0, 1, 0), v(0, 1, 1), v(1, 1, 1)], m); r.poly([v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), v(0, 0, 1)], m); }; bx([-1.4, -3.4, -2.2], [1.4, 3.4, 2.2], M.blk); bx([-1.2, -2.9, 2.2], [1.0, -0.9, 3.6], M.stl); r.cap(c.p(1.4, 0.4, 0), c.p(3.2, 0.4, 0), 1.8, 1.8, M.stl); r.ell(c, [3.6, 0.4, 0], [1.6, 1.4, 1.4], M.shl); r.ball(c.p(0.4, 2.4, 2.4), 0.7, M.rip); }
  return H.o;
}
export function bee(r: Rig, A: Record<GPose, number>, t: number): V3 {
  r.skin = 4000; const F = F3.yaw(Math.PI / 2 + 0.7, [A.px, A.py, A.pz]).roll(A.prl); if (A.pon < 0.5) return F.o; r.tag = 'пчела'; r.ell(F, [0, 0, 0], [2.7, 2.1, 2.1], { ...M.bee, alt: (q) => (Math.abs(((q[0] * 2.4 + 9) % 1.5) - 0.75) < 0.34 ? T.blk : null) }); r.ell(F, [2.3, 0, 0.3], [1.5, 1.6, 1.5], M.bee); for (const s of [1, -1]) { r.ell(F, [3.3, s * 0.8, 0.6], [0.5, 0.6, 0.7], M.ink); r.cap(F.p(2.8, s * 0.5, 1.6), F.p(4.0, s * 1.2, 3), 0.25, 0.3, M.ink); const w = F.at(0, 0, 1.8).roll(s * (0.7 + 0.5 * Math.sin(t * TAU * 11))); r.ell(w, [-0.4, s * 2.4, 0], [1.4, 2.5, 0.3], M.pure); } return F.o;
}
