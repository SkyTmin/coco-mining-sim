// Краски. Весь мир тёплый: слива, коралл, абрикос. Холодная мята только у звезды и у тех, кто к ней тянется.
import { hex, hyp, mix, type Px, type Ramp, type RGB } from '../engine/all';
export const R = (...a: string[]): Ramp => a.map(hex);
export const INK = hex('#180a2c');
export const SKIN = R('#12456e', '#17808c', '#34bfa4', '#8ce8b8', '#c4f8d0'), DEEP = R('#1a2560', '#1c4a80', '#1e7c92', '#4cb8a8', '#c0f4dc'), SCALE = R('#0f3862', '#146c80', '#28a496', '#74d8ae', '#d4ffe8');
export const BELLY = R('#a04468', '#e07c68', '#ffbe88', '#ffe8bc', '#fffbe8'), BELLYD = R('#88345c', '#c4605c', '#f09c74', '#ffd09c', '#fff0cc');
export const CLAW = R('#6c3a5c', '#b88a80', '#f0d8b0', '#fff8e0', '#ffffff'), MAW = R('#4c0c34', '#801840', '#b02848', '#d84850'), TONG = R('#a82850', '#e04c60', '#ff7c78', '#ffb09c', '#ffe4d4');
export const F1 = R('#6c0f4c', '#b01850', '#e83450', '#ff6c50'), F2 = R('#a42848', '#e04c38', '#ff8838', '#ffc04c'), F3 = R('#c85c30', '#f09c30', '#ffd048', '#fff098');
export const FUR = R('#6c2c4c', '#a8503c', '#e08c4c', '#ffc880', '#ffeccc'), FURL = R('#a05c64', '#dca07c', '#ffe0b0', '#fff8e0', '#ffffff'), PINK = R('#a03c64', '#dc6c78', '#ffa498', '#ffd0bc', '#fff0e4');
export const MINT = ['#1c6c94', '#30b4b4', '#84f4d0', '#e4fff0', '#ffffff'].map(hex), WHITE = hex('#fffdf4');
export const h2 = (x: number, y: number, s = 0) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647 / 7 | 0); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (f: number) => f * f * (3 - 2 * f);
export const n1 = (x: number, s: number) => { const i = Math.floor(x); return mix(h2(i, 0, s), h2(i + 1, 0, s), sm(x - i)); };
export const n2 = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(h2(i, j, s), h2(i + 1, j, s), u), mix(h2(i, j + 1, s), h2(i + 1, j + 1, s), u), v); };
export const fbm = (x: number, y: number, s: number) => n2(x, y, s) * 0.55 + n2(x * 2.1, y * 2.1, s + 1) * 0.3 + n2(x * 4.3, y * 4.3, s + 2) * 0.15;
export function cells(x: number, y: number, z: number, s: number): [number, number] {
  const u = x / z, v = y / z, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const d = hyp(i + m + 0.15 + 0.7 * h2(i + m, j + n, s) - u, j + n + 0.15 + 0.7 * h2(i + m, j + n, s + 9) - v); if (d < a) { b = a; a = d; id = h2(i + m, j + n, s + 5); } else if (d < b) b = d; }
  return [(b - a) * z, id];
}
export const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Порог сетки в этой точке экрана: 0…1. */
export const bay = (x: number, y: number) => B4[(y & 3) * 4 + (x & 3)];
/** Ступень из набора с переходом сеткой. v — дробный номер. */
export const step = (c: RGB[], v: number, x: number, y: number): RGB => c[Math.max(0, Math.min(c.length - 1, Math.floor(v + bay(x, y))))];
export const P = (px: Px, x: number, y: number, c: RGB) => px.set(Math.round(x), Math.round(y), c);
export function seg(px: Px, x0: number, y0: number, x1: number, y1: number, c: RGB, w = 1): void { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n), y = mix(y0, y1, i / n); if (w <= 1) P(px, x, y, c); else for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) P(px, x + a - (w - 1) / 2, y + b - (w - 1) / 2, c); } }
