// Чёткая фигура из множества мелких частей: эллипсоиды, капсулы, грани, штрихи. Каждая часть считается точно, лучом,
// без сплавления соседей, поэтому край каждой пряди, пластины и пальца остаётся острым. Мех, тень от одной части на
// другую, линия между частями — здесь же.
import { CAM, H, L, project, RAY, W } from './camera';
import { BAND, type Px } from './draw';
import { add, cross, dot, len, mixV, norm, type M3, type RGB, type V3 } from './math';
import type { Prim } from './shapes';

/** Ступени цвета от тени к свету: от четырёх до шести. */
export type Tones = RGB[];
/** Система координат части: начало и оси вперёд, вбок, вверх. */
export class F3 {
  constructor(public o: V3, public f: V3, public s: V3, public u: V3) {}
  static yaw(a: number, o: V3 = [0, 0, 0]): F3 { const c = Math.cos(a), s = Math.sin(a); return new F3(o, [c, s, 0], [-s, c, 0], [0, 0, 1]); }
  p(f: number, s: number, u: number): V3 { const o = this.o, F = this.f, S = this.s, U = this.u; return [o[0] + F[0] * f + S[0] * s + U[0] * u, o[1] + F[1] * f + S[1] * s + U[1] * u, o[2] + F[2] * f + S[2] * s + U[2] * u]; }
  v(f: number, s: number, u: number): V3 { const F = this.f, S = this.s, U = this.u; return [F[0] * f + S[0] * s + U[0] * u, F[1] * f + S[1] * s + U[1] * u, F[2] * f + S[2] * s + U[2] * u]; }
  at(f: number, s: number, u: number): F3 { return new F3(this.p(f, s, u), this.f, this.s, this.u); }
  /** Нос вниз. */
  pitch(a: number): F3 { const c = Math.cos(a), i = Math.sin(a); return new F3(this.o, lin(this.f, c, this.u, -i), this.s, lin(this.u, c, this.f, i)); }
  /** Верх уходит вправо. */
  roll(a: number): F3 { const c = Math.cos(a), i = Math.sin(a); return new F3(this.o, this.f, lin(this.s, c, this.u, -i), lin(this.u, c, this.s, i)); }
  /** Поворот вокруг своей вертикали. */
  turn(a: number): F3 { const c = Math.cos(a), i = Math.sin(a); return new F3(this.o, lin(this.f, c, this.s, i), lin(this.s, c, this.f, -i), this.u); }
  scale(k: number): F3 { return new F3(this.o, lin(this.f, k), lin(this.s, k), lin(this.u, k)); }
}
const lin = (a: V3, k: number, b?: V3, m = 0): V3 => (b ? [a[0] * k + b[0] * m, a[1] * k + b[1] * m, a[2] * k + b[2] * m] : [a[0] * k, a[1] * k, a[2] * k]);
export interface Mat {
  T: Tones;
  /** Светится: тень на него не ложится, вокруг ореол. */
  glow?: number;
  bias?: number;
  /** Узор: точка на части (эллипсоид — единичный шар, капсула — [доля длины, вбок, вперёд], грань — мир), свет → цвет. */
  pat?: (q: V3, l: number, n: V3) => RGB | null;
  spec?: boolean;
  /** Другая масть в этом месте (пятно, повязка): мех и свет остаются, меняются краски. */
  alt?: (q: V3, p: V3) => Tones | null;
  /** Без линии по краю внутри фигуры: дым, пламя. */
  soft?: boolean;
  flat?: number;
  /** Мех: размер пряди в единицах части. Край света рвётся по прядям, кончики прядей прочерчены. */
  fur?: number;
  /** Ткань и камень: лёгкая рябь света такого размера. */
  grain?: number;
  /** Отсвет сзади на краю — цвет. */
  rim?: RGB;
  /** Пряди и чешуя: линия по краю ложится уже при таком малом зазоре, цветом тени, а не чернилами. */
  low?: number;
}
type P0 = { k: 0; t?: string; c: V3; a: [V3, V3, V3]; m: Mat; cut?: (q: V3) => boolean };
type P1 = { k: 1; t?: string; a: V3; b: V3; r0: number; r1: number; m: Mat; ref: V3 };
type P2 = { k: 2; t?: string; pts: V3[]; m: Mat; bias: number; nn?: V3[]; two?: Mat; uv?: [number, number][]; g?: number };
type P3 = { k: 3; t?: string; p: V3; c: RGB; glow: number; s: number; bias: number };
type P4 = { k: 4; t?: string; a: V3; b: V3; c: RGB; glow: number; bias: number; w: number };
export type Part = P0 | P1 | P2 | P3 | P4;
export class Rig {
  prims: Part[] = [];
  /** Невидимые капсулы «плоти» для проверки: шкура — сетка, внутри неё пусто. */
  hulls: { t: string; a: V3; b: V3; r0: number; r1: number }[] = [];
  /** Только суставы, без рисования: для точек эффектов. */
  dry = false;
  /** Только то, что нужно проверке: шары, капсулы и «плоть», без граней и штрихов. */
  thin = false;
  tag?: string;
  /** Ниже этой высоты ничего не рисуем (тело уходит в шляпу, в лужу). */
  clipZ?: number;
  /** Точки мира, которых не видно (часть тела уже за дверью-порталом). */
  gone?: (p: V3) => boolean;
  /** Куда смотрит герой: от этого направления отсчитывается узор на капсулах. */
  face: V3 = [0, 1, 0];
  eye: V3 | null = null;
  get size() { return this.prims.length; }
  markEye(_a?: number, _s?: number, _o?: boolean) {}
  hull(t: string, a: V3, b: V3, r0: number, r1 = r0): this { if (!this.dry) this.hulls.push({ t, a, b, r0, r1 }); return this; }
  ell(F: F3, c: V3, r: V3, m: Mat, cut?: (q: V3) => boolean): this { if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: F.p(c[0], c[1], c[2]), a: [lin(F.f, r[0]), lin(F.s, r[1]), lin(F.u, r[2])], m, cut }); return this; }
  ball(c: V3, r: number, m: Mat): this { if (!this.dry) this.prims.push({ k: 0, t: this.tag, c, a: [[r, 0, 0], [0, r, 0], [0, 0, r]], m }); return this; }
  cap(a: V3, b: V3, r0: number, r1: number, m: Mat, ref?: V3): this { if (!this.dry) this.prims.push({ k: 1, t: this.tag, a, b, r0, r1, m, ref: ref ?? this.face }); return this; }
  /** Грань. nn — нормали углов: тогда соседние грани светятся плавно, как ткань. two — изнанка. */
  poly(pts: V3[], m: Mat, bias = 0, nn?: V3[], two?: Mat, uv?: [number, number][], g?: number): this { if (pts.length >= 3 && !this.dry && !this.thin) this.prims.push({ k: 2, t: this.tag, pts, m, bias, nn, two, uv, g }); return this; }
  /** Номер цельной поверхности: между её гранями линий нет. */
  skin = 0;
  spike(b: V3, d: V3, l: number, w: number, m: Mat, n = 4, tw = 0): this {
    const D = norm(d), ref: V3 = Math.abs(D[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(D, ref)), e2 = cross(D, e1), tip = add(b, D, l), ring: V3[] = [];
    for (let i = 0; i < n; i++) { const a = tw + (i / n) * Math.PI * 2; ring.push(add(add(b, e1, Math.cos(a) * w), e2, Math.sin(a) * w)); }
    for (let i = 0; i < n; i++) this.poly([ring[i], ring[(i + 1) % n], tip], m);
    return this;
  }
  dot(p: V3, c: RGB, glow = 0, s = 1, bias = 0.6): this { if (!this.dry && !this.thin) this.prims.push({ k: 3, t: this.tag, p, c, glow, s, bias }); return this; }
  line(a: V3, b: V3, c: RGB, glow = 0, bias = 0.3, w = 1): this { if (!this.dry && !this.thin) this.prims.push({ k: 4, t: this.tag, a, b, c, glow, bias, w }); return this; }
  explode(k: number, c: V3, seed: number, spd = 10, grav = 26, from = 0, shrink = 0.5): this {
    if (k <= 0) return this;
    const rnd = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = from; i < this.prims.length; i++) {
      const q = this.prims[i], mid: V3 = q.k === 0 ? q.c : q.k === 1 || q.k === 4 ? mixV(q.a, q.b, 0.5) : q.k === 3 ? q.p : lin(q.pts.reduce((s, p) => add(s, p), [0, 0, 0] as V3), 1 / q.pts.length);
      const d = norm(add(add(mid, c, -1), [(rnd(i, 1) - 0.5) * 6, (rnd(i, 2) - 0.5) * 6, rnd(i, 3) * 4])), v = spd * (0.6 + rnd(i, 4) * 0.8);
      let o: V3 = [d[0] * v * k, d[1] * v * k, d[2] * v * k + v * 0.6 * k - grav * k * k]; if (mid[2] + o[2] < 0.6) o = [o[0], o[1], 0.6 - mid[2]];
      const sk = 1 - shrink * k, mv = (p: V3): V3 => add(add(mid, add(p, mid, -1), sk), o);
      if (q.k === 0) { q.c = add(q.c, o); q.a = [lin(q.a[0], sk), lin(q.a[1], sk), lin(q.a[2], sk)]; } else if (q.k === 1 || q.k === 4) { q.a = mv(q.a); q.b = mv(q.b); if (q.k === 1) { q.r0 *= sk; q.r1 *= sk; } } else if (q.k === 2) q.pts = q.pts.map(mv); else q.p = add(q.p, o);
    }
    return this;
  }
}
let stamp = 0;
/** Все точки фигуры через одно преобразование: масштаб, поворот, сдвиг. k — во сколько раз меняются толщины. */
export function mapRig(r: Rig, pt: (p: V3) => V3, k: number): void {
  const o = pt([0, 0, 0]), v = (a: V3): V3 => add(pt(a), o, -1);
  for (const p of r.prims) {
    if (p.k === 0) { p.c = pt(p.c); p.a = [v(p.a[0]), v(p.a[1]), v(p.a[2])]; }
    else if (p.k === 1) { p.a = pt(p.a); p.b = pt(p.b); p.r0 *= k; p.r1 *= k; p.ref = v(p.ref); }
    else if (p.k === 2) p.bias *= k;
    else if (p.k === 3) { p.p = pt(p.p); p.s *= k; p.bias *= k; } else { p.a = pt(p.a); p.b = pt(p.b); p.w *= k; p.bias *= k; }
  }
  for (const h of r.hulls) { h.a = pt(h.a); h.b = pt(h.b); h.r0 *= k; h.r1 *= k; }
  // углы граней общие у соседей: каждый двигаем на месте и один раз (метка — четвёртое число), и только после остальных частей
  const mark = ++stamp, one = (q: number[], n: V3) => { q[0] = n[0]; q[1] = n[1]; q[2] = n[2]; q[3] = mark; };
  for (const p of r.prims) if (p.k === 2) { for (const q of p.pts as number[][]) if (q[3] !== mark) one(q, pt(q as unknown as V3)); if (p.nn) for (const q of p.nn as number[][]) if (q[3] !== mark) one(q, norm(v(q as unknown as V3))); }
  if (r.eye) r.eye = pt(r.eye); r.face = v(r.face); if (r.clipZ !== undefined) r.clipZ = pt([0, 0, r.clipZ])[2];
}
/** Те же части для проверки «что сквозь что прошло». */
export function solids(r: Rig, name: (t: string) => string | null): Prim[] {
  const out: Prim[] = [], mat = [[0, 0, 0]] as RGB[];
  for (const p of r.prims) {
    const g = name(p.t ?? ''); if (!g) continue;
    if (p.k === 0) { const l = p.a.map(len) as V3, m: M3 = { f: norm(p.a[0]), s: norm(p.a[1]), u: norm(p.a[2]) }; if (Math.max(...l) > 0.3) out.push({ t: 0, c: p.c, br: Math.max(...l), k: 0, mat, m, r: l, g }); }
    else if (p.k === 1) out.push({ t: 1, c: mixV(p.a, p.b, 0.5), br: len(add(p.b, p.a, -1)) / 2 + Math.max(p.r0, p.r1), k: 0, mat, r: p.a, b: p.b, ra: p.r0, rb: p.r1, g });
  }
  for (const h of r.hulls) { const g = name(h.t); if (g) out.push({ t: 1, c: mixV(h.a, h.b, 0.5), br: len(add(h.b, h.a, -1)) / 2 + Math.max(h.r0, h.r1), k: 0, mat, r: h.a, b: h.b, ra: h.r0, rb: h.r1, g }); }
  return out;
}

