// Рисование: луч на точку, ступени света, контур по глубине, тени на земле.
import { LOOK } from '../src/look';
import { CAM, GND, H, L, project, ray, RAY, W, ZM } from './camera';
import type { ShadowMap } from './light';
import { add, dot, hyp, inv, len, mix, norm, sub, type RGB, type V3 } from './math';
import { sd, type Prim, type Ramp } from './shapes';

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
const [S1, S2, S3] = LOOK.steps;
/** Делёж работы между ядрами: рисовать только полосы, где номер по модулю n равен k. */
export const BAND = { n: 1, k: 0 };
// формы, попавшие в плитку, — плоским массивом: [cx cy cz R² R k тип, дальше параметры]
const ST = 24;
const FL = new Float64Array(400 * ST);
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
export function draw(px: Px, prims: Prim[], id: number, outline: RGB, sm: ShadowMap | null, mask?: Uint8Array | null, side = 0, mir = false): void {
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
      for (const s of sc) if (hyp(s.x - mx, s.y - my) < s.r + TS * 0.72 && list.length < 399) {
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
            if (d < 0.25) { const pz = CAM[2] + r[2] * t; if (pz > 0 !== mir) { hit = true; break; } t += 1.5; continue; } // под водой не видно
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
          if (mir) n[2] = -n[2]; // в воде: свет падает на настоящее тело, а не на перевёрнутое
          px.z[i] = t;
          px.obj[i] = id;
          let ramp: Ramp = m.mat;
          let flat: RGB | null = null;
          if (m.dec) {
            const q: V3 = m.m ? inv(m.m, sub(p, m.c)) : p;
            if (mir) p[2] = -p[2];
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
              if (sm && !mir && sm.hit(o[0], o[1], o[2], 2.6)) l = Math.min(l, 0.05);
            }
            let k = l > S3 ? 3 : l > S2 ? 2 : l > S1 ? 1 : 0;
            // отсвет земли снизу
            if (k === 0 && n[2] < -0.55 && p[2] < 40) k = 1;
            col = ramp[k];
            if (ramp[4] && l > 0.2) {
              const hv = norm([L[0] - r[0], L[1] - r[1], L[2] - r[2]]);
              if (dot(hv, n) > 0.972) col = ramp[4];
            }
          }
          px.set(x, y, col);
          const o = (y * W + x) * 3;
          px.ol[o] = outline[0]; px.ol[o + 1] = outline[1]; px.ol[o + 2] = outline[2];
        }
    }  }
}

/** Контур: точка темнеет, если сосед заметно ближе к нам. Так обводка ложится и снаружи, и между частями тела. */
export function outlines(px: Px, thr = LOOK.edge): void {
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
  for (let i = 0; i < W * H; i++) {
    if (mask && mask[i] !== side) continue;
    const gx = GND[i * 2];
    if (gx !== gx || !sm.hit(gx, GND[i * 2 + 1], 0.1, 0.5)) continue;
    dark[i] = 1;
    const d = i * 4;
    px.data[d] *= mul[0]; px.data[d + 1] *= mul[1]; px.data[d + 2] *= mul[2];
  }
}
