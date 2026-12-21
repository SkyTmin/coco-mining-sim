// Объёмный пиксель: тело собрано из простых округлых форм, каждая точка экрана честно ищет поверхность лучом.
// Отсюда «движение в пространстве»: герой верно виден с любого угла, без заготовленных ракурсов.

/** Math.hypot в браузерах медленный — свой корень. */
export const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
export type V3 = [number, number, number];
export type M3 = { f: V3; s: V3; u: V3 }; // оси: вперёд, вбок, вверх
export const W = 320;
export const H = 240;

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = (a: V3) => hyp(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mixV = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Оси по курсу, тангажу (плюс — нос вверх) и крену; поверх родительских осей. */
export function basis(yaw: number, pitch = 0, roll = 0, par?: M3): M3 {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f: V3 = [cy * cp, sy * cp, sp];
  const s0: V3 = [-sy, cy, 0];
  const u0: V3 = [-cy * sp, -sy * sp, cp];
  const s: V3 = add([s0[0] * cr, s0[1] * cr, s0[2] * cr], u0, sr);
  const u: V3 = add([u0[0] * cr, u0[1] * cr, u0[2] * cr], s0, -sr);
  if (!par) return { f, s, u };
  const w = (v: V3) => dir(par, v);
  return { f: w(f), s: w(s), u: w(u) };
}
export const dir = (m: M3, v: V3): V3 => [
  m.f[0] * v[0] + m.s[0] * v[1] + m.u[0] * v[2],
  m.f[1] * v[0] + m.s[1] * v[1] + m.u[1] * v[2],
  m.f[2] * v[0] + m.s[2] * v[1] + m.u[2] * v[2],
];
export const at = (o: V3, m: M3, v: V3): V3 => add(o, dir(m, v));
export const inv = (m: M3, d: V3): V3 => [dot(d, m.f), dot(d, m.s), dot(d, m.u)];

// ——— Камера: настоящая перспектива, ближе — крупнее ———
const TH = 0.25;
const D = 300;
const F: V3 = [0, -Math.cos(TH), -Math.sin(TH)];
const U: V3 = [0, -Math.sin(TH), Math.cos(TH)];
const TGT: V3 = [0, 0, 40];
export const CAM: V3 = [TGT[0] - F[0] * D, TGT[1] - F[1] * D, TGT[2] - F[2] * D];
const CX = W / 2;
const CY = 152;
const ZM = 365; // фокус: крупнее D — ближе план
/** Точка мира → [x, y, глубина, масштаб]. */
export function project(p: V3): [number, number, number, number] {
  const vx = p[0] - CAM[0], vy = p[1] - CAM[1], vz = p[2] - CAM[2];
  const d = vx * F[0] + vy * F[1] + vz * F[2];
  const k = ZM / d;
  return [CX + vx * k, CY - (vx * U[0] + vy * U[1] + vz * U[2]) * k, d, k];
}
export function ray(sx: number, sy: number): V3 {
  const a = (sx - CX) / ZM, b = (CY - sy) / ZM;
  return norm([F[0] + a, F[1] + U[1] * b, F[2] + U[2] * b]);
}
// лучи всех точек экрана и точки земли под ними — один раз
export const RAY = new Float32Array(W * H * 3);
export const GND = new Float32Array(W * H * 2).fill(NaN);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const r = ray(x + 0.5, y + 0.5), i = y * W + x;
    RAY.set(r, i * 3);
    if (r[2] < -0.02) { const t = -CAM[2] / r[2]; GND[i * 2] = CAM[0] + r[0] * t; GND[i * 2 + 1] = CAM[1] + r[1] * t; }
  }
/** Видимая полуширина земли на глубине y. */
export const halfW = (y: number) => CX / project([0, y, 0])[3];
export function groundAt(sx: number, sy: number): V3 | null {
  const r = ray(sx, sy);
  if (r[2] > -0.02) return null;
  const t = -CAM[2] / r[2];
  return [CAM[0] + r[0] * t, CAM[1] + r[1] * t, 0];
}
export const L: V3 = norm([-0.5, 0.42, 0.95]);