// ——— Оси камеры ———
const mid = ((H >> 1) * W + (W >> 1)) * 3;
const FW: V3 = (() => { const a = project([CAM[0], CAM[1] - 100, CAM[2]]), n: V3 = [RAY[mid], RAY[mid + 1], RAY[mid + 2]]; void a; return n; })();
const RT: V3 = [1, 0, 0];
const camF: V3 = (() => { // направление взгляда: луч, у которого глубина равна длине
  let b: V3 = FW, best = -1; for (let i = 0; i < W * H; i += 7) { const r: V3 = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], q = project(add(CAM, r, 100)); if (q[2] > best) { best = q[2]; b = r; } } b = norm([0, b[1], b[2]]); return b; })();
const UP: V3 = cross(RT, camF).map((x) => x) as V3;
const HALF = norm([L[0] - camF[0], L[1] - camF[1], L[2] - camF[2]]);

// ——— Тень от части на часть: взгляд со стороны света ———
const LS: V3 = norm([L[1], -L[0], 0]), LU: V3 = cross(L, LS), SN = 420;
export class Shade {
  z = new Float32Array(SN * SN); ox = 0; oy = 0; sc = 1; any = false;
  build(rigs: Rig[]): void {
    this.z.fill(-1e9); let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; const ps: Part[] = [];
    for (const r of rigs) for (const p of r.prims) { if (p.k > 2 || (p.k < 3 && ((p as P0).m.glow ?? 0) > 0.7)) continue; ps.push(p); for (const q of p.k === 0 ? [p.c] : p.k === 1 ? [p.a, p.b] : (p as P2).pts) { const u = dot(q, LS), v = dot(q, LU), R = p.k === 0 ? Math.max(len(p.a[0]), len(p.a[1]), len(p.a[2])) : p.k === 1 ? Math.max(p.r0, p.r1) : 0; u0 = Math.min(u0, u - R); u1 = Math.max(u1, u + R); v0 = Math.min(v0, v - R); v1 = Math.max(v1, v + R); } }
    this.any = ps.length > 0; if (!this.any) return;
    const s = (this.sc = Math.max(0.7, Math.max(u1 - u0, v1 - v0) / (SN - 4))); this.ox = u0 - s; this.oy = v0 - s; const z = this.z;
    for (const p of ps) {
      if (p.k === 0) {
        const A = p.a, iv = A.map((a) => 1 / (dot(a, a) || 1e-9)), gu = A.map((a, i) => dot(a, LS) * iv[i]), gv = A.map((a, i) => dot(a, LU) * iv[i]), gw = A.map((a, i) => dot(a, L) * iv[i]), cu = dot(p.c, LS), cv = dot(p.c, LU), cw = dot(p.c, L);
        const eu = Math.hypot(dot(A[0], LS), dot(A[1], LS), dot(A[2], LS)), ev = Math.hypot(dot(A[0], LU), dot(A[1], LU), dot(A[2], LU)), a2 = gw[0] ** 2 + gw[1] ** 2 + gw[2] ** 2; if (a2 < 1e-12) continue;
        for (let y = Math.max(0, Math.floor((cv - ev - this.oy) / s)); y <= Math.min(SN - 1, (cv + ev - this.oy) / s); y++) for (let x = Math.max(0, Math.floor((cu - eu - this.ox) / s)); x <= Math.min(SN - 1, (cu + eu - this.ox) / s); x++) { const du = this.ox + (x + 0.5) * s - cu, dv = this.oy + (y + 0.5) * s - cv; let b = 0, c = -1; for (let i = 0; i < 3; i++) { const q = gu[i] * du + gv[i] * dv; b += q * gw[i]; c += q * q; } const D = b * b - a2 * c; if (D < 0) continue; const w = cw + (-b + Math.sqrt(D)) / a2, k = y * SN + x; if (w > z[k]) z[k] = w; }
      } else if (p.k === 1) {
        const au = dot(p.a, LS), av = dot(p.a, LU), aw = dot(p.a, L), bu = dot(p.b, LS) - au, bv = dot(p.b, LU) - av, bw = dot(p.b, L) - aw, L2 = bu * bu + bv * bv, R = Math.max(p.r0, p.r1);
        for (let y = Math.max(0, Math.floor((Math.min(av, av + bv) - R - this.oy) / s)); y <= Math.min(SN - 1, (Math.max(av, av + bv) + R - this.oy) / s); y++) for (let x = Math.max(0, Math.floor((Math.min(au, au + bu) - R - this.ox) / s)); x <= Math.min(SN - 1, (Math.max(au, au + bu) + R - this.ox) / s); x++) { const du = this.ox + (x + 0.5) * s - au, dv = this.oy + (y + 0.5) * s - av; let t = L2 > 1e-6 ? (du * bu + dv * bv) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const r = p.r0 + (p.r1 - p.r0) * t, d = (du - bu * t) ** 2 + (dv - bv * t) ** 2; if (d > r * r) continue; const w = aw + bw * t + Math.sqrt(r * r - d), k = y * SN + x; if (w > z[k]) z[k] = w; }
      } else if (p.k === 2) {
        if (p.nn && p.g && !p.two && p.nn[0][0] * L[0] + p.nn[0][1] * L[1] + p.nn[0][2] * L[2] < -0.3) continue; const q = p.pts.map((v) => [dot(v, LS), dot(v, LU), dot(v, L)]);
        for (let i = 1; i + 1 < q.length; i++) tri(q[0], q[i], q[i + 1], this.ox, this.oy, s, SN, SN, (x, y, w) => { const k = y * SN + x; if (w > z[k]) z[k] = w; });
      }
    }
  }
  /** Насколько точка ушла в тень (0 — на свету). */
  hit(x: number, y: number, z: number, bias: number): boolean {
    if (!this.any) return false;
    const a = Math.floor((x * LS[0] + y * LS[1] + z * LS[2] - this.ox) / this.sc), b = Math.floor((x * LU[0] + y * LU[1] + z * LU[2] - this.oy) / this.sc);
    if (a < 0 || b < 0 || a >= SN || b >= SN) return false;
    return this.z[b * SN + a] > x * L[0] + y * L[1] + z * L[2] + bias;
  }
}
function tri(a: number[], b: number[], c: number[], ox: number, oy: number, s: number, w: number, h: number, f: (x: number, y: number, z: number, u: number, v: number) => void): void {
  const ax = (a[0] - ox) / s, ay = (a[1] - oy) / s, bx = (b[0] - ox) / s, by = (b[1] - oy) / s, cx = (c[0] - ox) / s, cy = (c[1] - oy) / s, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - ax, py = y + 0.5 - ay, u = (px * (cy - ay) - (cx - ax) * py) / D, v = ((bx - ax) * py - px * (by - ay)) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; f(x, y, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, u, v); }
}

