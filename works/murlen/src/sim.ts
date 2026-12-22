// Жизнь Мурлена. Он хочет одного: чтобы ахнули. Мешает кролик, хозяин цилиндра.
import type { Px } from '../engine/draw';
import type { Body, Life } from '../engine/frame';
import { add, at, basis, CAM, clamp, cone, cross, dot, ell, H, hex, hyp, inv, len, mix, mixV, norm, project, rng, sub, W, type M3, type Prim, type RGB, type V3 } from '../engine/all';
import { Feet, Rope, Springs } from '../engine/move';
import { press, putElbow, putHand } from '../engine/solid';
import { bunPrims, dovePrims, doveQuads, HAT, hatPrims, MICE, MOUSE_INK, mousePrims, wandPrims, type Bun, type Dove, type Hat, type Mouse } from './cast';
import { ARM, bones, carry, grow, hatSeat, heroPrims, INK, pole, whiskers, type Bones, type Pose } from './hero';
import { Cloth, sheet, type Mesh, type Quad, type Skin } from './mesh';
import type { Thread, View } from './stage';
import { cardQuad, cardSkin, Chain, cheese, coin, hoop, mouseTip, night, starMouse, type StarMouse, Portrait, rose, shears, suit } from './props';
import { moon, LUNA, GOLD, h2, NIGHTS, ROUND, star, TABLE } from './world';

export const HX = 12;
const DEF = {
  x: [HX, 4.2, 0.95], y: [4, 4, 0.95], z: [31, 9, 0.62], yaw: [0, 6, 0.85], pi: [0, 7, 0.75], ro: [0, 7, 0.75], bend: [0, 9, 0.6], lean: [0, 8, 0.6], tw: [0, 8, 0.7],
  hy: [0, 9, 0.75], hp: [0, 10, 0.65], hr: [0.06, 9, 0.6], hz: [0, 10, 0.6], gx: [0, 24, 0.9], gy: [0, 24, 0.9], lidL: [0.34, 24, 0.9], lidR: [0.34, 24, 0.9], pup: [0.3, 12, 0.7],
  happy: [0, 26, 0.95], brL: [0.25, 15, 0.6], brR: [0.75, 15, 0.6], brA: [0, 14, 0.8], mouth: [0, 18, 0.7], smile: [1, 12, 0.8], tongue: [0, 18, 0.8], puff: [0, 14, 0.5], earL: [0, 16, 0.45], earR: [0, 16, 0.45], earB: [0, 14, 0.6], fluff: [0, 13, 0.5],
  sl: [9, 9, 0.9], sr: [-9, 9, 0.9], tl: [0, 14, 0.8], tr: [0, 14, 0.8], tq: [0, 6, 0.7], ts: [0, 4, 0.8], glow: [0, 26, 0.95], wh: [0, 11, 0.4],
  af: [9, 11, 0.72], as: [29, 11, 0.72], au: [16, 11, 0.72], bf: [17, 11, 0.72], bs: [-21, 11, 0.72], bu: [25, 11, 0.72], pa: [0.1, 14, 0.8], pb: [0, 14, 0.8], ca: [0.8, 16, 0.8], cb: [1, 16, 0.8],
} as const;
type Key = keyof typeof DEF;
const TAU = Math.PI * 2, NU = 17, NV = 13;
const ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const on = (a: number, b: number, t: number) => t >= a && t < b;
const NAVY = ['#0c1038', '#1a2466', '#2d45a4', '#5f86dc'].map(hex);
const A = 1.35, R0 = 33, LEN = 57;
const collar = (i: number): [number, number] => { const a = 1.22 + (i / (NU - 1)) * (TAU - 2.44); return [Math.cos(a) * 11 - 0.6, Math.sin(a) * 13.8]; };

/** Номера: сколько секунд длится каждый. */
export const ACTS: Record<string, number> = { платки: 16.6, голуби: 15.6, карта: 15, левитация: 18.6, исчез: 15, ночь: 23.6, монета: 10.6, браво: 9.6 };
interface Bit { p: V3; v: V3; t: number; life: number; k: 'искра' | 'пыль' | 'звезда' | 'лепесток'; s: number; g: number }
interface Bird extends Dove { a: number; mode: number; t0: number }
const lerpM = (a: M3, b: M3, k: number): M3 => { const u = norm(mixV(a.u, b.u, k)), f0 = mixV(a.f, b.f, k), f = norm(add(f0, u, -dot(f0, u))); return { f, s: cross(u, f), u }; };
const axes = (u0: V3, f0: V3): M3 => { const u = norm(u0), f = norm(add(f0, u, -dot(f0, u))); return { f, s: cross(u, f), u }; };
const YAW = (i: number) => [0.75, -0.5, 0.95, 0.1, -0.85, 0.6, -0.8][i];
const VX = -21;
const TOP = 45, TX = TABLE[0], TY = TABLE[1];
const HAT_TABLE: Hat = { c: [TX + 1, TY - 2, TOP + 25], m: axes([0, -Math.sin(0.34), -Math.cos(0.34)], [0, 1, -0.35]) };
const HOME: V3 = [HX, 4, 0];

export class Murlen implements Life, View {
  T = 0; now = 'ждёт'; log: string[] = []; shade: RGB = [1, 1, 1]; flash = 0; home = false; leap = false; noMoon = false; shift: [number, number] = [0, 0];
  private n = 0; private s = new Springs<Key>(DEF as never); private rnd: () => number;
  private P!: Pose; private B!: Bones; private ft: Feet; private tail: Rope; private cape: Cloth;
  private hd: [V3, V3] = [[0, 1, 0], [0, 1, 0]]; private hdTo: [V3 | null, V3 | null] = [null, null]; private ea = [0, 0]; private push: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  private hat: Hat = { c: [0, 0, 100], m: basis(0) }; private hatK = 0; private hatX: Hat | null = null; private hatGrip = 0; private open = 0;
  private wand: V3 = [0.3, 0.3, 0.9]; private wandTo: V3 = [0.42, 0.3, 0.86]; private wandIn = 1; private wandG = 0;
  private hold = new Map<number, V3>(); private pinK = 1; private wind: V3 = [0, 0, 0]; private mice: Mouse[]; private mood = 'тихо'; private moodT = 0;
  private blink = -1; private blinkAt = 50; private act = ''; private at0 = 0; private bag: string[] = []; private next = ''; private little = ''; private little0 = 0;
  private bits: Bit[] = []; private gone = false; private tiny: { k: number; off: V3; cut: number } | null = null; private lie = 0; private lieFeet: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  private bun: Bun = { c: [0, 0, 0], m: basis(Math.PI / 2), s: 1, ear: [0, 0], lid: 0.35, gx: 0, brow: 0.8, mouth: 0, paws: null, body: 0, chew: 0 }; private bunK = 0; private bunYaw = 0; private bunOn = false;
  private chain: Chain | null = null; private pins = new Map<number, V3>(); private birds: Bird[] = [];
  private cards: { c: V3; m: M3; w: number; h: number; s: number; big?: boolean }[] = []; private faces: Portrait[] = []; private face = 0; private face2 = 0;
  private ringAt: V3 | null = null; private cut: { o: V3; d: V3; a: number } | null = null; private string: V3[] | null = null; private coinAt: { c: V3; m: M3 } | null = null;
  private roses: { p: V3; v: V3; d: V3; st: number }[] = []; private chz: { p: V3; v: V3; m: M3; st: number } | null = null;
  private nr = 0; private sm: StarMouse | null = null; private bites = [0, 0, 0, 0]; private patch: { a: [number, number]; b: [number, number]; t: number }[] = []; private fan = 0; private wrap = 0; private mo = { x: LUNA.x, y: LUNA.y, r: LUNA.r };
  constructor(seed: number) {
    this.rnd = rng(seed);
    this.ft = new Feet([[HX - 9, 5, 0], [HX + 9, 5, 0]], [0, 1], 4.5, 0.2, 5);
    this.tail = new Rope([HX, -6, 30], 13, 5.6, 0.86);
    this.mice = MICE.map(([x, y, z, s, tint, hat], i) => ({ x, y, z, s, tint, hat, yaw: YAW(i), nod: 0, ears: 0, clap: 0, arms: 0, hop: 0 }));
    this.P = this.pose(); this.B = bones(this.P);
    this.cape = new Cloth(NU, NV, (i, j) => { const a = (i / (NU - 1) - 0.5) * A, r = R0 + (j / (NV - 1)) * LEN; return [Math.sin(a) * r, Math.cos(a) * r]; }, (i, j) => { const c = collar(i), p = at(this.B.cc, this.B.chest, [c[0] * (1 + j * 0.08), c[1] * (1 + j * 0.08), 9]); return [p[0], p[1], Math.max(2, p[2] - j * 4.3)]; });
    for (let i = 0; i < 120; i++) this.body(1 / 24);
  }
  private pose(): Pose {
    const q = this.s.now, br = Math.sin((this.T / ROUND) * TAU), o: V3 = [q.x, q.y, q.z + br * 0.7], b = this.blink < 0 ? 0 : Math.sin(clamp(this.blink) * Math.PI) * 1.2, m = this.hip(), L = this.lie, foot = (i: number): V3 => L > 0.001 ? mixV(this.ft.f[i].p, at(o, m, this.lieFeet[i]), L) : this.ft.f[i].p;
    return { o, yaw: Math.PI / 2 + q.yaw, pi: q.pi, ro: q.ro, bend: q.bend + br * 0.012, lean: q.lean, tw: q.tw, hy: q.hy, hp: q.hp - br * 0.015, hr: q.hr, hz: q.hz, feet: [foot(0), foot(1)], tip: [clamp(q.tl), clamp(q.tr)], toe: [0.34, -0.34], lidL: clamp(Math.max(q.lidL, b)), lidR: clamp(Math.max(q.lidR, b)), gx: clamp(q.gx, -1, 1), gy: clamp(q.gy, -1, 1), pup: clamp(q.pup), happy: q.happy, brL: q.brL, brR: q.brR, brA: q.brA, mouth: clamp(q.mouth), smile: q.smile, tongue: clamp(q.tongue), puff: q.puff, earL: q.earL, earR: q.earR, earB: q.earB, fluff: Math.max(0, q.fluff), hands: [this.hand(0, o), this.hand(1, o)], hd: this.hd, curl: [clamp(q.ca), clamp(q.cb)], pads: [clamp(q.pa), clamp(q.pb)], elb: null, tail: this.tail.p, glow: q.glow, mono: 0, wh: q.wh, scale: 1 };
  }
  private hip(): M3 { return basis(Math.PI / 2 + this.s.now.yaw, this.s.now.pi, this.s.now.ro); }
  private hand(i: number, o: V3): V3 { const q = this.s.now; return at(o, this.hip(), i ? [q.bf, q.bs, q.bu] : [q.af, q.as, q.au]); }
  private set(k: Key, v: number): void { this.s.now[k] = v; this.s.to[k] = v; this.s.v[k] = 0; }

