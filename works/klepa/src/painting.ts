// «Клёпа»: сорока свила гнездо на голове бронзового генерала и тащит всё, что блестит. Чего хочет: ещё одну блестяшку, последнюю.
import { tint } from '../engine/palette';
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { add, bay, F3, frame, norm, S, sub, TAU, type RGB, type V3 } from './kit';
import { magpie, type Out, type Pose } from './magpie';
import { coin, spoon, sun, watch } from './nest';
import { live, props, ROUND, spot, SUNP } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show } from './show';
import { INK, T } from './skin';
import { statue, type SPose } from './statue';
const SHADE: RGB = [0.5, 0.42, 0.72], SET: Set = { spot, rig: props, ink: INK, shade: SHADE, live }, O: V3 = [1, 0, 49], FEET: [V3, V3] = [[-1.2, 3.6, 41.2], [4.2, -0.6, 41]];
type K = Pose | SPose | 'sw' | 'ring' | 'srx' | 'srot' | 'ux' | 'uy' | 'uz';
type D = readonly [number, number, number];
const DEF: Record<K, D> = {
  bx: [0, 9, 0.7], by: [0, 9, 0.7], bz: [0, 12, 0.6], yaw: [0.86, 8, 0.8], bow: [0, 10, 0.7], sway: [0, 9, 0.6], hf: [0, 12, 0.7], hu: [0, 12, 0.7], hyaw: [0.3, 14, 0.8], hpitch: [0.05, 13, 0.75], hroll: [0, 12, 0.7], beak: [0, 18, 0.8], lx: [0.2, 26, 0.9], ly: [0, 26, 0.9], lid: [0.3, 24, 0.95], low: [0.1, 20, 0.9], brow: [0.3, 13, 0.8],
  nf: [5.6, 12, 0.75], ns: [6.2, 12, 0.75], nu: [-1.4, 12, 0.75], nr: [0, 11, 0.85], ff: [5.6, 12, 0.75], fs: [-6.2, 12, 0.75], fu: [-1.4, 12, 0.75], fr: [0, 11, 0.85], tail: [0.12, 9, 0.5], fan: [0.15, 9, 0.7], puff: [0, 10, 0.6], fl: [0, 10, 1],
  slx: [0, 20, 0.9], sly: [0.1, 20, 0.9], slid: [0.36, 18, 0.95], sb: [0, 10, 0.7], mus: [0, 9, 0.45], sroll: [0, 6, 0.6], bt: [0, 16, 1], btx: [0, 20, 1], bty: [0, 20, 1], btz: [0, 20, 1], sjaw: [0, 12, 0.8], sw: [0, 4, 0.12], ring: [0, 12, 1], srx: [0, 9, 0.5], srot: [0, 6, 0.4], ux: [24.5, 11, 0.75], uy: [-16, 11, 0.8], uz: [58.5, 11, 0.7],
};
interface Bit { p: V3; v: V3; t: number; l: number; r: number; k: 0 | 1 | 2 | 3 | 4 } // 0 перо, 1 искра, 2 нота, 3 звон, 4 пыль
class Klepa extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'моё'; q!: Out; bits: Bit[] = []; inBeak: 0 | 1 | 2 | 3 = 0; inWing = 0; behind = 0; fly: { p: V3; v: V3; a: number } | null = null; sb!: V3; wt!: V3;
  constructor(seed: number) { super(seed, DEF, ROUND); this.build(thin()); }
  start(a: string) { this.bits = []; this.inBeak = 0; this.inWing = this.behind = 0; this.fly = null; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  acts: Record<string, [number, () => Play]> = { 'монета': [2, () => this.bite()], 'поймали': [2.6, () => this.caught()], 'бровь': [2.6, () => this.brow()], 'солнце': [2.8, () => this.steal()], 'будильник': [2.2, () => this.alarm()], 'моё': [0.7, () => this.mine()] };
  private *blink(): Play { const l = this.s.to.lid; this.go({ lid: 0.97 }); yield 0.1; this.go({ lid: l }); }
  private *stat(): Play { const l = this.s.to.slid; this.go({ slid: 0.98 }); yield 0.2; this.go({ slid: l }); }
  *bite(): Play {
    this.go({ hpitch: 0.75, hyaw: 0.05, lid: 0.45, ly: -0.6, hf: 1 }); yield 0.45; this.go({ nf: 11, ns: 5.5, nu: -5, nr: 0.9 }); yield 0.45; this.inWing = 1; this.spark(this.q.near, 4); this.go({ nf: 15.5, ns: 8.6, nu: 3.2, nr: 1, hpitch: 0.0, hyaw: 0.15, hf: 0, ly: 0, lx: 0.3 }); yield 0.6; // к моноклю
    this.go({ lid: 0.55, low: 0.35, hroll: 0.14 }); yield 0.8; yield* this.blink(); this.go({ nf: 17.6, ns: 1.6, nu: 5.0, beak: 0.8, hroll: 0 }); yield 0.45; this.go({ beak: 0.15, lid: 0.95 }); this.hit('hpitch', 4); this.spark(this.q.beak, 5); yield 0.3; this.go({ lid: 0.02, brow: 1 }); yield 0.4; // настоящая
    this.go({ lid: 0.4, brow: 0.5, puff: 0.8, low: 0.4, nf: 12, ns: 6.5, nu: 3 }); yield 0.5; this.go({ nu: 7, nf: 12 }); this.hit('nu', 60); yield 0.1; this.inWing = 0; this.fly = { p: [...this.q.near], v: [-5, 3, 38], a: 0 }; this.go({ nr: 0.3, hpitch: -0.5, ly: 0.5, slx: 0.3, sly: 0.9, slid: 0.2 }); yield 0.75; this.go({ hpitch: 0.35, ly: -0.5, slx: -0.2 }); yield 0.45; this.rest(); this.go({ sly: 0.95, slid: 0.5 }); yield 0.6; yield* this.stat(); this.rest(); yield 0.5; }
  *caught(): Play {
    this.go({ yaw: 2.5, hyaw: -0.1, bow: 0.95, bz: -0.5, hpitch: 0.7, tail: 0.75, lid: 0.3, fan: 0.4 }); yield 0.7; for (let i = 0; i < 4; i++) { this.go({ hpitch: 0.95, hyaw: i % 2 ? 0.25 : -0.25, tail: 0.6 + (i % 2) * 0.3 }); this.spark(add(this.q.beak, [0, 2, 1]), 2); yield 0.2; } // роется
    this.inBeak = 2; this.go({ hpitch: 0.1, bow: 0.3, hyaw: -0.6, slx: 0, sly: 0.95 }); yield 0.55; this.go({ hyaw: -1.05, lx: -0.5, ly: 0, lid: 0.02, brow: 1.3, tail: 0.2, fan: 0.1 }); this.hit('bz', 14); yield 1.0; // нас заметили
    yield* this.blink(); this.go({ lx: 0.7 }); yield 0.35; this.go({ lx: -0.4 }); yield 0.4; this.go({ yaw: 0.98, bow: 0, bz: 0, hyaw: 0.45, hpitch: 0, lx: 0, lid: 0.1 }); yield 0.35; this.inBeak = 0; this.behind = 1; this.go({ fr: 0, nf: 2, ns: 6, nu: -1.5 }); yield 0.5; // ложка за спиной
    this.go({ hpitch: -0.4, hyaw: -0.35, lid: 0.55, ly: 0.7, lx: -0.6, beak: 0.25, brow: 0.8 }); for (let i = 0; i < 4; i++) { this.note(this.q.beak); this.go({ hroll: i % 2 ? 0.14 : -0.14 }); yield 0.36; } this.go({ beak: 0, hroll: 0, lx: 0.9, ly: 0 }); yield 0.4; // свистит
    this.go({ slid: 0.05, slx: 0, sly: 0.0 }); yield 0.35; this.go({ sly: 0.95, slid: 0.55, sb: 0.8 }); this.go({ lx: 0, lid: 0.4, hyaw: 0.4, hpitch: 0.05 }); yield 0.9; this.behind = 0; this.spark(add(this.q.B.o, [-6, 2, -3]), 3); this.rest(); yield 0.7; }
  *brow(): Play {
    this.go({ hpitch: 0.7, lid: 0.4, ly: -0.7, lx: -0.2, hyaw: 0.45 }); yield 0.6; this.go({ yaw: 1.5, bow: 1.25, by: 6.5, bx: -5, bz: -2.2, hyaw: 0.1, hpitch: 1.0, hf: 1.5, tail: 0.9, fan: 0.7, slx: 0.4, sly: 0.95, slid: 0.2 }); yield 0.8; this.go({ beak: 0.7, hpitch: 1.2 }); yield 0.35;
    const b = this.sb; this.set({ btx: b[0], bty: b[1], btz: b[2] }); this.pull = 1; this.go({ beak: 0.15, bt: 1 }); yield 0.25; this.go({ slid: 0, sb: 0.4 }); // схватила бровь
    for (let i = 0; i < 3; i++) { this.go({ bz: 0.4 + i * 1.3, bow: 0.95 - i * 0.2, by: 5 - i * 1.6, nr: 0.9, nf: 6, ns: 11, nu: 3, fr: 0.9, ff: 6, fs: -11, fu: 3, fl: 1, sroll: i % 2 ? 0.02 : -0.03, mus: 0.6, lid: 0.95 }); this.hit('bz', 10); yield 0.42; }
    this.go({ bz: 4.5, bow: 0.1, by: 0 }); yield 0.35; this.pull = 0; this.s.v.bt = -9; this.go({ bt: 0, fl: 0, mus: 0 }); this.hit('sb', 9); this.hit('mus', 16); this.hit('sroll', 0.6); this.dust(b); this.go({ bow: -0.25, bz: -0.6, bx: 1, by: -1, beak: 0.9, lid: 0.02, brow: 1.4, hpitch: -0.4, nr: 1, nu: 8, fr: 1, fu: 8, tail: -0.35, puff: 1 }); this.feathers(8); yield 0.45; // дзынь!
    this.go({ slid: 0.6, sb: -0.9, sly: 0.9, slx: 0 }); yield 0.7; this.rest('bow', 'bx', 'by', 'bz', 'nr', 'nf', 'ns', 'nu', 'fr', 'ff', 'fs', 'fu', 'tail', 'puff', 'beak', 'hf'); this.go({ hpitch: 0.5, lid: 0.15, yaw: 0.98, ly: -0.6, hyaw: 0.3 }); yield 0.6; yield* this.blink(); this.go({ hpitch: 0, ly: 0, lx: -0.1, lid: 0.45 }); yield 0.6; this.rest(); yield 0.6; }
  pull = 0;
  *steal(): Play {
    this.go({ yaw: 0.55, hyaw: 0, hpitch: -0.12, lx: 0.4, ly: 0.2, lid: 0.02, brow: 1.2 }); this.spark(add(SUNP, [-6, 4, 4]), 4); yield 0.8; this.go({ lx: 0, hyaw: 0.85, lid: 0.4 }); yield 0.5; this.go({ hyaw: 0, lid: 0.15 }); yield 0.35; // никто не видит?
    this.go({ bx: 0.5, by: -4, bow: 0.2, hf: 2.4, hu: 1, beak: 0.9, tail: 0.5, yaw: 0.05, nr: 0.7, nf: 4, ns: 10, nu: 4, fl: 0.4 }); yield 0.75; this.go({ beak: 0.2 }); this.inBeak = 3; this.hit('bx', -10); yield 0.25; // цап
    for (let i = 0; i < 3; i++) { this.go({ bx: -0.5 - i * 1.5, srot: i % 2 ? 0.16 : -0.16 }); this.hit('bz', 5); yield 0.18; } this.spark(add(SUNP, [0, 2, 0]), 7); this.go({ fl: 0, slid: 0, sly: 0.9, slx: -0.7, sb: 0.8, yaw: 0.3, hyaw: 0, hf: 0 }); yield 0.6;
    this.inBeak = 0; this.go({ beak: 0, ux: 7.5, uy: -11, uz: 60.5, srot: 0.4, bx: 0, by: 2, bow: 0, yaw: 0.98, hyaw: 0.4, hpitch: 0, hf: 0, hu: 0, nr: 0.75, nf: 11, ns: 1.2, nu: -2, fr: 0.75, ff: 11, fs: -1.2, fu: -2, tail: 0 }); yield 0.9; // за спину: получился нимб
    this.go({ hpitch: 0.02, hyaw: 0.12, lx: 0.1, ly: 0.95, lid: 0.34, low: 0.35, brow: -1.2, hroll: 0.2, srot: 0.8 }); this.spark([7.5, -4, 72], 4); yield 1.3; this.go({ hpitch: 0, ly: 0, lx: 0, lid: 0.3 }); yield 0.45; this.go({ hpitch: 0.02, ly: 0.95, lid: 0.34 }); yield 0.6; // святая
    this.go({ slx: 0, sly: 0, sb: 0.4 }); yield 0.5; this.go({ sb: -1, slid: 0.42, sly: 0.95, sjaw: 0.6 }); yield 0.5; this.go({ sjaw: 0 }); // генерал: верни
    this.go({ hpitch: 0.45, hroll: 0, lid: 0.2, low: 0.1, ly: -0.8, lx: -0.2, brow: -0.6 }); yield 0.8; this.go({ hpitch: 0.1, lid: 0.7, lx: 0.8, ly: 0.3, nr: 0, nf: 5.6, ns: 6.2, nu: -1.4, fr: 0, ff: 5.6, fs: -6.2, fu: -1.4 }); yield 0.5; // ну и пожалуйста
    this.go({ yaw: 0.3, hyaw: 0, hpitch: -0.05, bx: 0.5, by: -2, beak: 0.7, lid: 0.4 }); yield 0.4; this.inBeak = 3; this.go({ beak: 0.2 }); yield 0.4; this.go({ yaw: 0.05, by: -4, bow: 0.2, hf: 2.4, hu: 1, hpitch: -0.12 }); yield 0.65; this.inBeak = 0; this.set({ srot: 0.5 }); this.rest('ux', 'uy', 'uz', 'srot'); this.go({ beak: 0.6 }); this.spark(add(SUNP, [0, 3, 6]), 6); yield 0.4; this.rest(); this.go({ slid: 0.6 }); yield 0.7; this.go({ lx: 0.9, ly: 0.2, lid: 0.45 }); yield 0.8; this.rest(); yield 0.5; }
  *alarm(): Play {
    this.go({ ring: 1, sw: 0.3 }); this.hit('sw', 2); for (let i = 0; i < 3; i++) { this.ding(); yield 0.13; } this.hit('bz', 26); this.go({ lid: 0, brow: 1.4, hpitch: 0.6, ly: -0.8, lx: -0.7, hyaw: 0.8, puff: 0.6, nr: 0.6, ns: 9, fr: 0.6, fs: -9, slid: 0, slx: -0.4 }); for (let i = 0; i < 5; i++) { this.ding(); yield 0.13; }
    this.go({ yaw: 1.75, bx: -6, by: 7, bz: 0, bow: -0.1, hyaw: 0, hpitch: 0.5, nr: 0, ns: 6.2, fr: 0, fs: -6.2 }); for (let i = 0; i < 4; i++) { this.ding(); yield 0.14; } this.sit = 1; this.go({ bz: -7.2, by: 8.5, puff: 1, tail: 0.6, hpitch: 0, lx: 0, ly: 0.1, lid: 0.05, sb: 0.7 }); for (let i = 0; i < 6; i++) { if (i < 2) this.ding(); yield 0.15; } // села сверху
    this.shake = 1; this.go({ lid: 0.3, hpitch: -0.2, lx: 0.8, ly: 0.5, hyaw: -0.3, beak: 0.2 }); for (let i = 0; i < 4; i++) { this.note(this.q.beak); yield 0.36; } this.go({ ring: 0 }); this.shake = 0; yield 0.5; this.go({ lx: 0, ly: 0, beak: 0, lid: 0.55, hyaw: 0, slid: 0.6, slx: 0, sly: 0.9 }); yield 0.7; this.sit = 0; this.go({ bz: 1 }); yield 0.3; this.rest(); this.hit('sw', 1); yield 0.8; }
  sit = 0; shake = 0;
  *mine(): Play { this.go({ hyaw: 0.55, yaw: 1.05, lid: 0.02, brow: 1.4, lx: 0, ly: 0 }); this.hit('bz', 18); yield 0.3; this.go({ bz: -4.6, by: 2.5, bow: 0.25, nr: 1, nf: 5, ns: 13, nu: -2, fr: 1, ff: 5, fs: -13, fu: -2, fan: 1, tail: 0.5, puff: 1, lid: 0.48, brow: -1.2, hpitch: 0.1, hf: 2 }); yield 0.4; for (let i = 0; i < 4; i++) { this.go({ beak: 0.9, hf: 3.2 }); yield 0.16; this.go({ beak: 0.1, hf: 1.8 }); yield 0.15; } yield 0.6; this.go({ slid: 0.7, sly: 0.9 }); this.go({ lid: 0.6 }); yield 0.7; this.rest(); yield 0.6; }
  private add1(p: V3, v: V3, l: number, r: number, k: Bit['k'], t = 0) { this.bits.push({ p, v, t, l, r, k }); }
  private spark(p: V3, n: number) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.add1(add(p, [Math.cos(a) * 2, 1, Math.sin(a) * 2]), [Math.cos(a) * 5, 0, Math.sin(a) * 5], 0.5 + this.rnd() * 0.3, 1 + this.rnd() * 0.8, 1, -this.rnd() * 0.25); } }
  private note(p: V3) { this.add1(add(p, [1, 0, 1]), [7 + this.rnd() * 4, 0, 7], 1.1, 1.5, 2); }
  private ding() { const a = this.rnd() * TAU; this.add1(add(this.wt, [Math.cos(a) * 3.6, 1, Math.sin(a) * 3.6]), [Math.cos(a) * 16, 0, Math.sin(a) * 16], 0.28, 1.4, 3); }
  private dust(p: V3) { for (let i = 0; i < 12; i++) { const a = this.rnd() * TAU; this.add1([...p], [Math.cos(a) * 14, 6, Math.sin(a) * 10 + 4], 0.5 + this.rnd() * 0.3, 1.1, 4); } }
  private feathers(n: number) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.add1(add(this.q.B.o, [Math.cos(a) * 9, 3, 2 + Math.sin(a) * 4]), [Math.cos(a) * 30, 4, 14 + this.rnd() * 16], 1.5 + this.rnd() * 0.6, 1.8 + this.rnd(), 0, -this.rnd() * 0.1); } }
  always(dt: number): void {
    for (const b of this.bits) { b.t += dt; if (b.t < 0) continue; b.p = add(b.p, b.v, dt); if (b.k === 0) b.v = [b.v[0] * 0.94 + Math.sin(b.t * 7 + b.r * 9) * 0.9, b.v[1], Math.max(-9, b.v[2] - 32 * dt)]; else if (b.k === 4) b.v = [b.v[0] * 0.9, b.v[1], b.v[2] - 26 * dt]; else if (b.k === 1) b.v = [b.v[0] * 0.92, 0, b.v[2] * 0.92]; } this.bits = this.bits.filter((b) => b.t < b.l);
    if (this.fly) { this.fly.v[2] -= 60 * dt; this.fly.p = add(this.fly.p, this.fly.v, dt); this.fly.a += dt * 14; if (this.fly.p[2] < 41 && this.fly.v[2] < 0) { this.spark(this.fly.p, 6); this.fly = null; } }
    this.build(thin()); if (this.inBeak === 3) { const c = add(this.q.nip, this.q.bdir.v(6.6, 0, 0.4)); this.go({ ux: c[0], uy: c[1], uz: c[2] }); } if (this.pull) this.set({ btx: this.q.nip[0], bty: this.q.nip[1], btz: this.q.nip[2] }); }
  calm(): boolean { return !this.bits.length && !this.fly; }
  private build(r: Rig, s: Rig = r, g: Rig = r): void {
    const A = this.shake ? { ...this.p, bx: this.p.bx + 0.3 * Math.sin(this.n * 2.1), hu: this.p.hu + 0.25 * Math.sin(this.n * 1.9) } : this.p, t = this.T, near = this.p.by > 3.5 ? 1 : 0, f: [V3, V3] = [FEET[0], FEET[1]].map((q, i): V3 => add(q, [this.p.bx * (near ? 0.9 : 0.4), this.p.by * 0.75, near && this.sit ? -1 : 0])) as [V3, V3]; void near; this.q = magpie(r, O, f, A, t); this.sb = statue(s, A, t).brow; if (!this.sit) this.wt = watch(g, A.sw, A.ring, t);
    g.tag = 'добыча'; if (this.inWing) coin(g, frame(this.q.near, norm(add(sub(this.q.head, this.q.near), [0, 9, 0])), [0, 0, 1]), 2.2); if (this.fly) { const a = this.fly.a; coin(g, frame(this.fly.p, [Math.cos(a), Math.sin(a), 0.2], [0, 0, 1]), 2.2); }
    const H0 = this.q.bdir; if (this.inBeak === 2) spoon(g, new F3(add(this.q.nip, H0.s, -7), H0.f, H0.u, mulN(H0.s, -1))); if (this.behind) spoon(g, F3.yaw(1.3, this.q.B.p(-7.5, 1, 9.5)).roll(-0.35));
    sun(g, [A.ux, A.uy, A.uz], A.srot, 7.2 + 1.6 * Math.max(0, 1 - Math.abs(A.ux - 7.5) / 6)); }
  rigs(): Rig[] { const r = new Rig(), s = new Rig(), g = new Rig(); this.build(r, s, g); return [r, s, g]; }
  bodies(): Body[] { const r = thin(), s = thin(), g = thin(); this.build(r, s, g); return bodiesOf([r, s], INK, (t) => (/добыча|бюст|монокль|часы|солнце|нога/.test(t) ? null : t)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; return { голова: s(this.q.head), клюв: s(this.q.beak), крылоБ: s(this.q.near), крылоД: s(this.q.far) }; }
  over(px: Px): void {
    for (const b of this.bits) { if (b.t < 0) continue; const c = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), u = b.t / b.l, k = S * c[3], X = Math.round(c[0]), Y = Math.round(c[1]), z = c[2] - 8;
      if (b.k === 1) { const R = Math.round(b.r * k * Math.sin(Math.PI * Math.min(1, u * 1.05))); for (let i = -R; i <= R; i++) { dot(px, X + i, Y, z, [255, 250, 200], 60); dot(px, X, Y + i, z, [255, 250, 200], 60); if (Math.abs(i) < R * 0.4) { dot(px, X + i, Y + i, z, [255, 255, 255], 60); dot(px, X + i, Y - i, z, [255, 255, 255], 60); } } }
      else if (b.k === 2) { if (u > 0.75 && this.n & 1) continue; const w = Math.round(3 * Math.sin(u * 9)); for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if (x * x / 9 + y * y / 4.4 <= 1) dot(px, X + w + x, Y + y, z, INK, 60); for (let i = 0; i < 12; i++) { dot(px, X + w + 3, Y - i, z, INK, 60); dot(px, X + w + 2, Y - i, z, INK, 60); } for (let i = 0; i < 5; i++) { dot(px, X + w + 3 + i, Y - 11 + i, z, INK, 60); dot(px, X + w + 3 + i, Y - 10 + i, z, INK, 60); } }
      else if (b.k === 3) { const d = norm(b.v), L = 8; for (let i = 0; i < L; i++) for (let j = 0; j < 2; j++) dot(px, X + d[0] * i + j, Y - d[2] * i, z, tint('золото4'), 60); }
      else if (b.k === 0) { const a = Math.sin(b.t * 6 + b.r * 5) * 0.9, L = b.r * k * 0.95; for (let i = -L; i <= L; i++) { const w = 2.6 * Math.sqrt(1 - (i / L) ** 2); for (let j = -w; j <= w; j++) dot(px, X + Math.cos(a) * i - Math.sin(a) * j, Y + Math.sin(a) * i + Math.cos(a) * j, z, Math.abs(j) < 0.6 ? T.blu[3] : i > 0 ? T.grn[2] : T.vio[2], 60); } }
      else { const R = b.r * k * (0.6 + u); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R && bay(X + Math.floor(x), Y + Math.floor(y)) > u) dot(px, X + x, Y + y, z, x + y < 0 ? T.pat[5] : T.pat[4], 60); } } }
}
const mulN = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (px: Px, x: number, y: number, z: number, c: RGB, sl = 14) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && z < px.z[y * W + x] + sl) px.set(x, y, c); };
const joined: [string, string][] = [['голова', 'тело'], ['крылоБ', 'тело'], ['крылоД', 'тело'], ['хвост', 'тело']];
export default { title: 'Клёпа', create: (seed: number) => new Klepa(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Klepa, px, m, q) } satisfies Painting;
