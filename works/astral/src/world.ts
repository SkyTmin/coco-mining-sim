// Место: ночь цвета лазурита, золотая луна садится в стоячую воду, вокруг каменный круг. Круг фона — 4 секунды.
import { basis, clamp, draw, H, hex, hyp, len, mix, outlines, project, Px, shape, sub, CAM, W, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { LOOK } from './look';

export const ROUND = 4;
const TAU = Math.PI * 2;
export const HOR = Math.round(LOOK.cy - LOOK.zoom * Math.tan(LOOK.tilt)); // строка горизонта
export const MOON = { x: 128, y: 98, r: 61 };
const SKY: RGB[] = ['#070a30', '#0b1149', '#101b6b', '#172a92', '#2140bd', '#2f5fe0', '#4f8cf2'].map(hex);
const SEA: RGB[] = ['#060a2e', '#0a1147', '#0f1c6c', '#173193', '#2450c4', '#4a86ec'].map(hex);
const MG: RGB[] = ['#c4661a', '#e88b1c', '#ffb52e', '#ffd55c', '#fff0ae'].map(hex);
const GOLD: RGB[] = ['#6d4a3a', '#c98a2a', '#ffc94a', '#fff2b8'].map(hex);
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ramp = (R: RGB[], v: number, x: number, y: number): RGB => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * 0.8), 0, R.length - 1)];

// ——— созвездия: кошачьи дела, начертанные золотом ———
type Con = { p: [number, number][]; l: [number, number][] };
const CON: Con[] = [
  { p: [[12, 28], [27, 18], [42, 27], [27, 38], [54, 17], [55, 37], [20, 27]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 2]] }, // рыба
  { p: [[212, 44], [220, 35], [232, 35], [240, 45], [233, 54], [218, 54], [206, 26], [218, 18], [233, 18], [246, 27]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 6], [7, 7], [8, 8], [9, 9]] }, // лапа
  { p: [[14, 92], [22, 80], [34, 86], [30, 100], [18, 104], [38, 114], [28, 126]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [5, 6]] }, // клубок
];
const line = (px: Px, a: [number, number], b: [number, number], c: RGB, gap = 0) => { const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))); for (let i = 0; i <= n; i++) if (!gap || i % gap < gap - 2) px.set(Math.round(mix(a[0], b[0], i / (n || 1))), Math.round(mix(a[1], b[1], i / (n || 1))), c); };

// ——— камни ———
const ROCK: Ramp = ['#0d1040', '#1c2468', '#38489c', '#8a92d6'].map(hex);
const MOSS: Ramp = ['#0b1f4a', '#0f4a78', '#1487a0', '#4fd0c8'].map(hex);
export interface Stone { c: V3; m: M3; w: number; d: number; h: number; gl: number; seed: number; up: number }
const stoneFn = (s: Stone) => (f: number, a: number, u: number): number => {
  const k = clamp((u + s.h) / (2 * s.h)), w = s.w * (1 - k * 0.3) + Math.sin(u * 0.16 + s.seed) * 1.3, d = s.d * (1 - k * 0.25) + Math.sin(u * 0.12 + s.seed * 2) * 0.8, e = 4;
  const x = Math.abs(a) - w + e, y = Math.abs(f) - d + e, z = Math.abs(u + a * 0.16 * k) - s.h + e;
  return (Math.min(Math.max(x, y, z), 0) + hyp(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) - e) * 0.86;
};
/** Знак на камне: зажигается, когда провидец его поднимает. */
const glyph = (s: Stone): Dec => (q) => {
  if (q[0] < 0) return null;
  const y = q[1] / s.w, z = (q[2] - s.h * 0.25) / s.w, r = hyp(y, z), k = s.seed % 3;
  const on = k === 0 ? Math.abs(r - 0.42) < 0.07 || r < 0.12 : k === 1 ? Math.abs(hyp(y, z * 1.6) - 0.5) < 0.07 || (Math.abs(y) < 0.07 && Math.abs(z) < 0.3) : (Math.abs(r - 0.45) < 0.07 && y > -0.25) || (Math.abs(z + 0.62) < 0.05 && Math.abs(y) < 0.3);
  if (on) return s.gl > 0.5 ? GOLD[3] : s.gl > 0.15 ? GOLD[2] : GOLD[1];
  // две-три трещины и мох у воды
  const z0 = q[2] / s.h; for (let i = 0; i < 3; i++) { const a = h2(s.seed, i) * 1.6 - 0.9, d = (h2(s.seed, i + 9) - 0.5) * 1.6, x = q[1] / s.w; if (Math.abs(z0 - a - d * x - Math.sin(x * 5 + i) * 0.06) < 0.02 && (i & 1 ? x > -0.2 : x < 0.35)) return ROCK[0]; }
  return z0 < -0.42 + Math.sin(q[1] * 0.7 + s.seed) * 0.07 ? MOSS : null;
};
export const HOMES: [number, number, number, number, number, number][] = [ // x, y, ширина, толщина, полвысоты, поворот
  [-64, -34, 12, 8, 31, 1.35], [-96, -150, 13, 9, 40, 1.5], [104, -190, 13, 9, 43, 1.75], [68, -46, 13, 8, 27, 1.85], [-34, -270, 11, 8, 28, 1.6], [44, -300, 12, 8, 30, 1.5],
];
export const makeStones = (): Stone[] => HOMES.map(([x, y, w, d, h, a], i) => ({ c: [x, y, h - 7], m: basis(a, (i % 2 ? -1 : 1) * 0.04, (i % 3 - 1) * 0.06), w, d, h, gl: 0, seed: i, up: 0 }));
export const stonePrims = (s: Stone): Prim[] => [{ ...shape(s.c, s.m, s.h + 6, stoneFn(s), ROCK, glyph(s)), g: 'менгир' + s.seed }];
export const STONE_INK: RGB = hex('#060828');

