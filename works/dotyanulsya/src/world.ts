// Мир за спиной героя: одна эпоха осыпается в землю, другая вырастает из неё. Небо переливается отдельно.
import { clamp, H, mix, W, type Px } from '../engine/all';
import { evening, fall, FALL } from './dusk';
import { BURROW, earth, way } from './earth';
import { drive, mirror, RISE, shot, under, type Era, type Era2 } from './land';
import { CUT } from './look';
import { bay, cells, h2, MINT, n2 } from './paint';
import { dig } from './pit';
const N = W * H, U = (a: Uint8ClampedArray) => new Uint32Array(a.slice().buffer), rgb = (c: readonly number[]) => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;
export const ss = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
/** Порядок, в котором меняются точки неба: клочками, как облака. */
const ord = new Float32Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ord[y * W + x] = n2(x * 0.02, y * 0.045, 701) * 0.62 + n2(x * 0.06, y * 0.12, 702) * 0.22 + bay(x, y) * 0.16;
export type Scene = Era | 'dusk';
const M3 = [rgb(MINT[2]), rgb(MINT[1])];
const memo = new Map<string, Era2 & { den?: Uint32Array }>();
function look(px: Px, s: Scene): Era2 & { den?: Uint32Array } {
  if (s !== 'dusk') return shot(px, s); let q = memo.get(s); if (q) return q;
  const [a, b] = evening(px); px.data.set(a); earth(px, false); const all = U(px.data); px.data.set(a); earth(px, true); q = { all, sky: U(b), den: U(px.data), lays: [] }; { const p = new Uint32Array(N); for (let i = 0; i < N; i++) if (all[i] !== q.sky[i] && i < CUT * W) p[i] = all[i]; q.lays.push({ p, v: 1, tag: '', y0: 60, y1: CUT }); } memo.set(s, q); return q;
}
/** Что видно в картинке эпохи на строке h выше земли g, если она выросла на долю a: выше верха картинки стволы продолжаются и обломаны неровно. */
const grown = (obj: Uint32Array, x: number, g: number, h: number, a: number): number => { let y = Math.round(g - h / a); if (y < 0) { y = -y; if (y > 14 + brk[x] * 60 || y >= g) return 0; } return obj[y * W + x]; };
const brk = new Float32Array(W); for (let x = 0; x < W; x++) brk[x] = n2(x * 0.09, 5, 707) * 0.7 + n2(x * 0.4, 5, 708) * 0.3;
/** Край пещеры: насколько точка дальше от проёма. */
const mouthD = (x: number, y: number) => Math.hypot(x - 246, (y - 60) / 1.32) + (n2(x * 0.09, y * 0.09, 152) - 0.5) * 24;
const old = (s: Scene) => s === 'swamp' || s === 'coal' || s === 'perm' || s === 'dusk';
// какая часть норы на какой доле пути вырыта
const dug = new Float32Array(N).fill(2); { const P = Array.from({ length: 41 }, (_, i) => way(i / 40)); for (let y = CUT - 4; y < H; y++) for (let x = 150; x < W; x++) { let b = 1e9, u = 2; P.forEach(([X, Y], i) => { const d = (X - x) ** 2 + (Y - y) ** 2; if (d < b) { b = d; u = i / 40; } }); dug[y * W + x] = u; } }
/** Где в верхней половине кадра видно небо: звезда далеко, её закрывают стволы и скалы. */
export const CLEAR = new Uint8Array(W * 140);
/** Сколько проехал мир: a и b — прежняя и новая эпохи, d — толща под ногами. */
export interface Ride { a: number; b: number; d: number; skip: string[]; sway: number }
const STILL: Ride = { a: 0, b: 0, d: 0, skip: [], sway: 0 };
/** Земля с эпохой s; f — доля пути к следующей эпохе n. den — сколько норы вырыто, up — сколько слоёв ещё не легло. */
export function land(px: Px, s: Scene, n: Scene | null, f: number, den: number, up: number, R0: Ride = STILL): void {
  const qa = look(px, s), qb = n ? look(px, n) : null, A = drive(qa, s, R0.a, R0.skip, R0.sway), B = qb && n ? drive(qb, n, R0.b, R0.skip, R0.sway) : null, D = old(s) ? look(px, 'dusk').all : under(px, up), out = new Uint32Array(px.data.buffer), line = old(s) ? CUT - 4 : RISE - 1;
  if (!B || !qb || f <= 0) { out.set(A.all); for (let i = 0; i < CLEAR.length; i++) CLEAR[i] = A.obj[i] ? 0 : 1; } else {
    const g = old(s) ? 238 : 186, a = 1 - ss(0, 0.6, f), b = ss(0.32, 1, f), go = ss(0.05, 0.75, f) * 1.06, cx = 246 - R0.b, open = cx + 40;
    for (let y = 0; y < g; y++) { const h = g - y, r = y * W; for (let x = 0; x < W; x++) { const i = r + x; let c = ord[i] < go ? qb.sky[i] : qa.sky[i], o = 0; if (a > 0.02) o = grown(A.obj, x, g, h, a); if (b > 0.02 && n !== 'cave') o = grown(B.obj, x, g, h, b) || o; let free = o ? 0 : 1; if (o) c = o; if (n === 'cave') { const d = mouthD(x - cx + 246, y), R = mix(open, 44, ss(0, 1, f)); if (d > R || f > 0.97) { c = f <= 0.97 && d < R + 2 ? M3[0] : f <= 0.97 && d < R + 6 ? M3[1] : B.all[i]; free = B.obj[i] ? 0 : 1; } } out[i] = c; if (i < CLEAR.length) CLEAR[i] = free; } }
    for (let i = g * W; i < N; i++) { const x = i % W, k = ord[i] * 0.4 + (1 - Math.abs(x - 144) / 170) * 0.5; out[i] = 1 - k < f * 1.25 - 0.1 ? B.all[i] : A.all[i]; }
  }
  const O = old(s) ? qa.all : null; void O; for (let x = 0; x < W; x++) { const m = mirror(x, R0.d); for (let y = line; y < H; y++) { const j = y * W + m, c = D[j]; if (old(s) && y < CUT + 2 && !isLow(px, j)) continue; out[y * W + x] = c; } }
  const d = s === 'dusk' && f <= 0 ? look(px, s).den : null; if (d && den > 0) for (let i = (CUT - 4) * W; i < N; i++) if (dug[i] <= den) out[i] = d[i];
}
let low: Uint8Array | null = null;
/** Принадлежит ли точка у самого среза толще земли, а не траве над ней. */
function isLow(px: Px, j: number): boolean { if (!low) { const was = U(px.data); low = new Uint8Array(N); new Uint32Array(px.data.buffer).fill(0xfffe00ff); earth(px, false); const c = new Uint32Array(px.data.buffer); for (let i = 0; i < N; i++) low[i] = c[i] === 0xfffe00ff ? 0 : 1; c.set(was); } return low[j] === 1; }
let blaze: Uint32Array | null = null;
/** Звезда подлетает: зарево расходится от неё. */
export function coming(px: Px, f: number): void {
  if (!blaze) { fall(px, 0); earth(px); blaze = U(px.data); } const out = new Uint32Array(px.data.buffer), A = look(px, 'dusk'); if (f >= 1) { out.set(blaze); return; } const R = ss(0, 1, f) * 330, a = A.den!;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, r = Math.hypot(x - FALL[0], y - FALL[1]) + (ord[i] - 0.5) * 60; out[i] = r < R ? blaze[i] : a[i]; }
}
/** После вспышки: пепел садится, старая земля уходит вниз на sink. trail — ход, который роет зверёк, в точках экрана. */
export function bury(px: Px, f: number, sink: number, up: number, trail: [number, number, number][]): number {
  const E = shot(px, 'ash'), G = look(px, 'dusk').den!, D = under(px, up), out = new Uint32Array(px.data.buffer), top = Math.round(CUT + (RISE - CUT) * f), dy = top - RISE;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (y < top - 1) { const q = (y - dy) * W + x; out[i] = q >= 0 && E.all[q] !== E.sky[q] ? E.all[q] : E.sky[i]; } else { const o = y - sink; out[i] = o >= CUT + 1 ? G[o * W + x] : D[(y - dy) * W + x]; } }
  const dark = rgb([18, 8, 36]), dim = rgb([28, 12, 48]), rim = rgb([108, 92, 136]); for (const [X, Y, r] of trail) for (let b = -r - 1; b <= r + 1; b++) for (let a = -r - 1; a <= r + 1; a++) { const d = Math.hypot(a, b), x = Math.round(X + a), y = Math.round(Y + b); if (d > r + 1 || x < 0 || x >= W || y < top || y >= H) continue; const i = y * W + x; if (d > r) { if (out[i] !== dark && out[i] !== dim) out[i] = rim; } else out[i] = bay(x, y) > 0.8 ? dim : dark; }
  return top;
}
/** Вода уходит: над линией lv уже болото, под ней ещё море. */
export function drain(px: Px, lv: number, f: number): void {
  const now = U(px.data), B = look(px, 'swamp'), V = drive(B, 'swamp', 0), out = new Uint32Array(px.data.buffer), b = ss(0.25, 1, f), go = ss(0, 0.8, f) * 1.06, g = 238;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let c = now[i]; const l = lv + Math.sin(x * 0.07) * 1.5; if (y < l) { if (y >= g) c = B.all[i]; else { if (y > 96 || ord[i] < go + (y / 96) * 0.9 * ss(0, 0.1, f)) c = B.sky[i]; if (b > 0.02) c = grown(V.obj, x, g, g - y, b) || c; } } out[i] = c; }
}
/** Заранее нарисовать все миры, чтобы в кадре только складывать. */
export function warm(px: Px): void { const was = U(px.data); (['swamp', 'coal', 'perm', 'dusk', 'ash', 'jungle', 'grove', 'savanna', 'night', 'cave'] as Scene[]).forEach((s) => look(px, s)); under(px, 0); if (!blaze) { fall(px, 0); earth(px); blaze = U(px.data); } new Uint32Array(px.data.buffer).set(was); }
const digs: Record<string, Uint32Array> = {};
function pits(px: Px, LX: number, LY: number): { shut: Uint32Array; open: Uint32Array; glow: Uint32Array; low: Uint32Array } {
  if (!digs.low) { earth(px, true); digs.low = U(px.data); for (const [k, h, g] of [['shut', false, false], ['open', true, false], ['glow', true, true]] as const) { dig(px, LX, LY, h, g); const q = U(px.data); q.set(digs.low.subarray((336 - 67) * W, (H - 67) * W), 336 * W); digs[k] = q; } }
  return digs as never;
}
/** Раскоп. down — насколько камера ещё не опустилась (122 — земля на прежнем месте), more — насколько ушла глубже, hole — вырытая доля, glow — радиус света фонаря у точки LX, LY. from и f — мир, который он сменяет. */
export function trench(px: Px, down: number, more: number, hole: number, glow: number, LX: number, LY: number, from: Scene | null, f: number): void {
  const Q = pits(px, LX, LY), out = new Uint32Array(px.data.buffer), A = from ? look(px, from) : null, D = A ? under(px, 0) : null, g = 188, a = 1 - ss(0, 0.6, f), b = ss(0.3, 1, f), go = ss(0.05, 0.7, f) * 1.06, top = 66 + down;
  void a; void top; const at = (x: number, y: number): number => { if (y < 40) { const g = 1.6 - Math.hypot(x - 232, (y + 64) * 1.05) / 26 + bay(x, y + 122) * 0.9; if (g > 1.15) return rgb(MINT[g > 2.3 ? 2 : g > 1.75 ? 1 : 0]); } if (y < 0) return h2(x, y, 711) > 0.997 ? rgb([200, 120, 176]) : Q.shut[x & 3]; if (y >= H) return Q.low[Math.min(H - 1, y - 67) * W + x]; const i = y * W + x; if (Q.open[i] === Q.shut[i] && Q.glow[i] === Q.open[i]) return Q.shut[i]; const k = 74 + hole * 200 + (n2(x * 0.09, 3, 712) - 0.5) * 34; if (y > k) return Q.shut[i]; return glow > 0 && Math.hypot(x - LX, y - LY) + (bay(x, y) - 0.5) * 14 < glow ? Q.glow[i] : Q.open[i]; };
  const dy = Math.round(more - down); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let c = at(x, y + dy);
    if (A && f < 1) { if (y >= RISE - 1) { const k = ord[i] * 0.4 + (1 - Math.abs(x - 144) / 170) * 0.5; if (1 - k >= f * 1.25 - 0.1) c = D![i]; } else { const d = mouthD(x, y), R = 44 + 300 * f * f * (3 - 2 * f), h = g - y; if (d > R) c = d < R + 2 ? M3[0] : d < R + 6 ? M3[1] : A.all[i]; else if (h > 0) { const s = b > 0.02 ? Math.round(g - h / b) + dy : -999, low = at(x, y + dy), sky = ord[i] < go ? low : A.sky[i]; c = b >= 0.999 ? low : s > 24 ? at(x, s) : y + dy > 24 && go > 0.2 ? (ord[i] < go ? at((x + y * 37) % W, 20 + (y & 3)) : A.sky[i]) : sky; } } }
    out[i] = c; }
}
/** Открыть круг: снаружи прежний кадр, внутри новый, по краю мятное кольцо. */
export function iris(px: Px, was: Uint32Array, x0: number, y0: number, R: number): void { const out = new Uint32Array(px.data.buffer), M = [rgb(MINT[4]), rgb(MINT[2]), rgb(MINT[1])]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const r = Math.hypot(x - x0, (y - y0) * 1.0) + Math.sin(Math.atan2(y - y0, x - x0) * 9 + R * 0.05) * 2; if (r > R) out[y * W + x] = r < R + 1.6 ? M[0] : r < R + 3.4 ? M[1] : r < R + 5 ? M[2] : was[y * W + x]; } }
void cells; void BURROW;
