// Место: карниз над каньоном. Днём за спиной пантеры садится огромное солнце, столовые горы уходят в дымку, на карнизе
// высечен круг с двумя орбитами. Вторая форма меняет само место: вместо солнца чёрная дыра с огненным ободом, вершины
// гор отломились и висят, швы в камне светятся. Круг фона — 4 секунды.
import { CAM, clamp, GND, H, hex, hyp, mix, project, Px, RAY, W, type RGB, type V3 } from '../engine/all';
import { backEdge, HOME as F0, lipX, PUDDLE } from './place';

export const ROUND = 4, SHADE: RGB = [0.5, 0.42, 0.66], TAU = Math.PI * 2;
const P = (s: string): RGB[] => s.split(' ').map(hex), B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
export const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (u: number) => u * u * (3 - 2 * u), nz = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
const fbm = (x: number, y: number) => nz(x, y) * 0.52 + nz(x * 2.1 + 7, y * 2.1 + 3) * 0.28 + nz(x * 4.3 + 1, y * 4.3 + 9) * 0.2;
/** Место на карнизе (старое поле) → точка мира на земле. */
export const spot = (x: number, y: number, z = 0): V3 => [x - F0[0], (y - F0[1]) / 0.6, z];

export const SUN = { x: 122, y: 98, r: 56 };
const SKY = P('#1b0d42 #34155e #5a1c74 #8c2678 #c03a6c #e85a58 #ff8446 #ffb04c #ffd878 #fff4c0'), NSKY = P('#03040f #070922 #0c1038 #131a54 #1d2a78 #2c42a0 #4364c4');
const CLOUD = P('#3e1a62 #6a2470 #a4366e #f0745a #ffc070 #ffeeb0'), NCLOUD = P('#0a0e30 #101848 #1a2668 #2c4094 #5a86d0');
const FAR = [P('#8a3a78 #ac4a78 #cc6074 #ec8068 #ffb070'), P('#5a2468 #7c2f6c #a3406a #cf5a5c #ff9656'), P('#2c1248 #4a1c56 #742b58 #a84450 #f07c48')];
const NFAR = [P('#1a2668 #21307c #2b3f94 #3c58b0 #6a94e0'), P('#101744 #172058 #202f70 #2f4690 #5a86d8'), P('#070a24 #0c1236 #141c4e #203070 #4468c0')];
const LEDGE = P('#2a0e36 #521c44 #86304a #b84c42 #e2783f #f9ac58 #ffe2a0'), NLEDGE = P('#04061a #0b0f32 #161b50 #24307a #3a4ca4 #5f7ed0 #a8ccff');
const DEEP = P('#3a1656 #64246a #9a3a6c #d8605c #ff9a58 #ffd48a'), NDEEP = P('#060924 #0c1240 #15205c #22367e #3a58a8 #6e9ce0');
const LIME = P('#2c5410 #5f9a10 #a4e01e #d8ff5a #f6ffd0'), GLOW = hex('#ffd27a'), NGLOW = hex('#c6ff3a');
const pick = (R: RGB[], v: number, x: number, y: number, k = 0.9): RGB => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * k), 0, R.length - 1)];