/** Перевернуть формы в воду. */
const zz = (v: V3): V3 => [v[0], v[1], -v[2]];
export const mirror = (ps: Prim[]): Prim[] => ps.map((p) => ({ ...p, c: zz(p.c), m: p.m && { f: zz(p.m.f), s: zz(p.m.s), u: zz(p.m.u) }, r: p.t === 1 ? zz(p.r!) : p.r, b: p.b && zz(p.b) }));

interface Spr { i: Uint32Array; c: Uint32Array; z: Float32Array }
const grab = (px: Px, all = false): Spr => { const id: number[] = [], d = new Uint32Array(px.data.buffer), c: number[] = [], z: number[] = []; for (let i = 0; i < W * H; i++) if (px.data[i * 4 + 3] && (all || px.z[i] < 1e8 || px.data[i * 4 + 3])) { id.push(i); c.push(d[i]); z.push(px.z[i]); } return { i: new Uint32Array(id), c: new Uint32Array(c), z: new Float32Array(z) }; };

/** Наклон отражения по строкам: вода почти стоит. t — секунда круга. */
export const wave = (y: number, t: number): number => { const k = clamp((y - HOR) / 60, 0.15, 1.6); return Math.round((Math.sin(y * 0.55 - (t / ROUND) * TAU * 2) + Math.sin(y * 0.23 + (t / ROUND) * TAU + 1)) * 0.95 * k); };
/** Где строка блестит и отражение прерывается. */
export const glint = (x: number, y: number, t: number): boolean => Math.sin(y * 1.9 + Math.sin(x * 0.05 + y) * 1.4 - (t / ROUND) * TAU) > 0.965;
export const tint = (r: number, g: number, b: number): RGB => [r * 0.42 + 8, g * 0.46 + 14, b * 0.62 + 52];

