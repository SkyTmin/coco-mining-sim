// Точки, оси, случайность.

/** Math.hypot в браузерах медленный — свой корень. */
export const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
export type V3 = [number, number, number];
export type M3 = { f: V3; s: V3; u: V3 }; // оси: вперёд, вбок, вверх

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = (a: V3) => hyp(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mixV = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Оси по курсу, тангажу (плюс — нос вверх) и крену; поверх родительских осей. */
export function basis(yaw: number, pitch = 0, roll = 0, par?: M3): M3 {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f: V3 = [cy * cp, sy * cp, sp];
  const s0: V3 = [-sy, cy, 0];
  const u0: V3 = [-cy * sp, -sy * sp, cp];
  const s: V3 = add([s0[0] * cr, s0[1] * cr, s0[2] * cr], u0, sr);
  const u: V3 = add([u0[0] * cr, u0[1] * cr, u0[2] * cr], s0, -sr);
  if (!par) return { f, s, u };
  const w = (v: V3) => dir(par, v);
  return { f: w(f), s: w(s), u: w(u) };
}
export const dir = (m: M3, v: V3): V3 => [
  m.f[0] * v[0] + m.s[0] * v[1] + m.u[0] * v[2],
  m.f[1] * v[0] + m.s[1] * v[1] + m.u[1] * v[2],
  m.f[2] * v[0] + m.s[2] * v[1] + m.u[2] * v[2],
];
export const at = (o: V3, m: M3, v: V3): V3 => add(o, dir(m, v));
export const inv = (m: M3, d: V3): V3 => [dot(d, m.f), dot(d, m.s), dot(d, m.u)];

export type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Угол в пределах −π…π. */
export const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Случайность по семени. Math.random в картине нельзя: помощники в браузере живут той же жизнью и обязаны совпасть. */
export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
