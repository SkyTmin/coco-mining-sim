// Два мира на одном поле: наша лунная ночь и то, что за разрезом. Трава, луна, вещи, которые режутся по-настоящему.
import { add, at, basis, CAM, clamp, dir, dot, ell, GND, groundAt, H, hex, hyp, inv, len, mix, norm, project, Px, shape, sub, W, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { INK } from './hero';

export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const C = (...h: string[]): RGB[] => h.map(hex);
export const HZ = 104; // край поля на экране
/** Круг фона: трава, облака, лепестки и лучи чёрного солнца возвращаются в начало за 4 секунды.
 *  t — секунда круга, w — длина волны в полный круг. Всё, что шевелит фон, считается только от t. */
export const ROUND = 4, Q1 = (2 * Math.PI) / ROUND;

// ——— Небо, луна, холмы ———
export const MOON = { x: 232, y: 58, r: 43 };
export interface MoonCut { on: boolean; a: number; s: number; g: number; line: number }
export class Back {
  a = new Uint8ClampedArray(W * H * 4);
  b = new Uint8ClampedArray(W * H * 4);
  hill = new Uint8Array(W * H); // 1 — холмы и поле: закрывают луну
  constructor() {
    this.a.set(this.make(C('#140f52', '#20167a', '#3a219c', '#6730b4', '#a044bf', '#dc62b4', '#ff93a0', '#ffc79a'), C('#5a3aa8', '#43298c', '#2c1a6b'), C('#2a1a62', '#38257c', '#4a3496', '#5e47ae'), true));
    this.b.set(this.make(C('#5a0726', '#8c0c2c', '#c3172c', '#ea3324', '#ff5a1c', '#ff8420', '#ffae2c', '#ffd950'), C('#8c1028', '#4a0820', '#1c0418'), C('#120310', '#1f0518', '#350a20', '#5a1226'), false));
  }
  private make(sky: RGB[], hl: RGB[], gr: RGB[], first: boolean): Uint8ClampedArray {
    const px = new Px();
    const n = sky.length;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = (y / 112) * n + ((((x >> 1) + (y >> 1)) & 1) ? 0.22 : -0.22);
        px.set(x, y, sky[clamp(Math.floor(v), 0, n - 1)]);
      }
    if (first) { const r = rng(5); for (let i = 0; i < 46; i++) { const y = Math.floor(r() * r() * 62); px.set(Math.floor(r() * W), y, r() < 0.3 ? hex('#ffffff') : hex('#a98af0')); } }
    // холмы: плоские силуэты с зубцами леса
    const hills = [
      (x: number) => 84 - 14 * Math.exp(-(((x - 70) / 60) ** 2)) - 8 * Math.exp(-(((x - 190) / 40) ** 2)),
      (x: number) => 93 - 15 * Math.exp(-(((x - 20) / 52) ** 2)) - 9 * Math.exp(-(((x - 300) / 60) ** 2)) - Math.abs(((x * 7) % 11) - 5) * 0.55,
      (x: number) => 102 - 10 * Math.exp(-(((x - 330) / 80) ** 2)) - 4 * Math.sin(x * 0.03) - Math.abs(((x * 5) % 9) - 4) * 0.9,
    ];
    hills.forEach((f, i) => { for (let x = 0; x < W; x++) for (let y = Math.floor(f(x)); y < H; y++) { px.set(x, y, hl[i]); this.hill[y * W + x] = 1; } });
    for (let y = HZ; y < H; y++)
      for (let x = 0; x < W; x++) {
        const g = groundAt(x + 0.5, y + 0.5);
        if (!g) continue;
        const v = Math.sin(g[0] * 0.018 + Math.sin(g[1] * 0.014) * 1.5) + Math.sin(g[1] * 0.021 + g[0] * 0.009);
        px.set(x, y, gr[clamp(Math.floor(1.4 + v * 0.9 + (y - HZ) / 90 + ((x + y) & 1) * 0.25), 0, 3)]);
      }
    return px.data;
  }
  paint(px: Px, t0: number, breeze: number, mask: Uint8Array | null, all: number, mc: MoonCut): void {
    if (!mask) px.data.set(all ? this.b : this.a);
    else for (let i = 0; i < W * H; i++) { const s = mask[i] ? this.b : this.a, j = i * 4; px.data[j] = s[j]; px.data[j + 1] = s[j + 1]; px.data[j + 2] = s[j + 2]; px.data[j + 3] = 255; }
    // луна из двух половин (или чёрное солнце за разрезом)
    const { x: mx, y: my, r } = MOON, n = [-Math.sin(mc.a), Math.cos(mc.a)], t = [Math.cos(mc.a), Math.sin(mc.a)];
    const R = r + 26;
    for (let y = Math.max(0, my - R); y < Math.min(H, my + R); y++)
      for (let x = Math.max(0, mx - R); x < Math.min(W, mx + R); x++) {
        const i = y * W + x;
        if (this.hill[i]) continue;
        const side = mask ? mask[i] : all;
        const dx = x - mx, dy = y - my;
        if (side) {
          const h = hyp(dx, dy), a = Math.atan2(dy, dx);
          const e = r + 3 + Math.abs(((a * 11 + t0 * 0.75 + 50) % 1) - 0.5) * 9 + Math.sin(a * 5 - t0 * Q1) * 2;
          if (h < r - 3) px.set(x, y, h < r - 7 ? SUN[0] : SUN[1]); else if (h < e) px.set(x, y, h < r ? SUN[2] : SUN[3]);
          continue;
        }
        const d = dx * n[0] + dy * n[1];
        const sg = d > 0 ? 1 : -1;
        const X = dx - t[0] * mc.s * sg - n[0] * mc.g * sg, Y = dy - t[1] * mc.s * sg - n[1] * mc.g * sg;
        const dd = X * n[0] + Y * n[1];
        const h = hyp(X, Y);
        if (h < r && (dd > 0 ? 1 : -1) === sg) {
          if (mc.on && Math.abs(dd) < 1.2) { px.set(x, y, mc.line > 0 ? MO[4] : MO[0]); continue; }
          const cr = hyp(X + 15, Y + 9) < 9 || hyp(X - 13, Y - 14) < 12 || hyp(X - 18, Y + 15) < 5 || hyp(X + 9, Y - 19) < 5;
          const lit = hyp(X + 7, Y + 7) < r - 3;
          px.set(x, y, cr ? (lit ? MO[1] : MO[0]) : lit ? (hyp(X + 13, Y + 12) < r - 14 ? MO[3] : MO[2]) : MO[1]);
        } else if (mc.on && mc.line > 0 && Math.abs(d) < 1 && hyp(dx, dy) < r + 26 * mc.line) px.set(x, y, MO[4]);
        else if (h < r + 5 && ((x + y) & 1) && !mc.on) px.blend(x, y, MO[1], 0.35);
      }
    // плоские облака-ленты, как на старых ширмах: висят на невидимых нитях и покачиваются
    for (const [y, l, o, f] of [[24, 92, 84, 0], [44, 74, 268, 2.1], [70, 120, 150, 4.2]]) {
      const cx = o + Math.sin(t0 * Q1 + f) * 3 * breeze;
      for (let k = 0; k < 3; k++) {
        const yy = y + k * 5 - 5, ll = l * [0.55, 1, 0.42][k], sx = cx + [-14, 0, 26][k];
        for (let x = Math.max(0, Math.floor(sx - ll / 2)); x < Math.min(W, sx + ll / 2); x++)
          for (let q = 0; q < 5; q++) {
            const ed = Math.min(x - (sx - ll / 2), sx + ll / 2 - x);
            if (ed < 2 && (q === 0 || q === 4)) continue;
            const i = (yy + q) * W + x;
            if (this.hill[i]) continue;
            const s = mask ? mask[i] : all;
            px.set(x, yy + q, (s ? CB : CA)[q === 4 ? 0 : q === 0 ? 2 : 1]);
          }
      }
    }
  }
}
const SUN = C('#120310', '#3a0820', '#ffffff', '#ffe98a');
const MO = C('#e88ab4', '#ffbfb0', '#ffe3c0', '#fff6dc', '#ffffff');
const CA = C('#5a2ea6', '#8a48c0', '#c676cf');
const CB = C('#8c0c2c', '#c3172c', '#ff7a2c');