/** Столовая гора: ряд, левый и правый край плоской вершины, высота вершины, где отломится во второй форме. */
interface Mesa { l: number; a: number; b: number; top: number; cut?: number; up?: number }
const MESAS: Mesa[] = [
  { l: 0, a: -20, b: 26, top: 146 }, { l: 0, a: 44, b: 78, top: 156 }, { l: 0, a: 96, b: 128, top: 150 }, { l: 0, a: 146, b: 212, top: 144 }, { l: 0, a: 232, b: 262, top: 154 }, { l: 0, a: 282, b: 340, top: 138 }, { l: 0, a: 362, b: 480, top: 146 },
  { l: 1, a: -20, b: 12, top: 118, cut: 134, up: 26 }, { l: 1, a: 60, b: 88, top: 150 }, { l: 1, a: 196, b: 232, top: 128, cut: 144, up: 30 }, { l: 1, a: 250, b: 262, top: 146 }, { l: 1, a: 300, b: 330, top: 118, cut: 136, up: 22 }, { l: 1, a: 398, b: 480, top: 124 },
  { l: 2, a: -20, b: 22, top: 166 }, { l: 2, a: 350, b: 386, top: 82, cut: 116, up: 30 }, { l: 2, a: 404, b: 418, top: 132, cut: 144, up: 34 }, { l: 2, a: 250, b: 290, top: 178 }, { l: 2, a: 108, b: 150, top: 182 },
];
const BASE = [198, 212, 240];
/** На какой глубине мира стоит каждый ряд гор: за ближним рядом он пробегает. */
const DEEP_Y = [-1900, -1150, -640];
/** Насколько гора шире вершины на глубине d под ней: обрывы и осыпи по очереди. */
const flare = (d: number, h: number) => { const k = d / h; return k < 0.3 ? k * 4 : k < 0.42 ? 1.2 + (k - 0.3) * 40 : k < 0.68 ? 6 + (k - 0.42) * 10 : 8.6 + (k - 0.68) * 62; };
/** Клочок горы, который висит: точки относительно места. */
interface Piece { x: number; y: number; c: RGB }
interface Hang { P: Piece[]; ph: number; up: number; l: number }

