// Мир: свалка-песочница. Фон, железные опилки (живое магнитное поле), железки и искры.
import { add, at, basis, CAM, clamp, cone, draw, ell, groundAt, hex, hyp, mix, norm, project, Px, shape, sub, len, W, H, type M3, type Prim, type Ramp, type RGB, type V3 } from './sdf';
import { INK, nut, STEEL } from './hero';

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = (...h: string[]): Ramp => h.map(hex);

// ——— Железки ———
export type Kind = 'nut' | 'bolt' | 'can' | 'spoon' | 'gear' | 'key' | 'spring' | 'cap';
export const KINDS: Kind[] = ['nut', 'bolt', 'can', 'spoon', 'gear', 'key', 'cap', 'spring', 'nut', 'gear', 'bolt', 'can'];
export interface Item {
  id: number;
  kind: Kind;
  p: V3;
  v: V3;
  rot: V3; // курс, тангаж, крен
  w: V3;
  st: 'free' | 'fly' | 'stuck' | 'orb' | 'gone';
  slot: number;
  t: number;
  rest: number;
  m?: M3;
  big: number;
}
const BRASS = R('#8a3a1c', '#d9822b', '#ffc83d', '#fff0a0', '#ffffff');
const TIN = R('#0f5a5e', '#17988c', '#35d6b0', '#a8ffd8', '#ffffff');
const VIO = R('#4a1a78', '#8a35c9', '#c06bff', '#ecc2ff', '#ffffff');
const box = (x: number, y: number, z: number, a: number, b: number, c: number) => Math.max(Math.abs(x) - a, Math.abs(y) - b, Math.abs(z) - c);
const SH: Record<Kind, { br: number; mat: Ramp; fn: (x: number, y: number, z: number) => number }> = {
  nut: { br: 9, mat: STEEL, fn: nut(7, 3.4, 3) },
  bolt: { br: 13, mat: STEEL, fn: (x, y, z) => Math.min(Math.max(Math.max(Math.abs(y) * 0.866 + Math.abs(z) * 0.5, Math.abs(z)) - 5.5, Math.abs(x + 8) - 2.6), Math.max(hyp(y, z) - 2.7 - (Math.abs(((x + 40) % 3) - 1.5) < 0.8 ? 0.5 : 0), Math.abs(x - 2) - 8)) },
  can: { br: 13, mat: TIN, fn: (x, y, z) => Math.max(hyp(y, z) - 6 + (Math.abs(x) > 7 ? 0.9 : 0), Math.abs(x) - 8.5) },
  spoon: { br: 17, mat: BRASS, fn: (x, y, z) => Math.min((hyp((x + 9) / 6, y / 4.4, z / 2) - 1) * 2, Math.max(Math.abs(y) - 1.4, Math.abs(z) - 1.2, Math.abs(x - 4) - 10)) },
  gear: { br: 11, mat: BRASS, fn: (x, y, z) => { const r = hyp(x, z); const a = Math.atan2(z, x); return Math.max(r - 7.5 - (Math.cos(a * 8) > 0 ? 1.9 : 0), 2.6 - r, Math.abs(y) - 2.2) * 0.8; } },
  key: { br: 14, mat: VIO, fn: (x, y, z) => Math.min(hyp(hyp(x + 8, z) - 4, y) - 1.7, box(x - 3, y, z, 8, 1.4, 1.4), box(x - 7, y, z + 3, 1.3, 1.3, 2.8), box(x - 10.4, y, z + 2.4, 1.2, 1.3, 2.2)) },
  spring: { br: 12, mat: STEEL, fn: (x, y, z) => { const a = Math.atan2(z, y); const k = 4; const ph = ((x - (a / 6.283) * k) % k + k * 1.5) % k - k / 2; return Math.max(hyp(hyp(y, z) - 5, ph) - 1.2, Math.abs(x) - 9) * 0.7; } },
  cap: { br: 9, mat: R('#7a0f4e', '#d8246e', '#ff5a94', '#ffc0d2', '#ffffff'), fn: (x, y, z) => { const r = hyp(x, z); return Math.max(r - 6.6 - 0.8 * Math.cos(Math.atan2(z, x) * 12), Math.abs(y) - 1.9) * 0.8; } },
};
export const itemPrim = (it: Item): Prim => {
  const s = SH[it.kind];
  return shape(it.p, it.m ?? basis(it.rot[0], it.rot[1], it.rot[2]), s.br, s.fn, s.mat);
};

