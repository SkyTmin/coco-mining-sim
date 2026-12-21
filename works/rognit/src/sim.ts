// Жизнь Рогнита. Движение рождается из физики (опора копыт, пружины, цепочка хвоста),
// а поступки — короткие сценки, которые он выбирает сам по тому, что вокруг.
import { bones, type Bones, type Pose } from './hero';
import { add, at, basis, CAM, clamp, halfW, hyp, len, mix, norm, sub, type M3, type V3 } from './sdf';
import { CRX, Field, KINDS, rng, type Fx, type Item } from './world';

const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const ease = (t: number) => t * t * (3 - 2 * t);
type Gen = Generator<void, void, void>;
type Stance = 'stand' | 'sit' | 'lie' | 'brace';

/** Каналы позы: цель → пружина → значение. [частота, затухание] */
const CH = {
  bodyH: [13, 0.55], pitch: [12, 0.6], roll: [11, 0.6], sq: [20, 0.28], hYaw: [11, 0.72], hPitch: [12, 0.62], hRoll: [11, 0.6],
  hFwd: [14, 0.6], hUp: [13, 0.55], earL: [15, 0.26], earR: [14, 0.24], lid: [34, 0.9], low: [18, 0.9], brow: [18, 0.8],
  gx: [26, 0.85], gy: [26, 0.85], pup: [16, 0.6], mouth: [22, 0.65], smile: [16, 0.8], charge: [7, 1], mag: [8, 1],
} as const;
type Ch = keyof typeof CH;
const BASE: Record<Ch, number> = { bodyH: 25, pitch: 0, roll: 0, sq: 0, hYaw: 0, hPitch: 0, hRoll: 0, hFwd: 0, hUp: 0, earL: -0.1, earR: -0.1, lid: 0.08, low: 0, brow: 0, gx: 0, gy: 0, pup: 1, mouth: 0, smile: 0.5, charge: 0, mag: 1 };
const HOME: Record<Stance, [number, number][]> = {
  stand: [[12, 9], [12, -9], [-14, 9], [-14, -9]],
  sit: [[11, 8], [11, -8], [-2, 16], [-2, -16]],
  lie: [[23, 10], [23, -10], [-4, 19], [-4, -19]],
  brace: [[17, 14], [17, -14], [-17, 14], [-17, -14]],
};
const SLOT: { p: V3; y: number; r: number }[] = [
  { p: [-1, 12, 39], y: 0.4, r: 1.57 }, { p: [-1, -12, 39], y: -0.5, r: 1.57 }, { p: [-1, 20, 31], y: 1.57, r: 0 }, { p: [-1, -20, 30], y: 1.5, r: 0 },
  { p: [5, 0, 30], y: 1.57, r: 0.1 }, { p: [-8, 6, 27], y: 1.6, r: 0.5 }, { p: [6, -12, 33], y: 0.2, r: 1.2 },
];
const FLAT = new Set(['nut', 'gear', 'key', 'cap']);
const G = 330;

export class Sim {
  T = 0;
  r: () => number;
  x = -10; y = 20; z = 0; yaw = 1.2; v = 0; vz = 0; w = 0;
  tg: Record<Ch, number> = { ...BASE };
  c: Record<Ch, number> = { ...BASE };
  cv = Object.fromEntries(Object.keys(BASE).map((k) => [k, 0])) as Record<Ch, number>;
  want = { v: 0, yaw: null as number | null, back: false };
  look: (() => V3 | null) | null = null;
  stance: Stance = 'stand';
  gait = 0;
  feet: { p: V3; from: V3; u0: number; sw: boolean }[] = [];
  ov: ((b: Bones) => V3 | null)[] = [];
  air = false;
  eyes: Pose['eyes'] = 0;
  spin = 0;
  dizzy = 0;
  wag = 0.5;
  tail: V3[] = []; tv: V3[] = [];
  items: Item[] = [];
  bell = { p: [92, -34, 0] as V3, yaw: 0.35, tilt: 0, tv: 0, vx: 0, vy: 0 };
  fx: Fx[] = [];
  field: Field;
  kick: { p: V3; r: number; k: number; v: number } | null = null;
  storm = 0; stormT = 0;
  swing = 0;
  act: { name: string; g: Gen };
  log: string[] = [];
  last: string[] = [];
  lastStorm = -30;
  sleepy = 0.2;
  blink = 2;
  b!: Bones;
  pose!: Pose;
  private nid = 0;
  slide = 0;
  bodyOff = 0;

