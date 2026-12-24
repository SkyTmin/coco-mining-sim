// «Клубок»: тётушка-панголин вяжет жирафу шарф. Шея не кончается, шарф тоже. Чего хочет: довязать до весны.
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { add, bay, mix, S, sat, TAU, type RGB, type V3 } from './kit';
import { BASE, pangolin, type Out, type Pose } from './pangolin';
import { giraffe, type GOut, type GPose, scarf, yarnBall } from './scarf';
import { cookie, live, PLATE, props, ROUND, spot } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show } from './show';
import { INK, PER, T } from './skin';
const SHADE: RGB = [0.52, 0.4, 0.66], SET: Set = { spot, rig: props, ink: INK, shade: SHADE, live };
type K = Pose | GPose | 'off' | 'slack' | 'bx' | 'broll' | 'jig';
type D = readonly [number, number, number];
const DEF: Record<K, D> = {
  lean: [0.1, 9, 0.7], rise: [0, 12, 0.6], hyaw: [-0.36, 11, 0.8], hpitch: [0.12, 11, 0.8], hroll: [0, 10, 0.7], lx: [0.1, 24, 0.9], ly: [-0.35, 24, 0.9], lid: [0.22, 24, 0.95], gls: [0.25, 12, 0.8], hlf: [13, 12, 0.75], hls: [5, 12, 0.75], hlu: [12.6, 12, 0.75], hrf: [13, 12, 0.75], hrs: [-5, 12, 0.75], hru: [12.6, 12, 0.75], tong: [0, 15, 0.8], tx: [0, 14, 0.9], ty: [0, 14, 0.9], tz: [20, 14, 0.9], curl: [0, 16, 0.55], tail: [0, 7, 0.5], foot: [0, 6, 1], brow: [0.15, 12, 0.8], mouth: [0.3, 14, 0.9],
  gx: [32.5, 6, 0.75], gy: [-29.5, 6, 0.8], gz: [44, 6, 0.7], gyaw: [0, 7, 0.75], gpitch: [0, 8, 0.7], groll: [0, 7, 0.65], glx: [0.5, 24, 0.9], gly: [-0.3, 24, 0.9], glid: [0.3, 22, 0.95], ear: [0.2, 10, 0.4], jaw: [0, 16, 0.6], gt: [0, 12, 0.8], gtx: [30, 14, 0.9], gty: [-10, 14, 0.9], gtz: [36, 14, 0.9], shiv: [0, 9, 1],
  off: [0, 5, 1], slack: [0, 9, 0.6], bx: [0, 7, 0.7], broll: [0, 6, 0.9], jig: [0, 8, 1],
};
interface Bit { p: V3; v: V3; t: number; l: number; r: number; k: 0 | 1 | 2 | 3 } // 0 снег, 1 крошки, 2 сердечко, 3 пар
class Klubok extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'свернулась'; q!: Out; gi!: GOut; bits: Bit[] = []; plate = 1; held: 0 | 1 | 2 = 0; lap = 0;
  constructor(seed: number) { super(seed, DEF, ROUND); this.build(thin()); }
  start(a: string) { this.bits = []; this.held = 0; this.plate = 1; this.lap = 0; this.snowy = 0; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  acts: Record<string, [number, () => Play]> = { 'вяжет': [2, () => this.knitting()], 'язык': [2.6, () => this.tongues()], 'чих': [2.4, () => this.sneeze()], 'примерка': [2.4, () => this.tug()], 'уснула': [1.6, () => this.doze()], 'свернулась': [0.8, () => this.scared()] };
  private *blink(): Play { const l = this.s.to.lid, g = this.s.to.glid; this.go({ lid: 0.97 }); yield 0.12; this.go({ lid: l }); if (this.chance(0.5)) { this.go({ glid: 0.97 }); yield 0.13; this.go({ glid: g }); } }
  /** Петли: спицы стучат, полоса ползёт. */
  private *rows(n: number, sp = 0.26): Play { this.go({ jig: 1, foot: 1 }); for (let i = 0; i < n; i++) { this.lap += PER / 6; this.go({ off: this.lap, hlu: 12.6 + (i % 2 ? 0.9 : -0.5), hru: 12.6 + (i % 2 ? -0.5 : 0.9), hlf: 13 + (i % 2 ? 0.7 : 0), hrf: 13 + (i % 2 ? 0 : 0.7) }); if (i % 6 === 5) this.go({ broll: this.s.to.broll + 0.9 }); yield sp; } this.go({ jig: 0, foot: 0, hlu: 12.6, hru: 12.6, hlf: 13, hrf: 13 }); }
  *knitting(): Play {
    yield* this.rows(7); this.go({ hyaw: -0.75, hpitch: -0.02, lx: -0.7, ly: 0.2, brow: 0.6, ear: 0, glx: 0.7 }); yield* this.rows(4, 0.3); this.go({ gpitch: 0.22 }); yield 0.28; this.go({ gpitch: -0.05 }); yield 0.28; this.go({ gpitch: 0.18, glid: 0.6 }); yield 0.35; this.go({ gpitch: 0 }); yield* this.blink();
    this.rest('hyaw', 'hpitch', 'lx', 'ly', 'brow', 'glid'); yield* this.rows(8, 0.2); this.go({ gls: 1, lid: 0.3 }); yield 0.4; this.go({ hrf: 13, hrs: -1.5, hru: 21.5 }); yield 0.45; this.go({ gls: 0.05, lid: 0.12 }); yield 0.35; this.go({ hrf: 13, hrs: -5, hru: 12.6 }); yield 0.45; yield* this.rows(5); }
  *tongues(): Play {
    this.go({ lx: -0.8, ly: 0, hyaw: -0.72, glx: 0.8, gly: -0.6, ear: 0 }); yield 0.7; this.go({ brow: 0.8, glid: 0.1, lid: 0.05 }); yield 0.5; // оба увидели последнее печенье
    const p = add(PLATE, [0, 0, 1]); this.set({ tx: p[0], ty: p[1], tz: p[2], gtx: p[0], gty: p[1], gtz: p[2] }); this.go({ hpitch: 0.05, mouth: 1 }); yield 0.2; this.go({ tong: 1 }); yield 0.14; this.go({ gt: 1, jaw: 0.35, gpitch: 0.18, gx: 30.5, gy: -26 }); yield 0.55; this.held = 1; this.plate = 0; // тянут оба
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, c: V3 = [14 + s * 6.5, -8, 27 + (i % 3) * 1.6]; this.go({ tx: c[0], ty: c[1], tz: c[2], gtx: c[0], gty: c[1], gtz: c[2], brow: i % 2 ? -0.7 : 0.3, hroll: s * 0.16, gyaw: s * 0.22, lean: 0.12 + s * 0.13, gx: 30 + s * 3, groll: s * 0.12, ear: s * 0.6 }); yield 0.36; }
    const win = this.chance(0.5); this.held = 2; if (win) this.go({ gt: 0, tong: 0, tx: this.q.snout[0], ty: this.q.snout[1], tz: this.q.snout[2] }); else this.go({ tong: 0, gt: 0, gtx: this.gi.muz[0], gty: this.gi.muz[1], gtz: this.gi.muz[2] }); this.who = win ? 1 : 2; yield 0.32; this.held = 0; this.crumbs(win ? this.q.snout : this.gi.muz); this.rest('gyaw', 'hroll', 'groll', 'gx', 'gy', 'gpitch', 'lean');
    if (win) { this.go({ lid: 0.95, brow: 0.6, mouth: 1.2, glid: 0.45, ear: 1, gly: -0.7, jaw: 0 }); for (let i = 0; i < 4; i++) { this.go({ hpitch: 0.02 }); yield 0.16; this.go({ hpitch: 0.14 }); yield 0.16; } this.hearts(add(this.q.head, [4, 4, 8])); yield 0.9; } else { this.go({ glid: 0.9, ear: 0, lid: 0.4, brow: -0.9, mouth: 0 }); for (let i = 0; i < 5; i++) { this.go({ jaw: 0.9 }); yield 0.18; this.go({ jaw: 0.1 }); yield 0.16; } this.hearts(add(this.gi.head, [-6, 6, 10])); yield 0.8; }
    this.go({ brow: 0.4, hpitch: 0.1, lid: 0.22 }); yield 0.3; this.go({ hrf: 13, hrs: -9, hru: 13 }); yield 0.5; this.plate = 1; this.crumbs(PLATE); this.rest(); this.go({ off: this.lap }); yield 0.7; } // из кармана — ещё одно «последнее»
  who = 1; snowy = 0;
  *sneeze(): Play {
    yield* this.rows(4); this.go({ gpitch: -0.25, glid: 0.6, jaw: 0.3, ear: 0.8, gz: 45.5 }); yield 0.45; this.go({ gpitch: -0.45, glid: 0.85, jaw: 0.65, gz: 47, hyaw: -0.75, lx: -0.8, ly: 0.4, lid: 0.04, brow: 0.9 }); yield 0.6; this.go({ gpitch: -0.55 }); yield 0.35;
    this.set({ gpitch: 0.02, glid: 1, jaw: 1 }); this.hit('gz', -40); this.hit('gx', -34); this.go({ gpitch: 0.1, gz: 42, slack: 2 }); this.hit('gyaw', 3); yield 0.05; this.blast(); yield 0.1; this.go({ rise: 5, lean: -0.15 }); yield 0.16;
    this.snowy = 1; yield* this.ball(1.7); this.go({ gpitch: 0.1, glid: 0.05, jaw: 0, ear: 1, glx: 0.8, gly: -0.4, gz: 44, slack: 0 }); yield 0.6; this.go({ brow: 1, lx: 0 }); yield 0.7; this.go({ lx: -0.8 }); yield 0.7; this.go({ glid: 0.35, ear: 0, groll: 0.22 }); yield 0.6; yield* this.unroll(); }
  private *ball(sec: number): Play { this.s.now.curl = 0.52; this.s.v.curl = 9; this.go({ curl: 1, rise: 0, tail: 1.6, brow: 0, slack: 1.5 }); yield sec * 0.5; this.hit('curl', 2.5); yield sec * 0.5; }
  private *unroll(): Play { this.go({ brow: 0 }); yield 0.25; this.s.now.curl = 0.4; this.s.v.curl = 0; this.set({ lean: 0.4, hpitch: 0.5 }); this.rest(); this.go({ off: this.lap }); this.hit('rise', 14); if (this.snowy) { yield 0.12; for (let i = 0; i < 26; i++) { const a = this.rnd() * TAU; this.bits.push({ p: add(this.q.head, [Math.cos(a) * 5, 2, 4 + this.rnd() * 3]), v: [Math.cos(a) * 22, 8 + Math.sin(a) * 8, 10 + this.rnd() * 16], t: 0, l: 0.5 + this.rnd() * 0.4, r: 0.7 + this.rnd() * 0.9, k: 0 }); } this.snowy = 0; } yield 0.7; this.go({ gls: 0.9 }); yield 0.2; this.go({ hrf: 13, hrs: -1.5, hru: 21.5 }); yield 0.45; this.go({ gls: 0.25 }); yield 0.3; this.rest(); this.go({ off: this.lap }); yield 0.5; }
  *tug(): Play {
    yield* this.rows(5, 0.2); this.go({ hyaw: -0.72, lx: -0.8, ly: 0.1, brow: -0.5 }); yield 0.6; this.go({ hlf: 16, hrf: 16, hlu: 12.5, hru: 12.5, lean: 0.24 }); yield 0.4; // а ну-ка примерим
    for (let i = 0; i < 2; i++) { this.go({ hlf: 11, hrf: 11, hlu: 16, hru: 16, lean: -0.12, slack: -0.6, gx: 28 - i * 4, gy: -26 + i * 6, gz: 41 - i * 7, gpitch: 0.1 + i * 0.12, glid: 0.03, ear: -0.4 }); this.lap += 7; this.go({ off: this.lap }); this.hit('gyaw', i ? 2 : -2); yield 0.42; this.go({ hlf: 16, hrf: 16, hlu: 12.5, hru: 12.5, lean: 0.24, slack: 0.2 }); yield 0.38; }
    this.go({ hpitch: -0.05, hyaw: -0.8, ly: 0, brow: 0.8, lid: 0.1, lean: 0.1, hlf: 13, hrf: 13, hlu: 12.6, hru: 12.6 }); yield 0.7; this.go({ gt: 0.4, gtx: this.q.snout[0], gty: this.q.snout[1], gtz: this.q.snout[2] + 2, glid: 0.5, ear: 0.2, jaw: 0.3 }); this.go({ gtx: this.q.head[0] + 6, gty: this.q.head[1] + 5, gtz: this.q.head[2] + 1, gt: 1 }); yield 0.6; this.go({ hroll: 0.25, lid: 0.95, gls: 1.1 }); this.go({ gtz: this.q.head[2] + 6 }); yield 0.45; this.go({ gt: 0 }); this.hearts(add(this.gi.head, [-4, 6, 9])); yield 0.5; // спасибо, говорит жираф
    this.rest(); this.go({ off: this.lap, brow: 0.7, lid: 0.4 }); yield 0.9; this.go({ hrf: 13, hrs: -1.5, hru: 21.5 }); yield 0.4; this.rest(); this.go({ off: this.lap }); yield 0.5; }
  *doze(): Play {
    yield* this.rows(4, 0.34); this.go({ lid: 0.6 }); yield* this.rows(3, 0.5); this.go({ lid: 0.96, hpitch: 0.36, lean: 0.14, gls: 1.1, brow: 0, hlu: 10.8, hru: 10.8, ear: 0 }); yield 1.0; this.go({ hpitch: 0.3 }); yield 0.7; this.go({ glx: 0.8, gly: -0.5, hpitch: 0.38 }); yield 0.7; this.go({ hpitch: 0.3, shiv: 1, ear: 1 }); yield 0.8; this.go({ shiv: 0, gt: 1, gtx: this.q.snout[0] + 1, gty: this.q.snout[1] + 2, gtz: this.q.snout[2] - 0.5, jaw: 0.3, gx: 30, gy: -26.5 }); yield 0.7; // щекочет нос
    this.go({ gtz: this.q.snout[2] + 1.4 }); yield 0.2; this.go({ gtz: this.q.snout[2] - 0.8 }); yield 0.2; this.set({ lid: 0 }); this.go({ hpitch: -0.2, lean: -0.1, brow: 1, gt: 0, jaw: 0, ear: -0.3 }); this.hit('rise', 26); this.go({ gx: 33.5, gy: -30, gyaw: 0.55, glx: -0.9, glid: 0.5, gly: 0.5 }); yield 0.8; this.go({ hyaw: -0.75, lx: -0.8, ly: 0.2, lid: 0.45, brow: -0.8, gls: 0.8 }); yield 1.0; // это не я
    this.rest(); this.go({ off: this.lap }); yield* this.rows(6, 0.15); yield 0.3; }
  *scared(): Play { this.go({ lid: 0 }); this.hit('rise', 30); yield 0.14; yield* this.ball(1.6); this.go({ glid: 0.05, glx: -0.2, gly: -0.1, ear: 0.4, gpitch: 0.12 }); yield 0.5; this.go({ brow: 1, lx: 0 }); yield 0.9; this.go({ lx: 0.7 }); yield 0.5; this.go({ lx: -0.6 }); yield 0.6; yield* this.unroll(); }
  private crumbs(p: V3) { for (let i = 0; i < 10; i++) { const a = this.rnd() * TAU; this.bits.push({ p: [...p], v: [Math.cos(a) * 9, Math.sin(a) * 5 + 3, 8 + this.rnd() * 9], t: 0, l: 0.55, r: 0.5, k: 1 }); } }
  private hearts(p: V3) { for (let i = 0; i < 3; i++) this.bits.push({ p: add(p, [(i - 1) * 3, 0, 0]), v: [(i - 1) * 2, 0, 9], t: -i * 0.22, l: 1.2, r: 1.5, k: 2 }); }
  private blast() { const m = this.gi.nose; for (let i = 0; i < 46; i++) { const a = (this.rnd() - 0.5) * 1.1, v = 34 + this.rnd() * 46; this.bits.push({ p: add(m, [this.rnd() * 2, 0, this.rnd() * 2 - 1]), v: [-Math.cos(a) * v, 14 + this.rnd() * 22, Math.sin(a) * v * 0.55 - 14], t: -this.rnd() * 0.12, l: 0.6 + this.rnd() * 0.6, r: 0.8 + this.rnd() * 1.4, k: i % 3 ? 0 : 3 }); } }
  always(dt: number): void { for (const b of this.bits) { b.t += dt; if (b.t < 0) continue; b.p = add(b.p, b.v, dt); const f = b.k === 1 ? 1 : 0.95; b.v = [b.v[0] * f, b.v[1] * f, b.k === 1 ? b.v[2] - 60 * dt : b.k === 2 ? b.v[2] * 0.98 : b.v[2] * f - 10 * dt]; } this.bits = this.bits.filter((b) => b.t < b.l); if (!('off' in this.s.to) || this.home) return; this.build(thin()); }
  calm(): boolean { // шарф живёт рядами: домой только на целом раппорте, тогда узор совпадает
    const k = Math.round(this.p.off / PER) * PER; if (this.bits.length) return false; if (Math.abs(k - this.lap) > 0.01) { this.lap = Math.ceil(this.lap / PER - 0.01) * PER; this.go({ off: this.lap }); return false; } if (Math.abs(this.p.off - k) + Math.abs(this.s.v.off) * 0.1 > 0.03) return false; this.set({ off: 0 }); this.lap = 0; const b = Math.round(this.p.broll / TAU) * TAU; void b; return true; }
  private build(r: Rig, g: Rig = r, s: Rig = r): void {
    const A = this.p, t = this.T, ball = A.curl > 0.5; this.q = pangolin(r, A, t, this.snowy); scarf(s, ball ? BASE.p(9.5, -1, 1.5) : this.q.cross, A.off, A.slack); this.gi = giraffe(g, A, t, A.off);
    const R = 4.6, c: V3 = [-13.5 + A.bx, 27.5, R]; yarnBall(s, c, R, A.broll); // нитка: клубок → хвост → спицы
    s.tag = 'нитка'; const e = ball ? BASE.p(9, 2, 1) : add(this.q.cross, [0, 0.4, 0.2]), a: V3 = add(c, [1.5, -1.5, R * 0.86]), m = BASE.p(17.6, 5.2, -4.5); s.skin++; for (let i = 0, p = a; i < 14; i++) { const u = (i + 1) / 14, q: V3 = [0, 1, 2].map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * m[k] + u * u * e[k]) as V3; s.cap(p, q, 0.36, 0.36, { T: T.yarn }); p = q; }
    s.tag = 'печенье'; if (this.plate) cookie(s, add(PLATE, [0, 0, 0.9])); else if (this.held === 1) cookie(s, [A.tx, A.ty, A.tz]); else if (this.held === 2) cookie(s, this.who === 1 ? [A.tx, A.ty, A.tz] : [A.gtx, A.gty, A.gtz], 0.9);
  }
  rigs(): Rig[] { const r = new Rig(), g = new Rig(), s = new Rig(); this.build(r, g, s); return [r, g, s]; }
  bodies(): Body[] { const r = thin(), g = thin(), s = thin(); this.build(r, g, s); return bodiesOf([r, g], INK, (t) => (/спица|глаз|шарф|нитка|печенье|язык/.test(t) ? null : t)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; const o: Record<string, V3> = { рукаЛ: s(this.q.handL), рукаП: s(this.q.handR), жираф: s(this.gi.head) }; if (this.p.curl < 0.02) o.нос = s(this.q.snout); return o; }
  over(px: Px): void {
    for (const b of this.bits) { if (b.t < 0) continue; const c = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), u = b.t / b.l, k = S * c[3]; if (b.k === 2) { heart(px, c[0], c[1], Math.round(b.r * k * 0.5 * Math.min(1, u * 5)), u); continue; } const R = Math.max(0.8, b.r * k * (b.k === 3 ? 0.8 + u * 1.6 : 1 - u * 0.6)); for (let y = Math.max(0, Math.floor(c[1] - R)); y <= Math.min(H - 1, c[1] + R); y++) for (let x = Math.max(0, Math.floor(c[0] - R)); x <= Math.min(W - 1, c[0] + R); x++) { const a = (x + 0.5 - c[0]) / R, d = (y + 0.5 - c[1]) / R; if (a * a + d * d > 1 || (b.k === 3 && bay(x, y) < u * 1.2)) continue; dot(px, x, y, c[2] - 6, b.k === 1 ? (a + d < 0 ? [255, 214, 140] : [190, 104, 48]) : a + d > 0.5 ? [180, 188, 248] : [255, 255, 255]); } }
  }
}
const dot = (px: Px, x: number, y: number, z: number, c: RGB, sl = 14) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && z < px.z[y * W + x] + sl) px.set(x, y, c); };
function heart(px: Px, X: number, Y: number, r: number, u: number): void { if (r < 1) return; for (let y = -r * 2; y <= r * 2; y++) for (let x = -r * 2; x <= r * 2; x++) { const a = x / (r * 1.25), b = -y / (r * 1.25), v = (a * a + b * b - 1) ** 3 - a * a * b * b * b; if (v > 0 || (u > 0.7 && bay(x + 64, y + 64) < (u - 0.7) * 3.3)) continue; dot(px, X + x, Y + y, 0, a < -0.3 && b > 0.35 ? [255, 236, 220] : a + b < -0.6 ? [152, 28, 84] : [255, 72, 92]); } }
void mix; void sat;
const joined: [string, string][] = [['ногаЛ', 'тело'], ['ногаП', 'тело'], ['рукаЛ', 'тело'], ['рукаП', 'тело'], ['голова', 'тело'], ['хвост', 'тело'], ['шея', 'жираф'], ['ногаЛ', 'ногаП']];
export default { title: 'Клубок', create: (seed: number) => new Klubok(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Klubok, px, m, q) } satisfies Painting;