// ——— Гиря ———
const IRON = R('#17123a', '#2b2460', '#4a4590', '#7e80c4', '#d5dcff');
export function bellPrims(c: V3, tilt: number, yaw: number): Prim[] {
  const m = basis(yaw, 0, tilt);
  const o: V3 = [c[0], c[1], c[2]];
  const g = at(o, m, [0, 0, 18]);
  return [
    shape(g, m, 21, (x, y, z) => Math.max(hyp(x, y, z) - 19.5, -z - 17), IRON, (q) => {
      // белая метка спереди и сзади: «16»
      if (Math.abs(q[1]) < 11) return null;
      const u = (q[1] > 0 ? q[0] : -q[0]), v = q[2];
      const one = (Math.abs(u + 5.6) < 1.7 && Math.abs(v) < 7.5) || (Math.abs(u + 7.8) < 1.5 && Math.abs(v - 4.8) < 1.6);
      const r6 = hyp(u - 3.4, v + 3.2);
      const six = (r6 < 4.9 && r6 > 1.7) || (u > -1.4 && u < 1.9 && v > -3 && v < 7.5) || (v > 4.7 && v < 7.5 && u > -1 && u < 6.6);
      return one || six ? CR : null;
    }),
    shape(at(o, m, [0, 0, 38]), m, 17, (x, y, z) => Math.max(hyp(hyp(x, z < 0 ? z * 0.6 : z) - 10, y) - 3.6, -z - 9), IRON),
  ];
}
const CR: RGB = hex('#ffe6bd');

