// Краб в медном чайнике. Кипит от злости, а чай всё равно наливает всем.
import { bone, hide, talon, wire } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, cross, curve, eye, F3, fbm, frame, hash, lathe, mix, mul, norm, nz, smoothLine, sub, TAU, type Mat, type V3 } from './kit';
import { flat, INK, M, T } from './skin';
void wire; void INK;
const seg = (r: Rig, a: V3, b: V3, w0: number, w1: number, up: V3, m: Mat = M.crab) => { const c = mix3(a, b, 0.5); return hide(r, bone([a, mix3(a, c, 0.4), c, mix3(c, b, 0.6), b], [[w0 * 0.62, w0 * 0.62, w0 * 0.62], [w0, w0, w0], [(w0 + w1) * 0.5, (w0 + w1) * 0.54, (w0 + w1) * 0.5], [w1 * 1.12, w1 * 1.12, w1 * 1.12], [w1 * 0.7, w1 * 0.7, w1 * 0.7]], up), { n: 14, m: 12, cap0: true, cap1: true, mat: { ...m, alt: (q) => (hash(Math.floor(q[0] * 1.1), Math.floor(q[1] * 1.2)) > 0.86 ? [T.crab[1], T.crab[2], T.crab[3], T.crab[4], T.crab[5], T.crab[5]] : null) } }); };
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const knob = (r: Rig, c: V3, k: number) => r.ball(c, k, M.tip);
/** Клешня: ладонь, нижний палец и подвижный верхний с зубцами. d — куда смотрит, up — где верхний палец. gap — раскрытие. */
function claw(r: Rig, w: V3, d: V3, up: V3, k: number, gap: number): F3 {
  const F = frame(w, d, up), sp: Mat = { ...M.crab, alt: (q) => (hash(Math.floor(q[0] * 1.3), Math.floor(q[1] * 1.3)) > 0.84 ? [T.crab[1], T.crab[2], T.crab[3], T.crab[4], T.crab[5], T.crab[5]] : q[0] > 8.6 * k ? T.tip : null) };
  const low = [[0, 0, 0, 1.5, 1.6], [2.2, 0, -0.2, 3.0, 2.5], [5.4, 0, -0.5, 3.5, 2.7], [8.4, 0, -1.7, 2.1, 1.7], [11, 0, -1.7, 1.35, 1.15], [13.6, 0, -0.7, 0.4, 0.4]]; // ладонь и нижний палец
  hide(r, low.map(([f, s, u, a, b]) => ({ c: F.p(f * k, s * k, u * k), s: F.s, f: F.u, w: b * k, a: a * k, b: a * k })), { n: 18, m: 24, mat: sp, cap0: true, cap1: true });
  const G = F.at(6.2 * k, 0, 1.5 * k).pitch(-gap), hi = [[-0.6, 0, 1.3, 1.3], [1.6, 0.8, 1.7, 1.4], [4.2, 1.1, 1.35, 1.1], [6.6, 0.3, 0.8, 0.75], [8.2, -1.0, 0.3, 0.3]];
  hide(r, hi.map(([f, u, a, b]) => ({ c: G.p(f * k, 0, u * k), s: G.s, f: G.u, w: b * k, a: a * k, b: a * k })), { n: 16, m: 16, mat: { ...M.crab, alt: (q) => (q[0] > 4.4 * k ? T.tip : null) }, cap0: true, cap1: true });
  for (let i = 0; i < 4; i++) { r.ball(G.p((3 + i * 1.25) * k, 0, (-0.3 - i * 0.12) * k), 0.5 * k, M.tip); r.ball(F.p((9.4 + i * 1.1) * k, 0, (-0.35 + i * 0.13) * k), 0.5 * k, M.tip); }
  for (const [f, s, u] of [[3, 1.6, 2.2], [5, 1.9, 2.3], [2.2, -1.2, 2.4], [4.4, 0.2, 2.9]]) r.ball(F.p(f * k, s * k, u * k), 0.55 * k, M.tip);
  return F;
}
export interface Out { spout: V3; dir: V3; gap: V3; K: F3 }
export function crab(r: Rig, o: V3, cup: V3): Out {
  r.skin = 100; const K = F3.yaw(Math.PI / 2 + 0.12, o).roll(0.32), base = K.p(0, 0, -9);
  // ——— ноги и грудь под чайником ———
  r.tag = 'тело'; const B = frame(add(base, [0.6, 0.5, -1.2]), [0, 1, 0], [0.1, 0, 1]); r.ell(B, [0, 0, 0], [7.6, 9.2, 3.8], M.crab); r.ell(B, [3.8, 0, -0.9], [4.6, 5.6, 2.6], { ...M.belly, alt: (q) => (Math.abs(((q[1] * 3.2 + 9) % 1) - 0.5) > 0.42 ? [T.belly[0], T.belly[0], T.belly[1], T.belly[2], T.belly[3]] : null) });
  const legs: [number, V3, V3][] = [[-1, [10, 9, 0], [17, 14, 0]], [-1, [15, 0, 0], [25, 3, 0]], [-1, [13, -9, 0], [21, -13, 0]], [1, [10, 9, 0], [15.5, 15, 0]], [1, [14, -2, 0], [21, -2, 0]], [1, [12, -10, 0], [19, -14, 0]]];
  legs.forEach(([s, k, t], i) => { r.tag = 'нога' + i; const x = -s, h = B.p(k[1] * 0.4, s * 6.4, 0.2), kn: V3 = [B.o[0] + x * k[0], B.o[1] + k[1], 11.4 + 1.6 * hash(i, 4)], an: V3 = [B.o[0] + x * mix(k[0], t[0], 0.62), B.o[1] + mix(k[1], t[1], 0.62), 5.2], ft: V3 = [B.o[0] + x * t[0], B.o[1] + t[1], 0]; seg(r, h, kn, 1.9, 2.0, [0, 0, 1]); seg(r, kn, an, 1.9, 1.5, [0, 1, 0]); knob(r, kn, 1.45); knob(r, an, 1.15); const d = norm(sub(ft, an)); hide(r, bone([an, mix3(an, ft, 0.4), ft], [[1.2, 1.2, 1.2], [1.1, 1.1, 1.1], [0.15, 0.15, 0.15]], [0, 1, 0.1]), { n: 12, m: 8, mat: { T: T.tip, spec: true } }); for (let j = 0; j < 3; j++) { const q = mix3(kn, an, 0.25 + j * 0.27); talon(r, add(q, [x * 1.2, 0.4, 0.8]), [x, 0.3, 0.5], [0, 0, -1], 1.3, 0.32, M.tip); } void d; });
  // ——— чайник: битая медь, прозелень, сажа, заплата ———
  r.tag = 'чайник'; const cop: Mat = { T: T.cop, spec: true, alt: (q) => { const [z, w] = q, n = fbm(w * 0.16 + 3, z * 0.2), e = nz(w * 0.5, z * 0.5); if (z < 5.6 + 1.8 * nz(w * 0.45, 2)) return T.soot; if (z > 6 && z < 24 && n > 0.63) return n > 0.655 || e > 0.55 ? T.pat : null; const dr = nz(w * 0.8, 7); if (z > 17 - dr * 7 && z < 19 && dr > 0.66) return T.pat; return null; } };
  const dent = (t: number, a: number) => { let d = 0; for (let i = 0; i < 46; i++) { const u = hash(i, 1) * 0.8 + 0.1, g = hash(i, 2) * TAU, x = ((((a - g) % TAU) + TAU * 1.5) % TAU) - Math.PI; d -= 0.017 * Math.exp(-((t - u) * 15) ** 2 - (x * 5.2) ** 2); } return d; };
  const body = lathe(r, K, [[-9.2, 7.6], [-8.6, 9.9], [-5, 12.6], [-0.5, 13.3], [4, 12.0], [7.2, 9.0], [8.6, 7.2]], cop, { n: 56, m: 42, cap0: true, bump: dent });
  const ring = (z: number, R: number, w: number, m: Mat, n = 34) => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU; r.cap(K.p(Math.cos(a) * R, Math.sin(a) * R, z), K.p(Math.cos(b) * R, Math.sin(b) * R, z), w, w, m); } };
  ring(8.7, 7.2, 0.62, { T: T.cop, spec: true, bias: 0.12 }); ring(-8.4, 10.2, 0.7, { T: T.soot, bias: 0.1 }); lathe(r, K, [[8.6, 7.0], [5.5, 6.4], [4.6, 0.3]], { T: T.hot, glow: 0.75, alt: undefined }, { n: 26, two: { T: T.hot, glow: 0.75 } });
  // заплата на заклёпках
  { const G: V3[][] = Array.from({ length: 6 }, (_, i) => Array.from({ length: 7 }, (_, j) => body(0.36 + i * 0.05, Math.PI / 2 - 0.62 + j * 0.085, 0.35).p)); r.skin++; const g = r.skin; for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) { const n = body(0.36 + i * 0.05, Math.PI / 2 - 0.62 + j * 0.085).n; r.poly([G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]], { T: T.brass, spec: true, bias: -0.05 }, 0, [n, n, n, n], undefined, undefined, g); } for (const [i, j] of [[0, 0], [0, 3], [0, 6], [5, 0], [5, 3], [5, 6], [2, 0], [2, 6]]) r.ball(G[i][j], 0.5, M.brass); }
  for (let i = 0; i < 22; i++) r.ball(body(0.86, (i / 22) * TAU, 0.1).p, 0.42, { T: T.cop, spec: true, bias: 0.15 });
  // носик и дужка
  r.tag = 'носик'; const sp = smoothLine([K.p(0, 10.4, -3.6), K.p(0, 15.6, -2.4), K.p(0, 18.6, 2.2), K.p(0, 20.6, 7.4), K.p(0, 23.8, 8.8)], 12); hide(r, bone(sp, sp.map((_, i) => { const w = 3.5 - i * 0.16 + (i > 10 ? 0.25 : 0); return [w, w, w] as [number, number, number]; }), K.f), { n: 18, m: 36, mat: { T: T.cop, spec: true, alt: (q) => (nz(q[0] * 0.5, q[1] * 0.5) > 0.77 ? T.pat : null) } });
  const tip = sp[12], td = norm(sub(sp[12], sp[11])); { const e1 = K.f, e2 = norm(cross(td, e1)); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, b = ((k + 1) / 16) * TAU, R = 1.75; r.cap(add(add(tip, e1, Math.cos(a) * R), e2, Math.sin(a) * R), add(add(tip, e1, Math.cos(b) * R), e2, Math.sin(b) * R), 0.42, 0.42, { T: T.cop, spec: true, bias: 0.15 }); } r.ell(frame(tip, td, K.f), [0.1, 0, 0], [0.25, 1.5, 1.5], { T: T.soot }); }
  r.tag = 'дужка'; const hd = smoothLine([K.p(0, 8.6, 7.4), K.p(-0.6, 11.6, 13.4), K.p(-1.8, 9.4, 21), K.p(-2.2, 0, 24.6), K.p(-1.8, -9.4, 21), K.p(-0.6, -11.6, 13.4), K.p(0, -8.6, 7.4)], 30); curve(r, hd, 0.85, 0.85, { T: T.cop, spec: true, bias: 0.05 }); curve(r, hd.slice(11, 20), 1.6, 1.6, { T: T.wood, spec: true, alt: (q) => (q[0] < 0.12 ? T.brass : null) }); for (const s of [-1, 1]) { r.ball(K.p(0.2, s * 8.8, 7.3), 1.4, M.brass); }
  // ——— глаза приподняли крышку ———
  r.tag = 'глаза'; const EY = [1, -1].map((s) => { const q = K.p(4.0, s * 3.5, 12.0 + (s > 0 ? -0.5 : 0.5)); r.cap(K.p(2.2, s * 2.4, 6), add(q, K.u, -1.2), 1.0, 1.15, M.crab); return { s, q }; });
  for (const { s, q } of EY) { const E = frame(q, add(add([0, 1, 0.02], K.s, 0.2), K.u, 0.02), K.u); r.ell(E, [-0.5, 0, -0.3], [2.3, 3.15, 3.2], M.crab); eye(r, E.at(0.6, 0, 0), 2.75, 2.85, { lx: 0.5, ly: -0.42, lid: 0.32, low: 0.13, slant: s * -0.42, white: M.eye, iris: M.iris, pupil: M.pupil, skin: { T: T.crab, bias: 0.12, spec: true }, ink: M.ink, pk: 0.9 }); }
  r.tag = 'крышка'; const Ld = K.at(0.4, -0.4, 14.9).roll(-0.13).pitch(-0.16), lid: Mat = { T: T.cop, spec: true, alt: (q) => (nz(q[1] * 0.4 + 9, q[0] * 0.4) > 0.74 ? T.pat : null) }; lathe(r, Ld, [[-0.4, 8.1], [0.9, 7.9], [2.6, 6.0], [3.9, 3.4], [4.5, 1.3]], lid, { n: 36, m: 12, cap1: true, two: { T: T.soot, bias: -0.1 }, bump: (t, a) => 0.012 * Math.sin(a * 9 + t * 8) }); for (let k = 0; k < 34; k++) { const a = (k / 34) * TAU, b = ((k + 1) / 34) * TAU; r.cap(Ld.p(Math.cos(a) * 8.1, Math.sin(a) * 8.1, -0.4), Ld.p(Math.cos(b) * 8.1, Math.sin(b) * 8.1, -0.4), 0.62, 0.62, { T: T.cop, spec: true, bias: 0.12 }); } r.cap(Ld.p(0, 0, 4.4), Ld.p(0, 0, 5.8), 0.8, 0.7, M.brass); r.ball(Ld.p(0, 0, 7), 1.5, M.brass);
  // усики
  r.tag = 'усы'; for (const s of [1, -1]) curve(r, smoothLine([K.p(5.6, s * 1.0, 8.6), K.p(9, s * 2.4, 11), K.p(12, s * 5.4, 9.5), K.p(13.5, s * 8.2, 5.4)], 12), 0.42, 0.14, M.tip);
  // ——— клешни ———
  r.tag = 'клешняЛ'; const sl = B.p(4.2, 5.4, 0.8), wl: V3 = [cup[0] + 13.4, cup[1] + 1.6, cup[2] + 3.2], el: V3 = [wl[0] + 3.4, wl[1] + 5, wl[2] - 3.6]; seg(r, sl, el, 2.2, 2.5, [0, 0, 1]); seg(r, el, wl, 2.4, 1.9, [0, 1, 0]); knob(r, el, 1.9); claw(r, wl, norm([-1, -0.12, -0.04]), [0.05, 0.25, 1], 0.68, 0.2);
  r.tag = 'клешняП'; const sr = B.p(4.4, -5.6, 1.0), er = add(sr, [9.6, 5.6, 1.6]), wr = add(er, [4.2, 0.6, 7.0]); seg(r, sr, er, 2.6, 3.0, [0, 0, 1]); seg(r, er, wr, 2.9, 2.3, [0, 1, 0]); knob(r, er, 2.3); const C = claw(r, wr, norm([0.12, 0.16, 1]), [-1, 0.2, 0.1], 1.12, 0.62);
  // щипок над сахаром: кусок зажат самыми кончиками
  r.tag = 'сахар'; const sg = frame(C.p(15.0, 0, 1.6), C.f, C.u).turn(0.4); { const h = 1.55, q = (a: V3, b: V3, c: V3, d: V3) => r.poly([a, b, c, d].map((v) => sg.p(v[0] * h, v[1] * h, v[2] * h)), { T: T.por, bias: 0.05 }); q([1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]); q([-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1]); q([1, 1, -1], [-1, 1, -1], [-1, 1, 1], [1, 1, 1]); q([-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]); q([1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, 1]); q([-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]); }
  return { spout: tip, dir: td, gap: K.p(4, 0, 10), K };
}
/** Чашка с ручкой вправо, на блюдце-ракушке. */
export function teacup(r: Rig, o: V3, k: number, full = 1, tone: Mat['T'] = T.por, ear = 0): void {
  const F = frame(o, [0, 1, 0], [0, 0, 1]), pat: Mat = { T: tone, spec: true, alt: (q) => { const a = Math.sin((q[1] / k) * 2.1), z = q[0] / k; return (z > 4.0 && z < 4.45) || Math.abs(z - 2.4 - a * 0.55) < 0.3 ? T.blue : null; } };
  lathe(r, F, [[0, 1.5 * k], [0.5 * k, 1.3 * k], [1.1 * k, 2.1 * k], [2.8 * k, 3.2 * k], [4.7 * k, 3.6 * k]], pat, { n: 26, m: 14, cap0: true, two: { T: tone, bias: -0.15 } }); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, b = ((i + 1) / 24) * TAU; r.cap(F.p(Math.cos(a) * 3.6 * k, Math.sin(a) * 3.6 * k, 4.7 * k), F.p(Math.cos(b) * 3.6 * k, Math.sin(b) * 3.6 * k, 4.7 * k), 0.2 * k, 0.2 * k, { T: T.brass, bias: 0.2 }); }
  if (full) r.ell(F, [0, 0, 3.7 * k], [3.2 * k, 3.2 * k, 0.12 * k], M.tea); const E = F.turn(ear); curve(r, smoothLine([E.p(0, -3.3 * k, 4.0 * k), E.p(0, -5.2 * k, 4.2 * k), E.p(0, -5.6 * k, 2.4 * k), E.p(0, -4.0 * k, 1.1 * k), E.p(0, -2.6 * k, 1.3 * k)], 12), 0.46 * k, 0.46 * k, { T: tone, spec: true });
}
void flat; void mul;
