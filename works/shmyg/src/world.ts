// Место: Колыбельная долина. Она же кровать: холмы — лоскутные одеяла, луг — вязаный плед, по краям столбики с шарами, луна — ночник на нитке.
// Круг фона — 4 секунды: качаются звёзды на нитках, дышат спящие овцы, мерцают светлячки.
import { basis, CAM, clamp, cone, draw, ell, GND, H, hex, hyp, mix, outlines, project, Px, RAY, shape, ShadowMap, W, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';

export const ROUND = 4, UP = 360; // UP — сколько неба запасено над кадром
export const TAU = Math.PI * 2, R = (...h: string[]): RGB[] => h.map(hex);
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const ramp = (r: RGB[], v: number, x: number, y: number, d = 0.8): RGB => r[clamp(Math.floor(v + (bay(x, y) - 0.5) * d), 0, r.length - 1)];
export const star = (u: number, w: number, r: number): boolean => { const a = Math.atan2(w, u) - Math.PI / 2, k = Math.abs(((a / TAU * 5) % 1 + 1.5) % 1 - 0.5) * 2; return hyp(u, w) < r * 0.4 / (0.4 + 0.6 * k); };
export const SKY = R('#120c34', '#1b1450', '#2a1d6e', '#43298c', '#6a3aa0', '#9a4fa8', '#d070a4', '#f59aa0');
export const MOON = R('#c8782c', '#f2b23c', '#ffdc6e', '#fff4b8', '#ffffff'), CREAM = R('#a88cc0', '#e2cbe0', '#fff0e2', '#ffffff');
export const WOOD = R('#3a1744', '#6a2c50', '#a04a4c', '#d9804a', '#ffc07a');
const THREAD = hex('#ffe9c4'), KNIT = R('#0e3a4c', '#14565e', '#1f7a6e', '#37a07a', '#74cc8c');
/** Лоскуты: [тень, полутень, цвет, свет]. */
const PATCH: RGB[][] = [R('#4a1a5e', '#7a2a78', '#b0418c', '#e4699e'), R('#1c2a70', '#2a4494', '#3f6cbc', '#6ea0e0'), R('#123f5c', '#1a6474', '#2a9088', '#62c4a4'), R('#5c2458', '#983e60', '#dc6a60', '#ffa27a'), R('#3a2478', '#5a38a0', '#8456c8', '#b48cec'), R('#6a3a50', '#b06848', '#eaa04c', '#ffd488')];
export const LUNA = { x: 74, y: 64, r: 38 };
/** Гребни одеял: 0 — дальнее, 1 — среднее (это он, кит), 2 — ближнее. */
export const ridge = (k: number, x: number): number => k === 0 ? 122 - Math.sin(x * 0.0135 + 0.4) * 15 - Math.sin(x * 0.031 + 2) * 5
  : k === 1 ? 156 - 34 * Math.exp(-(((x - 262) / 74) ** 2)) - 20 * Math.exp(-(((x - 346) / 40) ** 2)) - Math.sin(x * 0.02) * 3
  : 176 - Math.sin(x * 0.012 + 2.2) * 9 - Math.sin(x * 0.027) * 3;
/** Одеяло: клетка с уголками, швы крестиком, пуговицы, у каждого лоскута свой узор. */
export function quilt(u: number, v: number, light: number, x: number, y: number, seed: number, dim = 0): RGB {
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = h2(i * 7 + seed, j * 13 + seed), P = PATCH[Math.floor(n * 5.99)], e = Math.min(a, 1 - a, b, 1 - b);
  if (hyp(Math.min(a, 1 - a), Math.min(b, 1 - b)) < 0.1) return MOON[1 + (a + b < 1 ? 1 : 0)];
  let l = light + (e < 0.12 ? -0.9 : 0.25) + (1 - Math.abs(a - 0.5) - Math.abs(b - 0.5)) * 0.5 - dim;
  const q = Math.floor(n * 97) % 5; if (e > 0.2) { if (q === 0 && hyp((a * 3) % 1 - 0.5, (b * 3) % 1 - 0.5) < 0.24) l += 0.9; if (q === 1 && Math.sin((a + b) * 19) > 0.35) l += 0.7; if (q === 2 && star(a - 0.5, 0.5 - b, 0.34)) l += 1.1; if (q === 3 && Math.sin(a * 25) > 0.5) l -= 0.6; }
  if (e > 0.055 && e < 0.1 && ((Math.min(a, 1 - a) < Math.min(b, 1 - b) ? b : a) * 6) % 1 < 0.5) return THREAD;
  return ramp(P, l, x, y, 0.7);
}
function hillAt(k: number, x: number, y: number, top: number): RGB {
  const d = y - top, sl = ridge(k, x + 3) - ridge(k, x - 3), S = [15, 27, 34][k], p = 1 + d * 0.011, u = (x - 200) / (S * p) + 40 + k * 0.4, v = Math.sqrt(d + 1) * [1.0, 0.72, 0.62][k] * 0.55;
  if (d < 1.6) return k === 2 ? MOON[2] : MOON[1];
  return quilt(u, v, 2.5 + sl * 0.22 - d * [0.05, 0.026, 0.02][k], x, y, k * 31 + 5, [0.55, 0.15, 0][k]);
}
export const FLOOR = -92; // где кончается луг
export const INKW = hex('#1d1040');
function furniture(): { prims: Prim[]; ink: RGB }[] {
  const out: { prims: Prim[]; ink: RGB }[] = [], b = basis(0), W4 = WOOD as Ramp, G = MOON as Ramp;
  for (const s of [-1, 1]) { const x = s * 116, y = -34, p: Prim[] = [cone([x, y, 0], [x, y, 66], 7, 6, W4)]; for (const [z, r] of [[8, 9], [30, 8.4], [36, 9.4], [42, 8.4], [64, 9.6]]) p.push(ell([x, y, z], b, [r, r, 3.4], W4)); p.push(ell([x, y, 78], b, [11.5, 11.5, 11.5], G)); out.push({ prims: p, ink: INKW }); }
  // подушка-пригорок
  out.push({ ink: INKW, prims: [{ ...shape([-84, 2, 9], basis(0.35, 0, 0.06), 34, (x, y, z) => { const e = 1 - Math.pow(clamp(Math.abs(x) / 17), 3) * 0.45 - Math.pow(clamp(Math.abs(y) / 25), 3) * 0.5; return Math.max(Math.abs(x) - 17, Math.abs(y) - 25, Math.abs(z) - 10 * e) * 0.55; }, PATCH[4] as Ramp, (q) => (Math.abs(Math.abs(q[0]) - 14.6) < 0.7 && q[2] > 0 ? THREAD : Math.sin(q[1] * 0.75) > 0.55 && q[2] > -2 ? CREAM as Ramp : null)) }] });
  return out;
}
/** Вязаный плед: косички рядами. */
function knit(gx: number, gy: number, x: number, y: number): RGB {
  const S = 5.2, r = Math.floor(gy / S), f = gy / S - r, c = gx / S + (r & 1) * 0.5, i = Math.floor(c), a = Math.abs(c - i - 0.5) * 2, ch = Math.abs(f - 0.25 - a * 0.5), pool = 1 - hyp((gx - 0) / 100, (gy - 6) / 60);
  let l = 1.25 + pool * 1.5 - (ch > 0.3 ? 0.9 : 0) - clamp((-gy - 50) / 60) * 0.4 - clamp((gy - 30) / 40) * 0.8;
  if ((r % 7 + 7) % 7 === 3) { const k = ((i % 4) + 4) % 4; if (k < 2) return ramp(PATCH[4], 0.8 + pool * 1.6 - (ch > 0.3 ? 0.8 : 0), x, y, 0.7); }
  return ramp(KNIT, l, x, y, 0.7);
}
export const POPPY: V3[] = [[-46, -44, 0], [-28, -58, 0], [18, -62, 0], [44, 30, 0], [-34, 44, 0], [82, 26, 0], [96, 4, 0], [-70, 38, 0]];
/** Овца на дальнем одеяле. */
const DOZE: [number, number, number][] = [[62, 0, 1], [150, 0, 1.1], [338, 0, 0.9], [122, 2, 1.5], [30, 2, 1.3]];
export class Place {
  base = new Uint32Array(W * (H + UP)); bare = new Uint32Array(W * (H + UP)); z = new Float32Array(W * H).fill(1e9); floor = new Uint8Array(W * H);
  constructor() {
    const px = new Px(); px.z.fill(1e9); const S32 = (c: RGB) => (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0];
    const sky = (x: number, y: number): RGB => { const w = Math.sin(x * 0.021 + y * 0.03) * 0.3 + Math.sin(x * 0.009 - y * 0.02 + 1) * 0.35, m = hyp((x - LUNA.x) / 1.25, y - LUNA.y); return ramp(SKY, 1.1 + clamp((y + 30) / 160) * 4.6 + w + Math.max(0, 1 - m / 92) * 1.5 - clamp(-y / 300) * 1.1, x, y); };
    for (let y = -UP; y < 0; y++) for (let x = 0; x < W; x++) { const s = h2(x, y + 900); this.base[(y + UP) * W + x] = this.bare[(y + UP) * W + x] = S32(s > 0.996 ? (s > 0.9985 ? CREAM[3] : SKY[6]) : sky(x, y)); }
    const paintAll = (whale: boolean) => {
      px.z.fill(1e9); px.obj.fill(0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, gx = GND[i * 2], gy = GND[i * 2 + 1], fl = gy > FLOOR + Math.sin(gx * 0.05) * 6;
        if (fl) { px.set(x, y, gy < FLOOR + 3.4 + Math.sin(gx * 0.05) * 6 ? THREAD : knit(gx, gy, x, y)); this.floor[i] = 1; continue; }
        let c: RGB | null = null; for (const k of [2, 1, 0]) { if (k === 1 && !whale) continue; const t = ridge(k, x); if (y >= t) { c = hillAt(k, x, y, t); break; } }
        if (!c) { const s = h2(x, y + 900); c = s > 0.9965 && y < 90 ? CREAM[s > 0.9985 ? 3 : 1] : sky(x, y); } px.set(x, y, c);
      }
      if (whale) { // подсказка: у среднего холма вышит закрытый глаз и улыбка
        for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI, x = 214 - Math.cos(a) * 9, y = 147 + Math.sin(a) * 5; px.set(Math.round(x), Math.round(y), INKW); px.set(Math.round(x), Math.round(y) + 1, INKW); if (k % 5 === 0) for (let e = 1; e < 4; e++) px.set(Math.round(x - Math.cos(a) * e), Math.round(y + e), INKW); }
      }
      const f = furniture(), sm = new ShadowMap(); sm.build(f.flatMap((b) => b.prims));
      for (let i = 0; i < W * H; i++) if (this.floor[i] && sm.hit(GND[i * 2], GND[i * 2 + 1], 0.1, 0.5)) { const d = i * 4; px.data[d] *= SHADE[0]; px.data[d + 1] *= SHADE[1]; px.data[d + 2] *= SHADE[2]; }
      f.forEach((b, i) => draw(px, b.prims, 1 + i, b.ink, sm)); outlines(px); // ночник освещает левый столбик сам
      return new Uint32Array(px.data.buffer);
    };
    this.bare.set(paintAll(false), UP * W); this.base.set(paintAll(true), UP * W); this.z.set(px.z); for (let i = 0; i < W * H; i++) if (this.z[i] < 1e8) this.floor[i] = 0; // на мебель тень с пола не ложится
    for (let x = 0; x < W; x++) for (let y = Math.ceil(ridge(2, x)); y < H; y++) { const i = y * W + x; if (this.floor[i] || this.z[i] < 1e8) continue; this.z[i] = (-120 - CAM[1]) / RAY[i * 3 + 1]; }
  }
  /** drop — на сколько точек земля ушла вниз (мы взлетели); whale — на месте ли холм-кит; m — лицо луны. */
  paint(px: Px, t: number, drop = 0, whale = true, m: MoonFace = SLEEP, dim = 0, mv: [number, number] = [0, 0]): void {
    const d = Math.round(clamp(drop, 0, UP)), src = whale ? this.base : this.bare; new Uint32Array(px.data.buffer).set(src.subarray((UP - d) * W, (UP - d + H) * W)); if (d) { px.z.fill(1e9); if (d < H) px.z.set(this.z.subarray(0, (H - d) * W), d * W); } else px.z.set(this.z);
    const a = t / ROUND * TAU;
    for (let i = 0; i < 34; i++) { const x = Math.floor(h2(i, 3) * W), y = Math.floor(h2(i, 4) * 96) + d; if (hyp(x - LUNA.x, y - d - LUNA.y) < 42 || y >= H) continue; const q = Math.sin(a * (1 + (i & 1)) + i * 2.1); if (q > 0) { px.set(x, y, CREAM[3]); if (q > 0.75 && i % 3 === 0) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set(x + u, y + v, SKY[6]); } }
    // звёзды на нитках
    for (const [x, l, r, p] of [[150, 40, 6, 0], [186, 22, 4.6, 1.3], [236, 52, 7, 2.2], [286, 28, 5, 3.4], [334, 58, 6.4, 4.4], [372, 30, 4.6, 5.2], [22, 20, 4.4, 2.9]]) { const s = Math.sin(a + p) * 2.4; for (let y = 0; y < l; y++) px.set(Math.round(x + s * (y / l) ** 2), y + d - 0, SKY[6]); for (let y = -d; y < 0; y++) if (y > -70 || (y & 3) === 0) px.set(Math.round(x), y + d, SKY[y > -40 ? 6 : y > -70 ? 5 : 3]); const X = Math.round(x + s), Y = Math.round(l + r) + d; for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { const k = star(u, -v, r + 1.6); if (k) px.set(X + u, Y + v, star(u, -v, r) ? MOON[u + v < -1 ? 3 : u + v < 4 ? 2 : 1] : WOOD[1]); } }
    // спящие овцы на холмах
    if (d < H) DOZE.forEach(([x, k, s], i) => { const y0 = ridge(k, x) + 1 + d, br = Math.sin(a + i) * 0.5; doze(px, x, y0, 6 * s, br, i); if (i !== 1) return; });
    // ночник
    const X = LUNA.x + Math.sin(a) * 1.6 + mv[0], Y = LUNA.y + d + mv[1]; for (let y = Math.max(0, d - 80); y < Y - 30; y++) px.set(Math.round(LUNA.x + 6 + (Math.sin(a) * 1.6 + mv[0]) * y / Y), y, SKY[7]);
    nightlight(px, X, Y, LUNA.r, m, dim);
    for (let i = 0; i < 9; i++) { const p = a + i * 2.4, x = Math.round(h2(i, 51) * W + Math.sin(p) * 9), y = Math.round(186 + h2(i, 52) * 70 + Math.sin(p * 2 + 1) * 5) + d; if (Math.sin(p * 1 + i) > -0.35 && y < H - 1) { px.set(x, y, MOON[3]); px.set(x + 1, y, MOON[2]); px.set(x, y + 1, MOON[2]); } }
  }
}
export interface MoonFace { l: number; r: number; mouth: number; look: number }
export const SLEEP: MoonFace = { l: 0, r: 0, mouth: 0, look: 0 };
/** Луна-ночник: полумесяц с лицом. l, r — раскрыт ли глаз, mouth — зевает. */
export function nightlight(px: Px, X: number, Y: number, r: number, m: MoonFace, dim = 0): void {
  for (let y = Math.floor(Y - r); y <= Y + r; y++) for (let x = Math.floor(X - r); x <= X + r; x++) {
    const u = (x - X) / r, v = (y - Y) / r, d = hyp(u, v); if (d > 1) continue; const cut = hyp(u - 0.52, v + 0.1) - 0.72; if (cut < 0) { continue; }
    let k = 3.3 - (u + 0.6) * 1.1 - v * 0.7 - dim * 2; if (d > 0.93 || cut < 0.045) k = 1; if (hyp(u + 0.2, v - 0.78) < 0.09 || hyp(u + 0.5, v + 0.62) < 0.1) k -= 1; px.set(x, y, ramp(MOON, k, x, y));
  }
  const E = (cx: number, cy: number, o: number) => { const w = r * 0.13; for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) { const a = u / w, b = v / w, x = Math.round(X + cx * r) + u, y = Math.round(Y + cy * r) + v; if (o > 0.2) { if (hyp(a, b / Math.max(0.3, o)) < 1.15) px.set(x, y, hyp(a, b / Math.max(0.3, o)) > 0.85 ? WOOD[0] : hyp(a - m.look * 0.4, b) < 0.55 ? INKW : CREAM[3]); } else if (Math.abs(b - 0.35 + a * a * 0.5) < 0.2 && Math.abs(a) < 1.15) px.set(x, y, WOOD[0]); } };
  E(-0.52, -0.12, m.l); E(-0.2, -0.02 + 0.02, 0 + m.r); const mw = r * (0.11 + m.mouth * 0.05), mh = r * (0.02 + m.mouth * 0.17), mx = X - 0.36 * r, my = Y + 0.36 * r;
  for (let v = -9; v <= 9; v++) for (let u = -9; u <= 9; u++) { const x = Math.round(mx) + u, y = Math.round(my) + v; if (m.mouth > 0.1 ? hyp(u / mw, v / mh) < 1 : Math.abs(v - (u * u) * -0.08 - 1) < 0.7 && Math.abs(u) < 5) px.set(x, y, WOOD[m.mouth > 0.1 && v > mh * 0.3 ? 2 : 0]); }
  for (const [cx, cy] of [[-0.66, 0.14], [-0.12, 0.24]]) for (let v = -3; v <= 3; v++) for (let u = -4; u <= 4; u++) if (hyp(u / 4, v / 2.6) < 1 && hyp(cx + u / r - 0.52, cy + v / r + 0.1) > 0.76) px.set(Math.round(X + cx * r) + u, Math.round(Y + cy * r) + v, PATCH[3][3]);
}
function doze(px: Px, x: number, y: number, r: number, br: number, i: number): void {
  const s = i & 1 ? -1 : 1; for (let v = -Math.ceil(r * 1.6); v <= 2; v++) for (let u = -Math.ceil(r * 2.2); u <= Math.ceil(r * 2.2); u++) {
    const X = u / r, Z = -v / r, w = Math.min(...[[-0.8, 0.45, 0.62], [0, 0.7 + br * 0.1, 0.8], [0.75, 0.5, 0.62]].map(([a, b, q]) => hyp(X - a, Z - b) - q)), h = hyp((X * s - 1.35) / 0.5, (Z - 0.35) / 0.42) - 1, py = Math.round(y) + v, pxx = Math.round(x) + u; if (Z < -0.1 || py >= H || py < 0) continue;
    if (h < 0) px.set(pxx, py, h > -0.4 ? INKW : hex('#5a2f6e')); else if (w < 0) px.set(pxx, py, w > -0.16 ? INKW : CREAM[X * -0.5 + Z > 0.7 ? 3 : X * -0.5 + Z > 0.2 ? 2 : 1]);
  }
}
export const SHADE: RGB = [0.56, 0.5, 0.72];
void mix; void project;
