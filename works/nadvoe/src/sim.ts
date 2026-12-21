// Жизнь героя. Тело — пружины, шаг с опорой, грива и рукава на верёвочной физике.
// Меч — направление в осях тела; удар — дуга с настоящей плоскостью разреза. Сценки он выбирает сам.
import { armPole, BL, bones, DK, solids, type Bones, type Pose } from './hero';
import { press, putElbow, putHand, putRod } from '../engine/all';
import { add, at, basis, CAM, clamp, cone, dir, ell, dot, halfW, hyp, inv, len, mix, mixV, norm, sub, type M3, type Prim, type V3 } from '../engine/all';
import type { Rift, Scene } from './stage';
import { cross, Grass, org, Q1, RAD, reform, rng, ROUND, split, stepPiece, thing, thingPrims, type Fx, type Kind, type MoonCut, type Piece, type Shock, type Thing } from './world';

const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const ease = (t: number) => t * t * (3 - 2 * t);
const eOut = (t: number) => 1 - (1 - t) ** 3;
type Gen = Generator<void, void, void>;
const CH = {
  hip: [11, 0.62], pit: [10, 0.7], rol: [10, 0.7], tw: [12, 0.7], bend: [10, 0.6], lean: [10, 0.65], hy: [9, 0.75], hp: [10, 0.7], hr: [10, 0.62], sq: [18, 0.35],
  lid: [30, 0.95], brow: [18, 0.75], gx: [26, 0.9], gy: [26, 0.9], cross: [20, 0.8], pup: [18, 0.6], mouth: [22, 0.65], grin: [16, 0.8], puff: [18, 0.5], wind: [2.4, 1], sh: [9, 0.8], shy: [9, 0.8], knee: [9, 0.9],
} as const;
type Ch = keyof typeof CH;
const BASE: Record<Ch, number> = { hip: 29.5, pit: 0, rol: 0, tw: 0, bend: 0, lean: 0, hy: 0, hp: 0, hr: 0, sq: 0, lid: 0.12, brow: 0.6, gx: 0, gy: 0, cross: 0, pup: 1, mouth: 0, grin: 0.35, puff: 0, wind: 0.8, sh: -0.3, shy: 0.35, knee: 0 };
type Stance = 'stand' | 'wide' | 'iai' | 'lunge' | 'sit' | 'high';
const HOME: Record<Stance, [number, number][]> = { stand: [[2, 14], [-3, -14]], wide: [[3, 22], [-3, -22]], iai: [[-17, 13], [19, -9]], lunge: [[-27, 11], [25, -9]], sit: [[13, 5], [15, -7]], high: [[-12, 12], [12, -12]] };
const VIEW: V3 = [0, CAM[1], CAM[2] - 26];
const HOMED: V3 = [112, -46, 15], LAMP: V3 = [-104, -92, 27.5], LOOKD = 1.75;
/** Место, куда он возвращается, когда поле прибрано. */
const SPOT = [-8, 4];
const REST0: V3 = [5, 21, -13], REST1: V3 = [5, -24, -13];

export class Sim implements Scene {
  T = 0; r: () => number;
  /** Весь экран занят той стороной: человеческого тела не видно. */
  get other(): boolean { return this.demon && this.rift.d0 < -400 && this.rift.d1 > 400; }
  /** Часы фона: идут ровно, даже когда удар останавливает время. */
  q = 0; breeze = 1; calm = 1; home = false; private busy = 0; private nap = true; private hop = 0;
  get t(): number { return (this.q % (ROUND * 24)) / 24; }
  x = 6; y = -250; z = 0; vz = 0; v = 0; yaw = 1.5; w = 0; air = false;
  tg = { ...BASE }; c = { ...BASE }; cv = Object.fromEntries(Object.keys(BASE).map((k) => [k, 0])) as Record<Ch, number>;
  want = { v: 0, yaw: null as number | null, turn: 5 };
  stance: Stance = 'stand'; gait = 0; bob = 0; sway = 0; bow = 0; fold = 0; private went = false;
  feet: V3[] = []; fs: { p: V3; from: V3; sw: boolean; u0: number; yaw: number; st: number }[] = [];
  h: [V3, V3] = [[...REST0], [...REST1]]; hv: [V3, V3] = [[0, 0, 0], [0, 0, 0]]; ht: [V3, V3] = [[...REST0], [...REST1]]; hk = 13;
  hw: [(() => V3) | null, (() => V3) | null] = [null, null]; grip = false;
  sw = { mode: 'sheath' as 'sheath' | 'out' | 'noto', dir: [0.4, -0.5, 0.75] as V3, tg: [0.4, -0.5, 0.75] as V3, out: 0, k: 9, shine: -1, aim: 0, back: 0 };
  /** Откуда клинок начал искать устье: рукоять в осях груди, направление, сколько ещё снаружи. */
  private nt = { h: [0, 0, 0] as V3, d: [0, 0, 1] as V3, out: 1 };
  happy = 0; look: (() => V3 | null) | null = null; blink = 2;
  mane: { p: V3[]; o: V3[] }[] = []; rope: { p: V3[]; o: V3[] }[] = []; slv: { p: V3; o: V3 }[] = [];
  ts = 1; stop = 0;
  grass: Grass; wind = 0.8; shocks: Shock[] = []; things: Thing[] = []; fx: Fx[] = [];
  moon: MoonCut = { on: false, a: 0.5, s: 0, g: 0, line: 0 };
  rift: Rift = { on: false, x: 160, y: 120, a: -0.7, d0: 0, d1: 0, s: 0, line: 0 };
  glow = 0; trail: Scene['trail'] = []; dash: Scene['dash'] = null; flash = 0; shake = 0;
  demon = false; private spinning = 0;
  act: { name: string; g: Gen }; log: string[] = []; last: string[] = [];
  lastRift = -20; lastMoon = -40; nid = 1; tired = 0; tap: V3 | null = null;
  b!: Bones; pose!: Pose; hilt: V3 = [0, 0, 0]; bdir: V3 = [1, 0, 0]; sheath = { p: [0, 0, 0] as V3, d: [1, 0, 0] as V3 };
  private ea = [0, 0, 0, 0]; private lh: V3 | null = null; private rh: V3 | null = null; private rs: V3 | null = null; private rb: V3 | null = null; private big = 0; private wall: Prim[] = []; private rods: Prim[] = []; pass: Thing | null = null;

