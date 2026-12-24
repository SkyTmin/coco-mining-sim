// Птичка из красной бумаги на палочке: грани складками, крылья и хвост нарезаны полосками, глаз-пуговица.
import { add, curve, eye, F3, frame, mix, mul, norm, sat, TAU, type V3 } from './kit';
import type { Rig } from '../engine/rig';
import { M, T } from './skin';
import { POST, TOP } from './scene';
export interface BPose { byaw: number; bpit: number; brol: number; bz: number; fl: number; fr: number; hy: number; ht: number; blid: number; bex: number; bey: number; bbrow: number; beak: number; crest: number; fan: number }
export interface BOut { c: V3; head: V3; beak: V3; top: V3; wl: V3; wr: V3; tail: V3 }
const Z = 1.22;
export function bird(r: Rig, A: BPose, t: number): BOut {
  r.skin = 1000; const o: V3 = [POST[0], POST[1], TOP + 5 + A.bz + 0.25 * Math.sin((t * TAU) / 2)], F = F3.yaw(A.byaw, o).pitch(A.bpit).roll(A.brol + 0.02 * Math.sin((t * TAU) / 4)).scale(Z), p = (a: number, b: number, c: number) => F.p(a, b, c);
  r.tag = 'палочка'; r.cap([POST[0], POST[1], 13.6], [o[0], o[1], o[2] - 4], 0.62, 0.62, M.pale);
  r.tag = 'тело'; const N = p(5.6, 0, 4.4), B = p(-8, 0, 2.6), R = p(-1.5, 0, 5.4), Kl = p(-0.5, 0, -5), C = p(6.8, 0, -1.4); for (const s of [-1, 1]) { const L = p(0.4, s * 4.2, -0.2), g = (P: V3[], m = M.red, b = 0) => r.poly(s > 0 ? P : [...P].reverse(), m, b); g([C, N, L]); g([N, R, L], M.red, 0.1); g([R, B, L], M.redd); g([B, Kl, L], M.redd); g([Kl, C, L], M.red); for (const [a, b] of [[C, L], [R, L], [Kl, L]]) r.line(add(a, F.v(0, s * 0.16, 0)), add(b, F.v(0, s * 0.16, 0)), T.red[0], 0, 0.5); }
  r.hull('тело', p(4, 0, 0), p(-6, 0, 1.4), 4 * Z, 2.4 * Z);
  // шея и голова
  const HF = F.at(8.4, 0, 9.6).turn(A.hy).pitch(A.ht), h = (a: number, b: number, c: number) => HF.p(a, b, c); r.tag = 'голова';
  for (const s of [-1, 1]) { const g = (P: V3[], m = M.red, b = 0) => r.poly(s > 0 ? P : [...P].reverse(), m, b), sd = h(0.2, s * 3.3, 0.2), nl = p(3.6, s * 2.9, 2.2); g([C, sd, nl]); g([C, h(2.6, 0, -2.6), sd]); g([nl, sd, h(-3.4, 0, 1)], M.redd); g([nl, h(-3.4, 0, 1), R], M.redd); g([h(2.6, 0, -2.6), h(4, 0, 0.6), sd]); g([h(4, 0, 0.6), h(0.6, 0, 4.2), sd], M.red, 0.1); g([h(0.6, 0, 4.2), h(-3.4, 0, 1), sd], M.redd); }
  r.hull('голова', h(0, 0, 0.6), h(1, 0, 0.4), 3.4 * Z, 3 * Z);
  { const j = A.beak, tip = h(9.4 - j * 0.6, 0, -0.4 + j * 1.6), low = h(8 - j * 1.4, 0, -1.4 - j * 3.6); for (const s of [-1, 1]) { const g = (P: V3[], m: typeof M.gold) => r.poly(s > 0 ? P : [...P].reverse(), m); g([h(4, 0, 1.7), h(2.9, s * 1.7, -0.3), tip], M.gold); g([h(2.9, s * 1.7, -0.5), h(3, 0, -2), low], M.brass); if (j > 0.15) g([h(2.9, s * 1.6, -0.3), tip, h(3, 0, -0.6)], M.tip); } }
  for (const s of [-1, 1]) { const E = frame(h(1.5, s * 2.75, 1.35), HF.v(0.34, s, 0.1), HF.u); eye(r, E, 2.15 * Z, 2.35 * Z, { lx: A.bex * s * -1, ly: A.bey, lid: sat(A.blid), low: 0, slant: 0, white: M.wht, iris: M.ink, pupil: M.ink, skin: M.redd, ink: M.ink, pk: 0.78 }); const b = 2.9 + A.bbrow * 0.8; r.poly([E.p(2.2, -2.2, b - A.bbrow * 0.9 * s * 0), E.p(2.3, 2.2, b), E.p(2.0, 2.0, b + 0.9), E.p(2.0, -1.8, b + 1)], M.ink, 1); }
  for (let i = 0; i < 4; i++) { const a = 1.25 + i * 0.34 - A.crest * 0.5, l = 6.4 - i * 0.7, q = (u: number, w: number, e: number) => h(0.4 - i * 0.9 + Math.cos(a + u * 0.9) * l * u, w, 3.7 - i * 0.6 + Math.sin(a + u * 0.9) * l * u + e); for (let k = 0; k < 3; k++) r.poly([q(k / 3, -0.75, 0), q(k / 3, 0.75, 0), q((k + 1) / 3, k === 2 ? 0.1 : 0.75, 0), q((k + 1) / 3, k === 2 ? -0.1 : -0.75, 0)], i & 1 ? M.redd : M.red, 0.2); }
  // хвост гармошкой
  r.tag = 'хвост'; const n = 7, tl: V3[] = []; for (let i = 0; i <= n; i++) { const u = i / n - 0.5, a = u * (1.1 + A.fan * 1.2), l = 13.5 - Math.abs(u) * 3 + (i & 1 ? 0 : 1); tl.push(p(-7.4 - Math.cos(a) * l * 0.86, (i & 1 ? 0.7 : -0.7), 2.8 + Math.sin(a + 0.55 + A.fan * 0.2) * l)); } for (let i = 0; i < n; i++) { r.poly([B, tl[i], tl[i + 1]], i & 1 ? M.redd : M.red); r.line(tl[i], tl[i + 1], T.red[4], 0, 0.5); }
  // крылья: полоски с белым срезом
  const tips: V3[] = []; for (const [s, f] of [[1, A.fl], [-1, A.fr]] as const) { r.tag = s > 0 ? 'крылоЛ' : 'крылоП'; const a = mix(-0.55, 1.35, f), out = F.v(0, s * Math.cos(a), Math.sin(a)), up = F.v(0, -s * Math.sin(a), Math.cos(a)); for (let i = 5; i >= 0; i--) { const b = 0.1 + i * 0.3, d = add(mul(out, Math.cos(b)), F.v(-1, 0, 0), Math.sin(b)), l = 16 - i * 1.5, w = 1.9, c = add(p(2.6 - i * 1.15, s * 3, 2.6), up, 0.12 * (5 - i)), v = norm(add(F.v(1, 0, 0), d, -((F.v(1, 0, 0)[0] * d[0] + F.v(1, 0, 0)[1] * d[1] + F.v(1, 0, 0)[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))), g = (u: number, k: number): V3 => add(add(add(c, d, u * l), v, k * w), up, Math.sin(u * 2.2) * 0.9); const P = [g(0, -0.7), g(0, 0.7), g(0.45, 1.05), g(0.84, 0.9), g(1, 0), g(0.8, -0.9), g(0.45, -1.0)], m = i & 1 ? M.redd : M.red; r.poly(P, m, 0.1 * (5 - i)); r.line(g(0.45, 1.05), g(0.84, 0.9), T.red[4], 0, 0.6 + 0.1 * (5 - i)); r.line(g(0.84, 0.9), g(1, 0), T.red[4], 0, 0.6 + 0.1 * (5 - i)); if (i === 0) tips.push(g(1, 0)); r.hull(r.tag, g(0.2, 0), g(0.8, 0), 0.6, 0.5); } }
  void curve; return { c: o, head: h(0.6, 0, 1), beak: h(8, 0, -0.4), top: h(0, 0, 6), wl: tips[0], wr: tips[1], tail: tl[3] };
}
