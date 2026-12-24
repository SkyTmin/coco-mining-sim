// Помощники лепки этой картины: точёные тела, гнутые прутья, глаз, шум, сборка кадра.
import { add, CAM, clamp, cross, dot, H, hex, len, mapRig, mix, norm, paintRig, Px, RAY, Rig, Shade, sub, W, type RGB, type V3 } from '../engine/all';
import { hide, mul, spline, type Sec, type Skin } from '../engine/body';
import { F3, type Mat, type Tones } from '../engine/rig';
export const TAU = Math.PI * 2;
export const P = (s: string): RGB[] => s.split(' ').map(hex);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v), sm = (x: number) => x * x * (3 - 2 * x), step = (a: number, b: number, x: number) => sm(sat((x - a) / (b - a)));
export const hash = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };
export const nz = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const fbm = (x: number, y: number) => nz(x, y) * 0.55 + nz(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + nz(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
/** Ступень краски по числу v, край ступеней — сеткой силы k. */
export const pick = (R: RGB[], v: number, x: number, y: number, k = 0.7): RGB => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * k), 0, R.length - 1)];
export function frame(o: V3, fwd: V3, up: V3): F3 { const f = norm(fwd); let s = cross(up, f); if (len(s) < 1e-4) s = cross([0, 0, 1], f); if (len(s) < 1e-4) s = cross([1, 0, 0], f); s = norm(s); return new F3(o, f, s, norm(cross(f, s))); }
export function lathe(r: Rig, F: F3, prof: [number, number][], mat: Skin['mat'], o: Partial<Skin> & { kx?: number; e?: number } = {}) { return hide(r, prof.map(([z, w]): Sec => ({ c: F.p(0, 0, z), s: F.s, f: F.f, w: w * (o.kx ?? 1), a: w, b: w, e: o.e })), { ...o, n: o.n ?? 20, m: o.m ?? (prof.length - 1) * 2, mat }); }
export function curve(r: Rig, Q: V3[], w0: number, w1: number, m: Mat): void { for (let i = 1; i < Q.length; i++) r.cap(Q[i - 1], Q[i], w0 + ((w1 - w0) * (i - 1)) / (Q.length - 1), w0 + ((w1 - w0) * i) / (Q.length - 1), m); }
/** Плавная кривая через точки. */
export const smoothLine = (Q: V3[], n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => spline(Q, i / n));
const WHITE: RGB = [255, 255, 255];
/** Глаз на лице: E смотрит вперёд из лица. lid — верхнее веко 0…1, low — нижнее. slant — наклон века (злость > 0 внутрь). */
export function eye(r: Rig, E: F3, w: number, h: number, q: { lx: number; ly: number; lid?: number; low?: number; slant?: number; white: Mat; iris: Mat; pupil: Mat; skin: Mat; ink: Mat; pk?: number }): void {
  r.ell(E, [0, 0, 0], [0.5 * w, w, h], q.white); const I = E.at(0, q.lx * 0.4 * w, q.ly * 0.36 * h), e = 1 - 0.2 * (q.lx * q.lx + q.ly * q.ly), k = q.pk ?? 1;
  r.ell(I, [0.36 * w * e, 0, 0], [0.2 * w, 0.62 * w * k, 0.68 * h * k], q.iris); r.ell(I, [0.43 * w * e, 0, 0], [0.18 * w, 0.4 * w * k, 0.48 * h * k], q.pupil);
  r.ell(I, [0.6 * w * e, -0.2 * w, 0.27 * h], [0.06 * w, 0.18 * w, 0.18 * w], { T: [WHITE, WHITE, WHITE, WHITE], glow: 0.55 });
  const sl = q.slant ?? 0;
  if (q.lid) { const c = 1 - 2 * q.lid; r.ell(E, [0.06 * w, 0, 0], [0.6 * w, 1.1 * w, 1.1 * h], q.skin, (z) => z[2] < c + sl * z[1]); curve(r, [-0.9, -0.5, 0, 0.5, 0.9].map((u) => { const z = c + sl * u; return E.p(0.66 * w * Math.sqrt(Math.max(0, 1 - u * u * 0.8 - z * z * 0.8)) + 0.05, u * w * 1.05, z * h * 1.08); }), 0.11 * w, 0.11 * w, q.ink); }
  if (q.low) { const c = -1 + 2 * q.low; r.ell(E, [0.06 * w, 0, 0], [0.6 * w, 1.1 * w, 1.1 * h], q.skin, (z) => z[2] > c); }
}
/** Точка поверхности шара-головы по углам. */
export const onHead = (F: F3, R: V3, az: number, el: number) => { const d: V3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; return { p: F.p(R[0] * d[0], R[1] * d[1], R[2] * d[2]), n: norm(F.v(d[0] / R[0], d[1] / R[1], d[2] / R[2])) }; };
/** Ящик с узором по граням. */
export function box(r: Rig, F: F3, a: V3, b: V3, m: Mat, top?: Mat): void {
  const c = (i: number, j: number, k: number) => F.p(i ? b[0] : a[0], j ? b[1] : a[1], k ? b[2] : a[2]), L = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = (A: V3, B: V3, C: V3, D: V3, w: number, h: number, M: Mat) => r.poly([A, B, C, D], M, 0, undefined, undefined, [[0, 0], [w, 0], [w, h], [0, h]]);
  q(c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1), L[1], L[2], m); q(c(0, 1, 0), c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), L[1], L[2], m); q(c(1, 1, 0), c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), L[0], L[2], m); q(c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1), L[0], L[2], m); q(c(1, 0, 1), c(1, 1, 1), c(0, 1, 1), c(0, 0, 1), L[1], L[0], top ?? m); q(c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0), L[1], L[0], m);
}
export const S = 2;
/** Точка фона: расстояние по лучу, цвет, ложится ли тень. */
export type Spot = [number, RGB, boolean];
/** Собрать кадр: фон по точкам → тени → лепка. set стоит, hero живёт. */
export function build(px: Px, spot: (x: number, y: number, r: V3) => Spot, rigs: Rig[], o: { ink: RGB; shade: RGB; inner?: number }): void {
  for (const r of rigs) mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S);
  const sh = new Shade(); sh.build(rigs); const D = px.data; px.obj.fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, r: V3 = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]]; let [t, c, on] = spot(x, y, r); px.z[i] = t * S; if (on) { const p = add(CAM, r, t * S); if (sh.hit(p[0], p[1] + 0.3, p[2] + 0.3, 1.8)) c = [c[0] * o.shade[0], c[1] * o.shade[1], c[2] * o.shade[2]]; } D.set([c[0], c[1], c[2], 255], i * 4); }
  for (const r of rigs) paintRig(px, r, 1, { out: o.ink, inner: o.inner ?? 1.7 }, sh);
}
export { add, clamp, cross, dot, F3, len, mix, mul, norm, sub, type Mat, type RGB, type Tones, type V3 };
/** Камера в единицах лепки. */
export const EYE: V3 = [CAM[0] / S, CAM[1] / S, CAM[2] / S];
/** Точёное тело вокруг вертикали F. */
export const hide2 = (r: Rig, F: F3, prof: [number, number][], m: Mat, n = 24) => lathe(r, F, prof, m, { n, m: 18, cap1: true, bump: (u, a) => 0.05 * Math.sin(a * 8 + u * 3) });
