// Пик громовержца. Зелёная гроза: воронка туч вокруг Глаза бури, жёлтая щель света у горизонта, море облаков,
// вершина из древних плит с кольцом рун. Всё, что крутится само, — функция времени круга.
import { CRAG } from './ways';
import { add, clamp, GND, H, hex, hyp, mix, project, rng, W, type Px, type RGB, type V3 } from '../engine/all';

export const ROUND = 8, TAU = Math.PI * 2, HZ = 268, EYE = { x: 160, y: 47, rx: 82, ry: 25 };
export const SKY: RGB[] = ['#070d16', '#0a1a24', '#0c2b33', '#104443', '#1c6653', '#3a9162', '#7cc06c', '#cfe684', '#fbffd2'].map(hex);
export const ROCK: RGB[] = ['#0f0a18', '#1f1629', '#33263d', '#4d3a50', '#715a68', '#a08a86', '#d8c8a8'].map(hex);
export const VEIN: RGB[] = ['#0c5a78', '#16a8c0', '#6cf4ee', '#f2ffff'].map(hex), FIRE: RGB[] = ['#b8480c', '#ff9a1c', '#ffe27a', '#fffbe0'].map(hex), COP: RGB[] = ['#4a1e18', '#8e4420', '#d9822e', '#ffd07a'].map(hex);
const IRIS: RGB[] = ['#0a3a2c', '#1f8a4c', '#8ee05a', '#f4ff9a'].map(hex);
export const SHADE: RGB = [0.5, 0.46, 0.68];
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const ease = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a || 1e-6)); return k * k * (3 - 2 * k); };
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const on = (a: number, b: number, t: number) => t >= a && t < b;

/** Состояние неба: glaz — что делает Глаз; light — вспышки; hole — дыра в тучах 0…1; dark — небо темнеет; mad — воронка быстрее (угол). */
export interface Sky { open: number; gx: number; gy: number; pup: number; hurt: number; rage: number; hole: number; dark: number; turn: number; rune: number; lights: { x: number; y: number; r: number; k: number }[] }
export const CALM: Sky = { open: 0.12, gx: 0, gy: 0.3, pup: 0.4, hurt: 0, rage: 0, hole: 0, dark: 0, turn: 0, rune: 0.35, lights: [] };

// ——— шум, который сходится сам с собой по обеим осям ———
const NW = 256, NH = 128;
function noise(seed: number, bx: number, by: number, oct: number): Float32Array {
  const out = new Float32Array(NW * NH); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, amp *= 0.52) { const gx = bx << o, gy = by << o, g = (a: number, b: number) => h2(((a % gx) + gx) % gx + seed * 17 + o * 71, ((b % gy) + gy) % gy + seed * 5); sum += amp;
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const u = (x / NW) * gx, v = (y / NH) * gy, a = Math.floor(u), b = Math.floor(v), s = (k: number) => k * k * (3 - 2 * k), fu = s(u - a), fv = s(v - b); const n = mix(mix(g(a, b), g(a + 1, b), fu), mix(g(a, b + 1), g(a + 1, b + 1), fu), fv); out[y * NW + x] += (1 - Math.abs(n * 2 - 1)) * amp; } }
  for (let i = 0; i < out.length; i++) out[i] /= sum; return out;
}
const RUNES = [[1, 0, 1, 1, 1, 0, 1], [1, 1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 1, 0, 1], [1, 0, 1, 0, 1, 1, 0], [1, 1, 1, 0, 1, 0, 1], [0, 1, 0, 1, 1, 1, 1]];
/** Камни-менгиры: x, основание y, ширина, высота. */
export const MEN = [{ x: 34, y: 338, w: 22, h: 146, l: 0.05 }, { x: 289, y: 334, w: 19, h: 122, l: -0.07 }];
export const TIP = MEN.map((m) => ({ x: m.x + m.l * m.h, y: m.y - m.h - 20 }));

