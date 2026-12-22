// Одна история. Он ищет свой отбитый нос и двигается, только пока на него не смотрят. Время в секундах от подхода гостя.
import { add, at, basis, clamp, hyp, mix, mixV, norm, sub, type M3, type V3 } from '../engine/all';
import { B, back, faceAt, grab, paw, REST, still, TAIL0, TAIL1, w, type Pose } from './hero';
import { PK, SHARD, type Mood } from './props';
export interface Item { c: V3; m: M3; z: number; sq: number }
export interface Fx { k: 'пыль' | 'чпок' | 'песок' | 'вздох'; p: V3; t: number; d?: V3 }
/** who — поза гостя из VISIT, 255 — ушёл. */
export interface Scene { P: Pose; items: Item[]; band?: [V3, V3]; mirror?: { grip: V3; roll: number }; pot?: { c: V3; m: M3; d: Mood; y: number }; shards?: { p: V3; m: M3; d: Mood }[]; who: number; fx: Fx[]; dust: number }
export const LEN: Record<string, number> = { нос: 38.6, язык: 4.4 };
export const ss = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
/** Дорожка: [время, число]…, между ними плавно. */
const K = (t: number, ...k: [number, number][]): number => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], ss((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };
const V = (t: number, ...k: [number, V3][]): V3 => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mixV(k[i - 1][1], k[i][1], ss((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };
const step = (t: number, ...k: [number, number][]): number => { let v = k[0][1]; for (const [a, b] of k) if (t >= a) v = b; return v; };
const S = still(), R0 = REST[0], R1 = REST[1];
const on = (t: number, a: number, b: number) => t >= a && t < b;
const arc = (a: V3, b: V3, k: number, up: number): V3 => add(mixV(a, b, k), [0, 0, 1], 4 * up * k * (1 - k));
const blink = (P: Pose, t: number, ...at0: number[]) => { for (const b of at0) { const k = 1 - Math.min(1, Math.abs(t - b) / 0.12); if (k > 0) P.lid = [mix(P.lid[0], 1, k), mix(P.lid[1], 1, k)]; } };
const both = (x: number): [number, number] => [x, x];
const tipOf = (P: Pose, i: number): V3 => back(paw(P, i).tip);

// ——— места ———
/** Нос гостя в миг кражи: в осях статуи и в мире. */
export const NL: V3 = [152, -6, 19], N0 = w(NL);
/** Горшок: дома у бока статуи, и где разбивается — за спиной у гостя. */
export const HOME: V3 = [17, 47, 78 * PK], LAND: V3 = [160, 92, 78 * PK];
const PM = basis(2.1), HANDLE: V3 = [0, 50 * PK, 38 * PK];
// ——— хвост: лежит, подкрался к ручке, поднял, занёс, бросил ———
const hook: V3 = add(HOME, back(add(w([0, 0, 0]), at([0, 0, 0], PM, HANDLE))));
const T_REACH: V3[] = [[-84, 4, 14], [-102, 32, 24], [-74, 56, 50], [-32, 50, 62], hook], T_LIFT: V3[] = [[-84, 4, 14], [-104, 30, 22], [-88, 56, 48], [-54, 62, 76], [-24, 54, 92]], T_WIND: V3[] = [[-84, 4, 14], [-106, 12, 30], [-116, 16, 58], [-112, 14, 88], [-92, 8, 108]], T_THROW: V3[] = [[-84, 4, 14], [-102, 2, 44], [-98, -6, 78], [-76, -14, 106], [-46, -20, 116]], T_AFTER: V3[] = [[-84, 4, 14], [-104, 6, 34], [-114, 4, 62], [-108, 2, 90], [-90, -2, 106]];
const tails = (t: number, ...k: [number, V3[]][]): V3[] => { let i = 1; while (i < k.length - 1 && t > k[i][0]) i++; const u = ss((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[i][1].map((p, j) => mixV(k[i - 1][1][j], p, u)); };
/** Часы его жизни: пока он камень, они стоят, и он замирает ровно как был. */
const LIVE: [number, number][] = [[8.7, 11.5], [15, 24.4], [32.2, 37.6]];
const life = (t: number): number => LIVE.reduce((s, [a, b]) => s + Math.max(0, Math.min(t, b) - a), 0);
const scratch = (t: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [t + i * 0.16, i & 1 ? 17 : 7]);
/** Что делает гость. */
const GUEST: [number, number][] = [[0, 0], [1.4, 1], [3, 0], [4.4, 1], [8, 3], [8.55, 4], [11.5, 2], [11.65, 5], [13, 0], [13.5, 5], [14.7, 2], [14.85, 4], [16.35, 6], [17.35, 18], ...scratch(18.4, 6), [19.4, 18], ...scratch(20.9, 8), [22.2, 18], [23.1, 8], [24.35, 9], [24.55, 10], [25.9, 11], [27.1, 12], [27.35, 13], [27.55, 12], [27.95, 13], [28.15, 12], [28.55, 13], [28.8, 14], [29.65, 15], [30.4, 16], [31.6, 255]];
const POP = 17.35, TOSS = 20.3, CATCH = 20.75, OFF = 28.65, KNOCK = [27.35, 27.95, 28.55];

function story(t: number): Scene {
  const P = still(), fx: Fx[] = [], items: Item[] = [], l = life(t); let band: [V3, V3] | undefined;
  // кто ожил: кобра и хвост раньше всех, потом он сам
  P.cs = K(t, [2.4, 0], [3, 1], [37.4, 1], [38.2, 0]); P.ct = K(t, [3.4, 0], [4, 1], [10, 1], [10.6, 0]);
  P.c = K(t, [8.6, 0], [9.4, 1], [11.35, 1], [11.6, 0], [15, 0], [15.45, 1], [24.2, 1], [24.5, 0], [32.2, 0], [33, 1], [36.8, 1], [37.6, 0]);
  P.breath = l * 2.1; P.snake = K(t, [2.6, 0], [3.4, 1], [37, 1], [38, 0]) * Math.sin(t * 1.9) * 0.9;
  P.look = K(t, [2.7, 0], [3.3, -0.95], [31.8, -0.95], [32.6, 0], [34, 0], [34.4, 0.5], [36.6, 0.5], [37.3, 0]);
  // кобра на стрёме: стучит ему по лбу, когда гость вот-вот обернётся
  for (const a of [11, 23.7]) if (on(t, a, a + 0.56)) P.bite = Math.max(0, Math.sin(((t - a) / 0.28) * Math.PI)) ** 2 * 0.3;
  // хвост
  const wag = K(t, [8.8, 0], [9.9, 0.85], [23.5, 0.85], [24.4, 0]);
  if (t < 8.8) P.tail = tails(t, [3.6, TAIL0], [5.3, T_REACH], [5.6, T_REACH], [6.3, T_LIFT], [6.85, T_WIND], [7.02, T_THROW], [7.3, T_AFTER], [8.7, TAIL0]);
  else P.tail = TAIL0.map((p, i) => { const q = mixV(p, TAIL1[i], wag), g = (i / 4) ** 1.4 * Math.min(1, wag * 1.4); return [q[0] + Math.sin(l * 2.4 - i * 0.8) * 13 * g, q[1] + Math.cos(l * 1.8 - i * 0.7) * 5 * g, q[2] + Math.sin(l * 2.4 - i * 0.8 + 1) * 4 * g] as V3; });
  // тело и голова
  P.lean = K(t, [9.1, 0], [10.7, 15], [15.3, 15], [16.1, 21], [17.4, 17], [18.6, 3], [23.6, 3], [24.4, 0], [33.2, 0], [34, -3], [36.8, 0]);
  P.hy = K(t, [8.8, S.hy], [9.5, 0.58], [17.6, 0.55], [18.4, 0.9], [19.2, 0.9], [19.9, 0.5], [22.1, 0.5], [22.7, 0.92], [23.7, 0.92], [24.4, S.hy], [33, S.hy], [33.6, 0.95], [36.6, 0.95], [37.5, S.hy]);
  P.hp = K(t, [8.8, S.hp], [9.6, -0.1], [16, -0.16], [17.6, 0], [20, -0.02], [20.55, 0.14], [20.95, 0], [22.2, 0], [22.8, -0.2], [23.6, -0.2], [24.4, S.hp], [33, S.hp], [33.6, 0.1], [34.5, -0.26], [35.6, -0.22], [37.2, S.hp]);
  P.hr = K(t, [8.8, S.hr], [9.6, -0.1], [16, -0.12], [17.6, 0.06], [20.6, 0], [21.2, 0.13], [21.9, -0.1], [22.6, 0.02], [24.4, S.hr], [33, S.hr], [34.4, 0.08], [37.2, S.hr]);
  P.lid = both(K(t, [8.6, 0.36], [9, 0.05], [9.7, 0.34], [11.1, 0.34], [11.3, 0.02], [11.6, 0.36], [15, 0.36], [15.3, 0.1], [16, 0.34], [17.2, 0.3], [17.5, 0.1], [20.4, 0.05], [21, 0.1], [22.3, 0.2], [22.8, 0.55], [23.65, 0.55], [23.85, 0], [24.5, 0.36], [32.3, 0.36], [33, 0.3], [34.4, 0.66], [35.6, 0.6], [36.4, 0.36])); blink(P, t, 18.7, 21.8, 33.4);
  P.gaze = [K(t, [0.6, S.gaze[0]], [1.2, -0.9], [8.6, -0.9], [9.2, -0.95], [11.15, -0.95], [11.5, 0.85], [14.9, 0.85], [15.3, -0.95], [17.5, -0.9], [18.3, 0.1], [19.1, 0.1], [19.7, -0.9], [22.2, -0.9], [22.8, 0], [23.7, 0], [24.2, 0.85], [31.7, 0.85], [32.2, -0.95], [33, -0.95], [33.7, 0], [35.3, 0], [35.7, 0.5], [36.6, 0.5], [37.6, S.gaze[0]]), K(t, [8.6, S.gaze[1]], [9.2, -0.75], [11.15, -0.8], [11.5, 0.75], [14.9, 0.75], [15.3, -0.8], [17.5, -0.6], [18.3, 0], [20.4, -0.2], [20.7, -1.8], [21, -0.35], [22.2, -0.35], [22.8, -0.5], [23.7, -0.1], [24.2, 0.5], [31.7, 0.5], [32.2, -0.6], [33.7, 0], [34.6, -0.9], [35.4, -0.8], [36.6, -0.6], [37.6, S.gaze[1]])];
  P.brow = [K(t, [8.8, S.brow[0]], [9.4, 0.6], [10, -0.1], [11.1, -0.1], [11.3, 1], [11.6, 0.6], [15.2, 0.6], [16, -0.35], [17.3, -0.4], [17.7, 0.9], [21, 1], [22, 0.5], [22.8, 0.9], [23.7, 0.9], [24.5, S.brow[0]], [33, S.brow[0]], [34, 0.8], [36, 0.6], [37.4, S.brow[0]]), K(t, [8.8, S.brow[1]], [9.4, 0.9], [10, 0.6], [11.1, 0.6], [11.3, 1], [11.6, 0.85], [15.2, 0.85], [16, -0.35], [17.3, -0.4], [17.7, 0.9], [21, 1], [22, 0.1], [22.8, 0.9], [23.7, 0.9], [24.5, S.brow[1]], [33, S.brow[1]], [34, 0.8], [36, 0.6], [37.4, S.brow[1]])];
  P.smile = K(t, [8.8, S.smile], [9.6, 1], [11.1, 1], [11.4, 0.5], [15.2, 0.6], [16.2, 0.3], [17.3, 0.2], [17.7, 1], [21.5, 1], [22.3, 0.1], [22.8, -0.75], [23.7, -0.75], [24.4, S.smile], [33, S.smile], [34, -0.6], [35.8, -0.5], [37.2, S.smile]);
  P.open = K(t, [17.35, 0], [17.6, 0.55], [18.4, 0.15], [20.6, 0.1], [20.95, 0.6], [21.6, 0.35], [22.2, 0], [33.4, 0], [34, 0.45], [34.5, 0.2], [35.4, 0]); P.puff = K(t, [17.4, 0], [17.7, 0.6], [18.6, 0], [20.8, 0], [21.1, 0.7], [22, 0], [33.4, 0], [33.9, 0.9], [34.5, 0]);
  { const bow = K(t, [22.2, 0], [22.8, 0.75], [23.7, 0.75], [24.4, 0], [33.6, 0], [34.5, 1], [35.6, 0.9], [37.2, 0]); P.h = [11 * bow, 0, 8 * bow]; } // борода не упирается в грудь
  // ближняя лапа: крадётся, замирает на полпути, цепляет нос, тянет, подбрасывает, трогает
  const pull = K(t, [16.4, 0], [16.8, 0.35], [17.35, 1]), tip: V3 = [NL[0] - 30 * pull, NL[1] + 24 * pull, NL[2] + 11 * pull], G = (v: V3) => grab(v, 0, P.lean), LIFT: V3 = [80, 44, 58], WAIT: V3 = [80, 45, 34];
  P.paw[0] = t < 16.35 ? V(t, [9.4, R0], [10.1, [84, 30, 32]], [11.2, G([NL[0] - 27, NL[1] + 9, NL[2] + 19])], [15.4, G([NL[0] - 27, NL[1] + 9, NL[2] + 19])], [15.95, G([NL[0] - 12, NL[1] + 17, NL[2] + 6])], [16.35, G([NL[0] - 5, NL[1] + 12, NL[2] + 2])]) : t < POP ? G(add(tip, [-5, 12, 2])) : V(t, [POP, G([NL[0] - 35, NL[1] + 36, NL[2] + 13])], [17.75, [84, 44, 54]], [18.4, [78, 45, 44]], [TOSS - 0.25, [78, 45, 40]], [TOSS, LIFT], [21, WAIT], [21.55, [82, 36, 50]], [21.72, [80, 32, 60]], [22, [82, 38, 48]], [22.6, WAIT], [23.8, WAIT], [24.4, R0]);
  P.claw[0] = K(t, [15.4, 0], [15.8, 1], [17.5, 1], [18, 0.4], [TOSS, 0.4], [20.6, 0]);
  // дальняя лапа: зеркало из-за спины и обратно
  const BK: V3 = [10, -76, 26], HOLD: V3 = [97, -36, 44]; P.paw[1] = V(t, [17.9, R1], [18.4, [40, -60, 50]], [18.8, BK], [18.95, BK], [19.3, [54, -88, 54]], [19.6, [92, -84, 60]], [20.1, HOLD], [23.6, HOLD], [23.9, [54, -86, 54]], [24.12, BK], [24.18, BK], [24.36, [44, -58, 44]], [24.6, R1]); if (on(t, 20, 23.4)) P.paw[1] = add(P.paw[1], [0, 0, Math.sin((t - 20) * 1.85) * 1.2]);
  P.grip[1] = K(t, [18.75, 0], [18.95, 1], [24.12, 1], [24.3, 0]);
  const roll = K(t, [18.9, Math.PI], [19.85, 0.06], [23.6, 0.06], [24.1, Math.PI]), mirror = on(t, 18.85, 24.16) ? { grip: w(P.paw[1]), roll } : undefined;
  // нос гостя: на когтях → подброшен → на лице, мал → отвалился от стука → в руках у хозяина
  const claw = (): V3 => w(tipOf(P, 0)), face = faceAt(P), HAND = add(N0, [-13, -8, 0], 1);
  if (on(t, 16.35, POP)) { const p = add(claw(), [0.9, 0.5, -1], 5.5); items.push({ c: p, m: basis(1.4, 0.5), z: K(t, [16.35, 0.45], [17.3, 0.62]), sq: 0 }); band = [add(N0, [0.2, -1, 0], 3), p]; }
  if (on(t, POP, TOSS)) items.push({ c: add(claw(), [0, 0, 1], 5), m: basis(1.4, 0, Math.sin((t - POP) * 26) * Math.exp(-(t - POP) * 5) * 0.5), z: K(t, [POP, 0.7], [17.6, 0.95], [17.9, 0.8]), sq: Math.sin((t - POP) * 30) * Math.exp(-(t - POP) * 5) * 0.7 });
  if (on(t, TOSS, CATCH)) { const k = (t - TOSS) / (CATCH - TOSS); items.push({ c: arc(TOSSED, face, k, 15), m: basis(1.4 + k * 6.2), z: 0.8, sq: 0 }); }
  if (on(t, CATCH, OFF)) { P.nose = 'чужой'; const u = t - CATCH; P.squash = Math.cos(u * 22) * Math.exp(-u * 5) + (on(t, 21.6, 22.3) ? Math.sin(((t - 21.6) / 0.7) * Math.PI) * 1.1 : 0); for (const a of KNOCK) if (t >= a) P.wig += Math.sin((t - a) * 30) * Math.exp(-(t - a) * 6) * 1.2; }
  if (on(t, OFF, 29.65)) { const k = clamp((t - OFF) / 0.75); items.push({ c: arc(STONEFACE, HAND, k ** 1.25, 10), m: basis(1.3 + k * 1.05, k * -6.283), z: mix(0.8, 0.5, k), sq: k >= 1 ? 0.5 * Math.exp(-(t - OFF - 0.75) * 9) : 0 }); }
  // горшок
  const fly = clamp((t - 7.02) / 0.98), scared: Mood = { x: K(t, [4.2, 0], [4.6, -0.9]), y: K(t, [4.2, 0], [4.6, -0.2]), fear: K(t, [4.4, 0], [5.2, 0.5], [5.7, 1]), mad: 0 }, mad: Mood = { x: 0, y: 0.2, fear: 0, mad: 1 }; let c = w(HOME), m: M3 = PM, y = 1, show = true, d = scared, shards: Scene['shards'];
  if (on(t, 5.6, 7.02)) { const tp = w(P.tail[4]), sw = K(t, [5.6, 0], [6.3, -0.35], [6.85, 0.5], [7.02, -0.7]); m = basis(2.1, 0, sw); c = add(tp, sub(at([0, 0, 0], m, HANDLE), [0, 0, 0]), -1); }
  else if (on(t, 7.02, 8)) { m = basis(2.1, 0, -0.7 - fly * 5.4); c = [mix(FREE[0], LAND[0], fly), (1 - fly) ** 2 * FREE[1] + 2 * fly * (1 - fly) * -120 + fly * fly * LAND[1], FREE[2] + 319 * fly - (FREE[2] + 319 - LAND[2]) * fly * fly]; }
  const GO = 32.6; if (t >= 8 && t < GO + 1.5) { // черепки: разлетелись, лежат, один раз звякнули, потом по одному вскочили на место
    show = false; const A = basis(2.1); d = mad; shards = SHARD.map((s, i) => { const u = t - 8, g = GO + (i > 3 ? 0.65 : 0) + (i % 4) * 0.13, k = clamp((t - g) / 0.5), ang = s.a + 0.6 + i * 0.35, far = 9 + (i * 7) % 7 + (i > 3 ? 5 : 0), rest: V3 = [LAND[0] + Math.cos(ang) * far, LAND[1] + Math.sin(ang) * far * 0.8, 5.5], home = at(LAND, A, s.mid), q = clamp(u / 0.45), fl = arc(add(home, [0, 0, 1], -3), rest, q, 12 + (i % 3) * 6), hop = on(t, 14.2, 15) && i % 3 === 0 ? Math.abs(Math.sin((t - 14.2) * 11.8)) * 5 * (1 - (t - 14.2) / 0.8) : 0, turn = 1 - ss(k), roll = (q * (1.1 + (i % 3) * 0.5) * (i & 1 ? 1 : -1) + (hop ? Math.sin(t * 24) * 0.2 : 0)) * turn; return { p: k > 0 ? arc(rest, home, ss(k), 14) : add(fl, [0, 0, 1], hop), m: basis(2.1 + q * (i - 3.5) * 0.35 * turn, roll * 0.7, roll), d: t < 14.2 ? { ...scared, x: 0 } : mad }; });
    fx.push({ k: 'пыль', p: [LAND[0], LAND[1], 0], t: t - 8 });
  }
  if (t >= GO + 1.5) { // собрался, надулся и обиженно упрыгал на своё место
    const u = t - GO - 1.5, floor = (f: number, s: number): V3 => { const q = w([f, s, 0]); return [q[0], q[1], LAND[2]]; }, J: [number, V3, V3, number][] = [[0.7, LAND, floor(122, 88), 24], [1.3, floor(122, 88), floor(60, 92), 22], [1.95, floor(60, 92), w(HOME), 34]]; d = u < 2.4 ? mad : { x: 0, y: 0, fear: 0, mad: 1 - ss((u - 2.4) / 0.8) }; c = LAND;
    for (const [a, p, q, up] of J) if (u >= a) { const k = clamp((u - a) / 0.42); c = arc(p, q, k, up); y = k > 0 && k < 1 ? 1.08 : 1 - 0.22 * Math.exp(-(u - a - 0.42) * 9) * Math.cos((u - a - 0.42) * 20); }
    if (u < 0.4) { fx.push({ k: 'чпок', p: add(LAND, [0, 0, 24]), t: u }); y = 1 + 0.16 * Math.sin(u * 24) * Math.exp(-u * 6); }
  }
  // искры и пыль
  if (on(t, POP, POP + 0.4)) fx.push({ k: 'чпок', p: N0, t: t - POP }); if (on(t, CATCH, CATCH + 0.4)) fx.push({ k: 'чпок', p: face, t: t - CATCH }); if (on(t, 29.65, 30.05)) fx.push({ k: 'чпок', p: N0, t: t - 29.65 });
  for (const a of KNOCK) if (on(t, a, a + 0.4)) fx.push({ k: 'чпок', p: FIST, t: t - a }); if (on(t, 34, 35.6)) fx.push({ k: 'вздох', p: add(face, [0, 0, 1], -14), t: t - 34, d: basis(P.hy, -0.3, 0, B).f });
  return { P, items, band, mirror, pot: show ? { c, m, d, y } : undefined, shards, who: step(t, ...GUEST), fx, dust: t < 15 ? t - 8.7 : t < 32 ? t - 15.05 : t - 32.3 };
}
/** Горшок в миг броска. */
const FREE: V3 = (() => { const m = basis(2.1, 0, -0.7); return sub(w(T_THROW[4]), at([0, 0, 0], m, HANDLE)); })();
/** Где кулак гостя бьёт по постаменту. */
const FIST: V3 = w([117, -14, -8]);
const TOSSED: V3 = (() => { const P = still(); P.lean = 3; P.paw[0] = [80, 44, 58]; return add(w(tipOf(P, 0)), [0, 0, 5]); })();
const STONEFACE: V3 = faceAt(still());
void hyp; void norm;

function tease(t: number): Scene { // тронули статую: оживает одна голова, дразнится языком — и снова камень
  const P = still(); P.c = K(t, [0.1, 0], [0.5, 0.4], [3.3, 0.4], [3.8, 0]); P.breath = 0; P.hy = K(t, [0.2, S.hy], [0.7, 1.05], [3, 1.05], [3.6, S.hy]); P.hr = K(t, [0.2, S.hr], [0.8, 0], [1.4, 0.18], [2, -0.18], [2.6, 0.12], [3.6, S.hr]); P.hp = K(t, [0.2, S.hp], [0.8, 0.04], [3, 0], [3.6, S.hp]);
  P.lid = [K(t, [0.1, 0.36], [0.4, 0], [1.1, 0.05], [1.3, 0.98], [2.6, 0.98], [2.9, 0.2], [3.5, 0.36]), K(t, [0.1, 0.36], [0.4, 0], [3, 0.1], [3.5, 0.36])]; P.gaze = [K(t, [0.1, S.gaze[0]], [0.6, 0], [3, 0], [3.6, S.gaze[0]]), K(t, [0.1, S.gaze[1]], [0.6, 0], [3.6, S.gaze[1]])]; P.brow = [K(t, [0.1, S.brow[0]], [0.4, 1], [1.2, 0.2], [3.5, S.brow[0]]), K(t, [0.1, S.brow[1]], [0.4, 1], [3.5, S.brow[1]])];
  P.smile = K(t, [0.5, S.smile], [1, 1], [2.8, 1], [3.5, S.smile]); P.open = K(t, [0.9, 0], [1.2, 0.5], [2.6, 0.5], [2.9, 0]); P.tongue = K(t, [1.1, 0], [1.35, 1], [2.5, 1], [2.75, 0]) * (0.85 + 0.15 * Math.sin(t * 20)); P.puff = K(t, [1, 0], [1.3, 0.6], [2.7, 0]);
  return { ...idle(P), dust: t - 0.2 };
}
const idle = (P: Pose): Scene => ({ P, items: [], who: 255, fx: [], dust: 9, pot: { c: w(HOME), m: PM, d: { x: 0, y: 0, fear: 0, mad: 0 }, y: 1 } });
/** Каменный миг между историями: только зрачки гуляют по залу. */
export function stone(t: number, n: number): Scene { const P = still(), k = K(t, [0.6, 0], [0.9, 1], [n - 1, 1], [n - 0.7, 0]); P.gaze = [mix(P.gaze[0], 0.75, k), P.gaze[1]]; return idle(P); }
export const ACT: Record<string, (t: number) => Scene> = { нос: story, язык: tease };
