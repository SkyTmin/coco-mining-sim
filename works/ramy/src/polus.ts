// Рама «Полюсик»: подкова-магнит размером с картину. Дуга красно-синяя, внизу стальные концы, и к ней слетелось всё железо из ящика.
import { hex, hyp, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { bead, box2, cone, ell, FR, gear, hexa, R, shape, slab, spin } from './kit';
const RED = R('#8c0c48', '#d01c44', '#ff4038', '#ff7c50', '#ffc49c'), BLU = R('#14148c', '#1c38d0', '#2870ff', '#58b0ff', '#b8ecff'), ST = R('#4c4c98', '#8c94d0', '#c8d4f4', '#f4fcff', '#ffffff'), GD = R('#a05010', '#e0940c', '#ffc820', '#ffec70', '#ffffd8'), MI = R('#087080', '#0ca890', '#28dcac', '#84f8cc', '#e0fff0'), PK = R('#a81070', '#e83090', '#ff68ac', '#ffa8cc', '#ffe4f0'), FI = R('#140c3c', '#241860', '#3c2c8c', '#7060c8', '#b8acf8'), INK = R('#1a1048', '#1a1048', '#1a1048', '#30207c', '#5848b0'), CO = R('#742038', '#c0502c', '#f48c34', '#ffc868', '#fff4c0');
export const opening = { w: 464, h: 408 }; export const ink: RGB = hex('#1a1048');
const W = 232, H = 204, IN = box2(W, H, 5), B = 46, TOP = H + 44, BOT = -H - 40, md = (a: number, b: number) => ((a % b) + b) % b;
/** Подкова: сверху круглая спина, внизу разрыв между концами. */
const out = (x: number, z: number) => { const w = W + B, r = 150, a = Math.abs(x) - w + r, b = z - TOP + r; return Math.max(b > 0 && a > 0 ? hyp(a, b) - r : Math.max(Math.abs(x) - w, z - TOP), box2(w, TOP - BOT, 56)(x, z - TOP)); };
const horse = (x: number, z: number) => Math.max(out(x, z), 1 - IN(x, z), z < -H ? 92 - Math.abs(x) : -99);
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [];
  // тело: левая половина красная, правая синяя, концы стальные
  o.push(shape([0, 0, 0], FR, 390, (q, x, z) => { const a = horse(x, z) + 9, b = Math.abs(q) - 15 + 9; return (Math.min(Math.max(a, b), 0) + hyp(Math.max(a, 0), Math.max(b, 0)) - 9) * 0.8; }, RED, (q) => { const x = q[1], z = q[2], P: Ramp = z < -H + 2 && Math.abs(x) < 150 ? ST : x < 0 ? RED : BLU; if (z < -H + 2 && Math.abs(Math.abs(x) - 150) < 2.4) return INK[1]; if (Math.abs(x) < 1.6 && z > H) return INK[1]; const d = -horse(x, z); if (d > 17 && d < 20) return P[4]; return P; }));
  o.push(bead(IN, 3, 4, 14, GD), slab([0, -6, -H - 12], FR, 110, box2(96, 6, 3), 5, FI));
  // опилки щетиной на концах: тянутся друг к другу через разрыв, искрят
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const z = -H - 6 - (i % 8) * 4.6, y = i < 8 ? 6 : 16, l = 17 + 9 * Math.sin(i * 2.3) + 3 * Math.sin(T * 2 + i * 1.7), up = (z + H + 22) * 0.35; o.push(cone([s * 94, y, z], [s * (94 - l), y + 3, z + up], 3.4, 0.7, FI)); }
  { const u = md(t * 2, 1), a = 1 - Math.abs(u - 0.5) * 2; if (a > 0.25) for (let i = 0; i < 7; i++) { const x = -48 + i * 16, z = (k: number) => -H - 22 + 9 * Math.sin(k * 2.7 + Math.floor(t * 12) * 1.9); o.push(cone([x - 8, 14, z(i)], [x + 8, 14, z(i + 1)], 2.2, 2.2, GD)); } }
  // железо: гайки ползают, болты и ключи дрожат
  const jig = (k: number) => 0.12 * Math.sin(T * 3 + k * 2) * (md(t + k * 0.17, 1) < 0.35 ? 1 : 0);
  const nut = (x: number, z: number, r: number, a: number, P: Ramp) => { o.push(slab([x, 20, z], spin(a), r * 1.4, hexa(r, r * 0.45), 6, P)); };
  const bolt = (x: number, z: number, a: number, P: Ramp) => { const M = spin(a), at = (u: number): V3 => [x - Math.sin(a) * u, 22, z + Math.cos(a) * u]; o.push(slab(at(-17), M, 13, box2(9, 5, 2), 8, P)); o.push(shape(at(5), M, 24, (f, u, v) => Math.max(hyp(u, f) - 5 + 0.7 * Math.sin(v * 1.7), Math.abs(v) - 19) * 0.7, P)); };
  const key = (x: number, z: number, a: number, P: Ramp, r = 1) => { const M = spin(a); o.push(shape([x, 22, z], M, 40 * r, (f, u, v) => { u /= r; v /= r; f /= r; const ring = hyp(hyp(u, v - 18) - 10, f) - 3.4, st = Math.max(hyp(u, f) - 3.2, Math.abs(v + 9) - 18), t1 = Math.max(Math.abs(u - 6) - 6, Math.abs(v + 23) - 2.6, Math.abs(f) - 2.6), t2 = Math.max(Math.abs(u - 5) - 5, Math.abs(v + 15) - 2.2, Math.abs(f) - 2.6); return Math.min(ring, st, t1, t2) * 0.8 * r; }, P)); };
  const wren = (x: number, z: number, a: number, L: number) => { o.push(shape([x, 22, z], spin(a), L + 24, (f, u, v) => { const st = Math.max(Math.abs(u) - 5.5, Math.abs(v) - L), e = (s: number) => { const q = v * s - L; return Math.max(hyp(u, q) - 14, 6 - Math.max(Math.abs(u), -q + 3)); }; return Math.max(Math.min(st, e(1), e(-1)), Math.abs(f) - 4.4) * 0.8; }, ST, (q) => (Math.abs(q[1]) < 2.2 && Math.abs(q[2]) < L - 16 ? ST[1] : null))); };
  const clip = (x: number, z: number, a: number, P: Ramp, k = 1) => { const p: [number, number][] = [[4, 14], [4, -14], [0, -20], [-7, -20], [-10, -14], [-10, 14], [-6, 21], [2, 21], [9, 21], [11, 14], [11, -8]], c = Math.cos(a), s = Math.sin(a), g = (q: [number, number]): V3 => [x + (q[0] * c - q[1] * s) * k, 23, z + (q[0] * s + q[1] * c) * k]; for (let i = 1; i < p.length; i++) o.push(cone(g(p[i - 1]), g(p[i]), 2 * k, 2 * k, P)); };
  const nail = (x: number, z: number, a: number, L = 26) => { const d: [number, number] = [-Math.sin(a), Math.cos(a)], g = (u: number): V3 => [x + d[0] * u, 22, z + d[1] * u]; o.push(cone(g(-L), g(L - 6), 3.4, 3.2, ST), cone(g(L - 6), g(L + 5), 3.2, 0.4, ST), slab(g(-L - 2), spin(a), 11, box2(8, 2.6, 1), 7, ST)); };
  const cog = (x: number, z: number, r: number, n: number, a: number, P: Ramp) => o.push(slab([x, 20, z], spin(a), r * 1.2, gear(r, n, r * 0.26), 5, P), slab([x, 24, z], spin(a), r * 0.6, (u, v) => Math.max(hyp(u, v) - r * 0.52, r * 0.26 - hyp(u, v)), 4, P));
  cog(-W - 22, 96, 27, 10, T / 10 * 2, GD); cog(-W - 16, 47, 18, 7, -T / 7 * 2 * 0.7 * 1 - 0.2 + 0 * T, CO);
  wren(W + 24, 44, 0.12 + jig(1), 46); nut(W + 20, 128, 15, 0.3 + jig(2), GD); key(W + 26, -58, Math.PI - 0.2 + jig(3), MI); bolt(W + 20, -118, 0.5 + jig(4), GD); nut(W + 30, -158, 12, T / 6, ST); clip(W + 14, 170, -0.7 + jig(5), PK);
  nail(-W - 20, -20, 0.35 + jig(6)); nut(-W - 28, -70, 14, -T / 6, ST); clip(-W - 18, -104, 0.4 + jig(7), PK, 1.1); bolt(-W - 24, -150, -0.4 + jig(8), CO); key(-W - 10, 160, 0.75 + jig(9), MI);
  nut(-120, H + 24, 14, 0.2 + jig(10), GD); nail(-62, H + 24, Math.PI / 2 - 0.12 + jig(11), 24); clip(0, H + 24, Math.PI / 2 + 0.1 + jig(12), PK); bolt(56, H + 22, -Math.PI / 2 + 0.2 + jig(13), GD); nut(104, H + 24, 12, T / 6, ST); key(150, H + 16, 1.9 + jig(14), CO, 0.8);
  // снизу на стальных концах висят гирлянды скрепок, качаются
  for (const s of [-1, 1]) for (const [j, x0] of [120, 176].entries()) { let x = s * x0, z = BOT + 4, a = 0; for (let i = 0; i < (j ? 1 : 2); i++) { a = 0.16 * Math.sin(T + j * 1.4 + s - i * 0.6) * (i + 1) * 0.6; const L = 21; const cx = x + Math.sin(a) * L * 0.7, cz = z - Math.cos(a) * L * 0.7; clip(cx, cz, a, [PK, MI, GD][(i + j) % 3], 0.72); x += Math.sin(a) * L * 1.25; z -= Math.cos(a) * L * 1.25; } }
  void ell; return o;
}