export class Place {
  floor = new Uint8Array(W * H); /** Расстояние до того, что загораживает героя: горы и сам карниз, когда он ниже его края. */ front = new Float32Array(W * H).fill(1e9); private f0 = new Float32Array(W * H).fill(1e9); private f1 = new Float32Array(W * H).fill(1e9);
  private day = new Uint32Array(W * H); private night = new Uint32Array(W * H); private far = new Float32Array(W * H);
  /** 1 — вода лужи, 2 — река, 3 — шов карниза, 4 — орбиты круга, 5 — диск солнца. */
  private kind = new Uint8Array(W * H); private seam = new Float32Array(W * H); private hang: Hang[] = []; private stars: [number, number, number, number][] = [];
  private lay = new Float32Array(W * H);
  constructor() { this.sky(); this.canyon(); MESAS.forEach((m, j) => this.mesa(m, j)); this.ledge(); for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; this.far[i] = clamp(hyp((x - 180) / 300, (y - 214) / 230)); } for (let i = 0; i < 150; i++) { const x = Math.floor(h2(i, 1) * W), y = Math.floor(Math.pow(h2(i, 2), 1.3) * 168); if (hyp(x - SUN.x, (y - SUN.y)) > SUN.r + 14 && !this.lay[y * W + x]) this.stars.push([x, y, h2(i, 3), h2(i, 4)]); } }
  private put(i: number, d: RGB | null, n: RGB | null): void { if (d) this.day[i] = 0xff000000 | (d[2] << 16) | (d[1] << 8) | d[0]; if (n) this.night[i] = 0xff000000 | (n[2] << 16) | (n[1] << 8) | n[0]; }

  private sky(): void {
    const cl = (x: number, y: number) => fbm(x * 0.011 + 3, y * 0.062 + Math.sin(x * 0.02) * 0.35) + 0.12 * Math.sin(y * 0.21 + x * 0.013), thr = (y: number) => 0.6 + Math.abs(y - 62) / 420;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = hyp(x - SUN.x, y - SUN.y), b = bay(x, y); let v = 0.1 + 7.3 * Math.pow(clamp(y / 176), 1.25) + 3.3 * Math.exp(-Math.max(0, d - SUN.r) / 46), nv = 0.2 + 3.4 * Math.pow(clamp(y / 180), 1.6) + 2.4 * Math.exp(-Math.max(0, d - SUN.r) / 34); let D = pick(SKY, v, x, y), N = pick(NSKY, nv, x, y);
      const ray = Math.sin(Math.atan2(y - SUN.y, x - SUN.x) * 13 + 0.6) > 0.55 && d > SUN.r + 10 && d < 230; if (ray && y < 150) D = pick(SKY, v + 0.75 - d / 420, x, y);
      const c = cl(x, y), T = thr(y); if (y < 160 && c > T) { const low = cl(x, y + 3) <= thr(y + 3), lo2 = cl(x, y + 6) <= thr(y + 6), near = Math.exp(-d / 120) * 1.6; let q = (low ? 4 : lo2 ? 3 : 1.4 - (c - T) * 6) + near + (y / 170) * 0.6; D = pick(CLOUD, q, x, y, 0.7); N = pick(NCLOUD, (low ? 3 : lo2 ? 2 : 0.9) + near * 0.5, x, y, 0.7); }
      if (d < SUN.r) { const u = (y - SUN.y) / SUN.r, cut = u > 0.18 && Math.floor((y - SUN.y) / (4 + u * 2)) % 2 === 0 && ((y - SUN.y) % (4 + u * 2)) / (4 + u * 2) < 0.2 + u * 0.55; if (!cut) { D = pick(P5, 4.2 - (u + 1) * 1.55 - Math.max(0, d / SUN.r - 0.93) * 10, x, y, 0.8); this.kind[i] = 5; } } else if (d < SUN.r + 3 && b > 0.35) D = SKY[9];
      this.put(i, D, N);
    }
  }
  /** Нутро каньона: террасы уходят вниз, по дну вьётся река, в глубине светится дымка. */
  private canyon(): void {
    for (let y = 178; y < H; y++) for (let x = 0; x < W; x++) {
      if (y < 186 + (fbm(x * 0.03 + 9, 4) - 0.5) * 16) continue; const i = y * W + x, k = Math.max(0, y - 186) / 150, w = Math.sin(x * 0.021 + k * 3) * 5 + fbm(x * 0.03, y * 0.03) * 16, r = (y + w - 186) * (1 + 0.002 * x), tr = r / (9 + k * 17), j = Math.floor(tr), f = tr - j, rx = 384 + 26 * Math.sin(k * 7 + 0.4) + 14 * Math.sin(k * 17), rw = 3 + k * 13, rd = Math.abs(x - rx), far = clamp(1 - k * 1.35);
      let v = 1.1 + far * 2.6 + (f < 0.16 ? 1.5 : f > 0.8 ? -0.9 : 0) + (h2(j, 7) - 0.5) * 0.9 + (nz(x * 0.32, j * 5 + y * 0.05) - 0.5) * 1.3 * (0.4 + k); if (x > 330) v += 0.5 - k * 0.5;
      let D = pick(DEEP, v, x, y), N = pick(NDEEP, v * 0.86, x, y); if (y > 196 && rd < rw) { this.kind[i] = 2; D = DEEP[rd > rw - 1.5 ? 4 : 5]; N = NDEEP[rd > rw - 1.5 ? 4 : 5]; } else if (y > 196 && rd < rw + 5 + k * 5 && x > rx) { D = pick(DEEP, 3.4, x, y); N = pick(NDEEP, 2.6, x, y); }
      this.put(i, D, N); this.lay[i] = 1;
    }
  }
  private mesa(m: Mesa, id: number): void {
    const R = FAR[m.l], NR = NFAR[m.l], bot = BASE[m.l], h = bot - m.top, cx = (m.a + m.b) / 2, s = SUN.x < cx ? -1 : 1, P: Piece[] = [];
    const at = (x: number, y: number): number => { const d = y - m.top; if (d < 0) return -1; const st = Math.floor(d / 3), j = (h2(st, id) - 0.5) * 2.4, e = flare(d, h) * (0.8 + m.l * 0.25), q0 = m.a - e + j, q1 = m.b + e + (h2(st, id + 40) - 0.5) * 2.4; if (d < 3 && nz(x * 0.4, id) > 0.62 + d * 0.1) return -1; return x >= q0 && x <= q1 ? ((x - q0) / (q1 - q0)) * 2 - 1 + 3 : -1; };
    for (let y = Math.max(0, m.top); y < bot; y++) for (let x = 0; x < W; x++) {
      const u0 = at(x, y); if (u0 < 0 || y > bot - 9 + fbm(x * 0.05 + id * 3, 2) * 14 - 7 * (1 - Math.abs(u0 - 3)) * 0) continue; const u = u0 - 3, i = y * W + x, d = y - m.top, wv = Math.floor((y + Math.sin(x * 0.07 + id) * 1.5) / (2 + m.l)); let v = 1.9 + s * u * 1.15 + (h2(wv, id * 3) - 0.5) * 1.15 + (nz(x * 0.55, id * 9 + d * 0.03) - 0.5) * 1.5 - (d / h) * 0.7; if (m.l < 2) v += (d / h) * 1.3;
      if (at(x, y - 1) < 0) v = 4.4; else if (at(x + s * 1, y) < 0 || at(x + s * 2, y) < 0) v = Math.max(v, 3.9); const k = d / h; if ((k > 0.29 && k < 0.33) || (k > 0.66 && k < 0.7)) v += 0.8;
      const D = pick(R, v, x, y, 0.8), N = pick(NR, v * 0.95, x, y, 0.8), jag = m.cut ? m.cut + (nz(x * 0.16, id * 7) - 0.5) * 17 + (nz(x * 0.6, id * 3) - 0.5) * 6 : 0;
      this.lay[i] = 1; this.kind[i] = 0; this.f0[i] = (DEEP_Y[m.l] - CAM[1]) / RAY[i * 3 + 1]; this.f1[i] = m.cut && y < jag ? 1e9 : this.f0[i]; if (m.cut && y < jag) { this.put(i, D, null); P.push({ x, y, c: y > jag - 1.2 ? LIME[2] : y > jag - 2.4 ? LIME[0] : N }); this.lay[i] = 2; } else this.put(i, D, m.cut && y < jag + 1.1 ? LIME[2] : y < jag + 2.6 ? LIME[0] : N);
    }
    if (m.cut) { // щебень под висящей вершиной
      for (let k = 0; k < 9; k++) { const X = Math.round(mix(m.a - 4, m.b + 4, h2(k, id + 9))), Y = Math.round(m.cut + 3 + h2(k, id + 5) * (m.up! + 4)), r = 1 + (k % 3); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r + 0.4) P.push({ x: X + x, y: Y + y, c: NR[clamp(3 - (x * -s + y > 0 ? 2 : 0), 0, 4)] }); }
      this.hang.push({ P, ph: id * 1.7, up: m.up!, l: m.l });
    }
  }
  /** Карниз: плиты песчаника со швами, круг с двумя орбитами, лужа, кромка на солнце. */
  private ledge(): void {
    const cell = (X: number, Y: number): [number, number] => { const u = X / 25, v = Y / 21, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const x = i + p + 0.12 + 0.76 * h2(i + p + 50, j + q + 50), y = j + q + 0.12 + 0.76 * h2(i + p + 90, j + q + 20), d = hyp(u - x, v - y); if (d < a) { b = a; a = d; id = (i + p) * 31 + (j + q) * 17; } else if (d < b) b = d; } return [b - a, id]; };
    const inside = (i: number) => { const X = GND[i * 2], Y = GND[i * 2 + 1]; if (!(Math.abs(X) < 1e4)) return false; const fx = X + F0[0], fy = Y * 0.6 + F0[1]; return fy > backEdge(fx) && fx < lipX(fy); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (inside(i)) this.floor[i] = 1; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!this.floor[i]) continue; this.f0[i] = this.f1[i] = -CAM[2] / RAY[i * 3 + 2] + 7; const X = GND[i * 2], Y = GND[i * 2 + 1], fx = X + F0[0], fy = Y * 0.6 + F0[1], [e, id] = cell(X, Y), g = nz(X * 0.55, Y * 0.35) * 0.9 + nz(X * 1.7, Y * 1.2) * 0.6 - 0.75, back = clamp(1 - (Y + 93) / 170), sun = Math.exp(-Math.abs(X + 40) / 120);
      let v = 1.75 + back * 1.75 * (0.5 + sun) + sun * 0.7 + (h2(id, 3) - 0.5) * 0.9 + g; const px = 1 / (project([X, Y, 0])[3] * 0.52); let sm0 = 0;
      const crack = e < 0.055 * px * 1.7, lit = !crack && cell(X, Y - px * 2.4)[0] < 0.055 * px * 1.7; if (crack) { v = 0.4; sm0 = 1; } else if (lit) v += 1.1;
      // песок наметён в низинах
      const sand = fbm(X * 0.022 + 5, Y * 0.04 + 2); if (sand > 0.56 && !crack) v += 0.45 + 0.5 * Math.sin(Y * 0.8 + Math.sin(X * 0.06) * 4) * clamp((sand - 0.56) * 9);
      // круг: приподнятый диск с двумя орбитами и насечкой
      const q = hyp((X + 4) / 72, (Y - 2) / 44), a = Math.atan2((Y - 2) / 44, (X + 4) / 72), w = (px * 1.15) / 58; let orb = 0;
      if (q < 1) { v = 2.35 + back * 1.4 + sun * 0.7 + g * 0.75 + (h2(Math.floor((a / TAU) * 14 + 20), q > 0.62 ? 1 : 2) - 0.5) * 0.7; sm0 = 0; const cr = Math.abs(Math.sin(a * 2 + 0.4 + Math.sin(q * 9) * 0.3)) < 0.012 + 0.006 / (q + 0.1) && q > 0.3; if (cr) { v = 0.6; sm0 = 0.8; }
        for (const R of [0.93, 0.62, 0.34]) { if (Math.abs(q - R) < w * 1.2) { v = 0.7; orb = 1; } else if (q > R && q < R + w * 3.4 && Math.sin(a) < 0.2) v += 0.9; }
        if (q > 0.64 && q < 0.91) { const n = (a / TAU) * 28, f = Math.abs(n - Math.round(n)); if (f < 0.055 + (Math.round(n) % 7 === 0 ? 0.09 : 0) && (Math.round(n) % 7 === 0 || q > 0.82)) { v = 0.8; orb = 1; } }
        for (const [R, an, r] of [[0.62, 0.7, 0.085], [0.93, 2.5, 0.07], [0.62, 3.9, 0.06], [0.93, 5.3, 0.1]]) { const d = hyp(q * Math.cos(a) - R * Math.cos(an), q * Math.sin(a) - R * Math.sin(an)); if (d < r) { orb = d > r - w * 1.6 || d < r * 0.4 ? 1 : 0; v = orb ? 0.7 : 3.4 + back; } } }
      else if (q < 1 + w * 5) v = Math.sin(a) > 0.05 ? 0.5 + (q - 1) / w * 0.16 : 4.6 + back; else if (q < 1.1 && Math.sin(a) > 0) v -= 0.7;
      // кромка: свет заката на самом краю
      const eb = (fy - backEdge(fx)) / 0.6, el = lipX(fy) - fx; if (eb < 3.4 || !this.floor[i - W]) v = 6.4; else if (eb < 9) v += 1; if (el < 2.6) v = 5.9; else if (el < 10 && nz(X * 0.4, Y * 0.25) > 0.6) v -= 1.2;
      const D = pick(LEDGE, v, x, y), N = pick(NLEDGE, v * 0.88, x, y); this.put(i, D, N); this.lay[i] = 0; this.kind[i] = orb ? 4 : sm0 ? 3 : 0; if (sm0 || orb) this.seam[i] = clamp(1.25 - hyp(X, Y * 1.3) / 105);
      const ux = (fx - PUDDLE.x) / PUDDLE.rx, uy = (fy - PUDDLE.y) / PUDDLE.ry, d = hyp(ux, uy) * (1 + 0.09 * Math.sin(Math.atan2(uy, ux) * 3 + 1)); if (d < 1) { this.kind[i] = 1; this.seam[i] = d; } else if (d < 1.16) { this.kind[i] = 0; this.put(i, LEDGE[uy < 0 ? 0 : 6], NLEDGE[uy < 0 ? 0 : 6]); }
    }
  }

  /** t — время круга, k — насколько место уже второе (волна бежит от пантеры). */
  paint(px: Px, t: number, k = 0): void {
    const u = (((t % ROUND) + ROUND) % ROUND) / ROUND, s = Math.floor(u * ROUND * 6 + 1e-6) / (ROUND * 6), to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), r = k <= 0 ? -1 : k >= 1 ? 9 : k * 1.16, { day, night, far, kind, seam } = this, dark = (i: number) => far[i] < r;
    for (let i = 0; i < W * H; i++) { const n = far[i] < r; to[i] = n ? night[i] : day[i]; this.front[i] = n ? this.f1[i] : this.f0[i]; }
    const set = (x: number, y: number, c: RGB) => px.set(x, y, c);
    if (k > 0) { this.hole(px, s, dark); for (const [x, y, a, b] of this.stars) { const i = y * W + x; if (!dark(i)) continue; const tw = 0.5 + 0.5 * Math.sin((s * (1 + Math.floor(b * 3)) + a) * TAU), c: RGB = a > 0.8 ? [214, 255, 140] : a > 0.6 ? [255, 214, 240] : [214, 232, 255]; if (tw > 0.25) set(x, y, c); if (a > 0.72 && tw > 0.7) for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + p, y + q, NSKY[6]); }
      for (const g of this.hang) { const dy = -Math.round(g.up * clamp((k - 0.35) / 0.65) ** 0.6 + 2 * Math.sin(s * TAU + g.ph)); for (const q of g.P) { const y = q.y + dy; if (q.x >= 0 && y >= 0 && q.x < W && far[q.y * W + clamp(q.x, 0, W - 1)] < r) { set(q.x, y, q.c); const j = y * W + q.x; this.front[j] = Math.min(this.front[j], (DEEP_Y[g.l] - CAM[1]) / RAY[j * 3 + 1]); } } } }
    // птицы: три одинаковые на одном круге, за круг фона каждая долетает до места следующей
    for (let j = 0; j < 3; j++) { const a = ((j + u) / 3) * TAU, X = Math.round(262 + Math.cos(a) * 34), Y = Math.round(62 + Math.sin(a) * 9), w = Math.sin((u * 6 + j / 3) * TAU) > 0 ? 1 : -1, z = Math.sin(a) > 0 ? 4 : 3, c: RGB = dark(Y * W + X) ? [150, 190, 255] : [44, 14, 60]; for (let q = -z; q <= z; q++) set(X + q, Y - Math.round((Math.abs(q) * w) / 2.2) + (Math.abs(q) > 2 ? 1 : 0), c); set(X, Y + 1, c); }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const q = kind[i]; if (!q) continue; const n = dark(i);
      if (q === 1) { const d = seam[i], gl = Math.sin(y * 2.3 + Math.sin(x * 0.21 + s * TAU) * 1.4) * Math.sin(x * 0.33 - s * TAU * 2 + y), v = (1 - d) * 2.2; set(x, y, n ? (gl > 0.8 ? LIME[2] : pick(NSKY, 1.6 + v, x, y, 0.8)) : gl > 0.84 && d < 0.85 ? SKY[9] : pick(SKY, 2.6 + v * 1.9, x, y, 0.8)); }
      else if (q === 2) { const gl = Math.sin(y * 1.3 + x * 0.35 - s * TAU * 2) + Math.sin(x * 0.7 + y * 0.4 + s * TAU); if (gl > 1.25) set(x, y, n ? [220, 255, 170] : [255, 246, 200]); else if (gl < -1.1) set(x, y, n ? NDEEP[4] : DEEP[4]); }
      else if (n && (q === 3 || q === 4)) { const g = seam[i] * (q === 4 ? 1.25 : 0.95) + 0.14 * Math.sin(s * TAU + far[i] * 12); if (g > 0.18) set(x, y, LIME[clamp(Math.floor(g * 3.4 + (bay(x, y) - 0.5) * 0.7), 0, 4)]); }
      else if (q === 5 && !n) { if (nz(x * 0.09 + h2(y, 3) * 40, y * 7) > 0.74 && Math.sin((h2(y, 8) + s * (1 + (y % 2))) * TAU) > 0.3) set(x, y, P5[4]); }
    }
    this.grass(px, s, dark);
    // кромка волны, пока одно место сменяет другое
    if (k > 0 && k < 1) for (let i = 0; i < W * H; i++) { const e = far[i] - r; if (e < 0.012 && e > -0.03) { const x = i % W, y = (i / W) | 0; set(x, y, e > -0.004 ? LIME[4] : bay(x, y) > 0.35 ? LIME[3] : LIME[2]); } }
  }
  /** Чёрная дыра на месте солнца: тень, обод фотонов, диск перед ней и его отражение дугой сверху. */
  private hole(px: Px, s: number, dark: (i: number) => boolean): void {
    const R = 34, { x: X, y: Y } = SUN, HOT = P('#3a6a10 #7cc41a #c6ff3a #f0ffb0 #ffffff'), VI = P('#2c1a70 #5a34c0 #a070ff #e4c8ff #ffffff');
    for (let y = Y - 74; y <= Y + 74; y++) for (let x = X - 122; x <= X + 122; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || !dark(y * W + x) || this.lay[y * W + x]) continue; const dx = x - X, dy0 = y - Y, dy = dy0 + dx * 0.16, d = hyp(dx, dy0); let c: RGB | null = null;
      const swirl = (q: number, a: number) => 0.5 + 0.5 * Math.sin(a * 6 + q * 9 - s * TAU * 2) * Math.sin(a * 3 - q * 5 - s * TAU);
      if (d < R) c = [2, 2, 8]; else if (d < R + 2.2) c = HOT[4]; else if (d < R + 15) { const q = (d - R) / 15, v = 3.7 - q * 3.6 + swirl(q, Math.atan2(dy0, dx)) * 1.5; if (v > 0.6 + bay(x, y)) c = HOT[clamp(Math.floor(v), 0, 4)]; }
      const e = hyp(dx / 112, dy / 17); if (e < 1 && e > 0.33 && (dy > -1.5 || d > R + 1)) { const v = 4.6 - (e - 0.33) * 5.4 + (swirl(e * 2, Math.atan2(dy * 6, dx)) - 0.4) * 2 + (dx < 0 ? 0.7 : -0.3); if (v > 0.25 + bay(x, y) * 0.9) c = (e > 0.74 ? VI : HOT)[clamp(Math.floor(v + (e > 0.74 ? 0.8 : 0)), 0, 4)]; }
      if (c) px.set(x, y, c);
    }
  }
  /** Сухая трава у обрыва: качается, просвечена закатом. */
  private grass(px: Px, s: number, dark: (i: number) => boolean): void {
    const T = P('#6a2438 #b0502e #f0a040 #ffe08a'), N = P('#12204a #24508a #4aa06a #c6ff6a');
    for (const [X, Y, n, hgt] of [[80, -56, 17, 27], [-86, -40, 12, 20], [96, 44, 13, 24], [-20, -84, 8, 13]]) { const [bx, by] = project([X, Y, 0]); for (let j = 0; j < n; j++) { const a = (j / (n - 1) - 0.5) * 2, l = hgt * (0.62 + 0.5 * h2(j, X)), sw = Math.sin((s + h2(j, 5) * 0.2) * TAU + a) * 2.2; for (let q = 0; q <= l; q++) { const k = q / l, x = Math.round(bx + a * 6 + a * l * 0.75 * k * k + sw * k * k), y = Math.round(by - q * (1 - 0.18 * Math.abs(a) * k)), i = clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1), R = dark(i) ? N : T, c = R[clamp(Math.floor(k * 3.4 + (j % 3 === 0 ? 0.5 : 0) - (j % 2) * 0.5), 0, 3)]; px.set(x, y, c); if (k < 0.55) px.set(x + 1, y, R[0]); if (j % 4 === 0 && k > 0.8) { px.set(x + 1, y, c); px.set(x - 1, y, R[2]); } } } }
  }
}
const P5 = P('#f2583c #ff8038 #ffb03c #ffdc6a #fff8d0'); void GLOW; void NGLOW;
