// Обсерватория солнца. Полдень над морем облаков: лазурь, кремовая дымка у горизонта, белые громады, снежные пики,
// мраморная площадка — огромные солнечные часы. Затмение — тот же мир без солнца: небо в звёздах, по всему горизонту
// кольцо заката, чёрное солнце в короне, бронза на полу светится серебром. Всё, что крутится само, — функция круга.
import { clamp, GND, H, hex, hyp, project, rng, W, type Px, type RGB, type V3 } from '../engine/all';
import { ARM, BLADE, EDGE_R, HOURS_R, SOL } from './spots';

export const ROUND = 8, TAU = Math.PI * 2, HZ = 254, SHADE: RGB = [0.56, 0.5, 0.72];
const P = (s: string): RGB[] => s.split(' ').map(hex);
const SKY = P('#1c4fb4 #2467c8 #2f82d8 #439ee4 #62b8ec #88cef0 #b0e0f0 #d8eeea #fbf0d4'), SKYN = P('#05061c #080a2a #0d0e3c #171250 #2a1a62 #4a2470 #86386c #d05c58 #ffa860');
const CLOUD = P('#7c8cd0 #a0a8e0 #c6c2ec #e8d8ee #fff0e2 #fffdf4'), CLOUDN = P('#0c0c30 #161444 #261e5c #44306e #7a4672 #c06a68');
const PEAK = P('#3c4c98 #5a6cb4 #8494d0 #b4c4e8 #e4ecf8 #ffffff'), PEAKN = P('#08081f #0e0e30 #181644 #2a2258 #4c3468 #8c4c68');
const STONE = P('#6a5078 #94749a #c09cac #e0c2b8 #f4e2cc #fff8e6'), STONEN = P('#0c0a24 #161238 #221c50 #342c6c #4c4490 #7068b8');
const BRASS = P('#4a1e18 #8a4218 #cc8020 #f8bc3c #fff0a4'), BRASSN = P('#241a5c #4a3ca4 #8478e0 #c4c0ff #ffffff');
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };

/** dark — где фронт лунной тени: 0 день, 1 ночь на всей картине. moon — луна: 0 ещё нет, 1 закрыла солнце, 2 ушла. */
export interface Sky { dark: number; moon: number; out: boolean; lights: { x: number; y: number; r: number; k: number }[] }
export const CALM: Sky = { dark: 0, moon: 0, out: false, lights: [] };
type Pair = [RGB[], RGB[]];
const PAIRS: Pair[] = [[SKY, SKYN], [CLOUD, CLOUDN], [PEAK, PEAKN], [STONE, STONEN], [BRASS, BRASSN]], enum1 = { sky: 0, cloud: 1, peak: 2, stone: 3, brass: 4 };
/** Ряды облаков: громады далеко, нижние гряды всё ближе к площадке. */
const CLOUD_Y = [-900, -700, -560, -440, -340, -260];
interface Puff { x: number; y: number; r: number; ph: number; n: number; lay: number }
const GLYPH = ['0101110111011101', '1001011001101001', '0110100110010110', '1111100110011111', '0100111001000100', '1001100111111001', '0110111101100110', '1010010110100101', '1110001001001110', '0010011100101110', '1100011001101100', '0111100010000111'];

