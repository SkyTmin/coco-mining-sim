// Её жизнь. Позирует, а как надоест, шалит: сбегает по дороге, ловит тарелку, слизывает торт, дразнит саму себя шутом, рисует брови, спит с нарисованными глазами.
import { add, at, basis, clamp, dir, H, hex, hyp, joint, len, mix, mixV, norm, project, putElbow, putHand, rng, Rope, Springs, sub, W, type M3, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { arm, BEND, body, bodyM, chair, EYE, head, headC, headM, human, INK, INK2, LOW, shoulder, strain, TWIST, UP, wrap, type Brow, type Hand, type Pose } from './hero';
import { brush, cream, dome, jester, lips, moth, mountain, pie, rope, saucer, smear, thief, type Blob, type Ship, type Thief } from './props';
import { behind, PEAK, peakCol, peakTop, ROUND, scenery } from './world';
void Rope; void joint;
const YAW = Math.PI / 2 + 0.34, DEF = {
  x: [0, 7, 0.8], y: [0, 7, 0.9], z: [0, 6, 0.8], yaw: [0, 6, 0.8], lean: [0, 7, 0.7], hx: [0, 9, 0.8], hz: [0, 9, 0.7], hy: [0.2, 8, 0.75], hp: [0, 9, 0.65], hr: [0, 8, 0.65], shr: [0, 10, 0.6],
  lidL: [0.36, 24, 1], lidR: [0.36, 24, 1], gx: [0.45, 20, 1], gy: [0, 20, 1], smile: [0.25, 12, 0.9], smirk: [0.8, 10, 0.9], open: [0, 17, 0.8], round: [0, 14, 1], puff: [0, 9, 0.7], squeeze: [0, 26, 1], tongue: [0, 14, 0.9], jy: [0, 11, 0.5], jp: [0, 11, 0.5], jr: [0, 11, 0.45],
} as const;
type K = keyof typeof DEF;
const HOME: [Hand, Hand] = [{ p: [-12, 48, 36], to: [1, 0.12, -0.34], back: [0.25, 0.62, 0.78], curl: [0.16, 0.2, 0.24, 0.3], thumb: 0.25 }, { p: [25, 40, 26], to: [-1, 0.05, 0.1], back: [0.05, 0.6, 0.8], curl: [0.12, 0.16, 0.2, 0.26], thumb: 0.15 }];
export const ACTS: Record<string, number> = { кража: 31.6, тарелка: 27.6, торт: 15.6, шут: 15.6, брови: 15.6, сон: 27.6, застыла: 3.6 };
const on = (a: number, b: number, t: number) => t >= a && t < b, ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mkBrow = (): Brow => ({ k: 0, dx: 0, dz: 0, a: 0, arch: 1 });
interface Bit { p: V3; v: V3; t: number; life: number; k: 'пыль' | 'искра' | 'крошка' }
export class Mona implements Life {
  T = 0; now = 'позирует'; log: string[] = []; shade: RGB = [1, 1, 1]; home = false; leap = false;
  private n = 0; private rnd: () => number; private s = new Springs<K>(DEF); private hv: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private push: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private ea = [0, 0]; private raw: { to: V3; back: V3; tw: number }[] = [0, 1].map((i) => ({ to: [...HOME[i].to], back: [...HOME[i].back], tw: 0 }));
  /** Вещь в руке: пальцы сжимаются по ней, а кисть держится точно на своём месте. */
  private grip: [Prim[] | null, Prim[] | null] = [null, null]; private pin: [V3 | null, V3 | null] = [null, null]; private pk = [0, 0]; private pinAt: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  private goal: [Hand, Hand] = [HOME[0], HOME[1]]; private spd = [9, 9]; private act = ''; private at0 = 0; private next = ''; private bag: string[] = []; private little = ''; private little0 = 0; private blink = -1; private blinkAt = 50;
  private brow: [Brow, Brow] = [mkBrow(), mkBrow()]; private painted: [number, number] = [0, 0]; private none = 0;
  private vor: null | (Thief & { v: V3; g: V3; hg: V3; hv: V3; end: V3; w: number; hold: boolean }) = null; private grin: null | { c: V3; m: M3; w: number; up: number } = null;
  private ship: null | (Ship & { v: V3; g: V3; w: number; j: number }) = null; private beam = 0; private peak = { s: 1, x: 220, y: 154 }; private rock: null | { p: V3; h: number; vz: number; tilt: number } = null;
  private blobs: Blob[] = []; private cake = -1; private outer = 0; private crm = false; private jest = false; private jo = 0; private ja = 0; private moths: { p: V3; v: V3; t: number }[] = []; private bub = 0; private bits: Bit[] = []; private bristle = false;
  P: Pose;
  constructor(seed: number) {
    this.rnd = rng(seed); const c = (h: Hand): Hand => ({ ...h, p: [...h.p], curl: [...h.curl] });
    this.P = { o: [0, 0, 0], yaw: YAW, lean: 0, h: [0, 0, 0], hy: 0, hp: 0, hr: 0, breath: 0, shr: 0, el: [[0, 0, 0], [0, 0, 0]], hem: [[], []], hands: [c(HOME[0]), c(HOME[1])], face: { lid: [0, 0], gx: 0, gy: 0, smile: 0, smirk: 0, open: 0, round: 0, puff: 0, squeeze: 0, painted: this.painted, brow: this.brow, tongue: 0, none: 0 } };
    for (let i = 0; i < 50; i++) this.body(1 / 24); this.ea = [this.ea[0], this.ea[1]];
  }
  start(a: string): void { this.next = a; }
  poke(): void { this.next ||= 'застыла'; }

  // ——— короткие слова, из которых сложены выходки ———
  private hand(i: 0 | 1, p: V3, to: V3, back: V3, curl: number | [number, number, number, number], thumb = 0.3, spd = 9): void { this.goal[i] = { p, to, back, curl: typeof curl === 'number' ? [curl, curl * 1.05, curl * 1.1, curl * 1.15] : curl, thumb }; this.spd[i] = spd; }
  /** Точка на лице: влево от носа, вверх от середины, наружу. */
  private fp(s: number, u: number, f = 27): V3 { return at(headC(this.P), headM(this.P), [f, s, u]); }
  /** Посмотреть: x — влево по экрану, y — вверх; turn — сколько отдать повороту головы. */
  private look(x: number, y = 0, turn = 0.5): void { const g = this.s.to; g.gx = clamp(x, -1, 1); g.gy = clamp(y, -1, 1); g.hy = 0.05 + x * turn * 0.75; g.hp = y * turn * 0.35; }
  private lids(v: number): void { this.s.to.lidL = this.s.to.lidR = v; }
  /** Полезть за чем-то вниз: рука поднимается, обходит перила сзади и ныряет; к t1 выныривает тем же путём. */
  private under(i: 0 | 1, t0: number, t1: number, t: number, duck = 0): void { const S = i ? 1 : -1, sh = shoulder(this.P, i); if (!on(t0, t1 + 0.35, t)) return; if (on(t0 + 0.4, t1, t)) { this.hand(i, [S * 57, 9, sh[2] - 74], [S * 0.1, 0, -1], [S, 0.3, 0], 0.4, 0.3, 12); this.s.to.z = duck; } else this.hand(i, [S * 52, 15, sh[2] - 22], [S * 0.1, 0.3, -1], [S, 0.3, 0], 0.4, 0.3, 13); }
  private laugh(t: number, k = 1): void { const g = this.s.to, b = Math.sin(t * 13); g.squeeze = 1; g.open = 0.72 + b * 0.22 * k; g.smile = 1; g.shr = 3 + b * 2.4 * k; g.hp = 0.2 + b * 0.05; g.z = 1.5 + b * 1.6 * k; }
  private bitsAt(p: V3, n: number, k: Bit['k'], v: number): void { for (let i = 0; i < n; i++) { const a = this.rnd() * 6.283, q = v * (0.4 + this.rnd() * 0.6); this.bits.push({ p: [...p], v: [Math.cos(a) * q, (this.rnd() - 0.5) * q, Math.abs(Math.sin(a)) * q], t: 0, life: 0.5 + this.rnd() * 0.6, k }); } }

  private play(t: number): void {
    const g = this.s.to, was = t - 1 / 24, e = (x: number) => was < x && t >= x, P = this.P;
    if (this.act === 'застыла') { // улыбка исчезает, как только на неё посмотришь
      g.gx = 0; g.smirk = 0; g.smile = 0; g.hy = 0.05; this.lids(on(0, 0.8, t) ? -0.35 : 0.2); g.shr = on(0, 0.5, t) ? 4 : 0;
      if (t > 1.9) { g.smirk = 1.3; g.smile = 0.3; } if (on(2.5, 2.85, t)) g.lidR = 1;
    }
    if (this.act === 'кража') this.theft(t, e);
    if (this.act === 'тарелка') this.visit(t, e);
    if (this.act === 'торт') {
      if (on(0.6, 1.1, t)) { this.look(-0.6, -0.4, 0.4); this.lids(-0.3); }
      if (e(0.8)) this.cake = 0; if (e(1.25)) { this.cake = -1; this.splat(); this.s.hit('hp', 3.4); this.s.hit('y', -60); }
      if (on(1.25, 2.3, t)) { g.squeeze = 1; g.shr = 7; g.hp = 0.16; g.y = -8; g.smirk = 0; for (const i of [0, 1] as const) this.hand(i, [i ? 40 : -42, 40, 74], [i ? -0.2 : 0.2, 0.2, 1], [0, -1, 0.2], 0.25, 0.9, 15); }
      if (on(2.3, 4.2, t)) { g.lidL = -0.1; g.lidR = on(2.3, 2.9, t) ? 1 : -0.1; g.x = -13; g.lean = 0.12; g.hr = 0.2; g.hx = -7; g.gx = -0.6; g.hy = 0; g.smirk = 0; if (t > 3.4) { g.smile = 0.8; g.tongue = on(3.5, 3.95, t) ? 1 : 0; } } // выглядывает из-за крема
      if (on(4.2, 9, t)) { g.x = 8; g.lean = -0.1; this.look(-1, 0, 0.7); this.hand(1, [116, 44, 72], [1, 0.3, 0.2], [0, 0, 1], 0.2, 0.4, 10); g.smirk = 1; }
      const f = this.outer; if (on(5.1, 8.3, t)) this.outer = ease(5.1, 6.4, t) - ease(7.4, 8.3, t); else this.outer = 0; void f;
      if (on(5.4, 8.6, t)) this.look(-0.3, -0.1, 0.2); if (e(7)) this.crm = true;
      if (on(9, 12.6, t)) { const m = this.fp(-4, -24, 34); g.x = 2; this.hand(1, t < 9.9 ? [56, 56, 96] : add(m, [16, 8, -7]), [-1, -0.25, 0.3], [0.2, 0.7, 0.6], [0, 1.2, 1.3, 1.35], 0, 9); this.look(-0.4, -0.4, 0.5); g.smile = 0.9; }
      if (on(10.1, 11.2, t)) { g.open = 0.45; g.tongue = 0.9; g.squeeze = 0; this.lids(0.5); } if (e(10.9)) this.crm = false;
      if (on(11.2, 13.2, t)) { g.squeeze = 1; g.smile = 1; g.puff = 0.5 + Math.sin(t * 11) * 0.35; g.hr = Math.sin(t * 5) * 0.1; g.shr = 3; }
      if (t > 8) for (const b of this.blobs) b.v += 0.8 + b.r * 0.05;
    }
    if (this.act === 'шут') {
      const J = P.hands[1]; void J;
      if (on(0.4, 1.4, t)) this.look(-0.7, -0.8, 0.5);
      
      if (on(1.35, 14, t)) this.hand(1, on(1.35, 1.75, t) ? [72, 14, 52] : [50, 46, 66], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 11);
      this.under(1, 0.3, 1, t, -40); if (e(1.25)) this.jest = true; if (on(1, 1.35, t)) { g.z = -40; this.hand(1, [74, 9, -48], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 14); }
      if (on(1.7, 3, t)) { g.jp = -0.55 * Math.sin(clamp((t - 1.9) / 0.9) * 3.14); g.jy = 0; g.gx = -0.7; } // поклон публике
      if (on(3, 8.6, t)) g.jy = 0.95;
      if (on(3, 4.2, t)) { this.ja = 0.5 + Math.sin(t * 16) * 0.5; g.jr = Math.sin(t * 8) * 0.3; this.jo = 0.6; g.gx = 0; g.smirk = 0; g.hy = 0; } // пляшет, она держится
      if (on(4.2, 8.6, t)) { g.gx = on(4.6, 5.2, t) || on(6.2, 6.8, t) ? -1 : 0; g.hy = 0; g.smirk = 0; g.puff = ease(4.6, 8.2, t) * 1.1; g.shr = ease(5, 8.4, t) * 5; this.lids(-0.1 - ease(6, 8, t) * 0.25); }
      for (const a of [4.6, 5.8, 7]) if (on(a, a + 0.42, t)) { const m = this.fp(-14, -11, 38); this.goal[1].p = add(m, [20, 6, -26]); this.spd[1] = 17; if (on(a + 0.2, a + 0.42, t)) { g.hr = 0.12; g.hx = -3; } } // щёлк по носу
      if (on(5.2, 5.8, t) || on(6.4, 7, t)) { this.ja = 0.5 + Math.sin(t * 18) * 0.5; this.jo = 0.8 + Math.sin(t * 18) * 0.2; }
      if (on(8, 8.6, t)) { g.jp = 0; g.jy = 0.3; this.jo = 0; this.ja = 0; }
      if (e(8.6)) { this.s.hit('puff', -14); this.s.hit('hp', 5); } if (on(8.6, 12, t)) { this.laugh(t, t > 11 ? 0.5 : 1); g.puff = 0; g.jy = 0.2; g.jr = Math.sin(t * 13) * 0.35; this.jo = 0.7 + Math.sin(t * 13) * 0.3; this.ja = 0.6 + Math.sin(t * 13) * 0.4; if (on(9.4, 11.2, t)) { const q = Math.sin(t * 13); this.hand(0, [-36, 50, 24 + Math.max(0, q) * 9], [0.5, 0.6, -0.3], [0, 0.3, 1], 0.2, 0.3, 18); g.lean = 0.07; } } // хлопает по подлокотнику
      if (on(12, 12.7, t)) { this.lids(-0.35); g.gx = 0; g.hy = 0; g.smirk = 0; g.smile = 0; this.jo = 0; this.ja = 0; g.jy = 0; } // нас заметили
      if (on(12.7, 14, t)) { this.hand(1, t < 13.05 ? [70, 12, 48] : [74, 9, -48], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 13); if (t > 13.1) g.z = -40; g.gx = 0; g.hy = 0.05; g.smile = 0; } if (e(13.9)) this.jest = false; if (on(14, 14.35, t)) this.hand(1, [56, 13, 44], [0, 0.3, -1], [1, 0.3, 0], 0.4, 0.3, 13);
    }
    if (this.act === 'брови') {
      const [a, b] = this.brow, tip = (i: number, k: number): V3 => this.fp((i ? -1 : 1) * (EYE[0] - 7.6 + 15.2 * k), EYE[1] + 11.5 + (i ? this.brow[1].a * (2 * k - 1) * 3.4 : 0) + (1 - (2 * k - 1) ** 2) * 2.6, 24);
      const draw = (i: number, k: number): void => this.pen(tip(i, k), i ? [-28, 14, -21] : [-24, 14, -20]);
      if (on(0.3, 1.3, t)) this.look(0.5, -0.8, 0.5); if (e(1.15)) this.bristle = true;
      if (on(1.55, 2.1, t)) { this.hand(0, [-46, 48, 88], [0.4, 0, 1], [-0.5, 0.8, 0], [0.8, 0.9, 1, 1.1], 0, 9); this.look(0.8, 0.1, 0.4); g.smile = 0.7; }
      if (on(2.1, 3.7, t)) { draw(0, ease(2.6, 3.6, t)); a.k = ease(2.6, 3.6, t); g.gx = 0.3; g.gy = 1; g.hy = 0; this.lids(0.1); }
      b.a = -1.1; b.arch = 0.2; if (on(3.7, 5.4, t)) { draw(1, ease(4.2, 5.2, t)); b.k = ease(4.2, 5.2, t); g.gx = -0.1; g.gy = 1; g.hy = 0.3; this.lids(0.1); }
      if (on(5.4, 6.5, t)) { this.hand(0, [-50, 46, 70], [0.2, 0, 1], [-0.5, 0.8, 0], [0.8, 0.9, 1, 1.1], 0, 9); g.gx = 0; g.hy = 0.05; g.smile = 1; g.smirk = 1; }
      this.under(0, 0.3, 1.2, t, -26); this.under(0, 6.3, 7.4, t, -26); if (e(7.3)) this.bristle = false;
      if (on(6.5, 12, t)) { // ожили
        const w = Math.sin(t * 10); b.dz = on(6.5, 7.2, t) ? Math.abs(w) * 4 : b.dz * 0.8; a.dz = on(7.2, 7.9, t) ? Math.abs(w) * 4 : a.dz * 0.8; g.smirk = 0; g.gy = 0.9; g.gx = t < 7.2 ? -0.5 : 0.5; this.lids(-0.3); g.hy = 0;
        if (t > 8) { const k = ease(8, 9.6, t), c = Math.sin(t * 15); a.dx = b.dx = -7.4 * k; a.arch = 1 + c * 1.1 * (1 - k); b.arch = 0.6 + c * 1.1 * (1 - k); b.a = -1.1 * (1 - k); g.gx = 0; if (t > 9.6) { a.dz = b.dz = Math.abs(Math.sin(t * 9)) * 3; } } // ползут навстречу и целуются
      }
      if (on(10.4, 11, t)) { g.puff = 1; g.gy = 1; this.lids(0.2); } if (on(11, 11.6, t)) { g.puff = 0; g.round = 1; g.open = 0.5; g.hp = 0.12; g.gy = 1; }
      if (e(11.1)) { a.k = b.k = 0; this.moths = [0, 1].map((i) => ({ p: this.fp(i ? -11 : 11, 10, 29), v: [i ? 17 : -17, 10, 30] as V3, t: i * 0.7 })); } // сдула: улетели мотыльками
      if (on(11.1, 14, t)) { this.look(0.1 + Math.sin(t * 2.2) * 0.5, 1, 0.5); this.lids(0); g.smile = 0.8; }
    }
    if (this.act === 'сон') this.nap(t, e);
  }
  /** Догнать цель пружиной. */
  private chase(p: V3, v: V3, g: V3, w: number, z = 0.85): void { for (let i = 0; i < 5; i++) for (let a = 0; a < 3; a++) { v[a] += ((g[a] - p[a]) * w * w - 2 * z * w * v[a]) / 120; p[a] += v[a] / 120; } }
  /** Кисть с кисточкой: кончик в точке q. */
  private pen(q: V3, off: V3): void { this.hand(0, add(q, off), [0.62, -0.3, 0.72], [-0.45, 0.6, 0.5], [0.75, 0.85, 1.05, 1.2], 0, 12); this.tipTo = q; this.penOn = true; }
  private penOn = false;

  /** Вор спускается по верёвке, снимает с неё улыбку и прячет в сундучок. Она просыпается без рта, ловит верёвку, вытряхивает улыбку и сперва надевает её вверх ногами. */
  private theft(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, P = this.P, X = -52, Y = 48;
    if (e(0.7)) this.vor = { p: [X, Y, 246], v: [0, 0, 0], g: [X, Y, 246], w: 5, yaw: Math.PI / 2 - 0.5, roll: 0, hand: [X + 12, Y + 6, 250], hg: [12, 6, 4], hv: [0, 0, 0], hook: [0, 0, 0], foot: [0, 0, 0], end: [X - 9, Y - 3, 250], hold: false, box: 0, look: [0, 0], scare: 0, kick: 0, worn: 0, head: 0 };
    const v = this.vor, mouth = this.fp(0, -21.6, 23.5), M = headM(P);
    // она: дремлет, просыпается без улыбки
    if (on(0.2, 11.2, t)) { this.lids(t < 1.4 ? 0.6 : 1); g.hp = -0.1 + Math.sin(t * 1.6) * 0.03; g.hz = -2; g.hy = 0.05; g.smirk = 1; }
    if (v) {
      const face = (x: number): void => { v.yaw = mix(v.yaw, Math.PI / 2 + x, 0.16); }, z = [[0.7, 246], [1.5, 186], [2.6, 158], [3.6, 131]].reduce((a, [q, h]) => (t >= q ? h : a), 246);
      v.w = 4.6; v.g = [X, Y, z]; v.scare = 0; v.look = [0, 0]; v.kick = Math.abs(v.v[2]) > 12 ? Math.sin(t * 9) : 0; v.hg = [11, 6, 6]; face(-0.45);
      if (on(4.6, 6, t)) { face(0); v.hg = [5, 15, 21]; v.look = [0, 0]; v.head = Math.sin(t * 5) * 0.05; } // «тс-с»
      if (on(6, 6.7, t)) { v.g = [X - 6, Y, 131]; face(-0.9); v.look = [-1, 0]; }
      if (on(6.7, 8.7, t)) { v.w = 4; face(-1.05); v.look = [-1, 0]; v.g = t < 7.9 ? [-33, Y + 9, 123] : [-51, Y + 5, 130]; v.hg = t < 7.05 ? [14, 7, 0] : sub(add(mouth, [-7, 5, 1]), v.p); if (t > 7.8) v.hg = [17, 4, -3]; }
      if (e(7.7)) { this.none = 1; this.grin = { c: mouth, m: M, w: 1, up: 1 }; }
      if (on(7.7, 8.7, t) && this.grin) { const d = sub(v.hand, mouth), l = Math.max(8, len(d)), s = norm([-d[0], -d[1], -d[2]]), f = norm(add([0, 1, 0], s, -s[1])); this.grin.c = mixV(mouth, v.hand, 0.5); this.grin.m = { f, s: [-s[0], -s[1], -s[2]], u: [s[1] * f[2] * -1 + s[2] * f[1], s[2] * f[0] * -1 + s[0] * f[2], s[0] * f[1] * -1 + s[1] * f[0]] }; if (this.grin.m.u[2] < 0) this.grin.m.u = [-this.grin.m.u[0], -this.grin.m.u[1], -this.grin.m.u[2]]; this.grin.w = clamp(l / 18, 1, 2.6); g.hx = -5; g.hr = 0.1; }
      if (e(8.7)) { this.s.hit('hx', 70); v.v[0] -= 60; this.bitsAt(mouth, 6, 'искра', 40); }
      if (on(8.7, 11.7, t)) { v.g = [X, Y, 131]; face(on(9.4, 11, t) ? 0 : -0.3); v.hg = t < 9.6 ? [13, 11, 24] : t < 9.9 ? [6, 15, 20] : t < 10.5 ? [15, 9, 8] : t < 10.8 ? [6, 15, 20] : [15, 8, -1]; v.look = t < 9.7 ? [-0.8, 0.8] : t > 10.7 ? [-1, -1] : [0, 0]; v.box = on(10.8, 11.5, t) ? 1 : 0; }
      if (on(8.7, 9.8, t) || on(10.6, 11.3, t)) if (this.grin) { this.grin.c = add(v.hand, [1, 4, 5]); this.grin.m = basis(Math.PI / 2, 0, Math.sin(t * 6) * 0.12); this.grin.w += (1 - this.grin.w) * 0.4; }
      if (e(9.8)) { this.grin = null; v.worn = 1; } if (e(10.6)) { v.worn = 0; this.grin = { c: v.hand, m: basis(Math.PI / 2), w: 1, up: 1 }; } if (e(11.3)) this.grin = null; // примерил и спрятал
      v.head = on(9.8, 10.6, t) ? Math.sin((t - 9.8) * 8) * 0.2 : v.head * 0.8;
      if (on(11.7, 15, t)) { v.g = [X, Y, 131 + ease(12, 15, t) * 12]; face(-0.2); v.look = [0, 1]; v.kick = Math.sin(t * 7); v.hg = [9, 4, 22 + Math.sin(t * 7) * 6]; }
      if (on(15, 16.4, t)) { face(-0.6); v.look = [-1, 0]; v.scare = 1; v.kick = 0; v.hg = [14, 9, 18 + Math.sin(t * 12) * 3]; } // поймали взглядом: машет ручкой
      const grab = on(17.2, 21.8, t); v.hold = grab && t > 17.35;
      if (on(16.4, 17.35, t)) { v.g = [X, Y, 172]; v.w = 5; v.scare = 1; v.kick = Math.sin(t * 16); face(-0.2); v.hg = [8, 3, 28 + Math.sin(t * 16) * 6]; }
      if (on(17.35, 21.8, t)) { const q = on(18.1, 20, t) ? Math.sin((t - 18.1) * 10.5) : 0; v.w = 9; v.g = [X + q * 2, Y, 138 + q * 9]; v.scare = 1.2; face(-0.35 + q * 0.2); v.look = [-1, -0.8]; v.hg = [13, 6, 14 - q * 9]; v.kick = q; v.box = on(19.1, 20.4, t) ? 1 : 0; v.head = q * 0.12; }
      if (t > 21.8) { v.w = 4; v.g = [X, Y, 262]; v.scare = 1; v.kick = Math.sin(t * 15); face(-0.1); v.look = [0, 1]; v.hg = [7, 3, 27 + Math.sin(t * 15) * 6]; }
      this.chase(v.p, v.v, v.g, v.w); this.chase(v.hand, v.hv, add(v.p, v.hg), 13); if (on(7.3, 8.7, t)) v.hand = mixV(v.hand, add(v.p, v.hg), 0.4);
      const top: V3 = [X - 8, Y - 3, 262], d = norm(sub(add(v.p, [-9, -3, 30]), top)); v.roll = clamp((v.p[0] - X) * 0.012, -0.3, 0.4) * -1; v.hook = add(add(v.p, [-8, -1, 33]), [0, 0, v.kick * 2]); v.foot = add(v.p, [-6 - d[0] * 6, 2, -21]);
      const hang: V3 = this.vor!.hold ? add(this.fist(0), [2, 1, -26]) : [v.foot[0] - v.v[0] * 0.12, Y, v.foot[2] - 34 - Math.min(8, Math.abs(v.v[2]) * 0.03)]; v.end = mixV(v.end, hang, 0.35);
      if (e(24.2)) this.vor = null;
    }
    // она без улыбки
    if (on(11.2, 12.4, t)) { this.lids(on(11.7, 11.85, t) ? 1 : 0.2); g.gx = 0; g.hy = 0.05; }
    if (on(12.4, 15, t)) { this.lids(t > 13.6 ? -0.4 : 0); g.gx = 0; g.gy = t < 13.4 ? -0.7 : 0; g.shr = t > 13.6 ? 4 : 0; const k = Math.sin((t - 12.4) * 5) * 3; this.hand(1, add(this.fp(-2, -21, 32), [17 + k, 9, -20]), [-0.62, -0.35, 0.72], [0.35, 0.8, 0.3], [0.12, 0.2, 0.3, 0.4], 0.3, 8); } // нащупывает рот, а его нет
    if (on(15, 21.8, t)) { this.look(1, t < 16.4 ? 0.2 : 0.35, 0.75); this.lids(t < 16.4 ? -0.35 : 0.12); }
    if (on(16.2, 21.8, t) && v) { // рука хватает верёвку под ним и трясёт
      const q = on(18.1, 20, t) ? Math.sin((t - 18.1) * 10.5) : 0; this.hand(0, t < 16.9 ? [-46, 52, 82] : [-45, 47, 90 + q * 9], [-0.74, 0.1, 0.55], [0.12, 0.97, 0.1], t < 17.2 ? 0.25 : 0.9, 0.3, t < 17.3 ? 9 : 22); if (t > 17.2) { this.pin[0] = [-45, 46, 90 + q * 9]; this.grip[0] = this.ropes(); g.shr = q * 1.5; g.z = q; } }
    const palm = (): V3 => { const h = P.hands[1], M2 = norm(h.to); return add(add(h.p, M2, 10), norm(h.back), -6.5); };
    if (on(18.8, 23.2, t)) { this.hand(1, [27, 54, 66], [-0.8, 0.45, 0.3], [0.1, -0.42, -0.9], [0.1, 0.14, 0.2, 0.26], 0.8, 8); }
    if (e(19.5) && v) { this.grin = { c: add(v.p, [12, 5, 4]), m: basis(Math.PI / 2), w: 1, up: 1 }; this.fall = [...this.grin.c]; this.bitsAt(this.grin.c, 6, 'искра', 40); }
    if (on(19.5, 22, t) && this.grin) { const k = clamp((t - 19.5) / 2.5), q = palm(), w = Math.sin(k * 9.5) * (1 - k); this.grin.c = [mix(this.fall[0], q[0], ease(0, 0.85, k)) + w * 9, mix(this.fall[1], q[1], k) + 6 * Math.sin(k * 3.14), mix(this.fall[2], q[2], k * k * 0.6 + k * 0.4) + Math.sin(k * 3.14) * 16]; this.grin.m = basis(Math.PI / 2, 0, w * 0.9 + k * Math.PI); } // порхает, как листок, и ложится вверх ногами
    if (on(20.6, 23.3, t)) { this.look(-0.25, -0.7, 0.6); this.lids(0.1); }
    if (on(22, 23.75, t) && this.grin) { this.grin.c = add(palm(), [0, 2, 3.5 * (1 - ease(23.1, 23.5, t))]); this.grin.m = basis(Math.PI / 2, 0, Math.PI); this.grin.w = 1 - ease(23.2, 23.6, t) * 0.45; }
    if (on(23.2, 24.5, t)) { this.hand(1, add(this.fp(-1, -33, 30), [6, 3, -4]), [-0.32, -0.1, 1], [0.1, 1, -0.1], 0.1, 0.3, 8); g.gx = 0; g.hy = 0.05; g.smirk = 0; g.smile = -1.9; } // пришлёпнула
    if (e(23.7)) this.grin = null; if (e(24)) this.none = 0;
    const flip = ease(26.6, 27.6, t); if (on(24, 27.7, t)) { g.smirk = 0; g.smile = mix(-1.9, 0.3, flip); }
    if (on(24.6, 26, t)) { this.lids(0.05); g.gx = 0; g.gy = t > 25.3 ? -1 : 0; g.hy = 0.05; g.hr = t > 25.3 ? 0.1 : 0; } // что-то не то
    if (on(25.8, 28, t)) { const a = mix(-0.75, 0.5, flip); this.hand(1, add(this.fp(-10, -21.6 + Math.sin(a) * 5, 30), [21, 4, -17]), [-0.68, -0.25, 0.68], [0.3, 0.85, 0.4], [0.12, 0.85, 1.1, 1.2], 0, 9); g.gy = -0.8; g.gx = -0.3; this.lids(0.15); g.hr = mix(0.1, 0, flip); } // перевернула за уголок
    if (on(28, 30.4, t)) { g.smirk = 1.4; g.smile = 0.45; g.gx = 0; g.hy = 0.05; if (on(29, 29.5, t)) g.lidR = 1; }
  }
  private fall: V3 = [0, 0, 0];
  private ropes(): Prim[] { const v = this.vor!; return rope([[-60, 45, 262], v.hook, v.foot, ...(v.hold ? [this.fist(0)] : []), v.end]); }
  /** Середина кулака: через неё проходит то, что она держит. */
  private fist(i: 0 | 1): V3 { const h = this.P.hands[i]; return add(add(h.p, norm(h.to), 13), norm(h.back), -6.2); }

  /** Тарелка крадёт гору. Она хватает воришку за край, держит двумя руками, стучит по стеклу, вытряхивает гору, запускает тарелку и ставит гору на место. */
  private visit(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, P = this.P, far = (x: number, z: number): V3 => [x, -300, z], K = 1.62;
    if (e(0.2)) this.ship = { p: far(230, 330), v: [0, 0, 0], g: far(230, 330), w: 3, j: 0, m: basis(Math.PI / 2), k: K, spin: 0, gas: 0, al: { up: 0, x: 0, hands: 0, scare: 0, look: 0, hide: 0 } };
    const u = this.ship; if (u) {
      const A = u.al, T = this.T; let pitch = -0.12, roll = Math.sin(t * 2) * 0.1; u.spin += u.j ? 0.05 : 0.12; A.scare = A.hands = A.hide = A.up = A.x = A.look = 0; u.gas = 0;
      const hover = far(123, 236 + Math.sin(t * 2.4) * 4);
      if (t < 7) { u.w = 2.6; u.g = hover; }
      this.beam = on(2.8, 6, t) ? 1 : 0; if (this.beam) u.gas = 1; if (on(3.2, 6, t)) { const k = ease(3.2, 6, t); this.peak = { s: 1 - k * 0.94, x: 220 + Math.sin(t * 5) * 1.4 * k, y: mix(154, 76, k * k) }; } if (e(6.02)) this.peak.s = 0;
      if (on(6.4, 8, t)) { const k = ease(6.4, 8, t); u.p = add(mixV(hover, [46, 50, 142], k), [Math.sin(k * 3.14) * -14, 0, Math.sin(k * 3.14) * 22]); u.v = [0, 0, 0]; roll = Math.sin(k * 6.28) * 0.35; pitch = -0.12 - k * 0.25; A.up = 0.5; } // проплывает мимо неё
      if (t >= 8) { // в руках
        const pull = on(8, 9.8, t) ? Math.sin((t - 8) * 9) * 2.4 : 0; u.j = 1; u.w = 9; pitch = -0.42; roll = 0; A.look = 1;
        if (t < 9.8) { u.g = [48 + pull * 0.6, 50, 143 + pull]; roll = -0.3 + pull * 0.05; A.scare = 1; A.hands = 1; A.look = -1; u.spin += 0.2; u.gas = 1; }
        else u.g = [3, 62, 84];
        if (on(10.6, 13.6, t)) { A.hands = 1; A.look = 0; A.up = 0.4; A.scare = 0.3; }
        for (const q of [12, 12.45, 12.9]) if (on(q, q + 0.24, t)) { A.hide = 1; A.scare = 1; A.hands = 0; }
        if (on(13.8, 16.4, t)) { const q = Math.sin((t - 13.8) * 12) * ease(13.8, 14.2, t); u.g = [3, 60, 88 + q * 9]; u.w = 30; A.up = 0.7 - q * 1.1; A.x = Math.sin(t * 9) * 1.4; A.scare = 1; roll = Math.sin(t * 7) * 0.12; A.hands = 0.5 - q * 0.5; u.gas = t > 15.2 ? 1 : 0; }
        if (on(16.4, 17.9, t)) { A.scare = 0.6; A.x = Math.sin(t * 6) * 0.8; } // голова кругом
        if (on(17.9, 18.7, t)) { const k = ease(17.9, 18.7, t); u.g = [mix(3, -14, k), 62, 90]; u.w = 8; roll = 0.25 * k; }
        if (on(18.7, 19.05, t)) { u.g = [50, 56, 112]; u.w = 11; roll = -0.3; A.scare = 1; }
        if (t >= 19.05) { u.g = [125, -620, 330]; u.w = 2.2; u.spin += 0.8; A.scare = 1; A.hands = 1; roll = Math.sin(t * 6) * 0.4; } // улетела, кувыркаясь
      }
      if (!on(6.4, 8, t)) this.chase(u.p, u.v, u.g, u.w, t > 13.8 && t < 16.4 ? 1 : 0.85); u.m = basis(Math.PI / 2, pitch, roll); void T;
      // хват: ладони снизу-сбоку, пальцы ложатся на край
      const hold = (i: 0 | 1): void => { const S = i ? 1 : -1, a = t < 9.8 ? mix(0.7, 0.12, ease(9.2, 9.8, t)) : 0.12, rim = add(u.p, dir(u.m, [Math.sin(a) * 13 * K, -S * Math.cos(a) * 13 * K, -1.5 * K])); this.pin[i] = add(rim, [S * 8.5 * Math.cos(a), 6 * Math.sin(a) + 1, -17]); this.hand(i, this.pin[i]!, [-S * 0.22, 0.12, 1], [S * 0.8, 0.6, 0.1], 0.6, 0.55, 14); this.grip[i] = saucer(u).filter((p) => p.g === 'тарелка'); };
      if (on(8, 19.05, t)) hold(1); if (on(10.4, 11.5, t) || on(13.4, 17.8, t)) hold(0);
      if (on(11.5, 13.4, t)) { const q = [12, 12.45, 12.9].some((a) => on(a, a + 0.2, t)) ? 1 : 0, d = at(u.p, u.m, [3, 7 * K, 8 * K]); this.hand(0, add(d, [-22 - (1 - q) * 11, 5, 8 + (1 - q) * 9]), [0.86, 0.05, -0.38], [-0.3, 0.5, 0.8], [0.62, 1.2, 1.3, 1.35], 0.1, 16); } // тук-тук по стеклу
      if (e(8)) { this.s.hit('lean', -0.8); this.bitsAt(u.p, 8, 'искра', 60); }
      if (e(15.2)) { this.rock = { p: at(u.p, u.m, [0, 0, -14 * K]), h: 23, vz: 0, tilt: 0.2 }; this.bitsAt(this.rock.p, 8, 'пыль', 40); }
      if (e(21)) { for (let i = 0; i < 6; i++) this.bits.push({ p: [...u.p], v: [Math.cos(i * 1.05) * 60, 0, Math.sin(i * 1.05) * 60], t: 0, life: 0.45, k: 'искра' }); this.ship = null; }
    }
    // она
    if (on(1.4, 2.8, t)) g.gx = -1; if (on(3.6, 6.4, t)) { this.look(-1, 0.4, 0.35 + ease(4, 5, t) * 0.7); this.lids(t > 4.8 ? -0.35 : 0.12); g.smirk = 0; if (t > 4.8) { g.open = 0.3; g.round = 1; } }
    if (on(6.4, 8, t)) { this.look(-0.8, 0.7, 0.6); this.lids(0.12); g.smirk = 0.4; } if (on(7, 8, t)) this.hand(1, [58, 42, 104], [0, 0.3, 1], [0.6, 0.7, 0.2], 0.15, 0.9, 9); // ждёт с поднятой рукой
    if (on(8, 9.8, t)) { this.look(-0.75, 0.6, 0.55); g.smile = 0.7; g.lean = -0.04; }
    if (on(9.8, 13.8, t)) { this.look(-0.1, -1, 0.75); this.lids(0.12); g.smirk = t > 12 ? 1 : 0; g.hz = -2; }
    if (on(13.8, 16.4, t)) { const q = Math.sin((t - 13.8) * 12); g.shr = 2 + q * 1.5; g.z = q; this.look(0, -0.7, 0.5); this.lids(0.25); g.smile = 0.6; }
    if (on(16.4, 17.9, t)) { this.look(0.1, -1, 0.95); this.lids(-0.1); g.smile = 0.8; } // гора выпала
    if (on(17.9, 18.7, t)) { this.look(0.2, -0.5, 0.4); g.yaw = 0.12; } if (on(18.7, 20.2, t)) { this.look(-1, 0.5, 0.75); g.smile = 1; g.yaw = -0.1; } if (on(19.05, 19.6, t)) this.hand(1, [62, 52, 100], [0.4, 0.3, 0.8], [0.2, 0.6, 0.7], 0.1, 0.6, 12);
    if (on(17.8, 23.4, t)) this.hand(0, [-36, 46, 31], [0.9, 0.25, -0.32], [0.2, 0.6, 0.8], [0.16, 0.2, 0.24, 0.3], 0.3, 8);
    const r = this.rock; if (r) {
      const FL = 14.5; if (t < 20.6) { r.vz -= 330 / 24; r.p[2] += r.vz / 24; r.p[1] += (44 - r.p[1]) * 0.16; r.p[0] += (13 - r.p[0]) * 0.1; r.tilt *= 0.9; if (r.p[2] < FL) { r.p[2] = FL; if (r.vz < -30) { this.bitsAt(add(r.p, [0, 6, 2]), 7, 'пыль', 50); r.vz *= -0.32; r.tilt = 0.14; } else r.vz = 0; } }
      else { const g1: V3 = t < 21.2 ? [13, 44, FL] : t < 22.8 ? [14, 60, 70] : [55, 32, 106]; r.p = mixV(r.p, g1, t < 21.2 ? 0 : 0.1); r.tilt = on(21.8, 22.6, t) ? Math.sin(t * 9) * 0.12 : 0; }
      if (on(19.9, 24.1, t)) { const k = ease(20, 20.6, t), up = ease(22.8, 23.6, t); const o: V3 = [mix(24, 21, up) + (1 - k) * 10, mix(2, 5, up), mix(25, 1, up) + (1 - k) * 12]; this.hand(1, add(r.p, o), [mix(-0.85, -1, up), 0.06, mix(-0.5, 0.5, up)], [-0.25 * (1 - up), 0.7, mix(0.7, 0.4, up)], 0.4, 0.3, 14); if (t > 20.5) { this.pin[1] = add(r.p, o); this.grip[1] = mountain(r.p, r.h, r.tilt); } }
      if (e(24.1)) { this.rock = null; this.peak = { s: 0.5, x: 220, y: 154 }; for (let i = 0; i < 20; i++) this.bits.push({ p: [92 + this.rnd() * 66, -300, 106 + this.rnd() * 8], v: [(this.rnd() - 0.5) * 70, 0, 20 + this.rnd() * 34], t: 0, life: 0.9, k: 'пыль' }); }
    }
    if (on(20, 21.2, t)) { this.look(-0.2, -1, 0.8); g.smile = 0.4; } if (on(21.2, 22.8, t)) { this.look(-0.4, -0.35, 0.6); this.lids(0.15); g.smirk = 1.2; } if (on(22.8, 24.8, t)) { this.look(-1, 0.05, 0.75); this.lids(0.2); }
    if (on(24.1, 24.8, t)) { const k = clamp((t - 24.1) / 0.6); this.peak = { s: 0.5 + 0.5 * (1 - (1 - k) ** 3) + Math.sin(k * 3.14) * 0.09, x: 220, y: 154 }; } if (e(24.8)) this.peak = { s: 1, x: 220, y: 154 };
    if (on(24.1, 24.7, t)) this.hand(1, [74, 36, 92], [-0.2, 0.2, 1], [0.6, 0.7, 0.2], 0.1, 0.8, 9);
  }

  /** Хочет спать, а позировать надо: рисует глаза прямо на веках и засыпает с «открытыми». */
  private nap(t: number, e: (x: number) => boolean): void {
    const g = this.s.to;
    if (on(0.3, 2.4, t)) { const k = Math.sin(clamp((t - 0.3) / 2.1) * 3.14); g.open = k; g.round = k * 0.5; this.lids(0.36 + k * 0.64); g.hp = 0.16 * k; g.shr = 5 * k; g.smirk = 0; this.hand(0, add(this.fp(3, -26, 42), [-15, 5, -13]), [0.62, -0.1, 0.8], [-0.35, 1, 0.1], 0.12, 0.2, 8); }
    if (on(2.4, 3.1, t)) this.look(1, 0, 0.6); if (on(3.1, 3.8, t)) this.look(-1, 0, 0.6);
    this.under(0, 3.6, 4.7, t, -26); if (e(4.6)) this.bristle = true;
    if (on(4.95, 6, t)) { this.hand(0, [-46, 48, 88], [0.3, 0.1, 1], [-0.5, 0.8, 0], [0.75, 0.85, 1.05, 1.2], 0, 9); this.look(0.8, 0, 0.35); g.smile = 0.7; }
    const spot = (i: number, k: number): V3 => { const a = k < 0.45 ? -Math.PI + (k / 0.45) * 6.283 : k * 20, r = k < 0.45 ? 1 : 0.45, S = i ? -1 : 1; return this.fp(S * EYE[0] + S * Math.cos(a) * 6.4 * r, EYE[1] + Math.sin(a) * 4 * r, 25); };
    for (const i of [0, 1] as const) { const a = 6 + i * 3.1, k = ease(a + 0.7, a + 2.8, t); if (on(a, a + 3.1, t)) { this.pen(spot(i, k), i ? [-29, 14, -22] : [-24, 14, -21]); g[i ? 'lidR' : 'lidL'] = 1; g[i ? 'lidL' : 'lidR'] = i ? 1 : -0.1; g.gx = 0.5; g.gy = 0.6; g.hy = i ? 0.3 : 0; g.hr = i ? -0.05 : 0.05; g.smirk = 0.3; this.painted[i] = Math.max(this.painted[i], k); } }
    if (on(12.2, 13, t)) this.hand(0, [-50, 46, 74], [0.2, 0.1, 1], [-0.5, 0.8, 0], [0.75, 0.85, 1.05, 1.2], 0, 9); this.under(0, 12.8, 13.8, t, -20); if (e(13.6)) this.bristle = false;
    if (on(9, 21.4, t)) { this.lids(1); if (t < 12.1) { /* второй глаз ещё рисует */ } else { g.gx = 0; g.hy = 0.05; g.smirk = 1.2; g.smile = 0.5; } }
    if (on(14.4, 20.6, t)) { const k = ease(14.4, 15.6, t), d = ease(16.4, 20.2, t); g.smirk = 0.6; g.hr = -0.15 * k - d * 0.14; g.hx = 7 * k + 4 * d; g.hz = -3 * k - d * 6; g.hp = -0.08 * k + Math.sin(t * 1.9) * 0.03; this.hand(1, add(this.fp(-20, -37, 27), [4, 1, -3]), [-0.18, -0.05, 1], [0.75, 0.6, 0], [0.3, 0.36, 0.42, 0.5], 0.3, 8); g.lean = -0.06 * k; }
    if (t > 15.8 && t < 20.6) { const q = ((t - 15.8) / 1.9) % 1; this.bub = t > 18.6 ? 3 + 11 * ease(18.6, 20.5, t) : 7 * Math.sin(q * 3.14) + 1; } else this.bub = 0;
    if (on(20.6, 21.4, t)) { g.z = -24; g.hz = -8; g.hp = -0.3; g.hx = 10; g.lean = -0.16; g.hr = -0.16; this.hand(1, [58, 48, 44], [-0.2, 0.7, -0.2], [0, 0.3, 1], 0.3, 0.4, 11); } if (e(20.6)) this.bitsAt(this.fp(0, -13, 34), 7, 'искра', 34);
    if (on(21.4, 22.1, t)) { g.hz = 6; g.z = 5; g.shr = 6; g.hp = 0.08; }
    if (on(21.4, 24, t)) { this.lids(-0.4); g.smirk = 0; g.gx = t < 22.2 ? 0 : t < 22.8 ? 1 : t < 23.4 ? -1 : 0; g.hy = 0.05; g.shr = 4; g.open = t < 22.2 ? 0.3 : 0; if (on(23.5, 23.75, t)) this.lids(1); } // подскочила; моргнула — а там нарисованные
    if (on(24, 26.2, t)) { const q = Math.sin(t * 9) * 3; g.squeeze = on(24.6, 26, t) ? 1 : 0; for (const i of [0, 1] as const) this.hand(i, add(this.fp((i ? -1 : 1) * (EYE[0] + 1) + q, EYE[1] - 3, 33), [(i ? 1 : -1) * (t < 24.5 ? 34 : 11), 5, t < 24.4 ? -34 : -11]), [i ? -0.5 : 0.5, -0.1, 0.85], [i ? 0.25 : -0.25, 1, 0.1], [1.2, 1.25, 1.3, 1.35], 0.2, 9); } if (e(25.6)) this.painted[0] = this.painted[1] = 0; // стёрла кулаками
  }
  private tipTo: V3 = [0, 0, 0];
  private splat(): void { for (let i = 0; i < 24; i++) { const a = this.rnd() * 6.283, d = Math.sqrt(this.rnd()) * 34, far = i > 17; this.blobs.push({ x: 158 + Math.cos(a) * (far ? 46 : d), y: 116 + Math.sin(a) * (far ? 44 : d), r: far ? 2.6 + this.rnd() * 2 : 7 + this.rnd() * 7, v: far ? 2 : 3 + this.rnd() * 7, pink: i % 7 === 3 }); } }
  private small(t: number): void {
    const g = this.s.to, w = this.little;
    if (w === 'косится' && on(0.5, 2.6, t)) { g.gx = on(0.5, 1.5, t) ? 1 : -1; } if (w === 'подмигнула' && on(1.2, 1.6, t)) { g.lidR = 1; g.smirk = 1.4; } if (w === 'язык' && on(0.6, 2.7, t)) { g.gx = 0; g.hy = 0.05; g.open = 0.4; g.tongue = on(0.8, 2.5, t) ? 1 : 0; g.smile = 0.7; g.hr = 0.08; if (on(1.4, 2.4, t)) g.lidR = 1; }
    if (w === 'чешет нос' && on(0.4, 2.1, t)) { this.hand(0, add(this.fp(4, -13, 38), [-13, 5, -14 + Math.sin(t * 19) * 1.6]), [0.6, -0.2, 0.8], [-0.4, 0.8, 0.2], [0.1, 1.2, 1.3, 1.3], 0.1, 11); g.gx = 0.1; g.gy = -0.6; }
  }
  private pole(i: number): V3 { return [i ? 0.8 : -0.8, -0.3, -0.55]; }
  private body(dt: number): void {
    const s = this.s, P = this.P; s.step(dt); const q = s.now;
    P.o = [q.x, q.y, q.z]; P.yaw = YAW + q.yaw; P.lean = q.lean; P.h = [q.hx, 0, q.hz]; P.hy = Math.PI / 2 + q.hy; P.hp = q.hp; P.hr = q.hr + q.lean * 0.5; P.shr = q.shr; P.breath = Math.sin((this.T / ROUND) * 2 * Math.PI) * 0.7;
    const F = P.face; F.lid = [q.lidL, q.lidR]; if (this.blink >= 0) { const b = Math.sin(this.blink * Math.PI); F.lid = [mix(q.lidL, 1, b), mix(q.lidR, 1, b)]; }
    F.gx = q.gx; F.gy = q.gy; F.smile = q.smile; F.smirk = q.smirk; F.open = Math.max(0, q.open); F.round = q.round; F.puff = Math.max(-0.1, q.puff); F.squeeze = q.squeeze; F.painted = this.painted; F.brow = this.brow; F.tongue = Math.max(0, q.tongue); F.none = this.none;
    const hard = [...body(P).filter((p) => p.g === 'тело'), ...head(P)];
    for (const i of [0, 1] as const) {
      const h = P.hands[i], g = this.goal[i], w = this.spd[i], v = this.hv[i], at0 = add(h.p, this.push[i], -1); let p = at0;
      for (let k = 0; k < 2; k++) { for (let a = 0; a < 3; a++) v[a] += ((g.p[a] - p[a]) * w * w - 1.8 * w * v[a]) * dt / 2; p = add(p, v, dt / 2); }
      const cap = w * 21, sp = len(v); if (sp > cap) for (let a = 0; a < 3; a++) v[a] *= cap / sp;
      if (this.pin[i]) this.pinAt[i] = this.pin[i]!; this.pk[i] = clamp(this.pk[i] + (this.pin[i] ? dt / 0.2 : -dt / 0.25)); if (this.pk[i] > 0) { const k = this.pk[i], q2 = k * k * (3 - 2 * k); p = mixV(p, this.pinAt[i], this.pin[i] ? q2 : 0); if (this.pin[i] && k === 1) for (let a = 0; a < 3; a++) v[a] = 0; }
      const r = clamp(w * 0.028, 0.15, 0.5), R = this.raw[i]; R.to = norm(mixV(R.to, norm(g.to), r)); R.back = norm(mixV(R.back, norm(g.back), r)); h.to = R.to; const gc = this.grip[i] ? wrap(h, i ? 1 : -1, this.grip[i]!) : g.curl; h.curl = h.curl.map((c, k) => mix(c, gc[k], r + 0.1)) as Hand['curl']; h.thumb = mix(h.thumb, g.thumb, r);
      { const y = p[1] + h.to[1] * 7 - 33, z = p[2] + h.to[2] * 7 - 8, q = hyp(y, z) || 1; if (q < 14) p = add(p, [0, (y / q) * (14 - q), (z / q) * (14 - q)]); }
      const sh = shoulder(P, i), out = putHand(p, sh, UP + LOW - 1, 5.5, hard); this.push[i] = mixV(this.push[i], sub(out, p), 0.6); h.p = add(p, this.push[i]);
      const d = sub(h.p, sh), l = len(d); if (l > UP + LOW - 0.5) { h.p = add(sh, d, (UP + LOW - 0.5) / l); this.push[i] = sub(h.p, p); }
      const S = i ? 1 : -1, e = putElbow(sh, h.p, UP, LOW, 9, this.pole(i), this.ea[i], hard.filter((o) => o.g !== 'тело' || o.c[2] < P.o[2] + 62), (x) => { const q = strain(x, sh, h.p, R.to, R.back, S); return 70 * Math.max(0, q.bend - BEND * 0.8) ** 2 + 16 * Math.max(0, Math.abs(q.twist) - TWIST * 0.85) ** 2; }); this.ea[i] = e.a; P.el[i] = e.e;
      const q = human(e.e, sh, h.p, R.to, R.back, S, R.tw); h.to = q.to; h.back = q.back; R.tw = q.twist;
    }
    // концы кудрей лежат на груди и чуть отстают от головы
    const B = bodyM(P), c = headC(P), M = headM(P), D = [[10, 25.5, 92], [15, 25, 81], [19, 24, 70], [22, 22.5, 61]];
    for (const i of [0, 1]) { const S = i ? -1 : 1, root = at(c, M, [8.5, 25 * S, -25]), rest = add(at(P.o, B, [5, 0, 134]), [0, 0, 0]), d = sub(root, at(rest, basis(Math.PI / 2 + 0.2), [8.5, 25 * S, -25])); let last = root;
      P.hem[i] = D.map(([f, a, u], j) => { const goal = add(at(P.o, B, [f, a * S, u + P.breath * 0.6]), d, [0.72, 0.5, 0.32, 0.18][j]); let v = P.hem[i][j] ? mixV(P.hem[i][j], goal, [0.7, 0.55, 0.44, 0.36][j]) : goal; const x = sub(v, last), l = len(x), mx = [21, 14, 14, 12][j]; if (l > mx) v = add(last, x, mx / l); last = v; return v; }); }
  }
  tick(): void {
    this.n++; this.T = this.n / 24; const dt = 1 / 24, edge = this.n % (ROUND * 24) === 0; this.home = false;
    if (edge && !this.act) { this.home = this.calm(); if (this.home) this.choose(); }
    this.s.rest(); this.goal = [HOME[0], HOME[1]]; this.spd = [8, 8]; this.penOn = false; this.grip = [null, null]; this.pin = [null, null];
    if (this.act) { const t = (this.n - this.at0) / 24; if (t > ACTS[this.act]) this.stop(); else this.play(t); } else if (this.little) this.small((this.n - this.little0) / 24);
    if (this.blink >= 0) { this.blink += dt / 0.26; if (this.blink > 1) this.blink = -1; } else if (--this.blinkAt < 0 && this.n % 96 > 10 && this.n % 96 < 80) { this.blink = 0; this.blinkAt = 55 + this.rnd() * 90; }
    this.body(dt);
    if (this.cake >= 0) this.cake += dt / 0.45;
    for (const b of this.blobs) { b.v = Math.min(b.v, 150); b.y += b.v * dt * (0.4 + b.r * 0.08); if (this.outer > 0.75) { const q = this.tipPx(); if (hyp(b.x - q[0], b.y - q[1]) < 17) b.r *= 0.72; } } this.blobs = this.blobs.filter((b) => b.y < H + b.r * 2 && b.r > 1.2);
    for (const m of this.moths) { m.t += dt; m.p = add(m.p, [m.v[0] + Math.sign(m.v[0]) * Math.abs(Math.sin(m.t * 5)) * 22, m.v[1], m.v[2] + Math.cos(m.t * 7) * 22], dt); } this.moths = this.moths.filter((m) => m.p[2] < 225);
    for (const b of this.bits) { b.t += dt; b.v[2] -= (b.k === 'пыль' ? 30 : 120) * dt; b.p = add(b.p, b.v, dt); } this.bits = this.bits.filter((b) => b.t < b.life);
  }
  private calm(): boolean { const q = this.s, P = this.P; return (Object.keys(DEF) as K[]).every((k) => Math.abs(q.now[k] - DEF[k][0]) < (['x', 'y', 'z', 'hx', 'hz', 'shr'].includes(k) ? 0.4 : 0.05)) && [0, 1].every((i) => len(sub(P.hands[i].p, HOME[i].p)) < 1.6 + len(this.push[i])) && !this.bits.length && !this.blobs.length && !this.moths.length && !this.vor && !this.ship && !this.rock && !this.grin; }
  private choose(): void {
    if (!this.next && this.now !== 'позирует' && this.rnd() < 0.8 || !this.next && this.n < 100) { this.now = 'позирует'; this.little = ['косится', 'подмигнула', 'язык', 'чешет нос'][Math.floor(this.rnd() * 4)]; this.little0 = this.n; return; }
    if (!this.bag.length) { this.bag = Object.keys(ACTS).filter((a) => a !== 'застыла' && a !== this.now); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    this.act = this.next || this.bag.pop()!; this.next = ''; this.now = this.act; this.at0 = this.n; this.little = ''; this.log.push(`${this.T.toFixed(0)}с ${this.act}`);
  }
  private stop(): void { this.act = ''; this.brow = [mkBrow(), mkBrow()]; this.painted[0] = this.painted[1] = this.none = this.bub = this.outer = this.beam = 0; this.jest = this.crm = this.bristle = false; this.vor = this.ship = this.rock = this.grin = null; this.peak = { s: 1, x: 220, y: 154 }; this.jo = this.ja = 0; }

  // ——— рука из-за рамы, перед стеклом ———
  private outHand(): Hand { const k = this.outer, dip = Math.sin(this.T * 5) * 1.5; return { p: [mix(74, 20, k), 148, mix(76, 104, k) + dip], to: [-1, 0.05, 0.42], back: [0.35, 0.45, 0.8], curl: [0.05, 1.2, 1.3, 1.35], thumb: 0 }; }
  private tipPx(): [number, number] { const h = this.outHand(), q = project(add(h.p, norm(h.to), 17)); return [q[0], q[1]]; }
  private tip(h: Hand, z = 1): V3 { return add(add(h.p, norm(h.to), 21.5 * z), norm(h.back), -0.5); }
  jm(): M3 { const q = this.s.now; return basis(Math.PI / 2 + q.jy, q.jp, q.jr); }
  bodies(): Body[] {
    const P = this.P, out: Body[] = [{ ink: INK2, prims: body(P, this.jest ? 1 : -1) }, { ink: INK, prims: head(P) }], add1 = (prims: Prim[], ink = INK): void => { out.push({ ink, prims }); };
    const v = this.vor; if (v) { add1(thief(v)); add1(this.ropes()); } if (this.grin) add1(lips(this.grin.c, this.grin.m, this.grin.w, 1)); if (this.ship) add1(saucer(this.ship)); if (this.rock) add1(mountain(this.rock.p, this.rock.h, this.rock.tilt));
    if (this.jest) add1(jester(add(P.hands[1].p, [0, 0, 1]), this.jm(), this.s.v.jr * 0.06, this.jo, this.ja)); if (this.bristle) { const h = P.hands[0], a = add(h.p, norm(h.to), 12), near = this.penOn && len(sub(this.tipTo, a)) < 34, b = near ? add(this.tipTo, [0, 1.5, 0]) : add(a, norm([-0.55, 0.15, 0.8]), 25); add1(brush(add(a, norm(sub(b, a)), 1), b)); }
    this.moths.forEach((m, i) => add1(moth(m.p, Math.sin(m.t * 26) * 0.9, i)));
    if (this.outer > 0.01) { const h = this.outHand(); const a = arm([h.p[0] + 74, 150, h.p[2] - 44], add(h.p, [38, 0, -22]), h, 'Н', 1).map((p) => ({ ...p, noShadow: true })); if (this.crm) a.push({ ...cream(this.tip(h), 5), noShadow: true }); add1(a, INK2); } else if (this.crm) add1([cream(this.tip(P.hands[1]), 4.4)]);
    out.push({ ink: INK2, prims: chair() }); return out;
  }
  marks(): Record<string, V3> { return { голова: headC(this.P), кистьП: this.P.hands[0].p, кистьЛ: this.P.hands[1].p }; }
  back(px: Px): void {
    scenery(px, this.T % ROUND); const k = this.peak;
    if (k.s < 1 || k.x !== 220) {
      for (let y = 60; y < 154; y++) for (let x = PEAK.x0; x <= PEAK.x1; x++) if (x < W - 9) px.set(x, y, behind(x, y));
      if (this.beam && this.ship) { const u = project(this.ship.p); for (let y = Math.round(u[1]) + 4; y < 154; y++) { const w = 7 + (y - u[1]) * 0.24; for (let x = Math.round(u[0] - w); x < u[0] + w; x++) if (x < W - 9) px.blend(x, y, hex('#d8ff9a'), (x + y) & 1 ? 0.5 : 0.26); } }
      if (k.s > 0.05) for (let y = Math.floor(k.y - 90 * k.s); y < k.y; y++) for (let x = Math.floor(k.x - 26 * k.s); x < k.x + 27 * k.s; x++) { const X = 220 + (x - k.x) / k.s, Y = 154 + (y - k.y) / k.s; if (x < W - 9 && X >= PEAK.x0 && X <= PEAK.x1) { const t = peakTop(X); if (Y > t) px.set(x, y, peakCol(Math.round(X), Math.round(Y), t)); } }
    } else if (this.beam && this.ship) { const u = project(this.ship.p); for (let y = Math.round(u[1]) + 4; y < 154; y++) { const w = 7 + (y - u[1]) * 0.24; for (let x = Math.round(u[0] - w); x < u[0] + w; x++) if (x < W - 9) px.blend(x, y, hex('#d8ff9a'), (x + y) & 1 ? 0.5 : 0.26); } }
  }
  front(px: Px): void {
    if (this.ship) dome(px, this.ship);
    for (const b of this.bits) { const q = project(b.p), x = Math.round(q[0]), y = Math.round(q[1]), k = b.t / b.life, r = b.k === 'пыль' ? 2 : k < 0.5 ? 2 : 1; const c = b.k === 'пыль' ? hex('#5a8a5c') : k < 0.4 ? hex('#fff6c0') : hex('#f0a83a'); for (let i = -r + 1; i < r; i++) { px.set(x + i, y, c); px.set(x, y + i, c); } }
    if (this.bub > 1) { const q = project(this.fp(2.5, -14, 27)), r = this.bub * 1.5, cx = q[0] - r * 0.5, cy = q[1] + r * 0.8; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = hyp(x - cx, y - cy); if (d > r) continue; if (d > r - 1.2) px.set(x, y, hex('#d8f4e0')); else if (hyp(x - cx + r * 0.35, y - cy + r * 0.4) < r * 0.2) px.set(x, y, hex('#ffffff')); else px.blend(x, y, hex('#7ac8b8'), 0.38); } }
    const hide = this.outer > 0.01 ? this.keep(px) : null; smear(px, this.blobs); hide?.();
    if (this.cake >= 0) { const k = Math.min(1, this.cake); pie(px, mix(268, 158, k), mix(300, 116, k) - Math.sin(k * 3.14) * 44, mix(44, 25, k), (1 - k) * 2.6); }
  }
  /** Рука снаружи ближе стекла: крем её не закрывает. */
  private keep(px: Px): () => void { const s = new Uint32Array(px.data.buffer), c: [number, number][] = []; for (let i = 0; i < W * H; i++) if (px.z[i] < 200) c.push([i, s[i]]); return () => { for (const [i, v] of c) s[i] = v; }; }
}
void INK;
