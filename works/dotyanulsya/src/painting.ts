// Одна история без остановок: от первой клетки до девочки с фонарём. Все живут на бегу: плывут, роют, прыгают, едят, добывают огонь.
// К звезде тянется только рекс, это его мечта. Дотягивается девочка.
import { add, at, basis, clamp, cone, dir, ell, H, hex, mix, mixV, norm, part, project, rng, sub, W, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life, Painting } from '../engine/frame';
import { bones, LAMP } from './bones';
import { ptero, star, STAR, storm } from './dusk';
import { drop, way, ammonite, fish, spine } from './earth';
import { ACT, alive, makeBody, WAYS, type Act, type Way } from './hero';
import { hairSway, kin, type Kin, type Shot } from './kin';
import * as folk from './kinfolk';
import { bed, BI, biped, bound, GAIT, hold, hop, knot, mouthOf, quad, sit, swim, track } from './march';
import { girl, lamp, type GirlPose } from './girl';
import { lit, type Glow } from './lit';
import { fresco, STARP, wall } from './fresco';
import { butter, fire, fly, herd, logs, RISE } from './land';
import { cell, colony, crumb, friend, type Look } from './micro';
import { bay, h2, INK, MINT, P, R, seg } from './paint';
import { flags, trike } from './pit';
import { grow, reach, rex, type Rex, type RexPose } from './rex';
import { LEVEL, predator, sea, skin, small } from './sea';
import { bury, coming, drain, iris, land, ss, CLEAR, trench, warm, type Ride, type Scene } from './world';
type Folk = 'worm' | 'lancet' | 'jaws' | 'lobe' | 'tetra' | 'liz' | 'cyno' | 'mouse' | 'lemur' | 'ape' | 'austr' | 'erect' | 'sapi';
const G0 = 71, DOWN = 122, BONEINK = hex('#24103c'), dt = 1 / 24, TAU = 6.283; // G0 — насколько выше ходят после удара
interface Step { who: Folk; d: V3; age: number; era: Scene | null; name: string }
const FAMILY: Step[] = [
  { who: 'worm', d: [0, 0, 0], age: 2, era: null, name: 'червячок' }, { who: 'lancet', d: [0, 0, 0], age: 3, era: null, name: 'первая хорда' }, { who: 'jaws', d: [0, 0, 0], age: 4, era: null, name: 'рыба с челюстями' }, { who: 'lobe', d: [-4, 0, 0], age: 4, era: null, name: 'рыба с крепкими плавниками' },
  { who: 'tetra', d: [4, 0, 0], age: 4, era: 'swamp', name: 'первый с лапами' }, { who: 'liz', d: [2, 0, 0], age: 4, era: 'coal', name: 'первая ящерка' }, { who: 'cyno', d: [6, 0, 0], age: 4, era: 'perm', name: 'почти зверь' },
  { who: 'mouse', d: [2, 0, G0], age: 4, era: 'ash', name: 'зверёк' }, { who: 'lemur', d: [4, 0, G0 + 6], age: 4, era: 'jungle', name: 'лазун' }, { who: 'ape', d: [0, 0, G0], age: 4, era: 'grove', name: 'человекообразная обезьяна' }, { who: 'austr', d: [-4, 0, G0], age: 4, era: 'savanna', name: 'встал на ноги' }, { who: 'erect', d: [-4, 0, G0], age: 4, era: 'night', name: 'человек с огнём' }, { who: 'sapi', d: [-36, 0, G0], age: 4, era: 'cave', name: 'мы' },
];
/** Кто в какой позе, когда никуда не идёт. */
const REST: Partial<Record<Folk, V3>> = { liz: [50, -14, 55], mouse: [34, -12, 50], lemur: [44, -15, 6], ape: [38, -24, 12] }, raw = FAMILY.map((s): Kin => { const K = folk[s.who]() as Kin, e = REST[s.who]; return e ? sit(K, e) : K; });
const base = FAMILY.map((s, k) => folk.put(raw[k], s.d)), STAR3: Glow = { p: [88, 30, 210], r: 170, mint: 0.3 }, FIRE3: Glow = { p: [88, 40, 96], r: 130, mint: 0 };
const ways = FAMILY.map((s, k): Way => ({ ...(WAYS[s.who] ?? WAYS.worm), rest: k === 12 ? add(WAYS.sapi.rest!, s.d) : null })), FREE: Way = { ...WAYS.mouse, rest: null, floor: -99 };
/** Общая дорога под ногами: у каждой эпохи есть место, где картина сложена как задумано. Кости рекса лежат в нуле и снова там, где пещера. */
const PLACE: Partial<Record<Scene, number>> = { swamp: 0, coal: 720, perm: 1060, dusk: 1152, ash: 0, jungle: 1100, grove: 1560, savanna: 2060, night: 2420, cave: 2880 };
const DEEP: V3 = [30, 0, 0]; void DEEP;
// ——— плавание: до какой точки дорожки и за сколько секунд ———
const SEA: [string, number, number, number, number][] = [ // кто, к кому, сколько секунд, до точки
  ['', 0, 0, 0, 8], ['червячок уходит ко дну', 0, 0, 3.2, 17], ['червячок жуёт ковёр на дне', 0, 0, 1.9, 20], ['червячок → первая хорда', 0, 1, 2.5, 26],
  ['первая хорда ныряет в песок', 1, 1, 2.3, 34], ['первая хорда прячется', 1, 1, 1.0, 32.6], ['хищник прошёл мимо', 1, 1, 1.7, 32.6], ['первая хорда → рыба с челюстями', 1, 2, 3.0, 40], ['рыба с челюстями гонится', 2, 2, 1.7, 44], ['рыба с челюстями глотает', 2, 2, 1.3, 46], ['рыба с челюстями → рыба с крепкими плавниками', 2, 3, 2.3, 51],
  ['рыба с крепкими плавниками всплывает вдохнуть', 3, 3, 1.8, 54], ['рыба с крепкими плавниками ныряет', 3, 3, 2.6, 61], ['рыба с крепкими плавниками → первый с лапами', 3, 4, 3.4, 65]];