// ——— Формы ———
export type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export type Ramp = RGB[]; // от тени к свету, 4 ступени; [4] — блик
/** Раскраска: по месту на форме вернуть другую рампу или готовый цвет. */
export type Dec = (q: V3, n: V3, p: V3) => Ramp | RGB | null;
export interface Prim {
  t: 0 | 1 | 2 | 3;
  c: V3;
  br: number;
  k: number;
  mat: Ramp;
  dec?: Dec;
  m?: M3;
  r?: V3; // эллипсоид: радиусы; U: [R, полутолщина, высота ветвей]
  b?: V3;
  ra?: number;
  rb?: number;
  fn?: (x: number, y: number, z: number) => number;
  noShadow?: boolean;
  flat?: boolean; // светится: без теней, самая светлая ступень по нормали
  g?: string; // часть тела — для проверки, что ничто не проходит насквозь
  cuts?: { n: V3; d: number }[]; // разрезы: остаётся сторона, где n·q < d (в осях формы)
}
export const ell = (c: V3, m: M3, r: V3, mat: Ramp, k = 0, dec?: Dec): Prim => ({ t: 0, c, m, r, br: Math.max(r[0], r[1], r[2]), k, mat, dec });
export function cone(a: V3, b: V3, ra: number, rb: number, mat: Ramp, k = 0, dec?: Dec): Prim {
  const c = mixV(a, b, 0.5);
  return { t: 1, c, r: a, b, ra, rb, br: len(sub(b, a)) / 2 + Math.max(ra, rb), k, mat, dec };
}
export const horse = (c: V3, m: M3, R: number, th: number, h: number, mat: Ramp, dec?: Dec): Prim => ({ t: 2, c, m, r: [R, th, h], br: R + th + h, k: 0, mat, dec });
export const shape = (c: V3, m: M3, br: number, fn: Prim['fn'], mat: Ramp, dec?: Dec): Prim => ({ t: 3, c, m, br, k: 0, mat, fn, dec });

export function sd(p: Prim, x: number, y: number, z: number): number {
  let v = sd0(p, x, y, z);
  if (p.cuts && p.m) {
    const q = inv(p.m, [x - p.c[0], y - p.c[1], z - p.c[2]]);
    for (const c of p.cuts) v = Math.max(v, dot(q, c.n) - c.d);
  }
  return v;
}
function sd0(p: Prim, x: number, y: number, z: number): number {
  if (p.t === 1) {
    const a = p.r!, b = p.b!;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
    return hyp(px - bx * h, py - by * h, pz - bz * h) - mix(p.ra!, p.rb!, h);
  }
  const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  const m = p.m!;
  const f = dx * m.f[0] + dy * m.f[1] + dz * m.f[2];
  const s = dx * m.s[0] + dy * m.s[1] + dz * m.s[2];
  const u = dx * m.u[0] + dy * m.u[1] + dz * m.u[2];
  if (p.t === 0) {
    const r = p.r!;
    const a = f / r[0], b = s / r[1], c = u / r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = a / r[0], b2 = b / r[1], c2 = c / r[2];
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  }
  if (p.t === 2) {
    const [R, th, h] = p.r!;
    const q = u < 0 ? Math.abs(hyp(s, u) - R) : Math.abs(Math.abs(s) - R);
    const e = 1.6;
    const qa = q - th + e, qb = Math.abs(f) - th + e, qc = u - h + e;
    return Math.min(Math.max(qa, qb, qc), 0) + hyp(Math.max(qa, 0), Math.max(qb, 0), Math.max(qc, 0)) - e;
  }
  return p.fn!(f, s, u);
}

