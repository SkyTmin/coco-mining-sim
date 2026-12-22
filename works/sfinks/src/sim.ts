// Жизнь статуи: стоит камнем, косится; в промежутках шалит. Гость приходит, и у него крадут нос.
import { add, at, basis, cone, groundAt, H, hex, hyp, mix, mixV, part, project, rng, W, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { noseOf, person, WHO, type Pose as GuestPose } from '../../ramy/src/folk';
import { ACT, GY, LEN, N0, stone, type Fx, type Scene } from './acts';
import { nose, NOSE, plinth, scaled, sphinx, type Built } from './hero';
import { CARROT, CREAM, FACE, GOLD, h2, INK, LAPIS, RED, SAND } from './paint';
import { mirror, pot, shard } from './props';
const C = (...a: string[]) => a.map(hex), WALL = C('#062a3c', '#083c4c', '#0c5460', '#127070'), SUN = C('#0a4654', '#0e6066', '#168078', '#1e9486'), FLOOR = C('#3c1c4c', '#4c265c'), GINK = hex('#120c2c');
const DT = 1 / 24, IN = 3.4, OUT = 3.2; // гость входит и уходит, секунды
export const VISIT: GuestPose[] = [
  { yaw: GY, step: null, up: 0, sad: 0 }, { yaw: GY, step: null, up: 0, sad: 0, bare: true, pull: 5, cross: true, shock: 0.25, hands: [6, 9, -10] }, { yaw: GY, step: null, up: 0, sad: 0, bare: true, shock: 0.2 },
  { yaw: GY, step: null, up: 0, sad: 0, bare: true, shock: 1, hands: [8, 6, 9] }, { yaw: GY, step: null, up: 0, sad: 0, bare: true, shock: 1, hands: [3, 14, 17] }, { yaw: GY, step: null, up: 0, sad: 0, cross: true, hands: [13, -7, 3] }];
const FOLK = ['painter', 'captain', 'chef', 'tourist'];
/** Поставить гостя так, чтобы его нос оказался в точке N0. */
function visitor(id: string, p: GuestPose, shift: V3): Prim[] { const G = WHO[id], q = noseOf(G, VISIT[0]), k = Math.min(0.97, N0[2] / q[2]), F: V3 = [(N0[0] - q[0] * k + shift[0]) / (1 - k), (N0[1] - q[1] * k + shift[1]) / (1 - k), 0]; return part('гость', person(G, p).map((o) => scaled(o, F, k))); }
export class Sphinx implements Life {
  T = 0; now = 'камень'; log = ['0.0 камень']; shade: RGB = [0.55, 0.5, 0.72]; home = true; shift: [number, number] = [0, 0];
  t = 0; hall = false; private rnd: () => number; private bag: string[] = []; private rest = 3; private next = ''; private who = 'painter'; private S!: Scene; private X!: Built;
  constructor(seed: number) { this.rnd = rng(seed); this.pose(); }
  start(a: string): void { if (ACT[a]) { this.now = a; this.t = 0; this.log.push(`${this.T.toFixed(1)} ${a}`); this.pose(); } }
  poke(): void { this.next = 'язык'; }
  private get len(): number { return this.now === 'камень' ? this.rest : LEN[this.now] + (this.now === 'кража' && !this.hall ? IN + OUT : 0); }
  tick(): void {
    this.T += DT; this.t += DT; this.home = false;
    if (this.t >= this.len - 1e-6) {
      this.t = 0; this.home = true;
      if (this.now === 'камень') { if (!this.bag.length) { this.bag = ['кража', 'горшок', 'носы', 'умывание']; for (let i = 3; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } this.now = this.next || this.bag.pop()!; this.next = ''; this.who = FOLK[Math.floor(this.rnd() * FOLK.length)]; }
      else { this.now = 'камень'; this.rest = this.next ? 2 : 2 + Math.floor(this.rnd() * 3); }
      this.log.push(`${this.T.toFixed(1)} ${this.now}`);
    }
    this.pose();
  }
  /** Время внутри самой кражи: до неё гость ещё идёт. */
  get act(): number { return this.now === 'кража' && !this.hall ? this.t - IN : this.t; }
  get scene(): Scene { return this.S; }
  private pose(): void { this.S = this.now === 'камень' ? stone(this.t, this.rest) : ACT[this.now](Math.max(0, this.act)); this.X = sphinx(this.S.P); }
  bodies(): Body[] {
    const S = this.S, X = this.X, o: Body[] = [{ ink: INK, prims: plinth(S.drawer) }, { ink: INK, prims: X.prims }], put = (p: Prim[], ink = INK) => o.push({ ink, prims: p });
    for (const q of S.items) { const c = q.z < 0 ? X.cobra : q.c, z = Math.abs(q.z); put(part('нос', nose(q.k, c, q.m, q.sq).map((p) => scaled(p, c, z)))); }
    if (S.band) { const [a, b] = S.band, m = add(mixV(a, b, 0.5), [0, 0, 1], -2); put(part('нос', [cone(a, m, 3.6, 1.9, NOSE), cone(m, b, 1.9, 3.4, NOSE)])); }
    if (S.mirror) { const q = basis(2.0, 0.06, S.mirror.roll), m = { f: q.f, s: q.s, u: q.u }, c = add(add(S.mirror.grip, X.pm[1].f, 10), m.u, 41), P = S.P; put(mirror(c, m, (v) => { const y = v[1], z = v[2]; if (hyp(y / 9, (z + 1) / 11.5) < 1) { const nr = P.nose === 'клоун' ? 4.4 : P.nose === 'морковь' ? 3.2 : 0, ng = hyp(y, z + 2.5); if (ng < nr) return hyp(y + 1.3, z + 1.2) < 1.2 ? CREAM[2] : P.nose === 'клоун' ? RED[2] : CARROT[2]; if (nr && ng < nr + 1.1) return INK; if (hyp((Math.abs(y) - 4) / 2.6, (z - 2) / 2) < 1) return Math.abs(Math.abs(y) - 4) < 1 ? INK : [255, 250, 235]; if (Math.abs(z + 8 - y * y * 0.1 * P.smile) < 1 && Math.abs(y) < 5) return INK; return FACE[2]; } if (z > 8 && z < 11 && Math.abs(y) < 10) return GOLD[2]; return Math.abs(y) < 9 + (12 - z) * 0.25 && z > -13 && z < 14 ? (((z + 40) % 5) < 2.5 ? GOLD[2] : LAPIS[2]) : [170, 236, 240]; })); }
    if (S.pot) put(pot(S.pot.c, S.pot.m, S.pot.d, S.pot.y)); S.shards?.forEach((q, i) => put(shard(i, q.p, q.m, { x: 0, y: 0, fear: 0, mad: 0 })));
    if (this.now === 'кража' && !this.hall) { const a = this.act, d = a < 0 ? -a : Math.max(0, a - LEN['кража']); let p = VISIT[S.who ?? 0]; if (d > 0) p = { yaw: a < 0 ? (d < 0.3 ? mix(GY, Math.PI, d / 0.3) : Math.PI) : d < 0.4 ? mix(GY, 0, d / 0.4) : 0, step: (d * 1.6) % 1, up: 0, sad: 0 }; put(visitor(this.who, p, [d * 62, 0, 0]), GINK); }
    return o;
  }
  marks(): Record<string, V3> { const S = this.S; return { голова: this.X.head, 'лапа 1': this.X.paws[0], 'лапа 2': this.X.paws[1], хвост: at([0, 0, 46], basis(0.52), S.P.tail[4]) }; }
  back(px: Px): void { // стена зала: нарисованный диск солнца за головой, кайма, пол
    if (this.hall) { for (let i = 0; i < W * H; i++) { px.data[i * 4] = 200; px.data[i * 4 + 1] = 200; px.data[i * 4 + 2] = 200; px.data[i * 4 + 3] = 255; } return; }
    if (!WALLPIC) { const b = new Uint32Array(W * H), k4 = { data: new Uint8ClampedArray(b.buffer) }, set = (x: number, y: number, c: RGB) => { const i = (y * W + x) * 4; k4.data[i] = c[0]; k4.data[i + 1] = c[1]; k4.data[i + 2] = c[2]; k4.data[i + 3] = 255; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = groundAt(x, y); if (!g || g[1] < -150) { const d = hyp(x - 224, y - 118), dt = (((x & 1) * 2 + (y & 1) * 3) % 4) / 4, k = Math.max(0, Math.min(3, Math.floor(3.3 - hyp((x - 230) / 200, (y - 130) / 150) * 2.4 + dt * 0.7))), a = Math.atan2(y - 118, x - 224), ry = d > 104 && Math.abs((((a * 14) / Math.PI + 100) % 1) - 0.5) < 0.1 + (d - 104) * 0.0012; set(x, y, d < 92 || (d > 96 && d < 99) || ry ? SUN[k] : WALL[k]); } else { const a = Math.floor((g[0] + 600) / 46) + Math.floor((g[1] + 600) / 46); set(x, y, g[1] < -144 ? GOLD[1] : FLOOR[a & 1 ? 1 : 0]); } }
      WALLPIC = b; }
    new Uint32Array(px.data.buffer, px.data.byteOffset, W * H).set(WALLPIC);
  }
  front(px: Px): void {
    const dot = (x: number, y: number, s: number, c: RGB) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; px.set(X, Y, c); px.obj[Y * W + X] = 250; } };
    const d = this.S.dust; if (d > 0 && d < 1.6) for (let i = 0; i < 26; i++) { const k = d - h2(i, 1, 3) * 0.7; if (k < 0 || k > 0.8) continue; const p = project(at([0, 0, 46], basis(0.52), [-70 + h2(i, 2, 3) * 150, 44, 14 + h2(i, 3, 3) * (h2(i, 2, 3) < 0.55 ? 26 : 76) - 90 * k * k])); dot(p[0], p[1], k < 0.5 ? 2 : 1, SAND[1 + (i % 3)]); } // просыпается песок
    for (const f of this.S.fx) this.spark(f, dot);
  }
  private spark(f: Fx, dot: (x: number, y: number, s: number, c: RGB) => void): void {
    const p = project(f.p), t = f.t;
    if (f.k === 'чпок') { const k = t / 0.4; if (k < 1) for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r = 12 + k * 15, l = Math.round((1 - k) * 4) + 1; for (let j = 0; j < l; j++) dot(p[0] + Math.cos(a) * (r + j * 2), p[1] + Math.sin(a) * (r + j * 2), 2, j ? CREAM[2] : GOLD[3]); } }
    if (f.k === 'пыль' && t < 1.1) for (let i = 0; i < 22; i++) { const a = h2(i, 1, 9) * 6.283, v = 20 + h2(i, 2, 9) * 34, k = 1 - Math.exp(-t * 4), s = t < 0.35 ? 4 : t < 0.7 ? 3 : 2; if (t < 0.6 + h2(i, 3, 9) * 0.5) dot(p[0] + Math.cos(a) * v * k, p[1] + 6 - Math.abs(Math.sin(a)) * v * k * 0.7 - t * 8, s, i % 3 ? CREAM[1] : SAND[2]); }
    if (f.k === 'песок' && f.d) for (let i = 0; i < 46; i++) { const k = t - h2(i, 4, 5) * 0.16; if (k < 0 || k > 0.5 + h2(i, 5, 5) * 0.5) continue; const v = 70 + h2(i, 1, 5) * 130, q = add(add(f.p, f.d, v * (1 - Math.exp(-k * 3)) * 0.9), [(h2(i, 2, 5) - 0.5) * 70 * k, (h2(i, 6, 5) - 0.5) * 70 * k, (h2(i, 3, 5) - 0.35) * 80 * k - 60 * k * k]), s = project(q); dot(s[0], s[1], k < 0.35 ? 3 : 2, i % 4 ? SAND[2 + (i & 1)] : CREAM[2]); }
  }
}
let WALLPIC: Uint32Array | null = null;
