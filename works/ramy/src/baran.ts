// Рама «Грозовой баран»: дуга громовых барабанов бога Райдзина. Молния бежит по ним слева направо, потом все бьют разом.
// По синему лаку золотой узор «раймон» (японский узор грома). Снизу облака, на них спит барашек: каждый общий удар его будит.
import { hue, NIGHT, type Family } from '../engine/palette';
import { hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, shape, slab, spin } from './kit';
const Q = (...a: [Family, number][]): Ramp => a.map(([f, k]) => hue(f, k));
const LAC = Q(['синь', 0], ['синь', 1], ['синь', 2], ['синь', 3], ['лазурь', 4]), GLD = Q(['янтарь', 1], ['янтарь', 2], ['золото', 3], ['золото', 4], ['золото', 5]), RED = Q(['алый', 0], ['алый', 1], ['алый', 3], ['коралл', 3], ['коралл', 4]), SKN = Q(['дерево', 4], ['кость', 3], ['кость', 4], ['кость', 5], ['кость', 5]), CLD = Q(['синь', 4], ['лазурь', 5], ['кость', 5], ['кость', 5], ['кость', 5]), BLT = Q(['лазурь', 2], ['лазурь', 3], ['лазурь', 4], ['кость', 5], ['кость', 5]), INK: Ramp = [NIGHT, NIGHT, NIGHT, hue('синь', 1), hue('синь', 2)], FACE = Q(['дерево', 4], ['кость', 4], ['кость', 5], ['кость', 5], ['кость', 5]), WD = Q(['дерево', 1], ['дерево', 2], ['дерево', 3], ['дерево', 4], ['дерево', 5]);
export const opening = { w: 480, h: 408 }; export const ink: RGB = NIGHT;
const W = 232, H = 196, F = box2(W, H, 2), TAU = Math.PI * 2, md = (a: number, b: number) => ((a % b) + b) % b, rnd = (i: number, k = 0) => md(Math.sin(i * 127.1 + k * 311.7) * 43758.5, 1);
const RAI = ['1111111', '1000001', '1011101', '1010001', '1011111', '1000000', '1111111'];
const N = 7, R = 392, CZ = -94, ALL = 0.66; // барабаны на дуге; ALL — миг, когда бьют все
const ang = (i: number) => (i - 3) * 0.196, rad = (i: number) => (i === 3 ? 39 : 31 - Math.abs(i - 3) * 0.6), at0 = (i: number): V3 => [Math.sin(ang(i)) * R, 26, CZ + Math.cos(ang(i)) * R], hitAt = (i: number) => 0.06 + i * 0.07;
/** Сколько прошло после удара, затухание 0…1. */
const ring = (t: number, h: number, k = 14) => { const u = md(t - h, 1); return Math.exp(-u * k) * (u < 0.5 ? 1 : 0); };
export function prims(t: number): Prim[] {
  const T = t * TAU, o: Prim[] = [], boom = ring(t, ALL, 9);
  o.push(band(F, -3, 36, 9, LAC, (q) => {
    const d = F(q[1], q[2]); if (d < 6 || d > 30) return null; const side = Math.abs(q[1]) / W > Math.abs(q[2]) / H ? (Math.abs(q[1]) > W ? 1 : 0) : 0, a = side ? q[2] : q[1], n = Math.floor(a / 24), c = Math.floor(md(a, 24) / 3), r = Math.floor((d - 7.5) / 3); if (c > 6 || r < 0 || r > 6) return null;
    return RAI[n & 1 ? 6 - r : r][n & 1 ? 6 - c : c] === '1' ? GLD[boom > 0.25 ? 3 : 2] : null;
  }), bead(F, 1.5, 4.5, 7, GLD), bead(F, 35, 5, 5, GLD));
  // красная дуга, на которой висят барабаны
  { const p = (u: number, r: number): V3 => [Math.sin(u) * r, 6, CZ + Math.cos(u) * r]; for (let i = 0; i < 26; i++) { const a = -0.66 + (i / 26) * 1.32, b = a + 1.32 / 26; o.push(cone(p(a, R + 9), p(b, R + 9), 6.5, 6.5, RED), cone(p(a, R - 10), p(b, R - 10), 4.5, 4.5, GLD)); } for (const s of [-1, 1]) { const e = p(s * 0.665, R); o.push(cone(e, [e[0] + s * 5, 6, 205], 12, 13, RED), ell([e[0] + s * 1, 8, e[2] + 2], FR, [15, 15, 15], GLD)); } }
  // облачные завитки
  const puff = (x: number, y: number, z: number, r: number, s: number, i: number) => { const b = r * (1 + 0.025 * Math.sin(T + i * 1.7)); o.push(ell([x, y, z], FR, [b, b * 0.8, b], CLD, 0, (q) => { const u = hyp(q[1], q[2]) / b; if (u > 0.74) return null; return md(u * 1.75 - (s * Math.atan2(q[2], q[1])) / TAU + 0.1, 1) < 0.17 ? CLD[u > 0.55 ? 1 : 0] : null; })); };
  const bank = (L: number[][]) => L.forEach(([x, y, z, r, s], i) => puff(x, y, z, r, s, i + x));
  bank([[-168, -2, 238, 24, 1], [-128, 0, 250, 28, -1], [-84, -2, 246, 25, 1], [-44, -4, 250, 23, -1], [44, -4, 250, 23, 1], [84, -2, 246, 25, -1], [128, 0, 250, 28, 1], [168, -2, 238, 24, -1], [0, -6, 246, 24, 1]]);
  bank([[-262, 18, -206, 34, 1], [-228, 28, -230, 37, -1], [-184, 24, -238, 28, 1], [-280, 14, -170, 22, -1], [-152, 18, -242, 18, 1]]);
  bank([[262, 14, -198, 32, -1], [236, 24, -228, 38, 1], [190, 28, -238, 34, -1], [148, 24, -242, 25, 1], [282, 14, -164, 21, 1], [116, 18, -242, 17, -1]]);
  // барабаны
  const dr = Array.from({ length: N }, (_, i) => { const h = Math.max(ring(t, hitAt(i)), boom), c = at0(i), M = spin(-ang(i) + 0.05 * h * Math.sin(T * 12 + i)), r = rad(i) * (1 + 0.07 * h); return { h, c, M, r, i }; });
  for (const { h, c, M, r } of dr) {
    o.push(shape(c, M, r + 10, (f, x, z) => { const q = hyp(x, z), w = Math.abs(f) - 15; return Math.max(q - r - 3 + (f / 15) ** 2 * 3, w) * 0.85; }, RED), shape([c[0], c[1] + 13, c[2]], M, r + 10, (f, x, z) => hyp(hyp(x, z) - r, f) - 3.6, GLD));
    o.push(shape([c[0], c[1] + 14, c[2]], M, r + 6, (f, x, z) => Math.max(hyp(x, z) - r + 1, Math.abs(f - h * 2) - 2.5) * 0.9, SKN, (q) => {
      const X = q[1] / r, Y = q[2] / r, u = hyp(X, Y); if (u > 0.8) return u < 0.87 ? RED[2] : null; for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; if (hyp(X - Math.cos(a) * 0.33, Y - Math.sin(a) * 0.33) < 0.2) return h > 0.3 ? BLT[1] : LAC[2]; const w = md(Math.atan2(Y, X) - a, TAU) / 1.8; if (w < 1 && Math.abs(u - (0.43 + 0.22 * w)) < 0.1 * (1 - w) + 0.012) return h > 0.3 ? BLT[1] : LAC[2]; } return h > 0.3 ? SKN[3] : null; }));
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, x = Math.sin(a) * (r + 1), z = Math.cos(a) * (r + 1); o.push(ell([c[0] + M.s[0] * x + M.u[0] * z, c[1] + 16.5, c[2] + M.s[2] * x + M.u[2] * z], FR, [2.6, 2.6, 2.6], GLD)); }
  }
  // молния перескакивает с барабана на барабан, на общем ударе — по всей дуге
  const bolt = (A: V3, B: V3, k: number, s: number) => { const n = 5; let p = A; for (let j = 1; j <= n; j++) { const u = j / n, w = j < n ? (j & 1 ? 1 : -1) * (7 + 6 * rnd(j, s)) : 0, q: V3 = [A[0] + (B[0] - A[0]) * u, 46, A[2] + (B[2] - A[2]) * u + w]; o.push(cone(p, q, 3.4 * k, 2.6 * k, BLT)); p = q; } };
  for (let i = 0; i < N - 1; i++) { const u = md(t - hitAt(i), 1) / 0.07, on = u < 1 ? 1 - u * 0.4 : boom > 0.35 ? boom : 0; if (on) { const A = at0(i), B = at0(i + 1), g = Math.floor(t * 32); bolt([A[0] + 16, 46, A[2] + 4], [B[0] - 16, 46, B[2] + 4], on, i + g * 7); } }
  // колотушки крест-накрест на нижней планке, кисти качаются
  for (const s of [-1, 1]) { const a = s * 1.12, d: V3 = [Math.sin(a), 0, Math.cos(a)], c: V3 = [-52, 24 + (s > 0 ? 6 : 0), -H - 20], P = (k: number): V3 => [c[0] + d[0] * k, c[1], c[2] + d[2] * k]; o.push(cone(P(-58), P(50), 4, 4.8, WD), cone(P(38), P(60), 11, 11, RED), cone(P(36), P(39), 12.4, 12.4, GLD), cone(P(59), P(62), 12.4, 12.4, GLD), ell(P(-59), FR, [5.5, 5.5, 5.5], GLD)); const w = 0.12 * Math.sin(T + s), e = P(-60); o.push(cone(e, [e[0] + w * 14, e[1] + 2, e[2] - 14], 1.4, 1.4, GLD), cone([e[0] + w * 14, e[1] + 2, e[2] - 13], [e[0] + w * 34, e[1] + 2, e[2] - 32], 3, 7, RED, 0, (q) => (md(q[0] - e[0], 4) < 1.1 ? RED[1] : null))); }
  // бумажные зигзаги-сидэ по бокам, как на священной верёвке
  for (const s of [-1, 1]) for (const k of [0, 1]) { const x0 = s * (W + 52 + k * 2), z0 = 96 - k * 92, w = 0.07 * Math.sin(T + k * 1.6 + s); o.push(cone([x0 - s * 14, 14, z0 + 12], [x0, 20, z0 + 5], 2.2, 2.2, GLD), ell([x0, 20, z0 + 5], FR, [4, 4, 4], GLD)); for (let j = 0; j < 4; j++) { const a = w * (j + 1), M = spin(a, 0.1); o.push(slab([x0 + a * j * 15, 21 + (j & 1) * 3, z0 - 8 - j * 15.5], M, 16, (x, z) => Math.max(Math.abs(x + (j & 1 ? -1 : 1) * z * 0.55) - 9, Math.abs(z) - 9), 1.5, CLD, undefined, 0.5)); } }
  // барашек: спит на облаке, общий удар его подбрасывает
  { const u = md(t - ALL, 1), up = u < 0.13 ? Math.sin((u / 0.13) * Math.PI) * 15 : 0, wake = u < 0.24, br = 1 + 0.03 * Math.sin(T * 2), K = 1.45, c: V3 = [196, 44, -188 + up], P = (x: number, z: number, f = 0): V3 => [c[0] + x * K, c[1] + f * K, c[2] + z * K], E3 = (v: V3): V3 => [v[0] * K, v[1] * K, v[2] * K];
    const wool: [number, number, number, number][] = [[0, 0, 0, 20], [17, 3, -2, 15], [-14, 7, -2, 14], [6, 13, -2, 15], [22, -7, 2, 12], [4, -8, 8, 15], [-10, -7, 5, 13], [14, 12, -6, 12]]; for (const [i, [x, z, f, r]] of wool.entries()) puff(...P(x, z, f), r * br * K, i & 1 ? 1 : -1, i);
    const hz = wake ? 7 : -1, X = -25; o.push(ell(P(X, hz, 14), spin(wake ? 0.15 : 0.5), E3([13, 13.5, 11.5]), FACE), ell(P(X - 10, hz - 3, 20), FR, E3([8, 8, 6.5]), FACE), ell(P(X - 15, hz - 1, 26), FR, E3([3, 3.6, 2.6]), RED)); for (const s of [-1, 1]) o.push(ell(P(X + s * 9 + 6, hz + 9 + (wake ? 4 : 0), 8), spin(-s * 0.9), E3([3, 4, 8.5]), FACE), cone(P(X + s * 5 + 1, hz + 9, 14), P(X + s * 9 + 1, hz + 17, 14), 3 * K, 1 * K, GLD));
    puff(...P(X + 2, hz + 11, 15), 8 * K, 1, 3); for (const s of [0, 1]) { const ex = X - 8 + s * 11, ez = hz + 2; if (wake) o.push(ell(P(ex, ez, 26 - s), FR, E3([2.4, 3.6, 4.8]), INK), ell(P(ex - 1, ez + 2, 28.4 - s), FR, E3([1, 1.5, 1.7]), CLD)); else for (let k = 0; k < 4; k++) { const g = Math.PI * (1 + k / 4), h = Math.PI * (1 + (k + 1) / 4); o.push(cone(P(ex + Math.cos(g) * 4, ez + Math.sin(g) * 2.6, 26.5 - s), P(ex + Math.cos(h) * 4, ez + Math.sin(h) * 2.6, 26.5 - s), 1.5, 1.5, INK)); } } }
  return o;
}