// ——— Трава ———
interface Blade { x: number; y: number; h: number; f: number; hue: number; pl: boolean; cut: number; lean: number; z: number }
const GA = [C('#33218a', '#5843b4', '#8672d8', '#b9a8f2', '#f0e6ff'), C('#2c1c7c', '#4b38a4', '#7460c8', '#a08ee8', '#ffe0ee')];
const GAd = [C('#1c1254', '#2e2076', '#43319a', '#5c48b4', '#8d78d2'), C('#1a104c', '#281c6c', '#3b2b8c', '#523fa8', '#8d78d2')];
const GB = [C('#0e020c', '#22061a', '#4a0c1e', '#a32018', '#ffb02c'), C('#0c020a', '#1c0416', '#3a0a1c', '#7a1620', '#ff6a1c')];
export interface Shock { p: V3; r: number; v: number; k: number }
export class Grass {
  bl: Blade[] = [];
  constructor() {
    const r = rng(78); // поле одно на все жизни: оно и есть фон
    let guard = 0;
    while (this.bl.length < 2900 && guard++ < 9000) {
      const sy = HZ + 2 + Math.pow(r(), 1.15) * (H + 22 - HZ), g = groundAt(r() * (W + 16) - 8, sy);
      if (!g) continue;
      const clump = Math.sin(g[0] * 0.035 + 1) * Math.sin(g[1] * 0.03) > -0.35 ? 1 : 0.6;
      this.bl.push({ x: g[0], y: g[1], h: (8 + r() * 9) * clump * (g[1] < -200 ? 1.3 : 1), f: r() * 6.28, hue: r() < 0.55 ? 0 : 1, pl: r() < 0.2, cut: 1, lean: r() * 0.5 - 0.1, z: 0 });
    }
    this.bl.sort((a, b) => a.y - b.y);
  }
  step(dt: number): void { for (const b of this.bl) if (b.cut < 1) b.cut = Math.min(1, b.cut + dt * 0.075); }
  get whole(): boolean { return this.bl.every((b) => b.cut === 1); }
  /** Ветер: порывы катятся по полю волной. */
  static wind(x: number, y: number, T: number, w: number): number {
    const g = Math.sin(x * 0.02 - T * Q1 + Math.sin(y * 0.017) * 1.4);
    return w * (0.35 + 0.65 * g * g * g + 0.18 * Math.sin(T * Q1 * 3 + x * 0.21 + y * 0.13));
  }
  paint(px: Px, T: number, w: number, feet: V3[], sh: Shock[], dark: Uint8Array, mask: Uint8Array | null, all: number): void {
    for (const b of this.bl) {
      const h0 = b.h * b.cut;
      if (h0 < 1) continue;
      let bx = Grass.wind(b.x, b.y, T, w) + b.lean * 0.6, by = 0.15 * w * Math.sin(T * Q1 + b.f), fl = 1;
      for (const f of feet) {
        const dx = b.x - f[0], dy = b.y - f[1], d2 = dx * dx + dy * dy;
        if (d2 < 260 && f[2] < 12) { const d = Math.sqrt(d2) || 1, k = (1 - d / 16.2) * 1.5; bx += (dx / d) * k; by += (dy / d) * k; fl = Math.min(fl, 0.35 + d / 24); }
      }
      for (const s of sh) {
        const dx = b.x - s.p[0], dy = b.y - s.p[1], d = hyp(dx, dy) || 1, e = (d - s.r) / 26;
        if (e < 0.4 && e > -2.2) { const k = s.k * (e > 0 ? 1 - e / 0.4 : 1 + e / 2.2); bx += (dx / d) * k * 2; by += (dy / d) * k * 2; }
      }
      const bl = hyp(bx, by), up = 1 / Math.sqrt(1 + bl * bl), h = h0 * fl;
      const q0 = project([b.x, b.y, 0]);
      const q1 = project([b.x + bx * h * 0.28 * up, b.y + by * h * 0.28 * up, h * 0.56 * (0.4 + up * 0.6)]);
      const q2 = project([b.x + bx * h * up, b.y + by * h * up, h * up]);
      const X0 = q0[0], ix = Math.floor(X0), iy = Math.floor(q0[1]);
      const bi = clamp(iy, 0, H - 1) * W + clamp(ix, 0, W - 1);
      const side = mask ? mask[bi] : all;
      const shd = dark[bi];
      const pal = side ? GB[b.hue] : (shd ? GAd : GA)[b.hue];
      const z = len(sub([b.x, b.y, h * 0.4], CAM)) - 1;
      const n = Math.max(2, Math.ceil(hyp(q2[0] - X0, q2[1] - q0[1]) * 1.1));
      const fat = q0[3] > 1.3;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = 1 - t;
        const x = Math.floor(a * a * X0 + 2 * a * t * q1[0] + t * t * q2[0]), y = Math.floor(a * a * q0[1] + 2 * a * t * q1[1] + t * t * q2[1]);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const id = y * W + x;
        if (px.z[id] < z) continue;
        const tip = t > 0.72 && b.cut > 0.6;
        const c = tip ? (b.pl ? pal[4] : pal[3]) : t > 0.4 ? pal[2] : t > 0.15 ? pal[1] : pal[0];
        px.set(x, y, c);
        if ((fat && t < 0.6) || (tip && b.pl)) { if (x + 1 < W && px.z[id + 1] >= z) px.set(x + 1, y, c); }
      }
    }
  }
  /** Срезать всё в полосе вдоль отрезка. */
  mow(a: V3, b: V3, w: number, to: number, clip: (p: V3) => void, r: () => number): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    for (const g of this.bl) {
      const t = clamp(((g.x - a[0]) * dx + (g.y - a[1]) * dy) / L2);
      if (hyp(g.x - a[0] - dx * t, g.y - a[1] - dy * t) < w && g.cut > to) { if (r() < 0.3) clip([g.x, g.y, g.h * 0.6]); g.cut = to; }
    }
  }
}