export class Place {
  private con: { i: Uint32Array; under: Uint32Array; over: Uint32Array }[] = []; private sky = new Px(); private loop: (Uint32Array | undefined)[] = []; private st: { s: Spr; r: Spr }[] = [];
  constructor() {
    this.paintSky();
    for (const s of makeStones()) {
      const a = new Px(), b = new Px(); a.z.fill(1e9); b.z.fill(1e9); draw(a, stonePrims(s), 1, STONE_INK, null); outlines(a); draw(b, mirror(stonePrims(s)), 1, STONE_INK, null, null, 0, true);
      for (let i = 0; i < W * H; i++) { if (a.data[i * 4 + 3] && Math.floor(i / W) > project([s.c[0], s.c[1], 0])[1] + 1) a.data[i * 4 + 3] = 0; const q = Math.floor(i / W); if (b.data[i * 4 + 3] && q <= project([s.c[0], s.c[1], 0])[1]) b.data[i * 4 + 3] = 0; }
      this.st.push({ s: grab(a), r: grab(b) });
    }
  }
  private paintSky(): void {
    const px = this.sky, M = MOON;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = hyp(x - M.x, y - M.y), v = 0.2 + (y / HOR) ** 1.5 * 4.6 + Math.max(0, 1 - (d - M.r) / 80) * 1.3 + Math.sin(x * 0.02 + 1) * 0.25;
      px.set(x, y, ramp(SKY, v, x, y));
      // кольца-гравюра вокруг луны
      if (y < HOR) for (const [r, g] of [[M.r + 9, 0], [M.r + 22, 5], [M.r + 25, 0]]) if (Math.abs(d - r) < 0.5 && (!g || (Math.floor((Math.atan2(y - M.y, x - M.x) + 4) * 40) % g) < 2)) px.set(x, y, GOLD[r > M.r + 23 ? 0 : 1]);
      const a = Math.atan2(y - M.y, x - M.x), k = Math.abs(((a / TAU) * 36 + 72.5) % 1 - 0.5); if (y < HOR && d > M.r + 28 && d < M.r + 33 + (Math.round((a / TAU) * 36) % 3 === 0 ? 5 : 0) && k * d * 0.17 < 0.5) px.set(x, y, GOLD[0]);
    }
    for (const c of CON) { const was = new Uint32Array(px.data.buffer.slice(0)); for (const [a, b] of c.l) if (a !== b) line(px, c.p[a], c.p[b], GOLD[0]); for (const [x, y] of c.p) { px.set(x, y, GOLD[3]); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set(x + i, y + j, GOLD[2]); } const now = new Uint32Array(px.data.buffer), id: number[] = []; for (let i = 0; i < W * H; i++) if (now[i] !== was[i]) id.push(i); this.con.push({ i: new Uint32Array(id), under: new Uint32Array(id.map((i) => was[i])), over: new Uint32Array(id.map((i) => now[i])) }); }
    // низкие облака: синие пласты с золотой кромкой
    for (const [cx, cy, w, n] of [[30, HOR - 9, 44, 0], [226, HOR - 13, 40, 3], [196, HOR - 4, 34, 7], [70, HOR - 3, 30, 5]]) for (let x = cx - w; x <= cx + w; x++) {
      const k = 1 - ((x - cx) / w) ** 2, top = cy - Math.max(0, k * 7 + Math.sin(x * 0.21 + n) * 2.6 + Math.sin(x * 0.47 + n) * 1.2) * k, bot = cy + k * 2;
      for (let y = Math.ceil(top); y <= bot && y < HOR; y++) px.set(x, y, y - top < 1 ? GOLD[2] : y - top < 2.2 ? SKY[5] : SKY[4]);
    }
  }
  /** Луна как луна: золотой диск с морями. */
  static moon(px: Px): void {
    const M = MOON;
    for (let y = -M.r; y <= M.r; y++) for (let x = -M.r; x <= M.r; x++) {
      const r = hyp(x, y); if (r > M.r || M.y + y >= HOR) continue;
      let v = 2.9 - (x * 0.5 + y * 0.75) / M.r * 1.5; for (const [cx, cy, cr] of CR) { const q = hyp(x - cx, y - cy); if (q < cr) v -= 0.95; else if (q < cr + 1.4 && x - cx + y - cy > 0) v += 0.7; }
      px.set(M.x + x, M.y + y, r > M.r - 1.2 ? MG[4] : ramp(MG, v, M.x + x, M.y + y));
    }
  }
  /** Небо и вода без камней, секунда круга t. */
  private base(px: Px, t: number): void {
    const f = Math.round((((t % ROUND) + ROUND) % ROUND) * 24) % (ROUND * 24), to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H); let b = this.loop[f];
    if (!b) {
      const q = new Px(), T = (f / 24 / ROUND) * TAU; q.data.set(this.sky.data); Place.moon(q);
      for (let i = 0; i < 230; i++) { const x = Math.floor(h2(i, 1) * W), y = Math.floor(h2(i, 2) ** 1.3 * (HOR - 6)); if (hyp(x - MOON.x, y - MOON.y) < MOON.r + 3) continue; const k = h2(i, 3), s = Math.sin(T * (1 + (i % 2)) + k * 50); if (s < -0.75) continue; q.set(x, y, k > 0.8 ? GOLD[3] : k > 0.45 ? SKY[6] : SKY[5]); if (k > 0.94 && s > 0.2) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.set(x + a, y + c, GOLD[1]); }
      for (let y = HOR; y < H; y++) {
        const dy = y - HOR, k = 74 / (dy + 0.6), far = clamp(1 - dy / 46);
        for (let x = 0; x < W; x++) {
          const mx = Math.abs(x - MOON.x), v = 1.1 + far * 3 + Math.max(0, 1 - mx / 90) * 0.7 - dy * 0.006;
          let c = ramp(SEA, v, x, y);
          // рябь — длинные штрихи, в перспективе
          const s = Math.sin(k * 26 + Math.sin(x * 0.045 + Math.floor(k * 4) * 2.1) * 0.55 - T); if (s > 0.94) c = SEA[clamp(Math.floor(v) + 1, 0, 5)];
          // лунная дорога: чешуя золота
          const w = 34 + dy * 0.16 + Math.sin(dy * 0.9 + T) * 7, u = mx / w; if (u < 1) { const g = Math.sin(dy * (0.95 - dy * 0.0013) + Math.sin(x * 0.11 + dy * 0.7) * 1.1 - T * 2) + (1 - u) * 0.9 - 0.75 - dy * 0.002; if (g > 0.22) c = MG[g > 0.75 ? 3 : g > 0.45 ? 2 : 1]; }
          if (dy === 0) c = mx < 58 ? MG[4] : SKY[6];
          q.set(x, y, c);
        }
      }
      b = this.loop[f] = new Uint32Array(q.data.buffer.slice(0));
    }
    to.set(b);
  }
  /** Фон целиком. off — номера камней, которых нет на месте; moon — луна, если она сейчас глаз. */
  paint(px: Px, t: number, off: (i: number) => boolean, eye?: (px: Px) => void, con: number[] = []): void {
    this.base(px, t);
    // созвездие ушло с неба (1) или возвращается звезда за звездой
    { const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H); con.forEach((k, n) => { if (k <= 0) return; const c = this.con[n]; for (let j = 0; j < c.i.length; j++) if (h2(j >> 2, n + 5) < k) d[c.i[j]] = c.under[j]; }); }
    eye?.(px);
    const to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), D = px.data;
    for (let n = 0; n < this.st.length; n++) { if (off(n)) continue; const r = this.st[n].r; for (let j = 0; j < r.i.length; j++) { const i = r.i[j], y = (i / W) | 0, x = (i % W) + wave(y, t); if (x < 0 || x >= W || glint(x, y, t)) continue; const c = r.c[j], q = (y * W + x) * 4, v = tint(c & 255, (c >> 8) & 255, (c >> 16) & 255); D[q] = v[0]; D[q + 1] = v[1]; D[q + 2] = v[2]; } }
    for (const n of [5, 4, 2, 1, 3, 0]) { if (off(n)) continue; const s = this.st[n].s; for (let j = 0; j < s.i.length; j++) { to[s.i[j]] = s.c[j]; px.z[s.i[j]] = s.z[j]; }
      const b = project([HOMES[n][0], HOMES[n][1], 0]), w = HOMES[n][2] * b[3] * 1.15; for (let a = -w; a <= w; a++) { const y = Math.round(b[1] + Math.sqrt(Math.max(0, 1 - (a / w) ** 2)) * 1.6); px.set(Math.round(b[0] + a), y, SEA[5]); } }
  }
}
const CR = [[-22, -14, 13], [8, -26, 8], [20, 8, 15], [-12, 20, 9], [34, -16, 6], [-36, 10, 6], [2, 2, 5], [-4, -44, 6], [40, 26, 5], [-30, 32, 6]];
void len; void sub; void CAM;