  constructor(seed: number) {
    this.r = rng(seed);
    this.grass = new Grass();
    for (const h of HOME.stand) { const p = this.local(h[0], h[1]); this.fs.push({ p, from: p, sw: false, u0: 0, yaw: this.yaw, st: -1 }); }
    this.things.push(thing('lamp', [...LAMP], this.nid++, 0.35), thing('daruma', [...HOMED], this.nid++, LOOKD));
    this.sw.mode = 'out'; this.sw.out = 1; this.sw.dir = norm([-0.6, -0.1, 0.74]); this.carry(); this.h[1] = [...this.ht[1]]; // входит с мечом на плече
    this.build(true);
    this.act = { name: 'идёт', g: this.enter() };
    this.log.push('0.0 идёт');
    for (let i = 0; i < 30; i++) { this.build(); this.cloth(1 / 24); }
  }
  // ——— мелочи ———
  rnd(a: number, b: number) { return a + this.r() * (b - a); }
  sgn() { return this.r() < 0.5 ? -1 : 1; }
  local(f: number, s: number, z = 0): V3 { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x + c * f - n * s, this.y + n * f + c * s, z]; }
  wd(v: V3): V3 { return dir(basis(this.yaw + this.c.tw * 0.6), v); }
  hit(k: Ch, v: number) { this.cv[k] += v; }
  puffs(p: V3, s: number, n: number, sp = 30) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28; this.fx.push({ k: 'dust', p: [p[0] + Math.cos(a) * 3, p[1] + Math.sin(a) * 3, 2 + this.r() * 3], v: [Math.cos(a) * sp * this.r(), Math.sin(a) * sp * this.r(), 6 + this.r() * 16], t: 0, life: 0.4 + this.r() * 0.4, s: s * (0.7 + this.r() * 0.7) }); } }
  clips(p: V3, up = 60) { this.fx.push({ k: 'clip', p: [...p], v: [this.rnd(-26, 26), this.rnd(-14, 14), this.rnd(up * 0.4, up)], t: 0, life: this.rnd(1, 2.4), s: this.rnd(1.6, 3.4), c: this.r() * 4 }); }
  sparks(p: V3, n: number, sp: number) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28, b = this.r() * 1.4 - 0.2; this.fx.push({ k: 'spark', p: [...p], v: [Math.cos(a) * Math.cos(b) * sp, Math.sin(a) * Math.cos(b) * sp, Math.sin(b) * sp], t: 0, life: this.rnd(0.15, 0.4), s: 1 }); } }
  star(p: V3, s: number) { this.fx.push({ k: 'star', p: [...p], v: [0, 0, 0], t: 0, life: 0.45, s }); }
  shock(p: V3, k: number, v = 170) { this.shocks.push({ p: [p[0], p[1], 0], r: 4, v, k }); }
  tsuke(c = 0) { this.fx.push({ k: 'tsuke', p: this.b.hc, v: [0, 0, 0], t: 0, life: 0.22, s: 1, c }); }
  one(k: Kind) { return this.things.find((t) => t.k === k); }

  // ——— такт ———
  tick(): void {
    this.q++; this.home = false; this.breeze += clamp(this.calm - this.breeze, -1 / 36, 1 / 36);
    if (this.stop > 0) { this.stop--; this.shake *= 0.6; return; }
    const dt = this.ts / 24;
    this.T += dt; this.tired += dt;
    if (this.act.g.next().done) this.pick();
    this.step(dt);
  }
  private step(dt: number): void {
    const c = this.c, tg = { ...this.tg };
    // взгляд
    if (this.look) {
      const t = this.look();
      if (t) {
        const q = inv(basis(this.yaw + c.tw, c.bend + c.pit), sub(t, this.b.hc));
        const yw = clamp(Math.atan2(q[1], q[0]), -1.9, 1.9), pt = clamp(Math.atan2(q[2], hyp(q[0], q[1])), -0.7, 0.8);
        tg.hy += clamp(yw * 0.85, -1.15, 1.15); tg.hp += pt * 0.7;
        tg.gx += clamp((yw - c.hy) * 1.4, -1, 1); tg.gy += clamp((pt - c.hp) * 1.4, -1, 1);
      }
    }
    this.blink -= dt;
    if (this.blink < 0 && tg.lid < 0.6) { tg.lid = 1; if (this.blink < -0.09) this.blink = this.rnd(1.6, 5); }
    // курс и скорость
    if (this.want.yaw !== null) { const d = wrap(this.want.yaw - this.yaw); const w = clamp(d * 7, -this.want.turn, this.want.turn); this.w += (w - this.w) * clamp(dt * 12); } else this.w *= Math.exp(-dt * 10);
    this.yaw += this.w * dt + this.spinning * dt;
    if (!this.air) this.v += clamp(this.want.v - this.v, -260 * dt, 150 * dt);
    this.x += Math.cos(this.yaw) * this.v * dt; this.y += Math.sin(this.yaw) * this.v * dt;
    if (this.act.name !== 'идёт') this.y = clamp(this.y, -170, 62);
    const lim = this.act.name === 'идёт' ? 400 : halfW(this.y) - 46; this.x = clamp(this.x, -lim, lim);
    if (this.air) {
      this.vz -= 330 * dt; this.z += this.vz * dt;
      if (this.z <= 0) { const h = clamp(-this.vz / 190); this.z = 0; this.vz = 0; this.air = false; this.hit('hip', -170 * h); this.hit('bend', -4 * h); this.hit('sq', 8 * h); this.puffs([this.x, this.y, 0], 4, 5 + h * 8, 60); this.shock([this.x, this.y, 0], 0.5 + h * 0.7); }
    }
    this.steps(dt);
    this.bodyThings(dt);
    const lean = clamp(this.v / 130) * -0.34;
    tg.bend += lean; tg.rol -= clamp(this.w * this.v * 0.0012, -0.2, 0.2);
    for (const k of Object.keys(CH) as Ch[]) for (let i = 0; i < 2; i++) { const [f, z] = CH[k], h = dt / 2; this.cv[k] += ((tg[k] - c[k]) * f * f - this.cv[k] * 2 * z * f) * h; c[k] += this.cv[k] * h; }
    this.wind = Math.max(0, c.wind);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) for (let s = 0; s < 2; s++) { const h = dt / 2; this.hv[i][j] += ((this.ht[i][j] - this.h[i][j]) * this.hk * this.hk - this.hv[i][j] * 1.35 * this.hk) * h; this.h[i][j] += this.hv[i][j] * h; }
    if (this.sw.mode === 'out') this.sw.dir = norm(mixV(this.sw.dir, this.sw.tg, clamp(dt * this.sw.k)));
    if (this.sw.shine >= 0) { this.sw.shine += dt * 2.2; if (this.sw.shine > 1.1) this.sw.shine = -1; }
    this.big += clamp((this.rift.on ? 1 : 0) - this.big, -dt * 2, dt * 2);
    this.solidThings();
    this.build();
    this.cloth(dt);
    // мир
    for (const t of this.things) {
      t.age += dt;
      if (t.k === 'daruma') { this.homing(t.ps[0], dt); if (this.nap) continue; }
      for (const q of t.ps) {
        q.age += dt; q.heat = Math.max(0, q.heat - dt * 0.35);
        for (let i = 0; i < 3; i++) {
          const h = stepPiece(t, q, dt / 3);
          if (h > 60 && q.rest <= 0) { q.rest = 0.25; this.shock([q.c[0], q.c[1], 0], clamp(h / 260) * (t.k === 'rock' ? 1.2 : 0.5)); this.puffs([q.c[0], q.c[1], 0], t.k === 'rock' ? 5 : 2.6, Math.min(10, h / 26), h * 0.3); if (t.k === 'rock' && h > 130) this.shake = 4; }
        }
        q.rest -= dt;
        const lx = halfW(q.c[1]) - 16; if (Math.abs(q.c[0]) > lx) { q.c[0] = clamp(q.c[0], -lx, lx); q.v[0] *= -0.5; }
        if (q.c[1] > 74 || q.c[1] < -190) { q.c[1] = clamp(q.c[1], -190, 74); q.v[1] *= -0.5; }
        if (q.age > (t.k === 'rock' ? 5 : 9) && t.k !== 'lamp' && q.cuts.length && q.hand < 0) q.sink = true;
      }
      t.ps = t.ps.filter((q) => q.c[2] > -26);
      if (!t.ps.length) t.age = -1;
    }
    this.things = this.things.filter((t) => t.ps.length);
    // вещи не проходят друг сквозь друга
    const L = this.things.flatMap((t) => t.ps.filter((q) => q.hand < 0 && !q.held).map((q) => ({ t, q, r: RAD[t.k] * (q.cuts.length ? 0.66 : 0.95) * (t.k === 'lamp' ? 0.45 : 1) })));
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d = sub(b.q.c, a.q.c), l = len(d) || 1, o = a.r + b.r - l;
      if (o <= 0 || (a.t === b.t && a.q.age < 0.5)) continue;
      const n: V3 = [d[0] / l, d[1] / l, (d[2] / l) * 0.3];
      for (const [e, s] of [[a, -1], [b, 1]] as const) if (!e.q.fixed && !e.q.sink) { e.q.c = add(e.q.c, n, s * o * 0.3); e.q.v = add(e.q.v, n, s * o * 3); if (e.t.k === 'daruma') e.q.w = add(e.q.w, [-n[1] * s, n[0] * s, 0], o * 0.4); }
    }
    this.grass.step(dt);
    for (const s of this.shocks) { s.r += s.v * dt; s.k *= Math.exp(-dt * 2.1); }
    this.shocks = this.shocks.filter((s) => s.k > 0.06);
    for (const t of this.trail) t.t += dt; this.trail = this.trail.filter((t) => t.t < 0.2);
    if (this.dash) { this.dash.t += dt; if (this.dash.t > 0.32) this.dash = null; }
    this.flash *= Math.exp(-dt * 14); this.shake *= Math.exp(-dt * 9); this.glow = Math.max(0, this.glow - dt * 4);
    this.moon.line = Math.max(0, this.moon.line - dt * 1.6);
    for (const f of this.fx) {
      f.t += dt; f.p = add(f.p, f.v, dt);
      if (f.k === 'clip' || f.k === 'petal') { f.v[2] += (-34 - f.v[2]) * dt * 1.5; f.v[0] += (this.wind * 42 - f.v[0]) * dt * 0.9; if (f.p[2] < 1) { f.p[2] = 1; f.v = [0, 0, 0]; } }
      else if (f.k === 'juice' || f.k === 'seed') { f.v[2] -= 300 * dt; if (f.p[2] < 0) f.t = f.life; }
      else if (f.k === 'ember') { f.v[2] += 12 * dt; f.v[0] += Math.sin(this.T * 5 + f.p[1]) * 30 * dt; }
      else if (f.k === 'dust') f.v = [f.v[0] * 0.9, f.v[1] * 0.9, f.v[2] * 0.9];
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
    if (this.rift.on && this.rift.d1 - this.rift.d0 > 60) for (let i = 0; i < 2; i++) if (this.r() < dt * 14) this.fx.push({ k: 'ember', p: [this.rnd(-160, 160), this.rnd(-150, 60), 2], v: [this.rnd(-6, 14), 0, this.rnd(16, 40)], t: 0, life: this.rnd(1.2, 2.8), s: this.rnd(0.6, 1.7) });
  }
  /** Неваляшка сама возвращается на место: подпрыгивает вперевалку, пока он занят своим. */
  private homing(q: Piece, dt: number): void {
    if (this.nap) { if (len(q.v) + len(q.w) < 0.01) return; this.nap = false; }
    if (this.act.name === 'дарума' || hyp(q.c[0] - this.x, q.c[1] - this.y) < 34) { this.hop = 0; return; }
    const o = org(q), dx = HOMED[0] - o[0], dy = HOMED[1] - o[1], d = hyp(dx, dy); this.hop += dt;
    if (d > 3) {
      if (this.hop > 0.62 && o[2] < 17) { this.hop = 0; const k = Math.min(62, d / 0.36) / d; q.v = [dx * k, dy * k, 60]; const s = Math.round(this.T * 2) & 1 ? 1 : -1; q.w = [s * 2.6, 0, q.w[2]]; this.puffs([o[0], o[1], 0], 1.6, 2, 20); }
      return;
    }
    if (o[2] > 16.5 || this.hop < 0.4) return;
    // дома: докачалась и замерла
    const m = basis(LOOKD), k = clamp(dt * 5), f = norm(mixV(q.m.f, m.f, k)), s0 = mixV(q.m.s, m.s, k), s = norm(add(s0, f, -dot(s0, f)));
    q.m = { f, s, u: cross(f, s) }; q.v = [0, 0, 0]; q.w = [0, 0, 0]; const c = add(HOMED, dir(q.m, q.com)); q.c = mixV(q.c, c, k);
    if (len(sub(q.c, c)) < 0.05 && dot(q.m.u, m.u) > 0.9999) { q.m = m; q.c = add(HOMED, dir(m, q.com)); this.nap = true; }
  }
  /** Вещи рядом — преграды для рук и меча. */
  private solidThings(): void { this.wall = this.things.filter((t) => t !== this.pass && !t.ps.some((q) => q.hand >= 0)).flatMap((t) => (t.k === 'rock' && t.ps.length === 1 && t.ps[0].c[2] > 26 ? thingPrims({ ...t, ps: [{ ...t.ps[0], c: [t.ps[0].c[0], t.ps[0].c[1], 23] }] }) : thingPrims(t))).filter((p) => hyp(p.c[0] - this.x, p.c[1] - this.y) < 150 + p.br && p.c[2] < 90); }
  /** Тяжёлое не пускает его, лёгкое он сдвигает ногами. */
  private bodyThings(dt: number): void {
    if (this.dash) return;
    for (const t of this.things) for (const q of t.ps) {
      if (q.hand >= 0 || q.c[2] > 45) continue;
      if (!q.fixed && !q.held && q.cuts.length) for (const p of thingPrims({ ...t, ps: [q] })) for (const u of [30, 50, 70, 88]) { const g = press(p, add(this.sheath.p, this.sheath.d, u), 2); if (g) q.c = add(q.c, norm([g.n[0], g.n[1], 0]), -Math.min(3, g.d)); }
      if (q.fixed || t.k === 'rock') {
        for (const p of thingPrims({ ...t, ps: [q] })) {
          const h = press(p, [this.x, this.y, 13], 19); if (h) { const n = norm([h.n[0], h.n[1], 0]), k = Math.min(h.d / Math.max(0.35, hyp(h.n[0], h.n[1])), 160 * dt); this.x += n[0] * k - n[1] * k * 0.35; this.y += n[1] * k + n[0] * k * 0.35; if (q.cuts.length && !q.held && !q.fixed) q.c = add(q.c, n, -k * 0.7); }
          for (const f of this.fs) { const g = press(p, [f.p[0], f.p[1], 7], 9.6); if (g) { const n = norm([g.n[0], g.n[1], 0]), k = Math.min(7, g.d / Math.max(0.35, hyp(g.n[0], g.n[1]))); f.p = [f.p[0] + n[0] * k, f.p[1] + n[1] * k, f.p[2]]; } }
        }
      } else for (const f of [...this.fs.map((f) => f.p), [this.x, this.y, 0] as V3]) {
        const dx = q.c[0] - f[0], dy = q.c[1] - f[1], d = hyp(dx, dy) || 1, o = RAD[t.k] * (q.cuts.length ? 0.8 : 1) + 10.5 - d;
        if (o > 0) { const n: V3 = [dx / d, dy / d, 0]; q.c = add(q.c, n, Math.min(o, 5)); q.v = add(q.v, n, Math.min(o, 5) * 5); if (t.k === 'daruma') q.w = add(q.w, [-n[1], n[0], 0], Math.min(o, 4) * 0.25); }
      }
    }
  }
  // ——— шаг ———
  private steps(dt: number): void {
    const v = Math.abs(this.v), ve = v + Math.abs(this.w) * 9, home = HOME[this.stance];
    const vx = Math.cos(this.yaw) * this.v, vy = Math.sin(this.yaw) * this.v;
    const moving = ve > 5 && this.stance === 'stand' && !this.air;
    const fr = ve / (26 + ve * 0.42), duty = v > 90 ? 0.42 : 0.6;
    if (moving && !this.went) { // первый шаг делает та нога, что стоит дальше сзади; другая уже держит вес
      const bk = (i: number) => (this.fs[i].p[0] - this.x) * Math.cos(this.yaw) + (this.fs[i].p[1] - this.y) * Math.sin(this.yaw);
      this.gait = Math.floor(this.gait) + (bk(1) <= bk(0) ? duty * 0.45 : duty * 0.45 + 0.5);
    }
    this.went = moving; if (moving) { // стоящая нога отстала дальше своей длины — шаг учащается, а не нога тянется
      const far = Math.max(...this.fs.map((f) => (f.sw ? 0 : hyp(f.p[0] - this.x, f.p[1] - this.y)))); this.gait += fr * dt * (1 + clamp((far - 19) / 5) * 1.4);
    }
    const top = (150 + v * 3) * dt;
    this.fs.forEach((f, i) => {
      const was = f.p, hm = this.local(moving ? 4 : home[i][0], home[i][1]);
      if (this.air) { const t = at([this.x, this.y, this.z], basis(this.yaw), [i ? 13 : -15, i ? -8 : 9, i ? 9 : 5]); const k = clamp(dt * 14); f.p = mixV(f.p, t, k); f.p[2] = Math.max(0, f.p[2]); f.sw = false; }
      else if (!moving) {
        // переступает: поднял, перенёс, поставил — по одной ноге
        const d = hyp(hm[0] - f.p[0], hm[1] - f.p[1]), oth = this.fs[1 - i].st >= 0;
        if (f.st < 0 && (f.sw || (d > 2 && !oth))) { f.st = 0; f.sw = true; f.from = [...f.p]; f.u0 = clamp(0.13 + d * 0.007, 0.15, 0.34); }
        if (f.st >= 0) {
          f.st = Math.min(1, f.st + dt / f.u0); const e = ease(f.st), l = hyp(hm[0] - f.from[0], hm[1] - f.from[1]);
          f.p = [mix(f.from[0], hm[0], e), mix(f.from[1], hm[1], e), f.from[2] * (1 - e) + Math.sin(Math.PI * f.st) * Math.min(6, l * 0.4)];
          if (f.st >= 1) { f.st = -1; f.sw = false; f.p[2] = 0; if (l > 6) { this.hit('hip', -8); if (this.stance !== 'stand') this.puffs(f.p, 1.6, 2, 20); } }
        } else f.p[2] = Math.max(0, f.p[2] - dt * 60);
      } else {
        f.st = -1; const ph = (((this.gait + i * 0.5) % 1) + 1) % 1;
        if (ph < duty) { if (f.sw && v > 60) this.puffs(f.p, 2.2, 1, 24); if (f.sw) this.hit('hip', -14); f.sw = false; f.p[2] = Math.max(0, f.p[2] - dt * 90); }
        else {
          const u = (ph - duty) / (1 - duty);
          if (!f.sw) { f.sw = true; f.from = [...f.p]; f.u0 = u; }
          const t = clamp((u - f.u0) / Math.max(0.05, 1 - f.u0)), ah = (duty * 0.5 + (1 - u) * (1 - duty)) / fr, e = ease(t);
          // нога идёт дугой наружу, мимо другой, и высоко: шаг актёра на помосте
          const arc = Math.sin(Math.PI * t) * (i ? -3.5 : 3.5), cs = Math.cos(this.yaw), sn = Math.sin(this.yaw);
          f.p = [mix(f.from[0], hm[0] + vx * ah, e) - sn * arc, mix(f.from[1], hm[1] + vy * ah, e) + cs * arc, Math.sin(Math.PI * t) * (v > 90 ? 11 : 8.5)];
        }
      }
      const d = hyp(f.p[0] - was[0], f.p[1] - was[1], f.p[2] - was[2]);
      if (d > top && !this.dash) f.p = mixV(was, f.p, top / d);
      f.yaw += wrap(this.yaw + (this.stance === 'stand' ? (i ? -0.25 : 0.25) : this.stance === 'iai' || this.stance === 'lunge' || this.stance === 'high' ? (i ? 0 : 0.8) : i ? -0.6 : 0.6) - f.yaw) * clamp(dt * 9);
    });
    this.feet = this.fs.map((f) => f.p);
    const a = this.gait * 2 * Math.PI, m = moving ? clamp(ve / 30) : 0;
    this.bob += (Math.cos(a * 2) * (v > 90 ? 2.6 : 1.3) * m - this.bob) * clamp(dt * 20);
    this.sway += (Math.sin(a - 0.6) * 3.2 * m * (v > 90 ? 0.4 : 1) - this.sway) * clamp(dt * 14); // вес переходит на опорную ногу
    this.fold += ((this.sw.mode === 'noto' || this.hw[0] ? 1 : 0) - this.fold) * clamp(dt * 7);
    this.bow += (0.2 * m - this.bow) * clamp(dt * 8); // колени врозь: штанины не слипаются
    this.tg.rol = moving ? Math.sin(a) * 0.05 * m : this.tg.rol * 0.9;
  }
  // ——— сборка позы ———
  build(first = false): void {
    const c = this.c, br = Math.sin(this.t * Q1);
    const o: V3 = [this.x - Math.sin(this.yaw) * this.sway, this.y + Math.cos(this.yaw) * this.sway, c.hip + this.z + this.bob + br * 0.35];
    const P = {
      o, yaw: this.yaw, pit: c.pit, rol: c.rol, tw: c.tw, bend: c.bend + br * 0.012, lean: c.lean, hy: c.hy, hp: c.hp, hr: c.hr, sq: c.sq,
      lid: clamp(c.lid), brow: clamp(c.brow, -1.2, 1.3), gx: clamp(c.gx, -1, 1), gy: clamp(c.gy, -1, 1), cross: c.cross, pup: c.pup, mouth: clamp(c.mouth, 0, 1.3), grin: c.grin, happy: this.happy, puff: c.puff, knee: c.knee + this.bow, fold: this.fold,
      feet: this.fs.map((f) => f.p), fy: this.fs.map((f) => f.yaw), out: 1, shine: this.sw.shine,
    } as unknown as Pose;
    const b = bones(P); this.b = b;
    // преграды: тело (на той стороне оно крупнее), вещи рядом
    const kk = 1 + (DK - 1) * this.big, S = solids(P, kk > 1.001 ? bones(P, kk) : b, kk, this.T), N = this.wall, body = [...S.body, ...S.legs];
    const toL = basis(this.yaw + c.tw * 0.25), toW = (v: V3) => norm(dir(toL, v)), H: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
    // ножны на поясе
    const sp = at(o, toL, [6, 15.5, 8]), sd0 = toW([-0.86, c.shy, c.sh]);
    this.sheath = { p: sp, d: putRod(sp, this.rs ? toW(this.rs) : sd0, sd0, 10, BL + 1, 2.6, 7, [...body, ...N], 0).d };
    if (this.rs) { const w = toW(this.rs), a = Math.acos(clamp(dot(w, this.sheath.d), -1, 1)); if (a > 0.3) this.sheath.d = norm(mixV(w, this.sheath.d, 0.3 / a)); }
    this.rs = inv(toL, this.sheath.d);
    for (let i = 0; i < 6; i++) for (const u of [8, 14, 20, 25]) for (const q of [...S.legs, ...S.body, ...S.head]) { const g = press(q, add(this.sheath.p, this.sheath.d, -u), 3.2); if (g) this.sheath.p = add(this.sheath.p, g.n, g.d); }
    if (this.sw.back) this.sheath.p = add(this.sheath.p, this.sheath.d, this.sw.back);
    const shp = add(this.sheath.p, this.sheath.d, BL + 1), rod = cone(this.sheath.p, [shp[0], shp[1], shp[2] - 5], 2.6, 2.6, []);
    // правая кисть и меч
    const hd = (i: number, obs: Prim[]): V3 => { const f = this.hw[i]; const p = f ? f() : putHand(at(b.cc, b.chest, this.h[i]), b.sh[i], 33.6, 5.4, obs); p[2] = Math.max(4, p[2]); return p; };
    H[1] = hd(1, [...body, ...S.head, ...S.low, ...N]);
    if (this.sw.mode === 'out') {
      const want = norm(this.wd(this.sw.dir)), free = this.spinning ? [] : N;
      const r = putRod(H[1], this.rb ? toW(this.rb) : want, want, 9, BL + 9, 2.4, 7, [...body, ...S.head, ...S.horn, ...S.low, ell(b.sh[1], b.chest, [9.6, 9.6, 9.6], []), ...this.mane.slice(5).map((m) => cone(m.p[0], m.p[2], 4.6, 4.6, [])), rod, ...free], this.hw[1] ? 0 : 9);
      this.bdir = r.d; H[1] = putHand(r.o, b.sh[1], 33.8, 5, S.body);
      // двуручный хват: если вторая кисть упёрлась в лицо, отходят обе
      if (this.grip) for (let i = 0; i < 4; i++) for (const q of [...S.head, ...S.body]) { const g = press(q, add(H[1], this.bdir, -8), 6.4); if (g) H[1] = add(H[1], g.n, g.d); }
      this.hilt = H[1]; P.out = this.sw.out;
      this.rb = inv(toL, this.bdir);
      if (this.grip) H[0] = add(H[1], this.bdir, -10);
    } else {
      const e = this.sw.mode === 'sheath' ? 0 : this.sw.out;
      this.bdir = this.sheath.d; this.hilt = add(this.sheath.p, this.sheath.d, -(8 + e * BL)); P.out = e; this.rb = null;
      if (this.sw.mode === 'noto') {
        // дальше вытянутой руки не отвести: сколько клинка снаружи, решает рука
        const m = this.sheath.p, q = sub(m, b.sh[1]), dq = dot(q, this.sheath.d), far = dq + Math.sqrt(Math.max(0, dq * dq - dot(q, q) + 35 * 35)), D = Math.min(8 + e * BL, far);
        this.hilt = add(m, this.sheath.d, -D);
        const w = this.sw.aim; // 1 — ещё в воздухе, 0 — остриё в устье и клинок на оси ножен
        if (w > 0) {
          const s = ease(1 - clamp((w - 0.35) / 0.65)), t = ease(1 - clamp(w / 0.35)); // сперва остриё ищет устье, потом рукоять выводит клинок на ось
          const h0 = at(b.cc, b.chest, this.nt.h), mid = at(b.cc, b.chest, [30, -3, -9]), h1 = mixV(mixV(h0, mid, s), this.hilt, t);
          const to = norm(sub(m, h1)), via = this.wd(norm([0.45, 1, 0.55])), fr = this.wd(this.nt.d);
          this.bdir = s < 0.5 ? norm(mixV(fr, via, ease(s * 2))) : norm(mixV(via, to, ease(s * 2 - 1)));
          this.hilt = putHand(h1, b.sh[1], 36, 5, S.body); const L = clamp((len(sub(m, this.hilt)) - 8) / BL, 0, 1);
          P.out = mix(this.nt.out, L, ease(clamp(s * 1.25 - 0.25))); if (s >= 1) this.bdir = norm(sub(m, this.hilt));
        } else P.out = (D - 8) / BL;
        H[1] = [...this.hilt]; H[0] = add(add(m, this.sheath.d, 4), toL.s, 3.5);
      }
      else if (this.rh && !this.dash) { const q = at(b.cc, b.chest, this.rh), d = sub(H[1], q), l = len(d); if (l > 13) H[1] = add(q, d, 13 / l); }
    }
    this.rh = inv(b.chest, sub(H[1], b.cc));
    const tip = add(this.hilt, this.bdir, BL + 9), bl = this.sw.mode === 'out' ? [cone(add(this.hilt, this.bdir, 9), [tip[0], tip[1], tip[2] - 5], 1.5, 1.5, [])] : [];
    // плечо подаётся к кисти, чтобы рука не была вытянута в струну
    const pull = (i: number) => { const d = sub(H[i], b.sh[i]), l = len(d) || 1, k = clamp(l - 30.5, 0, 9) / l; P.shx![i] = [d[0] * k, d[1] * k, d[2] * k - (this.sw.mode === 'noto' && i ? 1.6 : 0)]; b.sh[i] = add(b.sh[i], P.shx![i]); };
    P.shx = [[0, 0, 0], [0, 0, 0]]; pull(1);
    // локти: сперва правый, левый обходит и его
    const el = (i: number, kq: number, slot: number, ob: Prim[]): V3 => { const B = kq > 1 ? bones(P, kq) : b, q = putElbow(B.sh[i], H[i], 17 * kq, kq > 1 ? 6 : 8.8, armPole(B.chest, i ? -1 : 1), this.ea[slot], ob); this.ea[slot] = q.a; return q.e; };
    const hold = this.sw.mode === 'noto', base = [...body, ...S.head, ...N];
    const far = this.sw.mode === 'out' ? [cone(add(this.hilt, this.bdir, 22), tip, 1.5, 1.5, [])] : [], e1 = el(1, 1, 1, [...base, ...far, ...(hold ? [] : [rod]), ...(this.grip ? [ell(H[0], b.chest, [7, 7, 7], [])] : [])]), arm1 = [cone(b.sh[1], e1, 8.4, 8.6, []), cone(e1, H[1], 8.6, 6, [])];
    if (!hold && !(this.grip && this.sw.mode === 'out')) H[0] = hd(0, [...body, ...S.head, ...S.low, ...bl, rod, ...arm1.slice(1), ...N]);
    { const c0 = b.cc, q = this.lh ? at(c0, b.chest, this.lh) : H[0], d = sub(H[0], q), l = len(d); if (l > 13 && !this.dash) H[0] = add(q, d, 13 / l); this.lh = inv(b.chest, sub(H[0], c0)); }
    pull(0);
    const e0 = el(0, 1, 0, [...base, ...bl, ...(hold ? [cone(add(this.sheath.p, this.sheath.d, 13), [shp[0], shp[1], shp[2] - 5], 2.6, 2.6, [])] : [rod]), ...(hold ? [] : this.grip ? arm1 : arm1.slice(1))]);
    P.elb = [e0, e1]; P.elbD = this.big > 0.5 ? [el(0, DK, 2, [...base, ...bl, rod]), el(1, DK, 3, [...base, rod])] : undefined;
    this.rods = [rod, ...bl, ...arm1, cone(b.sh[0], e0, 8.4, 8.6, []), cone(e0, H[0], 8.6, 6, [])];
    P.hands = H; P.hilt = this.hilt; P.blade = this.bdir; P.sheath = this.sheath;
    if (first) this.hang(b, H);
    P.mane = this.mane.map((m) => m.p); P.rope = this.rope.map((m) => m.p); P.slv = this.slv.map((s) => s.p) as [V3, V3];
    this.pose = P;
  }
  private roots(b: Bones): V3[] { return [...[-1, -0.5, 0, 0.5, 1].map((s) => at(b.hc, b.head, [-10, s * 12, 5])), ...[1, -1].map((s) => at(b.hc, b.head, [-1, s * 17, 7]))]; }
  private hang(b: Bones, H: V3[]): void {
    this.mane = this.roots(b).map((p, i) => { const n = i < 5 ? 7 : 5, l = i < 5 ? 11 : 8.6; const q = Array.from({ length: n }, (_, j) => add(p, [0, -j * 2, -j * l]) as V3); return { p: q, o: q.map((v) => [...v] as V3) }; });
    this.rope = [1, -1].map((s) => { const q = Array.from({ length: 4 }, (_, j) => at(b.cc, b.chest, [-15, s * 4, -3 - j * 8])); return { p: q, o: q.map((v) => [...v] as V3) }; });
    this.slv = H.map((h) => { const p = add(h, [0, 0, -17]); return { p, o: [...p] as V3 }; });
  }
  /** Верёвочная физика: грива, жгут, рукава. */
  private cloth(dt: number): void {
    if (dt <= 0) return;
    const b = this.b, face = at(b.hc, b.head, [5, 0, 0]), N = 3, h = dt / N, roots = this.roots(b);
    const w = this.wind * 95 * (0.6 + 0.6 * Math.sin(this.t * Q1 - this.x * 0.02) + 0.3 * Math.sin(this.t * Q1 * 3));
    const legs = solids(this.pose, b, 1, this.T).legs, bags: Prim[] = [];
    const go = (c: { p: V3[]; o: V3[] }, root: V3, L: number, damp: number, wk: number, stiff: V3 | null) => {
      const from = c.p[0];
      for (let s = 1; s <= N; s++) {
        const rt = mixV(from, root, s / N);
        for (let i = 1; i < c.p.length; i++) {
          const p = c.p[i], o = c.o[i], v: V3 = [(p[0] - o[0]) * damp, (p[1] - o[1]) * damp, (p[2] - o[2]) * damp];
          c.o[i] = [...p];
          const a = [w * wk * (0.5 + i * 0.12), Math.sin(this.t * Q1 * 2 + i + root[0]) * 14 * wk, -300];
          c.p[i] = [p[0] + v[0] + a[0] * h * h, p[1] + v[1] + a[1] * h * h, p[2] + v[2] + a[2] * h * h];
          if (stiff && i < 3) c.p[i] = add(c.p[i], stiff, (0.5 / i) * h * 24 * 0.25);
        }
        c.p[0] = [...rt];
        for (let k = 0; k < 4; k++) for (let i = 1; i < c.p.length; i++) {
          const A = c.p[i - 1], B = c.p[i], d = sub(B, A), l = len(d) || 1, e = (l - L) / l;
          if (i === 1) c.p[i] = add(B, d, -e); else { c.p[i - 1] = add(A, d, e * 0.35); c.p[i] = add(B, d, -e * 0.65); }
        }
        // спина и ноги не пускают внутрь
        for (let i = 1; i < c.p.length; i++) {
          let p = c.p[i];
          for (const [q, R] of [[b.cc, 19], [this.pose.o, 17], [face, 17.5]] as [V3, number][]) { const d = sub(p, q), l = hyp(d[0], d[1], d[2] * 0.85) || 1; if (l < R && (R !== 17.5 || i > 1)) p = add(q, d, R / l); }
          if (i > 1) for (const r of this.rods) { const q = press(r, p, r.ra! < 4 ? 7.5 : 6); if (q) p = add(p, q.n, q.d); }
          for (const r of [...legs, ...bags, ...this.wall]) { const q = press(r, p, 4.5); if (q) p = add(p, q.n, q.d); }
          if (p[2] < 3) { p = [mix(p[0], c.o[i][0], 0.3), mix(p[1], c.o[i][1], 0.3), 3]; }
          c.p[i] = p;
        }
      }
    };
    this.slv.forEach((s, i) => { const m = mixV(this.pose.elb![i], this.pose.hands[i], 0.42); bags.push(cone(m, s.p, 5, 7, [])); });
    this.mane.forEach((c, i) => go(c, roots[i], i < 5 ? 11 : 8.4, 0.972, i < 5 ? 1 : 0.5, i < 5 ? add([b.head.f[0] * -2, b.head.f[1] * -2, b.head.f[2] * -2], b.head.s, (i - 2) * 0.9) : null));
    this.rope.forEach((c, i) => go(c, at(b.cc, b.chest, [-15, (i ? -1 : 1) * 4, -2]), 8, 0.96, 0.4, null));
    this.slv.forEach((s, i) => {
      const H = this.pose.hands[i], E = this.pose.elb![i], an = mixV(E, H, 0.42), ax = norm(sub(H, E));
      for (let k = 0; k < 2; k++) { const v = sub(s.p, s.o); s.o = [...s.p]; s.p = [s.p[0] + v[0] * 0.86 + w * 0.5 * (dt / 2) ** 2, s.p[1] + v[1] * 0.86, s.p[2] + v[2] * 0.86 - 420 * (dt / 2) ** 2]; const d = sub(s.p, an), l = len(d) || 1; s.p = add(an, d, 19 / l); }
      // мешок рукава ложится на бедро, а не сквозь него
      const S = solids(this.pose, b, 1, this.T), hard = [...S.body, ...S.legs, ...S.head.slice(0, 3), this.rods[0], ...(i ? this.rods.slice(-2) : this.rods.slice(-4, -2)), ...this.wall.filter((p) => len(sub(p.c, H)) < p.br + 30)];
      for (let j = 0; j < 3; j++) for (const t of [1, 0.6, 0.3]) for (const f of [-9, 0, 9]) for (const q of hard) { const v = add(mixV(an, s.p, t), ax, f), k = press(q, v, 4.6); if (k) s.p = add(s.p, k.n, k.d / t); }
      { const d = sub(s.p, an), l = len(d) || 1; s.p = add(an, d, 19 / l); }
      if (s.p[2] < 5) s.p[2] = 5;
    });
    this.pose.mane = this.mane.map((m) => m.p); this.pose.rope = this.rope.map((m) => m.p); this.pose.slv = this.slv.map((s) => s.p) as [V3, V3];
  }

  // ——— приёмы ———
  reset(): void { this.tg = { ...BASE }; this.stance = 'stand'; this.want = { v: 0, yaw: null, turn: 5 }; this.ht = [[...REST0], [...REST1]]; this.hk = 13; this.hw = [null, null]; this.grip = false; this.happy = 0; this.look = null; this.ts = 1; this.calm = 1; this.sw.k = 9; this.spinning = 0; if (this.sw.mode === 'out') this.carry(); }
  set(o: Partial<Record<Ch, number>>): void { Object.assign(this.tg, o); }
  *w8(s: number, f?: (t: number, dt: number) => void): Gen { let t = 0; while (t < s) { const d = this.ts / 24; t += d; f?.(clamp(t / s), d); yield; } }
  /** Нести меч на плече. */
  carry(): void { this.sw.tg = norm([-0.5, -0.42, 0.78]); this.ht[1] = [13, -27, 9]; }
  *go(x: number, y: number, v = 46, tol = 8): Gen {
    this.stance = 'stand';
    for (let i = 0; i < 24 * 9; i++) {
      const dx = x - this.x, dy = y - this.y, d = hyp(dx, dy);
      if (d < tol) break;
      const t = Math.atan2(dy, dx), e = Math.abs(wrap(t - this.yaw));
      this.want.yaw = t; this.want.v = v * clamp(1.25 - e) * clamp(d / 26 + 0.35);
      yield;
    }
    this.want.v = 0;
  }
  *face(a: number, s = 0.9): Gen { this.want.yaw = a; for (let i = 0; i < s * 24; i++) { if (Math.abs(wrap(a - this.yaw)) < 0.08 && i > 3) break; yield; } }
  private handFor(d: V3): V3 { return [9 + 15 * d[0], -7 + 17 * d[1], 3 + 15 * d[2]]; }
  /** Дуга удара по направлениям клинка; mid — миг касания. */
  *swing(keys: V3[], s: number, o: { cut?: () => void; at?: number; tw?: number } = {}): Gen {
    const K = keys.map(norm), n = Math.max(2, Math.round(s * 24)), pt = (t: number): V3 => { const x = t * (K.length - 1), i = Math.min(K.length - 2, Math.floor(x)); return norm(mixV(K[i], K[i + 1], x - i)); };
    // выхват начинается оттуда, где кисть лежит на рукояти
    if (this.sw.mode !== 'out') this.h[1] = inv(this.b.chest, sub(this.pose.hands[1], this.b.cc));
    this.sw.mode = 'out'; this.sw.out = 1; let done = false;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, d = pt(eOut(t1));
      this.sw.dir = d; this.sw.tg = d; this.sw.k = 30;
      const h = this.handFor(d); this.ht[1] = h; this.h[1] = mixV(this.h[1], h, i ? 0.75 : 0.5); this.hv[1] = [0, 0, 0];
      this.tg.tw = clamp(d[1] * 0.8, -0.9, 0.9) * (o.tw ?? 1); this.c.tw = mix(this.c.tw, this.tg.tw, 0.5);
      const ld = this.sw.mode === 'out' && i ? this.bdir : norm(this.wd(d)), lh = this.hilt;
      this.build();
      for (let j = 0; j < 7; j++) { const q = (j + 1) / 7, e = norm(mixV(ld, this.bdir, q)), a = add(mixV(lh, this.hilt, q), e, 9); this.trail.unshift({ a, b: add(a, e, BL), t: (1 - q) * 0.03 }); }
      if (!done && t1 >= (o.at ?? 0.5)) { done = true; o.cut?.(); }
      yield;
    }
  }
  /** След при обороте всем телом: клинок едет по кругу вокруг героя. */
  private sweep(): void {
    const o: V3 = [this.x, this.y, 0], h = sub(this.hilt, o), N = 8;
    for (let j = 1; j <= N; j++) {
      const m = basis(-(this.spinning / 24) * (1 - j / N)), e = dir(m, this.bdir), a = add(add(o, dir(m, h)), e, 9);
      this.trail.unshift({ a, b: add(a, e, BL), t: (1 - j / N) * 0.03 });
    }
  }
  /** Плоскость разреза по двум направлениям клинка. */
  plane(a: V3, b: V3): V3 { const n = norm(cross(this.wd(norm(a)), this.wd(norm(b)))); return n[2] < 0 ? [-n[0], -n[1], -n[2]] : n; }
  /** Стойка: рука на рукояти, ветер стихает. */
  *kamae(s: number): Gen {
    this.stance = 'iai'; this.hw = [() => this.mouth(), () => add(this.hilt, this.sheath.d, 1)];
    this.set({ hip: 21, bend: -0.42, tw: 0.35, hp: 0.3, brow: 1, lid: 0.42, grin: -0.4, wind: 0.04, sh: -0.02, shy: 0.42 });
    yield* this.w8(s);
  }
  /** Стряхнуть и медленно убрать. Щелчок гарды — и всё разрубленное вспоминает об этом. */
  *noto(slow: number, on?: (left: number) => void, shy = 0.42): Gen {
    this.hw = [null, null]; this.grip = false; this.sw.k = 12;
    this.set({ tw: -0.2 }); this.sw.tg = norm([0.35, -0.9, -0.25]); this.ht[1] = [10, -31, -4]; yield* this.w8(0.42);
    // клинок поднят перед собой, левая рука ложится на устье ножен
    this.hw[0] = () => this.mouth(); this.sw.k = 9; this.sw.tg = norm([0.35, 0.1, 0.95]); this.ht[1] = [25, -5, 1]; this.set({ tw: 0.3, sh: -0.12, shy, hp: 0 }); yield* this.w8(0.36);
    // остриё находит устье, ножны подаются назад навстречу
    this.nt = { h: inv(this.b.chest, sub(this.hilt, this.b.cc)), d: norm(inv(basis(this.yaw + this.c.tw * 0.6), this.bdir)), out: 1 };
    this.sw.mode = 'noto'; this.sw.aim = 1; this.sw.out = 1; this.set({ tw: 0.4, hp: -0.1, hy: 0.2, bend: 0.08, sq: -0.4 });
    yield* this.w8(0.75, (t) => { this.sw.aim = 1 - t; this.sw.back = 12 * ease(t); });
    this.sw.aim = 0; yield* this.w8(0.12);
    const a = this.pose.out; this.set({ tw: 0.2, hy: 0, sq: 0 });
    yield* this.w8(slow, (t) => { this.sw.out = mix(a, 0.07, t); this.sw.back = 12 * (1 - ease(t)); on?.(mix(1, 0.12, t)); });
    yield* this.w8(0.35);
    this.sw.out = 0; this.sw.back = 0; this.sw.mode = 'sheath'; this.click(); on?.(0);
    this.hw = [() => this.mouth(), () => add(this.hilt, this.sheath.d, 1)];
    yield* this.w8(0.4);
    this.hw = [null, null];
  }
  /** Левая рука держит ножны у самого устья, снаружи. */
  private mouth(): V3 { return add(add(this.sheath.p, this.sheath.d, 4), basis(this.yaw + this.c.tw * 0.25).s, 3.5); }
  click(): void {
    this.star(add(this.sheath.p, this.sheath.d, -2), 9); this.hit('hip', -16); this.shake = 1.2;
    for (const t of this.things) this.release(t);
  }
  release(t: Thing): void {
    const hs = t.ps.filter((q) => q.held);
    if (!hs.length) return;
    for (const q of hs) {
      q.held = false; q.age = 0; q.heat = 2;
      if (q.fixed) continue;
      const c = q.cuts[q.cuts.length - 1], n = dir(q.m, c.n); // наружу от среза — против нормали
      q.v = [-n[0] * 34, -n[1] * 34, Math.max(0, -n[2]) * 30 + 6];
      if (t.k === 'lamp') { const dn = norm([n[0] || 0.3, n[1], 0]); q.v = [dn[0] * -40, dn[1] * -40 + 20, 4]; }
      if (t.k === 'rock' && n[1] < 0) { q.v = [Math.sign(q.c[0] - this.x) * 62, 46, 30]; q.c = add(q.c, n, -2); }
      q.w = [this.rnd(-1, 1) - n[1] * 1.2, this.rnd(-1, 1) + n[0] * 1.2, this.rnd(-1, 1)];
    }
    const c = hs[0].c;
    if (t.k === 'melon') this.juice(c, 26); else { this.sparks(c, 12, 90); this.puffs([c[0], c[1], 0], 4, 6, 50); }
    if (t.k === 'rock') for (let i = 0; i < 6; i++) this.fx.push({ k: 'star', p: add(c, [this.rnd(-16, 16), this.rnd(0, 10), this.rnd(-6, 16)]), v: [0, 0, 6], t: -this.r() * 0.9, life: 0.5, s: this.rnd(4, 8) });
  }
  juice(c: V3, n: number) { for (let i = 0; i < n; i++) { const a = this.r() * 6.28; this.fx.push({ k: 'juice', p: add(c, [this.rnd(-6, 6), this.rnd(-6, 6), this.rnd(-6, 6)]), v: [Math.cos(a) * this.rnd(20, 90), Math.sin(a) * this.rnd(10, 60), this.rnd(20, 130)], t: 0, life: 1.2, s: this.rnd(0.6, 2), c: this.r() }); } }
  mow(a: V3, b: V3, w: number, to = 0.35) { this.grass.mow(a, b, w, to, (p) => this.clips(p), this.r); }
  *finish(): Gen { this.reset(); this.set({ grin: 0.7, lid: 0.35 }); this.look = () => VIEW; yield* this.w8(0.8); }

  // ——— сценки ———
  *enter(): Gen {
    this.sw.mode = 'out'; this.sw.out = 1; this.sw.dir = norm([-0.6, -0.1, 0.74]); this.carry(); this.h[1] = [...this.ht[1]];
    this.set({ brow: 0.8, lid: 0.45, hp: -0.12, wind: 1.3 });
    yield* this.go(-8, 4, 58, 12);
    this.want.yaw = 1.45; this.stance = 'wide'; yield* this.w8(0.7);
    this.look = () => VIEW; this.set({ lid: 0, brow: 1, grin: 0.8, hp: 0.05 }); this.hit('hip', -30); this.sw.shine = 0; yield* this.w8(1.2);
    yield* this.noto(0.9);
  }
  *stroll(): Gen {
    const n = this.r() < 0.5 ? 1 : 2;
    if (this.r() < 0.35 && this.sw.mode === 'sheath') { this.hw[1] = () => add(this.hilt, this.sheath.d, 1); yield* this.w8(0.3); this.hw[1] = null; yield* this.swing([[0.3, 1, 0.1], [1, 0.2, 0.3], [0.2, -0.6, 0.8]], 0.14); this.sw.k = 7; this.carry(); }
    this.set({ lid: 0.3, brow: 0.35 });
    for (let i = 0; i < n; i++) {
      yield* this.go(this.rnd(-95, 95), this.rnd(-120, 40), this.rnd(38, 60));
      this.want.yaw = this.rnd(0.9, 2.2);
      this.look = this.r() < 0.5 ? () => [70, -400, 170] : () => VIEW;
      yield* this.w8(this.rnd(0.9, 2));
      this.look = null;
    }
    if (this.sw.mode === 'out') yield* this.noto(0.7);
  }
  /** Миэ: топот, голова описывает круг, глаза сходятся к переносице — и всё замирает. */
  *mie(): Gen {
    yield* this.go(clamp(this.x, -40, 40), this.rnd(10, 40), 50); yield* this.face(1.5);
    this.look = null; this.stance = 'wide'; this.set({ hip: 25, bend: 0.1, lid: 0.3, wind: 0.5, brow: 0.7 });
    this.ht = [[4, 32, 8], [4, -32, 8]]; yield* this.w8(0.6);
    // шаг-топот
    for (let i = 0; i < 2; i++) { this.hit('rol', i ? 1.6 : -1.6); this.hit('hip', 60); yield* this.w8(0.22); this.hit('hip', -90); this.shock(this.fs[i].p, 0.7); this.puffs(this.fs[i].p, 3, 5, 40); this.shake = 2; yield* this.w8(0.25); }
    this.ht = [[18, 26, 14], [16, -20, -2]]; this.set({ hip: 22, bend: -0.2 });
    yield* this.w8(1.5, (t) => { const a = -Math.PI / 2 + ease(t) * Math.PI * 2; this.tg.hr = Math.cos(a) * 0.55; this.tg.hp = Math.sin(a) * 0.42; this.tg.hy = -Math.cos(a) * 0.3; this.tg.lid = t < 0.85 ? 0.7 : 0; });
    this.set({ hr: 0.24, hp: 0.02, hy: 0, lid: 0, cross: 1, brow: 1.25, grin: -1, mouth: 0.04, pup: 0.85, hip: 18, wind: 1.6, tw: -0.12 });
    this.ht = [[13, 30, 24], [20, -25, -4]]; this.hk = 26; this.hit('sq', 5);
    this.tsuke(); this.shake = 4; this.shock([this.x, this.y, 0], 1.3, 210); this.stop = 1;
    for (const m of this.mane) m.o = m.o.map((o, i) => add(o, [this.rnd(-3, 3), 2, -i * 0.9]));
    yield* this.w8(0.3); this.tsuke(0.4); this.shake = 3; yield* this.w8(1.9);
    this.set({ cross: 0, lid: 0.2, grin: 0.9, brow: 0.6, mouth: 0 }); this.hk = 13; yield* this.w8(0.6);
  }
  /** Мытьё гривы: танец льва, грива описывает круги над полем. */
  *whirl(): Gen {
    yield* this.go(clamp(this.x, -50, 50), this.rnd(-30, 5), 50); yield* this.face(1.5);
    this.stance = 'wide'; this.set({ hip: 23, wind: 0.2 }); this.ht = [[8, 24, -16], [8, -24, -16]]; this.happy = 0; yield* this.w8(0.5);
    const s = this.sgn(), n = 5; let a = 0;
    this.set({ lid: 1, grin: -0.2, sh: 0.1, shy: 0.7 });
    yield* this.w8(4.6, (t, d) => {
      const sp = 2 * Math.PI * (0.5 + 1.15 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * s; a += sp * d;
      this.tg.bend = -0.55 + Math.sin(a) * 0.35; this.tg.lean = Math.cos(a) * 0.42; this.tg.hp = Math.sin(a) * 0.5 - 0.1; this.tg.hr = Math.cos(a) * 0.5;
      // центробежная сила гонит пряди по кругу
      const c = this.b.hc, k = Math.min(1, Math.abs(sp) / 7);
      for (let j = 0; j < 5; j++) { const m = this.mane[j]; for (let i = 1; i < m.p.length; i++) { const e = -a - i * 0.2 * s + 1.57 + (j - 2) * 0.09 * Math.min(4, i), l = 14 + i * (10.6 - Math.abs(j - 2) * 0.9); m.p[i] = mixV(m.p[i], [c[0] + Math.cos(e) * l, c[1] + Math.sin(e) * l * 0.9, c[2] + 6 + Math.sin(a * 0.5) * 6 - i * 1.2 + (j - 2) * 2], 0.2 * k); } }
      if (this.r() < k * 0.7) this.clips([c[0] + this.rnd(-60, 60), c[1] + this.rnd(-40, 40), 8], 90);
      if (Math.abs(sp) > 6 && this.r() < 0.12) this.shock([c[0], c[1], 0], 0.45);
    });
    void n;
    this.set({ bend: 0.25, lean: 0, hp: 0.35, hr: 0, lid: 0, brow: 1.2, mouth: 0.9, grin: 0.7, wind: 1.4 }); this.hit('hip', 60); this.ht = [[2, 34, 14], [2, -34, 14]]; this.shake = 2; this.shock([this.x, this.y, 0], 1); yield* this.w8(1.1);
    this.set({ mouth: 0, hr: 0.2, brow: -0.2, lid: 0.4 }); yield* this.w8(0.9, (t) => { this.tg.hr = Math.sin(t * 9) * 0.22 * (1 - t); });
  }
  /** Роппо: уход со сцены скачками через всё поле. */
  *roppo(): Gen {
    const s = this.x > 0 ? -1 : 1, y = this.rnd(-60, 25);
    yield* this.go(-s * 92, y, 70); yield* this.face(s > 0 ? 0.12 : Math.PI - 0.12);
    this.stance = 'wide'; this.look = () => VIEW; this.set({ hip: 22, brow: 1.1, grin: 0.6 }); this.ht = [[20, 26, 12], [-6, -28, 4]]; yield* this.w8(0.7); this.tsuke(); yield* this.w8(0.35);
    this.look = null; this.stance = 'stand';
    for (let i = 0; i < 4 && this.x * s < 52; i++) {
      this.set({ hip: 20, bend: -0.25 }); yield* this.w8(0.16);
      this.set({ hip: 31, bend: 0.15, mouth: 0.7, hr: i & 1 ? 0.25 : -0.25 }); this.ht = i & 1 ? [[24, 22, 22], [-10, -30, 14]] : [[-10, 30, 14], [24, -22, 22]]; this.hk = 18;
      this.air = true; this.vz = 128 + i * 9; this.v = 62; this.want.v = 62; this.puffs([this.x, this.y, 0], 3, 5, 40);
      while (this.air) yield;
      this.shake = 2.4; this.want.v = 0; this.v = 24; this.set({ mouth: 0 }); yield* this.w8(0.14);
    }
    this.stance = 'wide'; this.want.yaw = 1.5; this.set({ hr: 0, brow: 1, grin: 0.9 }); this.ht = [[14, 30, 20], [14, -28, -6]]; this.look = () => VIEW; yield* this.w8(1.1);
  }
  /** Ката: три удара и оборот — вокруг него ровный скошенный круг. */
  *kata(): Gen {
    yield* this.go(this.rnd(-50, 40), this.rnd(-50, 0), 50); yield* this.face(this.rnd(0.9, 2.1));
    yield* this.kamae(0.8); this.set({ wind: 0.9, lid: 0, tw: 0 });
    this.hw = [null, null]; this.stance = 'lunge'; yield* this.swing([[0.2, 1, 0], [1, 0.3, 0.15], [0.3, -1, 0.35]], 0.2); this.shock(this.local(40, 0), 0.6); yield* this.w8(0.32);
    this.grip = true; this.stance = 'high'; this.sw.k = 14; this.sw.tg = norm([-0.3, -0.3, 0.95]); this.ht[1] = [16, -18, 13]; this.set({ hip: 28, bend: 0.12, tw: 0 }); yield* this.w8(0.4);
    this.stance = 'lunge'; this.set({ hip: 20, bend: -0.35 }); yield* this.swing([[-0.3, -0.1, 1], [0.8, 0, 0.7], [1, 0.05, -0.32]], 0.17, { cut: () => { const a = this.local(20, 0), b = this.local(100, 0); this.mow(a, b, 7); } }); this.shake = 1.5; this.shock(this.local(60, 0), 0.8); yield* this.w8(0.45);
    this.grip = false; yield* this.swing([[1, 0.3, -0.2], [0.6, -0.8, 0.2], [-0.2, -0.9, 0.5]], 0.17); yield* this.w8(0.3);
    this.stance = 'stand'; this.set({ hip: 19, bend: -0.2, tw: 0 }); yield* this.w8(0.25);
    // оборот
    this.sw.tg = norm([0.55, -1, -0.08]); this.sw.k = 20; this.ht[1] = [14, -30, -6]; this.ht[0] = [2, 32, 4]; yield* this.w8(0.2);
    this.spinning = 17; let cut = false;
    yield* this.w8(0.74, (t) => {
      this.spinning = 17 * (1 - t * t * 0.7);
      this.sweep();
      if (t > 0.35 && !cut) { cut = true; this.mow([this.x, this.y, 0], [this.x + 0.1, this.y, 0], 88, 0.3); this.shock([this.x, this.y, 0], 1.1, 230); this.shake = 2.5; for (const q of this.things) if (q.k !== 'daruma' && hyp(q.ps[0].c[0] - this.x, q.ps[0].c[1] - this.y) < 80 && q.ps.length < 2) split(q, add(q.ps[0].c, [0, 0, 2]), norm([0.2, 0.25, 1])); }
    });
    this.spinning = 0; this.stance = 'lunge'; this.want.yaw = 1.5; this.set({ hip: 21, wind: 1.2 }); this.look = () => VIEW; yield* this.w8(0.7);
    yield* this.noto(1);
    yield* this.finish();
  }
  spawn(k: Kind, p: V3): Thing { const t = thing(k, p, this.nid++, this.r() * 6); this.things.push(t); return t; }
  /** Арбуз: подбросил, рассёк на лету, поймал половину, съел, косточками — по неваляшке. */
  *melon(): Gen {
    let t = this.things.find((q) => q.k === 'melon' && q.ps.length === 1 && !q.ps[0].cuts.length);
    if (!t) { const s = this.x > 0 ? -1 : 1; t = this.spawn('melon', [clamp(this.x + s * this.rnd(40, 70), -90, 90), clamp(this.y + this.rnd(-10, 25), -60, 40), 210]); t.ps[0].v = [0, 0, -60]; t.ps[0].w = [1, 2, 0]; }
    const M = t.ps[0];
    this.look = () => M.c; this.set({ lid: 0, brow: -0.7, mouth: 0.25 }); yield* this.w8(1);
    for (let i = 0; i < 40 && (M.c[2] > 16 || len(M.v) > 14); i++) yield;
    this.set({ brow: 0.2, mouth: 0, grin: 0.9 }); yield* this.w8(0.35);
    const s = M.c[0] > this.x ? -1 : 1;
    yield* this.go(clamp(M.c[0] + s * 30, -112, 112), M.c[1] - 26, 62, 7);
    yield* this.face(Math.atan2(M.c[1] - this.y, M.c[0] - this.x), 0.7);
    yield* this.kamae(0.55);
    // поддел носком ножен
    { const g = this.local(50, 2); M.v = [(g[0] - M.c[0]) / 0.46, (g[1] - M.c[1]) / 0.46, 178]; } M.w = [s * 1.5, 2.6, 0.6]; this.hit('hip', 40); this.hit('tw', 3); this.puffs([M.c[0], M.c[1], 0], 2.4, 4, 40); this.look = () => M.c;
    for (let i = 0; i < 40 && !(M.v[2] < 26); i++) yield;
    this.ts = 0.3; yield; yield;
    this.hw = [null, null]; this.stance = 'lunge'; this.ts = 1; M.v = [0, 0, 0];
    const K: V3[] = [[0.35, 1, -0.25], [1, 0.1, 0.3], [0.35, -0.9, 0.75]];
    let cut = false;
    yield* this.swing(K, 0.13, { cut: () => { cut = split(t!, M.c, this.plane(K[0], K[2])); } });
    this.flash = 0.35; this.stop = 3; this.star(M.c, 14); this.sw.shine = 0;
    void cut; this.ts = 0.16; yield* this.w8(0.12); this.ts = 1;
    this.release(t);
    const A = t.ps[0], B = t.ps[1] ?? A, up = org(A)[2] < A.c[2] ? A : B, H = up === A ? A : B, other = H === A ? B : A;
    other.v = [-s * 30, 26, 50];
    // левая ловит половину
    this.ht[0] = [24, 8, 0]; this.hk = 20; H.hand = 0;
    const hold = (k: number, tilt: number) => { const c0 = H.cuts[H.cuts.length - 1], hp = add(this.pose.hands[0], [0, 0, 12]); const n = norm(add(add([0, 0, 1], this.b.chest.f, -tilt), [0, 1, 0], 0.35)); const cur = dir(H.m, c0.n), ax = cross(cur, n), an = Math.acos(clamp(dot(cur, n), -1, 1)), l = len(ax) || 1; H.m = rot(H.m, [ax[0] / l, ax[1] / l, ax[2] / l], an * k); H.c = mixV(H.c, hp, k); };
    yield* this.w8(0.4, () => hold(0.45, 0.2));
    this.set({ tw: 0 }); this.stance = 'stand'; this.want.yaw = 1.5; this.sw.k = 8; this.carry(); this.look = () => VIEW; this.happy = 1; this.set({ grin: 1, hip: 29 });
    yield* this.w8(0.7, () => hold(0.6, 0.3));
    for (let b = 0; b < 3; b++) {
      this.happy = 0; this.ht[0] = [19, 5, 13]; this.set({ mouth: 1.1, hp: -0.1, lid: 0.2, puff: 0 }); yield* this.w8(0.34, () => hold(0.8, 0.85));
      this.set({ mouth: 0, puff: 0.9, lid: 0.9 }); H.cuts[H.cuts.length - 1].d -= 3; this.juice(this.b.hc, 7); this.hit('hp', -3); this.happy = 1; this.ht[0] = [22, 12, 0];
      yield* this.w8(0.75, (q) => { hold(0.8, 0.3); this.tg.mouth = Math.max(0, Math.sin(q * 22)) * 0.22; });
    }
    this.happy = 0;
    const D = this.one('daruma')?.ps[0];
    H.hand = -1; H.v = [this.rnd(-50, 50), -70, 150]; H.w = [5, 2, 1]; reform('melon', H); this.ht[0] = [...REST0];
    if (D) {
      this.set({ mouth: 0, puff: 1.3, lid: 0.3, brow: 0.9 }); this.look = () => add(D.c, [0, 0, 6]); this.want.yaw = Math.atan2(D.c[1] - this.y, D.c[0] - this.x); yield* this.w8(0.7);
      for (let i = 0; i < 9; i++) {
        const m = at(this.b.hc, this.b.head, [17, 0, -7]), tm = 0.26, d = add(add(D.c, [this.rnd(-5, 5), 8, this.rnd(2, 14)]), m, -1);
        this.fx.push({ k: 'seed', p: m, v: [d[0] / tm, d[1] / tm, d[2] / tm + 150 * tm], t: 0, life: tm, s: 2 });
        this.set({ mouth: 0.35, puff: 1.2 - i * 0.12 }); this.hit('hp', 2); yield; yield; this.set({ mouth: 0.1 }); yield;
        const n = norm([d[0], d[1], 0]); D.w = add(D.w, [-n[1], n[0], 0], 0.75);
      }
      this.set({ puff: 0, mouth: 0 }); this.happy = 1; this.set({ grin: 1 }); yield* this.w8(0.9, (q) => { this.tg.hip = 29 + Math.sin(q * 26) * 1.6; this.tg.mouth = 0.4 + Math.sin(q * 26) * 0.3; }); this.happy = 0;
    }
    yield* this.noto(0.7);
  }
  /** Глыба с неба: стойка, тишина, рывок насквозь — и только щелчок ножен её разваливает. */
  *rock(): Gen {
    const s = this.x > 0 ? 1 : -1; // он уходит на свою сторону, рубит к другой
    const y = clamp(this.y, -30, 12), R = this.spawn('rock', [-s * 4, y - 14, 430]); R.ps[0].v = [0, 0, -120]; R.ps[0].w = [0.6, 1.1, 0.4]; const q = R.ps[0];
        this.look = () => q.c; this.set({ lid: 0, brow: -0.6, mouth: 0.2 });
    yield* this.go(s * 80, y, 95, 8); yield* this.face(s > 0 ? Math.PI - 0.5 : 0.5, 0.8);
    for (let i = 0; i < 40 && len(q.v) > 6; i++) yield;
    this.set({ brow: 0.9, mouth: 0 });
    yield* this.kamae(1.5); this.star(add(this.sheath.p, this.sheath.d, -4), 6); this.set({ lid: 0.65 }); yield* this.w8(0.5);
    // рывок
    const a: V3 = [this.x, this.y, 0], ex = -s * 88, b: V3 = [ex, y, 0];
    this.hw = [null, null]; this.stance = 'lunge'; this.sw.mode = 'out'; this.sw.out = 1; this.sw.dir = this.sw.tg = norm([0.75, -0.75, 0.12]); this.ht[1] = [17, -26, -2]; this.h[1] = [...this.ht[1]]; this.ht[0] = [-2, 26, -8];
    this.dash = { a, b, t: 0 }; this.x = ex; this.y = y;
    for (const [i, h] of HOME.lunge.entries()) this.fs[i].p = this.local(h[0], h[1]);
    this.set({ hip: 17, bend: -0.5, tw: -0.4, lid: 0.7, brow: 1, sh: -0.2, shy: 1 }); this.c.hip = 18; this.c.shy = 1; this.rs = null;
    split(R, add(org(q), [s * 3, 4, 4]), norm([s * 0.5, 0.62, 0.6]));
    this.flash = 0.75; this.star(q.c, 24); this.mow(a, b, 13, 0.25); this.look = null; this.build(); this.teleport(sub(b, a));
    this.stop = 2; yield* this.w8(0.35);
    this.set({ wind: 1.5 }); this.shock([0, y, 0], 0.9); yield* this.w8(1.1);
    this.stance = 'high'; this.set({ hip: 27, bend: 0 });
    yield* this.noto(1.7, undefined, 0.95);
    yield* this.w8(0.8); this.want.yaw = 1.5; yield* this.finish();
  }
  private teleport(d: V3): void { for (const c of [...this.mane, ...this.rope]) { c.p = c.p.map((p, i) => add(p, d, 1 - i * 0.03)); c.o = c.p.map((p, i) => add(p, d, -0.02 * i)); } for (const v of this.slv) { v.p = add(v.p, d); v.o = add(v.o, d); } }
  /** Фонарь: рубит на ходу, не глядя. */
  *lamp(): Gen {
    const L = this.one('lamp'); if (!L || L.ps.length > 1) return;
    const c = L.ps[0].c;
    yield* this.go(c[0] + 78, c[1] + 26, 62); this.set({ lid: 0.45, grin: 0.4 });
    this.hw[1] = () => add(this.hilt, this.sheath.d, 1); this.want.yaw = Math.PI - 0.1; yield* this.w8(0.5);
    this.want.v = 0; this.hw[1] = null; this.stance = 'lunge'; const K: V3[] = [[0.3, 1, 0.45], [1, 0.05, 0.2], [0.5, -0.9, -0.05]];
    yield* this.swing(K, 0.17, { cut: () => { split(L, add(c, [0, 0, 6]), norm([0.42, 0.12, 0.9])); this.flash = 0.3; this.star(add(c, [0, 8, 8]), 14); } }); this.stop = 2;
    yield* this.w8(0.5); this.stance = 'stand'; this.want.yaw = 1.2; this.look = () => VIEW; this.set({ lid: 0.5 });
    yield* this.noto(1.2); yield* this.w8(0.5); this.look = () => L.ps[1]?.c ?? null; this.set({ grin: 0.9 }); yield* this.w8(0.8);
    yield* this.mend(L);
  }
  /** Фонарь всё-таки жалко: поднял верх, донёс, поставил обратно и прихлопнул. */
  *mend(L: Thing): Gen {
    const U = L.ps.find((q) => !q.fixed), base = L.ps.find((q) => q.fixed); if (!U || !base) return;
    this.look = () => VIEW; this.set({ brow: -0.9, lid: 0.1, grin: -0.4, mouth: 0.1 }); yield* this.w8(0.9);
    this.look = () => U.c; this.set({ brow: -0.4, mouth: 0 });
    const a = -0.35, gx = U.c[0] + Math.cos(a) * 40, gy = U.c[1] + Math.sin(a) * 40;
    yield* this.go(gx, gy, 46, 4); yield* this.face(Math.atan2(U.c[1] - this.y, U.c[0] - this.x), 0.8);
    this.stance = 'wide'; this.set({ hip: 17, bend: -0.62, hp: -0.2 }); this.ht = [[29, 17, -16], [29, -17, -16]]; yield* this.w8(0.6);
    // взял: дальше кусок держат обе руки
    U.hand = 0; U.v = [0, 0, 0]; U.w = [0, 0, 0]; U.age = 0;
    const m0 = base.m, side = (s: number) => () => add(add(U.c, basis(this.yaw).s, s * wide), [0, 0, -1], low);
    let f = 39, h = U.c[2], up = 0, wide = 16, low = 0;
    const hold = (k: number) => {
      this.hw = [side(1), side(-1)];
      U.c = mixV(U.c, this.local(f, 0, h), k);
      const F = norm(mixV(U.m.f, m0.f, up)), S0 = mixV(U.m.s, m0.s, up), S = norm(add(S0, F, -dot(S0, F))); U.m = { f: F, s: S, u: cross(F, S) };
    };
    yield* this.w8(0.35, () => hold(0.3));
    this.set({ hip: 27, bend: -0.12, hp: 0, brow: 0.3 }); up = 0.12; const h0 = h;
    yield* this.w8(0.9, (t) => { h = mix(h0, 62, ease(t)); f = mix(39, 36, t); low = 13 * ease(t); wide = mix(16, 10, ease(t)); hold(0.4); });
    const go = this.go(LAMP[0] + 38, LAMP[1] - 12, 30, 3); while (!go.next().done) { h = 62 + this.bob; hold(0.5); yield; }
    this.want.yaw = Math.atan2(LAMP[1] - this.y, LAMP[0] - this.x); yield* this.w8(0.7, () => hold(0.5));
    // над местом, потом вниз
    const top = add(LAMP, dir(m0, U.com)), from: V3 = [...U.c]; this.set({ hip: 29.5, sh: -0.2 });
    yield* this.w8(0.9, (t) => { low = 13 * (1 - ease(t)); wide = mix(10, 17, ease(t)); hold(0); U.c = add(mixV(from, top, ease(t)), [0, 0, 1], Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * 9); });
    yield* this.w8(0.3, (t) => { hold(0); U.c = add(top, [0, 0, 1], 9 * (1 - t)); });
    this.things = this.things.map((t) => (t === L ? thing('lamp', [...LAMP], this.nid++, 0.35) : t)); this.hw = [null, null];
    this.puffs([LAMP[0], LAMP[1], 20], 2, 4, 30); this.shake = 1.2; this.ht = [[...REST0], [20, -10, 14]]; this.set({ brow: 0.7, grin: 0.8 }); yield* this.w8(0.6);
    // поклон фонарю, взгляд на нас: ничего не было
    this.ht = [[7, 20, -12], [7, -20, -12]]; this.look = null; this.set({ bend: -0.5, hp: -0.3, lid: 1 }); yield* this.w8(0.8); this.set({ bend: 0, hp: 0, lid: 0.3 }); this.want.yaw = 1.4; this.look = () => VIEW; yield* this.w8(1);
  }
  /** Дарума: единственная вещь на свете, которую он не может разрубить. */
  *daruma(): Gen {
    const t = this.one('daruma'); if (!t) return; const D = t.ps[0], s = D.c[0] > 0 ? 1 : -1;
    const top = () => add(D.c, [0, 0, 12]) as V3;
    yield* this.go(D.c[0] - s * 26, D.c[1] - 30, 54, 6); yield* this.face(Math.atan2(D.c[1] - this.y, D.c[0] - this.x), 0.7);
    this.look = top; this.set({ hip: 22, bend: -0.45, brow: 1, lid: 0.35 }); yield* this.w8(1.3); // нос к носу
    this.set({ hip: 27, bend: -0.05 });
    yield* this.kamae(0.8);
    const n = 1 + Math.floor(this.r() * 3), Ks: V3[][] = [[[0.35, 1, 0], [1, 0.3, -0.1], [0.98, 0.12, -0.1]], [[0.1, -1, 0.5], [0.9, -0.5, 0.1], [1, -0.1, -0.12]], [[-0.3, 0, 1], [0.7, 0, 0.8], [1, 0, -0.08]]];
    this.hw = [null, null]; this.stance = 'lunge';
    for (let i = 0; i < n; i++) {
      this.set({ lid: 0, grin: -0.7, mouth: 0.5 });
      yield* this.swing(Ks[i], 0.11, { at: 0.9 });
      this.sparks(top(), 16, 130); this.star(top(), 12); this.stop = 2; this.shake = 2.5; const f: V3 = [Math.cos(this.yaw), Math.sin(this.yaw), 0]; D.w = add(D.w, [-f[1], f[0], 0], 6 + i * 2); D.v = add(D.v, f, 10);
      // отдача дрожит в руках
      yield* this.w8(0.5, (q) => { const k = (1 - q) * 0.5; this.sw.tg = norm([0.8, 0.2 + Math.sin(q * 60) * k, 0.45 + Math.cos(q * 47) * k]); this.ht[1] = [15, -14 + Math.sin(q * 60) * 4 * k, 6]; this.tg.hr = Math.sin(q * 50) * 0.14 * (1 - q); });
    }
    // посмотрел на лезвие, потом на неё
    this.set({ hr: 0, mouth: 0.15, brow: -0.9, lid: 0, grin: -0.3, hip: 27, bend: 0 }); this.stance = 'stand'; this.sw.tg = norm([0.35, 0.55, 0.8]); this.sw.k = 7; this.ht[1] = [20, -10, 6]; this.look = () => add(this.hilt, this.bdir, 45); yield* this.w8(1.1);
    this.look = top; yield* this.w8(0.7); this.set({ brow: 1.1, cross: 0.6, lid: 0.3, mouth: 0 }); yield* this.w8(0.8);
    this.set({ cross: 0 }); yield* this.noto(0.6);
    if (this.r() < 0.6) { // пнул — она качнулась и дала сдачи
      this.stance = 'stand'; this.set({ hip: 26, bend: 0.12, brow: 1 }); this.want.v = 0; const f: V3 = [Math.cos(this.yaw), Math.sin(this.yaw), 0]; this.v = 26; yield* this.w8(0.2);
      D.w = add(D.w, [-f[1], f[0], 0], 11); D.v = add(D.v, f, 6); this.puffs(D.c, 2.4, 4, 30); this.set({ grin: 0.9 }); this.look = () => VIEW; this.set({ lid: 0.4 }); yield* this.w8(0.75);
      D.v = add(D.v, f, -60); D.w = add(D.w, [f[1], -f[0], 0], 9); yield* this.w8(0.3); this.star(add(this.local(8, 0), [0, 0, 16]), 10); this.hit('hip', -60); this.hit('bend', -4); this.v = -40; this.shake = 2;
      this.look = top; this.set({ brow: -1.1, lid: 0, mouth: 0.8, grin: -0.8, pup: 0.6 }); yield* this.w8(0.9);
      this.stance = 'stand'; yield* this.w8(0.8, (q) => { this.tg.hip = 28 + Math.abs(Math.sin(q * 12)) * 4; }); this.set({ mouth: 0, brow: 0.9, lid: 0.4, hip: 29 }); yield* this.w8(0.6);
    }
  }
  /** Сел у фонаря, клюёт носом. */
  *rest(): Gen {
    yield* this.go(this.rnd(-50, 20), this.rnd(-40, 15), 44); yield* this.face(1.45);
    this.stance = 'sit'; this.set({ hip: 13, knee: 1.6, bend: -0.05, lid: 0.4, brow: 0.2, wind: 0.6, sh: 0.14, shy: 0.75, grin: 0.2 }); this.ht = [[11, 14, -15], [11, -14, -15]]; this.puffs([this.x, this.y, 0], 3, 5, 30); yield* this.w8(1.6);
    this.look = () => [70, -300, 190]; yield* this.w8(1.4); this.look = null;
    for (let i = 0; i < 3; i++) { yield* this.w8(1.7, (t) => { this.tg.hp = -0.36 * ease(t); this.tg.hr = (i === 1 ? -0.3 : 0.34) * ease(t); this.tg.lid = clamp(0.5 + t); this.tg.bend = -0.05 - t * 0.16; this.tg.brow = 0.2 - t * 0.5; }); if (i < 2) { this.hit('hp', 7); this.set({ hp: 0.05, lid: 0.25, bend: 0, hr: 0 }); yield* this.w8(0.5); } }
    yield* this.w8(4.6, (t) => { this.tg.puff = Math.sin(t * 17) * 0.35 + 0.2; this.tg.mouth = 0.12 + Math.sin(t * 17) * 0.1; if (this.r() < 0.045) this.fx.push({ k: 'z', p: add(this.b.hc, [16, 0, 20]), v: [9, 0, 13], t: 0, life: 1.7, s: this.r() < 0.5 ? 1 : 2 }); });
    // лепесток на нос
    const nose = () => at(this.b.hc, this.b.head, [19, 0, -1]); const p: Fx = { k: 'petal', p: add(nose(), [-34, 10, 52]), v: [0, 0, 0], t: 0, life: 6, s: 2.8, c: 0 }; this.fx.push(p); const p0 = [...p.p] as V3;
    yield* this.w8(1.5, (t) => { p.p = add(mixV(p0, nose(), t), [Math.sin(t * 9) * 12 * (1 - t), 0, 0]); p.v = [0, 0, 0]; });
    yield* this.w8(0.9, (t) => { p.p = nose(); p.v = [0, 0, 0]; this.tg.lid = t > 0.3 ? 0.05 : 0.6; this.tg.cross = t > 0.3 ? 1 : 0; this.tg.hp = -0.1; });
    yield* this.w8(0.8, (t) => { p.p = nose(); p.v = [0, 0, 0]; this.tg.hp = 0.45 * t; this.tg.mouth = 0.6 * t; this.tg.lid = t; this.tg.cross = 0; this.tg.brow = -0.8; });
    p.v = [30, 60, 60]; this.set({ hr: 0, hp: -0.4, mouth: 1.2, puff: 0, lid: 1 }); this.hit('hp', -9); this.hit('hip', 40); this.shock([this.x, this.y, 0], 1.2, 220); this.shake = 3; for (let i = 0; i < 14; i++) this.clips([this.x + this.rnd(-20, 20), this.y + 14 + this.r() * 16, 5], 90); yield* this.w8(0.45);
    this.set({ mouth: 0, hp: 0, lid: 0, brow: -0.5 }); this.look = () => VIEW; yield* this.w8(1); this.set({ brow: 0.8 }); this.stance = 'stand'; this.set({ knee: 0, hip: 29.5, sh: -0.3, shy: 0.35 }); yield* this.w8(0.6); this.tired = 0;
  }
  /** Разрубил луну. Не рассчитывал, что она поедет. */
  *moonCut(): Gen {
    this.lastMoon = this.T;
    yield* this.go(-30, -20, 56); yield* this.face(0.35); this.look = () => [120, -420, 210]; yield* this.w8(1);
    yield* this.kamae(1.1); this.set({ hp: 0.55 }); yield* this.w8(0.4);
    this.hw = [null, null]; this.stance = 'lunge'; this.set({ wind: 0.9, hip: 26, bend: 0.2 });
    yield* this.swing([[0.5, 0.9, -0.5], [1, 0.2, 0.45], [0.3, -0.5, 1]], 0.16);
    this.moon = { on: true, a: this.rnd(0.35, 0.6), s: 0, g: 0, line: 1.4 }; this.flash = 0.5; this.stop = 2; this.shock([this.x, this.y, 0], 1); yield* this.w8(0.9);
    this.stance = 'stand'; this.want.yaw = 1.5; this.look = () => VIEW; this.set({ lid: 0.45, brow: 0.5, grin: 0.9, hip: 29.5, bend: 0.06 }); const M = this.moon;
    yield* this.noto(1); 
    this.ht = [[17, -7, -1], [21, 8, -9]]; // руки скрестил, доволен
    yield* this.w8(2.4, (t) => { M.s = 15 * ease(t); M.g = 1.2 * t; });
    this.look = () => [120, -420, 210]; this.set({ lid: 0.2 }); yield* this.w8(0.6);
    this.set({ lid: 0, brow: -1.2, mouth: 0.9, grin: -0.5, pup: 0.55 }); this.ht = [[8, 30, 14], [8, -30, 14]]; this.hit('hip', 50); this.star(add(this.b.hc, [14, 0, 24]), 8); yield* this.w8(1, () => { M.s += 0.25; });
    this.want.yaw = -0.35; yield* this.w8(0.5); this.stance = 'wide'; this.set({ mouth: 0.1, brow: 1, hip: 24 }); // толкает на место
    for (let i = 0; i < 4; i++) {
      this.ht = [[8, 14, 16], [8, -14, 16]]; this.set({ hip: 22, bend: 0.1 }); yield* this.w8(0.34);
      this.ht = [[27, 12, 26], [27, -12, 26]]; this.set({ hip: 29, bend: -0.12 }); const a = M.s, b = i === 3 ? 0 : a * 0.62, g = M.g; yield* this.w8(0.36, (t) => { M.s = mix(a, b, eOut(t)); M.g = mix(g, i === 3 ? 0 : g, t); this.tg.hr = Math.sin(t * 40) * 0.05; });
    }
    M.line = 0.8; yield; M.on = false; M.s = M.g = 0; this.shake = 1.5; this.set({ hip: 27, bend: -0.2, brow: -0.5, hr: 0 }); this.ht = [[...REST0], [15, -4, 22]]; yield* this.w8(0.8);
    this.want.yaw = 1.5; yield* this.w8(0.5); this.look = () => VIEW; this.set({ brow: -0.3, lid: 0.3, grin: 0.2, bend: 0 }); this.stance = 'stand'; yield* this.w8(0.7); this.set({ lid: 0.5, hy: 0.4 }); this.look = null; yield* this.w8(0.9);
  }
  /** Главное: разрубает саму картину. В разрезе — он же, каким он бывает на самом деле. */
  *riftCut(): Gen {
    this.lastRift = this.T; const R = this.rift;
    yield* this.go(-4, 8, 56, 6); yield* this.face(1.5); this.look = () => VIEW; this.stance = 'wide'; this.set({ hip: 26, brow: 0.9 }); yield* this.w8(0.8);
    this.hw[1] = () => add(this.hilt, this.sheath.d, 1); yield* this.w8(0.5); this.hw[1] = null; yield* this.swing([[0.3, 1, 0], [1, 0.4, 0.2], [0.8, -0.3, 0.6]], 0.17);
    // медленно вверх, всё стихает
    this.grip = true; this.sw.k = 2.6; this.sw.tg = norm([-0.05, -0.4, 1]); this.ht[1] = [17, -18, 14]; this.hk = 5; this.set({ tw: 0, hip: 28, bend: 0.1, wind: 0, lid: 0.35, hp: -0.12, grin: -0.4 }); this.calm = 0;
    yield* this.w8(2.2); this.set({ lid: 1 }); yield* this.w8(0.5); this.sw.shine = 0; this.set({ lid: 0, brow: 1.25 }); yield* this.w8(0.55);
    this.stance = 'high'; this.hk = 13; this.set({ hip: 19, bend: -0.4, mouth: 1 });
    const an = -0.72;
    yield* this.swing([[0, -0.5, 1], [1, 0, 0.55], [0.7, 0.75, -0.35]], 0.17, { at: 0.5, cut: () => { Object.assign(R, { on: true, x: 160, y: 122, a: an, d0: 0, d1: 0.01, s: 0, line: 1.6 }); } });
    this.flash = 0.95; this.stop = 4; this.shake = 5; yield* this.w8(0.12); this.set({ mouth: 0 });
    this.shock([this.x, this.y, 0], 1.4, 250);
    yield* this.w8(1.1, (t) => { R.line = mix(1.6, 0.9, t); }); // тишина: только черта
    this.set({ wind: 0.5 });
    yield* this.w8(1.7, (t) => { R.s = 7 * ease(t); R.d0 = -19 * ease(t); R.d1 = 19 * ease(t); this.shake = 1.2 * (1 - t); });
    // разрез едет по нему: видно, кто под гримом
    this.grip = false; this.stance = 'wide'; this.sw.k = 5; this.sw.tg = norm([0.62, -0.78, 0.35]); this.ht = [[9, 30, 4], [13, -29, 4]]; this.set({ hip: 27, bend: 0, tw: 0, hp: 0, lid: 0.1, brow: 0.8, grin: 0.4 });
    yield* this.w8(2.6, (t) => { R.y = 122 - Math.sin(t * Math.PI * 2) * 62; this.tg.hr = Math.sin(t * 6.28) * 0.12; });
    // половина на половину
    yield* this.w8(1.3, (t) => { const e = ease(t); R.a = mix(an, -1.45, e); R.x = mix(160, 158, e); R.y = mix(122, 130, e); R.d0 = mix(-19, 0, e); R.d1 = mix(19, 420, e * e); R.s = mix(7, 4, e); });
    this.demon = true; this.set({ mouth: 0.9, grin: 1, brow: 1.1 }); yield* this.w8(2.2, (t) => { this.tg.hip = 27 + Math.sin(t * 34) * 1.1; this.tg.mouth = 0.7 + Math.sin(t * 34) * 0.35; R.x = 158 + Math.sin(t * 5) * 7; });
    this.set({ mouth: 0.1 }); yield* this.w8(0.6);
    // тот мир забирает всё
    yield* this.w8(0.9, (t) => { R.d0 = -420 * t * t; R.s = 4 * (1 - t); }); R.line = 0; R.d0 = -900; R.d1 = 900; this.calm = 1;
    this.set({ wind: 1.6, hip: 21, bend: -0.45, hp: 0.2, mouth: 0 }); this.ht = [[12, 30, -10], [12, -30, -10]]; yield* this.w8(0.6);
    this.set({ hip: 31, bend: 0.4, hp: 0.35, mouth: 1.3, sq: -0.6 }); this.ht = [[-4, 40, 16], [-4, -40, 16]]; this.hk = 20; this.shock([this.x, this.y, 0], 1.7, 260); this.tsuke(0.2); // рёв
    for (let i = 0; i < 34; i++) { const a = this.r() * 6.28; this.fx.push({ k: 'ember', p: [this.x + Math.cos(a) * 20, this.y + Math.sin(a) * 20, 6], v: [Math.cos(a) * 90, Math.sin(a) * 70, this.rnd(20, 90)], t: 0, life: this.rnd(0.8, 2), s: 2 }); }
    yield* this.w8(1.6, (t) => { this.shake = 3 * (1 - t); this.tg.hr = Math.sin(t * 50) * 0.08; }); this.set({ hr: 0 });
    // идёт прямо на нас
    this.set({ mouth: 0.15, bend: -0.3, hip: 27, hp: 0.15, sq: 0 }); this.ht = [[16, 30, -8], [14, -28, -4]]; this.hk = 13; this.sw.tg = norm([0.5, -0.85, -0.1]);
    yield* this.go(2, 60, 34, 5); this.want.yaw = 1.57; this.stance = 'wide'; this.set({ hip: 24, bend: -0.42, hp: 0.32, mouth: 0.8, hy: 0 }); yield* this.w8(1.5, (t) => { this.tg.hr = Math.sin(t * 7) * 0.2; });
    // круговой взмах — трава в искры
    this.set({ bend: -0.1, hip: 21, mouth: 0.2 }); this.stance = 'stand'; this.sw.tg = norm([0.5, -1, 0]); this.sw.k = 14; yield* this.w8(0.4);
    this.spinning = -15; yield* this.w8(0.84, (t) => { this.spinning = -15 * (1 - t * 0.6); this.sweep(); if (this.r() < 0.9) for (let i = 0; i < 3; i++) { const a = this.r() * 6.28; this.fx.push({ k: 'ember', p: [this.x + Math.cos(a) * 60, this.y + Math.sin(a) * 60, 6], v: [Math.cos(a) * 40, Math.sin(a) * 40, this.rnd(40, 110)], t: 0, life: 1.6, s: 2 }); } });
    this.spinning = 0; this.want.yaw = 1.5; this.mow([this.x, this.y, 0], [this.x + 1, this.y, 0], 90, 0.3); this.shock([this.x, this.y, 0], 1.4, 240); this.stance = 'wide'; yield* this.w8(0.8);
    // рука сама тянется к ножнам: актёр возвращается
    this.set({ mouth: 0, hp: -0.3, hr: 0.15 }); this.look = () => this.pose.hands[1]; yield* this.w8(1, (t) => { this.tg.hr = Math.sin(t * 30) * 0.12; this.ht[1] = [16 - t * 4 + Math.sin(t * 40) * 1.5, -24 + t * 8, -4]; });
    this.look = () => VIEW; this.stance = 'stand'; R.a = -0.72; R.x = 160; R.y = 118; R.line = 1;
    yield* this.noto(3.1, (l) => { const e = l < 0.05 ? 0 : l; R.d0 = -190 * e * e; R.d1 = 190 * e * e; R.s = 5 * e; R.line = 0.9; });
    R.on = false; R.d0 = R.d1 = 0; this.demon = false; this.flash = 0.8; this.shake = 4; this.tsuke(0.3); this.shock([this.x, this.y, 0], 1.3, 240);
    // мир сомкнулся — разрубленное снова целое
    const L = this.one('lamp'); if (L && L.ps.length > 1) { this.things = this.things.filter((t) => t !== L); this.things.push(thing('lamp', [...LAMP], this.nid++, 0.35)); this.star([-104, -86, 40], 16); }
    const D = this.one('daruma'); if (D) { this.things = this.things.filter((t) => t !== D); this.things.push(thing('daruma', [...HOMED], this.nid++, LOOKD)); this.nap = true; }
    this.set({ lid: 0, brow: -0.8, mouth: 0.3, grin: 0, wind: 0.8 }); yield* this.w8(0.7);
    this.hw[1] = () => at(this.b.hc, this.b.head, [5, -25, 21]); this.set({ hr: 0.12, gx: -1 }); yield* this.w8(1.1); // рог на месте? обломан. Фух
    this.hw[1] = null; this.set({ hr: 0, gx: 0, mouth: 0, brow: 0.4, lid: 0.3, grin: 0.9 }); yield* this.w8(0.9);
  }

  poke(p: V3): void { if (this.things.filter((t) => t.k === 'melon').length > 4) return; const t = this.spawn('melon', [clamp(p[0], -120, 120), clamp(p[1], -120, 55), 200]); t.ps[0].v = [0, 0, -40]; t.ps[0].w = [this.rnd(-2, 2), this.rnd(-2, 2), 0]; this.tap = p; }
  /** Встал на своё место, отдышался и дождался, пока круг фона замкнётся: отсюда начинается любое занятие. */
  *rest0(): Gen {
    this.want.turn = 5; yield* this.go(SPOT[0], SPOT[1], 50, 5); this.want.yaw = 1.5; this.look = () => VIEW; let n = 0;
    while (n < 40 || this.q % (ROUND * 24)) {
      n++; this.x += (SPOT[0] - this.x) * 0.15; this.y += (SPOT[1] - this.y) * 0.15; if (this.blink < 1) this.blink += 1 / 12;
      yield;
    }
    this.home = true; yield;
  }
  // ——— выбор ———
  /** Поле прибрано: трава отросла, куски ушли в землю, фонарь цел, неваляшка дома. */
  get tidy(): boolean { return this.nap && !this.rift.on && !this.moon.on && this.things.every((t) => t.k === 'daruma' || (t.k === 'lamp' && t.ps.length === 1)) && this.grass.whole; }
  readonly acts: Record<string, () => Gen> = {
    гуляет: () => this.stroll(), миэ: () => this.mie(), грива: () => this.whirl(), скачки: () => this.roppo(), ката: () => this.kata(), арбуз: () => this.melon(), глыба: () => this.rock(),
    фонарь: () => this.lamp(), дарума: () => this.daruma(), дремлет: () => this.rest(), луна: () => this.moonCut(), разрез: () => this.riftCut(),
  };
  private pick(): void {
    this.reset();
    const since = (k: string) => { const i = this.last.lastIndexOf(k); return i < 0 ? 9 : this.last.length - 1 - i; };
    const T = this.T, L = this.one('lamp');
    if (this.things.some((t) => t.k === 'melon' && t.ps.length === 1 && !t.ps[0].cuts.length)) { this.busy++; this.start('арбуз'); return; }
    if (this.busy && this.tidy) { this.busy = 0; this.act = { name: 'ждёт', g: this.rest0() }; this.log.push(`${T.toFixed(1)} ждёт`); return; }
    // сорит он только на прибранном поле, иначе оно не приберётся никогда
    const mess = this.busy ? 0 : 1; this.busy++;
    const o: [string, number][] = [
      ['гуляет', 1.1], ['миэ', 1.1], ['грива', 1], ['скачки', 1], ['ката', 1.3 * mess], ['арбуз', 1.4 * mess], ['глыба', 1.6 * mess], ['фонарь', L && L.ps.length === 1 ? 1 * mess : 0], ['дарума', 1.2 * mess],
      ['дремлет', this.tired > 60 ? 1.6 : 0], ['луна', T - this.lastMoon > 90 ? 1.6 * mess : 0], ['разрез', T - this.lastRift > 95 ? 14 * mess : T > 45 && this.lastRift < 0 ? 14 * mess : 0],
    ];
    const ws = o.map(([k, w]) => { const s = since(k); return s < 3 ? 0 : w * Math.min(2, s / 4); });
    let q = this.r() * ws.reduce((a, b) => a + b, 0), i = 0;
    for (; i < ws.length - 1; i++) { q -= ws[i]; if (q < 0) break; }
    this.start(o[i][0]);
  }
  start(name: string): void { this.act = { name, g: this.acts[name]() }; this.last.push(name); if (this.last.length > 40) this.last.shift(); this.log.push(`${this.T.toFixed(1)} ${name}`); }
}
/** Повернуть оси вокруг оси a на угол t. */
function rot(m: M3, a: V3, t: number): M3 { const c = Math.cos(t), s = Math.sin(t), f = (v: V3): V3 => { const k = dot(a, v) * (1 - c), x = cross(a, v); return [v[0] * c + x[0] * s + a[0] * k, v[1] * c + x[1] * s + a[1] * k, v[2] * c + x[2] * s + a[2] * k]; }; return { f: f(m.f), s: f(m.s), u: f(m.u) }; }
export type { Piece }; export { DK };
