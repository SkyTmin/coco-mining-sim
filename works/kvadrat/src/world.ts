// Белое поле: широкие мазки, пожелтевший лак, тонкая сеть трещин. Пол и стена — одно и то же белое, землю выдаёт только тень.
import { clamp, H, hex, hyp, W, type Px, type RGB } from '../engine/all';
import { cells } from './paint';
const C = ['#cdbba8', '#e0d2bc', '#efe4cf', '#f8f0df', '#fffaf0'].map(hex), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const h1 = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const n2 = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a: number, b: number) => h1(a + b * 57, s); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
const base: RGB[] = [];
const NIGHT = ['#0a0a2a', '#10123a', '#181c50', '#22286a', '#303a88'].map(hex);
/** Ночь: солнце у него внутри, и трещины светят на стены цветными лоскутами. x0, y0 — где он на экране. */
export function night(px: Px, x0: number, y0: number, t: number): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - x0, dy = y - y0, r = hyp(dx, dy), b = B4[(y & 3) * 4 + (x & 3)] - 0.5, w = Math.atan2(dy, dx), k = Math.floor((w + n2(w * 3 + 9, 1, 3) * 0.5) * 7 + t), on = h1(k, 7) > 0.42, f = clamp(1.25 - r / 300);
    const q = ((w * 7 + t + n2(w * 3 + 9, 1, 3) * 3.5) % 1 + 1) % 1, side = q < 0.1 || q > 0.9;
    let c = NIGHT[clamp(Math.floor(3.4 - r / 90 + b * 0.9), 0, 4)];
    if (on && !side && f + b * 0.55 > 0.28) { const m = BEAM[Math.floor(h1(k, 3) * BEAM.length)]; c = m[f + b * 0.5 > 0.82 ? 2 : f + b * 0.5 > 0.5 ? 1 : 0]; }
    px.set(x, y, c);
  }
}
const BEAM = [['#5c2a6a', '#b04a6c', '#ff8a5c'], ['#6a4a5c', '#c88a3c', '#ffd050'], ['#24407c', '#2f78b4', '#5cc4e0'], ['#2a5a6a', '#3c9a6c', '#a0dc6c'], ['#5a2a78', '#b03c90', '#ff80a8']].map((m) => m.map(hex));
export function field(px: Px): void {
  if (!base.length) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.floor((x + y * 0.5 + n2(x / 20, y / 20, 5) * 40) / 74), a = (h1(k, 1) - 0.5) * 1.1, st = n2((x * Math.cos(a) + y * Math.sin(a)) / 30, (y * Math.cos(a) - x * Math.sin(a)) / 2.2, 2 + k), e = hyp((x - 150) / 200, (y - 140) / 210);
    let v = 3.9 + (st - 0.5) * 0.9 + (n2(x / 44, y / 44, 8) - 0.5) * 0.9 - e * e * 1.15; const [d, id] = cells(x, y, 38, 4); if (d < 0.8 && id > 0.35) v -= 1.05;
    base.push(C[clamp(Math.floor(v + (B4[(y & 3) * 4 + (x & 3)] - 0.5) * 0.9), 0, 4)]);
  }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++) px.set(x, y, base[i++]);
}
