// «Плюх»: калан обедает на собственном пузе. Чего хочет: спокойно поесть. Все остальные хотят того же.
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { grouper, sardines, seahorse, type FPose } from './fish';
import { add, F3, frame, norm, S, sub, TAU, type RGB, type V3 } from './kit';
import { otter, type Out, type Pose } from './otter';
import { FO, line, live, ROUND, SE, spot, wet } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show } from './show';
import { INK, M, T, WL } from './skin';
import { clam, cloth, crab, duck, fork, knife, plate, stone, type CPose, type Crab } from './table';
const SHADE: RGB = [0.5, 0.5, 0.78], SET: Set = { spot, ink: INK, shade: SHADE, live };
type K = Pose | CPose | FPose | 'co' | 'pz';
type D = readonly [number, number, number];
const N0 = { nf: 8, ns: 8.8, nu: 8.2 }, F0 = { ff: 2.5, fs: -8.6, fu: 9.4 };
const DEF: Record<K, D> = {
  bx: [0, 6, 0.7], bz: [0, 7, 0.4], roll: [0, 5, 0.95], tip: [0, 7, 0.5], hf: [0, 11, 0.7], hu: [1.4, 11, 0.65], hy: [0.95, 12, 0.8], hp: [0.16, 12, 0.75], hr: [0, 11, 0.7], lx: [-0.35, 26, 0.9], ly: [-0.3, 26, 0.9], lid: [0.16, 24, 0.95], low: [0.05, 20, 0.9], brow: [-0.15, 13, 0.8], jaw: [0.16, 16, 0.8], grin: [1.0, 12, 0.8], puff: [0, 10, 0.6],
  nf: [N0.nf, 13, 0.75], ns: [N0.ns, 13, 0.75], nu: [N0.nu, 13, 0.75], ff: [F0.ff, 13, 0.75], fs: [F0.fs, 13, 0.75], fu: [F0.fu, 13, 0.75], toe: [0, 10, 0.5], tail: [0, 7, 0.5], kelp: [0, 5, 1],
  cf: [-9, 9, 0.8], cz: [0, 13, 0.5], cr: [0, 10, 0.5], clx: [-0.4, 24, 0.9], cly: [0.3, 24, 0.9], clid: [0.2, 22, 0.95], cbrow: [0.3, 12, 0.8], crun: [0, 14, 1], tu: [0, 12, 0.6], tx: [0, 12, 0.7], clu: [0, 12, 0.7], dome: [0, 12, 0.7], over: [0, 9, 0.9],
  gx: [0, 5, 0.8], gz: [0, 6, 0.8], gm: [0.1, 12, 0.7], gb: [0, 12, 0.45], glx: [0.3, 20, 0.9], gly: [0.8, 20, 0.9], glid: [0.22, 20, 0.95], gt: [0, 8, 0.7], sx: [0, 7, 0.8], sz: [0, 8, 0.7], sm: [0.2, 14, 0.8], sin: [0, 8, 0.95], sly: [0, 14, 0.8], co: [0, 14, 0.7], pz: [0, 10, 1],
};
interface Bit { p: V3; v: V3; t: number; l: number; r: number; k: 0 | 1 | 2 | 3 | 4 } // 0 капля, 1 пузырь, 2 крошка, 3 удар, 4 пот
class Pluh extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'щекотно'; q!: Out; cq!: Crab; gm!: V3; sq: V3[] = []; bits: Bit[] = []; cut = 1; hold: 0 | 1 | 2 | 3 = 0; cl: 0 | 1 | 2 | 3 = 0; pearl: { p: V3; v: V3 } | null = null; stack = 0; eyes = 0; drop: { p: V3; v: V3; a: number } | null = null; snore = 0; gulp = 0; hat = 0;
  constructor(seed: number) { super(seed, DEF, ROUND); this.build(thin()); }
  start(a: string) { this.bits = []; this.cut = 1; this.hold = this.cl = 0; this.pearl = this.drop = null; this.stack = this.eyes = this.snore = this.gulp = this.hat = 0; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  acts: Record<string, [number, () => Play]> = { 'камень': [2.8, () => this.stoneAct()], 'официант': [2.6, () => this.waiter()], 'переворот': [2.8, () => this.rollAct()], 'очередь': [2.6, () => this.queue()], 'водоросль': [2.2, () => this.nap()], 'щекотно': [0.7, () => this.tickle()] };
  private *blink(): Play { const l = this.s.to.lid; this.go({ lid: 0.97 }); yield 0.1; this.go({ lid: l }); }
  private *stow(): Play { this.go({ nf: 9, ns: 10.4, nu: 1.6, ff: 9, fs: -10.4, fu: 1.6, ly: -0.7, lx: 0.2 }); yield 0.4; this.cut = 0; this.go(N0); this.go(F0); }
  private *unstow(): Play { this.go({ nf: 9, ns: 10.4, nu: 1.6, ff: 9, fs: -10.4, fu: 1.6 }); yield 0.35; this.hold = 0; this.cut = 1; this.go(N0); this.go(F0); yield 0.3; }
  *stoneAct(): Play {
    yield* this.stow(); yield 0.25; this.go({ nf: 9.5, ns: 10.6, nu: 1.4, hy: 1.35, hp: 0.4, lx: -0.2, ly: -0.8, brow: -0.2, hr: 0.12 }); yield 0.35; for (let i = 0; i < 4; i++) { this.go({ nu: 1 + (i & 1) * 1.4, ns: 10.2 + (i & 1) * 0.8 }); this.hit('hu', 2); yield 0.13; } // роется в кармане
    this.hold = 1; this.go({ nf: 9, ns: 9, nu: 12.5, hp: 0.05, ly: 0, lx: -0.4, lid: 0 }); yield 0.75; this.go({ lid: 0.5, brow: -0.5, clx: 0.8 }); yield 0.6; // уточка. не то
    this.go({ nf: 9.5, ns: 10.6, nu: 1.4, hp: 0.35, ly: -0.8 }); yield 0.4; this.hold = 2; this.go({ nf: 5, ns: 6.5, nu: 15, hp: 0, ly: 0.1, lid: 0.06, grin: 1, jaw: 0.35, brow: 0.9 }); this.spark(this.q.near.o, 4); yield 0.7; // камень!
    this.go({ ff: 3, fs: -2, fu: 10.2, hp: 0.28, ly: -0.6, jaw: 0, hy: 0.7 }); yield 0.45; this.cl = 1; this.go({ ff: 8, fs: -2.6, fu: 8.8, nf: 8, ns: 4.4, nu: 21 }); yield 0.4; this.go({ brow: -0.9, lid: 0.3, grin: 0.2, clx: 0.9, cly: 0.5, clid: 0 });
    for (let i = 0; i < 7; i++) { this.go({ nu: 17.4, nf: 8.2, ns: 3.4 }); yield 0.1; this.knock(); this.hit('hu', -5); this.hit('cz', 6); this.hit('co', 1.2); this.go({ nu: 21, ns: 4.4 }); yield 0.13; } // стук-стук
    this.go({ nf: 9, ns: 8, nu: 10, lid: 0.1, brow: 0.6, hp: 0.34, hy: 0.55 }); yield 0.35; this.eyes = 1; this.go({ co: 0.75, jaw: 0.3, grin: 1 }); yield 0.7; this.go({ co: 1, hp: 0.4, hu: -0.8, hf: -1.4 }); yield 0.55; // открылась. смотрит
    this.go({ co: 0.18 }); this.cl = 2; this.eyes = 0; this.pearl = { p: add(this.q.far.o, [0, 2, 3]), v: [-9, 9, 22] }; this.go({ lid: 0, brow: 1.4, jaw: 1, grin: 0, hp: -0.1, hf: 1.5, hu: 2, hy: 1.1, nf: 8, ns: 12, nu: 14, ff: 8, fs: -11, fu: 14 }); this.hit('hu', 24); this.hit('bz', -8); yield 0.35; // тяп за нос
    for (let i = 0; i < 6; i++) { this.go({ hy: i & 1 ? 1.5 : 0.7, hr: i & 1 ? 0.25 : -0.25, nu: 12 + (i & 1) * 3, fu: 15 - (i & 1) * 3 }); yield 0.13; } this.go({ hy: 1, hr: 0, lid: 0.95, nf: 9, ns: 8, nu: 12 }); yield 0.4; this.cl = 3; this.go({ nf: 8, ns: 7, nu: 9.5, lid: 0.15, jaw: 0, brow: -0.6, ly: -0.6, hp: 0.3 }); this.spark(this.q.nose, 5); yield 0.6; // отцепил
    this.go({ nf: 3, ns: 3, nu: 10.4 }); yield 0.4; this.cl = 0; this.hold = 0; this.go({ co: 0, nf: 8, ns: 8, nu: 9, lid: 0.55 }); yield 0.4; yield* this.unstow(); this.rest(); yield 0.6; }
  *waiter(): Play {
    this.go({ cf: -4, crun: 1, clx: 0.8, cly: 0.1, lx: -0.5, ly: -0.2 }); yield 0.6; this.go({ crun: 0, tu: 2.5, hp: 0.1, lid: 0 }); yield 0.5; this.go({ dome: 1, cr: -0.1, clid: 0.5, clu: 3 }); yield 0.6; this.go({ hp: 0.26, hf: -2, jaw: 0.3 }); yield 0.7; // открыл: долька лимона
    this.go({ jaw: 0, lid: 0.55, brow: -0.7, grin: -0.2, hr: 0.12 }); yield 0.7; yield* this.blink(); this.go({ lx: -0.75, ly: -0.1, lid: 0.35, grin: 1, brow: 0.1, hr: -0.1, hp: 0.2 }); yield 0.7; this.go({ jaw: 0.4, clid: 0, clx: 0.9, cly: 0.2, cbrow: -1.2 }); this.hit('cz', 12); yield 0.45; // смотрит на самого краба
    for (let i = 0; i < 4; i++) { this.sweat(); this.go({ cr: i & 1 ? 0.06 : -0.06, clx: i & 1 ? 0.9 : -0.6 }); yield 0.2; } this.go({ nf: -1, ns: 7, nu: 15, hf: -3.2, hp: 0.2 }); yield 0.45; // вилка уже близко
    this.go({ cf: -10, crun: 1, dome: 1.3, cr: 0 }); yield 0.3; this.go({ over: 1, dome: 0, crun: 0, tu: -3.6, tx: -3.4, clu: -1 }); yield 0.55; this.go({ cz: -2.6 }); this.hit('bz', -2); yield 0.4; // спрятался под колпак
    this.go({ lid: 0.05, brow: 0.8, hr: 0.2, nf: -3, ns: 6, nu: 17 }); yield 0.55; for (let i = 0; i < 3; i++) { this.go({ nu: 15.4 }); yield 0.1; this.ring(); this.hit('cr', 1); this.go({ nu: 17.4 }); yield 0.16; } // дзынь-дзынь
    yield 0.35; this.stack = 0; this.gift = 1; this.go({ over: 0, dome: 1.1, tu: 0.5, tx: 0, cz: 0, clid: 0.1, cbrow: -0.8, clx: 0.8, cly: 0.3, cf: -5, clu: 2 }); yield 0.6; this.go({ lid: 0, jaw: 0.6, grin: 1, brow: 1, hy: 0.7 }); this.spark(add(this.cq.tray, [0, 0, 3]), 5); yield 0.6; // а под колпаком торт
    yield* this.stow(); this.go({ nf: -2, ns: 5, nu: 16 }); yield 0.45; this.gift = 0; this.hold = 3; this.go({ nf: 9.5, ns: 7.6, nu: 12.6, hp: 0.3, jaw: 1, lid: 0.3, dome: 0.6 }); yield 0.5; this.hold = 0; this.go({ jaw: 0, puff: 0.6, lid: 0.97, grin: 1, hp: 0 }); this.crumbs(this.q.mouth, 7); for (let i = 0; i < 6; i++) { this.go({ jaw: i & 1 ? 0.25 : 0, clid: i > 2 ? 0.6 : 0.2, dome: 0 }); if (i < 3) this.crumbs(this.q.mouth, 2); yield 0.17; } // ам
    this.go({ lid: 0.6, puff: 0, cly: 0.8, cbrow: 0.8, cr: 0.1 }); this.hit('cz', 7); yield 0.6; yield* this.unstow(); this.go({ crun: 1, cf: -9 }); yield 0.4; this.rest(); yield 0.6; }
  gift = 0;
  *rollAct(): Play {
    this.go({ hp: 0.4, ly: -0.7, lid: 0.45, brow: -0.4, grin: 0.1 }); yield 0.6; this.go({ hy: 1.4, hp: 0.05, ly: 0.2, lx: 0, lid: 0.25, grin: 1 }); yield 0.4; yield* this.stow(); this.go({ clid: 0, cbrow: -1, clx: 0.8 }); yield 0.3; // крошек много, пора мыть стол
    this.stack = 1; this.go({ tu: 1.5, crun: 1, tx: -2.5, clid: 0, clx: 0, cly: 0 }); this.hit('cz', 14); yield 0.45; this.go({ nf: 6, ns: 7, nu: 7, ff: 6, fs: -7, fu: 7, jaw: 0, lid: 0.9, puff: 0.8, hu: -1.5, hf: 0 }); yield 0.25; // краб хватает всё со стола
    this.go({ roll: TAU, toe: 0.5 }); this.hit('bz', -10); this.splash(10); this.crumbs([-4, 9, WL + 1], 9); this.go({ gm: 1, gz: 3, sm: 1, sz: 3 }); for (let i = 0; i < 8; i++) { this.go({ cr: i & 1 ? 0.16 : -0.16 }); if (i % 3 === 0) { this.splash(5); this.bub([8, 6, WL - 6], 4); } yield 0.16; } yield 0.35; this.set({ roll: 0 }); this.go({ gm: 0, gb: 0.5 }); // бочка
    this.go({ crun: 0, cr: 0, lid: 0.1, puff: 0, hu: 0, toe: 0, sm: 0, sz: 0, gz: 0 }); this.hit('cz', 8); yield 0.35; this.go({ jaw: 0.6, grin: 1, brow: 1 }); for (let i = 0; i < 6; i++) { this.go({ hy: i & 1 ? 1.35 : 0.6, hr: i & 1 ? 0.2 : -0.2 }); this.spray(4); yield 0.1; } this.go({ hy: 0.95, hr: 0, jaw: 0, gb: 0 }); yield 0.4; // отряхнулся
    this.go({ clid: 0.6, cbrow: 0.7, clx: 0.5 }); this.sweat(); yield 0.35; this.sweat(); this.stack = 0; this.go({ tu: 0, tx: 0 }); this.hit('cz', 5); yield 0.4; yield* this.unstow(); this.rest(); yield 0.7; }
  *queue(): Play {
    this.go({ nf: 1, ns: 5, nu: 13, hp: 0.3, ly: -0.6 }); yield 0.5; this.hold = 3; this.go({ nf: 9, ns: 8, nu: 14, hp: 0, jaw: 0.6, lid: 0, ly: 0 }); yield 0.45; this.hit('nu', 40); yield 0.12; this.hold = 0; this.drop = { p: add(this.q.near.o, [0, 2, 3]), v: [-5, 14, 20], a: 0 }; this.go({ jaw: 1, brow: 1.2, hy: 1.5, hp: 0.4, ly: -0.8, sly: 0.6, glid: 0, gly: 1 }); yield 0.7; // выскользнуло
    this.go({ sx: -9, sz: 3, sm: 1, jaw: 0.3 }); yield 0.45; for (let i = 0; i < 3; i++) { this.go({ sx: -10 + (i & 1) * 2, sm: i & 1 }); this.bub(this.sq[0], 2); yield 0.16; } // сардины первые
    this.go({ gm: 1, gx: 6, gz: 1.5, glid: 0.45, glx: 0.8, gly: 0.2 }); yield 0.45; this.go({ sin: 1 }); if (this.drop) this.drop.v = [-20, 0, 0]; yield 0.4; this.gulp = 1; this.drop = null; this.go({ gm: 0, gb: 0.8 }); this.bub(this.gm, 6); yield 0.4; // ам всех
    for (let i = 0; i < 6; i++) { this.go({ gb: i & 1 ? 0.9 : 0.4, gt: i & 1 ? 0.08 : -0.06 }); if (i === 2) this.go({ lid: 0, brow: 1.4, jaw: 0.8 }); yield 0.15; } this.go({ glid: 0, gb: 1.2, gly: 0, glx: 0.6 }); yield 0.45; // внутри спорят
    this.gulp = 0; this.go({ gm: 1, gb: -0.1, sin: 0, sx: 0, sz: 0 }); this.hit('gx', -24); this.bub(this.gm, 10); this.hat = 1; yield 0.6; this.go({ gm: 0.05, gx: 0, gz: 0, glid: 0.55, glx: -0.2, sly: -0.4, sm: 0.4 }); yield 0.6; this.go({ jaw: 0.3, grin: 1, lid: 0.35, brow: 0.4 }); yield 0.5; this.go({ sly: 0.5 }); yield 0.5; this.hat = 0; this.bub(this.sq[2], 3); this.rest(); yield 0.7; }
  *nap(): Play {
    this.go({ jaw: 1, lid: 0.95, brow: 0.7, hp: -0.25, grin: 0 }); yield 0.8; this.go({ jaw: 0, lid: 0.7, hp: 0.1 }); yield* this.stow(); this.go({ nf: 2, ns: 12.5, nu: -3, hy: 1.4, hp: 0.35, ly: -0.8, lid: 0.45 }); yield 0.55; this.go({ kelp: 1, nf: 4, ns: 4, nu: 11.5, ff: 4, fs: -8, fu: 9 }); this.splash(4); yield 0.75; // укрылся, чтобы не унесло
    this.go({ nf: 7, ns: 4.5, nu: 9.8, ff: 7, fs: -4, fu: 9.8, hy: 1.0, hp: 0.1, hr: 0.18, lid: 0.97, hu: -1.6, hf: 0.6, cz: -1.8, clid: 0.9, cbrow: 0, tu: -1.6, brow: 0.5, grin: 0.8 }); yield 0.6;
    for (let i = 0; i < 3; i++) { this.snore = 0.01; this.go({ puff: 0.9, hu: -1.0 }); for (let k = 0; k < 6; k++) { this.snore = (k + 1) / 6; yield 0.12; } this.go({ puff: 0, hu: -1.8 }); for (let k = 0; k < 5; k++) { this.snore = 1 - k * 0.16; yield 0.12; } } this.snore = 1; yield 0.2; this.snore = 1.35; this.go({ clid: 0.1, clx: 0.9, cly: 0.5 }); yield 0.45; this.go({ clu: 3.5, cr: -0.15 }); yield 0.3; // краб лопает пузырь
    this.snore = 0; this.spark(add(this.q.nose, [-3, 1, 0]), 7); this.go({ lid: 0, brow: 1.5, jaw: 0.5, hu: 1, hr: 0, clx: -0.8, cly: 0.6, clid: 0.4, clu: 0 }); this.hit('bz', 10); yield 0.6; this.go({ lx: -0.7, lid: 0.4, brow: -0.7, jaw: 0 }); yield 0.8; this.go({ kelp: 0, nf: 6, ns: 11, nu: 4 }); yield 0.7; yield* this.unstow(); this.rest(); yield 0.7; }
  *tickle(): Play { yield* this.stow(); this.go({ jaw: 1, grin: 1.2, lid: 0.92, brow: 0.9, hp: -0.2, hy: 1.2, nf: 2, ns: 6, nu: 9.6, ff: 2, fs: -6, fu: 9.6 }); for (let i = 0; i < 9; i++) { this.go({ puff: i & 1 ? 0.7 : 0, hu: i & 1 ? 0.8 : -0.6, toe: i & 1 ? 0.6 : -0.3, crun: 1, clid: 0, cbrow: -1 }); this.hit('cz', 7); if (i % 3 === 0) this.splash(3); yield 0.13; } this.go({ puff: 0, toe: 0, jaw: 0.3, crun: 0, lid: 0.4 }); yield 0.6; yield* this.unstow(); this.rest(); yield 0.7; }
  private add1(p: V3, v: V3, l: number, r: number, k: Bit['k'], t = 0) { this.bits.push({ p: [...p], v, t, l, r, k }); }
  private spark(p: V3, n: number) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.rnd(); this.add1(add(p, [Math.cos(a) * 2.6, 2, Math.sin(a) * 2.6]), [Math.cos(a) * 14, 0, Math.sin(a) * 14], 0.32, 1.6, 3); } }
  private knock() { const p = add(this.q.far.o, [0, 2, 5]); this.spark(p, 5); if (this.rnd() < 0.7) this.crumbs(p, 1); }
  private ring() { this.spark(add(this.cq.c, [0, 3, 9]), 5); }
  private sweat() { for (const s of [-1, 1]) this.add1(add(this.cq.c, [s * 3, 2, 6]), [s * 9, 0, 12], 0.45, 1, 4); }
  private crumbs(p: V3, n: number) { for (let i = 0; i < n; i++) this.add1(add(p, [(this.rnd() - 0.5) * 6, 2, 0]), [(this.rnd() - 0.6) * 16, 8 + this.rnd() * 6, 4 + this.rnd() * 10], 3, 0.5 + this.rnd() * 0.35, 2, -this.rnd() * 0.15); }
  private splash(n: number) { for (let i = 0; i < n; i++) this.add1([-20 + this.rnd() * 42, 9, WL], [(this.rnd() - 0.5) * 18, 2, 14 + this.rnd() * 20], 0.9, 1 + this.rnd() * 0.8, 0); }
  private spray(n: number) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.add1(add(this.q.H.o, [Math.cos(a) * 7, 4, Math.sin(a) * 6]), [Math.cos(a) * 26, 0, Math.sin(a) * 20 + 6], 0.6, 1, 0); } }
  private bub(p: V3, n: number) { for (let i = 0; i < n; i++) this.add1(add(p, [(this.rnd() - 0.5) * 5, 2, (this.rnd() - 0.5) * 3]), [(this.rnd() - 0.5) * 5, 0, 9 + this.rnd() * 6], 2, 1 + this.rnd() * 1.2, 1, -this.rnd() * 0.2); }
  always(dt: number): void {
    for (const b of this.bits) { b.t += dt; if (b.t < 0) continue; b.p = add(b.p, b.v, dt); const wet = b.p[2] < WL; if (b.k === 0 || b.k === 4) { b.v[2] -= 55 * dt; if (wet && b.v[2] < 0) b.t = b.l; } else if (b.k === 1) { b.v[0] = Math.sin(b.t * 7 + b.r * 9) * 4; if (!wet) b.t = b.l; } else if (b.k === 2) { if (wet) { b.v = [Math.sin(b.t * 5 + b.r * 20) * 4, 0, -7]; const g = this.gm; if (Math.hypot(b.p[0] - g[0], b.p[2] - g[2]) < 5) b.t = b.l; } else b.v[2] -= 50 * dt; } } this.bits = this.bits.filter((b) => b.t < b.l);
    const sink = (q: { p: V3; v: V3 }) => { q.p = add(q.p, q.v, dt); if (q.p[2] < WL) q.v = [q.v[0] * 0.9 + Math.sin(this.T * 5) * 0.6, q.v[1] * 0.85, q.v[2] * 0.8 - 1.7]; else q.v[2] -= 60 * dt; };
    if (this.pearl) { const was = this.pearl.p[2]; sink(this.pearl); if (was > WL && this.pearl.p[2] <= WL) this.splash(5); if (this.pearl.p[2] < WL - 6) { this.go({ gm: 1, glid: 0 }); const g = this.gm; this.pearl.v[0] += (g[0] - this.pearl.p[0]) * 0.6; if (Math.hypot(this.pearl.p[0] - g[0], this.pearl.p[2] - g[2]) < 5) { this.pearl = null; this.go({ gm: 0.05, glid: 0.6 }); this.hit('gb', 8); this.bub(g, 5); } else if (this.pearl.p[2] < 8) { this.pearl = null; this.go({ gm: 0.1 }); } } }
    if (this.drop) { const was = this.drop.p[2]; sink(this.drop); this.drop.a += dt * 3; if (was > WL && this.drop.p[2] <= WL) { this.splash(6); this.bub(this.drop.p, 4); } if (this.drop.p[2] < 20 && this.drop.v[0] > -15) this.drop.p[2] = 20; }
    this.build(thin()); }
  calm(): boolean { return !this.bits.length && !this.pearl && !this.drop; }
  private build(r: Rig, c: Rig = r, g: Rig = r, f: Rig = r): void {
    const A = this.p, t = this.T, o = this.q = otter(r, A, t), up: V3 = [0, 0, 1]; if (A.roll < 0.02 || A.roll > TAU - 0.02) cloth(r, o, t); else cloth(r, o, t);
    const top = (x: number): V3 => { const a = -A.roll; return o.top(x, a, 0.7); }, on = (x: number, s = 0): F3 => { const p = o.top(x, s, 0.6), n = norm(sub(p, o.B.p(x, 0, 0))); return frame(p, [0, 1, 0], n); }; this.cq = crab(c, top(A.cf), A, t, !!this.stack, 0);
    if (this.gift) { const K = add(this.cq.tray, [0, 0, 0.8]); cake(c, K); }
    if (!this.stack) { const F = on(2.4); plate(g, new F3(F.o, F.f, F.s, F.u), this.cl ? 2 : 3); }
    g.skin = 5000; g.tag = 'вещь'; const N = o.near, R = o.far, held = (F: F3, k = 2.6): F3 => frame(F.p(k, 0, -0.2), [0, 1, 0], up); if (this.cut) { fork(g, frame(N.p(1.6, 0, 0.2), [0, 1, 0], norm([-0.25, 0.1, 1])), 1.1); knife(g, frame(R.p(1.6, 0, 0.2), [0, 1, 0], norm([-0.3, 0, 1]))); }
    if (this.hold === 1) { const F = held(N); duck(g, frame(add(F.o, up, 2), [-0.8, 0.6, 0], up)); } else if (this.hold === 2) stone(g, frame(N.p(1.8, 0, -1.6), [0, 1, 0], up)); else if (this.hold === 3) { if (this.now === 'официант') cake(g, add(N.p(2.4, 0, 0.4), [0, 0, 0.4])); else clam(g, frame(add(N.p(2.4, 0, 0), [0, 0, 2.2]), [0, 1, 0.1], up), 0); }
    if (this.cl === 1) clam(g, frame(add(R.p(1.8, 0, 1), [0, 0, 2.4]), [0.35, 1, 0.1], up), A.co, this.eyes, 1.15); else if (this.cl === 2) clam(g, frame(add(o.nose, o.H.f, 0.8), mulN(o.H.f, -1), o.H.u), 0.3, 0, 1.15); else if (this.cl === 3) clam(g, frame(add(N.p(2.2, 0, 0), [0, 0, 1.6]), [0, 1, 0.1], up), A.co, 0, 1.15);
    if (this.pearl) g.ball(this.pearl.p, 1.5, M.pearl); if (this.drop) clam(g, frame(this.drop.p, [Math.sin(this.drop.a) * 0.5, 1, 0.2], [Math.sin(this.drop.a * 1.3) * 0.5, 0, 1]), 0);
    this.gm = grouper(f, A, t); this.sq = this.gulp ? (this.sq.length ? this.sq : sardines(new Rig(), A, t, this.gm)) : sardines(f, A, t, this.gm); seahorse(f, t); if (this.hat) { f.skin = 5200; f.tag = 'вещь'; clam(f, frame(add(this.sq[2], [-1.5, 0.5, 3.6]), [0, 1, 0], up), 0.1, 0, 0.8); } }
  rigs(): Rig[] { const r = new Rig(), c = new Rig(), g = new Rig(), f = new Rig(); this.build(r, c, g, f); return [r, c, g, f]; }
  bodies(): Body[] { const r = thin(), c = thin(), g = thin(), f = thin(); this.build(r, c, g, f); return bodiesOf([r, c], INK, (t) => (/скатерть|посуда|колпак|вещь|водоросль/.test(t) ? null : t)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; return { голова: s(this.q.H.o), лапаБ: s(this.q.near.o), лапаД: s(this.q.far.o) }; }
  over(px: Px): void {
    const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), T0 = ((this.T % ROUND) + ROUND) % ROUND, col = (c: RGB) => 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0], f2 = col(FO[2]), f0 = col(FO[0]), s0 = col(SE[0]);
    for (let x = 0; x < W; x++) { const l = Math.round(line(x, T0)); for (let y = l; y < H; y++) { const i = y * W + x; if (px.obj[i]) d[i] = wet(d[i]); } d[l * W + x] = f2; d[(l + 1) * W + x] = f2; d[(l + 2) * W + x] = f0; const i = (l + 3) * W + x; if ((x + l) % 9 < 5) d[i] = s0; const up = (l - 1) * W + x; if (px.obj[up] && Math.sin(x * 0.9 + Math.floor(this.T * 4) * 2) > 0.1) { d[up] = f2; if (Math.sin(x * 0.9 + Math.floor(this.T * 4) * 2) > 0.8) d[up - W] = f0; } }
    for (const b of this.bits) { if (b.t < 0) continue; const c = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), u = b.t / b.l, X = Math.round(c[0]), Y = Math.round(c[1]), z = c[2] - 8, R = b.r * S * c[3];
      if (b.k === 0 || b.k === 4) { const q = Math.max(1, R * 0.55); for (let y = -q; y <= q * 1.4; y++) for (let x = -q; x <= q; x++) if (x * x + y * y * 0.6 <= q * q) dot(px, X + x, Y + y, z, x < 0 ? FO[2] : b.k === 4 ? T.sar[3] : FO[0], 60); }
      else if (b.k === 1) { const q = R * 0.6; for (let a = 0; a < 20; a++) dot(px, X + Math.cos(a / 3.18) * q, Y + Math.sin(a / 3.18) * q, z, FO[1], 60); dot(px, X - q * 0.4, Y - q * 0.4, z, FO[2], 60); }
      else if (b.k === 2) for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) dot(px, X + x, Y + y, z, x + y < R * 0.8 ? T.gold[4] : T.gold[2], 60);
      else { const D = norm(b.v), L = R * (1 - u); for (let i = 0; i < L; i++) for (let j = 0; j < 2; j++) dot(px, X + D[0] * i + j, Y - D[2] * i, z, i & 1 ? T.gold[3] : FO[2], 60); } }
    if (this.snore > 0) { const n = add(this.q.nose, [-0.5, 0.5, 0.4]), R0 = 4.2 * this.snore, c = project([(n[0] - R0 * 0.8) * S, n[1] * S, (n[2] + R0 * 0.5) * S]), R = R0 * S * c[3]; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = Math.hypot(x, y); if (q > R) continue; if (q > R - 1.6) dot(px, c[0] + x, c[1] + y, c[2] - 30, FO[2], 99); else if (Math.hypot(x + R * 0.4, y + R * 0.4) < R * 0.2) dot(px, c[0] + x, c[1] + y, c[2] - 30, FO[2], 99); else if ((Math.floor(c[0] + x) + Math.floor(c[1] + y)) % 3 === 0) dot(px, c[0] + x, c[1] + y, c[2] - 30, FO[0], 99); } } }
}
const mulN = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
function cake(r: Rig, p: V3): void { r.tag = 'вещь'; r.cap(p, add(p, [0, 0, 1.6]), 2.6, 2.6, { T: T.crm }); r.cap(add(p, [0, 0, 2.6]), add(p, [0, 0, 3.4]), 2.3, 1.9, { T: T.meat, spec: true }); r.ball(add(p, [0, 0, 6]), 1.1, M.red); }
const dot = (px: Px, x: number, y: number, z: number, c: RGB, sl = 14) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && z < px.z[y * W + x] + sl) px.set(x, y, c); };
const joined: [string, string][] = [['голова', 'тело'], ['рукаБ', 'тело'], ['рукаД', 'тело'], ['хвост', 'тело'], ['ласта', 'тело'], ['краб', 'тело'], ['хвост', 'ласта']];
export default { title: 'Плюх', create: (seed: number) => new Pluh(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Pluh, px, m, q) } satisfies Painting;
