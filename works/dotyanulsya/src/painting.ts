// Одна история без остановок: от первой клетки до девочки с фонарём. Каждый тянется к звезде, а дотягивается последний.
import { add, at, basis, clamp, cone, dir, ell, H, hex, mix, mixV, norm, part, project, rng, sub, W, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life, Painting } from '../engine/frame';
import { bones, LAMP } from './bones';
import { ptero, star, STAR, storm } from './dusk';
import { drop, way } from './earth';
import { ACTS, alive, blend, makeBody, REACH, WAYS, type Act, type Way } from './hero';
import { hairSway, kin, type Kin, type Shot } from './kin';
import * as folk from './kinfolk';
import { girl, lamp, type GirlPose } from './girl';
import { lit, type Glow } from './lit';
import { fresco, STARP, wall } from './fresco';
import { butter, fire, fly, herd, RISE } from './land';
import { cell, colony, friend, type Look } from './micro';
import { bay, h2, INK, MINT, P, R, seg } from './paint';
import { flags } from './pit';
import { grow, reach, rex, type Rex, type RexPose } from './rex';
import { LEVEL, sea, skin } from './sea';
import { bury, coming, drain, iris, land, ss, trench, warm, type Scene } from './world';
type Folk = 'worm' | 'lancet' | 'jaws' | 'lobe' | 'tetra' | 'liz' | 'cyno' | 'mouse' | 'lemur' | 'ape' | 'austr' | 'erect' | 'sapi';
const G0 = 71, DOWN = 122, BONEINK = hex('#24103c'), dt = 1 / 24, TAU = 6.283; // G0 — насколько выше ходят после удара
interface Step { who: Folk; d: V3; age: number; era: Scene | null; name: string }
const FAMILY: Step[] = [
  { who: 'worm', d: [0, 0, 0], age: 2, era: null, name: 'червячок' }, { who: 'lancet', d: [0, 0, 0], age: 3, era: null, name: 'первая хорда' }, { who: 'jaws', d: [0, 0, 0], age: 4, era: null, name: 'рыба с челюстями' }, { who: 'lobe', d: [-4, 0, 0], age: 4, era: null, name: 'рыба с крепкими плавниками' },
  { who: 'tetra', d: [4, 0, 0], age: 4, era: 'swamp', name: 'первый с лапами' }, { who: 'liz', d: [0, 0, 11], age: 4, era: 'coal', name: 'первая ящерка' }, { who: 'cyno', d: [6, 0, 0], age: 4, era: 'perm', name: 'почти зверь' },
  { who: 'mouse', d: [14, 0, G0], age: 4, era: 'ash', name: 'зверёк' }, { who: 'lemur', d: [4, 0, G0 + 6], age: 4, era: 'jungle', name: 'лазун' }, { who: 'ape', d: [0, 0, G0], age: 4, era: 'grove', name: 'человекообразная обезьяна' }, { who: 'austr', d: [-4, 0, G0], age: 4, era: 'savanna', name: 'встал на ноги' }, { who: 'erect', d: [-4, 0, G0], age: 4, era: 'night', name: 'человек с огнём' }, { who: 'sapi', d: [-36, 0, G0], age: 4, era: 'cave', name: 'мы' },
];
const base = FAMILY.map((s) => folk.put(folk[s.who](), s.d)), STAR3: Glow = { p: [88, 30, 210], r: 170, mint: 0.3 }, FIRE3: Glow = { p: [88, 40, 96], r: 130, mint: 0 };
const ways = FAMILY.map((s): Way => ({ ...WAYS[s.who], rest: WAYS[s.who].rest && add(WAYS[s.who].rest!, s.d), floor: WAYS[s.who].floor > 0 ? WAYS[s.who].floor + s.d[2] : WAYS[s.who].floor })), FREE: Way = { ...WAYS.mouse, rest: null, floor: -99 };
const glowOf = (k: number): Glow => (FAMILY[k].who === 'erect' ? FIRE3 : STAR3), mixG = (a: Glow, b: Glow, f: number): Glow => ({ p: mixV(a.p, b.p, f), r: mix(a.r, b.r, f), mint: mix(a.mint, b.mint, f) });
/** Точка экрана на глубине y → место в мире. */
const E = (u: number) => u * u * (3 - 2 * u);
const pin = (sx: number, sy: number, y: number): V3 => { const [x0, y0, , k] = project([0, y, 80]); return [(sx - x0) / k, y, 80 - (sy - y0) / k]; };
/** Тот же вид, другая поза: без смены шкуры и без зажмуренных глаз. */
const pose = (a: Kin, b: Kin, f: number): Kin => { if (f <= 0) return a; if (f >= 1) return b; const q = folk.between(a, b, f); return { ...q, next: null, f: 0, head: { ...q.head, lid: 0 } }; };
/** Раздуть из ниточки: k — доля своей толщины. */
const swell = (K: Kin, k: number): Kin => ({ ...K, r: K.r.map((v) => v * k), head: { ...K.head, r: K.head.r.map((v) => v * k) as V3, eye: [K.head.eye[0] * k, K.head.eye[1] * k, K.head.eye[2] * k, K.head.eye[3] * k, K.head.eye[4]], feel: K.head.feel * k, fwd: K.head.fwd * k } });
const RX: V3 = [-14, -10, 0], EGG: V3 = [-6, 34, 0], SMALL = 0.42, MX: V3 = [-64, 64, 0]; // рекс, яйцо, рост зверька рядом с ним
/** Рывок вверх: быстро дотянулся, повисел, медленно осел. */
const lunge = (t: number) => { const u = (t / 1.9) % 1; return 0.4 + 0.6 * (u < 0.24 ? E(u / 0.24) : u < 0.55 ? 1 : 1 - E((u - 0.55) / 0.45)); };
/** Рекс: eff — тянется изо всех сил, awe — звезда совсем рядом. */
function king(eff: number, awe: number, look: number, t: number, lid: number, jaw: number): RexPose {
  const P = reach(), br = Math.sin(t * 1.5), q = Math.sin(t * 2.1) * eff, m = (a: number, b: number, c: number) => mix(mix(a, b, eff), c, awe);
  P.up = mix(0.72, 1, Math.max(eff, awe)); P.lean = m(0, 0.8 + q * 0.12, 1.4); P.hp = m(0.02, 0.26, 0.36) - look * 0.62 + br * 0.015; P.hy += Math.sin(t * 0.6) * 0.06 + look * 0.1; P.hr += Math.sin(t * 0.45) * 0.05; P.jaw = m(0.12, 0.36, 0.42) + jaw; P.lid = Math.max(lid, m(0.24, 0.08, 0)); P.crest = m(0.1, 0.6, 1.4); P.toe = [m(0, 0.25, 1), m(0.1, 0.75, 1.2)]; P.breath = br; P.brow = m(0.5, 1, 1.2);
  P.gaze = [mix(-0.3, 0.1, look), mix(0.3, -0.36, look)]; P.reach = [mixV(mixV([70, 20, 96], [86, 16, 124], eff), [88, 14, 134], awe), mixV(mixV([64, -22, 100], [82, -24, 132], eff), [84, -26, 144], awe)].map((v, i) => add(v, [q * 2.4, 0, q * 2.4 + Math.sin(t * 1.3 + i) * 1.2])) as [V3, V3];
  P.tail = P.tail.map((v, i) => add(v, [Math.sin(t * 0.8 + i * 0.7) * (4 - i) * 1.6, Math.sin(t * 1.1 + i * 0.8) * (4 - i) * 2.2, Math.sin(t * 0.9 + i) * (4 - i) * 1.4])); return P;
}
const SHELL = R('#6c4c74', '#b08c94', '#e8ccac', '#fff0d0', '#ffffff');
function egg(crack: number, shake: number, small: number, lid: V3 | null, lidA: number): Prim[] {
  const c = add(EGG, [Math.sin(shake * 40) * shake * 1.6, 0, 14]), B = basis(0, 0, Math.sin(shake * 33) * shake * 0.14), dec = (q: V3): RGB | null => (h2(Math.floor(q[0] / 3), Math.floor(q[2] / 3 + q[1] * 0.4), 71) > 0.78 ? hex('#c4708c') : null), zig = Math.abs(shake);
  const z = 1 - small / 34; if (z < 0.04) return []; const put = (p: Prim) => grow(p, [EGG[0], EGG[1], 0], z); if (!lid) return part('яйцо', [put(ell(c, B, [11.5, 11.5, 14.5], SHELL, 0, (q) => (crack > 0 && Math.abs(q[2] - 2 - Math.abs(((q[0] * 0.35 + q[1] * 0.2) % 2 + 2) % 2 - 1) * 4) < 0.7 && q[0] * 0.05 + 0.5 < crack ? INK : dec(q))))]); void zig;
  const low = ell(c, B, [11.5, 11.5, 14.5], SHELL, 0, dec), cap = ell(lid, basis(0, 0, lidA), [11.5, 11.5, 14.5], SHELL, 0, dec); low.cuts = [{ n: norm([0.2, 0, 1]), d: 1 }]; cap.cuts = [{ n: norm([0.1, 0, -1]), d: -3 }]; return part('яйцо', [put(low), grow(cap, lid, z)]);
}
const torch = (h: V3, k: number): Prim[] => part('факел', [cone(add(h, [-4, 4, -20], k), add(h, [8, 0, 20], k), 2.4 * k, 3 * k, R('#3c1840', '#743444', '#b4644c', '#ec9c5c'), 0), cone(add(h, [7, 0, 16], k), add(h, [9, 0, 25], k), 4.6 * k, 5.4 * k, R('#54183c', '#a03c34', '#e87838', '#ffc850'), 0)]);
// где лежит лапа рекса и где висит фонарь — всегда одно место
const PIC = () => fresco(king(1, 0, 0, 0, 0, 0.3));
const DIG = (() => { const P0 = king(1, 0, 0, 0, 0, 0); P0.o = [RX[0], RX[1], -66]; const r = rex(P0), [, e, h] = r.j.arms[0]; const claw = add(h, sub(h, e), 0.78), q = project(add(claw, [0, 0, -18])), eye = project(at(r.hc, r.hm, [12, 10, 8.7])); return { claw, L: [Math.round(q[0]), Math.round(q[1])] as [number, number], eye }; })();
type Where = { k: 'sea' } | { k: 'drain'; f: number } | { k: 'land'; s: Scene; n: Scene | null; f: number; den: number } | { k: 'near'; f: number } | { k: 'bury'; f: number } | { k: 'dig'; from: Scene | null; f: number };
interface Micro { k: 'cell' | 'colony'; x: number; y: number; z: number; f: number; reach: number; round: number; guest: V3 | null; pal: [number, number] | null; d: number; line: number; thin: number }
interface Beat { n: string; d: number; f(u: number, t: number): void }
const lerp = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
class Tale implements Life {
  T = 0; now = ''; log: string[] = []; shade: RGB = [1, 1, 1]; flash = 0; leap = false;
  private r: () => number; private plan: Beat[] = []; private i = 0; private e = 0; private b = makeBody(); private ph = 0; private bph = 0; private lid = 0; private blinkAt = 2; private last: Record<string, string> = {};
  private where: Where = { k: 'sea' }; private age = 0; private m: Micro | null = null; private lk: Look = { open: 1, gx: 0.2, gy: -0.22, mouth: 0 };
  private K: Kin | null = null; private way: Way = WAYS.worm; private glow: Glow | null = STAR3; private fat = 1; private hand: V3 | null = null; private act: Act | null = null; private au = 0;
  private torch = 0; private strokes = 0; private art = 0; private splash = 0; private k = 0; private sink = 0; private down = DOWN; private more = 0; private hole = 0; private lamp = 0; private ring = 0; private trail: V3[] = []; private rot = 0;
  private rx: { P: RexPose; s: number; bone: boolean } | null = null; private shell: { crack: number; shake: number; sink: number; cap: V3 | null; a: number } | null = null; private g: GirlPose | null = null; private lampAt: V3 | null = null; private sweep = -1; private bead: [number, number, number] | null = null; private storm = 0; private near = 0; private dirt = 0;
  private seen: Record<string, { n: number; t: number }> = {};
  private made: { T: number; b: Body[]; s: Shot | null; r: Rex | null } | null = null; private mask = new Uint8Array(W * H); private was = new Uint32Array(W * H); private ready = false;
  constructor(seed: number) { this.r = rng(seed); this.lap(); this.tick(); }
  private between(a: number, b: number) { return a + this.r() * (b - a); }
  // ——— история ———
  /** Часы картины: в начале круга ноль, а последняя сценка отсчитывает к нему. Поэтому круг смыкается без скачка. */
  private C = 0;
  private lap(): void {
    this.plan = [...this.cells()]; this.i = 0; this.e = 0;
    for (let k = 0; k < FAMILY.length; k++) { if (k === 7) this.plan.push(...this.kingdom()); this.plan.push(...(k === 12 ? this.cave() : this.live(k))); if (k < 12 && k !== 6) this.plan.push(this.turn(k)); }
    this.plan.push(...this.trench());
  }
  /** Стадия живёт: одно-два своих занятия, потом тянется к звезде. */
  private live(k: number): Beat[] {
    const s = FAMILY[k], all = ACTS[s.who].filter((a) => a.n !== this.last[s.who] || ACTS[s.who].length === 1), pick = all[Math.floor(this.r() * all.length)], more = this.r() < 0.45 ? all.filter((a) => a !== pick)[0] : null; this.last[s.who] = pick.n;
    const stay = () => { this.K = base[k]; this.way = ways[k]; this.glow = glowOf(k); this.k = k; this.age = s.age; this.where = s.era ? { k: 'land', s: s.era, n: null, f: 0, den: 0 } : { k: 'sea' }; this.torch = s.who === 'erect' ? 1 : 0; };
    return [pick, ...(more ? [more] : []), REACH].map((a) => ({ n: `${s.name}: ${a.n}`, d: a.d * this.between(0.95, 1.1), f: (u) => { stay(); this.act = a; this.au = u; } }));
  }
  /** Один превращается в следующего, не опуская лапу. */
  private turn(k: number): Beat {
    const a = FAMILY[k], c = FAMILY[k + 1]; return { n: `${a.name} → ${c.name}`, d: 4.4, f: (u) => { const f = E(clamp(u)); this.act = REACH; this.au = 0.2; this.k = f < 0.5 ? k : k + 1; this.K = folk.between(base[k], base[k + 1], f); this.way = blend(ways[k], ways[k + 1], f); this.glow = mixG(glowOf(k), glowOf(k + 1), f); this.age = mix(a.age, c.age, f);
      this.where = a.era ? { k: 'land', s: a.era, n: c.era, f: u, den: 0 } : c.era ? { k: 'drain', f: u } : { k: 'sea' }; this.torch = c.who === 'erect' ? ss(0.45, 0.8, f) : a.who === 'erect' ? 1 - ss(0.2, 0.5, f) : 0; } };
  }
  private cells(): Beat[] {
    const go = (o: Partial<Micro>) => { this.where = { k: 'sea' }; this.K = null; this.k = 0; this.act = null; this.m = { k: 'cell', x: 134 + Math.sin(this.C * 0.55) * 9 + Math.sin(this.C * 0.23) * 7, y: 214 + Math.sin(this.C * 0.7 + 1) * 8, z: 1, f: 0, reach: 0, round: 0, guest: null, pal: null, d: 0, line: 0, thin: 0, ...o }; };
    const side = this.r() < 0.5 ? 1 : -1, y0 = this.between(130, 180), hold = [this.between(0.4, 0.9), this.between(0.3, 0.8), this.between(0.3, 0.7)];
    const sight = (gx: number, gy: number, mouth = 0) => { this.lk.gx = mix(this.lk.gx, gx, 0.16); this.lk.gy = mix(this.lk.gy, gy, 0.16); this.lk.mouth = mix(this.lk.mouth, mouth, 0.2); };
    return [
      { n: 'клетка плывёт', d: 4.5, f: (u) => { this.age = 0.1 * u; go({}); sight(Math.sin(u * 5) * 0.25, -0.2); } },
      { n: 'клетка встречает соседку', d: 6.4, f: (u) => { this.age = 0.1 + 0.2 * u; const a = E(lerp(0, 0.62, u)), w = E(lerp(0.62, 0.8, u)); go({}); const m = this.m!, X = side > 0 ? 326 : 306, px = mix(X, m.x + 74, a) + Math.sin(u * 14) * 9 * (1 - a), py = mix(y0, m.y + 4, a) + Math.cos(u * 11) * 7 * (1 - a); if (w < 0.3) m.pal = [mix(px, m.x + 58, w / 0.3), py]; else m.guest = [mix(50, 20, (w - 0.3) / 0.7), mix(6, 18, (w - 0.3) / 0.7), 1.05]; sight(clamp((px - m.x) / 200, -0.3, 0.34), u < 0.66 ? 0.05 : 0.25, u > 0.45 && u < 0.72 ? 1 : 0.1); } },
      { n: 'соседка осталась жить внутри', d: 5, f: (u) => { const f = E(lerp(0.2, 1, u)); this.age = mix(0.3, 1, u); go({ f, guest: [mix(20, 36, f) + Math.sin(this.C * 0.7 + 2) * 2 * f, mix(18, 20, f), 1.05] }); sight(u < 0.35 ? 0.05 : 0.2, u < 0.35 ? 0.3 : -0.22, 0.3); } },
      { n: 'клетка с ядром тянется', d: 6, f: (u) => { this.age = 1; go({ f: 1, reach: Math.sin(clamp(u * 1.15) * 3.14), guest: u < 0.05 ? [36, 20, 1.05] : null }); sight(0.24, -0.26, Math.sin(u * 3.14) * 0.7); } },
      { n: 'клетка округлилась', d: 1.8, f: (u) => { go({ f: 1, round: E(u) }); sight(0, 0, 0); this.lk.open = Math.min(this.lk.open, 1 - Math.sin(u * 3.14) * 0.7); } },
      { n: 'делится: две, четыре, восемь', d: 11.5, f: (u, t) => { let d = 0, s = t; for (let i = 0; i < 4; i++) { const L = 2.1; d += clamp(s / L); s -= L; if (i < 3) { const h = hold[i]; s -= clamp(s, 0, h); } } go({ k: 'colony', d: Math.min(4, d) }); sight(Math.sin(u * 7) * 0.2, -0.1); } },
      { n: 'дружная стайка', d: 5.5, f: (u) => { go({ k: 'colony', d: 4 }); sight(0.2, -0.24); } },
      { n: 'стайка вытянулась в червячка', d: 6.4, f: (u) => { const line = lerp(0.02, 0.62, u), thin = E(lerp(0.62, 0.96, u)); go({ k: 'colony', d: 4, line, thin }); this.K = base[0]; this.way = ways[0]; this.glow = STAR3; this.fat = E(lerp(0.56, 0.98, u)); if (this.fat < 0.1) this.K = null; this.act = REACH; this.au = 0; this.age = 1 + ss(0.2, 1, u); if (u >= 1) this.m = null; } },
    ];
  }
  private kingdom(): Beat[] {
    const z = SMALL, M = folk.mouse(), hop = (x: number, y: number) => -(x - y) / (64 * z), home = pin(way(1)[0] + 2, way(1)[1] + 9, 95), P0 = pin(way(0)[0], 263, 92), look = this.r() < 0.5, peek = folk.put(M, add(home, [0, 0, 0]), 0.36), CX: V3 = [-29, 72, 0];
    const world = (den: number) => { this.where = { k: 'land', s: 'dusk', n: null, f: 0, den }; this.k = 6; this.torch = 0; this.act = null; }, mice = (K: Kin) => { this.K = K; this.way = FREE; this.glow = STAR3; };
    const crown = (s: number): V3 => { const p = this.rx!, r = rex(p.P), c = add(RX, sub(r.hc, RX), s); return add(c, [0, 0, 1], 22 * s * (p.P.head ?? 1)); }; let from: V3 | null = null;
    const hideout = (u: number, duck = 0) => { mice(folk.put(M, add(home, [0, 0, -10], duck), 0.36)); this.act = duck > 0.1 ? null : REACH; this.au = u; };
    return [
      { n: 'почти зверь → зверёк', d: 5, f: (u) => { const f = E(u); this.act = REACH; this.au = 0.2; this.k = 6; this.K = folk.between(base[6], folk.put(M, MX, z), f); this.way = blend(ways[6], FREE, f); this.glow = STAR3; this.where = { k: 'land', s: 'perm', n: 'dusk', f: u, den: 0 }; this.shell = { crack: 0, shake: 0, sink: 34 * (1 - ss(0.55, 1, u)), cap: null, a: 0 }; this.rx = null; } },
      { n: 'зверёк нюхает яйцо', d: 4.4, f: (u, t) => { world(0); const f = E(lerp(0, 0.2, u)), g = E(lerp(0.16, 0.5, u)), p = mixV(MX, CX, g); mice(folk.put(pose(M, folk.scurry(hop(p[0], MX[0])), f), p, z)); const K = this.K!; this.K = { ...K, head: { ...K.head, pitch: K.head.pitch + (g > 0.95 ? Math.sin(t * 11) * 0.07 : 0) } }; this.shell = { crack: 0, shake: 0, sink: 0, cap: null, a: 0 }; } },
      { n: 'в яйце кто-то есть', d: 2.2, f: (u) => { world(0); const j = Math.sin(clamp(u * 2.4) * 3.14), p = add(CX, [-12 * E(lerp(0, 0.4, u)), 0, j * 9]); mice(folk.put(pose(folk.scurry(hop(CX[0], MX[0])), M, E(lerp(0.05, 0.4, u)) * 0.6), p, z)); this.shell = { crack: ss(0.2, 0.9, u), shake: 1 - Math.abs(u * 2 - 1), sink: 0, cap: null, a: 0 }; } },
      { n: 'зверёк удирает в нору', d: 4.2, f: (u, t) => { const q = add(CX, [-12, 0, 0]), run = E(lerp(0.06, 0.44, u)), w = lerp(0.4, 0.92, u); world(run > 0.3 ? Math.max(0.55 * lerp(0.3, 1, run), w * 1.15 + 0.55) : 0); let p = mixV(q, P0, run); p[1] = mix(q[1], 92, clamp(run * 2.4)); let a = 0; if (w > 0) { const [x, y] = way(w), [x2, y2] = way(Math.min(1, w + 0.06)); p = pin(x, y + 13, 95); a = -Math.atan2(y2 - y, Math.max(4, x2 - x)) * (w < 0.94 ? 1 : 0) * clamp(w * 8); }
        const S = folk.tilt(folk.scurry(hop(p[0], MX[0]) - t * 2.2 * clamp(w * 9) * (w < 1 ? 1 : 0)), a), out = E(lerp(0, 0.1, u)), K0 = folk.put(pose(pose(folk.scurry(0), M, 0.6), S, out), p, z), K = w >= 0.8 ? pose(K0, folk.put(M, home, 0.36), E(lerp(0.9, 1, u))) : K0; mice(K); this.shell = { crack: 1, shake: 0.4 + 0.6 * Math.abs(Math.sin(t * 5)), sink: 0, cap: null, a: 0 }; } },
      { n: 'рекс вылупился', d: 5, f: (u, t) => { world(1.1); hideout(0); const s = mix(0.1, 0.17, E(lerp(0, 0.7, u))); this.rx = { P: { ...king(ss(0.45, 0.7, u), 0, 0.5 * Math.sin(lerp(0.15, 0.45, u) * 3.14), t * 1.6, this.lid, 0.1), head: 1.75 }, s, bone: false }; const rise = E(lerp(0, 0.24, u)); this.rx.P.o = add(RX, [0, 0, -60 * (1 - rise)]); const c = crown(s); this.shell = { crack: 1, shake: 0, sink: 0, cap: c, a: Math.sin(t * 2) * 0.12 }; from = c; } },
      { n: 'рекс растёт', d: 8.5, f: (u, t) => { world(1.1); hideout(u); const s = 0.17 * Math.pow(1 / 0.17, E(lerp(0.04, 1, u))), step = Math.sin(u * 40) * 0.03 * (1 - u); this.rx = { P: { ...king(0.55 + 0.45 * Math.sin(u * 9), 0, 0, t, this.lid, 0.08), head: mix(1.75, 1, E(u)) }, s: s * (1 + step * 0.4), bone: false }; const f = from ?? crown(0.17), v = lerp(0, 0.14, u), z1 = f[2] + 26 * v - 90 * v * v * 1.4; this.shell = u < 0.62 ? { crack: 1, shake: 0, sink: 34 * ss(0.3, 0.6, u), cap: [f[0] - 34 * v, f[1] + 30 * v, Math.max(9, z1) - 6 * ss(0.3, 0.6, u)], a: 2.2 * v } : null; } },
      { n: 'рекс тянется изо всех сил', d: this.between(4.6, 5.6), f: (u, t) => { world(1.1); hideout(u); this.shell = null; this.rx = { P: king(lunge(t), 0, 0, t, this.lid, 0.12 * lunge(t)), s: 1, bone: false }; } },
      { n: look ? 'рекс заметил соседа' : 'рекс переводит дух', d: 4.4, f: (u, t) => { const g = Math.sin(E(clamp(u)) * 3.14); world(1.1); hideout(0, look ? ss(0.2, 0.35, u) * (1 - ss(0.62, 0.8, u)) : 0); this.rx = { P: king(lunge(0) * (1 - Math.min(1, g * 1.5)), 0, look ? Math.min(1, g * 1.4) : 0.25 * g, t, this.lid, look ? 0 : 0.2 * Math.max(0, Math.sin(t * 3)) * g), s: 1, bone: false }; } },
      { n: 'ещё чуть-чуть', d: this.between(3.6, 4.6), f: (u, t) => { world(1.1); hideout(u); this.rx = { P: king(E(Math.min(1, t * 3)) * lunge(t + 0.9), 0, 0, t, this.lid, 0.15), s: 1, bone: false }; } },
      { n: 'звезда летит навстречу', d: 6, f: (u, t) => { world(1.1); hideout(u); this.where = { k: 'near', f: lerp(0, 0.7, u) }; this.near = E(lerp(0, 0.75, u)); this.storm = ss(0.3, 0.9, u); this.glow = mixG(STAR3, { p: [100, 120, 40], r: 120, mint: 0.35 }, this.near); this.rx = { P: king(mix(0.4, 1, E(lerp(0, 0.15, u))), E(lerp(0.15, 0.6, u)), 0, t, 0, 0.1), s: 1, bone: false }; this.flash = ss(0.93, 1, u); } },
      { n: 'пепел укрыл всех', d: 11, f: (u, t) => {
        this.flash = 1 - ss(0.02, 0.16, u); this.storm = 0; this.near = 0; this.k = 7; this.act = null; this.sink = 188 * ss(0.06, 0.8, u); this.where = { k: 'bury', f: ss(0.03, 0.55, u) }; this.rx = { P: king(1, 0, 0, 0, 0, 0), s: 1, bone: true }; this.rx.P.o = [RX[0], RX[1], -this.sink];
        const c = lerp(0.12, 0.72, u), x = 208 + Math.sin(c * 7) * 5 + c * 4, y = c <= 0 ? way(1)[1] + 9 + this.sink : mix(way(1)[1] + 9 + this.sink * (1 - c), RISE + 2, E(c)), out = E(lerp(0.74, 1, u)); this.dirt = c > 0.02 && c < 1 ? 1 : 0; if (c > 0 && c < 1 && (!this.trail.length || this.C - this.rot > 0.12)) { this.trail.push([x - 4, y - this.sink - 5, 11]); this.rot = this.C; }
        const p = pin(x, y + 8 * lerp(0, 0.2, c), 95), S = folk.tilt(folk.scurry(t * 2.6 * (c < 1 ? 1 : 0)), 1.25 * (1 - lerp(0.72, 0.8, u))), K0 = c < 0.12 ? pose(folk.put(M, p, 0.36), folk.put(S, p, 0.36), E(c / 0.12)) : folk.put(S, p, 0.36); mice(out > 0 ? pose(K0, base[7], out) : K0); this.glow = STAR3; if (u > 0.74) { this.act = REACH; this.au = 0; } } },
      { n: 'зверёк осмотрелся', d: 3, f: (u, t) => { const s = FAMILY[7]; this.flash = 0; this.dirt = 0; this.K = base[7]; this.way = ways[7]; this.k = 7; this.act = ACTS.mouse[2]; this.au = u; void s; void t; this.sink = 188; this.where = { k: 'bury', f: 1 }; const n = Math.round(this.trail.length * lerp(0, 0.9, u)); this.trail.forEach((q, i) => { if (i < n) q[2] = Math.max(0, q[2] - 0.8); }); if (u >= 1) this.trail = []; this.bonesAt(-188); } },
    ];
  }
  private bonesAt(z: number): void { if (this.rx?.bone && this.rx.P.o[2] === z) return; this.rx = { P: king(1, 0, 0, 0, 0, 0), s: 1, bone: true }; this.rx.P.o = [RX[0], RX[1], z]; }
  private cave(): Beat[] {
    const n = 100, hold = () => { this.K = base[12]; this.way = ways[12]; this.glow = STAR3; this.k = 12; this.torch = 0; this.where = { k: 'land', s: 'cave', n: null, f: 0, den: 0 }; };
    const spot = (q: number): V3 => { const i = clamp(Math.floor(q), 0, n - 1), L = PIC().path, a = L[i], b = L[Math.min(n - 1, i + 1)], u = clamp(q - i); return pin(mix(a[0], b[0], u) - 7, mix(a[1], b[1], u) + 7, -16); }, starAt = pin(STARP[0] - 8, STARP[1] + 8, -16);
    return [
      { n: 'мы: рисуем рекса', d: 13, f: (u, t) => { hold(); this.act = null; const q = lerp(0.1, 0.94, u) * n; this.art = 1; this.strokes = q / n; this.hand = mixV(add(base[12].limbs[0].end, [0, 0, 0]), add(spot(q), [0, 0, Math.sin(t * 13) * 1.2]), E(lerp(0, 0.1, u))); } },
      { n: 'мы: рисуем звезду', d: 3.4, f: (u) => { hold(); this.act = null; this.strokes = 1 + lerp(0.25, 0.9, u); const a = lerp(0.25, 0.9, u) * 12.5; this.hand = add(mixV(spot(n - 1), starAt, E(lerp(0, 0.22, u))), [Math.cos(a) * 4 * lerp(0.2, 0.3, u), 0, Math.sin(a) * 4 * lerp(0.2, 0.3, u)]); } },
      { n: 'мы: смотрим, что вышло', d: 3.2, f: (u) => { hold(); this.strokes = 2; this.act = ACTS.sapi[0]; this.au = u; const a = E(lerp(0.02, 0.3, u)); if (a < 1) this.hand = add(mixV(starAt, ways[12].rest!, a), [0, -4, 4], Math.sin(a * 3.14)); } },
    ];
  }
  private trench(): Beat[] {
    const { claw, L } = DIG, stage = (down: number, more: number) => { this.down = down; this.more = more; this.where = { k: 'dig', from: null, f: 1 }; this.act = null; this.bonesAt(-66 - down + more); this.k = 13; };
    const side = (o: V3, yaw: number, i: number, f: number, out = 16, z = 26): V3 => at(o, basis(yaw), [f, i ? -out : out, z]); // рука сбоку от тела, куда бы оно ни повернулось: i 0 — левая, с фонарём
    const still = (o: V3): GirlPose => ({ o, yaw: 0.6, bend: 0, hy: -0.1, hp: 0.3, hr: 0.05, lid: this.lid, gaze: [0.1, 0.2], smile: 0.5, hand: [side(o, 0.6, 0, 3), add(o, [23, -5, 44])], hip: 26, feet: [add(o, [1, 5, 4]), add(o, [-1, -5, 4])], t: 0 });
    const X0 = -36, X1 = 113, top = (down: number) => G0 + DOWN - down, small = folk.put(folk.sapi(), [X0, 0, G0], 0.52), carry = (g: GirlPose): V3 => add(g.hand[0], [1.5, 1, -1]);
    const turnY = 2.45, B0: V3 = [87, 6, 26], LX = add(claw, [0, 3, -2]), ladder = (z: number) => mix(100, 113, clamp((z - 26) / 167));
    const last = (u: number): GirlPose => { const k = E(u), hip = mix(26, 15, k); return { ...still(B0), yaw: turnY, bend: 0.12, hy: -0.4, hp: mix(0.05, 0.14, k), hr: 0.1, lid: Math.max(0.05, this.lid), gaze: [0.1, 0.1], smile: 1, hand: [add(claw, [9, 5, -4]), side(B0, turnY, 1, mix(3, 9, k), mix(15, 11, k), mix(25, 21, k))], hip, feet: [mixV(add(B0, [-3, 5, 4]), add(B0, [9, 3, 3]), k), add(B0, [-2, -5, 4])] }; };
    return [
      { n: 'пещера отступает, мы → девочка', d: 6.4, f: (u) => { stage(DOWN, 0); this.where = { k: 'dig', from: 'cave', f: lerp(0, 0.8, u) }; this.art = 1 - lerp(0.02, 0.2, u); this.hand = null; const f = E(lerp(0.02, 0.5, u)); this.K = pose(base[12], small, f); this.way = { ...ways[12], rest: mixV(ways[12].rest!, add([X0, 0, G0], WAYS.sapi.rest!, 0.52), f), floor: -99 }; this.glow = STAR3; this.act = REACH; this.au = 0.2; this.sweep = u > 0.55 ? lerp(0.54, 0.92, u) : -1; if (this.sweep >= 1) this.K = null; if (this.sweep > 0) { this.g = still([X0, 0, G0]); this.lampAt = carry(this.g); } this.lamp = 0; } },
      { n: 'девочка идёт к раскопу', d: 6, f: (u) => { stage(DOWN, 0); this.K = null; this.sweep = -1; const e = lerp(0.08, 0.94, u), s = E(e) * (X1 - X0), Lh = 17, a = E(lerp(0, 0.1, u)) * (1 - E(lerp(0.9, 1, u))), g = still([X0 + s, 0, G0]); g.yaw = mix(0.6, 0.25, a); g.hp = mix(0.3, 0, a); const ends = 2 * Lh * Math.round((X1 - X0) / (2 * Lh)); void ends;
        const foot = (i: number): V3 => { const c = s / (2 * Lh) + (i ? 0.5 : 0), n = Math.floor(c), fr = c - n, m = E(lerp(0.1, 0.6, fr)), x = (n + m - (i ? 0.5 : 0)) * 2 * Lh - Lh * 0.2, sw = Math.sin(lerp(0.1, 0.6, fr) * 3.14); return [X0 + clamp(x, Math.max(0, s - 22), s + 22), i ? -5 : 5, G0 + 4 + sw * 5 * a]; }; g.feet = [mixV(g.feet[0], foot(0), a), mixV(g.feet[1], foot(1), a)]; g.hip = 25.5 + Math.abs(Math.sin((s / (2 * Lh)) * TAU)) * 1.4 * a; const sw = Math.sin((s / (2 * Lh)) * TAU) * 7 * a; g.hand = [side(g.o, g.yaw, 0, 3 - sw * 0.4), mixV(g.hand[1], side(g.o, g.yaw, 1, 4 + sw, 13, 27), a)]; this.g = g; this.lampAt = carry(g); this.lamp = 0; } },
      { n: 'копаем вниз: 66 миллионов лет', d: 7.5, f: (u) => { const down = mix(DOWN, 34, E(lerp(0.12, 1, u))); stage(down, 0); this.hole = E(lerp(0.02, 0.9, u)); const g = still([X1, 0, top(down)]), a = E(lerp(0, 0.16, u)); g.yaw = mix(0.6, 2.3, a); g.hp = mix(0.3, -0.3, a); g.gaze = [0.05, mix(0.2, -0.3, a)]; g.hand[0] = side(g.o, g.yaw, 0, 3); g.hand[1] = mixV(g.hand[1], side(g.o, g.yaw, 1, 3, 14), a); g.smile = 0.8; this.g = g; this.lampAt = carry(g); } },
      { n: 'спускается по лестнице', d: 8, f: (u) => { const down = 34 * (1 - E(lerp(0, 0.34, u))); stage(down, 0); this.hole = 1; const z0 = top(down), a = E(lerp(0, 0.14, u)), c = lerp(0.1, 0.96, u), z = mix(z0, B0[2] + 1, c), step = 15, o: V3 = [mix(X1, ladder(z), a), mix(0, 8, a), z], g = still(o); g.yaw = mix(2.3, 4.55, a); g.hp = mix(-0.3, 0.15, a); g.bend = -0.06 * a; g.gaze = [0, 0.1];
        const rung = (off: number, lead: number, x: number, w: number): V3 => { const q = (z0 - z) / (2 * step) + off, n = Math.floor(q), fr = E(lerp(0.15, 0.55, q - n)); return [ladder(z) + x, w, Math.max(B0[2] + (lead > 20 ? 20 : 4), z0 - (n + fr - off) * 2 * step + lead)]; }; g.feet = [mixV(g.feet[0], rung(0, 4, -5, 0), a), mixV(g.feet[1], rung(0.5, 4, 5, 0), a)]; g.hand = [side(o, g.yaw, 0, mix(3, -4, a)), mixV(side(o, g.yaw, 1, mix(3, 12, a), 17, mix(26, 34, a)), rung(0.5, 40, -6, 0), E(lerp(0.07, 0.2, u)))]; this.g = g; this.lampAt = carry(g); this.lamp = 0; } },
      { n: 'вешает фонарь на коготь', d: 5.2, f: (u) => { stage(0, 0); const a = E(lerp(0, 0.24, u)), up = E(lerp(0.28, 0.6, u)), g = last(0), h = last(0); g.yaw = mix(4.55, turnY, a); g.hy = mix(-0.1, -0.4, a); g.smile = 0.6; const o0: V3 = [ladder(B0[2]), 8, B0[2] + 1]; g.o = mixV(o0, B0, a); g.feet = h.feet.map((f, i) => mixV(add(o0, [i ? 5 : -5, -8, 3]), add(f, [0, 0, Math.sin(clamp(a * 2 - i) * 3.14) * 4]), a)) as [V3, V3]; const rest = side(g.o, g.yaw, 0, mix(-4, 4, a)), hang = add(LX, [2, 1, 1]); g.hand = [mixV(rest, hang, up), side(g.o, g.yaw, 1, mix(9, 3, a), mix(8, 15, a) + Math.sin(a * 3.14) * 6, mix(38, 25, a))]; this.lampAt = up < 1 ? mixV(carry(g), LX, ss(0.8, 1, up)) : LX; if (up >= 1) g.hand[0] = mixV(hang, last(0).hand[0], E(lerp(0.68, 0.9, u))); this.lamp = ss(0.6, 0.98, u); this.g = g; } },
      { n: 'дотянулся', d: 6.5, f: (u) => { stage(0, 0); const k = lerp(0.02, 0.24, u), g = last(k); this.lamp = 1; this.lampAt = LX; this.g = g; } },
      { n: 'капля уходит сквозь слои', d: 5.4, f: (u) => { const m = 67 * E(lerp(0.12, 0.8, u)); stage(0, m); const g = last(1); this.lampAt = add(LX, [0, 0, m]); this.g = this.lift(g, m); const v = lerp(0.04, 0.86, u), y = mix(L[1] + 12, 440, v * v * 0.55 + v * 0.45), x = mix(L[0], 144, E(v)) + Math.sin(v * 9) * 5 * v * (1 - v) * 4; this.bead = [x, y - m, ss(0, 0.06, u)]; } },
      { n: 'в капле снова море', d: 4.6, f: (u) => { stage(0, 67); this.lampAt = add(LX, [0, 0, 67]); this.g = this.lift(last(1), 67); this.bead = null; this.age = 0; this.ring = 6 + 470 * Math.pow(u, 1.9); const e = E(lerp(0.05, 1, u)); const T = this.C; this.lk = { ...this.lk, gx: 0.15, gy: -0.24, mouth: 0 }; this.m = { k: 'cell', x: mix(144, 134 + Math.sin(T * 0.55) * 9 + Math.sin(T * 0.23) * 7, e), y: mix(373, 214 + Math.sin(T * 0.7 + 1) * 8, e), z: mix(0.12, 1, e), f: 0, reach: 0, round: 0, guest: null, pal: null, d: 0, line: 0, thin: 0 }; } },
    ];
  }
  private lift(g: GirlPose, m: number): GirlPose { const q = (v: V3): V3 => add(v, [0, 0, m]); return { ...g, o: q(g.o), hand: [q(g.hand[0]), q(g.hand[1])], feet: [q(g.feet[0]), q(g.feet[1])] }; }
  // ——— такт ———
  tick(): void {
    this.T += dt; this.C += dt; const t = this.T; this.e += dt; this.leap = false;
    if (this.e >= this.plan[this.i].d) { this.plan[this.i].f(1, this.plan[this.i].d); this.e -= this.plan[this.i].d; if (++this.i >= this.plan.length) { this.lap(); this.clean(); } if (this.i === this.plan.length - 1) this.C = this.e - this.plan[this.i].d; }
    const b = this.plan[this.i]; if (this.now !== b.n) { this.now = b.n; this.log.push(`${t.toFixed(0)} с ${b.n}`); }
    // моргает сам, иногда дважды
    this.blinkAt -= dt; if (this.blinkAt < -0.3) this.blinkAt = this.r() < 0.18 ? 0.12 : this.between(1.8, 5); this.lid = this.blinkAt < 0 ? Math.sin(clamp(-this.blinkAt / 0.3) * 3.14) : 0; this.lk.open = 1 - this.lid;
    this.hand = null; this.fat = 1; this.bead = null; this.m = null; this.ring = 0; this.sweep = -1; this.shell = null; if (this.where.k !== 'dig') { this.g = null; this.lampAt = null; } this.splash = 0;
    b.f(clamp(this.e / b.d), this.e); if (this.k > 6 && this.k < 13 && this.where.k === 'land') this.bonesAt(-188); if (this.k < 6 || (this.k === 6 && this.where.k === 'land' && this.where.s === 'perm')) this.rx = null; if (this.k < 12) this.art = 0;
    if (this.flash > 0.5) this.leap = true;
    this.b.rest(); if (this.act) this.act.f(this.au, this.b.to as never, t); if (this.hand) this.b.to.mouth = 0.5; if (this.way === ways[3]) this.splash = clamp((this.b.now.bz - 6) / 12);
    this.b.step(dt); this.ph += dt * this.way.hz * TAU * this.b.now.fast; this.bph += dt * this.way.breath * TAU; const w = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25; hairSway[0] = w * 1.6; hairSway[1] = Math.sin(t * 1.4) * 0.6; hairSway[2] = 0;
    const land = this.where.k === 'land' || this.where.k === 'near' ? (this.k < 7 ? (this.where.k === 'land' && this.where.s === 'swamp' && !this.where.n ? 1 : 1) : 0) : this.where.k === 'drain' ? ss(0.75, 1, this.where.f) : 0; this.shade = [mix(1, 0.55, land), mix(1, 0.5, land), mix(1, 0.7, land)]; this.made = null;
  }
  private clean(): void { this.where = { k: 'sea' }; this.rx = null; this.g = null; this.lampAt = null; this.K = null; this.hole = 0; this.lamp = 0; this.down = DOWN; this.more = 0; this.trail = []; this.strokes = 0; this.art = 0; this.torch = 0; this.act = null; this.b = makeBody(); this.k = 0; }
  // ——— тела ———
  private alive(): Kin | null { if (!this.K) return null; let K = alive(this.K, this.way, this.b, this.T, this.lid, this.ph, this.bph); if (this.hand) { const h = this.hand, hx = clamp((h[0] + 4) * 0.5, 0, 14), l = K.limbs[0]; K = { ...K, s: K.s.map((p, i) => add(p, [1, 0, 0], hx * (i / (K.s.length - 1)))), limbs: K.limbs.map((q, i) => (i ? q : { ...l, end: h, dir: norm([0.8, -0.3, 0.75]), aim: 1 })) }; } return this.fat < 1 ? swell(K, this.fat) : K; }
  private build() {
    if (this.made?.T === this.T) return this.made; const b: Body[] = []; let s: Shot | null = null, r: Rex | null = null, mask: Uint8Array | undefined; LAMP.on = this.lamp; if (this.lampAt) LAMP.p = add(this.lampAt, [0, 1, -16]);
    if (this.ring > 0) { mask = this.mask; const [x0, y0] = [144, 373], R2 = (this.ring + 3) ** 2; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = (x - x0) ** 2 + (y - y0) ** 2 < R2 ? 1 : 0; }
    if (this.rx) { const q = this.rx; r = rex(q.P); if (q.bone) b.push({ ink: BONEINK, prims: tag('кости ', bones(r.j, q.P)), mask, side: 0 }); else { const g = this.near > 0 ? lit(r.prims, { p: [96, 40, 186], r: mix(60, 260, this.near), mint: 0.42 }) : r.prims; b.push({ ink: INK, prims: tag('рекс ', q.s === 1 ? g : g.map((p) => grow(p, RX, q.s))) }); const f = (v: V3): V3 => add(RX, sub(v, RX), q.s); r = { ...r, hc: f(r.hc), hands: r.hands.map(f), feet: r.feet.map(f), tail: f(r.tail) }; } }
    if (this.shell) { const e = this.shell; b.push({ ink: INK, prims: egg(e.crack, e.shake, e.sink, e.cap, e.a) }); }
    const K = this.alive(); let line = 0; if (this.sweep >= 0) { mask = this.mask; line = Math.round(mix(108, 204, this.sweep)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = y + Math.sin(x * 0.4) * 2 < line ? 1 : 0; }
    if (K) { s = kin(K); const deep = this.where.k === 'sea' || this.where.k === 'drain' ? 'вода ' : this.where.k === 'near' || this.where.k === 'bury' || (this.where.k === 'land' && this.where.s === 'dusk' && this.where.den > 0) ? 'нора ' : ''; b.push({ ink: INK, prims: tag(deep, this.glow ? lit(s.prims, this.glow) : s.prims), mask: this.sweep >= 0 ? mask : undefined, side: 0 }); if (this.torch > 0.02) b.push({ ink: INK, prims: torch(s.hands[0], this.torch) }); }
    if (this.g && (this.sweep < 0 || this.sweep > 0)) { const G = girl(this.g), side = this.sweep >= 0 ? 1 : 0, p = this.lamp > 0 ? lit(G.prims, { p: add(this.lampAt!, [4, 40, -6]), r: 40 + 80 * this.lamp, mint: 0.12 }) : G.prims; b.push({ ink: INK, prims: tag('девочка ', p), mask, side }); if (this.lampAt) b.push({ ink: INK, prims: lamp(this.lampAt, 0.06 + Math.sin(this.C * 2.2) * 0.05), mask, side }); }
    return (this.made = { T: this.T, b, s, r });
  }
  bodies(): Body[] { return this.build().b; }
  marks(): Record<string, V3> {
    const { s, r } = this.build(), o: Record<string, V3> = {}, put = (k: string, v: V3) => { o[k] = v; };
    if (s && this.K && this.fat === 1) { put('голова', s.hc); put('лапа вверх', s.hands[0]); put('лапа вниз', s.hands[1]); }
    if (r) { put('рекс голова', r.hc); put('рекс лапа', r.hands[0]); put('рекс хвост', r.tail); }
    if (this.g) { put('девочка', this.g.o); put('девочка рука', this.g.hand[0]); put('фонарь', this.lampAt ?? this.g.hand[1]); }
    if (this.m) put('клетка', [this.m.x - 144, 0, 258 - this.m.y]);
    // кто ушёл из кадра и вернулся через круг, тот уже новая точка: старое место с новым сравнивать нельзя
    const out: Record<string, V3> = {}; for (const k in o) { const w = (this.seen[k] ??= { n: 0, t: -9 }); if (this.T - w.t > dt * 1.5) w.n++; w.t = this.T; out[w.n > 1 ? `${k} (${w.n}-й раз)` : k] = o[k]; } return out;
  }
  // ——— миры ———
  back(px: Px): void {
    if (!this.ready) { warm(px); this.ready = true; } const t = this.C, w = this.where, st = (s = 1) => star(px, STAR[0], STAR[1], s, t);
    if (w.k === 'sea') { sea(px, t, this.age); this.micro(px); }
    else if (w.k === 'drain') { sea(px, t, 4); drain(px, this.level(), w.f); st(); }
    else if (w.k === 'land') { land(px, w.s, w.n, w.f, w.den, 0); this.things(px, w.s, w.n, w.f); st(w.s === 'ash' ? mix(0.7, 1, w.f) : w.n === 'ash' ? mix(1, 0.7, w.f) : 1); if (this.art > 0) wall(px, PIC(), this.strokes); }
    else if (w.k === 'near') { coming(px, w.f); { const z = (1 + w.f * 1.6) * (1 - ss(0.35, 0.75, w.f)); if (z > 0.1) star(px, mix(STAR[0], 240, w.f), mix(STAR[1], 66, w.f), z, t); } if (this.storm > 0) storm(px, t, this.storm); }
    else if (w.k === 'bury') { bury(px, w.f, Math.round(this.sink), 0, this.trail.map(([x, y, r]) => [x, y + Math.round(this.sink), r])); st(0.7 * clamp(w.f * 2)); }
    else { const { L } = DIG, y = 58 - (DOWN - this.down) - this.more; trench(px, this.down, this.more, this.hole, this.lamp > 0 ? this.lamp * 190 : 0, L[0], L[1], w.from, w.f); if (y > -30) star(px, STAR[0], y, 1, t); if (w.f >= 1) flags(px, Math.round(this.down - this.more), t); if (this.art > 0 && w.from) wall(px, PIC(), 2, this.art); }
    if (this.ring > 0) { this.was.set(new Uint32Array(px.data.buffer, px.data.byteOffset, W * H)); sea(px, t, 0); this.micro(px); iris(px, this.was, 144, 373, this.ring); }
  }
  private level(): number { return this.where.k === 'drain' ? mix(LEVEL, 392, Math.pow(ss(0.04, 0.96, this.where.f), 1.15)) : LEVEL; }
  private micro(px: Px): void {
    const m = this.m, t = this.C; if (!m) return; if (m.k === 'cell') { if (m.pal) friend(px, m.pal[0], m.pal[1], t, this.lk.open); cell(px, m.x, m.y, m.z, t, m.f, m.reach, this.lk, m.guest, m.round); return; }
    const K = m.line > 0 ? alive(base[0], WAYS.worm, this.b, t, 0, this.ph, this.bph) : null, sp = K ? K.s.map((p, i): V3 => { const q = project(p); return [q[0], q[1], K.r[i] * 1.02 + 0.6]; }) : []; colony(px, m.x, m.y, t, m.d, this.lk, m.line, sp, m.thin);
  }
  /** Мелкая жизнь вокруг: появляется и уходит вместе со своей эпохой. */
  private things(px: Px, s: Scene, n: Scene | null, f: number): void {
    const t = this.C, v = (e: Scene) => (s === e ? (n ? 1 - ss(0, 0.45, f) : 1) : n === e ? ss(0.55, 1, f) : 0), out = (e: Scene) => 1 - v(e);
    if (v('coal') > 0.02) { const q = out('coal') * 190, watch = this.act?.n === 'следит за стрекозой', a = this.au * 6.6; if (watch) fly(px, 206 - Math.sin(a) * 58, 84 - Math.cos(a * 0.8) * 26, 1.1, t * 40, Math.cos(a) > 0 ? -1 : 1); else fly(px, 92 + Math.sin(t * 0.7) * 46 - q, 66 + Math.sin(t * 1.3) * 16, 1.1, t * 40, Math.cos(t * 0.7) > 0 ? 1 : -1); fly(px, 176 + Math.sin(t * 0.5 + 2) * 60 + q, 36 + Math.sin(t * 0.9) * 10, 0.6, t * 40, Math.cos(t * 0.5 + 2) > 0 ? 1 : -1); }
    if (v('dusk') > 0.02) { const q = out('dusk') * 160; for (const [i, y, z, sp] of [[0, 46, 1, 9], [1, 62, 0.65, 7], [2, 76, 0.5, 6]] as const) { const x = (((t * sp + i * 97) % 380) + 380) % 380 - 40; ptero(px, x - q, y + Math.sin(t * 0.5 + i) * 6, z, t * (3.4 + i)); } }
    if (v('savanna') > 0.02) { const q = out('savanna') * 130; [[0, 0.7], [18, 0.55], [34, 0.75], [54, 0.5]].forEach(([x, z], i) => { const go = clamp(Math.sin(t * 0.35 + i * 1.7) * 2), X = 176 + x + Math.sin(t * 0.35 + i * 1.7) * -6 + q; herd(px, X, 172, z, hex('#5c2450'), t, go); }); }
    if (v('night') > 0.02) fire(px, 226, 191, v('night'), t); if (v('cave') > 0.02) fire(px, 268, 193, 0.55 * v('cave'), t);
    if (v('jungle') > 0.02 && !(this.act?.n === 'бабочка на носу')) for (const [i, x, y] of [[0, 176, 96], [1, 128, 60], [2, 92, 96]] as const) butter(px, x + Math.sin(t * 0.6 + i * 2) * 34 + out('jungle') * 170 * (i - 1 || 1), y + Math.sin(t * 1.1 + i) * 14, i, t * 9 + i);
  }
  front(px: Px): void {
    const t = this.C, w = this.where, { s } = this.build();
    if (s) for (const [a, b] of s.whiskers) { const p = project(a), q = project(b); if (this.sweep >= 0) break; seg(px, p[0], p[1], q[0], q[1], hex('#fff4dc')); }
    if (w.k === 'sea' || w.k === 'drain' || this.ring > 0) { const keep = this.ring > 0 ? new Uint32Array(px.data.buffer, px.data.byteOffset, W * 110).slice() : null; const lv = this.level(); if (lv < 266) { const hx = project([44, -14, 130])[0]; skin(px, t, lv, hx, w.k === 'drain' ? (lv < 190 ? 0.8 * (1 - ss(0, 0.3, w.f)) * ss(0, 0.08, w.f) : 0) : this.splash); } if (keep) { const o = new Uint32Array(px.data.buffer, px.data.byteOffset, W * 110); for (let y = 0; y < 110; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 144, y - 373) > this.ring - 4) o[y * W + x] = keep[y * W + x]; } }
    if (s && this.act?.n === 'хватает пузырь' && this.k === 2) { const u = this.au, q = project(add(s.mouth, s.hm.f, 6)); if (u < 0.45) { const k = E(u / 0.45), x = q[0] + 46 * (1 - k) + Math.sin(t * 5) * 3 * (1 - k), y = q[1] + 92 * (1 - k); for (let i = 0; i < 22; i++) { const a = i * 0.2856; P(px, x + Math.cos(a) * 6, y + Math.sin(a) * 6, MINT[i > 13 && i < 18 ? 4 : 2]); } P(px, x - 2, y - 2, MINT[4]); P(px, x - 3, y - 1, MINT[4]); } else if (u > 0.82) for (let i = 0; i < 4; i++) { const v = (u - 0.82) / 0.18, x = q[0] + i * 4 + Math.sin(t * 6 + i) * 2, y = q[1] - v * 40 - i * 6; for (let a = 0; a < 8; a++) P(px, x + Math.cos(a * 0.785) * 2, y + Math.sin(a * 0.785) * 2, MINT[3]); } }
    if (s && this.act?.n === 'бабочка на носу') { const u = this.au, q = project(add(at(s.hc, s.hm, [30, 0, 4]), [0, 0, 5])), k = u < 0.35 ? E(u / 0.35) : u < 0.82 ? 1 : 1 - E((u - 0.82) / 0.18); butter(px, mix(u < 0.5 ? 270 : 60, q[0], k) + Math.sin(t * 3) * 14 * (1 - k), mix(40, q[1], k) + Math.cos(t * 2.4) * 10 * (1 - k), 0, k > 0.98 ? t * 1.6 : t * 9); }
    if (s && this.torch > 0.05) { const q = project(add(s.hands[0], [9, 0, 24], this.torch)); fire(px, q[0], q[1] + 4, 0.42 * this.torch, t); }
    const ash = w.k === 'bury' ? 1 : w.k === 'land' ? (w.s === 'ash' ? 1 - ss(0, 0.5, w.f) : 0) : 0;
    if (ash > 0) { for (let i = 0; i < 90 * ash; i++) { const v = 14 + h2(i, 3, 811) * 22, y = ((h2(i, 2, 811) * RISE + t * v) % RISE + RISE) % RISE, x = ((h2(i, 1, 811) * W + Math.sin(t * 0.8 + i) * 9 + t * 5) % W + W) % W; P(px, x, y, hex(i % 9 === 0 ? '#ff9458' : i % 3 ? '#a888b8' : '#d8c4d8')); if (i % 7 === 0) P(px, x + 1, y, hex('#a888b8')); } }
    if (this.act?.n === 'нюхает росток' && this.k === 7) { const h = 15 * E(lerp(0.02, 0.45, this.au)) , [x, y] = [214, RISE + 1]; for (let j = 0; j < h; j++) P(px, x + Math.sin(j * 0.3) * 1.2, y - j, MINT[j > h - 4 ? 2 : 1]); if (h > 6) for (const e of [-1, 1]) for (let a = 0; a < Math.min(6, h - 6); a++) for (let b = 0; b < 3 - a * 0.4; b++) P(px, x + e * (a + 1), y - h + 1 - a * 0.6 + b, MINT[e > 0 ? 3 : 2]); }
    if (this.dirt && s) { const q = project(s.hc); for (let i = 0; i < 10; i++) { const u = (t * 2.4 + h2(i, 1, 821)) % 1, a = -2.6 + h2(i, 2, 821) * 2; P(px, q[0] + Math.cos(a) * u * 22, q[1] - 6 + Math.sin(a) * u * 16 + u * u * 24, hex(i % 2 ? '#a8b0c8' : '#6c6890')); } }
    if (this.sweep > 0 && this.sweep < 1) { const y = Math.round(mix(108, 204, this.sweep)); for (let x = 70; x < 150; x++) { const i = Math.round(y - Math.sin(x * 0.4) * 2) * W + x; if (px.obj[i] || px.obj[i - W * 3] || px.obj[i + W * 3]) { P(px, x, y - Math.sin(x * 0.4) * 2, MINT[4]); P(px, x, y - Math.sin(x * 0.4) * 2 + 1, MINT[2]); } if (h2(x, Math.floor(t * 12), 831) > 0.96) P(px, x, y - h2(x, 3, 832) * 18, MINT[3]); } }
    if (this.lampAt && this.sweep !== 0 && this.ring < 150) { const q = project(add(this.lampAt, [0, 1, -18.7])); if (this.lamp > 0.05) star(px, q[0], q[1], 0.55 * this.lamp, t); }
    if (this.lamp > 0.9 && this.ring < 200) { const e = DIG.eye, k = 0.5 + 0.5 * Math.sin(t * 1.7), x = Math.round(e[0]), y = Math.round(e[1] - this.more); for (const [a, b, c] of [[0, 0, 4], [1, 0, 3], [-1, 0, 3], [0, 1, 3], [0, -1, 3]] as const) P(px, x + a, y + b, MINT[c]); if (k > 0.4) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) P(px, x + a, y + b, MINT[2]); }
    if (this.bead) { const [x, y, k] = this.bead; for (let i = 1; i < 16; i++) { const j = i * 3; if (h2(i, Math.floor(t * 10), 841) > 0.35) P(px, x + Math.sin(i + t * 4) * i * 0.18, y - j, MINT[i < 5 ? 3 : i < 10 ? 2 : 1]); } for (let b = -5; b <= 4; b++) for (let a = -4; a <= 4; a++) { const r = b < 0 ? Math.hypot(a * (1 - b * 0.22), b * 0.8) : Math.hypot(a, b); if (r < 3.6 * k) P(px, x + a, y + b, MINT[r < 1.6 ? 4 : r < 2.7 ? 3 : 2]); } }
    void bay; void drop; void dir;
  }
}
const tag = (s: string, ps: Prim[]): Prim[] => (s ? ps.map((p) => ({ ...p, g: s + p.g })) : ps);
// ——— что с чем срослось: суставы, а не ошибки ———
const joined: [string, string][] = [], tie = (pre: string, a: string, ...b: string[]) => b.forEach((x) => joined.push([pre + a, x === 'земля' ? x : pre + x]));
for (const p of ['', 'вода ', 'нора ']) {
  tie(p, 'тело', 'голова', 'хвост', 'гребень', 'накидка', 'сумка', 'бусы', 'волосы', 'щетинки', 'хохолок', 'уши'); tie(p, 'голова', 'глаз', 'веко', 'уши', 'усик', 'волосы', 'хохолок', 'гребень', 'бусы', 'накидка'); tie(p, 'веко', 'глаз', 'усик', 'волосы', 'уши'); tie(p, 'волосы', 'уши', 'хохолок', 'бусы', 'накидка', 'сумка'); tie(p, 'накидка', 'бусы', 'сумка'); tie(p, 'хвост', 'гребень', 'перепонка2', 'перепонка3');
  for (const i of [0, 1, 2, 3]) { tie(p, 'плечо' + i, 'тело', 'рука' + i, 'накидка', 'голова', 'волосы', 'перепонка' + i, 'бусы'); tie(p, 'рука' + i, 'ладонь' + i, 'перепонка' + i, 'пальцы' + i); tie(p, 'ладонь' + i, 'пальцы' + i, 'перепонка' + i); tie(p, 'перепонка' + i, 'тело', 'пальцы' + i); }
  tie(p, 'уши', 'плечо0'); // поднятая рука касается уха
  tie(p, 'накидка', 'рука2', 'рука3'); tie(p, 'тело', 'земля', 'рука3', 'ладонь3', 'пальцы3'); // ноги под подолом; ящерка лежит на брюхе; дальняя задняя лапа поджата под живот
  tie('вода ', 'тело', 'рука0', 'рука1', 'рука2', 'рука3'); // плавники прорастают из боков
  tie(p, 'плечо2', 'плечо3'); if (p) for (const x of ['тело', 'голова', 'глаз', 'веко', 'уши', 'усы', 'усик', 'хвост', 'гребень', 'хохолок', 'щетинки', ...[0, 1, 2, 3].flatMap((i) => ['плечо', 'рука', 'ладонь', 'пальцы', 'перепонка'].map((q) => q + i))]) tie(p, x, 'земля');
}
{
  const all = (pre: string, list: string[]) => list.forEach((x, i) => list.slice(i + 1).forEach((y) => joined.push([pre + x, pre + y])));
  // рекс: соседние части тела, руки и ноги в списке порознь, чтобы рука в животе всё равно была видна
  all('рекс ', ['тело', 'голова', 'челюсть', 'язык', 'зубы', 'глаз', 'хохол']); tie('рекс ', 'тело', 'хвост', 'плечо0', 'плечо1', 'бедро0', 'бедро1'); tie('рекс ', 'хвост', 'бедро0', 'бедро1', 'кисточка');
  for (const i of [0, 1]) { tie('рекс ', 'плечо' + i, 'рука' + i); tie('рекс ', 'рука' + i, 'пальцы' + i); tie('рекс ', 'бедро' + i, 'голень' + i); tie('рекс ', 'голень' + i, 'лапа' + i); }
  const B = ['бедро', 'голень', 'стопа', 'рука', 'лопатка', 'рёбра', 'таз', 'хребет', 'череп', 'челюсть', 'зубы', 'пальцы']; all('кости ', B); B.forEach((x) => joined.push(['кости ' + x, 'земля'])); // скелет лежит в земле, он там и должен быть
  tie('девочка ', 'голова', 'волосы', 'шляпа', 'шея'); tie('девочка ', 'волосы', 'шляпа', 'шея', 'рюкзак', 'тело'); tie('девочка ', 'тело', 'шея', 'рюкзак', 'нога0', 'нога1', 'рукав0', 'рукав1'); tie('девочка ', 'нога0', 'нога1');
  for (const i of [0, 1]) tie('девочка ', 'рукав' + i, 'ладонь' + i, 'рюкзак');
  // мы и девочка стоят на одном месте, но каждый виден только со своей стороны бегущей черты: на экране они не встречаются
  const G = ['тело', 'голова', 'волосы', 'шляпа', 'шея', 'рюкзак', 'кисть', ...[0, 1].flatMap((i) => ['нога' + i, 'рукав' + i, 'ладонь' + i])], M = ['тело', 'голова', 'глаз', 'веко', 'уши', 'волосы', 'хохолок', 'накидка', 'бусы', 'сумка', ...[0, 1, 2, 3].flatMap((i) => ['плечо' + i, 'рука' + i, 'ладонь' + i, 'пальцы' + i])];
  for (const g of G) for (const m of M) joined.push(['девочка ' + g, m]);
  for (const p of ['', 'вода ', 'нора ']) { tie(p, 'тело', 'глаз', 'веко'); for (const i of [0, 1, 2, 3]) tie(p, 'плечо' + i, 'пальцы' + i); }
}
// чего в этом мире не бывает: у рыб нет волос, у зверька в норе нет плавников
const NONE = /^(щетинки|усик|перепонка\d|вода (.*3|накидка|сумка|бусы|волосы|уши|усы)|нора (хвост|гребень|накидка|сумка|бусы|волосы|щетинки|усик|усы|перепонка\d))$/;
export default { title: 'Дотянулся', create: (seed) => new Tale(seed), joined: joined.filter((p) => !p.some((x) => NONE.test(x))) } satisfies Painting;