const CUT4 = [-0.08, 0.32, 0.74], CUT5 = [-0.16, 0.14, 0.46, 0.8], CUT6 = [-0.24, 0, 0.27, 0.54, 0.84];
export const tone = (T: Tones, l: number): RGB => { const C = T.length === 4 ? CUT4 : T.length === 5 ? CUT5 : CUT6; let k = 0; while (k < C.length && l > C[k]) k++; return T[k]; };
const fr = (x: number) => x - Math.floor(x);
export const hs = (a: number, b: number) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** Прядь меха: along — вдоль шерсти, across — поперёк, в прядях. Возвращает сдвиг света и метку кончика. */
function lock(al: number, ac: number, sd: number): number {
  const row = Math.floor(al), x = ac + (row & 1) * 0.5, col = Math.floor(x), fy = al - row, fx = x - col - 0.5, h = hs(row + sd * 7.3, col * 3.1);
  const tip = 0.78 - Math.abs(fx) * 1.25 + (h - 0.5) * 0.3; // нижний край пряди — острый клин
  const d = fy - tip; if (d > 0) return h > 0.45 ? -0.62 : -0.16; if (d > -0.2 && h > 0.3) return 0.3; return (fx < 0 ? 0.12 : -0.08) + (h - 0.5) * 0.18;
}