  // ——— тело ———
  private body(dt: number): void {
    this.s.step(dt); const q = this.s.now, m = this.hip();
    const fh = (s: number, y: number): V3 => [q.x - Math.cos(q.yaw) * s, q.y + 3 + y - Math.sin(q.yaw) * s, 0];
    const dn = this.ft.step(dt, [fh(q.sl, 1), fh(q.sr, -1)], [this.s.v.x * 0.5, this.s.v.y * 0.5, 0]); void dn;
    this.P = this.pose(); this.B = bones(this.P);
    const root = at(this.P.o, m, [-8, 2, 0]); this.tail.step(dt, root, (i) => { const goal = this.tailAt(root, i), d = sub(goal, this.tail.p[i]); return [d[0] * 95, d[1] * 95, d[2] * 95 + 300]; });
    for (const p of this.tail.p) if (p[2] < 4.5) p[2] = 4.5; this.P.tail = this.tail.p; this.arms(); this.putHat(); this.cloth(dt);
  }
  private tailAt(root: V3, i: number): V3 { const q = this.s.now, T = this.T; let p: V3 = [0, 0, 0]; for (let j = 1; j <= i; j++) { const k = j / 12, a = -0.35 + k * (1.9 + q.tq) + Math.sin(k * 6.2) * 0.55 + Math.sin(T / ROUND * TAU - k * 2.6) * 0.22 * k + q.ts * Math.sin(T * 8 - k * 3) * 0.6 * k; const L = clamp(q.ro); p = add(p, [5.6 * mix(Math.cos(a), -0.75, L), -2.2 * (1 - k), 5.6 * mix(Math.sin(a), -0.55 + k * 0.9 + Math.sin(T * 1.6 - k * 3) * 0.3, L)]); } p = add(root, p); return [p[0], p[1], Math.max(p[2], 6)]; }
  /** Цилиндр: 0 — на голове, 1 — на столе дыркой к зрителю; по дороге его держит левая лапа. */
  private putHat(): void {
    if (this.hatX) { this.hat = this.hatX; return; }
    const a = hatSeat(this.B), k = this.hatK; if (k <= 0) { this.hat = a; return; }
    if (k >= 1) { this.hat = HAT_TABLE; return; }
    const mid: V3 = add(mixV(a.c, HAT_TABLE.c, 0.5), [0, 16, 13]), c = mixV(mixV(a.c, mid, k), mixV(mid, HAT_TABLE.c, k), k), side = axes([-0.35, -0.94, 0.1], [0, 0.1, 1]), m = k < 0.5 ? lerpM(a.m, side, ease(0, 0.5, k)) : lerpM(side, HAT_TABLE.m, ease(0.5, 1, k)), w = Math.min(1, 4 * k * (1 - k) * 1.6);
    this.hat = { c, m }; const d = sub(add(this.P.hands[0], this.hd[0], 5), this.brim()); this.hat = { c: add(c, d, w * 0.9), m };
  }
  /** Место на полях, за которое берётся лапа. */
  private brim(i = 0): V3 { const { c, m } = this.hat, d = sub(this.B.sh[i], c), q = norm(add(d, m.u, -dot(d, m.u))); return add(c, q, 17.5); }
  private arms(): void {
    const P = this.P, B = this.B, all = heroPrims(P, B), hard = all.filter((p) => ['голова', 'монокль', 'тело', 'бант', 'ногаЛ', 'ногаП'].includes(p.g!)), E: [V3, V3] = [[0, 0, 0], [0, 0, 0]], head = hard.filter((p) => p.g![0] !== 'н');
    const table: Prim[] = [{ ...ell([TX, TY, 22], basis(0), [22, 22, 24], [] as never) }]; hard.push(...table);
    for (const i of [0, 1]) {
      const h = P.hands[i]; let q = putHand(h, B.sh[i], ARM * 2 - 0.4, 6.6, hard), e = { a: this.ea[i], e: q };
      for (let n = 0; n < 5; n++) { // предплечье тоже не входит в щёку: отводим всю руку
        e = putElbow(B.sh[i], q, ARM, 6.4, pole(B, i), this.ea[i], head); let best = 0, dv: V3 = [0, 0, 0];
        for (const t of [0.15, 0.35, 0.55, 0.75, 0.92]) for (const o of head) { const v = mixV(e.e, q, t), z = press(o, v, 5.4); if (z && z.d > best) { best = z.d; dv = [z.n[0] * z.d, z.n[1] * z.d, z.n[2] * z.d]; } }
        if (best < 0.4) break; q = putHand(add(q, dv, 1.15), B.sh[i], ARM * 2 - 0.4, 6.6, hard);
      }
      this.push[i] = mixV(this.push[i], sub(q, h), 0.42); P.hands[i] = add(h, this.push[i]);
      e = putElbow(B.sh[i], P.hands[i], ARM, 6.4, pole(B, i), this.ea[i], head); this.ea[i] = e.a; E[i] = e.e;
      const d = norm(sub(P.hands[i], e.e)); this.hd[i] = norm(mixV(this.hd[i], this.hdTo[i] ?? d, 0.4));
    }
    P.elb = E; P.hd = this.hd; this.wand = norm(mixV(this.wand, this.wandTo, 0.35)); this.baton(head);
  }
  /** Палочка: не вдоль собственной руки и не сквозь лицо. */
  private baton(head: Prim[]): void {
    const i = 1, f = norm(sub(this.P.hands[i], this.P.elb![i])); let w = this.wand; const b = dot(w, f); if (b < 0.15) w = norm(add(w, f, 0.15 - b));
    for (let n = 0; n < 5; n++) { const o = this.grip(w); let best = 0, dv: V3 = [0, 0, 0], at0 = 1; for (let s = -6; s <= 26; s += 4) for (const p of head) { const z = press(p, add(o, w, s), 1.8); if (z && z.d > best) { best = z.d; at0 = Math.max(9, Math.abs(s)) * Math.sign(s || 1); dv = z.n; } } if (best < 0.3) break; w = norm(add(w, dv, best / at0 * 1.1)); }
    this.wand = w;
  }
  /** Где палочка лежит в лапе: задний конец не залезает в рукав. */
  private grip(w = this.wand): V3 { const f = this.hd[1], h = this.P.hands[1]; return add(add(h, f, 3), w, 7 * Math.max(0, dot(w, f))); }
  private cloth(dt: number): void {
    const { P, B } = this, body = !this.gone && this.pinK > 0.4, caps: [V3, V3, number][] = body ? [[add(P.o, B.hip.u, -4), at(B.cc, B.chest, [0, 0, 6]), 13.4], [at(B.cc, B.chest, [0, 7, 4]), at(B.cc, B.chest, [0, -7, 4]), 10], [B.hs[0], P.feet[0], 7.4], [B.hs[1], P.feet[1], 7.4], [B.hc, B.hc, 22], ...[0, 1].flatMap((i): [V3, V3, number][] => [[B.sh[i], P.elb![i], 6.4], [P.elb![i], P.hands[i], 5.6]])] : [];
    const fan = this.fan, T = this.T, wing = (k: number): V3 => { const i = k % NU, j = (k / NU) | 0, th = 0.62 + (i / (NU - 1)) * (-Math.PI - 1.24), r = (8 + j / (NV - 1) * 62) * (1 - 0.1 * Math.abs(Math.sin(i * Math.PI / 4)) * (j / NV)) * (0.55 + 0.45 * fan); return add(B.cc, [Math.cos(th) * r, -11 - Math.sin(T * 5 + i * 0.7 + j * 0.3) * 2.4, 5 + Math.sin(th) * r * 0.92]); };
    const wr = this.wrap, coc = (k: number): V3 => { const i = k % NU, j = (k / NU) | 0, v = j / (NV - 1), a = 1.72 - (i / (NU - 1)) * (TAU + 0.35), r = 14.5 + v * 8 + Math.sin(i * 2.1) * (0.5 + v * 1.4) + (i / NU) * 1.6; return [B.cc[0] + Math.cos(a) * r, B.cc[1] + Math.sin(a) * r * 0.92, mix(B.cc[2] + 5, 2, v)]; };
    const pin = (k: number): V3 | null => { if (wr > 0 && k >= NU) return mixV(this.cape.p[k], coc(k), Math.min(1, wr * 0.4)); if (fan > 0 && k >= NU) return mixV(this.cape.p[k], wing(k), Math.min(1, fan * 0.45)); const h = this.hold.get(k); if (h) return h; if (k < NU && this.pinK > 0) { const c = collar(k), g = at(B.cc, B.chest, [c[0], c[1], 9.4]); return this.pinK >= 1 ? g : mixV(this.cape.p[k], g, this.pinK); } return null; };
    const inTable = (v: V3): V3 => { const d: V3 = [v[0] - TX, v[1] - TY, 0], l = hyp(d[0], d[1]); return v[2] < TOP + 2 && l < 22 ? [TX + d[0] * 22 / (l || 1), TY + d[1] * 22 / (l || 1), v[2]] : v; };
    this.cape.step(dt, pin, (k) => [Math.sin(this.T / ROUND * TAU + (k % NU) * 0.4) * 8 + this.wind[0], -14 * this.pinK + this.wind[1], this.wind[2]], (p, k) => {
      let v = inTable(p); for (let c = 0; c < caps.length; c++) { if (k < NU * 3 && c > 4) continue; const [a, b, r] = caps[c], d = sub(b, a), t = clamp(dot(sub(v, a), d) / (dot(d, d) || 1)), n = sub(v, add(a, d, t)), l = len(n); if (l < r) v = add(v, n, (r - l) / (l || 1)); } if (v[2] < 1.2) v = [v[0], v[1], 1.2 + ((k * 7) % 5) * 0.12]; return v;
    }, 300, 0.95);
  }