// ——— Вещи, которые режутся ———
export type Kind = 'melon' | 'rock' | 'lamp' | 'daruma';
export interface Piece { c: V3; com: V3; m: M3; v: V3; w: V3; cuts: { n: V3; d: number }[]; pts: V3[]; held: boolean; fixed: boolean; hand: number; sink: boolean; heat: number; age: number; rest: number }
export interface Thing { k: Kind; ps: Piece[]; id: number; age: number }
export const RAD: Record<Kind, number> = { melon: 13, rock: 26, lamp: 30, daruma: 14.5 };
export const org = (q: Piece): V3 => sub(q.c, dir(q.m, q.com));
export function thing(k: Kind, p: V3, id: number, yaw = 0): Thing {
  const com: V3 = k === 'daruma' ? [0, 0, -7] : [0, 0, 0], m = basis(yaw);
  return { k, id, age: 0, ps: [{ c: add(p, dir(m, com)), com, m, v: [0, 0, 0], w: [0, 0, 0], cuts: [], pts: [], held: false, fixed: k === 'lamp', hand: -1, sink: false, heat: 0, age: 0, rest: 0 }] };
}
// опорные точки поверхности и объёма — чтобы половинки падали и ложились как настоящие
const SURF: Partial<Record<Kind, V3[]>> = {}, VOL: Partial<Record<Kind, V3[]>> = {};
function cloud(k: Kind): [V3[], V3[]] {
  if (!SURF[k]) {
    const a: V3[] = [], b: V3[] = [];
    if (k === 'lamp') {
      for (const [z, w, h] of [[-24, 10, 4], [-10, 4.6, 11], [3, 9, 2.4], [12, 7.4, 7], [22, 15, 3], [30, 6, 3]]) for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const t of [-1, 1]) { a.push([x * w, y * w, z + t * h]); b.push([x * w * 0.6, y * w * 0.6, z + t * h * 0.6]); }
    } else for (let i = 0; i < 150; i++) {
      const z = 1 - (2 * i + 1) / 150, r = Math.sqrt(1 - z * z), t = i * 2.39996, R = RAD[k];
      const u: V3 = [Math.cos(t) * r * R, Math.sin(t) * r * R, z * R * (k === 'melon' ? 0.93 : 1)];
      a.push(u); for (const s of [0.3, 0.6, 0.85]) b.push([u[0] * s, u[1] * s, u[2] * s]);
    }
    SURF[k] = a; VOL[k] = b;
  }
  return [SURF[k]!, VOL[k]!];
}
const inside = (q: Piece, v: V3) => q.cuts.every((c) => dot(v, c.n) <= c.d + 0.01);
/** Пересчитать центр тяжести и опору куска после разреза. */
export function reform(k: Kind, q: Piece): void {
  const p = org(q), [a, b] = cloud(k);
  q.pts = a.filter((v) => inside(q, v));
  // край среза: точки поверхности, спроецированные на плоскость
  for (const c of q.cuts) for (const v of a) { const d = dot(v, c.n) - c.d; if (Math.abs(d) < 4.5) { const w = add(v, c.n, -d); if (inside(q, w)) q.pts.push(w); } }
  const vs = b.filter((v) => inside(q, v));
  if (vs.length) q.com = vs.reduce<V3>((s, v) => add(s, v, 1 / vs.length), [0, 0, 0]);
  q.c = add(p, dir(q.m, q.com));
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export { cross };
export function spin(m: M3, w: V3, dt: number): M3 {
  const f = norm(add(m.f, cross(w, m.f), dt));
  let s = add(m.s, cross(w, m.s), dt); s = norm(add(s, f, -dot(s, f)));
  const u = cross(f, s), k = dot(u, m.u) < 0 ? -1 : 1;
  return { f, s, u: [u[0] * k, u[1] * k, u[2] * k] };
}
const G = 330;
/** Шаг твёрдого тела: тяжесть, удар о землю в точке касания, трение, качение. Возвращает силу удара. */
export function stepPiece(t: Thing, q: Piece, dt: number): number {
  if (q.held || q.hand >= 0) return 0;
  if (q.sink) { q.c[2] -= dt * 10; return 0; }
  if (q.fixed) return 0;
  q.v[2] -= G * dt;
  q.c = add(q.c, q.v, dt); q.m = spin(q.m, q.w, dt);
  const R = RAD[t.k], I = 0.42 * R * R, cs: V3[] = [];
  if (!q.cuts.length && t.k !== 'lamp') {
    const r: V3 = t.k === 'daruma' ? [14, 14.5, 15] : t.k === 'melon' ? [13, 13, 12] : [26.5, 24.5, 23];
    const d: V3 = [-q.m.f[2] * r[0], -q.m.s[2] * r[1], -q.m.u[2] * r[2]], l = len(d) || 1;
    cs.push(dir(q.m, sub([(d[0] * r[0]) / l, (d[1] * r[1]) / l, (d[2] * r[2]) / l], q.com)));
  } else {
    const all = q.pts.map((v) => dir(q.m, sub(v, q.com))).filter((r) => q.c[2] + r[2] < 0.05).sort((a, b) => a[2] - b[2]);
    if (all.length) { cs.push(all[0]); const far = all.reduce((a, b) => (hyp(b[0] - all[0][0], b[1] - all[0][1]) > hyp(a[0] - all[0][0], a[1] - all[0][1]) ? b : a)); cs.push(far); const n = [-(far[1] - all[0][1]), far[0] - all[0][0]]; const th = all.reduce((a, b) => (Math.abs((b[0] - all[0][0]) * n[0] + (b[1] - all[0][1]) * n[1]) > Math.abs((a[0] - all[0][0]) * n[0] + (a[1] - all[0][1]) * n[1]) ? b : a)); cs.push(th); }
  }
  let hit = 0, push = 0;
  for (let it = 0; it < 2; it++)
    for (const r of cs) {
      const pen = -(q.c[2] + r[2]);
      if (pen < 0) continue;
      push = Math.max(push, pen);
      const vp = add(q.v, cross(q.w, r));
      if (vp[2] < 0) {
        const rn = cross(r, [0, 0, 1]), e = vp[2] < -45 ? (t.k === 'rock' ? 0.12 : 0.34) : 0;
        const j = (-(1 + e) * vp[2]) / (1 + dot(rn, rn) / I);
        hit = Math.max(hit, -vp[2]);
        q.v[2] += j; q.w = add(q.w, cross(r, [0, 0, j]), 1 / I);
        const sp = hyp(vp[0], vp[1]);
        if (sp > 0.01) {
          const td: V3 = [-vp[0] / sp, -vp[1] / sp, 0], rt = cross(r, td);
          const jt = Math.min(sp / (1 + dot(rt, rt) / I), 0.7 * j);
          q.v = add(q.v, td, jt); q.w = add(q.w, cross(r, [td[0] * jt, td[1] * jt, 0]), 1 / I);
        }
      }
    }
  if (cs.length && push > 0) {
    q.c[2] += push * 0.6;
    const k = Math.exp(-dt * (t.k === 'daruma' ? 0.75 : 2.6)); q.w = [q.w[0] * k, q.w[1] * k, q.w[2] * Math.exp(-dt * 4)];
    const f = Math.exp(-dt * 1.2); q.v[0] *= f; q.v[1] *= f;
    // неваляшка сама, не торопясь, поворачивается обратно лицом к зрителю
    if (t.k === 'daruma') { const h = dir(q.m, [1, 0, 0]), e = Math.atan2(h[1], h[0]) - 1.75, d = Math.atan2(Math.sin(e), Math.cos(e)); q.w[2] -= Math.max(-0.9, Math.min(0.9, d * 1.6)) * dt * 4; }
  }
  return hit;
}
const GREEN: Ramp = C('#0c3a3a', '#16694a', '#2fa352', '#8adf5a', '#f4ffd0'), DGREEN: Ramp = C('#0a2430', '#0f4038', '#176a42', '#2f9a4a');
const STONE: Ramp = C('#2c2458', '#54488c', '#8d82bd', '#cfc6ea'), ROCK: Ramp = C('#1c1440', '#3a2c66', '#65508f', '#a288bf');
const RIND = hex('#d9f7b0'), FLESH = hex('#ff3d55'), FLESH2 = hex('#ff7a78'), SEED = hex('#2a0820');
const GEO = C('#0a5f86', '#17c9b9', '#8ffff0', '#ffffff'), DAR: Ramp = C('#5a0a3a', '#a3123c', '#ee3a2c', '#ff8a52', '#ffe6bd');
export function thingPrims(t: Thing): Prim[] {
  const out: Prim[] = [];
  for (const q of t.ps) {
    const m = q.m, sc = 1, o = org(q);
    const face = (v: V3): V3 | null => { for (const c of q.cuts) if (Math.abs(dot(v, c.n) - c.d) < 0.55) return c.n; return null; };
    const put = (pr: Prim, off: V3) => {
      pr.cuts = q.cuts.map((c) => ({ n: c.n, d: (c.d - dot(c.n, off)) }));
      const dec = pr.dec;
      pr.dec = (v, n, p) => {
        const g: V3 = [v[0] + off[0], v[1] + off[1], v[2] + off[2]];
        if (q.held && q.cuts.length) { const c = q.cuts[q.cuts.length - 1]; if (Math.abs(dot(g, c.n) - c.d) < 0.8) return GEO[3]; }
        else { const fn = face(g); if (fn) return inner(t.k, g, q.heat, fn); }
        return dec ? dec(v, n, p) : null;
      };
      out.push(pr);
    };
    if (t.k === 'melon') put(ell(o, m, [13 * sc, 13 * sc, 12 * sc], GREEN, 0, (v) => { const a = Math.atan2(v[1], v[2]); return Math.sin(a * 7 + Math.sin(v[0] * 0.7) * 0.8) > 0.35 ? DGREEN : null; }), [0, 0, 0]);
    else if (t.k === 'rock') put(shape(o, m, 34 * sc, (x, y, z) => { const s = 1 / (sc * 1.45); x *= s; y *= s; z *= s; return (Math.max(hyp(x / 1.12, y, z * 1.12) - 19, Math.abs(x * 0.7 + y * 0.6 + z * 0.39) - 17, Math.abs(x * 0.5 - y * 0.8 + z * 0.33) - 16, Math.abs(x * 0.35 + y * 0.3 - z * 0.88) - 15) + Math.sin(x * 0.45) * Math.sin(y * 0.4 + 1) * 0.6) * sc * 1.3; }, ROCK), [0, 0, 0]);
    else if (t.k === 'daruma') put(ell(o, m, [14 * sc, 14.5 * sc, 15 * sc], DAR, 0, daruma), [0, 0, 0]);
    else {
      const box = (a: number, b: number, c: number, e = 1.4) => (x: number, y: number, z: number) => { const qa = Math.abs(x) - a * sc + e, qb = Math.abs(y) - b * sc + e, qc = Math.abs(z) - c * sc + e; return Math.min(Math.max(qa, qb, qc), 0) + hyp(Math.max(qa, 0), Math.max(qb, 0), Math.max(qc, 0)) - e; };
      const P = (z: number, br: number, f: Prim['fn'], dec?: Prim['dec']) => put(shape(at(o, m, [0, 0, z * sc]), m, br * sc, f, STONE, dec), [0, 0, z * sc]);
      P(-24, 15, box(10, 10, 4)); P(-10, 13, box(4.6, 4.6, 11)); P(3, 13, box(9, 9, 2.4));
      P(12, 13, box(7.4, 7.4, 7), (v) => (Math.abs(v[2]) < 4.4 && (Math.abs(v[0]) < 4 || Math.abs(v[1]) < 4) && Math.max(Math.abs(v[0]), Math.abs(v[1])) > 6.4 ? (Math.abs(v[2]) < 3 && Math.min(Math.abs(v[0]), Math.abs(v[1])) < 2.6 ? hex('#fff3b0') : hex('#ffb02c')) : null));
      P(24, 21, (x, y, z) => { const w = (9.5 - z) * 0.92 + Math.max(0, Math.max(Math.abs(x), Math.abs(y)) - 11) * 0.5; return Math.max((Math.max(Math.abs(x), Math.abs(y)) - w) * 0.7, -z - 5, z - 7); });
      P(33, 5, (x, y, z) => hyp(x, y, z) - 3.8 * sc);
    }
  }
  return out;
}
function inner(k: Kind, v: V3, heat: number, fn: V3): RGB {
  const r = hyp(v[0], v[1], v[2]);
  if (k === 'melon') {
    if (r > 11.7) return RIND;
    if (r > 10.6) return FLESH2;
    const a = Math.atan2(v[1] + v[0] * 0.6, v[2] - v[0] * 0.3);
    return r > 5 && r < 8.4 && Math.abs(((a * 1.6 + 20) % 1) - 0.5) < 0.17 ? SEED : FLESH;
  }
  if (k === 'rock') {
    if (r > 22) return hex('#8d72b8');
    // друза: кристаллы растут от корки к середине, у каждого светлая и тёмная грань
    const a = norm(cross(fn, Math.abs(fn[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])), b = cross(fn, a), x = dot(v, a), y = dot(v, b);
    const an = (Math.atan2(y, x) / (2 * Math.PI) + 1) * 15, i = Math.floor(an) % 15, f = an % 1, hh = ((i * 7919) % 13) / 13, h = hyp(x, y);
    if (h > 19.4) return GEO[0];
    const tip = 4 + hh * 7, w = (h - tip) / (20 - tip);
    if (w > 0 && Math.abs(f - 0.5) < w * 0.62) return GEO[clamp((f < 0.5 ? 2 : 1) + (heat > 0.7 ? 1 : 0) + (w < 0.22 ? 1 : 0), 0, 3)];
    return h < 5 && heat > 0.4 ? GEO[3] : hex('#083a6a');
  }
  if (k === 'daruma') return r > 13 ? hex('#a3123c') : r > 12 ? hex('#ffe6bd') : hex('#e2b98a');
  return heat > 0.3 ? hex('#fff3b0') : hex('#b7abd9');
}
const daruma = (v: V3): RGB | Ramp | null => {
  const a = Math.atan2(v[1], v[0]), e = v[2] / 15, aa = Math.abs(a);
  const h = hyp(aa / 0.85, (e - 0.12) / 0.5);
  if (h < 1) {
    if (hyp((aa - 0.36) / 0.24, (e - 0.16) / 0.19) < 1) return hyp((aa - 0.34) / 0.1, (e - 0.16) / 0.09) < 1 && a > 0 ? INK : hex('#ffffff');
    if (Math.abs(e - 0.42 + aa * 0.12) < 0.07 && aa > 0.12) return INK;
    if (Math.abs(e + 0.2 - aa * 0.2) < 0.05 && aa < 0.3) return INK;
    return hex('#ffe6bd');
  }
  if (h < 1.12) return hex('#7a1030');
  return e < -0.2 && Math.abs(aa - 1.1 - e * 0.5) < 0.09 ? hex('#ffd23c') : null;
};
/** Разрубить всё, что задевает плоскость через точку c с нормалью n (мир). */
export function split(t: Thing, c: V3, n: V3): boolean {
  const more: Piece[] = [];
  for (const q of t.ps) {
    if (t.ps.length + more.length > 5) break;
    const ln = inv(q.m, n), d = dot(n, sub(c, org(q)));
    if (Math.abs(d) > RAD[t.k] * 0.8) continue;
    const b: Piece = { ...q, v: [...q.v], w: [...q.w], c: [...q.c], cuts: [...q.cuts, { n: [-ln[0], -ln[1], -ln[2]], d: -d }], held: true, fixed: false };
    q.cuts = [...q.cuts, { n: ln, d }]; q.held = true;
    reform(t.k, q); reform(t.k, b);
    if (t.k === 'lamp') { q.fixed = org(q)[2] > q.c[2]; b.fixed = !q.fixed; }
    more.push(b);
  }
  t.ps.push(...more);
  return more.length > 0;
}
export { dir, GND };

// ——— Летучее ———
export interface Fx { k: 'clip' | 'spark' | 'dust' | 'petal' | 'seed' | 'juice' | 'ghost' | 'z' | 'ember' | 'star' | 'tsuke'; p: V3; v: V3; t: number; life: number; s: number; c?: number; a?: number }
/** Лепестки ветра: четыре пути, на каждом два лепестка друг за другом, поэтому круг замыкается сам. */
const WAY = [[-150, 66, 9], [-60, 118, 12], [-10, 84, 8], [36, 140, 15]];
export function petals(t: number, breeze: number): Fx[] {
  const out: Fx[] = [];
  WAY.forEach(([y, z, fall], i) => {
    if ((i + 0.5) / WAY.length > breeze) return;
    for (let j = 0; j < 2; j++) {
      const u = ((t + i * 1.13) % ROUND) + j * ROUND;
      out.push({ k: 'petal', p: [-205 + 62 * u, y + Math.sin(u * 1.4 + i) * 10, Math.max(1, z - fall * u + Math.sin(u * 2.3 + i) * 5)], v: [0, 0, 0], t: 0, life: 9, s: 2.7 - i * 0.2, c: i * 0.7, a: u * (4 + i * 0.7) });
    }
  });
  return out;
}
export function line(px: Px, x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) px.set(Math.round(mix(x0, x1, i / n)), Math.round(mix(y0, y1, i / n)), c);
}
const SP = C('#ffffff', '#fff3b0', '#ffb02c', '#ee2b3b'), DU = C('#efe4ff', '#b9a8f2', '#7460c8'), PE = C('#ff4a5c', '#ff9a6a', '#c71d5a'), JU = C('#ff3d55', '#ff9a98'), CLP = C('#d8caff', '#8672d8'), EM = C('#ffffff', '#ffd23c', '#ff6a1c', '#8c0c2c');
export function paintFx(px: Px, fx: Fx[], T: number): void {
  for (const f of fx) {
    const q = project(f.p), u = f.t / f.life, X = Math.round(q[0]), Y = Math.round(q[1]);
    const z = len(sub(f.p, CAM));
    const vis = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && px.z[y * W + x] > z;
    if (f.k === 'spark') { const b = project(add(f.p, f.v, -0.04)); line(px, q[0], q[1], b[0], b[1], SP[Math.min(3, Math.floor(u * 4))]); }
    else if (f.k === 'clip' || f.k === 'petal') {
      const a = (f.a ?? T * (4 + (f.c ?? 0))) + f.p[0] * 0.3, c = f.k === 'clip' ? CLP : PE, l = f.s * q[3];
      const dx = Math.cos(a) * l, dy = Math.sin(a * 0.7) * l * 0.6;
      for (let i = -2; i <= 2; i++) { const x = Math.round(X + dx * i / 2), y = Math.round(Y + dy * i / 2); if (vis(x, y)) { px.set(x, y, c[i < 0 ? 0 : 1]); if (f.k === 'petal' && Math.abs(i) < 2 && vis(x, y + 1)) px.set(x, y + 1, c[Math.sin(a) > 0 ? 0 : 2]); } }
    } else if (f.k === 'dust') {
      const r = f.s * (0.5 + u) * q[3];
      for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) {
        if (hyp(x, y) > r || (u > 0.35 && ((x + X + y + Y) & 1)) || (u > 0.7 && ((x + X) & 1)) || !vis(X + x, Y + y)) continue;
        px.set(X + x, Y + y, y < -r * 0.2 ? DU[0] : y < r * 0.4 ? DU[1] : DU[2]);
      }
    } else if (f.k === 'juice' || f.k === 'seed') { const c = f.k === 'seed' ? SEED : JU[(f.c ?? 0) > 0.5 ? 1 : 0]; if (vis(X, Y)) { px.set(X, Y, c); if (f.s > 1) { px.set(X + 1, Y, c); px.set(X, Y + 1, c); } } }
    else if (f.k === 'ember') { if (vis(X, Y)) { px.set(X, Y, EM[Math.min(3, Math.floor(u * 4))]); if (f.s > 1 && u < 0.5) px.set(X + 1, Y, EM[1]); } }
    else if (f.k === 'star') { const r = f.s * Math.sin(Math.min(1, u * 1.2) * Math.PI); line(px, X - r, Y, X + r, Y, SP[0]); line(px, X, Y - r, X, Y + r, SP[0]); if (r > 3) { line(px, X - r * 0.35, Y - r * 0.35, X + r * 0.35, Y + r * 0.35, SP[1]); line(px, X - r * 0.35, Y + r * 0.35, X + r * 0.35, Y - r * 0.35, SP[1]); } }
    else if (f.k === 'z') { const n = f.s > 1 ? 7 : 5; for (let k = 1; k >= 0; k--) { const c = k ? INK : SP[0]; for (let i = 0; i < n; i++) { px.set(X + i + k, Y + k, c); px.set(X + i + k, Y + n - 1 + k, c); px.set(X + n - 1 - i + k, Y + i + k, c); } } }
    else if (f.k === 'tsuke') {
      // удары колотушек: чёрно-красные клинья от краёв кадра
      if (u > 0.85) continue;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + (f.c ?? 0), r0 = 104 + ((i * 37) % 23) + u * 60, w = 2.6 + ((i * 13) % 5);
        for (let r = r0; r < 250; r += 0.8) { const ww = ((r - r0) / 90) * w; for (let o = -ww; o <= ww; o++) { const x = Math.round(X + Math.cos(a) * r - Math.sin(a) * o), y = Math.round(Y + (Math.sin(a) * r + Math.cos(a) * o) * 0.8); if (x >= 0 && y >= 0 && x < W && y < H) px.set(x, y, i & 1 ? INK : PE[0]); } }
      }
    }
  }
}
export { norm };
