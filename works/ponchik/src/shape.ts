// Мелкие помощники лепки: точёные тела, изогнутые листья, глаз, кулак вокруг рукояти.
import { add, cross, dot, len, mixV, norm, sub, type V3 } from '../engine/all';
import { bone, hide, mul, talon, tuft, type Sec, type Skin } from '../engine/body';
import { F3, type Mat, type Rig } from '../engine/rig';
import { INKM, M, T } from './skin';
export const TAU = Math.PI * 2;
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const sm = (x: number) => x * x * (3 - 2 * x);
export const step = (a: number, b: number, x: number) => sm(sat((x - a) / (b - a)));
/** Система координат: вперёд и подсказка «верх». */
export function frame(o: V3, fwd: V3, up: V3): F3 { const f = norm(fwd); let s = cross(up, f); if (len(s) < 1e-4) s = cross([0, 0, 1], f); if (len(s) < 1e-4) s = cross([1, 0, 0], f); s = norm(s); return new F3(o, f, s, norm(cross(f, s))); }
export function blend(a: F3, b: F3, u: number): F3 { return u <= 0 ? a : u >= 1 ? b : frame(mixV(a.o, b.o, u), mixV(a.f, b.f, u), mixV(a.u, b.u, u)); }
/** Точёное тело: профиль [высота, радиус], kx — насколько шире вбок. Возвращает точку поверхности. */
export function lathe(r: Rig, F: F3, prof: [number, number][], mat: Skin['mat'], o: Partial<Skin> & { kx?: number; e?: number } = {}) {
  return hide(r, prof.map(([z, w]): Sec => ({ c: F.p(0, 0, z), s: F.s, f: F.f, w: w * (o.kx ?? 1), a: w, b: w, e: o.e })), { n: o.n ?? 20, m: o.m ?? (prof.length - 1) * 2, mat, cap0: o.cap0, cap1: o.cap1, two: o.two });
}
/** Конечность по костям: от корня до конца с настоящим сгибом. */
export function limb(r: Rig, P: V3[], R: [number, number, number][], fwd: V3, mat: Skin['mat'], n = 14) { return hide(r, bone(P, R, fwd), { n, m: (P.length - 1) * 4, mat, cap0: true, cap1: true }); }
export const bend = (a: V3, k: V3, b: V3): V3[] => [a, mixV(a, k, 0.55), k, mixV(k, b, 0.5), b];
export function curve(r: Rig, P: V3[], w0: number, w1: number, m: Mat): void { for (let i = 1; i < P.length; i++) r.cap(P[i - 1], P[i], w0 + ((w1 - w0) * (i - 1)) / (P.length - 1), w0 + ((w1 - w0) * i) / (P.length - 1), m); }
/** Пряди по поверхности шкуры: места (t, a), длина и ширина; ложатся вниз по шерсти. */
export function locks(r: Rig, surf: (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 }, at: [number, number][], l: number, w: number, m: Mat, dk: Mat, dir = -1, lift = 0.35): void {
  if (r.dry || r.thin) return; at.forEach(([t, a], i) => { const q = surf(t, a, -0.12), k = 0.8 + 0.4 * (Math.abs(Math.sin(i * 12.9)) % 1); tuft(r, q.p, add(add(q.p, q.d, dir * l * k), q.n, l * lift), w * k, q.n, m, dk); });
}
/** Лист: две половинки с жилкой, кончик загнут вниз. */
export function leaf(r: Rig, b: V3, d: V3, up: V3, L: number, w: number, m: Mat = M.leaf, droop = 0.25): void {
  if (r.dry || r.thin) return; const D = norm(d), s = norm(cross(D, up)), u = norm(cross(s, D)), g = ++r.skin, c = add(add(b, D, L * 0.42), u, L * 0.08), e = add(add(b, D, L), u, -L * droop), A = add(add(c, s, w), u, L * 0.05), B = add(add(c, s, -w), u, L * 0.05), h = add(add(b, D, L * 0.74), u, -L * droop * 0.3), A2 = add(h, s, w * 0.62), B2 = add(h, s, -w * 0.62);
  r.poly([b, A, c], m, 0, undefined, undefined, undefined, g); r.poly([b, c, B], { ...m, bias: -0.28 }, 0, undefined, undefined, undefined, g); r.poly([c, A, A2, h], m, 0, undefined, undefined, undefined, g); r.poly([c, h, B2, B], { ...m, bias: -0.28 }, 0, undefined, undefined, undefined, g); r.poly([h, A2, e], m, 0, undefined, undefined, undefined, g); r.poly([h, e, B2], { ...m, bias: -0.28 }, 0, undefined, undefined, undefined, g);
}
/** Стебель бамбука: коленца, кольца, срез сверху, листья у нижнего конца. */
export function stalk(r: Rig, bot: V3, top: V3, w: number, nodes: number[], leaves = true): void {
  const ax = norm(sub(top, bot)), P = [0, ...nodes, 1].map((u) => mixV(bot, top, u)); for (let i = 1; i < P.length; i++) r.cap(P[i - 1], P[i], w * 0.94, w * 0.88, M.bam);
  for (const u of nodes) { const c = mixV(bot, top, u); r.cap(add(c, ax, -w * 0.18), add(c, ax, w * 0.18), w * 1.22, w * 1.22, M.node); }
  r.ell(frame(top, ax, [0, 0.2, 1]), [w * 0.1, 0, 0], [w * 0.5, w * 0.84, w * 0.84], { T: [T.bam[2], T.bam[4], T.bam[4], [255, 255, 230]] }); if (!leaves) return;
  const s = norm(cross(ax, [0, 0.2, 1])), u = norm(cross(s, ax)), n = mixV(bot, top, nodes[1] ?? 0.4), k = w / 0.72; leaf(r, n, add(mul(ax, 0.35), s), u, 4.8 * k, 1.0 * k); leaf(r, n, add(mul(ax, -0.15), s), u, 3.9 * k, 0.85 * k); leaf(r, bot, add(mul(ax, -1), s, -0.5), u, 3.8 * k, 0.8 * k); leaf(r, bot, add(mul(ax, -1), s, 0.6), u, 3.2 * k, 0.7 * k);
}
export interface Eye { lx: number; ly: number; lid: number; squint: number; pop: number; dizzy: number; spin: number; lidM: Mat; iris: Mat }
/** Глаз: белок, радужка, зрачок, два блика, веки. E: вперёд из лица, вбок, вверх. */
export function eye(r: Rig, E: F3, w: number, h: number, q: Eye): V3 {
  const k = 1 + q.pop * 0.8, Ep = E.at(q.pop * 1.1 * w, 0, q.pop * 0.2 * h);
  if (q.lid > 0.92) { const P = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => Ep.p(0.46 * w - u * u * 0.12 * w, u * w, -Math.cos(u * 1.4) * h * 0.34 + h * 0.08)); r.ell(Ep, [-0.1 * w, 0, 0], [0.5 * w, w * 1.02, h * 0.86], q.lidM); curve(r, P, 0.15 * w, 0.15 * w, { T: [T.white[1], T.white[2], T.white[3], T.white[3]], soft: true }); return Ep.o; }
  r.ell(Ep, [0, 0, 0], [0.5 * w * k, w * k, h * k], M.eye);
  if (q.dizzy > 0.5) { const P: V3[] = []; for (let i = 0; i <= 20; i++) { const a = q.spin + i * 0.66, R = (i / 20) * 0.84; P.push(Ep.p(0.5 * w * k * Math.sqrt(1 - R * R * 0.8) + 0.05 * w, Math.cos(a) * R * w * k, Math.sin(a) * R * h * k)); } curve(r, P, 0.12 * w, 0.12 * w, INKM); }
  else { const I = Ep.at(0, q.lx * 0.4 * w * k, q.ly * 0.36 * h * k), z = 1 - q.pop * 0.35, e = 1 - 0.2 * (q.lx * q.lx + q.ly * q.ly);
    r.ell(I, [0.36 * w * k * e, 0, 0], [0.2 * w * k, 0.62 * w * k * z, 0.7 * h * k * z], q.iris); r.ell(I, [0.43 * w * k * e, 0, 0], [0.18 * w * k, 0.44 * w * k * z, 0.52 * h * k * z], M.pupil);
    r.ell(I, [0.6 * w * k * e, -0.2 * w, 0.27 * h], [0.06 * w, 0.17 * w, 0.17 * w], { T: [[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]], glow: 0.55 }); r.dot(I.p(0.62 * w * k * e, 0.24 * w, -0.26 * h), [236, 226, 255], 0, 0.18 * w, 0.3); }
  if (q.lid > 0.02) { const c = 1 - 2 * q.lid; r.ell(Ep, [0.06 * w, 0, 0], [0.58 * w * k, 1.07 * w * k, 1.07 * h * k], q.lidM, (z) => z[2] < c); curve(r, [-0.95, -0.5, 0, 0.5, 0.95].map((u) => Ep.p(0.63 * w * k * Math.sqrt(Math.max(0, 1 - u * u * 0.75 - c * c * 0.75)) + 0.04, u * w * k * Math.sqrt(1 - c * c * 0.6), c * h * k)), 0.1 * w, 0.1 * w, INKM); }
  if (q.squint > 0.02) { const c = -1 + 2 * q.squint; r.ell(Ep, [0.06 * w, 0, 0], [0.58 * w * k, 1.07 * w * k, 1.07 * h * k], q.lidM, (z) => z[2] > c); }
  return Ep.o;
}
/** Лапа. o — где держит, fore — куда смотрит предплечье, back — тыльная сторона, k — размер. grip — ось рукояти
 *  и её радиус: тогда пальцы обхватывают её по кругу, большой навстречу. */
