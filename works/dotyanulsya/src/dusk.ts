// Последний тёплый вечер: закат, вулканы, пальмы и секвойи, озеро с трицератопсами, цветущая весенняя поляна.
import { clamp, H, hex, hyp, mix, W, type Px, type RGB } from '../engine/all';
import { CUT, HOR } from './look';
import { B4, bay, cells, fbm, h2, MINT, n1, n2, P, seg, step } from './paint';
const C = (...a: string[]) => a.map(hex);
const SKY = C('#1c1048', '#34165c', '#5c2070', '#8c2c7c', '#c43c74', '#f05c60', '#ff8850', '#ffb45c', '#ffd884');
const LAND = C('#2c1450', '#48205c', '#702c68', '#a03c6c', '#d85c64', '#ff9058');
const FERN = C('#1c1448', '#28285c', '#1c4468', '#24686c', '#4c9468', '#a8c464');
export const STAR: [number, number] = [232, 58];
export interface Dusk { t: number; star: number; far: number } // far — смещение дали, star — размер звезды
let air: Uint8ClampedArray | null = null, base: Uint8ClampedArray | null = null;
/** Вечер без звезды и без земли под срезом; второе — одно небо. */
export function evening(px: Px): [Uint8ClampedArray, Uint8ClampedArray] { if (!base) { still(px); base = px.data.slice(); } return [base, air!]; }
function still(px: Px): void {
  const [sx, sy] = STAR;
  for (let y = 0; y < HOR + 2; y++) for (let x = 0; x < W; x++) {
    let v = Math.pow(y / HOR, 1.25) * 7.6 + (n1(x * 0.012, 4) - 0.5) * 0.7; const d = hyp(x - sx, (y - sy) * 1.05);
    // свет звезды холодит небо вокруг себя кольцами
    const g = 1.9 - d / 26; let c = step(SKY, v, x, y);
    // облака: длинные гряды, снизу раскалённые
    const cl = fbm(x * 0.013 + 3, y * 0.055, 11) + Math.sin(y * 0.09 + 1) * 0.06 - 0.02 - (y < 60 ? (60 - y) * 0.004 : 0), up = fbm(x * 0.013 + 3, (y + 5) * 0.055, 11) + Math.sin((y + 5) * 0.09 + 1) * 0.06 - 0.02;
    if (cl > 0.56 && y > 34 && y < 178) { const e = clamp((cl - 0.56) * 13), k = v + 0.4 - e * 2.1 + (up < 0.56 ? 2.2 : up < 0.6 ? 1.1 : 0); c = step(SKY, clamp(k, 0.4, 7.8), x, y); }
    if (g > 0) { const q = g + bay(x, y) * 0.9; c = q > 2.3 ? MINT[2] : q > 1.75 ? MINT[1] : q > 1.15 ? MINT[0] : c; }
    px.set(x, y, c);
  }
  for (let i = 0; i < 60; i++) { const x = Math.floor(h2(i, 1, 7) * W), y = Math.floor(h2(i, 2, 7) ** 1.6 * 100); if (hyp(x - sx, y - sy) < 40) continue; px.set(x, y, h2(i, 3, 7) > 0.7 ? hex('#ffe8d0') : hex('#c878b0')); }
  air = px.data.slice();
  volcano(px, 58, 112, 66, 1);
  // дальний лес в два ряда: секвойи и пальмы
  for (let x = 0; x < W; x++) { const y0 = 186 - n1(x * 0.05, 21) * 9 - n1(x * 0.35, 22) * 4; for (let y = Math.floor(y0); y < HOR + 2; y++) px.set(x, y, step(LAND, 2.9 + (y - y0) * 0.09 - (y - y0 < 2 ? -0.9 : 0), x, y)); }
  for (const [x, h, s] of [[6, 74, 1], [22, 58, 2], [252, 52, 3], [270, 76, 4], [284, 60, 5], [234, 38, 6]] as const) redwood(px, x, HOR + 1, h, s);
  // озеро
  for (let y = HOR; y < 226; y++) for (let x = 0; x < W; x++) { const k = (y - HOR) / 29, r = HOR - (y - HOR) * 3.4; let v = Math.pow(clamp(r / HOR), 1.25) * 7.6 - 0.9; const w = Math.sin(x * 0.16 + y * 2.3 + Math.sin(y * 1.7 + x * 0.04) * 2.5); if (w > 0.74 - k * 0.25) v += 1.7; else if (w < -0.7) v -= 1.2; let c = step(SKY, v, x, y); const gl = Math.abs(x - STAR[0] + Math.sin(y * 1.9) * (2 + k * 5)); if (gl < 3 + k * 6 && ((y * 7 + x) % 5 < 3 || gl < 2)) c = gl < 2 + k * 2 ? MINT[3] : MINT[1]; px.set(x, y, c); }
  trike(px, 176, 212, 1, hex('#34165c'), hex('#ff9058')); trike(px, 204, 215, 0.72, hex('#48205c'), hex('#f05c60'));
  // берег и поляна: земля сливовая, папоротники холоднее, весенние цветы
  for (let x = 0; x < W; x++) { const y0 = 221 + n1(x * 0.03, 31) * 7 - clamp((70 - x) / 70) * 10 - clamp((x - 240) / 48) * 8; for (let y = Math.floor(y0); y < CUT; y++) { const k = (y - y0) / 40, p = n2(x * 0.06, y * 0.22, 33), g = n2(x * 0.5, y * 0.9, 35); let v = 3.6 - k * 1.7 + (p - 0.5) * 2.2 + (g > 0.72 ? 0.9 : 0); if (y - y0 < 1.5) v = 5; px.set(x, y, step(LAND, clamp(v, 0.6, 5), x, y)); } }
  prints(px);
  for (let i = 0; i < 170; i++) { const y = 228 + h2(i, 5, 41) ** 0.8 * 40, x = h2(i, 6, 41) * W, e = hyp((x - 118) / 74, (y - 254) / 12); if (e < 1) continue; tuft(px, x, y, 3 + (y - 224) * 0.13 * (0.7 + h2(i, 7, 41)), i); }
  for (const [x, y, s, k] of [[16, 262, 25, 1], [272, 260, 27, 2], [246, 266, 17, 3], [40, 268, 16, 4], [286, 240, 17, 5], [2, 240, 18, 6]] as const) cycad(px, x, y, s, k);
  for (let i = 0; i < 34; i++) { const y = 236 + h2(i, 8, 43) * 31, x = h2(i, 9, 43) * W; if (hyp((x - 118) / 70, (y - 254) / 12) < 1) continue; flower(px, Math.round(x), Math.round(y), i); }
}
function volcano(px: Px, cx: number, top: number, w: number, s: number): void {
  for (let y = top; y < HOR; y++) { const k = (y - top) / (HOR - top), hw = 7 + w * Math.pow(k, 1.35) * 1.15; for (let x = Math.floor(cx - hw); x <= cx + hw; x++) { const u = (x - cx) / hw, r = n1(u * 9 + s, 51 + s) + n1(u * 23, 52) * 0.5, edge = (n1(y * 0.3, 53 + (u > 0 ? 1 : 0)) - 0.5) * 3; if (Math.abs(x - cx) > hw + edge) continue; let v = 1.1 + u * 1.5 + (r - 0.7) * 1.5 + k * 1.1; px.set(x, y, step(LAND, clamp(v, 0.3, 4.4), x, y)); } }
  // лава рукавами
  for (const [a, l] of [[-0.25, 0.8], [0.2, 1], [0.55, 0.55]] as const) for (let y = top - 1; y < top + (HOR - top) * l; y++) { const k = (y - top) / (HOR - top), x = cx + a * (5 + w * Math.pow(Math.max(0, k), 1.35)) + (n1(y * 0.12, 60 + s + a * 10) - 0.5) * 7 * k, ww = s === 1 ? 1.6 - k : 0.6; for (let i = -1; i <= 1; i++) if (Math.abs(i) <= ww) px.set(Math.round(x + i), y, i === 0 && k < 0.5 ? hex('#ffd884') : hex('#ff8850')); }
  // дым сносит к звезде
  for (let i = 0; i < 26; i++) { const k = i / 25, x = cx + k * k * 60 + (n1(i * 0.5, 70 + s) - 0.5) * 10, y = top - 2 - k * (s === 1 ? 60 : 26), r = (3 + k * 13) * (s === 1 ? 1 : 0.55); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const d = hyp(a, b * 1.15) + (n2((x + a) * 0.25, (y + b) * 0.25, 77) - 0.5) * 4; if (d > r) continue; const X = Math.round(x + a), Y = Math.round(y + b); if (h2(X, Y, 5) < (k - 0.75) * 2.4) continue; px.set(X, Y, step(SKY, clamp(1.6 + (a - b * -1) / r * 1 + (1 - k) * 1.3, 0.8, 5.6), X, Y)); } }
}
function redwood(px: Px, x: number, y: number, h: number, s: number): void {
  for (let i = 0; i < h; i++) { const w = i / h; px.set(x, y - i, LAND[0]); if (i < h * 0.3) px.set(x + 1, y - i, LAND[2]); if (i > h * 0.16) { const l = (1 - w) * h * 0.24 * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.85 + s))) + 0.6; for (let a = -l; a <= l; a++) { const X = Math.round(x + a), Y = Math.round(y - i + Math.abs(a) * 0.35); px.set(X, Y, a > l - 1.6 ? LAND[4] : a > l * 0.25 && bay(X, Y) > 0.5 ? LAND[2] : LAND[h2(X, Y, s) > 0.86 ? 1 : 0]); } } }
}
/** Папоротник-кустик: дуги с листочками. */
function tuft(px: Px, x: number, y: number, s: number, k: number): void { const n = 4 + (k % 3); for (let i = 0; i < n; i++) { const a = -1.15 + (i / (n - 1)) * 2.3 + (h2(i, k, 81) - 0.5) * 0.3; for (let j = 0; j <= s; j++) { const u = j / s, X = x + Math.sin(a) * j, Y = y - Math.cos(a) * j + u * u * s * 0.45 * Math.abs(a); P(px, X, Y, FERN[clamp(Math.floor(1 + u * 2.6 + (a > 0.2 ? 1 : 0)), 1, 5)]); if (j % 2 && s > 5) { P(px, X - 1, Y + 1, FERN[2]); P(px, X + 1, Y + 1, FERN[a > 0 ? 4 : 3]); } } } }
/** Саговник на переднем плане: толстый ствол и фонтан перистых листьев. */
function cycad(px: Px, x: number, y: number, s: number, k: number): void {
  const h = s * 0.42; for (let j = 0; j < h; j++) for (let i = -s * 0.14; i <= s * 0.14; i++) P(px, x + i, y - j, (Math.floor(i + 40) + Math.floor(j / 2)) % 3 === 0 ? LAND[0] : i > 0 ? LAND[3] : LAND[1]);
  for (let q = 0; q < 11; q++) { const a = -1.75 + (q / 10) * 3.5, L = s * (0.95 + h2(q, k, 83) * 0.3), lit = a > 0.1; for (let j = 0; j <= L; j++) { const u = j / L, X = x + Math.sin(a) * j, Y = y - h - Math.cos(a) * j * 0.9 + u * u * L * 0.55; P(px, X, Y, FERN[lit ? 5 : 3]); if (j > 2 && j % 2 === 0) { const l = Math.sin(u * 3) * s * 0.17 + 1; for (let m = 1; m <= l; m++) { P(px, X + Math.cos(a) * m * 0.8 + Math.sin(a) * m * 0.4, Y + m * 0.75, FERN[lit ? 4 : 2]); P(px, X - Math.cos(a) * m * 0.8 + Math.sin(a) * m * 0.4, Y + m * 0.75, FERN[lit ? 3 : 1]); } } } }
}
function flower(px: Px, x: number, y: number, i: number): void { const c = [C('#e8448c', '#ffa0b8'), C('#fff0d8', '#ffc870'), C('#c83c9c', '#ff88b8')][i % 3]; seg(px, x, y + 1, x, y + 4, FERN[3]); if (y > 250) { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px.set(x + a, y + b, c[0]); px.set(x + 1, y - 1, c[0]); px.set(x, y, c[1]); px.set(x + 1, y, c[1]); } else { px.set(x, y, c[0]); px.set(x + 1, y, c[1]); } }
function prints(px: Px): void { for (let i = 0; i < 4; i++) { const x = 14 + i * 21, y = 252 + (i % 2) * 7; for (const a of [-0.55, 0, 0.55]) for (let j = 2; j < 8; j++) { P(px, x + Math.cos(a) * j * 1.2, y + Math.sin(a) * j * 0.6, LAND[0]); P(px, x + Math.cos(a) * j * 1.2, y + Math.sin(a) * j * 0.6 + 1, LAND[4]); } } }
const TR = ['...................##...........', '..................####.....#...', '.......########...#####..##....', '....##############.######......', '..#######################......', '.##########################..#.', '##.########################.#..', '#...########################...', '....######################.#...', '....#####.######..####.........', '....###.....##....###..........', '....##......##.....##..........', '....##......##.....##..........'];
function trike(px: Px, x: number, y: number, s: number, c: RGB, lit: RGB): void { const h = TR.length, w = TR[0].length; for (let j = 0; j < h * s; j++) for (let i = 0; i < w * s; i++) { const a = Math.floor(i / s), b = Math.floor(j / s); if (TR[b]?.[a] !== '#') continue; const top = TR[Math.floor((j - 1) / s)]?.[a] !== '#'; px.set(Math.round(x + i), Math.round(y - h * s + j), top ? lit : c); if (j > h * s * 0.55) { const X = Math.round(x + i + Math.sin(j) * 1), Y = Math.round(y + (h * s - j) * 0.5); if ((X + Y) & 1) px.set(X, Y, c); } } }
export function ptero(px: Px, x: number, y: number, s: number, t = 0): void { const c = hex('#1c1048'); for (let i = -22 * s; i <= 22 * s; i++) { const u = Math.abs(i) / (22 * s), Y = y - Math.sin(u * 2.4) * 7 * s * Math.cos(t) + u * u * 5 * s + (i > 0 ? -u * 3 * s : 0), th = (1 - u) * 4.5 * s + 0.6; for (let j = 0; j < th; j++) P(px, x + i, Y + j, c); if (i > 0) P(px, x + i, Y - 1, hex('#f05c60')); } seg(px, x, y + 2, x + 9 * s, y - 2 * s, c, Math.max(1, 2 * s)); seg(px, x + 9 * s, y - 2 * s, x + 18 * s, y + 1 * s, c); seg(px, x + 8 * s, y - 2 * s, x + 4 * s, y - 6 * s, c); }
/** Звезда: четыре длинных луча, четыре коротких, круглая сердцевина. */
export function star(px: Px, x: number, y: number, s: number, t: number): void {
  const tw = 1 + Math.sin(t * 3) * 0.08, L = 26 * s * tw, l = 9 * s;
  for (let b = -Math.ceil(L); b <= L; b++) for (let a = -Math.ceil(L); a <= L; a++) { const A = Math.abs(a), Bb = Math.abs(b), d = hyp(a, b), cr = Math.min(A, Bb), ln = Math.max(A, Bb); let c: RGB | null = null; const w = 3.4 * s * Math.pow(Math.max(0, 1 - ln / L), 1.6); if (cr <= w) c = cr < w * 0.55 || ln < 8 * s ? MINT[4] : MINT[3]; else if (Math.abs(A - Bb) < 1.1 && d < l * 1.5) c = MINT[3]; if (d < 5.5 * s) c = MINT[4]; else if (d < 7.2 * s) c = c ?? MINT[3]; if (c) px.set(Math.round(x + a), Math.round(y + b), c); }
}
void mix; void B4; void H;
/** Она почти здесь: огненный камень в мятной оболочке. */
export const FALL: [number, number] = [240, 66];
const NIGHT = C('#180a2c', '#1c1048', '#34165c', '#5c2070', '#8c2c7c');
const DUO = C('#180a2c', '#1c2c64', '#1c6c94', '#30b4b4', '#84f4d0', '#e4fff0');
export function fall(px: Px, t: number): void {
  px.data.set(evening(px)[0]);
  const [cx, cy] = FALL, R0 = 33;
  for (let y = 0; y < CUT; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, l = (px.data[i] * 0.3 + px.data[i + 1] * 0.5 + px.data[i + 2] * 0.2) / 255, a = x - cx, b = y - cy, r = hyp(a, b), an = Math.atan2(b, a), ray = Math.sin(an * 17) * 0.5 + Math.sin(an * 29 + 2) * 0.35;
    const sky = y < HOR && air![i] === px.data[i] && air![i + 1] === px.data[i + 1] && air![i + 2] === px.data[i + 2];
    if (y < HOR) { const v = 4.9 - (r - R0) / 25 + ray * clamp((r - 44) / 60) * 1.0; if (sky) { const w = clamp(v, 0.5, 5); px.set(x, y, v < 0.6 + bay(x, y) * 1.4 ? NIGHT[clamp(Math.floor(l * 7), 0, 4)] : step(DUO, w, x, y)); continue; } }
    if (1.55 - r / 200 > bay(x, y)) px.set(x, y, DUO[clamp(Math.floor(l * 6.2 + (y > HOR && l > 0.35 ? 0.9 : 0)), 0, 5)]);
  }
  // хвост огня назад и вверх
  for (let k = 0; k < 300; k++) { const u = h2(k, 1, 401), s = (h2(k, 2, 401) - 0.5) * 2, d = u * 95, x = cx + d * 0.72 - s * (24 - u * 12) * 0.7, y = cy - d * 0.7 - s * (24 - u * 12) * 0.7, L = 9 + h2(k, 3, 401) * 14; seg(px, x, y, x + L * 0.72, y - L * 0.7, Math.abs(s) < 0.35 ? WHT : Math.abs(s) < 0.7 ? hex('#fff098') : hex('#ff8850')); }
  for (let b = -R0 - 9; b <= R0 + 9; b++) for (let a = -R0 - 9; a <= R0 + 9; a++) {
    const x = cx + a, y = cy + b, an = Math.atan2(b, a), front = (-a + b) / 1.414, rr = R0 - 7 + (n1((an + 3.2) * 2.2, 411) - 0.5) * 9 + (n1((an + 3.2) * 6, 412) - 0.5) * 3, r = hyp(a, b); if (front > 0 && r > rr && r < rr + 8 + Math.sin(an * 19) * 1.5) { px.set(x, y, r < rr + 3 ? WHT : r < rr + 5.5 ? MINT[3] : MINT[2]); continue; } if (r > rr) { if (r < rr + 3) px.set(x, y, hex('#fff098')); continue; }
    const cr = [[-7, 2, 7], [9, -8, 5], [6, 11, 6], [-9, -14, 4], [-14, 13, 3.4]].map(([p, q, w]) => hyp(a - p, b - q) - w).reduce((p, q) => (Math.abs(p) < Math.abs(q) ? p : q)), [e] = cells(a + 90, b + 90, 12, 413); let v = 2.2 + front / 11 + (n2(a * 0.2 + 20, b * 0.2 + 20, 414) - 0.5) * 1.5; if (cr < 0) v -= 1.5; else if (cr < 1.6) v += 1.2; px.set(x, y, e < 1.1 && cr > 1 ? hex('#ffd884') : e < 2 && cr > 1 ? hex('#ff8850') : step(C('#2c1238', '#5c2444', '#a04058', '#3c8c9c', '#84f4d0', '#e4fff0'), clamp(v, 0, 5), Math.floor(x), Math.floor(y)));
  }
  void t;
}
/** Живое вокруг неё: пламя хвоста, искры и листья летят навстречу. */
export function storm(px: Px, t: number, g: number): void {
  const [cx, cy] = FALL; for (let k = 0; k < 70 * g; k++) { const u = (h2(k, 1, 401) + t * (0.5 + h2(k, 4, 401) * 0.5)) % 1, s = (h2(k, 2, 401) - 0.5) * 2, d = 26 + u * 80, x = cx + d * 0.72 - s * (24 - u * 12) * 0.7, y = cy - d * 0.7 - s * (24 - u * 12) * 0.7, L = 5 + h2(k, 3, 401) * 9; seg(px, x, y, x + L * 0.72, y - L * 0.7, u < 0.3 ? WHT : u < 0.6 ? hex('#fff098') : hex('#ff8850'), k % 3 ? 1 : 2); }
  for (let k = 0; k < 80 * g; k++) { const v = 30 + h2(k, 4, 421) * 60, x = ((((h2(k, 1, 421) * W - t * v) % W) + W) % W), y = 60 + h2(k, 2, 421) * 200 + Math.sin(t * 2 + k) * 5, L = 2 + h2(k, 3, 421) * 6, c = [MINT[3], hex('#ff8850'), hex('#fff098'), hex('#e83450')][k % 4]; if (hyp(x - cx, y - cy) < 52) continue; seg(px, x, y, x - L, y + L * 0.35, c, k % 5 === 0 ? 2 : 1); }
}
const WHT = hex('#ffffff');
