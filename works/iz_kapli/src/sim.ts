// Таймлапс жизни внутри «Чёрного квадрата»: капля краски → бактерия → клетки → червь → рыба → ходун → ящер → мышь → обезьяна → человек, который рисует чёрный квадрат. И всё сначала.
// Всё, кроме касания, — чистая функция времени: одна жизнь при любом семени идёт кадр в кадр одинаково, разница только в том, попал ли метеорит.
import { add, basis, clamp, cone, H, hyp, mix, norm, part, project, rng, shape, sub, W, type Px, type Prim, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { beast, morph, S, type Built, type Pose, type Species } from './beast';
import { cells8, germ } from './germ';
import { digits, dot } from './lines';
import { GROUND } from './look';
import { B4, BLACK, BLUE, CREAM, GREY, h1, INK, ORANGE, PINK, R, RED, under, YEL } from './paint';
import { earth, home, lacquer, strip, water, type Glow, type Item } from './world';
const ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const YAW = 0.32, PXU = 1.25 * Math.cos(YAW), DT = 1 / 24, NO: Pose['gear'] = [];
const GEARS: Record<string, string[]> = { клетки: [], червь: [], рыба: ['плавники'], ходун: [], рекс: ['зубы', 'гребень'], чёрный: ['зубы', 'гребень'], мышь: ['уши', 'усы'], обезьяна: ['ушки'], дикарь: ['лохмы', 'борода', 'шкура', 'факел', 'ушки'], древний: ['венок', 'подол', 'ушки'], рыцарь: ['шлем', 'меч'], художник: ['виски', 'берет', 'усики', 'шарф', 'кисть', 'палитра', 'ушки'], ящер: ['гребень', 'берет', 'шарф', 'кисть', 'палитра'] };
const FREQ: Record<string, number> = { червь: 1.1, рыба: 1.25, ходун: 0.8, рекс: 0.52, мышь: 1.9, обезьяна: 0.85, человек: 0.85, ящер: 0.72 };
type Key = [number, number, string, string]; // с какой по какую секунду, кем стал, раскраска
const A: Key[] = [[21, 21.01, 'червь', 'клетки'], [21, 22.6, 'червь', 'червь'], [26.5, 30.5, 'рыба', 'рыба'], [37, 41.5, 'ходун', 'ходун'], [46.5, 52, 'рекс', 'рекс']], HIT = 63.4;
const B1: Key[] = [...A, [65.2, 67.6, 'рекс', 'чёрный'], [71, 71.01, 'мышь', 'мышь'], [77.5, 82, 'обезьяна', 'обезьяна'], [87, 91.5, 'человек', 'дикарь'], [97, 98.6, 'человек', 'древний'], [105, 106.6, 'человек', 'рыцарь'], [113, 114.6, 'человек', 'художник']];
const B2: Key[] = [...A, [69.5, 75.5, 'ящер', 'ящер']];
const NAMES: [number, string][] = [[0, 'на стене'], [3, 'капля'], [6, 'бактерия'], [12, 'клетка'], [21, 'червь'], [28, 'рыба'], [38, 'ходун'], [48, 'рекс'], [59, 'метеорит']];
const STAGE = (hit: boolean): [number, string][] => [...NAMES, ...(hit ? [[65, 'темнота'], [71, 'мышь'], [79, 'обезьяна'], [88, 'дикарь'], [97, 'древний'], [105, 'рыцарь'], [113, 'художник'], [122, 'холст']] : [[66, 'промах'], [71, 'ящер'], [94, 'холст']]) as [number, string][]];
const YEARS: [number, number][] = [[4.5, -3.5e9], [11, -2.4e9], [14, -1.6e9], [21, -6e8], [26.5, -5.2e8], [31, -4.3e8], [41, -3.75e8], [52, -7e7], [63.4, -6.6e7], [71, -6.5e7], [77.5, -4e7], [83, -1.5e7], [91, -3e5], [97, -9000], [100, -400], [105, 900], [107.5, 1400], [113, 1800], [119, 1915]], YEARS2: [number, number][] = [...YEARS.slice(0, 9), [69.5, -6.4e7], [75.5, -3e5], [80, -3000], [86, 1200], [91, 1915]];
const I = (s: string): [string, number, number][] => s.trim().split(/\s+/).map((w, i) => { const [n, t] = w.split(':'); return [n, +t, i * 3 + 1]; });
const SEA = 'водоросль:22 коралл:23.6 медуза:24.8 водоросль:26 аммонит:28.4 коралл:29.6 водоросль:31 медуза:32.6 коралл:34 водоросль:35.6 аммонит:36.6 коралл:38 камыш:40 камыш:41.2 камень:42.5 камыш:43.6 куст:45 ракушка:39 рыбка:42 ракушка:45 ракушка:49 рыбка:53';
const JUR = ' скалы:43 папоротник:44.6 араукария:47.6 куст:47.4 папоротник:49.6 куст:51 вулкан:55 араукария:52.6 камень:53 папоротник:55 куст:56.4 араукария:57.6';
const TAIL = ['купола', 'дом', 'дом', 'фонарь'];
const ITEMS = [SEA + JUR + ' ящер:71 грибы:73 цветы:74 дерево:75 куст:75.6 цветы:77 дерево:78.4 камень:79 скалы:81 грибы:80.5 дерево:82 куст:83.6 рыбка:80 дерево:85.6 цветы:86.6 куст:88.4 скалы:91 камень:91.6 цветы:93 дерево:90 топор:98 куст:95 пирамида:101 камень:98.6 колонны:102 куст:101 цветы:103.4 амфора:107 ракушка:92 дерево:106 замок:110 цветы:107.4 куст:109 мельница:111.4 дерево:114 камень:111 цветы:113 купола:120.4 дом:116.4 фонарь:116 дом:119.4 топор:119',
  SEA + JUR + ' папоротник:68.4 куст:69 скалы:69 араукария:71 цветы:71.4 папоротник:73.6 куст:74.4 камень:76 пирамида:79 колонны:78 цветы:78.4 куст:80 амфора:82 дерево:81 замок:86 мельница:84.6 цветы:82.6 камень:84 купола:93.6 дом:88 фонарь:88 дом:91 ракушка:90'];
void TAIL;
interface Path { keys: Key[]; X: Float64Array; ph: Float64Array; items: Item[]; fossils: Item[]; E: number; end: number; hit: boolean }
/** Сколько он сейчас проходит: 1 — своим шагом, 0 — стоит. */
const pace = (t: number, hit: boolean, E: number) => ease(21, 23, t) * (1 - ease(E - 1.1, E, t)) * (hit ? 1 - ease(59, 60.6, t) * (1 - ease(71.8, 72.6, t)) : 1 - ease(59, 60.6, t) * (1 - ease(67.6, 69, t)));
export function who(t: number, keys: Key[]): { sp: Species; coat: Pose['coat']; gear: Pose['gear']; f: number; n: string } {
  let sp = S.червь, f = FREQ.червь, ca = 'клетки', cb = 'клетки', ct = 0, n = 'червь'; for (const [a, b, s, c] of keys) { if (t < a) break; const k = ease(a, b, t); sp = morph(sp, S[s], k); f = mix(f, FREQ[s], k); ca = cb; cb = c; ct = clamp((t - a) / (b - a)); n = s; }
  const g: Record<string, number> = {}; for (const x of GEARS[ca]) g[x] = 1 - ease(0, 0.55, ct); for (const x of GEARS[cb]) g[x] = Math.max(g[x] ?? 0, GEARS[ca].includes(x) ? 1 : ease(0.45, 1, ct));
  return { sp, coat: ct >= 1 ? [cb, cb, 0] : [ca, cb, ct], gear: Object.entries(g), f, n };
}
function path(hit: boolean): Path {
  const keys = hit ? B1 : B2, E = hit ? 122 : 94, end = E + 25, N = Math.ceil(end * 24) + 2, X = new Float64Array(N), ph = new Float64Array(N), v = new Float64Array(N);
  const dph = new Float64Array(N); for (let i = 1; i < N; i++) { const t = i * DT, w = who(t, keys); dph[i] = w.f * DT * pace(t, hit, E); v[i] = (w.sp.step / 0.62) * PXU * (t < 40 ? 0.85 : 1); }
  // остановки приходятся на миг, когда обе ступни на земле
  for (const [a, b] of [[52, 60.7], [hit ? 114.6 : 75.5, E + 0.1]]) { let p0 = 0, q = 0; const ia = Math.round(a * 24), ib = Math.round(b * 24); for (let i = 1; i < N; i++) { if (i <= ia) p0 += dph[i]; else if (i <= ib) q += dph[i]; } const want = Math.round((p0 + q - 0.06) * 2) / 2 + 0.06; for (let i = ia + 1; i <= ib; i++) dph[i] *= (want - p0) / q; }
  for (let i = 1; i < N; i++) { ph[i] = ph[i - 1] + dph[i]; X[i] = X[i - 1] + dph[i] * v[i]; }
  const all = I(ITEMS[hit ? 0 : 1]).map(([n, t, s]): Item => ({ n, at: X[Math.round(t * 24)], s })), fo = new Set(['ракушка', 'рыбка', 'ящер', 'топор', 'амфора']);
  return { keys, X, ph, E, end, hit, items: all.filter((x) => !fo.has(x.n)), fossils: all.filter((x) => fo.has(x.n)) };
}
const PATHS = [path(true), path(false)];
// ——— холст на мольберте ———
const FR = basis(Math.PI / 2, 0.1), CH = 31, CZ = 101, CX0 = 47, WOOD = R('#5c2430', '#a04c30', '#dc8440', '#fcc078', '#fff0d0');
const zig = (p: number, n: number): [number, number] => { p = clamp(p, 0, 0.9999) * n; const c = Math.floor(p), f = p - c, e = f * f * (3 - 2 * f); return [(c + 0.5) / n, c % 2 ? 1 - e : e]; }; // место кисти 0…1 слева и сверху
const done = (u: number, v: number, p: number, n: number) => { if (p <= 0) return false; if (p >= 1) return true; const w = u * n + Math.sin(v * 21) * 0.09, c = Math.floor(clamp(w, 0, n - 0.001)), k = Math.floor(p * n), z = zig(p, n)[1]; return c < k || (c === k && (k % 2 ? v > z - 0.05 : v < z + 0.05)); };
const RUN = [[6, 2, 7.4], [7, 10.6, 17.2]]; // цвет, потом чёрный: сколько мазков, с какой, по какую секунду
function easel(x: number, tp: number): Prim[] {
  const c: V3 = [x, -26, CZ], pc = clamp((tp - RUN[0][1]) / (RUN[0][2] - RUN[0][1])), pb = clamp((tp - RUN[1][1]) / (RUN[1][2] - RUN[1][1]));
  const box = (f: number, s: number, u: number) => { const a = Math.abs(f) - 2, b = Math.abs(s) - CH, d = Math.abs(u) - CH; return hyp(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0); };
  return [...part('холст', [{ ...shape(c, FR, CH * 1.5, box, CREAM, (q, n) => { if (n[1] < 0.7) return CREAM; const u = 0.5 - q[1] / (2 * CH), v = 0.5 - q[2] / (2 * CH); if (done(u, v, pb, 7)) return BLACK; if (done(u, v, pc, 6)) return under(u * 320, v * 320)[2]; return Math.abs(u - 0.5) > 0.47 || Math.abs(v - 0.5) > 0.47 ? CREAM[1] : CREAM[2]; }) }]),
    ...part('мольберт', [cone([x - 27, -24, 2], [x - 5, -33, 146], 2.8, 2.4, WOOD), cone([x + 27, -24, 2], [x + 5, -33, 146], 2.8, 2.4, WOOD), cone([x, -62, 2], [x, -36, 142], 2.6, 2.2, WOOD), cone([x - 33, -23, CZ - CH - 4], [x + 33, -23, CZ - CH - 4], 3, 3, WOOD), cone([x - 10, -30, CZ + CH + 3], [x + 10, -30, CZ + CH + 3], 3, 3, WOOD)])];
}
const RUNS: [number, number, number, number][] = [[6.4, -44, 96, 0.4], [7.7, 26, 128, 0.35], [9.0, 62, 62, 0.3], [10.3, -30, 40, 0.3], [11.7, 0, 78, 0]]; // бактерия: к какой секунде, куда, сколько потом кувыркается
export class Kvadrat implements Life {
  T = 0; now = 'на стене'; log: string[] = ['0.0 на стене']; shade: RGB = [0.75, 0.7, 0.85]; home = true; leap = false; shift: [number, number] = [0, 0]; flash = 0;
  t = 0; P: Path; private rnd: () => number; private act = 'жизнь'; private next = ''; private tap = -9; private turn = 0; private b: Built | null = null; private q: Body[] | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.turn = Math.floor(this.rnd() * 3); this.P = PATHS[this.turn % 3 === 2 ? 1 : 0]; }
  start(a: string): void { if (a === 'глаза') { this.act = a; this.t = 0; return; } const miss = ['промах', 'ящер'].includes(a); this.P = PATHS[miss ? 1 : 0]; const s = STAGE(!miss).find((x) => x[1] === a); if (s) { this.act = 'жизнь'; this.t = s[0]; } this.leap = true; this.q = null; }
  poke(): void { this.tap = this.T; if (this.act === 'жизнь' && this.t < 3) this.next = 'глаза'; }
  tick(): void {
    this.T += DT; this.t += DT; this.leap = false; this.q = null; this.home = false;
    if (this.act === 'глаза' && this.t >= 7) { this.act = 'жизнь'; this.t = 0; this.home = true; }
    else if (this.act === 'жизнь' && this.t >= this.P.end) { this.turn++; this.P = PATHS[this.turn % 3 === 2 ? 1 : 0]; this.t = 0; this.home = true; this.leap = true; if (this.rnd() < 0.4) this.next = 'глаза'; }
    if (this.next && this.act === 'жизнь' && this.t < 3) { this.act = this.next; this.next = ''; this.t = 0; this.home = true; }
    const n = this.act === 'глаза' ? 'глаза' : STAGE(this.P.hit).filter((x) => x[0] <= this.t).pop()![1]; if (n !== this.now) { this.now = n; this.log.push(`${this.T.toFixed(1)} ${n}`); }
    if (['мышь', 'червь'].includes(n)) this.leap = this.leap || Math.abs(this.t - 71) < 0.2 || Math.abs(this.t - 21) < 0.2;
    const s = this.act === 'жизнь' ? this.t - HIT : -1, k = this.P.hit && s > 0 && s < 1.6 ? 1 - s / 1.6 : 0; this.shift = [Math.round(Math.sin(s * 47) * 5 * k), Math.round(Math.cos(s * 39) * 4 * k)]; this.flash = this.P.hit && s > 0 ? 0.95 * Math.exp(-s * 3.2) * (s < 2 ? 1 : 0) : 0;
  }
  private i(t = this.t): number { return Math.min(this.P.X.length - 1, Math.max(0, Math.round(t * 24))); }
  private get X(): number { return this.P.X[this.i()]; }
  /** Где бактерия и куда смотрит. */
  private swim(t: number): { c: V3; a: number; spin: number } {
    let x = -8, z = 70, t0 = 5.2, a = 2.5, w = 0; for (const [tt, gx, gz, tum] of RUNS) { const b = Math.atan2(gz - z, gx - x); if (t < t0 + w) { const k = ease(t0, t0 + w, t); let d = b - a; d -= Math.round(d / 6.283) * 6.283; return { c: [x, 0, z], a: a + d * k, spin: 1 }; } if (t < tt) { const k = clamp((t - t0 - w) / (tt - t0 - w)), e = mix(k, k * k * (3 - 2 * k), 0.6); return { c: [mix(x, gx, e), 0, mix(z, gz, e)], a: b, spin: 0 }; } x = gx; z = gz; t0 = tt; w = tum; a = b; }
    return { c: [x, 0, z], a, spin: 0 };
  }
  private pose(): Pose | null {
    const t = this.t, { hit, E, keys } = this.P; if (t < 21 || (hit && t > 70 && t < 71)) return null;
    const w = who(t, keys), tp = t - E, i = this.i(), up = ease(0.8, 1, w.sp.up), B = basis(YAW), blink = (t * 0.37) % 1 < 0.045 || (t * 0.23 + 0.4) % 1 < 0.03 ? 1 : 0;
    const P: Pose = { sp: w.sp, coat: w.coat, x: 0, z: 0, yaw: YAW, ph: this.P.ph[i], go: 1, jaw: 0.04, nod: 0, turn: 0, lid: blink, look: [0.15, 0], grow: 1, gear: w.gear, swim: 1 - ease(38, 41, t), tail: 0, crouch: 0, hk: [0, 0] };
    const g = (n: string) => w.gear.find((x) => x[0] === n)?.[1] ?? 0, pt = (f: number, s: number, u: number): V3 => add(add(add([P.x, 0, P.z], B.f, f), B.s, s), B.u, u);
    // лица и привычки
    if (t < 30) P.look = [Math.sin(t * 1.3) * 0.5, Math.sin(t * 0.9) * 0.4];
    if (t > 31 && t < 37) { const j = Math.sin((t - 31) * 2.4); P.jaw = 0.12 + 0.2 * Math.max(0, j); P.turn = 0.25 * ease(32, 33, t) * (1 - ease(34.6, 35.6, t)); P.nod = 0.12 * Math.sin(t * 1.1); }
    if (t > 42 && t < 47) { P.nod = 0.32 * ease(42.4, 43.2, t) * (1 - ease(45.4, 46.4, t)); P.jaw = 0.05 + 0.5 * ease(42.8, 43.2, t) * (1 - ease(44, 44.6, t)); P.turn = 0.35 * ease(44, 44.8, t) * (1 - ease(46, 47, t)); } // первый вдох на воздухе
    if (t > 52 && t < 59.5) { const r = ease(54.6, 55.3, t) * (1 - ease(57.2, 57.9, t)); P.turn = 0.5 * r; P.nod = 0.22 * r - 0.1 * ease(54, 54.5, t) * (1 - ease(54.6, 55.2, t)); P.jaw = 0.08 + 0.92 * r + 0.05 * Math.sin(t * 40) * r; P.look = [0.4 * r, 0]; }
    if (t > 59 && t < 73 && w.n === 'рекс') {
      const a = ease(59.2, 60.4, t); P.nod = 0.5 * a; P.look = [0, 0.5 * a]; P.jaw = 0.05 + 0.42 * ease(61, 61.8, t); P.lid = -0.1 * a;
      if (hit) { P.nod *= 1 - ease(HIT + 0.6, HIT + 2, t); P.jaw *= 1 - ease(HIT + 1, HIT + 2, t); P.lid = ease(HIT + 1.6, HIT + 2.6, t); P.crouch = 22 * ease(HIT + 1.2, HIT + 3, t); P.nod -= 0.45 * ease(HIT + 1.4, HIT + 3, t); P.z = -190 * ease(HIT + 3, HIT + 6.4, t); }
      else { const m = ease(62, 65.4, t); P.nod = mix(P.nod, 0.05, ease(64.6, 66, t)); P.turn = -0.3 * a + 1.05 * m - 0.75 * ease(67.2, 68.4, t); P.jaw = mix(P.jaw, 0.04, ease(65.4, 66, t)); P.lid = t > 66 && t < 66.25 ? 1 : 0; P.look = [0.35 * m, 0.4 * a * (1 - m)]; }
    }
    if (w.n === 'мышь' && hit) { const u = ease(71, 71.9, t); P.z = -62 * (1 - u) + 12 * Math.sin(Math.PI * clamp((t - 71.5) / 0.7)); P.nod = 0.3 * (1 - ease(71.8, 72.4, t)); P.look = [0.4 * Math.sin(t * 5), 0]; P.turn = 0.3 * ease(74, 74.6, t) * (1 - ease(76, 76.6, t)); }
    if (hit && t > 82 && t < 87) { P.turn = 0.45 * ease(83, 83.8, t) * (1 - ease(85.6, 86.6, t)); P.jaw = 0.04 + 0.4 * Math.max(0, Math.sin((t - 83.4) * 9)) * ease(83.4, 83.8, t) * (1 - ease(85, 85.4, t)); }
    if (up > 0) { // руки: факел, меч, кисть
      const f = g('факел'), m = g('меч'), k = Math.max(g('кисть'), g('палитра')) * up, bob = Math.cos(P.ph * 4 * Math.PI) * 2, sh = w.sp.fore.y;
      if (f > 0) { P.hand = pt(26, sh + 5, 112 + bob); P.hk![0] = Math.max(f, up * 0) ; P.turn = 0.25 * ease(93, 93.8, t) * (1 - ease(95.4, 96.2, t)); P.jaw = 0.04 + 0.3 * ease(93.4, 93.8, t) * (1 - ease(95, 95.4, t)); }
      if (m > 0) { P.hand = pt(22, sh + 5, 86 + bob); P.hk![0] = m; }
      if (k > 0) { P.hand = pt(17, sh + 4, 90 + bob); P.hand2 = pt(18, -sh - 2, 92 + bob); P.hk = [k, k]; P.tip = add(add(P.hand2, B.f, 14), [0, 0, 24]); }
    }
    if (tp > -1) { // у холста
      P.x = 0; const s = ease(-0.9, 1.2, tp); let u = 0.1, v = 0.4, on = 0;
      for (const [n, a, b] of RUN) if (tp > a - 0.9 && tp < b + 0.7) { [u, v] = zig((tp - a) / (b - a), n); on = ease(a - 0.9, a - 0.05, tp) * (1 - ease(b + 0.05, b + 0.7, tp)); }
      const ux = tp > RUN[1][2] ? 1 - ease(RUN[1][2] + 0.4, RUN[1][2] + 1.8, tp) * 0.7 : tp > RUN[0][2] ? mix(1, 0.08, ease(RUN[0][2] + 1, RUN[1][1] - 0.2, tp)) : clamp((tp - RUN[0][1]) / (RUN[0][2] - RUN[0][1])), ub = tp > RUN[1][1] && tp < RUN[1][2] ? clamp((tp - RUN[1][1]) / (RUN[1][2] - RUN[1][1])) : ux;
      const mv = -38 + 27 * ub; P.x = mix(0, -38, s) + (mv + 38) * s; P.ph += ((P.x - 0) * 0.62) / w.sp.step / Math.cos(YAW);
      const rest: V3 = add(add([P.x, 0, 0], B.f, 32), add([0, 0, 116], B.s, -w.sp.fore.y - 2)), goal: V3 = add(add([CX0 + (u - 0.5) * 2 * (CH - 3), -26, CZ - (v - 0.5) * 2 * (CH - 3)], FR.f, 3), [0, 0, 0]), tip = add(rest, sub(goal, rest), on);
      const root = pt(w.sp.fore.x, -w.sp.fore.y, w.sp.fore.z), d = norm(sub(tip, root)); P.tip = tip; P.hand2 = add(tip, d, -31); P.hk = [1, 1];
      const lookAt = on * 0.5, judge = ease(8, 8.5, tp) * (1 - ease(10, 10.5, tp)), us = ease(18.4, 19.1, tp); P.turn = -0.35 * s * (1 - us) + 0.55 * us; P.nod = (0.5 - v) * lookAt * 0.5 - 0.1 * judge; P.look = [mix(-0.2, 0.15, us), (0.5 - v) * lookAt]; if (judge > 0.1) { P.lid = 0.42 * judge; P.turn = -0.35 + 0.3 * Math.sin((tp - 8.4) * 5) * judge; } if (us > 0) { P.lid = tp > 19.7 && tp < 19.95 ? 1 : P.lid; P.nod = 0.12 * Math.sin(clamp((tp - 19.2) / 0.9) * 6.283) * -1; }
    }
    if (this.T - this.tap < 2) { const k = ease(0, 0.25, this.T - this.tap) * (1 - ease(1.5, 2, this.T - this.tap)); P.turn = mix(P.turn, 0.65, k); P.look = [mix(P.look[0], 0.2, k), 0]; P.lid = mix(P.lid, -0.1, k); }
    return P;
  }
  private fallen(): boolean { return this.P.hit && this.t > HIT + 3 && this.t < 72.1; }
  bodies(): Body[] {
    if (this.q) return this.q; const t = this.t, o: Body[] = []; this.b = null; if (this.act !== 'жизнь') return (this.q = o);
    if (t > 4.4 && t < 12.6) { const s = this.swim(t), g = 1.25 * ease(4.4, 5.3, t) * (1 - ease(11.9, 12.6, t)); if (g > 0.05) o.push({ ink: INK, prims: germ(s.c, s.a, g, t, s.spin) }); }
    if (t > 11.8 && t < 21) { const g = ease(11.8, 12.7, t), s = ease(14.2, 15.1, t) + ease(15.7, 16.6, t) + ease(17.2, 18.1, t); o.push({ ink: INK, prims: cells8([0, 0, 78], 34 * g, s, ease(18.8, 21, t), t, [Math.sin(t * 1.7) * 0.7, Math.cos(t * 1.1) * 0.5], (t > 13.4 && t < 13.6) || (t > 18.4 && t < 18.6) ? 1 : 0.08, [0, 0, 0]) }); }
    const P = this.pose(); if (P && P.z > -185) { this.b = beast(P); o.push({ ink: INK, prims: this.b.prims }); }
    const ex = CX0 + (this.P.X[this.i(this.P.E + 0.1)] - this.X) / 1.25; if (t > this.P.E - 8 && ex < 200) o.push({ ink: INK, prims: easel(ex, t - this.P.E) });
    return (this.q = o);
  }
  marks(): Record<string, V3> { this.bodies(); if (this.b) return { голова: this.b.head, рука0: this.b.hands[0], рука1: this.b.hands[1] }; const t = this.t; return { голова: this.act === 'жизнь' && t > 4.4 && t < 11.8 ? this.swim(t).c : [0, 0, 78] }; }
  feet(): V3[] { this.bodies(); const x = this.X / 1.25; return this.b && this.t > 52 && !this.fallen() ? this.b.feet.map((f): V3 => { const k = x / Math.cos(YAW); return [f[0] + k * Math.cos(YAW), f[1] + k * Math.sin(YAW), f[2] - 5]; }) : []; }
  // ——— фон ———
  private land(): number { return this.act === 'жизнь' ? ease(37.5, 41, this.t) : 0; }
  back(px: Px): void {
    const t = this.act === 'жизнь' ? this.t : 0, gl: Glow[] = [], E = this.P.E, dt = this.T - this.tap, ring = (at: number, x: number, y: number, v = 150, w = 26, k = 1, fire = false) => { const s = t - at; if (s > 0 && s < 3) gl.push({ x, y, r: s * v, w, k: k * (1 - s / 3), fire }); };
    if (t > 3 && t < 6) gl.push({ x: 150, y: 172, r: 0, w: 70 * ease(3, 4.6, t), k: ease(3, 4.2, t) * (1 - ease(5, 6, t)) });
    if (this.act === 'жизнь') { ring(5.1, 150, 172); ring(12.2, 160, 162); for (const [a] of this.P.keys) if (a > 21.005 || a === 26.5) ring(a + 1, 160, 170, 150, 24, 0.75); if (this.P.hit) { ring(HIT, 300, GROUND, 190, 80, 1.6, true); ring(HIT + 0.5, 300, GROUND, 170, 60, 1.2, true); } }
    if (dt < 2.4) gl.push({ x: 160, y: 160, r: dt * 170, w: 26, k: 1 - dt / 2.4 });
    const P = this.b, f = this.act === 'жизнь' ? who(t, this.P.keys).gear.find((g) => g[0] === 'факел')?.[1] ?? 0 : 0; if (P && f > 0.1) { const q = project(P.hands[0]); gl.push({ x: q[0], y: q[1] - 38, r: 0, w: 66 + Math.sin(this.T * 9) * 4, k: f * 0.9, fire: true }); }
    const bare = this.act !== 'жизнь' ? 1 : 1 - ease(5.5, 8, t); lacquer(px, bare, gl);
    if (this.act !== 'жизнь' || t < 12) return;
    const X = this.X, dim = 1; if (t < 24) this.plankton(px, t);
    if (this.P.hit ? t > HIT + 1.2 && t < 72 : false) { /* темнота: мир погас */ const k = 1 - ease(HIT + 1.2, HIT + 3, t) + ease(70, 72, t); strip(px, this.P.items, X, t, k); } else strip(px, this.P.items, X, t, dim * ease(20, 23, t));
    if (t > 20 && t < 44) { const y = t < 36 ? mix(-14, 20, ease(29, 33, t)) : mix(20, GROUND + 6, ease(36, 42.4, t)); water(px, y, X, t, 1); }
    if (t > 58.6 && t < HIT + (this.P.hit ? 0 : 4)) this.meteor(px, t);
    if (this.P.hit && t > HIT + 0.6 && t < 75) for (let i = 0; i < 90; i++) { const a = 1 - ease(71, 75, t), s = h1(i, 3); if (s > a) continue; const y = (h1(i, 1) * 300 + (t - HIT) * (16 + s * 22)) % 262, x = h1(i, 2) * W + Math.sin(t + i) * 5; dot(px, x, y, i % 3 ? GREY[0] : t < HIT + 3.4 ? ORANGE[2] : GREY[1]); }
    earth(px, this.P.fossils, X, this.land(), t); void E;
  }
  private plankton(px: Px, t: number): void { const a = ease(12, 14, t) * (1 - ease(21, 24, t)); for (let i = 0; i < 26; i++) { if (h1(i, 9) > a) continue; const x = (h1(i, 1) * 360 + t * (5 + h1(i, 3) * 9)) % 360 - 20, y = h1(i, 2) * 300 + 10 + Math.sin(t * 0.8 + i) * 7, c = [PINK, YEL, BLUE][i % 3][2], r = 2 + (i % 3); for (let k = 0; k < 12; k++) dot(px, x + Math.cos(k * 0.524) * r, y + Math.sin(k * 0.524) * r, c); } }
  private meteor(px: Px, t: number): void {
    const hit = this.P.hit, k = clamp((t - 58.6) / (HIT - 58.6)), e = k * k, a: [number, number] = [-20, 14], b: [number, number] = hit ? [330, 236] : [350, 74], q = hit ? e : clamp((t - 58.6) / 6.2), x = mix(a[0], b[0], q), y = hit ? mix(a[1], b[1], q) : 14 + 62 * Math.sin(q * 2.2), r = hit ? 3 + e * 21 : 5 + 9 * Math.sin(q * 3.1);
    const back = hit ? Math.atan2(a[1] - b[1], a[0] - b[0]) : Math.atan2(-62 * 2.2 * Math.cos(q * 2.2), -370), L = r * 8;
    for (let i = 0; i < 520; i++) { const s = h1(i, 5), f = Math.pow(h1(i, 7), 0.8), w = r * (1 - f) * (s * 2 - 1), n = Math.sin(t * 13 + i) * 1.5 * f, u = x + Math.cos(back) * f * L - Math.sin(back) * (w + n), v = y + Math.sin(back) * f * L + Math.cos(back) * (w + n), c = f < 0.22 ? YEL[3] : f < 0.42 ? YEL[2] : f < 0.68 ? ORANGE[2] : RED[1]; dot(px, u, v, c); dot(px, u + 1, v, c); dot(px, u, v + 1, c); }
    for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const d = hyp(i, j); if (d <= r) dot(px, x + i, y + j, d > r - 1.4 ? RED[1] : h1(Math.floor((i + 40) / 4) + Math.floor((j + 40) / 4) * 31, 6) > 0.7 ? RED[0] : i + j > 0 ? YEL[2] : ORANGE[1]); }
  }
  front(px: Px): void {
    if (this.act === 'глаза') return this.peep(px, this.t); const t = this.t, E = this.P.E;
    if (this.fallen()) earth(px, this.P.fossils, this.X, 1, t);
    const ys = this.P.hit ? YEARS : YEARS2; const a = ease(4.5, 5.6, t) * (1 - ease(E + 1, E + 2, t)); if (a > 0.5) { let k = 0; while (k < ys.length - 2 && ys[k + 1][0] < t) k++; const [t0, y0] = ys[k], [t1, y1] = ys[k + 1], f = clamp((t - t0) / (t1 - t0)), y = y0 < 0 && y1 < 0 ? -Math.exp(mix(Math.log(-y0), Math.log(-y1), f)) : mix(y0, y1, f), n = Math.max(1, Math.abs(Math.round(y))); digits(px, (y < 0 ? '−' : '') + String(n).replace(/\B(?=(\d{3})+$)/g, ' '), 160, 12, 3, CREAM[2], CREAM[0]); }
    const z = ease(E + 20.6, E + 23.6, t); if (z > 0) this.zoom(px, z);
  }
  /** Наезд: холст на мольберте вырастает во всю раму и снова становится той самой картиной. */
  private zoom(px: Px, z: number): void {
    const q = project(add([CX0, -26, CZ], FR.f, 2)), h = CH * q[3], s = Math.pow(160 / h, z), k = (Math.pow(160 / h, z) - 1) / (160 / h - 1), cx = mix(q[0], 160, k), cy = mix(q[1], 160, k), src = px.data.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + 0.5 - cx) / s, v = (y + 0.5 - cy) / s; if (Math.abs(u) <= h && Math.abs(v) <= h) { const c = home(((u + h) / (2 * h)) * W, ((v + h) / (2 * h)) * H); px.set(x, y, z > 0.25 + B4[(y & 3) * 4 + (x & 3)] * 0.6 ? c : BLACK); } else { const i = (clamp(Math.floor(q[1] + v), 0, H - 1) * W + clamp(Math.floor(q[0] + u), 0, W - 1)) * 4; px.set(x, y, [src[i], src[i + 1], src[i + 2]]); } }
  }
  /** Постучали: из черноты открываются глаза, находят тебя, щурятся и прячутся. */
  private peep(px: Px, t: number): void {
    const o = ease(0.8, 1.5, t) * (1 - ease(6, 6.5, t)), bl = (a: number) => 1 - (t > a && t < a + 0.22 ? Math.sin(((t - a) / 0.22) * Math.PI) : 0), sq = 1 - 0.55 * ease(4, 4.5, t) * (1 - ease(5.4, 5.8, t)), op = o * bl(2.2) * bl(3.6) * sq; if (op < 0.03) return;
    const lx = -11 * ease(1.6, 1.9, t) + 22 * ease(2.4, 2.8, t) - 11 * ease(3.3, 3.6, t), ly = 5 * ease(3.3, 3.6, t);
    for (const e of [-1, 1]) for (let y = -30; y <= 30; y++) for (let x = -34; x <= 34; x++) { const d = hyp(x / 33, y / (29 * op + 0.01)); if (d > 1) continue; const p = hyp(x - lx, y - ly), c = d > 0.93 && hyp(x / 31, y / (27 * op)) > 1 ? BLUE[1] : hyp(x - lx + 6, y - ly + 7) < 4 ? CREAM[4] : p < 14 ? INK : p < 17 ? ORANGE[1] : y < -29 * op + 9 ? CREAM[0] : CREAM[2]; dot(px, 160 + e * 48 + x, 150 + y, c); }
  }
}
void NO;
