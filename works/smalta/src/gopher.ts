// Суслик: тоже ждёт. Стоит столбиком, рядом чемодан.
import { add, box, curve, eye, F3, frame, lathe, sat, type V3 } from './kit';
import type { Rig } from '../engine/rig';
import { M } from './skin';
export interface GPose { gx: number; gy: number; gz: number; gyaw: number; ghy: number; ghp: number; glid: number; gex: number; gey: number; gup: number; gfw: number; gmo: number; gst: number }
export interface GOut { head: V3; hand: V3; top: V3; HF: F3 }
export const BAG: V3 = [-31, 11, 0];
export function gopher(r: Rig, A: GPose): GOut {
  r.skin = 3000; const F = F3.yaw(A.gyaw, [A.gx, A.gy, A.gz]), s = 1 + A.gst * 0.12, p = (a: number, b: number, c: number) => F.p(a, b, c * s);
  r.tag = 'суслик'; const B = new F3(p(0, 0, 0), F.f, F.s, F.u); lathe(r, B, [[0.4, 3], [1.4, 4.9], [4.6, 5.3], [8.6 * s, 4.3], [12 * s, 3.1], [13.4 * s, 2.5]], M.fur, { n: 20, m: 14, cap1: true }); r.ell(F, [1.5, 0, 6 * s], [4.3, 3.5, 5.6 * s], M.bel); r.hull('суслик', p(0, 0, 4.6), p(0, 0, 10), 4.6, 3.4);
  curve(r, [p(-4, 0, 1.6), p(-7.4, 1, 1.4), p(-9.8, 2.6, 3)], 1.4, 0.6, M.fur); for (const b of [-2.6, 2.6]) r.ell(F, [2.6, b, 0.8], [2.7, 1.4, 0.9], M.bel);
  const HF = new F3(p(0.8, 0, 15.6), F.f, F.s, F.u).turn(A.ghy).pitch(A.ghp), h = (a: number, b: number, c: number) => HF.p(a, b, c); r.tag = 'суслик голова'; r.ell(HF, [0, 0, 0], [4.7, 4, 3.9], M.fur); r.ell(HF, [3, 0, -1.1], [2.9, 2.6, 2.1], M.bel); r.ball(h(5.9, 0, -0.3), 0.9, M.ink); r.hull('суслик голова', h(-0.6, 0, 0), h(1.6, 0, 0), 3.4, 3.2);
  r.poly([h(5.4, -0.9, -2.3), h(5.4, 0.9, -2.3), h(5.1, 0.8, -4 - A.gmo * 0.6), h(5.1, -0.8, -4 - A.gmo * 0.6)], M.wht, 0.7); if (A.gmo > 0.1) r.ell(HF, [4.4, 0, -3.1 - A.gmo * 0.7], [1, 1.3, 1.1 * A.gmo], M.ink);
  for (const b of [-1, 1]) { r.ball(h(-1.2, b * 3.5, 2.7), 1.15, M.fur); r.ball(h(-0.7, b * 3.8, 2.7), 0.6, M.deep); eye(r, frame(h(2.4, b * 2.5, 1.3), HF.v(0.62, b * 0.7, 0.1), HF.u), 1.75, 2, { lx: b * A.gex * -1, ly: A.gey, lid: sat(A.glid), low: 0, slant: 0, white: M.wht, iris: M.ink, pupil: M.ink, skin: M.fur, ink: M.ink, pk: 0.94 }); }
  let hand: V3 = p(5, -1, 9); r.tag = 'суслик лапа'; for (const b of [-1, 1]) { const u = b < 0 ? A.gup : 0, f = b < 0 ? A.gfw : 0, sh = p(0.6, b * 3.4, 11), e = p(2.6 + f * 1.5, b * (4.4 - u * 0.4), 8 + u * 5), w = p(5 + f * 3, b * (1.6 + u * 1.6), 9 + u * 9); r.cap(sh, e, 1.5, 1.2, M.fur); r.cap(e, w, 1.15, 0.95, M.fur); r.ball(w, 1.25, M.bel); if (b < 0) hand = w; }
  return { head: HF.o, hand, top: h(0, 0, 4), HF };
}
export function bag(r: Rig, o: V3 = BAG, a = 0.35, up = 0): void { r.tag = 'чемодан'; const F = F3.yaw(a, add(o, [0, 0, 1], up)); box(r, F, [-3, -7, 0.8], [3, 7, 10.4], M.case, M.blu); for (const b of [-4.4, 4.4]) box(r, F, [-3.2, b - 0.7, 0.8], [3.25, b + 0.7, 10.65], M.amb); for (const b of [-6, 6]) for (const f of [-2.4, 2.4]) r.ball(F.p(f, b, 0.7), 0.8, M.gold); curve(r, [F.p(0, -2.4, 10.4), F.p(0, -2, 12.6), F.p(0, 2, 12.6), F.p(0, 2.4, 10.4)], 0.55, 0.55, M.ink); r.ball(F.p(3.2, 0, 8), 0.8, M.gold); }