const KN = (k: number) => mix(knot(Math.floor(k)), knot(Math.min(65, Math.floor(k) + 1)), k % 1), ST = SEA.map(((t) => (q) => (t += q[3]))(0)), SS = SEA.map((q) => KN(q[4])), SL = SEA.map((_, i) => { if (!i) return 40; if (i === SEA.length - 1) return 0; const a = (SS[i] - SS[i - 1]) / (ST[i] - ST[i - 1]), b = (SS[i + 1] - SS[i]) / (ST[i + 1] - ST[i]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
/** Где голова через u-ю долю сценки i: скорость на стыках не прыгает. */
const along = (i: number, u: number): number => { const h = ST[i] - ST[i - 1], a = SS[i - 1], b = SS[i], u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + b * (3 * u2 - 2 * u3) + SL[i - 1] * h * (u3 - 2 * u2 + u) + SL[i] * h * (u3 - u2); };
const WAVE = [[9, 1.15], [11, 1.9], [12, 1.35], [8, 1.05]];
/** Верх ветки в джунглях в столбце мира x: строка холста. */
const bough = (x: number): number => { const m = ((x % 576) + 576) % 576, w = m < 288 ? m : 575 - m, k = clamp((w - 30) / 184); return 184 - k * 7 + Math.sin(k * 6) * 3 - 7.5 * (1 - k * 0.65); };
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
/** Путь за сценку: m0 и m1 — скорость на входе и выходе, 0 стоим, 1 идём. */
const pace = (u: number, m0: number, m1: number): number => ((m0 + m1 - 2) * u + 3 - 2 * m0 - m1) * u * u + m0 * u;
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
/** Факел: d — насколько наклонён к костру. */
const TIP = (h: V3, k: number, d: number): V3 => add(h, mixV([9, 0, 24], [25, 2, -9], d), k);
const torch = (h: V3, k: number, d = 0): Prim[] => { const t = TIP(h, 1, d), v = norm(sub(t, h)), a = add(h, v, -13 * k), b = add(h, v, 19 * k); return part('факел', [cone(a, b, 2.4 * k, 3 * k, R('#3c1840', '#743444', '#b4644c', '#ec9c5c'), 0), cone(add(h, v, 16 * k), add(h, v, 26 * k), 4.6 * k, 5.4 * k, R('#54183c', '#a03c34', '#e87838', '#ffc850'), 0)]); };
// где лежит лапа рекса и где висит фонарь — всегда одно место
const PIC = () => fresco(king(1, 0, 0, 0, 0, 0.3));
const DIG = (() => { const P0 = king(1, 0, 0, 0, 0, 0); P0.o = [RX[0], RX[1], -66]; const r = rex(P0), [, e, h] = r.j.arms[0]; const claw = add(h, sub(h, e), 0.78), q = project(add(claw, [0, 0, -18])), eye = project(at(r.hc, r.hm, [12, 10, 8.7])); return { claw, L: [Math.round(q[0]), Math.round(q[1])] as [number, number], eye }; })();
type Where = { k: 'sea' } | { k: 'drain'; f: number } | { k: 'land'; s: Scene; n: Scene | null; f: number; den: number } | { k: 'near'; f: number } | { k: 'bury'; f: number } | { k: 'dig'; from: Scene | null; f: number };
interface Micro { k: 'cell' | 'colony'; x: number; y: number; z: number; f: number; reach: number; round: number; guest: V3 | null; pal: [number, number] | null; d: number; line: number; thin: number }
interface Beat { n: string; d: number; f(u: number, t: number): void }
const lerp = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
/** Плоды на земле, когда мир проехал ещё d. */
const LAY = (d: number): [number, number][] => [256, 220, 268, 212].map((x) => [x - d, 191]);
/** Как бродит клетка в начале круга. */
const roam = (C: number): [number, number] => [134 + Math.sin(C * 0.95) * 26 + Math.sin(C * 0.43) * 10, 212 + Math.sin(C * 1.15 + 1) * 20];
const F_RED = R('#7c1840', '#c42c48', '#f05c50', '#ff9c70', '#ffd8a8'), F_SEED = R('#5c2c40', '#a05c44', '#e09c58', '#ffd484', '#fff4c0'), F_STONE = R('#3c2c50', '#685470', '#9c8894', '#d0c0b8', '#fff0dc');
const bump = (u: number, a: number, b: number) => clamp((u - a) / 0.1) * clamp((b - u) / 0.1);
class Tale implements Life {
  T = 0; now = ''; log: string[] = []; shade: RGB = [1, 1, 1]; flash = 0; leap = false;
  private r: () => number; private plan: Beat[] = []; private i = 0; private e = 0; private b = makeBody(); private ph = 0; private bph = 0; private lid = 0; private blinkAt = 2; private last: Record<string, string> = {};
  private where: Where = { k: 'sea' }; private age = 0; private m: Micro | null = null; private lk: Look = { open: 1, gx: 0.2, gy: -0.22, mouth: 0 };
  private K: Kin | null = null; private way: Way = WAYS.worm; private glow: Glow | null = STAR3; private fat = 1; private hand: V3 | null = null; private act: Act | null = null; private au = 0;
  private torch = 0; private strokes = 0; private art = 0; private splash = 0; private k = 0; private sink = 0; private down = DOWN; private more = 0; private hole = 0; private lamp = 0; private ring = 0; private trail: V3[] = []; private rot = 0;
  private rx: { P: RexPose; s: number; bone: boolean } | null = null; private shell: { crack: number; shake: number; sink: number; cap: V3 | null; a: number } | null = null; private g: GirlPose | null = null; private lampAt: V3 | null = null; private sweep = -1; private bead: [number, number, number] | null = null; private storm = 0; private near = 0; private dirt = 0;
  private D = 0; private p = 0; private amp = 0; private s = 0; private gap = -1; private foe = -1; private sand = false; private pit = 0; private bug = 0; private bugD = 150; private flyAt: [number, number, number, number] | null = null; private food: Prim[] = []; private lit = 0; private smoke = 0; private sway = 0; private fruit: [number, number][] = []; private spark = 0; private eat = -1;
  private seen: Record<string, { n: number; t: number }> = {};
  private was2 = 0; private scare = 0; private rush = 0; private thud = 0;
  private made: { T: number; b: Body[]; s: Shot | null; r: Rex | null } | null = null; private mask = new Uint8Array(W * H); private was = new Uint32Array(W * H); private ready = false;
  constructor(seed: number) { this.r = rng(seed); this.lap(); this.tick(); }
  private between(a: number, b: number) { return a + this.r() * (b - a); }
  // ——— история ———
  /** Часы картины: в начале круга ноль, а последняя сценка отсчитывает к нему. Поэтому круг смыкается без скачка. */
  private C = 0;
  private lap(): void { this.plan = [...this.cells(), ...this.ocean(), ...this.shore(), ...this.kingdom(), ...this.after(), ...this.cave(), ...this.trench()]; this.i = 0; this.e = 0; }
  /** Проехать до места D: фаза шага берётся из пути, поэтому лапа не скользит. */
  private ride(D: number, S: number): void { const d = D - this.D; this.p += d / S; this.amp += (clamp(Math.abs(d) / dt / 45) - this.amp) * 0.22; this.D = D; }
  /** Тот, кто идёт, в нынешнем шаге. */
  private walker(k: number, low = 0): Kin { const w = FAMILY[k].who, K = raw[k], q = w === 'mouse' ? bound(this.p, this.amp) : GAIT[w] ? quad(w, K, this.p, this.amp) : biped(K, this.p, this.amp, low, k > 10 ? 9 : 4); return folk.put(q, FAMILY[k].d); }
  private set(k: number, K: Kin, act: Act | null = null, u = 0): void { const s = FAMILY[k]; this.K = K; this.k = k; this.way = k === 12 ? { ...ways[12], rest: null } : ways[k]; this.glow = glowOf(k); this.age = 4; this.act = act; this.au = u; this.torch = s.who === 'erect' ? 1 : 0; this.where = { k: 'land', s: s.era!, n: null, f: 0, den: 0 }; }
  private stride = (k: number): number => { const w = FAMILY[k].who; return w === 'mouse' ? 64 : GAIT[w]?.S ?? BI.S; };
  /** Идёт или бежит из a в b. */
  private walk(k: number, n: string, d: number, a: number, b: number, act: Act | null = null, m0 = 1, m1 = 0): Beat { return { n: `${FAMILY[k].name}: ${n}`, d, f: (u) => { this.ride(mix(a, b, pace(u, m0, m1)), this.stride(k)); this.set(k, this.walker(k), act, u); } }; }
  /** Меняется на ходу: шаг продолжается, а тело уже другое. */
  private turn(k: number, d: number, a: number, b: number, from?: (u: number) => Kin): Beat {
    const x = FAMILY[k], c = FAMILY[k + 1]; return { n: `${x.name} → ${c.name}`, d, f: (u) => { const f = E(clamp(u)); this.ride(mix(a, b, pace(u, 0, 1)), mix(this.stride(k), this.stride(k + 1), f)); this.set(f < 0.5 ? k : k + 1, folk.between(from ? from(u) : this.walker(k), this.walker(k + 1), f)); this.glow = mixG(glowOf(k), glowOf(k + 1), f); this.where = { k: 'land', s: x.era!, n: c.era, f: u, den: 0 }; this.torch = c.who === 'erect' ? ss(0.5, 0.8, f) : x.who === 'erect' ? 1 - ss(0.2, 0.5, f) : 0; } };
  }
  private ocean(): Beat[] {
    return SEA.slice(1).map(([n, a, b, d], j): Beat => { const i = j + 1; return { n, d, f: (u) => {
      const s = along(i, u), f = a === b ? 0 : E(clamp(i === 13 ? lerp(0.3, 1, u) : u)), W0 = WAVE[Math.min(3, a)], W1 = WAVE[Math.min(3, b)], fast = i === 8 ? 1.9 : i === 5 || i === 6 ? 0.4 : 1, A = mix(W0[0], W1[0], f) * (i === 5 || i === 6 ? 0.25 : i === 1 ? mix(0.35, 1, clamp(u * 3)) : 1); this.ph += dt * TAU * mix(W0[1], W1[1], f) * fast; this.s = s;
      this.where = { k: 'sea' }; this.k = f < 0.5 ? a : b; this.age = mix([2, 3, 4, 4, 4][a], [2, 3, 4, 4, 4][b], f); this.way = WAYS.worm; this.glow = STAR3; this.act = null; this.au = u; this.torch = 0; this.sand = i >= 2 && i <= 7;
      const at = (k: number): Kin => swim(raw[k], s, A, this.ph, fast); this.K = a === b ? at(a) : b === 4 ? null : folk.between(at(a), at(b), f);
      if (i === 2) this.act = ACT.munch; if (i === 5 || i === 6) this.act = ACT.peek; if (i >= 4 && i <= 6) this.foe = i === 4 ? lerp(0.55, 1, u) * 0.22 : i === 5 ? 0.22 + u * 0.25 : 0.47 + u * 0.55;
      if (i === 8) { this.gap = mix(58, 0, E(lerp(0.15, 0.96, u))); this.act = ACT.chase; } if (i === 9) { this.act = ACT.gulp; this.eat = u; }
      if (i === 11) this.act = ACT.breathe; if (i === 11 || i === 12) this.splash = i === 11 ? ss(0.66, 0.92, u) : 1 - ss(0.05, 0.3, u);
      if (i === 13) { this.where = { k: 'drain', f: u }; this.ride(0, 62); this.K = folk.between(at(3), this.walker(4), f); this.way = ways[4]; }
    } }; });
  }
  /** Берег: четверо подряд, каждый на бегу и со своей заботой. */
  private shore(): Beat[] {
    const L = 5, on = folk.put(raw[L], [2, 0, 13]);
    return [
      { ...this.walk(4, 'ползёт', 1.8, 0, 150), f: (u) => { this.ride(mix(0, 150, E(u)), 62); this.set(4, this.walker(4)); this.bug = 1; } },
      { n: 'первый с лапами: ткнул носом многоножку', d: 2.6, f: (u) => { this.ride(150, 62); this.set(4, this.walker(4), ACT.poke, u); this.bug = u < 0.3 ? 1 : 1 + ss(0.3, 0.42, u); } },
      { ...this.turn(4, 2.2, 150, 380), f: (u) => { this.turn(4, 2.2, 150, 380).f(u, 0); this.bug = 2; } },
      this.walk(5, 'бежит за стрекозой', 1.4, 380, 600, ACT.hunt),
      { n: 'первая ящерка: вцепилась стрекозе в хвост', d: 3.6, f: (u, t) => { // присела, прыгнула, повисла, сорвалась на пень
        this.ride(mix(600, 720, E(lerp(0.1, 0.72, u))), 84); const up = E(lerp(0.12, 0.3, u)), hang = E(lerp(0.26, 0.42, u)) * (1 - E(lerp(0.66, 0.8, u))), land = E(lerp(0.7, 0.86, u)), sw = Math.sin(t * 5.2) * 0.22 * hang, z = up * 46 * (1 - land) + hang * (22 + 8 * Math.sin(t * 6)) - 3 * bump(u, 0, 0.14);
        let K = this.walker(5); if (up > 0) { const F: Kin = { ...K, limbs: K.limbs.map((l, i) => { const e = i < 2 ? [34, i ? 20 : -20, 8] : [-52, i === 2 ? 22 : -22, 8 + Math.sin(t * 17 + i * 3) * 9 * hang]; return { ...l, end: add(FAMILY[5].d, e as V3) }; }) }; K = pose(K, F, up); }
        K = folk.tilt(K, 0.35 * bump(u, 0.12, 0.34) + 0.95 * hang + sw); K = folk.put(K, [0, 0, z]); K = pose(K, on, land); this.set(5, K, u < 0.72 ? ACT.bite : ACT.land, lerp(0.72, 1, u));
        const m = project(mouthOf(K).p), v = lerp(0.68, 1, u), fr = lerp(0, 0.24, u); this.flyAt = u < 0.24 ? [mix(222, m[0] + 21, E(fr)), mix(118, m[1] - 33, E(fr)) + Math.sin(t * 5) * 4 * (1 - fr), 1.35, 1] : u < 0.68 ? [m[0] + 21, m[1] - 33, 1.35, 1] : [m[0] * 0 + mix(this.last2[0], 330, E(v)), mix(this.last2[1], -40, E(v)), 1.35, 1]; if (u < 0.68) this.last2 = [this.flyAt[0], this.flyAt[1]]; } },
      this.turn(5, 2.2, 720, 940, (u) => pose(on, folk.put(this.walker(5), [0, 0, hop(lerp(0, 0.4, u), 16) + 13 * (1 - lerp(0, 0.4, u))]), E(lerp(0, 0.35, u)))),
      this.walk(6, 'бежит', 1.0, 940, 1060),
      { n: 'почти зверь: роет нору', d: 3.2, f: (u, t) => { this.ride(1060, 74); const g = E(lerp(0, 0.16, u)) * (1 - E(lerp(0.9, 1, u))), w = t * TAU * 2.5, K0 = this.walker(6), d = FAMILY[6].d; this.pit = lerp(0.12, 0.92, u); this.dirt = u > 0.14 && u < 0.92 ? 2 : 0;
        const K: Kin = { ...K0, s: K0.s.map((q, i): V3 => { const v = i / 12; return add(q, [9 * v, 0, (v > 0.5 ? -26 * (v - 0.5) * 2 : 5 * Math.sin(v * 6)) + Math.sin(w * 2) * 1.2], g); }), limbs: K0.limbs.map((l, i) => { if (i > 1) return l; const q = w + i * Math.PI, e: V3 = add(d, [55 + Math.cos(q) * 10, i ? 17 : -11, 6 + Math.sin(q) * 9]); return { ...l, end: mixV(l.end, e, g), dir: norm([0.8, 0, -0.7 - 0.5 * Math.cos(q)]), curl: 0.6 * g }; }), head: { ...K0.head, pitch: mix(K0.head.pitch, -0.42, g), yaw: mix(K0.head.yaw, 0.42, g) } }; this.set(6, K, ACT.dig, u); } },
      { n: 'почти зверь: отряхивается', d: 1.5, f: (u) => { this.ride(1060, 74); this.set(6, this.walker(6), ACT.shake, u); this.pit = 1; this.dirt = u > 0.12 && u < 0.8 ? 3 : 0; } },
    ];
  }
  private last2: [number, number] = [0, 0];
  /** После удара: от зверька до пещеры. */
  private after(): Beat[] {
    const seat = (k: number, x = 0) => folk.put(raw[k], add(FAMILY[k].d, [x, 0, 0])), J = PLACE.jungle!, wood = (K: Kin): Kin => folk.put(K, [0, 0, 178.5 - bough(this.D - J + 144) - 77 + 80]);
    const ball = (p: V3, r: number, c = F_RED, g = 'еда'): Prim[] => part(g, [ell(p, basis(0.4), [r, r, r * 0.94], c, 0)]);
    const munch = (k: number, u: number, x: number, r: number, c: typeof F_RED, down: V3, act: Act, sat = 0) => { const K0 = seat(k, x), f = lerp(0.1, 0.32, u), q = hold(K0, f, r, add(FAMILY[k].d, down)), z = r * (1 - 0.75 * lerp(0.36, 0.86, u)), out = E(lerp(0.88, 1, u)), up = sat || E(lerp(0, 0.1, u)); this.set(k, pose(pose(this.walker(k), q.K, up), this.walker(k), out), act, lerp(0.32, 0.88, u)); if (u < 0.87 && (u > 0.1 || k === 7)) this.food = ball(q.food, z, c); };
    return [
      { ...this.walk(7, 'побежал', 1.7, 0, 250, null, 0), f: (u) => { this.walk(7, '', 1.7, 0, 250, null, 0).f(u, 0); const p = add(FAMILY[7].d, [44 + 250 - this.D, 2, 8]); if (p[0] < 170) this.food = ball(p, 6.5, F_SEED); } },
      { n: 'зверёк: нашёл семечко и грызёт', d: 3.3, f: (u) => { this.ride(250, 64); munch(7, u, 0, 6.5, F_SEED, [44, 2, 8], ACT.nibble); } },
      this.turn(7, 2.0, 250, 500),
      { n: 'лазун: прыгает с ветки на ветку', d: 3.9, f: (u) => { const t = u * 3.9, D = t < 0.5 ? mix(500, 576, t / 0.5) : t < 1.5 ? mix(576, 760, t - 0.5) : mix(760, J, 1 - (1 - (t - 1.5) / 2.4) ** 1.5), j = lerp(0.42, 1.56, t); this.ride(D, 96); let K = this.walker(8); const air = bump(j, 0.02, 0.98); if (j > 0 && j < 1) { const d = FAMILY[8].d, F: Kin = { ...K, limbs: K.limbs.map((l, i) => ({ ...l, end: add(d, i < 2 ? [58, i ? 12 : -10, 44 - 26 * j] : [-58 + 60 * j * j, i === 2 ? 10 : -9, 18 - 10 * j]), dir: norm(i < 2 ? [1, 0, 0.3 - j] : [-0.6 + j * 1.6, 0, -0.5]) as V3 })) }; K = folk.put(folk.tilt(pose(K, F, air), 0.34 * Math.cos(j * Math.PI) * air), [0, 0, hop(j, 40)]); } const b = j > 0 && j < 1 ? mix(178.5 - bough(420 - 0), 178.5 - bough(190), j) : 178.5 - bough(D - J + 144); K = folk.put(K, [0, 0, b - 3 - 2.5]); this.set(8, K, ACT.leap, j); } },
      { n: 'лазун: бабочка на носу', d: 4.2, f: (u) => { this.ride(J, 96); const b = folk.put(this.walker(8), [0, 0, 178.5 - bough(144) - 5.5]), i = E(lerp(0, 0.12, u)) * (1 - E(lerp(0.88, 1, u))); this.set(8, pose(b, seat(8), i), ACT.butterfly, u); } },
      this.turn(8, 2.4, J, 1340, (u) => folk.put(this.walker(8), [0, 0, (178.5 - bough(144) - 5.5) * (1 - E(lerp(0, 0.3, u)))])),
      { ...this.walk(9, 'идёт на четырёх', 2.4, 1340, 1580), f: (u) => { this.walk(9, '', 2.4, 1340, 1580).f(u, 0); this.fruit = ([[250, 118], [214, 112], [262, 120], [226, 110]] as [number, number][]).map(([x, y]) => [x + 1580 - this.D, y]); } },
      { n: 'обезьяна: трясёт дерево', d: 3.6, f: (u, t) => { this.ride(1580, 84); const g = E(lerp(0, 0.16, u)), q = Math.sin(t * TAU * 1.5) * bump(u, 0.16, 0.6), S0 = seat(9, 32), trunk: V3 = [95 + q * 3.4, -5, G0 + 42]; const S1: Kin = { ...S0, s: S0.s.map((v, i) => add(v, [1, 0, 0.1], q * 5 * (i / 12))), limbs: S0.limbs.map((l, i) => (i > 1 ? l : { ...l, end: add(trunk, [0, i ? 7 : 0, i ? -17 : 0]), dir: norm([0.45, i ? -0.35 : 0.35, 0.85]), aim: 0.95, curl: 0.75, spread: 0.3, pole: [0, i ? 0.6 : -0.6, -1] as V3 })) }; this.sway = q * 7; this.set(9, pose(this.walker(9), pose(S1, S0, E(lerp(0.66, 0.84, u))), g), ACT.pull, u);
        const h = project(at(mouthOf(S0).p, basis(0), [-14, 0, 42])), v = lerp(0.42, 0.58, u), w = lerp(0.58, 0.72, u); this.fruit = [[250, 118, 0.3], [214, 112, 0.48], [262, 120, 0.4]].map(([x, y, a]): [number, number] => { const k = lerp(a, a + 0.12, u); return [x + 6 * k, Math.min(191, y + (191 - y) * k * k)]; }); this.fruit.push(v < 1 ? [mix(226, h[0], v), mix(110, h[1], v * v)] : [mix(h[0], LAY(0)[3][0], w), h[1] + (191 - h[1]) * w * w - 24 * w * (1 - w) * 2]); this.eat = v >= 1 ? w : -1; } },
      { n: 'обезьяна: ест плод', d: 3.0, f: (u) => { this.ride(1580, 84); munch(9, u, 32, 7, F_RED, [72, 4, 8], ACT.nibble, 1); this.fruit = LAY(0).slice(0, u < 0.1 ? 4 : 3); } },
      { ...this.turn(9, 2.6, 1580, 1830), f: (u) => { this.turn(9, 2.6, 1580, 1830).f(u, 0); this.fruit = LAY(this.D - 1580).slice(0, 3); } },
      this.walk(10, 'идёт на двух ногах', 2.7, 1830, 2060, ACT.proud),
      { n: 'встал на ноги: бьёт камнем о камень', d: 4.4, f: (u) => { this.ride(2060, BI.S); const low = E(lerp(0, 0.14, u)) * (1 - E(lerp(0.9, 1, u))), K0 = this.walker(10, low), d = FAMILY[10].d, tt = lerp(0.16, 0.72, u) * 4, n = Math.floor(tt), c = tt - n, on = tt > 0 && tt < 4, lift = on ? (c < 0.62 ? E(c / 0.62) : 1 - ((c - 0.62) / 0.38) ** 2) : 0, A: V3 = add(d, [53, 8, 30]), B: V3 = add(A, [1 + lift * 3, -4, 13.5 + lift * 19]), g = low; this.spark = on && n >= 1 && c < 0.3 ? 1 - c / 0.3 : 0; this.smoke = ss(0.72, 0.84, u);
        const K: Kin = { ...K0, limbs: K0.limbs.map((l, i) => (i === 0 ? { ...l, end: mixV(l.end, add(B, [-10, -4, 3]), g), dir: norm([0.95, 0.2, -0.2]), aim: 1, curl: 0.45, pole: [-0.4, -1, -0.5] as V3 } : i === 1 ? { ...l, end: mixV(l.end, add(A, [-9, 5, -5]), g), dir: norm([0.85, -0.3, 0.25]), aim: 1, curl: 0.45 } : l)) as Kin['limbs'] }; this.set(10, K, ACT.knap, u); if (g > 0.5) this.food = [...ball(A, 7.5, F_STONE, 'камень1'), ...ball(B, 6.5, F_STONE, 'камень0')]; } },
      { ...this.turn(10, 2.6, 2060, 2290), f: (u) => { this.turn(10, 2.6, 2060, 2290).f(u, 0); this.smoke = 1; } },
      this.walk(11, 'несёт огонь сквозь ночь', 1.5, 2290, 2420),
      { n: 'человек с огнём: зажёг костёр', d: 4.2, f: (u, t) => { this.ride(2420, BI.S); const low = E(lerp(0.02, 0.22, u)) * (1 - E(lerp(0.5, 0.66, u))); this.lit = ss(0.3, 0.52, u); this.set(11, this.walker(11, low * 0.8), ACT.warm, u); this.poke3 = low; void t; } },
      { ...this.turn(11, 3.0, 2420, 2690), f: (u) => { this.turn(11, 3.0, 2420, 2690).f(u, 0); this.lit = 1; } },
      this.walk(12, 'входим в пещеру', 2.3, 2690, 2880),
    ];
  }
  private poke3 = 0; private bite = -1; private biteK = 0;
  private cells(): Beat[] {
    const go = (o: Partial<Micro>) => { this.where = { k: 'sea' }; this.K = null; this.k = 0; this.act = null; const [x, y] = roam(this.C); this.m = { k: 'cell', x, y, z: 1, f: 0, reach: 0, round: 0, guest: null, pal: null, d: 0, line: 0, thin: 0, ...o }; };
    const side = this.r() < 0.5 ? 1 : -1, y0 = this.between(130, 180), hold = [this.between(0.15, 0.3), this.between(0.12, 0.25), this.between(0.1, 0.2)];
    const sight = (gx: number, gy: number, mouth = 0) => { this.lk.gx = mix(this.lk.gx, gx, 0.16); this.lk.gy = mix(this.lk.gy, gy, 0.16); this.lk.mouth = mix(this.lk.mouth, mouth, 0.2); };
    return [
      { n: 'клетка плывёт', d: 2.6, f: (u) => { this.age = 0.1 * u; go({}); sight(Math.sin(u * 5) * 0.25, -0.2); } },
      { n: 'клетка встречает соседку', d: 3.8, f: (u) => { this.age = 0.1 + 0.2 * u; const a = E(lerp(0, 0.62, u)), w = E(lerp(0.62, 0.8, u)); go({}); const m = this.m!, X = side > 0 ? 326 : 306, px = mix(X, m.x + 74, a) + Math.sin(u * 14) * 9 * (1 - a), py = mix(y0, m.y + 4, a) + Math.cos(u * 11) * 7 * (1 - a); if (w < 0.3) m.pal = [mix(px, m.x + 58, w / 0.3), py]; else m.guest = [mix(50, 20, (w - 0.3) / 0.7), mix(6, 18, (w - 0.3) / 0.7), 1.05]; sight(clamp((px - m.x) / 200, -0.3, 0.34), u < 0.66 ? 0.05 : 0.25, u > 0.45 && u < 0.72 ? 1 : 0.1); } },
      { n: 'соседка осталась жить внутри', d: 2.8, f: (u) => { const f = E(lerp(0.2, 1, u)); this.age = mix(0.3, 1, u); go({ f, guest: [mix(20, 36, f) + Math.sin(this.C * 0.7 + 2) * 2 * f, mix(18, 20, f), 1.05] }); sight(u < 0.35 ? 0.05 : 0.2, u < 0.35 ? 0.3 : -0.22, 0.3); } },
      { n: 'клетка с ядром ловит еду', d: 3.4, f: (u) => { this.age = 1; const a = E(lerp(0, 0.36, u)), b = E(lerp(0.46, 0.92, u)); go({ f: 1, reach: a * (1 - b), guest: u < 0.05 ? [36, 20, 1.05] : null }); this.bite = u < 0.92 ? b : -1; this.biteK = lerp(0, 0.4, u); sight(0.28, -0.26, u > 0.7 ? 0 : 0.8); } },
      { n: 'клетка округлилась', d: 1.0, f: (u) => { go({ f: 1, round: E(u) }); sight(0, 0, 0); this.lk.open = Math.min(this.lk.open, 1 - Math.sin(u * 3.14) * 0.7); } },
      { n: 'делится: две, четыре, восемь', d: 5.6, f: (u, t) => { let d = 0, s = t; for (let i = 0; i < 4; i++) { const L = 1.15; d += clamp(s / L); s -= L; if (i < 3) { const h = hold[i]; s -= clamp(s, 0, h); } } go({ k: 'colony', d: Math.min(4, d) }); sight(Math.sin(u * 7) * 0.2, -0.1); } },
      { n: 'стайка плывёт', d: 2.2, f: (u) => { go({ k: 'colony', d: 4 }); this.m!.x += Math.sin(u * TAU) * 34; this.m!.y += Math.sin(u * TAU * 2) * 16; sight(Math.cos(u * TAU) * 0.3, -0.1); } },
      { n: 'стайка вытянулась в червячка', d: 3.4, f: (u) => { const line = lerp(0.02, 0.62, u), thin = E(lerp(0.62, 0.96, u)); go({ k: 'colony', d: 4, line, thin }); this.ph += dt * TAU * WAVE[0][1]; this.K = swim(raw[0], knot(8), WAVE[0][0] * 0.35, this.ph); this.way = WAYS.worm; this.glow = STAR3; this.fat = E(lerp(0.56, 0.98, u)); if (this.fat < 0.1) this.K = null; this.age = 1 + ss(0.2, 1, u); if (u >= 1) this.m = null; } },
    ];
  }
  private kingdom(): Beat[] {
    const z = SMALL, M = raw[7], hop2 = (x: number, y: number) => -(x - y) / (64 * z), home = pin(way(1)[0] + 2, way(1)[1] + 9, 95), P0 = pin(way(0)[0], 263, 92), look = this.r() < 0.5, peek = folk.put(M, add(home, [0, 0, 0]), 0.36), CX: V3 = [-29, 72, 0];
    const world = (den: number) => { this.D = 1152; this.where = { k: 'land', s: 'dusk', n: null, f: 0, den }; this.k = 6; this.torch = 0; this.act = null; }, mice = (K: Kin) => { this.K = K; this.way = FREE; this.glow = STAR3; };
    const crown = (s: number): V3 => { const p = this.rx!, r = rex(p.P), c = add(RX, sub(r.hc, RX), s); return add(c, [0, 0, 1], 22 * s * (p.P.head ?? 1)); }; let from: V3 | null = null;
    const hideout = (u: number, duck = 0) => { mice(folk.put(M, add(home, [0, 0, -10], duck), 0.36)); this.act = duck > 0.1 ? null : ACT.watch; this.au = u; };
    return [
      { n: 'почти зверь → зверёк', d: 2.8, f: (u) => { const f = E(u); this.act = null; this.k = 6; this.ride(mix(1060, 1152, E(u)), 74); this.K = folk.between(this.walker(6), folk.put(pose(folk.scurry(-this.p), M, E(lerp(0.5, 1, u))), MX, z), f); this.way = f < 0.5 ? ways[6] : FREE; this.pit = 1 - ss(0.4, 0.85, u); this.torch = 0; this.glow = STAR3; this.where = { k: 'land', s: 'perm', n: 'dusk', f: u, den: 0 }; this.shell = { crack: 0, shake: 0, sink: 34 * (1 - ss(0.55, 1, u)), cap: null, a: 0 }; this.rx = null; } },
      { n: 'зверёк нюхает яйцо', d: 4.4, f: (u, t) => { world(0); const f = E(lerp(0, 0.2, u)), g = E(lerp(0.16, 0.5, u)), p = mixV(MX, CX, g); mice(folk.put(pose(M, folk.scurry(hop2(p[0], MX[0])), f), p, z)); const K = this.K!; this.K = { ...K, head: { ...K.head, pitch: K.head.pitch + (g > 0.95 ? Math.sin(t * 11) * 0.07 : 0) } }; this.shell = { crack: 0, shake: 0, sink: 0, cap: null, a: 0 }; } },
      { n: 'в яйце кто-то есть', d: 2.2, f: (u) => { world(0); const j = Math.sin(clamp(u * 2.4) * 3.14), p = add(CX, [-12 * E(lerp(0, 0.4, u)), 0, j * 9]); mice(folk.put(pose(folk.scurry(hop2(CX[0], MX[0])), M, E(lerp(0.05, 0.4, u)) * 0.6), p, z)); this.shell = { crack: ss(0.2, 0.9, u), shake: 1 - Math.abs(u * 2 - 1), sink: 0, cap: null, a: 0 }; } },
      { n: 'зверёк удирает в нору', d: 4.2, f: (u, t) => { const q = add(CX, [-12, 0, 0]), run = E(lerp(0.06, 0.44, u)), w = lerp(0.4, 0.92, u); world(run > 0.3 ? Math.max(0.55 * lerp(0.3, 1, run), w * 1.15 + 0.55) : 0); let p = mixV(q, P0, run); p[1] = mix(q[1], 92, clamp(run * 2.4)); let a = 0; if (w > 0) { const [x, y] = way(w), [x2, y2] = way(Math.min(1, w + 0.06)); p = pin(x, y + 13, 95); a = -Math.atan2(y2 - y, Math.max(4, x2 - x)) * (w < 0.94 ? 1 : 0) * clamp(w * 8); }
        const S = folk.tilt(folk.scurry(hop2(p[0], MX[0]) - t * 2.2 * clamp(w * 9) * (w < 1 ? 1 : 0)), a), out = E(lerp(0, 0.1, u)), K0 = folk.put(pose(pose(folk.scurry(0), M, 0.6), S, out), p, z), K = w >= 0.8 ? pose(K0, folk.put(M, home, 0.36), E(lerp(0.9, 1, u))) : K0; mice(K); this.shell = { crack: 1, shake: 0.4 + 0.6 * Math.abs(Math.sin(t * 5)), sink: 0, cap: null, a: 0 }; } },
      { n: 'рекс вылупился', d: 5, f: (u, t) => { world(1.1); hideout(0); const s = mix(0.1, 0.17, E(lerp(0, 0.7, u))); this.rx = { P: { ...king(ss(0.45, 0.7, u), 0, 0.5 * Math.sin(lerp(0.15, 0.45, u) * 3.14), t * 1.6, this.lid, 0.1), head: 1.75 }, s, bone: false }; const rise = E(lerp(0, 0.24, u)); this.rx.P.o = add(RX, [0, 0, -16 * (1 - rise)]); const c = crown(s); this.shell = { crack: 1, shake: 0, sink: 0, cap: c, a: Math.sin(t * 2) * 0.12 }; from = c; } },
      { n: 'рекс растёт', d: 6, f: (u, t) => { world(1.1); hideout(u); const s = 0.17 * Math.pow(1 / 0.17, E(lerp(0.04, 1, u))), step = Math.sin(u * 40) * 0.03 * (1 - u); this.rx = { P: { ...king(0.55 + 0.45 * Math.sin(u * 9), 0, 0, t, this.lid, 0.08), head: mix(1.75, 1, E(u)) }, s: s * (1 + step * 0.4), bone: false }; const f = from ?? crown(0.17), v = lerp(0, 0.14, u), z1 = f[2] + 26 * v - 90 * v * v * 1.4; this.shell = u < 0.62 ? { crack: 1, shake: 0, sink: 34 * ss(0.3, 0.6, u), cap: [f[0] - 34 * v, f[1] + 30 * v, Math.max(9, z1) - 6 * ss(0.3, 0.6, u)], a: 2.2 * v } : null; } },
      { n: 'рекс тянется изо всех сил', d: this.between(3.4, 4), f: (u, t) => { world(1.1); hideout(u); this.shell = null; this.rx = { P: king(lunge(t), 0, 0, t, this.lid, 0.12 * lunge(t)), s: 1, bone: false }; } },
      { n: look ? 'рекс заметил соседа' : 'рекс переводит дух', d: 3.2, f: (u, t) => { const g = Math.sin(E(clamp(u)) * 3.14); world(1.1); hideout(0, look ? ss(0.2, 0.35, u) * (1 - ss(0.62, 0.8, u)) : 0); this.rx = { P: king(lunge(0) * (1 - Math.min(1, g * 1.5)), 0, look ? Math.min(1, g * 1.4) : 0.25 * g, t, this.lid, look ? 0 : 0.2 * Math.max(0, Math.sin(t * 3)) * g), s: 1, bone: false }; } },
      { n: 'рекс подпрыгивает: ещё чуть-чуть', d: 3.6, f: (u, t) => { world(1.1); const c = (t % 1.2) / 1.2, up = clamp((c - 0.3) / 0.42), h = Math.sin(up * Math.PI) * 30, low = clamp(c / 0.12) * clamp((0.3 - c) / 0.08), thud = c > 0.72 ? 1 - (c - 0.72) / 0.28 : 0; hideout(u, 0.55 * Math.sin(clamp((c - 0.7) / 0.3) * Math.PI)); this.thud = thud; const P = king(mix(0.35, 1, clamp((c - 0.22) / 0.16)) * (1 - 0.4 * clamp((c - 0.7) / 0.12)), 0, 0, t, this.lid, 0.15); P.o = add(P.o, [0, 0, h - low * 0]); this.rx = { P, s: 1, bone: false }; } },
      { n: 'звезда летит навстречу', d: 6, f: (u, t) => { world(1.1); hideout(u); this.where = { k: 'near', f: lerp(0, 0.7, u) }; this.near = E(lerp(0, 0.75, u)); this.storm = ss(0.3, 0.9, u); this.glow = mixG(STAR3, { p: [100, 120, 40], r: 120, mint: 0.35 }, this.near); this.rx = { P: king(mix(0.4, 1, E(lerp(0, 0.15, u))), E(lerp(0.15, 0.6, u)), 0, t, 0, 0.1), s: 1, bone: false }; this.flash = ss(0.93, 1, u); } },
      { n: 'пепел укрыл всех', d: 9.5, f: (u, t) => { this.D = 0;
        this.flash = 1 - ss(0.02, 0.16, u); this.storm = 0; this.near = 0; this.k = 7; this.act = null; this.sink = 188 * ss(0.06, 0.8, u); this.where = { k: 'bury', f: ss(0.03, 0.55, u) }; this.rx = { P: king(1, 0, 0, 0, 0, 0), s: 1, bone: true }; this.rx.P.o = [RX[0], RX[1], -this.sink];
        const c = lerp(0.12, 0.72, u), x = 208 + Math.sin(c * 7) * 5 + c * 4, y = c <= 0 ? way(1)[1] + 9 + this.sink : mix(way(1)[1] + 9 + this.sink * (1 - c), RISE + 2, E(c)), out = E(lerp(0.74, 1, u)); this.dirt = c > 0.02 && c < 1 ? 1 : 0; if (c > 0 && c < 1 && (!this.trail.length || this.C - this.rot > 0.12)) { this.trail.push([x - 4, y - this.sink - 5, 11]); this.rot = this.C; }
        const p = pin(x, y + 8 * lerp(0, 0.2, c), 95), S = folk.tilt(folk.scurry(t * 2.6 * (c < 1 ? 1 : 0)), 1.25 * (1 - lerp(0.72, 0.8, u))), K0 = c < 0.12 ? pose(folk.put(M, p, 0.36), folk.put(S, p, 0.36), E(c / 0.12)) : folk.put(S, p, 0.36); mice(out > 0 ? pose(K0, base[7], out) : K0); this.glow = STAR3; } },
      { n: 'зверёк осмотрелся', d: 1.8, f: (u, t) => { const s = FAMILY[7]; this.flash = 0; this.dirt = 0; this.D = 0; this.amp = 0; this.p = 0; this.K = pose(base[7], this.walker(7), E(lerp(0.75, 1, u))); this.way = ways[7]; this.k = 7; this.act = ACT.around; this.au = u; void s; void t; this.sink = 188; this.where = { k: 'bury', f: 1 }; const n = Math.round(this.trail.length * lerp(0, 0.7, u)); this.trail.forEach((q, i) => { if (i < n) q[2] = Math.max(0, q[2] - 1.4); }); if (u >= 1) this.trail = []; this.bonesAt(-188); } },
    ];
  }
  private bonesAt(z: number): void { const D = this.where.k === 'land' ? this.D : 0, x = RX[0] - (D > 1440 ? D - 2880 : D) * 1.016; if (Math.abs(x) > 300) { this.rx = null; return; } if (this.rx?.bone && this.rx.P.o[2] === z && this.rx.P.o[0] === x) return; this.rx = { P: king(1, 0, 0, 0, 0, 0), s: 1, bone: true }; this.rx.P.o = [x, RX[1], z]; }
  private cave(): Beat[] {
    const n = 100, hold = (into = 1) => { this.D = 2880; this.K = into < 1 ? pose(folk.put(biped(raw[12], this.p, 0, 0, 9), FAMILY[12].d), base[12], into) : base[12]; this.way = into < 1 ? { ...ways[12], rest: mixV(folk.put(biped(raw[12], this.p, 0, 0, 9), FAMILY[12].d).limbs[0].end, ways[12].rest!, into) } : ways[12]; this.glow = STAR3; this.k = 12; this.torch = 0; this.where = { k: 'land', s: 'cave', n: null, f: 0, den: 0 }; };
    const spot = (q: number): V3 => { const i = clamp(Math.floor(q), 0, n - 1), L = PIC().path, a = L[i], b = L[Math.min(n - 1, i + 1)], u = clamp(q - i); return pin(mix(a[0], b[0], u) - 7, mix(a[1], b[1], u) + 7, -16); }, starAt = pin(STARP[0] - 8, STARP[1] + 8, -16);
    return [
      { n: 'мы: рисуем рекса', d: 10, f: (u, t) => { hold(E(lerp(0, 0.06, u))); this.act = null; const q = lerp(0.1, 0.94, u) * n; this.art = 1; this.strokes = q / n; this.hand = mixV(folk.put(biped(raw[12], this.p, 0, 0, 9), FAMILY[12].d).limbs[0].end, add(spot(q), [0, 0, Math.sin(t * 13) * 1.2]), E(lerp(0, 0.1, u))); } },
      { n: 'мы: рисуем звезду', d: 3.4, f: (u) => { hold(); this.act = null; this.strokes = 1 + lerp(0.25, 0.9, u); const a = lerp(0.25, 0.9, u) * 12.5; this.hand = add(mixV(spot(n - 1), starAt, E(lerp(0, 0.22, u))), [Math.cos(a) * 4 * lerp(0.2, 0.3, u), 0, Math.sin(a) * 4 * lerp(0.2, 0.3, u)]); } },
      { n: 'мы: смотрим, что вышло', d: 3.2, f: (u) => { hold(); this.strokes = 2; this.act = ACT.viewer; this.au = u; const a = E(lerp(0.02, 0.3, u)); if (a < 1) this.hand = add(mixV(starAt, ways[12].rest!, a), [0, -4, 4], Math.sin(a * 3.14)); } },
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
      { n: 'пещера отступает, мы → девочка', d: 6.4, f: (u) => { stage(DOWN, 0); this.where = { k: 'dig', from: 'cave', f: lerp(0, 0.8, u) }; this.art = 1 - lerp(0.02, 0.2, u); this.hand = null; const f = E(lerp(0.02, 0.5, u)); this.K = pose(base[12], small, f); this.way = { ...ways[12], rest: mixV(ways[12].rest!, add([X0, 0, G0], WAYS.sapi.rest!, 0.52), f), floor: -99 }; this.glow = STAR3; this.act = null; this.sweep = u > 0.55 ? lerp(0.54, 0.92, u) : -1; if (this.sweep >= 1) this.K = null; if (this.sweep > 0) { this.g = still([X0, 0, G0]); this.lampAt = carry(this.g); } this.lamp = 0; } },
      { n: 'девочка идёт к раскопу', d: 6, f: (u) => { stage(DOWN, 0); this.K = null; this.sweep = -1; const e = lerp(0.08, 0.94, u), s = E(e) * (X1 - X0), Lh = 17, a = E(lerp(0, 0.1, u)) * (1 - E(lerp(0.9, 1, u))), g = still([X0 + s, 0, G0]); g.yaw = mix(0.6, 0.25, a); g.hp = mix(0.3, 0, a); const ends = 2 * Lh * Math.round((X1 - X0) / (2 * Lh)); void ends;
        const foot = (i: number): V3 => { const c = s / (2 * Lh) + (i ? 0.5 : 0), n = Math.floor(c), fr = c - n, m = E(lerp(0.1, 0.6, fr)), x = (n + m - (i ? 0.5 : 0)) * 2 * Lh - Lh * 0.2, sw = Math.sin(lerp(0.1, 0.6, fr) * 3.14); return [X0 + clamp(x, Math.max(0, s - 22), s + 22), i ? -5 : 5, G0 + 4 + sw * 5 * a]; }; g.feet = [mixV(g.feet[0], foot(0), a), mixV(g.feet[1], foot(1), a)]; g.hip = 25.5 + Math.abs(Math.sin((s / (2 * Lh)) * TAU)) * 1.4 * a; const sw = Math.sin((s / (2 * Lh)) * TAU) * 7 * a; g.hand = [side(g.o, g.yaw, 0, 3 - sw * 0.4), mixV(g.hand[1], side(g.o, g.yaw, 1, 4 + sw, 13, 27), a)]; this.g = g; this.lampAt = carry(g); this.lamp = 0; } },
      { n: 'копаем вниз: 66 миллионов лет', d: 7.5, f: (u) => { const down = mix(DOWN, 34, E(lerp(0.12, 1, u))); stage(down, 0); this.hole = E(lerp(0.02, 0.9, u)); const g = still([X1, 0, top(down)]), a = E(lerp(0, 0.16, u)); g.yaw = mix(0.6, 2.3, a); g.hp = mix(0.3, -0.3, a); g.gaze = [0.05, mix(0.2, -0.3, a)]; g.hand[0] = side(g.o, g.yaw, 0, 3); g.hand[1] = mixV(g.hand[1], side(g.o, g.yaw, 1, 3, 14), a); g.smile = 0.8; this.g = g; this.lampAt = carry(g); } },
      { n: 'спускается по лестнице', d: 8, f: (u) => { const down = 34 * (1 - E(lerp(0, 0.34, u))); stage(down, 0); this.hole = 1; const z0 = top(down), a = E(lerp(0, 0.14, u)), c = lerp(0.1, 0.96, u), z = mix(z0, B0[2] + 1, c), step = 15, o: V3 = [mix(X1, ladder(z), a), mix(0, 8, a), z], g = still(o); g.yaw = mix(2.3, 4.55, a); g.hp = mix(-0.3, 0.15, a); g.bend = -0.06 * a; g.gaze = [0, 0.1];
        const rung = (off: number, lead: number, x: number, w: number): V3 => { const q = (z0 - z) / (2 * step) + off, n = Math.floor(q), fr = E(lerp(0.15, 0.55, q - n)); return [ladder(z) + x, w, Math.max(B0[2] + (lead > 20 ? 20 : 4), z0 - (n + fr - off) * 2 * step + lead)]; }; g.feet = [mixV(g.feet[0], rung(0, 4, -5, 0), a), mixV(g.feet[1], rung(0.5, 4, 5, 0), a)]; g.hand = [side(o, g.yaw, 0, mix(3, -4, a)), mixV(side(o, g.yaw, 1, mix(3, 12, a), 17, mix(26, 34, a)), rung(0.5, 40, -6, 0), E(lerp(0.07, 0.2, u)))]; this.g = g; this.lampAt = carry(g); this.lamp = 0; } },
      { n: 'вешает фонарь на коготь', d: 5.2, f: (u) => { stage(0, 0); const a = E(lerp(0, 0.24, u)), up = E(lerp(0.28, 0.6, u)), g = last(0), h = last(0); g.yaw = mix(4.55, turnY, a); g.hy = mix(-0.1, -0.4, a); g.smile = 0.6; const o0: V3 = [ladder(B0[2]), 8, B0[2] + 1]; g.o = mixV(o0, B0, a); g.feet = h.feet.map((f, i) => mixV(add(o0, [i ? 5 : -5, -8, 3]), add(f, [0, 0, Math.sin(clamp(a * 2 - i) * 3.14) * 4]), a)) as [V3, V3]; const rest = side(g.o, g.yaw, 0, mix(-4, 4, a)), hang = add(LX, [2, 1, 1]); g.hand = [mixV(rest, hang, up), side(g.o, g.yaw, 1, mix(9, 3, a), mix(8, 15, a) + Math.sin(a * 3.14) * 6, mix(38, 25, a))]; this.lampAt = up < 1 ? mixV(carry(g), LX, ss(0.8, 1, up)) : LX; if (up >= 1) g.hand[0] = mixV(hang, last(0).hand[0], E(lerp(0.68, 0.9, u))); this.lamp = ss(0.6, 0.98, u); this.g = g; } },
      { n: 'дотянулся', d: 6.5, f: (u) => { stage(0, 0); const k = lerp(0.02, 0.24, u), g = last(k); this.lamp = 1; this.lampAt = LX; this.g = g; } },
      { n: 'капля уходит сквозь слои', d: 5.4, f: (u) => { const m = 67 * E(lerp(0.12, 0.8, u)); stage(0, m); const g = last(1); this.lampAt = add(LX, [0, 0, m]); this.g = this.lift(g, m); const v = lerp(0.04, 0.86, u), y = mix(L[1] + 12, 440, v * v * 0.55 + v * 0.45), x = mix(L[0], 144, E(v)) + Math.sin(v * 9) * 5 * v * (1 - v) * 4; this.bead = [x, y - m, ss(0, 0.06, u)]; } },
      { n: 'в капле снова море', d: 4.6, f: (u) => { stage(0, 67); this.lampAt = add(LX, [0, 0, 67]); this.g = this.lift(last(1), 67); this.bead = null; this.age = 0; this.ring = 6 + 470 * Math.pow(u, 1.9); const e = E(lerp(0.05, 1, u)); const T = this.C; this.lk = { ...this.lk, gx: 0.15, gy: -0.24, mouth: 0 }; this.m = { k: 'cell', x: mix(144, roam(T)[0], e), y: mix(373, roam(T)[1], e), z: mix(0.12, 1, e), f: 0, reach: 0, round: 0, guest: null, pal: null, d: 0, line: 0, thin: 0 }; } },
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
    this.hand = null; this.fat = 1; this.bead = null; this.m = null; this.ring = 0; this.sweep = -1; this.shell = null; if (this.where.k !== 'dig') { this.g = null; this.lampAt = null; } this.splash = 0; this.gap = -1; this.foe = -1; this.sand = false; this.flyAt = null; this.food = []; this.sway = 0; this.spark = 0; this.eat = -1; this.bug = 0; this.pit = 0; this.lit = 0; this.smoke = 0; this.fruit = []; this.poke3 = 0; this.bite = -1; this.thud = 0; if (this.where.k === 'land' && this.where.s !== 'dusk') this.dirt = 0;
    b.f(clamp(this.e / b.d), this.e); if (this.k > 6 && this.k < 13 && this.where.k === 'land') this.bonesAt(-188); if (this.k < 6 || (this.k === 6 && this.where.k === 'land' && this.where.s === 'perm')) this.rx = null; if (this.k < 12) this.art = 0;
    if (this.flash > 0.5) this.leap = true; this.scare += ((this.gap >= 0 || (this.eat >= 0 && this.where.k === 'sea') ? 1 : 0) - this.scare) * 0.12; this.rush = clamp(Math.abs(this.s - this.was2) / 4); this.was2 = this.s;
    this.b.rest(); if (this.act) this.act.f(this.au, this.b.to as never, t); if (this.hand) this.b.to.mouth = 0.5;
    this.b.step(dt); this.bph += dt * this.way.breath * TAU; const w = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25; hairSway[0] = w * 1.6; hairSway[1] = Math.sin(t * 1.4) * 0.6; hairSway[2] = 0;
    const land = this.where.k === 'land' || this.where.k === 'near' ? (this.k < 7 ? (this.where.k === 'land' && this.where.s === 'swamp' && !this.where.n ? 1 : 1) : 0) : this.where.k === 'drain' ? ss(0.75, 1, this.where.f) : 0; this.shade = [mix(1, 0.55, land), mix(1, 0.5, land), mix(1, 0.7, land)]; this.made = null;
  }
  private clean(): void { this.where = { k: 'sea' }; this.rx = null; this.g = null; this.lampAt = null; this.K = null; this.hole = 0; this.lamp = 0; this.down = DOWN; this.more = 0; this.trail = []; this.strokes = 0; this.art = 0; this.torch = 0; this.act = null; this.b = makeBody(); this.k = 0; this.D = 0; this.p = 0; this.amp = 0; }
  // ——— тела ———
  private alive(): Kin | null { if (!this.K) return null; let K = alive(this.K, this.way, this.b, this.T, this.lid, this.ph, this.bph); if (this.hand) { const h = this.hand, hx = clamp((h[0] + 4) * 0.5, 0, 14), l = K.limbs[0]; K = { ...K, s: K.s.map((p, i) => add(p, [1, 0, 0], hx * (i / (K.s.length - 1)))), limbs: K.limbs.map((q, i) => (i ? q : { ...l, end: h, dir: norm([0.8, -0.3, 0.75]), aim: 1 })) }; } if (this.torch > 0 && this.k > 9) { const l = K.limbs[0], c: V3 = [33 + Math.sin(this.p * TAU) * 2, -15, G0 + 78]; K = { ...K, limbs: K.limbs.map((q, i) => (i ? q : { ...l, end: mixV(l.end, c, E(this.torch) * (1 - E(this.poke3))), dir: norm(mixV(l.dir, [0.85, 0.1, 0.35], this.torch)), aim: 1, curl: 0.6, pole: [-0.3, -0.5, -1] as V3 })) }; } if (this.poke3 > 0) { const l = K.limbs[0]; K = { ...K, limbs: K.limbs.map((q, i) => (i ? q : { ...l, end: mixV(l.end, [54, -10, G0 + 34], E(this.poke3)) })) }; } return this.fat < 1 ? swell(K, this.fat) : K; }
  private build() {
    if (this.made?.T === this.T) return this.made; const b: Body[] = []; let s: Shot | null = null, r: Rex | null = null, mask: Uint8Array | undefined; LAMP.on = this.lamp; if (this.lampAt) LAMP.p = add(this.lampAt, [0, 1, -16]);
    if (this.ring > 0) { mask = this.mask; const [x0, y0] = [144, 373], R2 = (this.ring + 3) ** 2; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = (x - x0) ** 2 + (y - y0) ** 2 < R2 ? 1 : 0; }
    if (this.rx) { const q = this.rx; r = rex(q.P); if (q.bone) b.push({ ink: BONEINK, prims: tag('кости ', bones(r.j, q.P)), mask, side: 0 }); else { const g = this.near > 0 ? lit(r.prims, { p: [96, 40, 186], r: mix(60, 260, this.near), mint: 0.42 }) : r.prims; b.push({ ink: INK, prims: tag('рекс ', q.s === 1 ? g : g.map((p) => grow(p, RX, q.s))) }); const f = (v: V3): V3 => add(RX, sub(v, RX), q.s); r = { ...r, hc: f(r.hc), hands: r.hands.map(f), feet: r.feet.map(f), tail: f(r.tail) }; } }
    if (this.shell) { const e = this.shell; b.push({ ink: INK, prims: egg(e.crack, e.shake, e.sink, e.cap, e.a) }); }
    const K = this.alive(); let line = 0; if (this.sweep >= 0) { mask = this.mask; line = Math.round(mix(108, 204, this.sweep)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = y + Math.sin(x * 0.4) * 2 < line ? 1 : 0; }
    if (K) { s = kin(K); const deep = this.where.k === 'sea' || this.where.k === 'drain' ? 'вода ' : this.where.k === 'near' || this.where.k === 'bury' || (this.where.k === 'land' && this.where.s === 'dusk' && this.where.den > 0) ? 'нора ' : ''; b.push({ ink: INK, prims: digs(this.act === ACT.dig, tag(deep, this.glow ? lit(s.prims, this.glow) : s.prims)), mask: this.sweep >= 0 ? mask : undefined, side: 0 }); if (this.food.length) b.push({ ink: INK, prims: this.food }); if (this.torch > 0.02) b.push({ ink: INK, prims: torch(s.hands[0], this.torch, this.poke3) }); if (this.sand) { const M2 = this.mask; for (let x = 0; x < W; x++) { const h = bed(x); for (let y = 0; y < H; y++) M2[y * W + x] = y < h ? 1 : 0; } b.at(-1)!.mask = M2; b.at(-1)!.side = 1; } }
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
    if (w.k === 'sea') { sea(px, t, this.age, this.scare); if (this.foe >= 0) predator(px, mix(350, -110, this.foe), 214 + Math.sin(t * 2) * 5, t); this.micro(px); }
    else if (w.k === 'drain') { sea(px, t, 4); drain(px, this.level(), w.f); st(); }
    else if (w.k === 'land') { { const o = (e: Scene | null) => (e ? this.D - PLACE[e]! : 0), R1: Ride = { a: o(w.s), b: o(w.n), d: this.D, skip: this.lit > 0.5 || !(w.s === 'night' || w.n === 'night') ? [] : ['отсвет'], sway: this.sway }; land(px, w.s, w.n, w.f, w.den, 0, R1); } this.things(px, w.s, w.n, w.f); { const u32 = new Uint32Array(px.data.buffer, px.data.byteOffset, CLEAR.length); this.was.set(u32); } st(w.s === 'ash' ? mix(0.7, 1, w.f) : w.n === 'ash' ? mix(1, 0.7, w.f) : 1); { const u32 = new Uint32Array(px.data.buffer, px.data.byteOffset, CLEAR.length); for (let i = 0; i < CLEAR.length; i++) if (!CLEAR[i]) u32[i] = this.was[i]; } if (this.art > 0) wall(px, PIC(), this.strokes); }
    else if (w.k === 'near') { coming(px, w.f); { const z = (1 + w.f * 1.6) * (1 - ss(0.35, 0.75, w.f)); if (z > 0.1) star(px, mix(STAR[0], 240, w.f), mix(STAR[1], 66, w.f), z, t); } if (this.storm > 0) storm(px, t, this.storm); }
    else if (w.k === 'bury') { bury(px, w.f, Math.round(this.sink), 0, this.trail.map(([x, y, r]) => [x, y + Math.round(this.sink), r])); st(0.7 * clamp(w.f * 2)); }
    else { const { L } = DIG, y = 58 - (DOWN - this.down) - this.more; trench(px, this.down, this.more, this.hole, this.lamp > 0 ? this.lamp * 190 : 0, L[0], L[1], w.from, w.f); if (y > -30) star(px, STAR[0], y, 1, t); if (w.f >= 1) flags(px, Math.round(this.down - this.more), t); if (this.art > 0 && w.from) wall(px, PIC(), 2, this.art); }
    if (this.ring > 0) { this.was.set(new Uint32Array(px.data.buffer, px.data.byteOffset, W * H)); sea(px, t, 0); this.micro(px); iris(px, this.was, 144, 373, this.ring); }
  }
  private level(): number { return this.where.k === 'drain' ? mix(LEVEL, 392, Math.pow(ss(0.04, 0.96, this.where.f), 1.15)) : LEVEL; }
  private micro(px: Px): void {
    const m = this.m, t = this.C; if (!m) return; if (m.k === 'cell') { if (m.pal) friend(px, m.pal[0], m.pal[1], t, this.lk.open); cell(px, m.x, m.y, m.z, t, m.f, m.reach, this.lk, m.guest, m.round); if (this.bite >= 0) crumb(px, m.x, m.y, t, this.bite, this.biteK); return; }
    const K = m.line > 0 ? swim(raw[0], knot(8), WAVE[0][0] * 0.35, this.ph) : null, sp = K ? K.s.map((p, i): V3 => { const q = project(p); return [q[0], q[1], K.r[i] * 1.02 + 0.6]; }) : []; colony(px, m.x, m.y, t, m.d, this.lk, m.line, sp, m.thin);
  }
  /** Мелкая жизнь вокруг: появляется и уходит вместе со своей эпохой. */
  private things(px: Px, s: Scene, n: Scene | null, f: number): void {
    const t = this.C, v = (e: Scene) => (s === e ? (n ? 1 - ss(0, 0.45, f) : 1) : n === e ? ss(0.55, 1, f) : 0), out = (e: Scene) => 1 - v(e);
    if (v('coal') > 0.02) { const q = out('coal') * 190; if (!this.flyAt && this.k === 5 && !n) fly(px, 222 + 60 * (1 - this.au), 118 + Math.sin(t * 5) * 6, 1.35, t * 40, 1); fly(px, 176 + Math.sin(t * 0.5 + 2) * 60 + q, 36 + Math.sin(t * 0.9) * 10, 0.6, t * 40, Math.cos(t * 0.5 + 2) > 0 ? 1 : -1); }
    if (v('dusk') > 0.02) { const q = out('dusk') * 160; for (const [i, y, z, sp] of [[0, 46, 1, 9], [1, 62, 0.65, 7], [2, 76, 0.5, 6]] as const) { const x = (((t * sp + i * 97) % 380) + 380) % 380 - 40; ptero(px, x - q, y + Math.sin(t * 0.5 + i) * 6, z, t * (3.4 + i)); } }
    if (v('savanna') > 0.02) { const q = out('savanna') * 130; [[0, 0.7], [18, 0.55], [34, 0.75], [54, 0.5]].forEach(([x, z], i) => { const go = clamp(Math.sin(t * 0.35 + i * 1.7) * 2), X = 176 + x + Math.sin(t * 0.35 + i * 1.7) * -6 + q - (this.D - PLACE.savanna!) * 0.5; herd(px, X, 172, z, hex('#5c2450'), t, go); }); }
    if (v('night') > 0.02) { const x = 226 - (this.D - PLACE.night!); if (x > -60 && x < W + 60) { logs(px, x, 191, 1); if (this.lit > 0.03) fire(px, x, 191, this.lit * v('night'), t); } for (const [i, a, b] of [[0, 96, 158], [1, 176, 150], [2, 258, 156]] as const) { const e = 1 - ss(0.1 + i * 0.12, 0.4 + i * 0.12, this.lit); if (n || e < 0.1 || Math.sin(t * 1.3 + i * 2) > 0.93) continue; for (const c of [-4, 4]) for (let y = -1; y <= Math.round(e); y++) for (let k = -1; k <= 1; k++) P(px, a + c + k + Math.sin(t * 0.7 + i) * 3, b + y, hex(k ? '#ffb858' : '#fff098')); } }
    if (v('cave') > 0.02) fire(px, 268 - (this.D - PLACE.cave!), 193, 0.55 * v('cave'), t);
    // в толще лежат и другие, у каждого своё место
    if (this.k > 6 && this.D > 60 && this.D < 2700) { const D = this.D, at0 = (X: number, w: number, f: (x: number) => void) => { const x = X - D; if (x > -w && x < W + w) f(Math.round(x)); }; at0(560, 30, (x) => ammonite(px, x, 330, 19)); at0(640, 20, (x) => ammonite(px, x, 296, 9)); at0(860, 60, (x) => trike(px, x, 318)); at0(1090, 50, (x) => fish(px, x, 300)); at0(1150, 50, (x) => fish(px, x, 346)); at0(1310, 250, (x) => spine(px, x, 300)); at0(1690, 30, (x) => ammonite(px, x, 345, 12)); at0(1900, 60, (x) => trike(px, x, 336)); at0(2080, 30, (x) => ammonite(px, x, 306, 23)); at0(2270, 50, (x) => fish(px, x, 328)); at0(2440, 30, (x) => ammonite(px, x, 300, 11)); }
    // яма, которую вырыл почти зверь, и куча за ним
    if (this.pit > 0) { const o = this.D - PLACE.perm!, k = this.pit; for (let a = -21; a <= 21; a++) { const w = Math.sqrt(1 - (a / 21.5) ** 2), h = w * 15 * k; for (let b = -1; b < h; b++) P(px, 214 + a - o, 256 + b, b < 1 ? hex('#ffa058') : hex(b > h - 2 ? '#701f58' : '#28103c')); } for (let a = -30; a <= 30; a++) { const h = Math.cos((a / 30) * 1.57) * 15 * k; for (let b = 0; b < h; b++) P(px, 26 + a - o, 259 - b, hex(b > h - 1.2 ? '#701f58' : b > h - 3 ? '#ffdc8c' : (a * 7 + b * 5) % 9 === 0 ? '#ac3854' : a > 4 ? '#ffa058' : '#e4644c')); } }
    if (this.smoke > 0) { const x = 206 - (this.D - PLACE.savanna!); if (x > -40) fire(px, x, 193, 0.34 * this.smoke, t); }
    if (this.bug > 0) this.crawler(px, 236 + (this.where.k === 'land' && this.bug <= 1 && this.D < 150 ? 0 : 0) - (this.D - this.bugD), 259, this.bug - 1);
    if (v('jungle') > 0.02 && this.act !== ACT.butterfly) for (const [i, x, y] of [[0, 176, 96], [1, 128, 60], [2, 92, 96]] as const) butter(px, x + Math.sin(t * 0.6 + i * 2) * 34 + out('jungle') * 170 * (i - 1 || 1), y + Math.sin(t * 1.1 + i) * 14, i, t * 9 + i);
  }
  /** Многоножка: ползёт, а если тронуть — сворачивается в шарик. */
  private crawler(px: Px, x: number, y: number, c: number): void { const n = 13, t = this.C; for (let i = 0; i < n; i++) { const a = (i / n) * TAU * 0.92 + 1.2, X = mix(x + i * 3.4 - 6, x + 8 + Math.cos(a) * 6.5, c), Y = mix(y - 4 + Math.sin(t * 7 - i * 0.9) * 0.8, y - 9 + Math.sin(a) * 6.5, c); if (c < 0.9) for (const e of [0, 1.6]) { P(px, X + Math.sin(t * 16 - i * 1.3 + e) * 1.4, y - 1, hex('#54204c')); P(px, X, y - 2, hex('#54204c')); } for (let b = -3; b <= 3; b++) for (let q = -3; q <= 3; q++) if (Math.hypot(q, b) < 3.2) P(px, X + q, Y + b, hex(Math.hypot(q, b) > 2.4 ? '#34103c' : i === 0 ? '#ffc880' : b < 0 ? (i % 2 ? '#ff9c58' : '#f0685c') : '#a83454')); } if (c < 0.5) { P(px, x - 7, y - 6, INK); seg(px, x - 9, y - 6, x - 12, y - 9, hex('#ffc880')); } }
  front(px: Px): void {
    const t = this.C, w = this.where, { s } = this.build();
    if (s) for (const [a, b] of s.whiskers) { const p = project(a), q = project(b); if (this.sweep >= 0) break; seg(px, p[0], p[1], q[0], q[1], hex('#fff4dc')); }
    if (w.k === 'sea' || w.k === 'drain' || this.ring > 0) { const keep = this.ring > 0 ? new Uint32Array(px.data.buffer, px.data.byteOffset, W * 110).slice() : null; const lv = this.level(); if (lv < 266) { const hx = project([44, -14, 130])[0]; skin(px, t, lv, hx, w.k === 'drain' ? (lv < 190 ? 0.8 * (1 - ss(0, 0.3, w.f)) * ss(0, 0.08, w.f) : 0) : this.splash); } if (keep) { const o = new Uint32Array(px.data.buffer, px.data.byteOffset, W * 110); for (let y = 0; y < 110; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 144, y - 373) > this.ring - 4) o[y * W + x] = keep[y * W + x]; } }
    if (this.thud > 0) for (let i = 0; i < 34; i++) { const u = 1 - this.thud, a = h2(i, 1, 893), x = 128 + (a - 0.5) * 60 + Math.sign(a - 0.5) * u * (24 + 34 * h2(i, 2, 893)), y = 262 - Math.sin(u * 3) * (6 + 14 * h2(i, 3, 893)); for (let b = 0; b < 2; b++) for (let q = 0; q < 2; q++) P(px, x + q, y + b, hex(['#c06c84', '#ffb068', '#6c3468'][i % 3])); if (i < 12) P(px, 184 + i * 4, 292 + u * u * 26 + h2(i, 4, 893) * 6, hex('#dc8848')); }
    if (this.sand && s) { // песок взлетает там, где тело входит в дно и выходит из него
      const S = this.K!.s; for (let i = 1; i < S.length; i++) { const a = project(S[i - 1]), b = project(S[i]), ha = a[1] - bed(clamp(a[0], 0, W - 1)), hb = b[1] - bed(clamp(b[0], 0, W - 1)); if (ha * hb > 0) continue; const x = mix(a[0], b[0], ha / (ha - hb)), y = bed(x), v = this.rush; for (let q = 0; q < 15; q++) { const u = (t * 1.7 + h2(q, 1, 861)) % 1, d = (h2(q, 2, 861) - 0.5) * 2; P(px, x + d * (10 + u * 16), y - Math.sin(u * 3.1) * (9 + h2(q, 3, 861) * 13) * v, hex(['#ffc080', '#f08860', '#b85068'][q % 3])); } for (let q = -13; q <= 13; q++) { const h = (1 - (Math.abs(Math.abs(q) - 8) / 6) ** 2) * 4; for (let k = 0; k < h; k++) P(px, x + q, y - k, hex(k > h - 1.5 ? '#ffc080' : '#f08860')); } } }
    if (s && this.gap >= 0) { const g = track(this.s + 34 + this.gap), g2 = track(this.s + 40 + this.gap), q = project(g), q2 = project(g2); small(px, q[0] + 6, q[1] + 4 + Math.sin(t * 9) * 2 * clamp(this.gap / 20), 1.05, q2[0] >= q[0] ? 1 : -1, t * 26); for (let i = 0; i < 4; i++) { const u = (t * 1.6 + i * 0.25) % 1; P(px, q[0] - 10 - u * 22, q[1] - u * 9 + i * 2, MINT[3]); } }
    if (s && this.eat >= 0 && w.k === 'sea') { const q = project(add(s.mouth, s.hm.f, 1)), u = this.eat; if (u < 0.42) { const k = 1 - E(lerp(0.12, 0.42, u)), c = Math.cos(this.K!.head.yaw) >= 0 ? 1 : -1; for (let a = 0; a < 9 * k; a++) for (let b = -a * 0.8; b <= a * 0.8; b++) if (Math.abs(b) > a * 0.25) P(px, q[0] + a * c, q[1] + b + Math.sin(t * 22) * a * 0.3, hex(b < 0 ? '#ffb45c' : '#f05c60')); } else for (let i = 0; i < 5; i++) { const v = lerp(0.42, 1, u) * 1.2 - i * 0.08; if (v < 0 || v > 1) continue; const x = q[0] + i * 4 + Math.sin(t * 6 + i) * 2, y = q[1] - v * 46; for (let a = 0; a < 12; a++) P(px, x + Math.cos(a * 0.524) * (2 + (i % 2)), y + Math.sin(a * 0.524) * (2 + (i % 2)), MINT[3]); } }
    for (const [x, y] of this.fruit) for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const d = Math.hypot(a, b); if (d < 5.2) P(px, x + a, y + b, d > 4.3 ? INK : a - b > 3 ? hex('#ff9c70') : a - b < -3 ? hex('#a82850') : hex('#f05c50')); }
    if (s && this.eat >= 0 && this.k === 9 && this.eat < 0.8) { const q = project(add(s.hc, [0, 0, 26])); for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.09; star4(px, q[0] + Math.cos(a) * 17, q[1] - 4 + Math.sin(a) * 5); } }
    if (Math.abs(this.sway) > 0.2) for (let i = 0; i < 12; i++) { const u = (t * 0.55 + h2(i, 1, 871)) % 1, x = 206 + h2(i, 2, 871) * 84 + Math.sin(t * 3 + i) * 7, y = 106 + u * 84; P(px, x, y, hex(i % 2 ? '#dcd85c' : '#88b04c')); P(px, x + 1, y, hex('#88b04c')); P(px, x, y + 1, hex('#3c8054')); }
    if (this.spark > 0) { const q = project([53 + FAMILY[10].d[0], 6, G0 + 37]); for (let i = 0; i < 11; i++) { const a = i * 0.571 + this.p, r = 5 + (1 - this.spark) * (13 + h2(i, 1, 881) * 13); seg(px, q[0] + Math.cos(a) * r * 0.6, q[1] + Math.sin(a) * r * 0.6, q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, hex(i % 2 ? '#fff098' : '#ff8838')); } }
    if (this.flyAt) { const [x, y, z, f] = this.flyAt; fly(px, x, y, z, t * 40, f); }
    if (s && this.act === ACT.butterfly) { const u = this.au, q = project(add(at(s.hc, s.hm, [30, 0, 4]), [0, 0, 5])), k = u < 0.35 ? E(u / 0.35) : u < 0.82 ? 1 : 1 - E((u - 0.82) / 0.18); butter(px, mix(u < 0.5 ? 270 : 60, q[0], k) + Math.sin(t * 3) * 14 * (1 - k), mix(40, q[1], k) + Math.cos(t * 2.4) * 10 * (1 - k), 0, k > 0.98 ? t * 1.6 : t * 9); }
    if (s && this.torch > 0.05) { const q = project(TIP(s.hands[0], this.torch, this.poke3)); fire(px, q[0], q[1] + 4, 0.42 * this.torch, t); }
    const ash = w.k === 'bury' ? 1 : w.k === 'land' ? (w.s === 'ash' ? 1 - ss(0, 0.5, w.f) : 0) : 0;
    if (ash > 0) { for (let i = 0; i < 90 * ash; i++) { const v = 14 + h2(i, 3, 811) * 22, y = ((h2(i, 2, 811) * RISE + t * v) % RISE + RISE) % RISE, x = ((h2(i, 1, 811) * W + Math.sin(t * 0.8 + i) * 9 + t * 5) % W + W) % W; P(px, x, y, hex(i % 9 === 0 ? '#ff9458' : i % 3 ? '#a888b8' : '#d8c4d8')); if (i % 7 === 0) P(px, x + 1, y, hex('#a888b8')); } }
    if (this.dirt === 2 && s) for (let i = 0; i < 22; i++) { const u = (t * 1.35 + h2(i, 1, 891)) % 1, v = 0.75 + h2(i, 2, 891) * 0.55, r = 1 + h2(i, 4, 891) * 1.9, X = 192 - u * 150 * v, Y0 = 250 - Math.sin(Math.min(1, u * 1.05) * 3.05) * 74 * v + h2(i, 3, 891) * 8; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const d = Math.hypot(a, b); if (d <= r + 0.9) P(px, X + a, Y0 + b, hex(d > r ? '#5c1c4c' : a + b < 0 ? '#ffdc8c' : '#e4644c')); } }
    else if (this.dirt === 3 && s) for (let i = 0; i < 44; i++) { const u = (t * 1.9 + h2(i, 1, 892)) % 1, a = -0.15 - h2(i, 2, 892) * 2.84, q = project(this.K!.s[3 + (i % 9)]); P(px, q[0] + Math.cos(a) * (18 + u * 34), q[1] + Math.sin(a) * (18 + u * 28) + u * u * 34, hex(['#ffdc8c', '#ffa058', '#e4644c'][i % 3])); }
    else if (this.dirt && s) { const q = project(s.hc); for (let i = 0; i < 10; i++) { const u = (t * 2.4 + h2(i, 1, 821)) % 1, a = -2.6 + h2(i, 2, 821) * 2; P(px, q[0] + Math.cos(a) * u * 22, q[1] - 6 + Math.sin(a) * u * 16 + u * u * 24, hex(i % 2 ? '#a8b0c8' : '#6c6890')); } }
    if (this.sweep > 0 && this.sweep < 1) { const y = Math.round(mix(108, 204, this.sweep)); for (let x = 70; x < 150; x++) { const i = Math.round(y - Math.sin(x * 0.4) * 2) * W + x; if (px.obj[i] || px.obj[i - W * 3] || px.obj[i + W * 3]) { P(px, x, y - Math.sin(x * 0.4) * 2, MINT[4]); P(px, x, y - Math.sin(x * 0.4) * 2 + 1, MINT[2]); } if (h2(x, Math.floor(t * 12), 831) > 0.96) P(px, x, y - h2(x, 3, 832) * 18, MINT[3]); } }
    if (this.lampAt && this.sweep !== 0 && this.ring < 150) { const q = project(add(this.lampAt, [0, 1, -18.7])); if (this.lamp > 0.05) star(px, q[0], q[1], 0.55 * this.lamp, t); }
    if (this.lamp > 0.9 && this.ring < 200) { const e = DIG.eye, k = 0.5 + 0.5 * Math.sin(t * 1.7), x = Math.round(e[0]), y = Math.round(e[1] - this.more); for (const [a, b, c] of [[0, 0, 4], [1, 0, 3], [-1, 0, 3], [0, 1, 3], [0, -1, 3]] as const) P(px, x + a, y + b, MINT[c]); if (k > 0.4) for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) P(px, x + a, y + b, MINT[2]); }
    if (this.bead) { const [x, y, k] = this.bead; for (let i = 1; i < 16; i++) { const j = i * 3; if (h2(i, Math.floor(t * 10), 841) > 0.35) P(px, x + Math.sin(i + t * 4) * i * 0.18, y - j, MINT[i < 5 ? 3 : i < 10 ? 2 : 1]); } for (let b = -5; b <= 4; b++) for (let a = -4; a <= 4; a++) { const r = b < 0 ? Math.hypot(a * (1 - b * 0.22), b * 0.8) : Math.hypot(a, b); if (r < 3.6 * k) P(px, x + a, y + b, MINT[r < 1.6 ? 4 : r < 2.7 ? 3 : 2]); } }
    void bay; void drop; void dir;
  }
}
/** Искорка от удара по макушке. */
const star4 = (px: Px, x: number, y: number) => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) P(px, x + a, y + b, hex(a || b ? '#ffd050' : '#fff8c8')); };
/** Передние лапы, пока роют: им можно под землю, там яма. */
const PAW = /^(плечо|рука|ладонь|пальцы)[01]$/, digs = (on: boolean, ps: Prim[]): Prim[] => (on ? ps.map((p) => (PAW.test(p.g ?? '') ? { ...p, g: 'роет ' + p.g } : p)) : ps);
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
  for (const x of ['еда', 'камень0', 'камень1']) for (const i of [0, 1]) tie('', x, 'пальцы' + i, 'ладонь' + i); tie('', 'еда', 'голова'); tie('', 'камень0', 'камень1');
  for (const p of ['', 'вода ', 'нора ']) { tie(p, 'тело', 'глаз', 'веко'); for (const i of [0, 1, 2, 3]) tie(p, 'плечо' + i, 'пальцы' + i); }
}
// чего в этом мире не бывает: у рыб нет волос, у зверька в норе нет плавников
for (const [a, b] of [...joined]) { const f = (x: string) => (PAW.test(x) ? 'роет ' + x : x); if (f(a) !== a || f(b) !== b) joined.push([f(a), f(b)]); } for (const i of [0, 1]) for (const x of ['плечо', 'рука', 'ладонь', 'пальцы']) joined.push([`роет ${x}${i}`, 'земля']);
const NONE = /^(щетинки|усик|перепонка\d|вода (перепонка3|накидка|сумка|бусы|волосы|уши|усы)|нора (хвост|гребень|накидка|сумка|бусы|волосы|щетинки|усик|усы|перепонка\d))$/;
export default { title: 'Дотянулся', create: (seed) => new Tale(seed), joined: joined.filter((p) => !p.some((x) => NONE.test(x))) } satisfies Painting;
