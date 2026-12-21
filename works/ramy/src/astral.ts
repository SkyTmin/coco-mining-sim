// Рама «Астрала»: лазуритовая арка, которая сама — ночной кот. Уши с кисточками, лапы держат подоконник, по своду идут фазы луны.
import { cross, hyp, norm, sub, type Prim, type RGB, type V3, hex } from '../engine/all';
import { arch2, band, bead, cone, ell, FR, R, shape, slab, box2, spin } from './kit';
const LAP = R('#0a0d3c', '#15206a', '#2338a8', '#4c72e6'), GOLD = R('#7a3a10', '#d08418', '#ffc637', '#ffeea2', '#ffffff'), CORAL = R('#8c1f4a', '#e2446a', '#ff8686', '#ffc8b4'), TEAL = R('#0a4f78', '#0e9fb4', '#35efd8', '#d2fff4', '#ffffff'), NIGHT = R('#080a2e', '#10164e', '#1a2680', '#3450c0'), EAR = R('#5a2a7a', '#a8509c', '#f58aa8', '#ffc4c0');
const G: RGB = hex('#ffc637'), G2: RGB = hex('#fff2b0');
const W0 = 117, BOT = -152, Z0 = 34, A = arch2(W0, BOT, Z0);
export const opening = { w: 256, h: 320 };
export const ink: RGB = hex('#05061f');
const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** t — от 0 до 1 по кругу. */
export function prims(t: number): Prim[] {
  const out: Prim[] = [], T = t * Math.PI * 2;
  // камень: золотые прожилки и звёзды инкрустацией
  out.push(band(A, 3, 29, 8, LAP, (q, _n, p) => { const x = Math.round(p[0]), z = Math.round(p[2]); if (q[0] < 6) return null; const s = h2(x >> 1, z >> 1); if (s > 0.988) return G; if (h2(x, z) > 0.992) return G2; const v = Math.sin(p[0] * 0.05 + Math.sin(p[2] * 0.07) * 2.2) + Math.sin(p[2] * 0.043 + p[0] * 0.03); return Math.abs(v) < 0.045 ? GOLD[1] as never : v > 1.2 ? NIGHT : null; }));
  out.push(bead(A, 2, 3.4, 7, GOLD), bead(A, 29.5, 4, 5, GOLD), bead(A, 9, 1, 8, GOLD));
  // фазы луны по своду
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI / 2 - i * 0.36, r = W0 + 18.5, c: V3 = [Math.cos(a) * r, 9, Z0 + Math.sin(a) * r], k = i / 3; if (i === 0) continue;
    const on = Math.max(0, Math.cos(T - (i + 3) * 0.9)) > 0.86;
    out.push(ell(c, FR, [3.4, 8, 8], GOLD, 0, (q) => { const lit = k < 0 ? q[1] > hyp(0, 0) + (Math.sqrt(Math.max(0, 64 - q[2] * q[2])) * (1 + 2 * k) * -1) * -1 * 1 : q[1] < Math.sqrt(Math.max(0, 64 - q[2] * q[2])) * (1 - 2 * k); return lit ? (on ? G2 : null) : NIGHT; }));
    out.push(shape(c, FR, 11, (f, x, z) => hyp(hyp(x, z) - 8.6, f) - 1.3, GOLD));
  }
  // замок свода: третий глаз
  { const c: V3 = [0, 11, Z0 + W0 + 17], g = 0.5 + 0.5 * Math.sin(T); out.push(slab(c, FR, 34, (x, z) => { const u = Math.abs(x) / 27; return Math.abs(z) - 14 * (1 - u * u); }, 5, GOLD), ell([0, 16, c[2]], FR, [5, 11, 11], TEAL, 0, (q) => (Math.abs(q[1]) < 1.6 + g * 1.2 && Math.abs(q[2]) < 8 ? ink : hyp(q[1], q[2]) > 9.4 ? GOLD : g > 0.8 ? TEAL.map((_, i) => TEAL[Math.min(4, i + 1)]) as never : null)));
    for (const s of [1, -1]) for (let j = 0; j < 3; j++) out.push(cone([s * (24 + j * 2), 9, c[2] - 4 - j * 6], [s * (46 - j * 3), 8, c[2] - 1 - j * 9 + (j === 0 ? 3 : 0)], 3, 1, GOLD)); }
  // уши
  for (const s of [1, -1]) {
    const m = spin(-s * 0.36), c: V3 = [s * 84, -2, 126], L = 92, w = 33;
    out.push(shape(c, m, L + 8, (f, x, z) => { const k = Math.min(1, Math.max(0, z / L)), W = w * Math.pow(1 - k, 0.7) + 1; return Math.max(Math.abs(x) - W, Math.abs(f - x * x / 90) - 5 * (1 - k * 0.5), -z - 8, z - L) * 0.6; }, LAP, (q) => { const k = q[2] / L, W = w * Math.pow(Math.max(0, 1 - k), 0.7); const e = W - Math.abs(q[1]); if (k < 0.02 || k > 0.86) return null; if (e > 7) return Math.abs(((q[2] * 0.8 + Math.abs(q[1]) * 1.4) % 13) - 6) < 0.9 && k < 0.7 ? GOLD[2] as never : EAR; return e > 5 ? GOLD : null; }));
    const tip: V3 = [c[0] + m.u[0] * L * 0.97, -1, c[2] + m.u[2] * L * 0.97], sw = Math.sin(T + s) * 3; let a = tip;
    for (let j = 1; j <= 4; j++) { const b: V3 = [tip[0] + s * j * 5 + sw * j * 0.25, 0, tip[2] + 5 - (j * j) * 1.7]; out.push(cone(a, b, 3 - j * 0.35, 2.7 - j * 0.35, LAP)); a = b; } out.push(ell(tip, m, [4, 4.6, 2], GOLD));
    out.push(shape([c[0] + m.u[0] * 60, 5, c[2] + m.u[2] * 60], m, 10, (f, x, z) => hyp(hyp(x + s * 8, z) - 5, f) - 1.2, GOLD));
  }
  // подоконник-ступень и волны
  out.push(slab([0, 3, BOT - 15], FR, 170, box2(154, 11, 3), 13, LAP, (q) => (Math.abs(q[2] + Math.abs(((q[1] + 400) % 16) - 8) * 0.8 - 2) < 1 ? GOLD[2] as never : null)));
  out.push(slab([0, 5, BOT - 29], FR, 180, box2(164, 5, 2), 15, GOLD));
  // лапы держатся за подоконник, коготки выпущены
  for (const s of [1, -1]) { const x = s * 74, kn = Math.max(0, Math.sin(T * 1 + (s > 0 ? 0 : Math.PI))) * 2.4;
    out.push(cone([x + s * 5, 14, BOT - 2], [x, 21, BOT - 12 + kn], 15, 15.5, LAP, 3)); for (const j of [-1.5, -0.5, 0.5, 1.5]) { const q: V3 = [x + j * 8.4, 30, BOT - 19 + kn + Math.abs(j) * 1.6]; out.push(ell(q, FR, [6, 5.4, 8], LAP, 1)); out.push(cone([q[0], 35, q[2] - 5], [q[0], 35, q[2] - 11], 1.7, 0.4, GOLD)); }
    out.push(shape([x + s * 5, 14, BOT + 3], FR, 24, (f, X, z) => hyp(hyp(X, f - 3) - 16, z) - 2.2, GOLD)); }
  // кристаллы висят в воздухе по бокам
  for (const s of [1, -1]) { const u = Math.sin(T + (s > 0 ? 0 : 1.6)) * 4; out.push(shape([s * 163, 6, -40 + u], spin(0), 22, (f, x, z) => (Math.abs(f) + Math.abs(x) * 1.1 + Math.abs(z) * 0.5 - 8.5) * 0.6, TEAL), shape([s * 163, 6, -40 + u + 0], FR, 14, (f, x, z) => hyp(hyp(x, f) - 9, z) - 1.4, GOLD)); }
  void cross; void norm; void sub; void CORAL; return out;
}
