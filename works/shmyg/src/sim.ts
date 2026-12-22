// Жизнь Шмыга. Он хочет, чтобы долина уснула. Мешает один барашек с колокольчиком: он не спит никогда.
import type { Px } from '../engine/draw';
import type { Body, Life } from '../engine/frame';
import { add, at, basis, CAM, clamp, cone, cross, dot, H, hex, hyp, inv, len, mix, mixV, norm, project, ray, rng, sub, W, type M3, type Prim, type RGB, type V3 } from '../engine/all';
import { Rope, Springs } from '../engine/move';
import { press, putElbow, putHand } from '../engine/solid';
import { fencePrims, lamb, lambPrims, lampPrims, umbPrims, umbQuads, umbSkin, whalePrims, type Lamb, type Umb, type Whale } from './cast';
import { ARM, bones, heroPrims, INK, onHead, pole, starry, whiskers, type Bones, type Pose } from './hero';
import { Hopper } from './hop';
import { Cloth, sheet, type Mesh, type Skin } from './mesh';
import type { Thread, View } from './stage';
import { bay, CREAM, h2, INKW, LUNA, MOON, quilt, ROUND, SKY, SLEEP, star, TAU, UP, type MoonFace } from './world';

const DEF = {
  x: [0, 7, 0.8], y: [0, 7, 0.8], z: [23, 13, 0.6], yaw: [0.12, 8, 0.8], pi: [0.16, 8, 0.7], ro: [0, 8, 0.7], bend: [0.04, 10, 0.6], lean: [0, 9, 0.6], tw: [0, 9, 0.7],
  hy: [0, 10, 0.75], hp: [-0.08, 11, 0.65], hr: [0.07, 10, 0.6], hz: [0, 12, 0.6], gx: [0, 24, 0.9], gy: [0, 24, 0.9], lidL: [0.36, 20, 0.95], lidR: [0.36, 20, 0.95], pup: [0.35, 12, 0.7],
  happy: [0, 26, 0.95], brA: [0, 14, 0.8], mouth: [0, 18, 0.7], smile: [1, 12, 0.8], puff: [0, 14, 0.6], earL: [0, 15, 0.45], earR: [0, 15, 0.45], earF: [0, 13, 0.5], fluff: [0, 13, 0.5],
  af: [12, 12, 0.75], as: [10, 12, 0.75], au: [7, 12, 0.75], bf: [13, 12, 0.75], bs: [-17, 12, 0.75], bu: [10, 12, 0.75], ca: [0.5, 16, 0.8], cb: [1, 16, 0.8],
  tq: [-0.45, 6, 0.6], ts: [0, 5, 0.8], open: [0, 15, 0.62], grip: [15, 9, 0.9], heel: [0, 16, 0.8],
} as const;
type Key = keyof typeof DEF;
const LD = { yaw: [0, 9, 0.75], pitch: [0, 9, 0.7], roll: [0, 9, 0.8], hy: [0, 11, 0.7], hp: [0, 11, 0.7], eye: [1, 22, 0.9], gx: [0, 20, 0.9], sq: [0, 13, 0.5], mouth: [0, 18, 0.7], s: [1, 13, 0.5] } as const;
type LKey = keyof typeof LD;
const ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const on = (a: number, b: number, t: number) => t >= a && t < b;
const NU = 13, NV = 8, LEN = 30, HOME: V3 = [-5, 4, 0], LH: V3 = [66, 24, 0], FENCE: V3 = [40, -62, 0], LAMP: V3 = [92, -64, 0], CARRY: V3 = [0.4, 0.06, 0.92];
const collar = (i: number): [number, number] => { const a = 1.4 + (i / (NU - 1)) * (TAU - 2.8); return [Math.cos(a) * 10 - 0.4, Math.sin(a) * 11.6]; };
/** Точка мира под точкой экрана на расстоянии d от глаза. */
const onScreen = (x: number, y: number, d: number): V3 => add(CAM, ray(x, y), d);

export const ACTS: Record<string, number> = { песок: 17, бу: 16.4, луна: 20, счёт: 21, кит: 38, зонт: 10.6, зевок: 9 };
interface Bit { p: V3; v: V3; t: number; life: number; k: 'песок' | 'звезда' | 'пух' | 'пыль'; s: number; g: number }
interface Sheep { L: Lamb; j: Hopper; q: Springs<LKey>; x: V3 | null }

