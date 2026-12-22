// Раскоп: рассвет, над ним город и музей, под ним всё, что накопилось за шестьдесят шесть миллионов лет.
import { clamp, H, hex, hyp, W, type Px, type RGB } from '../engine/all';
import { BONEC, Lay, shells, trilo } from './earth';
import { bay, cells, h2, MINT, n1, n2, P, seg, step } from './paint';
const C = (...a: string[]) => a.map(hex);
const SKY = C('#1c1048', '#34165c', '#5c2070', '#a03c6c', '#f05c60', '#ff9458', '#ffd884');
const S: [number, RGB[]][] = [[74, C('#28285c', '#1c4468', '#24686c')], [80, C('#2c1238', '#481c44', '#6c2c4c')], [98, C('#5c2444', '#843848', '#b05850')], [118, C('#7c3440', '#b05840', '#dc8848')], [134, C('#6c6890', '#a8b0c8', '#e4f4ec')], [140, C('#38304c', '#50486c', '#706890')], [253, C('#30204c', '#483468', '#645084')], [336, Lay[0]], [347, Lay[1]], [371, Lay[2]]];
const top = (x: number, k: number) => S[k][0] + (k === 4 || k === 5 ? (n1(x * 0.02, 201) - 0.5) * 9 + (k === 5 ? (n1(x * 0.12, 202) - 0.5) * 2 : 0) : (n1(x * 0.018, 200 + k) - 0.5) * (k ? 11 : 5) + (n1(x * 0.1, 210 + k) - 0.5) * 3);
/** Яма: меньше нуля — воздух. Ступенями справа, слева обходит кости по кругу. */
const pit = (x: number, y: number): number => { const n = (n2(x * 0.11, y * 0.11, 220) - 0.5) * 7; let d = Math.max(118 - x + (y - 74) * 0.16, y - 229 - (n1(x * 0.06, 9) - 0.5) * 3); d = Math.min(d, Math.max(hyp((x - 168) / 1.25, y - 155) - 56, y - 251)); d = Math.min(d, Math.max(hyp((x - 150) / 1.1, y - 227) - 42, 0 - 99)); if (x > 262) d = Math.max(d, y - 171 + (x - 262) * -0.4, x - 262 - (y < 120 ? 40 : 8)); return d + n; };
/** hole — вырыта ли яма, glow — горит ли фонарь в точке LX, LY. */
export function dig(px: Px, LX: number, LY: number, hole: boolean, glow: boolean): void {
  for (let y = 0; y < 86; y++) for (let x = 0; x < W; x++) px.set(x, y, step(SKY, Math.pow(y / 76, 1.2) * 5.6 + (n1(x * 0.02, 3) - 0.5) * 0.6 - (n2(x * 0.02, y * 0.16, 14) > 0.6 ? 0.9 : 0), x, y));
  for (let i = 0; i < 34; i++) px.set(Math.floor(h2(i, 1, 17) * W), Math.floor(h2(i, 2, 17) * 40), hex(i % 3 ? '#c878b0' : '#ffe8d0'));
  city(px);
  for (let x = 0; x < W; x++) { const b = S.map((_, k) => top(x, k)); for (let y = Math.floor(b[0]); y < H; y++) {
    let k = 0; while (k < S.length - 1 && y > b[k + 1]) k++; const c = S[k][1], d = y - b[k]; let v = 1.35 - clamp(d / 40) * 0.6 + (n2(x * 0.05, y * 0.35, 230 + k) - 0.5) * 1.6; if (d < 1.4 && k > 1) v = 2.6;
    const [e, id] = cells(x, y * 1.5, 11 + (k % 3) * 3, 240 + k); if (id > 0.8 && k !== 4) v = e < 1.3 ? 0 : v + (e < 2.6 ? 0.4 : 0.9); if (k === 4) v = 1.5 + (h2(x, y, 3) - 0.5) * 1.4; if (k === 6 || k === 5) { if (Math.abs(((d + n1(x * 0.03, 250) * 9) % 9) - 4) < 0.5 && n1(x * 0.07, 251 + Math.floor(d / 9)) > 0.4) v -= 1; if (h2(x >> 1, y >> 1, 77) > 0.985) v = 3; }
    let q = step(c, clamp(v, 0, 2.4), x, y); const h = hole ? pit(x, y) : 99, r = glow ? hyp(x - LX, y - LY) : 999;
    if (h < 0) { // задняя стенка ямы, её освещает фонарь
      const back = clamp(v - 1.1 + n2(x * 0.07, y * 0.2, 260) * 0.8, 0, 1.5); q = step(k < 5 ? C('#1c0c30', '#34143c', '#5c2444') : C('#180c34', '#241850', '#34286c'), back, x, y); if (h > -4 && y > 82) q = c[0]; const g = 2.7 - r / 27 + bay(x, y) * 0.9 - 0.45 + (n2(x * 0.16, y * 0.3, 261) - 0.5) * 0.9; if (g > 2.05) q = MINT[1]; else if (g > 1.25) q = MINT[0]; else if (g > 0.55) q = C('#203c74', '#28407c')[h2(x, y, 2) > 0.8 ? 1 : 0];
    } else if (h < 1.8) q = c[2]; else { const g = 1.7 - r / 46 + bay(x, y) * 0.6 - 0.3; if (g > 0.55 && h < 26) q = step(c, clamp(v + 0.8, 0, 2.4), x, y); }
    px.set(x, y, q);
  } }
  for (let x = 0; x < W; x += 2) if (!hole || pit(x, 78) > 2 || x < 108) { const y = top(x, 0), l = 2 + h2(x, 1, 270) * 4; for (let j = 0; j < l; j++) P(px, x + Math.sin(x) * j * 0.3, y - j, hex(j > 2 ? '#4c9468' : '#24686c')); }
  // находки по дороге вниз: чем глубже, тем старше
  pot(px, 34, 112); coin(px, 66, 106); tusk(px, 78, 131); trike(px, 226, 302); void shells; void seg;
  if (hole) ladder(px, 243, 82, 227); tent(px, 34, 77);
}
/** Музей на холме: купол, колонны, светлые окна. */
function city(px: Px): void {
  const D = hex('#34165c'), D2 = hex('#5c2070'), W1 = hex('#ffd884');
  for (let x = 0; x < W; x++) { const y0 = 68 - n1(x * 0.03, 280) * 9; for (let y = Math.floor(y0); y < 86; y++) px.set(x, y, y - y0 < 1.2 ? hex('#a03c6c') : D2); }
  for (let i = 0; i < 26; i++) { const x = 100 + i * 7.6, w = 6, h = 6 + h2(i, 1, 281) * 16 * (i > 5 ? 1 : 0.5); for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) P(px, x + a, 72 - b, a === w - 1 ? hex('#a03c6c') : a % 3 === 1 && b % 4 === 2 && h2(i * 9 + a, b, 282) > 0.45 ? W1 : D); }
  const X = 150, Y = 64; for (let b = -34; b <= 2; b++) for (let a = -27; a <= 27; a++) { let c: RGB | null = null; const u = Math.abs(a); if (b > -14 && u < 27) c = b > -2 || b < -11 ? hex('#ff9458') : u % 6 < 2 ? hex('#ffb870') : D; if (b <= -14 && b > -14 - (27 - u) * 0.28 && u < 27) c = hex('#f05c60'); if (hyp(a, (b + 20) * 1.05) < 10 && b < -19) c = a > 3 ? hex('#ffd884') : a > -5 ? hex('#ff9458') : hex('#a03c6c'); if (u < 1 && b < -28) c = W1; if (u < 3 && b > -10 && b <= -2) c = W1; if (c) P(px, X + a, Y + b, c); }
}
function pot(px: Px, x: number, y: number): void { const c = C('#702040', '#c05040', '#f08c50', '#ffc880'); for (let b = -11; b <= 9; b++) for (let a = -10; a <= 10; a++) { const w = b < -8 ? 5.5 : b < -5 ? 3.6 : 9.4 * Math.sqrt(Math.max(0, 1 - ((b - 1) / 9) ** 2)); if (Math.abs(a) > w || (a > 3 && b < -3 - (a % 3))) continue; P(px, x + a * 0.95 - b * 0.3, y + b, Math.abs(a) > w - 1 ? c[0] : b === 0 || b === 4 || ((b === 2) && (a & 2)) ? c[0] : a > 2 ? c[3] : a > -4 ? c[2] : c[1]); } }
function coin(px: Px, x: number, y: number): void { for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const d = hyp(a, b); if (d < 4.4) P(px, x + a, y + b, hex(d > 3.2 ? '#a04a1c' : a + b < -1 ? '#fff098' : '#ffc030')); } }
function tusk(px: Px, x: number, y: number): void { for (let i = 0; i <= 60; i++) { const u = i / 60, a = 2.9 - u * 3.5, X = x - 14 + Math.cos(a) * 25 + u * 8, Yy = y - 14 + Math.sin(a) * 17, r = 4.2 * (1 - u * 0.85); for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) if (hyp(b, c) <= r) P(px, X + b, Yy + c, c < -r * 0.3 ? BONEC[3] : c > r * 0.55 ? BONEC[0] : BONEC[2]); } }
/** Череп трицератопса: ворот с шипами, три рога, клюв. */
export function trike(px: Px, x: number, y: number): void {
  const b = BONEC, put = (a: number, c: number, q: RGB) => P(px, x + a, y + c, q);
  for (let v = -24; v <= 20; v++) for (let u = -4; u <= 36; u++) { const d = hyp((u - 14) / 19, (v + 3) / 19), an = Math.atan2(v + 3, u - 14), r = 1 + (Math.cos(an * 13) > 0.55 ? 0.12 : 0); if (d > r || (u < 6 && v > 6)) continue; put(u, v, d > r - 0.07 ? b[0] : hyp((u - 18) / 5.5, (v + 8) / 4) < 1 || hyp((u - 20) / 4.5, (v - 5) / 4) < 1 ? hex('#30204c') : Math.cos(an * 13) > 0.8 && d > 0.55 ? b[1] : v < -8 ? b[3] : b[2]); }
  for (let u = -34; u <= 10; u++) { const k = (u + 34) / 44, t = 6 - k * 14 + (k < 0.2 ? (0.2 - k) * 30 : 0), w = 14 - (1 - k) * 3; for (let v = t; v <= 6 + w * 0.7 + (k < 0.16 ? 5 * (0.16 - k) * 10 : 0); v++) put(u, v, v < t + 1.2 ? b[3] : hyp((u - 0) / 3.6, (v + 2) / 3.4) < 1 || hyp((u + 23) / 3.4, (v - 7) / 2.4) < 1 ? hex('#30204c') : v > 5 + w * 0.55 ? b[0] : (u % 4 === 0 && v > 10 && u > -20) ? b[0] : b[2]); }
  const horn = (x0: number, y0: number, x1: number, y1: number, w: number, cv: number) => { for (let i = 0; i <= 40; i++) { const k = i / 40, r = w * (1 - k) + 0.5, X = x0 + (x1 - x0) * k, Yy = y0 + (y1 - y0) * k - Math.sin(k * 3.14) * cv; for (let j = -r; j <= r; j++) put(X, Yy + j, j < -r * 0.2 ? b[3] : j > r * 0.5 ? b[0] : b[2]); } }; horn(3, -8, -31, -20, 3.6, -5); horn(8, -10, -24, -29, 3, -5); horn(-24, 1, -29, -7, 2.4, 0);
}
function ladder(px: Px, x: number, y0: number, y1: number): void { const c = C('#5c2444', '#dc8848', '#ffc880'); for (let y = y0 - 10; y < y1; y++) { const s = (y1 - y) * 0.1; for (const e of [-8, 8]) { P(px, x + e + s, y, c[1]); P(px, x + e + s + 1, y, c[2]); P(px, x + e + s - 1, y, c[0]); } if ((y - y0) % 11 === 0) for (let a = -7; a < 8; a++) { P(px, x + a + s, y, c[2]); P(px, x + a + s, y + 1, c[1]); P(px, x + a + s, y + 2, c[0]); } } }
function tent(px: Px, x: number, y: number): void { for (let b = 0; b < 25; b++) { const w = b * 0.95; for (let a = -w; a <= w + b * 0.5; a++) { const Y = y - 24 + b, in1 = Math.abs(a) < b * 0.3 && b > 6; P(px, x + a, Y, in1 ? hex(b > 13 ? '#ffd884' : '#ffb870') : a > w ? hex('#a41c3c') : a > w - 1.4 || a < -w + 1 ? hex('#ffc8a8') : hex(a > 0 ? '#e03c40' : '#c42c40')); } } seg(px, x, y - 25, x, y - 29, hex('#ffc880')); }
export const flags = (px: Px, dy: number, t: number) => { for (const [x, y] of [[96, 78], [104, 79], [276, 80]]) flag(px, x, y + dy, t); };
function flag(px: Px, x: number, y: number, t: number): void { seg(px, x, y, x, y - 13, hex('#ffc880')); for (let a = 0; a < 8; a++) for (let b = 0; b < 5 - a * 0.55; b++) P(px, x + 1 + a, y - 13 + b + a * 0.3 + Math.sin(a * 0.8 - t * 4) * 0.8, hex(b < 1 ? '#fff098' : '#ffc030')); }