export class Place {
  private rad = new Float32Array(W * H); private ang = new Float32Array(W * H); private zone = new Uint8Array(W * H); // 0 небо, 1 море облаков, 2 неподвижное, 3 плита
  private still: (RGB | null)[] = new Array(W * H).fill(null); private stone = new Float32Array(W * H); private rune = new Float32Array(W * H); private wet = new Uint8Array(W * H);
  private n1 = noise(3, 4, 8, 4); private n2 = noise(9, 8, 4, 4); floor = new Uint8Array(W * H); /** На какой глубине мира (y) вещь в этой точке: кто дальше неё, тот за ней не виден. */ deep = new Float32Array(W * H).fill(-1e9); private mark = -1e9; private drops: [number, number, number, number][] = [];
  constructor() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, dx = (x - EYE.x) / 1, dy = (y - EYE.y) / 0.4; this.rad[i] = hyp(dx, dy); this.ang[i] = Math.atan2(dy, dx); this.zone[i] = y > HZ - 26 ? 1 : 0; }
    this.mark = CRAG.far - 60; this.peaks(); this.mark = CRAG.far - 14; this.crag(); this.mark = -1e9; this.arena(); this.menhirs(); this.mark = 96; this.near(); this.mark = -1e9;
    const r = rng(77); for (let i = 0; i < 150; i++) this.drops.push([r() * W, r() * H, 1 + Math.floor(r() * 3), r()]);
  }
  private put(x: number, y: number, c: RGB): void { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y | 0) * W + (x | 0); this.still[i] = c; this.zone[i] = 2; this.deep[i] = this.mark; }
  /** Дальние зубья: свет щели обводит их сзади. */
  private peaks(): void {
    const P: [number, number, number, number][] = [[-6, 42, 88, 1], [62, 26, 52, 0], [104, 15, 30, 0], [262, 24, 70, 1], [316, 40, 104, 1]];
    for (const [cx, w, h, near] of P) for (let y = 0; y < h + 34; y++) { const k = y / h, ww = w * Math.pow(k, 0.72) * 0.62 + 1.2, wob = Math.sin(y * 0.31 + cx) * 1.6 + Math.sin(y * 0.11 + cx * 2) * 3 + (h2(Math.floor(y / 5), cx) - 0.5) * 5 * Math.min(1, k * 2); const base = HZ + 14; for (let x = Math.floor(cx - ww + wob); x <= cx + ww + wob; x++) { const u = (x - cx - wob) / ww, yy = base - h + y; if (yy > HZ + 6 + h2(x >> 2, cx) * 7 + Math.sin(x * 0.5) * 3) continue; const rock = h2(Math.floor((x + y * 0.4) / 4), Math.floor((y - x * 0.7) / 7)) * 0.9; let v = 1.1 + near * -0.5 + (u < -0.35 + rock * 0.4 ? 1.1 : 0) - (u > 0.3 ? 0.5 : 0) + rock * 0.5; if (Math.abs(Math.abs(u) - 1) < 1.4 / ww && k > 0.05) v += 1.6; v += Math.max(0, (k - 0.6)) * 2.2; this.put(x, yy, SKY[clamp(Math.floor(v + bay(x, yy) * 0.9), 0, 5)]); } }
  }
  /** Дальний зубец с плоской верхушкой: туда он заскакивает рывком и оттуда смотрит на нас, маленький. */
  private crag(): void {
    const { x: cx, y: top } = CRAG;
    for (let y = 0; y < HZ + 12 - top; y++) { const k = y / 56, ww = 13 + 9 * Math.pow(k, 0.8) + (h2(Math.floor(y / 4), 61) - 0.5) * 5 * Math.min(1, k * 3), cc = cx + Math.sin(y * 0.16) * 1.4; for (let x = Math.floor(cc - ww); x <= cc + ww; x++) { const u = (x - cc) / ww, yy = top + y; if (yy > HZ + 5 + h2(x >> 2, 9) * 7) continue; const rock = h2(Math.floor((x + y * 0.3) / 4), Math.floor((y - x * 0.6) / 8)); let v = 0.7 + rock * 0.8 + (u < -0.3 + rock * 0.4 ? 1 : 0) - (u > 0.35 ? 0.4 : 0); if (y < 2) v = 5.4; else if (y < 5) v = 0.4; else if (Math.abs(u) > 1 - 1.5 / ww) v += 1.6; v += Math.max(0, k - 0.7) * 2.2; this.put(x, yy, SKY[clamp(Math.floor(v + bay(x, yy) * 0.8), 0, 6)]); } }
  }
  /** Вершина: круги плит, швы, трещины, кольцо рун, лужи. */
  private arena(): void {
    for (let y = HZ - 4; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, gx = GND[i * 2], gy = GND[i * 2 + 1]; if (!(gx === gx)) continue; const r = hyp(gx, gy + 6), a = Math.atan2(gy + 6, gx), edge = 170 + Math.sin(a * 7) * 5 + (h2(Math.floor((a + 9) * 9), 4) - 0.5) * 20; if (gy < -10 && r > edge) continue; if (gy <= -edge) continue;
      const rg = Math.floor(r / 23), n = Math.max(1, rg * 6 + (rg ? 3 : 0)), off = rg * 0.37, sec = Math.floor(((a + Math.PI) / TAU + off) * n), fu = (((a + Math.PI) / TAU + off) * n) % 1, fr = (r / 23) % 1; const seam = Math.min(fr, 1 - fr) * 23, seamA = Math.min(fu, 1 - fu) * (TAU * Math.max(r, 6) / n);
      let v = 2.05 + (h2(sec, rg) - 0.5) * 1.1 + (h2(Math.floor(gx / 3.2), Math.floor(gy / 5)) - 0.5) * 0.75 - clamp((r - 60) / 150) * 0.9; const light = clamp(1 - hyp(gx + 26, gy * 0.8 + 18) / 105); v += light * 1.5;
      if (seam < 0.9 || seamA < 0.9) v = 0.2; else if (seam < 2 && fr < 0.5) v += 0.9; else if (seamA < 1.9 && fu < 0.5) v += 0.7;
      const cr = Math.abs(Math.sin(a * 3 + Math.sin(r * 0.13) * 0.8 + 1.1)) * r; if (r > 70 && cr < 1.3 && h2(sec, 31) > 0.3) v = 0;
      let g = 0; if (Math.abs(r - 62) < 0.9 || Math.abs(r - 78) < 0.9 || Math.abs(r - 128) < 1.1 || (Math.abs(r - 146) < 3.4 && ((a + 9) * 14) % 1 < 0.22)) g = 1; if (r > 65 && r < 75) { const N = 30, k = ((a + Math.PI) / TAU) * N, ru = RUNES[Math.floor(k) % 6], u = (k % 1) * 5 - 1, w = ((r - 65) / 10) * 3; if (u > 0 && u < 3) { const cx = Math.floor(u), cy = Math.floor(w); if ((cx === 1 && ru[cy]) || (cx !== 1 && ru[3 + cy] && ru[(cx + cy * 2) % 7])) g = 1; } } if (r < 24 && (Math.abs(r - 20) < 0.8 || (r < 17 && Math.abs(Math.sin(a * 1.5)) * r < 1.1 && r > 4))) g = 0.8;
      this.zone[i] = 3; this.stone[i] = clamp(v, 0, 5.4); this.rune[i] = g; this.floor[i] = 1;
      const pud = Math.sin(gx * 0.05 + 1.2) * Math.cos(gy * 0.09 + gx * 0.02) + Math.sin(gx * 0.11 + gy * 0.07) * 0.4; if (pud > 0.86 && !g) this.wet[i] = pud > 0.94 ? 2 : 1;
    }
    // край площадки: толща камня, светлая кромка
    for (let x = 0; x < W; x++) for (let y = HZ - 8; y < H; y++) if (this.zone[y * W + x] === 3) { this.stone[y * W + x] = 4.6; if (this.zone[(y + 1) * W + x] === 3) this.stone[(y + 1) * W + x] = 3; break; }
  }
  private menhirs(): void {
    MEN.forEach((m, j) => {
      this.mark = GND[(m.y * W + clamp(m.x, 0, W - 1)) * 2 + 1];
      for (let y = 0; y < m.h; y++) { const k = y / m.h, ww = m.w * (0.52 + 0.48 * Math.pow(k, 0.6)) + (h2(Math.floor(y / 6), j) - 0.5) * 3, cx = m.x + m.l * (m.h - y); for (let x = Math.floor(cx - ww); x <= cx + ww; x++) { const u = (x - cx) / ww, yy = m.y - m.h + y; if (y < 5 && Math.abs(u) > 0.35 + y * 0.13) continue; const f = u < -0.42 ? 1 : u < 0.36 ? 0 : -1; let v = 2.3 + f * 1.05 + (h2(Math.floor((x + y * 0.3) / 3), Math.floor(y / 4) + j * 9) - 0.5) * 0.9 - k * 0.7; if (Math.abs(u + 0.42) < 1 / ww || Math.abs(u - 0.36) < 1 / ww) v += 0.9; if (Math.abs(u) > 1 - 1.4 / ww) v = u < 0 ? 5 : 0.4; if (y < 3) v = 5; const cr = Math.abs(u * ww - Math.sin(y * 0.23 + j) * 4 - (y - 60) * 0.16); if (y > 38 && y < 92 && cr < 0.9) v = 0; this.put(x, yy, ROCK[clamp(Math.floor(v + (bay(x, yy) - 0.5) * 0.7), 0, 6)]); } }
      // высеченные молнии сверху вниз
      for (let r = 0; r < 3; r++) { const cy = m.y - m.h + 26 + r * 34, G = [[-4, 0, 4, 5], [4, 5, -4, 13], [-4, 13, 5, 12], [5, 12, -1, 24]]; for (const [ax, ay, bx, by] of G) for (let q = 0; q <= 14; q++) { const xx = Math.round(m.x + m.l * (m.y - cy - ay) - 2 + mix(ax, bx, q / 14) * (r === 1 ? -1 : 1)), yy = Math.round(cy + mix(ay, by, q / 14)); for (const e of [0, 1]) { const i = yy * W + xx + e; if (this.zone[i] === 2) this.rune[i] = 1; } } }
      const t = TIP[j]; for (let y = t.y; y < m.y - m.h + 4; y++) { const w = y < t.y + 7 ? 0 : 1; for (let x = -w; x <= w; x++) this.put(t.x + x, y, COP[clamp(2 - x + (y < t.y + 3 ? 1 : 0), 0, 3)]); } for (const q of [8, 13, 18]) for (let x = -3; x <= 3; x++) this.put(t.x + x, t.y + q + 2, COP[x < -1 ? 3 : x < 2 ? 2 : 1]);
      for (let c = 0; c < 26; c++) { const dir = j ? -1 : 1, x = m.x + dir * (6 + c * 0.42), y = m.y - m.h + 14 + c * 4; if (c % 2 === 0) { this.put(x, y, COP[2]); this.put(x + 1, y, COP[1]); this.put(x, y + 1, COP[1]); this.put(x + 1, y + 2, COP[2]); } }
    });
  }
  /** Чёрные зубья скалы у самого зрителя. */
  private near(): void { for (let x = 0; x < W; x++) { const e = Math.max(0, Math.abs(x - 160) - 84), h = e * 0.34 + (h2(Math.floor(x / 9), 3) * 14 + h2(Math.floor(x / 4), 8) * 5) * Math.min(1, e / 18); for (let y = 0; y < h; y++) { const yy = H - 1 - y; const v = h - y < 1.5 ? 3 : h - y < 4 && h2(x >> 2, y >> 2) > 0.5 ? 2 : h2((x + y) >> 3, (y - x) >> 3) > 0.62 ? 1 : 0; this.put(x, yy, ROCK[v]); this.floor[yy * W + x] = 0; this.rune[yy * W + x] = 0; } } }

  paint(px: Px, T: number, S: Sky = CALM): void {
    // тучи и море идут 4 раза в секунду (в темноте — 2, дождь — 24): глаз не видит, а запись для Roblox втрое легче
    const u0 = ((T % ROUND) + ROUND) % ROUND / ROUND, ps = S.dark > 0.3 ? 2 : 4, u = Math.floor(u0 * ROUND * ps + 1e-6) / (ROUND * ps), d = px.data, L = S.lights, puls = 0.5 + 0.5 * Math.sin(u * TAU * 2), turn = u * NW + S.turn * NW / TAU * 5; const { n1, n2 } = this;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let c: RGB; const z = this.zone[i], b = bay(x, y); let lit = 0; for (const q of L) { const l = 1 - hyp(x - q.x, (y - q.y) * 1.15) / q.r; if (l > 0) lit += l * q.k; }
      if (z === 0) c = this.cloud(i, x, y, b, turn, lit, S, n1);
      else if (z === 1) c = this.sea(x, y, b, u, lit, S, n2, n1);
      else if (z === 3) { const g = this.rune[i], w = this.wet[i]; let v = this.stone[i] + lit * 2.2 - S.dark * 0.8 + (b - 0.5) * 0.7; const hot = g * (S.rune + puls * 0.2) + (g ? lit * 0.4 : 0); if (g && hot > 0.12) c = VEIN[clamp(Math.floor(hot * 2.6 + b * 0.8), 0, 3)]; else if (w) { const k = Math.sin(x * 0.7 + y * 2.1 + u * TAU * 3) * 0.5; c = w === 2 && lit < 0.5 ? SKY[clamp(Math.floor(3.4 + k + (b - 0.5) * 1.2 + (y < 330 ? 1.2 : 0)), 1, 7)] : SKY[clamp(Math.floor(2 + lit * 3 + b), 1, 8)]; } else c = v > 6 ? ROCK[6] : ROCK[v < 0 ? 0 : v | 0]; }
      else { c = this.still[i]!; const g = this.rune[i]; if (g) c = VEIN[clamp(Math.floor((S.rune + puls * 0.25) * 2.6 + b * 0.7), 0, 3)]; else if (lit > 0.35 - b * 0.3) c = up(c, lit > 0.9 ? 2 : 1); }
      const o = i * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    this.eye(px, u, S); this.rain(px, u0, S);
  }
  private cloud(i: number, x: number, y: number, b: number, turn: number, lit: number, S: Sky, n: Float32Array): RGB {
    const r = this.rad[i], a = this.ang[i], lr = Math.log(r + 14), U = ((a / TAU) * NW * 5 + lr * 150 - turn) , V = lr * 46; const s = (du: number, dv: number) => n[(((V + dv) | 0) & (NH - 1)) * NW + (((U + du) | 0) & (NW - 1))];
    const c0 = s(0, 0), rim = s(-16, -7) - s(16, 7), hor = clamp((y - 176) / 78); let v = 0.35 + c0 * 2.5 + rim * -3 + clamp(1 - r / 190) * 2.3 - clamp((r - 230) / 260) * 0.6;
    v += hor * hor * 4.6 * (0.55 + c0 * 0.8) - clamp((r - 150) / 90) * (1 - hor) * 0.5; if (y < 26) v -= (26 - y) * 0.022; v += lit * (2.2 + c0 * 2.6) - S.dark * 1.3;
    if (S.hole > 0) { const h = S.hole * 104, e = h + (c0 - 0.5) * 34; if (r < e) { const k = (e - r) / 12; if (k > 1) { const st = h2(x, y * 3 + 1); return st > 0.988 ? SKY[8] : st > 0.972 ? [122, 140, 214] : NIGHT[clamp(Math.floor(2.2 - r / 60 + b), 0, 2)]; } v = 6.6 + k * 1.6; } else if (r < e + 20) v += (1 - (r - e) / 20) * 3; }
    return SKY[clamp(Math.floor(v + (b - 0.5) * 0.85), 0, 8)];
  }
  private sea(x: number, y: number, b: number, u: number, lit: number, S: Sky, n: Float32Array, m: Float32Array): RGB {
    const k = (y - HZ + 26) / 60, dy = Math.max(1, y - HZ + 30), U = x * 0.8 * (1.5 - k * 0.6), sh = u * NW; const f = (a: number, q: number) => n[(((dy * 2.4 + q) | 0) & (NH - 1)) * NW + (((U + sh + a) | 0) & (NW - 1))], g = m[((dy * 3) & (NH - 1)) * NW + (((x - sh) | 0) & (NW - 1))];
    const c0 = f(0, 0), top = f(0, -7) - f(0, 7); let v = 6.7 - k * 5.4 + c0 * 2.6 - top * 4 + g * 0.8 - 1; v += lit * 2.5 - S.dark * 1.6; return SKY[clamp(Math.floor(v + (b - 0.5) * 0.9), 0, 8)];
  }
  /** Глаз бури: веки — валы туч, радужка светится, зрачок щелью. */
  private eye(px: Px, u: number, S: Sky): void {
    if (S.hole > 0.35) return; const { x: ex, y: ey, rx, ry } = EYE, op = clamp(S.open * (1 + 0.12 * Math.sin(u * TAU)) * (1 - S.hole * 2.5), 0, 1.25), h = ry * op, gx = ex + S.gx * 26, gy = ey + S.gy * 5, R = 25 + S.rage * 2;
    for (let y = Math.max(0, ey - 42); y <= ey + 42; y++) for (let x = ex - rx - 12; x <= ex + rx + 12; x++) {
      const k = (x - ex) / rx, w = 1 - k * k; if (w <= 0) continue; const wob = Math.sin(x * 0.31 + 2) * 1.1 + Math.sin(x * 0.13) * 1.6 + w * 15 * clamp(1 - op * 1.6), top = ey - 1 - h * 1.12 * Math.pow(w, 0.7) + wob * 0.6 + S.rage * (4 - Math.abs(k) * 12) * op, bot = ey + h * 0.88 * Math.pow(w, 0.85) + wob * 0.4, b = bay(x, y); if (y < top - 7 || y > bot + 5) continue;
      if (op < 0.35 && Math.abs(k) > 0.9 - b * 0.12) continue; if (y < top || y > bot) { const q = y < top ? (top - y) / 7 : (y - bot) / 5; const c = SKY[clamp(Math.floor((y < top ? 0.4 : 6.2) + (y < top ? q * 2.2 : -q * 3) + (op > 0.2 ? 0 : 1.5) + b * 0.9), 0, 8)]; if (q < 0.85 + b * 0.3) px.set(x, y, c); continue; }
      const dx = x - gx, dy = (y - gy) * 1.06, r = hyp(dx, dy), pw = mix(1.8, 9, S.pup), ph = 20 + S.pup * 3; let c: RGB;
      if (op < 0.22) c = SKY[clamp(Math.floor(2.4 + b * 0.9 + (y - top) * 0.25), 0, 4)]; else if (r < R) { const st = Math.sin(Math.atan2(dy, dx) * 17 + r * 0.2); if (Math.abs(dx) < pw * Math.sqrt(Math.max(0, 1 - (dy / ph) ** 2))) c = SKY[0]; else if (hyp(dx + 7, dy + 7) < 3.2) c = SKY[8]; else { const v = 3.3 - (r / R) * 2.1 + st * 0.45 + (y - top < 5 ? -1 : 0) + (b - 0.5) * 0.7; const I = S.hurt > 0.5 || S.rage > 0.5 ? FIRE : IRIS; c = I[clamp(Math.floor(v), 0, 3)]; if (r > R - 1.6) c = SKY[1]; } }
      else { const v = 7.6 - Math.abs(k) * 3.4 - (y - top < 5 ? 1.6 : 0) + (b - 0.5); c = SKY[clamp(Math.floor(v), 2, 8)]; if (Math.abs(k) > 0.42 && Math.abs(Math.sin(x * 0.24 + y * 0.5) * 6 + (y - ey) - 2) < 0.8) c = SKY[4]; }
      px.set(x, y, c);
    }
  }
  private rain(px: Px, u: number, S: Sky): void {
    if (S.hole > 0.6) return; for (const [x, y, sp, q] of this.drops) { const yy = (y + u * H * sp * 4) % H, l = 4 + sp * 3, xx = x - yy * 0.22 + 88; for (let k = 0; k < l; k++) { const X = ((Math.round(xx + k * 0.22) % W) + W) % W, Y = Math.round(yy - k); if (Y < 0) continue; px.set(X, Y, SKY[q > 0.8 ? 6 : sp > 1 ? 4 : 3]); } }
  }
}
export const NIGHT: RGB[] = ['#0a0e34', '#141c56', '#24348a'].map(hex);
const UP = new Map<number, RGB>(), key = (c: RGB) => (c[0] << 16) | (c[1] << 8) | c[2]; for (const R of [SKY, ROCK, COP]) R.forEach((c, i) => UP.set(key(c), R[Math.min(R.length - 1, i + 1)]));
/** Та же точка, но светлее на ступень своей палитры. */
export function up(c: RGB, n = 1): RGB { for (let i = 0; i < n; i++) c = UP.get(key(c)) ?? c; return c; }
export function lift(px: Px, x: number, y: number, n: number): void { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4, c = up([px.data[i], px.data[i + 1], px.data[i + 2]], n); px.set(x, y, c); }
export const ground = (x: number, y: number): [number, number] => { const q = project([x, y, 0]); return [q[0], q[1]]; }; void add; export type { V3 };
