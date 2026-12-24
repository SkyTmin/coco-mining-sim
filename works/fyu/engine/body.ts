// Лепка: цельная шкура по сечениям (туловище, лапа, морда), пряди, когти, молнии. Из этого собирается герой.
import { add, clamp, cross, dot, mixV, norm, sub, type RGB, type V3 } from './math';
import { F3, hs, type Mat, type Rig } from './rig';

export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const spline = (P: V3[], t: number): V3 => {
  const x = clamp(t, 0, 0.999999) * (P.length - 1), i = Math.floor(x), a = x - i, b = a * a, c = b * a, p = P[Math.max(0, i - 1)], q = P[i], u = P[i + 1], v = P[Math.min(P.length - 1, i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * q[k] + (u[k] - p[k]) * a + (2 * p[k] - 5 * q[k] + 4 * u[k] - v[k]) * b + (3 * q[k] - p[k] - 3 * u[k] + v[k]) * c)) as V3;
};
const num = (P: number[], t: number): number => { const x = clamp(t, 0, 0.999999) * (P.length - 1), i = Math.floor(x), a = x - i, p = P[Math.max(0, i - 1)], q = P[i], u = P[i + 1], v = P[Math.min(P.length - 1, i + 2)]; return 0.5 * (2 * q + (u - p) * a + (2 * p - 5 * q + 4 * u - v) * a * a + (3 * q - p - 3 * u + v) * a * a * a); };
/** Сечение: середина, ось вбок, ось вперёд, полуширина, толщина вперёд и назад, угловатость (2 — овал, больше — квадратнее). */
export interface Sec { c: V3; s: V3; f: V3; w: number; a: number; b: number; e?: number }
export interface Skin {
  /** Сколько граней вокруг и вдоль. */
  n?: number; m?: number;
  /** Бугры мышц: доля вдоль 0…1 и угол (0 — вбок, π/2 — вперёд) → прибавка к радиусу. */
  bump?: (t: number, a: number) => number;
  /** Материал по месту. */
  mat: Mat | ((t: number, a: number) => Mat);
  /** Заглушки на концах. */
  cap0?: boolean; cap1?: boolean;
  two?: Mat;
}
export const TAU = Math.PI * 2;
/** Шкура по сечениям. Возвращает функцию «точка поверхности и её нормаль» — по ней сажают пряди и узоры. */
export function hide(r: Rig, K: Sec[], o: Skin): (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 } {
  if (r.dry || r.thin) return (t) => ({ p: K[Math.round(clamp(t) * (K.length - 1))].c, n: [0, 0, 1], d: [1, 0, 0] });
  const n = o.n ?? 18, m = o.m ?? (K.length - 1) * 4, g = ++r.skin, C = K.map((k) => k.c), S = K.map((k) => k.s), F = K.map((k) => k.f), w = K.map((k) => k.w), fa = K.map((k) => k.a), fb = K.map((k) => k.b), e = K.map((k) => k.e ?? 2);
  // сечение считается один раз на кольцо, а не на каждую его точку
  let ct = -1, c: V3 = C[0], s: V3 = S[0], f: V3 = F[0], wt = 0, at0 = 0, bt = 0, ex = 1;
  const at = (t: number, a: number): V3 => {
    if (t !== ct) { ct = t; c = spline(C, t); s = spline(S, t); f = spline(F, t); wt = num(w, t); at0 = num(fa, t); bt = num(fb, t); ex = 2 / num(e, t); }
    const ca = Math.cos(a), sa = Math.sin(a), k = 1 + (o.bump?.(t, a) ?? 0), x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * wt * k, y = Math.sign(sa) * Math.pow(Math.abs(sa), ex) * (sa > 0 ? at0 : bt) * k;
    return [c[0] + s[0] * x + f[0] * y, c[1] + s[1] * x + f[1] * y, c[2] + s[2] * x + f[2] * y];
  };
  const G: V3[][] = [], N: V3[][] = [], L: number[] = [0], per: number[] = [];
  for (let i = 0; i <= m; i++) { G.push(Array.from({ length: n }, (_, j) => at(i / m, (j / n) * TAU))); if (i) L.push(L[i - 1] + Math.hypot(...sub(spline(C, i / m), spline(C, (i - 1) / m)))); per.push(num(w, i / m) + (num(fa, i / m) + num(fb, i / m)) / 2); }
  for (let i = 0; i <= m; i++) { const c = spline(C, i / m); N.push(G[i].map((_, j) => { const u = sub(G[Math.min(m, i + 1)][j], G[Math.max(0, i - 1)][j]), v = sub(G[i][(j + 1) % n], G[i][(j + n - 1) % n]); let q = cross(v, u); if (dot(q, sub(G[i][j], c)) < 0) q = mul(q, -1); return norm(q); })); }
  const width = Math.max(...per);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, M = typeof o.mat === 'function' ? o.mat((i + 0.5) / m, ((j + 0.5) / n) * TAU) : o.mat, v = (q: number) => (q / n) * TAU * width * 0.5;
    r.poly([G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]], M, 0, [N[i][j], N[i][k], N[i + 1][k], N[i + 1][j]], o.two, [[L[i], v(j)], [L[i], v(j + 1)], [L[i + 1], v(j + 1)], [L[i + 1], v(j)]], g);
  }
  for (const [on, i, sg] of [[o.cap0, 0, -1], [o.cap1, m, 1]] as [boolean, number, number][]) if (on) { const d = norm(mul(sub(spline(C, 1 * (i ? 1 : 0.02)), spline(C, i ? 0.98 : 0)), sg)), M = typeof o.mat === 'function' ? o.mat(i ? 1 : 0, 1) : o.mat; r.poly(G[i], M, 0, G[i].map((_, j) => norm(add(N[i][j], d, 1))), undefined, G[i].map((q) => [q[0], q[1]]), g); }
  return (t, a, out = 0) => { const p = at(t, a), q = sub(at(t, a + 0.05), at(t, a - 0.05)), d = sub(at(Math.min(1, t + 0.02), a), at(Math.max(0, t - 0.02), a)); let k = norm(cross(q, d)); if (dot(k, sub(p, spline(C, t))) < 0) k = mul(k, -1); return { p: add(p, k, out), n: k, d: norm(d) }; };
}
/** Сечения вдоль ломаной «кости»: радиусы вбок/вперёд/назад в каждой точке. fwd — куда смотрит перёд. */
export function bone(P: V3[], R: [number, number, number][], fwd: V3 | V3[]): Sec[] {
  return P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), h = Array.isArray(fwd[0]) ? (fwd as V3[])[i] : (fwd as V3), s = norm(cross(d, h)), f = cross(s, d); return { c, s, f, w: R[i][0], a: R[i][1], b: R[i][2] }; });
}
/** Прядь: изогнутый клин с ребром. out — куда приподнята, bend — насколько кончик загнут наружу. */
export function tuft(r: Rig, b: V3, tip: V3, w: number, out: V3, m: Mat, dk: Mat, bend = 0.25, h = 0.45): void {
  if (r.dry || r.thin) return;
  const d = sub(tip, b), l = Math.hypot(...d) || 1, D = mul(d, 1 / l), s = norm(cross(D, out)), o = norm(cross(s, D)), g = ++r.skin, c = add(add(b, d, 0.52), o, l * bend * 0.5), A = add(b, s, w), B = add(b, s, -w), Ra = add(b, o, w * h * 1.6), a = add(c, s, w * 0.72), e = add(c, s, -w * 0.72), q = add(c, o, w * h * 1.3), z = add(tip, o, -l * bend * 0.2);
  r.poly([A, Ra, q, a], m, 0, undefined, undefined, undefined, g); r.poly([a, q, z], m, 0, undefined, undefined, undefined, g); r.poly([Ra, B, e, q], dk, 0, undefined, undefined, undefined, g); r.poly([q, e, z], dk, 0, undefined, undefined, undefined, g);
}
/** Коготь: гранёный загнутый крючок. */
export function talon(r: Rig, b: V3, d: V3, dn: V3, l: number, w: number, m: Mat): void {
  if (r.dry || r.thin) return;
  const D = norm(d), s = norm(cross(D, dn)), n = norm(cross(s, D)), sg = dot(n, dn) > 0 ? 1 : -1, q = add(add(b, D, l * 0.55), n, sg * l * 0.06), t = add(add(b, D, l * 0.95), n, sg * l * 0.42), ring = (c: V3, k: number): V3[] => [add(c, s, k), add(c, n, -sg * k * 1.1), add(c, s, -k), add(c, n, sg * k * 0.8)], A = ring(b, w), B = ring(q, w * 0.66), g = ++r.skin;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; r.poly([A[i], A[j], B[j], B[i]], m, 0, undefined, undefined, undefined, g); r.poly([B[i], B[j], t], m, 0, undefined, undefined, undefined, g); }
}
/** Ломаная молнии между точками мира. */
export function spark(a: V3, b: V3, seed: number, amp: number, n: number, side: V3 = [0, 1, 0]): V3[] {
  const d = sub(b, a), o = norm(cross(d, side)), P: V3[] = [a]; for (let i = 1; i < n; i++) P.push(add(add(a, d, i / n), o, (hs(i, seed) - 0.5) * 2 * amp)); P.push(b); return P;
}
export function wire(r: Rig, P: V3[], c: RGB, glow: number, w: number, bias = 0.3): void { for (let i = 0; i + 1 < P.length; i++) r.line(P[i], P[i + 1], c, glow, bias, w); }
/** Кольцо из отрезков в плоскости e1, e2. */
export function hoop(r: Rig, c: V3, e1: V3, e2: V3, R: number, w: number, m: (k: number) => Mat, n = 12): void { for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU; r.cap(add(add(c, e1, Math.cos(a) * R), e2, Math.sin(a) * R), add(add(c, e1, Math.cos(b) * R), e2, Math.sin(b) * R), w, w, m(k)); } }
export const smooth = (a: number, b: number, x: number): number => { const k = clamp((x - a) / (b - a || 1e-6)); return k * k * (3 - 2 * k); };
/** Бугор мышцы на шкуре: середина (доля вдоль, угол), размеры, высота. */
export const lump = (t: number, a: number, t0: number, a0: number, rt: number, ra: number, h: number): number => { let d = Math.abs(a - a0) % TAU; if (d > Math.PI) d = TAU - d; const q = ((t - t0) / rt) ** 2 + (d / ra) ** 2; return q > 4 ? 0 : h * Math.exp(-q * 1.4); };
export { F3, mixV };
/** Ткань по сетке точек: ряды сверху вниз, столбцы вбок. sg — какая сторона лицевая. */
export function sheet(r: Rig, P: V3[][], m: Mat, two: Mat, uv: (i: number, j: number) => [number, number], sg = 1, bias = 0): void {
  if (r.dry || r.thin) return; const g = ++r.skin, R = P.length, C = P[0].length, N = P.map((row, i) => row.map((_, j) => { const u = sub(row[Math.min(C - 1, j + 1)], row[Math.max(0, j - 1)]), v = sub(P[Math.min(R - 1, i + 1)][j], P[Math.max(0, i - 1)][j]); return norm(mul(cross(u, v), sg)); }));
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) r.poly([P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]], m, bias, [N[i][j], N[i][j + 1], N[i + 1][j + 1], N[i + 1][j]], two, [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)], g);
}
