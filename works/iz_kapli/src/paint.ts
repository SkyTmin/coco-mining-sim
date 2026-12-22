// Цвета и сеть трещин. Всё цветное в этой картине — краска, проступившая из-под чёрной.
import { hex, hyp, mix, type Ramp, type RGB } from '../engine/all';
export const R = (...a: string[]): Ramp => a.map(hex);
export const INK = hex('#07050c');
export const RED = R('#7a1030', '#c41e30', '#f04030', '#ff8050', '#ffd0a8'), YEL = R('#a04a1c', '#dc8a1c', '#fcc030', '#ffe878', '#fffbd8'), BLUE = R('#1c1c6c', '#2440ac', '#3468e0', '#6ca4fc', '#d0e8ff'), GREEN = R('#0c4a50', '#14805c', '#34b464', '#98e070', '#ecffc8'), PINK = R('#8a2470', '#d04484', '#fc80a4', '#ffc0c4', '#fff0f0'), CREAM = R('#9484b4', '#d8c8d4', '#f8eedc', '#fffcf0', '#ffffff'), ORANGE = R('#9a2a2c', '#dc5424', '#ff8a30', '#ffc05c', '#fff0c0'), TEAL = R('#14406c', '#187c94', '#30bcb0', '#88ecc8', '#e8fff0'), COAL = R('#0d0a16', '#1c1630', '#322850', '#50447c', '#9c90cc'), FUR = R('#5c2c3c', '#985038', '#d08a4c', '#f4c47c', '#fff0c8'), APE = R('#2c1840', '#54285c', '#844070', '#b86c84', '#f0b8a8'), SKIN = R('#9c4048', '#d87850', '#fcb07c', '#ffd8ac', '#fff4dc'), GREY = R('#3c3c6c', '#6870a4', '#a4b0d0', '#dce8f4', '#ffffff');
export const BLACK: RGB = hex('#0b0812');
export const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const h1 = (i: number, s: number) => h2(i, 0, s);
export const n1 = (x: number, s: number) => { const i = Math.floor(x), f = x - i; return mix(h1(i, s), h1(i + 1, s), f * f * (3 - 2 * f)); };
/** Расстояние до ближайшей границы клеток и номер клетки. */
export function cells(x: number, y: number, z: number, s: number): [number, number] {
  const u = x / z, v = y / z, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const d = hyp(i + m + 0.1 + 0.8 * h2(i + m, j + n, s) - u, j + n + 0.1 + 0.8 * h2(i + m, j + n, s + 9) - v); if (d < a) { b = a; a = d; id = h2(i + m, j + n, s + 5); } else if (d < b) b = d; }
  return [(b - a) * z, id];
}
/** Порог по месту: перекраска ползёт чешуйками, как лак по трещинам, а не тает. */
export const flake = (x: number, y: number): number => { const [, id] = cells(x, y, 9, 21); return id * 0.86 + 0.07; };
const MIX = [PINK, YEL, BLUE, GREEN, RED, CREAM, ORANGE, TEAL];
/** Картина под чёрной краской: крупные цветные лоскуты. */
export const under = (x: number, y: number): Ramp => { const [, id] = cells(x + y * 0.3, y - x * 0.2, 46, 31); return MIX[Math.floor(id * 0.999 * MIX.length)]; };
export const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
