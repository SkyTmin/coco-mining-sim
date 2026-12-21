// Рама «Рогнита»: никто её не делал. Свалка сама налипла на магнит: шестерни, гайки, ключи, ложка, лампочка, колесо.
import { hex, hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, gear, hexa, R, shape, slab, spin } from './kit';
const STEEL = R('#3a4470', '#7484b4', '#bccbe8', '#f4f9ff', '#ffffff'), YEL = R('#a0520c', '#e69018', '#ffc93a', '#fff0a0', '#ffffff'), ORG = R('#7c2416', '#d2502a', '#ff8a4a', '#ffcf96'), TEAL = R('#0a4a5e', '#138a94', '#3fd0be', '#b6fff0'), RED = R('#7a0e2c', '#cc2436', '#ff4f48', '#ffa28c', '#ffffff'), PUR = R('#3c1c78', '#7a40d0', '#b684ff', '#e6d0ff'), BLU = R('#142a80', '#2458d8', '#4a94ff', '#aedcff'), RUB = R('#141230', '#2a2850', '#454476', '#7e80b0'), WHT = R('#8088b8', '#c8d0ec', '#ffffff', '#ffffff'), GLASS = R('#d08a18', '#ffcf3a', '#fff2a0', '#ffffff', '#ffffff'), DIM = R('#4a5a78', '#8aa2b8', '#cfe2ea', '#ffffff', '#ffffff');
export const opening = { w: 320, h: 240 };
export const ink: RGB = hex('#160e2e');
const F = box2(149, 109, 46);
type At = [number, number, number, number]; // x, z, поворот, глубина
export function prims(t: number): Prim[] {
  const out: Prim[] = [], T = t * Math.PI * 2, C = (a: At): V3 => [a[0], a[3], a[1]];
  // основа: труба с облупленной полосатой краской
  out.push(bead(F, 9, 9.5, 0, ORG, (q) => (Math.sin((q[1] + q[2]) * 0.16) > 0 ? YEL : null)), band(F, 14, 22, 5, RUB));
  const g = (a: At, r: number, n: number, m: Ramp, sp = 0, hub = STEEL) => { const M = spin(a[2] + (sp * Math.PI * 2 * t) / n); out.push(slab(C(a), M, r * 1.2, gear(r, n, r * 0.24), 5, m), slab([a[0], a[3] + 4.5, a[1]], M, r * 0.6, (x, z) => Math.abs(hyp(x, z) - r * 0.42) - r * 0.13, 2.4, hub)); };
  const nut = (a: At, r: number, m = STEEL) => out.push(slab(C(a), spin(a[2]), r * 1.25, hexa(r, r * 0.5), 5, m));
  const bolt = (a: At, L: number, m = STEEL) => { const M = spin(a[2]), e: V3 = [a[0] + M.u[0] * L, a[3], a[1] + M.u[2] * L]; out.push(slab(C(a), M, 14, (x, z) => Math.max(Math.abs(x) - 8, Math.abs(z) - 4.5), 7, m), cone(C(a), e, 4, 4, m, 0, (q) => { const k = (q[0] - a[0]) * M.u[0] + (q[2] - a[1]) * M.u[2]; return k > 8 && (k + 60) % 4 < 1.4 ? [m[0], m[0], m[1], m[1]] : null; })); };
  const wrench = (a: At, L: number, m: Ramp) => out.push(slab(C(a), spin(a[2]), L + 18, (x, z) => { const d = Math.max(Math.abs(x) - 4.6, Math.abs(z) - L), h = Math.max(hyp(x, z - L) - 12, -Math.max(Math.abs(x) - 5, L - 1 - z)), k = Math.max(hyp(x, z + L) - 10, 5 - hyp(x, z + L)); return Math.max(Math.min(d, h, k), 5 - hyp(x, z + L)); }, 3.6, m, (q) => (Math.abs(q[1]) < 1.4 && Math.abs(q[2]) < L * 0.6 ? [m[0], m[0], m[1], m[1]] : null)));
  const spring = (a: At, L: number, m: Ramp) => { const M = spin(a[2]); for (let i = 0; i <= 30; i++) { const k = (j: number): V3 => { const h = (j / 30 - 0.5) * L, w = j * 1.35; return [a[0] + M.u[0] * h + M.s[0] * Math.cos(w) * 8, a[3] + Math.sin(w) * 8, a[1] + M.u[2] * h + M.s[2] * Math.cos(w) * 8]; }; if (i) out.push(cone(k(i - 1), k(i), 2, 2, m)); } };
  const key = (a: At, m: Ramp) => out.push(slab(C(a), spin(a[2]), 40, (x, z) => { const h = Math.abs(hyp(x, z - 20) - 8) - 3.6, b = Math.max(Math.abs(x) - 3, Math.abs(z + 4) - 20), c = Math.min(Math.max(Math.abs(x - 6) - 5, Math.abs(z + 21) - 2.6), Math.max(Math.abs(x - 5) - 4, Math.abs(z + 13) - 2.2)); return Math.min(h, b, c); }, 3.4, m));
  const spoon = (a: At, L: number) => { const M = spin(a[2]), e = (k: number, y = 0): V3 => [a[0] + M.u[0] * k, a[3] + y, a[1] + M.u[2] * k]; out.push(cone(e(-L), e(L * 0.5), 3, 2, STEEL, 2), ell(e(L * 0.8), M, [3, 9, 14], STEEL, 0, (q) => (hyp(q[1] / 6.6, q[2] / 11) < 1 && q[0] > 0 ? [STEEL[1], STEEL[1], STEEL[2], STEEL[3]] : null))); };
  // верх: большой магнит — рога
  { const c: V3 = [4, 12, 158]; out.push(shape(c, spin(0.05), 76, (f, x, z) => { const w = z < 0 ? hyp(x, z) : Math.abs(x); return Math.max(hyp(Math.max(Math.abs(w - 32) - 9, 0), Math.max(Math.abs(f) - 6, 0)) - 4, z - 44); }, RED, (q) => (q[2] > 26 ? WHT : q[2] > 23.5 ? [ink, ink, ink, ink] : null))); }
  // колесо с шиной слева внизу, крутится еле-еле
  { const a: At = [-166, -104, 0, 10]; out.push(shape(C(a), spin(T / 5), 46, (f, x, z) => (hyp(hyp(x, z) - 30, f) - 10 + (Math.cos(Math.atan2(z, x) * 20) > 0.3 ? 0 : 1)) * 0.8, RUB), slab(C(a), spin(T / 5), 24, (x, z) => { const an = Math.atan2(z, x), d = hyp(x, z); return Math.max(d - 21, d > 7 ? 2.6 - Math.abs(((an / (Math.PI * 2)) * 5 + 50) % 1 - 0.5) * d * 0.9 : -1); }, 5, YEL), ell([a[0], 17, a[1]], FR, [3, 5, 5], RED)); }
  g([-172, 34, 0.2, 6], 30, 12, TEAL, 1); g([-135, 121, 0.1, 9], 24, 10, YEL, -1); g([-181, 82, 0.4, 3], 17, 8, ORG, 1);
  g([176, -92, 0, 9], 34, 14, BLU, 1, YEL); g([142, -130, 0.22, 4], 18, 8, YEL, -1); g([172, 62, 0, 6], 22, 9, PUR, 1, YEL);
  wrench([-52, 129, 1.44, 12], 34, BLU); wrench([166, -20, 0.14, 14], 32, ORG); wrench([18, -131, 1.68, 13], 40, TEAL);
  key([-98, -132, 1.2, 14], PUR); key([98, 131, -1.75, 13], YEL); spring([-168, -34, 0.12, 12], 58, STEEL); spring([88, -132, 1.5, 8], 46, PUR);
  spoon([-62, -134, 1.9, 9], 34); spoon([134, 112, -0.8, 15], 30);
  nut([-104, 128, 0.2, 16], 11); nut([-160, 5, 0.4, 16], 8, YEL); nut([-26, -128, 0.1, 18], 10); nut([58, 126, 0.5, 14], 12, TEAL); nut([172, 25, 0.3, 16], 11); nut([62, -128, 0.3, 18], 8, YEL); nut([-190, 58, 0.1, 14], 8); nut([148, -58, 0.5, 18], 9);
  bolt([-150, 74, 2.2, 14], 26); bolt([116, -124, 0.9, 18], 24, YEL); bolt([190, 32, -2.8, 12], 26, ORG); bolt([-120, -118, -0.6, 18], 22); bolt([42, 134, 0.7, 10], 24);
  // лампочка мигает раз в круг
  { const on = Math.sin(T) > -0.2, a: V3 = [152, 98, 20]; out.push(ell([152, 20, 134], FR, [11, 13, 14], on ? GLASS : DIM, 4), cone([150, 20, 118], [148, 20, 108], 6.5, 6, STEEL, 0, (q) => ((Math.round(q[2]) & 3) < 1 ? RUB : null))); void a; }
  // банка
  { const M = spin(0.35), a: At = [-196, -62, 0, 8], e: V3 = [a[0] + M.u[0] * 13, a[3], a[1] + M.u[2] * 13], d: V3 = [a[0] - M.u[0] * 13, a[3], a[1] - M.u[2] * 13]; out.push(cone(d, e, 11, 11, TEAL, 0, (q) => { const k = (q[0] - a[0]) * M.u[0] + (q[2] - a[1]) * M.u[2]; return Math.abs(k) < 6 ? WHT : Math.abs(k) > 17 ? STEEL : null; })); }
  return out;
}
/** Железные опилки стоят дыбом вокруг магнита. */
export function filings(set: (x: number, z: number, c: RGB) => void, t: number): void {
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) { const sd = i & 1 ? 1 : -1, a = r() * Math.PI, d = 13 + r() * 5, L = 4 + r() * 8 + Math.sin(t * Math.PI * 2 + i) * 1; for (let k = 0; k < L; k++) set(4 + sd * 32 + Math.cos(a) * (d + k), 203 + Math.sin(a) * (d * 0.35 + k), k < 1.5 ? hex('#454476') : ink); }
}
