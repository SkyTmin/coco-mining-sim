// «Лунный Плюш»: Луна устала светить, слезла с вышитого неба и легла спать. Не даёт никто.
import { tint } from '../engine/palette';
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { astro, glass, sheep, wolf, type GPose } from './guests';
import { add, mix, norm, S, TAU, type RGB, type V3 } from './kit';
import { moon, type Out, type Pose } from './moon';
import { live, props, ROUND, spot } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show } from './show';
import { INK } from './skin';
const SHADE: RGB = [0.6, 0.48, 0.74], SET: Set = { spot, rig: props, ink: INK, shade: SHADE, live };
type K = Pose | GPose;
type D = readonly [number, number, number];
const DEF: Record<K, D> = {
  mx: [0, 7, 0.75], mz: [0, 9, 0.55], h: [1, 11, 0.5], roll: [0.06, 7, 0.75], pit: [0, 8, 0.7], turn: [0, 7, 0.8], ex: [0.1, 18, 0.9], ey: [0, 18, 0.9], lidl: [0.36, 20, 0.95], lidr: [0.44, 20, 0.95], low: [0.12, 14, 0.9], brow: [0.1, 13, 0.7], jaw: [0, 16, 0.75], smile: [-0.35, 12, 0.75],
  q: [-7.5, 9, 0.8], tl: [0, 8, 0.8], qe: [0, 9, 0.8], grip: [0, 12, 0.9], lx: [-6.2, 9, 0.75], ly: [20.5, 9, 0.8], lz: [-11, 9, 0.7], rx: [6.2, 9, 0.75], ry: [20.5, 9, 0.8], rz: [-11, 9, 0.7], toes: [0, 13, 0.6], fsp: [0, 9, 0.7], capx: [0, 6, 0.4], capz: [0, 8, 0.4], puff: [0, 12, 0.8], flag: [0, 15, 0.6], point: [0, 14, 0.9], cr: [0, 14, 0.8],
  sx: [60, 14, 0.9], sy: [36, 14, 0.9], sz: [8, 14, 0.9], spin: [0, 12, 0.8], sdoze: [0, 10, 0.8], sleg: [0, 14, 0.8], sf: [0, 12, 0.8], wo: [0, 13, 0.6], wu: [0, 11, 0.7], wj: [0, 16, 0.8], door: [0, 14, 0.8], td: [0, 6, 0.6], fz: [0, 10, 0.5], aa: [-30, 14, 0.9], ae: [4, 14, 0.9], ah: [0, 14, 0.9], aon: [0, 14, 0.9], aw: [0, 11, 0.7],
};
interface Bit { p: V3; v: V3; g: number; t: number; l: number; r: number; k: 0 | 1 | 2 | 3 } // 0 искра, 1 капля, 2 волна звука, 3 пузырь
class Plush extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'щекотка'; q!: Out; bits: Bit[] = []; nose!: V3; wolfN!: V3; tip!: V3; ast!: V3;
  constructor(seed: number) { super(seed, DEF, ROUND); this.build(thin()); }
  start(a: string) { this.bits = []; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  acts: Record<string, [number, () => Play]> = { 'овцы': [3, () => this.count()], 'прилив': [2.6, () => this.tide()], 'волк': [2.6, () => this.howl()], 'фазы': [2.8, () => this.phases()], 'космонавт': [2.6, () => this.astronaut()], 'щекотка': [0.7, () => this.tickle()] };
  private *lids(a: number, w = 0.12): Play { this.go({ lidl: a, lidr: a }); yield w; }
  private *blink(n = 1, o = 0.3): Play { for (let i = 0; i < n; i++) { yield* this.lids(1, 0.12); yield* this.lids(o, 0.14); } }
  /** Овца летит через изножье: дуга за L секунд. */
  private *over1(x0: number, x1: number, z0: number, z1: number, top: number, L: number, y1 = 36): Play { const n = Math.round(L * 24), y0 = this.s.now.sy; for (let i = 0; i <= n; i++) { const u = i / n; this.set({ sx: mix(x0, x1, u), sy: mix(y0, y1, u), sz: mix(z0, z1, u) + 4 * top * u * (1 - u), spin: (u - 0.5) * 1.0, sleg: Math.cos(u * Math.PI) < 0 ? -0.7 : 1 }); yield 1 / 24; } }
  *count(): Play {
    this.go({ lidl: 0.62, lidr: 0.68, ex: 0.9, ey: -0.4, smile: 0.2 }); yield 0.5; this.go({ rx: 19, ry: 13, rz: -1, point: 1 }); yield 0.35;
    for (let i = 0; i < 2; i++) { this.set({ sy: 36 }); this.go({ ex: 0.9 }); yield 0.1; const L = this.over1(54, -56, 9, 9, 21, 1.15), T0 = this.n; for (const w of L) { const u = (this.n - T0) / 27; this.go({ ex: 0.9 - 1.8 * u, turn: 0.12 - 0.24 * u, rx: 19 - 2 * u, rz: -1 + (u > 0.4 && u < 0.6 ? 3 : 0) }); yield w; } this.set({ sx: 60 }); this.go({ lidl: 0.72 + i * 0.1, lidr: 0.76 + i * 0.1, turn: 0, jaw: 0.12 }); yield 0.3; this.go({ jaw: 0 }); } // раз, два
    this.go({ ex: 0.9, lidl: 0.8, lidr: 0.86 }); yield 0.3; for (const w of this.over1(54, BXS, 9, 23.5, 15, 0.8, 22)) yield w; this.set({ sleg: 0 }); this.go({ spin: 0 }); this.hit('mz', 16); this.hit('h', -3); this.hit('capz', 20); this.go({ sf: 1, sz: 21.5, fsp: 2.2, lx: -17, ly: 11, lz: 0, sleg: 0.3, toes: 1, lidl: 0, lidr: 0, brow: 1.1, ex: 0, ey: -0.8, jaw: 0.4, smile: -0.5, point: 0, rx: 17, ry: 11, rz: 0 }); yield 0.7; // третья не долетела: села на живот
    this.go({ toes: 0, jaw: 0, sdoze: 1, sz: 20.6, lx: -14, ly: 14, lz: -6, rx: 14, ry: 14, rz: -6 }); yield 0.7; this.go({ brow: -0.7, lidl: 0.3, lidr: 0.3 }); for (let i = 0; i < 3; i++) { this.bubble(add(this.nose, [0, 1, 0])); this.go({ h: 1.015 }); yield 0.45; this.go({ h: 1 }); yield 0.45; } // уснула первая
    this.go({ ey: 0, ex: 0, brow: -0.3, smile: -0.7, lidl: 0.45, lidr: 0.45 }); yield 0.8; this.go({ rx: 11.5, ry: 21, rz: -3.5, point: 1, ey: -0.7 }); yield 0.4; for (let i = 0; i < 2; i++) { this.go({ rx: 9.4, rz: -5 }); this.hit('spin', 1.6); yield 0.16; this.go({ rx: 12, rz: -3.5 }); yield 0.2; } yield 0.3; // потыкал пальцем
    this.go({ jaw: 0.3, puff: 1, brow: -0.9, point: 0, rx: 15, rz: -5, mz: 2 }); yield 0.45; this.go({ mz: 0, toes: 1, jaw: 0, puff: 0 }); this.hit('h', 4); this.go({ sdoze: 0, sf: 0 }); for (const w of this.over1(this.s.now.sx, -58, this.s.now.sz, 10, 26, 0.95)) { yield w; } this.set({ sx: 60, sz: 8, spin: 0, sleg: 0, sy: 36 }); // подбросил животом
    this.go({ fsp: 0, toes: 0, brow: 0.2, smile: 0.7, lidl: 0.4, lidr: 0.4 }); yield 0.5; this.rest(); yield 0.8; }
  *tide(): Play {
    yield* this.lids(0.85, 0.5); this.go({ jaw: 0.55, h: 1.04, smile: 0, lz: 2, lx: -15, ly: 14 }); yield 0.6; this.go({ jaw: 0, h: 1, lz: -11, lx: -6.2, ly: 20.5 }); yield 0.3; // зевок
    this.go({ roll: -0.42, mx: 4.5, turn: 0.12, lidl: 0.9, lidr: 0.92, q: -5, tl: 3, smile: 0.4, capx: -0.7, rx: 13, rz: -7 }); yield 0.45; this.go({ td: 0.55 }); yield 0.55; this.go({ td: 0.95, fz: 0 }); yield 0.7; // повернулся к стакану — вода пошла к нему
    for (let i = 0; i < 2; i++) { this.drop(this.tip); this.hit('td', 0.8); yield 0.3; } this.drop(this.tip); this.go({ lidr: 0.1, ex: 0.7, ey: 0.3 }); yield 0.45; this.go({ lidl: 0.05, lidr: 0, brow: 1, ex: 0.8 }); yield 0.6; // нос к носу с рыбкой
    this.go({ roll: 0.5, mx: -4.5, turn: -0.2, ex: 0.9, tl: -3, capx: 0.7, td: -0.1 }); yield 0.28; this.splash(); this.hit('fz', 26); yield 0.6; this.go({ brow: 0.4, smile: -0.8 }); yield 0.45; // отпрянул — плюх
    this.go({ mx: -1, roll: 0.15, turn: 0.1, td: 0.25 }); yield 0.45; this.go({ mx: -4, roll: 0.35, td: 0 }); yield 0.45; this.go({ mx: 0.5, roll: 0, td: 0.3, lidl: 0.4, lidr: 0.4, smile: 0.5, brow: 0.8 }); yield 0.45; this.go({ mx: -4, roll: 0.35, td: 0 }); yield 0.45; // проверил: и правда это он
    this.go({ mx: 0, roll: 0.06, tl: 0, turn: 0, capx: 0, smile: 0.9, ex: 0, ey: 0, td: 0 }); yield 0.3; yield* this.blink(2, 0.35); this.rest(); yield 0.9; }
  *howl(): Play {
    yield* this.lids(0.9, 0.3); this.go({ roll: 0.2, smile: 0.3 }); yield 0.8; this.go({ door: 1 }); yield 0.2; this.go({ wo: 1 }); yield 0.35; this.go({ wu: 1, wj: 1 }); // вместо кукушки
    this.go({ lidl: 0, lidr: 0, brow: 1.2, ex: 0.9, ey: 0.6, jaw: 0.5, roll: -0.05, toes: 1 }); this.hit('mz', 14); this.hit('capz', 22); for (let i = 0; i < 5; i++) { this.ring(this.wolfN); yield 0.24; }
    this.go({ lidl: 0.8, lidr: 0.8, brow: -1, jaw: 0, smile: -0.9, lx: -17.5, ly: 9, lz: 3.5, rx: 17.5, ry: 9, rz: 3.5, toes: 0.6 }); for (let i = 0; i < 5; i++) { this.ring(this.wolfN); this.hit('roll', i & 1 ? 0.8 : -0.8); yield 0.24; } this.go({ wj: 0, wu: 0 }); yield 0.5; // закрыл уши
    this.go({ lidr: 0.2, ex: 0.9 }); yield 0.5; this.go({ rx: 16, ry: 14, rz: -4, lx: -15, ly: 14, lz: -4, lidl: 0.3, brow: -0.2 }); yield 0.45; this.go({ wu: 1, wj: 1 }); this.ring(this.wolfN); yield 0.24; this.ring(this.wolfN); yield 0.2; // только отпустил
    this.go({ brow: -1, turn: 0.35, mx: 3, rx: 21, ry: 9, rz: 14, point: 1, smile: -0.6 }); this.ring(this.wolfN); yield 0.42; this.go({ wj: 0, wu: 0.1 }); yield 0.5; this.go({ rx: 24, rz: 17 }); yield 0.2; this.go({ wo: 0 }); this.hit('rx', 20); yield 0.18; this.go({ door: 0 }); this.sparks(add(this.wolfN, [0, 0, 0]), 6); yield 0.45; // затолкал пальцем
    this.go({ point: 0, rx: 6.2, ry: 20.5, rz: -11, turn: 0, mx: 0, brow: 0, lx: -6.2, ly: 20.5, lz: -11, toes: 0, smile: 0.4, lidl: 0.6, lidr: 0.65 }); yield 0.7; this.rest(); yield 0.8; }
  *phases(): Play {
    this.go({ ex: -0.9, ey: 0.7, lidl: 0.2, lidr: 0.2 }); yield 0.6; this.go({ ex: 0, ey: -0.2, brow: 0.6, smile: 0.3, grip: 1 }); yield 0.45; // глянул на дырку в небе: пора по расписанию
    this.go({ tl: 17, q: 1, qe: 2 }); yield 0.9; this.go({ ex: 0.6, ey: 0.2, brow: -0.4 }); yield 0.7; this.go({ tl: 19, q: 8, qe: 4 }); yield 0.9; this.go({ ey: -0.5 }); yield 0.4; // половинка, потом серп
    this.go({ tl: 0, q: 21, qe: 8, toes: 0 }); yield 0.8; this.go({ toes: 1, fsp: 1.2 }); yield 0.35; for (let i = 0; i < 4; i++) { this.go({ fsp: i & 1 ? 1.2 : -1.6 }); yield 0.18; } yield 0.4; // новолуние: зато ноги голые
    this.go({ q: 1.2, qe: 3, ey: -0.9, ex: 0, lidl: 0.05, lidr: 0.05, brow: 0.7, toes: 0.8 }); yield 0.7; this.go({ toes: 0.3 }); yield 0.2; this.go({ toes: 1 }); yield 0.2; this.go({ q: -11, qe: -6.4, toes: 0, brow: 0.2, fsp: 0 }); yield 0.7; this.go({ ey: -0.8, brow: 0.9 }); yield 0.3; for (let i = 0; i < 4; i++) { this.hit('roll', i & 1 ? 0.9 : -0.9); yield 0.12; } // ноги накрыл, замёрз сам
    this.go({ brow: -0.8, smile: -0.8, ey: 0 }); yield 0.4; for (const [a, b] of [[1, 4], [-10, -5], [0, 3], [-9, -4]]) { this.go({ q: a, qe: b, toes: b > 0 ? 1 : 0 }); this.hit('h', 1.4); yield 0.3; } this.go({ q: -7.5, qe: 0, toes: 0.2, lidl: 0.5, lidr: 0.5 }); yield 0.5; this.go({ grip: 0, h: 0.97, jaw: 0.25 }); yield 0.5; this.rest(); yield 0.8; } // так на так
  /** Прыжок космонавта по шару: медленно, лунно. */
  private *hop(a: number, e: number, h: number, L: number): Play { const n = Math.round(L * 24), a0 = this.s.now.aa, e0 = this.s.now.ae; for (let i = 0; i <= n; i++) { const u = i / n; this.set({ aa: mix(a0, a, u), ae: mix(e0, e, u), ah: 4 * h * u * (1 - u) }); yield 1 / 24; } this.hit('h', -0.5); this.dust(this.ast); }
  *astronaut(): Play {
    yield* this.lids(0.95, 0.3); this.go({ smile: 0.4, roll: 0.12 }); this.set({ aa: -33, ae: 0, aon: 1 }); yield 0.3; yield* this.hop(-23.5, 4, 5, 0.9); this.go({ lidr: 0.6 }); yield 0.15; yield* this.hop(-15, 8.5, 6, 1.0); this.go({ lidr: 0.05, lidl: 0.3, ex: 0.7, ey: 0.6, brow: 0.6, smile: -0.2 }); yield 0.2; yield* this.hop(-0.6, 8.2, 6, 1.1); this.go({ ex: 0, ey: 0.75, cr: 0.75, lidl: 0, lidr: 0 }); yield 0.3; // прилунился на бровь
    this.go({ flag: 1 }); this.hit('h', -1.2); this.go({ low: 0.5, brow: 1.2, jaw: 0.35, smile: -0.8 }); this.sparks(add(this.q.brow, [6, 2, -1]), 6); yield 0.4; this.go({ aw: 1, low: 0.12, jaw: 0 }); yield 1.2; // воткнул флаг и отдаёт честь
    this.go({ brow: -0.6 }); yield 0.4; this.go({ aw: 0, puff: 0 }); yield 0.3; this.go({ h: 1.06, jaw: 0.3, puff: 0.4 }); yield 0.3; this.go({ jaw: 0.75, lidl: 0.95, lidr: 0.95, h: 1.09 }); yield 0.35; this.go({ h: 0.86, jaw: 1, puff: 0, flag: 0, cr: 0 }); this.hit('capz', 30); this.gust(); // щекотно… а-апчхи
    { const n = 34, a0 = this.s.now.aa, e0 = this.s.now.ae; for (let i = 0; i <= n; i++) { const u = i / n; this.set({ aa: mix(a0, -20, u), ae: mix(e0, 20, u), ah: 62 * u * u + 3 * u, aw: 1 }); if (i === 8) this.go({ h: 1, jaw: 0, lidl: 0.1, lidr: 0.1, ex: 0.6, ey: 0.9, brow: 0.9, smile: -0.2 }); if (i === 14) this.go({ rx: 19, ry: 10, rz: 16 }); yield 1 / 24; } this.set({ aon: 0, aa: -30, ae: 4, ah: 0, aw: 0 }); } // улетел домой
    for (let i = 0; i < 3; i++) { this.go({ rx: i & 1 ? 18 : 21 }); yield 0.2; } this.go({ smile: 0.7, rx: 6.2, ry: 20.5, rz: -11, ey: 0 }); yield 0.5; this.rest(); yield 0.9; }
  *tickle(): Play { this.go({ h: 0.9, jaw: 0.7, smile: 1, lidl: 0.92, lidr: 0.92, brow: 0.9, toes: 1, lx: -13.5, ly: 17, lz: -6, rx: 13.5, ry: 17, rz: -6 }); this.hit('capz', 20); for (let i = 0; i < 7; i++) { this.hit('roll', i & 1 ? 1.1 : -1.1); this.hit('h', i & 1 ? 1 : -1); this.go({ fsp: i & 1 ? 1 : -1 }); yield 0.13; } this.go({ h: 1, jaw: 0.2, toes: 0, fsp: 0, lidl: 0.2, lidr: 0.2 }); yield 0.35; this.go({ jaw: 0, smile: -0.4, brow: -0.5 }); yield 0.4; this.rest(); yield 0.7; }
  private add1(p: V3, v: V3, l: number, r: number, k: Bit['k'], g = 0, t = 0) { this.bits.push({ p: [...p], v, g, t, l, r, k }); }
  private sparks(p: V3, n: number) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.rnd(); this.add1(add(p, [Math.cos(a) * 2, 3, Math.sin(a) * 2]), [Math.cos(a) * 16, 0, Math.sin(a) * 16], 0.3, 1.8, 0); } }
  private dust(p: V3) { for (let i = 0; i < 4; i++) this.add1(p, [(i - 1.5) * 5, 2, 3], 0.45, 0.7, 3); }
  private gust() { const p = this.q.mouth; for (let i = 0; i < 9; i++) this.add1(p, [(this.rnd() - 0.5) * 34, 12, 4 + this.rnd() * 26], 0.6, 1 + this.rnd(), 3, 0, -i * 0.02); }
  private drop(p: V3) { this.add1(p, [-4, 1, 2], 0.7, 1.2, 1, 40); }
  private splash() { for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI; this.add1([34 + Math.cos(a) * 3, 5, 29], [Math.cos(a) * 13, 3, 12 + Math.sin(a) * 12 + this.rnd() * 5], 0.75, 0.8 + this.rnd() * 0.8, 1, 46); } }
  private ring(p: V3) { this.add1(p, [-16, 3, 4], 0.7, 1, 2); }
  private bubble(p: V3) { this.add1(p, [2, 0, 5], 0.85, 2.0, 3); }
  always(dt: number): void { for (const b of this.bits) { b.t += dt; if (b.t >= 0) { b.p = add(b.p, b.v, dt); b.v = [b.v[0], b.v[1], b.v[2] - b.g * dt]; } } this.bits = this.bits.filter((b) => b.t < b.l); this.build(thin()); }
  calm(): boolean { return !this.bits.length; }
  private build(r: Rig, g: Rig = r): void { const A = this.p; this.q = moon(r, A, this.T); this.nose = sheep(g, A, this.T); this.wolfN = wolf(g, A, this.T); this.tip = glass(g, A, this.T, this.q).tip; this.ast = astro(g, A, this.T, this.q); }
  rigs(): Rig[] { const r = new Rig(), g = new Rig(); this.build(r, g); return [r, g]; }
  bodies(): Body[] { const r = thin(), g = thin(); this.build(r, g); return bodiesOf([r, g], INK, (t) => (/луна|лапа|нога|овца|волк|космонавт|вода/.test(t) ? t : null)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; return { луна: s(this.q.c), лапаП: s(this.q.right) }; }
  over(px: Px): void {
    for (const b of this.bits) { if (b.t < 0) continue; const c = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), u = b.t / b.l, X = Math.round(c[0]), Y = Math.round(c[1]), z = c[2] - 10;
      if (b.k === 0) { const D = norm(b.v), L = b.r * S * c[3] * (1 - u); for (let i = 0; i < L; i++) for (let j = 0; j < 2; j++) dot(px, X + D[0] * i + j, Y - D[2] * i, z, [255, 252, 200], 90); }
      else if (b.k === 1) { const R = b.r * S * c[3] * 0.5; for (let y = -R * 1.6; y <= R; y++) for (let x = -R; x <= R; x++) { const w = y < 0 ? R * (1 + y / (R * 1.6)) : Math.sqrt(Math.max(0, R * R - y * y)); if (Math.abs(x) <= w) dot(px, X + x, Y + y, z, x < 0 && y < R * 0.3 ? [220, 255, 248] : tint('лазурь3'), 90); } }
      else if (b.k === 2) { const R = 5 + u * 26, th = 0.75; for (let k = 0; k < 2; k++) for (let a = -th; a <= th; a += 0.5 / R) for (let w = 0; w < 2; w++) if (u < 0.8 || (Math.floor(a * 12) & 1)) dot(px, X - Math.cos(a) * (R - k * 6 + w), Y - Math.sin(a) * (R - k * 6 + w) + 0, z, tint('золото4'), 200); }
      else { const R = b.r * S * c[3] * (0.35 + Math.min(1, u * 1.6) * 0.65) * 0.62; if (u > 0.92) continue; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = Math.hypot(x, y); if (q > R) continue; if (q > R - 1.5) dot(px, X + x, Y + y, z, [255, 255, 255], 90); else if (Math.hypot(x + R * 0.4, y + R * 0.4) < R * 0.22) dot(px, X + x, Y + y, z, [255, 255, 255], 90); else if (((X + x + Y + y) & 1) === 0) dot(px, X + x, Y + y, z, tint('синь5'), 90); } } }
  }
}
const BXS = -5;
const dot = (px: Px, x: number, y: number, z: number, c: RGB, sl = 14) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && z < px.z[y * W + x] + sl) px.set(x, y, c); };
const joined: [string, string][] = [['лапаЛ', 'луна'], ['лапаП', 'луна'], ['нога', 'луна']];
export default { title: 'Лунный Плюш', create: (seed: number) => new Plush(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Plush, px, m, q) } satisfies Painting;