// ——— Карта теней: один раз смотрим на сцену со стороны света, дальше тень — это простая проверка глубины ———
const LS: V3 = norm([L[1], -L[0], 0]);
const LU: V3 = [L[1] * LS[2] - L[2] * LS[1], L[2] * LS[0] - L[0] * LS[2], L[0] * LS[1] - L[1] * LS[0]];
const SC = 1.35;
const SN = 260;
export class ShadowMap {
  z = new Float32Array(SN * SN).fill(1e9);
  private ox = 0; private oy = 0; private nx = 0; private ny = 0;
  build(prims: Prim[]): void {
    const ps = prims.filter((p) => !p.noShadow).map((p) => ({ p, u: dot(p.c, LS), v: dot(p.c, LU), w: -dot(p.c, L), r: p.br }));
    let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
    for (const q of ps) { u0 = Math.min(u0, q.u - q.r); u1 = Math.max(u1, q.u + q.r); v0 = Math.min(v0, q.v - q.r); v1 = Math.max(v1, q.v + q.r); }
    if (!ps.length) { this.nx = 0; return; }
    this.ox = u0; this.oy = v0;
    this.nx = Math.min(SN, Math.ceil((u1 - u0) / SC)); this.ny = Math.min(SN, Math.ceil((v1 - v0) / SC));
    const T = 8, half = (T * SC) * 0.72;
    for (let ty = 0; ty < this.ny; ty += T)
      for (let tx = 0; tx < this.nx; tx += T) {
        const cu = u0 + (tx + T / 2) * SC, cv = v0 + (ty + T / 2) * SC;
        const ls = ps.filter((q) => hyp(q.u - cu, q.v - cv) < q.r + half).sort((a, b) => a.w - a.r - (b.w - b.r));
        for (let y = ty; y < Math.min(this.ny, ty + T); y++)
          for (let x = tx; x < Math.min(this.nx, tx + T); x++) {
            const uu = u0 + (x + 0.5) * SC, vv = v0 + (y + 0.5) * SC;
            let best = 1e9;
            for (const q of ls) {
              if (q.w - q.r > best) break;
              const du = q.u - uu, dv = q.v - vv, d2 = du * du + dv * dv;
              if (d2 > q.r * q.r) continue;
              const h = Math.sqrt(q.r * q.r - d2);
              let t = q.w - h; const end = Math.min(best, q.w + h);
              for (let i = 0; i < 9 && t < end; i++) {
                const d = sd(q.p, LS[0] * uu + LU[0] * vv - L[0] * t, LS[1] * uu + LU[1] * vv - L[1] * t, LS[2] * uu + LU[2] * vv - L[2] * t);
                if (d < 0.4) { best = t; break; }
                t += Math.max(d, 1);
              }
            }
            this.z[y * SN + x] = best;
          }
      }
  }
  hit(x: number, y: number, z: number, bias: number): boolean {
    const a = Math.floor((x * LS[0] + y * LS[1] + z * LS[2] - this.ox) / SC), b = Math.floor((x * LU[0] + y * LU[1] + z * LU[2] - this.oy) / SC);
    if (a < 0 || b < 0 || a >= this.nx || b >= this.ny) return false;
    return this.z[b * SN + a] < -(x * L[0] + y * L[1] + z * L[2]) - bias;
  }
}

export class Px {
  data = new Uint8ClampedArray(W * H * 4);
  z = new Float32Array(W * H);
  obj = new Uint8Array(W * H); // 0 — фон
  ol = new Uint8Array(W * H * 3); // цвет контура предмета
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = 255;
  }
  blend(x: number, y: number, c: RGB, a: number): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) this.data[i + k] = mix(this.data[i + k], c[k], a);
    this.data[i + 3] = 255;
  }
}

