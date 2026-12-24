// Обои. Одна функция на двоих: ей красят стену и ею же красится хамелеон, поэтому узор совпадает точка в точку.
import { P, type RGB } from './kit';
export const C = P('#14606c #1c8080 #f07868 #ffd090 #682464 #8c3478 #b04c88 #1c2468 #30409c #f4e4b8 #7c1c40 #a82c48 #1c5850 #e8b040 #2c0c38 #c86418 #e88c28 #fcc048 #5c2424 #f4f0e4 #c8c0dc');
export const EDGE = [0, 92, 178, 270, 360, 448];
export const strip = (x: number) => { let i = 0; while (i < 4 && x >= EDGE[i + 1]) i++; return i; };
const m = (a: number, b: number) => ((a % b) + b) % b;
/** Номер краски в точке экрана (x, y) полосы i. */
export function ink(i: number, x: number, y: number): number {
  x = Math.floor(x); y = Math.floor(y); const u = x - EDGE[i];
  if (i === 0) { const r = Math.floor(y / 26), a = m(u + (r & 1) * 15, 31) - 15, b = m(y, 26) - 13, d = Math.hypot(a, b), g = Math.atan2(b, a), pt = 6.4 + 2.6 * Math.cos(g * 5 + r); return d < 2.6 ? 3 : d < pt ? 2 : (Math.abs(a - 11) + Math.abs(b - 9) < 3 || (Math.abs(b - 9 - (a - 11) * 0.7) < 1 && a > 6)) ? 1 : 0; }
  if (i === 1) { const k = m(u, 22); return k < 10 ? 4 : k < 12 ? 6 : k < 20 ? (Math.hypot(k - 15.5, m(y, 20) - 10) < 2.6 ? 6 : 5) : 6; }
  if (i === 2) { const r = Math.floor(y / 15), a = m(u + (r & 1) * 9, 18) - 9, b = m(y, 15) - 7.5; return Math.hypot(a, b) < 4.3 ? 9 : m(u + y, 6) < 1 ? 8 : 7; }
  if (i === 3) { const a = m(u, 40), b = m(y, 40), A = a < 15, B = b < 15; if (Math.abs(a - 27) < 1 || Math.abs(b - 27) < 1) return 13; if (Math.abs(a - 7) < 1 || Math.abs(b - 7) < 1) return 14; if (A && B) return 12; if (A) return m(u + y, 4) < 2 ? 12 : 10; if (B) return m(u + y, 4) < 2 ? 12 : 10; return 11; }
  const z = m(y + Math.abs(m(u, 28) - 14) * 1.0, 24); return z < 5 ? 18 : z < 9 ? 17 : z < 17 ? 15 : 16;
}
/** Цвет стены с полосками стыков: бумага чуть отогнута по краю. */
export const wall = (x: number, y: number): RGB => C[ink(strip(x), x, y)];
