// Пейзаж за спиной: зубчатые скалы, озеро, дорога, река с мостом. Сумерки: болотная зелень, медь и узкая полоса заката.
import { clamp, H, hex, hyp, mix, W, type Px, type RGB } from '../engine/all';
export const ROUND = 4;
const C = (...a: string[]) => a.map(hex), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const di = (x: number, y: number) => B4[(y & 3) * 4 + (x & 3)];
const SKY = C('#10222c', '#17343a', '#234a44', '#3a6448', '#64804a', '#9a9c4e', '#d8b856', '#f6d878'), FAR = C('#2c5a50', '#437458', '#6a9060'), MID = C('#0e2632', '#17404a', '#2a6058', '#5a8a5c'), NEAR = C('#08121e', '#0e222e', '#1a3a40', '#35604e'), LAND = C('#1c1420', '#3c1e22', '#6a3420', '#a0561e', '#d08a34'), WATER = C('#0f2e3c', '#1e5458', '#4a8c70', '#d8d078'), ROAD = C('#4a2018', '#b86a22', '#f0b048'), WALL = C('#0c0814', '#1e1220', '#3a2026', '#5e382c', '#926040');
const h1 = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const n1 = (x: number, s: number) => { const i = Math.floor(x), f = x - i; return mix(h1(i, s), h1(i + 1, s), f * f * (3 - 2 * f)); };
/** Острые пики разной высоты: столбы Леонардо, а не холмы. */
function peaks(x: number, s: number, w: number): [number, number] { let b = 0, sl = 0; for (let k = -2; k <= 2; k++) { const i = Math.floor(x / w) + k, c = (i + 0.5 + (h1(i, s) - 0.5) * 0.7) * w, hh = 0.4 + 0.6 * h1(i, s + 3), d = (x - c) / (w * (0.62 + 0.35 * h1(i, s + 7))), v = hh * Math.max(0, 1 - Math.pow(Math.abs(d), 0.9)); if (v > b) { b = v; sl = d; } } return [b + (n1(x * 0.45, s) - 0.5) * 0.07, sl]; }
const pick = (r: RGB[], v: number, x: number, y: number, d = 0.5) => r[clamp(Math.floor(v + (di(x, y) - 0.5) * d * 2), 0, r.length - 1)];
export const roadX = (y: number) => { const k = (y - 170) / 74; return 38 + Math.sin(k * 7.6 + 0.6) * (8 + k * 18) - k * 6; };
export const riverX = (y: number) => { const k = (y - 158) / 86; return 214 + Math.sin(k * 5 + 2.4) * (5 + k * 15); };
const HL = 168, HR = 154, PAR = 246; // горизонт слева ниже, чем справа, как у Леонардо
const base: RGB[] = [], sky: RGB[] = []; const wet = new Uint8Array(W * H);
export const PEAK = { x0: 196, x1: 247 }; // эту гору крадёт НЛО
export const peakTop = (x: number) => 154 - 74 * Math.max(0, 1 - Math.pow(Math.abs((x - 220) / 24), 0.85)) + (n1(x * 0.5, 4) - 0.5) * 7;
export const peakCol = (x: number, y: number, top: number): RGB => pick(MID, (x < 219 + Math.sin(y * 0.3) * 2 ? 2.7 : 1.25) + (y - top < 2.5 ? 0.9 : 0) + (n1(x * 0.55 + y * 0.09, 9) - 0.5) * 1.8, x, y, 0.3);
/** Тёмная гряда посередине: за её плечами сходятся два разных горизонта, и стык прячет она. */
const mound = (x: number) => { const [m] = peaks(x + 6, 3.1, 19), d = Math.abs(x - 128) / 46; return d > 1 ? 999 : 180 - (1 - d * d) * 26 - m * 30 * (1 - d * d); };
const rock = (x: number, y: number, u: number): RGB => { const [, s] = peaks(x + 6, 3.1, 19); return pick(NEAR, (s < 0 ? 2.5 : 1.2) + (y - u < 2 ? 0.9 : 0) - (y - u) * 0.012 + (n1(x * 0.5 + y * 0.1, 6) - 0.5) * 1.3, x, y, 0.3); };
function pixel(x: number, y: number, noPeak: boolean): RGB {
  const hz = x < W / 2 ? HL : HR, sm = clamp((x - 84) / 88), hs = mix(HL, HR, sm * sm * (3 - 2 * sm));
  if (y >= PAR) { if (y < PAR + 3) return WALL[4]; if (y < PAR + 13) return pick(WALL, 3.6 - (y - PAR) * 0.1, x, y); if (y < PAR + 16) return WALL[0]; return pick(WALL, 1.7 - (y - PAR - 16) * 0.02 + (x % 32 < 2 ? -1 : 0), x, y); }
  const col = x < 17 ? x : x > W - 18 ? W - 1 - x : -1, lit = x < 17 ? 2.7 - Math.abs(col - 4) * 0.12 : 1.2 + (17 - col) * 0.03;
  if (col >= 0 && y > PAR - 22) { const e = y > PAR - 7 ? 17 : y > PAR - 13 ? 14 : 11.5; if (col < e) return y === PAR - 7 || y === PAR - 13 ? WALL[0] : pick(WALL, lit + 0.4, x, y); }
  if (col >= 0 && col < 9) return col > 7.5 ? WALL[0] : pick(WALL, lit, x, y);
  const g = Math.min(1, y / hs); // закат у горизонта, ярче за плечами
  const glow = 1 - Math.min(1, Math.abs(x - 118) / 210); let c = pick(SKY, 0.2 + Math.pow(g, 1.5) * (5.6 + glow * 2), x, y, 0.5);
  if (y < hz) {
    const [f, fs] = peaks(x + 9, 1.7, 26); if (y > hz - 8 - f * 56) c = pick(FAR, 1.5 - Math.sign(fs) * 0.7 + (y - hz + 30) * 0.02, x, y, 0.3);
    if (x < W / 2) { const [m, ms] = peaks(x + 14, 5.9, 30), t = hz - 4 - m * 66; if (y > t) c = pick(MID, (ms < 0 ? 2.5 : 1.2) + (y - t < 2.5 ? 0.9 : 0) + (n1(x * 0.55 + y * 0.09, 9) - 0.5) * 1.6, x, y, 0.3); }
    else { const [m, ms] = peaks(x + 3, 8.2, 24), t = hz - 2 - m * 26; if (y > t) c = pick(MID, (ms < 0 ? 2.2 : 1) + (y - t < 2 ? 0.8 : 0), x, y, 0.3); if (!noPeak && x >= PEAK.x0 && x <= PEAK.x1) { const p = peakTop(x); if (y > p) c = peakCol(x, y, p); } }
    const u = mound(x); return y > u ? rock(x, y, u) : c;
  }
  const u = mound(x); if (y > u && y < 199 + (n1(x * 0.3, 2) - 0.5) * 8 - Math.abs(x - 128) * 0.3) return rock(x, y, u);
  const k = (y - hz) / (PAR - hz);
  if (x < W / 2) {
    const lake = hz + 24 + Math.sin(x * 0.07 + 1) * 4; if (y < lake) { wet[y * W + x] = 1; return pick(WATER, 2.4 - k * 5, x, y, 0.4); }
    const d = Math.abs(x - roadX(y)), w = 1.8 + k * 5.6; if (d < w) return d > w - 1.1 ? ROAD[0] : x < roadX(y) + w * 0.2 ? ROAD[2] : ROAD[1];
  } else { const d = Math.abs(x - riverX(y)), w = 2.6 + k * 9; if (d < w) { wet[y * W + x] = 1; return d > w - 1.3 ? LAND[0] : pick(WATER, 2.2 - k * 1.2, x, y, 0.4); } }
  c = pick(LAND, 3.7 - k * 3 + (n1(x * 0.09 + y * 0.33, 3) - 0.5) * 2.4, x, y, 0.35);
  const e = x < W / 2 ? x - 9 : W - 10 - x, [m, ms] = peaks(x + 5, 4.4, 15), t = 196 + e * 1.15 - m * 30; if (y > t && e < 46) c = pick(NEAR, (ms < 0 ? 2.1 : 0.9) + (y - t < 2 ? 1 : 0) + (n1(y * 0.2 + x * 0.5, 6) - 0.5), x, y, 0.3);
  return c;
}
function init(): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { sky.push(y < HR && x >= PEAK.x0 - 2 && x <= PEAK.x1 + 2 ? pixel(x, y, true) : [0, 0, 0]); base.push(pixel(x, y, false)); }
  const yb = 198, cx = Math.round(riverX(yb)); for (let x = cx - 27; x <= cx + 27; x++) for (let y = yb - 10; y <= yb + 6; y++) { if (x < 0 || x >= W - 9) continue; const a = Math.abs(((x - cx + 27) % 18) - 9), top = yb - 6 - Math.round(3 * (1 - ((x - cx) / 28) ** 2)); if (y < top) continue; if (y > yb - 3 && hyp(a, (y - yb - 6) * 0.8) < 6.8) { base[y * W + x] = Math.abs(x - cx) < 9 ? base[y * W + x] : WALL[0]; continue; } base[y * W + x] = y < top + 2 ? ROAD[2] : y === top + 2 ? WALL[0] : pick(WALL, 3.4 - (y - top) * 0.13, x, y); wet[y * W + x] = 0; }
}
/** Небо и дальние скалы на месте украденной горы. */
export const behind = (x: number, y: number): RGB => sky[y * W + x];
export function scenery(px: Px, t: number): void {
  if (!base.length) init();
  const a = (t / ROUND) * Math.PI * 2;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let c = base[i]; if (wet[i]) { const v = Math.sin(x * 0.4 + Math.sin(y * 1.7) * 3) + Math.sin(y * 1.9 + a + x * 0.1); if (v > 1.6) c = WATER[3]; } px.set(x, y, c); }
  for (const [cx, cy, r] of [[52, 58, 34], [206, 40, 28], [140, 26, 22]]) for (let k = -r; k <= r; k++) { const q = Math.sqrt(1 - (k / r) ** 2), h = Math.round(q * (2.4 + 1.2 * Math.sin(k * 0.3 + cx) + 0.8 * Math.sin(a + k * 0.2))), x = cx + k; for (let j = 0; j < h; j++) if (x >= 9 && x < W - 9) px.set(x, cy - j, j === h - 1 ? hex('#7c8c4c') : hex('#2f5a4a')); }
}
