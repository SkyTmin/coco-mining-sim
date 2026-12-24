// Муха Жужа: сыщик. Кепка, лупа. Прекрасно знает, что она обед, но водит честно.
import { hoop } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, curve, eye, F3, frame, norm, sat, smoothLine, TAU, type V3 } from './kit';
import { M, T } from './skin';
export type BPose = 'bx' | 'by' | 'bz' | 'byaw' | 'bt' | 'br' | 'blx' | 'bly' | 'blid' | 'hands' | 'mag' | 'mx' | 'mz' | 'laugh' | 'buzz';
export function fly(r: Rig, A: Record<BPose, number>, t: number): { c: V3; lens: V3 } {
  r.skin = 3000; r.tag = 'муха'; const hv = sat(A.buzz), F = F3.yaw(Math.PI / 2 + A.byaw, [A.bx + hv * 0.35 * Math.sin(t * TAU), A.by, A.bz + hv * 0.6 * Math.sin((t * TAU) / 2) + A.laugh * 0.35 * Math.sin(t * TAU * 4)]).pitch(A.bt).roll(A.br);
  r.hull('муха', F.p(0, 0, -1), F.p(0, 0, 2), 3); r.ell(F, [-1.4, 0, -3.6], [3.3, 3.3, 4.0], { T: T.fly, spec: true, alt: (q) => (Math.abs(((q[2] * 2.2) % 1 + 1) % 1 - 0.5) < 0.16 ? T.pnk : null) }); r.ell(F, [0, 0, 2.2], [3.3, 3.8, 3.2], M.fly);
  // крылья: мельтешат кадрами через один
  const fl = hv > 0.5 ? (Math.floor(t * 12) & 1 ? 0.55 : -0.25) : -0.7; for (const s of [-1, 1]) { const a = F.p(-1.8, s * 1.6, -0.4), d = norm(F.v(-0.5, s, 0.35 + fl)), n = norm(F.v(1, 0, 0.3)), W = frame(add(a, d, 4.6), n, d); r.ell(W, [0, 0, 0], [0.35, 2.5, 4.8], { T: T.wng, alt: (q) => (Math.abs(q[1] - q[2] * 0.3) < 0.07 || Math.abs(q[1] + q[2] * 0.4 + 0.3) < 0.06 ? [T.wng[0], T.wng[0], T.wng[1], T.wng[1]] : null) }); }
  // глазищи
  for (const s of [-1, 1]) { const E = frame(F.p(1.7, s * 2.1, 2.7), norm(F.v(1, s * 0.34, 0.06)), F.u); eye(r, E, 2.15, 2.4, { lx: A.blx, ly: A.bly, lid: Math.max(0.03, A.blid), low: A.laugh * 0.4, white: M.eye, iris: { T: [T.pnk[0], T.pnk[1], T.pnk[2], T.pnk[3]] }, pupil: M.ink, skin: M.fly, ink: M.ink, pk: 0.95 }); }
  const lf = A.laugh; if (lf > 0.2) { r.ell(F, [3.1, 0, -0.5], [0.7, 1.7, 0.4 + lf * 0.9], M.ink); r.ell(F, [3.4, 0, -0.9], [0.5, 1.1, 0.4], M.tng); } else curve(r, [F.p(3.2, -1.1, -0.3), F.p(3.5, 0, -0.6), F.p(3.2, 1.1, -0.3)], 0.25, 0.25, M.ink);
  // кепка сыщика: два козырька
  r.ell(F, [-0.4, 0, 4.2], [3.4, 3.7, 2.4], { T: T.hat, alt: (q) => ((Math.floor(q[1] * 3 + 9) + Math.floor(q[2] * 3 + 9)) & 1 ? [T.hat[0], T.hat[1], T.hat[2], T.hat[3]] : null) }, (q) => q[2] < -0.1); r.ell(F, [2.6, 0, 4.2], [2.3, 2.7, 0.55], M.hat); r.ell(F, [-3.2, 0, 4.2], [2.0, 2.5, 0.55], M.hat); r.ball(F.p(-0.4, 0, 6.6), 0.7, M.hat);
  // руки: закрыть глаза или держать лупу
  const h = sat(A.hands), mg = sat(A.mag), lens = F.p(5.4 + A.mx, 3.4 + mg * 1.2, 0.6 + A.mz + mg * 1.8); for (const s of [-1, 1]) { const a = F.p(1, s * 3.0, -0.6), rest = s > 0 ? add(lens, F.v(-0.2, 0.4, -4.2)) : F.p(3.0, s * 3.6, -2.6), w = [0, 1, 2].map((i) => rest[i] + (F.p(4.0, s * 1.7, 2.6)[i] - rest[i]) * h) as unknown as V3; curve(r, smoothLine([a, add(add(a, [w[0] - a[0], w[1] - a[1], w[2] - a[2]], 0.5), F.v(0.2, s * 1.3, -0.8)), w], 5), 0.55, 0.45, M.fly); r.ball(w, 0.95, M.wht); if (h > 0.6) for (let i = 0; i < 3; i++) r.cap(w, add(w, F.v(0.2, -s * 0.6 + (i - 1) * 0.7, 1.4)), 0.55, 0.4, M.wht); for (let i = 0; i < 2; i++) { const b = F.p(0.2, s * 2.2, -4 - i * 1.6); curve(r, [b, add(b, F.v(0.8, s * 2.0, -0.6)), add(b, F.v(1.0, s * 2.2 + 0.2 * Math.sin(t * TAU + i), -2.8))], 0.4, 0.26, M.fly); } }
  if (h < 0.5) { r.tag = 'лупа'; const G = frame(lens, F.f, F.u); hoop(r, lens, G.s, G.u, 3.0, 0.55, () => M.brs, 16); r.cap(add(lens, F.u, -3.3), add(lens, F.u, -6.4), 0.7, 0.85, M.wood); r.line(G.p(0.3, 0.6, 1.8), G.p(0.3, 1.8, 0.6), [255, 255, 255], 0.6, 0.5, 1.4); } return { c: F.o, lens }; }