const LID: RGB[] = ['#0d1050', '#1a1c78', '#3a2a9c', '#6a3cb8'].map(hex), PUP: RGB = hex('#140a3a');
/** Луна открывается глазом: lid 1 — веко закрыто, pup — ширина зрачка-щели, lx, ly — куда смотрит. */
export function moonEye(px: Px, lid: number, pup: number, lx: number, ly: number): void {
  const M = MOON; if (lid < 0.01 && pup < 0.01) return;
  for (let y = -M.r; y <= M.r; y++) for (let x = -M.r; x <= M.r; x++) {
    const Y = M.y + y, X = M.x + x; if (hyp(x, y) > M.r || Y >= HOR) continue;
    const s = Math.sqrt(M.r * M.r - x * x), c = 12 - (x * x) / 260, top = mix(-s, c, lid), bot = mix(s, c, lid);
    if (y < top || y > bot) { const d = y < top ? top - y : y - bot; px.set(X, Y, d < 2 ? GOLD[2] : d < 3.2 ? PUP : ramp(LID, 2.6 - d * 0.05 + (y < top ? 0.4 : -0.8), X, Y)); continue; }
    if (pup > 0.01) {
      const u = x - lx * 15, v = y - ly * 12, k = hyp(u, v) / 44, e = hyp(u / Math.max(0.6, pup * 17), v / 45);
      if (e < 1) px.set(X, Y, PUP); else if (e < 1 + 0.16 / pup * 0.6) px.set(X, Y, MG[0]);
      else if (k < 1) { const a = Math.atan2(v, u); px.set(X, Y, ramp(MG, 1.1 + k * 1.6 + (Math.sin(a * 23) > 0.35 ? 0.8 : 0), X, Y)); } else if (k < 1.05) px.set(X, Y, MG[0]);
      if (hyp(u + 17, v + 21) < 6.5) px.set(X, Y, GOLD[3]);
    }
  }
  if (lid > 0.9) for (let i = -4; i <= 4; i++) { const x = i * 11, y = 12 - (x * x) / 260; for (let j = 0; j < 9 - Math.abs(i); j++) px.set(M.x + x + Math.round(j * i * 0.12), Math.round(M.y + y + j), GOLD[2]); }
}