const TS = 4;
/** Делёж работы между ядрами: рисовать только полосы, где номер по модулю n равен k. */
export const BAND = { n: 1, k: 0 };
// формы, попавшие в плитку, — плоским массивом: [cx cy cz R² R k тип, дальше параметры]
const ST = 24;
const FL = new Float64Array(200 * ST);
let list: Prim[] = [];
let nearI = 0;
function pack(p: Prim, o: number): void {
  const a = FL;
  a[o] = p.c[0]; a[o + 1] = p.c[1]; a[o + 2] = p.c[2]; a[o + 3] = p.br; a[o + 4] = p.k;
  if (p.t === 1) {
    const u = p.r!, v = p.b!, x = v[0] - u[0], y = v[1] - u[1], z = v[2] - u[2];
    a[o + 5] = 1; a[o + 6] = u[0]; a[o + 7] = u[1]; a[o + 8] = u[2]; a[o + 9] = x; a[o + 10] = y; a[o + 11] = z; a[o + 12] = 1 / (x * x + y * y + z * z || 1); a[o + 13] = p.ra!; a[o + 14] = p.rb! - p.ra!;
  } else if (p.t === 0 && !(p.cuts && p.cuts.length)) {
    const m = p.m!, r = p.r!;
    a[o + 5] = 0;
    for (let i = 0; i < 3; i++) { a[o + 6 + i] = m.f[i] / r[0]; a[o + 9 + i] = m.s[i] / r[1]; a[o + 12 + i] = m.u[i] / r[2]; a[o + 15 + i] = 1 / r[i]; }
    a[o + 18] = -Math.min(r[0], r[1], r[2]);
  } else a[o + 5] = 2;
}
function map(x: number, y: number, z: number): number {
  let d = 1e9, best = 1e9;
  const a = FL, n = list.length;
  for (let i = 0, o = 0; i < n; i++, o += ST) {
    const ex = x - a[o], ey = y - a[o + 1], ez = z - a[o + 2], k = a[o + 4];
    if (i > 0) {
      const lim = (d > 0 ? d : 0) + a[o + 3] + k + 0.5;
      if (ex * ex + ey * ey + ez * ez > lim * lim) continue;
    }
    let di: number;
    const t = a[o + 5];
    if (t === 1) {
      const px = x - a[o + 6], py = y - a[o + 7], pz = z - a[o + 8], bx = a[o + 9], by = a[o + 10], bz = a[o + 11];
      let h = (px * bx + py * by + pz * bz) * a[o + 12];
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
      di = Math.sqrt(qx * qx + qy * qy + qz * qz) - a[o + 13] - a[o + 14] * h;
    } else if (t === 0) {
      const f = ex * a[o + 6] + ey * a[o + 7] + ez * a[o + 8], s = ex * a[o + 9] + ey * a[o + 10] + ez * a[o + 11], u = ex * a[o + 12] + ey * a[o + 13] + ez * a[o + 14];
      const k0 = Math.sqrt(f * f + s * s + u * u), fa = f * a[o + 15], sa = s * a[o + 16], ua = u * a[o + 17];
      const k1 = Math.sqrt(fa * fa + sa * sa + ua * ua);
      di = k1 < 1e-6 ? a[o + 18] : (k0 * (k0 - 1)) / k1;
    } else di = sd(list[i], x, y, z);
    if (di < best) { best = di; nearI = i; }
    if (k > 0 && i > 0) {
      const g = d - di, h = k - (g < 0 ? -g : g);
      if (di < d) d = di;
      if (h > 0) d -= (h * h * 0.25) / k;
    } else if (di < d) d = di;
  }
  return d;
}
/** Нарисовать предмет из форм; тени на нём — по карте теней. */
export function draw(px: Px, prims: Prim[], id: number, outline: RGB, sm: ShadowMap | null, glow?: { c: V3; col: RGB; k: number }, mask?: Uint8Array | null, side = 0): void {
  const sc = prims.map((p) => {
    const q = project(p.c);
    return { p, x: q[0], y: q[1], r: (p.br + p.k * 0.6) * q[3] * 1.04 + 1.5, n: len(sub(p.c, CAM)) };
  });
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const s of sc) {
    x0 = Math.min(x0, s.x - s.r); x1 = Math.max(x1, s.x + s.r);
    y0 = Math.min(y0, s.y - s.r); y1 = Math.max(y1, s.y + s.r);
  }
  x0 = Math.max(0, Math.floor(x0 / TS) * TS); y0 = Math.max(0, Math.floor(y0 / TS) * TS);
  x1 = Math.min(W, x1); y1 = Math.min(H, y1);
  const r: V3 = [0, 0, 0];
  for (let ty = y0; ty < y1; ty += TS)
    for (let tx = x0; tx < x1; tx += TS) {
      if (BAND.n > 1 && (ty / TS) % BAND.n !== BAND.k) break;
      if (mask) { let any = false; for (let y = ty; y < Math.min(H, ty + TS) && !any; y++) for (let x = tx; x < Math.min(W, tx + TS); x++) if (mask[y * W + x] === side) { any = true; break; } if (!any) continue; }
      list = [];
      const mx = tx + TS / 2, my = ty + TS / 2;
      let nr = 1e9, fr = 0;
      for (const s of sc) if (hyp(s.x - mx, s.y - my) < s.r + TS * 0.72 && list.length < 199) {
        pack(s.p, list.length * ST); list.push(s.p);
        nr = Math.min(nr, s.n - s.p.br - s.p.k); fr = Math.max(fr, s.n + s.p.br + s.p.k);
      }
      if (!list.length) continue;
      nr *= 0.99;
      // широкий луч на всю плитку: быстро доходим до поверхности или пропускаем плитку целиком
      const cr = ray(mx, my);
      let near = false;
      for (let n = 0; n < 40 && nr < fr; n++) {
        const d = map(CAM[0] + cr[0] * nr, CAM[1] + cr[1] * nr, CAM[2] + cr[2] * nr), w = nr * (TS * 0.74 / ZM);
        if (d < w + 0.3) { near = true; break; }
        nr += d - w;
      }
      if (!near) continue;
      for (let y = ty; y < Math.min(H, ty + TS); y++) {
        for (let x = tx; x < Math.min(W, tx + TS); x++) {
          const i = y * W + x;
          if (mask && mask[i] !== side) continue;
          r[0] = RAY[i * 3]; r[1] = RAY[i * 3 + 1]; r[2] = RAY[i * 3 + 2];
          let t = nr;
          const end = fr;
          let hit = false;
          for (let n = 0; n < 34 && t < end; n++) {
            const d = map(CAM[0] + r[0] * t, CAM[1] + r[1] * t, CAM[2] + r[2] * t);
            if (d < 0.25) { hit = true; break; }
            t += d * 0.96 + 0.05;
          }
          if (!hit || t >= px.z[i]) continue;
          const p: V3 = [CAM[0] + r[0] * t, CAM[1] + r[1] * t, CAM[2] + r[2] * t];
          map(p[0], p[1], p[2]);
          const m = list[nearI];
          const e = 0.8;
          const a = map(p[0] + e, p[1] - e, p[2] - e), b = map(p[0] - e, p[1] - e, p[2] + e);
          const c = map(p[0] - e, p[1] + e, p[2] - e), g = map(p[0] + e, p[1] + e, p[2] + e);
          const n = norm([a - b - c + g, -a - b + c + g, -a + b - c + g]);
          px.z[i] = t;
          px.obj[i] = id;
          let ramp: Ramp = m.mat;
          let flat: RGB | null = null;
          if (m.dec) {
            const q: V3 = m.m ? inv(m.m, sub(p, m.c)) : p;
            const res = m.dec(q, n, p);
            if (res) {
              if (typeof res[0] === 'number') flat = res as RGB;
              else ramp = res as Ramp;
            }
          }
          let col: RGB;
          if (flat) col = flat;
          else {
            let l = dot(n, L);
            if (m.flat) l = -dot(n, r) * 1.3 - 0.2;
            else if (l > 0) {
              const o = add(p, n, 2.4);
              if (sm && sm.hit(o[0], o[1], o[2], 2.6)) l = Math.min(l, 0.05);
            }
            let k = l > 0.8 ? 3 : l > 0.28 ? 2 : l > -0.28 ? 1 : 0;
            // отсвет земли снизу
            if (k === 0 && n[2] < -0.55 && p[2] < 40) k = 1;
            col = ramp[k];
            if (ramp[4] && l > 0.2) {
              const hv = norm([L[0] - r[0], L[1] - r[1], L[2] - r[2]]);
              if (dot(hv, n) > 0.972) col = ramp[4];
            }
          }
          if (glow && glow.k > 0.02) {
            // свет от силовых линий: кромка, повёрнутая к ним
            const gd = sub(glow.c, p);
            const gl = dot(n, norm(gd));
            if (gl > 0.45 && !flat) col = [mix(col[0], glow.col[0], 0.6 * glow.k), mix(col[1], glow.col[1], 0.6 * glow.k), mix(col[2], glow.col[2], 0.6 * glow.k)];
          }
          px.set(x, y, col);
          const o = (y * W + x) * 3;
          px.ol[o] = outline[0]; px.ol[o + 1] = outline[1]; px.ol[o + 2] = outline[2];
        }
    }  }
}

