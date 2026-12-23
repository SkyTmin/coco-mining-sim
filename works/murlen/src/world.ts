// Место: старый шатёр, сцена уходит далеко вглубь: дорожка с ракушками рампы бежит от стекла к занавесу. Полосы купола сходятся к круглому окну, в окне огромная луна; багровый занавес, медовые доски, рампа-ракушки.
// Круг фона — 4 секунды: бегут лампочки, качаются трапеция и флажки, мигают звёзды.
import { basis, clamp, cone, draw, ell, GND, H, hex, hyp, len, mix, outlines, project, Px, RAY, shape, ShadowMap, sub, CAM, W, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { LOOK } from './look';

export const ROUND = 4;
/** Где он стоит: точка экрана, в старых координатах эффектов вдвое меньше. */
export const HOME: [number, number] = [142, 316], FEET: [number, number] = [71, 158];
const TAU = Math.PI * 2, R = (...h: string[]): RGB[] => h.map(hex);
export const RED = R('#3d0522', '#6e0a2c', '#a81432', '#dc2f3c', '#ff6a55'), CREAM = R('#7a2f3a', '#b8604a', '#e8a868', '#ffdc9c', '#fff3cf');
export const GOLD = R('#7a3208', '#c9761a', '#ffb92e', '#ffe58a', '#ffffff'), WOOD = R('#4a1626', '#7d2f22', '#b05a26', '#d98a38', '#f5b95c'), NIGHTS = R('#062a3e', '#0a4258', '#11667a', '#1f93a0', '#5fd0c4');
const MOON = R('#d9b877', '#f3dda0', '#fff3cc', '#ffffff'), DARK = R('#1c0418', '#2c0820');
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ramp = (r: RGB[], v: number, x: number, y: number): RGB => r[clamp(Math.floor(v + (bay(x, y) - 0.5) * 0.9), 0, r.length - 1)];

/** Пятиконечная звезда радиуса r: 1 внутри, 0 снаружи. */
export const star = (u: number, w: number, r: number): boolean => { const a = Math.atan2(w, u) - Math.PI / 2, k = Math.abs(((a / TAU * 5) % 1 + 1.5) % 1 - 0.5) * 2, d = hyp(u, w); return d < r * 0.4 / (0.4 + (1 - 0.4) * k) ; };
export const EYE = { x: 160, y: 78, rx: 66, ry: 58 }; // окно купола
export const LUNA = { x: 165, y: 82, r: 45 };
export const WALL = -330; // задник
export const TABLE: V3 = [-100, -46, 0], PODIUM: V3 = [62, -196, 0];
/** Ракушки рампы: две дорожки огней от стекла до занавеса. */
export const SHELLS: V3[] = [22, -20, -66, -116, -170, -228, -290].flatMap((y) => [[-62, y, 0], [62, y, 0]] as V3[]);
/** Круг, в котором он дома: середина и радиус каймы. */
const RING: [number, number] = [-6, 50];

/** Луна: бледный диск с морями. dx, dy, r — чтобы она могла сойти вниз. */
export function moon(px: Px, X: number, Y: number, r: number, set: (x: number, y: number, c: RGB) => void): void {
  void px;
  for (let y = Math.floor(Y - r); y <= Y + r; y++) for (let x = Math.floor(X - r); x <= X + r; x++) {
    const u = (x - X) / r, v = (y - Y) / r, d = hyp(u, v); if (d > 1) continue;
    let k = 2.9 - d * 0.8 - (u + v) * 0.55;
    for (const [a, b, q] of [[-0.42, -0.2, 0.26], [0.1, -0.5, 0.17], [0.38, 0.05, 0.22], [-0.12, 0.42, 0.24], [0.52, 0.5, 0.12], [-0.62, 0.3, 0.12]]) { const e = hyp(u - a, v - b); if (e < q) k -= e > q * 0.78 && u + v > a + b ? -0.4 : 1; }
    set(x, y, ramp(MOON, k, x, y));
  }
}
const inEye = (x: number, y: number) => hyp((x - EYE.x) / EYE.rx, (y - EYE.y) / EYE.ry);
/** Полосы купола: клинья от окна. */
function dome(x: number, y: number): RGB {
  const dx = (x - EYE.x) / EYE.rx, dy = (y - EYE.y) / EYE.ry, a = Math.atan2(dy, dx), d = hyp(dx, dy), n = 24, f = (a / TAU + 0.5) * n + Math.sin(d * 1.2) * 0.12, w = f - Math.floor(f), odd = Math.floor(f) & 1;
  let v = 3.7 - (d - 1) * 1.55 - Math.abs(w - 0.5) * 1.1; if (Math.abs(d % 0.62 - 0.3) < 0.02 && d > 1.2) v -= 0.8;
  if (w < 0.05) return DARK[1];
  return ramp(odd ? CREAM : RED, v - (odd ? 0.5 : 0.1), x, y);
}
/** Занавес: складки и свет рампы снизу. X, Z — точка задника. */
function curtain(X: number, Z: number, x: number, y: number): RGB {
  const s = Math.sin(X * 0.27 + Math.sin(X * 0.07) * 1.7) + 0.5 * Math.sin(X * 0.61 + 1.3), warm = Math.exp(-((X - 6) ** 2) / 14000) * 0.9;
  let v = 1.25 + s * 0.85 + warm - clamp((Z - 46) / 60) * 1.0 - clamp(1 - Z / 14) * 0.9;
  if (Z < 12 && Z > 8) return ramp(GOLD, 0.6 + s * 0.7 + warm, x, y); if (Z < 8 && Z > 3) return (Math.floor(X * 0.9) & 1) ? RED[0] : ramp(GOLD, 0.4 + s * 0.6 + warm, x, y);
  // вышитые звёзды
  const cx = Math.round(X / 40), u = X - cx * 40, w = Z - 30 - (cx & 1) * 16;
  if (star(u, w, 7)) return ramp(GOLD, 0.2 + v * 0.55, x, y);
  return ramp(RED, v, x, y);
}
/** Доски сцены. */
function boards(X: number, Y: number, x: number, y: number): RGB {
  const bw = 15, b = Math.floor((X + 400) / bw), f = (X + 400) / bw - b, jo = ((Y + h2(b, 3) * 90 + 1800) % 90) / 90, dy = Y - RING[1] * 0 - RING[0], r = hyp(X, dy), Q = RING[1];
  const way = 1 - clamp((Math.abs(X) - 52) / 26), far = clamp((-Y - 60) / 270), lit = Math.max(1 - clamp((hyp(X - 6, dy) - 46) / 40), way * (0.72 - 0.3 * far)), g = h2(Math.floor(X * 0.8), Math.floor(Y / 9)) * 0.7 + h2(b, Math.floor((Y + 1800) / 90 + 5)) * 0.7;
  let v = 0.5 + g * 0.8 * (1 - 0.4 * far) + lit * 1.75 + clamp((Y + 60) / 130) * 0.3 - clamp((-Y - 270) / 60) * 0.7;
  if (f < 0.07 || jo < 0.02) v -= 1.7 * (1 - 0.5 * far);
  if (r > Q && r < Q + 6) return ramp(GOLD, 0.3 + lit * 1.6 + g * 0.5, x, y); if (r > Q + 6 && r < Q + 12) return ramp(RED, 0.9 + lit + g * 0.5, x, y);
  // звезда в центре круга
  const a = Math.atan2(dy, X), k = ((a + Math.PI / 2) / TAU * 5 % 1 + 1) % 1, q = Math.abs(k - 0.5) * 2, st = 19 / (0.42 + (1 - q) * 0.62);
  if (r < st) return ramp(r > st - 2.8 ? GOLD : RED, (r > st - 2.8 ? 0.9 : 1.1) + lit * 0.9 + g * 0.6 - (f < 0.07 ? 0.8 : 0), x, y);
  // ковровая дорожка от круга к занавесу
  if (Y < RING[0] && r > Q + 12 && Math.abs(X) < 19) { const e = Math.abs(X), w = Math.abs(((Y + 1800) % 34) - 17); return e > 15.4 ? ramp(GOLD, 0.6 + lit * 1.5 + g * 0.3, x, y) : e < 5.5 && e + w < 7 ? ramp(GOLD, 0.6 + lit * 1.4, x, y) : ramp(RED, 0.7 + lit * 1.3 + g * 0.4, x, y); }
  return ramp(WOOD, v, x, y);
}
const TEAL: Ramp = R('#04323a', '#0a6058', '#149a78', '#5fdc9c'), IRON: Ramp = R('#2b0c22', '#5a1a30', '#8a3038', '#c45a48');
/** Стол фокусника, сундук, клетка, ворох реквизита: стоят на месте. */
export function furniture(): { ink: RGB; prims: Prim[] }[] {
  const m = basis(Math.PI / 2), T = TABLE, out: { ink: RGB; prims: Prim[] }[] = [], ink = hex('#1a0418');
  const skirt = shape([T[0], T[1], 24], m, 34, (x, y, z) => { const a = Math.atan2(y, x), r = hyp(x, y), h = clamp((22 - z) / 40), R0 = 18 + h * (3.2 + 2.0 * Math.sin(a * 9) + 1.2 * Math.sin(a * 4 + 1)); return Math.max(r - R0, z - 21, -z - 17 - 3 * Math.sin(a * 9)) * 0.62; }, TEAL, (q) => { if (q[2] > 20.2) { const r = hyp(q[0], q[1]); return r > 15.6 ? GOLD as Ramp : Math.abs(r - 11.5) < 0.7 ? GOLD[2] : null; } const a = Math.atan2(q[1], q[0]) * 3.2, z = q[2], lo = -17 - 3 * Math.sin(Math.atan2(q[1], q[0]) * 9); if (z < lo + 4.4) return (Math.floor(a * 8 + 50) & 1) ? GOLD as Ramp : TEAL; if (z > 14 && z < 16.4) return GOLD as Ramp; const cx = Math.round(a), u = (a - cx) * 9, w = z - 0.5 - (cx & 1) * 6, _ = 0; void _; return star(u, w, 4) ? GOLD as Ramp : null; });
  out.push({ ink, prims: [{ ...skirt, g: 'стол' }, { ...cone([T[0], T[1], 0], [T[0], T[1], 14], 5, 4, GOLD as Ramp), g: 'стол' }] });
  // подставка под цилиндр
  // сундук справа и клетка на нём
  const S: V3 = [104, -66, 0], b = basis(Math.PI / 2 + 0.3);
  const box = (c: V3, h: V3, mat: Ramp, dec?: Prim['dec'], e = 1.6): Prim => shape(c, b, hyp(h[0], h[1], h[2]) + 2, (x, y, z) => { const X = Math.abs(x) - h[0] + e, Y = Math.abs(y) - h[1] + e, Z = Math.abs(z) - h[2] + e; return Math.min(Math.max(X, Y, Z), 0) + hyp(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) - e; }, mat, dec);
  out.push({ ink, prims: [box([S[0], S[1], 17], [17, 27, 16], IRON, (q) => { if (Math.abs(q[2] - 5) < 0.6) return hex('#1a0418'); if (Math.abs(Math.abs(q[1]) - 15) < 2 || Math.abs(q[1]) > 24.6 || q[2] < -13.4 || q[2] > 13.6) return GOLD as Ramp; if (q[0] > 14 && star(q[1], q[2] + 3, 8)) return CREAM as Ramp; return Math.sin(q[2] * 1.4 + Math.sin(q[1] * 0.3)) > 0.9 ? IRON[0] : null; }), { ...ell([S[0] - 5, S[1] + 18.5, 22], b, [1.6, 4, 4.6], GOLD as Ramp) }] });
  const C: V3 = [S[0] + 2, S[1] - 2, 34], cage: Prim[] = [{ ...cone([C[0], C[1], C[2]], [C[0], C[1], C[2] + 1.5], 15, 15, GOLD as Ramp) }];
  cage[0] = shape([C[0], C[1], C[2] + 1.4], m, 18, (x, y, z) => Math.max(hyp(x, y) - 15.5, Math.abs(z) - 1.6), GOLD as Ramp);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a) * 14, s = Math.sin(a) * 14, up: V3 = [C[0] + c, C[1] + s, C[2] + 25]; cage.push(cone([C[0] + c, C[1] + s, C[2] + 2], up, 0.6, 0.6, GOLD as Ramp)); let p = up; for (let k = 1; k <= 4; k++) { const t = k / 4 * Math.PI / 2, q: V3 = [C[0] + c * Math.cos(t), C[1] + s * Math.cos(t), C[2] + 25 + Math.sin(t) * 13]; cage.push(cone(p, q, 0.6, 0.6, GOLD as Ramp)); p = q; } }
  for (const z of [13, 25]) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, e = (i + 1) / 16 * TAU; cage.push(cone([C[0] + Math.cos(a) * 14, C[1] + Math.sin(a) * 14, C[2] + z], [C[0] + Math.cos(e) * 14, C[1] + Math.sin(e) * 14, C[2] + z], 0.8, 0.8, GOLD as Ramp)); }
  cage.push(ell([C[0], C[1], C[2] + 40], m, [2.6, 2.6, 2.6], GOLD as Ramp), cone([C[0] - 8, C[1], C[2] + 15], [C[0] + 8, C[1], C[2] + 15], 0.9, 0.9, WOOD as Ramp));
  out.push({ ink: hex('#5a1c10'), prims: cage });
  // мачты по краям и жонглёрские шары, обруч
  for (const s of [-1, 1]) { const X = s * 112; out.push({ ink, prims: [shape([X, -252, 110], m, 135, (x, y, z) => Math.max(hyp(x, y) - 6 - (z < -96 ? 4 : z > -98 && z < -93 ? 2 : 0), Math.abs(z) - 110) * 0.8, CREAM as Ramp, (q) => (((q[2] * 0.075 + Math.atan2(q[1], q[0]) / TAU) % 1 + 1) % 1 < 0.42 ? RED as Ramp : q[2] < -92 ? GOLD as Ramp : null))] }); }
  const ball = (c: V3, r: number, a: Ramp, k: Ramp): Prim => ell(c, basis(c[0], 0.5, 0.3), [r, r, r], a, 0, (q) => (Math.floor((Math.atan2(q[1], q[0]) / TAU + 0.5) * 8) & 1 ? k : null));
  // тумба, на которой когда-то стоял слон, и вторая, с шаром
  const drum = (c: V3, R: number, h: number, A: Ramp, K: Ramp): Prim => shape([c[0], c[1], h], m, R + h + 4, (x, y, z) => { const q = hyp(x, y) - R + (z + h) * 0.09; return Math.max(q - (Math.abs(z) > h - 2.6 ? 1.6 : 0), Math.abs(z) - h) * 0.85; }, A, (q) => { if (Math.abs(q[2]) > h - 2.6) return q[2] > h - 0.5 ? K : GOLD as Ramp; const a = Math.atan2(q[1], q[0]) / TAU * 8, n = Math.round(a), u = (a - n) * R * 0.78; return star(u, q[2], h * 0.5) ? GOLD as Ramp : (Math.floor(a * 1 + 0.5) & 1) ? A : K; });
  out.push({ ink, prims: [drum(PODIUM, 23, 13, RED as Ramp, CREAM as Ramp)] }, { ink, prims: [drum([-66, -276, 0], 19, 10, TEAL, CREAM as Ramp), ball([-66, -276, 33], 13, GOLD as Ramp, RED as Ramp)] });
  out.push({ ink, prims: [ball([-79, 14, 11], 11, RED as Ramp, CREAM as Ramp)] }, { ink, prims: [ball([-92, -140, 9], 9, TEAL, GOLD as Ramp)] }, { ink, prims: [ball([75, 20, 8], 8, GOLD as Ramp, RED as Ramp)] });
  return out;
}
const FLAG: RGB[][] = [RED, CREAM, R('#04323a', '#0a6058', '#149a78', '#5fdc9c', '#c8ffd8')];
/** Верёвка с флажками: провисает, флажки качаются. */
function bunting(px: Px, a: [number, number], b: [number, number], sag: number, n: number, t: number, s: number): void {
  const at = (k: number): [number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k) + Math.sin(k * Math.PI) * sag + Math.sin(k * 5 + t / ROUND * TAU + s) * 1.2];
  for (let i = 0; i < 160; i++) { const p = at(i / 160); px.set(Math.round(p[0]), Math.round(p[1]), DARK[0]); }
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), sw = Math.sin(t / ROUND * TAU * 2 + i * 1.3 + s) * 2, c = FLAG[i % 3]; for (let v = 0; v < 9; v++) { const w = (9 - v) / 9 * 4.2; for (let u = -Math.floor(w); u <= w; u++) px.set(Math.round(p[0] + u + sw * v / 9), Math.round(p[1] + 1 + v), c[u < -1 ? 1 : u > 2 ? 3 : 2]); } }
}
const BULB: RGB[] = R('#8a3a10', '#ffb92e', '#fff3cf');
function bulb(px: Px, x: number, y: number, on: number): void {
  x = Math.round(x); y = Math.round(y); const c = BULB[on > 0.6 ? 2 : on > 0.25 ? 1 : 0];
  px.set(x, y, c); px.set(x + 1, y, c); px.set(x, y + 1, on > 0.6 ? BULB[1] : BULB[0]); px.set(x + 1, y + 1, on > 0.6 ? BULB[1] : BULB[0]);
  if (on > 0.6) for (const [u, v] of [[-1, 0], [2, 0], [0, -1], [1, -1], [-1, 1], [2, 1], [0, 2], [1, 2]]) px.blend(x + u, y + v, BULB[1], 0.55);
}
/** Зубцы ламбрекена: нижний край по столбцам. */
const vEdge = (x: number) => { const k = ((x - 160) / 38 + 40.5) % 1; return 140 + Math.sin(k * Math.PI) * 13 + ((x - 160) / 158) ** 2 * 10; };
const vTop = (x: number) => 124 + ((x - 160) / 158) ** 2 * 12;

