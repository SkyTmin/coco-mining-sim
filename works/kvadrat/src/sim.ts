// Жизнь «Чёрного квадрата» таймлапсом: назад к чистому холсту 1913 года, капля краски, две цветные картины, чёрная кисть, сто лет трещин, просвечивание 2015 года — и снова просто чёрный квадрат.
import { add, basis, clamp, cone, ell, hex, hyp, mix, part, rng, W, type Px, type Prim, type RGB, type Ramp, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { B4, BLUE, cells, COAL, digit, h1, h2, INK, LINEN, n1, NIGHT, RED, STEEL, WET, WOOD, YEL, GREEN, PINK, ORANGE, TEAL, VIO } from './paint';
import { CAST, depth, eye, HERO, mk, reach, type Fig } from './shapes';
const N = W * W, ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); }, DT = 1 / 24;
// ——— время ———
export const AT: [number, string][] = [[0, 'на стене'], [3, 'назад'], [12, 'чистый холст'], [14.2, 'капля'], [21, 'первая картина'], [29, 'вторая картина'], [37, 'чёрная кисть'], [57, 'под краской'], [62, 'сто лет'], [92, 'просвечивание'], [103, 'сегодня']];
const END = 109, B0 = 38.6, ROWS = 7, RH = W / ROWS, HOLD = [53.2, 55.2];
const YEAR: [number, number][] = [[3, 2026], [10.6, 1913], [21, 1913], [37, 1915], [60, 1915], [90, 2015], [102, 2015], [104.5, 2026], [109, 2026]];
/** Путь кисти: 0…ROWS рядов. В последнем ряду она на миг упирается в красный квадрат. */
const STROKE: [number, number][] = [[B0, 0], [B0 + 2.3, 1], [B0 + 4.5, 2], [B0 + 6.7, 3], [B0 + 8.8, 4], [B0 + 10.9, 5], [B0 + 12.9, 6], [HOLD[0], 6.55], [HOLD[1], 6.59], [56.3, 7]];
const line = (k: [number, number][], t: number) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
const spot = (p: number): [number, number] => { p = clamp(p, 0, ROWS - 1e-4); const r = Math.floor(p), f = p - r, e = clamp(f / 0.86), x = -14 + 348 * (e * e * (3 - 2 * e) * 0.35 + e * 0.65); return [r % 2 ? W - x : x, (r + 0.5 + (f > 0.86 && r < ROWS - 1 ? ease(0.86, 1, f) : 0)) * RH]; };
// ——— что не меняется: трещины, мазки, лоскуты, холст ———
const d1 = new Float32Array(N), d2 = new Float32Array(N), age = new Float32Array(N), glow = new Uint8Array(N), ridge = new Float32Array(N), edge = new Float32Array(N), patch = new Uint8Array(N), pd = new Float32Array(N), far = new Float32Array(N), weave = new Float32Array(N);
const PAL: Ramp[] = [LINEN, NIGHT, WET, YEL, BLUE, GREEN, PINK, ORANGE, TEAL, VIO, COAL, RED], MIX = [3, 4, 5, 6, 7, 8, 9, 11];
let ready = false;
function init(): void {
  ready = true; const src = [[40, 60], [270, 30], [180, 170], [60, 280], [300, 240]];
  for (let y = 0, i = 0; y < W; y++) for (let x = 0; x < W; x++, i++) {
    d1[i] = cells(x + Math.sin(y * 0.11) * 2.4, y + Math.sin(x * 0.09) * 2.4, 40, 3)[0]; const [b, id] = cells(x, y, 17, 6); d2[i] = id > 0.45 ? b : 9;
    age[i] = Math.min(...src.map(([a, c], k) => hyp(x - a, y - c) / 190 + k * 0.11)) * 0.8 + n1(x * 0.05 + y * 0.03, 8) * 0.18; // к какому сроку здесь треснет
    const r = Math.min(ROWS - 1, Math.floor(y / RH)); ridge[i] = (n1(y * 0.9 + r * 31, 4) + 0.5 * n1(y * 2.3 + x * 0.012 + r * 7, 5) - 0.75) * 1.1; edge[i] = (n1(y * 1.1, 11) - 0.5) * 26;
    const [e, q] = cells(x + y * 0.3, y - x * 0.2, 62, 31); pd[i] = e; patch[i] = MIX[Math.floor(q * 0.999 * 8)]; glow[i] = MIX[Math.floor(cells(x + y * 0.3, y - x * 0.2, 46, 31)[1] * 0.999 * 8)]; far[i] = hyp(x - 160, y - 160) / 226 + (n1(x * 0.12 + y * 0.31, 13) - 0.5) * 0.12; weave[i] = ((x & 3) === 0 ? 0.35 : 0) + (((y + ((x >> 2) & 1) * 2) & 3) === 0 ? 0.35 : 0);
  }
}
const Hh = new Float32Array(N), M = new Uint8Array(N), top = new Int8Array(N);
interface Guest { t: number; dir: number; v: number; hat: number; h: number; stop: number }
// гости отражаются в чёрном лаке: сначала котелки и шляпы, потом кепки, причёски, телефоны
const GUESTS: Guest[] = [[62.6, 1, 0, 92, 1.6], [64.4, -1, 1, 88, 0], [66.6, 1, 2, 84, 0], [68, -1, 0, 96, 1.2], [70.4, 1, 3, 82, 0], [72.2, 1, 4, 58, 0], [74.6, -1, 2, 90, 1.4], [77, 1, 5, 88, 0], [78.8, -1, 6, 92, 0], [81.4, 1, 5, 86, 1.3], [84, -1, 4, 60, 0], [86, 1, 7, 90, 2.2]].map(([t, dir, hat, h, stop]) => ({ t, dir, v: 150, hat, h, stop }));
const gx = (g: Guest, t: number): number => { const k = t - g.t, half = 230 / g.v, p = k < half ? k * g.v : k < half + g.stop ? 230 : 230 + (k - half - g.stop) * g.v; return g.dir > 0 ? -70 + p : 390 - p; };
/** Точка внутри отражения гостя: 0 — нет, 1 — тело, 2 — край. */
function guest(g: Guest, x: number, y: number, t: number): number {
  const X = gx(g, t), bob = Math.abs(Math.sin((X * Math.PI) / 46)) * 4, top0 = 330 - g.h * 2 - bob, r = g.h * 0.27, cy = top0 + r, dx = (x - X) * g.dir, k = g.h / 90, e = (rx: number, ry: number, ox: number, oy: number) => 1 - hyp((dx - ox) / rx, (y - oy) / ry), box = (a: number, b: number, c: number, d: number) => (Math.min(dx - a, b - dx, y - c, d - y)) / 22;
  let d = Math.max(e(r * 0.86, r, 0, cy), e(r * 0.3, r * 0.3, r * 0.85, cy + r * 0.15), box(-r * 0.42, r * 0.42, cy, cy + r * 1.7), y > cy + r * 1.2 ? Math.min(1, (r * (g.hat === 4 ? 1.1 : g.hat === 1 || g.hat === 3 || g.hat === 5 ? 1.32 : 1.62) * Math.sqrt(clamp((y - cy - r * 1.2) / (r * 1.25))) * (1 + ((g.hat === 1 || g.hat === 3 || g.hat === 5 ? 0.16 : -0.05) * (y - cy - r * 2.4)) / (r * 2)) - Math.abs(dx + Math.sin(y * 0.03) * 2)) / 30) : -1);
  if (g.hat === 0) d = Math.max(d, y < cy - r * 0.35 ? e(r * 0.92, r * 1.05, 0, cy - r * 0.4) : -1, box(-r * 1.3, r * 1.3, cy - r * 0.55, cy - r * 0.35)); // котелок
  if (g.hat === 1) d = Math.max(d, e(r * 2.05, r * 0.36, 0, cy - r * 0.7), e(r * 0.85, r * 0.7, 0, cy - r * 1.05), e(r * 0.6, r * 0.3, -r * 1.2, cy - r * 1.2)); // шляпа с пером
  if (g.hat === 2) d = Math.max(d, y < cy - r * 0.35 ? e(r * 1.05, r * 0.85, -r * 0.1, cy - r * 0.42) : -1, box(0, r * 1.45, cy - r * 0.55, cy - r * 0.32)); // кепка
  if (g.hat === 3) d = Math.max(d, e(r * 1.02, r * 1.12, -r * 0.12, cy), e(r * 0.4, r * 0.5, -r * 0.9, cy + r * 0.9)); // платок
  if (g.hat === 4) { d = Math.max(d, e(r * 1.2, r * 0.42, -r * 0.1, cy - r * 0.75), e(24 * k * 1.4, 28 * k * 1.4, -r * 2.2, cy - r * 3)); if (Math.abs(dx + r * 2.2 - Math.sin(y * 0.05) * 3) < 1.4 && y > cy - r * 1.7 && y < cy + r * 2.5) d = 1; } // ребёнок с шариком
  if (g.hat === 5) d = Math.max(d, e(r * 1.12, r * 1.25, -r * 0.15, cy - r * 0.5), e(r * 0.7, r * 0.6, -r * 0.2, cy - r * 1.5)); // высокая причёска
  if (g.hat === 6) d = Math.max(d, e(r * 1.35, r * 1.3, -r * 0.1, cy - r * 0.2)); // кудри
  if (g.hat === 7) { d = Math.max(d, e(r * 0.95, r * 0.8, -r * 0.1, cy - r * 0.35)); if (t > 87 && t < 90) d = Math.max(d, box(r * 1.5, r * 2.4, cy - r * 0.5, cy + r * 1.1) * 3, box(r * 1.2, r * 2.0, cy + r, cy + r * 2.4)); } // телефон
  return d <= 0 ? 0 : d < 0.07 ? 2 : 1;
}
export class Kvadrat implements Life {
  T = 0; now = 'на стене'; log: string[] = ['0.0 на стене']; shade: RGB = [1, 1, 1]; home = true; leap = false; shift: [number, number] = [0, 0]; flash = 0;
  t = 0; private rnd: () => number; private fs: Fig[] = CAST.map((_, i) => mk(i)); private knock = -9; private act = ''; private next = ''; private seed: number; private drops: { x: number; y: number; vx: number; vy: number; t: number; m: number }[] = [];
  constructor(seed: number) { this.seed = seed; this.rnd = rng(seed); this.reset(); }
  private reset(): void { this.fs = CAST.map((_, i) => mk(i)); for (const f of this.fs) { [f.x, f.y, f.a, f.w, f.h] = f.g2; f.round = 0; f.under = true; } this.drops = []; }
  start(a: string): void { if (a === 'стук') { this.act = a; this.t = 0; return; } const s = AT.find((x) => x[1] === a); if (!s) return; this.act = ''; this.t = 0; this.reset(); while (this.t < s[0]) { this.t += DT; this.live(); } this.leap = true; }
  poke(): void { this.next = 'стук'; this.knock = this.T; }
  tick(): void {
    this.T += DT; this.t += DT; this.home = false; this.leap = false;
    if (this.act && this.t >= 9) { this.act = ''; this.t = 0; this.reset(); this.home = true; this.leap = true; }
    if (!this.act && this.t >= END) { this.t = 0; this.reset(); this.home = true; this.leap = true; if (this.rnd() < 0.5) this.next = 'стук'; }
    if (this.next && !this.act && this.t < 2.5) { this.act = this.next; this.next = ''; this.t = 0; this.home = true; this.leap = true; this.reset(); }
    this.live(); const n = this.act || AT.filter((x) => x[0] <= this.t).pop()![1]; if (n !== this.now) { this.now = n; this.log.push(`${this.T.toFixed(1)} ${n}`); }
    const f = this.act ? 0 : Math.max(0, ...[87.6, 88.9].map((a) => (this.t > a ? Math.exp(-(this.t - a) * 11) : 0))); this.flash = f > 0.03 ? f * 0.5 : 0;
  }
  private brush(): { p: number; x: number; y: number; on: number } { const t = this.t, p = line(STROKE, t), [x, y] = spot(p); return { p, x, y, on: ease(B0 - 1.2, B0, t) * (1 - ease(56.5, 57.5, t)) }; }
  /** Закрашено ли здесь чёрным. */
  private black(i: number, p: number): boolean { if (p <= 0) return false; if (p >= ROWS) return true; const y = (i / W) | 0, x = i % W, w = (y + edge[i] * 0.12) / RH, r = Math.floor(clamp(w, 0, ROWS - 1e-3)), k = Math.floor(p); if (r !== k) return r < k; const s = spot(p)[0]; return k % 2 ? x > s + edge[i] : x < s + edge[i]; }
  /** Сколько чёрного сейчас: по рядам кисти, а в перемотке — тот же путь назад. */
  private cover(): number { if (this.act) return ROWS; const t = this.t; return t < 5 ? ROWS : t < 8.6 ? ROWS * (1 - (t - 5) / 3.6) : t < B0 ? 0 : line(STROKE, t); }
  private cracks(): number { if (this.act) return 1.1; const t = this.t; return t < 3 ? 1.1 : t < 5.2 ? 1.1 * (1 - (t - 3) / 2.2) : t < 60 ? 0 : 1.1 * clamp((t - 60) / 42); }
  // ——— жизнь фигур ———
  private live(): void {
    const t = this.t, fs = this.fs, back = !this.act && t < 12;
    if (this.act) { for (const f of fs) { f.lid = 1; } const n = [0, 1, 2, 5, 7, 12]; n.forEach((i, k) => { const f = fs[i], a = 2.2 + k * 0.28; f.x = 60 + (k % 3) * 100 + (k > 2 ? 14 : 0); f.y = 100 + (k > 2 ? 112 : 0) + (k % 2) * 16; f.w = f.h = i === HERO ? 34 : 26; f.a = 0; f.lid = 1 - ease(a, a + 0.18, t) * (1 - ease(7.2 + k * 0.1, 7.4 + k * 0.1, t)) * (1 - (t > 4.4 + k * 0.17 && t < 4.6 + k * 0.17 ? 1 : 0)); f.gx = Math.sin(clamp((t - 3) / 1.4) * 6.283) * 0.9; f.gy = 0; }); return; }
    if (back) { for (const f of fs) { const g = ease(8.6, 9.6, t), k = 1 - ease(9.8, 11, t); f.x = mix(mix(f.g2[0], f.g1[0], g), 160, 1 - k); f.y = mix(mix(f.g2[1], f.g1[1], g), 160, 1 - k); f.a = mix(f.g2[2], f.g1[2], g); f.w = Math.max(0.5, mix(f.g2[3], f.g1[3], g) * k); f.h = Math.max(0.5, mix(f.g2[4], f.g1[4], g) * k); f.round = 1 - k; f.lid = 1; f.under = t < 8.6; } return; }
    const b = this.brush(), bt = t - B0, front = Math.floor(b.p) * RH, dirB = Math.floor(b.p) % 2 ? -1 : 1;
    fs.forEach((f, i) => {
      if (t < 14.9) { f.x = 160; f.y = 160; f.w = f.h = i === HERO ? 1 : 0.5; f.round = 1; f.lid = 1; f.under = false; f.vx = f.vy = 0; f.a = 0; return; }
      // деление: из одной капли тринадцать
      const gen = [0, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 0][i], born = i === HERO ? 14.9 : 15.6 + (gen - 1) * 1.15 + (i % 4) * 0.13, an = i * 2.4 + 0.6, rr = i === HERO ? 0 : 26 + 15 * Math.sqrt(i) * 1.3;
      const g1 = ease(20.6 + i * 0.17, 22.6 + i * 0.17, t), g2 = ease(28.6 + i * 0.12, 31 + i * 0.12, t), s = f.g1, q = f.g2, fly = ease(30, 33, t) * (1 - ease(37.4, 38.6, t));
      const r0 = t < born ? 0.5 : (i === HERO ? 17 + 9 * Math.exp(-(t - born) * 5) * Math.sin((t - born) * 22) : 13) * ease(born, born + 0.7, t);
      let tx = 160 + Math.cos(an + t * 0.16) * rr * ease(born, born + 1.1, t), ty = 160 + Math.sin(an + t * 0.16) * rr * ease(born, born + 1.1, t), ta = 0, tw = r0, th = r0;
      const turn = Math.sin(t * 0.8 + i) * 0.07; tx = mix(tx, s[0] + Math.sin(t * 1.1 + i * 2) * 3, g1); ty = mix(ty, s[1] + Math.cos(t * 0.9 + i) * 3, g1); ta = mix(ta, s[2] + turn, g1); tw = mix(tw, s[3], g1); th = mix(th, s[4], g1); f.round = 1 - g1;
      tx = mix(tx, q[0] + (Math.sin(t * 0.9 + i * 0.4) * 14 + Math.sin(t * 0.43 + i) * 6) * fly, g2); ty = mix(ty, q[1] - (Math.sin(t * 0.9 + i * 0.4) * 10) * fly, g2); ta = mix(ta, q[2] + Math.sin(t * 0.9 + i * 0.4) * 0.1 * fly, g2); tw = mix(tw, q[3], g2); th = mix(th, q[4], g2);
      const blink = (t * 0.31 + h1(i, 4)) % 1 < 0.035; let lid = 1 - ease(23.4 + i * 0.2, 23.7 + i * 0.2, t); f.fear = 0;
      if (t > 37 && !f.under) { // увидели кисть, бегут от чёрного
        const see = ease(37.6 + h1(i, 2) * 0.8, 38.2 + h1(i, 2) * 0.8, t); f.fear = see; lid = -0.25 * see; const rr2 = Math.max(tw, th), low = W - 12, late = clamp((front - 90) / 190), size = mix(1, i === HERO ? 0.95 : 0.62, late); tw *= size; th *= size; f.gx = clamp((b.x - f.x) / 90, -1, 1); f.gy = clamp((b.y - f.y) / 90, -1, 1);
        if (bt > -0.4) { const safe = front + RH * 1.3 + rr2 * 0.6, slow = [1, 4, 8].includes(i) ? 0.4 : 1; if (ty < safe) ty = mix(f.y, Math.min(low - Math.min(tw, th), safe + (i % 4) * 14), slow); if (b.p > 4.4) { const end = clamp((b.p - 4.4) / 1.8), cx = b.p < 6 ? 160 + dirB * 60 : 292 - (i % 5) * 15, last = i === HERO; tx = mix(tx, last ? 262 : cx, end); if (b.p > 5.8) { ty = last ? 297 : 288 + ((i * 7) % 24); tx = last ? Math.max(262, b.x + 40) : 298 - (i % 4) * 8 + (this.shake(t) ? Math.sin(t * 31 + i) * 0.8 : 0); } } }
      }
      if (f.under) this.buried(f, i, t); else {
        const st = t > 38 ? 16 : 26, dm = t > 38 ? 6.5 : 8.5; if (t < 37) { f.x = tx; f.y = ty; f.a = ta; } else { f.vx += ((tx - f.x) * st - f.vx * dm) * DT; f.vy += ((ty - f.y) * st - f.vy * dm) * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.x = clamp(f.x, 10, 310); f.y = clamp(f.y, 10, 310); f.a += (ta + Math.sin(t * 9 + i * 2) * 0.13 * clamp(hyp(f.vx, f.vy) / 60) - f.a) * 0.2; }
        f.w = tw; f.h = th; f.lid = blink && t < 37 ? 1 : lid; if (t < 37) { f.gx = Math.sin(t * 0.7 + i) * 0.8; f.gy = Math.cos(t * 0.5 + i * 2) * 0.6; }
        const hold = i === HERO && t > HOLD[0] && t < HOLD[1]; if (hold) { const k = ease(HOLD[0], HOLD[0] + 0.3, t); f.x = b.x + 20 + f.w; f.y = 297; f.sq = -0.16 * k + Math.sin(t * 38) * 0.015; f.a = -0.12; f.gx = -1; f.gy = 0; f.lid = 0.35; } else f.sq *= 0.8;
        if (t > B0 && this.black((clamp((f.y + f.h * 0.5) | 0, 0, 319) * W + clamp(f.x | 0, 0, 319)) | 0, b.p) && (i !== HERO || b.p > 6.9)) { f.under = true; f.lid = 1; }
      }
    });
    const splat = (x: number, y: number, n: number, m: number, v: number) => { for (let k = 0; k < n; k++) { const a = this.rnd() * 6.283, s = v * (0.3 + this.rnd()); this.drops.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, m }); } };
    if (Math.abs(t - 14.9) < DT / 2) splat(160, 160, 16, 11, 70); if (t > B0 && t < 55.8 && Math.floor(t * 24) % 5 === 0 && !(t > HOLD[0] && t < HOLD[1])) splat(b.x, b.y, 2, 2, 60);
    for (const d of this.drops) { d.t += DT; if (d.t < 0.35) { d.x += d.vx * DT; d.y += d.vy * DT; } } this.drops = this.drops.filter((d) => d.t < 5);
  }
  private shake(t: number): boolean { return t > 50; }
  /** Под чёрной краской: ходят бугром, а когда никого нет, открывают глаза. */
  private buried(f: Fig, i: number, t: number): void {
    const k = Math.floor(t / 5.5 + i * 0.37), go = t > 57.5 && t < 90 ? 1 : 0, x = 36 + h2(k, i, 3) * 248, y = 40 + h2(k, i, 7) * 220, home = ease(90, 92, t); f.vx += ((mix(x, f.g2[0], home) - f.x) * 2.2 * Math.max(go, home) - f.vx * 2.6) * DT; f.vy += ((mix(y, f.g2[1], home) - f.y) * 2.2 * Math.max(go, home) - f.vy * 2.6) * DT; f.x += f.vx * DT; f.y += f.vy * DT; f.sq *= 0.9;
    f.a += (f.g2[2] - f.a) * 0.03; f.w += (f.g2[3] - f.w) * 0.04; f.h += (f.g2[4] - f.h) * 0.04; const near = GUESTS.some((g) => { const X = gx(g, t); return t > g.t && X > -60 && X < 380 && Math.abs(X - f.x) < 105; }), late = t > 90; const want = late ? (t > 93 && t < 103 ? 0 : 1) : t < 57.4 + (i === HERO ? 0 : 0.8 + i * 0.12) || near || (t * 0.31 + h1(i, 4)) % 1 < 0.035 ? 1 : 0; f.lid += clamp(want - f.lid, -0.2, 0.34); f.fear = late ? 1 : 0;
    const g = GUESTS.map((g) => [g, gx(g, t)] as const).filter(([g, X]) => t > g.t - 1 && X > -200 && X < 520).sort((a, b) => Math.abs(a[1] - f.x) - Math.abs(b[1] - f.x))[0]; f.gx = late ? clamp((this.ray(t) - f.x) / 40, -1, 1) : g ? clamp((g[1] - f.x) / 60, -1, 1) : Math.sin(t * 0.8 + i) * 0.8; f.gy = g ? 0.3 : Math.cos(t * 0.6 + i) * 0.5;
  }
  private ray(t: number): number { return -50 + 420 * (t < 96 ? 0.5 * ease(92.6, 96, t) : 0.5 + 0.5 * ease(98, 102, t)); }
  bodies(): Body[] {
    if (this.act) return []; const b = this.brush(), t = this.t; if (b.on < 0.01 || t > 57.6 || t < B0 - 1.2) return [];
    const p = b.p - Math.floor(b.p), side = (Math.floor(b.p) % 2 ? -1 : 1) * (p < 0.86 ? 1 : 1 - 2 * ease(0.86, 1, p)), lift = (1 - b.on) * 220, x = b.x - 160 + (t > HOLD[0] && t < HOLD[1] ? Math.sin(t * 34) * 0.9 : 0), z = 160 - b.y, B = basis(0), tip: V3 = [x - side * 9, 7 + lift * 0.4, z - 2 + lift], heel: V3 = [x + 10 + side * 6, 24 + lift * 0.4, z + 34 + lift], end: V3 = [x + 74, 92 + lift * 0.4, z + 210 + lift]; void B;
    const at = (k: number): V3 => [mix(heel[0], end[0], k), mix(heel[1], end[1], k), mix(heel[2], end[2], k)], hair: Prim[] = []; for (let i = -3; i <= 3; i++) hair.push(cone([heel[0] + i * 4.2, heel[1], heel[2] - i * 1.2], [tip[0] + i * 1.4 - side * Math.abs(i), tip[1], tip[2] + i * 6.2], 6.5, 4.4, WET, 3));
    return [{ ink: INK, prims: [...part('щетина', hair), ...part('обойма', [cone(at(0.0), at(0.2), 17, 14, STEEL, 2, (_q, _n, w) => { const k = (w[2] - heel[2]) / (end[2] - heel[2]); return Math.abs(k - 0.06) < 0.012 || Math.abs(k - 0.14) < 0.012 ? [STEEL[0], STEEL[0], STEEL[1], STEEL[2]] : null; })]), ...part('ручка', [cone(at(0.2), at(0.42), 12, 15, RED, 3), cone(at(0.42), at(1), 15, 7, WOOD, 3)]), ...part('щетина', [ell([tip[0], tip[1], tip[2]], basis(0), [6, 5, 20], WET, 4)])] }];
  }
  marks(): Record<string, V3> { const f = this.fs[HERO], o: Record<string, V3> = { красный: [f.x - 160, 0, 160 - f.y] }; return o; }
  // ——— кадр ———
  back(px: Px): void {
    if (!ready) init(); const t = this.act ? 0 : this.t, p = this.cover(), cr = this.cracks(), all = p >= ROWS, b = this.brush(), fs = this.fs;
    const quilt = this.act ? 0 : t < 12 ? (1 - ease(9.8, 11.2, t)) * ease(8.4, 9.6, t) : ease(20.4, 25, t), wash = this.act ? 0 : t < 12 ? 0 : ease(28, 31.5, t), wet = t > B0 && t < 72 ? 1 - ease(60, 72, t) : 0, bump = this.act ? 0 : t < 12 ? 0 : 1 - ease(90, 92, t);
    top.fill(-1);
    for (let i = 0; i < N; i++) { let h = weave[i], m = 0; if (far[i] < quilt * 1.12 && !(far[i] < wash * 1.12)) { h = Math.min(1.6, pd[i] * 0.4); m = pd[i] < 0.8 ? 10 : patch[i]; } Hh[i] = h; M[i] = m; }
    if (this.drops.length) for (const d of this.drops) { const r = 1.2 + (d.vx * d.vx % 3) * 0.6; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const X = Math.round(d.x) + x, Y = Math.round(d.y) + y; if (hyp(x, y) <= r * (1 - ease(3.6, 5, d.t)) && X >= 0 && Y >= 0 && X < W && Y < W) { Hh[Y * W + X] = 2.4; M[Y * W + X] = d.m; } } }
    fs.forEach((f, n) => { if (f.w < 1.2 || (this.act !== '')) return; const r = reach(f), up = 4.5 + (n % 4) * 0.8, m = PAL.indexOf(f.ramp); for (let y = Math.max(0, (f.y - r) | 0); y < Math.min(W, f.y + r); y++) for (let x = Math.max(0, (f.x - r) | 0); x < Math.min(W, f.x + r); x++) { const d = depth(f, x + 0.5, y + 0.5); if (d > 0) { const i = y * W + x; Hh[i] = Math.min(up, 1.6 + d * 1.1) + (n % 4) * 0.4; M[i] = m; top[i] = n; } } });
    if (p > 0) for (let i = 0; i < N; i++) if (all || this.black(i, p)) { const cut = d1[i] < 1.05 && age[i] < cr ? 1 : d2[i] < 0.62 && age[i] + 0.35 < cr ? 2 : 0; if (top[i] >= 0) Hh[i] = 3 + (Hh[i] - 1.6) * 0.55 * bump; else Hh[i] = 3; Hh[i] += ridge[i] * (wet > 0 ? 1 : 0.55); M[i] = wet > 0 ? 2 : 1; if (cut) { Hh[i] -= cut === 1 ? 1.4 : 0.5; M[i] = 20 + cut; } }
    // тень кисти
    const sh = !this.act && b.on > 0.05 && t < 57.4, k0 = this.T - this.knock, ringR = k0 * 170, gs = this.act ? [] : GUESTS.filter((g) => t > g.t && gx(g, t) > -90 && gx(g, t) < 410), rayX = this.act ? -999 : t > 92 && t < 102.5 ? this.ray(t) : -999, tint = this.act || t < 5.2 || t > 60;
    for (let y = 0, i = 0; y < W; y++) for (let x = 0; x < W; x++, i++) {
      const dt = B4[(y & 3) * 4 + (x & 3)], ux = x < 2 ? 0 : 2, uy = y < 2 ? 0 : 2, dx = x > W - 2 ? 0 : 1, dy = y > W - 2 ? 0 : 1; let m = M[i];
      if (Math.abs(x - rayX) < 37) { px.set(x, y, this.bones(i, x, y, t, rayX, dt)); continue; }
      if (m > 20) { // трещина: из неё светит то, что под чёрным
        let g = k0 < 2.4 ? clamp(1.2 - Math.abs(hyp(x - 160, y - 160) - ringR) / 28) * (1 - k0 / 2.4) : 0; if (this.act) g = Math.max(g, clamp(1.1 - Math.abs(hyp(x - 160, y - 160) - (this.t - 0.4) * 170) / 30) * (this.t > 0.4 ? 1 : 0)); if (tint && !this.act && t < 5.2 && t > 3) g = Math.max(g, clamp(1.2 - Math.abs(age[i] - cr) / 0.14)); if (t > 60) g = Math.max(g, clamp(1.1 - (cr - age[i] - (m === 22 ? 0.35 : 0)) / 0.05) * 0.95);
        const c = PAL[glow[i]]; if (m === 21) { const lit = h2((x / 13) | 0, (y / 13) | 0, 4) > 0.62; px.set(x, y, g > dt ? c[g > 0.75 ? 3 : 2] : lit ? c[t > 104 || t < 3 || this.act ? 1 : 2] : NET[3]); } else px.set(x, y, g > dt + 0.3 ? c[1] : NET[2]); continue; }
      const s = Hh[(y + dy) * W + x + dx] - Hh[(y - uy / 2) * W + x - ux / 2]; let k = 2 + (s > 1.05 ? 1 : 0) + (s > 2.6 ? 1 : 0) - (s < -0.95 ? 1 : 0) - (s < -2.6 ? 1 : 0); const dark = m === 1 || m === 2;
      if (!dark && y > 4 && x > 4 && Hh[(y - 4) * W + x - 4] - Hh[i] > 2.2) k--; if (sh && !dark && this.shadow(x, y, b)) k--;
      if (dark) { // мокрый чёрный блестит, старый матовый
        if (m === 2 && k === 2 && ridge[i] > 0.42 && dt < 0.8 * wet) k = 3; if (m === 1) k = Math.min(k, 3);
        for (const g of gs) { const q = guest(g, x, y, t); if (q) { const f = 0.55 + 0.45 * Math.sin(y * 0.02); if (q === 2) { px.set(x, y, GUEST[1]); k = -9; } else if (dt < 0.35 + 0.5 * f && k <= 3) { px.set(x, y, GUEST[0]); k = -9; } break; } } if (k === -9) continue; }
      if (m === 0 && k === 2 && weave[i] > 0.3) k = weave[i] > 0.6 ? 1 : 2; px.set(x, y, PAL[m][clamp(k, 0, 4)]);
    }
    for (const f of fs) this.eyes(px, f, fs.indexOf(f), rayX);
    if (!this.act && t > 14.2 && t < 14.9) { const y = 160 - 170 * (1 - ((t - 14.2) / 0.7) ** 2), r = 9; for (let j = -r * 2; j <= r; j++) for (let i = -r; i <= r; i++) { const w = j < 0 ? r * Math.sqrt(Math.max(0, 1 + j / (r * 2))) : Math.sqrt(Math.max(0, r * r - j * j)); if (Math.abs(i) <= w) px.set(160 + i, Math.round(y + j), i < -w * 0.3 && j < 2 ? RED[3] : i > w * 0.5 ? RED[1] : RED[2]); } }
  }
  private shadow(x: number, y: number, b: { x: number; y: number }): boolean { const ax = b.x + 12, ay = b.y + 12, bx = b.x + 120, by = b.y - 150, k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)); return hyp(x - ax - (bx - ax) * k, y - ay - (by - ay) * k) < 17; }
  /** Рентген: всё холодное и прозрачное, фигуры попались. */
  private bones(i: number, x: number, y: number, _t: number, rx: number, dt: number): RGB {
    const e = 37 - Math.abs(x - rx); if (e < 2) return XR[5]; if (e < 4) return XR[4]; let v = 0.6 + (weave[i] > 0.3 ? 0.35 : 0) + (pd[i] < 1.2 ? 0.8 : 0); if (top[i] >= 0) { const f = this.fs[top[i]], d = depth(f, x + 0.5, y + 0.5); v = d < 2 ? 4.4 : 2.1 + (f.seed % 3) * 0.45 + ((x + y) % 9 < 1 ? 0.7 : 0); } if (d1[i] < 1) v += 0.6; if ((y & 3) === 0) v -= 0.25; return XR[clamp(Math.floor(v + dt - 0.2), 0, 5)];
  }
  private eyes(px: Px, f: Fig, n: number, rayX: number): void {
    if (f.lid > 0.93 || f.w < 6) return; const r = eye(f), open = 1 - Math.max(0, f.lid), big = r * (1 + 0.28 * f.fear), c = Math.cos(f.a), s = Math.sin(f.a), hid = f.under || this.act !== '', gap = Math.min(f.w * 0.52, r * 1.35); const wide = f.w >= f.h * 0.55; const late = !this.act && this.t > 90; if (late && Math.abs(f.x - rayX) > 60) return;
    for (const e of [-1, 1]) { const u = wide ? e * gap : 0, v = wide ? (f.kind === 'клин' ? f.h * 0.35 : 0) : e * r * 1.3, cx = Math.round(f.x + u * c - v * s), cy = Math.round(f.y + u * s + v * c), R0 = Math.ceil(big);
      for (let y = -R0; y <= R0; y++) for (let x = -R0; x <= R0; x++) { const d = hyp(x, y / Math.max(0.12, open)); if (d > big) continue; const X = cx + x, Y = cy + y; if (X < 0 || Y < 0 || X >= W || Y >= W || (late && Math.abs(X - rayX) > 33)) continue; const o = top[Y * W + X]; if (this.act === '' && ((o >= 0 && o !== n) || (!hid && M[Y * W + X] > 0 && M[Y * W + X] < 3))) continue; const p = hyp(x - f.gx * big * 0.42, y - f.gy * big * 0.35), col = p < big * 0.46 ? (p < big * 0.2 && big > 5 && false ? LINEN[4] : INK) : late ? XR[5] : hid ? f.ramp === COAL ? VIO[3] : f.ramp[3] : LINEN[4]; px.set(X, Y, col); } }
  }
  front(px: Px): void {
    if (this.act) return; const t = this.t, a = ease(3, 3.6, t) * (1 - ease(105, 106, t)); if (a < 0.5) return; const y = String(Math.round(line(YEAR, t))), z = 3, w = 15 * z, x0 = 160 - (w >> 1), y0 = 10, pal = [LINEN[4], INK];
    for (let j = -2; j < 17; j++) for (let i = -2; i < w + 1; i++) if (digit(y, i, j, z)) px.set(x0 + i, y0 + j, pal[0]); else { let o = false; for (let v = -2; v <= 2 && !o; v++) for (let u = -2; u <= 2; u++) if (digit(y, i + u, j + v, z)) { o = true; break; } if (o) px.set(x0 + i, y0 + j, pal[1]); }
  }
}
const GUEST = ['#241c40', '#6a589c'].map(hex), NET = ['#151021', '#1b1530', '#352a4a', '#53436a'].map(hex), XR = ['#04101c', '#08283c', '#0e5068', '#2090a4', '#7ce0e0', '#f0ffff'].map(hex);
void add;
