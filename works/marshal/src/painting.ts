// «Маршал»: он велел идти вперёд. Морж спит. Войско село ждать. Чего он хочет: чтобы хоть кто-нибудь послушался.
import { tint } from '../engine/palette';
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { add, F3, frame, norm, S, TAU, type RGB, type V3 } from './kit';
import { herring, penguin, type Marks, type Pose } from './penguin';
import { army, snow, spot } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show, type Still } from './show';
import { INK } from './skin';
import { carpet, walrus, type WPose } from './walrus';
const SHADE: RGB = [0.52, 0.66, 0.84], ROUND = 4;
const SET: Set = { spot, ink: INK, shade: SHADE, live: (px, t, st) => snow((x, y, c) => { if (st.z[y * W + x] > 0) px.set(x, y, c); }, t, false) };
type K = Pose | WPose | 'bub' | 'cheer';
const REST = { hf: 8.2, hs: 9.9, hu: 5.4, af: 0.47, as: 0.66, au: 0.6 };
const DEF: Record<K, readonly [number, number, number]> = {
  lean: [0, 11, 0.55], roll: [0, 10, 0.5], twist: [0, 8, 0.7], hop: [0, 16, 0.6], yaw: [0, 11, 0.8], nod: [0, 12, 0.7], tilt: [0, 11, 0.7], beak: [1, 22, 0.7], lid: [0.2, 24, 0.9], lx: [-0.18, 26, 0.9], ly: [0.08, 26, 0.9], brow: [0, 16, 0.6],
  hf: [REST.hf, 12, 0.7], hs: [REST.hs, 12, 0.7], hu: [REST.hu, 12, 0.7], af: [REST.af, 12, 0.7], as: [REST.as, 12, 0.7], au: [REST.au, 12, 0.7], eat: [0, 14, 1], tuck: [1, 11, 0.9], hat: [0, 9, 0.35], hatr: [0, 9, 0.35], foot: [0, 26, 0.8], puff: [0, 9, 0.6], wind: [1, 5, 0.8],
  wnod: [0, 6, 0.7], wroll: [0, 6, 0.7], weye: [0, 14, 0.9], wx: [0, 5, 0.9], heave: [0, 13, 0.4], flip: [0, 7, 0.8], scr: [0, 20, 0.6], bub: [1, 3, 1], cheer: [0, 8, 0.9],
};
interface Puff { p: V3; v: V3; t: number; l: number; r: number; k: 'пар' | 'снег' | 'капля' }
class Marshal extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'честь'; fish = 1; bone: { p: V3; v: V3; a: number } | null = null; puffs: Puff[] = []; m!: Marks; nose: V3 = [0, 0, 0]; low = -1;
  constructor(seed: number) { super(seed, DEF, ROUND); this.pose(thin()); }
  start(a: string) { this.fish = 1; this.bone = null; this.puffs = []; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  private arm(hf: number, hs: number, hu: number, af: number, as: number, au: number) { this.go({ hf, hs, hu, af, as, au }); }
  private back2() { this.go({ ...REST }); }
  acts: Record<string, [number, () => Play]> = { 'стоит': [2, () => this.idle()], 'командует': [3, () => this.command()], 'топает': [2, () => this.stamp()], 'съел жезл': [2.2, () => this.snack()], 'морж чешется': [1.8, () => this.itch()], 'почти пошёл': [1.8, () => this.almost()], 'позирует': [1.8, () => this.pose2()], 'честь': [0.4, () => this.salute()] };
  private *blink(): Play { const l = this.s.to.lid; this.go({ lid: 0.9 }); yield 0.12; this.go({ lid: l }); }
  *idle(): Play { yield 0.7; yield* this.blink(); yield 0.5; this.go({ yaw: 0.5, lx: 0.5, nod: -0.05 }); yield 0.9; this.go({ yaw: -0.25, lx: -0.5 }); yield 0.7; yield* this.blink(); yield 0.4; }
  *command(): Play {
    for (let i = 0; i < 2 + (this.chance(0.5) ? 1 : 0); i++) {
      this.arm(3.5, 8, -0.5, 0.1, 0.35, 1); this.go({ lean: 0.1, beak: 0.05, nod: 0.12, lid: 0.35, twist: 0.12 }); yield 0.55;
      this.arm(9.6, 11.6, 6.6, 0.5, 0.8, 0.42); this.go({ lean: -0.12, beak: 1.15, nod: -0.14, lid: 0.08, brow: 0.7, twist: -0.1 }); this.hit('hop', 26); this.hit('hat', 16); yield 0.75;
    }
    this.back2(); this.go({ lean: 0, beak: 0.15, brow: 0, nod: 0, lid: 0.2, twist: 0 }); yield 0.7; // никто не идёт
    this.go({ nod: 0.42, yaw: 0.3, lx: 0.2, ly: -0.7 }); yield 0.9; yield* this.blink(); yield 0.35; this.go({ nod: 0, yaw: -0.05, lx: 0, ly: 0.05, lid: 0.42, brow: -0.5 }); yield 1; yield* this.blink(); yield 0.5;
  }
  *stamp(): Play {
    this.go({ nod: 0.4, yaw: 0.3, ly: -0.7, lx: 0.2, beak: 0.1, lid: 0.35 }); this.arm(5, 9, -2, 0.3, 0.7, 0.75); yield 0.7;
    for (let i = 0; i < 4; i++) { this.go({ foot: 3.4 }); yield 0.17; this.go({ foot: 0 }); this.hit('foot', -40); yield 0.1; this.hit('heave', -9); this.hit('hat', 9); this.dust(); yield 0.12; }
    this.set({ bub: 0 }); this.pop(); this.go({ weye: 0.75, wnod: 0.12 }); yield 0.8; this.go({ brow: 0.6, lid: 0.05 }); yield 0.5; // лопнул пузырь: один глаз открылся
    this.go({ wnod: 0.34, bub: 0 }); yield 0.75; this.go({ wnod: 0.16 }); this.snort(); this.hit('hat', 95); this.hit('hatr', -5); this.hit('lean', -2.4); this.hit('hop', 20); this.go({ lid: 0, beak: 0.9, brow: 1, nod: -0.2, wind: 1.7, ly: 0.6 }); this.arm(4, 12, 4, 0.1, 0.95, 0.4); yield 0.9;
    this.go({ weye: 0, wnod: 0, wind: 1, nod: 0, ly: 0, beak: 0.1, lid: 0.45, brow: -0.6 }); yield 1.1; this.back2(); this.go({ bub: 1, lid: 0.3 }); yield 0.9;
  }
  *snack(): Play {
    this.go({ beak: 0.05, yaw: 0.75, lx: 0.7, lid: 0.32 }); yield 0.65; this.go({ yaw: -0.65, lx: -0.7 }); yield 0.7; this.go({ yaw: 0.1, lx: 0.55, ly: -0.1 }); this.arm(8.6, 6.4, 0.6, -0.2, -0.86, 0.46); yield 0.8; // никто не видит?
    this.go({ beak: 1.05, nod: -0.05, lid: 0.2, yaw: 0.42 }); yield 0.35; this.go({ eat: 0.72 }); this.arm(8.4, 2.6, 4.2, -0.2, -0.86, 0.46); yield 0.4; this.go({ beak: 0.12, lid: 0.95 }); yield 0.35;
    for (let i = 0; i < 4; i++) { this.go({ beak: 0.3, nod: 0.04 }); yield 0.13; this.go({ beak: 0.08, nod: -0.02 }); yield 0.13; }
    this.fish = 2; this.go({ beak: 0.35, lid: 0.3 }); this.arm(8.8, 8.4, 0.2, -0.1, -0.9, 0.5); this.go({ eat: 0 }); yield 0.6; this.go({ beak: 0.08, puff: 1, lx: 0.5, ly: 0 }); this.arm(8.2, 9.6, 2, 0.2, 0.2, 0.95); yield 0.8;
    this.go({ lid: 0.05, brow: 0.9, lx: 0, yaw: -0.05, beak: 0.2 }); yield 0.55; // заметил нас
    this.arm(2, 10, 6, -0.6, 0.6, 0.6); yield 0.2; this.bone = { p: this.m.hand, v: [-9, -34, 34], a: 0 }; this.fish = 0; yield 0.35; this.go({ lx: 0.7, ly: 0.7, yaw: -0.35, lid: 0.25, nod: -0.1 }); yield 0.7; // это не я
    this.arm(8.6, -1.4, -5.2, -1, -0.15, -0.15); this.set({ eat: 0.97 }); yield 0.6; this.fish = 1; this.go({ eat: 0, nod: 0.25, ly: -0.6, lx: 0, yaw: 0 }); this.arm(12.6, 2.6, -2.4, -0.8, -0.35, 0.3); yield 0.45; this.arm(9, 9, 1, 0.3, 0.3, 0.9); this.go({ puff: 0, nod: 0 }); yield 0.45; this.back2(); this.go({ beak: 1, lid: 0.2, brow: 0.4 }); this.hit('hop', 14); yield 0.7;
  }
  *itch(): Play {
    this.go({ bub: 0.25, wroll: 0.12, flip: 1 }); yield 0.9; this.go({ beak: 0.6, lid: 0, brow: 0.8, wind: 1.2 });
    for (let i = 0; i < 11; i++) { const d = i % 2 ? 1 : -1; this.go({ scr: d, roll: d * 0.07, lean: d * 0.03, yaw: d * 0.12, hs: 11 + d * 1.6, hu: 7 + d * 2.4  }); this.hit('heave', 7 * d); this.hit('hat', 6); if (i % 3 === 0) this.flakes(); yield 0.17; }
    this.go({ scr: 0, flip: 0, wroll: 0, roll: 0, lean: 0, yaw: 0, tuck: 1 }); this.back2(); yield 0.9; this.go({ bub: 1, beak: 0.1, nod: 0.35, ly: -0.7, lid: 0.4, brow: -0.2 }); yield 0.9; this.go({ nod: 0, ly: 0 }); yield 0.4;
  }
  *almost(): Play {
    this.set({ bub: 0 }); this.pop(); this.go({ weye: 1, wnod: 0.26 }); yield 0.7; this.go({ nod: 0.35, yaw: 0.4, ly: -0.6, lx: 0.3, lid: 0, beak: 0.5, brow: 1 }); yield 0.6; // проснулся!
    this.go({ heave: 1.7, wnod: 0.3 }); yield 0.4; this.go({ wx: -4.2 }); this.arm(9.8, 11.8, 7, 0.45, 0.8, 0.5); this.go({ beak: 1.2, nod: -0.16, lean: -0.1, cheer: 1, wind: 1.5 }); this.hit('hop', 30); yield 0.35; this.go({ heave: 0 }); this.hit('heave', -14); this.dust(); yield 0.45; this.hit('hop', 26); yield 0.6;
    this.go({ weye: 0.35 }); yield 0.5; this.go({ weye: 0, wnod: 0 }); this.hit('heave', -8); yield 0.35; this.go({ cheer: 0, beak: 0.35, lean: 0.03, brow: 0.2, wind: 1 }); yield 0.45; // и упал обратно
    this.go({ wx: 0, nod: 0.3, ly: -0.6, lid: 0.2 }); this.arm(4.6, 8.6, -5.5, 0.5, 0.55, -0.55); yield 1.1; this.go({ nod: 0.05, lx: 0, ly: 0.05, yaw: -0.05, lid: 0.5, beak: 0.05, brow: -0.8 }); yield 1; yield* this.blink(); this.go({ bub: 1 }); yield 0.7;
  }
  *pose2(): Play {
    this.go({ puff: 1, nod: -0.16, yaw: 0.22, beak: 0.03, lid: 0.46, lx: -0.35, brow: 0.5, wind: 1.35, lean: -0.05 }); this.arm(7, 10.8, -3.6, 0.32, 0.62, -0.6); yield 1.5; this.glint = 0.0001; yield 0.8; this.go({ lx: 0.35, lid: 0.3 }); yield 0.7; this.go({ lx: -0.3, lid: 0.5 }); yield 0.8; yield* this.blink(); yield 0.4;
  }
  *salute(): Play { this.go({ yaw: -0.05, lx: 0, lid: 0.05, brow: 0.8, beak: 0.1 }); this.hit('hop', 18); yield 0.4; this.arm(8.4, 6.6, 4.2, -0.35, -0.35, 0.86); this.go({ nod: -0.08, puff: 0.7, lid: 0.25 }); yield 1.2; this.back2(); this.go({ beak: 1, puff: 0 }); yield 0.5; }
  glint = 0;
  private dust() { const q = this.m; for (let i = 0; i < 7; i++) { const a = this.rnd() * TAU; this.puffs.push({ p: [q.head[0] - 5 + Math.cos(a) * 3, q.head[1] + 5 + Math.sin(a), q.head[2] - 25], v: [Math.cos(a) * 11, Math.sin(a) * 5, 6 + this.rnd() * 7], t: 0, l: 0.5, r: 0.8, k: 'снег' }); } }
  private flakes() { for (let i = 0; i < 8; i++) this.puffs.push({ p: [-22 + this.rnd() * 9, 13, 19], v: [(this.rnd() - 0.5) * 16, 7, 8 + this.rnd() * 6], t: 0, l: 0.9, r: 0.7, k: 'снег' }); }
  private pop() { const n = this.nose; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; this.puffs.push({ p: [n[0] - 3.4 + Math.cos(a) * 3, n[1] + 1, n[2] + 1.6 + Math.sin(a) * 3], v: [Math.cos(a) * 15, 0, Math.sin(a) * 15 + 4], t: 0, l: 0.45, r: 0.45, k: 'капля' }); } }
  private snort() { const n = this.nose; for (let i = 0; i < 26; i++) { const e = this.rnd(); this.puffs.push({ p: add(n, [this.rnd() - 0.5, 0.5, 0]), v: [10 + e * 30 + this.rnd() * 6, -4 * e, 26 + e * 26], t: -e * 0.25, l: 0.8 + this.rnd() * 0.4, r: 1.9 + this.rnd() * 1.8, k: 'пар' }); } }
  always(dt: number): void {
    for (const q of this.puffs) { q.t += dt; if (q.t < 0) continue; q.p = add(q.p, q.v, dt); q.v = q.k === 'пар' ? [q.v[0] * 0.95, q.v[1], q.v[2] * 0.95] : [q.v[0] * 0.97, q.v[1], q.v[2] - 42 * dt]; } this.puffs = this.puffs.filter((q) => q.t < q.l);
    if (this.bone) { this.bone.v[2] -= 60 * dt; this.bone.p = add(this.bone.p, this.bone.v, dt); this.bone.a += dt * 9; if (this.bone.p[2] < 4) this.bone = null; }
    if (this.glint) { this.glint += dt; if (this.glint > 0.6) this.glint = 0; }
    this.pose(thin());
  }
  calm(): boolean { return !this.puffs.length && !this.bone && !this.glint; }
  private pose(w: Rig, p: Rig = w): void {
    const A = this.p, q = walrus(w, A, this.T); if (!w.thin) carpet(w, q.back); const at = (t: number, a: number, o: number) => q.back(t, a, o).p, X = w.thin; void X;
    const full = w.thin ? feetOf(A, this.T) : { a: at(0.4, 1.3, 0.5), b: at(0.6, 1.3, 0.5), g: at(0.65, 0.45, 0.6) }, { a, b, g } = full, o: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 1.6 + A.hop * 0]; this.nose = q.nostril;
    this.m = penguin(p, F3.yaw(Math.PI / 2 + 0.42, o), [a, b], [q.tusk, g], A, this.T, this.fish); if (this.bone) { p.skin = 3000; const u = this.bone.a, d: V3 = [Math.cos(u), 0, Math.sin(u)]; herring(p, add(this.bone.p, d, -6), d, norm([-d[2], 0, d[0]]), 2); }
  }
  rigs(): Rig[] { const w = new Rig(), p = new Rig(); this.pose(w, p); return [w, p]; }
  bodies(): Body[] { const w = thin(), p = thin(); this.pose(w, p); return bodiesOf([w, p], INK, (t) => (/плащ|шляпа|повод|снег|попона|лента|эполет/.test(t) ? null : t)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; return { голова: s(this.m.head), кисть: s(this.m.hand), нос: s(this.nose) }; }
  under(px: Px, st: Still): void { army((x, y, c) => { if (x >= 0 && x < W && y >= 0 && st.z[y * W + x] > 100) px.set(x, y, c); }, 6 * Math.max(0, this.p.cheer), this.p.cheer > 0.3, this.T % ROUND); }
  over(px: Px): void {
    const b = this.p.bub; if (b > 0.05) bubble(px, this.nose, 3.3 * b * (0.8 + 0.2 * Math.sin((this.T * TAU) / ROUND)));
    for (const q of this.puffs) { if (q.t < 0) continue; const c = project([q.p[0] * S, q.p[1] * S, q.p[2] * S]), u = q.t / q.l, r = q.r * S * c[3] * (q.k === 'пар' ? 0.6 + u * 1.3 : 1 - u * 0.6), C: RGB[] = q.k === 'капля' ? [tint('лазурь5'), [255, 255, 255]] : q.k === 'снег' ? [tint('синь4.5'), [255, 246, 238]] : [tint('лазурь4'), tint('белый')]; disc(px, c[0], c[1], r, (x, y, d) => (q.k === 'пар' && u > 0.5 && B8[(x & 3) + (y & 3) * 4] < (u - 0.5) * 32 ? null : d > 0.55 && x > c[0] ? C[0] : C[1])); }
    if (this.glint) { const c = project([this.m.medal[0] * S, this.m.medal[1] * S, this.m.medal[2] * S]), l = 13 * Math.sin((this.glint / 0.6) * Math.PI); for (let i = -Math.round(l); i <= l; i++) { const f = 1 - Math.abs(i) / (l + 1); for (const [x, y] of [[i, 0], [0, i]]) { px.set(Math.round(c[0]) + x, Math.round(c[1]) + y, [255, 255, 255]); if (f > 0.7) for (const [a, e] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) px.set(Math.round(c[0]) + x + a, Math.round(c[1]) + y + e, [255, 248, 192]); } } }
    snow((x, y, c) => px.set(x, y, c), this.T % ROUND, true);
  }
}
/** Где ступни на спине моржа, если саму шкуру не строить: приближение для проверки. */
function feetOf(A: Record<K, number>, t: number): { a: V3; b: V3; g: V3 } { if (!cache) { const r = new Rig(), q = walrus(r, Object.fromEntries(Object.entries(DEF).map(([k, v]) => [k, v[0]])) as Record<K, number>, 0); cache = { a: q.back(0.4, 1.3, 0.5).p, b: q.back(0.6, 1.3, 0.5).p, g: q.back(0.65, 0.45, 0.6).p }; } const d: V3 = [A.wx, 0, A.heave + 0.27 * Math.sin((t * TAU) / 4)]; return { a: add(cache.a, d), b: add(cache.b, d), g: add(cache.g, d) }; }
const B8 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
let cache: { a: V3; b: V3; g: V3 } | null = null;
function disc(px: Px, X: number, Y: number, r: number, f: (x: number, y: number, d: number) => RGB | null): void { for (let y = Math.max(0, Math.floor(Y - r)); y <= Math.min(H - 1, Y + r); y++) for (let x = Math.max(0, Math.floor(X - r)); x <= Math.min(W - 1, X + r); x++) { const d = Math.hypot(x + 0.5 - X, y + 0.5 - Y) / r; if (d > 1) continue; const c = f(x, y, d); if (c) px.set(x, y, c); } }
/** Пузырь из носа: тонкая плёнка, сквозь неё всё видно. */
function bubble(px: Px, n: V3, R: number): void {
  const c = project([(n[0] - 0.4 - R * 0.9) * S, (n[1] + 1) * S, (n[2] + R * 0.5) * S]), r = R * S * c[3]; if (r < 1) return;
  disc(px, c[0], c[1], r, (x, y, d) => { const u = (x + 0.5 - c[0]) / r, v = (y + 0.5 - c[1]) / r, g = Math.hypot(u + 0.42, v + 0.42), i = (y * W + x) * 4; if (d > 0.9) return tint('лазурь5'); if (g < 0.17) return [255, 255, 255]; if (d > 0.78 && u + v > 0.5) return tint('лазурь4.5'); const D = px.data; return [D[i] * 0.68 + 54, D[i + 1] * 0.68 + 68, D[i + 2] * 0.68 + 82]; });
}
void frame;
const joined: [string, string][] = [['тело', 'голова'], ['тело', 'рукаП'], ['тело', 'рукаЛ'], ['тело', 'сапог0'], ['тело', 'сапог1'], ['рукаП', 'кистьП'], ['кистьП', 'рыба'], ['морж', 'морда'], ['морж', 'ласт'], ['морда', 'земля'], ['морж', 'сапог0'], ['морж', 'сапог1'], ['голова', 'рыба']];
export default { title: 'Маршал', create: (seed: number) => new Marshal(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Marshal, px, m, q) } satisfies Painting;
