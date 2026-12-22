// Разрез земли. Чем ниже, тем древнее: норка зверька, ракушки, рыбы, трилобиты и в самом низу капля, с которой всё началось.
import { clamp, H, hex, hyp, W, type Px, type RGB } from '../engine/all';
import { CUT } from './look';
import { bay, cells, h2, MINT, n1, n2, P, seg, step } from './paint';
const C = (...a: string[]) => a.map(hex);
export const Lay: RGB[][] = [C('#2c1238', '#481c44', '#6c2c4c'), C('#5c2444', '#843848', '#b05850'), C('#7c3440', '#b05840', '#dc8848'), C('#4c2050', '#702c5c', '#984864'), C('#302058', '#483070', '#6c4888'), C('#181444', '#242058', '#38347c')];
const BONE = C('#8c5060', '#d8a48c', '#ffe4bc', '#fff8e4');
export const BONEC = BONE;
const Y = [0, 13, 42, 60, 82, 100, 130];
export const BURROW: [number, number] = [206, 309];
/** Граница слоя k в столбце x. */
const line = (x: number, k: number) => CUT + Y[k] + (n1(x * 0.018, 90 + k) - 0.5) * 12 + (n1(x * 0.09, 95 + k) - 0.5) * 3 + Math.sin(x * 0.011 + k) * 3;
/** Нора: камера и ход наверх. Меньше нуля — внутри. */
const burrow = (x: number, y: number): number => { const [bx, by] = BURROW, room = hyp((x - bx) / 1.5, y - by) - 18.5; let d = room; for (let i = 0; i <= 10; i++) { const u = i / 10, X = bx - 14 - u * 28 + Math.sin(u * 3.1) * 6, Yy = by - 6 - u * 40; d = Math.min(d, hyp(x - X, y - Yy) - 11.5 + u); } return d + (n2(x * 0.2, y * 0.2, 99) - 0.5) * 3; };
/** Ход норы: где зверёк на доле u пути вниз (0 — вход, 1 — камера), точка экрана. */
export const way = (u: number): [number, number] => { const [bx, by] = BURROW; if (u > 0.8) { const r = (u - 0.8) / 0.2; return [bx - 14 + r * 14, by - 6 + r * 8]; } const q = 1 - u / 0.8; return [bx - 14 - q * 28 + Math.sin(q * 3.1) * 6, by - 6 - q * 40]; };
/** den — есть ли нора (она появляется вместе со зверьком). */
export function earth(px: Px, den = true): void {
  const hole = den ? burrow : () => 99;
  for (let x = 0; x < W; x++) { const b = [0, 1, 2, 3, 4, 5, 6].map((k) => (k ? line(x, k) : CUT - 1 - n1(x * 0.3, 88) * 2)); for (let y = Math.floor(b[0]); y < H; y++) {
    let k = 0; while (k < 5 && y > b[k + 1] ) k++; const d = y - b[k], c = Lay[k]; let v = 1.3 - clamp(d / 26) * 0.7 + (n2(x * 0.05, y * 0.35, 100 + k) - 0.5) * 1.6; if (d < 1.4 && k) v = 2.6;
    const [e, id] = cells(x, y * 1.5, 9 + k * 2, 120 + k); if (id > 0.8) v = e < 1.3 ? 0 : v + 0.9 - (e < 2.6 ? 0.5 : 0); if (Math.abs(((d + n1(x * 0.04, 130 + k) * 5) % 7) - 3) < 0.5 && k > 0 && n1(x * 0.08, 131 + k + Math.floor(d / 7)) > 0.45) v -= 1;
    let q = step(c, clamp(v, 0, 2.4), x, y);
    const h = hole(x, y); if (h < 0) q = h > -1.6 ? Lay[0][0] : hex(bay(x, y) + clamp(-h / 14) > 0.75 ? '#120824' : '#1c0c30'); else if (h < 1.6) q = Lay[k][2]; px.set(x, y, q);
  } }
  // дёрн и корни
  for (let i = 0; i < 46; i++) { const x = h2(i, 1, 140) * W, n = 3 + h2(i, 2, 140) * 7; for (let j = 0; j < n; j++) P(px, x + Math.sin(j * 0.5 + i) * 1.5, CUT + j - 1, j < 2 ? hex('#24686c') : hex('#28285c')); }
  for (const [x, l, s] of [[18, 40, 1], [270, 34, 2], [96, 22, 3], [150, 16, 4]] as const) for (let b = 0; b < 3; b++) { let X = x + b * 2, Yy = CUT; for (let j = 0; j < l * (1 - b * 0.2); j++) { X += Math.sin(j * 0.23 + s * 2 + b * 2) * 0.55 + (b - 1) * 0.35; Yy += 0.95; if (hole(X, Yy) < 1) break; P(px, X, Yy, j < l * 0.6 ? hex('#a85c50') : hex('#702c5c')); if (j < l * 0.45) P(px, X + 1, Yy, hex('#481c44')); } }
  ammonite(px, 60, 322, 13); ammonite(px, 90, 333, 7); fish(px, 118, 316); trilo(px, 40, 358, 9); trilo(px, 246, 356, 7); star5(px, 168, 346); shells(px);
  drop(px, 144, 373);
}
export function ammonite(px: Px, x: number, y: number, r: number): void { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const d = hyp(a, b * 1.08); if (d > r) continue; const an = Math.atan2(b, a), sp = (((d / r) * 3.1 - an / 6.283) % 1 + 1) % 1; const c = d > r - 1 || sp < 0.24 ? BONE[0] : Math.sin(an * 15 - d * 0.6) > 0.55 && d > r * 0.28 ? BONE[1] : a - b > r * 0.15 ? BONE[3] : BONE[2]; P(px, x + a, y + b, c); } }
export function fish(px: Px, x: number, y: number): void { seg(px, x - 26, y + 2, x + 14, y, BONE[2]); for (let i = 0; i < 12; i++) { const X = x - 22 + i * 3, l = Math.sin((i + 1) / 13 * 3.1) * 7.5 + 1; seg(px, X, y + 1, X - 2.5, y - l, BONE[i % 2 ? 1 : 2]); seg(px, X, y + 2, X - 2.5, y + 1 + l * 0.9, BONE[1]); } for (const e of [-1, 1]) for (let j = 0; j < 4; j++) seg(px, x - 26, y + 2, x - 35 + j, y + 2 + e * (9 - j * 2.4), BONE[j % 2 ? 1 : 2]); for (let b = -8; b <= 8; b++) for (let a = 0; a <= 15; a++) { const w = 8 * Math.sqrt(Math.max(0, 1 - (a / 15) ** 1.7)); if (Math.abs(b) <= w) P(px, x + 13 + a, y + b, hyp(a - 6, b + 2) < 2.6 ? hex('#302058') : Math.abs(b) > w - 1 ? BONE[1] : b === 3 && a > 6 ? BONE[0] : a > 3 && b < 0 ? BONE[3] : BONE[2]); } }
/** Хребет с рёбрами: кто-то очень длинный. */
export function spine(px: Px, x: number, y: number): void { for (let i = 0; i < 34; i++) { const X = x + i * 7, k = i / 33, Yy = y + Math.sin(k * 5) * 12, r = 1.6 + Math.sin(k * 3.14) * 3.4; if (i > 9 && i < 23) for (let j = 0; j < 2; j++) { const l = Math.sin((i - 9) / 14 * 3.14) * 34; let a = X, b = Yy + r; for (let q = 0; q < l; q++) { b += 1; a -= Math.sin((q / 34) * 3) * 0.5; P(px, a + j, b, BONE[j ? 1 : 2]); } } for (let b = -r; b <= r; b++) for (let a = -2.6; a <= 2.6; a++) P(px, X + a, Yy + b, b > r - 1.2 ? BONE[0] : a < -1.4 ? BONE[1] : b < -r * 0.3 ? BONE[3] : BONE[2]); for (let q = 0; q < r * 1.5; q++) P(px, X - q * 0.4, Yy - r - q, BONE[1]); } }
export function trilo(px: Px, x: number, y: number, r: number): void { for (let b = -r * 1.45; b <= r * 1.45; b++) for (let a = -r; a <= r; a++) { const d = hyp(a / r, b / (r * 1.45)); if (d > 1) continue; const lobe = Math.abs(Math.abs(a) - r * 0.36) < 0.6, seg2 = b > -r * 0.55 && ((Math.floor(b + Math.abs(a) * 0.35) % 3) + 3) % 3 === 0; P(px, x + a + b * 0.25, y + b, d > 0.86 ? BONE[0] : lobe || seg2 ? BONE[0] : b < -r * 0.6 && hyp(Math.abs(a) - r * 0.5, b + r * 0.85) < r * 0.2 ? hex('#181444') : a > 0 ? BONE[2] : BONE[1]); } }
function star5(px: Px, x: number, y: number): void { for (let b = -10; b <= 10; b++) for (let a = -10; a <= 10; a++) { const d = hyp(a, b), t = Math.atan2(b, a) + 0.4, r = 3 + 7 * Math.pow(Math.abs(Math.cos(t * 2.5)), 2.2); if (d < r) P(px, x + a, y + b, d > r - 1 ? BONE[0] : (Math.floor(d) & 1) ? BONE[2] : BONE[1]); } }
/** Морские гребешки веером. */
export function shells(px: Px): void { for (const [x, y, r] of [[20, 336, 6], [214, 366, 6], [98, 362, 5], [272, 338, 5], [190, 336, 4]] as const) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const d = hyp(a, b), an = Math.atan2(-b + r * 0.45, a), k = hyp(a, b - r * 0.45); if (d > r || (b > r * 0.5 && Math.abs(a) > 2)) continue; P(px, x + a, y + b, d > r - 0.9 ? BONE[0] : ((Math.floor(an * 6) % 2) + 2) % 2 ? BONE[1] : Math.floor(k) % 4 === 3 ? BONE[1] : a > 0 ? BONE[3] : BONE[2]); } }
/** Капля: единственный холодный огонёк под землёй. */
export function drop(px: Px, x: number, y: number): void { for (let b = -17; b <= 10; b++) for (let a = -17; a <= 17; a++) { const d = hyp(a, b * 1.25); if (d > 17) continue; const q = 1 - d / 17 + bay(x + a, y + b) * 0.5 - 0.2; if (q > 0.62) P(px, x + a, y + b, MINT[0]); else if (q > 0.36) P(px, x + a, y + b, hex('#28407c')); } for (let b = -8; b <= 5; b++) for (let a = -5; a <= 5; a++) { const w = b < 0 ? 4.6 * Math.pow(1 + b / 8.5, 0.8) : Math.sqrt(Math.max(0, 21 - b * b)); if (Math.abs(a) <= w) P(px, x + a, y + b, hyp(a + 1.6, b - 0.5) < 1.3 ? MINT[4] : Math.abs(a) > w - 1 ? MINT[1] : b > 2 ? MINT[2] : MINT[3]); } }
