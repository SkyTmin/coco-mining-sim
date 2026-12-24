// Гости чайника: морская звезда, ёж, улитка, осьминожек. Все пришли со своим лицом.
import { bone, hide } from '../engine/body';
import type { Rig } from '../engine/rig';
import { teacup } from './crab';
import { add, curve, eye, F3, frame, hash, lathe, mul, norm, onHead, smoothLine, TAU, type Mat, type V3 } from './kit';
import { INK, M, T } from './skin';
const BL: Mat = { T: [T.oct[1], T.oct[1], T.oct[2], T.oct[2]], soft: true };
/** Простое лицо: два глаза-бусины, щёки, рот. mood: 0 ждёт, 1 счастлив, -1 испуган. */
function face(r: Rig, F: F3, k: number, mood: number, lx = 0, ly = 0): void {
  for (const s of [-1, 1]) { const E = F.at(0, s * 1.5 * k, 0); if (mood > 0.5) curve(r, [-1, -0.5, 0, 0.5, 1].map((u) => E.p(0.5 * k, u * 0.85 * k, (1 - u * u) * 0.7 * k)), 0.24 * k, 0.24 * k, M.ink); else eye(r, E, 1.05 * k, 1.35 * k, { lx, ly, lid: mood < -0.5 ? 0 : 0.12, white: M.eye, iris: { T: M.pupil.T }, pupil: M.pupil, skin: M.ink, ink: M.ink, pk: mood < -0.5 ? 0.6 : 1 }); r.ell(F, [0, s * 2.7 * k, -1.35 * k], [0.4 * k, 0.75 * k, 0.45 * k], BL); }
  if (mood < -0.5) r.ell(F, [0.3 * k, 0, -1.9 * k], [0.35 * k, 0.6 * k, 0.75 * k], M.ink); else curve(r, [-1, -0.5, 0, 0.5, 1].map((u) => F.p(0.5 * k, u * (mood > 0.5 ? 0.95 : 0.6) * k, -1.5 * k - (1 - u * u) * 0.45 * k)), 0.2 * k, 0.2 * k, M.ink);
}
export function star(r: Rig, o: V3, t: number, mood: number, lean: number, blow: number): V3 {
  r.tag = 'звезда'; r.skin = 2000; const F = frame(add(o, [0, 0, 6.6]), [0.45, 0.9, 0], [0, 0, 1]).roll(-lean * 0.35 + blow * 0.4 + 0.04 * Math.sin(t * TAU / 2)), m: Mat = { T: T.star, spec: true, alt: (q) => (hash(Math.floor(q[0] * 1.1), Math.floor(q[1] * 1.2)) > 0.88 ? [T.star[2], T.star[3], T.star[4], T.star[4], T.star[4]] : null) };
  for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * TAU, up = i === 1 || i === 4 ? 0.25 * Math.sin(t * TAU / 2 + i) + mood * 0.35 + (i === 4 ? lean * 0.6 : 0) : 0, g = a + (i === 1 ? -up : i === 4 ? up : 0), d = F.v(0, Math.cos(g), Math.sin(g)), L = i === 0 ? 7.6 : 7.4, tip = add(F.p(0, 0, 0), d, L); if (i === 2 || i === 3) tip[2] = Math.max(tip[2], 0.9); hide(r, bone([F.p(0, 0, 0), add(F.p(0, 0, 0), d, L * 0.42), add(add(F.p(0, 0, 0), d, L * 0.75), F.f, 0.3), tip], [[3.3, 1.9, 1.7], [2.8, 1.8, 1.4], [1.8, 1.3, 1.1], [0.7, 0.6, 0.6]], F.f), { n: 14, m: 10, mat: m, cap1: true }); }
  r.ell(F, [0.1, 0, 0], [2.1, 3.5, 3.4], m); face(r, F.at(2.0, 0, 0.5), 0.95, mood, -0.7, 0.4); return F.p(2, 0, -1);
}
export function urchin(r: Rig, o: V3, t: number, mood: number, blow: number): void {
  r.tag = 'ёж'; r.skin = 2100; const F = frame(add(o, [0, 0, 5]), [0.55, 0.85, 0], [0, 0, 1]).roll(blow * 0.25); r.ell(F, [0, 0, 0], [4.2, 4.6, 4.3], { T: T.urch }); if (!r.thin) for (let i = 0; i < 74; i++) { const el = Math.asin(1 - (2 * (i + 0.5)) / 74), az = i * 2.39996 + 0.03 * Math.sin(t * TAU + i), q = onHead(F, [4.2, 4.6, 4.3], az, el), f = (q.p[0] - F.o[0]) * F.f[0] + (q.p[1] - F.o[1]) * F.f[1]; if (f > 2.6 && el > -0.75 && el < 0.7) continue; if (q.n[2] < -0.75) continue; r.spike(q.p, add(q.n, [0.25 * blow * -3, 0, 0.12]), 4.2 + hash(i, 2) * 1.8 + (mood < -0.5 ? 1.5 : 0), 0.62, { T: T.urch, spec: true, bias: 0.05 }, 4, i); }
  face(r, F.at(4.0, 0, -0.1), 1.0, mood, -0.5, 0.2); teacup(r, add(F.p(0.6, 0.3, 7.4 + 0.25 * Math.sin(t * TAU / 2)), [0, 0, 0]), 0.78, 0, T.jel);
}
export function snail(r: Rig, o: V3, t: number, mood: number, blow: number): void {
  r.tag = 'улитка'; r.skin = 2200; const F = frame(o, [-0.62, 0.55, 0], [0, 0, 1]), st = 1 + 0.03 * Math.sin(t * TAU / 2), up = 9.6 * st - blow * 2; hide(r, bone([F.p(-9.5, 0, 0.6), F.p(-4, 0, 1.6), F.p(2.4, 0, 2.2), F.p(5.6, 0, 5.2), F.p(6.4, 0, up)], [[0.5, 0.5, 0.5], [2.6, 1.5, 1.5], [2.8, 2.0, 2.0], [2.3, 2.1, 2.1], [2.2, 2.1, 2.1]], [0, 0, 1]), { n: 16, m: 18, cap0: true, cap1: true, mat: { T: T.slug, alt: (q) => (hash(Math.floor(q[0]), Math.floor(q[1])) > 0.86 ? [T.slug[1], T.slug[2], T.slug[3], T.slug[3]] : null) } }); r.ell(F, [6.6, 0, up], [2.6, 2.7, 2.4], { T: T.slug }); r.hull('улитка', F.p(-4, 0, 2), F.p(4, 0, 3), 1.5, 1.5);
  for (const s of [-1, 1]) { const e = F.p(7.2, s * 2.1, up + 4.6 - (mood < -0.5 ? 2.6 : 0)); r.cap(F.p(6.8, s * 1.1, up + 1.6), e, 0.55, 0.5, { T: T.slug }); eye(r, frame(e, norm(add(F.f, [0.2, 0.5, 0])), [0, 0, 1]), 1.15, 1.25, { lx: 0.4, ly: 0.2, lid: mood > 0.5 ? 0.6 : 0.18, white: M.eye, iris: { T: M.pupil.T }, pupil: M.pupil, skin: { T: T.slug }, ink: M.ink }); } curve(r, [-1, 0, 1].map((u) => F.p(9.1 - Math.abs(u) * 0.3, u * 1.0, up - 0.5 - (mood > 0.5 ? (1 - u * u) * 0.6 : 0))), 0.2, 0.2, M.ink);
  // домик: перламутровая спираль, в нём круглое окошко со светом
  const C = frame(F.p(-2.4, 0, 6.6), F.s, [0, 0, 1]), n = 40; for (let i = 0; i < n; i++) { const u = i / n, a = -0.7 + u * 13, R = 5.4 * (1 - u) ** 1.05 + 0.2, w = 2.9 * (1 - u) + 0.6; r.ball(C.p(u * 3.4, Math.cos(a) * R, Math.sin(a) * R), w, { T: T.shell, spec: true, bias: i % 6 < 1 ? -0.35 : 0 }); }
}
export function octopus(r: Rig, o: V3, t: number, mood: number, blow: number): void {
  r.tag = 'осьминог'; r.skin = 2300; r.clipZ = undefined; const b = 0.5 * Math.sin(t * TAU / 4), F = frame(add(o, [0, 0, 5.4 + b - blow * 2]), [-0.35, 0.94, 0], [0, 0, 1]), m: Mat = { T: T.oct, spec: true, alt: (q) => (hash(Math.floor(q[0] * 7 + 9), Math.floor(q[2] * 7 + 9)) > 0.9 ? [T.oct[0], T.oct[1], T.oct[1], T.oct[2], T.oct[3]] : null) }; r.ell(F, [-0.8, 0, 4], [5.0, 5.2, 5.4], m); r.ell(F, [0.6, 0, -0.6], [4.3, 4.9, 3.6], m); face(r, F.at(4.7, 0, 0.6), 1.15, mood, 0.55, 0.45);
  for (const [i, x, z, cup] of [[0, -10.5, 6.5, 1], [1, 10.4, 7.5, 1], [2, -7.5, -3.6, 0], [3, 7.2, -3.4, 0]] as [number, number, number, number][]) { const w = 0.7 * Math.sin(t * TAU / 2 + i * 1.7), e = F.p(3.4, -x, z + w - 1), P = smoothLine([F.p(1.6, -x * 0.3, -2.4), F.p(4.2, -x * 0.72, -3.2), F.p(4.4, -x * 1.02, cup ? 1 + w * 0.5 : -4.4), cup ? e : F.p(5.2, -x * 1.3, -5.4)], 12); hide(r, bone(P, P.map((_, j) => { const q = 1.75 - j * 0.09; return [q, q, q] as [number, number, number]; }), F.f), { n: 12, m: 24, cap1: true, mat: { T: T.oct, spec: true } }); for (let j = 3; j < 12; j += 2) r.ell(frame(add(P[j], F.f, 1.5 - j * 0.07), F.f, [0, 0, 1]), [0, 0, 0], [0.25, 0.42, 0.42], { T: T.belly }); if (cup) teacup(r, add(e, [0, 0.2, 0.6]), 0.74, 0, i ? T.jt : T.jy); }
}
void mul; void lathe; void INK;
