// Жизнь Астрала. Круг фона 4 с: каждое занятие начинается и кончается на стыке круга, в исходной позе.
import type { Px } from '../engine/draw';
import type { Life } from '../engine/frame';
import { add, at, basis, CAM, clamp, cone, dot, ell, H, hex, hyp, inv, len, mix, mixV, norm, project, rng, sub, W, ZM, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { Rope, Springs } from '../engine/move';
import { press, putElbow, putHand } from '../engine/solid';
import { bones, crystal, GOLD, heroPrims, INK, pole, tassel, whiskers, type Bones, type Pose } from './hero';
import { thread, type Bod, type Ripple, type View } from './stage';
import { HOMES, makeStones, moonEye, ROUND, STONE_INK, stonePrims, type Stone } from './world';

const DEF = {
  x: [0, 3.4, 0.8], y: [0, 2.8, 0.9], z: [30, 4.2, 0.7], yaw: [0, 5, 0.8], pi: [0, 5, 0.7], ro: [0, 5.5, 0.75], bend: [0, 7, 0.6], lean: [0, 6, 0.6], tw: [0, 6, 0.7],
  hy: [0, 8, 0.75], hp: [0, 9, 0.65], hr: [0, 8, 0.6], hz: [0, 9, 0.6], gx: [0, 22, 0.9], gy: [0, 22, 0.9], lidL: [0.3, 24, 0.9], lidR: [0.3, 24, 0.9], pup: [0.22, 11, 0.7],
  happy: [0, 30, 1], angry: [0, 14, 0.9], mouth: [0, 17, 0.7], smile: [0.5, 10, 0.8], tongue: [0, 18, 0.8], puff: [0, 13, 0.5], earL: [0.16, 15, 0.45], earR: [0.16, 15, 0.45], earB: [0, 13, 0.6],
  legs: [0, 6.5, 0.8], fluff: [0, 12, 0.5], third: [0, 9, 0.6], cosmos: [0, 30, 1], tq: [0, 5, 0.7], ts: [0, 4, 0.8],
  af: [15, 10, 0.75], as: [28, 10, 0.75], au: [8, 10, 0.75], bf: [15, 10, 0.75], bs: [-28, 10, 0.75], bu: [8, 10, 0.75], pa: [1, 12, 0.8], pb: [1, 12, 0.8],
  ff: [27, 13, 0.7], fu: [-12, 13, 0.7], gf: [27, 13, 0.7], gu: [-12, 13, 0.7],
} as const;
type Key = keyof typeof DEF;
const TAU = Math.PI * 2, ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const on = (a: number, b: number, t: number) => t >= a && t < b;
interface Bit { p: V3; v: V3; t: number; life: number; k: 'капля' | 'звезда' | 'сон' | 'пыль'; s: number }
/** Точка мира под точкой экрана на глубине y. */
const unproj = (sx: number, sy: number, y: number): V3 => { const q = project([0, y, 60]); return [(sx - W / 2) / q[3], y, 60 + (q[1] - sy) / q[3]]; };
const FISH = unproj(33, 27, -300), YARN = unproj(26, 98, -300);
const YR: Ramp = ['#a8480f', '#e8941a', '#ffcf45', '#fff0a8'].map(hex), STAR: RGB[] = ['#ffffff', '#fff2b8', '#ffc94a', '#c98a2a'].map(hex), DROP: RGB[] = ['#ffffff', '#9fd8ff', '#4a86ec'].map(hex);

export const ACTS: Record<string, number> = { камень: 15, рыба: 15, луна: 19, клубок: 15, умывание: 9.6, уснул: 14, стекло: 11, чих: 6 };

export class Astral implements Life, View {
  T = 0; now = 'парит'; log: string[] = []; shade: RGB = [1, 1, 1]; ripples: Ripple[] = []; con = [0, 0, 0]; flash = 0; home = false; leap = false;
  private n = 0; private at0 = 0; private act = ''; private s = new Springs<Key>(DEF as never); private rnd: () => number;
  private push: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private ea = [0, 0]; private slip: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; private cuff: [number, number] = [0.38, 0.38];
  private bag: string[] = []; private next = ''; private blink = -1; private blinkAt = 60; private flick = 0; private bits: Bit[] = [];
  private tail: V3[] = []; private tassR: [Rope, Rope]; private tc: V3 = [0, 1, 57]; private tcv: V3 = [0, 0, 0]; private P!: Pose; private B!: Bones;
  private cr: { p: V3; v: V3; a: number }[] = []; private st: Stone[] = makeStones(); private hp0: V3[] = HOMES.map(([x, y, , , h]) => [x, y, h - 7]);
  private sv: V3 = [0, 0, 0]; private stMode = 0; private pick = 0; private lift = 0; private spread = 0;
  private fish: { p: V3; d: V3; s: number; on: boolean; w: number } = { p: FISH, d: [1, 0, 0], s: 1, on: false, w: 0 };
  private yarn: { p: V3; v: V3; m: number; on: boolean; r: number; spin: number } = { p: YARN, v: [0, 0, 0], m: 0, on: false, r: 12, spin: 0 };
  private eyeM = { lid: 0, pup: 0, x: 0, y: 0 }; private prints: { x: number; y: number; r: number; t: number }[] = []; private little = ''; private little0 = 0;
  constructor(seed: number) {
    this.rnd = rng(seed);
    this.P = this.pose(); this.B = bones(this.P); this.tail = this.tailGoal();
    this.tassR = [0, 1].map((i) => new Rope(tassel(this.B, this.P, i), 4, 3.6, 0.9)) as [Rope, Rope];
    this.tc = this.neck();
    for (let i = 0; i < 3; i++) this.cr.push({ p: this.orbit(i), v: [0, 0, 0], a: i * 2 });
    for (let i = 0; i < 40; i++) this.body(1 / 24);
    this.ring(46, 1.9);
  }
  get t(): number { return (this.n % (ROUND * 24)) / 24; }
  whiskInk = hex('#6f7cd6');

  // ——— поза из пружин ———
  private pose(): Pose {
    const q = this.s.now, T = this.T, br = Math.sin((T / ROUND) * TAU), o: V3 = [q.x, q.y, q.z + br * 2.6], b = Math.max(0, this.blink < 0 ? 0 : Math.sin(clamp(this.blink) * Math.PI) * 1.15);
    const c = clamp(q.cosmos);
    return { o, yaw: Math.PI / 2 + q.yaw, pi: q.pi, ro: q.ro, bend: q.bend + br * 0.015, lean: q.lean, tw: q.tw, hy: q.hy, hp: q.hp - br * 0.02, hr: q.hr, hz: q.hz, lidL: clamp(Math.max(q.lidL, b)), lidR: clamp(Math.max(q.lidR, b)), gx: clamp(q.gx, -1, 1), gy: clamp(q.gy, -1, 1), pup: clamp(q.pup), happy: q.happy, angry: q.angry, mouth: clamp(q.mouth), smile: q.smile, tongue: clamp(q.tongue), puff: q.puff, earL: q.earL, earR: q.earR, earB: q.earB, legs: clamp(q.legs), fluff: Math.max(0, q.fluff), hands: [this.hand(0, o), this.hand(1, o)], pads: [clamp(q.pa), clamp(q.pb)], feet: [[q.ff, 11, q.fu], [q.gf, -11, q.gu]], tail: this.tail, tass: [[0, 0, 0], [0, 0, 0]], torc: basis(Math.PI / 2 + q.yaw + clamp(-this.tcv[0] * 0.004, -0.3, 0.3), 0.16 + q.bend * 0.6 + q.pi + clamp(this.tcv[2] * 0.004, -0.3, 0.3), q.lean * 0.7 + q.ro), tc: this.tc, third: clamp(q.third), cosmos: c, t: this.t, elb: null, cuff: this.cuff, slip: this.slip, brace: clamp(this.tcv[2] * 0.03, -1.6, 1.6) };
  }
  private hip() { return basis(Math.PI / 2 + this.s.now.yaw, this.s.now.pi, this.s.now.ro); }
  private hand(i: number, o: V3): V3 { const q = this.s.now, v: V3 = i ? [q.bf, q.bs, q.bu] : [q.af, q.as, q.au]; return at(o, this.hip(), v); }
  private neck(): V3 { return at(this.B.cc, this.B.chest, [1, 0, 9.4]); }
  private orbit(i: number): V3 { const a = (i / 3 + this.T / 12) * TAU, k = 1 + this.spread, q = this.s.now; return [q.x + Math.cos(a) * 66 * k, q.y * 0.6 + Math.sin(a) * 38 * k, q.z + 20 - Math.sin(a) * 22 + this.spread * 16]; }
  /** Хвост: дуга в своей плоскости, по ней бежит волна. */
  private tailGoal(): V3[] {
    const q = this.s.now, m = this.hip(), o = at([q.x, q.y, q.z + Math.sin((this.T / ROUND) * TAU) * 2.6], m, [-9, 4, -3]), out: V3[] = [o], tq = q.tq; let p: V3 = [0, 0, 0];
    for (let i = 1; i < 13; i++) { const k = i / 12, a = -0.1 + k * (2.0 + tq) + Math.sin((this.T / ROUND) * TAU - k * 3.2) * 0.22 * k + q.ts * Math.sin(this.T * 7 - k * 3) * 0.5 * k; p = [p[0] - 1.5 * (1 - k), p[1] + Math.cos(a) * 7.6, p[2] + Math.sin(a) * 7.6]; out.push(at(o, m, p)); }
    return out;
  }
  private ring(r: number, life = 1.4, x = this.s.now.x, y = this.s.now.y): void { this.ripples.push({ x, y, r, t: 0, life }); }
  private splash(p: V3, n: number, v: number): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, k = 0.35 + this.rnd() * 0.65; this.bits.push({ p: [p[0] + Math.cos(a) * 7, p[1] + Math.sin(a) * 5, 1], v: [Math.cos(a) * v * 0.34 * k, Math.sin(a) * v * 0.24 * k, v * (0.55 + k * 0.6)], t: 0, life: 3, k: 'капля', s: this.rnd() }); } }
  private spark(p: V3, n: number, v = 26, life = 0.9): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, u = this.rnd() * 2 - 1, c = Math.sqrt(1 - u * u); this.bits.push({ p: [...p], v: [Math.cos(a) * c * v, Math.sin(a) * c * v * 0.6, u * v], t: 0, life: life * (0.6 + this.rnd() * 0.7), k: 'звезда', s: this.rnd() }); } }

  // ——— куда смотрит ———
  private look(p: V3 | null, w = 1, head = 0.62): void {
    const g = this.s.to; if (!p) p = CAM;
    const d = sub(p, this.B.hc), m = this.hip(), q = inv(m, d), yaw = clamp(Math.atan2(q[1], Math.max(q[0], 12)), -1.25, 1.25), pt = clamp(Math.atan2(q[2], hyp(q[0], q[1])), -0.6, 0.75);
    g.hy = yaw * head * w; g.hp = pt * 0.7 * w - 0.02; g.gx = clamp((yaw - g.hy) * 1.7) * 1 || clamp((yaw - g.hy) * 1.7, -1, 1); g.gx = clamp((yaw - g.hy) * 1.7, -1, 1); g.gy = clamp((pt - g.hp) * 2.4, -1, 1);
  }
  private lids(v: number): void { this.s.to.lidL = this.s.to.lidR = v; }
  private ears(a: number, b = 0): void { this.s.to.earL = this.s.to.earR = a; this.s.to.earB = b; }
  /** Лапа в точку мира. */
  private reach(i: number, p: V3, pad = 0.3): void {
    const q = this.s.now, o: V3 = [q.x, q.y, q.z + Math.sin((this.T / ROUND) * TAU) * 2.6], sh = this.B.sh[i], d = sub(p, sh), l = len(d), v = inv(this.hip(), sub(l > 30 ? add(sh, d, 30 / l) : p, o)), g = this.s.to;
    if (i) { g.bf = v[0]; g.bs = v[1]; g.bu = v[2]; g.pb = pad; } else { g.af = v[0]; g.as = v[1]; g.au = v[2]; g.pa = pad; }
  }
  private mouthP(k = 21): V3 { return add(this.B.hc, sub(at(this.B.hc, this.B.head, [k, 0, -8]), this.B.hc), 1.15); }

  // ——— занятия: t — секунды от начала, e — «этот миг настал» ———
  private play(t: number): void {
    const g = this.s.to, e = (x: number) => t >= x && t - 1 / 24 < x, i = this.pick, sd = i === 0 ? -1 : 1, h = i === 0 ? 0 : 1;
    if (this.act === 'камень') {
      const s = this.st[i], side: V3 = [sd * 57, 16, 46];
      if (t < 1) { this.look(s.c, ease(0, 0.6, t)); if (sd < 0) g.earL = 0.6; else g.earR = 0.6; }
      if (on(1, 4.6, t)) { this.look(s.c); this.reach(h, add(this.B.sh[h], [sd * 20, 12, 10 + ease(1, 3, t) * 10]), 1); g.pup = 0.45; }
      s.gl = on(0.9, 9.9, t) ? ease(0.9, 1.6, t) : Math.max(0, s.gl - 0.05);
      if (e(1.5) || e(1.9) || e(2.3)) this.ring(30, 1.3, s.c[0], s.c[1]);
      if (on(1.5, 9.8, t)) {
        const up = ease(1.6, 3.4, t), go = ease(2.9, 4.8, t), base = this.hp0[i], n = [6.4, 7.7, 9.0].filter((x) => t > x + 0.25).length;
        const to: V3 = [mix(base[0], side[0], go) + sd * n * 2.4, mix(base[1], side[1], go), mix(base[2], 62, up * (1 - go)) * 1 + 0];
        to[2] = mix(mix(base[2], 66, up), side[2], go) + Math.sin(t * 2.2) * 1.4;
        this.sv = add([0, 0, 0], sub(to, s.c), 5); s.c = add(s.c, this.sv, 1 / 24); s.m = basis(HOMES[i][5], 0, sd * 0.05 * n + Math.sin(t * 1.7) * 0.03); s.up = 1;
        if (t < 5.2 && this.n % 3 === 0) this.bits.push({ p: [s.c[0] + (this.rnd() - 0.5) * 20, s.c[1] + 4, s.c[2] - s.h], v: [0, 0, 0], t: 0, life: 3, k: 'капля', s: this.rnd() });
      }
      if (on(4.6, 9.9, t)) {
        // смотрит на тебя и по чуть-чуть толкает
        const k = [6.4, 7.7, 9.0].map((x) => Math.sin(clamp((t - x + 0.2) / 0.75) * Math.PI)).reduce((a, b) => a + b, 0), looking = on(5.1, 6.1, t) || on(6.9, 7.4, t) || on(8.2, 8.95, t);
        this.look(looking ? null : [s.c[0], 40, 70], 1); this.lids(looking ? 0.44 : 0.2); g.pup = looking ? 0.14 : 0.5;
        this.reach(h, [s.c[0] - sd * (s.w + 6 + (1 - clamp(k)) * 10), 14, 50], 0.1); g.lean = -sd * 0.14 * clamp(k); g.x = sd * (7 + 2.4 * [6.4, 7.7, 9.0].filter((x) => t > x).length); g.ts = 0.35; g.smile = looking ? 1 : 0.5; if (sd > 0) g.earR = 0.4; else g.earL = 0.4;
      }
      if (e(9.9)) { this.stMode = 1; this.sv = [sd * 5, 4, 8]; }
      if (this.stMode === 1) { this.sv[2] -= 190 / 24; const z = s.c[2] - s.h; s.c = add(s.c, this.sv, 1 / 24); s.m = basis(HOMES[i][5], 0, sd * (0.15 + (t - 9.9) * 0.75)); if (z > 0 && s.c[2] - s.h <= 0) { this.splash([s.c[0], s.c[1], 0], 120, 112); this.splash([s.c[0], s.c[1], 0], 50, 60); this.ring(60, 2, s.c[0], s.c[1]); this.ring(34, 1.2, s.c[0], s.c[1]); } if (s.c[2] < -s.h - 24) { this.stMode = 2; this.ring(90, 2.6, s.c[0], s.c[1]); s.c = [this.hp0[i][0], this.hp0[i][1], -s.h - 14]; } }
      if (on(9.8, 11.7, t)) { this.look([sd * 60, 40, mix(50, 0, ease(9.9, 10.5, t))]); g.pup = 0.95; this.lids(0.02); this.ears(0.05, -0.1); g.mouth = on(10.5, 11.2, t) ? 0.35 : 0; }
      if (on(11.7, 13.4, t)) { this.look(null); g.happy = on(11.9, 13.2, t) ? 1 : 0; g.smile = 1.4; g.hr = 0.12 * sd; }
      if (this.stMode === 2 && t > 12.2) { const b = this.hp0[i]; s.c[2] = Math.min(b[2], s.c[2] + (4 + (b[2] - s.c[2]) * 1.9) / 24); s.m = basis(HOMES[i][5], (i % 2 ? -1 : 1) * 0.04, (i % 3 - 1) * 0.06); if (e(12.6)) { this.ring(34, 1.5, b[0], b[1]); this.splash(b, 12, 34); } if (s.c[2] >= b[2] - 0.05) { this.reset(i); this.stMode = 0; } }
    }
    if (this.act === 'рыба') {
      const f = this.fish, c = this.B.hc; let to: V3 | null = null, sp = 3;
      if (e(0.5)) this.spark(FISH, 10, 30); if (on(0.4, 1.4, t)) { this.look(FISH, 1); g.earL = 0.55; }
      if (e(1.3)) { f.on = true; f.p = [...FISH]; f.s = 1.9; f.d = [1, 0.4, -0.2]; this.con[0] = 1; this.spark(FISH, 18, 46); }
      if (on(1.3, 9, t)) f.s = mix(f.s, 1, 0.05);
      if (on(1.3, 6.6, t)) { const a = mix(2.6, -TAU * 1.25 + 0.4, ease(1.3, 6.6, t)), k = ease(1.3, 3, t); to = mixV(FISH, [Math.cos(a) * 62, Math.sin(a) * 50 + 6, 74 + Math.sin(a * 2) * 12], k); sp = 4; }
      if (on(6.6, 7.7, t)) to = [16, 52, 72 + Math.sin(t * 6) * 3]; if (on(7.7, 9.05, t)) to = t < 8.3 ? [-24, 54, 88] : [-6, 48, 66];
      if (to) { const v = sub(to, f.p); f.w += (0.12 + len(v) * 0.004) * 2.4; f.p = add(f.p, v, sp / 24); if (len(v) > 1.5) f.d = norm(mixV(f.d, norm(v), 0.16)); if (this.n % 4 === 0) this.bits.push({ p: [...f.p], v: [0, 0, -4], t: 0, life: 0.8, k: 'звезда', s: this.rnd() }); }
      if (on(1.4, 9.4, t)) { this.look(f.p, 1, 0.7); const w = ease(2, 6.4, t); g.pup = 0.3 + w * 0.7; this.lids(0.05); this.ears(0.05, -0.12); g.ts = w; g.mouth = on(4, 6, t) ? 0.14 : 0; }
      if (on(5.4, 7, t)) { g.bend = -0.16; g.lean = Math.sin(t * 9) * 0.07; g.z = 27; } // прицеливается, перебирая задом
      if (on(6.4, 7.55, t)) this.reach(1, t < 7.05 ? [30, 8, 74] : [2, 26, 74], 1);
      if (on(7.5, 8.75, t)) { this.reach(0, [-34, 14, 76], 1); this.reach(1, [30, 14, 76], 1); g.angry = 0.5; }
      if (on(8.75, 9.4, t)) { this.reach(0, add(f.p, [-11, -9, 0]), 0.6); this.reach(1, add(f.p, [11, -9, 0]), 0.6); g.z = 33; if (e(9)) this.spark(f.p, 12, 34); }
      if (on(9.05, 10.4, t)) { const m = this.mouthP(25), w = mixV(this.P.hands[0], this.P.hands[1], 0.5); f.p = mixV(f.p, add(w, [0, 6, 2]), 0.4); f.d = norm(mixV(f.d, [-1, 0.2, 0], 0.2)); f.w += 0.35; this.reach(0, add(m, [-14, 5, -8]), 0.4); this.reach(1, add(m, [14, 5, -8]), 0.4); g.mouth = on(9.6, 10.35, t) ? 1 : 0; g.hp = -0.12; this.lids(0.1); if (t > 9.95) { f.s = Math.max(0.05, f.s - 0.09); f.p = mixV(f.p, this.mouthP(17), 0.3); } }
      if (e(10.4)) { f.on = false; this.spark(this.mouthP(22), 9, 24); }
      if (on(10.4, 12.3, t)) { g.happy = 1; g.puff = 0.9 + Math.sin(t * 13) * 0.35; g.hp = Math.sin(t * 13) * 0.04; g.smile = 1; this.reach(0, [-19, 24, 48], 0.4); this.reach(1, [19, 24, 48], 0.4); }
      if (on(12.3, 12.7, t)) { g.puff = 0.2; g.pup = 0.8; this.lids(0.02); g.hp = 0.1; }
      if (e(12.7)) { this.s.hit('z', 46); this.s.hit('hp', 3); this.bits.push({ p: this.mouthP(24), v: [-26, -90, 44], t: 0, life: 1.6, k: 'звезда', s: 2 }); this.spark(this.mouthP(24), 5, 20); }
      if (on(12.7, 13, t)) g.mouth = 0.55; if (on(13, 14.3, t)) { this.look(FISH, 0.8); this.lids(0.15); }
      if (t > 13.1) this.con[0] = clamp(1 - (t - 13.1) / 1.3);
    }
    if (this.act === 'луна') {
      const k = ease(1.6, 4.8, t) - ease(14, 16.6, t), E = this.eyeM; g.cosmos = clamp(k); g.third = on(5, 14.2, t) ? 1 : 0;
      if (on(0.3, 5.6, t)) { this.lids(1); this.reach(0, [-6, 25, this.B.cc[2] + 4], 0); this.reach(1, [6, 25, this.B.cc[2] + 4], 0); g.hp = -0.1; g.z = mix(33, 15, ease(3, 5, t)); g.smile = 0.8; }
      if (e(5)) { this.flash = 0.75; this.spark(at(this.B.hc, this.B.head, [22, 0, 11]), 22, 60, 1.3); for (let j = 0; j < 3; j++) this.ring(60 + j * 45, 2 + j * 0.5); }
      if (on(5.4, 13.4, t)) { const w = ease(5.4, 7, t); this.reach(0, [this.B.sh[0][0] - 29 * w, 12, this.B.sh[0][2] + 14 * w - 6], 1); this.reach(1, [this.B.sh[1][0] + 29 * w, 12, this.B.sh[1][2] + 14 * w - 6], 1); g.z = 13; this.lids(t < 7.4 ? 1 : 0.16); g.pup = 0.05; this.look(null, 0.5); g.hp = -0.06; this.ears(0.55, 0.35); g.tq = 0.5; this.spread = mix(this.spread, 0.16, 0.05); g.x = 0; }
      if (on(13.4, 15.6, t)) { this.lids(1); this.reach(0, [-6, 25, this.B.cc[2] + 4], 0); this.reach(1, [6, 25, this.B.cc[2] + 4], 0); g.z = 22; }
      if (on(16.6, 17.4, t)) { g.tongue = on(16.8, 17.1, t) ? 1 : 0; this.lids(0.5); }
      if (t > 13.4) this.spread = mix(this.spread, 0, 0.06);
      // луна
      const lid = t < 6 ? ease(3.6, 4.7, t) : t < 13 ? 1 - ease(6, 7, t) + Math.sin(clamp((t - 9.9) / 0.5) * Math.PI) : t < 14.4 ? ease(13, 13.9, t) : 1 - ease(14.8, 15.9, t);
      E.lid = clamp(lid); E.pup = on(5, 14.3, t) ? mix(1, 0.3, ease(6.6, 7.8, t)) + ease(10.2, 10.9, t) * 0.35 : 0;
      const lx = t < 8 ? 0 : t < 8.9 ? -1 : t < 9.9 ? 1 : 0, ly = t < 10 ? 0.2 : 0.9; E.x = mix(E.x, lx, 0.22); E.y = mix(E.y, ly, 0.22);
      this.st.forEach((s, j) => {
        const a = 5.7 + j * 0.22, up = ease(a, a + 2, t) - ease(13.2 + j * 0.12, 14.9 + j * 0.12, t); s.gl = clamp(ease(1.4 + j * 0.4, 2 + j * 0.4, t) - ease(14.5, 16, t)); s.up = t > 1.3 && t < 16.2 ? 1 : 0;
        const b = this.hp0[j]; s.c = [b[0] * (1 + up * 0.06), b[1], b[2] + up * (20 + (j % 3) * 7 + Math.sin(t * 1.3 + j * 2) * 2.4)]; const hm = HOMES[j]; s.m = basis(hm[5] + Math.sin(t * 0.8 + j) * 0.25 * up, (j % 2 ? -1 : 1) * 0.04, (j % 3 - 1) * 0.06 * (1 - up));
        if (e(a + 0.3) || e(14.7 + j * 0.12)) this.ring(30, 1.5, b[0], b[1]); if (up > 0.2 && t < 9 && (this.n + j) % 6 === 0) this.bits.push({ p: [s.c[0] + (this.rnd() - 0.5) * 18, s.c[1] + 4, s.c[2] - s.h], v: [0, 0, 0], t: 0, life: 3, k: 'капля', s: this.rnd() });
      });
    }
    if (this.act === 'клубок') {
      const y = this.yarn, q = this.s.now;
      if (e(0.4)) { y.on = true; y.p = [...YARN]; y.r = 24; this.con[2] = 1; this.spark(YARN, 14, 40); this.log.push('клубок сорвался'); }
      const top: V3 = add(this.B.hc, [-2, 6, 34]); y.spin += 0.05;
      if (on(0.4, 1.7, t)) { const k = ease(0.4, 1.7, t); y.p = [mix(YARN[0], top[0], k), mix(YARN[1], top[1], k), mix(YARN[2], top[2], k) + Math.sin(k * Math.PI) * 46]; y.r = mix(24, 12, k); if (t > 0.9) { g.earL = 0.5; g.gy = 0.8; } }
      if (e(1.7)) { this.s.hit('hz', -34); this.s.hit('z', -26); this.s.hit('hp', -2); y.v = [16, 34, 62]; }
      if (on(1.7, 2.2, t)) { this.lids(0.95); this.ears(0.55, 0.2); }
      if (on(1.7, 2.75, t)) { y.v[2] -= 170 / 24; y.p = add(y.p, y.v, 1 / 24); }
      const lap = (): V3 => at(this.P.o, this.hip(), [32, 0, 13]);
      if (t >= 2.75 && t < 12.4) y.p = mixV(y.p, lap(), on(2.75, 3.4, t) ? 0.2 : 0.55);
      if (on(2.2, 12.1, t)) { this.reach(0, at(y.p, this.hip(), [-3, 13.5, 6]), 0.7); this.reach(1, at(y.p, this.hip(), [-3, -13.5, 6]), 0.7); }
      if (on(2.2, 3.4, t)) { this.look(y.p); this.lids(0.12); }
      if (on(3.4, 4.6, t)) { this.look(null); this.lids(0.4); g.smile = 0.2; g.gy = on(4, 4.6, t) ? -1 : 0; } // «я выше этого»
      if (on(4.6, 5.4, t)) { this.look(y.p); g.pup = 1; this.lids(0); this.ears(0, -0.15); g.ts = 0.8; }
      if (on(5.4, 10.4, t)) {
        g.ro = 1.15; g.x = -16; g.z = 46; g.legs = 1; g.pup = 1; this.ears(0.3, 0.35); g.ts = 0.5; g.mouth = 0.3; g.hp = -0.28; g.hy = 0; g.gy = -0.8; g.gx = 0; this.lids(0.06);
        const kick = on(6.4, 7.6, t) || on(8.2, 9.8, t), a = t * 15; g.ff = 26 + (kick ? Math.sin(a) * 7 : 0); g.gf = 26 - (kick ? Math.sin(a) * 7 : 0); g.fu = -4 + (kick ? Math.cos(a) * 3 : 0); g.gu = -4 - (kick ? Math.cos(a) * 3 : 0); y.spin += kick ? 0.35 : 0; if (kick && this.n % 5 === 0) this.spark(y.p, 1, 40, 0.7);
      }
      if (on(10.4, 11.4, t)) { g.ro = 1.15; g.x = -16; g.z = 46; g.legs = 1; g.ff = g.gf = 27; g.fu = g.gu = -4; this.look(null, 1); this.lids(0); g.pup = 0.1; this.ears(0.1, 0); g.hr = -0.5; } // заметил, что на него смотрят
      if (on(11.4, 13.4, t)) { this.look(null, on(11.4, 12.4, t) ? 0 : 1); this.lids(0.55); g.gx = on(12.3, 13, t) ? 0.9 : 0; g.smile = 0.1; }
      if (t >= 12.4 && y.on) { const k = ease(12.4, 14, t); y.p = mixV(y.p, YARN, k * k * 0.5); y.r = mix(12, 22, k); if (k >= 0.995) { y.on = false; this.spark(YARN, 10, 30); } }
      if (t > 13.7) this.con[2] = clamp(1 - (t - 13.7) / 0.9); void q;
    }
    if (this.act === 'умывание') {
      const L = 0, m = this.mouthP(28);
      const lick = on(0.8, 2.8, t) || on(4.4, 5.6, t), rub = on(2.9, 4.3, t) || on(5.7, 7.7, t);
      if (on(0.3, 2.9, t) || on(4.3, 5.7, t)) { this.reach(L, add(m, [-1, 4, -4 + Math.sin(t * 7) * 1.5]), 0.8); g.hy = 0.12; g.hp = -0.16 + Math.sin(t * 7) * 0.06; this.lids(0.62); g.gy = -0.5; g.gx = 0.3; }
      if (lick) { const k = Math.sin(t * 7); g.tongue = clamp(k * 1.2 + 0.2); g.mouth = 0.22; }
      if (rub) { const a = Math.sin((t - 2.9) * 4.4), e0 = at(this.B.hc, this.B.head, [22 - Math.max(0, a) * 7, 29, 12 + a * 12]); this.reach(L, e0, 0.2); g.hr = 0.2 - a * 0.08; g.hp = -0.2; g.hy = 0.1; g.earL = 0.5 + a * 0.3; g.earB = 0.1 + Math.max(0, a) * 0.25; g.happy = 1; g.smile = 1; }
      if (on(7.7, 8.6, t)) { g.lidL = 0.9; g.lidR = 0.25; g.smile = 1; this.look(null); }
    }
    if (this.act === 'уснул') {
      const zz = ease(1.2, 6.6, t); 
      if (t < 1.2) { g.mouth = on(0.3, 1, t) ? 0.9 : 0; this.lids(on(0.3, 1.1, t) ? 0.9 : 0.5); g.hp = on(0.3, 1, t) ? 0.24 : 0; this.ears(0.4, 0.2); }
      if (on(1.2, 7, t)) { const nod = Math.sin(clamp((t - 2.6) / 1.4) * Math.PI); this.lids(on(3.75, 4.1, t) ? 0.5 : 0.62 + zz * 0.4); g.hp = -0.34 * ease(2, 5, t) - nod * 0.16; g.hr = 0.2 * zz; g.z = mix(30, 6.5, ease(3.4, 6.9, t)); g.bend = -0.12 * zz; this.ears(0.16 + zz * 0.34, 0.1); g.au = g.bu = 8 - zz; g.pa = g.pb = 1 - zz * 0.7; g.tq = -0.5 * zz; g.smile = 0.8; if (t > 2.4 && this.n % 26 === 0) this.bits.push({ p: at(this.B.hc, this.B.head, [10, -20, 20]), v: [7, 0, 13], t: 0, life: 2.2, k: 'сон', s: this.rnd() }); if (t > 4 && this.n % 18 === 0) this.ring(30 + zz * 20, 1.6); }
      if (e(7)) { this.s.hit('z', 230); this.s.hit('hz', 30); this.splash([this.s.now.x, 12, 0], 80, 86); this.ring(80, 2); this.ring(50, 1.4); this.bits = this.bits.filter((b) => b.k !== 'сон'); this.spread = 0.25; }
      if (on(7, 9.2, t)) { g.z = 58; g.fluff = 2.6; g.pup = 0.08; this.lids(-0.05); g.mouth = t < 7.8 ? 0.9 : 0.1; this.ears(0.62, 0.35); g.legs = 1; g.ff = 24; g.gf = 24; g.fu = -20; g.gu = -20; g.tq = -0.9; this.reach(0, add(this.B.sh[0], [-24, 12, 14]), 1); this.reach(1, add(this.B.sh[1], [24, 12, 14]), 1); g.hp = t < 8 ? 0.1 : -0.3; }
      if (on(9.2, 11.4, t)) { g.z = 48; g.fluff = 1; g.legs = 1; const k = on(9.8, 10.9, t) ? 1 : 0; g.ff = 33 + Math.sin(t * 30) * 2.5 * k; g.fu = -7 + Math.cos(t * 30) * 1.5 * k; g.gf = 24; g.gu = -18; this.look(add(this.P.o, [-14, 50, -10])); g.angry = 0.6; this.lids(0.35); this.ears(0.5, 0.3); if (k && this.n % 2 === 0) this.bits.push({ p: add(at(this.P.o, this.hip(), [44, 11, 0]), [0, 0, 0]), v: [(this.rnd() - 0.6) * 60, this.rnd() * 30, 20 + this.rnd() * 30], t: 0, life: 3, k: 'капля', s: this.rnd() }); }
      if (on(11.4, 13, t)) { this.look(null); this.lids(0.5); g.angry = 0.25; g.gx = on(12, 12.6, t) ? -0.8 : 0; }
      if (t > 7.6) this.spread = mix(this.spread, 0, 0.05);
    }
    if (this.act === 'стекло') {
      const k = ease(0.4, 2.6, t) - ease(7.6, 9.4, t); if (on(0.4, 7.7, t)) { g.y = 118; g.z = 20; } if (t < 7.7) { this.look([CAM[0] - 10, CAM[1], CAM[2] - 4], 0.8); this.lids(0.04); g.pup = 0.3 + k * 0.6; this.ears(0.04, -0.1); }
      if (on(2.9, 4.4, t)) { g.puff = Math.sin(t * 15) * 0.5; g.hp = Math.sin(t * 7.5) * 0.05; g.hr = 0.12; }
      for (const [a, h0] of [[4.3, 0], [5.1, 1], [5.9, 0], [6.7, 1]] as const) {
        if (on(a, a + 0.8, t)) { const u = Math.sin(clamp((t - a) / 0.8) * Math.PI), sx = h0 ? 1 : -1; this.reach(h0, [this.B.sh[h0][0] + sx * 9, this.B.sh[h0][1] + 14 + u * 15, this.B.sh[h0][2] - 4 + u * 2], 1); g.happy = t > 5.1 ? 1 : 0; g.lean = sx * -0.04; }
        if (e(a + 0.42)) { const p = add(this.P.hands[h0], [0, 6, 0]), q = project(p); this.prints.push({ x: q[0], y: q[1], r: 4.6 * q[3], t: 0 }); }
      }
      if (on(7.7, 9.6, t)) { this.look(null); this.lids(0.35); g.smile = 1; }
    }
    if (this.act === 'чих') {
      if (on(0.2, 2.5, t)) { const w = ease(0.4, 2.3, t); g.hp = 0.42 * w; g.lidL = 0.55 + w * 0.3; g.lidR = 0.5 + w * 0.2; g.mouth = w * 0.55; this.ears(0.2 + w * 0.3, 0.3 * w); g.puff = Math.sin(t * 20) * 0.25; if (this.n % 7 === 0 && t < 1.6) this.bits.push({ p: add(this.mouthP(24), [(this.rnd() - 0.5) * 14, 0, 20]), v: [0, 0, -16], t: 0, life: 1.1, k: 'пыль', s: this.rnd() }); g.z = 34; }
      if (e(2.5)) { this.s.hit('y', -150); this.s.hit('hp', -9); this.s.hit('z', 40); this.spark(this.mouthP(26), 20, 80, 0.8); this.ring(110, 2.2); this.cr.forEach((c) => { const d = norm(sub(c.p, this.B.hc)); c.v = add(c.v, d, 300); }); }
      if (on(2.5, 2.9, t)) { g.happy = 1; g.mouth = 0.5; g.hp = -0.4; g.angry = 0.4; this.ears(0.7, 0.4); g.fluff = 1.2; }
      if (on(2.9, 4.2, t)) { this.lids(0.02); g.pup = 0.7; this.look(this.cr[0].p, 0.8); }
      if (on(4.2, 5, t)) { g.tongue = 1; this.lids(0.6); }
    }
  }
  private reset(j: number): void { const s = makeStones()[j]; s.gl = 0; this.st[j] = s; }

  /** Мелочи покоя: ухо дёрнулось, глянул на кристалл, зевнул. */
  private small(t: number): void {
    const g = this.s.to;
    if (this.little === 'ухо' && on(0.6, 0.85, t)) g.earL = 0.62; if (this.little === 'ухо' && on(1.0, 1.2, t)) g.earL = 0.5;
    if (this.little === 'кристалл' && on(0.4, 2.6, t)) { let b = this.cr[0]; for (const c of this.cr) if (c.p[1] > b.p[1]) b = c; this.look(b.p, 0.8); this.lids(0.18); g.pup = 0.5; }
    if (this.little === 'щурится' && on(0.5, 2.4, t)) { this.lids(on(0.8, 1.9, t) ? 0.95 : 0.5); g.smile = 1; }
    if (this.little === 'осматривается') { if (on(0.4, 1.5, t)) this.look([-90, 60, 70]); if (on(1.5, 2.6, t)) this.look([90, 60, 80]); }
    if (this.little === 'облизнулся' && on(0.7, 1.15, t)) g.tongue = 1;
  }

  // ——— тело: пружины, хвост, кисточки, торквес, кристаллы ———
  private body(dt: number): void {
    this.s.step(dt); this.P = this.pose(); this.B = bones(this.P);
    this.arms();
    const to = this.tailGoal(); this.tail = to.map((q, i) => i === 0 ? q : mixV(this.tail[i] ?? q, q, mix(0.75, 0.24, i / 12)));
    for (let i = 1; i < 13; i++) { const d = sub(this.tail[i], this.tail[i - 1]); this.tail[i] = add(this.tail[i - 1], d, 7.7 / (len(d) || 1)); }
    const n = this.neck(), d = sub(n, this.tc); this.tcv = add([this.tcv[0] * 0.72, this.tcv[1] * 0.72, this.tcv[2] * 0.72], d, 4.2); this.tc = add(this.tc, this.tcv, dt); { const q = sub(this.tc, n), l = len(q); if (l > 2) this.tc = add(n, q, 2 / l); }
    this.P.tail = this.tail; this.P.tc = this.tc;
    for (const i of [0, 1]) { this.tassR[i].step(dt, tassel(this.B, this.P, i), () => [i ? 90 : -90, 40, 0]); this.P.tass[i] = this.tassR[i].p[3]; }
    const near: [V3, number][] = [...this.tail.filter((_, i) => i % 2 === 0).map((v): [V3, number] => [v, 6]), [this.tail[12], 9], ...this.P.hands.map((v): [V3, number] => [v, 8])]; if (this.yarn.on) near.push([this.yarn.p, this.yarn.r]); if (this.fish.on) near.push([this.fish.p, 12]); near.push([this.B.cc, 15], [this.P.o, 17]);
    this.st.forEach((s, i) => { if (this.off(i)) for (const k of [-0.6, 0, 0.6]) near.push([add(s.c, s.m.u, s.h * k), 15]); });
    this.cr.forEach((c, i) => { const o = this.orbit(i), a = sub(o, c.p); c.v = add([c.v[0] * 0.86, c.v[1] * 0.86, c.v[2] * 0.86], a, 1.1); for (const [v, R] of near) { const q = sub(c.p, v), l = len(q); if (l < R + 11) { c.p = add(c.p, q, ((R + 11 - l) / (l || 1)) * 0.5); } } c.p = add(c.p, c.v, dt); c.a = ((i + this.T / 4) * TAU) / 3 * 2; });
  }
  /** Кисти не входят в голову, колени и клубок; локоть и браслет ищут свободное место. */
  private arms(): void {
    const P = this.P, B = this.B; P.tail = this.tail; const all = heroPrims(P, B), hard = all.filter((p) => p.g === 'голова' || p.g === 'тело' || p.g === 'нога' || p.g === 'камень'), ball = this.yarnPrims(), head = hard.filter((p) => p.g !== 'нога'), ears = all.filter((p) => p.g![0] === 'у');
    const E: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
    for (const i of [0, 1]) {
      const h = P.hands[i], q = putHand(h, B.sh[i], 30.6, 5.6, [...hard, ...ears, ...ball]), d = sub(q, h); this.push[i] = mixV(this.push[i], d, 0.6); P.hands[i] = add(h, this.push[i]);
      const e = putElbow(B.sh[i], P.hands[i], 15.5, 8.2, pole(B, i), this.ea[i], [...head, ...ball]); this.ea[i] = e.a; E[i] = e.e;
      // браслет съезжает по руке, если упёрся
      const w = norm(sub(P.hands[i], e.e)); let best = 0.38, cost = 1e9;
      for (let k = 0.14; k < 0.6; k += 0.06) { const c = mixV(e.e, P.hands[i], k); let v = Math.abs(k - 0.38) * 6; const s = norm([w[1], -w[0], 0.001]), u: V3 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]]; for (let a = 0; a < 8; a++) { const x = add(add(c, s, Math.cos(a * 0.785) * 6.9), u, Math.sin(a * 0.785) * 6.9); for (const o of [...hard, ...ball]) { const t = press(o, x, 1); if (t) v += t.d; } } if (v < cost) { cost = v; best = k; } }
      this.cuff[i] = mix(this.cuff[i], best, 0.35);
      // он не надет, а парит: может ещё и отплыть вбок
      let c = mixV(e.e, P.hands[i], this.cuff[i]); const c0 = c, s = norm([w[1], -w[0], 0.001]), u: V3 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]];
      for (let it = 0; it < 6; it++) for (let a = 0; a < 8; a++) { const x = add(add(c, s, Math.cos(a * 0.785) * 6.4), u, Math.sin(a * 0.785) * 6.4); for (const o of [...hard, ...ball]) { const t = press(o, x, 0.6); if (t) c = add(c, t.n, t.d * 0.4); } }
      const q2 = sub(c, c0), l = len(q2); this.slip[i] = mixV(this.slip[i], l > 3 ? add([0, 0, 0], q2, 3 / l) : q2, 0.5);
    }
    P.elb = E;
  }
  start(a: string): void { this.next = a; }
  poke(): void { this.next ||= this.rnd() < 0.5 ? 'стекло' : 'чих'; }
  tick(): void {
    this.n++; this.T = this.n / 24; const dt = 1 / 24, edge = this.n % (ROUND * 24) === 0; this.home = false; this.flash = this.flash > 0.03 ? this.flash * 0.8 : 0;
    if (edge) { this.ring(46, 1.9); if (!this.act) { this.home = this.calm(); if (this.home) this.choose(); } }
    this.s.rest(); const g = this.s.to;
    if (this.act) { const t = (this.n - this.at0) / 24; if (t > ACTS[this.act]) this.stop(); else this.play(t); }
    else if (this.little) this.small((this.n - this.little0) / 24);
    if (this.blink >= 0) { this.blink += dt / 0.3; if (this.blink > 1) this.blink = -1; } else if (--this.blinkAt < 0 && this.n % 96 > 8 && this.n % 96 < 80) { this.blink = 0; this.blinkAt = 60 + this.rnd() * 90; }
    void g; this.body(dt);
    for (const r of this.ripples) r.t += dt; this.ripples = this.ripples.filter((r) => r.t < r.life);
    for (const p of this.prints) p.t += dt; this.prints = this.prints.filter((p) => p.t < 3.2);
    for (const b of this.bits) { b.t += dt; if (b.k === 'капля') { b.v[2] -= 170 * dt; if (b.p[2] < 0) { b.t = 99; if (b.s > 0.86) this.ring(8, 0.7, b.p[0], b.p[1]); } } else if (b.k === 'звезда' && b.s < 1.5) b.v = [b.v[0] * 0.95, b.v[1] * 0.95, b.v[2] * 0.95 - 0.6]; b.p = add(b.p, b.v, dt); }
    this.bits = this.bits.filter((b) => b.t < b.life);
  }
  private calm(): boolean { const q = this.s; return (Object.keys(DEF) as Key[]).every((k) => Math.abs(q.now[k] - DEF[k][0]) < (k === 'x' || k === 'y' || k === 'z' ? 0.7 : 0.4)) && !this.bits.length; }
  private choose(): void {
    if (!this.next && this.now !== 'парит' && this.rnd() < 0.75 || !this.next && this.rnd() < 0.25 || !this.next && this.n < 100) { this.now = 'парит'; this.little = ['ухо', 'кристалл', 'щурится', 'осматривается', 'облизнулся'][Math.floor(this.rnd() * 5)]; this.little0 = this.n; return; }
    if (!this.bag.length) { this.bag = Object.keys(ACTS); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    this.act = this.next || this.bag.pop()!; this.next = ''; this.now = this.act; this.at0 = this.n; this.little = ''; this.pick = this.rnd() < 0.5 ? 0 : 3; this.log.push(`${this.T.toFixed(0)}с ${this.act}`);
  }
  private stop(): void { this.act = ''; this.con = [0, 0, 0]; this.eyeM = { lid: 0, pup: 0, x: 0, y: 0 }; this.st = makeStones(); this.fish.on = this.yarn.on = false; this.spread = 0; }

  // ——— что показать ———
  off(i: number): boolean { return this.act === 'луна' ? this.st[i].up > 0 : this.act === 'камень' && i === this.pick && (this.st[i].up > 0 || this.stMode > 0); }
  eye = (px: Px): void => moonEye(px, this.eyeM.lid, this.eyeM.pup, this.eyeM.x, this.eyeM.y);
  whisk(): V3[][] { return whiskers(this.P, this.B); }
  private fishPrims(): Prim[] {
    const f = this.fish; if (!f.on) return [];
    const m = basis(Math.atan2(f.d[1], f.d[0]), Math.asin(clamp(f.d[2], -1, 1)) * 0.7), S = f.s, w = (k: number) => Math.sin(f.w - k * 2.6) * (0.6 + k * 3.4) * S, pt = (k: number): V3 => at(f.p, m, [(10 - k * 24) * S, w(k), 0]), out: Prim[] = [];
    const R0 = [3.2, 5.4, 5.6, 4.2, 2.4, 1.4]; for (let i = 0; i < 5; i++) out.push(cone(pt(i / 5), pt((i + 1) / 5), R0[i] * S, R0[i + 1] * S, GOLD, 1.5, (_q, _n, v) => { const q = inv(m, sub(v, f.p)); return Math.sin(q[0] * 1.5 / S + Math.abs(q[2]) * 0.9 / S) > 0.86 && q[0] < 6 * S ? YR[1] : null; }));
    const T = pt(1), t2 = pt(1.36); for (const z of [1, -1]) out.push(cone(T, add(t2, [0, 0, z * 7 * S]), 1.5 * S, 0.8 * S, YR, 1)); out.push(cone(at(pt(0.35), m, [0, 0, 4 * S]), at(pt(0.62), m, [0, 0, 9 * S]), 1.8 * S, 0.5 * S, YR, 1));
    for (const s of [1, -1]) { const e = at(pt(0.1), m, [1.2 * S, s * 3.6 * S, 1.2 * S]); out.push(ell(e, m, [1.4 * S, 1.2 * S, 1.4 * S], [INK, INK, INK, INK])); }
    return out.map((p) => ({ ...p, g: 'рыба' }));
  }
  private yarnPrims(): Prim[] {
    const y = this.yarn; if (!y.on) return []; const m = basis(y.spin, y.spin * 0.6, 0.4);
    return [{ ...ell(y.p, m, [y.r, y.r, y.r], YR, 0, (q) => { const a = q[0] / y.r, b = q[1] / y.r, c = q[2] / y.r, k = Math.abs(a) > Math.abs(b) && Math.abs(a) > Math.abs(c) ? b * 1.2 + c * 0.7 : Math.abs(b) > Math.abs(c) ? c * 1.2 - a * 0.6 : a * 1.1 + b * 0.8; return Math.sin(k * 21) > 0.72 ? YR[0] as never : null; }), g: 'клубок' }];
  }
  bodies(): Bod[] {
    const out: Bod[] = [{ ink: INK, prims: heroPrims(this.P, this.B) }, { ink: INK, prims: this.cr.map((c, i) => crystal(c.p, basis(c.a), 5.6, 'кристалл' + i)) }];
    const f = this.fishPrims(), y = this.yarnPrims(); if (f.length) out.push({ ink: hex('#5a2410'), prims: f }); if (y.length) out.push({ ink: hex('#5a2410'), prims: y });
    this.st.forEach((s, i) => { if (this.off(i)) out.push({ ink: STONE_INK, prims: stonePrims(s), still: true }); });
    return out;
  }
  over(px: Px): void {
    if (this.yarn.on && this.act === 'клубок') { const y = this.yarn; let a: V3 = add(y.p, [0, 0, -y.r]); for (let i = 1; i <= 16; i++) { const k = i / 16, b: V3 = [y.p[0] - k * 34 + Math.sin(k * 9 + y.spin) * 9 * k, y.p[1] + 2, y.p[2] - y.r - k * 16 + Math.cos(k * 8 + y.spin) * 7 * k]; thread(px, a, b, YR[2]); a = b; } }
    for (const b of this.bits) {
      const q = project(b.p), x = Math.round(q[0]), y = Math.round(q[1]), z = len(sub(b.p, CAM)), k = b.t / b.life; if (x < 0 || y < 0 || x >= W || y >= H || q[2] < 5 || px.z[y * W + x] < z - 4) continue;
      if (b.k === 'капля') { const R = b.s > 0.78 ? 2 : b.s > 0.3 ? 1 : 0; for (let v = 0; v <= R; v++) for (let u = 0; u <= R; u++) if (R < 2 || (u !== 0 && u !== 2) || v === 1) px.set(x + u, y + v, DROP[u + v === R ? 1 : u + v < R ? 0 : 2]); }
      else if (b.k === 'сон') { const s = 3 + Math.round(k * 3); for (let i = 0; i <= s; i++) { px.set(x + i, y, STAR[1]); px.set(x + i, y + s, STAR[1]); px.set(x + s - i, y + i, STAR[1]); } }
      else if (b.k === 'пыль') px.set(x, y, STAR[1 + (b.s > 0.5 ? 1 : 0)]);
      else { const r = b.s > 1.5 ? 4 : k < 0.5 ? (b.s > 0.5 ? 2 : 1) : k < 0.8 ? 1 : 0, c = STAR[Math.min(3, Math.floor(k * 3))]; px.set(x, y, STAR[0]); for (let i = 1; i <= r; i++) for (const [u, v] of [[i, 0], [-i, 0], [0, i], [0, -i]]) px.set(x + u, y + v, i === r ? STAR[2] : c); }
    }
    // отпечатки лап на стекле
    for (const p of this.prints) { const k = p.t / 3.2; for (const [u, v, r] of [[0, 0.35, 1], [-1.15, -0.7, 0.5], [-0.4, -1.25, 0.52], [0.4, -1.25, 0.52], [1.15, -0.7, 0.5]]) { const R = r * p.r * 0.9, cx = p.x + u * p.r, cy = p.y + v * p.r; for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const d = hyp(x - cx, y - cy); if (d < R) px.blend(x, y, DROP[0], (k < 0.5 ? 0.4 : k < 0.75 ? 0.26 : 0.13) * (d > R - 1.3 ? 1.5 : 1)); } } }
  }
  marks(): Record<string, V3> { return { голова: this.B.hc, тело: this.P.o, лапаЛ: this.P.hands[0], лапаП: this.P.hands[1], хвост: this.tail[12] }; }
  back(): void {}
}
void norm; void dot; void ZM;
