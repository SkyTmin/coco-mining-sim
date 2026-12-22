// Её жизнь. Позирует, а как надоест, шалит: сбегает по дороге, ловит тарелку, слизывает торт, дразнит саму себя шутом, рисует брови, спит с нарисованными глазами.
import { add, at, basis, clamp, H, hex, hyp, joint, len, mix, mixV, norm, project, putElbow, putHand, rng, Rope, Springs, sub, W, type M3, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { arm, body, bodyM, chair, EYE, head, headC, headM, INK, INK2, LOW, moustache, shoulder, UP, type Brow, type Hand, type Pose } from './hero';
import { brush, cream, jester, moth, pie, runaway, saucer, smear, trunk, type Blob } from './props';
import { behind, PEAK, peakCol, peakTop, roadX, ROUND, scenery } from './world';
void Rope; void joint;
const YAW = Math.PI / 2 + 0.34, DEF = {
  x: [0, 7, 0.8], y: [0, 7, 0.9], z: [0, 6, 0.8], yaw: [0, 6, 0.8], lean: [0, 7, 0.7], hx: [0, 9, 0.8], hz: [0, 9, 0.7], hy: [0.2, 8, 0.75], hp: [0, 9, 0.65], hr: [0, 8, 0.65], shr: [0, 10, 0.6],
  lidL: [0.36, 24, 1], lidR: [0.36, 24, 1], gx: [0.45, 20, 1], gy: [0, 20, 1], smile: [0.25, 12, 0.9], smirk: [0.8, 10, 0.9], open: [0, 17, 0.8], round: [0, 14, 1], puff: [0, 9, 0.7], squeeze: [0, 26, 1], tongue: [0, 14, 0.9], mustA: [0, 9, 0.35], jy: [0, 11, 0.5], jp: [0, 11, 0.5], jr: [0, 11, 0.45],
} as const;
type K = keyof typeof DEF;
const HOME: [Hand, Hand] = [{ p: [-17, 45, 30], to: [1, 0.05, -0.25], back: [0.1, 0.7, 0.8], curl: [0.22, 0.27, 0.32, 0.38], thumb: 0.2 }, { p: [18, 41, 21], to: [-1, 0.1, -0.12], back: [0, 0.5, 1], curl: [0.35, 0.4, 0.45, 0.5], thumb: 0.1 }];
export const ACTS: Record<string, number> = { кража: 19.6, тарелка: 15.6, торт: 15.6, шут: 15.6, брови: 15.6, сон: 15.6, застыла: 3.6 };
const on = (a: number, b: number, t: number) => t >= a && t < b, ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mkBrow = (): Brow => ({ k: 0, dx: 0, dz: 0, a: 0, arch: 1 });
interface Bit { p: V3; v: V3; t: number; life: number; k: 'пыль' | 'искра' | 'крошка' }
export class Mona implements Life {
  T = 0; now = 'позирует'; log: string[] = []; shade: RGB = [1, 1, 1]; home = false; leap = false;
  private n = 0; private rnd: () => number; private s = new Springs<K>(DEF); private hv: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private push: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private ea = [0, 0];
  private goal: [Hand, Hand] = [HOME[0], HOME[1]]; private spd = [9, 9]; private act = ''; private at0 = 0; private next = ''; private bag: string[] = []; private little = ''; private little0 = 0; private blink = -1; private blinkAt = 50;
  private brow: [Brow, Brow] = [mkBrow(), mkBrow()]; private painted = 0; private must = 0; private mustHand = false; private mp: V3 = [0, 0, 0]; private mv: V3 = [0, 0, 0];
  private tr = { on: false, p: [0, 0, 0] as V3 }; private ufo = { on: false, p: [0, 0, 0] as V3, m: basis(0), k: 1, sc: 0, beam: 0 }; private peak = { s: 1, x: 220, y: 154 }; private mini: null | { y: number; d: number; face: boolean; run: number; w: number } = null;
  private blobs: Blob[] = []; private cake = -1; private outer = 0; private crm = false; private jest = false; private jo = 0; private ja = 0; private moths: { p: V3; v: V3; t: number }[] = []; private bub = 0; private bits: Bit[] = []; private bristle = false;
  P: Pose;
  constructor(seed: number) {
    this.rnd = rng(seed); const c = (h: Hand): Hand => ({ ...h, p: [...h.p], curl: [...h.curl] });
    this.P = { o: [0, 0, 0], yaw: YAW, lean: 0, h: [0, 0, 0], hy: 0, hp: 0, hr: 0, breath: 0, shr: 0, el: [[0, 0, 0], [0, 0, 0]], hem: [[], []], hands: [c(HOME[0]), c(HOME[1])], face: { lid: [0, 0], gx: 0, gy: 0, smile: 0, smirk: 0, open: 0, round: 0, puff: 0, squeeze: 0, painted: 0, brow: this.brow, tongue: 0, must: 0, mustA: 0 } };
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
    if (this.act === 'кража') {
      if (on(0.3, 1.2, t)) { this.look(1, 0, 0.9); this.lids(0.1); } if (on(1.2, 2.2, t)) { this.look(-1, 0, 0.9); this.lids(0.1); }
      if (on(2.2, 3.9, t)) { this.look(0, 0, 0.3); g.round = 0.9; g.smirk = 0; const m = this.fp(1.5, -25, 36); this.hand(0, add(m, [-3, 5, -20]), [0.36, -0.1, 1], [-0.5, 0.8, 0.2], [0, 1.3, 1.35, 1.4], 0); if (on(3.1, 3.5, t)) g.lidL = 1; }
      this.under(1, 1.7, 2.7, t); if (e(2.5)) this.tr.on = true;
      if (on(2.7, 5.9, t)) { const k = ease(2.7, 3.3, t); this.hand(1, [60, 12, mix(0, 76, k)], [0.1, 0.3, -1], [0.3, 1, 0.2], 1.2, 0.2, 11); if (on(3.3, 4.1, t)) this.goal[1].p = [58, 36, 80]; if (t > 4.1) this.goal[1].p = add(shoulder(P, 1), [26, 9, t > 4.5 ? -30 : 4]); }
      if (on(3.9, 4.5, t)) { g.z = 9; g.lean = -0.06; this.look(1, -0.4, 0.8); g.smile = 0.9; } // привстала
      if (on(4.5, 12.4, t)) { g.z = -210; g.x = -34; g.lean = 0.1; this.look(1, -0.5, 1); g.smile = 0.9; }
      if (on(4.2, 13, t)) for (const i of [0, 1] as const) if (i === 0 || t > 5.9) this.hand(i, add(shoulder(P, i), [i ? 20 : -20, 8, -38]), [0, 0.5, -1], [i ? 1 : -1, 0.6, 0.3], 0.6, 0.3, 14);
      if (e(5.9)) { this.tr.on = false; }
      if (on(6.2, 11.6, t)) { // по дороге с чемоданом
        const up = ease(6.0, 9.2, t); if (t < 9.2) this.mini = { y: 286 - (t - 6.2) / 3 * 84, d: 1, face: false, run: t * 9, w: 0 }; else if (t < 10.4) this.mini = { y: 202, d: 1, face: true, run: 0, w: 0.01 + Math.abs(Math.sin(t * 9)) * 2 }; else this.mini = { y: 202 + (t - 10.4) * 72, d: -1, face: false, run: t * 24, w: 0 }; void up;
      } else this.mini = null;
      if (on(12, 17.6, t)) this.must = 1;
      if (on(12.4, 13, t)) { g.z = 8; g.x = 0; this.lids(-0.4); g.gx = 0; g.hy = 0; }
      if (on(12.4, 15.6, t)) { g.smirk = 0; g.smile = 0; this.lids(-0.25); g.gx = 0; g.hy = 0.05; g.shr = t < 13.2 ? 5 : 1; }
      if (on(13.7, 14.4, t)) this.look(1, 0, 0.1); if (on(14.4, 15.1, t)) this.look(-1, 0, 0.1);
      if (on(15.1, 16.4, t)) { g.mustA = 0.55; g.gy = -1; g.gx = 0.1; this.lids(0.05); } // ус отклеился
      if (on(15.9, 18.2, t)) { const m = this.fp(-13, -16, 38), k = ease(16.7, 17.4, t); this.hand(1, t < 16.6 ? add(m, [13, 3, -4]) : add(m, [mix(13, 48, k), mix(3, 24, k), mix(-4, 22, k)]), [-1, -0.2, 0.25], [0.3, 0.6, 0.8], [0.7, 0.8, 0.9, 1], 0, 11); g.hr = t > 16.6 && t < 17 ? -0.12 : 0; if (t > 16.6) { g.mustA = 0; g.smirk = 1; this.look(-0.9, 0, 0.4); } }
      if (e(16.6)) this.mustHand = true; if (e(17.7)) { this.mustHand = false; this.must = -1; this.mv = [150, 30, 110]; }
    }
    if (this.act === 'тарелка') {
      const u = this.ufo; if (t < 0.1) return;
      if (t < 13.4) u.on = true; const far = (x: number, z: number): V3 => [x, -300, z], hover: V3 = far(123, 232 + Math.sin(t * 2.6) * 4);
      u.k = 1.15; u.m = basis(Math.PI / 2, 0, Math.sin(t * 2) * 0.12);
      if (t < 2.2) u.p = mixV(far(230, 330), hover, ease(0.2, 2.1, t)); else if (t < 5.4) u.p = hover;
      u.beam = on(2.3, 5.2, t) ? 1 : 0; if (on(2.8, 5.1, t)) { const k = ease(2.8, 5.1, t); this.peak = { s: 1 - k * 0.93, x: 220 + Math.sin(t * 8) * 1.5 * k, y: mix(154, 76, k * k) }; } if (e(5.12)) this.peak.s = 0;
      if (on(1.4, 2.6, t)) g.gx = -1; if (on(3, 5.4, t)) { this.look(-1, 0.4, 0.35 + ease(3.4, 4.4, t) * 0.75); this.lids(0.12); g.smirk = 0; if (t > 4.2) { g.open = 0.35; g.round = 1; this.lids(-0.3); } }
      const catchP: V3 = [46, 46, 150];
      if (on(5.4, 6.5, t)) { const k = ease(5.4, 6.5, t); u.p = add(mixV(hover, catchP, k), [Math.sin(k * 3.14) * -20, 0, Math.sin(k * 3.14) * 26]); this.look(-0.8, 0.7, 0.7); this.lids(0.1); }
      if (on(5.7, 6.35, t)) this.hand(1, [62, 34, 108], [0.1, 0.3, 1], [0.6, -0.8, 0], 0.1, 0.9, 11); // замахнулась
      const hold = (): void => { const h = P.hands[1], f = norm(h.to), b = norm(h.back); u.p = add(add(h.p, f, 13), b, -9); };
      if (on(6.35, 12.2, t)) this.hand(1, catchP, [0.05, 0.1, 1], [0.3, -0.9, 0], [0.5, 0.5, 0.55, 0.6], 0.2, 15);
      if (on(6.6, 12.1, t)) { hold(); u.sc = 1; } if (e(6.6)) { this.s.hit('lean', -1.2); this.bitsAt(u.p, 10, 'искра', 60); }
      if (on(6.6, 7.4, t)) { this.look(-0.7, 0.6, 0.6); g.smile = 0.8; }
      if (on(7.4, 12.2, t)) this.goal[1].p = [34, 58, 104 + (t > 11 ? 8 : 0)];
      if (on(7.4, 8.7, t)) { this.look(-0.75, -0.35, 0.5); this.lids(0.3); g.smirk = 0; g.hr = 0.12; g.hx = 3; } // разглядывает
      if (on(8.7, 10.5, t)) { const q = Math.sin((t - 8.7) * 11); this.hand(1, [36, 58, 106 + q * 11], [0.05, 0.1, 1], [0.3, -0.9, 0], [0.7, 0.7, 0.75, 0.8], 0.2, 24); u.m = basis(Math.PI / 2, 0, Math.PI + q * 0.3); this.look(-0.75, -0.2 + q * 0.2, 0.5); this.lids(0.2); g.shr = 2 + q; g.z = q * 1.2; } // трясёт вверх дном
      if (on(8.7, 12.1, t) && t >= 10.5) u.m = basis(Math.PI / 2, 0, Math.PI * (1 - ease(10.5, 11, t)));
      if (on(9.7, 11, t)) { const q = project([36, 50, 88]), k = ease(9.7, 11, t); this.peak = { s: mix(0.08, 1, k), x: mix(q[0], 220, k), y: mix(q[1], 154, k) - Math.sin(k * 3.14) * 44 }; } if (e(11)) { this.peak = { s: 1, x: 220, y: 154 }; for (let i = 0; i < 16; i++) this.bits.push({ p: [96 + this.rnd() * 60, -300, 110 + this.rnd() * 6], v: [(this.rnd() - 0.5) * 60, 0, 20 + this.rnd() * 30], t: 0, life: 0.8, k: 'пыль' }); }
      if (on(10.6, 11.4, t)) this.look(-1, 0.2, 0.8);
      if (on(11.4, 12.1, t)) { this.look(-0.6, 0.1, 0.4); this.hand(0, [0, 64, 104], [1, 0, 0.2], [0, 0.3, 1], [t > 11.95 ? 0 : 1.4, 0.7, 0.8, 0.9], 0.4, 13); } // щелчок
      if (e(12.1)) { this.bitsAt(u.p, 8, 'искра', 70); this.mv = [420, -160, 260]; } if (t >= 12.1 && t < 13.4) { u.p = add(u.p, this.mv, 1 / 24); u.m = basis(Math.PI / 2, 0, t * 14); this.look(-0.9, 0.5, 0.5); g.smile = 0.9; this.hand(0, [2, 62, 104], [1, 0, 0.2], [0, 0.3, 1], [0, 0.7, 0.8, 0.9], 0.4, 13); }
      if (e(13.4)) { u.on = false; u.sc = 0; }
    }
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
      
      if (on(1.35, 14, t)) this.hand(1, on(1.35, 1.75, t) ? [68, 26, 50] : [50, 46, 66], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 11);
      this.under(1, 0.3, 1, t, -40); if (e(1.25)) this.jest = true; if (on(1, 1.35, t)) { g.z = -40; this.hand(1, [62, 6, -48], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 14); }
      if (on(1.7, 3, t)) { g.jp = -0.55 * Math.sin(clamp((t - 1.9) / 0.9) * 3.14); g.jy = 0; g.gx = -0.7; } // поклон публике
      if (on(3, 8.6, t)) g.jy = 0.95;
      if (on(3, 4.2, t)) { this.ja = 0.5 + Math.sin(t * 16) * 0.5; g.jr = Math.sin(t * 8) * 0.3; this.jo = 0.6; g.gx = 0; g.smirk = 0; g.hy = 0; } // пляшет, она держится
      if (on(4.2, 8.6, t)) { g.gx = on(4.6, 5.2, t) || on(6.2, 6.8, t) ? -1 : 0; g.hy = 0; g.smirk = 0; g.puff = ease(4.6, 8.2, t) * 1.1; g.shr = ease(5, 8.4, t) * 5; this.lids(-0.1 - ease(6, 8, t) * 0.25); }
      for (const a of [4.6, 5.8, 7]) if (on(a, a + 0.42, t)) { const m = this.fp(-14, -11, 38); this.goal[1].p = add(m, [20, 6, -26]); this.spd[1] = 17; if (on(a + 0.2, a + 0.42, t)) { g.hr = 0.12; g.hx = -3; } } // щёлк по носу
      if (on(5.2, 5.8, t) || on(6.4, 7, t)) { this.ja = 0.5 + Math.sin(t * 18) * 0.5; this.jo = 0.8 + Math.sin(t * 18) * 0.2; }
      if (on(8, 8.6, t)) { g.jp = 0; g.jy = 0.3; this.jo = 0; this.ja = 0; }
      if (e(8.6)) { this.s.hit('puff', -14); this.s.hit('hp', 5); } if (on(8.6, 12, t)) { this.laugh(t, t > 11 ? 0.5 : 1); g.puff = 0; g.jy = 0.2; g.jr = Math.sin(t * 13) * 0.35; this.jo = 0.7 + Math.sin(t * 13) * 0.3; this.ja = 0.6 + Math.sin(t * 13) * 0.4; if (on(9.4, 11.2, t)) { const q = Math.sin(t * 13); this.hand(0, [-36, 50, 24 + Math.max(0, q) * 9], [0.5, 0.6, -0.3], [0, 0.3, 1], 0.2, 0.3, 18); g.lean = 0.07; } } // хлопает по подлокотнику
      if (on(12, 12.7, t)) { this.lids(-0.35); g.gx = 0; g.hy = 0; g.smirk = 0; g.smile = 0; this.jo = 0; this.ja = 0; g.jy = 0; } // нас заметили
      if (on(12.7, 14, t)) { this.hand(1, t < 13.05 ? [62, 8, 48] : [62, 6, -48], [0, 0, 1], [0, -1, 0], 0.3, 0.3, 13); if (t > 13.1) g.z = -40; g.gx = 0; g.hy = 0.05; g.smile = 0; } if (e(13.9)) this.jest = false; if (on(14, 14.35, t)) this.hand(1, [56, 13, 44], [0, 0.3, -1], [1, 0.3, 0], 0.4, 0.3, 13);
    }
    if (this.act === 'брови') {
      const [a, b] = this.brow, tip = (i: number, k: number): V3 => this.fp((i ? -1 : 1) * (EYE[0] - 7.6 + 15.2 * k), EYE[1] + 11.5 + (i ? this.brow[1].a * (2 * k - 1) * 3.4 : 0) + (1 - (2 * k - 1) ** 2) * 2.6, 24);
      const draw = (i: number, k: number): void => { const q = tip(i, k); this.hand(0, add(q, i ? [-24, 17, -17] : [-23, 13, -13]), [0.78, -0.25, 0.42], [-0.3, 0.7, 0.6], [0.85, 0.9, 1, 1.1], 0, 12); this.tipTo = q; };
      if (on(0.3, 1.3, t)) this.look(0.5, -0.8, 0.5); if (e(1.15)) this.bristle = true;
      if (on(1.55, 2.1, t)) { this.hand(0, [-46, 48, 88], [0.4, 0, 1], [-0.5, 0.8, 0], [0.8, 0.9, 1, 1.1], 0, 9); this.look(0.8, 0.1, 0.4); g.smile = 0.7; }
      if (on(2.1, 3.7, t)) { draw(0, ease(2.6, 3.6, t)); a.k = ease(2.6, 3.6, t); g.gx = 0.3; g.gy = 1; g.tongue = 0.55; g.hy = 0; this.lids(0.1); }
      b.a = -1.1; b.arch = 0.2; if (on(3.7, 5.4, t)) { draw(1, ease(4.2, 5.2, t)); b.k = ease(4.2, 5.2, t); g.gx = -0.1; g.gy = 1; g.tongue = 0.55; g.hy = 0.3; this.lids(0.1); }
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
    if (this.act === 'сон') {
      if (on(0.3, 2, t)) { const k = Math.sin(clamp((t - 0.3) / 1.7) * 3.14); g.open = k; g.round = k * 0.5; this.lids(0.36 + k * 0.64); g.hp = 0.16 * k; g.shr = 5 * k; g.smirk = 0; this.hand(0, add(this.fp(5, -24, 44), [-12, 4, -10]), [0.7, -0.2, 0.7], [-0.2, 1, 0.2], 0.15, 0.2, 8); } // зевнула
      if (on(2, 2.6, t)) this.look(1, 0, 0.6); if (on(2.6, 3.2, t)) this.look(-1, 0, 0.6);
      if (on(3.2, 11.2, t)) { this.painted = 1; this.lids(1); g.gx = 0; g.hy = 0.05; g.smirk = 0.9; }
      if (on(3.9, 8.8, t)) { const k = ease(3.9, 5, t), d = ease(5.4, 8.4, t); g.hr = -0.16 * k - d * 0.2; g.hx = 7 * k + 5 * d; g.hz = -4 * k - d * 7; g.hp = -0.1 * k + Math.sin(t * 1.9) * 0.03; this.hand(1, add(this.fp(-19, -38, 31), [3, 0, 0]), [-0.12, -0.1, 1], [0.3, 1, 0], 0.4, 0.3, 8); g.lean = -0.06 * k; } // подпёрла щёку
      if (t > 5 && t < 8.8) { const q = ((t - 5) / 1.9) % 1; this.bub = t > 6.9 ? 3 + 11 * ease(6.9, 8.7, t) : 7 * Math.sin(q * 3.14) + 1; } else this.bub = 0;
      if (on(8.8, 9.7, t)) { g.z = -30; g.hz = -9; g.hp = -0.34; g.hx = 12; g.lean = -0.2; g.hr = -0.16; this.hand(1, [62, 48, 40], [0.2, 0.4, -0.6], [0, 0.5, 1], 0.3, 0.4, 11); } if (e(8.8)) this.bitsAt(this.fp(0, -13, 34), 7, 'искра', 34); // рука соскользнула
      if (on(9.7, 10.5, t)) { g.hz = 7; g.z = 6; g.shr = 6; g.hp = 0.08; } if (e(10.3)) this.painted = 0;
      if (on(10.3, 12.4, t)) { this.lids(-0.4); g.smirk = 0; g.gx = t < 11 ? 1 : t < 11.6 ? -1 : 0; g.hy = 0.05; g.shr = 4; g.open = t < 11 ? 0.3 : 0; } // никто не видел?
    }
  }
  private tipTo: V3 = [0, 0, 0];
  private splat(): void { for (let i = 0; i < 24; i++) { const a = this.rnd() * 6.283, d = Math.sqrt(this.rnd()) * 34, far = i > 17; this.blobs.push({ x: 158 + Math.cos(a) * (far ? 46 : d), y: 116 + Math.sin(a) * (far ? 44 : d), r: far ? 2.6 + this.rnd() * 2 : 7 + this.rnd() * 7, v: far ? 2 : 3 + this.rnd() * 7, pink: i % 7 === 3 }); } }
  private small(t: number): void {
    const g = this.s.to, w = this.little;
    if (w === 'косится' && on(0.5, 2.6, t)) { g.gx = on(0.5, 1.5, t) ? 1 : -1; } if (w === 'подмигнула' && on(1.2, 1.6, t)) { g.lidR = 1; g.smirk = 1.4; } if (w === 'язык' && on(1, 1.7, t)) { g.tongue = 0.9; g.smile = 0.6; }
    if (w === 'чешет нос' && on(0.4, 2.1, t)) { this.hand(0, add(this.fp(4, -13, 38), [-13, 5, -14 + Math.sin(t * 19) * 1.6]), [0.6, -0.2, 0.8], [-0.4, 0.8, 0.2], [0.1, 1.2, 1.3, 1.3], 0.1, 11); g.gx = 0.1; g.gy = -0.6; }
  }
  private pole(i: number): V3 { return [i ? 1 : -1, -0.35, -0.05]; }
  private body(dt: number): void {
    const s = this.s, P = this.P; s.step(dt); const q = s.now;
    P.o = [q.x, q.y, q.z]; P.yaw = YAW + q.yaw; P.lean = q.lean; P.h = [q.hx, 0, q.hz]; P.hy = Math.PI / 2 + q.hy; P.hp = q.hp; P.hr = q.hr + q.lean * 0.5; P.shr = q.shr; P.breath = Math.sin((this.T / ROUND) * 2 * Math.PI) * 0.7;
    const F = P.face; F.lid = [q.lidL, q.lidR]; if (this.blink >= 0 && !this.painted) { const b = Math.sin(this.blink * Math.PI); F.lid = [mix(q.lidL, 1, b), mix(q.lidR, 1, b)]; }
    F.gx = q.gx; F.gy = q.gy; F.smile = q.smile; F.smirk = q.smirk; F.open = Math.max(0, q.open); F.round = q.round; F.puff = Math.max(-0.1, q.puff); F.squeeze = q.squeeze; F.painted = this.painted; F.brow = this.brow; F.tongue = q.tongue; F.must = this.must === 1 && !this.mustHand ? 1 : 0; F.mustA = q.mustA;
    const hard = [...body(P).filter((p) => p.g === 'тело'), ...head(P).filter((p) => p.g !== 'усы')];
    for (const i of [0, 1] as const) {
      const h = P.hands[i], g = this.goal[i], w = this.spd[i], v = this.hv[i], at0 = add(h.p, this.push[i], -1); let p = at0;
      for (let k = 0; k < 2; k++) { for (let a = 0; a < 3; a++) v[a] += ((g.p[a] - p[a]) * w * w - 1.8 * w * v[a]) * dt / 2; p = add(p, v, dt / 2); }
      const r = clamp(w * 0.028, 0.15, 0.5); h.to = norm(mixV(norm(h.to), norm(g.to), r)); h.back = norm(mixV(norm(h.back), norm(g.back), r)); h.curl = h.curl.map((c, k) => mix(c, g.curl[k], r + 0.1)) as Hand['curl']; h.thumb = mix(h.thumb, g.thumb, r);
      { const y = p[1] + h.to[1] * 7 - 33, z = p[2] + h.to[2] * 7 - 8, q = hyp(y, z) || 1; if (q < 14) p = add(p, [0, (y / q) * (14 - q), (z / q) * (14 - q)]); }
      const sh = shoulder(P, i), out = putHand(p, sh, UP + LOW - 1, 5.5, hard); this.push[i] = mixV(this.push[i], sub(out, p), 0.6); h.p = add(p, this.push[i]);
      const d = sub(h.p, sh), l = len(d); if (l > UP + LOW - 0.5) { h.p = add(sh, d, (UP + LOW - 0.5) / l); this.push[i] = sub(h.p, p); }
      const e = putElbow(sh, h.p, UP, LOW, 9, this.pole(i), this.ea[i], hard.filter((o) => o.g !== 'тело' || o.c[2] < P.o[2] + 62)); this.ea[i] = e.a; P.el[i] = e.e;
    }
    // концы кудрей лежат на груди и чуть отстают от головы
    const B = bodyM(P), c = headC(P), M = headM(P), D = [[10, 25.5, 92], [15, 25, 81], [19, 24, 70], [22, 22.5, 61]];
    for (const i of [0, 1]) { const S = i ? -1 : 1, root = at(c, M, [8.5, 25 * S, -25]), rest = add(at(P.o, B, [5, 0, 134]), [0, 0, 0]), d = sub(root, at(rest, basis(Math.PI / 2 + 0.2), [8.5, 25 * S, -25])); let last = root;
      P.hem[i] = D.map(([f, a, u], j) => { const goal = add(at(P.o, B, [f, a * S, u + P.breath * 0.6]), d, [0.72, 0.5, 0.32, 0.18][j]); let v = P.hem[i][j] ? mixV(P.hem[i][j], goal, [0.7, 0.55, 0.44, 0.36][j]) : goal; const x = sub(v, last), l = len(x), mx = [21, 14, 14, 12][j]; if (l > mx) v = add(last, x, mx / l); last = v; return v; }); }
  }
  tick(): void {
    this.n++; this.T = this.n / 24; const dt = 1 / 24, edge = this.n % (ROUND * 24) === 0; this.home = false;
    if (edge && !this.act) { this.home = this.calm(); if (this.home) this.choose(); }
    this.s.rest(); this.goal = [HOME[0], HOME[1]]; this.spd = [8, 8];
    if (this.act) { const t = (this.n - this.at0) / 24; if (t > ACTS[this.act]) this.stop(); else this.play(t); } else if (this.little) this.small((this.n - this.little0) / 24);
    if (this.blink >= 0) { this.blink += dt / 0.26; if (this.blink > 1) this.blink = -1; } else if (--this.blinkAt < 0 && this.n % 96 > 10 && this.n % 96 < 80) { this.blink = 0; this.blinkAt = 55 + this.rnd() * 90; }
    this.body(dt);
    if (this.tr.on) this.tr.p = add(this.P.hands[1].p, norm(this.P.hands[1].to), 9);
    if (this.mustHand) this.mp = add(this.P.hands[1].p, [-19, 6, 3]); if (this.must === -1) { this.mv[2] -= 260 * dt; this.mp = add(this.mp, this.mv, dt); if (this.mp[2] < -40) this.must = 0; }
    if (this.cake >= 0) this.cake += dt / 0.45;
    for (const b of this.blobs) { b.v = Math.min(b.v, 150); b.y += b.v * dt * (0.4 + b.r * 0.08); if (this.outer > 0.75) { const q = this.tipPx(); if (hyp(b.x - q[0], b.y - q[1]) < 17) b.r *= 0.72; } } this.blobs = this.blobs.filter((b) => b.y < H + b.r * 2 && b.r > 1.2);
    for (const m of this.moths) { m.t += dt; m.p = add(m.p, [m.v[0] + Math.sign(m.v[0]) * Math.abs(Math.sin(m.t * 5)) * 22, m.v[1], m.v[2] + Math.cos(m.t * 7) * 22], dt); } this.moths = this.moths.filter((m) => m.p[2] < 225);
    for (const b of this.bits) { b.t += dt; b.v[2] -= (b.k === 'пыль' ? 30 : 120) * dt; b.p = add(b.p, b.v, dt); } this.bits = this.bits.filter((b) => b.t < b.life);
  }
  private calm(): boolean { const q = this.s, P = this.P; return (Object.keys(DEF) as K[]).every((k) => Math.abs(q.now[k] - DEF[k][0]) < (['x', 'y', 'z', 'hx', 'hz', 'shr'].includes(k) ? 0.4 : 0.05)) && [0, 1].every((i) => len(sub(P.hands[i].p, HOME[i].p)) < 1.6 + len(this.push[i])) && !this.bits.length && !this.blobs.length && !this.moths.length && this.must === 0; }
  private choose(): void {
    if (!this.next && this.now !== 'позирует' && this.rnd() < 0.8 || !this.next && this.n < 100) { this.now = 'позирует'; this.little = ['косится', 'подмигнула', 'язык', 'чешет нос'][Math.floor(this.rnd() * 4)]; this.little0 = this.n; return; }
    if (!this.bag.length) { this.bag = Object.keys(ACTS).filter((a) => a !== 'застыла' && a !== this.now); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    this.act = this.next || this.bag.pop()!; this.next = ''; this.now = this.act; this.at0 = this.n; this.little = ''; this.log.push(`${this.T.toFixed(0)}с ${this.act}`);
  }
  private stop(): void { this.act = ''; this.brow = [mkBrow(), mkBrow()]; this.painted = this.bub = this.outer = 0; this.jest = this.crm = this.bristle = this.tr.on = this.ufo.on = this.mustHand = false; this.mini = null; this.peak = { s: 1, x: 220, y: 154 }; this.jo = this.ja = 0; }

  // ——— рука из-за рамы, перед стеклом ———
  private outHand(): Hand { const k = this.outer, dip = Math.sin(this.T * 5) * 1.5; return { p: [mix(74, 20, k), 148, mix(76, 104, k) + dip], to: [-1, 0.05, 0.42], back: [0.35, 0.45, 0.8], curl: [0.05, 1.2, 1.3, 1.35], thumb: 0 }; }
  private tipPx(): [number, number] { const h = this.outHand(), q = project(add(h.p, norm(h.to), 17)); return [q[0], q[1]]; }
  private tip(h: Hand, z = 1): V3 { return add(add(h.p, norm(h.to), 21.5 * z), norm(h.back), -0.5); }
  jm(): M3 { const q = this.s.now; return basis(Math.PI / 2 + q.jy, q.jp, q.jr); }
  bodies(): Body[] {
    const P = this.P, out: Body[] = [{ ink: INK2, prims: body(P, this.jest ? 1 : -1) }, { ink: INK, prims: head(P) }], add1 = (prims: Prim[], ink = INK): void => { out.push({ ink, prims }); };
    if (this.tr.on) add1(trunk(this.tr.p, 0.05 + this.s.v.x * -0.004)); if (this.ufo.on) add1(saucer(this.ufo.p, this.ufo.m, this.ufo.p[1] > 0 ? 0.92 : this.ufo.k, this.T * 3, this.ufo.sc));
    if (this.jest) add1(jester(add(P.hands[1].p, [0, 0, 1]), this.jm(), this.s.v.jr * 0.06, this.jo, this.ja)); if (this.bristle) { const h = P.hands[0], a = add(h.p, norm(h.to), 12), near = len(sub(this.tipTo, a)) < 34 && this.act === 'брови' && (this.n - this.at0) / 24 > 2.3 && (this.n - this.at0) / 24 < 5.4, b = near ? add(this.tipTo, [0, 1.5, 0]) : add(a, norm([-0.55, 0.15, 0.8]), 25); add1(brush(add(a, norm(sub(b, a)), -8), b)); }
    if (this.mustHand || this.must === -1) add1(moustache(this.mp, basis(Math.PI / 2, 0, this.must === -1 ? this.T * 9 : 0.5), 1)); this.moths.forEach((m, i) => add1(moth(m.p, Math.sin(m.t * 26) * 0.9, i)));
    if (this.outer > 0.01) { const h = this.outHand(); const a = arm([h.p[0] + 74, 150, h.p[2] - 44], add(h.p, [38, 0, -22]), h, 'Н', 1).map((p) => ({ ...p, noShadow: true })); if (this.crm) a.push({ ...cream(this.tip(h), 5), noShadow: true }); add1(a, INK2); } else if (this.crm) add1([cream(this.tip(P.hands[1]), 4.4)]);
    out.push({ ink: INK2, prims: chair() }); return out;
  }
  marks(): Record<string, V3> { return { голова: headC(this.P), кистьП: this.P.hands[0].p, кистьЛ: this.P.hands[1].p }; }
  back(px: Px): void {
    scenery(px, this.T % ROUND); const k = this.peak;
    if (k.s < 1 || k.x !== 220) {
      for (let y = 60; y < 154; y++) for (let x = PEAK.x0; x <= PEAK.x1; x++) if (x < W - 9) px.set(x, y, behind(x, y));
      if (this.ufo.beam) { const u = project(this.ufo.p); for (let y = Math.round(u[1]) + 4; y < 154; y++) { const w = 7 + (y - u[1]) * 0.24; for (let x = Math.round(u[0] - w); x < u[0] + w; x++) if (x < W - 9) px.blend(x, y, hex('#d8ff9a'), (x + y) & 1 ? 0.5 : 0.26); } }
      if (k.s > 0.05) for (let y = Math.floor(k.y - 90 * k.s); y < k.y; y++) for (let x = Math.floor(k.x - 26 * k.s); x < k.x + 27 * k.s; x++) { const X = 220 + (x - k.x) / k.s, Y = 154 + (y - k.y) / k.s; if (x < W - 9 && X >= PEAK.x0 && X <= PEAK.x1) { const t = peakTop(X); if (Y > t) px.set(x, y, peakCol(Math.round(X), Math.round(Y), t)); } }
    } else if (this.ufo.beam) { const u = project(this.ufo.p); for (let y = Math.round(u[1]) + 4; y < 154; y++) { const w = 7 + (y - u[1]) * 0.24; for (let x = Math.round(u[0] - w); x < u[0] + w; x++) if (x < W - 9) px.blend(x, y, hex('#d8ff9a'), (x + y) & 1 ? 0.5 : 0.26); } }
    const m = this.mini; if (m) { const s = mix(1.15, 1.9, clamp((m.y - 200) / 50)), cl = new Px0(px); runaway(cl as unknown as Px, roadX(Math.min(m.y, 246)), m.y, s, m.d, m.run, m.face, m.w); if (m.face && m.w) { const x = Math.round(roadX(m.y)) + 17; for (let j = 0; j < 9; j++) if (j !== 2) for (let i = 0; i < 2; i++) px.set(x + i, Math.round(m.y) - 20 - j, hex('#ffd850')); } }
  }
  front(px: Px): void {
    for (const b of this.bits) { const q = project(b.p), x = Math.round(q[0]), y = Math.round(q[1]), k = b.t / b.life, r = b.k === 'пыль' ? 2 : k < 0.5 ? 2 : 1; const c = b.k === 'пыль' ? hex('#5a8a5c') : k < 0.4 ? hex('#fff6c0') : hex('#f0a83a'); for (let i = -r + 1; i < r; i++) { px.set(x + i, y, c); px.set(x, y + i, c); } }
    if (this.bub > 1) { const q = project(this.fp(2.5, -14, 27)), r = this.bub * 1.5, cx = q[0] - r * 0.5, cy = q[1] + r * 0.8; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = hyp(x - cx, y - cy); if (d > r) continue; if (d > r - 1.2) px.set(x, y, hex('#d8f4e0')); else if (hyp(x - cx + r * 0.35, y - cy + r * 0.4) < r * 0.2) px.set(x, y, hex('#ffffff')); else px.blend(x, y, hex('#7ac8b8'), 0.38); } }
    const hide = this.outer > 0.01 ? this.keep(px) : null; smear(px, this.blobs); hide?.();
    if (this.cake >= 0) { const k = Math.min(1, this.cake); pie(px, mix(268, 158, k), mix(300, 116, k) - Math.sin(k * 3.14) * 44, mix(44, 25, k), (1 - k) * 2.6); }
  }
  /** Рука снаружи ближе стекла: крем её не закрывает. */
  private keep(px: Px): () => void { const s = new Uint32Array(px.data.buffer), c: [number, number][] = []; for (let i = 0; i < W * H; i++) if (px.z[i] < 200) c.push([i, s[i]]); return () => { for (const [i, v] of c) s[i] = v; }; }
}
/** Подмена холста: беглянка скрывается за парапетом. */
class Px0 { constructor(private p: Px) {} set(x: number, y: number, c: RGB): void { if (y < 246 && x >= 9) this.p.set(x, y, c); } }
void INK;