export class Shmyg implements Life, View {
  T = 0; now = 'ждёт'; log: string[] = []; shade: RGB = [1, 1, 1]; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0];
  drop = 0; hill = true; face: MoonFace = { ...SLEEP }; moonAt: [number, number] = [0, 0];
  private n = 0; private s = new Springs<Key>(DEF as never); private rnd: () => number; private P!: Pose; private B!: Bones; private j = new Hopper([...HOME]); private air = 0; private seat = 0;
  private tail: Rope; private cape: Cloth; private wind: V3 = [0, 0, 0]; private hd: [V3, V3] = [[0, 1, 0], [0, 1, 0]]; private hdTo: [V3 | null, V3 | null] = [null, null]; private ea = [0, 0]; private push: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  private ud: V3 = norm(CARRY); private uTo: V3 = CARRY; private uq = 11; private uFree: { o: V3; d: V3; k: number; grip: number; size?: number; cut?: number } | null = null; private U!: Umb; private spin = 0; private spinV = 0; private uh = 1;
  private blink = -1; private blinkAt = 40; private act = ''; private at0 = 0; private bag: string[] = []; private next = ''; private little = ''; private little0 = 0;
  private bits: Bit[] = []; private gone = false; private flock: Sheep[] = []; private lids2 = 0; private wave = -99; private whale: Whale | null = null; private whTo: V3 = [0, 0, 0]; private eyes = 0; private prints: { p: V3; t: number; a: number }[] = [];
  private zz: { p: V3; t: number; s: number }[] = []; private num = 0; private numT = 0; private gift: V3 | null = null; private pinch = 0; private bell = 0; private vel: V3 = [0, 0, 0]; private was: V3 = [0, 0, 0]; private lampOn = 1;
  constructor(seed: number) {
    this.rnd = rng(seed); this.tail = new Rope([HOME[0], -6, 24], 15, 5, 0.86);
    this.flock = [0, 1, 2, 3].map((i) => this.sheep(i, i ? [170, -20, 0] : LH)); this.flock[0].L.bell = true;
    this.P = this.pose(); this.B = bones(this.P); this.U = this.umb();
    this.cape = new Cloth(NU, NV, (i, j) => { const a = (i / (NU - 1) - 0.5) * 2, r = 24 + (j / (NV - 1)) * LEN; return [Math.sin(a) * r, Math.cos(a) * r]; }, (i, j) => { const c = collar(i), p = at(this.B.cc, this.B.chest, [c[0] * (1 + j * 0.09), c[1] * (1 + j * 0.09), 4]); return [p[0], p[1], Math.max(2, p[2] - j * 3.4)]; });
    for (let i = 0; i < 100; i++) this.body(1 / 24);
  }
  private sheep(i: number, g: V3): Sheep { const j = new Hopper([...g], 4), q = new Springs<LKey>(LD as never); return { L: lamb(i, [...g]), j, q, x: null }; }
  private hip(): M3 { return basis(Math.PI / 2 + this.s.now.yaw, this.s.now.pi, this.s.now.ro); }
  private set(k: Key, v: number): void { this.s.now[k] = v; this.s.to[k] = v; this.s.v[k] = 0; }
  private get g(): V3 { return this.j.g; }
  private pose(): Pose {
    const q = this.s.now, br = Math.sin((this.T / ROUND) * TAU), g = this.g, o: V3 = [g[0] + q.x, g[1] + q.y, g[2] + q.z + this.j.off + br * 0.6 - this.seat * 12], b = this.blink < 0 ? 0 : Math.sin(clamp(this.blink) * Math.PI) * 1.25, m = this.hip(), u = this.j.u, fl = u >= 0 ? Math.sin(u * Math.PI) : 0;
    const foot = (i: number): V3 => { const s = i ? -1 : 1, flat = basis(Math.PI / 2 + q.yaw * 0.6), st = at(g, flat, [5, s * 8.4, 0]), lag = u >= 0 ? -Math.sin(u * TAU) * 7 * Math.sign(this.j.dirX || 1) : 0; let p: V3 = [st[0] + lag, st[1], st[2] + fl * 4]; if (u >= 0 && u < 0.12) p = mixV([this.j.a[0] + st[0] - g[0], st[1], this.j.a[2]], p, u / 0.12); if (this.air > 0) { const sw = Math.sin(this.T * 3.1 + i * 1.9) * 2.6; p = mixV(p, at(o, m, [3 + sw - this.vel[2] * 0.03, s * 7.6, -22 + Math.abs(sw) * 0.5]), this.air); p = add(p, [clamp(-this.vel[0] * 0.08, -7, 7) * this.air, 0, 0]); } if (this.seat > 0) p = mixV(p, at(o, basis(Math.PI / 2 + q.yaw * 0.6), [18, s * 9, -5 + Math.sin(this.T * 2.6 + i * 2) * 1.2]), this.seat); return p; };
    const hl = clamp(q.heel + fl * 1.1 + this.air * 0.9, 0, 1.2);
    return { o, yaw: Math.PI / 2 + q.yaw, pi: q.pi + fl * 0.16, ro: q.ro, bend: q.bend + br * 0.012, lean: q.lean, tw: q.tw, hy: q.hy, hp: q.hp - br * 0.015 - fl * 0.1, hr: q.hr, hz: q.hz, feet: [foot(0), foot(1)], heel: [hl, hl], toe: [0.24, -0.24], lidL: clamp(Math.max(q.lidL, b)), lidR: clamp(Math.max(q.lidR, b)), gx: clamp(q.gx, -1, 1), gy: clamp(q.gy, -1, 1), pup: clamp(q.pup), happy: q.happy, brow: 0, brA: q.brA, mouth: clamp(q.mouth), smile: q.smile, puff: Math.max(0, q.puff), earL: q.earL, earR: q.earR, earF: q.earF, fluff: Math.max(0, q.fluff), hands: [this.hand(0, o), this.hand(1, o)], hd: this.hd, curl: [clamp(q.ca), clamp(q.cb)], elb: null, tail: this.tail.p, star: this.wave > this.B?.hc[2] ? 1 : 0 };
  }
  private hand(i: number, o: V3): V3 { const q = this.s.now; return at(o, this.hip(), i ? [q.bf, q.bs, q.bu] : [q.af, q.as, q.au]); }

  // ——— тело ———
  private body(dt: number): void {
    const was = [...this.g] as V3; this.j.step(dt); this.s.step(dt); const v = sub(this.g, this.was); this.vel = mixV(this.vel, [v[0] / dt, v[1] / dt, v[2] / dt], 0.3); this.was = [...this.g]; void was;
    const q = this.s.now, sw = clamp(this.vel[2] * 0.004, -0.4, 0.5); this.s.now.earF += (clamp(Math.max(0, this.vel[2]) * 0.0016, 0, 0.12)); void sw;
    if (this.j.off0) this.dust([this.g[0], this.g[1] - 2, this.g[2]], 3, 7); if (this.j.land) { this.dust(this.g, 5, 10); this.s.hit('earF', 2.4); this.s.hit('hp', 1.2); this.s.hit('tq', 2); }
    this.P = this.pose(); this.B = bones(this.P); const root = at(this.P.o, this.hip(), [-9, 3, -2]);
    if (this.act === 'песок' && this.g[2] > 0.5 && !this.leap && len(v) < 40) this.tail.shift([v[0] * 0.85, v[1] * 0.85, v[2] * 0.85]); this.tail.step(dt, root, (i) => { const goal = this.tailAt(root, i), d = sub(goal, this.tail.p[i]); return [d[0] * 100, d[1] * 100, d[2] * 100 + 300]; }); const fl = this.air > 0.3 || this.drop > 1 ? -99 : 4; for (const p of this.tail.p) if (p[2] < fl) p[2] = fl; this.P.tail = this.tail.p;
    this.big += (this.bigTo - this.big) * 0.2; this.tm += (this.tmTo - this.tm) * 0.08; this.arms(); this.spin += this.spinV * dt; this.U = this.umb(); this.cloth(dt); this.flock.forEach((s) => this.wool(s, dt)); this.bell *= 0.93;
  }
  private tailAt(root: V3, i: number): V3 { const q = this.s.now, T = this.T; let p: V3 = [0, 0, 0]; for (let j = 1; j <= i; j++) { const k = j / 14, a = -0.5 + k * (2.5 + q.tq) + Math.sin(k * 6) * 0.5 + Math.sin(T / ROUND * TAU - k * 2.6) * 0.2 * k + q.ts * Math.sin(T * 8 - k * 3) * 0.5 * k; p = add(p, [5 * this.tm * Math.cos(a), -1.8 * (1 - k), 5 * Math.sin(a)]); } p = add(root, p); return this.drop > 1 || this.air > 0.3 ? p : [p[0], p[1], Math.max(p[2], 4)]; }
  private arms(): void {
    const P = this.P, B = this.B, all = heroPrims(P, B), hard = all.filter((p) => ['голова', 'тело', 'мешочек', 'ногаЛ', 'ногаП'].includes(p.g!)), head = hard.filter((p) => p.g![0] !== 'н'), E: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
    for (const i of [0, 1]) {
      const h = P.hands[i]; let q = putHand(h, B.sh[i], ARM * 2 - 0.4, 4.6, hard), e = { a: this.ea[i], e: q };
      for (let n = 0; n < 5; n++) { e = putElbow(B.sh[i], q, ARM, 4.6, pole(B, i), this.ea[i], head); let best = 0, dv: V3 = [0, 0, 0]; for (const t of [0.2, 0.45, 0.7, 0.92]) for (const o of head) { const v = mixV(e.e, q, t), z = press(o, v, 3.9); if (z && z.d > best) { best = z.d; dv = [z.n[0] * z.d, z.n[1] * z.d, z.n[2] * z.d]; } } if (best < 0.4) break; q = putHand(add(q, dv, 1.15), B.sh[i], ARM * 2 - 0.4, 4.6, hard); }
      this.push[i] = mixV(this.push[i], sub(q, h), 0.42); P.hands[i] = add(h, this.push[i]); e = putElbow(B.sh[i], P.hands[i], ARM, 4.6, pole(B, i), this.ea[i], head); this.ea[i] = e.a; E[i] = e.e; const d = norm(sub(P.hands[i], e.e)); this.hd[i] = norm(mixV(this.hd[i], this.hdTo[i] ?? d, 0.4));
    }
    P.elb = E; P.hd = this.hd; this.hard = all.filter((p) => ['голова', 'тело', 'ухоЛ', 'ухоП'].includes(p.g!));
  }
  private hard: Prim[] = []; private big = 1; private bigTo = 1; private tm = -1; private tmTo = -1;
  /** Зонт: в лапе (не сквозь голову и уши) или сам по себе. */
  private umb(): Umb {
    const q = this.s.now, i = this.uh, h = add(this.P.hands[i], this.hd[i], 2.6); let d = norm(mixV(this.ud, norm(this.uTo), 1 - Math.exp(-this.uq / 24)));
    for (let n = 0; n < 8 && this.bigTo === 1 && !(this.uFree && this.uFree.k >= 1); n++) { let best = 0, dv: V3 = [0, 0, 0], a0 = 1; for (let s = 4 - q.grip; s < 50 - q.grip; s += 4) if (Math.abs(s) > 5) for (const p of this.hard) { const z = press(p, add(h, d, s), 2.8 + (q.open < 0.4 ? 1.4 : 0)); if (z && z.d > best) { best = z.d; a0 = Math.max(9, Math.abs(s)); dv = s > 0 ? z.n : [-z.n[0], -z.n[1], -z.n[2]]; } } if (best < 0.3) break; d = norm(add(d, dv, best / a0 * 1.1)); }
    this.ud = d; const F = this.uFree, held: Umb = { o: h, d, open: clamp(q.open, 0, 1.6), spin: this.spin, grip: this.air > 0.2 || this.uFree ? q.grip : Math.min(q.grip, 6.5, Math.max(3.5, this.P.o[2] - this.g[2] - 10)) }; held.k = this.big; held.l = Math.max(0, (this.big - 1) / 0.3) * 15; if (!F) return held; return { o: mixV(h, F.o, F.k), d: norm(mixV(d, F.d, F.k)), open: held.open, spin: this.spin, grip: mix(q.grip, F.grip, F.k), k: mix(this.big, F.size ?? 1, F.k), cut: (F.cut ?? 0) * F.k };
  }
  private cloth(dt: number): void {
    const { P, B } = this, caps: [V3, V3, number][] = [[add(P.o, B.hip.u, -2), at(B.cc, B.chest, [0, 0, 1]), 12.6], [B.hs[0], P.feet[0], 6], [B.hs[1], P.feet[1], 6], ...[0, 1].flatMap((i): [V3, V3, number][] => [[B.sh[i], P.elb![i], 5], [P.elb![i], P.hands[i], 4.4]])], fl = this.air > 0.3 || this.drop > 1 ? -200 : this.g[2] > 3 && this.seat > 0 ? -200 : 1.2;
    this.cape.step(dt, (k) => { if (k >= NU) return null; const c = collar(k); return at(B.cc, B.chest, [c[0], c[1], 4]); }, (k) => [Math.sin(this.T / ROUND * TAU + (k % NU) * 0.4) * 7 + this.wind[0], -34 + this.wind[1], this.wind[2]], (p, k) => { let v = p; for (const [a, b, r] of caps) { if (k < NU * 3 && r < 6) continue; const d = sub(b, a), t = clamp(dot(sub(v, a), d) / (dot(d, d) || 1)), n = sub(v, add(a, d, t)), l = len(n); if (l < r) v = add(v, n, (r - l) / (l || 1)); } return v[2] < fl ? [v[0], v[1], fl] : v; }, 300, 0.9);
  }
  private wool(s: Sheep, dt: number): void { s.j.step(dt); s.q.step(dt); const q = s.q.now, L = s.L, moving = s.j.busy; if (s.j.land && s.j.g[2] < 1) { this.dust(s.j.g, 3, 7); if (s.L.bell) this.bell = 1; } L.p = s.x ?? s.j.g; L.yaw = Math.PI / 2 + q.yaw; L.pitch = q.pitch + (s.j.u >= 0 ? -(0.5 - s.j.u) * 0.7 : 0); L.roll = q.roll; L.hy = q.hy; L.hp = q.hp + (this.bell > 0.05 && L.bell ? Math.sin(this.T * 26) * this.bell * 0.12 : 0); L.eye = q.eye; L.gx = clamp(q.gx, -1, 1); L.sq = clamp(q.sq - s.j.off * 0.12, -0.6, 1.4); L.mouth = clamp(q.mouth); L.s = q.s; L.run += ((moving ? 1 : 0) - L.run) * 0.3; L.legs += dt * 16 * L.run; }

  // ——— помощники номеров ———
  private look(p: V3 | null, w = 1, head = 0.6): void { const g = this.s.to; p ??= [CAM[0], CAM[1], CAM[2] - 10]; const q = inv(this.hip(), sub(p, this.B.hc)), yaw = clamp(Math.atan2(q[1], Math.max(q[0], 10)), -1.25, 1.25), pt = clamp(Math.atan2(q[2], hyp(q[0], q[1])), -0.8, 0.8); g.hy = clamp(yaw * head, -0.62, 0.62) * w; g.hp = pt * 0.7 * w; g.gx = clamp((yaw - g.hy) * 1.8, -1, 1); g.gy = clamp((pt - g.hp) * 2.4, -1, 1); }
  private lids(v: number): void { this.s.to.lidL = this.s.to.lidR = v; }
  private ears(a: number, f = 0): void { this.s.to.earL = this.s.to.earR = a; this.s.to.earF = f; }
  private reach(i: number, p: V3, curl = 0.3, dir?: V3): void { const q = this.s.now, sh = this.B.sh[i], d = sub(p, sh), l = len(d), g = this.s.to, o = this.P.o, v = inv(this.hip(), sub(l > 23.6 ? add(sh, d, 23.6 / l) : p, o)); void q; if (i) { g.bf = v[0]; g.bs = v[1]; g.bu = v[2]; g.cb = curl; } else { g.af = v[0]; g.as = v[1]; g.au = v[2]; g.ca = curl; } if (dir) this.hdTo[i] = norm(dir); }
  /** Точка у морды: вперёд, вбок (плюс — левее для зрителя), вверх. */
  private near(f: number, s: number, u: number): V3 { return onHead(this.B, [f, s, u]); }
  private see(k: number, p: V3 | null, w = 1): void { const s = this.flock[k], g = s.q.to; p ??= [CAM[0], CAM[1], CAM[2] - 30]; const c = add(s.L.p, [0, 0, 18]), q = inv(basis(Math.PI / 2 + s.q.now.yaw), sub(p, c)), y = clamp(Math.atan2(q[1], Math.max(q[0], 6)), -1.4, 1.4), v = clamp(Math.atan2(q[2], hyp(q[0], q[1])), -0.8, 0.9); g.hy = clamp(y * 0.8, -0.9, 0.9) * w; g.hp = v * 0.8 * w; g.gx = clamp((y - g.hy) * 2, -1, 1); }
  private grains(p: V3, v: V3, n: number, sp = 12, life = 0.9, g = 26): void { for (let i = 0; i < n; i++) this.bits.push({ p: [...p], v: [v[0] + (this.rnd() - 0.5) * sp, v[1] + (this.rnd() - 0.5) * sp, v[2] + (this.rnd() - 0.5) * sp], t: 0, life: life * (0.6 + this.rnd() * 0.7), k: 'песок', s: this.rnd(), g }); }
  private stars(p: V3, n: number, v = 40, life = 0.8, g = 50): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, u = this.rnd() * 2 - 1, c = Math.sqrt(1 - u * u); this.bits.push({ p: [...p], v: [Math.cos(a) * c * v, Math.sin(a) * c * v * 0.6, u * v], t: 0, life: life * (0.6 + this.rnd() * 0.7), k: 'звезда', s: this.rnd(), g }); } }
  private fluff(p: V3, n: number): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.bits.push({ p: [...p], v: [Math.cos(a) * 34, Math.sin(a) * 16, 12 + this.rnd() * 30], t: 0, life: 0.9 + this.rnd() * 0.9, k: 'пух', s: this.rnd(), g: 26 }); } }
  private dust(p: V3, n: number, r = 10): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.bits.push({ p: [p[0] + Math.cos(a) * r * 0.5, p[1] + Math.sin(a) * r * 0.5, p[2] + 2], v: [Math.cos(a) * r * 2.4, Math.sin(a) * r * 1.6, 6 + this.rnd() * 12], t: 0, life: 0.4 + this.rnd() * 0.4, k: 'пыль', s: this.rnd(), g: 10 }); } }
  private snore(p: V3, s = 1): void { this.zz.push({ p: [...p], t: 0, s }); }

  // ——— жизнь ———
  tick(): void {
    this.n++; this.T = this.n / 24; this.leap = false; this.home = false; this.shift = [0, 0];
    if (this.blink >= 0) { this.blink += 1 / 7; if (this.blink >= 1) this.blink = -1; } else if (--this.blinkAt < 0) { this.blink = 0; this.blinkAt = 60 + this.rnd() * 90; }
    if (!this.act) { this.base(); this.small(); if (this.n % (ROUND * 24) === 0) { if (this.calm()) this.home = true; this.choose(); } } else { const t = this.T - this.at0; this.base(); this.play(t); if (t >= ACTS[this.act]) this.stop(); }
    this.body(1 / 24);
    for (const b of this.bits) { b.t += 1 / 24; b.p = add(b.p, b.v, 1 / 24); b.v[2] -= b.g / 24; const dr = b.k === 'пух' ? 0.9 : b.k === 'песок' ? 0.95 : 0.93; b.v = [b.v[0] * dr, b.v[1] * dr, b.v[2] * dr]; if (b.p[2] < 1 && this.drop < 1) { b.p[2] = 1; b.v = [b.v[0] * 0.7, b.v[1] * 0.7, 0]; } } this.bits = this.bits.filter((b) => b.t < b.life);
    for (const z of this.zz) z.t += 1 / 24; this.zz = this.zz.filter((z) => z.t < 2.4); for (const p of this.prints) p.t += 1 / 24; this.prints = this.prints.filter((p) => p.t < 3.4);
  }
  private calm(): boolean { const g = this.g; return !this.bits.length && !this.zz.length && !this.prints.length && hyp(g[0] - HOME[0], g[1] - HOME[1], g[2]) < 0.5 && !this.j.busy; }
  /** Цели покоя; номер поверх меняет, что ему нужно. */
  private base(): void {
    this.s.rest(); this.hdTo = [null, null]; this.uTo = CARRY; this.uh = 1; this.uq = 11; this.bigTo = 1; this.tmTo = -1; const a = this.T / ROUND * TAU; this.s.to.earL += Math.max(0, Math.sin(a * 0.5 + 1) - 0.9) * 3; this.s.to.ts = 0; this.wind = [0, 0, 0];
    this.flock.forEach((s, i) => { s.q.rest(); if (i === 0) this.see(0, this.B.hc, 0.7); }); this.flock[0].q.to.yaw = 0.35;
  }
  private choose(): void { if (this.next) { const a = this.next; this.next = ''; this.start(a); return; } if (!this.bag.length) { const all = Object.keys(ACTS); while (all.length) this.bag.push(all.splice(Math.floor(this.rnd() * all.length), 1)[0]); } if (this.rnd() < 0.25) { this.little = ['чешется', 'слушает', 'светлячок'][Math.floor(this.rnd() * 3)]; this.little0 = this.T; this.log.push(`${this.T.toFixed(1)} ${this.little}`); } else this.start(this.bag.pop()!); }
  start(a: string): void { this.act = a; this.now = a; this.at0 = this.T; this.little = ''; this.log.push(`${this.T.toFixed(1)} ${a}`); }
  poke(): void { this.next = this.rnd() < 0.5 ? 'зонт' : 'зевок'; }
  private stop(): void {
    this.act = ''; this.now = 'ждёт'; this.uFree = null; this.gone = false; this.lids2 = 0; this.wave = -99; this.whale = null; this.hill = true; this.drop = 0; this.air = 0; this.seat = 0; this.eyes = 0; this.num = 0; this.gift = null; this.pinch = 0; this.spinV = 0; this.face = { ...SLEEP }; this.moonAt = [0, 0]; this.uq = 11; this.lampOn = 1; this.k = 0;
    if (hyp(this.g[0] - HOME[0], this.g[1] - HOME[1]) > 0.5) this.j.to(HOME); this.flock.forEach((s, i) => { s.x = null; s.L.joy = 0; s.L.glow = 0; if (i) s.j.stop([170, -20, 0]); else if (hyp(s.j.g[0] - LH[0], s.j.g[1] - LH[1]) > 1) s.j.to(LH, 8, 0.3, 20); });
  }
  private k = 0;
  private play(t: number): void {
    const e = (x: number) => t >= x && t - 1 / 24 < x - 1e-9;
    switch (this.act) { case 'песок': this.sand(t, e); break; case 'бу': this.boo(t, e); break; case 'луна': this.luna(t, e); break; case 'счёт': this.count(t, e); break; case 'кит': this.dream(t, e); break; case 'зонт': this.nose(t, e); break; case 'зевок': this.yawn(t, e); break; }
  }
  /** Достать щепоть из мешочка: a — полез, b — достал. */
  private dig(t: number, a: number, b: number): void { if (!on(a, b, t)) return; const p = at(this.P.o, this.hip(), [9, -11, 7]); this.reach(0, add(p, [0, 0, Math.sin(t * 14) * 1.2]), 0.6); this.look(p); this.s.to.tw = -0.25; this.s.to.bend = 0.16; this.lids(0.25); if (t > b - 0.3) this.pinch = 1; }
  /** Щепоть светится и сыплется. */
  private leak(): void { if (this.pinch > 0 && this.rnd() < 0.7) this.grains(add(this.P.hands[0], this.hd[0], 5), [0, 4, 4], 1, 8, 0.6, 60); }
  /** Сонный песок: усыпить зрителя и проверить, спит ли он. */
  private sand(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, q = this.flock[0];
    if (t < 1.3) { this.look(null); this.lids(t < 0.7 ? 0.05 : 0.5); this.ears(t < 0.8 ? 0.2 : 0); g.hr = t > 0.7 ? -0.16 : 0; g.smile = 1.5; this.see(0, null); }
    this.dig(t, 1.5, 3.5); if (e(3.2)) this.stars(at(this.P.o, this.hip(), [10, -12, 10]), 4, 24, 0.5); if (on(3.2, 5.5, t)) this.leak();
    if (on(3.5, 6.5, t)) { this.look(null); this.reach(0, this.near(20, 7, t < 4.3 ? -4 : -13), t < 5.5 ? 0.7 : 0, [0, 1, 0.3]); this.lids(t < 4.3 ? 0.3 : 0.55); g.smile = 1.8; g.hr = t < 4.3 ? 0.14 : 0; }
    if (on(4.4, 5.5, t)) { const k = ease(4.4, 5.3, t); g.puff = k * 1.1; g.hz = k * 2; g.bend = -0.14 * k; g.hp = 0.12 * k; g.smile = 0; } if (on(5.5, 6.4, t)) { g.puff = -0.4; g.mouth = 0.34; g.bend = 0.3; g.hp = 0.05; this.pinch = 0; const m = this.near(22, 0, -10), v = norm(sub(add(CAM, [0, 0, -4]), m)); this.grains(m, [v[0] * 520, v[1] * 520, v[2] * 520], 16, 130, 1.0, 0); }
    const K: [number, number][] = [[6.1, 0], [6.7, 0.8], [7.2, 0.3], [8, 0.95], [8.3, 0.72], [8.9, 1.12], [10.3, 1.12], [10.9, 0.55], [11.2, 0.75], [11.8, 0]]; if (t < 6.1 || t > 11.8) this.lids2 = 0; else for (let i = 0; i + 1 < K.length; i++) if (on(K[i][0], K[i + 1][0], t)) this.lids2 = mix(K[i][1], K[i + 1][1], ease(K[i][0], K[i + 1][0], t));
    for (const x of [9, 9.45, 9.9]) if (e(x)) this.snore(onScreen(180 + (x - 9) * 20, 150, 180), 1.4);
    if (on(6.4, 9.2, t)) { this.look(null); g.hr = Math.sin(t * 2) * 0.12; g.smile = 2; this.lids(0.4); }
    if (e(9.3)) { this.leap = true; const c = onScreen(206, 150, 172); this.j.stop([c[0], c[1], c[2] - 61]); this.was = [...this.g]; this.air = 1; this.tail.shift(sub(this.g, HOME)); this.push = [[0, 0, 0], [0, 0, 0]]; }
    if (on(9.3, 13.3, t)) { this.look(null, 1); this.air = 1; g.hr = on(11.2, 12, t) ? 0.24 : on(12, 12.7, t) ? -0.22 : 0; g.hy = 0; g.hp = -0.06; g.gx = on(11.2, 11.9, t) ? -0.4 : on(11.9, 12.7, t) ? 0.4 : 0; this.lids(0); g.pup = 0.8; g.smile = 0.6; g.y = on(11.8, 12.8, t) ? 6 : 0; g.lidL = on(12, 12.7, t) ? 0.5 : 0; g.grip = 4; g.bu = 15; g.bs = -19; this.uTo = [0.95, -0.1, 0.5]; q.x = add(this.B.hc, [0, -2, 23 + Math.sin(t * 4) * 0.4]); q.q.to.yaw = 0; this.see(0, null); q.q.to.eye = 1.1; q.q.to.sq = 0.4; }
    if (on(12.8, 13.9, t)) { this.lids(0); g.gx = g.gy = 0; g.pup = 0; g.fluff = 2.4; this.ears(-0.34, -0.15); g.mouth = 0.9; g.smile = 0; g.hz = 3; this.reach(0, this.near(22, 20, -8), 0); q.q.to.mouth = 0.9; q.q.to.s = 1.15; g.yaw = 0; }
    if (e(13.35)) { this.air = 0; this.j.to(HOME, 34, 0.62, 999, 0.06); q.j.stop([...q.x!]); q.x = null; q.j.to(LH, 30, 0.7, 999, 0.02); this.bell = 1; }
    if (on(14.2, 16.6, t)) { this.look(on(14.5, 15.3, t) ? [80, 90, 90] : null); this.reach(0, this.near(4, 19, 4 + Math.sin(t * 13) * 2), 0.5); g.hr = 0.2; g.happy = t > 15.5 ? 1 : 0; g.smile = 2; this.lids(0.2); g.hz = t > 15.5 ? Math.abs(Math.sin(t * 11)) * 1.4 : 0; }
  }
  /** Невидимка: исчез за зонтом, обошёл барашка следами и — бу! Колокольчик разбудил луну. */
  private boo(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, q = this.flock[0], M = this.near(21, 3, -9);
    if (t < 1.7) { this.look(on(0.2, 0.9, t) ? q.L.p : null); if (t > 0.8) this.reach(0, M, 0.5, [0, 0.4, 1]); this.lids(0.5); g.smile = 1.8; g.hr = 0.12; q.q.to.eye = 1; this.see(0, [120, 60, 10]); }
    if (on(1.7, 3.7, t)) { const k = ease(1.75, 2.1, t); this.uFree = { o: [HOME[0], 36, 53 - ease(3.1, 3.6, t) * 26], d: [0, 0.985, 0.17], k: clamp(ease(1.7, 2.0, t)), grip: 45, size: mix(1, 1.68, k) * (1 - ease(3.4, 3.7, t) * 0.75), cut: 41 }; g.open = t > 1.75 ? 1 : 0; this.spinV = mix(0, 26, ease(2.1, 3.5, t)); this.reach(1, [HOME[0] + 1, 21, 46], 1); this.reach(0, [HOME[0] - 2, 22, 42], 1); g.z = 23 - ease(2.4, 3.3, t) * 8; this.ears(0.5, 0.4 * ease(2.2, 2.8, t)); if (t > 2) this.see(0, HOME); q.q.to.eye = 1.15; if (t > 2.6 && this.rnd() < 0.6) { const a = this.rnd() * TAU; this.stars([HOME[0] + Math.cos(a) * 48, 36, 52 + Math.sin(a) * 46], 1, 20, 0.4); } }
    if (e(3.7)) { this.gone = true; this.uFree = null; this.leap = true; this.spinV = 0; this.stars([HOME[0], 20, 30], 26, 70, 0.8, 20); this.dust([HOME[0], 10, 24], 14, 26); this.j.stop([-6, -30, 0]); this.tail.shift(sub(this.g, HOME)); }
    if (on(3.7, 5, t)) { this.see(0, [HOME[0], 20, 24]); q.q.to.eye = 1.2; q.q.to.mouth = t < 4.4 ? 0.5 : 0; } if (e(4.7)) q.j.to([32, 20, 0], 8, 0.28, 18); 
    const N = 12, from = 5.2, st = 0.27; for (let i = 0; i < N; i++) if (e(from + i * st)) { this.prints.push({ p: [32 - Math.cos(i / (N - 1) * 4.6 + 0.2) * 38, 16 + Math.sin(i / (N - 1) * 4.6 + 0.2) * 34 * (i < 8 ? 1 : 0.9), 0], t: 0, a: i & 1 ? 1 : -1 }); }
    if (on(5.2, 8.7, t)) { const late = this.prints[Math.max(0, this.prints.length - 3)]; if (late) this.see(0, add(late.p, [0, 0, 6])); q.q.to.yaw = t > 7.2 ? 0.7 : on(6.2, 7.2, t) ? -0.6 : 0.3; q.q.to.eye = 1.1; q.q.to.sq = Math.max(0, Math.sin(t * 9)) * 0.3; if (t > 8) { q.q.to.yaw = 0; this.see(0, null); q.q.to.eye = 1.3; } }
    if (e(8.72)) { this.gone = false; this.leap = true; this.j.stop([-6, -24, 0]); this.was = [...this.g]; this.set('z', 12); this.s.hit('z', 190); this.stars([-6, -14, 60], 18, 90, 0.5, 0); this.push = [[0, 0, 0], [0, 0, 0]]; }
    if (on(8.72, 9.9, t)) { this.look(t < 9.2 ? null : q.L.p); this.lids(0); g.pup = 0.2; g.mouth = 1; g.fluff = 2; g.bend = 0.2; this.ears(-0.1); this.reach(0, add(this.B.sh[0], [-17, 14, 12]), 0, [-0.3, 0.6, 0.8]); this.reach(1, add(this.B.sh[1], [17, 14, 10]), 0.3); g.open = 1; this.uTo = [0.9, -0.1, 0.45]; }
    if (e(8.86)) { q.j.stop([32, 20, 0]); q.j.to([58, 30, 0], 44, 0.85, 999, 0.03); this.fluff(add(q.L.p, [0, 0, 12]), 12); this.bell = 1.6; } if (on(8.86, 10.1, t)) { q.q.to.s = 1.34; q.q.to.eye = 1.3; q.q.to.mouth = 1; q.q.to.pitch = -0.2; this.bell = Math.max(this.bell, 0.7); if (t < 9.6) this.see(0, null); }
    if (on(9.6, 13.4, t)) { const w = 1 - ease(12.4, 13.2, t); this.face = { l: ease(9.6, 9.9, t) * w, r: ease(10.1, 10.4, t) * w, mouth: on(11.9, 13, t) ? Math.sin((t - 11.9) / 1.1 * Math.PI) : 0, look: 1 }; this.moonAt = [Math.sin((t - 9.6) * 6) * 5 * Math.exp(-(t - 9.6) * 1.1), 0]; }
    if (on(9.9, 13, t)) { const m: V3 = [-70, -10, 92]; this.look(on(10.8, 11.8, t) ? q.L.p : m); this.lids(0.05); g.mouth = 0; g.smile = on(11.6, 13, t) ? 1.6 : 0; this.ears(0.4, 0.3); g.pup = 0.1; g.open = 0; g.hz = -1.5; if (t > 10.6) this.reach(0, this.near(21, 3, -9), 0.5, [0, 0.4, 1]); this.see(0, m); q.q.to.eye = 1.25; q.q.to.sq = 0.5; q.q.to.s = t < 11 ? 1.2 : 1; }
    if (on(13, 14.3, t)) { this.look(q.L.p); this.lids(0.6); g.puff = 0.8 * (1 - ease(13.2, 14, t)); g.mouth = on(13.3, 14, t) ? 0.2 : 0; g.hz = -2 * ease(13.2, 14, t); this.ears(0.2); q.q.to.sq = 0.6 * ease(13.2, 14, t); this.see(0, this.B.hc); q.L.joy = 1; }
    if (e(14.4)) { this.j.to(HOME, 14, 0.34, 40); q.L.joy = 0; q.j.to(LH, 9, 0.3, 26); } if (t > 15.4) { this.look(null); g.happy = on(15.5, 16.1, t) ? 1 : 0; g.smile = 1.8; }
  }
  /** Висит под раскрытым зонтом: держит за крюк, уши прижаты, купол над макушкой. */
  private under(): void { const g = this.s.to; this.uTo = norm(sub(add(this.B.hc, [14, 2, 50]), this.P.hands[1])); this.uq = 30; g.open = 1; g.grip = 1; this.bigTo = 1.3; this.reach(1, add(this.B.sh[1], [17, 12, 13]), 1); this.ears(0.42, 0.62); }
  /** Луна проснулась: взлететь на зонте, сесть, усыпить, уснуть самому и упасть. */
  private luna(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, m: V3 = [-70, -30, 92], S = onScreen(136, 130, 372), top: V3 = [S[0], S[1], S[2] - 11]; const q = this.flock[0];
    const wake = ease(0.3, 0.7, t) * (1 - ease(12.6, 13.4, t)), dr = 1 - 0.55 * ease(9.6, 11.4, t); this.face = { l: wake * dr, r: ease(0.8, 1.2, t) * (1 - ease(12.4, 13.2, t)) * dr, mouth: on(7, 8, t) ? 0.4 : on(11.4, 13, t) ? Math.sin((t - 11.4) / 1.6 * Math.PI) : 0, look: t < 6.5 ? Math.sin(t * 2.1) * 0.8 : 1 };
    const sag = t < 6.9 ? 0 : t < 15.3 ? 48 * (1 - Math.exp(-(t - 6.9) * 5) * Math.cos((t - 6.9) * 9)) : 48 * Math.exp(-(t - 15.3) * 1.9) * Math.cos((t - 15.3) * 10); this.moonAt = [t > 6.9 ? Math.sin((t - 6.9) * 2.2) * 5 * Math.exp(-Math.max(0, t - 15.3)) * ease(6.9, 7.3, t) : 0, sag];
    if (t < 1.9) { this.look(t < 0.5 ? null : m); this.ears(t > 0.5 ? 0.12 : 0); this.lids(t > 0.6 ? 0.1 : 0.36); this.see(0, m); g.mouth = on(0.9, 1.5, t) ? 0.16 : 0; } if (t < 16) this.see(0, t < 6 ? this.B.hc : m); q.q.to.eye = 1.1;
    const fly = (k: number) => { this.air = k; this.under(); this.wind = [0, 0, 60 * Math.sign(this.vel[2] < -4 ? 1 : 0)]; };
    if (on(1.9, 2.8, t)) { this.look(m); this.reach(1, add(this.B.sh[1], [13.5, 7, 18]), 1); this.uTo = [0.12, 0.08, 1]; this.bigTo = 1.3; g.grip = 4; g.open = t > 2.2 ? 1 : 0; g.z = t > 2.4 ? 15 : 23; g.bend = t > 2.4 ? 0.2 : 0; this.lids(0.1); }
    if (e(2.8)) { this.s.hit('z', 60); this.dust(HOME, 8, 14); }
    if (on(2.8, 6.9, t)) { const k = ease(2.8, 6.9, t), p: V3 = [mix(HOME[0], top[0], k) + Math.sin(k * Math.PI) * 26 + Math.sin(t * 2.4) * 3, mix(HOME[1], top[1], k), top[2] * k + Math.sin(k * Math.PI) * 14]; this.j.stop(p); fly(ease(2.8, 3.2, t)); this.look(k < 0.7 ? m : null); this.lids(0.12); g.smile = 1.7; this.reach(0, add(this.B.sh[0], [-14, 8, 2 + Math.sin(t * 7) * 3]), 0); this.seat = ease(6.3, 6.9, t); g.ro = Math.sin(t * 2.4) * 0.1; if (on(3.2, 6, t) && this.rnd() < 0.35) this.stars(add(this.P.o, [0, 0, -22]), 1, 6, 0.8, 20); }
    if (on(6.9, 15.2, t)) { this.air = 0; this.seat = 1; const o = onScreen(136 + this.moonAt[0], 82 + sag, 372); this.j.stop([o[0], o[1], o[2] - 11]); g.open = t < 7.6 ? 1 : 0; g.grip = 5; g.bu = 13; this.uTo = [0.75, 0.2, 0.6]; this.ears(0.42, 0.05); g.yaw = 0.35; } if (on(4.6, 16.4, t)) { this.tmTo = 1; g.tq = -1.1; }
    if (e(6.95)) { this.s.hit('z', -70); this.stars(top, 10, 40, 0.6); }
    if (on(7.2, 9.2, t)) { this.look(m, 1); this.reach(0, add(this.B.sh[0], [-19, 6, -2 + Math.sin(t * 9) * 3]), 0); this.lids(0.4); g.smile = 1.8; } this.dig(t, 9.2, 10.2); if (on(10, 11.4, t)) { this.leak(); this.look(m); this.reach(0, add(this.B.sh[0], [-20, 10, 8 + Math.sin(t * 16) * 2]), 0.6, [-0.6, 0.4, -0.7]); this.grains(add(this.P.hands[0], this.hd[0], 4), [-12, 4, 0], 2, 10, 0.8, 40); this.lids(0.45); } if (e(11.4)) this.pinch = 0;
    if (on(12, 13.8, t)) { const k = Math.sin((t - 12) / 1.8 * Math.PI); g.mouth = k; this.lids(k > 0.3 ? 1 : 0.6); g.hp = 0.25 * k; this.ears(0.42 + k * 0.2, 0.3 * k); this.reach(0, this.near(22, 6, -13 - k * 5), 0.2, [0.2, 0.2, 1]); g.smile = 0; } if (on(12.9, 14.5, t)) { q.q.to.mouth = Math.sin((t - 12.9) / 1.6 * Math.PI); q.q.to.eye = 0.3; }
    if (on(13.8, 15.2, t)) { this.lids(1); g.hp = -0.32; g.hr = 0.24; g.smile = 1.4; g.ro = 0.34 * ease(14.3, 15.2, t); } for (const x of [13.7, 14.4]) if (e(x)) this.snore(this.near(6, -14, 18));
    if (on(15.2, 18.7, t)) { this.seat = 1 - ease(15.2, 15.5, t); const f = clamp((t - 15.2) / 0.8), a: V3 = [top[0] + 14, top[1], this.k || (this.k = this.g[2])], z1 = a[2] * (1 - f * f * 0.5), z = t < 16 ? z1 : mix(a[2] * 0.5, 0, ease(15.7, 18.7, t) * 1.02), x = mix(a[0] - 14 + f * 12, HOME[0], ease(15.8, 18.6, t)) + Math.sin((t - 16) * 2.6) * 6 * ease(16, 16.6, t) * (1 - ease(17.8, 18.6, t)); this.j.stop([x, mix(a[1], HOME[1], ease(15.4, 18.4, t)), Math.max(0, z)]); fly(1); g.open = t < 15.75 ? 0 : t < 16.5 ? 1.6 : 1; this.look(t < 16.6 ? add(this.B.hc, [0, 60, 70]) : [HOME[0], 70, 0]); this.lids(0); g.pup = t < 16.6 ? 0 : 0.4; g.mouth = t < 16.6 ? 0.9 : 0; g.fluff = t < 16.6 ? 2 : 0; this.air = 1 - ease(18.3, 18.7, t); this.reach(0, add(this.B.sh[0], [-15, 8, 10 + Math.sin(t * (t < 16.6 ? 26 : 6)) * 6]), 0); g.ts = t < 16.6 ? 1 : 0; this.see(0, this.B.hc); }
    if (e(16.5)) this.stars(add(this.U.o, this.U.d, 36), 8, 40, 0.5); if (e(18.7)) { this.j.stop([...HOME]); this.dust(HOME, 8, 14); this.s.hit('z', -60); } if (t > 18.7) { this.air = 0; this.look(t < 19.3 ? m : null); g.happy = t > 19.3 ? 1 : 0; g.smile = 1.8; }
  }
  /** Счёт овец: башня растёт, веки тяжелеют, барашек лезет наверх. */
  private count(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, X = 26, Y = -20, SP: V3 = [-40, 2, 0], h = 17.5; if (e(0.5)) this.j.to(SP, 10, 0.3, 20);
    if (t < 1.6) this.look(t < 0.5 ? null : FENCE); if (t < 13) g.yaw = -0.25;
    for (let i = 1; i <= 3; i++) {
      const s = this.flock[i], t0 = 1 + (i - 1) * 2.4; if (e(t0)) { s.j.stop([150, -84, 0]); s.j.to([44, -80, 0], 5, 0.2, 18, 0.02); } if (on(t0, t0 + 3, t)) { s.q.to.yaw = t < t0 + 1.6 ? 1.2 : 0.2; s.q.to.eye = 0.6; if (t < t0 + 1.4) s.L.legs += 0; }
      if (e(t0 + 1.66)) { s.j.stop([44, -80, 0]); s.j.to([36, -40, 0], 30, 0.62, 999, 0.1); s.j.to([X, Y, (i - 1) * h], 14 + i * 3, 0.46, 999, 0.12); } if (e(t0 + 2.0)) { this.num = i; this.numT = this.T; } if (e(t0 + 3)) { for (let j = 1; j <= i; j++) this.flock[j].q.hit('sq', 5); } if (on(t0 + 3, 12.4, t)) { s.q.to.eye = 0; s.q.to.yaw = (i - 2) * 0.3; }
      if (on(t0 + 1, t0 + 3, t)) { this.look(add(s.L.p, [0, 0, 14])); this.reach(0, add(this.B.sh[0], [8, 18, 6 + (s.j.u >= 0 ? 5 : 0)]), 0.7, [0.8, 0.5, 0.1]); }
    }
    if (on(1.5, 13.2, t)) { const k = [0.3, 0.5, 0.72, 1][Math.min(3, Math.floor(Math.max(0, t - 1.6) / 2.4))]; this.lids(k); if (t > 8.8) { this.lids(1); g.hp = -0.36 + Math.sin(t * 2.4) * 0.05; g.hr = -0.22; g.smile = 1.5; this.ears(0.4); g.ro = Math.sin(t * 1.6) * 0.06; g.mouth = 0.1; } } for (const x of [9, 10.2, 11.4, 12.4]) if (e(x)) this.snore(this.near(6, 14, 16));
    const q = this.flock[0]; if (on(6, 9.2, t)) { this.see(0, [X, Y, 50]); q.q.to.eye = 1.2; } if (e(8.8)) q.j.to([64, -12, 0], 7, 0.24, 20); if (e(9.9)) { q.j.to([X, Y, 3 * h], 32, 0.8, 999, 0.3); this.num = 4; this.numT = this.T; } if (e(11.1)) { this.bell = 1.4; for (const s of this.flock) s.q.hit('sq', 6); }
    if (on(11.1, 13.7, t)) { // башня качается и валится на Шмыга
      const a = t < 12.7 ? Math.sin((t - 11.1) * 4.4) * 0.05 * (t - 11.1) + 0.02 : 0.1 + 0; const R: V3[] = [[-42, 36, this.headTop()], [-74, 26, 0], [-14, 30, 0], [-44, 38, 0]];
      if (t < 12.7) this.flock.forEach((s, i) => { const lv = i ? i - 1 : 3, z = lv * h; s.x = [X - Math.sin(a) * z * 1.1, Y, z * Math.cos(a)]; s.q.to.roll = a * 1.4; s.q.to.eye = i ? (t > 12 ? 1 : 0) : 1.3; if (!i) { s.q.to.mouth = t > 11.8 ? 0.7 : 0; this.see(0, null); } });
      else this.flock.forEach((s, i) => { const lv = i ? i - 1 : 3, t1 = 12.7 + (3 - lv) * 0.06, k = clamp((t - t1) / 0.62), p0: V3 = [X - Math.sin(0.1) * lv * h, Y, lv * h], p1: V3 = i ? R[i] : [this.B.hc[0], this.B.hc[1] - 2, this.headTop()]; s.x = [mix(p0[0], p1[0], k), mix(p0[1], p1[1], k), mix(p0[2], p1[2], k * k) + Math.sin(k * Math.PI) * 26]; s.q.now.roll = i ? k * TAU * (i & 1 ? 1 : -1) * (k < 1 ? 1 : 0) : 0; s.q.to.eye = 1.2; s.q.to.mouth = k < 1 ? 0.7 : 0; if (k >= 1 && t - t1 - 0.62 < 1 / 24) { this.fluff(add(p1, [0, 0, 8]), 5); s.q.hit('sq', 7); this.s.hit('z', -40); } });
    }
    if (on(13.25, 18, t)) { g.z = 16; g.bend = 0.1; this.lids(t < 14.4 ? 0 : t < 15 ? 0.5 : 1); g.fluff = t < 14 ? 2 : 0; g.pup = 0.1; g.mouth = t < 13.8 ? 0.8 : 0; g.smile = t > 14.5 ? 1.8 : 0; this.ears(t < 14 ? -0.2 : 0.35); this.look(null, 0.6); g.hr = t > 15 ? 0.12 : 0; }
    if (on(13.7, 18, t)) this.flock.forEach((s, i) => { if (!i) { s.x = [this.B.hc[0], this.B.hc[1] - 2, this.headTop()]; s.q.to.eye = on(14.8, 16.4, t) ? 0.1 : 1.1; this.see(0, null); s.q.to.sq = 0.4; } else { s.q.to.eye = t < 14.4 ? 1 : 0; s.q.to.sq = 0.4 + Math.sin(t * 2.4 + i) * 0.12; s.q.to.yaw = (i - 2) * -0.5; } }); for (const x of [15.2, 16.2, 17.2]) if (e(x)) this.snore([-74 + (x - 15) * 26, 30, 28]);
    if (e(17.6)) this.bell = 2; if (e(18)) { this.flock.forEach((s, i) => { s.j.stop([...s.x!]); s.x = null; if (i) s.j.to([170, 44, 0], 7, 0.24, 26, 0.03 + i * 0.03); else s.j.to(LH, 34, 0.75, 999, 0.05); }); this.s.hit('z', 70); this.num = 0; }
    if (on(18, 19.4, t)) { this.lids(0); g.pup = 0; g.fluff = 1.6; this.ears(-0.2); g.mouth = 0.3; this.look([80, 40, 20]); for (const i of [1, 2, 3]) { this.flock[i].q.to.yaw = -1.2; this.flock[i].q.to.eye = 1.2; } } if (t > 19.4) { for (const i of [1, 2, 3]) this.flock[i].q.to.yaw = -1.2; this.look(this.flock[0].L.p); this.lids(0.55); g.smile = 0.2; g.hz = -1.5; if (e(19.8)) this.j.to(HOME, 9, 0.3, 20); }
  }
  private headTop(): number { return this.B.hc[2] + 17; }
  /** Кит из одеяла: он сам уснул, и холм поплыл. */
  private dream(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, q = this.flock[0], ZR = 18; const RIDE: V3 = [14, -30, ZR];
    if (t < 1) { this.look(null); const k = Math.sin(clamp(t / 1) * Math.PI); this.lids(0.5 + k * 0.4); }
    this.dig(t, 1, 2.6); if (on(2.4, 3.3, t)) this.leak(); if (on(2.6, 3.9, t)) { this.reach(0, t < 3.1 ? add(this.B.sh[0], [-10, 16, -4]) : add(this.B.sh[0], [-15, 10, 17]), t < 3.2 ? 0.8 : 0); this.look([this.B.hc[0], 60, 120]); this.lids(0.2); } if (e(3.25)) { this.pinch = 0; for (let i = 0; i < 60; i++) this.bits.push({ p: [...this.P.hands[0]], v: [14 + (this.rnd() - 0.45) * 60, (this.rnd() - 0.3) * 30, 74 + this.rnd() * 40], t: 0, life: 1.6 + this.rnd() * 1, k: 'песок', s: this.rnd(), g: 70 }); }
    if (on(3.9, 6.4, t)) { this.lids(ease(3.9, 4.6, t)); g.hp = -0.25; g.smile = 1.6; this.ears(0.3); g.ro = Math.sin(t * 2) * 0.05; } for (const x of [4.9, 5.7]) if (e(x)) this.snore(this.near(6, -14, 18));
    this.wave = t < 3.8 ? -99 : t < 5.6 ? mix(-4, 130, ease(3.8, 5.6, t)) : t < 32.6 ? 999 : t < 34.4 ? mix(130, -4, ease(32.6, 34.4, t)) : -99;
    if (e(5.8)) { this.hill = false; this.whale = { sp: Array.from({ length: 9 }, (_, i): V3 => this.bed(i)), eye: 0, mouth: 0, flip: 0, fluke: 0 }; this.whTo = this.bed(0); }
    const w = this.whale; if (w) {
      const K: [number, V3][] = [[5.8, [10, -150, 11]], [7.4, [10, -150, 13]], [9, [-34, -150, 48]], [10.6, [-110, -134, 62]], [12, [-196, -96, 40]], [13.6, [-250, -40, -6]], [15.4, [-150, -36, -22]], [17.2, [0, -34, -11]], [18.4, [62, -32, -9]], [24.8, [62, -32, -9]], [26.6, [66, -32, -66]], [28.2, [84, -34, -80]], [29.6, [190, -40, -130]], [31, [300, -120, -40]], [32.2, [240, -150, 24]], [34.4, [30, -150, 16]], [34.9, [10, -150, 11]], [39, [10, -150, 11]]];
      let i = 0; while (i + 2 < K.length && K[i + 1][0] < t) i++; const A = K[Math.max(0, i - 1)], B = K[i], C = K[i + 1], D = K[Math.min(K.length - 1, i + 2)], u = clamp((t - B[0]) / (C[0] - B[0])), hm = (k: number) => { const m0 = (C[1][k] - A[1][k]) / Math.max(0.1, C[0] - A[0]) * (C[0] - B[0]), m1 = (D[1][k] - B[1][k]) / Math.max(0.1, D[0] - B[0]) * (C[0] - B[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * B[1][k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * C[1][k] + (u3 - u2) * m1; };
      const swim = ease(7.4, 9, t) * (1 - ease(33.8, 34.8, t)); this.whTo = [hm(0), hm(1), hm(2) + Math.sin(t * 1.7) * 3 * swim]; w.sp[0] = this.whTo; const rest = 1 - swim;
      for (let j = 1; j < 9; j++) { let p = add(w.sp[j - 1], norm(sub(w.sp[j], w.sp[j - 1])), 19); p = add(p, [0, 0, Math.cos(t * 1.7 - j * 0.55) * 0.5 * swim]); if (on(17.6, 27.5, t)) p = add(p, sub([this.whTo[0] - j * 18.6, -34, this.whTo[2] + Math.sin(t * 1.7 - j * 0.5) * 3 - j * j * 0.12], p), 0.12); if (rest > 0) p = mixV(p, this.bed(j), rest * (t > 20 ? 0.3 : 1)); w.sp[j] = p; }
      w.eye = t < 6.3 ? 0 : t < 33.8 ? (on(20.6, 20.8, t) || on(12, 12.2, t) ? 0.1 : ease(6.3, 7, t)) : 1 - ease(33.8, 34.6, t); w.mouth = on(23.6, 25.2, t) ? Math.sin((t - 23.6) / 1.6 * Math.PI) : on(8, 9.4, t) ? Math.sin((t - 8) / 1.4 * Math.PI) * 0.6 : 0; w.flip = Math.sin(t * 1.7) * swim; w.fluke = Math.sin(t * 1.7 - 5) * 1.1 * swim;
    }
    if (e(35.1)) { this.whale = null; this.hill = true; }
    if (on(7.4, 9.4, t) && this.rnd() < 0.7) this.dust([20 + this.rnd() * 100, -118, 24], 1, 20);
    if (on(6.4, 13, t) && w) { this.lids(0); g.pup = 0.6; this.look(w.sp[0]); g.mouth = on(7.4, 9, t) ? 0.5 : 0.1; g.smile = 1.8; this.ears(0.06); this.wind = [-60 * ease(8, 10, t) * (1 - ease(11, 12.6, t)), 0, 12]; } if (on(6.6, 13.2, t) && w) { this.see(0, w.sp[0]); q.q.to.eye = 1.3; q.q.to.mouth = on(7.2, 9, t) ? 0.9 : 0.1; q.q.to.s = on(7.2, 8, t) ? 1.16 : 1; }
    const D = 360; this.drop = t < 13.6 ? 0 : t < 28.2 ? D * ease(13.6, 16.6, t) : D * (1 - ease(28.2, 31.2, t));
    const fly = () => this.under();
    if (on(12.6, 13.4, t)) { g.open = t > 12.8 ? 1 : 0; this.uTo = [0.12, 0.08, 1]; this.bigTo = t > 12.7 ? 1.3 : 1; g.grip = 4; this.reach(1, add(this.B.sh[1], [13.5, 7, 18]), 1); g.z = t > 13 ? 15 : 23; }
    if (on(13.4, 17.8, t)) { const k = ease(13.4, 17.8, t), up = Math.sin(clamp((t - 13.4) / 4.4) * Math.PI) * 16; this.air = ease(13.4, 13.8, t); this.j.stop([mix(HOME[0], RIDE[0], k), mix(HOME[1], RIDE[1], k), mix(0, RIDE[2], k) + up]); fly(); this.look(t < 15.4 ? [0, 90, -60] : w ? w.sp[0] : null); this.lids(0); g.pup = 0.7; g.smile = 2; g.mouth = 0.3; this.reach(0, add(this.B.sh[0], [-15, 8, 4 + Math.sin(t * 6) * 4]), 0); }
    const tl = this.tail.p[13], hang = (k: number) => { q.x = add(mixV(q.j.g, [tl[0] - 4, tl[1] + 5, tl[2] - 26], k), [0, Math.sin(k * Math.PI) * 46, Math.sin(k * Math.PI) * 14]); q.q.to.pitch = 0.5 * k; q.L.run = 1; q.L.legs += 0.3; this.see(0, null); q.q.to.eye = 1.3; };
    if (on(13.4, 17.6, t)) { hang(ease(13.4, 14.2, t)); } if (on(17.6, 26, t) && w) { const s = w.sp[5], sit: V3 = [s[0], s[1] + 8, s[2] + 18]; q.x = mixV(q.x!, sit, 0.2); q.q.to.pitch = 0; q.q.to.sq = 0.5; q.q.to.yaw = -0.5; }
    if (on(17.8, 25.2, t) && w) { const s = mixV(w.sp[2], w.sp[3], 0.55); this.air = Math.max(0, 1 - (t - 17.8) * 5); this.seat = ease(17.8, 18.2, t); this.j.stop([RIDE[0], RIDE[1], s[2] + 30]); g.open = t < 18.6 ? 1 : 0; g.grip = 6; g.bu = 13; this.uTo = [0.55, 0.05, 0.84]; this.lids(0.1); g.pup = 0.6; g.smile = 2; g.pi = 0.05; this.ears(0.12 + Math.sin(t * 3) * 0.05, 0.16); this.wind = [-90, 0, 30]; this.reach(0, add(this.B.sh[0], [-8, 14, -12]), 0.1); this.look(null, 0.8); }
    if (e(17.9)) { this.s.hit('z', -60); this.stars(add(this.P.o, [0, 10, -16]), 12, 50, 0.6); }
    for (let i = 1; i <= 3; i++) { const s = this.flock[i], a = 19 + (i - 1) * 0.95, k = (t - a) / 3.4; if (k < 0 || k > 1) { if (t > 18 && t < 27) s.x = [200, 0, 0]; continue; } const u = (k * 3) % 1; s.L.glow = 1; s.x = [mix(140, -150, k), 36 + i * 3, -16 + Math.sin(u * Math.PI) * 30]; s.q.to.yaw = 1.15; s.q.to.pitch = -(0.5 - u) * 0.8; s.q.to.eye = 1; s.L.run = 1; s.L.legs += 0.5; if (this.n % 2 === 0) this.stars(add(s.x, [6, 0, 6]), 1, 8, 0.8, 0); if (on(19, 23, t)) { this.look(this.flock[Math.min(3, 1 + Math.floor((t - 19) / 1.2))].L.p); this.reach(0, add(this.B.sh[0], [-4 + Math.sin(t * 3) * 6, 19, 2]), 0.6, [0, 1, -0.3]); this.see(0, s.L.p); } }
    if (on(25.2, 28.6, t) && w) { // фонтан звёзд из дыхала поднимает его
      const k = ease(25.2, 26.6, t), s = mixV(w.sp[2], w.sp[3], 0.55); this.seat = 1 - ease(25.2, 25.6, t); this.air = ease(25.2, 25.6, t); this.j.stop([RIDE[0], RIDE[1], mix(s[2] + 30, 12 + Math.sin(t * 3) * 3, k)]); fly(); this.lids(0); g.mouth = 0.8; g.smile = 2; g.happy = on(26.4, 27.6, t) ? 1 : 0; g.fluff = 1; this.wind = [0, 0, 160]; this.look(null); this.reach(0, add(this.B.sh[0], [-16, 8, 12 + Math.sin(t * 9) * 4]), 0); g.ro = Math.sin(t * 3) * 0.12;
      if (t < 28) for (let i = 0; i < 5; i++) { const a = this.rnd() * TAU; this.bits.push({ p: [s[0] + Math.cos(a) * 5, s[1] + 2 + Math.sin(a) * 5, s[2] + 30], v: [Math.cos(a) * 34, Math.sin(a) * 24, 170 + this.rnd() * 90], t: 0, life: 1.1 + this.rnd() * 0.7, k: 'звезда', s: this.rnd(), g: 150 }); }
    }
    if (on(26, 31.8, t)) { if (!q.x) q.x = [0, 0, 0]; const p: V3 = [tl[0] - 4, tl[1] + 5, tl[2] - 26]; q.x = mixV(q.x, p, 0.25); q.q.to.pitch = 0.5; q.L.run = 1; q.L.legs += 0.3; this.see(0, null); q.q.to.eye = 1.3; }
    if (on(28.6, 32, t)) { const k = ease(28.6, 32, t); this.k ||= this.g[2]; this.air = 1 - ease(31.6, 32, t); this.j.stop([mix(RIDE[0], HOME[0], k) + Math.sin(t * 2.2) * 6 * (1 - k), mix(RIDE[1], HOME[1], k), this.k * (1 - k) + Math.sin(k * Math.PI) * 10]); fly(); this.look([0, 80, 0]); this.lids(0.1); g.smile = 1.8; this.reach(0, add(this.B.sh[0], [-15, 8, 4 + Math.sin(t * 6) * 4]), 0); }
    if (e(31.8)) { q.j.stop([...q.x!]); q.j.g[2] = Math.max(0, q.x![2]); q.x = null; q.j.to([4, 46, 0], 12, 0.42, 99, 0.02); q.j.to(LH, 8, 0.36, 99); } if (e(32)) { this.j.stop([...HOME]); this.dust(HOME, 8, 14); this.s.hit('z', -60); }
    if (on(32, 34.4, t)) { this.air = 0; this.lids(1); g.hp = -0.25; g.hr = 0.12; g.smile = 1.6; this.ears(0.3); } if (e(33)) this.snore(this.near(6, -14, 18));
    if (on(34.4, 38, t)) { const P: V3 = add(this.B.sh[0], [-4, 19, -1]); this.reach(0, P, t < 35.3 ? 1 : 0, [0.2, 0.6, 0.7]); this.look(t < 34.9 ? null : t < 36.6 ? add(this.P.hands[0], [0, 0, 8]) : [-30, 30, 130]); this.lids(t < 35 ? 0.4 : 0.02); g.pup = t > 35.3 ? 0.8 : 0.3; g.mouth = on(35.4, 36.4, t) ? 0.35 : 0; g.smile = 1.6; this.see(0, this.gift ?? this.B.hc); q.q.to.eye = 1.2;
      this.gift = t < 35.3 ? null : t < 36.6 ? add(this.P.hands[0], [0, 3, 9 + Math.sin(t * 5)]) : add(this.P.hands[0], [Math.sin((t - 36.6) * 5) * 8, 0, 9 + (t - 36.6) ** 2 * 90]); if (t > 36.6 && this.rnd() < 0.8 && this.gift) this.stars(this.gift, 1, 8, 0.5, 10); if (t > 37.5) this.gift = null; }
  }
  private bed(i: number): V3 { return [10 + i * 18.6, -150, 11 - i * i * 0.35]; }
  /** Зонт на носу. */
  private nose(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, q = this.flock[0], N = this.near(21, 0, -2), bal = (k: number): V3 => norm([Math.sin(t * 2.3) * 0.16 * k + Math.sin(t * 5.1) * 0.05, 0.12, 1]);
    if (t < 0.8) { this.look(null); g.z = t > 0.45 ? 16 : 23; g.smile = 1.8; } if (e(0.8)) this.s.hit('z', 60);
    if (on(0.8, 1.9, t)) { const k = (t - 0.8) / 1.1, a = k * TAU + 0.4 * (1 - k), h0 = add(this.P.hands[1], [0, 0, 2]), p = mixV(h0, add(N, [0, 0, 6]), k); this.uFree = { o: [p[0] + Math.sin(k * Math.PI) * 10, p[1] + Math.sin(k * Math.PI) * 16, p[2] + Math.sin(k * Math.PI) * 34], d: norm([Math.sin(a), 0.12, Math.cos(a)]), k: clamp(k * 6), grip: mix(20, 0, k) }; this.look(this.uFree.o); this.reach(1, add(this.B.sh[1], [14, 12, 10]), 0); this.lids(0); }
    if (on(1.9, 6.1, t)) { const d = bal(1 + (t - 1.9) * 0.35), w = d[0]; this.uFree = { o: add(N, [0, 1, 5]), d, k: 1, grip: 0 }; g.z = 17; g.x = w * 34; g.lean = w * -0.6; g.ro = -w * 0.7; g.hp = 0.3; g.hy = 0; g.gx = 0; g.gy = 1; this.lids(0.05); g.smile = t > 3 ? 2 : 0.6; this.reach(0, add(this.B.sh[0], [-19, 5, -2 - w * 26]), 0); this.reach(1, add(this.B.sh[1], [19, 5, -2 + w * 26]), 0); this.ears(0.1 + w); g.tq = w * 3; }
    if (e(2.8)) q.j.to([36, 26, 0], 7, 0.26, 16); if (on(3.4, 6, t)) { this.see(0, this.B.hc); q.q.to.yaw = 0.7; q.q.to.eye = 1.1; } if (on(5, 6, t)) { const k = ease(5, 5.9, t); q.q.to.hp = 0.5 * k; q.q.to.mouth = 0.5 * k; q.q.to.eye = 0.3; q.q.to.s = 1 + 0.18 * k; } if (e(6)) { q.q.hit('hp', -14); q.q.hit('sq', 6); this.bell = 1.5; const m = add(q.L.p, [-14, 6, 18]); this.grains(m, [-90, 10, 14], 14, 40, 0.6, 30); this.s.hit('x', -40); this.s.hit('ro', 2.4); } if (on(6, 6.4, t)) { q.q.to.eye = 0; q.q.to.mouth = 0.8; q.q.to.hp = -0.6; }
    if (on(6.1, 9.2, t)) { const k = ease(6.1, 6.6, t), hd = this.B.head, up = 1 - ease(8.7, 9.1, t), o = add(this.B.hc, hd.u, mix(56, 23, k) + (1 - up) * 20); this.uFree = { o: mixV(add(N, [Math.sin(k * 3) * 14, 6, 50 * (1 - k)]), add(o, [0, 0, Math.sin(k * Math.PI) * 14]), k), d: norm(mixV(bal(2.4), hd.u, k)), k: 1, grip: 45, size: mix(1, 1.5, k), cut: 45 * k }; g.open = 1; this.ears(1.2 * k, 0.1); g.hp = -0.05; g.mouth = on(6.6, 7, t) ? 0.4 : 0; g.smile = 0; }
    if (on(6.8, 8.6, t)) { g.hy = Math.sin(t * 5) * 0.5; this.reach(0, add(this.B.sh[0], [-9 + Math.sin(t * 7) * 5, 20, -2]), 0); this.reach(1, add(this.B.sh[1], [9 + Math.sin(t * 7) * 5, 20, -4]), 0); } if (on(8.6, 9.2, t)) { this.reach(0, this.near(12, 21, 4), 0.5); this.reach(1, this.near(12, -21, 4), 0.5); this.look(null); this.lids(0.2); g.smile = 1; }
    if (on(9.2, 9.8, t)) { const k = ease(9.2, 9.8, t), h = add(this.P.hands[1], this.hd[1], 2.6), o = add(this.B.hc, [0, 0, 43]); this.uFree = { o: add(mixV(o, h, k), [Math.sin(k * 3.14) * 24, 8, Math.sin(k * 3.14) * 18]), d: norm(mixV([0, 0, 1], CARRY, k)), k: 1, grip: mix(45, 15, k), size: 1, cut: 45 * (1 - ease(9.2, 9.4, t)) }; g.open = t < 9.4 ? 1 : 0; this.look(q.L.p); this.reach(1, add(this.B.sh[1], [12, 14, -4]), 1); } if (e(9.8)) this.uFree = null; q.L.joy = on(6.8, 9.6, t) ? 1 : 0; if (on(6.8, 9.6, t)) q.q.to.sq = Math.max(0, Math.sin(t * 13)) * 0.5; if (t > 9.8) { this.look(q.L.p); this.lids(0.6); g.smile = 0.4; } if (e(9.5)) q.j.to(LH, 8, 0.28, 20);
  }
  /** Зевок бежит по кругу: Шмыг, барашек, луна, зритель. */
  private yawn(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, q = this.flock[0]; if (t < 3) { const k = ease(0.3, 1, t) * (1 - ease(2, 2.7, t)); g.mouth = k; this.lids(mix(0.4, 1, k)); g.hp = 0.3 * k; g.bend = -0.16 * k; this.ears(0.45 * k, 0.4 * k); g.hz = 2 * k; this.reach(0, t < 2 ? add(this.B.sh[0], [-16, 6, 14 * k]) : this.near(20, 6, -12), 0.8 - k * 0.7); this.uTo = [0.75, 0.05, 0.66]; g.smile = 0; g.ts = k * 0.4; }
    if (on(2.4, 5.2, t)) { const k = ease(3.4, 3.9, t) * (1 - ease(4.6, 5.1, t)); this.look(q.L.p); this.lids(0.45); g.smile = 1.6; this.see(0, t < 3.2 ? this.B.hc : null); q.q.to.eye = t < 3.3 ? 1.25 : 1 - k; if (on(2.6, 3.4, t)) q.q.to.hy += Math.sin(t * 40) * 0.12; q.q.to.mouth = k; q.q.to.hp = 0.4 * k; q.q.to.s = 1 + k * 0.12; }
    this.face = { l: on(4.6, 4.9, t) ? 0.3 : 0, r: 0, mouth: on(4.8, 6.4, t) ? Math.sin((t - 4.8) / 1.6 * Math.PI) : 0, look: 0 }; if (on(4.8, 6.2, t)) { this.look([-70, -10, 92]); this.lids(0.4); this.moonAt = [0, Math.sin((t - 4.8) / 1.4 * Math.PI) * 4]; }
    this.lids2 = on(6, 7.3, t) ? Math.sin((t - 6) / 1.3 * Math.PI) * 0.62 : 0; if (t > 6.2) { this.look(null); g.smile = 2; this.lids(0.5); g.happy = on(7.3, 8.2, t) ? 1 : 0; g.hr = 0.16; q.q.to.eye = 1.1; } if (e(7.6)) { q.j.to([66, 24, 0], 12, 0.32, 99); this.bell = 1; }
  }
    private small(): void {
    const t = this.T - this.little0, g = this.s.to; if (this.little === 'слушает' && on(0.4, 3, t)) { g.earL = Math.sin(t * 5) * 0.16; g.earR = on(1.2, 2.2, t) ? 0.3 : 0; this.look([-90, 40, 60], 0.8); this.lids(0.2); }
    if (this.little === 'чешется' && on(0.4, 2.8, t)) { g.hr = 0.3; this.reach(0, this.near(4, 19 + Math.sin(t * 24) * 1.6, 8 + Math.cos(t * 24) * 2), 0.8); g.lidL = 0.95; g.lidR = 0.7; g.smile = 1.6; }
    if (this.little === 'светлячок' && on(0.3, 3.2, t)) { const a = t * 2.2; this.look([this.B.hc[0] + Math.sin(a) * 40, 60, 60 + Math.sin(a * 2) * 14]); this.lids(0.15); g.smile = 1.5; }
  }

  // ——— что показать ———
  bodies(): Body[] {
    const out: Body[] = [], dz = -this.drop / 1.75; let hero = this.gone ? [] : starry(heroPrims(this.P, this.B), this.wave, this.T); if (this.pinch > 0.05 && !this.gone) hero = hero.concat(); out.push({ ink: INK, prims: hero });
    out.push({ ink: INK, prims: this.gone && !this.uFree ? [] : umbPrims(this.U) }); if (this.whale) out.push({ ink: INKW, prims: whalePrims(this.whale) });
    this.flock.forEach((s) => out.push({ ink: INKW, prims: Math.abs(s.L.p[0]) < 160 ? lambPrims(s.L) : [] }));
    out.push({ ink: INKW, prims: this.drop < 200 ? fencePrims([FENCE[0], FENCE[1], dz + 2.4], 1.15, 0) : [] }); out.push({ ink: INKW, prims: this.drop < 200 ? lampPrims([LAMP[0], LAMP[1], dz + 2.4], Math.sin(this.T / ROUND * TAU) * 0.6, this.lampOn) : [] });
    return out;
  }
  proxies(): Prim[] { if (this.gone) return []; const c = this.cape.p, out: Prim[] = [], m = CREAM as never; for (const i of [1, 4, 6, 8, 11]) for (let j = 1; j + 3 < NV; j += 3) out.push(cone(c[j * NU + i], c[(j + 3) * NU + i], 3, 3, m)); if (this.U.open > 0.6) for (const q of umbQuads(this.U)) if (out.length < 90 && q.uv[0][1] > 0.3) out.push(cone(q.p[0], q.p[2], 2.6, 2.6, m)); return out; }
  meshes(): Mesh[] { const out: Mesh[] = []; if (!this.gone) out.push({ quads: sheet(this.cape.p, NU, NV), skin: capeSkin(this.T), ink: INK, id: 60 }); if (!this.gone || this.uFree) out.push({ quads: umbQuads(this.U), skin: umbSkin, ink: INK, id: 61 }); return out; }
  threads(): Thread[] { return this.gone ? [] : whiskers(this.P, this.B).map((p) => ({ p, c: CREAM[3], slack: 6 })); }
  /** Облака-подушки высоко над долиной и ветер из звёзд. */
  sky(px: Px): void {
    if (this.drop < 60) return; const dy = Math.round(this.drop) - UP; for (let i = 0; i < 7; i++) { const sp = 34 + (i % 3) * 26, w = 34 + h2(i, 7) * 34, x = W + 90 - ((this.T * sp + h2(i, 8) * 600) % (W + 180)), y = 30 + (i * 37 % 7) * 34 + dy; for (let v = -16; v <= 8; v++) for (let u = -w; u <= w; u++) { const X = Math.round(x + u), Y = y + v; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; let d = 9; for (let k = 0; k < 5; k++) { const c = (k / 4 - 0.5) * 1.25 * w, r = (9 + h2(i, k + 20) * 5) * (1.15 - Math.abs(k - 2) * 0.24) * (w / 48); d = Math.min(d, hyp(u - c, (v - 2) * 1.2) - r); } if (d < 0 && v < 7) px.set(X, Y, d > -1.2 && v < 3 ? SKY[5 + (i % 3 > 1 ? 1 : 0)] : SKY[clamp(Math.floor(3.6 + (i % 3) * 0.7 - (v + 8) / 8 + (bay(X, Y) - 0.5) * 0.9), 2, 5)]); } }
    for (let i = 0; i < 16; i++) { const l = 8 + h2(i, 31) * 16, x = W + 30 - ((this.T * (150 + h2(i, 32) * 120) + h2(i, 33) * 500) % (W + 60)), y = Math.floor(h2(i, 34) * H) + dy; for (let k = 0; k < l; k++) px.set(Math.round(x + k), y, k < 2 ? CREAM[3] : SKY[k < l / 2 ? 6 : 5]); }
  }
  over(px: Px): void {
    for (const b of this.bits) {
      const q = project(b.p), x = Math.round(q[0]), y = Math.round(q[1]), z = len(sub(b.p, CAM)), k = b.t / b.life; if (x < 0 || y < 0 || x >= W || y >= H || q[2] < 5 || px.z[y * W + x] < z - 4) continue;
      if (b.k === 'пыль' || b.k === 'пух') { const r = b.k === 'пух' ? (k < 0.7 ? 2 : 1) : k < 0.5 ? 1 : 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r + 0.5) px.set(x + u, y + v, b.k === 'пух' ? CREAM[u + v < 1 ? 3 : 1] : SKY[u + v < 0 ? 7 : 6]); continue; }
      const r = b.k === 'песок' ? (q[3] > 5 ? 4 : q[3] > 2.6 ? 3 : q[3] > 2 ? 2 : b.s > 0.45 && k < 0.7 ? 1 : 0) : k < 0.45 ? (b.s > 0.6 ? 3 : 2) : k < 0.8 ? 1 : 0; px.set(x, y, MOON[4]); for (let i = 1; i <= r; i++) for (const [u, v] of [[i, 0], [-i, 0], [0, i], [0, -i]]) px.set(x + u, y + v, MOON[i === r ? 2 : 3]);
    }
    for (const f of this.prints) { const c = f.t < 2.4 ? 3 : 1; if (f.t < 0.1) continue; const q = project(add(f.p, [f.a * 3, 0, 0.3])); for (let v = -4; v <= 4; v++) for (let u = -6; u <= 6; u++) { const X = Math.round(q[0]) + u, Y = Math.round(q[1]) + v; if (hyp(u / 5.6, v / 3.2) < 1 && (f.t < 2.9 || (u + v) & 1)) px.set(X, Y, MOON[hyp(u / 5.6, v / 3.2) < 0.6 ? c : c - 1]); } for (const u of [-6, 0, 6]) for (const a of [0, 1]) { px.set(Math.round(q[0]) + u + a, Math.round(q[1]) + 5, MOON[c]); px.set(Math.round(q[0]) + u + a, Math.round(q[1]) + 6, MOON[c - 1]); } }
    if (this.pinch > 0 && !this.gone) { const q = project(add(this.P.hands[0], this.hd[0], 4.6)), x = Math.round(q[0]), y = Math.round(q[1]), f = 5 + Math.sin(this.T * 14) * 1.5; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (Math.abs(u) + Math.abs(v) < 4) px.set(x + u, y + v, Math.abs(u) + Math.abs(v) < 2 ? MOON[4] : MOON[3]); for (let i = 4; i < f + 2; i++) for (const [u, v] of [[i, 0], [-i, 0], [0, i], [0, -i]]) px.set(x + u, y + v, MOON[2]); }
    if (this.gift) { const q = project(this.gift), x = Math.round(q[0]), y = Math.round(q[1]); for (let v = -11; v <= 11; v++) for (let u = -11; u <= 11; u++) if (star(u, -v, 9)) px.set(x + u, y + v, star(u, -v, 7) ? MOON[u + v < 0 ? 4 : 3] : MOON[1]); for (const a of [0, 1, 2, 3]) for (let i = 10; i < 13 + Math.sin(this.T * 6) * 2; i++) px.set(Math.round(x + Math.cos(a * 1.571 + 0.78) * i), Math.round(y + Math.sin(a * 1.571 + 0.78) * i), MOON[3]); }
    { const t = this.T - this.numT; if (this.num && t < 1.3) { const k = clamp(t / 0.18), r = 4, D = DIGIT[this.num - 1], x0 = 262, y0 = Math.round(88 - this.num * 9 - k * 10); for (const [o, c] of [[1, 0], [0, 1]] as const) for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (D[j][i] === '#') for (let v = -o; v < Math.max(1, r) + o; v++) for (let u = -o; u < Math.max(1, r) + o; u++) px.set(x0 + i * 4 + u, y0 + j * 4 + v, c ? MOON[j < 2 ? 4 : j < 5 ? 3 : 2] : INKW); } }
    if (this.lids2 > 0.01) eyelids(px, this.lids2);
    for (const z of this.zz) { const q = project(add(z.p, [Math.sin(z.t * 3) * 4 + z.t * 7, 0, z.t * 14])), r = Math.round((2 + z.t * 1.6) * z.s), x0 = Math.round(q[0]), y0 = Math.round(q[1]); for (const [c, d] of [[INKW, 1], [CREAM[3], 0]] as const) for (let i = -r; i <= r; i++) for (const [u, v] of [[i, -r], [i, r], [-i, i]]) { if (d) { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set(x0 + u + a, y0 + v + b, c); } else px.set(x0 + u, y0 + v, c); } }
  }
  marks(): Record<string, V3> { return { голова: this.B.hc, тело: this.P.o, лапаЛ: this.P.hands[0], лапаП: this.P.hands[1], хвост: this.tail.p[14] }; }
  feet(): V3[] { const up = this.air > 0.01 || this.seat > 0.01 || this.j.u >= 0 || this.gone || this.g[2] > 0.5; return this.P.feet.map((p): V3 => (up ? [p[0], p[1], 99] : p)); }
  back(): void {}
}
const DIGIT = [['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'], ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'], ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'], ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.']];
/** Веки зрителя. */
function eyelids(px: Px, k: number): void { for (let x = 0; x < W; x++) { const u = (x - W / 2) / (W / 2), b = u * u, top = H * k * 0.62 * (1 + (1 - k) * -b * 0.35) - b * 18 * (1 - k), bot = H - H * k * 0.42 * (1 - (1 - k) * b * 0.4) + b * 10 * (1 - k); for (let y = 0; y < H; y++) { if (y > top && y < bot) continue; const d = y <= top ? top - y : y - bot; px.set(x, y, d < 2 ? INKW : d < 5 ? SKY[4] : d < 7 ? INKW : SKY[y <= top ? 1 : 0]); } if (x % 17 === 0 && top > 4) for (let i = 0; i < 13; i++) { const X = Math.round(x + u * i * 0.9), Y = Math.round(top + i); for (let w = 0; w <= (13 - i) / 6; w++) px.set(X + w, Y, INKW); } } }
const capeSkin = (T: number): Skin => (u, v, front, k, p) => {
  if (u < 0.022 || u > 0.978 || v > 0.95) return MOON[Math.min(3, k)]; const X = (u - 0.5) * (36 + v * 40), Z = v * LEN;
  if (!front) { const a = h2(Math.floor(X / 1.8) + 90, Math.floor(Z / 1.8)); return a > 0.93 && Math.sin(T * Math.PI + a * 700) > -0.2 ? MOON[4] : SKY[Math.min(4, k + 1)]; } void p;
  return quilt(X / 9.4 + 40.5, Z / 9.4 + 20, k + 0.4, Math.floor(X), Math.floor(Z), 11);
};
void cross; void LUNA; void hex;