export function paw(r: Rig, o: V3, fore: V3, back: V3, side: number, k: number, m: Mat, o2: { grip?: V3; rad?: number; claw?: Mat | null; pad?: Mat | null; fingers?: number; spread?: number } = {}): void {
  const D = norm(fore), N = o2.fingers ?? 4, wd = 0.86 * k * (4 / N); if (r.dry) return;
  if (o2.grip) {
    let g = norm(o2.grip); const R = o2.rad ?? 0.7 * k; let n = sub(D, mul(g, dot(D, g))); if (len(n) < 0.25) n = sub(mul(back, -1), mul(g, -dot(back, g))); n = norm(n); if (dot(g, cross(back, D)) * side > 0.2) g = g; const q = norm(cross(g, n)), sg = dot(q, back) > 0 ? 1 : -1, c = add(o, n, -(R + 0.95 * k));
    r.ell(new F3(c, n, g, cross(n, g)), [0, 0, 0], [1.15 * k, 1.95 * k, 1.6 * k], m); const at = (a: number, u: number, x: number): V3 => add(add(add(o, g, u), n, -Math.cos(a) * x), q, sg * Math.sin(a) * x);
    for (let i = 0; i < N; i++) { const u = (i - (N - 1) / 2) * wd, x = R + 0.5 * k, A = [0.7, 1.5, 2.4, 3.3].map((a) => at(a, u, x + (a < 1 ? 0.25 * k : 0))); r.cap(A[0], A[1], 0.62 * k, 0.6 * k, m); r.cap(A[1], A[2], 0.6 * k, 0.56 * k, m); r.cap(A[2], A[3], 0.56 * k, 0.5 * k, m); if (o2.claw) talon(r, A[3], sub(at(3.9, u, x), A[3]), add(o, A[3], -1), 0.8 * k, 0.2 * k, o2.claw); }
    const t = -(N / 2) * wd * 0.72; r.cap(at(-0.9, t, R + 0.75 * k), at(-1.9, t * 1.05, R + 0.5 * k), 0.66 * k, 0.58 * k, m); r.cap(at(-1.9, t * 1.05, R + 0.5 * k), at(-2.7, t * 1.05, R + 0.5 * k), 0.58 * k, 0.5 * k, m); return;
  }
  const F = frame(o, D, back); r.ell(F, [0.1 * k, 0, 0], [1.85 * k, 1.8 * k, 1.35 * k], m); if (o2.pad) r.ell(F, [0.35 * k, 0, -0.62 * k], [1.15 * k, 1.15 * k, 0.9 * k], o2.pad); const sp = o2.spread ?? 0.16;
  for (let i = 0; i < N; i++) { const u = i - (N - 1) / 2, a = F.p(1.35 * k, u * wd, 0.1 * k), b = F.p(2.35 * k - Math.abs(u) * 0.12 * k, u * wd * (1 + sp), -0.02 * k), c = F.p(2.95 * k - Math.abs(u) * 0.2 * k, u * wd * (1 + sp * 1.5), -0.5 * k); r.cap(a, b, 0.66 * k, 0.62 * k, m); r.cap(b, c, 0.62 * k, 0.54 * k, m); if (o2.pad) r.ell(F, [2.75 * k - Math.abs(u) * 0.2 * k, u * wd * (1 + sp * 1.5), -0.72 * k], [0.42 * k, 0.36 * k, 0.4 * k], o2.pad); if (o2.claw) talon(r, add(c, F.v(0.35 * k, 0, 0)), F.v(1, 0, -0.35), mul(F.u, -1), 0.95 * k, 0.22 * k, o2.claw); }
  r.cap(F.p(0.3 * k, -side * 1.4 * k, -0.2 * k), F.p(1.4 * k, -side * 2.05 * k, -0.45 * k), 0.64 * k, 0.54 * k, m);
}