export class Place {
  floor = new Uint8Array(W * H);
  /** Что стоит в глубине: на какой глубине мира (y) вещь в этой точке. Кто дальше неё, тот за ней не виден. */
  private stand = new Float32Array(W * H).fill(-1e9); deep = new Float32Array(W * H).fill(-1e9); private lays = new Uint8Array(W * H); private mark = -1e9;
  /** Для каждой точки: какая краска (палитра × 8 + ступень) и как высоко; 255 — облака, они рисуются живьём. */
  private back = new Uint8Array(W * H).fill(255); private front = new Uint8Array(W * H).fill(255); private cl = new Uint8Array(W * H).fill(255); private at = -1; private puffs: Puff[] = []; private stars: [number, number, number, number][] = [];
  constructor() {
    const r = rng(41); for (let i = 0; i < 190; i++) this.stars.push([Math.floor(r() * W), Math.floor(Math.pow(r(), 1.25) * (HZ - 8)), r(), r()]);
    this.sky(); this.peaks(); this.puff(); this.dial(); this.blade(); this.posts(); this.mark = -1e9;
  }
  private put(a: Uint8Array, x: number, y: number, pal: number, v: number): void { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; if (this.mark > -1e8) this.stand[y * W + x] = this.mark; a[y * W + x] = pal * 8 + clamp(Math.floor(v), 0, PAIRS[pal][0].length - 1); }
  private sky(): void {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = hyp(x - SOL.x, (y - SOL.y) * 1.1), a = Math.atan2(y - SOL.y, x - SOL.x), ray = Math.sin(a * 9 + 1) * 0.5 + Math.sin(a * 17 + 2.3) * 0.5, k = y / (HZ + 4); let v = 0.1 + Math.pow(k, 1.5) * 7.2 + Math.max(0, 1 - d / 215) ** 2 * 4.6 + ray * 0.42 * clamp01(1 - d / 260) * clamp01((d - 30) / 40); v = Math.max(0, Math.min(8, v)); const f = v - Math.floor(v), e = f > 0.8 ? (bay(x, y) < (f - 0.8) / 0.2 ? 1 : 0) : 0; this.put(this.back, x, y, enum1.sky, Math.floor(v) + e); }
  }
  /** Снежные пики слева и справа, тают в дымке внизу. */
  private peaks(): void {
    const M: [number, number, number, number][] = [[150, 92, 58, 1.4], [112, 112, 122, 0.6], [12, 92, 76, 0], [404, 78, 62, 1], [444, 88, 92, 0.2], [262, 84, 34, 2]];
    for (const [cx, ww, h, far] of M) for (let x = Math.floor(cx - ww); x <= cx + ww; x++) {
      const u = (x - cx) / ww, zig = (Math.abs(((x * 0.09 + cx) % 2) - 1) - 0.5) * 9 * (1 - Math.abs(u)) + Math.sin(x * 0.31 + cx) * 2.2 + Math.sin(x * 0.73) * 1.2, top = HZ + 14 - h * Math.pow(1 - Math.abs(u), 1.12) - zig * Math.min(1, h / 80);
      for (let y = Math.floor(top); y < HZ + 34; y++) { const q = (y - top) / h, wob = Math.sin(y * 0.19 + cx) * 7 + Math.sin(y * 0.47 + x * 0.12) * 3, ridge = Math.sin((x - cx) * 0.17 + y * 0.13 + Math.sin(y * 0.11) * 2) , side = x - cx + wob > 0 ? 1 : 0, snow = q < 0.36 + 0.16 * Math.sin(x * 0.42 + cx) + ridge * 0.12; let v = side ? 2.2 : 0.6; if (ridge > 0.45) v += 0.9; if (snow) v = side ? 5 : ridge > 0.3 ? 3.6 : 2.9; v += far * 0.6 + Math.max(0, q - 0.55) * 3.4 + (bay(x, y) - 0.5) * 0.3; this.put(this.back, x, y, enum1.peak, v); }
    }
  }
  private puff(): void {
    const r = rng(12), add = (x: number, y: number, q: number, lay: number) => this.puffs.push({ x, y, r: q, ph: r() * TAU, n: 1 + Math.floor(r() * 2), lay });
    // громада слева и малая справа под солнцем
    const tower = (cx: number, base: number, wd: number, h: number, n: number) => { for (let i = 0; i < n; i++) { const k = i / n, w = wd * Math.pow(1 - k, 0.62), rr = (7 + 13 * (1 - k) + r() * 5) * (h > 70 ? 1 : 0.72); add(cx + (r() - 0.5) * 2 * w + k * wd * 0.16, base - k * h, rr, 0); } }; const T0 = this.puffs.length;
    tower(30, HZ + 6, 60, 122, 44); tower(236, HZ + 6, 46, 34, 18); tower(428, HZ + 6, 48, 62, 24); const T = this.puffs.splice(T0).sort((a, b) => a.y + a.r * 0.4 - b.y - b.r * 0.4); this.puffs.push(...T);
    for (let l = 0; l < 5; l++) { const y = HZ + 8 + l * 13 + l * l * 1.2, sz = 6 + l * 4; const row: Puff[] = []; for (let x = -20; x < W + 24; x += sz * 1.05) row.push({ x: x + (r() - 0.5) * sz, y: y + (r() - 0.5) * sz * 0.8, r: sz * (0.8 + r() * 0.65), ph: r() * TAU, n: 1 + Math.floor(r() * 2), lay: l + 1 }); row.sort((a, b) => a.y - b.y); this.puffs.push(...row); }
  }
  /** Облака дышат: каждая шапка чуть растёт и опадает целое число раз за круг. Перерисовка — четыре раза в секунду. */
  private clouds(u: number): void {
    const c = this.cl; c.fill(255); const LX = 0.62, LY = -0.72; for (const p of this.puffs) { const w = u * TAU * p.n + p.ph, R = p.r * (1 + 0.07 * Math.sin(w)), cx = p.x + Math.cos(w) * (0.8 + p.lay * 0.5), cy = p.y - Math.sin(w) * 0.9; const base = p.lay === 0 ? 3.0 : 3.25 - p.lay * 0.1;
      for (let y = Math.max(0, Math.ceil(cy - R)); y < cy + R * 1.5 && y < H; y++) { const yy = Math.min(y, cy), dy = (yy - cy) / R, half = Math.sqrt(Math.max(0, 1 - dy * dy)) * R; for (let x = Math.max(0, Math.ceil(cx - half)); x <= cx + half && x < W; x++) { const dx = (x - cx) / R, low = Math.max(0, (y - cy) / R), n = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)), l = dx * LX + dy * LY + n * 0.25; let v = base + l * 2.3 - low * 1.5 + (h2(Math.floor((x + p.ph * 9) / 3), Math.floor(y / 2)) - 0.5) * 0.35; if (y > cy + R * 0.9 && p.lay === 0) continue; const f = v - Math.floor(v); v = Math.floor(v) + (f > 0.84 && bay(x, y) < 0.5 ? 1 : 0); c[y * W + x] = v < 0 ? 0 : v > 5 ? 5 : v; this.lays[y * W + x] = p.lay; } } }
  }
  /** Площадка-циферблат: плиты по кругу, бронзовые кольца, двенадцать знаков, звезда лучей в середине, толстый край. */
  private dial(): void {
    const { front: a } = this; const rimY = new Int16Array(W).fill(-1);
    for (let y = 250; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, gx = GND[i * 2], gy = GND[i * 2 + 1]; if (!(gx === gx)) continue; const r = hyp(gx, gy), an = Math.atan2(gy, gx); if (r > EDGE_R) continue; if (rimY[x] < 0) rimY[x] = y; this.floor[i] = 1;
      const ring = r < 26 ? 0 : r < 50 ? 1 : r < 74 ? 2 : r < 94 ? 3 : r < 112 ? 4 : r < 140 ? 5 : 6, E = [0, 26, 50, 74, 94, 112, 140, EDGE_R], n = [1, 12, 18, 12, 24, 30, 36][ring], k = ((an + Math.PI) / TAU) * n + (ring & 1 ? 0.5 : 0), sec = Math.floor(k), fu = k - sec, sa = Math.min(fu, 1 - fu) * ((TAU * r) / n), px1 = 1 / 1.9, se = Math.min(r - E[ring], E[ring + 1] - r);
      let v = 3.55 + (h2(sec, ring) - 0.5) * 0.9 + (h2(Math.floor(gx / 5), Math.floor(gy / 7) + 9) - 0.5) * 0.32, pal = enum1.stone; v += clamp01(1 - hyp(gx - 34, gy * 1.1) / 120) * 0.75 - clamp01((r - 80) / 60) * 0.4;
      if (ring === 3) v -= 0.7; if (sa < px1 * 0.9 && ring) v = 1.3; else if (sa < px1 * 2.1 && fu < 0.5 && ring) v += 0.9; if (se < 0.7) v = 1.2;
      // трещины и сколы
      const cr = Math.abs(Math.sin(an * 2.5 + Math.sin(r * 0.11) * 0.6 + 0.7)) * r; if (r > 52 && r < 110 && cr < 0.7 && h2(sec, 77) > 0.6) v = 1.4;
      const br = (s: number, lit: number) => { pal = enum1.brass; v = s + lit; };
      if (Math.abs(r - 74) < 1.1 || Math.abs(r - 94) < 1.1 || Math.abs(r - 50) < 0.8) br(1.7, gy > 0 ? 1.1 : 0.2); if ((r > 111 && r < 112.6) || (r > 164 && r < 167)) br(1.6, 0.8);
      // минутные риски по внешнему кольцу
      if (r > 95.5 && r < 101) { const m = ((an + Math.PI) / TAU) * 60, d = Math.abs(m - Math.round(m)) * ((TAU * r) / 60); if (d < (Math.round(m) % 5 ? 0.45 : 1.1)) br(1.5, 0.6); }
      // звезда: восемь длинных лучей, гранёных
      if (r < 48) { const s = ((an / TAU) * 8 + 80) % 1, w = Math.abs(s - 0.5) * 2, len = 47 * Math.pow(w, 2.1); if (r < 12) br(1.8 + (r < 9 ? 0.6 : 0), Math.sin(an * 8) * 0.5); else if (r < len || (r < 30 && Math.abs(w - 0) < 0.22 && r < 30 - w * 60)) br(s > 0.5 ? 2.5 : 1.3, 0); }
      // знаки часов: свои письмена, четыре на четыре
      if (r > 76 && r < 92) { const hN = ((an + Math.PI) / TAU) * 12, hi = Math.floor(hN) % 12, u = (hN - Math.floor(hN) - 0.5) * ((TAU * r) / 12) / 14 + 0.5, w = (r - 77) / 14; if (u >= 0 && u < 1 && w >= 0 && w < 1) { const g = GLYPH[hi]; if (g[Math.floor(w * 4) * 4 + Math.floor(u * 4)] === '1') br(1.4, w * 4 % 1 < 0.3 ? 1.6 : 0.5); } }
      this.put(a, x, y, pal, v + (bay(x, y) - 0.5) * 0.16);
    }
    // дальний край: светлая кромка, под ней толща камня с тенью (видна сквозь облака)
    for (let x = 0; x < W; x++) { const y = rimY[x]; if (y < 0) continue; for (let k = 0; k < 2; k++) this.put(a, x, y + k, enum1.stone, 5 - k); }
  }
  /** Стрелка часов: бронзовый клинок с прорезью-солнцем на мраморном цоколе. */
  private blade(): void {
    this.mark = BLADE.y;
    const s = (x: number, z: number, y = BLADE.y) => project([x, y, z]), { x0, x1, h } = BLADE, a = this.front;
    const box = (xa: number, xb: number, z0: number, z1: number, ya: number, yb: number) => { const p = s(xa, z1, yb), q = s(xb, z0, yb), t = s(xb, z1, ya); for (let y = Math.floor(t[1]); y <= q[1]; y++) for (let x = Math.floor(p[0]); x <= q[0]; x++) { const top = y < p[1], v = top ? 5 : y - p[1] < 1.5 ? 4.4 : x < p[0] + 2 ? 2 : x > q[0] - 2 ? 4 : 2.9 + (h2(x >> 3, y >> 2) - 0.5) * 0.7 - (y - p[1]) * 0.03; this.put(a, x, y, enum1.stone, v); this.floor[y * W + x] = 0; } };
    box(x0 - 7, x1 + 9, 0, 6, BLADE.y - 8, BLADE.y + 8); box(x0 - 3, x1 + 5, 6, 10, BLADE.y - 5, BLADE.y + 5);
    const A = s(x0 + 6, h), B = s(x0 - 1, 10), C = s(x1 + 3, 10); for (let y = Math.floor(A[1]); y <= B[1]; y++) { const k = (y - A[1]) / (B[1] - A[1]), xa = A[0] + (B[0] - A[0]) * k, xb = A[0] + (C[0] - A[0]) * Math.pow(k, 1.35) + 1.5; for (let x = Math.floor(xa); x <= xb; x++) { const e0 = x - xa, e1 = xb - x, cx = (xa + xb) / 2, cy = A[1] + (B[1] - A[1]) * 0.7, d = hyp(x - cx + 1, y - cy); if (d < 7.5) { if (d < 6.2) { const w = Math.atan2(y - cy, x - cx + 1); if (Math.abs(Math.sin(w * 4)) * d > 1.2 && d > 2.6) continue; } this.put(a, x, y, enum1.brass, d > 6.2 ? 3.4 : 2.6); continue; } const v = e1 < 1.6 ? 4 : e0 < 1.4 ? 0.6 : e1 < 4 ? 2.8 : e1 > 5 && e0 > 4 && (Math.abs(e1 - 7) < 0.6 || Math.abs(k - 0.9) < 0.006) ? 3 : 1.5 + (h2(x >> 2, y >> 3) > 0.7 ? 0.5 : 0) + (k > 0.55 && x > cx ? 0.7 : 0); this.put(a, x, y, enum1.brass, v); } }
  }
  /** Передний план: две мраморные тумбы с бронзовыми шарами в углах. */
  private posts(): void {
    this.mark = 62;
    for (const s of [-1, 1]) { const cx = s < 0 ? 18 : W - 18, top = H - 44; for (let y = top; y < H; y++) for (let x = cx - 21; x <= cx + 21; x++) { const u = (x - cx) / 21, cap = y < top + 9; if (!cap && Math.abs(u) > 0.8) continue; let v = cap ? (y < top + 2 ? 5 : y > top + 7 ? 1 : 3.4) : 2.5; v += u * 0.95 + (h2(x >> 3, y >> 3) - 0.5) * 0.4; if (!cap && (y - top) % 17 === 12) v = 1; this.put(this.front, x, y, enum1.stone, v); this.floor[y * W + x] = 0; }
      const cy = top - 13, R = 14; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = hyp(x, y) / R; if (d > 1) continue; const l = (x / R) * 0.6 - (y / R) * 0.62 + Math.sqrt(1 - d * d) * 0.5; let v = 1.3 + l * 2.3; const lat = Math.abs(((y / R) * 3 + x * 0.02 + 9) % 1 - 0.5); if (lat < 0.09) v -= 1.2; if (hyp(x - 5, y + 6) < 2.4) v = 4; if (d > 0.93) v -= 0.8; this.put(this.front, cx + x, cy + y, enum1.brass, v); this.floor[(cy + y) * W + cx + x] = 0; } }
  }

  paint(px: Px, T: number, S: Sky = CALM): void {
    const u0 = (((T % ROUND) + ROUND) % ROUND) / ROUND, u = Math.floor(u0 * ROUND * 4 + 1e-6) / (ROUND * 4), step = Math.round(u * ROUND * 4), d = px.data, L = S.lights; if (step !== this.at) { this.clouds(u); this.at = step; }
    const nt = S.dark, dk = new Float32Array(W); for (let x = 0; x < W; x++) dk[x] = nt <= 0 ? 0 : nt >= 1 ? 1 : S.out ? 1 - ease((1 - nt) * 1.35 - (x / W) + 0.0) : ease((nt * 1.35 * W - x) / (W * 0.35));
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let c = this.front[i]; if (c === 255) { c = this.cl[i]; c = c === 255 ? this.back[i] : 8 + c; } const pal = c >> 3, v = c & 7, A = PAIRS[pal], k = dk[x], a = A[0][v]; let r = a[0], g = a[1], b = a[2]; if (k > 0) { const n = A[1][v]; r += (n[0] - r) * k; g += (n[1] - g) * k; b += (n[2] - b) * k; }
      if (L.length) { let lit = 0; for (const q of L) { const l = 1 - hyp(x - q.x, (y - q.y) * 1.3) / q.r; if (l > 0) lit += l * q.k; } if (lit > 0.05) { lit = Math.floor(lit * 5 + bay(x, y)) / 5; const m = Math.min(0.75, lit * 0.6); r += (255 - r) * m; g += (226 - g) * m; b += (150 - b) * m; } }
      const o = i * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    for (let i = 0; i < W * H; i++) this.deep[i] = this.front[i] !== 255 ? this.stand[i] : this.cl[i] !== 255 ? CLOUD_Y[this.lays[i]] : this.back[i] >= 16 ? -2600 : -1e9;
    if (nt > 0.02) this.night(px, u, dk); this.sun(px, u, S); this.birds(px, u, nt); this.armillary(px, u, nt);
  }
  private open(i: number): boolean { return this.front[i] === 255 && this.cl[i] === 255 && this.back[i] < 8; }
  private night(px: Px, u: number, dk: Float32Array): void {
    this.stars.forEach(([x, y, q, w], j) => { const i = y * W + x; if (!this.open(i) || dk[x] < 0.5) return; const tw = 0.5 + 0.5 * Math.sin(u * TAU * (1 + (j % 3)) + w * TAU), a = dk[x]; const c: RGB = q > 0.8 ? [200, 190, 255] : [240, 244, 255]; if (q < 0.55 && tw < 0.25) return; const m = (0.45 + 0.55 * tw) * a; const o = i * 4; for (let k = 0; k < 3; k++) px.data[o + k] += (c[k] - px.data[o + k]) * m; if (j % 17 === 0 && tw > 0.45) for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + p, Y = y + r; if (X < 0 || Y < 0 || X >= W || !this.open(Y * W + X)) continue; const e = (Y * W + X) * 4; for (let k = 0; k < 3; k++) px.data[e + k] += (c[k] - px.data[e + k]) * 0.6; } });
  }
  /** Солнце: белый диск в золотом ободе с двумя венцами. Луна наползает слева, при полном затмении — корона. */
  private sun(px: Px, u: number, S: Sky): void {
    const { x: sx, y: sy, r: R } = SOL, d = px.data, m = S.moon, total = Math.abs(m - 1) < 0.004, mx = sx + (m - 1) * 2.25 * R, my = sy + (1 - m) * 5 * (m < 1 ? 1 : -1), day = 1 - S.dark, C = P1;
    const mixAt = (x: number, y: number, c: RGB, a: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (this.front[i] !== 255) return; const o = i * 4; for (let k = 0; k < 3; k++) d[o + k] += (c[k] - d[o + k]) * a; };
    for (let y = -94; y <= 94; y++) for (let x = -94; x <= 94; x++) { const r = hyp(x, y), a = Math.atan2(y, x), X = sx + x, Y = sy + y;
      if (total) { if (r <= R) continue; const f = Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 11 + u * TAU) * 0.28 + Math.sin(a * 23 - u * TAU * 2) * 0.22, len = R * (1.55 + 0.85 * Math.max(-0.4, f) + 0.5 * Math.abs(Math.cos(a - 0.5)) ** 6), q = (r - R) / (len - R); if (r < R + 2) mixAt(X, Y, C.white, 1); else if (q < 1) { const t = 1 - q, s = Math.floor(t * 5 + bay(X, Y) * 0.9); mixAt(X, Y, s > 3 ? C.white : s > 1 ? C.silver : C.violet, [0, 0.35, 0.5, 0.7, 0.85, 1][clamp(s, 0, 5)]); } else if (r < R * 3.2) mixAt(X, Y, C.violet, 0.16 * (1 - (r - R) / (R * 2.2))); continue; }
      if (r <= R) mixAt(X, Y, r > R - 1.6 ? C.gold : r > R - 5 ? C.pale : C.white, 1); else if (day > 0.02) { const w = Math.sin(a * 12 + u * TAU) * 1.6, h1 = r < R + 6 + w, h2_ = r < R + 15 - w; if (h1) mixAt(X, Y, C.halo, day); else if (h2_) mixAt(X, Y, C.halo2, day); const ra = Math.abs(((a / TAU) * 16 + 16.5) % 1 - 0.5), l = R + 34 + 10 * Math.sin(Math.floor((a / TAU) * 16 + 16) * 2.4 + u * TAU); if (!h2_ && r < l && ra * r * 0.4 < 1.5 * (1 - (r - R) / (l - R)) + 0.2) mixAt(X, Y, C.pale, 0.5 * day); } }
    if (m > 0.001 && m < 1.999) for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) { const r = hyp(x, y); if (r > R + 0.4) continue; const X = Math.round(mx) + x, Y = Math.round(my) + y, over = hyp(X - sx, Y - sy) <= R + 1; const e = clamp01(1.25 - Math.abs(m - 1) * 1.25) * 0.9; mixAt(X, Y, !over && S.dark < 0.55 ? C.moonD : r > R - 1.5 ? C.moonL : h2(X >> 3, Y >> 3) > 0.72 ? C.moonC : C.moon, over ? 1 : S.dark > 0.55 ? 0.95 : 0.55 * e); }
    if (m > 0.9 && m < 1.1 && !total) { const bx = m < 1 ? 1 : -1, X = sx + bx * R, a = 1 - Math.abs(m - 1) / 0.1; for (let k = -16; k <= 16; k++) { mixAt(X + k, sy, C.white, a * (1 - Math.abs(k) / 17)); mixAt(X, sy + k, C.white, a * (1 - Math.abs(k) / 17)); if (Math.abs(k) < 7) { mixAt(X + k, sy + k, C.white, a * 0.7); mixAt(X + k, sy - k, C.white, a * 0.7); } } }
  }
  /** Клин журавлей пересекает небо за круг. Ночью их нет. */
  private birds(px: Px, u: number, nt: number): void {
    if (nt > 0.2) return; for (let k = 0; k < 7; k++) { const row = Math.ceil(k / 2), s = k & 1 ? 1 : -1, x = Math.round(150 + u * 120 - row * 9), y = Math.round(118 - u * 26 + row * (s > 0 ? 5 : -1.5) + Math.sin(u * TAU * 2 + k) * 1.2), fl = Math.floor(u * ROUND * 4 + k) % 4, a = u < 0.12 ? u / 0.12 : u > 0.86 ? (1 - u) / 0.14 : 1; if (bay(k, row) > a) continue; const w = [2, 1, -1, 1][fl], c: RGB = [36, 62, 132]; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [2, -w * 0.5], [-2, -w * 0.5], [3, -w], [-3, -w]]) { const X = x + p, Y = Math.round(y + q); if (this.open(Y * W + X)) px.set(X, Y, c); } }
  }
  /** Армиллярная сфера: кольца неба, медленно поворачиваются, внутри золотое солнышко. */
  private armillary(px: Px, u: number, nt: number): void {
    const { x: wx, y: wy, r: R, h } = ARM, c0: V3 = [wx, wy, h], A = nt > 0.5 ? BRASSN : BRASS, dot = (x: number, y: number, c: RGB) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && this.front[y * W + x] === 255 || this.floor[y * W + x]) { px.set(x, y, c); if (x >= 0 && y >= 0 && x < W && y < H) this.deep[y * W + x] = wy; } };
    const at = (a: V3) => project([c0[0] + a[0], c0[1] + a[1], c0[2] + a[2]]), foot = project([wx, wy, 0]), cc = project(c0);
    for (let y = Math.floor(cc[1] + R * cc[3]); y <= foot[1]; y++) { const k = (y - cc[1] - R * cc[3]) / (foot[1] - cc[1] - R * cc[3]), w = k > 0.86 ? 15 : k > 0.74 ? 11 : 3.4 + Math.sin(k * 9) * 1.5 + k * 2; for (let x = -w; x <= w; x++) { const q = x / w; dot(foot[0] + x, y, k > 0.74 ? (nt > 0.5 ? STONEN : STONE)[clamp(Math.floor(3 + q * 1.6), 0, 5)] : A[clamp(Math.floor(2 + q * 2), 0, 4)]); } }
    const ring = (tilt: number, spin: number, r: number, wd: number, front: boolean) => { const n = 460; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, x = Math.cos(a), y = Math.sin(a), Y = y * Math.cos(tilt), Z = y * Math.sin(tilt), X = x * Math.cos(spin) - Y * Math.sin(spin), YY = x * Math.sin(spin) + Y * Math.cos(spin); if ((YY > 0) !== front) continue; const p = at([X * r, YY * r, Z * r]), l = X * 0.5 + Z * 0.6 + (front ? 0.35 : -0.5), c = A[clamp(Math.floor(2 + l * 2), front ? 1 : 0, 4)]; for (let k = 0; k < wd; k++) { dot(p[0], p[1] + k, k === wd - 1 ? A[clamp(Math.floor(1 + l * 2), 0, 3)] : c); if (wd > 2) dot(p[0] + 1, p[1] + k, c); } if (i % 38 === 0 && wd > 2) dot(p[0], p[1] + 1, A[0]); } };
    const s = u * TAU; for (const f of [false, true]) { ring(Math.PI / 2, 0.5 + s / 2 * 2, R, 2, f); ring(0.42, s, R * 0.93, 3, f); ring(-0.55, -s, R * 0.8, 2, f); ring(1.2, s * 2 + 1, R * 0.62, 1, f); if (!f) for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const r = hyp(x, y); if (r <= 7) dot(cc[0] + x, cc[1] + y, r > 6 ? A[1] : A[clamp(Math.floor(2.6 + (x - y) * 0.16), 1, 4)]); } }
  }
}
const P1 = { white: hex('#ffffff'), pale: hex('#fff6cc'), gold: hex('#ffd880'), silver: hex('#dfe2ff'), violet: hex('#8a78f0'), halo: hex('#fff0b8'), halo2: hex('#c4e8f4'), moon: hex('#14123a'), moonC: hex('#1c1a4a'), moonL: hex('#34306e'), moonD: hex('#1a4cb0') }; void HOURS_R;
/** Где знак часа на экране — тут ложится огонь фокуса с зеркалами. */