/** Контур: точка темнеет, если сосед заметно ближе к нам. Так обводка ложится и снаружи, и между частями тела. */
export function outlines(px: Px, thr = 7): void {
  const src = px.z;
  const put: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const me = px.obj[i], near = src[i] - (me ? thr : 0), other = src[i] - (me ? 0.8 : 0);
      let best = -1, bz = 1e9;
      if (x > 0 && px.obj[i - 1] && src[i - 1] < bz && src[i - 1] < (px.obj[i - 1] === me ? near : other)) { best = i - 1; bz = src[best]; }
      if (x < W - 1 && px.obj[i + 1] && src[i + 1] < bz && src[i + 1] < (px.obj[i + 1] === me ? near : other)) { best = i + 1; bz = src[best]; }
      if (y > 0 && px.obj[i - W] && src[i - W] < bz && src[i - W] < (px.obj[i - W] === me ? near : other)) { best = i - W; bz = src[best]; }
      if (y < H - 1 && px.obj[i + W] && src[i + W] < bz && src[i + W] < (px.obj[i + W] === me ? near : other)) { best = i + W; bz = src[best]; }
      if (best >= 0) put.push(i, best);
    }
  for (let k = 0; k < put.length; k += 2) {
    const o = put[k + 1] * 3, d = put[k] * 4;
    px.data[d] = px.ol[o]; px.data[d + 1] = px.ol[o + 1]; px.data[d + 2] = px.ol[o + 2];
  }
}

/** Настоящая тень на земле: точка земли смотрит на свет через карту теней. dark — где легла тень. */
export function shadows(px: Px, sm: ShadowMap, mul: RGB, dark: Uint8Array, mask?: Uint8Array | null, side = 0): void {
  for (let i = 60 * W; i < W * H; i++) {
    if (mask && mask[i] !== side) continue;
    const gx = GND[i * 2];
    if (gx !== gx || !sm.hit(gx, GND[i * 2 + 1], 0.1, 0.5)) continue;
    dark[i] = 1;
    const d = i * 4;
    px.data[d] *= mul[0]; px.data[d + 1] *= mul[1]; px.data[d + 2] *= mul[2];
  }
}
