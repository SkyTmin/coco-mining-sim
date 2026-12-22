// Мир рисуют трещины: ломаные цветные линии по чёрному. rv — насколько линия уже прочертилась.
import { clamp, hyp, W, H, type Px, type RGB } from '../engine/all';
import { h1 } from './paint';
export type P2 = [number, number];
export function dot(px: Px, x: number, y: number, c: RGB): void { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) px.set(x, y, c); }
function seg(px: Px, x0: number, y0: number, x1: number, y1: number, c: RGB, w: number): void { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; dot(px, x, y, c); if (w > 1) dot(px, Math.abs(x1 - x0) > Math.abs(y1 - y0) ? x : x + 1, Math.abs(x1 - x0) > Math.abs(y1 - y0) ? y + 1 : y, c); } }
/** Ломаная с изломом, как трещина в лаке. seed одинаков у вещи всегда, поэтому линия не дрожит. */
export function crackle(px: Px, p: P2[], c: RGB, rv = 1, w = 1, seed = 1, j = 1.6): void {
  if (rv <= 0) return; let all = 0; for (let i = 1; i < p.length; i++) all += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  let left = all * clamp(rv), k = 0, a = p[0];
  for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / 8)); for (let q = 1; q <= n; q++) { if (left <= 0) return; k++; const e = q === n ? 0 : j, b: P2 = [p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * q) / n + (h1(k, seed) - 0.5) * e * 2, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * q) / n + (h1(k, seed + 5) - 0.5) * e * 2]; seg(px, a[0], a[1], b[0], b[1], c, w); left -= l / n; a = b; } }
}
/** Залить многоугольник. */
export function fill(px: Px, p: P2[], c: RGB): void {
  let y0 = H, y1 = 0; for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(H - 1, y1); y++) { const xs: number[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] <= y !== b[1] <= y) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(W - 1, xs[i + 1]); x++) px.set(x, y, c); }
}
export const ring = (x: number, y: number, r: number, n = 14, ry = r): P2[] => Array.from({ length: n + 1 }, (_, i): P2 => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * ry]);
const FONT = ['757', '262', '717', '717', '571', '747', '747', '711', '757', '757'], ROWS: Record<string, number[]> = { '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7], '4': [5, 5, 7, 1, 1], '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7], '−': [0, 0, 7, 0, 0] }; void FONT;
/** Счётчик лет: только цифры, перевод не нужен. */
export function digits(px: Px, s: string, x: number, y: number, z: number, c: RGB, back: RGB): void {
  let w = 0; for (const ch of s) w += ch === ' ' ? 2 : 4; x -= Math.round(((w - 1) * z) / 2);
  for (const ch of s) { const r = ROWS[ch]; if (r) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if ((r[j] >> (2 - i)) & 1) for (let v = 0; v < z; v++) for (let u = 0; u < z; u++) { dot(px, x + i * z + u, y + j * z + v, c); if (v === z - 1) dot(px, x + i * z + u, y + j * z + v + 1, r[j + 1] >> (2 - i) & 1 ? c : back); } x += (ch === ' ' ? 2 : 4) * z; }
}