// ——— Рисование ———
const N = W * H, zb = new Float32Array(N), id = new Int16Array(N), skinM: (Mat | null)[] = [], gl = new Uint8Array(N), ow = new Uint8Array(N);
export interface Ink { out: RGB; inner?: number }
/** Нарисовать фигуру в кадр: глубина px.z — расстояние по лучу. В px.ol остаётся сила свечения точки (0…255). */
export function paintRig(px: Px, r: Rig, obj: number, ink: Ink & { lines?: number }, sh: Shade | null, tint?: (c: RGB, p: V3, glow: number) => RGB): void {
  zb.fill(1e9); id.fill(-1); gl.fill(0); const D = px.data, col = px.ol, mats: (Mat | null)[] = [], clip = r.clipZ, gone = r.gone;
  let X0 = W, Y0 = H, X1 = -1, Y1 = -1;
  // помощник рисует свои полосы по четыре строки и по строке вокруг них — для линий
  const n0 = BAND.n, mine = (y: number) => n0 < 2 || (y >> 2) % n0 === BAND.k, row = (y: number) => n0 < 2 || mine(y) || mine(y - 1) || mine(y + 1);
  const shade = (m: Mat, n: V3, q: V3, p: V3, fu: number, fv: number, sd: number, back: number): RGB => {
    const g = m.glow ?? 0; let l = dot(n, L) + (m.bias ?? 0) + back;
    if (g < 0.5 && l > -0.1 && sh?.hit(p[0] + n[0] * 0.7, p[1] + n[1] * 0.7, p[2] + n[2] * 0.7, 1.6)) l = Math.min(l * 0.55 + 0.02, 0.36);
    if (m.pat) { const c = m.pat(q, l, n); if (c) return c; }
    const T = m.alt?.(q, p) ?? m.T; if (m.flat !== undefined) return T[m.flat];
    if (m.fur) l += lock(fu / m.fur, fv / (m.fur * 0.72), sd) * 0.46; else if (m.grain) l += (hs(Math.floor(fu / m.grain), Math.floor(fv / m.grain) + sd) - 0.5) * 0.34;
    if (m.spec && l > 0.5 && dot(n, HALF) > 0.965) return [255, 255, 255];
    if (m.rim) { const e = -dot(n, camF); if (e < 0.4 && n[0] * -0.5 + n[1] * -0.45 + n[2] * 0.74 > 0.52) return m.rim; }
    return tone(T, l);
  };
  const put = (i: number, t: number, k: number, c: RGB, g: number, p: V3) => { if (tint) c = tint(c, p, g); zb[i] = t; id[i] = k; const o = i * 3; col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; gl[i] = g * 255; };
  const P: V3 = [0, 0, 0];
  r.prims.forEach((q, k) => {
    if (q.k === 2 && q.g) skinM[q.g] = q.m;
    if (q.k === 0) {
      mats.push(q.m); const [A, B, C] = q.a, c = project(q.c), K = c[3] * 1.06; if (c[2] < 8) return;
      const ex = Math.hypot(A[0], B[0], C[0]) * K + 1, ey = Math.hypot(dot(A, UP), dot(B, UP), dot(C, UP)) * K + 1, x0 = Math.max(0, Math.floor(c[0] - ex)), x1 = Math.min(W - 1, Math.ceil(c[0] + ex)), y0 = Math.max(0, Math.floor(c[1] - ey)), y1 = Math.min(H - 1, Math.ceil(c[1] + ey)); if (x0 > x1 || y0 > y1) return;
      const ia = 1 / (dot(A, A) || 1e-9), ib = 1 / (dot(B, B) || 1e-9), ic = 1 / (dot(C, C) || 1e-9), o = add(CAM, q.c, -1), oa = dot(o, A) * ia, ob = dot(o, B) * ib, oc = dot(o, C) * ic, cc = oa * oa + ob * ob + oc * oc - 1, la = 1 / Math.sqrt(ia), lb = 1 / Math.sqrt(ib), lc = 1 / Math.sqrt(ic), g = q.m.glow ?? 0;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], da = (r0 * A[0] + r1 * A[1] + r2 * A[2]) * ia, db = (r0 * B[0] + r1 * B[1] + r2 * B[2]) * ib, dc = (r0 * C[0] + r1 * C[1] + r2 * C[2]) * ic;
        const a = da * da + db * db + dc * dc, b = oa * da + ob * db + oc * dc, D2 = b * b - a * cc; if (D2 < 0) continue; const s = Math.sqrt(D2); let t = (-b - s) / a; if (t >= zb[i]) continue;
        let Q: V3 = [oa + da * t, ob + db * t, oc + dc * t], bk = 0; if (q.cut && q.cut(Q)) { t = (-b + s) / a; Q = [oa + da * t, ob + db * t, oc + dc * t]; if (q.cut(Q) || t >= zb[i]) continue; bk = -0.35; }
        P[0] = CAM[0] + r0 * t; P[1] = CAM[1] + r1 * t; P[2] = CAM[2] + r2 * t; if ((clip !== undefined && P[2] < clip) || (gone && gone(P))) continue;
        let n = norm([Q[0] * A[0] * ia + Q[1] * B[0] * ib + Q[2] * C[0] * ic, Q[0] * A[1] * ia + Q[1] * B[1] * ib + Q[2] * C[1] * ic, Q[0] * A[2] * ia + Q[1] * B[2] * ib + Q[2] * C[2] * ic]); if (bk) n = [-n[0], -n[1], -n[2]];
        const an = q.m.fur || q.m.grain ? Math.atan2(Q[1], Q[0]) : 0;
        put(i, t, k, shade(q.m, n, Q, P, -Math.asin(Q[2] < -1 ? -1 : Q[2] > 1 ? 1 : Q[2]) * lc, an * (la + lb) * 0.5 * Math.sqrt(Math.max(0.08, 1 - Q[2] * Q[2])), k % 97, bk), g, P);
      }
      X0 = Math.min(X0, x0); X1 = Math.max(X1, x1); Y0 = Math.min(Y0, y0); Y1 = Math.max(Y1, y1);
    } else if (q.k === 1) {
      mats.push(q.m); const a = project(q.a), b = project(q.b); if (a[2] < 8 || b[2] < 8) return; const ra = q.r0 * a[3], rb = q.r1 * b[3], R = Math.max(ra, rb) + 1, x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + R)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + R)); if (x0 > x1 || y0 > y1) return;
      const bx = b[0] - a[0], by = b[1] - a[1], L2 = bx * bx + by * by, g = q.m.glow ?? 0, d = add(q.b, q.a, -1), ln = len(d), u = norm(d), f = norm(add(q.ref, u, -dot(q.ref, u))), s = cross(u, f), need = q.m.pat || q.m.fur || q.m.grain, rm = (q.r0 + q.r1) / 2;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5 - a[0], cy = y + 0.5 - a[1]; let t = L2 > 1e-6 ? (cx * bx + cy * by) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const rr = ra + (rb - ra) * t; if (rr <= 0.12) continue; const ox = cx - bx * t, oy = cy - by * t, d2 = ox * ox + oy * oy; if (d2 > rr * rr && !(rr < 0.62 && d2 < 0.3)) continue;
        const nx = ox / rr, ny = oy / rr, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), R3 = q.r0 + (q.r1 - q.r0) * t, dep = a[2] + (b[2] - a[2]) * t - nz * R3, i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], T = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]); if (T >= zb[i]) continue;
        P[0] = CAM[0] + r0 * T; P[1] = CAM[1] + r1 * T; P[2] = CAM[2] + r2 * T; if ((clip !== undefined && P[2] < clip) || (gone && gone(P))) continue;
        const n: V3 = norm([nx - camF[0] * nz - UP[0] * ny, -camF[1] * nz - UP[1] * ny, -camF[2] * nz - UP[2] * ny]); let Q: V3 = [t, 0, 0], ang = 0; if (need) { Q = [t, dot(n, s), dot(n, f)]; ang = Math.atan2(Q[1], Q[2]); }
        put(i, T, k, shade(q.m, n, Q, P, t * ln, ang * rm, k % 97, 0), g, P);
      }
      X0 = Math.min(X0, x0); X1 = Math.max(X1, x1); Y0 = Math.min(Y0, y0); Y1 = Math.max(Y1, y1);
    } else if (q.k === 2) {
      mats.push(q.m); const p = q.pts; let n: V3 = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } n = norm(n); if (q.nn && dot(n, add(q.nn[0], q.nn[1])) < 0) n = [-n[0], -n[1], -n[2]];
      const face = dot(n, add(p[0], CAM, -1)) < 0; if (!face && q.g && q.nn && !q.two) return;
      const m = !face && q.two ? q.two : q.m, sg = face ? 1 : -1, bk = !face && !q.nn && !q.two ? -0.1 : 0, g = m.glow ?? 0, s = p.map((v) => project(v)); if (s.some((v) => v[2] < 8)) return;
      for (let j = 1; j + 1 < p.length; j++) {
        const T = [s[0], s[j], s[j + 1]], wp = [p[0], p[j], p[j + 1]], wn = q.nn ? [q.nn[0], q.nn[j], q.nn[j + 1]] : null;
        tri([T[0][0], T[0][1], 1 / T[0][2]], [T[1][0], T[1][1], 1 / T[1][2]], [T[2][0], T[2][1], 1 / T[2][2]], 0, 0, 1, W, H, (x, y, iz, uu, vv) => {
          if (n0 > 1 && !row(y)) return;
          const i = y * W + x, dep = 1 / iz, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], t = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]) - q.bias; if (t >= zb[i]) return;
          P[0] = CAM[0] + r0 * t; P[1] = CAM[1] + r1 * t; P[2] = CAM[2] + r2 * t; if ((clip !== undefined && P[2] < clip) || (gone && gone(P))) return; void wp;
          let nn: V3 = sg > 0 ? n : [-n[0], -n[1], -n[2]]; if (wn) { const a = 1 - uu - vv; nn = norm([(wn[0][0] * a + wn[1][0] * uu + wn[2][0] * vv) * sg, (wn[0][1] * a + wn[1][1] * uu + wn[2][1] * vv) * sg, (wn[0][2] * a + wn[1][2] * uu + wn[2][2] * vv) * sg]); }
          const w0 = 1 - uu - vv, uv = q.uv, fu = uv ? uv[0][0] * w0 + uv[j][0] * uu + uv[j + 1][0] * vv : P[2], fv = uv ? uv[0][1] * w0 + uv[j][1] * uu + uv[j + 1][1] * vv : P[0]; put(i, t, q.g ? 20000 + q.g : k, shade(m, nn, uv ? [fu, fv, 0] : [P[0], P[1], P[2]], P, fu, fv, 1, bk), g, P); if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y;
        });
      }
    } else {
      mats.push(null); const a = project(q.k === 3 ? q.p : q.a), b = q.k === 4 ? project(q.b) : a; if (a[2] < 8 || b[2] < 8) return; const w = q.k === 3 ? Math.max(0.5, (q.s * a[3]) / 2) : Math.max(0.5, (q.w * a[3]) / 2), n = q.k === 3 ? 0 : Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))), wi = Math.ceil(w - 0.5);
      for (let j = 0; j <= n; j++) { const t = n ? j / n : 0, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, dep = a[2] + (b[2] - a[2]) * t - q.bias; for (let v = -wi; v <= wi; v++) for (let u = -wi; u <= wi; u++) { const x = Math.floor(X + u), y = Math.floor(Y + v); if (x < 0 || y < 0 || x >= W || y >= H) continue; if (w <= 0.75 ? u || v : (x + 0.5 - X) ** 2 + (y + 0.5 - Y) ** 2 > w * w) continue; const i = y * W + x, T = dep / (RAY[i * 3] * camF[0] + RAY[i * 3 + 1] * camF[1] + RAY[i * 3 + 2] * camF[2]); if (T >= zb[i]) continue; P[0] = CAM[0] + RAY[i * 3] * T; P[1] = CAM[1] + RAY[i * 3 + 1] * T; P[2] = CAM[2] + RAY[i * 3 + 2] * T; if ((clip !== undefined && P[2] < clip) || (gone && gone(P))) continue; put(i, T, k, q.c, q.glow, P); if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; } }
    }
  });
  if (X1 < X0) return; X0 = Math.max(0, X0 - 1); Y0 = Math.max(0, Y0 - 1); X1 = Math.min(W - 1, X1 + 1); Y1 = Math.min(H - 1, Y1 + 1);
  const matOf = (k: number) => (k >= 20000 ? skinM[k - 20000] : mats[k]);
  // линия между частями: дальняя часть темнеет у края ближней
  const thr = ink.inner ?? 2.2, O = ink.out; ow.fill(0);
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, me = id[i]; let near = 1e9, nk = -1, op = -1; if (x > 0 && zb[i - 1] < near) { near = zb[i - 1]; nk = id[i - 1]; op = x < W - 1 ? i + 1 : -1; } if (x < W - 1 && zb[i + 1] < near) { near = zb[i + 1]; nk = id[i + 1]; op = x > 0 ? i - 1 : -1; } if (y > 0 && zb[i - W] < near) { near = zb[i - W]; nk = id[i - W]; op = y < H - 1 ? i + W : -1; } if (y < H - 1 && zb[i + W] < near) { near = zb[i + W]; nk = id[i + W]; op = y > 0 ? i - W : -1; }
    if (me < 0) { if (nk >= 0 && gl[i] === 0) { const m = matOf(nk); if (!m?.soft && !(m === null || (m.glow ?? 0) > 0.75) && near < px.z[i]) ow[i] = 1; } continue; }
    if (ink.lines === 0) continue;
    if (nk < 0 || nk === me && zb[i] - near < thr) continue;
    // плоскость, видная почти с ребра: глубина растёт ровно в обе стороны, это не край, линии тут нет
    if (nk === me && op >= 0 && id[op] === me && Math.abs(zb[op] - 2 * zb[i] + near) < Math.max(0.6, (zb[i] - near) * 0.35)) continue;
    const m = matOf(me), a = matOf(nk); if (!m || !a || m.soft || a.soft || (m.glow ?? 0) > 0.6 || (a.glow ?? 0) > 0.6) continue; const dz = zb[i] - near; if (dz >= thr) ow[i] = 2; else if (a.low !== undefined && dz >= a.low) ow[i] = 3;
  }
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, o = i * 3, d = i * 4;
    if (ow[i] === 1) { D[d] = O[0]; D[d + 1] = O[1]; D[d + 2] = O[2]; D[d + 3] = 255; px.obj[i] = obj; col[o] = 0; continue; }
    if (id[i] < 0 || zb[i] >= px.z[i]) continue; px.z[i] = zb[i]; px.obj[i] = obj;
    if (ow[i] === 3) { const T = matOf(id[i])!.T; D[d] = T[1][0]; D[d + 1] = T[1][1]; D[d + 2] = T[1][2]; } else if (ow[i] === 2) { const T = matOf(id[i])!.T[0]; D[d] = T[0] * 0.62; D[d + 1] = T[1] * 0.62; D[d + 2] = T[2] * 0.68; } else { D[d] = col[o]; D[d + 1] = col[o + 1]; D[d + 2] = col[o + 2]; } D[d + 3] = 255; col[o] = gl[i];
  }
}