  constructor(seed: number) {
    this.r = rng(seed);
    this.field = new Field(this.r);
    for (const h of HOME.stand) { const p = this.local(h[0], h[1]); this.feet.push({ p, from: p, u0: 0, sw: false }); }
    this.build();
    this.tail = [0, 1, 2, 3, 4].map((i) => at(this.b.bc, this.b.body, [-21 - i * 4, 0, 7 + i]));
    this.tv = this.tail.map(() => [0, 0, 0]);
    for (let i = 0; i < 6; i++) this.spawn([-150 + this.r() * 270, -120 + this.r() * 190, 3], true);
    this.act = { name: 'пришёл', g: this.enter() };
  }
  rnd(a: number, b: number) { return a + (b - a) * this.r(); }
  local(f: number, s: number, z = 0): V3 { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.x + c * f - n * s, this.y + n * f + c * s, z]; }

  spawn(p: V3, still = false): Item {
    const kind = KINDS[this.nid % KINDS.length];
    const it: Item = { id: this.nid++, kind, p, v: [0, 0, 0], rot: [this.rnd(0, 6.28), 0, FLAT.has(kind) ? Math.PI / 2 : this.rnd(0, 3)], w: [0, 0, 0], st: 'free', slot: -1, t: 0, rest: still ? 1 : 0, big: 1 };
    if (!still) { it.w = [this.rnd(-4, 4), this.rnd(-6, 6), this.rnd(-6, 6)]; }
    this.items.push(it);
    return it;
  }
  /** Зритель тронул картину — сверху падает железка. */
  poke(p: V3): void {
    if (this.items.length < 13) this.spawn([clamp(p[0], -150, 150), clamp(p[1], -120, 95), 230]);
  }

  // ——— Поза ———
  private build(): void {
    const c = this.c;
    const off = this.bodyOff;
    this.pose = {
      o: [this.x + Math.cos(this.yaw) * off, this.y + Math.sin(this.yaw) * off, this.z], bodyH: c.bodyH + this.bob, yaw: this.yaw, pitch: c.pitch + this.bobP, roll: c.roll + this.bobR, sq: c.sq,
      hYaw: c.hYaw, hPitch: c.hPitch - this.bobP * 0.6, hRoll: c.hRoll, hFwd: c.hFwd, hUp: c.hUp - this.bob * 0.35, earL: c.earL, earR: c.earR,
      feet: this.feet.map((f) => f.p), tail: this.tail, lid: clamp(c.lid), low: clamp(c.low), brow: clamp(c.brow, -1.2, 1.2), gx: c.gx, gy: c.gy, pup: c.pup, mouth: clamp(c.mouth, 0, 1.2), smile: c.smile, eyes: this.eyes, spin: this.spin, charge: clamp(c.charge),
    };
    this.b = bones(this.pose);
  }
  private bob = 0; private bobP = 0; private bobR = 0;
  reset(): void {
    this.tg = { ...BASE };
    this.want = { v: 0, yaw: null, back: false };
    this.look = null;
    this.stance = 'stand';
    this.ov = [];
    this.eyes = 0;
    this.wag = 0.5;
    this.slide = 0;
    this.bodyOff = 0;
  }
  hit(k: Ch, v: number) { this.cv[k] += v; }

  // ——— Шаг времени ———
  tick(dt = 1 / 24): void {
    this.T += dt;
    if (this.act.g.next().done) this.pick();
    const n = 2, h = dt / n;
    for (let i = 0; i < n; i++) this.sub(h);
    this.spin += dt * 9;
    this.build();
    const [p, q] = this.b.tips;
    this.field.step(dt, p, q, (this.c.mag + this.storm * 2.2) * (this.z > 60 ? 0.5 : 1), this.kick, this.bell.p);
    if (this.kick) { this.kick.r += this.kick.v * dt; if (this.kick.r > 260) this.kick = null; }
    this.storm += (this.stormT - this.storm) * clamp(dt * 3);
    if (this.storm < 0.005 && !this.stormT) this.storm = 0;
    this.swing = Math.sin(this.T * 0.9) * 0.16 * (1 + this.storm * 2);
    for (const f of this.fx) {
      f.t += dt;
      f.p = add(f.p, f.v, dt);
      if (f.k === 'spark' || f.k === 'drop') f.v[2] -= 260 * dt;
      if (f.p[2] < 0.5 && f.k === 'spark') f.v[2] = Math.abs(f.v[2]) * 0.4;
    }
    this.fx = this.fx.filter((f) => f.t < f.life);
  }

  private sub(dt: number): void {
    // взгляд
    const tg = { ...this.tg };
    const lk = this.look?.();
    if (lk) {
      const d = sub(lk, this.b.hc);
      const yaw = wrap(Math.atan2(d[1], d[0]) - this.yaw);
      const pit = Math.atan2(d[2], hyp(d[0], d[1]));
      const hy = clamp(yaw, -1.05, 1.05);
      tg.hYaw += hy * 0.85;
      tg.hPitch += clamp(pit, -0.7, 0.6) * 0.75;
      tg.gx += clamp((yaw - this.c.hYaw) * 1.6, -1, 1);
      tg.gy += clamp((pit - this.c.hPitch) * 1.6, -1, 1);
    }
    // моргание
    this.blink -= dt;
    if (this.blink < 0.1 && this.eyes === 0) tg.lid = 1;
    if (this.blink < 0) this.blink = this.r() < 0.2 ? 0.28 : this.rnd(1.6, 4.5);
    // курс и скорость
    const wy = this.want.yaw === null ? 0 : wrap(this.want.yaw - this.yaw);
    const maxW = 2.1 + Math.abs(this.v) * 0.016;
    const tw = clamp(wy * 5, -maxW, maxW);
    this.w += (tw - this.w) * clamp(dt * 9);
    if (!this.air) this.yaw += this.w * dt;
    const align = this.want.back ? 1 : clamp((Math.cos(wy) - 0.25) / 0.6, 0.12, 1);
    const vt = this.want.v * align;
    this.v += (vt - this.v) * clamp(dt * (this.want.v ? 4.5 : 7));
    if (Math.abs(this.v) < 0.6 && !this.want.v) this.v = 0;
    const mv = this.v + this.slide;
    const hx = this.act.name === 'пришёл' ? 168 : halfW(this.y) - 34;
    this.x = clamp(this.x + Math.cos(this.yaw) * mv * dt, -hx, hx);
    this.y = clamp(this.y + Math.sin(this.yaw) * mv * dt, -135, 78);
    // гиря — препятствие
    const bx = this.x - this.bell.p[0], by = this.y - this.bell.p[1], bd = hyp(bx, by);
    if (bd < 44 && this.act.name !== 'гиря') { this.x += (bx / bd) * (40 - bd) * 0.3; this.y += (by / bd) * (40 - bd) * 0.3; }
    // прыжок
    if (this.air) {
      this.vz -= G * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        const hard = clamp(-this.vz / 160);
        this.z = 0; this.vz = 0; this.air = false;
        this.hit('sq', 5 + 9 * hard); this.hit('bodyH', -60 * hard);
        for (const f of this.feet) { f.p[2] = 0; this.dust(f.p, 1 + hard * 1.4, 1); }
      }
    }
    // походка; копыто не телепортируется (смена аллюра, толчок, посадка), а догоняет
    const was = this.feet.map((f) => f.p);
    this.walk(dt);
    const top = (190 + Math.abs(this.v) * 2.2) * dt;
    this.feet.forEach((f, i) => {
      const o = was[i], d = hyp(f.p[0] - o[0], f.p[1] - o[1], f.p[2] - o[2]);
      if (d > top) f.p = [mix(o[0], f.p[0], top / d), mix(o[1], f.p[1], top / d), mix(o[2], f.p[2], top / d)];
    });
    // уши качает голова
    const hv = (this.cv.hUp + this.cv.bodyH + this.vz) * 0.012 + this.cv.hPitch * 0.1;
    tg.earL -= hv + this.cv.hYaw * 0.06 + this.cv.hRoll * 0.12;
    tg.earR -= hv - this.cv.hYaw * 0.06 - this.cv.hRoll * 0.12;
    for (const k of Object.keys(CH) as Ch[]) {
      const [f, z] = CH[k];
      this.cv[k] += ((tg[k] - this.c[k]) * f * f - this.cv[k] * 2 * z * f) * dt;
      this.c[k] += this.cv[k] * dt;
    }
    this.build();
    this.tailStep(dt);
    this.itemStep(dt);
    // гиря раскачивается
    this.bell.tv += (-this.bell.tilt * 90 - this.bell.tv * 5) * dt;
    this.bell.tilt += this.bell.tv * dt;
    this.bell.p[0] += this.bell.vx * dt; this.bell.p[1] += this.bell.vy * dt;
    const fr = Math.exp(-dt * 7);
    this.bell.vx *= fr; this.bell.vy *= fr;
    this.dizzy = Math.max(0, this.dizzy - dt);
  }

  private walk(dt: number): void {
    const v = Math.abs(this.v), ve = v + Math.abs(this.w) * 15;
    const home = HOME[this.stance];
    if (this.air) {
      for (let i = 0; i < 4; i++) {
        const o = this.ov[i]?.(this.b);
        const t = o ?? at(this.b.bc, this.b.body, [home[i][0] + (i < 2 ? 4 : -4), home[i][1], -21]);
        const f = this.feet[i];
        const k = clamp(dt * 16);
        f.p = [mix(f.p[0] + Math.cos(this.yaw) * this.v * dt, t[0], k), mix(f.p[1] + Math.sin(this.yaw) * this.v * dt, t[1], k), Math.max(0, mix(f.p[2] + this.vz * dt, t[2], k))];
        f.sw = false;
      }
      this.bob *= 0.9; this.bobP *= 0.9; this.bobR *= 0.9;
      return;
    }
    const moving = ve > 3 && this.stance === 'stand' && !this.slide;
    const kind = v > 84 ? 2 : v > 42 ? 1 : 0;
    const off = [[0.25, 0.75, 0, 0.5], [0, 0.5, 0.5, 0], [0.42, 0.54, 0, 0.1]][kind];
    const duty = [0.66, 0.5, 0.36][kind];
    const fr = ve / (20 + ve * 0.27);
    if (moving) this.gait += fr * dt;
    const vx = Math.cos(this.yaw) * this.v, vy = Math.sin(this.yaw) * this.v;
    for (let i = 0; i < 4; i++) {
      const f = this.feet[i];
      const o = this.ov[i]?.(this.b);
      if (o) { const k = clamp(dt * 15); f.p = [mix(f.p[0], o[0], k), mix(f.p[1], o[1], k), mix(f.p[2], o[2], k)]; f.sw = false; continue; }
      const hm = this.local(home[i][0], home[i][1]);
      if (!moving) {
        const d = hyp(hm[0] - f.p[0], hm[1] - f.p[1]);
        const sl = this.stance !== 'stand' || this.slide !== 0;
        const k = clamp(dt * (sl ? 11 : 8));
        // переступает: по очереди поднимает копыто, если стоит криво
        if (d > 1.5 || f.p[2] > 0.05) {
          f.p = [mix(f.p[0], hm[0], k), mix(f.p[1], hm[1], k), sl ? f.p[2] * (1 - k) : Math.min(5, d * 0.5) * (d > 1.5 ? 1 : 0)];
        }
        f.sw = false;
        continue;
      }
      const ph = (((this.gait + off[i]) % 1) + 1) % 1;
      if (ph < duty) {
        if (f.sw && f.p[2] < 2.5 && kind > 0 && this.r() < 0.5) this.dust(f.p, kind === 2 ? 1.6 : 0.9, 1);
        f.sw = false;
        f.p[2] = Math.max(0, f.p[2] - dt * 70);
      } else {
        const u = (ph - duty) / (1 - duty);
        if (!f.sw) { f.sw = true; f.from = [...f.p]; f.u0 = u; }
        const t = clamp((u - f.u0) / Math.max(0.05, 1 - f.u0));
        const ahead = (duty / fr) * 0.5 + ((1 - u) * (1 - duty)) / fr;
        const e = ease(t);
        const tx = hm[0] + vx * ahead, ty = hm[1] + vy * ahead;
        const wz = this.w * ahead;
        const rx = tx - this.x, ry = ty - this.y;
        f.p = [mix(f.from[0], tx - ry * wz * 0.7, e), mix(f.from[1], ty + rx * wz * 0.7, e), Math.sin(Math.PI * Math.min(1, t * 1.02)) * [6, 9, 12][kind]];
      }
    }
    const a = this.gait * 2 * Math.PI, m = moving ? clamp(ve / 24) : 0;
    const bt = [Math.sin(a * 2) * 0.9, Math.abs(Math.sin(a)) * 4 - 1.4, Math.sin(a + 0.4) * 4.6 + 1.5][kind] * m;
    const pt = [Math.sin(a * 2 + 1) * 0.025, 0.02, Math.sin(a + 1.9) * 0.2][kind] * m;
    const rt = [Math.sin(a) * 0.055, Math.sin(a) * 0.035, 0][kind] * m - clamp(this.w * v * 0.0007, -0.22, 0.22);
    const k = clamp(dt * 20);
    this.bob += (bt - this.bob) * k; this.bobP += (pt - this.bobP) * k; this.bobR += (rt - this.bobR) * k;
  }

  private tailStep(dt: number): void {
    const root = at(this.b.bc, this.b.body, [-20, 0, 6]);
    const wagA = Math.sin(this.T * (5 + this.wag * 9)) * this.wag * 0.9;
    const LN = 5;
    this.tail[0] = root;
    const horn = this.b.horn;
    for (let i = 1; i < 5; i++) {
      const rest = at(root, this.b.body, [-LN * i * 0.75, wagA * i * i * 0.9, LN * i * 0.42 - i * i * 0.35]);
      const p = this.tail[i], v = this.tv[i];
      const k = 260 / (0.6 + i * 0.5);
      const a: V3 = [(rest[0] - p[0]) * k, (rest[1] - p[1]) * k, (rest[2] - p[2]) * k - 60];
      if (i === 4) {
        const d = sub(horn, p), l = len(d);
        const f = (this.c.mag * 9000) / (l * l + 300) * (this.pull ? 60 : 3);
        a[0] += (d[0] / l) * f; a[1] += (d[1] / l) * f; a[2] += (d[2] / l) * f * 0.6;
      }
      const dm = Math.exp(-dt * 7);
      for (let j = 0; j < 3; j++) { v[j] = (v[j] + a[j] * dt) * dm; p[j] += v[j] * dt; }
    }
    for (let it = 0; it < 3; it++)
      for (let i = 1; i < 5; i++) {
        const a = this.tail[i - 1], b = this.tail[i];
        const d = sub(b, a), l = len(d) || 1, e = (l - LN) / l;
        const wa = i === 1 ? 0 : 0.5, wb = 1 - wa;
        for (let j = 0; j < 3; j++) { a[j] += d[j] * e * wa; b[j] -= d[j] * e * wb; }
        if (b[2] < 4) b[2] = 4;
      }
  }
  pull = false;

  slotPos(i: number): V3 { return at(this.b.hc, this.b.head, SLOT[i].p); }
  stuck(): Item[] { return this.items.filter((i) => i.st === 'stuck'); }
  private itemStep(dt: number): void {
    for (const it of this.items) {
      it.t += dt;
      if (it.st === 'stuck') {
        it.p = this.slotPos(it.slot);
        it.m = basis(SLOT[it.slot].y, 0, SLOT[it.slot].r + Math.sin(this.T * 3 + it.id) * 0.05, this.b.head);
        continue;
      }
      if (it.st === 'orb') {
        const n = this.items.length;
        const i = this.items.indexOf(it);
        const u0 = (this.orbT * (0.8 + (i % 3) * 0.18) + i / n) % 1;
        const u = 0.86 * (u0 + (Math.sin(2 * Math.PI * u0) / (2 * Math.PI)) * 0.72); // у полюсов быстро, на вершине дуги медленно
        const q = this.lineAt(i * 2.4 + this.orbT * 1.3, 72 + (i % 3) * 14, u);
        const k = clamp(dt * (2 + it.t * 4));
        it.p = [mix(it.p[0], q[0], k), mix(it.p[1], q[1], k), Math.max(5, mix(it.p[2], q[2], k))];
        it.rot[0] += dt * 5; it.rot[1] += dt * 3;
        it.m = undefined;
        continue;
      }
      it.m = undefined;
      const hm = this.b.horn;
      if (it.st === 'free' && this.c.mag > 0.5 && it.t > 2.2 && this.canCatch) {
        const d = len(sub(it.p, hm));
        if (d < 66 * this.c.mag && it.p[2] < 80) {
          const used = new Set(this.items.filter((o) => o.slot >= 0).map((o) => o.slot));
          const s = SLOT.findIndex((_, i) => !used.has(i));
          if (s >= 0) { it.st = 'fly'; it.slot = s; it.t = 0; }
        }
      }
      if (it.st === 'fly') {
        const t = this.slotPos(it.slot), d = sub(t, it.p), l = len(d);
        const sp = 20 + it.t * it.t * 620;
        const k = clamp(dt * 12);
        for (let j = 0; j < 3; j++) it.v[j] = mix(it.v[j], (d[j] / (l || 1)) * sp, k);
        it.p = add(it.p, it.v, dt);
        // дрожит перед отрывом
        if (it.t < 0.35) { it.rot[0] += Math.sin(it.t * 90) * 0.12; it.p[2] = Math.max(it.p[2], 3 + it.t * 6); }
        else { it.rot[0] += dt * 9; it.rot[1] += dt * 7; }
        if (l < 7 || l < sp * dt * 1.2) {
          it.st = 'stuck';
          it.t = 0;
          this.clank(t);
        }
        continue;
      }
      // копыта пинают то, что под ногами
      if (it.p[2] < 14 && !this.air) {
        for (const f of this.feet) {
          const dx = it.p[0] - f.p[0], dy = it.p[1] - f.p[1], d = hyp(dx, dy);
          if (d < 11 && f.p[2] < 12) {
            const k = 26 + Math.abs(this.v) * 0.7;
            it.v = [(dx / (d || 1)) * k + Math.cos(this.yaw) * this.v * 0.4, (dy / (d || 1)) * k + Math.sin(this.yaw) * this.v * 0.4, 20 + Math.abs(this.v) * 0.5];
            it.w = [this.rnd(-5, 5), 0, 0]; it.rest = 0;
            break;
          }
        }
      }
      // не лежат друг в друге
      if (it.p[2] < 14)
        for (const o of this.items) {
          if (o === it || o.st !== 'free' || o.p[2] > 14) continue;
          const dx = it.p[0] - o.p[0], dy = it.p[1] - o.p[1], d = hyp(dx, dy);
          if (d < 19) { const k = (19 - d) * Math.min(1, dt * 9); const a = d > 0.1 ? Math.atan2(dy, dx) : it.id; it.p[0] += Math.cos(a) * k; it.p[1] += Math.sin(a) * k; }
        }
      // свободное падение
      if (it.rest) continue;
      it.v[2] -= G * dt;
      it.p = add(it.p, it.v, dt);
      for (let j = 0; j < 3; j++) it.rot[j] += it.w[j] * dt;
      const fl = FLAT.has(it.kind) ? 3 : it.kind === 'can' || it.kind === 'spring' ? 6 : 4;
      // шлёпнулась на голову
      if (this.bonk && it.v[2] < -40) {
        const h = sub(it.p, at(this.b.hc, this.b.head, [2, 0, 20]));
        if (hyp(h[0], h[1]) < 13 && h[2] < 6 && h[2] > -12) {
          it.v = [this.rnd(-40, 40), this.rnd(20, 60), 90]; it.t = 0;
          this.bonked = true;
          this.star(it.p, 13); this.hit('sq', 12); this.hit('hUp', -90);
        }
      }
      if (it.p[2] < fl) {
        it.p[2] = fl;
        if (it.v[2] < -50) {
          it.v[2] *= -0.38;
          it.w = [it.w[0] * 0.6 + this.rnd(-3, 3), it.w[1] * 0.5, it.w[2] * 0.5];
          if (it.v[2] > 25) this.dust(it.p, 0.9, 1);
        } else {
          it.v[2] = 0;
          const k = Math.exp(-dt * 7);
          it.v[0] *= k; it.v[1] *= k;
          for (let j = 0; j < 3; j++) it.w[j] *= k;
          it.rot[1] += (Math.round(it.rot[1] / Math.PI) * Math.PI - it.rot[1]) * clamp(dt * 12);
          if (FLAT.has(it.kind)) it.rot[2] += ((Math.round(it.rot[2] / Math.PI - 0.5) + 0.5) * Math.PI - it.rot[2]) * clamp(dt * 12);
          if (hyp(it.v[0], it.v[1]) < 1) it.rest = 1;
        }
      }
      const hw = halfW(it.p[1]) - 14;
      if (Math.abs(it.p[0]) > hw) { it.p[0] = Math.sign(it.p[0]) * hw; it.v[0] *= -0.5; }
      if (it.p[1] < -132) { it.p[1] = -132; it.v[1] *= -0.5; }
      if (it.p[1] > 66) { it.p[1] = 66; it.v[1] *= -0.5; }
      const bd = hyp(it.p[0] - this.bell.p[0], it.p[1] - this.bell.p[1]);
      if (bd < 27 && it.p[2] < 45) { const k = (27 - bd) / (bd || 1); it.p[0] += (it.p[0] - this.bell.p[0]) * k; it.p[1] += (it.p[1] - this.bell.p[1]) * k; }
    }
  }
  orbT = 0;
  canCatch = true;
  bonk = false; bonked = false;
  /** Точка силовой линии: из одного полюса дугой в другой, u — доля пути. */
  lineAt(phi: number, R: number, u: number): V3 {
    const h = this.b.head, o = at(this.b.horn, h, [0, 0, 9]);
    if (u > 0.86) return at(o, h, [0, mix(-13, 13, (u - 0.86) / 0.14), 2]);
    const w = u / 0.86, th = Math.PI * w, r = R * Math.sin(th) ** 2;
    const a = Math.cos(th) * (13 + r), e = r * Math.sin(th);
    const p = at(o, h, [Math.cos(phi) * e, a, Math.sin(phi) * e]);
    if (p[2] < 2) p[2] = 2;
    return p;
  }
  clank(p: V3): void {
    this.star(p, 11);
    for (let i = 0; i < 7; i++) this.spark(p, 90);
    this.hit('sq', 7); this.hit('hUp', -55); this.hit('hRoll', this.rnd(-5, 5)); this.hit('earL', 14); this.hit('earR', 14);
    this.blink = 0.1;
    this.clanks++;
  }
  clanks = 0;
  star(p: V3, s: number) { this.fx.push({ k: 'star', p: [...p], v: [0, 0, 0], t: 0, life: 0.42, s }); }
  spark(p: V3, v: number) { const a = this.rnd(0, 6.28), k = this.rnd(0.4, 1) * v; this.fx.push({ k: 'spark', p: [...p], v: [Math.cos(a) * k, Math.sin(a) * k * 0.7, this.rnd(0.1, 1) * v], t: 0, life: this.rnd(0.25, 0.55), s: 1 }); }
  dust(p: V3, s: number, n: number) { for (let i = 0; i < n; i++) this.fx.push({ k: 'dust', p: [p[0] + this.rnd(-3, 3), p[1] + this.rnd(-2, 2), 1.5], v: [this.rnd(-9, 9), this.rnd(-4, 4), this.rnd(5, 14)], t: 0, life: this.rnd(0.35, 0.7), s: 2.4 * s }); }
  shed(k: number, sel: (i: Item) => boolean = () => true): void {
    for (const it of this.items)
      if (it.st === 'stuck' && sel(it)) {
        const d = norm(sub(it.p, this.b.hc));
        const s = k * this.rnd(0.7, 1.2);
        it.st = 'free'; it.slot = -1; it.t = -3; it.rest = 0;
        it.v = [d[0] * s + this.rnd(-20, 20), d[1] * s + this.rnd(-20, 20), 70 + this.rnd(0, 60)];
        it.rot = [this.rnd(0, 6), this.rnd(0, 6), this.rnd(0, 6)];
        it.w = [this.rnd(-9, 9), this.rnd(-9, 9), this.rnd(-9, 9)];
      }
  }

  // ——— Кирпичики сценок ———
  *wait(t: number, each?: (u: number) => void): Gen { const t0 = this.T; while (this.T - t0 < t) { each?.((this.T - t0) / t); yield; } }
  *go(gx: number, gy: number, sp: number, stop = 6, look = true, max = 9): Gen {
    const t0 = this.T;
    gy = clamp(gy, -112, 76); { const hw = halfW(gy) - 42; gx = clamp(gx, -hw, hw); }
    if (look) this.look = () => [gx, gy, sp > 60 ? 30 : 16];
    for (;;) {
      const dx = gx - this.x, dy = gy - this.y, d = hyp(dx, dy);
      if (d < stop + Math.abs(this.v) * 0.1 || this.T - t0 > max) break;
      let a = Math.atan2(dy, dx);
      // обойти гирю
      const bx = this.bell.p[0] - this.x, by = this.bell.p[1] - this.y, bd = hyp(bx, by);
      if (bd < 78 && bd < d + 25) {
        const ba = wrap(Math.atan2(by, bx) - a);
        if (Math.abs(ba) < 0.95) a -= (ba >= 0 ? 1 : -1) * (0.95 - Math.abs(ba)) * clamp((84 - bd) / 30);
      }
      this.want.yaw = a;
      this.want.v = Math.min(sp, 14 + d * 2.2);
      yield;
    }
    this.want.v = 0; this.want.yaw = null;
  }
  *face(yaw: number, tol = 0.12): Gen { this.want.yaw = yaw; const t0 = this.T; while (Math.abs(wrap(yaw - this.yaw)) > tol && this.T - t0 < 3) yield; this.want.yaw = null; }
  *faceTo(x: number, y: number, tol?: number): Gen { yield* this.face(Math.atan2(y - this.y, x - this.x), tol); }
  jump(vz: number) { if (!this.air) { this.air = true; this.vz = vz; this.z = 0.01; this.hit('sq', -7); } }
  *land(): Gen { while (this.air) yield; }
  eye(): V3 { return [this.x * 0.4, CAM[1], 190]; }
  happy(k = 1) { this.tg.smile = 1; this.tg.low = 0.45 * k; this.tg.earL = this.tg.earR = 0.35; this.wag = 1; }

  // ——— Сценки ———
  *enter(): Gen {
    this.x = -168; this.y = -20; this.yaw = 0.2;
    for (const [i, h] of HOME.stand.entries()) this.feet[i].p = this.local(h[0], h[1]);
    this.happy(0.4);
    yield* this.go(-20, 34, 74, 6, false);
    yield* this.face(1.3);
    this.look = () => this.eye();
    yield* this.wait(1.2);
  }
  /** Место для прогулки: не вплотную к гире и не рядом с собой. */
  spot(x0: number, x1: number, y0: number, y1: number): [number, number] {
    for (let i = 0; ; i++) {
      const x = this.rnd(x0, x1), y = this.rnd(y0, y1);
      if (i > 20 || (hyp(x - this.bell.p[0], y - this.bell.p[1]) > 82 && hyp(x - this.x, y - this.y) > 45)) return [x, y];
    }
  }
  *stroll(): Gen {
    const [x, y] = this.spot(-130, 110, -100, 56);
    yield* this.go(x, y, this.rnd(26, 36));
    yield* this.face(Math.PI / 2 + clamp(wrap(this.yaw - Math.PI / 2), -1.1, 1.1));
    // осматривается: сначала глаза, потом голова
    this.look = null;
    for (const s of this.r() < 0.5 ? [1, -1] : [-1, 1]) {
      this.tg.gx = s; yield* this.wait(0.25);
      this.tg.hYaw = s * 0.7; this.tg.gx = s * 0.4;
      this.tg.earL = 0.3; this.tg.earR = 0.1;
      yield* this.wait(this.rnd(0.7, 1.3));
    }
  }
  near(): Item | undefined {
    return this.items.filter((i) => i.st === 'free' && i.rest && i.t > 1).sort((a, b) => hyp(a.p[0] - this.x, a.p[1] - this.y) - hyp(b.p[0] - this.x, b.p[1] - this.y))[0];
  }
  *fetch(): Gen {
    const it = this.near();
    if (!it) return;
    this.canCatch = true;
    this.look = () => it.p;
    this.tg.earL = this.tg.earR = 0.5; this.tg.pup = 1.25;
    this.hit('hUp', 40);
    yield* this.wait(0.55);
    // крадётся, потом тянется рогами
    const n0 = this.clanks;
    const t0 = this.T;
    while (it.st === 'free' && this.T - t0 < 7) {
      const d = hyp(it.p[0] - this.x, it.p[1] - this.y);
      this.want.yaw = Math.atan2(it.p[1] - this.y, it.p[0] - this.x);
      this.want.v = d > 80 ? 58 : d > 46 ? 22 : 0;
      this.tg.hPitch = d < 80 ? -0.35 : 0; this.tg.hUp = d < 80 ? -7 : 0;
      if (d < 48) break;
      yield;
    }
    this.want.v = 0; this.want.yaw = null;
    this.tg.hPitch = -0.45; this.tg.hUp = -8;
    const t1 = this.T;
    while (this.clanks === n0 && this.T - t1 < 2.4) yield;
    if (this.clanks === n0) return;
    // дзынь! — глаза вверх, пытается рассмотреть, что на рогах
    this.tg = { ...BASE, pup: 0.7, earL: 0.6, earR: 0.6, mouth: 0.35, smile: 0 };
    this.look = null;
    this.want.yaw = Math.PI / 2 + clamp(wrap(this.yaw - Math.PI / 2), -0.75, 0.75);
    yield* this.wait(0.6);
    this.tg.pup = 1.15; this.tg.gy = 1; this.tg.hPitch = 0.25; this.tg.hRoll = 0.25; this.tg.mouth = 0;
    yield* this.wait(0.8);
    this.tg.hRoll = -0.28; this.tg.gx = -0.5;
    yield* this.wait(0.7);
    this.tg = { ...BASE };
    this.happy(); this.eyes = 1; this.tg.mouth = 0.8;
    for (let i = 0; i < 2; i++) { this.jump(62); yield* this.land(); yield* this.wait(0.12); }
    yield* this.wait(0.4);
  }
  *zoom(): Gen {
    this.happy(0.5);
    this.look = () => this.eye();
    this.tg.bodyH = 20; this.tg.pitch = -0.12; this.tg.hUp = -3; // «поиграем?» — припал на передние
    yield* this.wait(0.8);
    this.tg.bodyH = 25; this.tg.pitch = 0; this.tg.hUp = 0;
    const pts: [number, number][] = this.r() < 0.5
      ? [[92, 48], [2, -62], [-70, -84], [-112, -16], [-74, 50], [14, 38]]
      : [[-88, 50], [-112, -30], [-44, -84], [14, -44], [-30, 22], [70, 50], [6, 40]];
    for (const [i, p] of pts.entries()) {
      this.tg.mouth = 0.7;
      yield* this.go(p[0], p[1], 124, 26, false, 4);
      if (i === 0 || i === 3 || i === 4) yield* this.buck();
      if (i === 2) { this.tg.hRoll = 0.4; this.hit('hRoll', 9); }
      else this.tg.hRoll = 0;
    }
    this.look = () => this.eye();
    yield* this.face(1.4, 0.3);
    // запыхался
    this.tg.mouth = 0.6; this.tg.low = 0.3;
    yield* this.wait(1.8, () => { this.tg.sq = Math.sin(this.T * 13) * 0.12; this.tg.mouth = 0.5 + Math.sin(this.T * 13) * 0.2; });
    this.tg.sq = 0;
  }
  /** Телячий взбрык: зад вверх, задние копыта назад. */
  *buck(): Gen {
    const v = this.want.v;
    this.want.v = 60;
    this.jump(92);
    this.tg.pitch = -0.55; this.eyes = 1;
    const k = (s: number) => (b: Bones): V3 => at(b.bc, b.body, [-33, s * 9, 3]);
    this.ov[2] = k(1); this.ov[3] = k(-1);
    yield* this.wait(0.34);
    this.ov = []; this.tg.pitch = 0;
    yield* this.land();
    this.eyes = 0;
    this.want.v = v;
  }
  *tailChase(): Gen {
    // гайку на хвосте тянет к собственным рогам
    const s = this.r() < 0.5 ? 1 : -1;
    this.look = () => this.tail[4];
    this.tg.pup = 1.2;
    this.wag = 0.9;
    yield* this.wait(0.9);
    this.pull = true;
    this.tg.brow = 0.5;
    const t0 = this.T;
    while (this.T - t0 < 4.6) {
      const u = (this.T - t0) / 4.6;
      this.want.yaw = this.yaw + s * 1.5; this.want.v = 30 + 26 * u;
      this.tg.hYaw = s * 0.9; this.tg.hRoll = s * 0.25; this.tg.hUp = -6; this.look = null; this.tg.gx = s;
      this.tg.mouth = 0.4 + 0.4 * (Math.sin(this.T * 9) > 0 ? 1 : 0);
      this.w = s * (2.6 + 2.2 * u);
      yield;
    }
    this.want.v = 0; this.want.yaw = null;
    this.clank(this.tail[4]);
    this.pull = false;
    yield* this.daze(2.6);
  }
  *daze(t: number): Gen {
    this.tg = { ...BASE, mouth: 0.35, smile: -0.3, earL: -0.7, earR: -0.5 };
    this.look = null; this.eyes = 2; this.dizzy = t;
    this.want.yaw = Math.PI / 2 + clamp(wrap(this.yaw - Math.PI / 2), -0.8, 0.8); // развернуть морду к зрителю this.stance = 'sit';
    this.tg.bodyH = 20; this.tg.pitch = 0.5;
    this.hit('sq', 8); this.dust([this.x, this.y, 0], 2, 3);
    yield* this.wait(t, () => { this.tg.hRoll = Math.sin(this.T * 3.1) * 0.35; this.tg.hYaw = Math.cos(this.T * 3.1) * 0.3; this.tg.roll = Math.sin(this.T * 3.1 - 0.5) * 0.09; });
    this.eyes = 0; this.dizzy = 0;
    this.tg = { ...BASE, bodyH: 20, pitch: 0.5, lid: 0.5 };
    yield* this.wait(0.3);
    this.hit('hYaw', 22); this.blink = 0.1;
    yield* this.wait(0.25);
    this.stance = 'stand'; this.tg = { ...BASE };
    yield* this.wait(0.5);
  }
  *shake(): Gen {
    yield* this.face(Math.PI / 2 + clamp(wrap(this.yaw - Math.PI / 2), -0.7, 0.7));
    this.look = null;
    this.tg.gy = 1; this.tg.brow = 0.8; this.tg.smile = -0.6; this.tg.hPitch = -0.15; // тяжело, надоело
    yield* this.wait(0.9);
    this.stance = 'brace'; this.tg.bodyH = 21; this.canCatch = false; this.tg.mag = 0.2;
    let shed = 0;
    yield* this.wait(1.5, (u) => {
      // волна от головы к хвосту, как у мокрого телёнка
      const env = Math.sin(Math.PI * Math.min(1, u * 1.1)), ph = this.T * 27;
      this.c.hRoll = Math.sin(ph) * 0.62 * env; this.c.hYaw = Math.cos(ph) * 0.22 * env;
      this.c.roll = Math.sin(ph - 1.3) * 0.2 * clamp(u * 2.4 - 0.2) * env;
      this.cv.hRoll = this.cv.hYaw = this.cv.roll = 0;
      this.hit('earL', Math.sin(ph) * 5); this.hit('earR', -Math.sin(ph) * 5);
      this.tg.lid = 1;
      if (u > 0.2 + shed * 0.1 && shed < 7) { const n = shed++; this.shed(120, (i) => i.slot === n); }
    });
    this.shed(120);
    this.reset();
    this.happy(0.4);
    this.hit('hUp', 60);
    this.look = () => this.eye();
    yield* this.wait(0.9);
    this.canCatch = true;
  }
  *kettle(): Gen {
    const b = this.bell.p;
    const sd = b[0] > 25 ? -1 : 1;
    this.shed(60);
    this.canCatch = false;
    yield* this.go(b[0] + sd * 88, b[1] + 12, 40);
    yield* this.faceTo(b[0], b[1]);
    this.look = () => [b[0], b[1], 36];
    this.tg.earL = this.tg.earR = 0.5;
    yield* this.wait(0.7);
    this.tg.hPitch = -0.2; this.tg.pup = 1.2;
    yield* this.go(b[0] + sd * 77, b[1] + 9, 16, 4);
    yield* this.faceTo(b[0], b[1]);
    // потянуло! Упирается всеми копытами, но едет
    this.stance = 'brace'; this.look = null;
    this.tg = { ...BASE, bodyH: 18, pitch: 0.08, hPitch: -0.62, hFwd: 8, hUp: -11, hYaw: sd * -0.42, pup: 0.55, brow: -1, mouth: 0.6, smile: -0.6, earL: 0.7, earR: 0.7, mag: 1.6 };
    this.bodyOff = 0;
    const t0 = this.T;
    while (hyp(b[0] - this.x, b[1] - this.y) > 63 && this.T - t0 < 3) {
      this.slide = Math.min(46, 6 + (this.T - t0) * 34);
      if (this.r() < 0.5) this.dust(this.feet[Math.floor(this.r() * 2)].p, 1.1, 1);
      yield;
    }
    this.slide = 0;
    const hp = () => this.b.tips[0];
    this.clank(hp()); this.clank(this.b.tips[1]);
    this.bell.tv += 2.2;
    this.tg.pitch = -0.05;
    yield* this.wait(0.8);
    // три рывка, гиря нехотя ползёт
    const a = Math.atan2(this.y - b[1], this.x - b[0]);
    for (let i = 0; i < 3; i++) {
      this.tg.brow = 1; this.tg.lid = 0.45; this.tg.mouth = 0.25; this.tg.smile = -1; this.tg.pitch = 0.22; this.tg.hFwd = 11; this.tg.bodyH = 18;
      const d = 0.75 + i * 0.25;
      yield* this.wait(d, (u) => {
        this.tg.roll = Math.sin(this.T * 34) * 0.05 * u;
        this.slide = -5 - i * 4 * u;
        this.bell.vx = Math.cos(a) * (5 + i * 4 * u); this.bell.vy = Math.sin(a) * (5 + i * 4 * u);
        this.tg.hFwd = 11;
        if (this.r() < 0.25) this.dust(this.feet[2 + Math.floor(this.r() * 2)].p, 1, 1);
        if (this.r() < 0.1) this.fx.push({ k: 'drop', p: add(this.b.hc, [this.rnd(-12, 12), 5, 16]), v: [this.rnd(-26, 26), 0, 50], t: 0, life: 0.5, s: 1 });
      });
      this.slide = 0; this.tg.roll = 0;
      this.tg.brow = -0.6; this.tg.pitch = 0; this.tg.mouth = 0.6; this.tg.lid = 0.2; this.tg.bodyH = 21;
      yield* this.wait(0.55);
    }
    // чпок!
    this.star(hp(), 16);
    for (let i = 0; i < 14; i++) this.spark(hp(), 130);
    this.bell.tv -= 4;
    this.tg = { ...BASE, mag: 0.1, mouth: 1, pup: 0.5, hPitch: 0.5, pitch: 0.5 };
    this.want.back = true; this.want.v = -120; this.v = -130;
    this.jump(105);
    yield* this.land();
    this.want.v = 0; this.want.back = false;
    yield* this.daze(2.2);
    // сердится на гирю
    this.look = () => [b[0], b[1], 25];
    yield* this.faceTo(b[0], b[1]);
    this.tg.brow = 1.1; this.tg.lid = 0.3; this.tg.smile = -0.9;
    for (let i = 0; i < 3; i++) yield* this.paw(0);
    this.hit('hPitch', 6);
    yield* this.wait(0.4);
    this.canCatch = true;
  }
  /** Роет копытом. */
  *paw(i: number): Gen {
    const s = i ? -1 : 1;
    let u = 0;
    this.ov[i] = () => this.local(18 - 17 * u, s * 9, 7 * (1 - u));
    yield* this.wait(0.16, () => { u = 0; });
    yield* this.wait(0.2, (k) => { u = k; });
    this.dust(this.local(2, s * 9), 1.4, 2);
    this.ov = [];
  }
  *hello(): Gen {
    yield* this.go(this.rnd(-50, 50), 76, 44);
    this.look = () => this.eye();
    yield* this.face(Math.PI / 2 + this.rnd(-0.25, 0.25));
    this.stance = 'sit'; this.tg.bodyH = 20; this.tg.pitch = 0.42; this.hit('sq', 5);
    yield* this.wait(0.8);
    const s = this.r() < 0.5 ? 1 : -1;
    this.tg.hRoll = 0.38 * s; this.tg.pup = 1.3; this.tg.earL = 0.4; yield* this.wait(1.1);
    this.tg.hRoll = -0.38 * s; this.tg.earR = 0.5; yield* this.wait(1);
    // принюхивается к стеклу
    this.tg.hRoll = 0; this.tg.hFwd = 9; this.tg.hUp = 3;
    yield* this.wait(1.2, () => { this.tg.hPitch = 0.1 + Math.sin(this.T * 20) * 0.06; this.tg.mouth = 0; });
    this.tg.hFwd = 0; this.tg.hPitch = 0; this.eyes = 1; this.happy(); this.tg.mouth = 1;
    yield* this.wait(1.4, () => { this.tg.sq = Math.sin(this.T * 17) * 0.1; });
    this.eyes = 0;
  }
  *scratch(): Gen {
    this.stance = 'sit'; this.tg.bodyH = 19; this.tg.pitch = 0.4; this.look = null;
    this.want.yaw = Math.PI / 2 + clamp(wrap(this.yaw - Math.PI / 2), -0.9, 0.9);
    yield* this.wait(0.9);
    const s = this.r() < 0.5 ? 1 : -1, i = s > 0 ? 2 : 3;
    this.tg.hRoll = s * 0.55; this.tg.hYaw = s * 0.35; this.tg.hUp = -6; this.tg.roll = -s * 0.12;
    this.eyes = 1; this.tg.smile = 0.8;
    this.ov[i] = (b) => add(at(b.hc, b.head, [-6, s * 23, 0]), [0, 0, Math.sin(this.T * 34) * 4 - 6]);
    yield* this.wait(2.3, () => { this.hit(s > 0 ? 'earL' : 'earR', Math.sin(this.T * 34) * 1.6); });
    this.ov = []; this.eyes = 0; this.tg = { ...BASE, bodyH: 19, pitch: 0.4 };
    yield* this.wait(0.5);
  }
  *sniff(): Gen {
    yield* this.go(...this.spot(-100, 60, -40, 60), 32);
    this.look = null;
    yield* this.face(Math.PI / 2 + (this.r() < 0.5 ? 1 : -1) * this.rnd(0.35, 0.9));
    this.tg.hPitch = -0.55; this.tg.hUp = -15; this.tg.hFwd = 6; this.tg.pitch = -0.08; this.tg.gy = -0.8;
    yield* this.wait(1.6, () => { this.tg.hFwd = 6 + Math.sin(this.T * 16) * 1.3; });
    // опилки в носу
    this.tg = { ...BASE, hPitch: 0.4, lid: 0.7, mouth: 0.6, smile: -0.4, brow: -0.8, earL: 0.5, earR: 0.5 };
    yield* this.wait(0.85, (u) => { this.tg.hPitch = 0.25 + u * 0.35; this.tg.hUp = u * 5; });
    // апчхи — поле мигает, железки слетают
    this.tg = { ...BASE, hPitch: -0.6, lid: 1, mouth: 1, hUp: -8, mag: 0 };
    this.hit('hPitch', -16); this.hit('sq', 9);
    const n = this.b.nose;
    this.kick = { p: [n[0], n[1], 0], r: 0, k: 1, v: 210 };
    for (let i = 0; i < 12; i++) this.spark(n, 80);
    this.canCatch = false;
    this.shed(130);
    this.want.back = true; this.v = -46;
    yield* this.wait(0.45);
    this.want.back = false;
    this.tg = { ...BASE, pup: 0.7, mouth: 0.2 };
    this.look = () => this.eye();
    yield* this.wait(1.1);
    this.tg.pup = 1; this.tg.smile = 0.9; this.tg.low = 0.35; this.tg.hRoll = 0.2;
    yield* this.wait(0.8);
    this.canCatch = true;
  }
  *sleep(): Gen {
    yield* this.go(...this.spot(-90, 20, 0, 60), 24);
    yield* this.face(this.r() < 0.5 ? this.rnd(0.35, 0.7) : this.rnd(2.45, 2.8));
    // зевок
    this.look = null; this.tg.hPitch = 0.35; this.tg.mouth = 1.1; this.tg.smile = -0.2; this.tg.lid = 0.8; this.tg.earL = this.tg.earR = -0.5;
    yield* this.wait(1.3);
    this.tg = { ...BASE, lid: 0.6 };
    this.stance = 'lie'; this.tg.bodyH = 14; this.tg.hUp = -4;
    yield* this.wait(1);
    const s = this.r() < 0.5 ? 1 : -1;
    this.wag = 0.05;
    this.tg = { ...BASE, bodyH: 13.5, hUp: -10, hFwd: 5, hYaw: s * 0.3, hRoll: s * 0.22, lid: 1, earL: 0.05, earR: 0.05, smile: 0.7 };
    const t0 = this.T; let z = 0;
    yield* this.wait(9, () => {
      const b = Math.sin((this.T - t0) * 2.1);
      this.tg.sq = -b * 0.09; this.tg.hUp = -10 + b * 1.2; this.blink = 1;
      this.tg.mag = 0.75 + b * 0.5; // поле дышит вместе с ним
      if (this.T - t0 > z * 1.5 + 0.8) { z++; this.fx.push({ k: 'z', p: add(this.b.hc, [8, 0, 26]), v: [7, 0, 13], t: 0, life: 1.7, s: z % 2 ? 2 : 1 }); }
    });
    // будят: железка по макушке
    const h = at(this.b.hc, this.b.head, [2, 0, 20]);
    this.canCatch = false; this.bonk = true; this.bonked = false;
    if (this.items.length < 12) this.spawn([h[0], h[1], 215]);
    else { const it = this.items.find((i) => i.st === 'free')!; if (it) { it.p = [h[0], h[1], 230]; it.v = [0, 0, 0]; it.w = [3, 4, 5]; it.rest = 0; it.t = 0; } }
    yield* this.wait(1.25, () => {}); 
    this.bonk = false;
    this.reset();
    this.tg.pup = 0.5; this.tg.mouth = 0.8; this.tg.smile = -0.5; this.tg.earL = this.tg.earR = 0.8;
    this.jump(80); yield* this.land();
    this.look = () => [this.x, this.y - 30, 170];
    yield* this.wait(0.8);
    this.sleepy = 0;
    this.canCatch = true;
  }
  /** Большой номер: поле встаёт дугами, всё железо летит хороводом, сам отрывается от земли. */
  *bigStorm(): Gen {
    this.lastStorm = this.T;
    yield* this.go(this.rnd(-26, 10), 8, 40);
    this.look = () => this.eye();
    yield* this.face(Math.PI / 2 - 0.35);
    this.look = null;
    this.stance = 'brace'; this.tg = { ...BASE, bodyH: 19, hPitch: -0.4, hUp: -6, brow: 1, lid: 0.35, smile: -0.7, earL: -0.6, earR: -0.6, mag: 1.4 };
    yield* this.paw(0); this.stance = 'brace'; yield* this.paw(1);
    this.canCatch = false;
    this.stormT = 1; this.tg.charge = 1;
    yield* this.wait(1.2, (u) => { this.tg.roll = Math.sin(this.T * 40) * 0.04 * u; if (this.r() < u) this.spark(this.b.tips[this.r() < 0.5 ? 0 : 1], 70); });
    this.tg.roll = 0;
    while (this.items.length < 9) this.spawn([this.rnd(-150, 150), this.rnd(-110, 60), 4], true);
    for (const it of this.items) { it.st = 'orb'; it.slot = -1; it.t = -0.3 * this.r(); it.rest = 0; }
    // отрывается
    this.tg = { ...BASE, brow: -0.7, pup: 0.6, mouth: 0.5, smile: -0.2, earL: 0.7, earR: 0.7, charge: 1, mag: 1.6 };
    this.air = true; this.stance = 'stand';
    const t0 = this.T;
    yield* this.wait(6.4, (u) => {
      const h = 36 * ease(clamp(u * 3)) + Math.sin((this.T - t0) * 2) * 3;
      this.vz = G / 48 + (h - this.z) * 4; // держит поле, а не земля
      this.orbT += (1 / 24) * (0.18 + u * 0.55);
      this.yaw += (1 / 24) * Math.sin(Math.PI * clamp(u * 1.1 - 0.1)) * 1.9;
      this.tg.roll = Math.sin(this.T * 2.3) * 0.12; this.tg.pitch = 0.1 + Math.sin(this.T * 1.7) * 0.1;
      if (u > 0.22) { this.tg.brow = 0; this.tg.pup = 1.3; this.tg.smile = 1; this.tg.mouth = 0.9; this.tg.low = 0.2; this.wag = 1; }
      if (this.r() < 0.35) this.spark(this.b.tips[this.r() < 0.5 ? 0 : 1], 60);
    });
    // щёлк: полюса поменялись — всё прочь
    this.tg.mouth = 1; this.tg.pup = 0.5;
    const o = this.b.horn;
    this.star(o, 34);
    for (let i = 0; i < 26; i++) this.spark(o, 190);
    this.kick = { p: [this.x, this.y, 0], r: 0, k: 1.5, v: 230 };
    for (const it of this.items) {
      const d = norm(sub(it.p, [o[0], o[1], o[2] - 20]));
      it.st = 'free'; it.t = -6; it.rest = 0;
      it.v = [d[0] * this.rnd(90, 170), d[1] * this.rnd(70, 130), this.rnd(110, 210)];
      it.w = [this.rnd(-12, 12), this.rnd(-12, 12), this.rnd(-12, 12)];
    }
    this.stormT = 0; this.tg.charge = 0; this.tg.mag = 0; this.tg.roll = 0; this.tg.pitch = 0;
    this.vz = 40;
    yield* this.land();
    this.stance = 'brace'; this.tg = { ...BASE, bodyH: 19, pup: 0.6, mag: 0, mouth: 0.4, smile: 0 };
    yield* this.wait(0.7);
    this.stance = 'stand'; this.tg = { ...BASE, mag: 0 };
    this.look = () => this.eye();
    yield* this.face(Math.PI / 2, 0.4);
    // гордится — и тут последняя гайка
    this.happy(); this.eyes = 1; this.tg.hPitch = 0.3; this.tg.mouth = 0.5; this.tg.hUp = 3;
    yield* this.wait(1.1);
    this.bonk = true; this.bonked = false;
    const t1 = this.T;
    const it = this.items.find((i) => i.st === 'free')!;
    this.look = null;
    const h = at(this.b.hc, this.b.head, [2, 0, 20]);
    it.p = [h[0], h[1], 240]; it.v = [0, 0, 0]; it.rest = 0; it.t = -6; it.w = [2, 5, 3];
    while (!this.bonked && this.T - t1 < 1.8) yield;
    this.bonk = false;
    yield* this.daze(2.4);
    this.canCatch = true;
  }

  // ——— Выбор ———
  pick(): void {
    this.reset();
    this.canCatch = true;
    this.pull = false;
    this.sleepy += 0.09;
    const n = this.stuck().length, free = this.near();
    const since = (k: string) => { const i = this.last.lastIndexOf(k); return i < 0 ? 9 : this.last.length - i; };
    const opts: [string, number, () => Gen][] = [
      ['гуляет', 1, () => this.stroll()],
      ['железка', free && n < 6 ? 2.4 : 0, () => this.fetch()],
      ['носится', 1.1, () => this.zoom()],
      ['за хвостом', 0.9, () => this.tailChase()],
      ['отряхнулся', n >= 5 ? 6 : n >= 3 ? 0.7 : 0, () => this.shake()],
      ['гиря', 0.9, () => this.kettle()],
      ['привет', 1, () => this.hello()],
      ['чешется', 0.6, () => this.scratch()],
      ['апчхи', 0.8, () => this.sniff()],
      ['спит', this.sleepy > 0.9 ? 2.5 : 0, () => this.sleep()],
      ['буря', this.T - this.lastStorm > 75 ? 5 : 0, () => this.bigStorm()],
    ];
    let sum = 0;
    const ws = opts.map(([k, w]) => { const s = since(k); const x = s <= (k === 'железка' ? 1 : 3) ? 0 : w * Math.min(2, s / 4); sum += x; return x; });
    let q = this.r() * sum, i = 0;
    for (; i < ws.length - 1; i++) { q -= ws[i]; if (q < 0) break; }
    if (!sum) i = 0;
    this.start(opts[i][0], opts[i][2]());
    // железок мало — кран роняет новую
    if (this.items.length < 9 && this.r() < 0.6) this.spawn([this.rnd(-120, 100), this.rnd(-90, 70), 230]);
    void CRX;
  }
  start(name: string, g: Gen): void {
    this.act = { name, g };
    this.last.push(name);
    if (this.last.length > 30) this.last.shift();
    this.log.push(`${this.T.toFixed(1)} ${name}`);
  }
}
export type { M3 };