// ——— Железные опилки: каждая чёрточка — стрелка компаса ———
interface Chip { x: number; y: number; a: number; m: number; b: number; h: number; s: number; kx: number }
export class Field {
  chips: Chip[] = [];
  constructor(r: () => number) {
    for (let gy = -165; gy < 122; gy += 5.6)
      for (let gx = -262; gx < 262; gx += 6.4) {
        const x = gx + (r() - 0.5) * 6, y = gy + (r() - 0.5) * 5.5;
        const q = project([x, y, 0]);
        if (q[0] < -6 || q[0] > W + 6 || q[1] > H + 5) continue;
        if (r() < 0.12) continue;
        this.chips.push({ x, y, a: r() * Math.PI, m: 0, b: 0.5, h: 0, s: r(), kx: 0 });
      }
  }
  /** Поле двух полюсов: стрелки поворачиваются вдоль линий и помнят, где он прошёл. */
  step(dt: number, n: V3, s: V3, pow: number, kick: { p: V3; r: number; k: number } | null, bell: V3): void {
    for (const c of this.chips) {
      const ax = c.x - n[0], ay = c.y - n[1], bx = c.x - s[0], by = c.y - s[1];
      const h2 = 160;
      const ra = Math.pow(ax * ax + ay * ay + h2, 1.5), rb = Math.pow(bx * bx + by * by + h2, 1.5);
      let fx = ax / ra - bx / rb, fy = ay / ra - by / rb;
      const gx = c.x - bell[0], gy = c.y - bell[1];
      const mag = hyp(fx, fy) * 14000 * pow;
      const m = clamp(mag - 0.5, 0, 6) / 6;
      if (m > 0.02) {
        let d = Math.atan2(fy, fx) - c.a;
        d -= Math.round(d / Math.PI) * Math.PI;
        c.a += d * clamp(dt * (2 + m * 26));
        const psi = Math.atan2(ay, ax) - Math.atan2(by, bx);
        const band = Math.cos(psi * 9) * 0.5 + 0.5;
        c.b += (band - c.b) * clamp(dt * (1 + m * 14));
      }
      const near = clamp(1 - hyp(gx, gy) / 34);
      c.m += (Math.max(m, near * 0.35) - c.m) * clamp(dt * (m > c.m ? 14 : 1.1));
      if (kick) {
        const d = hyp(c.x - kick.p[0], c.y - kick.p[1]);
        if (Math.abs(d - kick.r) < 11) { c.h = Math.max(c.h, kick.k * (0.5 + c.s)); c.a = Math.atan2(c.y - kick.p[1], c.x - kick.p[0]); c.m = Math.max(c.m, 0.7); }
      }
      c.h *= Math.exp(-dt * 5);
    }
  }
  paint(px: Px, storm: number, hx: number, hy: number): void {
    for (const c of this.chips) {
      const m = c.m;
      const dark = m > 0.05 ? c.b : c.s * 0.5;
      const L = (1.7 + c.s * 1.2 + m * 5.2) * (m > 0.05 ? 0.55 + c.b * 0.7 : 1);
      const up = (m * m * 5 + storm * m * 6) * c.b + c.h * 9;
      let dx = Math.cos(c.a) * L, dy = Math.sin(c.a) * L;
      // вздыбленный конец — всегда наружу от него
      if (dx * (c.x - hx) + dy * (c.y - hy) < 0) { dx = -dx; dy = -dy; }
      const a = project([c.x - dx * 0.6, c.y - dy * 0.6, c.h * 5]);
      const b = project([c.x + dx * 0.6, c.y + dy * 0.6, up]);
      const col = m < 0.05 ? CH[1] : dark > 0.6 ? CH[3] : dark > 0.3 ? CH[2] : CH[1];
      line(px, a[0], a[1], b[0], b[1], storm > 0.4 && c.b > 0.75 && m > 0.35 ? CH[4] : col, 0.55 + 0.45 * Math.min(1, m * 3) );
    }
  }
}
const CH: RGB[] = ['#f0a53a', '#d98a33', '#8c3a4e', '#3b1c4e', '#ffe9a0'].map(hex);
export function line(px: Px, x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) px.blend(Math.floor(mix(x0, x1, i / n)), Math.floor(mix(y0, y1, i / n)), c, a);
}

