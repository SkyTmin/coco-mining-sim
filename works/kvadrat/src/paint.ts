// Краски, шум и сеть трещин.
import { hex, hyp, mix, type Ramp } from '../engine/all';
export const R = (...a: string[]): Ramp => a.map(hex);
export const INK = hex('#07050c');
export const RED = R('#7a1030', '#c41e30', '#f04030', '#ff8050', '#ffd0a8'), YEL = R('#a04a1c', '#dc8a1c', '#fcc030', '#ffe878', '#fffbd8'), BLUE = R('#1c1c6c', '#2440ac', '#3468e0', '#6ca4fc', '#d0e8ff'), GREEN = R('#0c4a50', '#14805c', '#34b464', '#98e070', '#ecffc8'), PINK = R('#8a2470', '#d04484', '#fc80a4', '#ffc0c4', '#fff0f0'), ORANGE = R('#9a2a2c', '#dc5424', '#ff8a30', '#ffc05c', '#fff0c0'), TEAL = R('#14406c', '#187c94', '#30bcb0', '#88ecc8', '#e8fff0'), VIO = R('#2c1460', '#50289c', '#8048d4', '#b48cf8', '#ecdcff'), COAL = R('#07050c', '#120d1e', '#241c38', '#4c4070', '#a898d8'), LINEN = R('#a88a88', '#d8c0a8', '#f2e4c8', '#fff8e4', '#ffffff'), NIGHT = R('#040308', '#07050c', '#0b0812', '#1c1730', '#3c3466'), WET = R('#040308', '#08060f', '#0d0a17', '#2a2348', '#8078c0'), WOOD = R('#5c2430', '#a04c30', '#dc8440', '#fcc078', '#fff0d0'), STEEL = R('#30386c', '#5c6ca4', '#98acd4', '#d8e8fc', '#ffffff');
export const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const h1 = (i: number, s: number) => h2(i, 0, s);
export const n1 = (x: number, s: number) => { const i = Math.floor(x), f = x - i; return mix(h1(i, s), h1(i + 1, s), f * f * (3 - 2 * f)); };
/** Расстояние до ближайшей границы клеток и номер клетки. */
export function cells(x: number, y: number, z: number, s: number): [number, number] {
  const u = x / z, v = y / z, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const d = hyp(i + m + 0.1 + 0.8 * h2(i + m, j + n, s) - u, j + n + 0.1 + 0.8 * h2(i + m, j + n, s + 9) - v); if (d < a) { b = a; a = d; id = h2(i + m, j + n, s + 5); } else if (d < b) b = d; }
  return [(b - a) * z, id];
}
export const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const FONT: Record<string, number[]> = { '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7], '4': [5, 5, 7, 1, 1], '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7] };
/** Горит ли точка (x, y) в числе s: точки шрифта крупностью z, начало в нуле. */
export function digit(s: string, x: number, y: number, z: number): boolean { const i = Math.floor(x / z), j = Math.floor(y / z); if (i < 0 || j < 0 || j > 4) return false; const r = FONT[s[i >> 2]]; return !!r && (i & 3) < 3 && !!((r[j] >> (2 - (i & 3))) & 1); }
