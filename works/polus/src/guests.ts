// Компас-пёс (стрелка всегда смотрит на хозяина) и железный хлам: гайка, ключ, гвоздь, ложка, скрепка, болт.
import type { Rig } from '../engine/rig';
import { add, curve, eye, F3, lathe, sat, smoothLine, TAU, type V3 } from './kit';
import { M, T } from './skin';
export type GPose = 'kx' | 'ky' | 'kz' | 'kh' | 'kp' | 'kl' | 'kw' | 'kt' | 'klid' | 'kdiz' | 'kn' | 'ktg';
export function compass(r: Rig, A: Record<GPose, number>, t: number, to: V3): V3 {
  r.skin = 3000; r.tag = 'пёс'; const G = F3.yaw(A.kh, [A.kx, A.ky, A.kz]), wk = A.kw, B = new F3(G.p(0, 0, 11.4 - A.kl * 4.6), G.f, G.s, G.u).pitch(A.kp).roll(A.kt), C = B.pitch(-0.24);
  if (A.kx > 72) return C.o; r.hull('пёс', C.p(-1, 0, 0), C.p(0.4, 0, 0), 5.6);
  // корпус: латунная баночка, спереди стекло
  lathe(r, new F3(C.p(-4.5, 0, 0), C.u, C.s, C.f), [[0, 4.6], [0.5, 6.2], [2, 7.2], [6, 7.4], [8, 7.6], [9, 7.6], [9.6, 6.9]], { ...M.gold, alt: (q) => (q[0] > 9 && q[0] < 11 ? T.cop : null) }, { n: 28, m: 24, cap0: true, cap1: true });
  const Z = C.at(5.2, 0, 0), ring = (R: number, f: number, m: typeof M.cream, n = 28) => r.poly(Array.from({ length: n }, (_, i) => Z.p(f, Math.cos((i / n) * TAU) * R, Math.sin((i / n) * TAU) * R)), m, 0.1); ring(6.3, 0.05, M.cream); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = i % 3 ? 5.4 : 4.6; r.cap(Z.p(0.2, Math.cos(a) * l, Math.sin(a) * l), Z.p(0.2, Math.cos(a) * 6, Math.sin(a) * 6), i % 3 ? 0.18 : 0.34, i % 3 ? 0.18 : 0.34, i === 3 ? M.red : M.arm); }
  // стрелка-нос: красным концом к хозяину
  const d = add(to, Z.o, -1), a = A.kn + Math.atan2(d[0] * Z.u[0] + d[1] * Z.u[1] + d[2] * Z.u[2], d[0] * Z.s[0] + d[1] * Z.s[1] + d[2] * Z.s[2]) + 0.05 * Math.sin(t * TAU * 2), n = (l: number, w: number): V3 => Z.p(1, Math.cos(a) * l - Math.sin(a) * w, Math.sin(a) * l + Math.cos(a) * w); r.poly([n(5.8, 0), n(0, 1.5), n(0, -1.5)], M.red, 0.3); r.poly([n(-5.2, 0), n(0, -1.5), n(0, 1.5)], M.stl, 0.3); r.ell(Z, [1.2, 0, 0], [0.9, 1.2, 1.2], M.ink);
  for (const s of [1, -1]) { const E = C.at(3.6, s * 3.3, 7.6); eye(r, E, 2.5, 2.9, { lx: A.kdiz > 0.5 ? Math.sin(t * 14 + s) : -Math.cos(a) * 0.7, ly: A.kdiz > 0.5 ? Math.cos(t * 14 + s) : Math.sin(a) * 0.5, lid: sat(A.klid), white: M.wht, iris: M.arm, pupil: M.ink, skin: { T: T.gold }, ink: M.ink }); }
  // язык
  if (A.ktg > 0.05) { r.ell(Z, [0.7, 1.4, -4.6 - A.ktg * 1.4], [0.6, 1.1, 1.9 * A.ktg], M.pink); }
  // лапки и хвост-колечко
  for (const [i, f, s] of [[0, 3, 1], [1, 3, -1], [2, -3, -1], [3, -3, 1]] as const) { const w = Math.sin(t * TAU * 2.4 + (i & 1 ? 0 : Math.PI)) * wk, ft = G.p(f + w * 2.2, s * 3.6, 1 + Math.max(0, Math.cos(t * TAU * 2.4 + (i & 1 ? 0 : Math.PI))) * 2 * wk); r.cap(C.p(f * 0.8, s * 3.4, -5.4), ft, 1.2, 1.1, M.cop); r.ell(new F3(ft, G.f, G.s, G.u), [0.8, 0, 0], [2.2, 1.6, 1.1], M.gold); }
  const wag = Math.sin(t * TAU * 3) * 0.5 * (1 - A.kdiz), q = C.at(-5.5, 0, 4).roll(wag); r.cap(q.p(0, 0, -1), q.p(-1.4, 0, 2), 0.9, 0.8, M.cop); for (let i = 0; i < 10; i++) { const g = (j: number): V3 => q.p(-1.8, Math.cos((j / 10) * TAU) * 2.2, 4.4 + Math.sin((j / 10) * TAU) * 2.2); r.cap(g(i), g(i + 1), 0.62, 0.62, M.gold); }
  return C.o;
}
export type Kind = 'гайка' | 'ключ' | 'гвоздь' | 'ложка' | 'скрепка' | 'болт';
export function iron(r: Rig, k: Kind, F: F3): void {
  r.tag = 'железо'; const hex = (z0: number, z1: number, R: number, m: typeof M.stl) => { const p = (i: number, z: number) => F.p(Math.cos((i / 6) * TAU) * R, Math.sin((i / 6) * TAU) * R, z); for (let i = 0; i < 6; i++) r.poly([p(i, z0), p(i + 1, z0), p(i + 1, z1), p(i, z1)], m); r.poly([0, 1, 2, 3, 4, 5].map((i) => p(i, z1)), m); r.poly([5, 4, 3, 2, 1, 0].map((i) => p(i, z0)), m); };
  if (k === 'гайка') { hex(-1.3, 1.3, 3.6, M.stl); r.ell(F, [0, 0, 1.3], [1.7, 1.7, 0.2], M.ink); r.ell(F, [0, 0, -1.3], [1.7, 1.7, 0.2], M.ink); }
  if (k === 'болт') { hex(-1.2, 1.2, 3, M.gold); lathe(r, F, [[1, 1.4], [4, 1.4], [8, 1.4], [8.6, 0.9]], { ...M.gold, alt: (q) => (Math.floor(q[0] * 1.4) & 1 ? T.cop : null) }, { n: 12, m: 16, cap1: true }); }
  if (k === 'гвоздь') { r.cap(F.p(0, 0, -5), F.p(0, 0, 5), 0.8, 0.7, M.stl); r.cap(F.p(0, 0, 5), F.p(0, 0, 7.4), 0.7, 0.1, M.stl); r.ell(F, [0, 0, -5.4], [2, 2, 0.6], M.stl); }
  if (k === 'ложка') { r.ell(F, [0, 0, 6], [0.8, 2.9, 4], M.stl); r.ell(F, [0.5, 0, 6.2], [0.6, 2.1, 3.1], { T: T.stl.slice(0, 4), spec: true }); curve(r, smoothLine([F.p(0, 0, 2.4), F.p(-0.5, 0, -2), F.p(0, 0, -8)], 6), 0.75, 1.1, M.stl); }
  if (k === 'ключ') { for (let i = 0; i < 10; i++) { const g = (j: number): V3 => F.p(0, Math.cos((j / 10) * TAU) * 2.6, -4.4 + Math.sin((j / 10) * TAU) * 2.6); r.cap(g(i), g(i + 1), 0.8, 0.8, M.mint); } r.cap(F.p(0, 0, -1.8), F.p(0, 0, 6), 0.85, 0.85, M.mint); for (const z of [3.4, 5.4]) r.cap(F.p(0, 0, z), F.p(0, 2.2, z), 0.7, 0.7, M.mint); }
  if (k === 'скрепка') curve(r, smoothLine([F.p(0, 1.2, -2.6), F.p(0, 1.2, 2.6), F.p(0, 0, 4), F.p(0, -1.2, 2.6), F.p(0, -1.2, -3.8), F.p(0, 0.4, -5.2), F.p(0, 2.2, -3.8), F.p(0, 2.2, 4)], 26), 0.45, 0.45, M.pink);
}
