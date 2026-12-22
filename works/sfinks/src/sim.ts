// Пока только кадры: 1 камень, 2 нос украден, 3 примерка, 4 горшок.
import { add, at, basis, groundAt, H, hex, hyp, norm, part, shape, sub, W, type Px, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { plinth, sphinx, still, TOP, type Pose } from './hero';
import { CARROT, FACE, GOLD, INK, LAPIS, MARB } from './paint';
import { guest, loose, mirror, pot } from './props';
const C = (...a: string[]) => a.map(hex), WALL = C('#062a3c', '#083c4c', '#0c5460', '#127070'), SUN = C('#0a4654', '#0e6066', '#168078', '#1e9486'), FLOOR = C('#3c1c4c', '#4c265c', '#2c1440');
const stand = (x: number, y: number): Prim2 => { const m = basis(0); return part('тумба', [shape([x, y, 28], m, 40, (f, s, u) => Math.max(hyp(f, s) - 18 + Math.cos(Math.atan2(s, f) * 12) * 0.9, Math.abs(u) - 24) * 0.8, MARB), shape([x, y, 56], m, 40, (f, s, u) => Math.max(hyp(f, s) - 26, Math.abs(u) - 4) * 0.9, MARB), shape([x, y, 5], m, 40, (f, s, u) => Math.max(hyp(f, s) - 28, Math.abs(u) - 5) * 0.9, MARB)]); };
type Prim2 = ReturnType<typeof part>;
export class Sphinx implements Life {
  T = 0; now = 'кадр'; log = ['0.0 кадр']; shade = [0.55, 0.5, 0.72] as [number, number, number]; k: number;
  constructor(seed: number) { this.k = seed; }
  tick(): void { this.T += 1 / 24; }
  bodies(): Body[] {
    const P: Pose = still(), B = basis(P.yaw), w = (f: number, s: number, u: number): V3 => at([0, 0, TOP], B, [f, s, u]), o: Body[] = [], put = (p: Prim2) => o.push({ ink: INK, prims: p });
    if (this.k === 1) { P.hy = 0.75; P.lid = [0.18, 0.18]; P.smile = 0.3; }
    if (this.k === 2) { P.c = 1; P.hy = 0.62; P.hp = -0.04; P.hr = -0.1; P.smile = 1; P.open = 0.55; P.lid = [0.2, 0.2]; P.gaze = [-0.8, -0.3]; P.brow = [0.4, 0.9]; P.lean = 6; P.paw[1] = w(104, -16, 58); P.tail = [[-84, 4, 14], [-106, 10, 22], [-114, 12, 50], [-98, 10, 76], [-106, 8, 98]]; }
    if (this.k === 3) { P.c = 1; P.hy = 0.5; P.hp = 0.02; P.hr = 0.08; P.nose = 'морковь'; P.smile = 0.8; P.lid = [0.42, 0.42]; P.gaze = [-0.85, 0]; P.brow = [0.9, 0.3]; P.paw[1] = w(96, -34, 44); P.tail = [[-84, 4, 14], [-104, 10, 22], [-116, 12, 44], [-104, 10, 66], [-116, 8, 90]]; }
    if (this.k === 4) { P.c = 1; P.hy = 1.02; P.hp = 0; P.hr = 0.05; P.smile = -0.1; P.lid = [0.34, 0.34]; P.gaze = [0, 0.05]; P.lean = 8; P.paw[1] = w(106, -28, 56); P.tail = [[-84, 4, 14], [-106, 10, 20], [-118, 12, 40], [-112, 10, 64], [-94, 8, 72]]; }
    const S = sphinx(P); put(plinth(P.yaw)); put(S.prims);
    if (this.k === 2) { const d = norm(sub(S.paws[1], w(30, -16, 30))), c = add(add(S.paws[1], d, 21), [0, 0, 13]); put(loose(c, basis(1.15, 0.75))); const g: V3 = [174, 26, 0], y = 2.35, G = basis(y); put(guest(g, y, 1, false, [at(g, G, [14, 25, 74]), at(g, G, [14, -25, 74])])); }
    if (this.k === 3) { const d = norm(sub(S.paws[1], w(40, -34, 20))), c = add(add(S.paws[1], d, 9), [2, 0, 42]), m = basis(2.0, 0.06, 0.06); put(mirror(c, m, (q) => { const y = q[1], z = q[2]; if (hyp(y / 9, (z + 1) / 11.5) < 1) { if (hyp((Math.abs(y) - 4) / 2.6, (z - 2) / 2) < 1) return Math.abs(Math.abs(y) - 4) < 1 ? INK : [255, 250, 235]; if (Math.abs(z + 8 - y * y * 0.1) < 1 && Math.abs(y) < 5) return INK; if (hyp(y, z + 3) < 2.6) return CARROT[2]; return FACE[2]; } if (z > 8 && z < 11 && Math.abs(y) < 10) return GOLD[2]; return Math.abs(y) < 9 + (12 - z) * 0.25 && z > -13 && z < 14 ? (((z + 40) % 5) < 2.5 ? GOLD[2] : LAPIS[2]) : [170, 224, 240]; })); }
    if (this.k === 4) { put(stand(170, 4)); put(pot([181, 4, 60 + 40], basis(1.4, 0, -0.34), 0.52)); }
    return o;
  }
  marks(): Record<string, V3> { return { голова: [0, 0, 120] }; }
  back(px: Px): void { // стена зала: нарисованный диск солнца за головой, кайма, пол
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = groundAt(x, y); if (!g || g[1] < -150) { const d = hyp(x - 224, y - 118), dt = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4, k = Math.max(0, Math.min(3, Math.floor(3.3 - hyp((x - 230) / 200, (y - 130) / 150) * 2.4 + dt * 0.7))), a = Math.atan2(y - 118, x - 224), ry = d > 104 && Math.abs((((a * 14) / Math.PI + 100) % 1) - 0.5) < 0.1 + (d - 104) * 0.0012; px.set(x, y, d < 92 || (d > 96 && d < 99) || ry ? SUN[k] : WALL[k]); } else { const a = Math.floor((g[0] + 600) / 46) + Math.floor((g[1] + 600) / 46); px.set(x, y, g[1] < -144 ? GOLD[1] : FLOOR[a & 1 ? 1 : 0]); } }
  }
}