// ——— Фон: бирюзовое небо, горы ржавого добра, кран с магнитом ———
export class Back {
  base = new Uint8ClampedArray(W * H * 4);
  constructor(r: () => number) {
    const px = new Px();
    const sky = ['#17a6b0', '#22b8b8', '#35c9bd', '#5bd9c0', '#94e8c4', '#d3f4c8'].map(hex);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = (y + (((x >> 1) + (y >> 1)) & 1) * 3) / 15;
        px.set(x, y, sky[Math.min(5, Math.floor(v))]);
      }
    // облака — плоские, с тенью снизу
    for (const [cx, cy, s] of [[52, 22, 1], [150, 13, 0.7], [236, 30, 1.15], [306, 15, 0.8]])
      for (let y = -12; y <= 7; y++)
        for (let x = -34; x <= 34; x++) {
          let hit = false;
          for (const [bx, by, br] of [[-17, 1, 6], [-7, -3, 9], [6, -2, 8], [17, 2, 5.5]]) if (hyp(x / s - bx, y / s - by) < br) hit = true;
          if (hit && y < 5 * s) px.set(cx + x, cy + y, y > 1.5 * s ? hex('#b9f0dc') : hex('#fdfbe6'));
        }
    // дальние и ближние кучи
    this.heap(px, r, 78, 34, 0.6, ['#1f7f94', '#2b98a3', '#49b3ae']);
    this.heap(px, r, 88, 40, 1, ['#7a1f4a', '#c63b45', '#f2673c', '#ffa04a', '#ffd46b']);
    // земля
    const gr = ['#e79b34', '#f5b53d', '#ffc94a', '#ffd55c'].map(hex);
    for (let y = 80; y < H; y++)
      for (let x = 0; x < W; x++) {
        const g = groundAt(x + 0.5, y + 0.5);
        if (!g) continue;
        const edge = -168 + Math.sin(g[0] * 0.05) * 3 + Math.sin(g[0] * 0.13 + 2) * 2;
        if (g[1] < edge) continue;
        const v = Math.sin(g[0] * 0.021 + Math.sin(g[1] * 0.03) * 1.3) + Math.sin(g[1] * 0.045 + g[0] * 0.012);
        let k = g[1] < edge + 7 ? 0 : g[1] < edge + 16 ? 1 : v > 0.75 ? 3 : 2;
        if (k === 2 && v < -1.25) k = 1;
        px.set(x, y, gr[k]);
      }
    this.base.set(px.data);
  }
  private heap(px: Px, r: () => number, by: number, hgt: number, sc: number, cols: string[]): void {
    const c = cols.map(hex);
    const dark = c[0];
    const top = (x: number) => hgt * (0.12 + 0.88 * Math.pow(Math.abs(Math.sin(x * 0.0165 * (2 - sc) + sc * 2.1)), 1.4));
    for (let row = 5; row >= 0; row--)
      for (let i = 0; i < 46; i++) {
        const x = r() * (W + 30) - 15;
        const h = top(x);
        const y = by - (h * row) / 5 + r() * 3;
        const k = 1 + Math.floor(r() * (c.length - 1));
        const t = r(), w = (5 + r() * 11) * sc, hh = (4 + r() * 7) * sc;
        const col = c[k], lit = c[Math.min(c.length - 1, k + 1)];
        for (let yy = Math.floor(-hh) - 1; yy <= hh + 1; yy++)
          for (let xx = Math.floor(-w) - 1; xx <= w + 1; xx++) {
            let d: number;
            const a = Math.atan2(yy, xx), rr = hyp(xx, yy);
            if (t < 0.25) d = Math.max(rr - hh * 1.15 - (Math.cos(a * 8) > 0.2 ? 1.6 * sc : 0), hh * 0.4 - rr); // шестерня
            else if (t < 0.4) d = Math.max(rr - hh * 1.2, hh * 0.65 - rr); // кольцо, шина
            else if (t < 0.55) d = Math.abs(yy + xx * 0.5) - 1.6 * sc; // балка
            else d = Math.max(Math.abs(xx) - w, Math.abs(yy) - hh); // ящики, дверцы
            if (d > 1 || Math.abs(xx) > w + 1) continue;
            px.set(Math.round(x + xx), Math.round(y + yy), d > 0 ? dark : yy < -hh * 0.45 ? lit : t > 0.55 && yy > hh * 0.5 ? mixc(col, dark, 0.35) : col);
          }
      }
  }
  /** Кран: стрела неподвижна, магнит качается на тросе. */
  paint(px: Px, T: number, swing: number, holds: boolean, storm: number): void {
    px.data.set(this.base);
    const inkc = hex('#5a1444'), a = hex('#ffcf3f'), b = hex('#f08a2c');
    for (let i = 0; i < 74; i++) { // мачта
      const x = 268;
      line(px, x, 4 + i, x + 7, 4 + i, i % 9 < 2 ? inkc : a);
      px.set(x - 1, 4 + i, inkc); px.set(x + 8, 4 + i, inkc);
      if (i % 9 >= 2) { px.set(x + (i % 9), 4 + i, b); px.set(x + 7 - (i % 9) + 1, 4 + i, b); }
    }
    for (let i = 0; i < 124; i++) { // стрела
      const x = 292 - i;
      px.set(x, 5, inkc); px.set(x, 6, a); px.set(x, 7, i % 8 < 4 ? b : a); px.set(x, 8, a); px.set(x, 9, inkc);
    }
    for (let y = 0; y < 13; y++) line(px, 263, 10 + y, 281, 10 + y, y === 0 || y === 12 ? inkc : y < 4 ? hex('#ffe38a') : y > 8 ? b : a);
    for (let y = 0; y < 6; y++) line(px, 265, 13 + y, 272, 13 + y, hex('#1c6f8c'));
    const mx = Math.round(CRX + Math.sin(swing) * 26), my = Math.round(10 + Math.cos(swing) * 26);
    line(px, CRX, 9, mx, my, inkc);
    for (let y = 0; y < 7; y++) line(px, mx - (y < 2 ? 4 : 11), my + y, mx + (y < 2 ? 4 : 11), my + y, y === 6 ? inkc : y < 2 ? inkc : y < 4 ? hex('#ff6a4d') : hex('#c01c3c'));
    void T; void holds;
    if (storm > 0.01) {
      // ночь поля: всё, кроме героя, уходит в индиго
      for (let i = 0; i < W * H * 4; i += 4) {
        const d = px.data;
        const l = (d[i] * 0.35 + d[i + 1] * 0.5 + d[i + 2] * 0.15) / 255;
        d[i] = mix(d[i], 26 + l * 92, storm); d[i + 1] = mix(d[i + 1], 14 + l * 46, storm); d[i + 2] = mix(d[i + 2], 84 + l * 120, storm);
      }
    }
  }
}
export const CRX = 186;
const mixc = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ——— Искры, пыль, звон ———
export interface Fx { k: 'spark' | 'dust' | 'ring' | 'star' | 'note' | 'z' | 'drop'; p: V3; v: V3; t: number; life: number; s: number }
export function paintFx(px: Px, fx: Fx[]): void {
  const Y: RGB[] = ['#ffffff', '#fff3a8', '#ffcf3f', '#ff7a1a'].map(hex);
  const DU: RGB[] = ['#fff0c0', '#f5c76a', '#d98a33'].map(hex);
  for (const f of fx) {
    const q = project(f.p);
    const u = f.t / f.life;
    const X = Math.round(q[0]), Yy = Math.round(q[1]);
    if (f.k === 'spark') {
      const q2 = project(add(f.p, f.v, -0.045));
      line(px, q[0], q[1], q2[0], q2[1], Y[Math.min(3, Math.floor(u * 4))]);
    } else if (f.k === 'dust') {
      const r = f.s * (0.5 + u) * q[3];
      const dz = len(sub(f.p, CAM));
      for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) {
        const d = hyp(x, y);
        if (d > r || (u > 0.45 && ((x + X + y + Yy) & 1)) || (u > 0.75 && ((x + X) & 1))) continue;
        const zi = (Yy + y) * W + X + x;
        if (X + x < 0 || X + x >= W || zi < 0 || zi >= W * H || px.z[zi] < dz) continue;
        px.set(X + x, Yy + y, y < -r * 0.2 ? DU[0] : y < r * 0.5 ? DU[1] : DU[2]);
      }
    } else if (f.k === 'star') {
      // звон: четыре луча
      const r = f.s * (u < 0.3 ? u / 0.3 : 1);
      const r0 = u > 0.4 ? r * (u - 0.4) * 1.6 : 0;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.2, k = i & 1 ? 0.6 : 1;
        line(px, X + Math.cos(a) * r0 * k, Yy + Math.sin(a) * r0 * k, X + Math.cos(a) * r * k, Yy + Math.sin(a) * r * k, i & 1 ? Y[2] : Y[u < 0.5 ? 0 : 1]);
      }
    } else if (f.k === 'z') {
      const n = f.s > 1 ? 7 : 5;
      for (let i = 0; i < n; i++) { px.set(X + i + 1, Yy + n, INK); px.set(X + n, Yy + i + 1, INK); }
      for (let i = 0; i < n; i++) { px.set(X + i, Yy, Y[0]); px.set(X + i, Yy + n - 1, Y[0]); px.set(X + n - 1 - i, Yy + i, Y[0]); }
    } else if (f.k === 'note') {
      // звёздочки вокруг головы при головокружении
      for (const [a, b] of [[0, -2], [0, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, 1], [-1, 2], [1, 2]]) px.set(X + a, Yy + b, a === 0 && b === 0 ? Y[0] : Y[2]);
    } else if (f.k === 'drop') {
      px.set(X, Yy, hex('#d8fbff')); px.set(X, Yy + 1, hex('#7fe3ff'));
    }
  }
}
export { ell, cone, norm, draw, basis };