  // ——— помощники номеров ———
  private look(p: V3 | null, w = 1, head = 0.6): void {
    const g = this.s.to; if (!p) p = [CAM[0], CAM[1], CAM[2] - 16];
    const d = sub(p, this.B.hc), q = inv(this.hip(), d), yaw = clamp(Math.atan2(q[1], Math.max(q[0], 12)), -1.2, 1.2), pt = clamp(Math.atan2(q[2], hyp(q[0], q[1])), -0.7, 0.75);
    g.hy = clamp(yaw * head, -0.56, 0.56) * w; g.hp = pt * 0.7 * w; g.gx = clamp((yaw - g.hy) * 1.8, -1, 1); g.gy = clamp((pt - g.hp) * 2.4, -1, 1);
  }
  private lids(v: number): void { this.s.to.lidL = this.s.to.lidR = v; }
  private brow(l: number, r = l, a = 0): void { this.s.to.brL = l; this.s.to.brR = r; this.s.to.brA = a; }
  private ears(a: number, b = 0): void { this.s.to.earL = this.s.to.earR = a; this.s.to.earB = b; }
  private reach(i: number, p: V3, o: { curl?: number; pad?: number; dir?: V3 } = {}): void {
    const q = this.s.now, sh = this.B.sh[i], d = sub(p, sh), l = len(d), v = inv(this.hip(), sub(l > 34.5 ? add(sh, d, 34.5 / l) : p, [q.x, q.y, q.z])), g = this.s.to;
    if (i) { g.bf = v[0]; g.bs = v[1]; g.bu = v[2]; g.cb = o.curl ?? 1; g.pb = o.pad ?? 0; } else { g.af = v[0]; g.as = v[1]; g.au = v[2]; g.ca = o.curl ?? 0.3; g.pa = o.pad ?? 0; }
    if (o.dir) this.hdTo[i] = norm(o.dir);
  }
  private spark(p: V3, n: number, v = 40, life = 0.8, g = 60): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, u = this.rnd() * 2 - 1, c = Math.sqrt(1 - u * u); this.bits.push({ p: [...p], v: [Math.cos(a) * c * v, Math.sin(a) * c * v * 0.6, u * v], t: 0, life: life * (0.6 + this.rnd() * 0.7), k: 'искра', s: this.rnd(), g }); } }
  private dust(p: V3, n: number, r = 10): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU; this.bits.push({ p: [p[0] + Math.cos(a) * r * 0.5, p[1] + Math.sin(a) * r * 0.5, 2], v: [Math.cos(a) * r * 2.6, Math.sin(a) * r * 1.6, 8 + this.rnd() * 14], t: 0, life: 0.5 + this.rnd() * 0.5, k: 'пыль', s: this.rnd(), g: 10 }); } }
  private crowd(m: string): void { if (this.mood !== m) { this.mood = m; this.moodT = this.T; } }
  private tip(): V3 { return add(this.grip(), this.wand, 26); }
  /** Снять цилиндр на стол к секунде b; надеть обратно. */
  private hatOff(t: number, a = 0.3, b = 1.9): void { if (t < b + 0.3) { this.s.to.x = -5; if (t > a - 0.3 && t < b) { this.reach(0, t < a + 0.15 ? this.brim() : this.brim(), { curl: 0.5 }); this.look(t < a + 0.4 ? null : HAT_TABLE.c); this.s.to.yaw = 0.25 * ease(a, b, t); } this.hatK = ease(a, b, t); } }
  private hatBack(t: number, a: number, b: number): void { if (t < a - 0.45 || t > b + 0.4) return; const g = this.s.to; if (t < b) { this.reach(0, this.brim(), { curl: 0.5 }); g.x = mix(-5, HX, ease(a + 0.4, b, t)); g.yaw = 0.25 * (1 - ease(a, b, t)); } this.hatK = 1 - ease(a, b, t); if (t > b) { this.hatK = 0; this.reach(0, add(this.brim(), [-2, 6, 0]), { curl: 0.4 }); } }
  private rabbit(k: number, ears = 1 - k * 0.9): void { this.bunOn = k > 0.02; this.bunK = k; this.bun.ear = [ears * 0.2, ears * 0.2]; }

  private play(t: number): void {
    const g = this.s.to, e = (x: number) => t >= x && t - 1 / 24 < x, hc = this.hat.c, up = (h: number): V3 => add(this.hat.c, this.hat.m.u, -h), T = this.T;
    this.crowd(t < 0.6 ? 'тихо' : 'ждут');
    if (this.act === 'платки') {
      this.hatOff(t); const S = { a: 4.5, z: 9.1 };
      if (on(1.9, 14.6, t)) { g.x = -5; g.yaw = 0.3; }
      if (on(2, 3.5, t)) { // показывает: пусто
        const k = ease(2, 2.5, t) - ease(3.1, 3.5, t), q = 0.34 + k * 1.0; this.hatX = { c: add(HAT_TABLE.c, [2, 9 * k, 7 * k]), m: axes([0, -Math.sin(q), -Math.cos(q)], [0, 1, -0.35]) }; this.reach(0, this.brim(), { curl: 0.5 }); this.look(on(2.4, 3.2, t) ? null : hc); this.brow(1, 1.3); g.lidL = g.lidR = 0.2; this.reach(1, add(this.P.o, [40, 16, 26]), { curl: 0, pad: 1, dir: [0.7, 0.3, 0.5] }); this.wandIn = -1;
      }
      if (e(3.5)) { this.hatX = null; this.wandIn = 1; }
      if (on(3.5, 4.5, t)) { const d = t < 3.95 ? Math.sin((t - 3.5) / 0.45 * Math.PI) : Math.sin((t - 3.95) / 0.5 * Math.PI); this.look(hc); this.reach(1, [-18, 28, 74 - d * 5]); this.wandTo = norm([-1, -0.3, 0.55 - d * 0.75]); this.reach(0, add(this.brim(), [4, 6, 4]), { curl: 0.2 }); if (e(3.75) || e(4.2)) { this.spark(up(2), 12, 46); this.wandG = 1; } }
      if (e(S.a)) { this.chain = new Chain(up(-4)); this.pins.clear(); this.wandIn = -1; }
      if (this.chain && t < S.z) { // перехватывает лапами, всё быстрее
        const beats = [4.5, 5.4, 6.2, 6.85, 7.4, 7.9, 8.35, 8.75, 9.1]; let b = 0; while (b < 7 && t >= beats[b + 1]) b++; const i = b & 1 ? 1 : 0, k = ease(beats[b], beats[b + 1], t), j = 1 - i;
        const grab = up(5), pull: V3 = i ? [26, 34, 72 + (b % 3) * 5] : [-22, 36, 86], wait: V3 = j ? [-12, 26, 80] : [-26, 28, 82];
        this.reach(i, mixV(grab, pull, k), { curl: 1 }); if (k > 0.55) this.reach(j, mixV(wait, grab, ease(0.55, 1, k)), { curl: 0.2 }); else this.reach(j, wait, { curl: 0.7 });
        if (beats.some((x) => e(x)) && b < 8) { this.pins.clear(); this.pins.set(Math.max(0, this.chain.p.length - 2), [0, 0, 0]); this.held = i; }
        this.look(k < 0.5 ? hc : b > 4 ? hc : null); g.smile = 1.4; this.brow(0.8, 1.2); g.lean = i ? -0.08 : 0.08; g.ts = 0.4; if (b > 3) this.crowd('ах');
      }
      if (on(S.z, 13.35, t)) { // застряло: тянет изо всех сил, кто-то держит
        const heave = [9.7, 10.5, 11.3].reduce((a, x) => a + Math.sin(clamp((t - x) / 0.6) * Math.PI), 0), yank = ease(13, 13.25, t); if (e(S.z + 0.05)) { this.held = 2; this.pins.clear(); this.pins.set(this.chain!.p.length - 6, [0, 0, 0]); }
        this.reach(0, [-22 + heave * 5 - yank * 16, 34, 74 + yank * 3], { curl: 1 }); this.reach(1, [-10 + heave * 5 - yank * 26, 37, 71 + yank * 6], { curl: 1 });
        if (t < 11.9) { g.lean = -0.16 - heave * 0.3; g.x = -2 + heave * 5; g.sl = 13; g.sr = -13; g.z = 27 - heave * 2; this.look(hc); this.brow(0, 0, heave > 0.1 ? 0.9 : 0.3); this.lids(heave > 0.3 ? 0.62 : 0.2); g.mouth = heave > 0.3 ? 0.18 : 0; g.puff = heave * 0.7; g.smile = 0; const w = Math.sin(t * 40) * heave; this.hatX = { c: add(HAT_TABLE.c, [heave * 5 + w * 0.5, 0, Math.abs(w) * 0.6]), m: axes([-0.28 * heave, -0.33, -0.94], [0, 1, -0.35]) }; this.crowd('ждут'); }
        else { this.hatX = null; this.look(this.bun.c, 1); this.lids(0); g.pup = 0.02; this.brow(1.6, 1.6); g.fluff = 1.4; this.ears(0.2, 0.25); g.smile = 0; g.mouth = 0.1; this.crowd(t > 12.4 ? 'смех' : 'ах'); }
      }
      if (t > 11.6) { const k = ease(11.6, 12.1, t) - ease(13.9, 14.3, t); this.rabbit(k); this.bun.lid = on(12.7, 12.95, t) ? 0.9 : 0.42; this.bun.brow = 1; this.bunYaw = t < 12.5 ? -0.75 : t < 13 ? 0 : -0.5; this.bun.gx = t < 12.5 ? -0.6 : 0; if (t < 13.3) this.bun.paws = [add(up(8), [-3, 9, 0]), add(up(8), [5, 9, 1])]; else this.bun.paws = [add(up(2), [-11, 8, 0]), add(up(2), [11, 8, 0])]; }
      if (this.chain && t > 13) { if (e(13.05)) this.pins.clear(); if (t < 13.3) this.chain.suck(1); else this.chain.suck(3); if (this.chain.p.length < 5) this.chain = null; }
      if (on(13, 13.9, t)) { g.lean = 0.34 * Math.sin(clamp((t - 13) / 0.9) * Math.PI); g.x = -9; this.lids(0.95); if (e(13.1)) { this.s.hit('x', -40); this.dust([-20, 10, 0], 8); } this.crowd('смех'); }
      if (on(13.9, 14.7, t)) { this.look(null); this.lids(0.45); this.brow(0.2, 0.9); g.gx = on(14.1, 14.4, t) ? 0.9 : 0; this.crowd('смех'); }
      if (t > 14.3) { this.rabbit(0); this.bun.paws = null; if (t < 14.5) this.wandIn = 1; }
      this.hatBack(t, 14.6, 15.8); if (t > 15.2) this.crowd('хлопают');
    }
    if (this.act === 'голуби') {
      this.hatOff(t); if (on(1.9, 13.6, t)) { g.x = -5; g.yaw = 0.2; }
      if (on(2, 4.1, t)) { const a = t * 5.2, k = t < 3.6 ? 1 : 0; this.look(hc); this.reach(1, [-14 + Math.cos(a) * 6 * k, 30 + Math.sin(a) * 4 * k, 80 + Math.sin(a) * 4 * k - (1 - k) * 6]); this.wandTo = norm([-1, -0.3 + Math.sin(a) * 0.3 * k, 0.25 + Math.cos(a) * 0.25 * k - (1 - k) * 0.4]); this.brow(0.9, 1.3); this.wandG = 0.6; if (this.n % 3 === 0) this.spark(this.tip(), 1, 12, 0.7); if (e(3.8)) this.spark(up(2), 16, 50); this.reach(0, [-30, 34, 62], { curl: 0, pad: 0.6, dir: [-0.6, 0.6, 0.4] }); }
      if (on(4.1, 5, t)) { this.look(null); this.lids(0.4); g.smile = 1.5; this.reach(1, [38, 24, 66]); this.wandTo = [0.6, 0.4, 0.7]; this.reach(0, [-24, 36, 70], { curl: 0, pad: 1, dir: [-0.8, 0.5, 0.5] }); } // поклон рано: ничего нет
      if (on(5, 6.5, t)) { const k = ease(5, 5.5, t); this.look(hc); g.lean = 0.3 * k; g.bend = -0.12 * k; g.x = -13; g.hr = 0.25; this.lids(0.12); this.brow(0.4, 1, 0.3); this.reach(0, this.brim(), { curl: 0.4 }); if (on(5.9, 6.4, t)) { g.hp = -0.35; g.mouth = 0.12; } }
      if (e(6.5)) { this.birds = Array.from({ length: 10 }, (_, i) => ({ p: up(-8), d: [0, 0, 1] as V3, f: i, fold: 0, s: 1.05, a: i / 10 * TAU, mode: -1, t0: 6.5 + i * 0.14 })); this.s.hit('lean', -5); this.s.hit('hp', 6); this.s.hit('x', 40); this.open = 1; }
      if (on(6.5, 7.5, t)) { this.look([-20, 40, 120]); this.lids(0); g.pup = 0.05; g.mouth = 0.6; this.ears(0.45, 0.5); g.fluff = 2; this.brow(1.7, 1.7); g.wh = 1.5; g.x = 2; this.reach(0, [-22, 26, 78], { curl: 0, pad: 1, dir: [-0.5, 0.4, 0.9] }); this.reach(1, [40, 20, 78]); if (this.n % 2 === 0) this.spark(up(4), 1, 30, 0.8); this.crowd('ах'); }
      if (on(7.5, 11.2, t)) { // дирижирует стаей
        const a = (t - 7.5) * 2.4; g.x = 6; g.yaw = 0; this.reach(1, [38 + Math.cos(a) * 10, 26, 84 + Math.sin(a * 2) * 9]); this.wandTo = norm([0.5 * Math.cos(a), 0.3, 0.9 + 0.3 * Math.sin(a * 2)]); this.reach(0, [-22 + Math.cos(a) * -8, 26, 82 + Math.sin(a * 2) * 9], { curl: 0.1, pad: 0.7, dir: [-0.6, 0.3, 0.7] }); g.hr = Math.sin(a) * 0.12; g.happy = on(8, 10.6, t) ? 1 : 0; g.smile = 1.6; g.lean = Math.sin(a) * 0.07; const b = this.birds[2]; if (b && g.happy < 0.5) this.look(b.p); this.crowd('хлопают');
      }
      if (on(11.2, 13.2, t)) { g.x = -5; g.yaw = 0.2; this.look(t > 12.5 ? null : hc); this.reach(1, [-10, 34, 82]); this.wandTo = norm([-1, 0, -0.2]); if (t > 12.5) { g.gy = 1; this.lids(0.15); this.brow(1.2, 0.4); } }
      this.flock(t); if (on(12.6, 13.4, t)) this.crowd('смех');
      this.hatBack(t, 13.4, 14.6); if (t > 14.4) this.crowd('хлопают');
    }
    if (this.act === 'карта') {
      const C = this.cards, Z = 62, Y = 44;
      if (on(0.3, 3, t)) { // пустая карта из воздуха
        this.wandIn = -1; const k = ease(0.5, 1.1, t); this.reach(1, mixV([34, 26, 50], [34, 34, 82], k), { curl: 0.55, dir: [0.1, 0.4, 0.9] }); this.look(on(0.9, 1.5, t) ? this.P.hands[1] : null); this.brow(0.6, 1.2); if (e(1)) { this.spark(add(this.P.hands[1], [0, 4, 8]), 14, 46); C.push({ c: [0, 0, 0], m: basis(0), w: 13, h: 18.5, s: 0 }); } if (C[0] && t < 2.95) { const sp = ease(1.5, 2.3, t) * TAU; C[0].c = add(this.P.hands[1], [0, 5, 13]); C[0].m = basis(Math.PI / 2 + sp + 0.1, 0.05, 0.08); }
        this.reach(0, [-24, 28, 60], { curl: 0, pad: 0.8, dir: [-0.7, 0.5, 0.3] });
      }
      if (on(2.95, 4.2, t) && C[0]) { const k = ease(2.95, 4.05, t), c0 = C[0]; if (e(2.95)) this.cardFrom = [...c0.c]; const f = this.cardFrom; c0.big = k > 0.3; c0.w = mix(13, 88, k); c0.h = mix(18.5, 124, k); c0.c = add(mixV(f, [HX, Y, Z], k), [0, 0, Math.sin(k * Math.PI) * 34]); c0.m = basis(Math.PI / 2 + k * TAU * 2, 0, (1 - k) * 0.4); this.look(c0.c); this.lids(0.1); this.reach(1, [38, 24, 90], { curl: 0, pad: 1, dir: [0.3, 0.2, 0.9] }); if (e(4.04)) { this.s.hit('z', -30); this.dust([HX - 30, Y, 0], 8); this.dust([HX + 30, Y, 0], 8); this.crowd('ах'); } }
      if (e(4.6)) { this.gone = true; this.portraits(); this.wandIn = -1; }
      const spin = (a: number, b: number, n: number) => { if (on(a, b, t) && C[0]) C[0].m = basis(Math.PI / 2 + ease(a, b, t) * TAU * n); };
      if (on(4.6, 10.6, t) && C[0]) { C[0].c = [HX, Y, Z + Math.sin(T * 2) * 0.4]; C[0].m = basis(Math.PI / 2); C[0].big = true; }
      if (e(5.75)) this.face = this.face2 = 1; spin(5, 6.5, 1); if (on(5.4, 6.6, t)) this.crowd('ах');
      if (this.face > 0 && t < 9.9) { // два кота на одной карте замечают друг друга
        this.face = on(6.9, 7.05, t) ? 4 : on(7.3, 8.1, t) ? 2 : on(8.1, 9, t) ? 3 : on(9, 9.12, t) ? 4 : 1; this.face2 = on(7.6, 8.25, t) ? 2 : on(8.25, 9.1, t) ? 3 : on(9.3, 9.42, t) ? 4 : 1; if (on(8.1, 9.6, t)) this.crowd('смех'); if (on(8.1, 9, t) && C[0]) C[0].c = [HX + Math.sin(t * 34) * 0.9, Y, Z];
      }
      spin(9.5, 10.6, 3); if (e(10.2)) { this.face = this.face2 = 0; this.gone = false; this.hatFlip = 1; this.set('lidL', 0.4); this.set('lidR', 0.4); }
      if (on(10.2, 14, t)) { this.wandIn = -1; this.reach(1, [40, 34, 86], { curl: 0.55, dir: [0.1, 0.4, 0.9] }); }
      if (on(10.6, 11.3, t) && C[0]) { const k = ease(10.6, 11.25, t), c0 = C[0]; c0.w = mix(88, 13, k); c0.h = mix(124, 18.5, k); c0.big = k < 0.7; c0.c = mixV([HX, Y, Z], add(this.P.hands[1], [0, 5, 13]), k); c0.m = basis(Math.PI / 2 + k * 0.1, 0.05, 0.08 * k); this.crowd('хлопают'); }
      if (on(11.25, 13, t) && C[0]) { C[0].c = add(this.P.hands[1], [0, 5, 13]); }
      if (on(10.6, 11.9, t)) { this.look(null); g.smile = 1.6; this.reach(0, [-24, 28, 74], { curl: 0, pad: 1, dir: [-0.7, 0.4, 0.6] }); this.crowd(t > 11.5 ? 'смех' : 'хлопают'); }
      if (on(11.9, 12.9, t)) { this.look([HX, 60, 140]); g.gy = 1; this.lids(0.05); this.brow(1.3, 1.3); this.reach(0, add(hatSeat(this.B).c, [-19, 8, 2]), { curl: 0.3 }); this.crowd('смех'); }
      if (on(12.9, 13.6, t)) { const k = ease(12.9, 13.5, t); this.hatFlip = 1 - k; this.reach(0, add(hatSeat(this.B).c, [-20, 8, Math.sin(k * 3.14) * 10]), { curl: 0.5 }); this.look(null); } if (e(13)) { C.length = 0; this.spark(add(this.P.hands[1], [0, 5, 12]), 12, 40); }
      if (t > 13.6) { this.hatFlip = 0; if (e(13.9)) this.wandIn = 1; this.crowd('хлопают'); }
    }
    if (this.act === 'левитация') {
      this.hatOff(t); const upk = ease(2.7, 5.2, t), fall = 12.7, z0 = 78;
      if (on(1.9, 2.7, t)) { this.reach(1, [34, 28, 88]); this.wandTo = [-0.4, 0.2, 1]; this.look(null); this.wandG = 1; if (this.n % 2 === 0) this.spark(this.tip(), 1, 14, 0.8); }
      if (on(2.6, fall, t)) {
        const b = Math.sin(T * 1.6) * 1.8; g.x = 14; g.z = mix(31, z0, upk) + b; g.ro = 1.36 * ease(3.3, 5, t); g.yaw = -0.1; g.y = 0; this.lie = ease(2.8, 3.8, t); this.lieFeet = [[7, 5, -33], [2, -6, -31 + Math.sin(T * 1.6) * 1.5]]; g.tl = g.tr = 0.9; g.lean = -0.16 * upk; g.hr = -0.55 * ease(3.6, 5, t);
        this.reach(1, at(this.B.hc, this.B.head, [6, -23, -13]), { curl: 0.8 }); if (t > 3) this.wandIn = -1; const h2o = at(this.P.o, this.B.hip, [15, 9, 6]); this.reach(0, t < 4.6 ? at(this.P.o, this.B.hip, [14, 24, 18]) : h2o, { curl: 0.1 }); this.look(null); this.lids(0.5); g.smile = 1.6; this.brow(0.4, 1); g.ts = 0.3;
        // плащ подобран к ногам, чтобы кольцо прошло
        const kf = ease(3.4, 4.8, t); if (kf > 0.02) for (const [i, y] of [[4, 6], [8, 0], [12, -6]]) { const k = (NV - 1) * NU + i; this.hold.set(k, mixV(this.cape.p[k], at(this.P.o, this.B.hip, [-11, y, -20]), kf * 0.5)); }
        this.crowd(t > 4 && t < 5.4 ? 'ах' : 'ждут'); if (this.n % 6 === 0) this.bits.push({ p: [g.x + (this.rnd() - 0.4) * 60, 10, g.z - 16], v: [0, 0, -8], t: 0, life: 1, k: 'искра', s: this.rnd() * 0.5, g: 0 });
      } else if (t >= fall) this.hold.clear();
      if (on(5.2, 9.2, t)) { const k = t < 7.1 ? ease(5.5, 7.1, t) : 1 - ease(7.3, 8.9, t); this.ringAt = [mix(104, -52, k), 0, this.s.now.z - 1]; if (e(5.25)) this.spark(this.ringAt, 16, 50); if (e(9.1)) this.spark(this.ringAt, 14, 50); this.look(this.ringAt, 0.7); } else this.ringAt = null;
      if (t > 8.6) { // кролик ищет нитку
        const k = ease(8.6, 9.2, t) - ease(14.6, 15.1, t); this.rabbit(k * 1.25, 0); this.bun.lid = 0.4; this.bun.brow = t > 9.4 && t < 10 ? 0.2 : 1; this.bunYaw = t < 9.4 ? 0 : t < 12.9 ? -0.95 : 0; this.bun.gx = t < 9.4 ? 0 : -0.5;
        const A0: V3 = add(up(12), [8, 12, 2]), sn = ease(10.2, 10.8, t); this.bun.paws = [add(up(2), [-11, 8, 0]), t > 9.8 && t < 13.6 ? add(A0, [sn * 9, 3, sn * 4]) : add(up(2), [11, 8, 0])];
        const str: V3 = [this.s.now.x - 22, 4, 0]; if (on(9.9, 11.3, t)) { this.string = [[str[0], str[1], 230], [str[0], str[1], this.s.now.z + 8]]; }
        if (on(9.8, 13.3, t)) { const a = on(11.05, 11.4, t) ? 0.03 : 0.42; this.cut = { o: add(this.bun.paws[1], [2, 1, 1]), d: norm([1, 0.1, 0.35]), a }; } else this.cut = null;
        if (e(11.15)) { this.spark([str[0], str[1], 100], 6, 24); } if (on(11.2, 11.9, t) && this.string) { const u = (t - 11.2) * 210; this.string = [[str[0], str[1], 230 + u], [str[0] + Math.sin(t * 20) * 2, str[1], 100 + u]]; } if (t > 11.9) this.string = null;
      }
      if (on(9.6, 11.2, t)) { this.look(null); if (t > 10.4) { this.look(this.bun.c, 1); this.lids(0.1); this.brow(1.2, 1.2); } }
      if (on(11.2, fall, t)) { this.lids(0); this.look(t < 11.9 ? this.bun.c : null); g.pup = 0.03; this.brow(1.7, 1.7); g.smile = 0; g.mouth = on(12.1, 12.5, t) ? 0.2 : 0.05; this.ears(0.3, 0.2); g.fluff = 1.2; this.crowd('ждут'); }
      if (on(fall, 13.05, t)) { const u = (t - fall) / 0.35; this.set('z', mix(z0, 21, u * u)); g.ro = 1.12; this.lie = 1; this.lieFeet = [[14, 10, -26], [10, -9, -26]]; g.mouth = 0.9; this.lids(0); g.pup = 0.02; this.reach(0, at(this.P.o, this.B.hip, [12, 24, 30]), { curl: 0, pad: 1 }); this.reach(1, at(this.P.o, this.B.hip, [24, -10, 30]), { curl: 0, pad: 1 }); }
      if (e(13.05)) { this.dust([16, 4, 0], 26, 26); this.shift = [0, 3]; this.mice.forEach((m) => { m.hop = 7; }); this.s.hit('z', -40); this.crowd('смех'); }
      if (on(13.05, 14.9, t)) { g.x = 14; g.z = 21; g.ro = 1.12; this.lie = 1; this.lieFeet = [[13, 9, -24], [9, -7, -27]]; g.tl = 0.8; g.tr = 0.5; this.lids(t < 13.7 ? 1 : 0.4); this.crowd(t < 13.9 ? 'смех' : 'хлопают'); g.hr = -0.3; this.look(null, 0.6); this.reach(1, at(this.P.o, this.B.hip, [16, -12, 34]), { curl: 0.4 }); if (t > 13.9) { this.reach(0, add(this.B.sh[0], [-4, 12, 32]), { curl: 0, pad: 1, dir: [0, 0.3, 1] }); g.smile = 1.7; } else this.reach(0, at(this.P.o, this.B.hip, [16, 12, 12]), { curl: 0.1 }); }
      if (on(14.9, 16, t)) { this.lie = 1 - ease(14.9, 15.7, t); g.z = 25; g.lean = 0.1; this.crowd('хлопают'); if (t < 15.3) g.ro = 0.5; this.look(HAT_TABLE.c); g.x = -5; this.lids(0.5); this.brow(0.1, 0.1, 0.5); }
      if (t > 15.1) { this.bun.paws = null; this.rabbit(0); } this.hatBack(t, 16.2, 17.5); if (e(17.5)) this.wandIn = 1; if (t > 17.4) this.crowd('хлопают');
    }
    if (this.act === 'исчез') {
      const v0 = 4.2;
      if (t < v0) { this.wandIn = t < 0.4 ? 1 : -1; const wr = ease(2, 2.6, t);
        this.fan = ease(0.6, 1.4, t) - ease(2, 2.4, t); this.wrap = ease(2.1, 3, t); const o = clamp(this.fan * 1.3);
        this.reach(0, mixV(add(this.B.cc, [-7, 15, -4]), mixV(at(this.P.o, this.B.hip, [6, 26, 10]), add(this.B.sh[0], [-32, 6, 10]), o), 1 - wr), { curl: 0.9 }); this.reach(1, mixV(add(this.B.cc, [7, 15, -4]), mixV(at(this.P.o, this.B.hip, [6, -26, 10]), add(this.B.sh[1], [32, 6, 10]), o), 1 - wr), { curl: 0.9 });
        this.look(null); this.brow(0.6, 1.3); this.lids(on(1.8, 2.1, t) ? 0.9 : 0.35); g.smile = 1.5; if (t > 2.9) { g.z = mix(31, 21, ease(2.9, v0, t)); this.lids(0.6); g.hz = -5 * ease(2.9, 3.6, t); g.lean = Math.sin(t * 16) * 0.06; if (this.n % 2 === 0) this.spark([HX, 20, 30 + this.rnd() * 60], 2, 30, 0.7); } if (t > 3.2) this.crowd('ждут'); }
      if (e(v0)) { this.gone = true; this.fan = this.wrap = 0; this.pinK = 0; this.hold.clear(); this.flash = 0.35; this.spark([HX, 14, 60], 40, 80, 1); this.hatV = 0; this.hatX = { c: [...this.hat.c], m: this.hat.m }; this.crowd('ах'); }
      if (this.gone && t < 7.2 && this.hatX) { // плащ опал, цилиндр сверху
        const c = this.hatX.c, fl = 5; if (t < 6.1) { this.hatV -= 260 / 24; let z = c[2] + this.hatV / 24; if (z < fl) { z = fl; if (this.hatV < -60) { this.dust([VX, 14, 0], 16, 16); this.hatV = -this.hatV * 0.26; } else this.hatV = 0; } this.hatX = { c: [mix(c[0], VX, 0.09), mix(c[1], 14, 0.1), z], m: lerpM(this.hatX.m, basis(Math.PI / 2 + 0.3), 0.12) }; }
        const hop = [6.1, 6.55].reduce((a, x) => a + (on(x, x + 0.3, t) ? Math.sin((t - x) / 0.3 * Math.PI) : 0), 0); if (on(6.1, 6.9, t)) this.hatX = { c: [VX + Math.sin(t * 9) * 1.5, 14, fl + hop * 7], m: basis(Math.PI / 2 + 0.3, 0, Math.sin(t * 20) * 0.14 * hop) }; if (on(4.9, 6.1, t)) this.crowd('ждут'); if (e(6.1) || e(6.55)) this.crowd('ах');
      }
      if (on(6.9, 13.2, t)) { const k = ease(6.9, 7.4, t), a = k * Math.PI; const m = basis(Math.PI / 2 + 0.3, a - k * 0.3); if (t < 13.1) this.hatX = { c: [VX, 14, mix(5, 27, k) + Math.sin(k * Math.PI) * 22], m }; if (e(7.35)) this.dust([VX, 14, 0], 8); }
      if (on(7.6, 10, t)) { // лезет из цилиндра крошечным
        if (e(7.6)) { this.gone = false; this.pinK = 0; this.set('x', HX); this.set('y', 4); this.set('z', 31); }
        const a = ease(7.7, 8.3, t), b = ease(8.9, 9.3, t), K = 0.36, r = -47 * K - 9 + a * 24 + b * 9; this.tiny = { k: K, off: [VX - HOME[0], 14 - HOME[1] + 1, 27 - 21 + r - 2], cut: 6 }; this.look(t < 8.7 ? (t < 8.5 ? [-90, 40, 60] : [120, 40, 60]) : null); this.lids(0.05); g.pup = 0.6; this.wandIn = -1; this.reach(0, add(this.B.sh[0], [-16, 16, t < 8.3 ? 24 : 4]), { curl: 0.3 }); this.reach(1, add(this.B.sh[1], [16, 16, t < 8.3 ? 24 : 4]), { curl: 0.3 }); this.crowd(t < 8.4 ? 'ждут' : 'смех'); if (t > 9.3) { g.z = 24; g.smile = 1.5; }
      }
      if (on(10, 10.7, t)) { const k = clamp((t - 10) / 0.65), kk = ease(0.25, 1, k); this.tiny = k >= 1 ? null : { k: mix(0.36, 1, kk), off: [mix(VX - HX, 0, kk), mix(11, 0, k), mix(12, 0, k) + Math.sin(k * Math.PI) * 46], cut: -99 }; if (e(10)) this.s.hit('z', 60); this.reach(0, add(this.B.sh[0], [-26, 10, 20]), { curl: 0, pad: 1 }); this.reach(1, add(this.B.sh[1], [26, 10, 20]), { curl: 0, pad: 1 }); g.happy = 1; this.crowd('ах'); }
      if (t > 10.7) this.tiny = null; if (e(10.7)) { this.s.hit('z', -32); this.dust([HX, 6, 0], 14, 16); this.flash = 0.25; }
      if (on(10.7, 12.9, t)) { // подбирает плащ и надевает
        const k = ease(11.1, 12.1, t); if (t < 11.1) { g.bend = -0.26; g.z = 25; this.look([HX + 24, 24, 0]); this.reach(1, [HX + 26, 24, 12], { curl: 0.8 }); this.reach(0, [HX - 24, 22, 30], { curl: 0.3 }); } else { this.pinK = clamp(k * 1.02); this.reach(1, add(this.B.sh[1], [16 * (1 - k) + 12, 8, 30 * Math.sin(k * Math.PI)]), { curl: 0.8 }); this.wind = [0, 60, 220 * Math.sin(k * Math.PI)]; g.yaw = Math.sin(k * Math.PI) * -0.5; this.look(null); } if (t > 12.1) { this.pinK = 1; this.wind = [0, 0, 0]; } this.crowd('хлопают'); }
      if (on(12.9, 14, t)) { // цилиндр сам прыгает на голову
        const k = ease(13.1, 13.9, t), a = hatSeat(this.B), f: Hat = { c: [VX, 14, 27], m: basis(Math.PI / 2 + 0.3, Math.PI - 0.3) }; if (t > 13.1) { this.hatX = { c: add(mixV(f.c, a.c, k), [Math.sin(k * Math.PI) * -34, Math.sin(k * Math.PI) * 26, Math.sin(k * Math.PI) * 34]), m: lerpM(axes(mixV([0, -0.3, -1], [-1, 0, 0.1], ease(0, 0.5, k)), [0, 1, 0]), a.m, ease(0.35, 1, k)) }; this.look(this.hatX.c); this.lids(0.1); } g.smile = 1.5; this.crowd('хлопают'); }
      if (t >= 14) { this.hatX = null; this.hatK = 0; if (e(14)) { this.s.hit('hz', -30); this.wandIn = 1; } this.crowd('хлопают'); }
    }
    if (this.act === 'ночь') this.nightAct(t, e);
    if (this.act === 'монета') {
      const go = ease(0.3, 1.6, t) - ease(8.4, 9.9, t); g.y = 4 + 64 * go; g.x = HX - 8 * go; if (on(0.4, 9, t)) this.crowd('прячутся');
      if (on(0.3, 8.2, t)) { this.look(null); g.bend = -0.2 * go; g.pup = 0.45; this.lids(0.12); this.brow(0.5, 1.2); g.hr = on(1.4, 2.4, t) ? 0.22 : 0.06; this.wandIn = t < 0.8 ? 1 : -1; this.reach(0, [-22, this.s.now.y + 22, 44], { curl: 0.6 }); }
      if (on(1.9, 3.7, t)) { const k = ease(1.9, 2.5, t) - ease(3, 3.6, t); this.reach(1, mixV([40, this.s.now.y + 28, 66], [52, this.s.now.y + 24, 92], k), { curl: 0.35, dir: [0.2, 1, 0.3] }); g.gx = 0.8 * k; g.tongue = k > 0.6 ? 0.8 : 0; if (on(2.5, 3, t)) g.lean = Math.sin(t * 22) * 0.03; } // шарит у тебя за ухом
      if (e(3.05)) this.spark([52, this.s.now.y + 28, 96], 12, 34);
      if (on(3.05, 7.05, t)) { const sh = ease(3.2, 3.9, t); if (t > 3.6) this.reach(1, [42, this.s.now.y + 24, 68], { curl: t < 6 ? 0.55 : 1, dir: [-0.2, 0.3, 0.95] }); const h = this.P.hands[1], a = ease(4.1, 5.6, t) * TAU * 3; this.coinAt = t < 6.2 ? { c: add(h, [Math.sin(a * 0.5) * 3 * sh, 3, 10.5 + Math.abs(Math.sin(a * 0.5)) * 5]), m: basis(Math.PI / 2 + a) } : null; g.smile = 1.6; g.gx = 0; if (t > 3.6 && t < 5.7) this.look(this.coinAt?.c ?? null, 0.7); }
      if (on(6.2, 7.1, t)) { this.reach(1, [34, this.s.now.y + 28, 66], { curl: 1, dir: [-0.2, 0.3, 0.95] }); this.look(null); if (on(6.6, 7, t)) g.puff = 1; } // дует на кулак
      if (on(7.1, 8.3, t)) { this.reach(1, [42, this.s.now.y + 24, 68], { curl: 0, pad: 1, dir: [-0.1, 0.3, 0.95] }); if (e(7.12)) this.spark(add(this.P.hands[1], [0, 4, 6]), 18, 44); this.look(null); g.lidL = on(7.5, 8.1, t) ? 1 : 0.2; g.lidR = 0.2; g.smile = 1.7; }
      if (t > 8.5) { this.wandIn = 1; if (t > 9.1) this.crowd('хлопают'); }
    }
    if (this.act === 'браво') {
      if (t < 5) this.crowd('хлопают');
      const bow = ease(0.5, 1.2, t) - ease(2.1, 2.8, t); g.bend = -0.62 * bow; g.hp = -0.2 * bow; this.reach(0, mixV(at(this.P.o, this.B.hip, [9, 29, 16]), add(this.B.cc, [-4, 17, 2]), bow), { curl: 0.2 }); if (bow > 0.05) { this.reach(1, add(this.B.sh[1], [26, 4, 2 - bow * 6]), { curl: 1 }); this.wandTo = norm([0.8, 0, 0.6]); } if (bow > 0.5) this.lids(1);
      if (e(1.6)) for (const [x, vx, d] of [[-60, 18, 0.95], [50, -16, 1.15], [36, 6, 1.3]]) this.roses.push({ p: [x, 100, 26], v: [vx * d, -40, 128 * d], d: [0, 0.2, 1], st: 0 });
      if (e(3.3)) this.roses.push({ p: [-34, 96, 30], v: [0, 0, 0], d: [0, 0, 1], st: 9 }); const rq = this.roses.find((r) => r.st === 9);
      if (rq) { const k = clamp((t - 3.3) / 0.85), m = this.mouthP(23), a = k * TAU * 1.5; if (k < 1) { rq.p = add(mixV([-34, 96, 30], m, k), [0, 0, Math.sin(k * Math.PI) * 44]); rq.d = norm([Math.cos(a), 0.2, Math.sin(a)]); this.look(rq.p, 0.9); this.lids(0.05); g.mouth = k > 0.6 ? 0.45 : 0; } else { rq.d = norm(add([-1, 0.25, 0.18], this.B.head.u, 0.05)); rq.p = add(m, rq.d, 9); } }
      if (on(4.15, 7.8, t)) { this.look(null); this.brow(t < 5.4 ? 0.3 : 0.6, 1.5); this.lids(0.55); g.smile = 1.6; g.hr = 0.16; if (e(4.17)) this.s.hit('hp', -3); }
      if (e(5.2)) this.chz = { p: [40, 100, 30], v: [0, 0, 0], m: basis(0), st: 0 };
      const z = this.chz, hat = hatSeat(this.B); if (z) { // сыр кролику
        const k = clamp((t - 5.2) / 0.7), land = add(hat.c, [15, 7, 3]); if (k < 1) { z.p = add(mixV([40, 100, 30], land, k), [0, 0, Math.sin(k * Math.PI) * 38]); z.m = basis(k * 9, k * 7); } else { z.p = land; z.m = basis(0.4, 0.1); } if (e(5.92)) this.s.hit('hr', 1.5);
        if (on(5.9, 8.4, t)) { g.gy = 1; g.gx = -0.4; this.crowd('ждут'); }
        const lift = ease(6.5, 6.9, t) - ease(7.7, 7.95, t); if (lift > 0) { this.hatX = { c: add(hat.c, hat.m.u, lift * 14), m: lerpM(hat.m, axes(add(hat.m.u, [0.4, 0, 0]), hat.m.f), lift * 0.4) }; this.bunOn = true; this.bunK = -1; this.bun.c = add(hat.c, [2, 5, 0 + lift * 6]); this.bun.s = 0.72; this.bunYaw = -0.4; this.bun.lid = 0.45; this.bun.brow = 1; this.bun.ear = [1.4, 1.4]; const pk = ease(6.9, 7.2, t) - ease(7.3, 7.6, t); this.bun.paws = [add(this.bun.c, [-6, 7, -4]), add(this.bun.c, [6 + pk * 6, 8, -3])]; if (t > 7.25) { z.p = mixV(land, this.bun.c, ease(7.25, 7.6, t)); } if (t > 7.6) this.chz = null; } else if (t > 7.95) { this.hatX = null; this.bunOn = false; this.bun.s = 1; this.bun.ear = [0, 0]; if (e(8)) this.s.hit('hz', -24); }
        if (t > 7) this.crowd('смех');
      }
      if (t > 7.95) { this.hatX = null; this.bunOn = false; this.bun.s = 1; this.crowd('хлопают'); } if (rq && t > 8.1) { this.reach(0, add(this.mouthP(23), [-9, 6, 0]), { curl: 0.8 }); if (t > 8.5) { rq.p = add(this.P.hands[0], [0, 3, 4]); rq.d = [0.1, 0.2, 1]; this.reach(0, [-20, 36, 62], { curl: 0.8 }); } } if (t > 9.2) { if (this.roses.length) this.roses.forEach((r) => this.spark(r.p, 5, 24)); this.roses = []; }
    }
  }
  private held = 0; private cardFrom: V3 = [0, 0, 0]; private hatFlip = 0; private hatV = 0;
  private mouthP(k = 21): V3 { return add(this.B.hc, sub(at(this.B.hc, this.B.head, [k, 0, -9]), this.B.hc), 1.12); }
  /** Луна спускается, плащ раскрывается и становится небом. Звёздная мышь принимает луну за сыр. */
  private nightAct(t: number, e: (x: number) => boolean): void {
    const g = this.s.to, up = ease(6, 8.2, t) - ease(19, 20.6, t), dn = ease(2.4, 5, t) - ease(19.4, 21.8, t), M = this.mo, hero = project([mix(HX, -41, ease(6.4, 8.4, t) - ease(17.6, 19.4, t)), 0, 74 + up * 16]), T = this.T, W3 = (x: number, y: number, d = 26): V3 => [(x - 152) / 1.92, d, 66 - (y - 196) / 1.92 + 4];
    M.x = mix(LUNA.x, hero[0] + 34 * (ease(6.4, 8.4, t) - ease(17.6, 19.4, t)), dn); M.y = mix(LUNA.y, hero[1] - 2, dn) + Math.sin(dn * Math.PI) * -6; M.x = Math.round(M.x); M.y = Math.round(M.y); M.r = mix(LUNA.r, 86, dn); this.noMoon = dn > 0.001; this.nr = 470 * Math.pow(ease(6.2, 8.4, t) - ease(17.7, 19.5, t), 1.5); this.fan = ease(5.1, 6.1, t) - ease(18.9, 20, t);
    this.crowd(t < 2.4 ? 'ждут' : t < 8.6 ? 'ах' : t < 12.6 ? 'ждут' : t < 15.2 ? 'хлопают' : t < 16.4 ? 'смех' : t < 20 ? 'ах' : 'хлопают');
    if (on(0.3, 2.4, t)) { this.look([HX, 10, 190]); g.gy = 1; this.reach(1, [44, 24, 92]); this.wandTo = [0.05, 0.05, 1]; this.wandG = ease(1, 2, t); this.lids(0.1); if (this.n % 3 === 0) this.spark(this.tip(), 1, 12, 0.7); }
    if (on(2.4, 5, t)) { this.look(null); this.lids(t > 4 ? 1 : 0.55); const a = t * 2.2; this.reach(1, [46 + Math.cos(a) * 4, 26, 82 + Math.sin(a) * 6]); this.wandTo = [0.3, 0.2, 1]; this.reach(0, [-22, 26, 70], { curl: 0, pad: 0.8, dir: [-0.4, 0.4, 0.8] }); }
    g.glow = on(5, 7.6, t) || on(18, 19.4, t) ? 1 : 0; if (e(5.1)) { this.flash = 0.4; this.spark([HX, 10, 80], 40, 100, 1.2, 0); }
    if (on(5, 20.4, t)) {
      const o = this.fan, fl = Math.sin(T * 1.5) * 2.2; g.x = mix(HX, -41, ease(6.4, 8.4, t) - ease(17.6, 19.4, t)); this.lie = clamp(up * 1.6); g.z = 31 + 25 * up + fl; this.lieFeet = [[2, 7, -33], [-3, -7, -31]]; g.tl = g.tr = 0.95; this.lids(t < 5.3 ? 1 : 0.12); this.look(null, 0.5); g.fluff = 0.6; g.wh = 0.8; g.tq = -0.7; g.smile = 1.3; this.wandIn = 1;
      this.reach(0, add(this.B.sh[0], mixV([-10, 14, -18], [-32, 6, 10], o)), { curl: 0.8 }); this.reach(1, add(this.B.sh[1], mixV([15, 18, 2], [32, 6, 10], o)), { curl: 1 }); this.wandTo = [0.6, 0.1, 0.9];
      if (t > 8.5) { const f: [number, number] = [232, 244]; if (e(8.54)) this.sm = { x: f[0], y: f[1], s: 0.92, rot: 0, flip: -1, u: 0, fill: 0, run: 0, chew: 0, fat: 0, wide: 0 }; }
      const m = this.sm; let aim: V3 | null = null;
      if (m) {
        m.u = clamp((t - 8.6) / 2.3); m.fill = ease(10.9, 11.4, t); m.wide = on(11.5, 12, t) || on(15.2, 16.4, t) ? 1 : 0;
        if (t < 10.9) { const q = mouseTip(m); aim = W3(q[0], q[1]); if (this.n % 2 === 0) this.spark(aim, 1, 14, 0.5, 20); }
        const A = [-0.12, 0.42, -0.6, 0.12], at1 = (k: number): [number, number] => { const d = k === 3 ? 0.72 : 1; return [M.x + Math.cos(A[k]) * M.r * d + 33, M.y + Math.sin(A[k]) * M.r * d - 2]; };
        if (on(11.4, 12.8, t)) { const k = ease(11.6, 12.75, t), q = 1 - k, z = at1(0); m.x = 232 * q * q + 2 * 300 * q * k + z[0] * k * k; m.y = 244 * q * q + 2 * 240 * q * k + z[1] * k * k - Math.abs(Math.sin(k * 14)) * 5; m.rot = -Math.sin(k * Math.PI) * -0.5; m.flip = k > 0.03 && k < 0.42 ? 1 : -1; if (m.flip > 0) m.rot = -0.5; m.run = t * (k > 0 && k < 1 ? 1 : 0); this.look(W3(m.x, m.y), 0.9); }
        for (let k = 0; k < 4; k++) { const b = 12.85 + k * 0.62; if (on(b - 0.1, b + 0.52, t)) { const z = at1(k), n0 = at1(Math.max(0, k - 1)), w = ease(b - 0.1, b + 0.12, t), c = Math.sin(clamp((t - b - 0.12) / 0.4) * Math.PI * 3); m.x = mix(n0[0], z[0], w) + (t < b + 0.12 ? 8 * Math.sin(w * Math.PI) : 0); m.y = mix(n0[1], z[1], w); m.rot = A[k] * -0.5 + c * 0.05; m.chew = t > b + 0.12 ? 0.6 + c * 0.4 : 0; m.run = 0; } if (e(b + 0.12)) { this.bites[k] = 1; const z = at1(k); this.spark(W3(z[0] - 33, z[1]), 12, 34, 1.4, 90); } }
        m.fat = ease(13.4, 15.2, t); if (on(15.4, 16.4, t)) { m.chew = 1; if (on(15.7, 15.85, t) || on(16.1, 16.25, t)) m.y -= 1.4; }
        if (on(12.9, 13.7, t)) { g.happy = 1; this.look(null, 0.5); g.hr = Math.sin(t * 5) * 0.1; } // дирижирует и не видит
        if (on(13.7, 15.2, t)) { this.look(W3(m.x, m.y), 1, 0.7); this.lids(0); g.pup = t < 14.3 ? 0.5 : 0.03; this.brow(1.6, 1.6); this.ears(0.3, 0.2); g.smile = 0; g.mouth = t > 14.3 ? 0.5 : 0.1; g.fluff = 1.6; }
        if (on(15.2, 16.4, t)) { this.look(W3(m.x, m.y), 1, 0.7); this.brow(-0.1, -0.1, 0.9); g.mouth = 0.25 + Math.sin(t * 22) * 0.15; g.smile = 0; aim = W3(m.x - 20, m.y + 10 + Math.sin(t * 20) * 16); g.lean = 0.12; this.wandG = 0.6; }
        if (e(16.4)) { const c = this.bites.map((_, k): [number, number] => { const z = at1(k); return [z[0] - 40, z[1]]; }); for (let k = 0; k < 34; k++) { const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * 26, q = c[k % 4]; this.patch.push({ a: [m.x + Math.cos(a) * r * 1.5, m.y + Math.sin(a) * r], b: [q[0] + (this.rnd() - 0.5) * 24, q[1] + (this.rnd() - 0.5) * 24], t: -this.rnd() * 0.5 }); } this.sm = null; this.flash = 0.25; }
      }
      if (on(16.4, 18, t)) { this.look(W3(M.x + 70, M.y), 0.9); this.brow(0.9, 1.3); g.mouth = 0; g.smile = 1.2; for (let k = 0; k < 4; k++) this.bites[k] = 1 - ease(16.9 + k * 0.12, 17.6 + k * 0.1, t); }
      for (const p of this.patch) p.t += 1 / 24 / 0.7; this.patch = this.patch.filter((p) => p.t < 1);
      if (aim) { this.reach(1, add(this.B.sh[1], norm(sub(aim, this.B.sh[1])), 32)); this.wandTo = norm(sub(aim, this.P.hands[1])); this.wandG = 1; if (t < 11) this.look(aim, 0.9); }
      const hk = ease(6.6, 8, t) - ease(18.4, 19.8, t), a = hatSeat(this.B); this.hatX = hk > 0.001 ? { c: add(a.c, [0, 0, hk * (12 + Math.sin(T * 1.5 + 1) * 2)]), m: lerpM(a.m, basis(Math.PI / 2 + Math.sin(T * 0.8) * 0.5, 0.12), hk) } : null;
      if (on(7.6, 17.4, t) && this.n % 2 === 0) { const c = this.hat.c; for (let k = 0; k < 2; k++) { const an = T * 4 + k * Math.PI; this.bits.push({ p: add(c, [Math.cos(an) * 8, Math.sin(an) * 8, -2]), v: [Math.cos(an) * 26, Math.sin(an) * 20, 8], t: 0, life: 1.1, k: 'искра', s: 0.4 + this.rnd() * 0.5, g: 0 }); } }
    }
    if (t > 20.4) { this.hatX = null; this.lie = 0; this.bites = [0, 0, 0, 0]; if (e(20.45)) { this.dust([HX, 5, 0], 10); this.s.hit('z', -30); } }
    if (on(20.6, 22.8, t)) { const b = ease(20.8, 21.3, t) - ease(21.9, 22.5, t); g.bend = -0.5 * b; this.reach(0, add(this.B.cc, [-4, 18, 2]), { curl: 0.2 }); this.lids(b > 0.5 ? 1 : 0.4); g.smile = 1.6; }
  }
  /** Стая: вылет из дырки, хоровод вокруг, возвращение. Десятый садится коту на голову. */
  private flock(t: number): void {
    const mouth = add(this.hat.c, this.hat.m.u, 4);
    this.birds.forEach((b, i) => {
      const a = t - b.t0; if (a < 0) { b.p = mouth; return; } if (b.mode < 0) b.mode = 0; const was: V3 = b.p, back = 11.2 + i * 0.13, last = i === 9; let to: V3;
      const w = a * 1.75 + 2.6 - i * 0.43, orb: V3 = [HX - 4 + Math.cos(w) * (68 + (i % 3) * 5), Math.sin(w) * 46 + 4, 88 - Math.sin(w) * 34 + Math.sin(w * 2 + 1) * 7];
      if (a < 1.1) to = add(mixV(mouth, orb, clamp(a / 1.1) * (2 - clamp(a / 1.1))), [0, Math.sin(clamp(a / 1.1) * Math.PI) * 40, Math.sin(clamp(a / 1.1) * Math.PI) * 38]); else if (t < back) to = orb;
      else if (!last) { const k = clamp((t - back) / 0.85); to = add(mixV(orb, mouth, k * k * (3 - 2 * k)), [0, 0, Math.sin(k * Math.PI) * 26]); b.s = k > 0.8 ? mix(1.05, 0.5, (k - 0.8) * 5) : 1.05; if (k >= 1) b.mode = 9; }
      else if (t < 13.5) { const k = clamp((t - back) / 0.9), hd = at(this.B.hc, this.B.head, [0, 0, 25.5]); to = mixV(orb, hd, k * k * (3 - 2 * k)); b.fold = k > 0.92 ? 1 : 0; if (k >= 1) { to = hd; b.d = [0.3, 1, 0]; } }
      else { const k = clamp((t - 13.5) / 1.7); b.fold = 0; to = mixV(at(this.B.hc, this.B.head, [0, 0, 25.5]), [6, -90, 160], k); to[2] += Math.sin(k * Math.PI) * 20; b.s = mix(1.05, 0.55, k); if (k >= 1) b.mode = 9; }
      if (t < back) b.fold = a < 0.34 ? 1 : 0; b.p = a < 0.1 ? mouth : mixV(b.p, to, 0.55); const v = sub(b.p, was); if (len(v) > 0.4 && !b.fold) b.d = norm(mixV(b.d, norm([v[0], v[1], v[2] * 0.6]), 0.35)); b.f += b.fold ? 0 : 1.35 + (a < 1 ? 0.5 : 0);
    });
    this.birds = this.birds.filter((b) => b.mode < 9);
  }
  private portraits(): void {
    if (this.faces.length) return; const base = { ...this.P, o: [HX, 4, 31] as V3, yaw: Math.PI / 2, pi: 0, ro: 0, bend: 0, lean: 0, tw: 0, hy: 0.12, hp: 0, hr: 0.05, hz: 0, happy: 0, elb: null, mouth: 0, smile: 1.3, puff: 0, earL: 0, earR: 0, earB: 0, fluff: 0, pup: 0.3, gx: 0, gy: 0, lidL: 0.34, lidR: 0.34, brL: 0.25, brR: 0.8, brA: 0, tongue: 0, pads: [0, 0] as [number, number], curl: [0.3, 1] as [number, number], hd: [[0.5, 0.5, 0.7], [0, 0.3, 1]] as [V3, V3], tail: this.tail.p.map((v) => add(v, [0, -400, 0])) };
    for (const m of [{}, { gy: -1, lidL: 0.2, lidR: 0.2, hp: -0.12, brL: 1, brR: 1 }, { gy: -1, lidL: 0, lidR: 0, pup: 0, brL: 1.6, brR: 1.6, mouth: 0.5, smile: 0, hp: -0.1, earL: 0.3, earR: 0.3 }, { lidL: 1, lidR: 1 }]) {
      const p: Pose = { ...base, ...m, hands: [[HX - 27, 20, 52], [HX + 26, 22, 56]] }, b = bones(p), h = hatSeat(b), piv: V3 = [HX, 4, 0]; this.faces.push(new Portrait([{ ink: INK, prims: [...heroPrims(p, b), ...wandPrims(add(p.hands[1], [0, 1, 3]), norm([0.5, 0.2, 0.9])), ...hatPrims(h, 0)].map((q) => grow(q, piv, 0.8)) }]));
    }
  }
  start(a: string): void { this.next = a; }
  poke(): void { this.next ||= 'монета'; }
  tick(): void {
    this.n++; this.T = this.n / 24; const dt = 1 / 24, edge = this.n % (ROUND * 24) === 0; this.home = false; this.flash = this.flash > 0.03 ? this.flash * 0.78 : 0; this.shift = [0, this.shift[1] ? -Math.sign(this.shift[1]) * (Math.abs(this.shift[1]) - 1) : 0];
    if (edge && !this.act) { this.home = this.calm(); if (this.home) this.choose(); }
    this.s.rest(); this.hdTo = [null, null]; this.wandTo = [0.42, 0.3, 0.86]; this.wandG = 0; this.open = 0;
    if (this.act) { const t = (this.n - this.at0) / 24; if (t > ACTS[this.act]) this.stop(); else this.play(t); } else { this.crowd('тихо'); if (this.little) this.small((this.n - this.little0) / 24); }
    if (this.blink >= 0) { this.blink += dt / 0.3; if (this.blink > 1) this.blink = -1; } else if (--this.blinkAt < 0 && this.n % 96 > 8 && this.n % 96 < 80) { this.blink = 0; this.blinkAt = 60 + this.rnd() * 90; }
    this.body(dt);
    if (this.hatFlip > 0) { const a = hatSeat(this.B); this.hat = { c: add(a.c, a.m.u, 23 * this.hatFlip), m: lerpM(a.m, axes(add([-0.001, 0, 0], a.m.u, -1), a.m.f), this.hatFlip) }; if (this.hatFlip < 1) { const w = this.hatFlip * Math.PI; this.hat.m = axes(add(add([0, 0, 0], a.m.u, Math.cos(w)), a.m.s, Math.sin(w)), a.m.f); } }
    this.bunny(dt); this.audience(dt);
    if (this.chain) { const m = add(this.hat.c, this.hat.m.u, 2); for (const k of [...this.pins.keys()]) this.pins.set(k, this.held === 1 ? this.P.hands[1] : this.P.hands[0]); if (this.held === 2) { const k = [...this.pins.keys()][0]; if (k !== undefined) this.pins.set(k, mixV(this.P.hands[0], this.P.hands[1], 0.0)); } this.chain.step(dt, this.bunK > 0.5 && this.bun.paws ? this.bun.paws[0] : m, this.pins, 110, (p) => { let v: V3 = p[2] < 1.4 ? [p[0], p[1], 1.4] : p; const d: V3 = [v[0] - TX, v[1] - TY, 0], l = hyp(d[0], d[1]); if (v[2] < TOP + 1 && l < 24) v = v[2] > TOP - 4 ? [v[0], v[1], TOP + 1.4] : [TX + d[0] * 24 / (l || 1), TY + d[1] * 24 / (l || 1), v[2]]; for (const [a, b, r] of [[this.B.hs[0], this.P.feet[0], 8], [this.B.hs[1], this.P.feet[1], 8], [this.P.o, this.B.cc, 15]] as [V3, V3, number][]) { const s = sub(b, a), t = clamp(dot(sub(v, a), s) / (dot(s, s) || 1)), n = sub(v, add(a, s, t)), L = len(n); if (L < r) v = add(v, n, (r - L) / (L || 1)); } return v; }); }
    for (const r of this.roses) if (r.st === 0) { r.v[2] -= 170 * dt; r.p = add(r.p, r.v, dt); r.d = norm([Math.sin(this.T * 7 + r.p[0]), 0.2, Math.cos(this.T * 7 + r.p[0])]); if (r.p[2] < 3) { r.p[2] = 3; r.st = 1; r.d = norm([1, 0.3, 0.05]); } }
    for (const b of this.bits) { b.t += dt; b.v = [b.v[0] * 0.95, b.v[1] * 0.95, b.v[2] * 0.96 - b.g * dt]; b.p = add(b.p, b.v, dt); if (b.p[2] < 1) b.p[2] = 1; } this.bits = this.bits.filter((b) => b.t < b.life);
    this.twos();
  }
  private bunny(dt: number): void {
    const b = this.bun; if (!this.bunOn) return; b.m = lerpM(b.m, basis(Math.PI / 2 - this.bunYaw * -1, 0.05), 0.3); if (this.bunK >= 0) b.c = add(add(this.hat.c, this.hat.m.u, 12 - this.bunK * 22), [0, 0, 0]); b.body = this.bunK > 1.1 ? 1 : 0; void dt;
  }
  private audience(dt: number): void {
    const t = this.T - this.moodT, md = this.mood;
    this.mice.forEach((m, i) => {
      const r = h2(i, 7), dl = r * 0.35, on1 = t > dl, base = YAW(i), hx = clamp((this.s.now.x - m.x) * -0.004, -0.4, 0.4); let ears = 0, arms = 0, nod = 0, yaw = base, hop = 0;
      if (md === 'ждут' && on1) { ears = 0.7; nod = 0.12; yaw = hx; hop = 2; }
      if (md === 'ах' && on1) { ears = 1.1; yaw = hx; hop = 4 + Math.max(0, 9 * Math.sin(clamp((t - dl) / 0.4) * Math.PI)); }
      if (md === 'хлопают' && on1) { ears = 0.5; arms = 1; yaw = hx + Math.sin(t * 5 + i) * 0.12; hop = 4 + Math.abs(Math.sin(t * 6 + i * 1.7)) * 3.4; m.clap += dt * (20 + r * 6); }
      if (md === 'смех' && on1) { ears = 0.3; yaw = i % 2 ? hx : base * 1.4; nod = Math.sin(t * 15 + i * 2) * 0.12 - 0.1; hop = 2 + Math.sin(t * 15 + i) * 1.3; }
      if (md === 'прячутся' && on1) { ears = -0.8; hop = -21; nod = 0.3; }
      const k = md === 'тихо' ? 0.12 : 0.3; m.ears = mix(m.ears, ears, k); m.arms = mix(m.arms, arms, k); m.nod = mix(m.nod, nod, k); m.yaw = mix(m.yaw, yaw, k * 0.7); m.hop = mix(m.hop, hop, 0.4); if (m.arms < 0.03) m.clap = 0;
    });
  }
  private calm(): boolean { const q = this.s; return (Object.keys(DEF) as Key[]).every((k) => Math.abs(q.now[k] - DEF[k][0]) < (k === 'x' || k === 'y' || k === 'z' ? 0.7 : 0.45)) && !this.bits.length && this.mice.every((m) => Math.abs(m.hop) < 0.3); }
  private choose(): void {
    if (!this.next && ((this.now !== 'ждёт' && this.rnd() < 0.7) || this.rnd() < 0.2 || this.n < 100)) { this.now = 'ждёт'; this.little = ['ухо', 'палочка', 'щурится', 'зал', 'усы'][Math.floor(this.rnd() * 5)]; this.little0 = this.n; return; }
    if (!this.bag.length) { this.bag = Object.keys(ACTS); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    this.act = this.next || this.bag.pop()!; this.next = ''; this.now = this.act; this.at0 = this.n; this.little = ''; this.log.push(`${this.T.toFixed(0)}с ${this.act}`);
  }
  private stop(): void { this.act = ''; this.hatX = null; this.hatK = 0; this.hatFlip = 0; this.gone = false; this.tiny = null; this.lie = 0; this.pinK = 1; this.hold.clear(); this.wind = [0, 0, 0]; this.bunOn = false; this.bun.s = 1; this.bun.paws = null; this.chain = null; this.birds = []; this.cards = []; this.ringAt = null; this.cut = null; this.string = null; this.coinAt = null; this.roses = []; this.chz = null; this.nr = 0; this.sm = null; this.bites = [0, 0, 0, 0]; this.patch = []; this.fan = 0; this.wrap = 0; this.noMoon = false; this.face = this.face2 = 0; this.wandIn = 1; }
  /** Мелочи покоя. */
  private small(t: number): void {
    const g = this.s.to;
    if (this.little === 'ухо') { if (on(0.6, 0.85, t)) g.earL = 0.4; if (on(1, 1.2, t)) g.earL = 0.35; }
    if (this.little === 'палочка' && on(0.4, 2.6, t)) { const a = (t - 0.4) / 2.2 * TAU * 2; this.wandTo = [Math.sin(a) * 0.9 + 0.3 * (1 - Math.abs(Math.sin(a))), 0.3, Math.cos(a)]; this.look(this.tip(), 0.7); }
    if (this.little === 'щурится' && on(0.5, 2.4, t)) { this.lids(on(0.8, 1.9, t) ? 0.95 : 0.5); g.smile = 1.6; }
    if (this.little === 'зал') { if (on(0.4, 1.4, t)) this.look([-60, 100, 24]); if (on(1.4, 2.5, t)) this.look([66, 100, 24]); this.brow(0.5, 0.9); }
    if (this.little === 'усы' && on(0.4, 2.4, t)) { const m = add(this.B.hc, sub(at(this.B.hc, this.B.head, [17, 27, -6]), this.B.hc), 1.1); this.reach(0, add(m, [Math.sin(t * 9) * 2, 3, Math.cos(t * 9) * 2]), { curl: 0.7 }); g.wh = 0.6 + Math.sin(t * 9) * 0.3; g.lidL = 0.6; this.brow(0.2, 1.1); }
  }

  // ——— что показать ———
  /** Медленное меняется через кадр, как в рисованном кино, быстрое — каждый кадр: запись для Roblox легче, глазу ровно. */
  private twos(): void {
    const B = this.shape(), M = this.cloths(), T = this.lines0(), o = this.shown, odd = this.n % 2 === 1 && !!o && !this.leap0(); const slow = (a: Body, b?: Body) => !!b && a.prims.length === b.prims.length && a.prims.every((p, i) => { const q = b.prims[i].c; return Math.abs(p.c[0] - q[0]) + Math.abs(p.c[1] - q[1]) + Math.abs(p.c[2] - q[2]) < 1.5; });
    const calm = (a: Mesh, b?: Mesh) => !!b && a.id === b.id && a.quads.length === b.quads.length && a.quads.every((q, i) => { const v = q.p[0], w = b.quads[i].p[0]; return Math.abs(v[0] - w[0]) + Math.abs(v[1] - w[1]) + Math.abs(v[2] - w[2]) < 1.5; }); const copy = (m: Mesh): Mesh => ({ ...m, quads: m.quads.map((q) => ({ ...q, p: q.p.map((v) => [...v] as V3) })) });
    const hero = odd && slow(B[0], o!.b[0]) && slow(B[1], o!.b[1]); this.shown = { b: B.map((b, i) => (odd && (i > 1 ? slow(b, o!.b[i]) : hero) && B.length === o!.b.length ? o!.b[i] : b)), m: M.map((m, i) => (odd && hero && calm(m, o!.m[i]) ? o!.m[i] : copy(m))), t: hero && T.length === o!.t.length ? o!.t : T, p: hero ? o!.p : this.proxy0() };
  }
  private leap0(): boolean { return this.tiny !== null && this.tiny !== undefined; }
  private shown: { b: Body[]; m: Mesh[]; t: Thread[]; p: Prim[] } | null = null;
  bodies(): Body[] { return this.shown?.b ?? this.shape(); }
  proxies(): Prim[] { return this.shown?.p ?? this.proxy0(); }
  meshes(): Mesh[] { return this.shown?.m ?? this.cloths(); }
  threads(): Thread[] { return this.shown?.t ?? this.lines0(); }
  private shape(): Body[] {
    const P = this.P, out: Body[] = []; let hero: Prim[] = [];
    if (!this.gone) { hero = heroPrims(P, this.B); if (this.tiny) { hero = carry(hero, HOME, this.tiny.k, this.tiny.off).filter((p) => p.c[2] > this.tiny!.cut); } }
    out.push({ ink: INK, prims: hero }); const hideHat = this.gone && this.act === 'карта'; out.push({ ink: INK, prims: hideHat ? [] : hatPrims(this.hat, this.T, this.open) });
    if (this.wandIn >= 0 && !this.gone) out.push({ ink: INK, prims: wandPrims(this.grip(), this.wand, 34, this.wandG) });
    if (this.bunOn) out.push({ ink: hex('#4a1640'), prims: bunPrims(this.bun) });
    this.birds.forEach((b, i) => b.mode < 0 || out.push({ ink: hex('#3a3a78'), prims: dovePrims(b, i) }));
    if (this.ringAt) out.push({ ink: hex('#5a1c10'), prims: hoop(this.ringAt, basis(0, 0, 0), 47) });
    if (this.cut) out.push({ ink: INK, prims: shears(this.cut.o, this.cut.d, this.cut.a) });
    if (this.coinAt) out.push({ ink: hex('#5a1c10'), prims: coin(this.coinAt.c, this.coinAt.m) });
    if (this.roses.length) out.push({ ink: hex('#2a0a1a'), prims: this.roses.flatMap((r) => rose(r.p, r.d)) });
    if (this.chz) out.push({ ink: hex('#5a1c10'), prims: cheese(this.chz.p, this.chz.m) });
    this.mice.forEach((m, i) => out.push({ ink: MOUSE_INK, prims: mousePrims(m, i) }));
    return out;
  }
  private proxy0(): Prim[] { if (this.nr > 105) return []; const c = this.cape.p, out: Prim[] = []; for (const i of [1, 4, 8, 12, 15]) for (let j = 1; j + 3 < NV; j += 3) out.push(cone(c[j * NU + i], c[(j + 3) * NU + i], 3.4, 3.4, NAVY)); return out; }
  private cloths(): Mesh[] {
    const { B } = this, cp: V3[] = [], out: Mesh[] = [], big = this.cards[0]?.big && this.gone;
    if (!big && this.nr < 105) out.push({ quads: sheet(this.cape.p, NU, NV), skin: capeSkin(this.T), ink: hex('#070720'), id: 60 });
    if (this.pinK > 0.9 && !this.gone) { for (const k of [0, 1, 2]) for (let i = 0; i < NU; i++) { const c = collar(i), e = Math.sin(i / (NU - 1) * Math.PI), w = 1 + k * 0.2; cp.push(at(B.cc, B.chest, [c[0] * w - k * 1.2 * e, c[1] * w, 9 + k * (6.5 - e * 1.5)])); } out.push({ quads: sheet(cp, NU, 3), skin: collarSkin, ink: hex('#070720'), id: 61 }); }
    if (this.chain) out.push(...this.chain.quads());
    this.birds.forEach((b, i) => b.mode < 0 || out.push({ quads: doveQuads(b), skin: (u, _v, _f, k) => DOVEC[u > 0.86 || u < 0.14 ? Math.max(0, k - 1) : k], ink: hex('#3a3a78'), id: 80 + i }));
    this.cards.forEach((c, i) => out.push({ quads: [cardQuad(c.c, c.m, c.w, c.h)], skin: cardSkin(c.s, this.face && c.big ? this.court : i === 0 ? (() => null) : undefined, c.big ? 3 : 1), ink: hex('#3a1430'), id: 100 + i, glow: c.big }));
    return out;
  }
  private court = (u: number, v: number): RGB | null => {
    let f = this.face; if (v > 0.5) { u = 1 - u; v = 1 - v; f = this.face2; } const X = Math.abs(u - 0.5) * 88, Y = Math.abs(v - 0.5) * 124; if (X > 37.5 || Y > 55.5) return null; if (X > 36.7 || Y > 54.7) return GOLD[1];
    const q = project([HX, 4, 34]), px = this.faces[Math.max(0, f - 1)]; const c = px.at(q[0] + (u - 0.5) * 88 * 1.8, q[1] - (0.5 - v) * 124 * 1.8); if (Y < 0.7) return GOLD[1]; if (c) return c;
    const a = Math.atan2(0.62 - v, u - 0.5), w = Math.floor((a / TAU + 0.5) * 28) & 1; return w ? [255, 220, 156] : [255, 243, 207];
  };
  private lines0(): Thread[] {
    const { P, B } = this, out: Thread[] = [], tn = this.tiny; if (!this.gone) for (const p of whiskers(P, B)) { const q = tn ? p.map((v) => add(add(HOME, sub(v, HOME), tn.k), tn.off)) : p; out.push({ p: q, c: hex('#fff6ea'), slack: 6 }); if (!tn) out.push({ p: q.map((v) => add(v, [0, 0, 0.62])), c: hex('#fff6ea'), slack: 6 }); }
    if (this.string) out.push({ p: this.string, c: hex('#ffffff') });
    if (!this.gone && !tn) { const m = add(B.hc, sub(at(B.hc, B.head, [16.6, -19, -1]), B.hc), 1.12), k = at(B.cc, B.chest, [10, -9, 2]); const L: V3[] = []; for (let i = 0; i <= 8; i++) L.push(add(mixV(m, k, i / 8), [Math.sin(i / 8 * 3.14) * 5, 2, -Math.sin(i / 8 * 3.14) * 4])); out.push({ p: L, c: GOLD[2], slack: 8 }); }
    return out;
  }
  get noShade(): boolean { return this.nr > 120; }
  sky(px: Px): void {
    if (!this.noMoon) return; const M = this.mo, c = project([this.s.now.x, 0, 74 + (this.s.now.z - 31) * 0.8]); if (this.nr > 0) night(px, c[0], c[1], this.nr, this.T);
    const B = [-0.12, 0.42, -0.6, 0.12].map((a, k): [number, number, number] => { const d = k === 3 ? 0.72 : 1; return [M.x + Math.cos(a) * M.r * d, M.y + Math.sin(a) * M.r * d, 25 * this.bites[k]]; });
    moon(px, M.x, M.y, M.r, (x, y, q) => { let rim = false; for (const [bx, by, r] of B) { if (r < 1) continue; const a = Math.atan2(y - by, x - bx), d = hyp(x - bx, y - by) - r - Math.abs(Math.sin(a * 5)) * 2.4; if (d < 0) return; if (d < 2.6) rim = true; } px.set(x, y, rim ? hex('#d99a3c') : q); });
    if (this.sm) starMouse(px, this.sm, this.T);
    for (const p of this.patch) { if (p.t < 0) { px.set(Math.round(p.a[0]), Math.round(p.a[1]), [255, 255, 255]); continue; } const k = p.t * p.t * (3 - 2 * p.t), x = Math.round(mix(p.a[0], p.b[0], k)), y = Math.round(mix(p.a[1], p.b[1], k) - Math.sin(k * Math.PI) * 26); for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) px.set(x + u, y + v, Math.abs(u) + Math.abs(v) > 1 ? GOLD[3] : [255, 255, 255]); }
  }
  over(px: Px): void {
    for (const b of this.bits) {
      const q = project(b.p), x = Math.round(q[0]), y = Math.round(q[1]), z = len(sub(b.p, CAM)), k = b.t / b.life; if (x < 0 || y < 0 || x >= W || y >= H || q[2] < 5 || px.z[y * W + x] < z - 4) continue;
      if (b.k === 'пыль') { const r = k < 0.5 ? 1 : 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (Math.abs(u) + Math.abs(v) <= r) px.set(x + u, y + v, GOLD[u + v < 0 ? 3 : 1]); continue; }
      const r = k < 0.45 ? (b.s > 0.6 ? 2 : 1) : k < 0.8 ? 1 : 0; px.set(x, y, GOLD[4]); for (let i = 1; i <= r; i++) for (const [u, v] of [[i, 0], [-i, 0], [0, i], [0, -i]]) px.set(x + u, y + v, GOLD[i === r ? 2 : 3]);
    }
  }
  marks(): Record<string, V3> { return { голова: this.B.hc, тело: this.P.o, лапаЛ: this.P.hands[0], лапаП: this.P.hands[1], хвост: this.tail.p[12] }; }
  feet(): V3[] { const up = this.lie > 0.01 || this.gone || this.tiny; return this.ft.f.map((f): V3 => (up ? [f.p[0], f.p[1], 99] : f.p)); }
  back(): void {}
}
const DOVEC: RGB[] = ['#8f9cd4', '#d4dcf8', '#ffffff', '#ffffff'].map(hex);
const capeSkin = (T: number): Skin => (u, v, front, k) => {
  if (u < 0.018 || u > 0.982 || v > 0.965) return GOLD[Math.min(3, k + (v > 0.955 ? 0 : 0))];
  const X = (u - 0.5) * (50 + v * 75), Z = v * 57;
  if (!front) { // подкладка: кусок ночи со звёздами
    const a = h2(Math.floor(X / 2.2) + 90, Math.floor(Z / 2.2)); if (a > 0.95) return Math.sin(T * Math.PI + a * 700) > -0.2 ? [255, 255, 255] : NIGHTS[4]; return NIGHTS[k];
  }
  const cx = Math.round(X / 13), cz = Math.round((Z - (cx & 1) * 6.5) / 13), a = X - cx * 13, b = Z - cz * 13 - (cx & 1) * 6.5; return star(a, -b, 3.6) ? GOLD[Math.min(3, k + 1)] : NAVY[k];
};
const collarSkin: Skin = (u, v, front, k) => (v > 0.86 || u < 0.03 || u > 0.97 ? GOLD[k] : front ? NAVY[k] : NIGHTS[Math.min(4, k + 1)]);
void ell; void H; void W; void suit; void hyp; void doveQuads; void HAT; type _q = Quad;