export class Place {
  base = new Uint32Array(W * H); z = new Float32Array(W * H).fill(1e9); floor = new Uint8Array(W * H); /** Расстояние до того, что загораживает героя: мебель, мачты, тумбы. */ front = new Float32Array(W * H).fill(1e9);
  constructor() {
    const px = new Px(); px.z.fill(1e9);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, ry = RAY[i * 3 + 1], t = (WALL - CAM[1]) / ry, X = CAM[0] + RAY[i * 3] * t, Z = CAM[2] + RAY[i * 3 + 2] * t, gx = GND[i * 2], gy = GND[i * 2 + 1];
      if (Z > 0) {
        const e = inEye(x, y);
        if (e < 1) { const v = 0.6 + (y - 14) / 66 + (1 - e) * 0.4; px.set(x, y, ramp(NIGHTS, v, x, y)); }
        else if (e < 1.09) px.set(x, y, ramp(GOLD, 1 + (EYE.y - y) / 60 + (e > 1.05 ? -0.8 : 0.4), x, y));
        else if (y < vTop(x)) px.set(x, y, dome(x, y));
        else if (y < vEdge(x)) { const d = vEdge(x) - y, k = ((x - 160) / 38 + 40.5) % 1; px.set(x, y, d < 4 ? (x & 1 ? GOLD[1] : GOLD[2]) : d < 6 ? GOLD[3] : y < vTop(x) + 3 ? GOLD[y < vTop(x) + 1 ? 3 : 1] : ramp(Math.floor((x - 160) / 38 + 40.5) & 1 ? RED : CREAM, 3 - Math.abs(k - 0.42) * 3.6 - (y - 124) * 0.02, x, y)); }
        else px.set(x, y, y < vEdge(x) + 5 ? RED[0] : curtain(X, Z, x, y));
      } else { px.set(x, y, boards(gx, gy, x, y)); this.floor[i] = 1; }
    }
    moon(px, LUNA.x, LUNA.y, LUNA.r, (x, y, c) => { if (inEye(x, y) < 1) px.set(x, y, c); });
    // лучи прожекторов из углов
    for (const [sx, tx] of [[-8, 124], [312, 188]] as const) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y / 300; if (k > 1 || inEye(x, y) < 1.1) continue; const c = mix(sx, tx, k), w = 5 + k * 40, d = Math.abs(x - c) / w; if (d < 1 && bay(x, y) < 0.34 * (1 - d * 0.5) * (1 - k * 0.5)) px.blend(x, y, CREAM[3], 0.32); }
    const f = furniture(), sm = new ShadowMap(); sm.build(f.flatMap((b) => b.prims));
    for (let i = 0; i < W * H; i++) if (this.floor[i] && sm.hit(GND[i * 2], GND[i * 2 + 1], 0.1, 0.5)) { const d = i * 4; px.data[d] *= SHADE[0]; px.data[d + 1] *= SHADE[1]; px.data[d + 2] *= SHADE[2]; }
    f.forEach((b, i) => draw(px, b.prims, 1 + i, b.ink, sm)); outlines(px);
    for (let i = 0; i < W * H; i++) if (px.z[i] < 1e8) this.front[i] = px.z[i];
    // ракушки рампы
    for (const c of [...SHELLS].sort((a, b) => a[1] - b[1])) { const q = project(c), k = q[3] / 1.9, cx = Math.round(q[0]), cy = Math.round(q[1]); for (let v = -Math.ceil(8 * k); v <= 2 * k; v++) for (let u = -Math.ceil(9 * k); u <= 9 * k; u++) { const d = hyp(u / 9 / k, (v / k - 2) / 10), i = (cy + v) * W + cx + u; if (d < 1 && cx + u >= 0 && cx + u < W && cy + v < H && this.front[i] > 1e8) px.set(cx + u, cy + v, d > 0.86 ? DARK[0] : Math.abs(Math.sin(Math.atan2(v / k - 3, u / k) * 6)) < 0.35 && k > 0.6 ? GOLD[0] : GOLD[d > 0.6 ? 2 : 1]); } }
    this.base.set(new Uint32Array(px.data.buffer)); this.z.set(px.z);
  }
  paint(px: Px, t: number, hideMoon = false): void {
    new Uint32Array(px.data.buffer).set(this.base); px.z.set(this.z);
    if (hideMoon) for (let y = 10; y < 140; y++) for (let x = 90; x < 230; x++) if (inEye(x, y) < 1) px.set(x, y, ramp(NIGHTS, 0.6 + (y - 14) / 66 + (1 - inEye(x, y)) * 0.4, x, y));
    for (let i = 0; i < 26; i++) { const x = Math.round(EYE.x + (h2(i, 1) - 0.5) * EYE.rx * 1.9), y = Math.round(EYE.y + (h2(i, 2) - 0.5) * EYE.ry * 1.9); if (inEye(x, y) > 0.96 || (!hideMoon && hyp(x - LUNA.x, y - LUNA.y) < LUNA.r + 3)) continue; const on = Math.sin(t / ROUND * TAU * (1 + (i & 1)) + i * 2); px.set(x, y, on > 0.2 ? MOON[3] : NIGHTS[4]); if (on > 0.8 && i % 3 === 0) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.set(x + u, y + v, NIGHTS[4]); }
    // лампочки: окно и ламбрекен
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, k = ((i / 32 * 4 - t / ROUND * 4) % 1 + 1) % 1; bulb(px, EYE.x + Math.cos(a) * EYE.rx * 1.05 - 1, EYE.y + Math.sin(a) * EYE.ry * 1.05 - 1, k); }
    for (let i = 0; i < 17; i++) { const x = 160 + (i - 8) * 19; bulb(px, x, vTop(x) + 1, (i + Math.floor(t * 2)) & 1 ? 1 : 0.3); }
    bunting(px, [-4, 44], [98, 40], 28, 9, t, 0); bunting(px, [222, 40], [308, 44], 26, 9, t, 2);
    // огонь рампы дышит
SHELLS.forEach((c, i) => { const q = project(c), s = q[3] / 1.9, k = 0.5 + 0.5 * Math.sin(t / ROUND * TAU * 2 + i * 1.1), X = Math.round(q[0]), Y = Math.round(q[1]); for (let v = -Math.round(13 * s); v < -4 * s; v++) for (let u = -Math.round(12 * s); u <= 12 * s; u++) if (bay(X + u, Y + v) < 0.42 * (1 - Math.abs(u) / 13 / s) * (1 + v / 18 / s) * (0.7 + k * 0.4) && (Y + v) * W + X + u < W * H && this.front[(Y + v) * W + X + u] > 1e8) px.blend(X + u, Y + v, GOLD[3], 0.6); });
  }
}
export const SHADE: RGB = [0.52, 0.4, 0.56];
void len; void sub; void TAU;
