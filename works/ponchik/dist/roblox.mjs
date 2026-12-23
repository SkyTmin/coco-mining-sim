// tools/studio/roblox.ts
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { constants, zstdCompress } from "node:zlib";

// works/ponchik/src/look.ts
var LOOK = {
  w: 480,
  h: 372,
  tilt: 0.42,
  dist: 400,
  zoom: 990,
  target: [0, 0, 0],
  cy: 282,
  light: [-0.5, 0.62, 0.86],
  steps: [-0.3, 0.2, 0.68],
  edge: 6
};

// works/ponchik/engine/math.ts
var hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
var sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
var len = (a) => hyp(a[0], a[1], a[2]);
var norm = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
var mix = (a, b, t) => a + (b - a) * t;
var clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
var mixV = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
var inv = (m, d) => [dot(d, m.f), dot(d, m.s), dot(d, m.u)];
var hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function rng(seed2) {
  let a = seed2 * 2654435761 >>> 0 || 1;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// works/ponchik/engine/camera.ts
var W = LOOK.w;
var H = LOOK.h;
var TH = LOOK.tilt;
var D = LOOK.dist;
var F = [0, -Math.cos(TH), -Math.sin(TH)];
var U = [0, -Math.sin(TH), Math.cos(TH)];
var TGT = LOOK.target;
var CAM = [TGT[0] - F[0] * D, TGT[1] - F[1] * D, TGT[2] - F[2] * D];
var CX = W / 2;
var CY = LOOK.cy;
var ZM = LOOK.zoom;
function project(p) {
  const vx = p[0] - CAM[0], vy = p[1] - CAM[1], vz = p[2] - CAM[2];
  const d = vx * F[0] + vy * F[1] + vz * F[2];
  const k = ZM / d;
  return [CX + vx * k, CY - (vx * U[0] + vy * U[1] + vz * U[2]) * k, d, k];
}
function ray(sx, sy) {
  const a = (sx - CX) / ZM, b = (CY - sy) / ZM;
  return norm([F[0] + a, F[1] + U[1] * b, F[2] + U[2] * b]);
}
var RAY = new Float32Array(W * H * 3);
var GND = new Float32Array(W * H * 2).fill(NaN);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const r = ray(x + 0.5, y + 0.5), i = y * W + x;
    RAY.set(r, i * 3);
    if (r[2] < -0.02) {
      const t = -CAM[2] / r[2];
      GND[i * 2] = CAM[0] + r[0] * t;
      GND[i * 2 + 1] = CAM[1] + r[1] * t;
    }
  }
var L = norm(LOOK.light);

// works/ponchik/engine/shapes.ts
function sd(p, x, y, z) {
  let v = sd0(p, x, y, z);
  if (p.cuts && p.m) {
    const q = inv(p.m, [x - p.c[0], y - p.c[1], z - p.c[2]]);
    for (const c of p.cuts) v = Math.max(v, dot(q, c.n) - c.d);
  }
  return v;
}
function sd0(p, x, y, z) {
  if (p.t === 1) {
    const a = p.r, b = p.b;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px2 = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px2 * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
    return hyp(px2 - bx * h, py - by * h, pz - bz * h) - mix(p.ra, p.rb, h);
  }
  const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  const m = p.m;
  const f = dx * m.f[0] + dy * m.f[1] + dz * m.f[2];
  const s2 = dx * m.s[0] + dy * m.s[1] + dz * m.s[2];
  const u = dx * m.u[0] + dy * m.u[1] + dz * m.u[2];
  if (p.t === 0) {
    const r = p.r;
    const a = f / r[0], b = s2 / r[1], c = u / r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = a / r[0], b2 = b / r[1], c2 = c / r[2];
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
  }
  return p.fn(f, s2, u);
}

// works/ponchik/engine/draw.ts
var Px = class {
  data = new Uint8ClampedArray(W * H * 4);
  z = new Float32Array(W * H);
  obj = new Uint8Array(W * H);
  // 0 — фон
  ol = new Uint8Array(W * H * 3);
  // цвет контура предмета
  set(x, y, c) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = 255;
  }
  blend(x, y, c, a) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) this.data[i + k] = mix(this.data[i + k], c[k], a);
    this.data[i + 3] = 255;
  }
};
var TS = 4;
var [S1, S2, S3] = LOOK.steps;
var BAND = { n: 1, k: 0 };
var ST = 24;
var FL = new Float64Array(400 * ST);
var list = [];
var nearI = 0;
function pack(p, o) {
  const a = FL;
  a[o] = p.c[0];
  a[o + 1] = p.c[1];
  a[o + 2] = p.c[2];
  a[o + 3] = p.br;
  a[o + 4] = p.k;
  if (p.t === 1 && !(p.cuts && p.cuts.length)) {
    const u = p.r, v = p.b, x = v[0] - u[0], y = v[1] - u[1], z = v[2] - u[2];
    a[o + 5] = 1;
    a[o + 6] = u[0];
    a[o + 7] = u[1];
    a[o + 8] = u[2];
    a[o + 9] = x;
    a[o + 10] = y;
    a[o + 11] = z;
    a[o + 12] = 1 / (x * x + y * y + z * z || 1);
    a[o + 13] = p.ra;
    a[o + 14] = p.rb - p.ra;
  } else if (p.t === 0 && !(p.cuts && p.cuts.length)) {
    const m = p.m, r = p.r;
    a[o + 5] = 0;
    for (let i = 0; i < 3; i++) {
      a[o + 6 + i] = m.f[i] / r[0];
      a[o + 9 + i] = m.s[i] / r[1];
      a[o + 12 + i] = m.u[i] / r[2];
      a[o + 15 + i] = 1 / r[i];
    }
    a[o + 18] = -Math.min(r[0], r[1], r[2]);
  } else a[o + 5] = 2;
}
function map(x, y, z) {
  let d = 1e9, best = 1e9;
  const a = FL, n = list.length;
  for (let i = 0, o = 0; i < n; i++, o += ST) {
    const ex = x - a[o], ey = y - a[o + 1], ez = z - a[o + 2], k = a[o + 4];
    if (i > 0) {
      const lim = (d > 0 ? d : 0) + a[o + 3] + k + 0.5;
      if (ex * ex + ey * ey + ez * ez > lim * lim) continue;
    }
    let di;
    const t = a[o + 5];
    if (t === 1) {
      const px2 = x - a[o + 6], py = y - a[o + 7], pz = z - a[o + 8], bx = a[o + 9], by = a[o + 10], bz = a[o + 11];
      let h = (px2 * bx + py * by + pz * bz) * a[o + 12];
      h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = px2 - bx * h, qy = py - by * h, qz = pz - bz * h;
      di = Math.sqrt(qx * qx + qy * qy + qz * qz) - a[o + 13] - a[o + 14] * h;
    } else if (t === 0) {
      const f = ex * a[o + 6] + ey * a[o + 7] + ez * a[o + 8], s2 = ex * a[o + 9] + ey * a[o + 10] + ez * a[o + 11], u = ex * a[o + 12] + ey * a[o + 13] + ez * a[o + 14];
      const k0 = Math.sqrt(f * f + s2 * s2 + u * u), fa = f * a[o + 15], sa = s2 * a[o + 16], ua = u * a[o + 17];
      const k1 = Math.sqrt(fa * fa + sa * sa + ua * ua);
      di = k1 < 1e-6 ? a[o + 18] : k0 * (k0 - 1) / k1;
    } else di = sd(list[i], x, y, z);
    if (di < best) {
      best = di;
      nearI = i;
    }
    if (k > 0 && i > 0) {
      const g = d - di, h = k - (g < 0 ? -g : g);
      if (di < d) d = di;
      if (h > 0) d -= h * h * 0.25 / k;
    } else if (di < d) d = di;
  }
  return d;
}
function draw(px2, prims, id2, outline, sm5, mask, side = 0) {
  const sc = prims.map((p) => {
    const q = project(p.c);
    return { p, x: q[0], y: q[1], r: (p.br + p.k * 0.6) * q[3] * 1.04 + 1.5, n: len(sub(p.c, CAM)) };
  });
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const s2 of sc) {
    x0 = Math.min(x0, s2.x - s2.r);
    x1 = Math.max(x1, s2.x + s2.r);
    y0 = Math.min(y0, s2.y - s2.r);
    y1 = Math.max(y1, s2.y + s2.r);
  }
  x0 = Math.max(0, Math.floor(x0 / TS) * TS);
  y0 = Math.max(0, Math.floor(y0 / TS) * TS);
  x1 = Math.min(W, x1);
  y1 = Math.min(H, y1);
  const r = [0, 0, 0];
  for (let ty = y0; ty < y1; ty += TS)
    for (let tx = x0; tx < x1; tx += TS) {
      if (BAND.n > 1 && ty / TS % BAND.n !== BAND.k) break;
      if (mask) {
        let any = false;
        for (let y = ty; y < Math.min(H, ty + TS) && !any; y++) for (let x = tx; x < Math.min(W, tx + TS); x++) if (mask[y * W + x] === side) {
          any = true;
          break;
        }
        if (!any) continue;
      }
      list = [];
      const mx = tx + TS / 2, my = ty + TS / 2;
      let nr = 1e9, fr2 = 0;
      for (const s2 of sc) if (hyp(s2.x - mx, s2.y - my) < s2.r + TS * 0.72 && list.length < 399) {
        pack(s2.p, list.length * ST);
        list.push(s2.p);
        nr = Math.min(nr, s2.n - s2.p.br - s2.p.k);
        fr2 = Math.max(fr2, s2.n + s2.p.br + s2.p.k);
      }
      if (!list.length) continue;
      nr *= 0.99;
      const cr = ray(mx, my);
      let near2 = false;
      for (let n = 0; n < 40 && nr < fr2; n++) {
        const d = map(CAM[0] + cr[0] * nr, CAM[1] + cr[1] * nr, CAM[2] + cr[2] * nr), w = nr * (TS * 0.74 / ZM);
        if (d < w + 0.3) {
          near2 = true;
          break;
        }
        nr += d - w;
      }
      if (!near2) continue;
      for (let y = ty; y < Math.min(H, ty + TS); y++) {
        for (let x = tx; x < Math.min(W, tx + TS); x++) {
          const i = y * W + x;
          if (mask && mask[i] !== side) continue;
          r[0] = RAY[i * 3];
          r[1] = RAY[i * 3 + 1];
          r[2] = RAY[i * 3 + 2];
          let t = nr;
          const end = fr2;
          let hit = false;
          for (let n2 = 0; n2 < 34 && t < end; n2++) {
            const d = map(CAM[0] + r[0] * t, CAM[1] + r[1] * t, CAM[2] + r[2] * t);
            if (d < 0.25) {
              hit = true;
              break;
            }
            t += d * 0.96 + 0.05;
          }
          if (!hit || t >= px2.z[i]) continue;
          const p = [CAM[0] + r[0] * t, CAM[1] + r[1] * t, CAM[2] + r[2] * t];
          map(p[0], p[1], p[2]);
          const m = list[nearI];
          const e = 0.8;
          const a = map(p[0] + e, p[1] - e, p[2] - e), b = map(p[0] - e, p[1] - e, p[2] + e);
          const c = map(p[0] - e, p[1] + e, p[2] - e), g = map(p[0] + e, p[1] + e, p[2] + e);
          const n = norm([a - b - c + g, -a - b + c + g, -a + b - c + g]);
          px2.z[i] = t;
          px2.obj[i] = id2;
          let ramp = m.mat;
          let flat = null;
          if (m.dec) {
            const q = m.m ? inv(m.m, sub(p, m.c)) : p;
            const res = m.dec(q, n, p);
            if (res) {
              if (typeof res[0] === "number") flat = res;
              else ramp = res;
            }
          }
          let col;
          if (flat) col = flat;
          else {
            let l = dot(n, L);
            if (m.flat) l = -dot(n, r) * 1.3 - 0.2;
            else if (l > 0) {
              const o2 = add(p, n, 2.4);
              if (sm5 && sm5.hit(o2[0], o2[1], o2[2], 2.6)) l = Math.min(l, 0.05);
            }
            let k = l > S3 ? 3 : l > S2 ? 2 : l > S1 ? 1 : 0;
            if (k === 0 && n[2] < -0.55 && p[2] < 40) k = 1;
            col = ramp[k];
            if (ramp[4] && l > 0.2) {
              const hv = norm([L[0] - r[0], L[1] - r[1], L[2] - r[2]]);
              if (dot(hv, n) > 0.972) col = ramp[4];
            }
          }
          px2.set(x, y, col);
          const o = (y * W + x) * 3;
          px2.ol[o] = outline[0];
          px2.ol[o + 1] = outline[1];
          px2.ol[o + 2] = outline[2];
        }
      }
    }
}
function outlines(px2, thr = LOOK.edge) {
  const src = px2.z;
  const put = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const me = px2.obj[i], near2 = src[i] - (me ? thr : 0), other = src[i] - (me ? 0.8 : 0);
      let best = -1, bz = 1e9;
      if (x > 0 && px2.obj[i - 1] && src[i - 1] < bz && src[i - 1] < (px2.obj[i - 1] === me ? near2 : other)) {
        best = i - 1;
        bz = src[best];
      }
      if (x < W - 1 && px2.obj[i + 1] && src[i + 1] < bz && src[i + 1] < (px2.obj[i + 1] === me ? near2 : other)) {
        best = i + 1;
        bz = src[best];
      }
      if (y > 0 && px2.obj[i - W] && src[i - W] < bz && src[i - W] < (px2.obj[i - W] === me ? near2 : other)) {
        best = i - W;
        bz = src[best];
      }
      if (y < H - 1 && px2.obj[i + W] && src[i + W] < bz && src[i + W] < (px2.obj[i + W] === me ? near2 : other)) {
        best = i + W;
        bz = src[best];
      }
      if (best >= 0) put.push(i, best);
    }
  for (let k = 0; k < put.length; k += 2) {
    const o = put[k + 1] * 3, d = put[k] * 4;
    px2.data[d] = px2.ol[o];
    px2.data[d + 1] = px2.ol[o + 1];
    px2.data[d + 2] = px2.ol[o + 2];
  }
}
function shadows(px2, sm5, mul2, dark2, mask, side = 0) {
  for (let i = 0; i < W * H; i++) {
    if (mask && mask[i] !== side) continue;
    const gx = GND[i * 2];
    if (gx !== gx || !sm5.hit(gx, GND[i * 2 + 1], 0.1, 0.5)) continue;
    dark2[i] = 1;
    const d = i * 4;
    px2.data[d] *= mul2[0];
    px2.data[d + 1] *= mul2[1];
    px2.data[d + 2] *= mul2[2];
  }
}

// works/ponchik/engine/light.ts
var LS = norm([L[1], -L[0], 0]);
var LU = [L[1] * LS[2] - L[2] * LS[1], L[2] * LS[0] - L[0] * LS[2], L[0] * LS[1] - L[1] * LS[0]];
var SC = 1.35;
var SN = 260;
var ShadowMap = class {
  z = new Float32Array(SN * SN).fill(1e9);
  ox = 0;
  oy = 0;
  nx = 0;
  ny = 0;
  build(prims) {
    const ps = prims.filter((p) => !p.noShadow).map((p) => ({ p, u: dot(p.c, LS), v: dot(p.c, LU), w: -dot(p.c, L), r: p.br }));
    let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
    for (const q of ps) {
      u0 = Math.min(u0, q.u - q.r);
      u1 = Math.max(u1, q.u + q.r);
      v0 = Math.min(v0, q.v - q.r);
      v1 = Math.max(v1, q.v + q.r);
    }
    if (!ps.length) {
      this.nx = 0;
      return;
    }
    this.ox = u0;
    this.oy = v0;
    this.nx = Math.min(SN, Math.ceil((u1 - u0) / SC));
    this.ny = Math.min(SN, Math.ceil((v1 - v0) / SC));
    const T2 = 8, half = T2 * SC * 0.72;
    for (let ty = 0; ty < this.ny; ty += T2)
      for (let tx = 0; tx < this.nx; tx += T2) {
        const cu = u0 + (tx + T2 / 2) * SC, cv = v0 + (ty + T2 / 2) * SC;
        const ls = ps.filter((q) => hyp(q.u - cu, q.v - cv) < q.r + half).sort((a, b) => a.w - a.r - (b.w - b.r));
        for (let y = ty; y < Math.min(this.ny, ty + T2); y++)
          for (let x = tx; x < Math.min(this.nx, tx + T2); x++) {
            const uu = u0 + (x + 0.5) * SC, vv = v0 + (y + 0.5) * SC;
            let best = 1e9;
            for (const q of ls) {
              if (q.w - q.r > best) break;
              const du = q.u - uu, dv = q.v - vv, d2 = du * du + dv * dv;
              if (d2 > q.r * q.r) continue;
              const h = Math.sqrt(q.r * q.r - d2);
              let t = q.w - h;
              const end = Math.min(best, q.w + h);
              for (let i = 0; i < 9 && t < end; i++) {
                const d = sd(q.p, LS[0] * uu + LU[0] * vv - L[0] * t, LS[1] * uu + LU[1] * vv - L[1] * t, LS[2] * uu + LU[2] * vv - L[2] * t);
                if (d < 0.4) {
                  best = t;
                  break;
                }
                t += Math.max(d, 1);
              }
            }
            this.z[y * SN + x] = best;
          }
      }
  }
  hit(x, y, z, bias) {
    const a = Math.floor((x * LS[0] + y * LS[1] + z * LS[2] - this.ox) / SC), b = Math.floor((x * LU[0] + y * LU[1] + z * LU[2] - this.oy) / SC);
    if (a < 0 || b < 0 || a >= this.nx || b >= this.ny) return false;
    return this.z[b * SN + a] < -(x * L[0] + y * L[1] + z * L[2]) - bias;
  }
};

// works/ponchik/engine/frame.ts
var sm = new ShadowMap();
var dark = new Uint8Array(W * H);
function compose(S4, px2, mode = "full", parts = []) {
  px2.z.fill(1e9);
  px2.obj.fill(0);
  dark.fill(0);
  const bs = S4.bodies();
  if (mode !== "draw") S4.back(px2);
  sm.build(bs.flatMap((b) => b.prims));
  if (mode !== "draw") shadows(px2, sm, S4.shade, dark);
  if (mode !== "merge") bs.forEach((b, i) => b.prims.length && draw(px2, b.prims, 1 + i % 255, b.ink, sm));
  if (mode === "draw") return;
  if (mode === "merge") merge(px2, parts);
  outlines(px2);
  S4.front?.(px2, dark);
}
var tmp = new Uint32Array(W * H);
function merge(px2, parts) {
  const to = new Uint32Array(px2.data.buffer);
  parts.forEach((p, k) => {
    const from = new Uint32Array(p.data.buffer, p.data.byteOffset);
    for (let y = 0; y < H; y++) {
      if ((y >> 2) % parts.length !== k) continue;
      for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) {
        to[i] = from[i];
        px2.z[i] = p.z[i];
        px2.obj[i] = p.obj[i];
        for (let c = i * 3; c < i * 3 + 3; c++) px2.ol[c] = p.ol[c];
      }
    }
  });
}

// works/ponchik/engine/rig.ts
var F3 = class _F3 {
  constructor(o, f, s2, u) {
    this.o = o;
    this.f = f;
    this.s = s2;
    this.u = u;
  }
  static yaw(a, o = [0, 0, 0]) {
    const c = Math.cos(a), s2 = Math.sin(a);
    return new _F3(o, [c, s2, 0], [-s2, c, 0], [0, 0, 1]);
  }
  p(f, s2, u) {
    const o = this.o, F4 = this.f, S4 = this.s, U2 = this.u;
    return [o[0] + F4[0] * f + S4[0] * s2 + U2[0] * u, o[1] + F4[1] * f + S4[1] * s2 + U2[1] * u, o[2] + F4[2] * f + S4[2] * s2 + U2[2] * u];
  }
  v(f, s2, u) {
    const F4 = this.f, S4 = this.s, U2 = this.u;
    return [F4[0] * f + S4[0] * s2 + U2[0] * u, F4[1] * f + S4[1] * s2 + U2[1] * u, F4[2] * f + S4[2] * s2 + U2[2] * u];
  }
  at(f, s2, u) {
    return new _F3(this.p(f, s2, u), this.f, this.s, this.u);
  }
  /** Нос вниз. */
  pitch(a) {
    const c = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, lin(this.f, c, this.u, -i), this.s, lin(this.u, c, this.f, i));
  }
  /** Верх уходит вправо. */
  roll(a) {
    const c = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, this.f, lin(this.s, c, this.u, -i), lin(this.u, c, this.s, i));
  }
  /** Поворот вокруг своей вертикали. */
  turn(a) {
    const c = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, lin(this.f, c, this.s, i), lin(this.s, c, this.f, -i), this.u);
  }
  scale(k) {
    return new _F3(this.o, lin(this.f, k), lin(this.s, k), lin(this.u, k));
  }
};
var lin = (a, k, b, m = 0) => b ? [a[0] * k + b[0] * m, a[1] * k + b[1] * m, a[2] * k + b[2] * m] : [a[0] * k, a[1] * k, a[2] * k];
var Rig = class {
  prims = [];
  /** Невидимые капсулы «плоти» для проверки: шкура — сетка, внутри неё пусто. */
  hulls = [];
  /** Только суставы, без рисования: для точек эффектов. */
  dry = false;
  /** Только то, что нужно проверке: шары, капсулы и «плоть», без граней и штрихов. */
  thin = false;
  tag;
  /** Ниже этой высоты ничего не рисуем (тело уходит в шляпу, в лужу). */
  clipZ;
  /** Точки мира, которых не видно (часть тела уже за дверью-порталом). */
  gone;
  /** Куда смотрит герой: от этого направления отсчитывается узор на капсулах. */
  face = [0, 1, 0];
  eye = null;
  get size() {
    return this.prims.length;
  }
  markEye(_a, _s, _o) {
  }
  hull(t, a, b, r0, r1 = r0) {
    if (!this.dry) this.hulls.push({ t, a, b, r0, r1 });
    return this;
  }
  ell(F4, c, r, m, cut) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: F4.p(c[0], c[1], c[2]), a: [lin(F4.f, r[0]), lin(F4.s, r[1]), lin(F4.u, r[2])], m, cut });
    return this;
  }
  ball(c, r, m) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c, a: [[r, 0, 0], [0, r, 0], [0, 0, r]], m });
    return this;
  }
  cap(a, b, r0, r1, m, ref) {
    if (!this.dry) this.prims.push({ k: 1, t: this.tag, a, b, r0, r1, m, ref: ref ?? this.face });
    return this;
  }
  /** Грань. nn — нормали углов: тогда соседние грани светятся плавно, как ткань. two — изнанка. */
  poly(pts, m, bias = 0, nn2, two, uv, g) {
    if (pts.length >= 3 && !this.dry && !this.thin) this.prims.push({ k: 2, t: this.tag, pts, m, bias, nn: nn2, two, uv, g });
    return this;
  }
  /** Номер цельной поверхности: между её гранями линий нет. */
  skin = 0;
  spike(b, d, l, w, m, n = 4, tw = 0) {
    const D2 = norm(d), ref = Math.abs(D2[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(D2, ref)), e2 = cross(D2, e1), tip = add(b, D2, l), ring2 = [];
    for (let i = 0; i < n; i++) {
      const a = tw + i / n * Math.PI * 2;
      ring2.push(add(add(b, e1, Math.cos(a) * w), e2, Math.sin(a) * w));
    }
    for (let i = 0; i < n; i++) this.poly([ring2[i], ring2[(i + 1) % n], tip], m);
    return this;
  }
  dot(p, c, glow = 0, s2 = 1, bias = 0.6) {
    if (!this.dry && !this.thin) this.prims.push({ k: 3, t: this.tag, p, c, glow, s: s2, bias });
    return this;
  }
  line(a, b, c, glow = 0, bias = 0.3, w = 1) {
    if (!this.dry && !this.thin) this.prims.push({ k: 4, t: this.tag, a, b, c, glow, bias, w });
    return this;
  }
  explode(k, c, seed2, spd = 10, grav = 26, from = 0, shrink = 0.5) {
    if (k <= 0) return this;
    const rnd = (i, s2) => {
      const v = Math.sin(i * 127.1 + s2 * 311.7 + seed2 * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = from; i < this.prims.length; i++) {
      const q = this.prims[i], mid2 = q.k === 0 ? q.c : q.k === 1 || q.k === 4 ? mixV(q.a, q.b, 0.5) : q.k === 3 ? q.p : lin(q.pts.reduce((s2, p) => add(s2, p), [0, 0, 0]), 1 / q.pts.length);
      const d = norm(add(add(mid2, c, -1), [(rnd(i, 1) - 0.5) * 6, (rnd(i, 2) - 0.5) * 6, rnd(i, 3) * 4])), v = spd * (0.6 + rnd(i, 4) * 0.8);
      let o = [d[0] * v * k, d[1] * v * k, d[2] * v * k + v * 0.6 * k - grav * k * k];
      if (mid2[2] + o[2] < 0.6) o = [o[0], o[1], 0.6 - mid2[2]];
      const sk = 1 - shrink * k, mv = (p) => add(add(mid2, add(p, mid2, -1), sk), o);
      if (q.k === 0) {
        q.c = add(q.c, o);
        q.a = [lin(q.a[0], sk), lin(q.a[1], sk), lin(q.a[2], sk)];
      } else if (q.k === 1 || q.k === 4) {
        q.a = mv(q.a);
        q.b = mv(q.b);
        if (q.k === 1) {
          q.r0 *= sk;
          q.r1 *= sk;
        }
      } else if (q.k === 2) q.pts = q.pts.map(mv);
      else q.p = add(q.p, o);
    }
    return this;
  }
};
var stamp = 0;
function mapRig(r, pt, k) {
  const o = pt([0, 0, 0]), v = (a) => add(pt(a), o, -1);
  for (const p of r.prims) {
    if (p.k === 0) {
      p.c = pt(p.c);
      p.a = [v(p.a[0]), v(p.a[1]), v(p.a[2])];
    } else if (p.k === 1) {
      p.a = pt(p.a);
      p.b = pt(p.b);
      p.r0 *= k;
      p.r1 *= k;
      p.ref = v(p.ref);
    } else if (p.k === 2) p.bias *= k;
    else if (p.k === 3) {
      p.p = pt(p.p);
      p.s *= k;
      p.bias *= k;
    } else {
      p.a = pt(p.a);
      p.b = pt(p.b);
      p.w *= k;
      p.bias *= k;
    }
  }
  for (const h of r.hulls) {
    h.a = pt(h.a);
    h.b = pt(h.b);
    h.r0 *= k;
    h.r1 *= k;
  }
  const mark = ++stamp, one = (q, n) => {
    q[0] = n[0];
    q[1] = n[1];
    q[2] = n[2];
    q[3] = mark;
  };
  for (const p of r.prims) if (p.k === 2) {
    for (const q of p.pts) if (q[3] !== mark) one(q, pt(q));
    if (p.nn) {
      for (const q of p.nn) if (q[3] !== mark) one(q, norm(v(q)));
    }
  }
  if (r.eye) r.eye = pt(r.eye);
  r.face = v(r.face);
  if (r.clipZ !== void 0) r.clipZ = pt([0, 0, r.clipZ])[2];
}
function solids(r, name) {
  const out = [], mat = [[0, 0, 0]];
  for (const p of r.prims) {
    const g = name(p.t ?? "");
    if (!g) continue;
    if (p.k === 0) {
      const l = p.a.map(len), m = { f: norm(p.a[0]), s: norm(p.a[1]), u: norm(p.a[2]) };
      if (Math.max(...l) > 0.3) out.push({ t: 0, c: p.c, br: Math.max(...l), k: 0, mat, m, r: l, g });
    } else if (p.k === 1) out.push({ t: 1, c: mixV(p.a, p.b, 0.5), br: len(add(p.b, p.a, -1)) / 2 + Math.max(p.r0, p.r1), k: 0, mat, r: p.a, b: p.b, ra: p.r0, rb: p.r1, g });
  }
  for (const h of r.hulls) {
    const g = name(h.t);
    if (g) out.push({ t: 1, c: mixV(h.a, h.b, 0.5), br: len(add(h.b, h.a, -1)) / 2 + Math.max(h.r0, h.r1), k: 0, mat, r: h.a, b: h.b, ra: h.r0, rb: h.r1, g });
  }
  return out;
}
var mid = ((H >> 1) * W + (W >> 1)) * 3;
var FW = (() => {
  const a = project([CAM[0], CAM[1] - 100, CAM[2]]), n = [RAY[mid], RAY[mid + 1], RAY[mid + 2]];
  return n;
})();
var RT = [1, 0, 0];
var camF = (() => {
  let b = FW, best = -1;
  for (let i = 0; i < W * H; i += 7) {
    const r = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], q = project(add(CAM, r, 100));
    if (q[2] > best) {
      best = q[2];
      b = r;
    }
  }
  b = norm([0, b[1], b[2]]);
  return b;
})();
var UP = cross(RT, camF).map((x) => x);
var HALF = norm([L[0] - camF[0], L[1] - camF[1], L[2] - camF[2]]);
var LS2 = norm([L[1], -L[0], 0]);
var LU2 = cross(L, LS2);
var SN2 = 420;
var Shade = class {
  z = new Float32Array(SN2 * SN2);
  ox = 0;
  oy = 0;
  sc = 1;
  any = false;
  build(rigs) {
    this.z.fill(-1e9);
    let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9;
    const ps = [];
    for (const r of rigs) for (const p of r.prims) {
      if (p.k > 2 || p.k < 3 && (p.m.glow ?? 0) > 0.7) continue;
      ps.push(p);
      for (const q of p.k === 0 ? [p.c] : p.k === 1 ? [p.a, p.b] : p.pts) {
        const u = dot(q, LS2), v = dot(q, LU2), R = p.k === 0 ? Math.max(len(p.a[0]), len(p.a[1]), len(p.a[2])) : p.k === 1 ? Math.max(p.r0, p.r1) : 0;
        u0 = Math.min(u0, u - R);
        u1 = Math.max(u1, u + R);
        v0 = Math.min(v0, v - R);
        v1 = Math.max(v1, v + R);
      }
    }
    this.any = ps.length > 0;
    if (!this.any) return;
    const s2 = this.sc = Math.max(0.7, Math.max(u1 - u0, v1 - v0) / (SN2 - 4));
    this.ox = u0 - s2;
    this.oy = v0 - s2;
    const z = this.z;
    for (const p of ps) {
      if (p.k === 0) {
        const A = p.a, iv = A.map((a) => 1 / (dot(a, a) || 1e-9)), gu = A.map((a, i) => dot(a, LS2) * iv[i]), gv = A.map((a, i) => dot(a, LU2) * iv[i]), gw = A.map((a, i) => dot(a, L) * iv[i]), cu = dot(p.c, LS2), cv = dot(p.c, LU2), cw = dot(p.c, L);
        const eu = Math.hypot(dot(A[0], LS2), dot(A[1], LS2), dot(A[2], LS2)), ev = Math.hypot(dot(A[0], LU2), dot(A[1], LU2), dot(A[2], LU2)), a2 = gw[0] ** 2 + gw[1] ** 2 + gw[2] ** 2;
        if (a2 < 1e-12) continue;
        for (let y = Math.max(0, Math.floor((cv - ev - this.oy) / s2)); y <= Math.min(SN2 - 1, (cv + ev - this.oy) / s2); y++) for (let x = Math.max(0, Math.floor((cu - eu - this.ox) / s2)); x <= Math.min(SN2 - 1, (cu + eu - this.ox) / s2); x++) {
          const du = this.ox + (x + 0.5) * s2 - cu, dv = this.oy + (y + 0.5) * s2 - cv;
          let b = 0, c = -1;
          for (let i = 0; i < 3; i++) {
            const q = gu[i] * du + gv[i] * dv;
            b += q * gw[i];
            c += q * q;
          }
          const D2 = b * b - a2 * c;
          if (D2 < 0) continue;
          const w = cw + (-b + Math.sqrt(D2)) / a2, k = y * SN2 + x;
          if (w > z[k]) z[k] = w;
        }
      } else if (p.k === 1) {
        const au = dot(p.a, LS2), av = dot(p.a, LU2), aw = dot(p.a, L), bu = dot(p.b, LS2) - au, bv = dot(p.b, LU2) - av, bw = dot(p.b, L) - aw, L2 = bu * bu + bv * bv, R = Math.max(p.r0, p.r1);
        for (let y = Math.max(0, Math.floor((Math.min(av, av + bv) - R - this.oy) / s2)); y <= Math.min(SN2 - 1, (Math.max(av, av + bv) + R - this.oy) / s2); y++) for (let x = Math.max(0, Math.floor((Math.min(au, au + bu) - R - this.ox) / s2)); x <= Math.min(SN2 - 1, (Math.max(au, au + bu) + R - this.ox) / s2); x++) {
          const du = this.ox + (x + 0.5) * s2 - au, dv = this.oy + (y + 0.5) * s2 - av;
          let t = L2 > 1e-6 ? (du * bu + dv * bv) / L2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = p.r0 + (p.r1 - p.r0) * t, d = (du - bu * t) ** 2 + (dv - bv * t) ** 2;
          if (d > r * r) continue;
          const w = aw + bw * t + Math.sqrt(r * r - d), k = y * SN2 + x;
          if (w > z[k]) z[k] = w;
        }
      } else if (p.k === 2) {
        if (p.nn && p.g && !p.two && p.nn[0][0] * L[0] + p.nn[0][1] * L[1] + p.nn[0][2] * L[2] < -0.3) continue;
        const q = p.pts.map((v) => [dot(v, LS2), dot(v, LU2), dot(v, L)]);
        for (let i = 1; i + 1 < q.length; i++) tri(q[0], q[i], q[i + 1], this.ox, this.oy, s2, SN2, SN2, (x, y, w) => {
          const k = y * SN2 + x;
          if (w > z[k]) z[k] = w;
        });
      }
    }
  }
  /** Насколько точка ушла в тень (0 — на свету). */
  hit(x, y, z, bias) {
    if (!this.any) return false;
    const a = Math.floor((x * LS2[0] + y * LS2[1] + z * LS2[2] - this.ox) / this.sc), b = Math.floor((x * LU2[0] + y * LU2[1] + z * LU2[2] - this.oy) / this.sc);
    if (a < 0 || b < 0 || a >= SN2 || b >= SN2) return false;
    return this.z[b * SN2 + a] > x * L[0] + y * L[1] + z * L[2] + bias;
  }
};
function tri(a, b, c, ox, oy, s2, w, h, f) {
  const ax = (a[0] - ox) / s2, ay = (a[1] - oy) / s2, bx = (b[0] - ox) / s2, by = (b[1] - oy) / s2, cx = (c[0] - ox) / s2, cy = (c[1] - oy) / s2, D2 = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (Math.abs(D2) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px2 = x + 0.5 - ax, py = y + 0.5 - ay, u = (px2 * (cy - ay) - (cx - ax) * py) / D2, v = ((bx - ax) * py - px2 * (by - ay)) / D2;
    if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    f(x, y, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, u, v);
  }
}
var CUT4 = [-0.08, 0.32, 0.74];
var CUT5 = [-0.16, 0.14, 0.46, 0.8];
var CUT6 = [-0.24, 0, 0.27, 0.54, 0.84];
var tone = (T2, l) => {
  const C = T2.length === 4 ? CUT4 : T2.length === 5 ? CUT5 : CUT6;
  let k = 0;
  while (k < C.length && l > C[k]) k++;
  return T2[k];
};
var fr = (x) => x - Math.floor(x);
var hs = (a, b) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
function lock(al, ac, sd2) {
  const row = Math.floor(al), x = ac + (row & 1) * 0.5, col = Math.floor(x), fy = al - row, fx = x - col - 0.5, h = hs(row + sd2 * 7.3, col * 3.1);
  const tip = 0.78 - Math.abs(fx) * 1.25 + (h - 0.5) * 0.3;
  const d = fy - tip;
  if (d > 0) return h > 0.45 ? -0.62 : -0.16;
  if (d > -0.2 && h > 0.3) return 0.3;
  return (fx < 0 ? 0.12 : -0.08) + (h - 0.5) * 0.18;
}
var N = W * H;
var zb = new Float32Array(N);
var id = new Int16Array(N);
var skinM = [];
var gl = new Uint8Array(N);
var ow = new Uint8Array(N);
function paintRig(px2, r, obj, ink, sh2, tint) {
  zb.fill(1e9);
  id.fill(-1);
  gl.fill(0);
  const D2 = px2.data, col = px2.ol, mats = [], clip = r.clipZ, gone = r.gone;
  let X0 = W, Y0 = H, X1 = -1, Y1 = -1;
  const n0 = BAND.n, mine = (y) => n0 < 2 || (y >> 2) % n0 === BAND.k, row = (y) => n0 < 2 || mine(y) || mine(y - 1) || mine(y + 1);
  const shade = (m, n, q, p, fu, fv, sd2, back) => {
    const g = m.glow ?? 0;
    let l = dot(n, L) + (m.bias ?? 0) + back;
    if (g < 0.5 && l > -0.1 && sh2?.hit(p[0] + n[0] * 0.7, p[1] + n[1] * 0.7, p[2] + n[2] * 0.7, 1.6)) l = Math.min(l * 0.55 + 0.02, 0.36);
    if (m.pat) {
      const c = m.pat(q, l, n);
      if (c) return c;
    }
    const T2 = m.alt?.(q, p) ?? m.T;
    if (m.flat !== void 0) return T2[m.flat];
    if (m.fur) l += lock(fu / m.fur, fv / (m.fur * 0.72), sd2) * 0.46;
    else if (m.grain) l += (hs(Math.floor(fu / m.grain), Math.floor(fv / m.grain) + sd2) - 0.5) * 0.34;
    if (m.spec && l > 0.5 && dot(n, HALF) > 0.965) return [255, 255, 255];
    if (m.rim) {
      const e = -dot(n, camF);
      if (e < 0.4 && n[0] * -0.5 + n[1] * -0.45 + n[2] * 0.74 > 0.52) return m.rim;
    }
    return tone(T2, l);
  };
  const put = (i, t, k, c, g, p) => {
    if (tint) c = tint(c, p, g);
    zb[i] = t;
    id[i] = k;
    const o = i * 3;
    col[o] = c[0];
    col[o + 1] = c[1];
    col[o + 2] = c[2];
    gl[i] = g * 255;
  };
  const P2 = [0, 0, 0];
  r.prims.forEach((q, k) => {
    if (q.k === 2 && q.g) skinM[q.g] = q.m;
    if (q.k === 0) {
      mats.push(q.m);
      const [A, B, C] = q.a, c = project(q.c), K4 = c[3] * 1.06;
      if (c[2] < 8) return;
      const ex = Math.hypot(A[0], B[0], C[0]) * K4 + 1, ey = Math.hypot(dot(A, UP), dot(B, UP), dot(C, UP)) * K4 + 1, x0 = Math.max(0, Math.floor(c[0] - ex)), x1 = Math.min(W - 1, Math.ceil(c[0] + ex)), y0 = Math.max(0, Math.floor(c[1] - ey)), y1 = Math.min(H - 1, Math.ceil(c[1] + ey));
      if (x0 > x1 || y0 > y1) return;
      const ia = 1 / (dot(A, A) || 1e-9), ib = 1 / (dot(B, B) || 1e-9), ic = 1 / (dot(C, C) || 1e-9), o = add(CAM, q.c, -1), oa = dot(o, A) * ia, ob = dot(o, B) * ib, oc = dot(o, C) * ic, cc = oa * oa + ob * ob + oc * oc - 1, la = 1 / Math.sqrt(ia), lb = 1 / Math.sqrt(ib), lc = 1 / Math.sqrt(ic), g = q.m.glow ?? 0;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], da = (r0 * A[0] + r1 * A[1] + r2 * A[2]) * ia, db = (r0 * B[0] + r1 * B[1] + r2 * B[2]) * ib, dc = (r0 * C[0] + r1 * C[1] + r2 * C[2]) * ic;
        const a = da * da + db * db + dc * dc, b = oa * da + ob * db + oc * dc, D22 = b * b - a * cc;
        if (D22 < 0) continue;
        const s2 = Math.sqrt(D22);
        let t = (-b - s2) / a;
        if (t >= zb[i]) continue;
        let Q2 = [oa + da * t, ob + db * t, oc + dc * t], bk = 0;
        if (q.cut && q.cut(Q2)) {
          t = (-b + s2) / a;
          Q2 = [oa + da * t, ob + db * t, oc + dc * t];
          if (q.cut(Q2) || t >= zb[i]) continue;
          bk = -0.35;
        }
        P2[0] = CAM[0] + r0 * t;
        P2[1] = CAM[1] + r1 * t;
        P2[2] = CAM[2] + r2 * t;
        if (clip !== void 0 && P2[2] < clip || gone && gone(P2)) continue;
        let n = norm([Q2[0] * A[0] * ia + Q2[1] * B[0] * ib + Q2[2] * C[0] * ic, Q2[0] * A[1] * ia + Q2[1] * B[1] * ib + Q2[2] * C[1] * ic, Q2[0] * A[2] * ia + Q2[1] * B[2] * ib + Q2[2] * C[2] * ic]);
        if (bk) n = [-n[0], -n[1], -n[2]];
        const an = q.m.fur || q.m.grain ? Math.atan2(Q2[1], Q2[0]) : 0;
        put(i, t, k, shade(q.m, n, Q2, P2, -Math.asin(Q2[2] < -1 ? -1 : Q2[2] > 1 ? 1 : Q2[2]) * lc, an * (la + lb) * 0.5 * Math.sqrt(Math.max(0.08, 1 - Q2[2] * Q2[2])), k % 97, bk), g, P2);
      }
      X0 = Math.min(X0, x0);
      X1 = Math.max(X1, x1);
      Y0 = Math.min(Y0, y0);
      Y1 = Math.max(Y1, y1);
    } else if (q.k === 1) {
      mats.push(q.m);
      const a = project(q.a), b = project(q.b);
      if (a[2] < 8 || b[2] < 8) return;
      const ra = q.r0 * a[3], rb = q.r1 * b[3], R = Math.max(ra, rb) + 1, x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + R)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + R));
      if (x0 > x1 || y0 > y1) return;
      const bx = b[0] - a[0], by = b[1] - a[1], L2 = bx * bx + by * by, g = q.m.glow ?? 0, d = add(q.b, q.a, -1), ln = len(d), u = norm(d), f = norm(add(q.ref, u, -dot(q.ref, u))), s2 = cross(u, f), need = q.m.pat || q.m.fur || q.m.grain, rm = (q.r0 + q.r1) / 2;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5 - a[0], cy = y + 0.5 - a[1];
        let t = L2 > 1e-6 ? (cx * bx + cy * by) / L2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const rr = ra + (rb - ra) * t;
        if (rr <= 0.12) continue;
        const ox = cx - bx * t, oy = cy - by * t, d2 = ox * ox + oy * oy;
        if (d2 > rr * rr && !(rr < 0.62 && d2 < 0.3)) continue;
        const nx = ox / rr, ny = oy / rr, nz2 = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), R3 = q.r0 + (q.r1 - q.r0) * t, dep = a[2] + (b[2] - a[2]) * t - nz2 * R3, i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], T2 = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]);
        if (T2 >= zb[i]) continue;
        P2[0] = CAM[0] + r0 * T2;
        P2[1] = CAM[1] + r1 * T2;
        P2[2] = CAM[2] + r2 * T2;
        if (clip !== void 0 && P2[2] < clip || gone && gone(P2)) continue;
        const n = norm([nx - camF[0] * nz2 - UP[0] * ny, -camF[1] * nz2 - UP[1] * ny, -camF[2] * nz2 - UP[2] * ny]);
        let Q2 = [t, 0, 0], ang = 0;
        if (need) {
          Q2 = [t, dot(n, s2), dot(n, f)];
          ang = Math.atan2(Q2[1], Q2[2]);
        }
        put(i, T2, k, shade(q.m, n, Q2, P2, t * ln, ang * rm, k % 97, 0), g, P2);
      }
      X0 = Math.min(X0, x0);
      X1 = Math.max(X1, x1);
      Y0 = Math.min(Y0, y0);
      Y1 = Math.max(Y1, y1);
    } else if (q.k === 2) {
      mats.push(q.m);
      const p = q.pts;
      let n = [0, 0, 0];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        n[0] += (a[1] - b[1]) * (a[2] + b[2]);
        n[1] += (a[2] - b[2]) * (a[0] + b[0]);
        n[2] += (a[0] - b[0]) * (a[1] + b[1]);
      }
      n = norm(n);
      if (q.nn && dot(n, add(q.nn[0], q.nn[1])) < 0) n = [-n[0], -n[1], -n[2]];
      const face = dot(n, add(p[0], CAM, -1)) < 0;
      if (!face && q.g && q.nn && !q.two) return;
      const m = !face && q.two ? q.two : q.m, sg = face ? 1 : -1, bk = !face && !q.nn && !q.two ? -0.1 : 0, g = m.glow ?? 0, s2 = p.map((v) => project(v));
      if (s2.some((v) => v[2] < 8)) return;
      for (let j = 1; j + 1 < p.length; j++) {
        const T2 = [s2[0], s2[j], s2[j + 1]], wp = [p[0], p[j], p[j + 1]], wn = q.nn ? [q.nn[0], q.nn[j], q.nn[j + 1]] : null;
        tri([T2[0][0], T2[0][1], 1 / T2[0][2]], [T2[1][0], T2[1][1], 1 / T2[1][2]], [T2[2][0], T2[2][1], 1 / T2[2][2]], 0, 0, 1, W, H, (x, y, iz, uu, vv) => {
          if (n0 > 1 && !row(y)) return;
          const i = y * W + x, dep = 1 / iz, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], t = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]) - q.bias;
          if (t >= zb[i]) return;
          P2[0] = CAM[0] + r0 * t;
          P2[1] = CAM[1] + r1 * t;
          P2[2] = CAM[2] + r2 * t;
          if (clip !== void 0 && P2[2] < clip || gone && gone(P2)) return;
          let nn2 = sg > 0 ? n : [-n[0], -n[1], -n[2]];
          if (wn) {
            const a = 1 - uu - vv;
            nn2 = norm([(wn[0][0] * a + wn[1][0] * uu + wn[2][0] * vv) * sg, (wn[0][1] * a + wn[1][1] * uu + wn[2][1] * vv) * sg, (wn[0][2] * a + wn[1][2] * uu + wn[2][2] * vv) * sg]);
          }
          const w0 = 1 - uu - vv, uv = q.uv, fu = uv ? uv[0][0] * w0 + uv[j][0] * uu + uv[j + 1][0] * vv : P2[2], fv = uv ? uv[0][1] * w0 + uv[j][1] * uu + uv[j + 1][1] * vv : P2[0];
          put(i, t, q.g ? 2e4 + q.g : k, shade(m, nn2, uv ? [fu, fv, 0] : [P2[0], P2[1], P2[2]], P2, fu, fv, 1, bk), g, P2);
          if (x < X0) X0 = x;
          if (x > X1) X1 = x;
          if (y < Y0) Y0 = y;
          if (y > Y1) Y1 = y;
        });
      }
    } else {
      mats.push(null);
      const a = project(q.k === 3 ? q.p : q.a), b = q.k === 4 ? project(q.b) : a;
      if (a[2] < 8 || b[2] < 8) return;
      const w = q.k === 3 ? Math.max(0.5, q.s * a[3] / 2) : Math.max(0.5, q.w * a[3] / 2), n = q.k === 3 ? 0 : Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))), wi = Math.ceil(w - 0.5);
      for (let j = 0; j <= n; j++) {
        const t = n ? j / n : 0, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, dep = a[2] + (b[2] - a[2]) * t - q.bias;
        for (let v = -wi; v <= wi; v++) for (let u = -wi; u <= wi; u++) {
          const x = Math.floor(X + u), y = Math.floor(Y + v);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          if (w <= 0.75 ? u || v : (x + 0.5 - X) ** 2 + (y + 0.5 - Y) ** 2 > w * w) continue;
          const i = y * W + x, T2 = dep / (RAY[i * 3] * camF[0] + RAY[i * 3 + 1] * camF[1] + RAY[i * 3 + 2] * camF[2]);
          if (T2 >= zb[i]) continue;
          P2[0] = CAM[0] + RAY[i * 3] * T2;
          P2[1] = CAM[1] + RAY[i * 3 + 1] * T2;
          P2[2] = CAM[2] + RAY[i * 3 + 2] * T2;
          if (clip !== void 0 && P2[2] < clip || gone && gone(P2)) continue;
          put(i, T2, k, q.c, q.glow, P2);
          if (x < X0) X0 = x;
          if (x > X1) X1 = x;
          if (y < Y0) Y0 = y;
          if (y > Y1) Y1 = y;
        }
      }
    }
  });
  if (X1 < X0) return;
  X0 = Math.max(0, X0 - 1);
  Y0 = Math.max(0, Y0 - 1);
  X1 = Math.min(W - 1, X1 + 1);
  Y1 = Math.min(H - 1, Y1 + 1);
  const matOf = (k) => k >= 2e4 ? skinM[k - 2e4] : mats[k];
  const thr = ink.inner ?? 2.2, O = ink.out;
  ow.fill(0);
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, me = id[i];
    let near2 = 1e9, nk = -1, op = -1;
    if (x > 0 && zb[i - 1] < near2) {
      near2 = zb[i - 1];
      nk = id[i - 1];
      op = x < W - 1 ? i + 1 : -1;
    }
    if (x < W - 1 && zb[i + 1] < near2) {
      near2 = zb[i + 1];
      nk = id[i + 1];
      op = x > 0 ? i - 1 : -1;
    }
    if (y > 0 && zb[i - W] < near2) {
      near2 = zb[i - W];
      nk = id[i - W];
      op = y < H - 1 ? i + W : -1;
    }
    if (y < H - 1 && zb[i + W] < near2) {
      near2 = zb[i + W];
      nk = id[i + W];
      op = y > 0 ? i - W : -1;
    }
    if (me < 0) {
      if (nk >= 0 && gl[i] === 0) {
        const m2 = matOf(nk);
        if (!m2?.soft && !(m2 === null || (m2.glow ?? 0) > 0.75) && near2 < px2.z[i]) ow[i] = 1;
      }
      continue;
    }
    if (ink.lines === 0) continue;
    if (nk < 0 || nk === me && zb[i] - near2 < thr) continue;
    if (nk === me && op >= 0 && id[op] === me && Math.abs(zb[op] - 2 * zb[i] + near2) < Math.max(0.6, (zb[i] - near2) * 0.35)) continue;
    const m = matOf(me), a = matOf(nk);
    if (!m || !a || m.soft || a.soft || (m.glow ?? 0) > 0.6 || (a.glow ?? 0) > 0.6) continue;
    const dz = zb[i] - near2;
    if (dz >= thr) ow[i] = 2;
    else if (a.low !== void 0 && dz >= a.low) ow[i] = 3;
  }
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X0; x <= X1; x++) {
    const i = y * W + x, o = i * 3, d = i * 4;
    if (ow[i] === 1) {
      D2[d] = O[0];
      D2[d + 1] = O[1];
      D2[d + 2] = O[2];
      D2[d + 3] = 255;
      px2.obj[i] = obj;
      col[o] = 0;
      continue;
    }
    if (id[i] < 0 || zb[i] >= px2.z[i]) continue;
    px2.z[i] = zb[i];
    px2.obj[i] = obj;
    if (ow[i] === 3) {
      const T2 = matOf(id[i]).T;
      D2[d] = T2[1][0];
      D2[d + 1] = T2[1][1];
      D2[d + 2] = T2[1][2];
    } else if (ow[i] === 2) {
      const T2 = matOf(id[i]).T[0];
      D2[d] = T2[0] * 0.62;
      D2[d + 1] = T2[1] * 0.62;
      D2[d + 2] = T2[2] * 0.68;
    } else {
      D2[d] = col[o];
      D2[d + 1] = col[o + 1];
      D2[d + 2] = col[o + 2];
    }
    D2[d + 3] = 255;
    col[o] = gl[i];
  }
}

// works/ponchik/engine/old.ts
var reach = (socket, p) => ({ [`goal.${socket}.forward`]: p[0], [`goal.${socket}.right`]: p[1], [`goal.${socket}.up`]: p[2], [`goal.${socket}.weight`]: 1 });
function goalAt(q, socket, rest) {
  const k = `goal.${socket}.`, w = q[k + "weight"] ?? 0;
  if (w <= 0) return void 0;
  const t = [q[k + "forward"] / w, q[k + "right"] / w, q[k + "up"] / w];
  const m = Math.min(w, 1);
  return rest ? [mix(rest[0], t[0], m), mix(rest[1], t[1], m), mix(rest[2], t[2], m)] : t;
}
var everyday = { idle: { seconds: 3, loop: true }, walk: { seconds: 1, loop: true }, look: { seconds: 1.5 }, sleep: { seconds: 3, loop: true }, turn: { seconds: 4, loop: true }, happy: { seconds: 1.1 }, tired: { seconds: 1.5 }, hatch: { seconds: 1.5 } };
function ik(a, b, l1, l2, pole) {
  const d = sub(b, a), L2 = Math.min(len(d), l1 + l2 - 1e-3), u = norm(d), x = (l1 * l1 - l2 * l2 + L2 * L2) / (2 * L2 || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = add(pole, u, -dot(pole, u));
  if (len(p) < 1e-4) p = cross(u, [0, 0, 1]);
  p = norm(p);
  return add(add(a, u, x), p, h);
}
var hash = (a, b, c = 0) => {
  let h = a * 374761393 + b * 668265263 + c * 1274126177 >>> 0;
  h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0;
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
var mixc = (a, b, k) => [Math.round(mix(a[0], b[0], k)), Math.round(mix(a[1], b[1], k)), Math.round(mix(a[2], b[2], k))];

// works/ponchik/engine/pen.ts
var K = 1;
var TAU = Math.PI * 2;
var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var memo = /* @__PURE__ */ new Map();
var rgb = (c) => {
  let v = memo.get(c);
  if (!v) {
    const h = c.length === 4 ? "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c;
    v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    if (v.some(Number.isNaN)) throw Error("\u0446\u0432\u0435\u0442 " + c);
    memo.set(c, v);
  }
  return v;
};
var Pen = class {
  /** oy, sy: земля лежит положе, чем в старой картине, — высоты сжаты к линии ног. add — свет складывается. mask: рисовать только здесь. */
  constructor(px2, oy = 0, sy = 1, add2 = false, mask) {
    this.px = px2;
    this.oy = oy;
    this.sy = sy;
    this.add = add2;
    this.mask = mask;
  }
  c = [0, 0, 0];
  a = 1;
  col(c, a = 1) {
    this.c = rgb(c);
    this.a = a < 0 ? 0 : a > 1 ? 1 : a;
  }
  alpha(a) {
    this.a = a < 0 ? 0 : a > 1 ? 1 : a;
  }
  /** Молчит: считаем только свет и вспышки, а точки не ставим. */
  mute = false;
  /** Мягкое сияние: настоящая прозрачность вместо сетки точек. */
  soft = false;
  /** Дальше рисуем лежащее на земле у высоты y: сжато, как лежит пол в этой картине. floor — где пол. */
  flat(y, sy = 0.42) {
    this.oy = y;
    this.sy = sy;
    this.mask = this.floor;
    return this;
  }
  tall() {
    this.sy = 1;
    this.mask = void 0;
    return this;
  }
  floor;
  Y(y) {
    return (this.oy + (y - this.oy) * this.sy) * K;
  }
  /** Точка новой картины. */
  at(x, y) {
    if (this.mute || x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (this.mask && !this.mask(i)) return;
    let a = this.a;
    if (a < 1 && !this.soft) {
      a = Math.floor(a * 4 + (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 4;
      if (a <= 0) return;
    }
    const o = i * 4, d = this.px.data, c = this.c;
    if (this.add) {
      d[o] += c[0] * a;
      d[o + 1] += c[1] * a;
      d[o + 2] += c[2] * a;
    } else if (a >= 1) {
      d[o] = c[0];
      d[o + 1] = c[1];
      d[o + 2] = c[2];
    } else {
      d[o] += (c[0] - d[o]) * a;
      d[o + 1] += (c[1] - d[o + 1]) * a;
      d[o + 2] += (c[2] - d[o + 2]) * a;
    }
  }
  /** Новые точки внутри прямоугольника старых координат. */
  rect(x, y, w, h) {
    if (this.mute) return;
    const x0 = Math.max(0, Math.round(x * K)), x1 = Math.min(W, Math.max(x0 + 1, Math.round((x + w) * K))), y0 = Math.max(0, Math.round(this.Y(y))), y1 = Math.min(H, Math.max(y0 + 1, Math.round(this.Y(y + h))));
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) this.at(u, v);
  }
  span(x, y, w) {
    this.rect(x, y, w, 1);
  }
  dot(x, y, w = 1, h = 1) {
    this.rect(x, y, w, h);
  }
  line(x0, y0, x1, y1, keep) {
    if (this.mute) return;
    let x = Math.round(x0 * K + 0.5), y = Math.round(this.Y(y0) + 0.5);
    const xe = Math.round(x1 * K + 0.5), ye = Math.round(this.Y(y1) + 0.5), dx = Math.abs(xe - x), dy = Math.abs(ye - y), sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1, flat = dx > dy;
    let e = dx - dy;
    for (let n = 0; n < 2400; n++) {
      if (!keep || keep(Math.floor(n / K))) {
        this.at(x, y);
        if (this.sy === 1) {
          if (flat) this.at(x, y + 1);
          else this.at(x + 1, y);
        }
      }
      if (x === xe && y === ye) break;
      const e2 = 2 * e;
      if (e2 > -dy) {
        e -= dy;
        x += sx;
      }
      if (e2 < dx) {
        e += dx;
        y += sy;
      }
    }
  }
  lineS(x0, y0, x1, y1, c, a, sh2 = 0.5) {
    if (sh2 > 0) {
      this.col("#1d2130", a * sh2);
      this.line(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5);
    }
    this.col(c, a);
    this.line(x0, y0, x1, y1);
  }
  /** Многоугольник: пары старых координат. */
  poly(q) {
    if (this.mute) return;
    const n = q.length / 2, X = [], Y = [];
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) {
      X.push(q[i * 2] * K);
      const y = this.Y(q[i * 2 + 1]);
      Y.push(y);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    for (let v = Math.max(0, Math.floor(lo)); v <= Math.min(H - 1, Math.ceil(hi)); v++) {
      const c = v + 0.5, xs = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (Y[i] <= c && Y[j] > c || Y[j] <= c && Y[i] > c) xs.push(X[i] + (c - Y[i]) / (Y[j] - Y[i]) * (X[j] - X[i]));
      }
      if (!xs.length) continue;
      const a = Math.max(0, Math.ceil(Math.min(...xs) - 0.5)), b = Math.min(W - 1, Math.floor(Math.max(...xs) - 0.5));
      for (let u = a; u <= b; u++) this.at(u, v);
    }
  }
  oval(x, y, rx, ry) {
    if (this.mute) return;
    const cx = x * K, cy = this.Y(y), a = rx * K, b = ry * K * this.sy;
    for (let v = Math.max(0, Math.floor(cy - b)); v <= Math.min(H - 1, Math.ceil(cy + b)); v++) {
      const q = 1 - ((v + 0.5 - cy) / b) ** 2;
      if (q <= 0) continue;
      const w = a * Math.sqrt(q);
      for (let u = Math.max(0, Math.ceil(cx - w - 0.5)); u <= Math.min(W - 1, Math.floor(cx + w - 0.5)); u++) this.at(u, v);
    }
  }
};
function fillPoly(p, q, _dither = false) {
  p.poly(q);
}
function star(p, cx, cy, r, n, rot) {
  const R = Math.ceil(r * K) + 1, X = Math.round(cx * K), Y = Math.round((p.oy + (cy - p.oy) * p.sy) * K);
  for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) {
    const d = Math.hypot(u, v) / K;
    if (d > r) continue;
    const s2 = Math.abs(Math.cos((Math.atan2(v, u) - rot) * n / 2)) ** 3;
    if (d <= r * (0.4 + 0.6 * s2)) p.at(X + u, Y + v);
  }
}

// works/ponchik/src/keys.ts
var smooth = (x) => x * x * (3 - 2 * x);
function keyframer({ tracks: tracks2, lanes: lanes2 = {}, switches = /* @__PURE__ */ new Set(), linear = /* @__PURE__ */ new Set() }) {
  const value = (name, K4, f) => {
    if (f <= K4[0][0]) return K4[0][1];
    const i = K4.findIndex(([t]) => t >= f);
    if (i < 0) return K4[K4.length - 1][1];
    const [a, va] = K4[i - 1], [b, vb] = K4[i];
    if (switches.has(name)) return f >= b ? vb : va;
    const u = (f - a) / (b - a);
    return va + (vb - va) * (linear.has(name) ? u : smooth(u));
  };
  return (clip, t) => {
    const K4 = tracks2[clip];
    if (!K4) throw Error("\u043D\u0435\u0442 \u0441\u0446\u0435\u043D\u044B " + clip);
    const f = t * 24, i = K4.findIndex(([q]) => q >= f);
    let p = {};
    if (i <= 0) p = { ...K4[i === 0 ? 0 : K4.length - 1][1] };
    else {
      const [a, A] = K4[i - 1], [b, B] = K4[i], u = smooth((f - a) / (b - a));
      for (const n of /* @__PURE__ */ new Set([...Object.keys(A), ...Object.keys(B)])) {
        const x = A[n] ?? 0, y = B[n] ?? 0;
        p[n] = switches.has(n) ? f >= b ? y : x : x * (1 - u) + y * u;
      }
    }
    for (const [n, l] of Object.entries(lanes2[clip] ?? {})) p[n] = value(n, l, f);
    return p;
  };
}

// works/ponchik/src/poses.ts
var clips = {
  ...everyday,
  look: { seconds: 1.5 },
  fidget_a: { seconds: 2.5 },
  fidget_b: { seconds: 2.5 },
  happy: { seconds: 2 },
  "happy-f2": { seconds: 2 },
  trick: { seconds: 11.5 },
  trick_b: { seconds: 11.5 },
  trick_c: { seconds: 11 },
  phase: { seconds: 5 },
  "idle-f2": { seconds: 2, loop: true },
  "trick-f2": { seconds: 12 },
  "trick_b-f2": { seconds: 12 },
  "trick_c-f2": { seconds: 11.5 },
  show: { seconds: 7 },
  peek: { seconds: 5 },
  hatch: { seconds: 3 },
  sleep: { seconds: 3, loop: true },
  sleep_in: { seconds: 1.5 },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1.2 }
};
var FACE = { right: -1, left: Math.PI - 1, us: 0.57, away: -2.57, usRight: -0.2, usLeft: 1.3 };
var KITCHEN = {
  home: [192, 255.84],
  table: { x: -24.9, y: -29.6, r: 12.4, top: 12.2 },
  // (100, 190)
  rug: { x: 1.1, y: 2.8, rx: 15, ry: 8 },
  barrel: { x: -37.8, y: 6.4, r: 6.2, h: 13.5 },
  // (52, 270)
  sack: { x: 38.9, y: 9.9 },
  // (336, 278)
  tub: { x: 24.3, y: -42.3, stalk: 41 },
  // (282, 162)
  jar: { x: 9.2, y: -47.2, z: 11 },
  // on the window bench (226, 117)
  cupboard: { x: 40, y: -47.7 },
  door: { x0: -12.4, x1: -1.6, y: -47.7 },
  ladder: { x: -18.6, y: -47.7 },
  wall: -47.7,
  left: -51.9,
  right: 51.9
};
var hand = (name, x, y, z) => reach("hand" + name, [x, y, z]);
var foot = (name, x, y, z) => reach("foot" + name, [x, y, z]);
var mHand = (name, x, y, z) => reach("mHand" + name, [x, y, z]);
var mFoot = (name, x, y, z) => reach("mFoot" + name, [x, y, z]);
var both = (x, y, z) => ({ ...hand("R", x, y, z), ...hand("L", x, -y, z) });
var mBoth = (x, y, z) => ({ ...mHand("R", x, y, z), ...mHand("L", x, -y, z) });
var ON = { mOn: 1 };
var CHEW = { bamboo: 1, ...hand("R", 7, 6.6, 15.2), chew: 1 };
var STALK = { bamboo: 1 };
var REST = { ...ON, ...CHEW };
var LIE = { pitch: -1.5, lift: -3.1, air: 1, legsUp: 0.6 };
var F2 = { form: 1, visor: 0, browIn: 0.5 };
var SWITCHES = /* @__PURE__ */ new Set([
  "hidden",
  "mHidden",
  "blink",
  "mBlink",
  "noShadow",
  "bamboo",
  "bun",
  "bunL",
  "chew",
  "mFlour",
  "mWet",
  "form",
  "dizzy",
  "mDizzy",
  "overAll",
  "mOver",
  "egg",
  "mEgg",
  "shellHat",
  "mShellHat",
  "shellBottom",
  "jar",
  "wheel",
  "pan",
  "mStick",
  "mLid",
  "mBun",
  "spoonOff",
  "panOne",
  "panStuck"
]);
var LINEAR = /* @__PURE__ */ new Set(["dx", "dy", "twist", "gaitT", "mGait", "X", "Y", "mX", "mY", "mZ", "mPitch", "mTwist", "yaw", "mYaw", "rugX"]);
var beats = {
  look: { sniff: [6, 26] },
  fidget_a: { yawn: [6, 22], wobble: [22, 40], sweat: 26 },
  fidget_b: { tickle: [0, 14], inhale: [14, 26], sneeze: 27, blown: [27, 36], hang: [36, 46], climb: [46, 58] },
  happy: { launch: 8, click: 15, land: 24, wobble: [26, 40] },
  sleep_in: { sit: 8, lie: 20 },
  sleep_out: { pop: 4, sit: 14 },
  wake_startled: { jolt: 3, land: 14 },
  hatch: { rock: [0, 30], cracks: [12, 22, 30], burst: 38, shellOff: 50, mCrack: 46, mBurst: 52, swap: 62 },
  trick: { lid: [38, 48, 60], snatch: 56, freeze: 68, chase: [74, 150], hop: [116, 126], exit: [140, 164], enter: [164, 190], yank: 190, hang: [196, 212], land: 216, bunFly: [218, 230], munch: [230, 262], rugBack: [248, 258] },
  trick_b: { hold: [[61, 81], [116, 147]], smack: 82, spin: [83, 106], tickle: [124, 143], launch: 147, shoot: 152, gone: [158, 186], leaves: [156, 200], splash: 198, kick: [199, 214], spit: [222, 230], out: 236, shake: [243, 250], soak: 245, ladleToss: [244, 252], dry: [258, 262], puddle: [198, 276] },
  trick_c: { sniff: [2, 20], lift: [20, 24], stuck: [24, 40], door: 62, table: 74, lids: [80, 86], lidHome: 96, laugh: [64, 106], tug: [120, 159], pop: 160, jarFly: [160, 176], flour: 165, honeyLick: [170, 230], sneeze: 240, shake: 250 },
  phase: { snatch: 7, red: [20, 34], steam: [24, 36], dash: [34, 44], cloud: [44, 72], items: [46, 72], out: 72, helmet: 80, clanks: [88, 92, 96, 100, 104], lidRoll: [74, 98], visor: 109 },
  "happy-f2": { clangs: [9, 16], spin: [20, 35] },
  "trick-f2": { clacks: [28, 36, 46], whoosh: [24, 28, 32, 36, 42, 46], thrust: 57, stumble: 61, parries: [72, 84, 96, 110], duck: [118, 128], bong: 150, bong2: 178, table: 190, lidFly: [191, 206], bonk: 206, lidHome: 220, stars: [150, 226], mStars: [206, 226] },
  "trick_b-f2": { paw: [22, 30], charge: [38, 56], ole: 45, splat: 56, slide: [66, 112], drop: 114, thud: 170, stars: [116, 132] },
  "trick_c-f2": { slip: [26, 40], ear: [80, 92], slam: 93, giggle: [98, 110], shut: [112, 120], out: [126, 136], peel: [128, 137], thin: [143, 149], blow: [151, 156], bloop: 157, catch: [157, 163], hum: [151, 214], swing: 217, floor: 219, bong: 221, slide: [232, 237], drop: 237, chatter: [237, 253], flick: 247, hook: 257, tink: 267 },
  show: { iris: [0, 12], bun: [12, 36], grab: 40, rumble: [36, 46], tumble: [44, 62], rungs: [50, 57], floor: 62, roll: [62, 74], sweep: 72, stop: 74, mLand: 84, potA: [44, 60, 70], potB: [48, 64, 70, 78], potC: [52, 70, 88, 96], foot: 88, bong: 96, knocks: [100, 102, 104], lift: [104, 110], fling: [113, 126], gulp: 129, bow: [136, 144], bonk: 146 },
  peek: { whisper: [2, 6], dash: [8, 16], in: [20, 30], sniff: [32, 50], scare: 52, bonk: 58, out: [60, 70], monkey: [66, 90], tongue: [74, 84], back: [90, 101], skid: 102, drop: 107 }
};
var STRIDE = 26 / 3.7;
var M_STRIDE = 3.4;
var worldYaw = (dx, dy) => Math.atan2(dy, dx) - 1;
var run = (a, b, p, q, walk2 = true, yaw) => ({
  a,
  b,
  walk: walk2,
  at: (u) => ({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, yaw: yaw ?? worldYaw(q[0] - p[0], q[1] - p[1]) })
});
var orbit = (a, b, c, r, th0, th1, walk2 = true) => ({
  a,
  b,
  walk: walk2,
  at: (u) => {
    const th = th0 + (th1 - th0) * u, d = Math.sign(th1 - th0);
    return { x: c[0] + r[0] * Math.cos(th), y: c[1] + r[1] * Math.sin(th), yaw: worldYaw(-r[0] * Math.sin(th) * d, r[1] * Math.cos(th) * d) };
  }
});
var stay = (a, b, x, y, yaw, z = 0) => ({ a, b, at: () => ({ x, y, z, yaw }) });
function pathLanes(spans, monkey2 = false) {
  const K4 = monkey2 ? { x: "mX", y: "mY", z: "mZ", yaw: "mYaw", g: "mGait" } : { x: "X", y: "Y", z: "liftZ", yaw: "yaw", g: "gaitT" };
  const out = { [K4.x]: [], [K4.y]: [], [K4.yaw]: [], [K4.g]: [] };
  if (monkey2) out[K4.z] = [];
  let g = 0, prev = null, lastYaw = 0;
  for (const sp of spans) {
    for (let f = sp.a; f <= sp.b; f += 1) {
      const p = sp.at((f - sp.a) / Math.max(1, sp.b - sp.a));
      if (prev && sp.walk) g += Math.hypot(p.x - prev.x, p.y - prev.y) / (monkey2 ? M_STRIDE : STRIDE);
      let yaw = p.yaw ?? lastYaw;
      while (yaw - lastYaw > Math.PI) yaw -= 2 * Math.PI;
      while (yaw - lastYaw < -Math.PI) yaw += 2 * Math.PI;
      lastYaw = yaw;
      out[K4.x].push([f, p.x]);
      out[K4.y].push([f, p.y]);
      out[K4.yaw].push([f, yaw]);
      out[K4.g].push([f, g]);
      if (monkey2) out[K4.z].push([f, p.z ?? 0]);
      prev = p;
    }
  }
  const L2 = out[K4.yaw], f0 = L2[0][0], f1 = L2[L2.length - 1][0], Y = [];
  for (let f = f0, i = 0; f <= f1; f++) {
    while (i + 1 < L2.length && L2[i + 1][0] <= f) i++;
    const a = L2[i], b = L2[Math.min(i + 1, L2.length - 1)];
    Y.push(b[0] > a[0] ? a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]) : a[1]);
  }
  const W2 = [1, 2, 3, 2, 1], sm5 = Y.map((_, i) => W2.reduce((s2, w, k) => s2 + w * Y[Math.max(0, Math.min(Y.length - 1, i + k - 2))], 0) / 9);
  sm5[0] = Y[0];
  sm5[sm5.length - 1] = Y[Y.length - 1];
  out[K4.yaw] = sm5.map((v, i) => [f0 + i, v]);
  if (!monkey2) {
    const G = out[K4.g];
    out.dash = G.map(([f, g2], i) => [f, i ? g2 - G[i - 1][1] : 0]);
  }
  if (!monkey2) {
    let t = 0;
    out.turnT = sm5.map((v, i) => [f0 + i, t += Math.abs(v - sm5[Math.max(0, i - 1)])]);
    out.turnW = sm5.map((v, i) => [f0 + i, Math.min(1, Math.abs(v - sm5[Math.max(0, i - 1)]) * 6)]);
  }
  return out;
}
var lane = (...keys) => keys;
var idle = [
  [0, { ...REST }],
  [10, { ...REST, ...mHand("R", 2.4, 1.2, -2.2), mGaze: 0.3, mNod: 0.3 }],
  [16, { ...REST, ...mHand("R", 2.1, 1.7, -1.7), ...mHand("L", 2.3, -1, -2.3), mGaze: 0.2, mNod: 0.35, earFlap: 0.15 }],
  [24, { ...REST, ...mHand("R", 2.4, 1, -2.2), ...mHand("L", 2, -1.6, -1.8), mNod: 0.3, gaze: 0.05 }],
  [34, { ...REST, mGaze: -0.7, mLookX: -0.9, gaze: 0.06 }],
  [40, { ...REST, mGaze: 0.6, mLookX: 0.9, mSmile: 0.6, nod: 0.04, ...mHand("L", 0.6, -1.4, 3.4) }],
  [46, { ...REST, mGaze: 0.6, mLookX: 0.9, mSmile: 0.6, nod: 0.04, ...mHand("L", 0.8, -1.2, 3.8) }],
  [50, { ...REST, blink: 1, nod: 0.03, mGaze: 0.2 }],
  [53, { ...REST, tilt: 0.04, mGaze: 0.1 }],
  [62, { ...REST, tilt: 0.02, mBlink: 1 }],
  [64, { ...REST }],
  [72, { ...REST }]
];
var walkPose = (k) => ({ ...ON, ...STALK, ...mBoth(1, 3.3, -1), mRoll: 0.12 * k, mJump: 0.25 * Math.abs(k), nod: 0.03 * k });
var walk = [
  [0, walkPose(1)],
  [6, walkPose(0)],
  [12, walkPose(-1)],
  [18, walkPose(0)],
  [24, walkPose(1)]
];
var look = [
  [0, { ...REST }],
  [6, { ...REST, chew: 0, toMouth: 0.6, nod: -0.3, lid: 0.45, smile: 0.4, mGaze: -0.2 }],
  [12, { ...REST, chew: 0, toMouth: 0.4, nod: -0.36, lid: 0.55, smile: 0.7, gaze: -0.5, mGaze: -0.6, ...mHand("R", 1.8, 0.6, 3.4), mNod: -0.15 }],
  [24, { ...REST, chew: 0, toMouth: 0.4, nod: -0.32, lid: 0.5, smile: 0.8, gaze: -0.62, lookX: -0.6, mGaze: -0.7, ...mHand("R", 1.8, 0.6, 3.5), mNod: -0.15 }],
  [30, { ...REST, chew: 0, toMouth: 0.8, gaze: -0.2, lookX: -0.3, mGaze: -0.3 }],
  [36, { ...REST }]
];
var fidget_a = [
  [0, { ...REST }],
  [6, { ...ON, bamboo: 1, toMouth: 0.2, mouth: 0.4, lid: 0.5, ...both(2, 8.5, 20), mBrowUp: 0.5 }],
  [14, { ...ON, bamboo: 1, mouth: 1, wide: 1, lid: 1, browUp: 0.7, nod: -0.25, pitch: -0.08, ...both(0.6, 8.6, 31), sqz: 0.08, sqx: -0.04, sqy: -0.04, ...mBoth(1, 3.3, -1), mPop: 0.3, mBrowUp: 1 }],
  [20, { ...ON, bamboo: 1, mouth: 1, wide: 1, lid: 1, browUp: 0.7, nod: -0.3, pitch: -0.12, ...both(0.2, 8.8, 31.5), sqz: 0.1, sqx: -0.05, sqy: -0.05, ...mBoth(1, 3.3, -1), mBrowUp: 1 }],
  // tips back on his heels: off balance, the arms windmill
  [24, { ...ON, bamboo: 1, mouth: 0.5, pop: 0.35, browUp: 1, pitch: -0.32, lean: -1.2, ...hand("R", -2, 10, 26), ...hand("L", 4, -9, 14), ...foot("L", 3.6, -4.4, 1.6), mPitch: 0.3, ...mBoth(0.6, 3.6, -0.6), mPop: 0.5, mMouth: 0.6 }],
  [28, { ...ON, bamboo: 1, mouth: 0.6, pop: 0.4, browUp: 1, pitch: -0.36, lean: -1.4, ...hand("R", 4, 10, 12), ...hand("L", -2, -10, 26), ...foot("L", 3.6, -4.4, 1.8), mPitch: 0.35, mRoll: -0.3, ...mBoth(0.6, 3.6, -0.6), mPop: 0.5, mMouth: 0.8 }],
  [32, { ...ON, bamboo: 1, mouth: 0.4, pop: 0.3, browUp: 0.8, pitch: -0.3, lean: -1.1, ...hand("R", -2, 10, 26), ...hand("L", 4, -9, 13), ...foot("L", 3, -4.4, 1.2), mPitch: 0.25, mRoll: 0.3, ...mBoth(0.6, 3.6, -0.6) }],
  // catches himself: rocks forward, a relieved puff
  [37, { ...ON, bamboo: 1, pitch: 0.1, lean: 0.6, ...both(5, 9, 10), browSad: 0.6, mouth: 0.3, mPitch: -0.2 }],
  [42, { ...ON, bamboo: 1, pitch: -0.03, browSad: 0.4, smile: 0.4, lid: 0.3, toMouth: 0.5 }],
  [50, { ...REST, chew: 0, toMouth: 0.9 }],
  [60, { ...REST }]
];
var EAR = [8.2, -1.6, 18];
var fidget_b = [
  [0, { ...REST }],
  [6, { ...REST, mTailFwd: 1, mSmile: 1, mSmirk: 0.6, mLookY: -0.6, mNod: 0.2 }],
  [10, { ...REST, chew: 0, toMouth: 0.3, mTailFwd: 1, mTail: 0.3, squint: 0.3, nod: 0.05, browUp: 0.3, mSmile: 1, mLookY: -0.6 }],
  [14, { ...REST, chew: 0, toMouth: 0, mTailFwd: 1, mTail: -0.2, squint: 0.5, nod: -0.05, browUp: 0.5, mouth: 0.2, mSmile: 1, mLookY: -0.6 }],
  // a… a… — the head goes back, eyes screw up
  [20, { ...ON, bamboo: 1, mTailFwd: 0.3, nod: -0.32, squint: 0.8, lid: 0.4, browUp: 1, mouth: 0.4, pitch: -0.1, sqz: 0.08, sqx: -0.04, sqy: -0.04, mPop: 0.3, mBrowUp: 1 }],
  [26, { ...ON, bamboo: 1, nod: -0.42, squint: 0.9, lid: 0.5, browUp: 1, mouth: 0.6, pitch: -0.16, sqz: 0.12, sqx: -0.06, sqy: -0.06, mPop: 0.4, mBrowUp: 1, mMouth: 0.4 }],
  // CHOO: the head snaps down, Шустрик flies off backward turning over
  [27, { ...ON, bamboo: 1, nod: 0.35, lid: 1, mouth: 1, wide: 1, pitch: 0.18, sqz: -0.16, sqx: 0.08, sqy: 0.08, earFlap: 1, mOn: 0.6, mPop: 0.6, mMouth: 1 }],
  [30, { bamboo: 1, nod: 0.2, lid: 1, mouth: 0.6, pitch: 0.08, sqz: 0.06, earFlap: 1, mOn: 0, mX: -2, mY: -10, mZ: 30, mYaw: FACE.us, mPitch: -2.6, mPop: 0.7, mMouth: 1, ...mBoth(0.6, 3, 3) }],
  [34, { bamboo: 1, nod: 0.05, lid: 0.2, pop: 0.2, browUp: 0.6, earFlap: 0.6, mOn: 0, mX: 3, mY: -8, mZ: 26, mYaw: FACE.us, mPitch: -5.2, ...mBoth(1, 2.6, 4) }],
  // hangs from the ear by both hands, legs dangling
  [37, { bamboo: 1, pop: 0.3, browUp: 0.8, lookX: -0.6, gaze: -0.15, earFlap: 0.7, tilt: -0.12, mOn: 0, mX: EAR[0], mY: EAR[1], mZ: EAR[2], mYaw: FACE.us, mPitch: -6.28, ...mBoth(0.2, 0.8, 6), ...mFoot("L", 0.2, -1.4, -3.4), ...mFoot("R", 0.4, 1.4, -3.2), mPop: 0.4, mMouth: 0.6 }],
  [42, { bamboo: 1, pop: 0.15, browUp: 0.6, lookX: -0.7, gaze: -0.2, earFlap: 0.6, tilt: -0.16, mOn: 0, mX: EAR[0], mY: EAR[1], mZ: EAR[2] - 0.4, mYaw: FACE.us, mPitch: -6.28, mRoll: 0.2, ...mBoth(0.2, 0.8, 6.2), ...mFoot("L", 0.6, -1.4, -3), ...mFoot("R", -0.2, 1.4, -3.4), mSmile: 0.4, mBrowUp: 0.6 }],
  [46, { bamboo: 1, smile: 0.3, lookX: -0.5, gaze: -0.12, earFlap: 0.4, tilt: -0.1, mOn: 0, mX: EAR[0], mY: EAR[1], mZ: EAR[2] + 0.2, mYaw: FACE.us, mPitch: -6.28, mRoll: -0.2, ...mBoth(0.2, 0.8, 6), ...mFoot("L", 0.4, -1.2, -3.2), ...mFoot("R", 0.4, 1.2, -3.2) }],
  // climbs back over the ear onto the crown
  [52, { bamboo: 1, toMouth: 0.4, smile: 0.4, earFlap: 0.6, mOn: 0.6, mPitch: -6.28, ...mBoth(1.6, 2, 1), mSmile: 0.7 }],
  [56, { ...REST, chew: 0, toMouth: 0.8, mPitch: -6.28, mSmile: 0.7 }],
  [60, { ...REST, mPitch: -6.28 }]
];
var clap = (k) => k ? mBoth(2.2, 0.35, 1.4) : mBoth(2, 1.8, 1.8);
var happy = [
  [0, { ...REST }],
  [5, { ...ON, bamboo: 1, crouch: 2.2, sqz: -0.12, sqx: 0.06, sqy: 0.06, ...both(4, 8, 6), smile: 1, ...clap(1) }],
  [8, { ...ON, bamboo: 1, jump: 4, air: 1, sqz: 0.14, sqx: -0.07, sqy: -0.07, ...both(1, 9, 28), lid: 1, mouth: 0.8, ...clap(0) }],
  [15, { ...ON, bamboo: 1, jump: 10, air: 1, click: 1, kick: 0.8, ...both(1, 9.5, 30), lid: 1, mouth: 1, earFlap: 0.8, ...clap(1), mMouth: 1, mSquint: 0.6 }],
  [19, { ...ON, bamboo: 1, jump: 8, air: 1, click: 0, ...both(2, 9, 27), lid: 1, mouth: 0.8, ...clap(0), mMouth: 1 }],
  [24, { ...ON, bamboo: 1, crouch: 2.4, sqz: -0.2, sqx: 0.1, sqy: 0.1, ...both(5, 10, 8), smile: 1, earFlap: 1, ...clap(1) }],
  // teeters forward and back on his heels
  [28, { ...ON, bamboo: 1, pitch: 0.24, lean: 1.4, ...hand("R", 1, 10, 22), ...hand("L", 6, -10, 12), pop: 0.25, browUp: 1, mouth: 0.4, mPitch: -0.3, mPop: 0.3 }],
  [32, { ...ON, bamboo: 1, pitch: -0.2, lean: -1, ...hand("R", 6, 10, 12), ...hand("L", 1, -10, 22), pop: 0.2, browUp: 0.8, mouth: 0.3, mPitch: 0.3 }],
  [36, { ...ON, bamboo: 1, pitch: 0.1, lean: 0.5, ...both(4, 9.4, 12), browUp: 0.4, smile: 0.6 }],
  [41, { ...REST, chew: 0, toMouth: 0.7, smile: 0.8, ...clap(1) }],
  [48, { ...REST }]
];
var SLEEP_M = { mOn: 0, mX: 4.6, mY: 7, mZ: 2.6, mYaw: FACE.us - 0.35, mSit: 1, mShut: 1, mNod: 0.35, mTilt: 0.28, mPitch: -0.2, mTail: -0.2, ...mBoth(2.2, 1.2, -0.6) };
var asleep = { sit: 1, pitch: -0.12, nod: 0.42, tilt: 0.16, bamboo: 1, bambooEar: 1, ...both(8.8, 6.8, 9), lid: 1, smile: 0.4, ...SLEEP_M };
var sleep_in = [
  [0, { ...REST }],
  [6, { ...ON, bamboo: 1, sit: 1, sqz: -0.14, sqx: 0.07, sqy: 0.07, lid: 0.4, mouth: 0.5, ...mBoth(1, 3.3, -1) }],
  [10, { ...ON, mX: 1, mY: 0, mZ: 29, bamboo: 1, bambooEar: 0.6, sit: 1, lid: 0.6, ...both(7, 8, 9), ...mBoth(1, 3.3, -1), mBrowUp: 0.6 }],
  // Шустрик съезжает с головы в лапы
  [15, { bamboo: 1, bambooEar: 1, sit: 1, nod: 0.1, lid: 0.7, mOn: 0, mX: 8.4, mY: 9.8, mZ: 21, mYaw: FACE.us, mJump: 1, ...both(9, 8, 9), ...mBoth(1.6, 2.4, 2) }],
  [21, { ...asleep, lid: 0.9, sqz: -0.06, sqx: 0.04, mShut: 0.4, mNod: 0, ...both(9.4, 8, 9) }],
  [28, { ...asleep, mShut: 0.7, nod: 0.3 }],
  [36, { ...asleep }]
];
var sleep = [
  [0, { ...asleep }],
  [36, { ...asleep, nod: 0.5, mTilt: 0.36, crouch: 0.25 }],
  [72, { ...asleep }]
];
var sleep_out = [
  [0, { ...asleep }],
  [4, { ...asleep, nod: 0.1, lid: 0.3, pop: 0.2, mShut: 0.2, mPop: 0.3 }],
  [10, { bamboo: 1, bambooEar: 0.7, sit: 1, ...both(8, 8, 9), lid: 0.3, browUp: 0.5, mOn: 0, mX: 9, mY: 10, mZ: 21, mYaw: FACE.us, mJump: 2, ...mBoth(1.2, 2.4, 3) }],
  [16, { ...ON, mX: 1, mY: 0, mZ: 29, bamboo: 1, sit: 1, lid: 0.2, mouth: 0.6, ...both(2, 8, 26) }],
  [24, { ...ON, bamboo: 1, crouch: 1, toMouth: 0.4, lid: 0.15, sqz: 0.06 }],
  [30, { ...REST, chew: 0, toMouth: 0.8 }],
  [36, { ...REST }]
];
var wake_startled = [
  [0, { ...asleep }],
  [3, { ...asleep, lid: 0, pop: 0.8, browUp: 1, mShut: 0, mPop: 0.8 }],
  [8, { bamboo: 1, jump: 9, air: 1, pop: 1, browUp: 1, mouth: 0.9, teeth: 1, earFlap: 1, sqz: 0.18, sqx: -0.09, sqy: -0.09, ...both(1, 9, 30), mOn: 0, mX: 4, mY: -4, mZ: 32, mYaw: FACE.us, mPop: 1, mPitch: -3, ...mBoth(0.4, 2.6, 4.6) }],
  [14, { bamboo: 1, crouch: 1.6, sqz: -0.16, sqx: 0.08, sqy: 0.08, pop: 0.5, browUp: 0.8, mouth: 0.4, ...both(4, 9, 10), mOn: 0, mX: EAR[0], mY: EAR[1], mZ: EAR[2], mYaw: FACE.us, mPitch: -6.28, ...mBoth(0.2, 0.8, 6), mPop: 0.5 }],
  [20, { bamboo: 1, pop: 0.2, browUp: 0.4, lookX: -0.6, earFlap: 0.6, mOn: 0, mX: EAR[0], mY: EAR[1], mZ: EAR[2] + 0.3, mYaw: FACE.us, mPitch: -6.28, ...mBoth(0.2, 0.8, 6.1) }],
  [25, { ...REST, chew: 0, toMouth: 0.6, mOn: 0.7, mPitch: -6.28, ...mBoth(1.6, 2, 1) }],
  [29, { ...REST, mPitch: -6.28 }]
];
var M_EGG = { mEgg: 1, mX: 9, mY: 6 };
var hatch = [
  [0, { egg: 1, ...M_EGG }],
  [6, { egg: 1, eggRock: 0.18, ...M_EGG }],
  [10, { egg: 1, eggRock: -0.16, ...M_EGG, mEggRock: 0.1 }],
  [12, { egg: 1, eggRoll: 0.12, eggCrack: 0.3, ...M_EGG }],
  [18, { egg: 1, eggRoll: -0.14, eggRock: 0.1, eggCrack: 0.3, ...M_EGG, mEggRock: -0.12 }],
  [22, { egg: 1, eggRoll: 0.16, eggCrack: 0.65, ...M_EGG }],
  [27, { egg: 1, eggRock: -0.2, eggCrack: 0.65, ...M_EGG, mEggRock: 0.15 }],
  [30, { egg: 1, eggRock: 0.06, eggCrack: 1, ...M_EGG }],
  [35, { egg: 1, eggRock: 0, eggCrack: 1, ...M_EGG, mEggRock: -0.1 }],
  // burst: he springs up out of the bottom shell with the top shell on his head
  [38, { bamboo: 1, shellBottom: 1, shellHat: 1, crouch: 2, sqz: -0.12, sqx: 0.06, sqy: 0.06, ...both(3, 8, 8), lid: 0.4, ...M_EGG }],
  [42, { bamboo: 1, shellBottom: 1, shellHat: 1, jump: 3, air: 1, ...both(1, 10, 28), pop: 0.4, browUp: 1, mouth: 0.8, sqz: 0.12, ...M_EGG, mEggCrack: 0.4 }],
  [46, { bamboo: 1, shellBottom: 1, shellHat: 1, crouch: 1.2, sqz: -0.1, ...both(4, 9, 12), smile: 1, lookX: 0.5, ...M_EGG, mEggCrack: 0.8, mEggRock: 0.15 }],
  [50, { bamboo: 1, shellHat: 1, smile: 0.8, lookX: 0.7, gaze: 0.3, ...M_EGG, mEggCrack: 1, mEggRock: -0.15 }],
  [52, { bamboo: 1, shellHat: 1, smile: 0.6, lookX: 0.8, gaze: 0.35, browUp: 0.6, mX: 9, mY: 6, mYaw: FACE.usLeft, mJump: 2, ...mBoth(0.6, 2.8, 4), mPop: 0.4, mShellHat: 0 }],
  [56, { bamboo: 1, shellHat: 1, lookX: 0.6, gaze: 0.3, mOn: 0, mX: 6, mY: 2, mZ: 20, mYaw: FACE.usLeft, mJump: 0, ...mBoth(1, 2.6, 3) }],
  [60, { bamboo: 1, shellHat: 1, lookY: 0.6, browUp: 0.5, mOn: 1, ...mBoth(0.6, 1.6, 3.4), mSmirk: 1 }],
  [62, { bamboo: 1, shellHat: 0, mShellHat: 1, lookY: 0.6, browSad: 0.5, mOn: 1, ...mBoth(0.6, 1.6, 3.6), mSmirk: 1, mSmile: 1 }],
  [66, { ...REST, chew: 0, toMouth: 0.5, mShellHat: 1, browSad: 0.4, mSmile: 1 }],
  [72, { ...REST, mShellHat: 1, mSmile: 0.8 }]
];
var PEEK = { ...ON, mHidden: 1, noShadow: 1 };
var GONE = { hidden: 1, mHidden: 1, noShadow: 1 };
var MONKEY_HANG = { mHidden: 0, mOn: 0, mOver: 1, mX: -14, mY: -40, mZ: 49, mYaw: FACE.us, mPitch: Math.PI, ...mFoot("L", 0.4, -1.2, -4.2), ...mFoot("R", 0.4, 1.2, -4.2) };
var PEEK_Y = -6;
var bend = (a, b, p, c, q, walk2 = true) => ({
  a,
  b,
  walk: walk2,
  at: (u) => {
    const v = 1 - u, dx = 2 * v * (c[0] - p[0]) + 2 * u * (q[0] - c[0]), dy = 2 * v * (c[1] - p[1]) + 2 * u * (q[1] - c[1]);
    return { x: v * v * p[0] + 2 * u * v * c[0] + u * u * q[0], y: v * v * p[1] + 2 * u * v * c[1] + u * u * q[1], yaw: worldYaw(dx, dy) };
  }
});
var OUT_C = [-26, -16];
var DASH_YAW = worldYaw(OUT_C[0], OUT_C[1]) + 2 * Math.PI;
var slide = (a, b, x0, x1) => ({ a, b, at: (u) => ({ x: x0 + (x1 - x0) * u, y: PEEK_Y, yaw: FACE.right }) });
var peekP = pathLanes([
  stay(0, 4, 0, 0, 0),
  { a: 5, b: 7, at: (u) => ({ x: 0, y: 0, yaw: DASH_YAW * (u * u * (3 - 2 * u)) }) },
  bend(8, 16, [0, 0], OUT_C, [-68, -10]),
  stay(17, 19, -76, PEEK_Y, FACE.right),
  slide(20, 30, -76, -57),
  stay(31, 52, -57, PEEK_Y, FACE.right),
  slide(53, 57, -57, -66),
  slide(58, 58, -64, -64),
  stay(59, 62, -64, PEEK_Y, FACE.right),
  slide(63, 70, -64, -84),
  stay(71, 89, -84, PEEK_Y, FACE.right),
  bend(90, 101, [-68, -10], [-10, -16], [0, 0]),
  stay(102, 119, 0, 0, 0)
]);
var PEEK_RUN = { wheel: 1, pitch: 0.28, lean: 1.2, bamboo: 1, bambooEar: 1, ...both(-2, 9, 10), earBack: 1, browIn: 0.5, mouth: 0.5, teeth: 1 };
var peek = [
  [0, { ...REST }],
  // Шустрик whispers; Пончик sniffs, his nose up, eyes half shut
  [3, { ...REST, chew: 0, nod: -0.2, lid: 0.5, smile: 0.7, lookX: -0.6, earFlap: 0.4, mPitch: 0.5, mRoll: -0.2, mSmirk: 1, mWink: 1, ...mHand("R", 1.2, 2.4, 3.6) }],
  [5, { ...REST, chew: 0, nod: -0.3, lid: 0.6, smile: 1, lookX: -0.8, mSmirk: 1, ...mHand("R", 2.6, 1.4, 2.2) }],
  // whips round, crouches — and off
  [7, { ...ON, bamboo: 1, bambooEar: 1, crouch: 1, sqz: -0.12, sqx: 0.06, pitch: 0.2, lean: 0.6, pop: 0.6, browUp: 1, lookX: -0.9, ...both(2, 9, 12), mJump: 0.4, ...mBoth(1, 3.3, -1), mPop: 0.4 }],
  [8, { ...ON, ...PEEK_RUN, ...mBoth(1, 3.3, -1), mPop: 0.6, mBrowUp: 1 }],
  [16, { ...ON, ...PEEK_RUN, ...mBoth(1, 3.3, -1), mPop: 0.6, mBrowUp: 1, mMouth: 0.8 }],
  // an empty kitchen
  [17, GONE],
  [19, GONE],
  // the snout from behind the left side of the frame
  [20, { ...PEEK, lean: 0 }],
  [30, { ...PEEK, lean: 3.6, pitch: 0.36, nod: 0.1, gaze: 0.3 }],
  [36, { ...PEEK, lean: 3.8, pitch: 0.38, nod: -0.25, lid: 0.5, smile: 0.6, gaze: 0.3 }],
  [44, { ...PEEK, lean: 4, pitch: 0.4, nod: -0.3, lid: 0.55, smile: 0.9, gaze: 0.45, lookX: 0.4 }],
  [50, { ...PEEK, lean: 3.8, pitch: 0.36, nod: -0.1, smile: 0.6, gaze: 0.6, lookX: 0.8 }],
  [52, { ...PEEK, lean: 3.8, pitch: 0.34, pop: 0.9, browUp: 1, mouth: 0.8, gaze: 0.8, lookX: 0.9 }],
  [57, { ...PEEK, lean: 0, pitch: -0.1, pop: 0.4, browUp: 1, sqx: -0.1 }],
  [58, { ...PEEK, lean: 0.4, pitch: 0.1, bump: 1.2, dizzy: 1, wavy: 1, sqz: -0.12, sqy: 0.08 }],
  [62, { ...PEEK, lean: 0.4, bump: 1, dizzy: 1, wavy: 1, tilt: 0.2 }],
  [70, { ...PEEK, bump: 0.9, dizzy: 1, wavy: 1, tilt: 0.3 }],
  // Шустрик upside down over the top of the frame, the tongue out
  [72, { ...PEEK, hidden: 1, ...MONKEY_HANG, mZ: 60 }],
  [75, { ...PEEK, hidden: 1, ...MONKEY_HANG, mTongue: 1, mSquint: 0.6, mBrowUp: 1, ...mBoth(2.2, 2.6, 0.4) }],
  [81, { ...PEEK, hidden: 1, ...MONKEY_HANG, mTongue: 1, mSquint: 0.7, mBrowUp: 1, mRoll: 0.2, ...mBoth(2.4, 2.4, 1.2) }],
  [85, { ...PEEK, hidden: 1, ...MONKEY_HANG, mSmile: 1 }],
  [88, { ...PEEK, hidden: 1, ...MONKEY_HANG, mZ: 62, mSmile: 1 }],
  // he flips up out of sight
  [89, { ...PEEK, hidden: 1, ...MONKEY_HANG, mZ: 70, mPitch: Math.PI - 0.8, mJump: 1 }],
  // Пончик zooms back home with his bump
  [90, { ...PEEK_RUN, bump: 0.8, browIn: 1, mHidden: 1 }],
  [100, { ...PEEK_RUN, bump: 0.8, browIn: 1, mHidden: 1 }],
  // skids to a stop: leans back, the heels dig in
  [102, { bamboo: 1, bambooEar: 1, pitch: -0.25, lean: -1, sqx: 0.1, sqz: -0.08, ...both(4, 10, 10), browUp: 1, mouth: 0.5, earFlap: 1, bump: 0.8, mHidden: 1 }],
  // Шустрик drops from the top of the picture...
  [103, { bamboo: 1, bambooEar: 1, smile: 0.4, lid: 0.3, ...both(4, 8, 13), bump: 0.8, mOn: 0, mX: 0, mY: 0, mZ: 92, mYaw: FACE.us, mPitch: 0.2, ...mBoth(1.6, 2.6, 3.6), mPop: 0.4 }],
  [105, { bamboo: 1, bambooEar: 1, lookY: 0.9, pop: 0.5, browUp: 1, mouth: 0.4, ...both(4, 8, 13), bump: 0.8, mOn: 0, mX: 0, mY: 0, mZ: 50, mYaw: FACE.us, mPitch: 0.2, ...mBoth(1.6, 2.6, 3.6), mPop: 0.6 }],
  [106, { bamboo: 1, bambooEar: 1, lookY: 1, pop: 0.8, browUp: 1, mouth: 0.7, ...both(4, 8, 13), bump: 0.8, mOn: 0, mX: 0, mY: 0, mZ: 28, mYaw: FACE.us, mPitch: 0.1, ...mBoth(1.6, 2.4, 2.4), mPop: 0.6 }],
  // ...right onto the bump
  [107, { bamboo: 1, bambooEar: 1, sqz: -0.14, sqx: 0.06, sqy: 0.06, lid: 1, browSad: 1, wavy: 1, bump: 1.3, ...both(4, 9, 9), mOn: 1, mSit: 1, mPop: 0.6, ...mBoth(1.6, 1.8, 0.8) }],
  // he rubs it; Шустрик pats it
  [110, { bamboo: 1, bambooEar: 1, lid: 0.4, wavy: 1, browSad: 0.8, bump: 1.1, tilt: 0.1, ...hand("L", 6, -3.4, 21), ...hand("R", 4, 8, 13), mOn: 1, mSit: 1, mPitch: 0.2, mSmile: 1, mSquint: 1, ...mHand("R", 0.2, 1.8, 4.6), ...mHand("L", 1.6, -1.8, 0.8) }],
  [114, { ...REST, chew: 0, toMouth: 0.4, smile: 0.6, bump: 0.5, mSmile: 0.6 }],
  [117, { ...REST }],
  [119, { ...REST }]
];
var TB = KITCHEN.table;
var C_TB = [TB.x, TB.y];
var AT_TABLE = [-6.4, -26.4];
var TH0 = Math.acos((AT_TABLE[0] - TB.x) / 22);
var trickPanda = pathLanes([
  stay(0, 12, 0, 0, 0),
  run(12, 36, [0, 0], AT_TABLE),
  stay(38, 72, AT_TABLE[0], AT_TABLE[1], FACE.left),
  orbit(74, 150, C_TB, [22, 14], TH0, Math.PI / 2 + 2 * Math.PI),
  run(150, 164, [TB.x, TB.y + 14], [-66, -8]),
  stay(165, 171, 80, 3, FACE.left),
  run(172, 190, [68, 3], [1.5, 3]),
  stay(191, 250, 1.5, 3, FACE.left),
  run(252, 266, [1.5, 3], [0, 0], false, 0.6),
  stay(268, 276, 0, 0, 0)
]);
var trickMonkey = pathLanes(
  [
    stay(0, 48, 0, 0, 0),
    { a: 50, b: 58, at: (u) => ({ x: AT_TABLE[0] + (TB.x + 0.5 - AT_TABLE[0]) * u, y: AT_TABLE[1] + (TB.y - 1 - AT_TABLE[1]) * u, z: TB.top + 14 * Math.sin(u * Math.PI) + (1 - u) * 14, yaw: FACE.right }) },
    stay(59, 69, TB.x + 0.5, TB.y - 1, FACE.usRight, TB.top),
    orbit(72, 110, C_TB, [21, 13], Math.PI / 2 + 0.6, 4.3),
    { a: 111, b: 126, at: (u) => ({ x: TB.x + 21 * Math.cos(4.3) * (1 - u), y: TB.y + 13 * Math.sin(4.3) + (13 - 13 * Math.sin(4.3)) * u, z: TB.top * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (u < 0.85 ? 1 : (1 - u) / 0.15) + 6 * Math.sin(u * Math.PI), yaw: FACE.us }) },
    stay(127, 139, TB.x, TB.y + 13, FACE.us),
    run(140, 152, [TB.x, TB.y + 13], [-64, -8]),
    stay(153, 163, 80, 2, FACE.left),
    run(164, 184, [64, 2], [-13.5, 2.5]),
    stay(185, 247, -13.5, 2.5, FACE.right),
    run(248, 258, [-13.5, 2.5], [-10.5, 2.5], false, FACE.left),
    { a: 260, b: 268, at: (u) => ({ x: -10.5 + 10.5 * u * u, y: 2.5 - 2.5 * u, z: 22 * Math.sin(u * Math.PI * 0.5) + 8 * Math.sin(u * Math.PI), yaw: 0 }) },
    stay(269, 276, 0, 0, 0)
  ],
  true
);
var RUN = { wheel: 1, pitch: 0.28, lean: 1.2, bambooEar: 1, ...both(-2, 9, 10), earBack: 1, browIn: 0.5 };
var M_RUN = { mOn: 0, mRun: 1 };
var trick = [
  [0, { ...REST }],
  [6, { ...REST, chew: 0, toMouth: 0.3, nod: -0.25, lid: 0.4, smile: 0.6 }],
  [12, { ...ON, bamboo: 1, bambooEar: 1, ...both(4, 7.5, 13), tongueOut: 0.6, mouth: 0.2, smile: 0.8, lookX: -0.4 }],
  [24, { ...ON, bamboo: 1, bambooEar: 1, gait: 1, ...both(5, 6, 16), lookX: -0.3, mWink: 1, mSmirk: 1 }],
  [36, { ...ON, bamboo: 1, bambooEar: 1, gait: 1, ...both(5, 6, 16), mSmirk: 1 }],
  // lifts the lid, licks his lips
  [40, { ...ON, bamboo: 1, bambooEar: 1, lean: 1, pitch: 0.12, ...hand("L", 7.4, -2.6, 19.5), ...hand("R", 5, 6, 14), tongueOut: 1, mouth: 0.3, lookX: 0.2, lookY: -0.5, mSmirk: 1 }],
  [48, { ...ON, bamboo: 1, bambooEar: 1, lean: 1.4, pitch: 0.16, ...hand("L", 6.6, -3.4, 23), ...hand("R", 8.2, 1.6, 17.6), tongueOut: 1, mouth: 0.3, lid: 0.5, smile: 1, lookY: -0.6, mBrowUp: 1, mSmirk: 1 }],
  // Шустрик leaps onto the table and snatches the bun from under the paw
  [52, { bamboo: 1, bambooEar: 1, lean: 1.4, pitch: 0.16, ...hand("L", 6.6, -3.4, 23), ...hand("R", 8.4, 1.4, 17.2), tongueOut: 1, lid: 0.6, smile: 1, ...M_RUN, mRun: 0, mJump: 1, ...mBoth(1.6, 2.4, 3) }],
  [58, { bamboo: 1, bambooEar: 1, lean: 1.4, pitch: 0.16, ...hand("L", 6.6, -3.4, 23), ...hand("R", 8.4, 1.4, 16.6), tongueOut: 1, lid: 0.6, smile: 1, mOn: 0, mPitch: 0.5, ...mHand("R", 3.6, 0.6, 0.6), ...mHand("L", 1.6, -2.4, 0), mBun: 0 }],
  [61, { bamboo: 1, bambooEar: 1, lean: 1.2, pitch: 0.12, ...hand("L", 6.6, -3.4, 22), ...hand("R", 8.4, 1.4, 16.4), tongueOut: 0.6, lid: 0.3, mOn: 0, mBun: 1, ...mHand("R", 1.6, 2.2, 3.4), mTongue: 1, mSquint: 0.6, mBrowUp: 1 }],
  [66, { bamboo: 1, bambooEar: 1, lean: 1.1, pitch: 0.1, ...hand("L", 6.6, -3.4, 21), ...hand("R", 7.6, 2.4, 15.6), mOn: 0, mBun: 1, ...mHand("R", 1.6, 2.2, 3.4), ...mHand("L", 1.2, -0.6, 4.8), mTongue: 1, mSquint: 0.7, mBrowUp: 1 }],
  // he freezes: the eyes pop, the brows fly up
  [68, { bamboo: 1, bambooEar: 1, pop: 1, browUp: 1, mouth: 0.7, earFlap: 1, sqz: 0.1, ...both(5, 9, 18), mOn: 0, mBun: 1, ...mHand("R", 1.6, 2.2, 3.4), mTongue: 1, mSquint: 0.7 }],
  [72, { bamboo: 1, bambooEar: 1, pop: 0.8, browIn: 1, mouth: 0.3, ...both(5, 9, 14), mOn: 0, mBun: 1, ...mHand("R", 1.6, 2.2, 3.4), mPop: 0.6, mBrowUp: 1 }],
  // the chase
  [76, { bamboo: 1, ...RUN, mouth: 0.6, ...M_RUN, mBun: 1, ...mHand("R", 1.2, 2, 2.6), mSquint: 0.5, mMouth: 0.8 }],
  [110, { bamboo: 1, ...RUN, mouth: 0.6, teeth: 1, ...M_RUN, mBun: 1, ...mHand("R", 1.2, 2, 2.6), mMouth: 1 }],
  [116, { bamboo: 1, ...RUN, mouth: 0.6, ...M_RUN, mRun: 0.3, mBun: 1, mJump: 1, ...mHand("R", 1.2, 2, 3), mMouth: 1 }],
  [126, { bamboo: 1, ...RUN, mouth: 0.8, tongueOut: 0.8, ...M_RUN, mRun: 0, mBun: 1, ...mHand("R", 1.2, 2, 2.6), mTongue: 1, mSquint: 0.6 }],
  [139, { bamboo: 1, ...RUN, pitch: 0.18, mouth: 0.9, tongueOut: 1, lid: 0.3, ...M_RUN, mRun: 0, mBun: 1, ...mHand("R", 1.2, 2, 2.6), ...mHand("L", 1, -0.5, 4.6), mTongue: 1 }],
  [150, { bamboo: 1, ...RUN, pitch: 0.16, mouth: 0.9, tongueOut: 1, lid: 0.35, ...M_RUN, mBun: 1, ...mHand("R", 1.2, 2, 2.6) }],
  [164, { bamboo: 1, ...RUN, mouth: 0.9, tongueOut: 1, lid: 0.4, ...M_RUN, mBun: 1 }],
  // Шустрик back alone from the right; he giggles at the end of the rug
  [184, { bamboo: 1, ...RUN, mouth: 0.9, tongueOut: 1, lid: 0.4, ...M_RUN, mRun: 0, mBun: 1, mSquint: 0.7, mMouth: 1, ...mHand("L", 1.4, -0.4, 0.2) }],
  [190, { bamboo: 1, ...RUN, pitch: 0.1, mouth: 0.5, lid: 0.2, mOn: 0, mBun: 1, mPitch: 0.4, ...mHand("L", 2.6, -1.4, -2.6), mSquint: 0.7, mMouth: 1 }],
  // the rug is yanked: feet up, he hangs in the air
  [194, { bamboo: 1, bambooEar: 1, ...LIE, lift: 9, legsUp: 1, pop: 0.8, browUp: 1, mouth: 0.7, ...both(1, 9.5, 26), mOn: 0, mBun: 1, mPitch: -0.3, mLean: -1, ...mHand("L", 3, -1.6, -1.6), mMouth: 1 }],
  [198, { bamboo: 1, bambooEar: 1, ...LIE, lift: 16, legsUp: 1, pop: 0.6, browUp: 0.8, ...both(0, 9.8, 34), lookY: 0.6, mOn: 0, mBun: 1, mPop: 0.5, mBrowUp: 1 }],
  [204, { bamboo: 1, bambooEar: 1, ...LIE, lift: 17, legsUp: 1, pop: 0.2, browSad: 0.6, ...both(0, 9.8, 34), lookY: 0.8, lookX: 0.4, gaze: 0.2, mOn: 0, mBun: 1, mPop: 0.4 }],
  [206, { bamboo: 1, bambooEar: 1, ...LIE, lift: 17, legsUp: 1, blink: 1, browSad: 0.6, ...both(0, 9.8, 34), gaze: 0.2, mOn: 0, mBun: 1 }],
  [208, { bamboo: 1, bambooEar: 1, ...LIE, lift: 17, legsUp: 1, browSad: 0.8, wavy: 1, ...both(0, 9.8, 34), lookY: 0.8, lookX: 0.4, gaze: 0.2, mOn: 0, mBun: 1 }],
  [212, { bamboo: 1, bambooEar: 1, ...LIE, lift: 16, legsUp: 1, pop: 0.5, browUp: 1, mouth: 0.6, ...both(0, 9.8, 32), mOn: 0, mBun: 1 }],
  // flat on his back: squash; the bun jumps out of Шустрик's hands into his mouth
  [216, { bamboo: 1, bambooEar: 1, ...LIE, sqz: -0.18, sqx: 0.1, sqy: 0.1, lid: 0.6, mouth: 0.4, ...both(3, 10, 8), earFlap: 1, mOn: 0, mBun: 1, mPop: 0.8, mJump: 1.5 }],
  [218, { bamboo: 1, bambooEar: 1, ...LIE, lid: 0.3, mouth: 0.8, ...both(3, 10, 8), mOn: 0, mBun: 0, mPop: 0.6, ...mBoth(2.4, 2.2, 2.8), mMouth: 0.8 }],
  [226, { bamboo: 1, bambooEar: 1, ...LIE, mouth: 1, wide: 1, browUp: 1, lookX: 0.6, ...both(3, 9, 9), mOn: 0, ...mBoth(2.6, 2.4, 3.6), mMouth: 1, mPop: 0.5 }],
  [230, { bamboo: 1, bambooEar: 1, ...LIE, chew: 1, lid: 1, smile: 1, ...both(6, 6, 10), mOn: 0, mPop: 0.6, mBrowUp: 1, mMouth: 0.6 }],
  [234, { bamboo: 1, bambooEar: 1, ...LIE, chew: 1, lid: 1, smile: 1, ...both(6, 6, 10), mOn: 0, ...mHand("R", 1.6, 0.4, 4.6), mShut: 1, mBrowSad: 1 }],
  [240, { bamboo: 1, bambooEar: 1, ...LIE, chew: 1, lid: 1, smile: 1, ...both(6, 6, 10), mOn: 0, mSit: 1, ...mBoth(1.4, 0.6, 1.2), mBrowIn: 1, mShut: 0.4 }],
  [247, { bamboo: 1, bambooEar: 1, ...LIE, chew: 1, lid: 1, smile: 1, ...both(6, 6, 10), mOn: 0, mSit: 1, ...mBoth(1.4, 0.6, 1.2), mBrowIn: 1, mShut: 0.4, mGaze: 0.5 }],
  // Шустрик drags the rug back; Пончик sits up, stands, takes his bamboo
  [250, { bamboo: 1, bambooEar: 1, ...LIE, chew: 1, lid: 0.8, smile: 1, ...both(6, 6, 10), mOn: 0, mLean: -1.4, mPitch: -0.3, ...mBoth(-1.6, 1.6, -1.4), mBrowIn: 1 }],
  [256, { bamboo: 1, bambooEar: 1, sit: 1, chew: 1, lid: 0.5, smile: 1, ...both(7.4, 5.2, 9.4), mOn: 0, mLean: -1.4, mPitch: -0.3, ...mBoth(-1.6, 1.6, -1.4), mBrowIn: 1 }],
  [262, { bamboo: 1, bambooEar: 1, crouch: 1, chew: 1, smile: 0.8, lookX: -0.4, mOn: 0, mJump: 1, ...mBoth(1.6, 2.4, 3) }],
  [268, { ...REST, mOn: 0.8, ...mBoth(1.6, 2, 1) }],
  [276, { ...REST }]
];
var TUBX = KITCHEN.tub.x;
var TUBY = KITCHEN.tub.y;
var AT_TUB = [10, -36];
var FACE_TUB = Math.atan2(KITCHEN.tub.y - AT_TUB[1], KITCHEN.tub.x - AT_TUB[0]) - 1;
var BR = KITCHEN.barrel;
var OUT_BR = [-28.5, 9];
var trickBPanda = pathLanes([
  stay(0, 10, 0, 0, 0),
  run(10, 34, [0, 0], AT_TUB),
  stay(36, 66, AT_TUB[0], AT_TUB[1], FACE_TUB),
  stay(72, 82, AT_TUB[0], AT_TUB[1], FACE.us),
  stay(84, 110, AT_TUB[0], AT_TUB[1], FACE.us),
  stay(112, 118, AT_TUB[0], AT_TUB[1], FACE_TUB),
  stay(124, 156, AT_TUB[0], AT_TUB[1], FACE.us),
  { a: 158, b: 197, at: (u) => ({ x: AT_TUB[0] + (BR.x - AT_TUB[0]) * smoothU(u), y: AT_TUB[1] + (BR.y - AT_TUB[1]) * smoothU(u), yaw: FACE.us }) },
  stay(198, 233, BR.x, BR.y, FACE.us),
  { a: 234, b: 240, at: (u) => ({ x: BR.x + (OUT_BR[0] - BR.x) * u, y: BR.y + (OUT_BR[1] - BR.y) * u, yaw: FACE.us }) },
  stay(241, 252, OUT_BR[0], OUT_BR[1], FACE.us),
  run(252, 264, OUT_BR, [0, 0]),
  stay(265, 276, 0, 0, 0)
]);
function smoothU(u) {
  return u * u * (3 - 2 * u);
}
var M_WATCH = [12, -22];
var M_BR = [-11, 19];
var trickBMonkey = pathLanes(
  [
    stay(0, 106, 0, 0, 0),
    { a: 108, b: 118, at: (u) => ({ x: AT_TUB[0] + 7.2 * u + 4 * Math.sin(u * Math.PI), y: AT_TUB[1] + 8.4 * Math.sin(u * Math.PI / 2) + 6 * Math.sin(u * Math.PI), z: 30 * (1 - u) + 10 * Math.sin(u * Math.PI), yaw: FACE.left }) },
    stay(119, 144, AT_TUB[0] + 7.2, AT_TUB[1] + 8.4, FACE.left),
    { a: 146, b: 154, at: (u) => ({ x: AT_TUB[0] + 7.2 + (M_WATCH[0] - AT_TUB[0] - 7.2) * u, y: AT_TUB[1] + 8.4 + (M_WATCH[1] - AT_TUB[1] - 8.4) * u, z: 5 * Math.sin(u * Math.PI), yaw: FACE.usLeft }) },
    stay(155, 196, M_WATCH[0], M_WATCH[1], FACE.us),
    run(198, 214, M_WATCH, M_BR),
    stay(216, 261, M_BR[0], M_BR[1], FACE.left),
    // climbs up round his back, clear of the big head, and drops into the seat
    { a: 262, b: 273, at: (u) => ({ x: M_BR[0] * (1 - u * u), y: M_BR[1] * (1 - u) ** 2 - 16 * Math.sin(u * Math.PI), z: 31 * Math.sin(u * Math.PI * 0.5) + 10 * Math.sin(u * Math.PI), yaw: 0 }) },
    stay(274, 276, 0, 0, 0)
  ],
  true
);
var HOLD_UP = (dz) => both(1.4, 10.8, 21 + dz);
var PULL = (dz = 0, x = 7.2) => both(x, 3.2, 16.5 + dz);
var trick_b = [
  [0, { ...REST }],
  [6, { ...REST, chew: 0, toMouth: 0.4, nod: -0.4, lookY: 0.8, lookX: 0.5, browUp: 0.6, smile: 0.6 }],
  [10, { ...ON, bamboo: 1, bambooEar: 1, nod: -0.3, lookY: 0.7, smile: 0.7, tongueOut: 0.4, ...both(4, 7.5, 13) }],
  [22, { ...ON, bamboo: 1, bambooEar: 1, gait: 1, ...both(5, 7, 14), lookY: 0.6 }],
  [34, { ...ON, bamboo: 1, bambooEar: 1, gait: 1, ...both(5, 7, 14) }],
  // reaches up on tiptoe, can't; two jumps, the second catches the stalk
  [40, { ...ON, bamboo: 1, bambooEar: 1, lift: 1.2, ...HOLD_UP(1.2), nod: -0.4, ...mBoth(1, 3.3, -1), mLookY: 0.6 }],
  [46, { ...ON, bamboo: 1, bambooEar: 1, lift: 1.4, ...HOLD_UP(1.4), nod: -0.45, sqz: 0.08 }],
  [49, { ...ON, bamboo: 1, bambooEar: 1, crouch: 2, sqz: -0.12, ...both(3, 8, 14) }],
  [53, { ...ON, bamboo: 1, bambooEar: 1, jump: 6, air: 1, ...HOLD_UP(6), sqz: 0.12, nod: -0.4 }],
  [57, { ...ON, bamboo: 1, bambooEar: 1, crouch: 2, sqz: -0.14, ...both(3, 8, 14), browIn: 0.6 }],
  [61, { ...ON, bamboo: 1, bambooEar: 1, jump: 9, air: 1, ...HOLD_UP(9), sqz: 0.14, nod: -0.4, browIn: 0.8 }],
  [66, { ...ON, bamboo: 1, bambooEar: 1, crouch: 1.5, pitch: -0.15, ...PULL(-1.5, 6.6), browIn: 0.8, mouth: 0.4 }],
  // turns to us with the shoot in front of his nose, licks his lips, opens wide — it slips
  [72, { ...ON, bamboo: 1, bambooEar: 1, ...PULL(), smile: 1, tongueOut: 0.8, lid: 0.4 }],
  [78, { ...ON, bamboo: 1, bambooEar: 1, ...PULL(0.4, 7.4), mouth: 1, wide: 1, lid: 0.7, mBrowUp: 1, mPop: 0.4 }],
  [81, { ...ON, bamboo: 1, bambooEar: 1, ...hand("R", 7, 3.4, 16), ...hand("L", 7.4, -2.6, 18.6), mouth: 1, pop: 0.6, browUp: 1 }],
  // SMACK: the face pressed flat with a red welt, he spins like a top
  [83, { ...ON, bamboo: 1, bambooEar: 1, flatFace: 1, welt: 1, sqz: -0.1, pitch: -0.2, ...both(1, 10, 18), lid: 1, wavy: 1, earFlap: 1, mOn: 0.6, mPop: 1, mJump: 2 }],
  [90, { ...ON, bamboo: 1, bambooEar: 1, flatFace: 0.8, welt: 1, twist: 6.28, ...both(1, 10.5, 16), dizzy: 1, wavy: 1, tongueOut: 0.6, ...mBoth(0.6, 3.4, 0.4), mPop: 0.6 }],
  [100, { ...ON, bamboo: 1, bambooEar: 1, flatFace: 0.3, welt: 1, twist: 12.57, ...both(2, 10, 14), dizzy: 1, wavy: 1, tongueOut: 0.8, tilt: 0.2, ...mBoth(0.6, 3.4, 0.4) }],
  [106, { ...ON, bamboo: 1, bambooEar: 1, welt: 0.8, twist: 12.57, ...both(4, 9, 12), dizzy: 1, wavy: 1, tilt: -0.15 }],
  // shakes it off, determined; Шустрик hops down
  [110, { ...ON, bamboo: 1, bambooEar: 1, welt: 0.7, twist: 12.57, gaze: 0.3, browIn: 1, ...both(5, 8, 13), mOn: 0.5, mJump: 1 }],
  [112, { bamboo: 1, bambooEar: 1, welt: 0.6, twist: 12.57, gaze: -0.3, browIn: 1, ...both(4, 8, 14), mOn: 0, mJump: 0 }],
  [116, { bamboo: 1, bambooEar: 1, welt: 0.5, twist: 12.57, jump: 7, air: 1, ...HOLD_UP(7), browIn: 1, mOn: 0, mSit: 0.5 }],
  // hugs the bent stalk with arms and legs; Шустрик tickles his heel with the tail tip
  [124, { bamboo: 1, bambooEar: 1, welt: 0.4, twist: 12.57, crouch: 3, ...both(4.4, 2.2, 16), ...foot("L", 3.6, -2.2, 3.4), ...foot("R", 3.6, 2.2, 3.4), browIn: 1, mOn: 0, mSmirk: 1, mSmile: 1, mTail: 0.6 }],
  [132, { bamboo: 1, bambooEar: 1, welt: 0.3, twist: 12.57, crouch: 3, ...both(4.4, 2.2, 16), ...foot("L", 3.6, -2.2, 3.4), ...foot("R", 3.6, 2.2, 3.4), browIn: 0.6, squint: 0.4, mOn: 0, mLean: 1.4, mPitch: 0.5, ...mHand("R", 2.6, 1.2, -2.4), mSmirk: 1, mSmile: 1 }],
  [138, { bamboo: 1, bambooEar: 1, welt: 0.2, twist: 12.57, crouch: 3, ...both(4.4, 2.2, 16), ...foot("L", 3.6, -2.2, 3.4), ...foot("R", 3.2, 2.2, 4.4), squint: 0.8, mouth: 0.6, browSad: 0.6, mOn: 0, mLean: 1.4, mPitch: 0.5, ...mHand("R", 2.6, 1.6, -2.2), mSmirk: 1 }],
  [143, { bamboo: 1, bambooEar: 1, welt: 0.1, twist: 12.57, crouch: 2.6, roll: 0.15, ...both(4.4, 2.6, 16.4), ...foot("L", 3.6, -2.2, 3.4), ...foot("R", 3, 2.2, 5), lid: 1, mouth: 1, smile: 1, mOn: 0, mLean: 1.4, mPitch: 0.5, ...mHand("R", 2.6, 1.2, -2.4), mSquint: 0.8, mMouth: 1 }],
  // lets go: the stalk catapults him up and out over the top of the frame
  [146, { bamboo: 1, bambooEar: 1, twist: 12.57, crouch: 2, sqz: -0.18, sqx: 0.08, sqy: 0.08, ...both(3, 9, 16), pop: 0.6, browUp: 1, mouth: 0.8, mOn: 0, mJump: 2, mTail: -0.8, mPop: 0.8 }],
  [150, { bamboo: 1, bambooEar: 1, overAll: 1, twist: 12.57, lift: 30, air: 1, sqz: 0.4, sqx: -0.18, sqy: -0.18, ...both(0.6, 8.6, 21 + 30), pop: 1, browUp: 1, mouth: 1, mOn: 0, mTail: 0, mPop: 0.7, mBrowUp: 1 }],
  [156, { bamboo: 1, bambooEar: 1, overAll: 1, twist: 12.57, lift: 96, air: 1, sqz: 0.3, ...both(0.6, 8.6, 21 + 96), pop: 1, mouth: 1, mOn: 0, mGaze: 0, mNod: -0.5, ...mHand("R", 2.3, 0.8, 4.3) }],
  [158, { hidden: 1, twist: 12.57, mOn: 0, mNod: -0.55, ...mHand("R", 2.3, 0.8, 4.5), mLookY: 1 }],
  [184, { hidden: 1, twist: 12.57, mOn: 0, mNod: -0.5, ...mHand("R", 2.3, 0.8, 4.5), mLookY: 1, mGaze: -0.3 }],
  // falls back down tumbling, into the barrel
  [186, { bamboo: 1, bambooEar: 1, overAll: 1, twist: 12.57, lift: 80, air: 1, tuck: 1, pitch: 0, ...both(3, 9, 22 + 80), pop: 0.8, browUp: 1, mouth: 0.8, mOn: 0, mPop: 0.6, mLookY: 0.8 }],
  [192, { bamboo: 1, bambooEar: 1, twist: 13.6, lift: 38, air: 1, tuck: 1, pitch: -4.4, ...both(3, 9, 6 + 34), pop: 0.8, mouth: 0.8, mOn: 0, mRun: 1 }],
  [196, { bamboo: 1, bambooEar: 1, twist: 15, lift: 22, air: 1, pitch: -8.2, ...both(2, 9.5, 40), pop: 0.6, mOn: 0, mRun: 1 }],
  // legs kicking out of the barrel (upside down inside it)
  [199, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: 3, air: 1, pitch: -3.14 - 6.28, kick: 1, mOn: 0, mRun: 1 }],
  [202, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: 4, air: 1, pitch: -3.14 - 6.28, kick: -2, mOn: 0, mRun: 1 }],
  [205, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: 3, air: 1, pitch: -3.14 - 6.28, kick: 2, mOn: 0, mRun: 1 }],
  [208, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: 4.6, air: 1, pitch: -3.14 - 6.28, kick: -2, mOn: 0, mRun: 0, mPop: 0.6, mBrowUp: 1 }],
  // goes right under, turns over down there where nobody sees it
  [211, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: 3.6, air: 1, pitch: -3.14 - 6.28, kick: 2, mOn: 0, mPop: 0.6 }],
  [214, { bamboo: 1, bambooEar: 1, clipZ: BR.h, twist: 15.71, lift: -20, air: 1, pitch: -3.14 - 6.28, kick: 1, mOn: 0, mPop: 0.5 }],
  [215, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: -20, air: 1, pitch: -12.57, lid: 0.5, wavy: 1, mOn: 0, mPop: 0.5 }],
  // the head pops out under a ladle and spits a jet of water
  [219, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: 3.4, air: 1, pitch: -12.57, lid: 0.5, wavy: 1, mOn: 0, mPop: 0.4 }],
  [221, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: 2.2, air: 1, pitch: -12.57, lid: 0.4, mouth: 0.3, browSad: 0.6, mOn: 0 }],
  [222, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: 2.2, air: 1, pitch: -12.57, lid: 0.4, mouth: 0.5, wide: -0.6, browSad: 0.8, mOn: 0, mMouth: 0.8, mSquint: 0.5 }],
  [230, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: 2.2, air: 1, pitch: -12.57, lid: 0.3, mouth: 0.1, browSad: 0.6, mOn: 0, mMouth: 1, mSquint: 0.7 }],
  // climbs out, shakes himself — Шустрик gets soaked
  [233, { bamboo: 1, bambooEar: 1, ladleHat: 1, clipZ: BR.h, twist: 12.57, lift: 0.6, air: 1, pitch: -12.57, lid: 0.3, browIn: 0.5, mOn: 0, mMouth: 0.8 }],
  [236, { bamboo: 1, bambooEar: 1, ladleHat: 1, twist: 12.57, jump: 16, air: 1, tuck: 0.8, pitch: -12.57, ...both(2, 9, 34), mOn: 0, mMouth: 0.6 }],
  [238, { bamboo: 1, bambooEar: 1, ladleHat: 1, twist: 12.57, jump: 13, air: 1, tuck: 0.5, pitch: -12.57, ...both(2, 9.6, 34), mOn: 0, mMouth: 0.4 }],
  [241, { bamboo: 1, bambooEar: 1, ladleHat: 1, twist: 12.57, crouch: 1.5, sqz: -0.12, pitch: -12.57, ...both(4, 9, 12), mOn: 0 }],
  [243, { bamboo: 1, bambooEar: 1, twist: 12.57 + 0.5, pitch: -12.57, lid: 1, vib: 1, earFlap: 1, ...both(3, 10, 14), mOn: 0, mPop: 0.4 }],
  [245, { bamboo: 1, bambooEar: 1, twist: 12.57 - 0.5, pitch: -12.57, lid: 1, vib: 1, earFlap: 1, ...both(3, 10, 14), mOn: 0, mWet: 1, mPop: 0.8, mBrowUp: 1 }],
  [247, { bamboo: 1, bambooEar: 1, twist: 12.57 + 0.5, pitch: -12.57, lid: 1, vib: 1, earFlap: 1, ...both(3, 10, 14), mOn: 0, mWet: 1, mBrowIn: 1 }],
  [250, { bamboo: 1, bambooEar: 0.5, twist: 12.57, pitch: -12.57, smile: 0.8, toMouth: 1, mOn: 0, mWet: 1, mBrowIn: 1, ...mBoth(1.4, 0.6, 1.2) }],
  // home munching the shoot; Шустрик shakes himself dry and climbs aboard
  [254, { ...REST, twist: 12.57, pitch: -12.57, gait: 1, mOn: 0, mWet: 1, mBrowIn: 1, ...mBoth(1.4, 0.6, 1.2) }],
  [258, { ...REST, twist: 12.57, pitch: -12.57, gait: 1, mOn: 0, mWet: 1, mTwist: 0.6, mBrowIn: 0.5 }],
  [260, { ...REST, twist: 12.57, pitch: -12.57, gait: 1, mOn: 0, mWet: 0, mTwist: -0.6, mShut: 1 }],
  [262, { ...REST, twist: 12.57, pitch: -12.57, gait: 1, mOn: 0, mTwist: 0, mSmirk: 1 }],
  [270, { ...REST, twist: 12.57, pitch: -12.57, gait: 0, mOn: 0.7, ...mBoth(1.6, 2, 1) }],
  [276, { ...REST, twist: 12.57, pitch: -12.57 }]
];
var AT_JAR = [9, -38.5];
var DOOR_HIT = [-7, -37];
var TABLE_HIT = [-5, -24.5];
var TUG = [-4, -2];
var M_SIDE = [21, -29];
var M_ROLL = [16, -22];
var M_TUG0 = 17.5;
var M_TUG1 = 21;
var M_OUT = [33.5, 15];
var M_WAIT = [22, 10];
var trickCPanda = pathLanes([
  stay(0, 6, 0, 0, 0),
  run(8, 20, [0, 0], AT_JAR),
  stay(21, 40, AT_JAR[0], AT_JAR[1], FACE.away),
  // blind: a step toward us, a turn, and straight into the door
  run(40, 50, AT_JAR, [1, -30]),
  run(51, 62, [1, -30], DOOR_HIT),
  // bounced back off the door, staggering backwards; his hip bumps the table
  run(63, 74, DOOR_HIT, TABLE_HIT, false, FACE.away),
  stay(75, 92, TABLE_HIT[0], TABLE_HIT[1], FACE.away),
  // wanders blind to the middle of the floor
  run(93, 104, TABLE_HIT, [2, -14]),
  run(105, 116, [2, -14], TUG),
  stay(118, 244, TUG[0], TUG[1], FACE.right),
  run(246, 258, TUG, [0, 0]),
  stay(259, 264, 0, 0, 0)
]);
var trickCMonkey = pathLanes(
  [
    stay(0, 17, 0, 0, 0),
    { a: 18, b: 26, at: (u) => ({ x: AT_JAR[0] + (M_SIDE[0] - AT_JAR[0]) * Math.sin(u * Math.PI / 2), y: AT_JAR[1] + (M_SIDE[1] - AT_JAR[1]) * Math.sin(u * Math.PI / 2), z: 30 * (1 - u) + 12 * Math.sin(u * Math.PI), yaw: FACE.usLeft }) },
    stay(27, 70, M_SIDE[0], M_SIDE[1], FACE.usLeft),
    run(71, 76, M_SIDE, M_ROLL, false, FACE.us),
    stay(77, 106, M_ROLL[0], M_ROLL[1], FACE.us),
    run(107, 118, M_ROLL, [M_TUG0, TUG[1]]),
    { a: 119, b: 159, at: (u) => ({ x: M_TUG0 + (M_TUG1 - M_TUG0) * u, y: TUG[1], z: 0, yaw: FACE.left }) },
    // the pop: flies backward into the flour sack
    { a: 160, b: 166, at: (u) => ({ x: M_TUG1 + (KITCHEN.sack.x - M_TUG1) * u, y: TUG[1] + (KITCHEN.sack.y - TUG[1]) * u, z: 6 + 12 * Math.sin(u * Math.PI), yaw: FACE.left }) },
    stay(167, 175, KITCHEN.sack.x, KITCHEN.sack.y, FACE.us, 4),
    run(176, 184, [KITCHEN.sack.x, KITCHEN.sack.y], M_OUT, false, FACE.us),
    stay(185, 208, M_OUT[0], M_OUT[1], FACE.us),
    run(209, 222, M_OUT, M_WAIT),
    stay(223, 250, M_WAIT[0], M_WAIT[1], FACE.left),
    // hops up onto the head as Пончик comes home
    { a: 251, b: 258, at: (u) => ({ x: M_WAIT[0] * (1 - u), y: M_WAIT[1] * (1 - u) - 4 * Math.sin(u * Math.PI), z: 34 * Math.sin(u * Math.PI / 2) + 8 * Math.sin(u * Math.PI), yaw: 0 }) },
    stay(259, 264, 0, 0, 0, 34)
  ],
  true
);
var JAR_PAWS = (dz = 0) => both(0.8, 11.4, 21.5 + dz);
var BLIND = (k = 0) => ({ ...hand("R", 7.6, 4.8 + k, 13.2 + k), ...hand("L", 7.6, -4.8 + k, 13.2 - k) });
var LAUGH = (k) => ({ mMouth: 1, mSquint: 1, mSmile: 1, mPitch: 0.45 + 0.15 * k, mLean: 0.6, ...mHand("R", 1.2, 2.2, -1.2), ...mHand("L", 1.6, -1.4, 0.6 + k) });
var ROLL = (k) => ({ mMouth: 1, mSquint: 1, mSmile: 1, mPitch: -1.45, mTwist: 0.5 * k, ...mHand("R", 1, 2, -0.4), ...mHand("L", 1, -2, -0.4), ...mFoot("L", 1.4, -1.4, -1.2 + k), ...mFoot("R", 1.4, 1.4, -1.2 - k) });
var TUGK = (neck, k) => ({
  jar: 1,
  bamboo: 1,
  bambooEar: 1,
  sit: 1,
  pitch: 1.25 + 0.04 * k,
  neck,
  sqx: 0.04 * k,
  ...hand("R", 6.5, 8.5, 1.5 + k),
  ...hand("L", 6.5, -8.5, 1.5 - k),
  mOn: 0,
  mLean: -1.5 - 0.2 * k,
  mPitch: -0.45 - 0.1 * k,
  ...mBoth(3.4, 0.9, 1.6),
  ...mFoot("L", 2.4, -1.4, -3),
  ...mFoot("R", 1.8, 1.4, -3),
  mSquint: 1,
  mMouth: 0.4,
  mBrowIn: 1
});
var trick_c = [
  [0, { ...REST }],
  // sniffs: the nose goes up, the eyes half shut, a dreamy smile
  [4, { ...REST, chew: 0, toMouth: 0.4, nod: -0.35, lookY: 0.8, lid: 0.45, smile: 0.6, mGaze: 0.3 }],
  [8, { ...ON, bamboo: 1, bambooEar: 1, nod: -0.3, lid: 0.4, smile: 0.9, tongueOut: 0.4, gait: 1, ...mBoth(1, 3.3, -1) }],
  [16, { ...ON, bamboo: 1, bambooEar: 1, nod: -0.2, smile: 0.9, gait: 1, mJump: 1, mBrowUp: 1 }],
  // Шустрик hops off; Пончик takes the jar off the bench and lifts it
  [18, { ...ON, bamboo: 1, bambooEar: 1, gait: 1, ...both(6.6, 3.4, 13), mJump: 1.5 }],
  [20, { bamboo: 1, bambooEar: 1, ...both(7, 3.2, 12), mOn: 0.5, mJump: 0 }],
  [22, { bamboo: 1, bambooEar: 1, lift: 0.6, ...both(6.8, 4.2, 18.6), sqz: 0.08, mOn: 0, mPop: 0.5, mBrowUp: 1 }],
  // head in: the jar slams down, squash
  [24, { bamboo: 1, bambooEar: 1, jar: 1, crouch: 1.2, sqz: -0.14, sqx: 0.07, sqy: 0.07, ...JAR_PAWS(-1), mOn: 0, mSmirk: 1 }],
  // stuck: he tugs and twists, it won't come off
  [27, { bamboo: 1, bambooEar: 1, jar: 1, lift: 0.8, twist: 0.45, sqz: 0.1, ...JAR_PAWS(0.8), mOn: 0, mSmirk: 1, mSmile: 0.6 }],
  [30, { bamboo: 1, bambooEar: 1, jar: 1, crouch: 0.8, twist: -0.45, sqz: -0.08, ...JAR_PAWS(-0.6), vib: 0.4, mOn: 0, ...mHand("R", 1.4, 1, 1.6) }],
  [33, { bamboo: 1, bambooEar: 1, jar: 1, lift: 1, twist: 0.5, sqz: 0.12, ...JAR_PAWS(1), mOn: 0, ...mHand("R", 1.4, 1, 1.7), mSmile: 1 }],
  [36, { bamboo: 1, bambooEar: 1, jar: 1, crouch: 1, twist: -0.5, sqz: -0.1, ...JAR_PAWS(-0.8), vib: 0.5, mOn: 0, mSmirk: 1 }],
  [39, { bamboo: 1, bambooEar: 1, jar: 1, roll: 0.1, ...JAR_PAWS(0), mOn: 0, mSmirk: 1 }],
  // blind walk, arms out
  [42, { bamboo: 1, bambooEar: 1, jar: 1, gait: 1, roll: -0.1, ...BLIND(0.6), mOn: 0, mSmirk: 1, mSmile: 0.6 }],
  [48, { bamboo: 1, bambooEar: 1, jar: 1, gait: 1, roll: 0.1, ...BLIND(-0.6), mOn: 0, ...mHand("R", 1.4, 1, 1.6) }],
  [54, { bamboo: 1, bambooEar: 1, jar: 1, gait: 1, roll: -0.1, ...BLIND(0.6), mOn: 0, ...mHand("R", 1.4, 1, 1.7), mSmile: 1 }],
  [60, { bamboo: 1, bambooEar: 1, jar: 1, gait: 1, roll: 0.06, ...BLIND(-0.3), mOn: 0, mSmirk: 1 }],
  // BONK on the door: squash, the whole of him rings
  [62, { bamboo: 1, bambooEar: 1, jar: 1, pitch: -0.18, sqz: -0.16, sqx: 0.08, sqy: 0.08, vib: 1, ...both(3, 10, 13), mOn: 0, mPop: 0.6 }],
  [65, { bamboo: 1, bambooEar: 1, jar: 1, pitch: -0.3, lean: -1, vib: 0.7, ...hand("R", -1, 10, 22), ...hand("L", 5, -9, 11), gait: 1, mOn: 0, ...LAUGH(0) }],
  [69, { bamboo: 1, bambooEar: 1, jar: 1, pitch: -0.22, roll: 0.15, vib: 0.3, ...hand("R", 5, 9, 11), ...hand("L", -1, -10, 22), gait: 1, mOn: 0, ...LAUGH(1) }],
  // backs into the table: thump, the steamers jump
  [74, { bamboo: 1, bambooEar: 1, jar: 1, pitch: -0.1, sqz: -0.1, vib: 0.6, ...both(2, 9.5, 14), mOn: 0, ...LAUGH(0) }],
  [78, { bamboo: 1, bambooEar: 1, jar: 1, ...both(2, 9.5, 14), mOn: 0, ...ROLL(1) }],
  // bom! the first lid
  [80, { bamboo: 1, bambooEar: 1, jar: 1, crouch: 1.6, sqz: -0.16, sqx: 0.08, sqy: 0.08, vib: 1, ...JAR_PAWS(-1.6), mOn: 0, ...ROLL(-1) }],
  [84, { bamboo: 1, bambooEar: 1, jar: 1, roll: 0.1, ...JAR_PAWS(0), vib: 0.3, mOn: 0, ...ROLL(1) }],
  // bom! the second
  [86, { bamboo: 1, bambooEar: 1, jar: 1, crouch: 1.8, sqz: -0.18, sqx: 0.09, sqy: 0.09, vib: 1, ...JAR_PAWS(-1.8), mOn: 0, ...ROLL(-1) }],
  [90, { bamboo: 1, bambooEar: 1, jar: 1, roll: -0.16, ...both(4, 10, 12), vib: 0.3, mOn: 0, ...ROLL(1) }],
  [94, { bamboo: 1, bambooEar: 1, jar: 1, roll: 0.14, gait: 1, ...BLIND(0.5), mOn: 0, ...ROLL(-1) }],
  [100, { bamboo: 1, bambooEar: 1, jar: 1, roll: -0.12, gait: 1, ...BLIND(-0.5), mOn: 0, ...ROLL(1) }],
  [106, { bamboo: 1, bambooEar: 1, jar: 1, roll: 0.1, gait: 1, ...BLIND(0.5), mOn: 0, mPitch: 0, mMouth: 0.4, mSmile: 0.8, mBrowUp: 0.6 }],
  [112, { bamboo: 1, bambooEar: 1, jar: 1, roll: -0.08, gait: 1, ...BLIND(-0.4), mOn: 0, mRun: 1, mSmile: 0.6 }],
  // sits down; Шустрик grabs the jar
  [118, { bamboo: 1, bambooEar: 1, jar: 1, sit: 1, pitch: 0.5, sqz: -0.1, ...both(3, 9, 6), mOn: 0, mRun: 0, ...mBoth(3.2, 0.9, 1.8) }],
  [124, TUGK(0.6, 1)],
  [130, TUGK(1.6, -1)],
  [136, TUGK(1.2, 1)],
  [142, TUGK(2.4, -1)],
  [148, TUGK(2, 1)],
  [154, TUGK(3.2, -1)],
  [158, { ...TUGK(3.8, 1), vib: 0.6, mBrowIn: 0, mPop: 0.3 }],
  // POP: the jar flies off, he falls back on his bottom in honey up to the ears
  [160, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, pitch: -0.75, neck: 0, sqz: 0.18, sqx: -0.08, sqy: -0.08, legsUp: 0.5, air: 0.5, ...both(1, 10, 22), pop: 1, browUp: 1, mouth: 0.8, mOn: 0, mPop: 1, mBrowUp: 1, mPitch: -0.6, mLean: -1 }],
  [164, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, pitch: -0.2, sqz: -0.12, sqx: 0.06, sqy: 0.06, ...both(3, 9, 9), pop: 0.6, mouth: 0.5, mOn: 0, mPitch: -1, mFlour: 1 }],
  [168, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, ...both(3, 9, 9), lid: 0.4, smile: 0.4, mOn: 0, mFlour: 1 }],
  // licks the honey off his paw, delighted
  [174, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, ...hand("R", 6.4, 2.6, 15.5), ...hand("L", 3, -9, 9), tongueOut: 1, lid: 0.6, smile: 1, mOn: 0, mFlour: 1, mShut: 0.6 }],
  [180, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, ...hand("R", 6.2, 2.6, 16.5), ...hand("L", 3, -9, 9), tongueOut: 0.6, chew: 1, lid: 0.7, smile: 1, mOn: 0, mFlour: 1, mBlink: 1 }],
  [184, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, ...hand("R", 6.4, 2.6, 15.5), ...hand("L", 3, -9, 9), tongueOut: 1, lid: 0.6, smile: 1, mOn: 0, mFlour: 1, mShut: 0.5 }],
  [190, { bamboo: 1, bambooEar: 1, honey: 0.9, sit: 1, ...hand("L", 6.4, -2.6, 15.5), ...hand("R", 3, 9, 9), tongueOut: 1, lid: 0.6, smile: 1, mOn: 0, mFlour: 1, mBlink: 1 }],
  [198, { bamboo: 1, bambooEar: 1, honey: 0.85, sit: 1, ...hand("L", 6.2, -2.6, 16.5), ...hand("R", 3, 9, 9), tongueOut: 0.6, chew: 1, lid: 0.7, smile: 1, mOn: 0, mFlour: 1, mBrowIn: 0.6 }],
  [206, { bamboo: 1, bambooEar: 1, honey: 0.8, sit: 1, ...both(3, 9, 9), lid: 0.5, smile: 1, mOn: 0, mFlour: 1, mBrowIn: 0.8 }],
  // licks the honey off his nose: tongue up, cross-eyed
  [214, { bamboo: 1, bambooEar: 1, honey: 0.7, sit: 1, ...both(3, 9, 9), tongueOut: 1, nod: -0.15, lookY: -1, lookX: 0, squint: 0.3, mOn: 0, mFlour: 1, mBrowIn: 0.8 }],
  [222, { bamboo: 1, bambooEar: 1, honey: 0.55, sit: 1, ...both(3, 9, 9), tongueOut: 1, nod: -0.2, lookY: -1, squint: 0.3, mOn: 0, mFlour: 1 }],
  [230, { bamboo: 1, bambooEar: 1, honey: 0.4, sit: 1, ...both(3, 9, 9), tongueOut: 0.8, nod: -0.1, lookY: -0.8, mOn: 0, mFlour: 1, mSquint: 0.6, mMouth: 0.4 }],
  // Шустрик sneezes a cloud of flour
  [236, { bamboo: 1, bambooEar: 1, honey: 0.3, sit: 1, ...both(3, 9, 9), smile: 0.8, mOn: 0, mFlour: 1, mSquint: 1, mMouth: 0.8, mPitch: -0.3, mBrowUp: 1 }],
  [240, { bamboo: 1, bambooEar: 1, honey: 0.25, sit: 1, ...both(3, 9, 9), smile: 0.8, pop: 0.3, mOn: 0, mFlour: 1, mSquint: 1, mMouth: 1, mPitch: 0.5, sqz: 0 }],
  [244, { bamboo: 1, bambooEar: 1, honey: 0.2, ...both(4, 7.5, 13), smile: 0.8, mOn: 0, mFlour: 1, mBlink: 1 }],
  // home; Шустрик shakes the flour off and hops up
  [248, { bamboo: 1, bambooEar: 0.5, honey: 0.12, gait: 1, smile: 0.8, toMouth: 1, mOn: 0, mFlour: 1, mTwist: 0.6 }],
  [250, { bamboo: 1, bambooEar: 0.4, honey: 0.08, gait: 1, smile: 0.8, toMouth: 1, mOn: 0, mFlour: 0, mTwist: -0.6, mJump: 1 }],
  [254, { ...REST, honey: 0.04, gait: 1, mOn: 0, mJump: 0, ...mBoth(1.6, 2, 1) }],
  [258, { ...REST, gait: 0, mOn: 0.2, ...mBoth(1.6, 2, 1) }],
  [264, { ...REST }]
];
var M_F2 = [21, 8];
var KNIGHT = {
  ...F2,
  pitch: -0.05,
  gaze: 0.25,
  ...hand("R", 2.8, 9.8, 12.4),
  ...hand("L", 6.2, -5.4, 12.2),
  spoonFwd: -0.4,
  spoonOut: 0.45,
  mOn: 0,
  mStick: 1,
  mLid: 1,
  mStickFwd: 0.4,
  mBrowIn: 0.6,
  mSmirk: 0.5,
  ...mHand("R", 2.4, 1.8, 1),
  ...mHand("L", 2.2, -1.6, -0.4)
};
var idle_f2 = [
  [0, { ...KNIGHT }],
  // the helmet slides down over his eyes; he pushes it back up with the spoon hand
  [10, { ...KNIGHT, helmetSlide: 0.35, mGaze: 0.2 }],
  [18, { ...KNIGHT, helmetSlide: 0.75, lid: 0.4, browSad: 0.4, mSmirk: 1 }],
  [24, { ...KNIGHT, helmetSlide: 0.7, ...hand("R", 3, 5.2, 21.5), spoonDown: 0.6, mSmirk: 1, mStickFwd: 0.6 }],
  [30, { ...KNIGHT, helmetSlide: 0.05, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, browIn: 0.8, mStickFwd: 0.4 }],
  [38, { ...KNIGHT, blink: 1 }],
  [41, { ...KNIGHT }],
  [48, { ...KNIGHT }]
];
var phaseM = pathLanes(
  [
    stay(0, 8, 0, 0, 0),
    // off the head with the shoot, onto the floor to the right
    { a: 9, b: 17, at: (u) => ({ x: M_F2[0] * Math.sin(u * Math.PI / 2), y: M_F2[1] * Math.sin(u * Math.PI / 2), z: 31 * (1 - u) + 12 * Math.sin(u * Math.PI), yaw: FACE.usLeft }) },
    stay(18, 120, M_F2[0], M_F2[1], FACE.left)
  ],
  true
);
var CUP_AT = [42, -41];
var phaseP = pathLanes([
  stay(0, 33, 0, 0, 0),
  // a flat-out dash on a wheel of legs to the dish cupboard
  run(35, 43, [0, 0], CUP_AT),
  stay(44, 72, CUP_AT[0], CUP_AT[1], FACE.us),
  // out of the clatter as a knight; marches home, every step a clank
  run(86, 104, CUP_AT, [0, 0]),
  stay(105, 120, 0, 0, 0)
]);
var phase = [
  [0, { ...REST }],
  // the big bite is coming; Шустрик hangs down over his forehead…
  [4, { ...REST, chew: 0, toMouth: 1, mouth: 0.7, lid: 0.3, mPitch: 1.6, mLean: 1.2, ...mHand("R", 3.2, 1, -2.4), mSmirk: 1 }],
  // …and snatches the shoot right out of his mouth: he bites the air
  [7, { ...ON, mouth: 0, teeth: 1, pop: 0.5, ...hand("R", 7, 6.6, 15.2), mPitch: 0.4, mStick: 1, mStickFwd: 0.3, ...mHand("R", 1.8, 2.4, 3.6), mSmirk: 1, mSmile: 1 }],
  [9, { ...ON, pop: 0.8, lookY: -0.6, ...hand("R", 6, 6.6, 13.5), mStick: 1, mJump: 1.5, mSmirk: 1 }],
  [13, { pop: 0.6, lookY: -0.7, lookX: 0.3, ...hand("R", 6, 6.6, 13), mOn: 0, mStick: 1, mStickFwd: 0.2, ...mHand("R", 1, 1.8, 3.6), mTongue: 1, mSquint: 0.7 }],
  // Шустрик waves it, giggling; Пончик stares at his empty paw, then at him
  [18, { lookY: -0.8, ...hand("R", 6, 6.6, 13), mOn: 0, mStick: 1, mStickFwd: 0.3, ...mHand("R", 1.4, 2.2, 3.2), mTongue: 1, mSquint: 1, mSmile: 1 }],
  [22, { gaze: 0.35, lookX: 0.8, browIn: 0.4, ...both(4, 8, 11), heat: 0.25, mOn: 0, mStick: 1, mStickFwd: -0.2, ...mHand("R", 1, 2.4, 3.6), mTongue: 1, mSquint: 1, mSmile: 1 }],
  // red rising from the feet up, steam from the ears, the brows come down
  [27, { gaze: 0.35, lookX: 0.8, browIn: 0.9, mouth: 0.2, teeth: 1, crouch: 0.6, vib: 0.4, ...both(4, 8.4, 10), heat: 0.6, earBack: 0.5, mOn: 0, mStick: 1, mPop: 0.4, mBrowUp: 0.6 }],
  [32, { gaze: 0.35, lookX: 0.8, browIn: 1, mouth: 0.4, teeth: 1, crouch: 1, vib: 0.7, sqz: -0.06, ...both(3.5, 8.6, 9.5), heat: 1, earBack: 0.8, mOn: 0, mStick: 1, mPop: 0.8, mBrowUp: 1 }],
  // anticipation, then off on a wheel of legs
  [34, { gaze: -0.4, browIn: 1, teeth: 1, crouch: 1.6, lean: -1.4, pitch: -0.2, sqz: -0.1, heat: 1, ...both(-1, 9, 12), earBack: 1, mOn: 0, mStick: 1, mPop: 1 }],
  [36, { ...RUN, bambooEar: 0, teeth: 1, browIn: 1, heat: 1, mOn: 0, mStick: 1, mPop: 0.6 }],
  [42, { ...RUN, bambooEar: 0, teeth: 1, browIn: 1, heat: 1, mOn: 0, mStick: 1, mPop: 0.4 }],
  // into the cupboard: gone inside a cloud of clatter
  [44, { hidden: 1, mOn: 0, mStick: 1, mPop: 1, mBrowUp: 1, mGaze: 0.4 }],
  [58, { hidden: 1, mOn: 0, mStick: 1, mPop: 0.6, mBrowUp: 1, mGaze: 0.4, mNod: -0.2 }],
  [70, { hidden: 1, mOn: 0, mStick: 1, mPop: 0.6, mBrowUp: 1, mGaze: 0.4 }],
  // steps out a knight, visor down; the last pot drops onto his head — a helmet
  [72, { ...F2, visor: 1, helmetSlide: -9, ...both(4, 8, 11), browIn: 1, mOn: 0, mStick: 1, mPop: 1, mMouth: 0.5, mGaze: 0.4 }],
  [79, { ...F2, visor: 1, helmetSlide: -0.4, ...both(4, 8, 11), browIn: 1, mOn: 0, mStick: 1, mPop: 1, mMouth: 0.5, mGaze: 0.4 }],
  [80, { ...F2, visor: 1, helmetSlide: 0.3, crouch: 1.2, sqz: -0.14, sqx: 0.07, sqy: 0.07, vib: 1, ...both(4, 8.6, 10), browIn: 1, mOn: 0, mStick: 1, mPop: 0.8 }],
  [84, { ...F2, visor: 1, helmetSlide: 0, ...both(4, 8, 11), browIn: 1, mOn: 0, mStick: 1, mMouth: 0.8, mBrowUp: 1 }],
  // the march home, clank clank; Шустрик gulps, a rolling lid reaches his feet — he picks it up for a shield
  [88, { ...F2, visor: 1, gait: 1, pitch: -0.08, ...hand("R", 4.4, 7.4, 13.4), ...hand("L", 6.2, -5.4, 12.2), mOn: 0, mStick: 1, mMouth: 0.8, mPop: 0.5 }],
  [96, { ...F2, visor: 1, gait: 1, pitch: -0.08, ...hand("R", 4.4, 7.4, 13.4), ...hand("L", 6.2, -5.4, 12.2), mOn: 0, mStick: 1, mSit: 0.5, mPitch: 0.6, ...mHand("L", 2.4, -1.4, -3.4) }],
  [100, { ...F2, visor: 1, gait: 1, pitch: -0.08, ...hand("R", 4.4, 7.4, 13.4), ...hand("L", 6.2, -5.4, 12.2), mOn: 0, mStick: 1, mLid: 1, mSit: 0, mPitch: 0, ...mHand("L", 2.2, -1.6, -0.4), mMouth: 0.6 }],
  // home: up goes the visor with a clang, up goes the spoon; Шустрик raises the shoot en garde
  [106, { ...F2, visor: 1, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, ...hand("L", 6.2, -5.4, 12.2), mOn: 0, mStick: 1, mLid: 1, mStickFwd: 0.4, mBrowIn: 0.3 }],
  [109, { ...F2, visor: 0, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, ...hand("L", 6.2, -5.4, 12.2), browIn: 1, mOn: 0, mStick: 1, mLid: 1, mPop: 0.5 }],
  [113, { ...KNIGHT, ...hand("R", 4, 7.6, 15.5), spoonFwd: -0.2, pitch: -0.12, mPop: 0.3 }],
  [120, { ...KNIGHT }]
];
var happy_f2 = [
  [0, { ...KNIGHT }],
  [5, { ...KNIGHT, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, pitch: -0.12, smile: 0.6, mStickFwd: 0.9 }],
  [9, { ...KNIGHT, ...hand("R", 6.8, 2, 13), spoonFwd: 0.6, spoonDown: 1.1, crouch: 0.6, sqz: -0.06, vib: 0.8, smile: 1, mouth: 0.4, ...mHand("R", 2.6, 0.6, 0.4), mStickDown: 0.8, mSmile: 1 }],
  [13, { ...KNIGHT, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, smile: 1, lid: 0.3, mStickFwd: 0.9 }],
  [16, { ...KNIGHT, ...hand("R", 6.8, 2, 13), spoonFwd: 0.6, spoonDown: 1.1, crouch: 0.6, sqz: -0.06, vib: 0.8, smile: 1, mouth: 0.6, ...mHand("R", 2.6, 0.6, 0.4), mStickDown: 0.8, mSmile: 1, mMouth: 0.6 }],
  // the spin: one whole turn on the spot, the cape out flat
  [20, { ...KNIGHT, lift: 1.4, air: 1, twist: 0.4, capeFly: 2, ...both(3, 10, 16), smile: 1, lid: 0.5, mJump: 1.5, mSmile: 1 }],
  [26, { ...KNIGHT, lift: 2.4, air: 1, twist: 3.3, capeFly: 3, ...both(2, 10.5, 17), smile: 1, lid: 0.5, mJump: 0, mTwist: 0.6 }],
  [32, { ...KNIGHT, lift: 1.2, air: 1, twist: 6, capeFly: 2.4, ...both(3, 10, 16), smile: 1, lid: 0.4, mTwist: -0.6 }],
  [35, { ...KNIGHT, twist: 6.28, crouch: 1, sqz: -0.1, sqx: 0.05, sqy: 0.05, capeFly: 1, smile: 1, mTwist: 0 }],
  [40, { ...KNIGHT, twist: 6.28, smile: 0.6, helmetSlide: 0.3 }],
  [48, { ...KNIGHT, twist: 6.28 }]
];
var KN_FACE = Math.atan2(M_F2[1], M_F2[0]) - 1;
var D_RET = [-11, -18];
var M_FRONT = [5, -8];
var M_BOW = [9, -7];
var TAP = [-0.5, -14.5];
var duelP = pathLanes([
  // idle-f2 stands at yaw 0: he turns to Шустрик on the salute, not before frame 0
  stay(0, 2, 0, 0, 0),
  { a: 3, b: 8, at: (u) => ({ x: 0, y: 0, yaw: KN_FACE * (u * u * (3 - 2 * u)) }) },
  stay(9, 21, 0, 0, KN_FACE),
  run(22, 40, [0, 0], [7, 3], true, KN_FACE),
  run(42, 58, [7, 3], [12, 5], true, KN_FACE),
  // overreaches on the thrust and stumbles
  run(59, 64, [12, 5], [15, 6], false, KN_FACE),
  // Шустрик presses him back, step by step, toward the table
  run(66, 90, [15, 6], [0, -8], true, KN_FACE),
  run(91, 110, [0, -8], D_RET, true, KN_FACE),
  stay(111, 245, D_RET[0], D_RET[1], KN_FACE),
  run(246, 270, D_RET, [0, 0], true),
  stay(271, 288, 0, 0, 0)
]);
var duelM = pathLanes(
  [
    stay(0, 21, M_F2[0], M_F2[1], FACE.left),
    run(22, 40, M_F2, [26, 10], false, FACE.left),
    run(42, 56, [26, 10], [30, 9], false, FACE.left),
    // the dodge: a hop to the side, the thrust goes past
    { a: 57, b: 62, at: (u) => ({ x: 30 + 3 * u, y: 9 - 6 * u, z: 6 * Math.sin(u * Math.PI), yaw: FACE.left }) },
    run(66, 90, [35, 4], [20, 0], false, FACE.left),
    run(91, 110, [20, 0], [10, -8], false, FACE.left),
    stay(111, 117, 10, -8, FACE.left),
    // under his arm and round behind him, then up his back onto the helmet
    run(118, 127, [10, -8], [-16, -28], true),
    { a: 128, b: 136, at: (u) => ({ x: -16 + 4.4 * u ** 3, y: -28 + 9.2 * u ** 3, z: 36 * Math.sin(u * Math.PI / 2), yaw: FACE.us }) },
    stay(137, 145, -11.6, -18.8, FACE.us, 36),
    // hops off just as the spoon comes down
    { a: 146, b: 152, at: (u) => ({ x: -11.6 + (M_FRONT[0] + 11.6) * u, y: -18.8 + (M_FRONT[1] + 18.8) * u, z: 36 * (1 - u) + 8 * Math.sin(u * Math.PI), yaw: FACE.us }) },
    stay(153, 169, M_FRONT[0], M_FRONT[1], FACE.usLeft),
    // up again to tap the helmet with the shoot — bong — and down in front to bow
    { a: 170, b: 178, at: (u) => ({ x: M_FRONT[0] + (TAP[0] - M_FRONT[0]) * u, y: M_FRONT[1] + (TAP[1] - M_FRONT[1]) * u, z: 26 * Math.sin(u * Math.PI / 2), yaw: FACE.left }) },
    { a: 179, b: 186, at: (u) => ({ x: TAP[0] + (M_BOW[0] - TAP[0]) * u, y: TAP[1] + (M_BOW[1] - TAP[1]) * u, z: 26 * (1 - u) + 6 * Math.sin(u * Math.PI), yaw: FACE.us }) },
    stay(187, 235, M_BOW[0], M_BOW[1], FACE.us),
    run(236, 262, M_BOW, M_F2),
    stay(263, 288, M_F2[0], M_F2[1], FACE.left)
  ],
  true
);
var KV = { ...KNIGHT, visor: 1 };
var CHOP_UP = (p = {}) => ({ ...KV, ...hand("R", -0.5, 10, 20.5), spoonFwd: -0.9, pitch: -0.12, browIn: 1, ...p });
var CHOP_DN = (p = {}) => ({ ...KV, ...hand("R", 7.6, 4.2, 12), spoonFwd: 0.8, spoonDown: 1.3, pitch: 0.12, crouch: 0.8, browIn: 1, ...p });
var PARRY = (p = {}) => ({ mStickFwd: 0.2, mStickDown: -0.6, ...mHand("R", 2.4, 1.6, 2.6), mBrowIn: 1, ...p });
var LUNGE = (p = {}) => ({ mLean: 0.9, mStickFwd: 1.1, mStickDown: 0.15, ...mHand("R", 3, 1, 1.2), mBrowIn: 1, mSmirk: 1, ...p });
var trick_f2 = [
  [0, { ...KNIGHT }],
  // visor down, salute; Шустрик salutes back with the shoot
  [8, { ...KV, ...hand("R", 2.6, 8.8, 21), spoonDown: 0.6, mStickFwd: -0.2, ...mHand("R", 2, 1.6, 3.8) }],
  [16, { ...KV, browIn: 1, ...PARRY() }],
  // chop — clack — chop — clack
  [24, CHOP_UP({ gait: 1, ...PARRY() })],
  [28, CHOP_DN({ gait: 1, ...PARRY({ mSit: 0.4 }) })],
  [32, CHOP_UP({ gait: 1, ...PARRY() })],
  [36, CHOP_DN({ gait: 1, ...PARRY({ mSit: 0.4 }) })],
  [42, CHOP_UP({ gait: 1, ...PARRY() })],
  [46, CHOP_DN({ gait: 1, ...PARRY({ mSit: 0.5 }) })],
  [52, { ...KV, gait: 1, ...hand("R", 2, 7.5, 15), spoonFwd: -0.4, pitch: -0.1, browIn: 1, ...PARRY() }],
  // the thrust — Шустрик hops aside — the knight overreaches and stumbles
  [57, { ...KV, ...hand("R", 8.2, 4.2, 15), spoonFwd: 1.6, spoonDown: 0.7, pitch: 0.3, lean: 1.4, browIn: 1, mJump: 1, mPop: 0.4 }],
  [61, { ...KV, ...hand("R", 8.2, 4.2, 14), spoonFwd: 1.6, spoonDown: 0.8, pitch: 0.45, lean: 2.2, ...foot("R", 4.6, 4.4, 1.5), pop: 0.6, mJump: 0, mSmirk: 1 }],
  [65, { ...KV, ...hand("R", 4, 8, 13), pitch: 0.1, roll: 0.1, browUp: 0.6, ...LUNGE() }],
  // Шустрик attacks: lunge after lunge, the knight backs away fending him off with the shield
  [72, { ...KV, gait: 1, ...hand("L", 6.4, -4, 13), shieldTurn: 0.3, pitch: -0.1, browSad: 0.5, ...LUNGE() }],
  [78, { ...KV, gait: 1, ...hand("L", 7, -4.4, 12.4), shieldTurn: 0.1, pitch: -0.1, ...PARRY() }],
  [84, { ...KV, gait: 1, ...hand("L", 6.4, -4, 13), shieldTurn: 0.3, pitch: -0.1, vib: 0.3, ...LUNGE() }],
  [90, { ...KV, gait: 1, ...hand("L", 7, -4.4, 12.4), pitch: -0.1, ...PARRY() }],
  [96, { ...KV, gait: 1, ...hand("L", 6.4, -4, 13), shieldTurn: 0.3, pitch: -0.1, vib: 0.3, ...LUNGE() }],
  [104, { ...KV, gait: 1, ...hand("L", 7, -4.4, 12.4), pitch: -0.1, ...PARRY() }],
  [110, { ...KV, ...hand("L", 6.4, -4, 13), shieldTurn: 0.3, browIn: 1, ...LUNGE({ mLean: 0.6 }) }],
  // Шустрик ducks under his arm and is gone: where is he? left… right…
  [118, { ...KV, ...hand("R", 2, 9.5, 18), spoonFwd: -0.4, mRun: 1, mSmirk: 1 }],
  [126, { ...KV, gaze: 0.6, lookX: 0.9, browUp: 0.6, mRun: 1 }],
  [132, { ...KV, gaze: -0.6, lookX: -0.9, browUp: 0.6, mRun: 0, ...mBoth(2.2, 1.6, 2.4) }],
  [138, { ...KV, gaze: 0.5, lookX: 0.8, browIn: 0.6, mStickFwd: 0.6, ...mHand("R", 1.6, 2.2, 3.4), mSmirk: 1, mTongue: 1 }],
  // he looks up — there you are! — and swings
  [142, { ...KV, nod: -0.4, lookY: 1, browIn: 1, ...hand("R", 6, 5, 12), spoonDown: 0.6, mSmirk: 1, mTongue: 1 }],
  [146, { ...KV, nod: -0.35, lookY: 1, browIn: 1, ...hand("R", 1.6, 6, 22.4), spoonFwd: -0.4, spoonDown: -0.3, mJump: 1.5 }],
  // BONG: the spoon on his own helmet
  [150, { ...KV, nod: 0.1, helmetSlide: 0.85, ...hand("R", 2.2, 4.4, 22.6), spoonFwd: -0.3, spoonDown: -0.4, crouch: 1.6, sqz: -0.16, sqx: 0.08, sqy: 0.08, vib: 1, dizzy: 1, mJump: 0, mPop: 0.6 }],
  [156, { ...KV, helmetSlide: 0.85, ...both(4, 9.5, 12), crouch: 0.6, vib: 0.8, dizzy: 1, wavy: 1, tongueOut: 0.6, mMouth: 1, mSquint: 1, mSmile: 1 }],
  [164, { ...KV, helmetSlide: 0.85, ...both(4, 9.5, 12), roll: 0.12, vib: 0.4, dizzy: 1, wavy: 1, tongueOut: 0.8, mMouth: 1, mSquint: 1, mSmile: 1 }],
  [170, { ...KV, helmetSlide: 0.85, ...both(4, 9.5, 12), roll: -0.12, dizzy: 1, wavy: 1, tongueOut: 0.6, mJump: 1, mSmirk: 1 }],
  // the second bong: Шустрик taps the helmet with the shoot
  [176, { ...KV, helmetSlide: 0.85, ...both(4, 9.5, 12), roll: 0.08, dizzy: 1, wavy: 1, mJump: 0, mStickFwd: 0.4, mStickDown: -0.4, ...mHand("R", 2.4, 1.6, 3.4) }],
  [178, { ...KV, helmetSlide: 0.9, ...both(4, 9.5, 12), crouch: 1.2, sqz: -0.1, vib: 1, dizzy: 1, wavy: 1, mStickFwd: 0.8, mStickDown: 0.3, ...mHand("R", 2.8, 1.6, 2.4), mSmirk: 1 }],
  // sits down hard; his foot jolts the table
  [184, { ...KV, helmetSlide: 0.9, sit: 0.6, ...both(4, 10, 10), vib: 0.6, dizzy: 1, wavy: 1, mSmirk: 1 }],
  [190, { ...KV, helmetSlide: 0.9, sit: 1, sqz: -0.12, sqx: 0.06, sqy: 0.06, ...both(4, 10, 6), ...foot("R", 7.4, 4.6, 1.6), vib: 0.4, dizzy: 1, wavy: 1, mSmile: 0.6 }],
  [194, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), dizzy: 1, wavy: 1, tongueOut: 0.6 }],
  // Шустрик bows to us… and the lid comes down on his head
  [200, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), dizzy: 1, wavy: 1, tongueOut: 0.6, mPitch: 0.4, mStickFwd: -1, ...mHand("R", 0.4, 2.6, -1), mSmile: 1, mLid: 1 }],
  [204, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), dizzy: 1, wavy: 1, mPitch: 0.9, mStickFwd: -1, ...mHand("R", 0.2, 2.6, -1.2), mLid: 1, mSmile: 1 }],
  [206, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), dizzy: 1, wavy: 1, mPitch: 0.6, mSit: 0.8, mPop: 1, mDizzy: 1, ...mBoth(1.6, 2.6, 1.4) }],
  [212, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), dizzy: 0.5, mPitch: 0, mSit: 0.6, mDizzy: 1, ...mBoth(1.6, 2.6, 0.4) }],
  [222, { ...KV, helmetSlide: 0.9, sit: 1, ...both(4, 10, 6), lid: 0.5, mSit: 0.4, mDizzy: 1, mRoll: 0.2 }],
  // both come round: he pushes the helmet up, stands; Шустрик shakes his head
  [230, { ...KV, helmetSlide: 0.2, sit: 1, ...hand("R", 2.4, 9.6, 17), spoonDown: 0.6, ...hand("L", 6.2, -5.4, 8), browIn: 0.6, mSit: 0, mDizzy: 0, mTwist: 0.5 }],
  [236, { ...KV, sit: 0.5, ...both(4, 9, 12), browIn: 0.8, mTwist: -0.5, mRun: 1 }],
  [242, { ...KV, sit: 0, crouch: 0.6, browIn: 0.8, mTwist: 0, mRun: 1 }],
  [250, { ...KV, gait: 1, browIn: 0.8, mRun: 1 }],
  [262, { ...KV, gait: 1, browIn: 0.8, mRun: 0 }],
  [270, { ...KNIGHT, gait: 0, visor: 0.4, ...PARRY({ mBrowIn: 0.6 }) }],
  [276, { ...KNIGHT }],
  [288, { ...KNIGHT }]
];
var RAM_START = [0, -16];
var GLASS = [1, 12];
var M_MAT = [1, 9];
var M_OLE = [20, 6.5];
var ramP = pathLanes([
  stay(0, 4, 0, 0, 0),
  // backs off to take a run
  run(5, 18, [0, 0], RAM_START, true, FACE.us),
  stay(19, 37, RAM_START[0], RAM_START[1], FACE.us),
  // the charge straight at us
  { a: 38, b: 56, at: (u) => {
    const k = u ** 1.5;
    return { x: RAM_START[0] + (GLASS[0] - RAM_START[0]) * k, y: RAM_START[1] + (GLASS[1] - RAM_START[1]) * k, z: 0, yaw: FACE.us };
  } },
  stay(57, 112, GLASS[0], GLASS[1], FACE.us),
  // drops back off the glass
  run(113, 118, GLASS, [1, 6], false, FACE.us),
  stay(119, 136, 1, 6, FACE.us),
  // blind, wandering into the table
  run(137, 152, [1, 6], [-6, -6]),
  run(153, 168, [-6, -6], [-10, -16]),
  // bounces off it
  run(169, 174, [-10, -16], [-7, -12], false, FACE.away),
  stay(175, 184, -7, -12, FACE.away),
  // turns round to us
  stay(192, 214, -7, -12, FACE.us),
  run(215, 240, [-7, -12], [0, 0]),
  stay(241, 288, 0, 0, 0)
]);
var ramM = pathLanes(
  [
    stay(0, 5, M_F2[0], M_F2[1], FACE.left),
    run(6, 20, M_F2, M_MAT),
    stay(21, 41, M_MAT[0], M_MAT[1], FACE.away),
    // olé: a neat side step at the last moment
    { a: 42, b: 48, at: (u) => ({ x: M_MAT[0] + (M_OLE[0] - M_MAT[0]) * u, y: M_MAT[1] + (M_OLE[1] - M_MAT[1]) * u, z: 5 * Math.sin(u * Math.PI), yaw: FACE.left }) },
    stay(49, 230, M_OLE[0], M_OLE[1], FACE.left),
    run(231, 254, M_OLE, M_F2),
    stay(255, 288, M_F2[0], M_F2[1], FACE.left)
  ],
  true
);
var BULL = (p = {}) => ({ ...KV, ...hand("L", 7.6, -2.4, 14.4), shieldTurn: 0.55, ...hand("R", 2.4, 9.6, 12), spoonFwd: -0.6, spoonOut: 0.5, pitch: 0.25, crouch: 1.2, nod: 0.15, browIn: 1, ...p });
var MATADOR = (k = 0) => ({ mStick: 1, mLid: 1, ...mHand("L", 1, -3.6, 1.4 + k), ...mHand("R", 1.2, 2.2, 2.6), mStickFwd: -0.6, mSmirk: 1, mPitch: -0.15, mRoll: 0.1 * k });
var trick_b_f2 = [
  [0, { ...KNIGHT }],
  [5, { ...KV, gait: 1, browIn: 1, mRun: 1 }],
  [18, { ...KV, gait: 1, browIn: 1, mRun: 1 }],
  // paws the floor like a bull, twice; Шустрик flicks his lid
  [22, BULL({ ...foot("R", -2.6, 4.4, 1.6), ...MATADOR(0) })],
  [26, BULL({ ...foot("R", 1.4, 4.4, 0.9), ...MATADOR(1) })],
  [30, BULL({ ...foot("R", -2.6, 4.4, 1.6), ...MATADOR(0) })],
  [34, BULL({ ...foot("R", 1.4, 4.4, 0.9), sqz: -0.06, ...MATADOR(1) })],
  // the charge
  [38, BULL({ crouch: 1.8, lean: -1, sqz: -0.1, ...MATADOR(0) })],
  [41, BULL({ wheel: 1, crouch: 0, pitch: 0.28, lean: 1.2, capeFly: 2, earBack: 1, ...MATADOR(1) })],
  [42, BULL({ wheel: 1, crouch: 0, pitch: 0.28, lean: 1.2, capeFly: 2.2, ...MATADOR(0), mBrowUp: 0.6 })],
  [45, BULL({ wheel: 1, crouch: 0, pitch: 0.28, lean: 1.2, capeFly: 2.4, mStick: 1, mLid: 1, mJump: 1, ...mHand("L", 2, -2.6, 2.4), mStickFwd: -1.2, mStickDown: -0.6, mSmirk: 1 })],
  [49, BULL({ wheel: 1, crouch: 0, pitch: 0.28, lean: 1.2, capeFly: 2.4, ...MATADOR(1), mBrowUp: 0.4 })],
  [52, BULL({ wheel: 1, crouch: 0, pitch: 0.28, lean: 1.2, capeFly: 2.4, sx: 1.12, sy: 1.12, ...MATADOR(0) })],
  // SPLAT on the glass: over the frame, the face across the whole painting
  [56, { ...KV, visor: 0, overAll: 1, wheel: 0, flatFace: 1, sqx: 0.14, sqy: 0.14, sqz: -0.1, sx: 1.45, sy: 1.45, dy: 30, ...both(5, 12, 22), pop: 0.6, browUp: 1, vib: 1, capeFly: 1.4, mStick: 1, mLid: 1, mPop: 0.6, mBrowUp: 1 }],
  [58, { ...KV, visor: 0, overAll: 1, flatFace: 1, sqx: 0.16, sqy: 0.16, sqz: -0.12, sx: 1.6, sy: 1.6, dy: 40, ...both(5, 12, 22), pop: 0.4, lid: 0.3, vib: 0.6, mStick: 1, mLid: 1, mSquint: 1, mMouth: 1 }],
  [66, { ...KV, visor: 0, overAll: 1, flatFace: 1, sqx: 0.16, sqy: 0.16, sqz: -0.12, sx: 1.6, sy: 1.6, dy: 40, ...both(5, 12, 22), lid: 0.6, wavy: 1, mouth: 0.3, mStick: 1, mLid: 1, mSquint: 1, mMouth: 1, mSmile: 1 }],
  // slides slowly down the glass with a squeak
  [108, { ...KV, visor: 0, overAll: 1, flatFace: 1, sqx: 0.16, sqy: 0.16, sqz: -0.12, sx: 1.6, sy: 1.6, dy: 110, ...both(5, 12, 20), lid: 0.8, wavy: 1, mouth: 0.3, mStick: 1, mLid: 1, mSquint: 1, mMouth: 1, mSmile: 1 }],
  [112, { ...KV, visor: 0, overAll: 1, flatFace: 0.8, sqx: 0.1, sqy: 0.1, sqz: -0.06, sx: 1.6, sy: 1.6, dy: 118, ...both(5, 11, 18), lid: 1, mStick: 1, mLid: 1, mMouth: 0.6 }],
  // drops back onto his bottom; the helmet comes down over his eyes
  [116, { ...KV, flatFace: 0.3, sit: 1, pitch: -0.4, helmetSlide: 1.5, visor: 0, sqz: -0.12, ...both(3, 10, 8), legsUp: 0.4, dizzy: 1, mStick: 1, mLid: 1, mMouth: 0.6, mSmile: 1 }],
  [122, { ...KV, sit: 1, helmetSlide: 1.5, visor: 0, ...both(3, 10, 8), dizzy: 1, wavy: 1, mStick: 1, mLid: 1, mSquint: 1, mMouth: 1, mSmile: 1 }],
  [132, { ...KV, sit: 0.4, helmetSlide: 1.5, visor: 0, ...both(4, 9, 12), mStick: 1, mLid: 1, mSmirk: 1 }],
  // blind: arms out, feeling his way, into the table
  [138, { ...KV, helmetSlide: 1.5, visor: 0, gait: 1, ...hand("R", 7.6, 4.8, 13.2), ...hand("L", 7.6, -4.8, 13.2), mStick: 1, mLid: 1, mSmirk: 1 }],
  [150, { ...KV, helmetSlide: 1.5, visor: 0, gait: 1, roll: 0.08, ...hand("R", 7.6, 5.4, 12.6), ...hand("L", 7.6, -4.2, 13.8), mStick: 1, mLid: 1, mSmirk: 1, mSmile: 0.6 }],
  [162, { ...KV, helmetSlide: 1.5, visor: 0, gait: 1, roll: -0.08, ...hand("R", 7.6, 4.2, 13.8), ...hand("L", 7.6, -5.4, 12.6), mStick: 1, mLid: 1, mSmirk: 1 }],
  [168, { ...KV, helmetSlide: 1.5, visor: 0, gait: 1, ...hand("R", 7.6, 4.8, 13.2), ...hand("L", 7.6, -4.8, 13.2), mStick: 1, mLid: 1 }],
  // thud
  [170, { ...KV, helmetSlide: 1.5, visor: 0, sqz: -0.12, sqx: 0.06, sqy: 0.06, pitch: -0.2, vib: 1, ...both(3, 10, 14), mStick: 1, mLid: 1, mPop: 0.5 }],
  [176, { ...KV, helmetSlide: 1.5, visor: 0, pitch: -0.1, ...both(4, 9, 12), mStick: 1, mLid: 1, mMouth: 1, mSquint: 1, mSmile: 1 }],
  // pushes the helmet up, looks round at the table, shrugs
  [186, { ...KV, visor: 0, helmetSlide: 0.4, ...hand("R", 2.4, 9.6, 17), spoonDown: 0.6, ...hand("L", 6.2, -5.4, 12.2), mStick: 1, mLid: 1, mMouth: 0.6 }],
  [192, { ...KV, visor: 0, helmetSlide: 0, gaze: -0.5, lookX: -0.8, browUp: 0.6, mStick: 1, mLid: 1 }],
  [202, { ...KV, visor: 0, gaze: 0.3, lookX: 0.6, ...both(3, 10.5, 15), browSad: 0.6, smile: 0.4, mStick: 1, mLid: 1, mSmirk: 1 }],
  [212, { ...KV, visor: 0, browIn: 0.6, mStick: 1, mLid: 1 }],
  [220, { ...KV, visor: 0, gait: 1, browIn: 0.8, mStick: 1, mLid: 1 }],
  [236, { ...KV, visor: 0, gait: 1, browIn: 0.8, mStick: 1, mLid: 1, mRun: 1 }],
  [244, { ...KNIGHT, visor: 0.4, mRun: 1 }],
  [256, { ...KNIGHT, mRun: 0 }],
  [288, { ...KNIGHT }]
];
var DOOR_LEAF = { hinge: [-1.6, -47.7], len: 10.8, h: 31.1 };
var sm2 = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
function doorAngle(fr2) {
  const b = beats["trick_c-f2"];
  if (fr2 >= b.slip[0] && fr2 < b.slip[1]) return 0.7 * Math.min(sm2((fr2 - b.slip[0]) / 4), 1 - sm2((fr2 - b.slip[1] + 4) / 4));
  if (fr2 >= b.out[0] && fr2 < b.out[1]) return 0.75 * Math.min(sm2((fr2 - b.out[0]) / 4), 1 - sm2((fr2 - b.out[1] + 4) / 4));
  if (fr2 < b.slam || fr2 >= b.shut[1]) return 0;
  if (fr2 < b.slam + 3) return 2.95 * ((fr2 - b.slam) / 3);
  if (fr2 < b.shut[0]) return 2.8 + 0.15 * Math.exp(-(fr2 - b.slam - 3) / 3) * Math.cos((fr2 - b.slam - 3) * 1.4);
  return 2.8 * (1 - sm2((fr2 - b.shut[0]) / (b.shut[1] - b.shut[0])));
}
var PAN_HOOK = { x: 5, z: 22 };
var EAR_AT = [-6, -43];
var PIN = [7.2, -46.6];
var STEP = [7.2, -40.5];
var BEHIND = [7, -27];
var M_GAP = [-10.8, -44.2];
var M_IN = [-7.5, -50.5];
var M_DOOR = [-7, -49.4];
var M_SIT = [4.2, -11.6];
var M_DODGE = [-9, -9];
var PAN_FLOOR = [3.9, -13.5];
var M_FLICK = [-1.6, -12.4];
var panP = pathLanes([
  stay(0, 40, 0, 0, 0),
  // tiptoes to the door, ear to it
  run(41, 78, [0, 0], EAR_AT, true, FACE.away),
  stay(79, 93, EAR_AT[0], EAR_AT[1], FACE.away),
  // the door sweeps him round onto the wall
  { a: 93, b: 96, at: (u) => ({ x: EAR_AT[0] + (PIN[0] - EAR_AT[0]) * u, y: EAR_AT[1] + (PIN[1] - EAR_AT[1]) * u + 3 * Math.sin(u * Math.PI), yaw: FACE.away - Math.PI * u }) },
  stay(97, 128, PIN[0], PIN[1], FACE.us),
  // peels off, a stiff step forward
  run(129, 136, PIN, STEP, false, FACE.us),
  stay(137, 139, STEP[0], STEP[1], FACE.us),
  // sideways: thin as paper
  stay(143, 149, STEP[0], STEP[1], FACE.right),
  stay(153, 176, STEP[0], STEP[1], FACE.us),
  // creeps up behind Шустрик
  run(177, 206, STEP, BEHIND),
  stay(207, 259, BEHIND[0], BEHIND[1], FACE.us),
  run(260, 272, BEHIND, [0, 0]),
  stay(273, 276, 0, 0, 0)
]);
var panM = pathLanes(
  [
    stay(0, 13, M_F2[0], M_F2[1], FACE.left),
    run(14, 27, M_F2, M_GAP),
    run(28, 33, M_GAP, M_IN),
    stay(34, 95, M_IN[0], M_IN[1], FACE.us),
    stay(96, 112, M_DOOR[0], M_DOOR[1], FACE.us),
    stay(113, 127, M_IN[0], M_IN[1], FACE.us),
    run(128, 132, M_IN, M_GAP),
    run(133, 150, M_GAP, M_SIT),
    stay(151, 215, M_SIT[0], M_SIT[1], FACE.us),
    // hops aside at the last moment
    { a: 216, b: 221, at: (u) => ({ x: M_SIT[0] + (M_DODGE[0] - M_SIT[0]) * u, y: M_SIT[1] + (M_DODGE[1] - M_SIT[1]) * u, z: 6 * Math.sin(u * Math.PI), yaw: FACE.us }) },
    stay(222, 237, M_DODGE[0], M_DODGE[1], FACE.usRight),
    run(238, 244, M_DODGE, M_FLICK),
    stay(245, 254, M_FLICK[0], M_FLICK[1], FACE.right),
    run(255, 270, M_FLICK, M_F2),
    stay(271, 276, M_F2[0], M_F2[1], FACE.left)
  ],
  true
);
var SHEET = (p = {}) => ({ ...KV, visor: 0, spoonOff: 1, gaze: -0.35, sqy: -0.45, sqx: 0.3, sqz: 0.06, lift: 4, air: 1, ...hand("R", 0.6, 10.5, 16), ...hand("L", 0.6, -10.5, 16), ...foot("R", 0, 4.6, 0), ...foot("L", 0, -4.6, 0), ...p });
var PAN = (p = {}) => ({ ...KV, visor: 0, spoonOff: 1, pan: 1, panOne: 1, ...p });
var M_HUM = (k = 0) => ({ mStick: 1, mLid: 1, mSit: 1, mSmile: 0.6, mGaze: 0.2 * k, mTilt: 0.12 * k, mLookX: 0.4 * k, mBlink: 0, mSquint: 0.6 });
var trick_c_f2 = [
  [0, { ...KNIGHT }],
  // Шустрик winks and slips off through the door
  [10, { ...KNIGHT, mSmirk: 1, mBrowUp: 0.6 }],
  [20, { ...KNIGHT, gaze: -0.6, lookX: -0.8, mRun: 1 }],
  [34, { ...KNIGHT, gaze: -0.9, lookX: -1, browUp: 0.6, mStick: 1, mLid: 1, mHidden: 1 }],
  [40, { ...KNIGHT, gaze: -0.9, lookX: -1, browIn: 1, smile: 0.4, mStick: 1, mLid: 1, mHidden: 1 }],
  // tiptoes after him: knees high, paws up, tongue out
  [44, { ...KV, gait: 1, crouch: 1.4, lean: -0.3, ...hand("R", 5.6, 5.4, 19), ...hand("L", 6.4, -4.4, 17), tongueOut: 0.6, lid: 0.4, mStick: 1, mLid: 1, mHidden: 1 }],
  [76, { ...KV, gait: 1, crouch: 1.4, lean: -0.3, ...hand("R", 5.6, 5.4, 19), ...hand("L", 6.4, -4.4, 17), tongueOut: 0.6, lid: 0.4, mStick: 1, mLid: 1, mHidden: 1 }],
  // ear to the door, listening; a sly grin
  [82, { ...KV, lean: 0.6, tilt: 0.35, gaze: 0.6, ...hand("R", 3.6, 8.6, 17), spoonOut: 0.9, ...hand("L", 5.2, -5.4, 13), smile: 0.8, lid: 0.5, mStick: 1, mLid: 1, mHidden: 1 }],
  [92, { ...KV, lean: 0.7, tilt: 0.4, gaze: 0.6, ...hand("R", 3.6, 8.6, 17.5), spoonOut: 0.9, ...hand("L", 5.2, -5.4, 13), smile: 1, lid: 0.6, mStick: 1, mLid: 1, mHidden: 1 }],
  // WHAM: swept round onto the wall, the spoon flies out of his paw
  [94, { ...KV, visor: 0, spoonOff: 1, pop: 1, browUp: 1, sqy: -0.5, ...both(4, 9, 18), mStick: 1, mLid: 1 }],
  [97, SHEET({ pop: 0.5, vib: 1, mStick: 1, mLid: 1, mSmirk: 1, mMouth: 1, mSquint: 1 })],
  // Шустрик giggles in the doorway, then pulls the door shut
  [104, SHEET({ lid: 0.5, vib: 0.3, mStick: 1, mLid: 1, mSmile: 1, mMouth: 1, mSquint: 1, mNod: 0.3 })],
  [110, SHEET({ lid: 0.5, mStick: 1, mLid: 1, mSmile: 1, mMouth: 1, mSquint: 1, mNod: -0.2 })],
  [120, SHEET({ lid: 0.7, wavy: 1, mStick: 1, mLid: 1, mHidden: 1, mSmirk: 1 })],
  [124, SHEET({ blink: 1, wavy: 1, mStick: 1, mLid: 1, mHidden: 1 })],
  [126, SHEET({ lid: 0.3, wavy: 1, mStick: 1, mLid: 1, mHidden: 1, mSmirk: 1 })],
  // peels off the wall, top first, and takes a stiff step
  [132, SHEET({ roll: 0.14, lift: 2, sqy: -0.45, lid: 0.3, mStick: 1, mLid: 1, mRun: 1 })],
  [135, SHEET({ roll: -0.12, lift: 0.6, sqy: -0.45, lid: 0.3, mStick: 1, mLid: 1, mRun: 1 })],
  [137, SHEET({ roll: 0, lift: 0, air: 0, sqy: -0.45, lid: 0.3, mStick: 1, mLid: 1, mRun: 1 })],
  // sideways he is a sliver — the pan stuck on his back
  [143, SHEET({ lift: 0, air: 0, sqy: 0, sqx: -0.85, lid: 0.2, browUp: 0.6, ...hand("R", 0.6, 8.5, 14), ...hand("L", 0.6, -8.5, 14), mStick: 1, mLid: 1 })],
  [149, SHEET({ lift: 0, air: 0, sqy: 0, sqx: -0.85, lid: 0.2, browUp: 0.6, ...hand("R", 0.6, 8.5, 14), ...hand("L", 0.6, -8.5, 14), mStick: 1, mLid: 1 })],
  // blows into his thumb...
  [153, SHEET({ lift: 0, air: 0, sqy: -0.45, ...hand("R", 11.5, 1.6, 19.5), ...hand("L", 4.4, -6, 13), mouth: 0, mStick: 1, mLid: 1, mSit: 1 })],
  [155, SHEET({ lift: 0, air: 0, sqy: -0.3, sqx: 0.24, ...hand("R", 11.5, 1.6, 19.5), ...hand("L", 4.4, -6, 13), browUp: 0.8, mStick: 1, mLid: 1, mSit: 1 })],
  // «бульк!» — round again, the pan pops off his back into his paw
  [157, { ...KV, visor: 0, spoonOff: 1, flatFace: 0, sqx: 0.22, sqy: 0.22, sqz: -0.16, pop: 0.8, ...both(5, 9, 17), mStick: 1, mLid: 1, mSit: 1, mBrowUp: 1 }],
  [160, { ...KV, visor: 0, spoonOff: 1, sqx: -0.08, sqy: -0.08, sqz: 0.1, ...both(5, 8, 16), browUp: 1, mStick: 1, mLid: 1, mSit: 1 }],
  [163, PAN({ ...hand("R", 6.6, 6.4, 17), panFwd: -0.2, browUp: 0.6, ...M_HUM(0) })],
  // looks at the pan, at Шустрик: revenge
  [168, PAN({ ...hand("R", 6.6, 6.4, 18), panFwd: -0.3, gaze: 0.4, lookX: 0.6, browIn: 1, smile: 0.5, lid: 0.4, ...M_HUM(1) })],
  [174, PAN({ ...hand("R", 6.6, 6.4, 18), panFwd: -0.3, nod: 0.25, gaze: 0.4, lookX: 0.6, browIn: 1, smile: 0.8, lid: 0.5, ...M_HUM(-1) })],
  // creeps up behind him, the pan raised
  [180, PAN({ gait: 1, crouch: 1.4, ...hand("R", 3.4, 8.4, 22.5), panFwd: -0.2, panOut: 0.5, panDown: 0, ...hand("L", 6.4, -4.4, 15), tongueOut: 0.6, lid: 0.5, smile: 0.6, ...M_HUM(1) })],
  [204, PAN({ gait: 1, crouch: 1.4, ...hand("R", 3.4, 8.4, 22.5), panFwd: -0.2, panOut: 0.5, panDown: 0, ...hand("L", 6.4, -4.4, 15), tongueOut: 0.6, lid: 0.5, smile: 0.6, ...M_HUM(-1) })],
  // the windup; Шустрик's ear twitches
  [208, PAN({ crouch: 0.6, lean: -0.6, ...hand("R", 1.2, 8.4, 23.5), panFwd: -0.6, panOut: 0.6, panDown: -0.2, ...hand("L", 6.4, -4.4, 15), tongueOut: 1, lid: 0.6, smile: 1, ...M_HUM(1) })],
  [214, PAN({ crouch: 0.6, lean: -0.8, ...hand("R", 0.6, 8.6, 23.5), panFwd: -0.8, panOut: 0.7, panDown: -0.3, ...hand("L", 6.4, -4.4, 15), tongueOut: 1, lid: 0.6, smile: 1, mStick: 1, mLid: 1, mSit: 1, mBrowUp: 1, mLookY: -0.6 })],
  // the swing — Шустрик is gone; the pan hits the floor
  [217, PAN({ lean: 1.2, pitch: 0.3, crouch: 1, ...hand("R", 8, 3.4, 9), panFwd: 1.2, panDown: 1.8, ...hand("L", 5.4, -5.4, 11), browIn: 1, mStick: 1, mLid: 1, mJump: 1, mSmirk: 1 })],
  [219, PAN({ lean: 1.4, pitch: 0.35, crouch: 1.2, ...hand("R", 8, 3.4, 8), panFwd: 1.3, panDown: 2.1, ...hand("L", 5.4, -5.4, 11), pop: 0.6, vib: 0.6, mStick: 1, mLid: 1, mSmirk: 1 })],
  // it springs back up: BONG into his own face
  [221, PAN({ lean: 0.2, pitch: -0.1, ...hand("R", 6.6, 2.6, 14), panFwd: 0.4, panDown: -0.3, ...hand("L", 5.4, -5.4, 11), pop: 1, mStick: 1, mLid: 1, mBrowUp: 1, mPop: 0.6 })],
  [222, { ...KV, visor: 0, spoonOff: 1, panStuck: 1, flatFace: 1, sqz: -0.1, sqx: 0.06, sqy: 0.06, vib: 1, ...both(3, 9, 10), mStick: 1, mLid: 1, mPop: 1, mBrowUp: 1 }],
  [226, { ...KV, visor: 0, spoonOff: 1, panStuck: 1, flatFace: 1, vib: 0.5, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmile: 1, mMouth: 1, mSquint: 1 }],
  [232, { ...KV, visor: 0, spoonOff: 1, panStuck: 1, flatFace: 1, panFace: 1, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmile: 1, mMouth: 1, mSquint: 1, mNod: 0.3 }],
  // it slides down off his face and drops: the face has the pan's shape, the teeth chatter
  [236, { ...KV, visor: 0, spoonOff: 1, panStuck: 1, panSlide: 1, flatFace: 1, panFace: 1, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmile: 1, mMouth: 1, mSquint: 1 }],
  [237, { ...KV, visor: 0, spoonOff: 1, flatFace: 1, panFace: 1, chatter: 1, lid: 0.4, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmirk: 1 }],
  [244, { ...KV, visor: 0, spoonOff: 1, flatFace: 1, panFace: 1, chatter: 1, lid: 0.5, ...both(2, 8, 8), mStick: 1, mLid: 1, mStickFwd: 0.9, mStickDown: 0.7, mPitch: 0.3 }],
  [247, { ...KV, visor: 0, spoonOff: 1, flatFace: 1, panFace: 1, chatter: 1, lid: 0.4, ...both(2, 8, 8), mStick: 1, mLid: 1, mStickFwd: -0.6, mStickDown: -0.5, mPitch: -0.2, mSmirk: 1 }],
  [252, { ...KV, visor: 0, spoonOff: 1, flatFace: 1, panFace: 1, chatter: 1, lid: 0.5, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmirk: 1, mBrowUp: 0.6 }],
  // brrr — shakes it off
  [254, { ...KV, visor: 0, spoonOff: 1, flatFace: 1, panFace: 1, tilt: 0.3, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmirk: 1 }],
  [256, { ...KV, visor: 0, spoonOff: 1, flatFace: 0.6, panFace: 0.6, tilt: -0.3, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmirk: 1 }],
  [258, { ...KV, visor: 0, spoonOff: 1, flatFace: 0, panFace: 0, tilt: 0.25, sqx: 0.1, sqy: 0.1, sqz: -0.08, ...both(2, 8, 8), mStick: 1, mLid: 1, mSmirk: 1, mRun: 1 }],
  [260, { ...KV, visor: 0, spoonOff: 1, tilt: 0, browIn: 0.6, gait: 1, mStick: 1, mLid: 1, mRun: 1 }],
  // marching home; the spoon drops off the beam — tink — into his paw
  [266, { ...KV, visor: 0, spoonOff: 1, gait: 1, browIn: 0.6, mStick: 1, mLid: 1, mRun: 1 }],
  [268, { ...KV, visor: 0, spoonOff: 1, gait: 1, sqz: -0.08, pop: 0.6, browUp: 1, ...hand("R", 4.8, 7.4, 17), mStick: 1, mLid: 1, mRun: 1 }],
  [271, { ...KNIGHT, visor: 0.3, smile: 0.6, mRun: 0 }],
  [276, { ...KNIGHT }]
];
var LADDER_FOOT = [-18.4, -40.5];
var showP = pathLanes([
  stay(0, 61, LADDER_FOOT[0], LADDER_FOOT[1], FACE.us),
  run(62, 74, LADDER_FOOT, [0, 0], false),
  stay(75, 168, 0, 0, 0)
]);
var showM = pathLanes(
  [
    stay(0, 17, 62, 3, FACE.left),
    run(18, 36, [62, 3], [6, 3]),
    { a: 36, b: 40, at: (u) => ({ x: 6 - 3 * u, y: 3, z: 5 * Math.sin(u * Math.PI), yaw: FACE.left }) },
    stay(41, 59, 3, 3, FACE.us),
    stay(62, 71, 3, 3, -3),
    // swept up: a high flip that lands him on Пончик's head
    { a: 72, b: 84, at: (u) => ({ x: 3 - 3 * u, y: 3 - 3 * u, z: 27 * u + 24 * Math.sin(u * Math.PI), yaw: -3 + (FACE.us + 3) * u }) },
    stay(85, 168, 0, 0, FACE.us)
  ],
  true
);
var PI6 = Math.PI * 6;
var TUMBLE = (pitch, lift, p = {}) => ({ bamboo: 1, bambooEar: 1, tuck: 1, air: 1, pitch, lift, pop: 0.6, mouth: 0.7, mOn: 0, ...p });
var DAZED = (p = {}) => ({ bamboo: 1, bambooEar: 1, sit: 1, ...both(3, 10, 8), ...p });
var show = [
  [0, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0 }],
  [17, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0, mRun: 1 }],
  [36, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0, mRun: 1 }],
  [38, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0, mJump: 1, ...mBoth(2.2, 2, 1) }],
  // he has it: up over his head, a sniff, licks his lips
  [41, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0, mBun: 1, ...mBoth(0.9, 2, 5.4), mSmile: 1 }],
  [43, { hidden: 1, noShadow: 1, ...TUMBLE(-PI6, 44), mOn: 0, mBun: 1, ...mBoth(0.8, 1.2, 5.6), mSmile: 1, mBrowUp: 0.6 }],
  // the loft: down he comes, head over heels, off the rungs
  [44, TUMBLE(-PI6, 44, { mBun: 1, ...mBoth(1.4, 1.2, 3), mNod: 0.3, mSmile: 1 })],
  [48, TUMBLE(-5.2 * Math.PI, 35, { mBun: 1, ...mBoth(1.4, 1.2, 3), mTongue: 1, mSmile: 1 })],
  [50, TUMBLE(-4.6 * Math.PI, 33, { sqz: -0.08, mBun: 1, ...mBoth(1.4, 1.2, 3), mTongue: 1 })],
  [52, TUMBLE(-4.2 * Math.PI, 35, { mBun: 1, ...mBoth(1.4, 1.2, 3), mTongue: 1 })],
  [55, TUMBLE(-3.6 * Math.PI, 24, { mBun: 1, ...mBoth(1.4, 1.2, 3), mSmile: 1 })],
  [57, TUMBLE(-3.2 * Math.PI, 22, { sqz: -0.08, mBun: 1, ...mBoth(1.4, 1.2, 3), mSmile: 1 })],
  [59, TUMBLE(-2.8 * Math.PI, 24, { mBun: 1, ...mBoth(1.4, 1.2, 3), mSmile: 1 })],
  // the floor, and away across it like a ball; Шустрик turns, his eyes pop
  [62, TUMBLE(-2 * Math.PI, 0, { sqz: -0.15, sqx: 0.08, sqy: 0.08, mBun: 1, ...mBoth(1.4, 1.2, 3), mBrowUp: 1 })],
  [66, TUMBLE(-1.4 * Math.PI, 1.5, { mBun: 1, ...mBoth(1.4, 2.6, 3.2), mPop: 1, mBrowUp: 1 })],
  [71, TUMBLE(-0.4 * Math.PI, 0.8, { mBun: 1, ...mBoth(1.6, 3.4, 3.4), mPop: 1, mBrowUp: 1 })],
  [72, TUMBLE(-0.25 * Math.PI, 0.5, { mBun: 1, mJump: 1, ...mBoth(1.8, 3, 5), mPop: 0.6, mMouth: 1, mPitch: 0 })],
  // stop: sits down hard, dizzy; Шустрик flips through the air
  [74, DAZED({ sqz: -0.12, legsUp: 0.4, dizzy: 1, wavy: 1, mBun: 1, mJump: 1, mPitch: Math.PI, mMouth: 1 })],
  [80, DAZED({ dizzy: 1, wavy: 1, tilt: 0.15, mBun: 1, mJump: 1, mPitch: Math.PI * 2, mSmile: 1 })],
  // lands on his head
  [84, DAZED({ dizzy: 1, wavy: 1, tilt: -0.1, sqz: -0.06, mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6), mSmile: 1 })],
  // the last pot bumps his foot, hops up...
  [88, DAZED({ pop: 0.6, browUp: 1, lookX: -0.5, legsUp: 0.3, mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6), mMouth: 0.5 })],
  [92, DAZED({ pop: 0.8, browUp: 1, lookY: -0.6, mouth: 0.6, mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6), mMouth: 0 })],
  // ...BONG, over his head and Шустрик
  [96, DAZED({ vib: 1, sqz: -0.08, lid: 0.5, browUp: 0.6, mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6) })],
  // knock-knock on the pot
  [100, DAZED({ lookY: -0.9, browUp: 0.8, ...hand("L", 4.2, -4, 22.5), mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6) })],
  [102, DAZED({ lookY: -0.9, browUp: 0.8, ...hand("L", 4.6, -3.4, 23.5), mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6) })],
  [104, DAZED({ lookY: -0.9, browUp: 0.8, ...hand("L", 4.2, -4, 22.5), mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6) })],
  // the pot rises: Шустрик holds it up from inside, munching
  [108, DAZED({ lookY: -1, browUp: 1, mOn: 1, mSit: 0, mBun: 1, ...mHand("R", 0.6, 1.4, 6.2), ...mHand("L", 1.6, -1.6, 2.4), mSmile: 1, mMouth: 0.4 })],
  [112, DAZED({ lookY: -1, browUp: 1, mouth: 0.4, mOn: 1, mSit: 0, mBun: 1, ...mHand("R", -0.4, 2, 6), ...mHand("L", 1.6, -1.6, 2.4), mSmirk: 1, mMouth: 0.6 })],
  // and flings it into the barrel
  [115, DAZED({ lookY: -0.7, lookX: -0.6, browUp: 1, mOn: 1, mSit: 0, mBun: 1, ...mHand("R", 2.4, 3.4, 2.4), ...mHand("L", 1.6, -1.6, 2.4), mTwist: 0.4, mSmirk: 1 })],
  [122, DAZED({ lookX: -0.9, gaze: -0.4, mOn: 1, mSit: 1, mBun: 1, ...mBoth(1.6, 1.2, 2.6), mSmirk: 1, mMouth: 0.5 })],
  // a gulp
  [128, DAZED({ lookX: 0, gaze: 0, lookY: -0.6, smile: 0.4, mOn: 1, mSit: 1, mBun: 1, ...mBoth(2, 1.6, 3.4), mMouth: 1 })],
  [131, DAZED({ lookY: -0.6, smile: 0.6, mOn: 1, mSit: 1, ...mBoth(1.6, 1.8, 0.8), mPop: 0.4, mSmile: 1 })],
  // up, a smile to us, a bow...
  [136, { bamboo: 1, bambooEar: 1, smile: 1, ...both(4, 8, 13), mOn: 1, mSit: 1, mSmile: 1, ...mBoth(1.6, 1.8, 0.8) }],
  [141, { bamboo: 1, bambooEar: 1, pitch: 0.45, nod: 0.25, smile: 1, lid: 0.5, ...both(3, 7, 10), mOn: 1, mSit: 1, mPitch: 0.9, mSmile: 1, ...mBoth(1.6, 1.8, 0.8) }],
  // ...he looks up as Шустрик leans over his brow — bonk
  [144, { bamboo: 1, bambooEar: 1, pitch: 0.1, nod: -0.3, lookY: -0.8, smile: 0.6, ...both(3, 7, 10), mOn: 1, mSit: 1, mPitch: 1.25, mSmile: 1, ...mBoth(1.6, 1.8, 0.8) }],
  [146, { bamboo: 1, bambooEar: 1, pitch: 0, nod: -0.35, lookY: -0.8, sqz: -0.06, pop: 0.6, browUp: 1, ...both(3, 7, 10), mOn: 1, mSit: 1, mPitch: 1.1, mPop: 0.6, mBrowUp: 1, ...mBoth(1.6, 1.8, 0.8) }],
  [149, { bamboo: 1, bambooEar: 1, smile: 1, lid: 0.6, ...hand("L", 6, -3.4, 21), ...hand("R", 4, 8, 13), mOn: 1, mSit: 1, mPitch: 0.2, mSmile: 1, mSquint: 1, ...mHand("R", 0.2, 1.8, 4.6), ...mHand("L", 1.6, -1.8, 0.8) }],
  // the final bow pose holds 0.7 s (the show's own end)
  [153, { ...REST, chew: 0, toMouth: 0.4, smile: 0.6, mSmile: 0.6 }],
  [158, { ...REST }],
  [168, { ...REST }]
];
var tired = [
  [0, { ...REST }],
  [6, { ...REST, chew: 0, lid: 0.5, nod: 0.12, browSad: 0.5, mSquint: 0.4, mNod: 0.3 }],
  [12, { ...REST, chew: 0, lid: 0.8, nod: -0.15, mouth: 0.9, wide: 0.6, browSad: 0.7, sqz: 0.04, mSquint: 0.5, mNod: 0.2 }],
  [18, { ...REST, chew: 0, lid: 0.9, nod: 0.18, browSad: 0.6, sqz: -0.04, mSquint: 0.8, mMouth: 1, mNod: -0.2 }],
  [24, { ...REST, chew: 0, lid: 0.6, nod: 0.12, browSad: 0.4, sqz: -0.02, mSquint: 0.5, mNod: 0.4 }],
  [30, { ...REST, lid: 0.3, nod: 0.05 }],
  [35, { ...REST }]
];
var RUNG = [-18.6, -36.4];
var climbUp = (f) => f < 50 ? 0 : f > 92 ? 66 : 66 * ((f - 50) / 42 + 0.026 * Math.sin((f - 50) / 42 * Math.PI * 12));
var CLIMB = Array.from({ length: 109 }, (_, f) => f);
var stowP = pathLanes([stay(0, 14, 0, 0, 0), run(15, 44, [0, 0], RUNG), stay(48, 108, RUNG[0], RUNG[1], FACE.away)]);
var stowM = pathLanes([stay(0, 22, M_F2[0], M_F2[1], FACE.left), run(24, 52, M_F2, [66, 4]), stay(53, 108, 80, 3, FACE.left)], true);
var CLIMBING = (p = {}) => ({ ...KNIGHT, spoonOff: 1, air: 1, tuck: 0.5, capeFly: 0.4, ...both(6.8, 4.4, 22), ...p });
var stow = [
  [0, { ...KNIGHT }],
  [6, { ...KNIGHT, ...hand("R", 4.6, 5.4, 24.5), spoonFwd: -0.5, spoonOut: 0.9, nod: -0.1, smile: 1, mTilt: 0.3, mBrowUp: 1 }],
  [12, { ...KNIGHT, ...hand("R", 4.6, 5.4, 24.5), spoonFwd: -0.5, spoonOut: 0.9, nod: 0.1, smile: 1, lid: 0.4, mNod: 0.4, mSmile: 1 }],
  [16, { ...KNIGHT, gait: 1, smile: 0.6, mNod: -0.3, mSmile: 1, mBrowUp: 1 }],
  [24, { ...KNIGHT, gait: 1, pitch: 0.06, mRun: 1, mSmirk: 1 }],
  [43, { ...KNIGHT, gait: 1, pitch: 0.06, mRun: 1, mSmirk: 1 }],
  [49, CLIMBING({ air: 0, tuck: 0, ...both(6.8, 4.4, 22) })],
  [52, CLIMBING()],
  [92, CLIMBING()],
  [94, CLIMBING({ hidden: 1, noShadow: 1 })],
  [108, CLIMBING({ hidden: 1, noShadow: 1 })]
];
clips.stow = { seconds: 4.5 };
var tracks = {
  stow,
  idle,
  walk,
  tired,
  look,
  fidget_a,
  fidget_b,
  happy,
  sleep_in,
  sleep,
  sleep_out,
  wake_startled,
  hatch,
  peek,
  trick,
  trick_b,
  trick_c,
  phase,
  "idle-f2": idle_f2,
  "happy-f2": happy_f2,
  "trick-f2": trick_f2,
  "trick_b-f2": trick_b_f2,
  "trick_c-f2": trick_c_f2,
  show
};
var lanes = {
  trick: { ...trickPanda, ...trickMonkey, rugX: lane([0, 0], [190, 0], [194, -9], [248, -9], [258, 0]) },
  trick_b: { ...trickBPanda, ...trickBMonkey },
  trick_c: { ...trickCPanda, ...trickCMonkey },
  phase: { ...phaseP, ...phaseM },
  "idle-f2": pathLanes([stay(0, 48, M_F2[0], M_F2[1], FACE.left)], true),
  "happy-f2": pathLanes([stay(0, 48, M_F2[0], M_F2[1], FACE.left)], true),
  "trick-f2": { ...duelP, ...duelM },
  "trick_b-f2": { ...ramP, ...ramM },
  "trick_c-f2": { ...panP, ...panM },
  show: { ...showP, ...showM },
  stow: {
    ...stowP,
    ...stowM,
    lift: CLIMB.map((f) => [f, climbUp(f)]),
    kick: CLIMB.map((f) => [f, f < 50 ? 0 : 1.6 * Math.sin((f - 50) / 42 * Math.PI * 12)]),
    "goal.handL.up": CLIMB.map((f) => [f, f < 47 ? 12 : climbUp(f) + 21 + (f < 50 ? 0 : 4.5 * Math.sin((f - 50) / 42 * Math.PI * 12))]),
    "goal.handR.up": CLIMB.map((f) => [f, f < 47 ? 13.4 : climbUp(f) + 21 - (f < 50 ? 0 : 4.5 * Math.sin((f - 50) / 42 * Math.PI * 12))])
  },
  peek: peekP
};
var gesture = keyframer({ tracks, lanes, switches: SWITCHES, linear: LINEAR });

// works/ponchik/engine/body.ts
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var spline = (P2, t) => {
  const x = clamp(t, 0, 0.999999) * (P2.length - 1), i = Math.floor(x), a = x - i, b = a * a, c = b * a, p = P2[Math.max(0, i - 1)], q = P2[i], u = P2[i + 1], v = P2[Math.min(P2.length - 1, i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * q[k] + (u[k] - p[k]) * a + (2 * p[k] - 5 * q[k] + 4 * u[k] - v[k]) * b + (3 * q[k] - p[k] - 3 * u[k] + v[k]) * c));
};
var num = (P2, t) => {
  const x = clamp(t, 0, 0.999999) * (P2.length - 1), i = Math.floor(x), a = x - i, p = P2[Math.max(0, i - 1)], q = P2[i], u = P2[i + 1], v = P2[Math.min(P2.length - 1, i + 2)];
  return 0.5 * (2 * q + (u - p) * a + (2 * p - 5 * q + 4 * u - v) * a * a + (3 * q - p - 3 * u + v) * a * a * a);
};
var TAU2 = Math.PI * 2;
function hide(r, K4, o) {
  if (r.dry || r.thin) return (t) => ({ p: K4[Math.round(clamp(t) * (K4.length - 1))].c, n: [0, 0, 1], d: [1, 0, 0] });
  const n = o.n ?? 18, m = o.m ?? (K4.length - 1) * 4, g = ++r.skin, C = K4.map((k) => k.c), S4 = K4.map((k) => k.s), F4 = K4.map((k) => k.f), w = K4.map((k) => k.w), fa = K4.map((k) => k.a), fb = K4.map((k) => k.b), e = K4.map((k) => k.e ?? 2);
  let ct = -1, c = C[0], s2 = S4[0], f = F4[0], wt = 0, at0 = 0, bt = 0, ex = 1;
  const at3 = (t, a) => {
    if (t !== ct) {
      ct = t;
      c = spline(C, t);
      s2 = spline(S4, t);
      f = spline(F4, t);
      wt = num(w, t);
      at0 = num(fa, t);
      bt = num(fb, t);
      ex = 2 / num(e, t);
    }
    const ca = Math.cos(a), sa = Math.sin(a), k = 1 + (o.bump?.(t, a) ?? 0), x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * wt * k, y = Math.sign(sa) * Math.pow(Math.abs(sa), ex) * (sa > 0 ? at0 : bt) * k;
    return [c[0] + s2[0] * x + f[0] * y, c[1] + s2[1] * x + f[1] * y, c[2] + s2[2] * x + f[2] * y];
  };
  const G = [], N3 = [], L2 = [0], per = [];
  for (let i = 0; i <= m; i++) {
    G.push(Array.from({ length: n }, (_, j) => at3(i / m, j / n * TAU2)));
    if (i) L2.push(L2[i - 1] + Math.hypot(...sub(spline(C, i / m), spline(C, (i - 1) / m))));
    per.push(num(w, i / m) + (num(fa, i / m) + num(fb, i / m)) / 2);
  }
  for (let i = 0; i <= m; i++) {
    const c2 = spline(C, i / m);
    N3.push(G[i].map((_, j) => {
      const u = sub(G[Math.min(m, i + 1)][j], G[Math.max(0, i - 1)][j]), v = sub(G[i][(j + 1) % n], G[i][(j + n - 1) % n]);
      let q = cross(v, u);
      if (dot(q, sub(G[i][j], c2)) < 0) q = mul(q, -1);
      return norm(q);
    }));
  }
  const width = Math.max(...per);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, M3 = typeof o.mat === "function" ? o.mat((i + 0.5) / m, (j + 0.5) / n * TAU2) : o.mat, v = (q) => q / n * TAU2 * width * 0.5;
    r.poly([G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]], M3, 0, [N3[i][j], N3[i][k], N3[i + 1][k], N3[i + 1][j]], o.two, [[L2[i], v(j)], [L2[i], v(j + 1)], [L2[i + 1], v(j + 1)], [L2[i + 1], v(j)]], g);
  }
  for (const [on, i, sg] of [[o.cap0, 0, -1], [o.cap1, m, 1]]) if (on) {
    const d = norm(mul(sub(spline(C, 1 * (i ? 1 : 0.02)), spline(C, i ? 0.98 : 0)), sg)), M3 = typeof o.mat === "function" ? o.mat(i ? 1 : 0, 1) : o.mat;
    r.poly(G[i], M3, 0, G[i].map((_, j) => norm(add(N3[i][j], d, 1))), void 0, G[i].map((q) => [q[0], q[1]]), g);
  }
  return (t, a, out = 0) => {
    const p = at3(t, a), q = sub(at3(t, a + 0.05), at3(t, a - 0.05)), d = sub(at3(Math.min(1, t + 0.02), a), at3(Math.max(0, t - 0.02), a));
    let k = norm(cross(q, d));
    if (dot(k, sub(p, spline(C, t))) < 0) k = mul(k, -1);
    return { p: add(p, k, out), n: k, d: norm(d) };
  };
}
function bone(P2, R, fwd) {
  return P2.map((c, i) => {
    const d = norm(sub(P2[Math.min(P2.length - 1, i + 1)], P2[Math.max(0, i - 1)])), h = Array.isArray(fwd[0]) ? fwd[i] : fwd, s2 = norm(cross(d, h)), f = cross(s2, d);
    return { c, s: s2, f, w: R[i][0], a: R[i][1], b: R[i][2] };
  });
}
function tuft(r, b, tip, w, out, m, dk, bend3 = 0.25, h = 0.45) {
  if (r.dry || r.thin) return;
  const d = sub(tip, b), l = Math.hypot(...d) || 1, D2 = mul(d, 1 / l), s2 = norm(cross(D2, out)), o = norm(cross(s2, D2)), g = ++r.skin, c = add(add(b, d, 0.52), o, l * bend3 * 0.5), A = add(b, s2, w), B = add(b, s2, -w), Ra = add(b, o, w * h * 1.6), a = add(c, s2, w * 0.72), e = add(c, s2, -w * 0.72), q = add(c, o, w * h * 1.3), z = add(tip, o, -l * bend3 * 0.2);
  r.poly([A, Ra, q, a], m, 0, void 0, void 0, void 0, g);
  r.poly([a, q, z], m, 0, void 0, void 0, void 0, g);
  r.poly([Ra, B, e, q], dk, 0, void 0, void 0, void 0, g);
  r.poly([q, e, z], dk, 0, void 0, void 0, void 0, g);
}
function talon(r, b, d, dn, l, w, m) {
  if (r.dry || r.thin) return;
  const D2 = norm(d), s2 = norm(cross(D2, dn)), n = norm(cross(s2, D2)), sg = dot(n, dn) > 0 ? 1 : -1, q = add(add(b, D2, l * 0.55), n, sg * l * 0.06), t = add(add(b, D2, l * 0.95), n, sg * l * 0.42), ring2 = (c, k) => [add(c, s2, k), add(c, n, -sg * k * 1.1), add(c, s2, -k), add(c, n, sg * k * 0.8)], A = ring2(b, w), B = ring2(q, w * 0.66), g = ++r.skin;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    r.poly([A[i], A[j], B[j], B[i]], m, 0, void 0, void 0, void 0, g);
    r.poly([B[i], B[j], t], m, 0, void 0, void 0, void 0, g);
  }
}
function hoop(r, c, e1, e2, R, w, m, n = 12) {
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU2, b = (k + 1) / n * TAU2;
    r.cap(add(add(c, e1, Math.cos(a) * R), e2, Math.sin(a) * R), add(add(c, e1, Math.cos(b) * R), e2, Math.sin(b) * R), w, w, m(k));
  }
}
function sheet(r, P2, m, two, uv, sg = 1, bias = 0) {
  if (r.dry || r.thin) return;
  const g = ++r.skin, R = P2.length, C = P2[0].length, N3 = P2.map((row, i) => row.map((_, j) => {
    const u = sub(row[Math.min(C - 1, j + 1)], row[Math.max(0, j - 1)]), v = sub(P2[Math.min(R - 1, i + 1)][j], P2[Math.max(0, i - 1)][j]);
    return norm(mul(cross(u, v), sg));
  }));
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) r.poly([P2[i][j], P2[i][j + 1], P2[i + 1][j + 1], P2[i + 1][j]], m, bias, [N3[i][j], N3[i][j + 1], N3[i + 1][j + 1], N3[i + 1][j]], two, [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)], g);
}

// works/ponchik/src/skin.ts
var P = (s2) => s2.split(" ").map(hex);
var INK = [18, 8, 30];
var T = {
  white: P("#6b5a9e #9d8fca #cfc8ea #f3eff8 #ffffff"),
  black: P("#0b0718 #171030 #271c4a #3f3270 #6f60ac"),
  heat: P("#5c0c2c #a41c38 #e4483c #ff8458 #ffc890"),
  gold: P("#64181a #ac4418 #ea8620 #ffbe3e #fff09a"),
  mane: P("#94401a #dc8226 #ffc048 #ffe68c #fffbe2"),
  wetGold: P("#3c0e14 #702814 #a85418 #d88a30 #ffd890"),
  flour: P("#8078ac #b4aed4 #e2deee #ffffff #ffffff"),
  blue: P("#1a3a86 #3268c6 #5ca6ee #a6deff #ecfaff"),
  cream: P("#9a7c74 #ceb49c #f2e2c4 #fffbea #ffffff"),
  pink: P("#8a2850 #d05a7c #f896a4 #ffc8c8 #fff0ea"),
  hand: P("#120e26 #241e44 #403868 #6a6098 #a49cc8"),
  bam: P("#163c1e #2c6a26 #54a030 #92d048 #e0ff8c"),
  node: P("#10301a #1f5222 #3a7c2a #6aac3c"),
  leaf: P("#0c3a26 #1a6630 #36963a #78cc48 #ccf680"),
  bun: P("#9c7a88 #d8bcae #f8e8d2 #fffaf0 #ffffff"),
  red: P("#4a0a24 #8c1230 #d42c34 #ff5a42 #ffa474"),
  brass: P("#5a2210 #9c5414 #dc9424 #ffd058 #fff6c4"),
  teal: P("#0c2e4c #145878 #1f8ea4 #4cc8c8 #b8f6e4"),
  indigo: P("#120f3a #22205e #383a94 #5c66cc #a0b0f8"),
  iron: P("#14132a #2c2c4e #54587e #8c94b4 #ccd6e8 #ffffff"),
  dark: P("#0c0a1c #1c1a34 #34345a #585c84 #9aa2c4"),
  steel: P("#2e3056 #5c648e #98a6c8 #d6e2f2 #ffffff"),
  wood: P("#3c1816 #74381e #b06a2c #e2a04c #ffdc94"),
  clay: P("#401420 #7a2a24 #b84c2c #ec8244 #ffc484"),
  honey: P("#7a2c08 #c4660c #f8a01c #ffd248 #fff6b0"),
  jar: P("#2c1036 #54205a #8c3a78 #c8689c #ffb0c8"),
  towel: P("#1c2c70 #2f55b4 #4c8ce4 #8cc6ff #dcf4ff"),
  basket: P("#5a2c12 #96581e #cc9038 #f2c868 #fff2b4"),
  water: P("#123a78 #1f68b4 #38a0e0 #86dcfa #f0ffff"),
  porcelain: P("#6a7cb0 #a4b8dc #dcebf8 #ffffff #ffffff"),
  mouth: P("#24041c #4c0c2a #7e1c38 #a83848"),
  tongue: P("#8c2048 #d84868 #ff8488 #ffc4b8")
};
var INKM = { T: [INK, INK, INK, INK], soft: true };
var M = {
  black: { T: T.black, fur: 0.62, rim: hex("#7ac8d8") },
  blackT: { T: T.black, low: 0.5, bias: 0.1 },
  blackD: { T: T.black, low: 0.5, bias: -0.3 },
  whiteT: { T: T.white, low: 0.5, bias: 0.1 },
  whiteD: { T: T.white, low: 0.5, bias: -0.32 },
  heatT: { T: T.heat, low: 0.5, bias: 0.1 },
  heatD: { T: T.heat, low: 0.5, bias: -0.32 },
  sleek: { T: T.black, rim: hex("#7ac8d8") },
  lid: { T: T.black, bias: 0.12 },
  pink: { T: T.pink },
  nose: { T: P("#0a0614 #1c1230 #3c2c58 #7c6c9c"), spec: true },
  claw: { T: P("#6e6488 #bcb4d0 #f6f2fa #ffffff"), spec: true },
  tooth: { T: P("#a898b8 #e8e0ee #ffffff #ffffff") },
  mouth: { T: T.mouth },
  tongue: { T: T.tongue, spec: true },
  eye: { T: P("#a49cc8 #e2def2 #ffffff #ffffff") },
  iris: { T: P("#3a1410 #7c3414 #c46a1c #f0a83a"), bias: -0.05 },
  irisM: { T: P("#0c3a2a #1a7044 #36ac54 #8ae878"), bias: -0.05 },
  pupil: { T: P("#06030e #0c0818 #160e28 #241a3c") },
  red: { T: T.red },
  redS: { T: T.red, spec: true },
  brass: { T: T.brass, spec: true },
  iron: { T: T.iron, spec: true },
  dark: { T: T.dark },
  steel: { T: T.steel, spec: true },
  wood: { T: T.wood, grain: 0.5 },
  bam: { T: T.bam, spec: true },
  node: { T: T.node },
  leaf: { T: T.leaf },
  bun: { T: T.bun },
  honey: { T: T.honey, spec: true },
  bump: { T: P("#a83c60 #ec7c90 #ffb8b8 #ffe8e0 #ffffff"), spec: true },
  welt: { T: P("#8c1838 #d43c50 #ff7c78 #ffb8a4") },
  porcelain: { T: T.porcelain, spec: true },
  gold: { T: T.gold, fur: 0.5 },
  goldT: { T: T.gold, low: 0.45, bias: 0.12 },
  goldD: { T: T.gold, low: 0.45, bias: -0.3 },
  face: { T: T.blue },
  cream: { T: T.cream, fur: 0.4 },
  hand: { T: T.hand },
  basket: { T: T.basket },
  water: { T: T.water, spec: true },
  flour: { T: P("#a49cc8 #dcd8ec #ffffff #ffffff"), soft: true },
  steam: { T: P("#c8bce0 #ece6f4 #ffffff #ffffff"), soft: true, bias: 0.2 },
  dust: { T: P("#7a4a68 #b07c80 #dcb098 #f4d8b4"), soft: true }
};
var jag = (x, w, h) => {
  const k = x / w - Math.floor(x / w), n = Math.floor(x / w), q = Math.sin(n * 91.7) * 43758.5;
  return (1 - Math.abs(k - 0.5) * 2) * h * (0.55 + 0.45 * (q - Math.floor(q)));
};

// works/ponchik/src/shape.ts
var TAU3 = Math.PI * 2;
var sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
var sm3 = (x) => x * x * (3 - 2 * x);
var step = (a, b, x) => sm3(sat((x - a) / (b - a)));
function frame(o, fwd, up3) {
  const f = norm(fwd);
  let s2 = cross(up3, f);
  if (len(s2) < 1e-4) s2 = cross([0, 0, 1], f);
  if (len(s2) < 1e-4) s2 = cross([1, 0, 0], f);
  s2 = norm(s2);
  return new F3(o, f, s2, norm(cross(f, s2)));
}
function blend(a, b, u) {
  return u <= 0 ? a : u >= 1 ? b : frame(mixV(a.o, b.o, u), mixV(a.f, b.f, u), mixV(a.u, b.u, u));
}
function lathe(r, F4, prof, mat, o = {}) {
  return hide(r, prof.map(([z, w]) => ({ c: F4.p(0, 0, z), s: F4.s, f: F4.f, w: w * (o.kx ?? 1), a: w, b: w, e: o.e })), { n: o.n ?? 20, m: o.m ?? (prof.length - 1) * 2, mat, cap0: o.cap0, cap1: o.cap1, two: o.two });
}
function limb(r, P2, R, fwd, mat, n = 14) {
  return hide(r, bone(P2, R, fwd), { n, m: (P2.length - 1) * 4, mat, cap0: true, cap1: true });
}
var bend2 = (a, k, b) => [a, mixV(a, k, 0.55), k, mixV(k, b, 0.5), b];
function curve(r, P2, w0, w1, m) {
  for (let i = 1; i < P2.length; i++) r.cap(P2[i - 1], P2[i], w0 + (w1 - w0) * (i - 1) / (P2.length - 1), w0 + (w1 - w0) * i / (P2.length - 1), m);
}
function locks(r, surf, at3, l, w, m, dk, dir2 = -1, lift = 0.35) {
  if (r.dry || r.thin) return;
  at3.forEach(([t, a], i) => {
    const q = surf(t, a, -0.12), k = 0.8 + 0.4 * (Math.abs(Math.sin(i * 12.9)) % 1);
    tuft(r, q.p, add(add(q.p, q.d, dir2 * l * k), q.n, l * lift), w * k, q.n, m, dk);
  });
}
function leaf(r, b, d, up3, L2, w, m = M.leaf, droop = 0.25) {
  if (r.dry || r.thin) return;
  const D2 = norm(d), s2 = norm(cross(D2, up3)), u = norm(cross(s2, D2)), g = ++r.skin, c = add(add(b, D2, L2 * 0.42), u, L2 * 0.08), e = add(add(b, D2, L2), u, -L2 * droop), A = add(add(c, s2, w), u, L2 * 0.05), B = add(add(c, s2, -w), u, L2 * 0.05), h = add(add(b, D2, L2 * 0.74), u, -L2 * droop * 0.3), A2 = add(h, s2, w * 0.62), B2 = add(h, s2, -w * 0.62);
  r.poly([b, A, c], m, 0, void 0, void 0, void 0, g);
  r.poly([b, c, B], { ...m, bias: -0.28 }, 0, void 0, void 0, void 0, g);
  r.poly([c, A, A2, h], m, 0, void 0, void 0, void 0, g);
  r.poly([c, h, B2, B], { ...m, bias: -0.28 }, 0, void 0, void 0, void 0, g);
  r.poly([h, A2, e], m, 0, void 0, void 0, void 0, g);
  r.poly([h, e, B2], { ...m, bias: -0.28 }, 0, void 0, void 0, void 0, g);
}
function stalk(r, bot, top, w, nodes, leaves = true) {
  const ax = norm(sub(top, bot)), P2 = [0, ...nodes, 1].map((u2) => mixV(bot, top, u2));
  for (let i = 1; i < P2.length; i++) r.cap(P2[i - 1], P2[i], w * 0.94, w * 0.88, M.bam);
  for (const u2 of nodes) {
    const c = mixV(bot, top, u2);
    r.cap(add(c, ax, -w * 0.18), add(c, ax, w * 0.18), w * 1.22, w * 1.22, M.node);
  }
  r.ell(frame(top, ax, [0, 0.2, 1]), [w * 0.1, 0, 0], [w * 0.5, w * 0.84, w * 0.84], { T: [T.bam[2], T.bam[4], T.bam[4], [255, 255, 230]] });
  if (!leaves) return;
  const s2 = norm(cross(ax, [0, 0.2, 1])), u = norm(cross(s2, ax)), n = mixV(bot, top, nodes[1] ?? 0.4), k = w / 0.72;
  leaf(r, n, add(mul(ax, 0.35), s2), u, 4.8 * k, 1 * k);
  leaf(r, n, add(mul(ax, -0.15), s2), u, 3.9 * k, 0.85 * k);
  leaf(r, bot, add(mul(ax, -1), s2, -0.5), u, 3.8 * k, 0.8 * k);
  leaf(r, bot, add(mul(ax, -1), s2, 0.6), u, 3.2 * k, 0.7 * k);
}
function eye(r, E, w, h, q) {
  const k = 1 + q.pop * 0.8, Ep = E.at(q.pop * 1.1 * w, 0, q.pop * 0.2 * h);
  if (q.lid > 0.92) {
    const P2 = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => Ep.p(0.46 * w - u * u * 0.12 * w, u * w, -Math.cos(u * 1.4) * h * 0.34 + h * 0.08));
    r.ell(Ep, [-0.1 * w, 0, 0], [0.5 * w, w * 1.02, h * 0.86], q.lidM);
    curve(r, P2, 0.15 * w, 0.15 * w, { T: [T.white[1], T.white[2], T.white[3], T.white[3]], soft: true });
    return Ep.o;
  }
  r.ell(Ep, [0, 0, 0], [0.5 * w * k, w * k, h * k], M.eye);
  if (q.dizzy > 0.5) {
    const P2 = [];
    for (let i = 0; i <= 20; i++) {
      const a = q.spin + i * 0.66, R = i / 20 * 0.84;
      P2.push(Ep.p(0.5 * w * k * Math.sqrt(1 - R * R * 0.8) + 0.05 * w, Math.cos(a) * R * w * k, Math.sin(a) * R * h * k));
    }
    curve(r, P2, 0.12 * w, 0.12 * w, INKM);
  } else {
    const I = Ep.at(0, q.lx * 0.4 * w * k, q.ly * 0.36 * h * k), z = 1 - q.pop * 0.35, e = 1 - 0.2 * (q.lx * q.lx + q.ly * q.ly);
    r.ell(I, [0.36 * w * k * e, 0, 0], [0.2 * w * k, 0.62 * w * k * z, 0.7 * h * k * z], q.iris);
    r.ell(I, [0.43 * w * k * e, 0, 0], [0.18 * w * k, 0.44 * w * k * z, 0.52 * h * k * z], M.pupil);
    r.ell(I, [0.6 * w * k * e, -0.2 * w, 0.27 * h], [0.06 * w, 0.17 * w, 0.17 * w], { T: [[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]], glow: 0.55 });
    r.dot(I.p(0.62 * w * k * e, 0.24 * w, -0.26 * h), [236, 226, 255], 0, 0.18 * w, 0.3);
  }
  if (q.lid > 0.02) {
    const c = 1 - 2 * q.lid;
    r.ell(Ep, [0.06 * w, 0, 0], [0.58 * w * k, 1.07 * w * k, 1.07 * h * k], q.lidM, (z) => z[2] < c);
    curve(r, [-0.95, -0.5, 0, 0.5, 0.95].map((u) => Ep.p(0.63 * w * k * Math.sqrt(Math.max(0, 1 - u * u * 0.75 - c * c * 0.75)) + 0.04, u * w * k * Math.sqrt(1 - c * c * 0.6), c * h * k)), 0.1 * w, 0.1 * w, INKM);
  }
  if (q.squint > 0.02) {
    const c = -1 + 2 * q.squint;
    r.ell(Ep, [0.06 * w, 0, 0], [0.58 * w * k, 1.07 * w * k, 1.07 * h * k], q.lidM, (z) => z[2] > c);
  }
  return Ep.o;
}
function paw(r, o, fore, back, side, k, m, o2 = {}) {
  const D2 = norm(fore), N3 = o2.fingers ?? 4, wd = 0.86 * k * (4 / N3);
  if (r.dry) return;
  if (o2.grip) {
    let g = norm(o2.grip);
    const R = o2.rad ?? 0.7 * k;
    let n = sub(D2, mul(g, dot(D2, g)));
    if (len(n) < 0.25) n = sub(mul(back, -1), mul(g, -dot(back, g)));
    n = norm(n);
    if (dot(g, cross(back, D2)) * side > 0.2) g = g;
    const q = norm(cross(g, n)), sg = dot(q, back) > 0 ? 1 : -1, c = add(o, n, -(R + 0.95 * k));
    r.ell(new F3(c, n, g, cross(n, g)), [0, 0, 0], [1.15 * k, 1.95 * k, 1.6 * k], m);
    const at3 = (a, u, x) => add(add(add(o, g, u), n, -Math.cos(a) * x), q, sg * Math.sin(a) * x);
    for (let i = 0; i < N3; i++) {
      const u = (i - (N3 - 1) / 2) * wd, x = R + 0.5 * k, A = [0.7, 1.5, 2.4, 3.3].map((a) => at3(a, u, x + (a < 1 ? 0.25 * k : 0)));
      r.cap(A[0], A[1], 0.62 * k, 0.6 * k, m);
      r.cap(A[1], A[2], 0.6 * k, 0.56 * k, m);
      r.cap(A[2], A[3], 0.56 * k, 0.5 * k, m);
      if (o2.claw) talon(r, A[3], sub(at3(3.9, u, x), A[3]), add(o, A[3], -1), 0.8 * k, 0.2 * k, o2.claw);
    }
    const t = -(N3 / 2) * wd * 0.72;
    r.cap(at3(-0.9, t, R + 0.75 * k), at3(-1.9, t * 1.05, R + 0.5 * k), 0.66 * k, 0.58 * k, m);
    r.cap(at3(-1.9, t * 1.05, R + 0.5 * k), at3(-2.7, t * 1.05, R + 0.5 * k), 0.58 * k, 0.5 * k, m);
    return;
  }
  const F4 = frame(o, D2, back);
  r.ell(F4, [0.1 * k, 0, 0], [1.85 * k, 1.8 * k, 1.35 * k], m);
  if (o2.pad) r.ell(F4, [0.35 * k, 0, -0.62 * k], [1.15 * k, 1.15 * k, 0.9 * k], o2.pad);
  const sp = o2.spread ?? 0.16;
  for (let i = 0; i < N3; i++) {
    const u = i - (N3 - 1) / 2, a = F4.p(1.35 * k, u * wd, 0.1 * k), b = F4.p(2.35 * k - Math.abs(u) * 0.12 * k, u * wd * (1 + sp), -0.02 * k), c = F4.p(2.95 * k - Math.abs(u) * 0.2 * k, u * wd * (1 + sp * 1.5), -0.5 * k);
    r.cap(a, b, 0.66 * k, 0.62 * k, m);
    r.cap(b, c, 0.62 * k, 0.54 * k, m);
    if (o2.pad) r.ell(F4, [2.75 * k - Math.abs(u) * 0.2 * k, u * wd * (1 + sp * 1.5), -0.72 * k], [0.42 * k, 0.36 * k, 0.4 * k], o2.pad);
    if (o2.claw) talon(r, add(c, F4.v(0.35 * k, 0, 0)), F4.v(1, 0, -0.35), mul(F4.u, -1), 0.95 * k, 0.22 * k, o2.claw);
  }
  r.cap(F4.p(0.3 * k, -side * 1.4 * k, -0.2 * k), F4.p(1.4 * k, -side * 2.05 * k, -0.45 * k), 0.64 * k, 0.54 * k, m);
}

// works/ponchik/src/world.ts
var S = 2.05;
var ROUND = 4;
var SHADE = [0.56, 0.44, 0.68];
var WALL = KITCHEN.wall;
var B42 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var bay = (x, y) => (B42[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
var nz = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = sm3(x - i), v = sm3(y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
var fbm = (x, y) => nz(x, y) * 0.55 + nz(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + nz(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
var pick = (R, v, x, y, k = 0.8) => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * k), 0, R.length - 1)];
var at2 = (p) => {
  const q = project([p[0] * S, p[1] * S, p[2] * S]);
  return [q[0], q[1]];
};
var JADE = P("#0e3440 #15484e #1d5f5c #2b7a6c #46987c #74b890");
var WAIN = P("#0a2434 #0f3240 #16444c #226058 #348068");
var LAC = P("#4a0a24 #7c1430 #b8263a #e4483c #ff7e50 #ffb47c");
var GOLD = P("#5a2a10 #a0601a #e0a030 #ffd868 #fff6c4");
var PLANK = P("#2a0f2e #43183a #5e2444 #7c344c #9c4a52 #bc6a5c #d88e68");
var SKY = P("#ff9a78 #ffb48c #ffcaa0 #ffdeb4 #fff0d0");
var HILL = [P("#d49ac0 #e8b0c0 #f8c8c0"), P("#a078b8 #b488bc #cc9cc0"), P("#6c58a0 #8068a8 #987cb0")];
var RAF = P("#1e0a24 #34122e #521c38 #742a40 #9a4048");
var BRICK = P("#4c1630 #7c2838 #ac4440 #d46a4c #f29868");
var WIN = { x: 22.8, z: 29.5, r: 10.8 };
var POLE = { y: -30, z: 56 };
var FIRE = [-40, -37.4, 5];
var SUN = { x: 27.5, z: 33.5 };
var MOON = { x: 19.2, z: 33.2, r: 4 };
var LAMP = [0, 1, 2, 3].map((i) => [-6 + i * 14.5, POLE.y, 49.4 - i % 2 * 1.2]);
var near = (p, q, r, w) => {
  const x = p[0] / S - q[0], y = p[1] / S - q[1], z = p[2] / S - q[2];
  return w / (1 + (x * x + y * y + z * z) / (r * r));
};
function warmth(p) {
  let w = near(p, FIRE, 13, 1.15);
  for (const l of LAMP) w += near(p, [l[0], l[1], l[2] - 4], 15, 0.42);
  return w;
}
function dusk(c, p, g, hero, sx, sy) {
  if (g > 0.4) return c;
  const f = Math.floor((Math.min(1.3, warmth(p)) + (hero ? 0.3 : 0)) * 7 + bay(sx, sy) * (hero ? 0.25 : 0.4)) / 7, a = hero ? [0.7, 0.62, 0.84] : [0.27, 0.29, 0.62], w = hero ? [0.62, 0.42, 0.12] : [1.02, 0.64, 0.24];
  return [Math.min(255, c[0] * (a[0] + w[0] * f) + (hero ? 0 : 5)), Math.min(255, c[1] * (a[1] + w[1] * f) + (hero ? 0 : 5)), Math.min(255, c[2] * (a[2] + w[2] * f) + (hero ? 4 : 20))];
}
var LM = { T: LAC, spec: true };
var LD = { T: LAC, bias: -0.3 };
var GM = { T: GOLD, spec: true };
var WD = { T: T.wood, grain: 0.55 };
var WK = { T: P("#2c0e22 #4e1c2c #783434 #a45a40 #d08a54"), grain: 0.55 };
var box = (r, x0, x1, y0, y1, z0, z1, m, top) => {
  const q = (a, b, c, d, w, h, k, bias = 0) => r.poly([a, b, c, d], bias ? { ...k, bias: (k.bias ?? 0) + bias } : k, 0, void 0, void 0, [[0, 0], [w, 0], [w, h], [0, h]]);
  q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], x1 - x0, z1 - z0, m, 0.05);
  q([x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], x1 - x0, y1 - y0, top ?? m, 0.08);
  q([x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], y1 - y0, z1 - z0, m, -0.05);
  q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], y1 - y0, z1 - z0, m);
};
var up = (x, y, z) => new F3([x, y, z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]);
var BLUEW = { T: T.porcelain, spec: true, alt: (q) => {
  const a = Math.sin(q[1] * 2.6) * 0.5 + Math.sin(q[1] * 5.3 + q[0] * 4) * 0.4 + Math.sin(q[0] * 5) * 0.35;
  return a > 0.72 ? T.indigo : null;
} };
function jar(r, x, y, z, w, h, m, cap = M.wood) {
  lathe(r, up(x, y, z), [[0, w * 0.66], [h * 0.12, w * 0.78], [h * 0.5, w], [h * 0.78, w * 0.8], [h * 0.9, w * 0.52], [h, w * 0.6]], m, { n: 14, m: 8, cap1: true });
  r.ell(up(x, y, z + h), [0, 0, 0], [w * 0.62, w * 0.62, w * 0.2], cap);
  r.ball([x, y, z + h + w * 0.24], w * 0.18, cap);
}
function teapot(r, x, y, z, k, m) {
  const F4 = up(x, y, z);
  lathe(r, F4, [[0, k * 0.8], [k * 0.3, k * 1.15], [k * 0.9, k * 1.3], [k * 1.4, k * 0.95], [k * 1.6, k * 0.5]], m, { n: 16, cap1: true });
  r.ell(F4.at(0, 0, k * 1.6), [0, 0, 0], [k * 0.6, k * 0.6, k * 0.22], m);
  r.ball(F4.p(0, 0, k * 1.95), k * 0.22, GM);
  curve(r, [F4.p(0, -k * 1.1, k * 0.6), F4.p(0, -k * 1.75, k * 0.9), F4.p(0, -k * 2.05, k * 1.55)], k * 0.36, k * 0.2, m);
  curve(r, [F4.p(0, k * 0.7, k * 1.35), F4.p(0, k * 0.75, k * 2.5), F4.p(0, -k * 0.75, k * 2.5), F4.p(0, -k * 0.7, k * 1.35)], k * 0.13, k * 0.13, GM);
}
function tun(r, x, y, prof, hoops, m, inner) {
  const F4 = up(x, y, 0), n = 28, stave = { T: m, grain: 0.5, alt: (q) => {
    const u = (q[1] / 2.6 % 1 + 1) % 1;
    return u < 0.09 ? [m[0], m[0], m[0], m[1], m[2]] : null;
  } };
  lathe(r, F4, prof, stave, { n, m: 12, two: inner });
  const top = prof[prof.length - 1];
  lathe(r, F4, [[top[0], top[1]], [top[0] + 0.05, top[1] - 0.75]], { T: m, bias: 0.25 }, { n, m: 1, two: { T: m, bias: 0.25 } });
  lathe(r, F4, [[top[0] - 4, top[1] - 0.95], [top[0] + 0.05, top[1] - 0.75]], inner, { n, m: 2, two: inner });
  for (const z of hoops) {
    let R = prof[0][1];
    for (let i = 1; i < prof.length; i++) if (z >= prof[i - 1][0]) R = mix(prof[i - 1][1], prof[i][1], clamp((z - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0])));
    for (const d of [-0.28, 0.28]) hoop(r, F4.p(0, 0, z + d), F4.f, F4.s, R + 0.12, 0.34, () => GM, 30);
  }
}
var WATER = 11.4;
function furniture(r) {
  const { x: tx, y: ty, r: tr, top } = KITCHEN.table, F4 = up(tx, ty, 0), k = KITCHEN.barrel;
  for (let i = 0; i < 5; i++) {
    const g2 = 0.35 + i / 5 * TAU3, d = [Math.cos(g2), Math.sin(g2), 0], q2 = (u, z) => [tx + d[0] * u, ty + d[1] * u, z];
    curve(r, [q2(9.2, 10), q2(10.2, 7.5), q2(8.4, 4), q2(8.8, 1.4), q2(10.4, 0.6)], 1.15, 0.8, LM);
    r.ball(q2(10.6, 0.8), 0.95, GM);
  }
  lathe(r, F4, [[8.6, 9.6], [9, 10.4], [10.6, 10.6]], { T: LAC, bias: -0.12, alt: (q2) => Math.abs(q2[1] / 3.2 % 1 - 0.5) + Math.abs(q2[0] - 1) * 0.5 < 0.32 ? GOLD : null }, { n: 30, m: 4 });
  lathe(r, F4, [[10.6, 11.4], [11, tr], [11.8, tr], [top, tr - 0.4], [top + 0.02, 0.2]], { T: LAC, alt: (q2) => q2[0] > 0.9 && q2[0] < 1.6 ? GOLD : null }, { n: 36, m: 6 });
  r.ell(F4, [0, 0, top], [tr - 0.9, tr - 0.9, 0.18], { T: LAC, bias: 0.05, alt: (q2) => {
    const d = Math.hypot(q2[0], q2[1]), a = Math.atan2(q2[1], q2[0]);
    return Math.abs(d - 0.86) < 0.025 || Math.abs(d - 0.45 - 0.1 * Math.cos(a * 8)) < 0.03 ? GOLD : null;
  } });
  teapot(r, tx - 5.6, ty + 0.6, top, 2.1, BLUEW);
  for (const [x, y] of [[-1.2, 6.2], [-8.8, 5.4]]) lathe(r, up(tx + x, ty + y, top), [[0, 0.6], [0.3, 0.9], [1.6, 1.25]], BLUEW, { n: 14, two: { T: P("#1c3a2a #2f6a34 #5a9a3a #8ac850") } });
  lathe(r, up(tx - 0.6, ty - 6, top), [[0, 1], [2.8, 1.25]], { T: T.bam }, { n: 12, two: M.dark });
  for (const [a, b] of [[0.3, 0.5], [-0.4, 0.2], [0.1, -0.5]]) r.cap([tx - 0.6, ty - 6, top + 1], [tx - 0.6 + a * 1.8, ty - 6 + b, top + 5.6], 0.2, 0.17, { T: LAC });
  const br = { T: BRICK, alt: (q2) => {
    const j = Math.floor(q2[1] / 1.9), u = q2[0] / 4 + (j & 1) * 0.5;
    return q2[1] / 1.9 - j < 0.12 || u - Math.floor(u) < 0.06 ? [BRICK[0], BRICK[0], BRICK[1], BRICK[1], BRICK[2]] : hash(Math.floor(u), j) > 0.7 ? [BRICK[0], BRICK[1], BRICK[1], BRICK[2], BRICK[3]] : null;
  } }, tile = { T: T.porcelain, spec: true, alt: (q2) => {
    const u = q2[0] / 3.1, v = q2[1] / 3.1, a = u - Math.floor(u) - 0.5, b = v - Math.floor(v) - 0.5;
    return Math.max(Math.abs(a), Math.abs(b)) > 0.45 ? T.iron : a * a + b * b < 0.075 || Math.abs(Math.abs(a) - Math.abs(b)) < 0.05 ? T.indigo : null;
  } };
  box(r, -53, -27.5, WALL, -38, 0, 12.4, br);
  box(r, -53.6, -26.9, WALL, -37.4, 12.4, 14.6, tile, { T: P("#3c2438 #5c3a50 #84586a #b08488 #dcb4a4") });
  box(r, -36, -29.5, WALL, -44.6, 14.6, 60, br);
  const wk = up(-44, -42.6, 14.4);
  lathe(r, wk, [[-0.6, 5.2], [0.8, 6.2], [1.5, 6.6]], M.iron, { n: 26, cap1: true });
  hoop(r, wk.p(0, 0, 1.5), wk.f, wk.s, 6.5, 0.32, () => M.steel, 26);
  r.ell(wk.at(0, 0, 1.5), [0, 0, 0], [6.1, 6.1, 1.5], { T: T.wood, bias: -0.1, alt: (q2) => Math.abs((q2[1] * 2.6 + 40) % 1 - 0.5) > 0.43 ? [T.wood[0], T.wood[0], T.wood[0], T.wood[1], T.wood[1]] : Math.hypot(q2[0], q2[1]) > 0.9 ? T.basket : null }, (q2) => q2[2] < 0);
  r.cap(wk.p(0, -1.9, 3.5), wk.p(0, 1.9, 3.5), 0.6, 0.6, LM);
  for (const s2 of [-1, 1]) curve(r, [wk.p(-1.3, s2 * 6.4, 1.3), wk.p(-0.9, s2 * 7.6, 1.8), wk.p(0.9, s2 * 7.6, 1.8), wk.p(1.3, s2 * 6.4, 1.3)], 0.42, 0.42, M.iron);
  for (const [x, y, z, l] of [[-33, -35.6, 0.9, 7], [-31.5, -34, 0.9, 6.5], [-32.4, -35, 2.5, 6.6]]) {
    r.cap([x - l / 2, y, z], [x + l / 2, y + 0.4, z], 0.95, 0.9, WK);
    r.ell(new F3([x + l / 2, y + 0.4, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [0.5, 0, 0], [0.5, 0.85, 0.85], { T: T.wood });
  }
  box(r, -54, -37.4, WALL, -44, 31, 32.2, LM);
  for (const x of [-51.6, -40]) curve(r, [[x, -47.3, 26.4], [x, -45.6, 28], [x, -44.4, 31]], 0.6, 0.6, LM);
  jar(r, -50.8, -45.8, 32.2, 2.3, 6.2, BLUEW);
  jar(r, -45.6, -45.8, 32.2, 1.9, 4.6, { T: T.jar, spec: true, alt: (q2) => q2[0] < 1.4 ? T.brass : null });
  jar(r, -41, -45.8, 32.2, 2, 5.6, { T: T.teal, spec: true, alt: (q2) => Math.abs(q2[0] - 3) < 0.35 ? T.brass : null }, GM);
  for (const [x, l] of [[-52.4, 0], [-48.6, 1], [-44.8, 2]]) {
    r.ball([x, -44.6, 30.4], 0.3, GM);
    r.cap([x, -44.6, 30], [x, -44.6, 23.5 - l * 0.3], 0.3, 0.3, l === 1 ? M.wood : M.steel);
    if (l === 1) {
      r.ell(frame([x, -44.4, 22], [0, 0.2, -1], [0, 1, 0]), [0, 0, 0], [1.9, 1.4, 0.6], M.wood);
    } else r.ell(up(x, -44.2, 22.4 - l * 0.3), [0, 0, 0], [1.75, 1.75, 1.4], M.steel, (q2) => q2[2] > 0.25);
  }
  for (let i = 0; i < 9; i++) {
    const z = 43 - i * 1.55;
    r.spike([-26.3 + (i % 2 ? 0.7 : -0.7), -46, z + 0.4], [i % 2 ? 0.7 : -0.7, 0.4, -1], 2.5, 0.62, { T: T.red, spec: true }, 6);
  }
  r.cap([-26.3, -46.3, 46], [-26.3, -46.3, 29], 0.26, 0.26, M.wood);
  for (let i = 0; i < 6; i++) r.ell(up(-24 + (i % 2 ? 0.75 : -0.75), -45.9, 42 - i * 1.7), [0, 0, 0], [0.95, 0.95, 0.85], { T: P("#8c6a90 #cdb0c4 #f4e6ec #ffffff") });
  r.cap([-24, -46.3, 46], [-24, -46.3, 32], 0.22, 0.22, M.wood);
  const A = (s2, u) => [KITCHEN.ladder.x + s2 * (3.3 - u * 0.5), -41.6 - u * 5.6, u * 62];
  for (const s2 of [-1, 1]) r.cap(A(s2, 0), A(s2, 1), 0.75, 0.65, WD);
  for (let i = 1; i < 12; i++) {
    const u = i / 12.2;
    r.cap(A(-1.12, u), A(1.12, u), 0.52, 0.52, { T: T.wood, bias: 0.1 });
    for (const s2 of [-1, 1]) {
      const q2 = A(s2, u);
      r.cap(add(q2, [-0.7, 0.35, -0.3]), add(q2, [0.7, 0.35, 0.3]), 0.24, 0.24, M.red);
      r.cap(add(q2, [-0.7, 0.35, 0.3]), add(q2, [0.7, 0.35, -0.3]), 0.24, 0.24, M.red);
    }
  }
  box(r, 5.4, 31.6, WALL, -44.1, 9.8, 11, LM, { T: LAC, bias: 0.05, grain: 0.6 });
  for (const x of [7, 30]) {
    box(r, x - 0.8, x + 0.8, -47.2, -44.6, 0, 9.8, LD);
  }
  box(r, 7.8, 29.2, -47, -44.8, 7.6, 9.8, { T: LAC, bias: -0.2, alt: (q2) => {
    const u = q2[0] % 4.2 / 4.2;
    return Math.abs(Math.abs(u - 0.5) - 0.28) < 0.05 || Math.abs(q2[1] - 1.1) < 0.16 && Math.abs(u - 0.5) > 0.28 ? GOLD : null;
  } });
  const bw = up(16.4, -45.8, 11);
  lathe(r, bw, [[0, 0.9], [0.4, 1.2], [1.7, 2.5]], BLUEW, { n: 18, two: { T: T.porcelain } });
  const pc = { T: P("#a83a54 #ec6e64 #ffa67c #ffd2a0 #fff0d8") };
  for (const [x, y, z] of [[-1, 0.5, 1.9], [1, 0.6, 1.9], [0, -0.7, 2], [0.1, 0.2, 3.1]]) {
    r.ball(bw.p(y, x, z), 1.15, pc);
  }
  leaf(r, bw.p(0.2, 0.1, 4.1), [0.8, 0.5, 0.5], [0, 0, 1], 1.7, 0.5);
  leaf(r, bw.p(0.2, 0.1, 4.1), [-0.8, 0.5, 0.4], [0, 0, 1], 1.5, 0.45);
  tun(r, KITCHEN.tub.x, KITCHEN.tub.y, [[0, 3.5], [5.6, 4.7]], [1.2, 4.2], T.wood, WK);
  r.ell(up(KITCHEN.tub.x, KITCHEN.tub.y, 4.6), [0, 0, 0], [3.85, 3.85, 0.7], { T: P("#1e0c1e #341a2a #523038 #74484a"), grain: 0.5 });
  for (let i = 0; i < 9; i++) {
    const g2 = i * 2.4;
    r.ball([KITCHEN.tub.x + Math.cos(g2) * 2.7, KITCHEN.tub.y + Math.sin(g2) * 2.7, 5.1], 0.55 + i % 3 * 0.12, { T: T.porcelain });
  }
  const cx0 = 34.6, cx1 = 51.4, cy = -42.8;
  box(r, cx0, cx1, WALL, cy, 0, 17, LM);
  for (const [a, b] of [[35.4, 42.7], [43.3, 50.6]]) {
    box(r, a, b, cy, cy + 0.35, 2, 15.4, { T: LAC, bias: 0.06, alt: (q2) => {
      const u = q2[0] / (b - a) - 0.5, v = q2[1] / 13.4 - 0.5, e = Math.max(Math.abs(u) - 0.36, Math.abs(v) - 0.4), d = Math.hypot(u * 7.3, v * 13.4);
      return Math.abs(e) < 0.03 || Math.abs(d - 2 - 0.35 * Math.cos(Math.atan2(v, u) * 6)) < 0.2 ? GOLD : null;
    } });
  }
  r.ell(up(43, cy + 0.6, 9), [0, 0, 0], [0.35, 1.7, 1.7], GM);
  for (const s2 of [-1, 1]) hoop(r, [43 + s2 * 0.8, cy + 1.1, 7.9], [1, 0, 0], [0, 0, 1], 0.75, 0.17, () => GM, 12);
  box(r, cx0 - 0.8, cx1 + 0.8, WALL, cy + 0.8, 17, 18.2, GM);
  box(r, cx0, cx0 + 1.3, WALL, cy - 0.2, 18.2, 42, LM);
  box(r, cx1 - 1.3, cx1, WALL, cy - 0.2, 18.2, 42, LM);
  r.poly([[cx0, WALL + 0.1, 18.2], [cx1, WALL + 0.1, 18.2], [cx1, WALL + 0.1, 42], [cx0, WALL + 0.1, 42]], { T: P("#1c0820 #2c0e28 #401630 #5a2038") });
  box(r, cx0, cx1, WALL, cy - 0.2, 29.4, 30.4, LM);
  box(r, cx0 - 1.2, cx1 + 1.2, WALL, cy + 1, 42, 44, LM);
  box(r, cx0 - 1.7, cx1 + 1.7, WALL, cy + 1.4, 44, 44.8, GM);
  for (const [x, z] of [[38.4, 32.7], [43, 32.7], [47.6, 32.7]]) {
    const q2 = frame([x, -45.6, z], [0, 1, 0.28], [0, 0, 1]);
    r.ell(q2, [0, 0, 0], [0.4, 2.15, 2.15], { T: T.porcelain, spec: true, alt: (v) => {
      const d = Math.hypot(v[1], v[2]), a = Math.atan2(v[2], v[1]);
      return d > 0.8 && d < 0.88 || d < 0.34 + 0.14 * Math.cos(a * 5 + x) ? T.indigo : null;
    } });
  }
  jar(r, 38.6, -45, 18.2, 2.2, 6.4, { T: T.teal, spec: true, alt: (q2) => Math.sin(q2[1] * 3) * 0.8 + q2[0] - 3 > 1.2 && q2[0] < 4.4 ? T.brass : null }, GM);
  teapot(r, 43.6, -44.8, 18.2, 1.8, { T: T.jar, spec: true });
  for (let i = 0; i < 4; i++) lathe(r, up(48, -44.9, 18.2 + i * 1.05), [[0, 0.8], [0.9, 1.9]], i % 2 ? BLUEW : { T: T.porcelain, spec: true }, { n: 14, two: { T: T.porcelain } });
  lathe(r, up(39.4, -44.6, 44.8), [[0, 3.6], [4.4, 3.8], [4.7, 4.1]], M.iron, { n: 22, cap1: true });
  lathe(r, up(39.4, -44.6, 49.5), [[0, 3.9], [1.1, 2.6], [1.6, 0.4]], M.steel, { n: 22, cap1: true });
  r.ball([39.4, -44.6, 51.6], 0.6, M.wood);
  lathe(r, up(47.4, -44.8, 44.8), [[0, 2.6], [3.2, 2.9]], { T: T.brass, spec: true }, { n: 18, cap1: true });
  tun(r, k.x, k.y, [[0, 5.2], [4, 6.2], [7, 6.5], [10, 6.3], [k.h, 5.6]], [2, 11.4], T.wood, WK);
  const q = up(KITCHEN.sack.x, KITCHEN.sack.y, 0), lin2 = { T: T.cream, grain: 0.5, alt: (v) => {
    const u = v[1], z = v[0];
    return z > 3.4 && z < 9.6 && Math.abs(u - 8.9) < 3.1 ? Math.hypot(u - 8.9, (z - 6.4) * 1.05) < 2.6 ? T.towel : null : z > 11.4 && z < 12 ? T.towel : null;
  } };
  lathe(r, q, [[0, 4.4], [0.8, 5.6], [4, 5.9], [8, 5.2], [10.4, 3.4], [11.6, 1.7], [12.4, 2], [14, 3.2]], lin2, { n: 24, m: 16, two: { T: T.cream, bias: -0.3 }, cap0: true });
  hoop(r, q.p(0, 0, 11.7), q.f, q.s, 1.9, 0.42, () => M.red, 14);
  r.ell(q.at(5.75, 0, 6.2), [0, 0, 0], [0.5, 1.5, 1.7], { T: T.bun });
  for (const s2 of [-1, 0, 1]) r.line(q.p(6.35, s2 * 0.5, 6.4), q.p(6.1, s2 * 0.25, 7.4), T.bun[1], 0, 0.3, 0.3);
  curve(r, [q.p(8.4, -3.4, 0.9), q.p(6.7, -5.6, 1.2)], 0.4, 0.5, M.wood);
  r.ell(frame(q.p(9.4, -2.1, 0.8), [0.6, 0.8, 0], [0, 0, 1]), [0, 0, 0], [2, 1.3, 0.9], M.steel, (v) => v[2] > 0.3);
  const g = up(-36.5, 33, 0);
  lathe(r, g, [[0, 4.6], [1, 5.4], [5.4, 6.4]], { ...M.basket, alt: (v) => Math.floor(v[0] / 1.1) + Math.floor(v[1] / 1.5) & 1 ? [T.basket[0], T.basket[1], T.basket[1], T.basket[2], T.basket[3]] : null }, { n: 26, m: 8, two: M.dark });
  hoop(r, g.p(0, 0, 5.5), g.f, g.s, 6.4, 0.55, () => M.basket, 24);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, x = Math.cos(a) * 3.2, y = Math.sin(a) * 3.2;
    r.ell(g.at(x, y, 6), [0, 0, 0], [1.9, 1.9, 1.7], { T: i % 3 === 0 ? T.pink : i % 3 === 1 ? P("#5c1a50 #94286c #cc4a88 #f488b0 #ffd0e0") : T.leaf, spec: true });
    for (let n = 0; n < 3; n++) leaf(r, g.p(x, y, 7.3), g.v(Math.cos(a + n * 1.3 - 1.3) * 0.8, Math.sin(a + n * 1.3 - 1.3) * 0.8, 1), [0, 0, 1], 4.4, 0.95);
  }
  for (const [x, y, l] of [[52.4, -34, 34], [54, -33, 30], [51.6, -31.6, 26]]) stalk(r, [x, y, 0], [x + 1.4, y - 9, l], 0.95, [0.2, 0.42, 0.64, 0.86], false);
  r.cap([-54.6, -31, 5], [-54, -40, 30], 0.42, 0.42, M.wood);
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.28;
    r.cap([-54.6 + Math.sin(a) * 0.6, -31, 6.4], [-54.8 + Math.sin(a) * 3.4, -29.4 + i % 3 * 0.5, 0.4], 0.42, 0.28, M.basket);
  }
  hoop(r, [-54.6, -31, 6.2], [1, 0, 0], [0, 1, 0], 1, 0.35, () => M.red, 10);
  for (const [x, y, l, w] of [[62, -423, 52, 1.5], [77, -424, 50, 1.5], [83, -432, 58, 1.7], [89, -421, 46, 1.5], [95, -430, 54, 1.6]]) {
    const z = -73, t = [x + 5 + x % 7, y, z + l];
    stalk(r, [x, y, z], t, w, [0.15, 0.32, 0.5, 0.68, 0.86], false);
    for (let i = 0; i < 5; i++) {
      const u = 0.5 + i * 0.12, s2 = i % 2 ? 1 : -1;
      leaf(r, [x + (t[0] - x) * u, y, z + l * u], [s2, 0.4, 0.1 - i % 3 * 0.3], [0, 0, 1], 11, 1.7, { T: P("#2c7a40 #4ca048 #86c850 #c4ec70 #f0ffb0") }, 0.35);
    }
  }
  r.cap([-60, POLE.y, POLE.z], [60, POLE.y, POLE.z], 0.85, 0.85, { T: P("#24100e #4c2a16 #7c4e22 #b07c38"), spec: false });
  for (const x of [-46, -31, -17, 3, 17, 31, 46]) r.cap([x - 0.3, POLE.y, POLE.z], [x + 0.3, POLE.y, POLE.z], 1.08, 1.08, { T: P("#1e0c0e #3a1c12 #5e3618 #8a5628") });
}
function view(x, z, sx, sy, t, k) {
  const a = t / ROUND * TAU3;
  let day = pick(SKY, 0.4 + (z - 19) * 0.2 + 1.6 * Math.exp(-Math.hypot(x - SUN.x, z - SUN.z) / 5), sx, sy), nt = pick(P("#3a4a9c #2c388a #202a74 #18205e"), (z - 20) * 0.19, sx, sy);
  if (hash(Math.round(x * 4), Math.round(z * 4), 3) > 0.985) nt = [200, 214, 255];
  const d = Math.hypot(x - SUN.x, z - SUN.z);
  if (d < 2.6) day = d < 2.2 ? [255, 250, 226] : [255, 226, 160];
  const m = Math.hypot(x - MOON.x, z - MOON.z);
  if (m < MOON.r) nt = Math.hypot(x - MOON.x - 1.2, z - MOON.z - 0.8) < 1 || Math.hypot(x - MOON.x + 1.3, z - MOON.z + 1.2) < 0.7 ? [226, 224, 236] : [255, 252, 232];
  else if (m < MOON.r + 1.2 + bay(sx, sy)) nt = [96, 116, 200];
  const cl = Math.sin(x * 0.5 + 1 + Math.sin(a) * 0.12) * 0.5 + Math.sin(x * 1.3) * 0.3;
  if (Math.abs(z - 34.5 - cl) < 0.55 + 0.3 * Math.sin(x * 0.9)) {
    day = [255, 246, 236];
    nt = mixc(nt, [120, 136, 208], 0.6);
  }
  HILL.forEach((h, i) => {
    const y = 28.6 - i * 2.7 + Math.sin(x * (0.35 + i * 0.13) + i * 2.4) * (2.2 - i * 0.4) + Math.sin(x * 1.1 + i) * 0.6;
    if (z < y) {
      const v = (y - z) * 0.6;
      day = pick(h, 2 - v, sx, sy);
      nt = pick([P("#26327e #2e3e90"), P("#1c2568 #232e78"), P("#141a50 #1a2260")][i], 1.4 - v, sx, sy);
    }
  });
  for (const [bx, w, ph] of [[14.6, 0.42, 0], [31.2, 0.5, 2], [29.3, 0.34, 4]]) {
    const X = bx + Math.sin(a + ph) * 0.35 * ((z - 18) / 14) + (z - 24) * 0.04;
    if (Math.abs(x - X) < w) {
      day = x < X ? [92, 148, 74] : [58, 104, 72];
      nt = [16, 30, 66];
      if (Math.abs((z * 0.32 + ph) % 1 - 0.5) < 0.05) day = [44, 82, 62];
    }
    for (let i = 0; i < 7; i++) {
      const lz = 21 + i * 2.7 + ph * 0.3, s2 = i % 2 ? 1 : -1, u = (x - X) * s2, dz = z - lz + u * 0.35 + Math.sin(a + i) * 0.12 * u;
      if (u > 0 && u < 3.2 && Math.abs(dz) < 0.42 * Math.sin(u / 3.2 * Math.PI)) {
        day = dz > 0 ? [132, 186, 84] : [78, 136, 78];
        nt = [20, 38, 78];
      }
    }
  }
  return k <= 0 ? day : k >= 1 ? nt : mixc(day, nt, k);
}
function wall(x, z, sx, sy) {
  const wd = Math.hypot(x - WIN.x, z - WIN.z);
  if (wd < WIN.r) {
    const bar = Math.abs(x - WIN.x) < 0.42 || Math.abs(z - WIN.z) < 0.42 || Math.abs(Math.hypot(x - WIN.x, z - WIN.z) - 5.2) < 0.38 || wd > 5.2 && Math.abs(Math.abs(x - WIN.x) - Math.abs(z - WIN.z)) < 0.55;
    return bar ? { c: pick(LAC, 1.6 + (z - WIN.z) * 0.06, sx, sy) } : null;
  }
  if (wd < WIN.r + 2) {
    const e = (wd - WIN.r) / 2, a = Math.atan2(z - WIN.z, x - WIN.x);
    if (e > 0.36 && e < 0.62) return { c: pick(GOLD, 2.2 + Math.sin(a + 2.4) * 1.6 + (Math.sin(a * 40) > 0.6 ? -1 : 0), sx, sy) };
    return { c: pick(LAC, 2.4 + Math.sin(a + 2.4) * (e < 0.5 ? -1.4 : 1.4), sx, sy) };
  }
  const post = (c2, w) => {
    const u2 = (x - c2) / w;
    return Math.abs(u2) < 1 ? { c: Math.abs(z - 4) < 0.5 || Math.abs(z - 3) < 0.3 || Math.abs(z - 43) < 0.5 ? pick(GOLD, 2.6 - u2 * 1.6, sx, sy) : pick(LAC, 2.3 - u2 * 1.9 + (fbm(x * 2, z * 0.4) - 0.5) * 1.2, sx, sy) } : null;
  };
  if (z > 46 && z < 52) {
    const v2 = z - 46;
    if (v2 < 0.5 || v2 > 5.5) return { c: pick(GOLD, v2 < 0.5 ? 1.4 : 2.6, sx, sy) };
    const u2 = (x + 60) / 7.5 % 1 - 0.5, d = Math.hypot(u2 * 7.5, (v2 - 3) * 1.15), a = Math.atan2(v2 - 3, u2 * 7.5);
    if (Math.abs(d - 1.5 - 0.3 * Math.cos(a * 6)) < 0.3 || d < 0.6) return { c: pick(GOLD, 2.4, sx, sy) };
    if (Math.abs(Math.abs(u2 * 7.5) - 3 + Math.abs(v2 - 3) * 0.5) < 0.24) return { c: pick(T.teal, 2.6, sx, sy) };
    return { c: pick(LAC, 1.4 + v2 * 0.22, sx, sy) };
  }
  if (z >= 52) {
    const r = (x + 61) / 10 % 1 - 0.5;
    return { c: Math.abs(r) < 0.17 ? pick(RAF, 2.6 - r * 8 - (z - 52) * 0.12, sx, sy) : pick(RAF, 0.5 + (Math.abs(z * 0.6 % 1 - 0.5) < 0.06 ? -1 : 0), sx, sy) };
  }
  const { x0, x1 } = KITCHEN.door;
  if (x > x0 - 1.8 && x < x1 + 1.8 && z < 33) {
    if (x > x0 && x < x1 && z < 31.1) return { c: z < 3 ? pick(P("#14081e #1e0c26 #2a122e"), 2 - z * 0.6 + (Math.abs(x * 0.45 % 1 - 0.5) < 0.06 ? -1 : 0), sx, sy) : pick(P("#0c0616 #140a20 #1c0e2a"), 1.6 - z * 0.06, sx, sy) };
    const e = Math.min(Math.abs(x - x0 + 0.9), Math.abs(x - x1 - 0.9), Math.abs(z - 32));
    return { c: e < 0.22 ? pick(GOLD, 2.2, sx, sy) : pick(LAC, 2.6 - (x - x0 < 0 ? x - x0 + 0.9 : 0) * 0.8, sx, sy) };
  }
  const p = post(-25.2, 1.9) ?? post(55.4, 2.2) ?? post(-56.4, 2.2);
  if (p) return p;
  if (Math.abs(x - 5) < 4.2 && z > 26.5 && z < 43) {
    const u2 = x - 5;
    if (z > 42.2 || z < 27.3) return { c: pick(T.wood, 2.6 - z % 0.8, sx, sy) };
    if (Math.abs(u2) > 3.6 || z > 40.8 || z < 28.8) return { c: pick(T.teal, 1.7, sx, sy) };
    const hl = 34.5 + Math.sin(u2 * 1.3) * 1.6 + Math.sin(u2 * 3) * 0.5, h2 = 31.4 + Math.sin(u2 * 1.1 + 2) * 1.1;
    if (Math.hypot(u2 - 1.6, z - 38.6) < 0.95) return { c: [226, 66, 56] };
    if (z < h2) return { c: pick(P("#4a5490 #6a78ac #a4b0cc #e8e6dc"), 0.4 + (h2 - z) * 1.5, sx, sy) };
    if (z < hl) return { c: pick(P("#8a96be #b4bed4 #dcdcd8 #f6eedc"), 0.6 + (hl - z) * 1.4, sx, sy) };
    return { c: pick(P("#e8dcc0 #f6eedc #fffbee"), 1 + fbm(x, z) * 1.4, sx, sy) };
  }
  if (z < 11.6) {
    if (z > 10.6) return { c: pick(GOLD, 1.2 + (z - 10.6) * 1.6, sx, sy) };
    if (z < 1.6) return { c: pick(LAC, 0.8 + z * 0.6, sx, sy) };
    const u2 = (x + 60) % 7 / 7 - 0.5, v2 = (z - 6.1) / 9, e = Math.max(Math.abs(u2) - 0.36, Math.abs(v2) - 0.34);
    return { c: Math.abs(e) < 0.018 ? pick(GOLD, 1.5, sx, sy) : pick(WAIN, (e < 0 ? 2.1 : 1.3) + (Math.abs(e) < 0.05 ? u2 + v2 > 0 ? 1 : -1 : 0) + fbm(x * 0.6, z * 0.6), sx, sy) };
  }
  const i = Math.floor((x + 60) / 9.5 + (Math.floor((z - 12) / 7) & 1) * 0.5), j = Math.floor((z - 12) / 7), u = ((x + 60) / 9.5 + (j & 1) * 0.5 - i - 0.5) * 9.5, v = z - 12 - j * 7 - 3.5;
  let c = 1.6 + fbm(x * 0.09 + 3, z * 0.13) * 2.6 + (z - 12) * 0.022;
  c += (fbm(x * 1.4, z * 1.4) - 0.5) * 0.9;
  const sw = (a, b, r) => Math.abs(Math.hypot(u - a, v - b) - r) < 0.17;
  if (sw(-1, 0, 1) && v > -0.2 || sw(0.6, 0.2, 1.3) && v > -0.2 || sw(2.1, 0, 0.8) && v > -0.2 || Math.abs(v + 0.25) < 0.16 && u > -2.8 && u < 3.8) return { c: pick(P("#3a8a6c #6cae7c #c8c46c"), 1.1 + c * 0.18, sx, sy) };
  return { c: pick(JADE, c, sx, sy) };
}
function floor(x, y, sx, sy) {
  const wv = 5.2, j = Math.floor((y + 200) / wv), v = (y + 200) / wv - j, off = hash(j, 5) * 30, i = Math.floor((x + 200 + off) / 27), u = (x + 200 + off) / 27 - i, tone2 = hash(i, j) * 1.5;
  if (v < 0.06 || u < 0.012) return PLANK[0];
  const edge = v < 0.14 ? 0.7 : v > 0.9 ? -0.6 : 0;
  const g = fbm(x * 0.12 + i * 7, y * 1.6 + j * 3), kn = Math.hypot((x + 200 + off) % 27 - 9 - hash(i, j, 2) * 10, (v - 0.5) * wv * 1.7), ring2 = kn < 2.6 && hash(i, j, 3) > 0.6 ? Math.sin(kn * 5) * 0.8 : 0;
  let c = 1.9 + tone2 + (g - 0.5) * 2.6 + edge + ring2;
  if (Math.min(u, 1 - u) < 0.03 && Math.abs(Math.abs(v - 0.5) - 0.28) < 0.05) c -= 2;
  const lx = x - 17 - (y + 14) * 0.42, ly = (y + 16) * 0.92, d = Math.hypot(lx * 0.92, ly);
  if (d < 13.5) {
    const bar = Math.abs(lx) < 0.55 || Math.abs(ly) < 0.6 || Math.abs(d - 6.6) < 0.5 || d > 6.6 && Math.abs(Math.abs(lx) - Math.abs(ly)) < 0.7;
    if (!bar) c += 1.55;
  }
  c -= 2.2 * Math.exp(-(y - WALL) / 3.4) + clamp((Math.abs(x) - 44) / 16) * 1.2 + clamp((y - 20) / 16) * 0.8;
  return pick(PLANK, c, sx, sy);
}
var Place = class {
  z = new Float32Array(W * H).fill(1e9);
  pos = new Float32Array(W * H * 3);
  shut = new Uint8Array(W * H);
  obj = new Uint8Array(W * H);
  day = new Uint32Array(W * H);
  night = new Uint32Array(W * H);
  win = [];
  blend = new Uint32Array(W * H);
  bk = -1;
  constructor() {
    const px2 = new Px(), D2 = px2.data, near2 = [0, 0, 0], gate = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, r2 = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], tw = (WALL * S - CAM[1]) / r2[1], tf = r2[2] < -1e-4 ? -CAM[2] / r2[2] : 1e9, t = Math.min(tw, tf), p = add(CAM, r2, t);
      this.z[i] = t;
      let c, n = null;
      if (tf < tw) c = floor(p[0] / S, p[1] / S, x, y);
      else {
        const s2 = wall(p[0] / S, p[2] / S, x, y);
        if (s2) {
          c = s2.c;
          const e = p[2] / S;
          if (e > 40 && e < 46) c = mixc(c, [20, 10, 44], 0.34 * step(41, 46, e));
        } else {
          c = [0, 0, 0];
          this.win.push(i);
          this.z[i] = 1e9;
        }
        if (p[2] / S < 31.1 && p[0] / S > KITCHEN.door.x0 && p[0] / S < KITCHEN.door.x1) gate.push(i);
      }
      n = dusk(c, p, 0, 0, x, y);
      const o = i * 4;
      D2[o] = c[0];
      D2[o + 1] = c[1];
      D2[o + 2] = c[2];
      D2[o + 3] = 255;
      this.night[i] = 4278190080 | n[2] << 16 | n[1] << 8 | n[0];
    }
    const r = new Rig();
    furniture(r);
    mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S);
    const sh2 = new Shade();
    sh2.build([r]);
    const base = new Uint8ClampedArray(D2);
    for (let i = 0; i < W * H; i++) {
      if (this.z[i] > 1e8) continue;
      const p = add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], this.z[i]);
      if (sh2.hit(p[0], p[1] + 0.3, p[2] + 0.2, 1.6)) {
        this.shut[i] = 1;
        for (let c = 0; c < 3; c++) base[i * 4 + c] *= SHADE[c];
        const n = this.night[i], q = [n & 255, n >> 8 & 255, n >> 16 & 255].map((v, c) => v * (0.5 + SHADE[c] * 0.4));
        this.night[i] = 4278190080 | q[2] << 16 | q[1] << 8 | q[0];
      }
    }
    const shot = (tint) => {
      px2.obj.fill(0);
      px2.z.set(this.z);
      D2.set(base);
      paintRig(px2, r, 1, { out: [24, 8, 34], inner: 1.6 }, sh2, tint);
    };
    shot((c, p, g) => {
      const q = project(p);
      return dusk(c, p, g, 0, q[0] | 0, q[1] | 0);
    });
    const u = new Uint32Array(D2.buffer, D2.byteOffset, W * H);
    for (let i = 0; i < W * H; i++) if (px2.obj[i] || u[i] !== new Uint32Array(base.buffer)[i]) this.night[i] = u[i];
    shot();
    this.day.set(u);
    for (let i = 0; i < W * H; i++) if (px2.obj[i]) this.obj[i] = 1;
    for (const i of this.win) this.shut[i] = 1;
    this.win = this.win.filter((i) => !px2.obj[i]);
    this.z.set(px2.z);
    for (const i of gate) if (!px2.obj[i]) this.z[i] += 60;
    for (let i = 0; i < W * H; i++) {
      const p = this.z[i] < 1e8 ? add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], this.z[i]) : near2;
      this.pos.set(p, i * 3);
    }
  }
  /** Комната целиком: k — вечер 0…1. */
  paint(px2, t, k) {
    const d = new Uint32Array(px2.data.buffer, px2.data.byteOffset, W * H);
    k = Math.round(clamp(k) * 24) / 24;
    if (k <= 0) d.set(this.day);
    else if (k >= 1) d.set(this.night);
    else {
      if (this.bk !== k) {
        this.bk = k;
        for (let i = 0; i < W * H; i++) {
          const a = this.day[i], b = this.night[i], m = (s2) => Math.round(mix(a >> s2 & 255, b >> s2 & 255, k));
          this.blend[i] = 4278190080 | m(16) << 16 | m(8) << 8 | m(0);
        }
      }
      d.set(this.blend);
    }
    const put = (i, c) => {
      d[i] = 4278190080 | c[2] << 16 | c[1] << 8 | c[0];
    };
    for (const i of this.win) {
      const x = i % W, y = i / W | 0, tt = (WALL * S - CAM[1]) / RAY[i * 3 + 1];
      put(i, view((CAM[0] + RAY[i * 3] * tt) / S, (CAM[2] + RAY[i * 3 + 2] * tt) / S, x, y, t, k));
    }
    this.hearth(px2, d, t);
    this.water(d, t, k);
  }
  /** Устье печи: арка, угли, язычки огня. */
  hearth(px2, d, t) {
    const a = t / ROUND * TAU3, [x0, y0] = at2([-45.6, -37.9, 9.6]), [x1, y1] = at2([-34.4, -37.9, 0.6]), F4 = P("#3a0a18 #a01c1c #f0501c #ff9c30 #ffe070 #fffbd8");
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      const i = y * W + x;
      if (this.pos[i * 3 + 1] / S > -37.2 || this.pos[i * 3 + 1] / S < -38.6) continue;
      const u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2), v = (y1 - y) / (y1 - y0), e = v < 0.55 ? Math.abs(u) : Math.hypot(u, (v - 0.55) / 0.45);
      if (e > 1) continue;
      if (e > 0.84) {
        const s2 = Math.floor(Math.atan2(v - 0.5, u) * 4);
        d[i] = s2 & 1 ? 4283198164 : 4281875612;
        continue;
      }
      let h = 0;
      for (let n = 0; n < 5; n++) {
        const c2 = -0.62 + n * 0.31, ph = n * 1.7;
        h = Math.max(h, (0.52 + 0.18 * Math.sin(a * (2 + n % 3) + ph) + 0.1 * Math.sin(a * 5 + ph * 2)) * (1 - Math.abs(u - c2 - 0.07 * Math.sin(a * 3 + ph + v * 5)) / 0.3));
      }
      const q = (h - v) * 6 + (v < 0.16 ? 2 : 0);
      const c = q <= 0 ? [44, 8, 26] : F4[clamp(Math.floor(q + bay(x, y) * 0.6), 0, 5)];
      d[i] = 4278190080 | c[2] << 16 | c[1] << 8 | c[0];
    }
  }
  pool = null;
  /** Вода в бочке: дрожит и ловит окно. */
  water(d, t, k) {
    if (!this.pool) {
      this.pool = [];
      const b = KITCHEN.barrel;
      for (let i = 0; i < W * H; i++) {
        const r2 = RAY[i * 3 + 2];
        if (r2 >= 0) continue;
        const tt = (WATER * S - CAM[2]) / r2, x = (CAM[0] + RAY[i * 3] * tt) / S - b.x, y = (CAM[1] + RAY[i * 3 + 1] * tt) / S - b.y;
        if (Math.hypot(x, y) < 5 && tt < this.z[i] + 0.4) {
          this.pool.push({ i, x, y });
          this.z[i] = tt;
        }
      }
    }
    const a = t / ROUND * TAU3, R = T.water;
    for (const q of this.pool) {
      const v = 1.5 + Math.sin(q.x * 1.1 + a) * 0.6 + Math.sin(q.y * 1.7 - a * 2 + q.x * 0.6) * 0.6 - Math.exp((Math.hypot(q.x, q.y) - 5) * 1.4) * 1.2, gl2 = Math.hypot(q.x - 1.4 + Math.sin(a) * 0.2, (q.y + 1) * 1.6) < 1.1 ? 2 : 0, x = q.i % W, y = q.i / W | 0;
      let c = pick(R, v + gl2, x, y);
      if (k > 0) c = mixc(c, [c[0] * 0.45 + 20, c[1] * 0.5 + 16, c[2] * 0.8 + 20], k);
      d[q.i] = 4278190080 | c[2] << 16 | c[1] << 8 | c[0];
    }
  }
};

// works/ponchik/src/panda.ts
var BODY_Z = 10;
var HEAD = [7.6, 9.4, 8.2];
var HEAD_PITCH = -0.2;
var SHOULDER = [0.4, 6.2, 4.6];
var HIP = [0.6, 4.1, -5];
var UPPER = 4.1;
var FORE = 3.9;
var THIGH = 2.6;
var SHIN = 2.5;
var clear = (q, t, Hd, tm) => {
  let p = t;
  for (let n = 0; n < 6; n++) {
    let w = 0, dir2 = [0, 0, 0];
    for (let i = 4; i <= 10; i++) {
      const u = i / 10;
      if (tm > 0.5 && u > 0.82) continue;
      const x = mixV(q, p, u), d = sub(x, Hd.o), l = [dot(d, Hd.f) / (HEAD[0] + 1.2), dot(d, Hd.s) / (HEAD[1] + 1.2), dot(d, Hd.u) / (HEAD[2] + 1.2)], e = len(l);
      if (e < 1 && (1 - e) / u > w) {
        w = (1 - e) / u;
        dir2 = norm(Hd.v(l[0] + 0.25, l[1], l[2] * 0.3));
      }
    }
    if (w < 0.01) break;
    p = add(p, dir2, w * 9);
  }
  return p;
};
var RHAND = [2.6, 8.4, 8.6];
var RFOOT = [1.3, 4.4, 1.35];
var AZ = 0.44;
var EL = 0.08;
function toUs(F4, share, cap) {
  let d = Math.PI / 2 - Math.atan2(F4.f[1], F4.f[0]);
  while (d > Math.PI) d -= TAU3;
  while (d < -Math.PI) d += TAU3;
  return Math.max(-cap, Math.min(cap, d * share));
}
var around = (q, d0, Hd, L2) => {
  let d = d0;
  for (let n = 0; n < 30; n++) {
    let w = 0, out = [0, 0, 0];
    for (let i = 2; i <= 12; i++) {
      const u = i / 12, v = sub(add(q, d, L2 * u), Hd.o), e = [dot(v, Hd.f) / (HEAD[0] + 2.2), dot(v, Hd.s) / (HEAD[1] + 2), dot(v, Hd.u) / (HEAD[2] + 2.4)], l = Math.hypot(...e);
      if (1 - l > w) {
        w = 1 - l;
        out = norm(v);
      }
    }
    if (w <= 0) break;
    d = norm(add(d, out, 0.12 + w * 0.5));
  }
  return d;
};
var outside = (q, Hd, m) => {
  const v = sub(q, Hd.o), l = Math.hypot(dot(v, Hd.f) / (HEAD[0] + m), dot(v, Hd.s) / (HEAD[1] + m), dot(v, Hd.u) / (HEAD[2] + m));
  return l >= 1 ? q : add(Hd.o, v, 1 / Math.max(l, 0.3));
};
var within = (a, b, m) => {
  const d = sub(b, a), l = len(d);
  return l > m ? add(a, d, m / l) : b;
};
var onHead = (F4, R, az, el) => {
  const d = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
  return { p: F4.p(R[0] * d[0], R[1] * d[1], R[2] * d[2]), n: norm(F4.v(d[0] / R[0], d[1] / R[1], d[2] / R[2])) };
};
var patch = (q) => {
  if (q[0] < 0.2) return false;
  for (const s2 of [-1, 1]) {
    const az = Math.atan2(q[1] * s2, q[0]) - AZ, el = Math.asin(Math.max(-1, Math.min(1, q[2]))) - EL, a = az * 0.825 + el * 0.565, b = -az * 0.565 + el * 0.825, e = (a / 0.31) ** 2 + (b / (b < 0 ? 0.5 : 0.35)) ** 2;
    if (e < 1 + 0.1 * Math.sin(Math.atan2(b, a) * 11)) return true;
  }
  return false;
};
var strideFoot = (t, off) => {
  const p = t + off - Math.floor(t + off);
  if (p < 0.5) return { f: STRIDE * (0.25 - p), up: 0, on: true };
  const u = 2 * (p - 0.5);
  return { f: STRIDE * (-0.25 - 0.5 * u + 3 * u * u - 2 * u * u * u), up: Math.sin(Math.PI * u) ** 2, on: false };
};
var rowsAt = (n, t, a0, a1, dt = 0.03) => Array.from({ length: n }, (_, i) => [t + (hash(i, n, Math.round(t * 100)) - 0.5) * dt * 2, a0 + (i + 0.5) / n * (a1 - a0)]);
var BUTTON = { T: P("#8a5a10 #e0a020 #ffe060 #fffbd0"), spec: true };
var apron = (red) => ({ T: red ? T.red : T.brass, alt: (q) => {
  const x = q[0] / 2.1, y = q[1] / 2.1, i = Math.floor(y), u = x + (i & 1) * 0.5 - Math.floor(x + (i & 1) * 0.5) - 0.5, v = y - i - 0.5;
  return u * u + v * v < 0.05 ? T.cream : null;
} });
var APRON = { ...apron(true), bias: 0.22 };
var TRIM = { T: T.brass, bias: 0.15 };
var TOWEL = { T: T.towel, alt: (q) => {
  const v = q[0] - Math.floor(q[0] / 5) * 5;
  return v < 0.8 || v > 1.4 && v < 1.8 ? T.cream : null;
} };
var TOWEL2 = { T: T.towel, bias: -0.25 };
var MITT = { T: T.red, alt: (q) => Math.abs((q[0] + 40) % 1.5 - 0.75) < 0.1 ? [T.red[0], T.red[1], T.red[1], T.red[2], T.red[3]] : null };
function panda(r, F4, FT, A, j, cx) {
  const a = (k) => A[k] ?? 0, knight = a("form") > 0.5, heat = a("heat"), gait = a("gaitT"), gw = sat(a("gait")), walk2 = gw > 1e-3, sway = gw * (1 - sat((a("dash") - 0.16) / 0.16)), sit = a("sit"), on = 1 - sat(a("air")), wheel = a("wheel") > 0.5;
  const hot = (k) => heat > 0.02 && k < heat * 1.08;
  const z = BODY_Z - a("crouch") + a("jump") + a("lift") + (walk2 ? 0.5 * sway * Math.abs(Math.sin(gait * TAU3)) : 0) + cx.breath * 0.15 - sit * 4.2;
  const Ra = F4.at(a("lean") - sit, a("drift"), z).pitch(a("pitch") - sit * 0.22).roll(a("roll") + (walk2 ? 0.1 * sway * Math.sin(gait * TAU3) : 0)).turn(a("twist"));
  const solid = a("clipZ") < 0.01 && a("sx") < 0.01 && a("hidden") < 0.5, low = Math.min(Ra.p(0, 0, -2.6)[2] - 5.9, Ra.p(0, 0, 3)[2] - 5.2, Ra.p(0.6, 0, 12.4)[2] - 7.8), R = solid && low < 0 ? new F3(add(Ra.o, [0, 0, 1], -low), Ra.f, Ra.s, Ra.u) : Ra;
  j.body = R.o;
  j.belly = R.p(7, 0, -0.5);
  r.tag = "\u0442\u0435\u043B\u043E";
  r.hull("\u0442\u0435\u043B\u043E", R.p(0, 0, -2.2), R.p(0, 0, 3), 6.2, 5.2);
  const LT2 = 15.6, coat = { T: T.white, fur: 0.6, rim: P("#ffe6b0")[0], alt: (q2) => {
    const L2 = q2[0];
    return L2 > 10.4 + jag(q2[1], 1.5, 1.5) - 0.4 ? T.black : hot(L2 / LT2 * 0.5) ? T.heat : null;
  } }, br = 1 + cx.breath * 0.012;
  const surf = lathe(r, R, [[-7.8, 3.2], [-6.8, 5.6], [-4.2, 7], [-0.6, 7.3], [2.6, 6.5], [5.4, 5], [7.4, 2.9]], coat, { n: 26, m: 14, kx: 1.1 * br, cap0: true, cap1: true });
  const wt = heat > 0.5 ? M.heatT : M.whiteT, wd = heat > 0.5 ? M.heatD : M.whiteD;
  locks(r, surf, [...rowsAt(13, 0.2, 0, TAU3), ...rowsAt(9, 0.4, -2.9, -0.25), ...rowsAt(4, 0.44, -0.3, 0.35), ...rowsAt(4, 0.44, 2.8, 3.45)].filter((q2) => !knight || Math.sin(q2[1]) > -0.35), 1.5, 0.5, wt, wd);
  locks(r, surf, [...rowsAt(15, 0.68, 0, TAU3), ...knight ? [] : rowsAt(9, 0.83, -2.9, -0.2)].filter((q2) => !knight || Math.sin(q2[1]) > -0.35), 1.5, 0.5, M.blackT, M.blackD);
  r.tag = "\u0445\u0432\u043E\u0441\u0442";
  if (!knight) {
    const c = R.p(-6.9, 0, -4.6);
    if (solid && c[2] < 2) c[2] = 2;
    r.ball(c, 1.75, { ...M.whiteT, fur: 0.6 });
    if (!r.dry && !r.thin) for (let i = 0; i < 9; i++) {
      const b = i * 2.4, n = norm(R.v(-0.8, Math.cos(b), Math.sin(b)));
      tuft(r, add(c, n, 1.2), add(c, n, 2.7), 0.6, n, M.whiteT, M.whiteD);
    }
  }
  if (!r.dry && !r.thin) {
    r.tag = "\u0444\u0430\u0440\u0442\u0443\u043A";
    const G = [];
    for (let i = 0; i <= 7; i++) {
      const t = 0.63 - i * 0.063, w = 0.86 + i * 0.035 - (i === 7 ? 0.14 : 0);
      G.push(Array.from({ length: 11 }, (_, k) => surf(t, Math.PI / 2 + (k - 5) / 5 * w, 0.24 + (i === 7 ? 0.1 : 0) + 0.06 * Math.sin(k * 1.9 + i)).p));
    }
    sheet(r, G, APRON, { ...APRON, bias: -0.4 }, (i, k) => [i * 1.35, (k - 5) * 1.5], -1);
    for (let k = 0; k < 10; k++) r.cap(G[7][k], G[7][k + 1], 0.2, 0.2, TRIM);
    for (const k of [0, 10]) for (let i = 0; i < 7; i++) r.cap(G[i][k], G[i + 1][k], 0.17, 0.17, TRIM);
    const Q2 = [];
    for (let i = 0; i < 4; i++) Q2.push(Array.from({ length: 5 }, (_, k) => surf(0.46 - i * 0.052, Math.PI / 2 + (k - 2) * 0.17, 0.5 + (i === 0 ? 0.12 : 0)).p));
    sheet(r, Q2, { T: T.brass, bias: 0.28 }, { T: T.brass, bias: -0.2 }, (i, k) => [i, k], -1);
    for (let k = 0; k < 4; k++) r.cap(Q2[0][k], Q2[0][k + 1], 0.2, 0.2, M.red);
    const bn = surf(0.4, Math.PI / 2, 0.72), BF = frame(bn.p, bn.n, bn.d);
    r.ell(BF, [0, 0, 0], [0.34, 0.95, 0.78], { T: T.bun });
    for (const k of [-0.4, 0, 0.4]) r.line(BF.p(0.36, k * 1.2, 0.05), BF.p(0.36, k * 0.4, 0.7), T.bun[1], 0, 0.3, 0.25);
    const str = Array.from({ length: 27 }, (_, k) => surf(0.63, k / 26 * TAU3, 0.22).p);
    curve(r, str, 0.3, 0.3, M.red);
    const kn = surf(0.63, -Math.PI / 2, 0.55);
    if (!knight) r.ball(kn.p, 0.62, M.red);
    if (!knight) for (const s2 of [-1, 1]) {
      const c = add(add(kn.p, R.s, s2 * 1.5), R.u, 0.55);
      r.ell(frame(c, kn.n, R.v(0, s2 * 0.45, 1)), [0, 0, 0], [0.34, 1.35, 0.72], M.red);
      curve(r, [kn.p, add(add(kn.p, R.s, s2 * 0.9), R.u, -1.5), add(add(kn.p, R.s, s2 * 1.25 + 0.2 * Math.sin(cx.t * TAU3 * 0.75 + s2)), R.u, -3.1)], 0.3, 0.2, M.red);
    }
  }
  if (wheel) {
    const hub = R.p(0.8, 0, -6.4), ph = cx.t * TAU3 * 5;
    for (let i = 0; i < 6; i++) {
      const g = ph + i * TAU3 / 6, L2 = 4.6 * (Math.sin(g) > 0 ? 1 - 0.75 * Math.sin(g) : 1), e = add(hub, R.v(Math.cos(g) * L2, (i % 2 ? 1 : -1) * 2.6, Math.sin(g) * L2));
      e[2] = Math.max(e[2], 2.8);
      r.tag = "\u043D\u043E\u0433\u0430" + (i % 2 ? "\u041F" : "\u041B");
      r.cap(add(hub, R.s, i % 2 ? 1.6 : -1.6), e, 1.9, 1.65, M.black);
      foot2(r, frame(e, R.v(-Math.sin(g), 0, Math.cos(g)), R.v(-Math.cos(g), 0, -Math.sin(g))), 0.85);
    }
    j.footL = R.p(0.8, -2.6, -11);
    j.footR = R.p(0.8, 2.6, -11);
  } else for (const s2 of [-1, 1]) {
    const n = s2 < 0 ? "L" : "R", t = "\u043D\u043E\u0433\u0430" + (s2 < 0 ? "\u041B" : "\u041F"), st = walk2 ? strideFoot(gait, s2 < 0 ? 0 : 0.5) : { f: 0, up: 0, on: true }, hip = R.p(HIP[0], s2 * HIP[1], HIP[2]), rest = [RFOOT[0] + st.f * gw + sit * 3.6, s2 * (RFOOT[1] + sit * 0.6), RFOOT[2] + st.up * gw * 1.5 + sit * 0.3], goal = goalAt(A, "foot" + n, rest), g = goal ?? rest;
    const air = R.p(1.4 + a("kick") * s2 * 1.2 + a("tuck") * 1.8 + a("legsUp") * 3, s2 * 4.3 * (1 - 0.8 * a("click")), -9.2 + a("tuck") * 3.2 + a("legsUp") * 2), tw = walk2 ? 0 : sat(a("turnW")), up3 = tw * Math.max(0, Math.sin(a("turnT") * 2.6 + (s2 < 0 ? 0 : Math.PI))) * 1.3, ft = within(hip, mixV(air, FT.p(g[0], g[1], g[2] + up3), on), (THIGH + SHIN) * 1.12);
    if (on > 0.5 && st.on && !goal && tw < 0.15) cx.planted.push("foot" + n);
    const kn = ik(hip, ft, THIGH, SHIN, R.v(1, s2 * 0.2, 0.2));
    if (solid && kn[2] < 1.7) kn[2] = 1.7;
    r.tag = t;
    r.hull(t, hip, kn, 1.7, 1.6);
    r.hull(t, kn, ft, 1.6, 1.4);
    const L2 = limb(r, bend2(hip, kn, ft), [[2.6, 2.5, 2.5], [2.65, 2.6, 2.6], [2.3, 2.3, 2.3], [2.05, 2.05, 2.05], [1.8, 1.8, 1.8]], R.f, M.black);
    locks(r, L2, [...rowsAt(7, 0.35, 0, TAU3), ...rowsAt(8, 0.62, 0, TAU3)], 1.3, 0.46, M.blackT, M.blackD, 1);
    if (solid && ft[2] < 1.35) ft[2] = 1.35;
    foot2(r, frame(ft, on > 0.6 ? FT.v(1, s2 * 0.12, 0) : R.v(1, s2 * 0.12, -0.25 * (1 - on)), on > 0.6 ? [0, 0, 1] : R.u), 1);
    j["foot" + n] = ft;
  }
  const Hd0 = R.at(0.6, 0, 12.4 + a("neck")).turn(toUs(F4, 0.65, 0.75) * Math.max(0, Math.cos(a("pitch"))) + a("gaze")).pitch(HEAD_PITCH + a("nod")).roll(a("tilt"));
  const sheet1 = sat(-a("sqy") / 0.45) * (a("sqx") < -0.4 ? 0 : 1), ff = Math.max(sat(a("flatFace")), sheet1), toCam = sheet1 > 0.3 ? [0, 1, 0.12] : norm(sub(mul(CAM, 1 / S), Hd0.o)), Hd = ff > 0.01 ? frame(Hd0.o, mixV(Hd0.f, toCam, ff), mixV(Hd0.u, norm(add([0, 0, 1], R.s, 0.16)), ff)) : Hd0;
  const h = new Rig();
  h.skin = 6e3;
  h.dry = r.dry;
  h.thin = r.thin;
  h.face = r.face;
  head(h, Hd, A, j, cx, knight, heat);
  if (a("flatFace") > 0.01) {
    const k = 0.55 * a("flatFace"), o = Hd.p(-HEAD[0] * 0.2, 0, 0);
    mapRig(h, (p) => add(p, Hd.f, -dot(sub(p, o), Hd.f) * k), 1);
  }
  if (a("jar") > 0.5) {
    h.prims = [];
    honeyPot(h, Hd, j);
  }
  r.prims.push(...h.prims);
  r.hulls.push(...h.hulls);
  const inPot = a("jar") > 0.5, bam = a("bamboo") > 0.5 && !(inPot && a("bambooEar") > 0.5), ear = sm3(sat(a("bambooEar")));
  const handAt = (n, s2) => {
    const rest = [RHAND[0] + (walk2 ? -1.6 * s2 * Math.sin(gait * TAU3) * gw : 0), s2 * RHAND[1], RHAND[2] + z - BODY_Z], g = goalAt(A, "hand" + n, rest) ?? rest;
    return FT.p(g[0], g[1], g[2]);
  };
  for (const s2 of [-1, 1]) {
    const n = s2 < 0 ? "L" : "R", sh2 = R.p(SHOULDER[0], s2 * SHOULDER[1], SHOULDER[2]);
    j["hand" + n] = within(sh2, handAt(n, s2), (UPPER + FORE) * 1.04);
    if (solid && j["hand" + n][2] < 3) j["hand" + n][2] = 3;
  }
  const grip = {};
  let bot = null, top = null;
  if (bam) {
    const q2 = j.handR, tm = sat(a("toMouth") + (a("chew") ? 1 : 0)) * step(0.72, 0.93, dot(Hd.f, R.f)), tH0 = mixV(add(q2, R.v(-0.4, 0.4, 9.5)), add(j.mouth, Hd.v(0.3, 1.6, 0.2)), tm), tH = clear(q2, tH0, Hd, tm), bH = add(q2, norm(sub(tH, q2)), -6.5);
    top = mixV(tH, Hd.p(-4.6, 8, 9), ear);
    bot = mixV(bH, Hd.p(-2.4, 11.6, -5.4), ear);
    if (ear < 0.35) grip.R = { g: norm(sub(top, bot)), r: 0.72 };
  }
  const spoon = knight && a("spoonOff") < 0.5 && a("pan") < 0.5;
  if (spoon) j.handR = outside(j.handR, Hd, 3);
  const sdir = around(j.handR, norm(R.v(0.4 + a("spoonFwd"), 0.1 + a("spoonOut"), 1 - a("spoonDown"))), Hd, 17);
  if (spoon) grip.R = { g: sdir, r: 0.55 };
  let pg = null, pd = [0, 0, 1];
  if (a("pan") > 0.5) {
    pg = a("panOne") > 0.5 ? j.handR : mixV(j.handR, j.handL, 0.5);
    pd = norm(R.v(0.3 + a("panFwd"), 0.05 + a("panOut"), 1 - a("panDown")));
    grip.R = { g: pd, r: 0.6 };
    if (a("panOne") < 0.5) {
      grip.L = { g: pd, r: 0.6 };
      j.handR = add(pg, pd, 0.9);
      j.handL = add(pg, pd, -1.2);
    }
  }
  const shield = knight && !(pg && a("panOne") < 0.5);
  if (shield) j.handL = outside(j.handL, Hd, 2.6);
  const SH = frame(add(j.handL, R.v(1.5, -0.6, 0)), R.v(1, -0.5 + a("shieldTurn"), 0), R.u);
  if (shield) grip.L = { g: SH.u, r: 0.45 };
  for (const s2 of [-1, 1]) {
    const n = s2 < 0 ? "L" : "R", t = "\u0440\u0443\u043A\u0430" + (s2 < 0 ? "\u041B" : "\u041F"), sh2 = R.p(SHOULDER[0], s2 * SHOULDER[1], SHOULDER[2]), hd = j["hand" + n], G = grip[n];
    let el = ik(sh2, hd, UPPER, FORE, R.v(-0.6, s2, -0.5)), fo = norm(sub(hd, el)), w = add(hd, fo, G ? -2 : -0.9);
    el = ik(sh2, w, UPPER, FORE - (G ? 1.4 : 0.7), R.v(-0.6, s2, -0.5));
    fo = norm(sub(w, el));
    r.tag = t;
    r.hull(t, sh2, el, 1.6, 1.4);
    r.hull(t, el, w, 1.4, 1.2);
    const back = norm(add(mul(R.u, 0.75), R.v(0.1, s2 * 0.75, 0)));
    const L2 = limb(r, bend2(sh2, el, w), [[2.45, 2.35, 2.35], [2.35, 2.25, 2.25], [2, 2, 2], [1.85, 1.8, 1.8], [1.55, 1.45, 1.45]], back, M.black);
    locks(r, L2, [...rowsAt(7, 0.3, 0, TAU3), ...rowsAt(8, 0.55, 0, TAU3), ...knight ? [] : rowsAt(7, 0.8, 0, TAU3)], 1.35, 0.46, M.blackT, M.blackD, 1);
    const m = knight ? { T: T.red } : M.sleek;
    if (!G) hd[2] += 0;
    paw(r, G ? hd : add(w, fo, 0.7), fo, back, s2, knight ? 1.02 : 0.98, m, { grip: G?.g, rad: G?.r, claw: knight ? null : M.claw, pad: knight ? M.redS : M.pink });
    if (knight && !r.dry && !r.thin) {
      const c = add(w, fo, -1.5);
      lathe(r, frame(c, back, fo), [[-1.2, 2.35], [-0.2, 2.1], [1.7, 1.85]], MITT, { n: 14, cap0: true, cap1: true });
      hoop(r, add(c, fo, -1.2), norm(cross(fo, back)), norm(cross(fo, cross(fo, back))), 2.3, 0.32, () => M.brass, 14);
    }
    if (knight) {
      r.tag = "\u043D\u0430\u043F\u043B\u0435\u0447\u043D\u0438\u043A";
      const q2 = frame(add(sh2, R.v(-0.1, s2 * 0.9, 1.1)), R.f, R.v(0, s2 * 0.75, 1));
      r.ell(q2, [0, 0, 0], [3, 3, 2.2], { ...M.porcelain, alt: (v) => v[2] > 0.12 && v[2] < 0.24 || v[2] > 0.62 && v[2] < 0.7 ? T.indigo : null }, (v) => v[2] < 0);
      r.ell(q2, [0, 0, 2.2], [1.1, 1.1, 0.4], { T: T.indigo });
    }
  }
  if (bam && bot && top) {
    r.tag = "\u0431\u0430\u043C\u0431\u0443\u043A";
    stalk(r, bot, top, 0.72, [0.18, 0.46, 0.7, 0.9]);
    j.bambooTip = top;
  }
  if (a("bun") > 0.5) {
    const q2 = add(j[a("bunL") > 0.5 ? "handL" : "handR"], R.v(1.1, 0, 2.1));
    r.tag = "\u043F\u0438\u0440\u043E\u0436\u043E\u043A";
    bunAt(r, frame(q2, R.f, R.u), 1.9);
    j.bun = q2;
  }
  if (knight) armour(r, R, surf, j, cx, A, shield ? SH : null, spoon ? sdir : null);
  if (pg) {
    r.tag = "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430";
    const c = add(pg, pd, 10);
    pan(r, frame(c, norm(cross(pd, R.s)), pd), 1);
    j.pan = c;
  }
  if (a("panStuck") > 0.5) {
    r.tag = "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430";
    const c = Hd.p(4, 0, -a("panSlide") * 7.5);
    pan(r, frame(c, Hd.f, mul(Hd.u, -1)), 1.06);
    j.pan = c;
  }
  const q = [1 + a("sqx"), 1 + a("sqy"), 1 + a("sqz")];
  if (q[0] !== 1 || q[1] !== 1 || q[2] !== 1) {
    const f = (p) => [F4.o[0] + (p[0] - F4.o[0]) * q[0], F4.o[1] + (p[1] - F4.o[1]) * q[1], F4.o[2] + (p[2] - F4.o[2]) * q[2]];
    mapRig(r, f, 1);
    for (const k of Object.keys(j)) j[k] = f(j[k]);
  }
  return { Hd, R };
}
function foot2(r, F4, k) {
  r.ell(F4, [0.5 * k, 0, 0.2 * k], [2.5 * k, 2 * k, 1.35 * k], M.sleek);
  r.ell(F4, [0.3 * k, 0, -0.45 * k], [1.75 * k, 1.35 * k, 0.98 * k], M.pink);
  if (r.dry) return;
  for (const [u, x] of [[-1.15, 2.2], [-0.4, 2.65], [0.4, 2.65], [1.15, 2.2]]) {
    const c = F4.p(x * k, u * k, 0);
    r.ell(new F3(c, F4.f, F4.s, F4.u), [0, 0, 0], [0.92 * k, 0.6 * k, 0.85 * k], M.sleek);
    r.ell(new F3(c, F4.f, F4.s, F4.u), [0.35 * k, 0, -0.52 * k], [0.55 * k, 0.4 * k, 0.45 * k], M.pink);
    talon(r, add(c, F4.v(0.7 * k, 0, 0.1 * k)), F4.v(1, u * 0.12, -0.15), mul(F4.u, -1), 1 * k, 0.26 * k, M.claw);
  }
}
function bunAt(r, F4, k) {
  r.ell(F4, [0, 0, 0], [k, k, 0.78 * k], M.bun);
  if (r.dry || r.thin) return;
  r.ell(F4, [0, 0, 0.72 * k], [0.28 * k, 0.28 * k, 0.24 * k], M.bun);
  for (let i = 0; i < 9; i++) {
    const g = i / 9 * TAU3, q = (e, d) => F4.p(Math.cos(g + d) * Math.cos(e) * k * 1.01, Math.sin(g + d) * Math.cos(e) * k * 1.01, Math.sin(e) * k * 0.79);
    curve(r, [q(0.35, 0), q(0.8, 0.16), q(1.25, 0.5)], 0.07 * k, 0.05 * k, { T: [T.bun[0], T.bun[1], T.bun[1], T.bun[1]], soft: true });
  }
}
function pan(r, F4, k) {
  if (!r.dry && !r.thin) {
    lathe(r, new F3(F4.o, F4.s, F4.u, F4.f), [[-0.7 * k, 3.9 * k], [-0.62 * k, 4.3 * k], [0.7 * k, 4.95 * k], [0.72 * k, 4.6 * k], [-0.2 * k, 4.05 * k], [-0.3 * k, 0.4 * k]], M.iron, { n: 24, cap0: true, m: 10, two: M.dark });
    hoop(r, F4.p(0.7 * k, 0, 0), F4.s, F4.u, 4.8 * k, 0.22 * k, () => M.steel, 24);
  } else r.ell(F4, [0, 0, 0], [0.7 * k, 4.8 * k, 4.8 * k], M.iron);
  r.cap(F4.p(0.2 * k, 0, -4.7 * k), F4.p(0.5 * k, 0, -6.6 * k), 0.62 * k, 0.5 * k, M.iron);
  r.cap(F4.p(0.5 * k, 0, -6.6 * k), F4.p(0.45 * k, 0, -11.4 * k), 0.62 * k, 0.72 * k, M.wood);
  r.ball(F4.p(0.45 * k, 0, -11.8 * k), 0.7 * k, M.brass);
}
function honeyPot(r, Hd, j) {
  const J = Hd.at(-0.2, 0, 0.9);
  j.jar = J.o;
  r.tag = "\u0433\u043E\u0440\u0448\u043E\u043A";
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", J.p(0, 0, -2), J.p(0, 0, 3), 7);
  jarAt(r, J, 1);
}
function jarAt(to, J, k, upright = false) {
  const r = new Rig();
  r.dry = to.dry;
  r.thin = to.thin;
  r.face = to.face;
  r.skin = 7e3;
  r.tag = "\u0433\u043E\u0440\u0448\u043E\u043A";
  const e = upright ? -1 : 1;
  if (upright) J = new F3(J.o, J.f, mul(J.s, -1), mul(J.u, -1));
  const glaze = { T: T.jar, spec: true, alt: (q) => q[0] < 3.6 + jag(q[1], 2.6, 2.2) ? T.honey : q[0] > 14.4 && q[0] < 15.2 ? T.brass : q[0] > 17.6 && q[0] < 18.2 ? T.brass : null };
  if (r.dry || r.thin) r.ell(J, [0, 0, 0], [9, 9.6, 9], M.iron);
  else lathe(r, J, [[-8.6, 5.6], [-8.2, 6.5], [-7, 6.2], [-4.6, 8.4], [0, 9.3], [4.4, 8.6], [7.6, 6.2], [9.2, 3], [9.5, 0.6]], glaze, { n: 26, m: 18, kx: 1.1, two: M.dark });
  if (upright) r.ell(J, [0, 0, -7.6], [5.8, 6.3, 0.7], M.honey);
  const L2 = [];
  for (let i = 0; i < 5; i++) L2.push(Array.from({ length: 7 }, (_, n) => {
    const u = (n - 3) * 0.22, z = 3.2 - i * 1.7;
    return J.p(Math.cos(u) * (9.62 - z * z * 0.034), Math.sin(u) * (10.5 - z * z * 0.034), z);
  }));
  if (!r.dry && !r.thin) sheet(r, L2, { T: T.cream }, M.dark, (i, n) => [i, n], -1);
  r.ell(J, [9.75, 0, -0.9 * e], [0.4, 1.5, 1.5], M.honey);
  r.spike(J.p(9.7, 0, 0.1 * e), mul(J.u, e), 2.2, 1, M.honey, 5);
  for (const s2 of [-1, 1]) curve(r, [J.p(0, s2 * 9.6, 3.6), J.p(0, s2 * 11.9, 3.9), J.p(0, s2 * 12.1, 1.2), J.p(0, s2 * 10.2, -0.4)], 0.75, 0.6, { T: T.jar, spec: true });
  for (const [g, l] of [[-1, 1.8], [-0.35, 3], [0.25, 1.6], [0.8, 3.4], [1.5, 2]]) {
    const c = J.p(Math.cos(g) * (upright ? 6.5 : 6.3), Math.sin(g) * 7, -8.2), d = upright ? J.p(Math.cos(g) * 7.6, Math.sin(g) * 8.3, -7.2 + l) : add(c, J.v(0.25, 0, -l));
    r.cap(c, d, 0.62, 0.42, M.honey);
    r.ball(d, 0.6, M.honey);
  }
  mapRig(r, (p) => [J.o[0] + (p[0] - J.o[0]) * k, J.o[1] + (p[1] - J.o[1]) * k, J.o[2] + (p[2] - J.o[2]) * k], k);
  to.prims.push(...r.prims);
}
function head(r, Hd, A, j, cx, knight, heat) {
  const a = (k) => A[k] ?? 0, honey = a("honey"), hotH = (q) => heat > 0.02 && 0.5 + (q[2] + 1) / 4 < heat * 1.08 + 0.02 * Math.sin(q[1] * 14), edge = 1.02 - honey * 0.8;
  j.head = Hd.o;
  j.crown = Hd.p(-0.8, 0, HEAD[2]);
  r.tag = "\u0433\u043E\u043B\u043E\u0432\u0430";
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", Hd.p(0, -1.6, 0), Hd.p(0, 1.6, 0), 6.6);
  r.ell(Hd, [0, 0, 0], HEAD, { T: T.white, fur: 0.6, rim: P("#ffe6b0")[0], alt: (q) => honey > 0.05 && q[2] > edge + 0.1 * Math.sin(q[1] * 11 + q[0] * 5) ? T.honey : patch(q) ? T.black : hotH(q) ? T.heat : null });
  const hot = heat > 0.75, wt = hot ? M.heatT : M.whiteT, wd = hot ? M.heatD : M.whiteD, full = !r.dry && !r.thin;
  if (honey > 0.15 && full) [-1.1, -0.55, -0.1, 0.4, 0.95].forEach((az, i) => {
    const o = onHead(Hd, HEAD, az, Math.asin(Math.min(0.98, edge)) - 0.04), l = (0.8 + hash(i, 31) * 1.6) * honey * 2, t = add(o.p, o.n, 0.1), b = add(add(t, Hd.u, -l), o.n, 0.25);
    r.cap(t, b, 0.7, 0.46, M.honey);
    r.ball(b, 0.72, M.honey);
  });
  for (const s2 of [-1, 1]) {
    const c = onHead(Hd, HEAD, s2 * 0.98, -0.5), C = new F3(add(c.p, c.n, -1.9), Hd.f, Hd.s, Hd.u);
    r.ell(C, [0, 0, 0], [3.4, 3.4, 2.9], { T: T.white, fur: 0.6, alt: (q) => {
      const d = (q[1] * s2 - 0.1) ** 2 * 1.5 + (q[2] - 0.12) ** 2 * 3;
      return q[0] > 0.3 && d < 0.28 ? T.pink : hot ? T.heat : null;
    } });
    if (full) {
      for (let i = 0; i < 9; i++) {
        const e = 0.5 - i * 0.18, o = onHead(C, [3.3, 3.3, 2.8], s2 * (1.35 + 0.12 * (i % 3)), e), t = add(o.p, add(mul(o.n, 1), Hd.v(-0.1, s2 * 0.25, -1.15)), 1);
        tuft(r, add(o.p, o.n, -0.35), t, 0.62, o.n, wt, wd);
      }
      for (let i = 0; i < 12; i++) {
        const el = -0.25 + i % 6 * 0.24, o = onHead(Hd, HEAD, s2 * (1.62 + (i > 5 ? 0.45 : 0)), el);
        tuft(r, add(o.p, o.n, -0.3), add(add(o.p, o.n, 0.75), Hd.u, -1.2), 0.62, o.n, wt, wd);
      }
    }
  }
  if (full && !(knight && a("helmetSlide") < 0.2 && a("form") > 0.5 && false)) {
    for (const [f, s2, l, k] of [[0.8, -0.8, 2.6, -0.5], [0.4, 0.3, 3.3, 0.15], [0.9, 1.1, 2.3, 0.6], [-1.2, -0.2, 2.6, -0.1]]) if (!knight) tuft(r, Hd.p(f, s2, HEAD[2] - 0.35), Hd.p(f + 1.1, s2 + k * 2.4, HEAD[2] + l), 0.75, Hd.f, honey > 0.3 ? M.honey : wt, honey > 0.3 ? M.honey : wd, 0.4);
  }
  const mz = onHead(Hd, HEAD, 0, -0.34), Z2 = new F3(add(mz.p, mz.n, -1.5), Hd.f, Hd.s, Hd.u), chat = a("chatter"), open = sat(a("mouth") + (a("chew") ? 0.18 + 0.18 * Math.sin(cx.t * TAU3 * 4) : 0) + chat * (0.16 + 0.16 * Math.sin(cx.t * TAU3 * 9))), mu = { T: heat > 0.75 ? T.heat : T.white, fur: 0.5 };
  for (const s2 of [-1, 1]) r.ell(Z2, [0.1, s2 * 1.5, 0.15], [2.75, 2.55, 2.1], mu);
  r.ell(Z2, [0.1, 0, -1.55 - open * 1.5], [2.2, 2.35 + open * 0.3 + a("wide") * 0.5, 1.35], mu);
  r.ell(Z2, [2.55, 0, 1.35], [0.85, 1.55, 0.92], M.nose);
  r.ell(Z2, [2.75, 0, 0.75], [0.6, 0.75, 0.7], M.nose);
  j.nose = Z2.p(3.4, 0, 1.25);
  j.mouth = Z2.p(2.7, 0, -0.9);
  if (open > 0.06) {
    const O = Z2.at(1.95, 0, -0.85 - open * 0.55);
    r.ell(O, [0, 0, 0], [1, 1.35 + open * 1 + a("wide") * 0.9, 0.42 + open * 1.45], M.mouth);
    r.ell(O, [0.35, 0, -0.3 - open * 0.72], [0.85, 0.95 + open * 0.6, 0.3 + open * 0.55], M.tongue);
    if (a("teeth") > 0.3 || chat > 0.3 || open > 0.45) for (const s2 of [-1, 1]) r.ell(O, [0.78, s2 * 0.42, 0.32 + open * 0.85], [0.36, 0.38, 0.46], M.tooth);
    if (chat > 0.3) for (const s2 of [-1, 1]) r.ell(O, [0.78, s2 * 0.42, -0.35 - open * 0.8], [0.36, 0.38, 0.42], M.tooth);
    if (a("tongueOut") > 0.1) {
      const t = a("tongueOut");
      curve(r, [O.p(0.6, 0.5, -0.4), O.p(1.5, 0.9, -0.9), O.p(1.7, 1.1, -1.6 - t * 1.7)], 0.66, 0.8, M.tongue);
    }
  } else {
    const sml = a("smile") + 0.6, wv = a("wavy"), pt = (u) => Z2.p(2.92 - Math.abs(u) * 1.25 - u * u * 0.6, u * 3.7, -0.75 + sml * (u * u * 2.8 - 0.15) + wv * 0.32 * Math.sin(u * 22 + cx.t * 30));
    curve(r, Array.from({ length: 11 }, (_, i) => pt(i / 10 - 0.5)), 0.23, 0.23, INKM);
    r.cap(Z2.p(3.05, 0, 0.35), Z2.p(2.95, 0, -0.8), 0.2, 0.2, INKM);
  }
  const under = knight ? step(-1.2, -0.2, a("helmetSlide")) : 0;
  for (const s2 of [-1, 1]) {
    r.tag = "\u0443\u0445\u043E";
    const E = Hd.at(-1.2 - under * 0.4, s2 * (6 + under * 2.6), 6.3 - under * (1.6 + Math.max(0, a("helmetSlide")) * 3.8)).roll(s2 * (0.35 + a("earFlap") * 0.5 + under * 1.35)).pitch(-a("earBack") * 0.6);
    r.ell(E, [0, s2 * 0.8, 1.7], [1.5, 3, 2.9], M.black);
    r.ell(E, [0.95, s2 * 0.75, 1.5], [0.75, 1.95, 1.85], { T: P("#2c1a4a #5a3a78 #9a649c #dca0b4"), fur: 0.5 });
    if (full) {
      for (let i = 0; i < 9; i++) {
        const g = -0.3 + i * 0.43, n = norm(E.v(-0.15, Math.cos(g), Math.sin(g)));
        tuft(r, add(E.p(0, s2 * 0.8, 1.7), n, 2.4), add(E.p(-0.2, s2 * 0.8, 1.7), add(n, E.u, 0.25), 3.7), 0.6, E.f, M.blackT, M.blackD);
      }
      for (const k of [-0.6, 0.1, 0.8]) tuft(r, E.p(1.35, s2 * 0.6 + k, -0.2), E.p(1.75, s2 * 0.7 + k * 1.3, 2), 0.4, E.f, M.whiteT, M.whiteD);
    }
  }
  r.tag = "\u0433\u043E\u043B\u043E\u0432\u0430";
  for (const s2 of [-1, 1]) {
    const o = onHead(Hd, HEAD, s2 * (AZ - 0.05), EL + 0.09), E = frame(add(o.p, o.n, -0.45), o.n, Hd.u), blind = knight && a("helmetSlide") > 0.6, er = blind ? new Rig() : r;
    if (blind) er.dry = true;
    j[s2 < 0 ? "eyeL" : "eyeR"] = eye(er, E, 1.72, 2.12, { lx: a("lookX"), ly: a("lookY"), lid: Math.max(a("lid"), a("blink")), squint: a("squint"), pop: a("pop"), dizzy: a("dizzy"), spin: cx.spin * s2, lidM: M.lid, iris: M.iris });
    const up3 = a("browUp") * 0.16, an = a("browIn"), sd2 = a("browSad"), bp = (az, el) => {
      const q = onHead(Hd, HEAD, s2 * az, el);
      return add(q.p, q.n, 0.12);
    }, B = [bp(0.17, 0.52 + up3 - an * 0.12 + sd2 * 0.12), bp(0.36, 0.63 + up3 + sd2 * 0.03), bp(0.56, 0.56 + up3 + an * 0.08 - sd2 * 0.12)];
    if (full && !blind) {
      r.cap(B[0], B[1], 0.5, 0.58, M.sleek);
      r.cap(B[1], B[2], 0.58, 0.26, M.sleek);
    }
  }
  if (a("ladleHat") > 0.5) {
    r.tag = "\u043F\u043E\u043B\u043E\u0432\u043D\u0438\u043A";
    const L2 = Hd.at(-0.4, 0.6, HEAD[2] - 0.8).roll(0.3);
    r.ell(L2, [0, 0, 0], [4.2, 4.2, 2.8], M.steel, (q) => q[2] < -0.1);
    hoopZ(r, L2, 4.15, -0.25, 0.3);
    r.cap(L2.p(0, 3.8, 0.2), L2.p(-1.2, 11, 3.4), 0.55, 0.45, M.steel);
    r.ball(L2.p(-1.3, 11.4, 3.6), 0.75, M.steel);
  }
  if (a("bump") > 0.02) {
    r.tag = "\u0448\u0438\u0448\u043A\u0430";
    const b = a("bump");
    r.ell(Hd, [1, 0.8, HEAD[2] - 0.6 + b * 0.9], [2 * b, 2 * b, 2.2 * b], M.bump);
  }
  if (a("welt") > 0.05) {
    r.tag = "\u043F\u043E\u043B\u043E\u0441\u0430";
    const w = a("welt"), Q2 = [-0.75, -0.4, 0, 0.4, 0.75].map((az) => {
      const q = onHead(Hd, HEAD, az, -0.08);
      return add(q.p, q.n, az === 0 ? 1.2 : 0.2);
    });
    curve(r, Q2, 0.95 * w, 0.95 * w, M.welt);
  }
  if (a("panFace") > 0.05) {
    const k = a("panFace");
    r.tag = "\u043F\u043E\u043B\u043E\u0441\u0430";
    if (full) {
      for (let i = 0; i < 40; i++) {
        const g = i / 40 * TAU3;
        if (Math.abs(g - Math.PI * 1.5) < 0.2) continue;
        const g2 = g + TAU3 / 40, q = (v) => Hd.p(4.6 - 1.4 * Math.abs(Math.cos(v)), Math.cos(v) * 6.6, Math.sin(v) * 6 - 0.6);
        r.cap(q(g), q(g2), 0.5 * k, 0.5 * k, M.welt);
      }
    }
    r.cap(Hd.p(3, 0, -6.2), Hd.p(3.4, 0, -6.2 - 5 * k), 1.5 * k, 1.25 * k, { T: T.white, fur: 0.5 });
    for (const s2 of [-1, 1]) r.cap(Hd.p(4.2, s2 * 1.05, -6.4), Hd.p(4.4, s2 * 0.95, -6.2 - 5 * k), 0.36 * k, 0.34 * k, M.welt);
  }
  if (knight) helmet(r, Hd, A, j);
}
var hoopZ = (r, F4, R, z, w, m = M.steel, ky = 1) => {
  if (r.dry || r.thin) return;
  for (let i = 0; i < 26; i++) {
    const q = (k) => F4.p(Math.cos(k / 26 * TAU3) * R, Math.sin(k / 26 * TAU3) * R * ky, z);
    r.cap(q(i), q(i + 1), w, w, m);
  }
};
function helmet(r, Hd, A, j) {
  const a = (k) => A[k] ?? 0, sl = a("helmetSlide"), H2 = Hd.at(-0.4, 0, 6.6 - sl * 4.2).pitch(a("helmetTip")), deep = Math.max(0, 2.3 + sl * 4.2 - 3.6), wd = Math.min(1, sl), X = 8.1 + 0.4 * wd, ky = (9.7 + 0.5 * wd) / X, h = 4.2 + deep;
  r.tag = "\u0448\u043B\u0435\u043C";
  j.helmet = H2.p(0, 0, h);
  const pot2 = { T: T.iron, spec: true, alt: (q) => q[1] > 6 && q[1] < 8.2 && q[0] > 1.2 && q[0] < 4 ? T.steel : null };
  if (r.dry || r.thin) r.ell(H2, [0, 0, 0], [X, X * ky, h], M.iron);
  else {
    lathe(r, H2, [[-0.5, X], [0.2, X * 1], [h * 0.55, X * 0.985], [h * 0.85, X * 0.93], [h * 0.98, X * 0.78], [h, X * 0.3]], pot2, { n: 30, m: 12, kx: ky, cap1: true, two: M.dark });
    hoopZ(r, H2, X + 0.12, -0.4, 0.62, M.steel, ky);
    hoopZ(r, H2, X * 0.99, h * 0.5, 0.2, M.dark, ky);
    for (let i = 0; i < 14; i++) {
      const g = i / 14 * TAU3 + 0.1;
      r.ball(H2.p(Math.cos(g) * X * 1.02, Math.sin(g) * X * ky * 1.02, 0.95), 0.34, M.brass);
    }
  }
  for (const s2 of [-1, 1]) curve(r, [H2.p(-1.5, s2 * X * ky, 1.9), H2.p(-1.3, s2 * (X * ky + 1.7), 2.2), H2.p(1.3, s2 * (X * ky + 1.7), 2.2), H2.p(1.5, s2 * X * ky, 1.9)], 0.5, 0.5, M.wood);
  r.tag = "\u043F\u043B\u044E\u043C\u0430\u0436";
  r.ball(H2.p(-1.2, 0, h + 0.3), 0.95, M.brass);
  r.cap(H2.p(-1.2, 0, h + 0.2), H2.p(-3.6, 0.4, h + 5.8), 0.42, 0.38, M.steel);
  const L2 = frame(H2.p(-4.4, 0.4, h + 7), H2.v(1, 0, 0.25), H2.v(-0.3, 0, 1));
  r.ell(L2, [0, 0, 0], [1.9, 1.9, 1.5], M.steel, (q) => q[2] > 0.3);
  const V = a("visor");
  if (V > 0.05) {
    r.tag = "\u0437\u0430\u0431\u0440\u0430\u043B\u043E";
    const q = H2.at(5.9, 0, -3 + (1 - V) * 4.9).pitch(-0.9 * (1 - V));
    r.ell(q, [0, 0, 0], [2.9, 7.4, 3.5], { T: T.steel, spec: true, alt: (v) => {
      const x = v[1] * 6.2, y = v[2] * 3.6, i = Math.floor(y), u = x + (i & 1) * 0.5;
      return (u - Math.floor(u) - 0.5) ** 2 + (y - i - 0.5) ** 2 < 0.075 ? [T.iron[0], T.iron[0], T.iron[1], T.iron[1], T.iron[2]] : null;
    } }, (v) => v[0] < 0.05);
    for (const s2 of [-1, 1]) r.ball(H2.p(4.4, s2 * 7.6, 0.9), 0.75, M.brass);
  }
}
function armour(r, R, surf, j, cx, A, SH, sd2) {
  const a = (k) => A[k] ?? 0;
  if (!r.dry && !r.thin) {
    r.tag = "\u043F\u0430\u043D\u0446\u0438\u0440\u044C";
    const G = [];
    for (let i = 0; i < 5; i++) G.push(Array.from({ length: 9 }, (_, k) => surf(0.82 - i * 0.075, Math.PI / 2 + (k - 4) * 0.21, 0.55).p));
    sheet(r, G, { T: T.steel, spec: true, alt: (q) => Math.abs(q[0] - Math.round(q[0])) < 0.09 ? T.iron : null }, M.dark, (i, k) => [i * 0.9 + 0.5, k], -1);
    const ed = [...G[0], ...G.map((q) => q[8]), ...[...G[4]].reverse(), ...G.map((q) => q[0]).reverse()];
    for (let i = 0; i + 1 < ed.length; i++) if (len(sub(ed[i], ed[i + 1])) > 0.01) r.cap(ed[i], ed[i + 1], 0.34, 0.34, M.iron);
    for (const q of [G[0][0], G[0][8], G[4][0], G[4][8]]) r.ball(q, 0.55, M.brass);
    r.tag = "\u043F\u043B\u0430\u0449";
    const f = 0.7 * Math.sin(cx.t * TAU3 / 1) + a("capeFly") * 1.6, C = [];
    for (let i = 0; i <= 9; i++) {
      const u = i / 9;
      C.push(Array.from({ length: 11 }, (_, k) => {
        const v = (k - 5) / 5, w = 5.4 + u * 3.6, fold = Math.sin(k * 1.55 + u * 1.4 + cx.t * TAU3 * 0.5) * (0.25 + u * 0.75);
        return R.p(-5.3 - 4.2 * Math.sin(Math.min(1, u * 1.5) * 1.5) * (1 - v * v * 0.55) - u * u * f * 1.6 + fold * 0.6 + v * v * 1.4, v * w, 6.6 - u * 14.2 + Math.max(0, u * u * f * 0.9) - k % 2 * 0.12 * u);
      }));
    }
    for (const q of C) for (const p of q) if (p[2] < 0.5) {
      p[2] = 0.5;
    }
    sheet(r, C, TOWEL, TOWEL2, (i, k) => [i * 1.7, k * 1.5], 1);
    for (let k = 0; k < 10; k++) r.cap(C[9][k], C[9][k + 1], 0.24, 0.24, { T: T.cream });
    r.tag = "\u0437\u0430\u0441\u0442\u0451\u0436\u043A\u0430";
    for (const s2 of [-1, 1]) curve(r, [C[0][s2 < 0 ? 0 : 10], R.p(0.4, s2 * 5, 6.7), R.p(3.6, s2 * 2.6, 5.9), R.p(4.7, 0, 5.2)], 0.42, 0.42, { T: T.towel });
    r.ball(R.p(5, 0, 5.1), 0.85, BUTTON);
  }
  if (SH) {
    r.tag = "\u0449\u0438\u0442";
    j.shield = SH.p(1.2, 0, 0);
    if (r.dry || r.thin) r.ell(SH, [0, 0, 0], [0.7, 4.9, 4.9], M.iron);
    else {
      const Q2 = new F3(SH.o, SH.s, SH.u, SH.f), m = { T: T.red, spec: true, alt: (q) => q[0] < 0.9 ? T.steel : q[0] > 2.6 && q[0] < 3.1 ? T.cream : null };
      lathe(r, Q2, [[-0.3, 5.2], [0.05, 5.15], [0.5, 4.2], [0.95, 2.6], [1.15, 0.5]], m, { n: 28, m: 12, cap1: true, two: M.dark });
      hoop(r, Q2.p(0, 0, -0.25), Q2.f, Q2.s, 5.15, 0.3, () => M.steel, 26);
      r.cap(SH.p(1.1, 0, 0), SH.p(1.7, 0, 0), 0.55, 0.6, M.wood);
      r.ell(SH, [2, 0, 0], [0.6, 1, 1], M.wood);
      r.cap(SH.p(-0.4, 0, -2.4), SH.p(-1.3, 0, -1.6), 0.35, 0.4, M.wood);
      r.cap(SH.p(-0.4, 0, 2.4), SH.p(-1.3, 0, 1.6), 0.35, 0.4, M.wood);
      r.cap(SH.p(-1.3, 0, -1.6), SH.p(-1.3, 0, 1.6), 0.42, 0.42, M.wood);
    }
  } else j.shield = j.handL;
  const o = j.handR, tip = add(o, sd2 ?? R.u, 10.5);
  if (sd2) {
    r.tag = "\u043B\u043E\u0436\u043A\u0430";
    spoonAt(r, add(o, sd2, -2.6), sd2, R.f);
  }
  j.spoonTip = add(tip, sd2 ?? R.u, 2.4);
}
function spoonAt(r, b, d, f) {
  r.cap(b, add(b, d, 7), 0.62, 0.5, M.wood);
  r.cap(add(b, d, 7), add(b, d, 13.2), 0.5, 0.56, M.wood);
  r.ball(b, 0.72, M.wood);
  r.cap(add(b, d, 0.9), add(b, d, 1.3), 0.76, 0.76, M.red);
  const S4 = frame(add(b, d, 15.4), d, f);
  r.ell(S4, [0, 0, 0], [2.6, 1.95, 0.95], M.wood);
  r.ell(S4, [0.1, 0, 0.42], [1.95, 1.4, 0.68], { T: [T.wood[0], T.wood[1], T.wood[1], T.wood[2], T.wood[3]] });
}

// works/ponchik/src/ways.ts
var hand2 = (n, x, y, z) => reach("hand" + n, [x, y, z]);
var mHand2 = (n, x, y, z) => reach("mHand" + n, [x, y, z]);
var both2 = (x, y, z) => ({ ...hand2("R", x, y, z), ...hand2("L", x, -y, z) });
var mBoth2 = (x, y, z) => ({ ...mHand2("R", x, y, z), ...mHand2("L", x, -y, z) });
var sm4 = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
var stay2 = (a, b, p, yaw, z = 0) => ({ a, b, at: () => ({ x: p[0], y: p[1], z, yaw }) });
var way = (a, b, pts) => {
  const L2 = [], g = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))], N3 = 40;
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < N3; k++) {
    const u = k / N3, q = [g(i - 1), g(i), g(i + 1), g(i + 2)], c = (n) => 0.5 * (2 * q[1][n] + (q[2][n] - q[0][n]) * u + (2 * q[0][n] - 5 * q[1][n] + 4 * q[2][n] - q[3][n]) * u * u + (3 * q[1][n] - q[0][n] - 3 * q[2][n] + q[3][n]) * u ** 3);
    L2.push([c(0), c(1)]);
  }
  L2.push(pts[pts.length - 1]);
  const D2 = [0];
  for (let i = 1; i < L2.length; i++) D2.push(D2[i - 1] + Math.hypot(L2[i][0] - L2[i - 1][0], L2[i][1] - L2[i - 1][1]));
  const all = D2[D2.length - 1], at3 = (d) => {
    d = Math.max(0, Math.min(all, d));
    let i = 1;
    while (i < D2.length - 1 && D2[i] < d) i++;
    const u = (d - D2[i - 1]) / (D2[i] - D2[i - 1] || 1);
    return [L2[i - 1][0] + (L2[i][0] - L2[i - 1][0]) * u, L2[i - 1][1] + (L2[i][1] - L2[i - 1][1]) * u];
  };
  return { a, b, walk: true, at: (u) => {
    const d = all * u, p = at3(d), q = at3(d + 2.5), o = at3(d - 2.5);
    return { x: p[0], y: p[1], yaw: Math.atan2(q[1] - o[1], q[0] - o[0]) - 1 };
  } };
};
var TB2 = KITCHEN.table;
var ON_TB = [TB2.x + 0.5, TB2.y - 1];
var HOME = [0, 0];
var SILL = [18.2, -60.5];
var GLASS2 = [7, 45];
var M_LEAP = [-14, 30];
var M_GLASS = [-9, 56];
var HIDE = [-38, -5];
var DOOR = [-7, -28];
var garden = { open: [40, 48], shut: [78, 86], lid: [222, 286], lidHome: 300, bun: 228, face: 246, seen: 262, gone: 276, slam: 286, close: [328, 340], drop: 372, eat: 382, end: 444 };
function gardenDoor(f) {
  const g = garden;
  if (f < g.open[0]) return 0;
  if (f < g.shut[1]) return 2.75 * sm4((f - g.open[0]) / 8) * (1 - sm4((f - g.shut[0]) / 8));
  if (f < g.slam) return 0;
  if (f < g.slam + 3) return 2.95 * (f - g.slam) / 3;
  return (2.8 + 0.15 * Math.exp(-(f - g.slam - 3) / 3) * Math.cos((f - g.slam - 3) * 1.4)) * (1 - sm4((f - g.close[0]) / 12));
}
var M2 = { mOn: 0 };
var MR = { mOn: 0, mRun: 1 };
var GONE2 = { hidden: 1, noShadow: 1 };
var JOG = { gait: 1, ...both2(4, 8, 12) };
var BACK = { bamboo: 1, bambooEar: 1 };
var DASH = { ...BACK, wheel: 1, pitch: 0.26, lean: 1.2, ...both2(-2, 9, 10), earBack: 1, browIn: 1, mouth: 0.6, teeth: 1 };
var SEEK = { ...BACK, ...both2(8.4, 7.6, 19), browIn: 0.8, pop: 0.35, lean: 0.8 };
var HUSH = { ...mHand2("R", 3.3, 0.25, 2.9), ...mHand2("L", 1.4, -2.2, 0.2), mSmile: 1, mSmirk: 1 };
var MUNCH = (k) => ({ mSit: 1, mBun: 1, mLid: 1, ...mHand2("R", 2.7 + 0.3 * k, 0.9, 2.2 + 0.6 * k), ...mHand2("L", 0.6, -2.8, 0.4), mSquint: 0.7, mSmile: 1, mMouth: 0.5 * k, mNod: 0.12 * k });
var PEEP = { mBun: 1, ...mHand2("R", 1.6, 2.2, 2.6), ...mHand2("L", 2.2, -1.4, 0.4), mPop: 0.3, mBrowUp: 1 };
var sad = [
  [0, { ...REST }],
  // дожевал последний стебель: лапы пустые
  [8, { ...REST, chew: 1, lid: 0.5, smile: 0.6 }],
  [11, { ...ON, ...both2(7.2, 4.2, 13), lookY: -0.8, nod: 0.18, pop: 0.3, browUp: 0.6, mLookY: -0.6, mNod: 0.4 }],
  [20, { ...ON, ...both2(7.4, 5.6, 12), lookY: -0.8, nod: 0.2, browSad: 0.8, mLookY: -0.6, mNod: 0.4 }],
  [24, { ...ON, ...JOG, browIn: 0.3, mSmirk: 1, ...mBoth2(1, 3.3, -1) }],
  [34, { ...JOG, mOn: 1, mSmirk: 1, mJump: -0.3, ...mBoth2(1.6, 2.4, 3) }],
  [37, { ...JOG, ...M2, mJump: 1, ...mBoth2(1.6, 2.4, 3.4), mSmirk: 1 }],
  [46, { gait: 0, ...hand2("R", 8, 4, 16), ...hand2("L", 4, -8, 12), ...M2, mPitch: 0.4, ...mBoth2(2, 2.6, -1.6) }],
  // дверь узкая: застрял, поднажал, выскочил
  [52, { gait: 1, ...both2(3, 6, 13), sqz: -0.1, pitch: 0.2, ...M2, ...mBoth2(1.4, 2, 0), mGaze: 0.5 }],
  [57, { gait: 1, ...both2(4, 5, 17), sqx: -0.36, sqz: -0.17, sqy: 0.12, pitch: 0.3, pop: 0.8, ...M2, mSquint: 0.6, mMouth: 0.7, mGaze: 0.5, ...mHand2("R", 2.8, 0.4, 2.8), ...mHand2("L", 1.2, -2, 0) }],
  [61, { gait: 0.6, ...both2(4, 5, 18), sqx: -0.32, sqz: -0.15, sqy: 0.08, pitch: 0.3, pop: 0.9, roll: 0.09, ...M2, mSquint: 0.8, mMouth: 1, mGaze: 0.5, ...mHand2("R", 2.8, 0.4, 2.8), ...mHand2("L", 1.2, -2, 0) }],
  [65, { gait: 0.6, ...both2(4, 5, 18), sqx: -0.4, sqz: -0.17, sqy: 0.08, pitch: 0.34, pop: 0.9, roll: -0.09, ...M2, mSquint: 0.8, mMouth: 0.8, mGaze: 0.5, ...mHand2("R", 2.8, 0.4, 2.8), ...mHand2("L", 1.2, -2, 0) }],
  [70, { ...JOG, sqx: -0.2, sqz: -0.16, pitch: 0.24, ...M2, mSmile: 1, mSmirk: 1, mGaze: 0.5, ...mBoth2(1.4, 2, 0) }],
  [84, { ...JOG, ...M2, mSmile: 1, mSmirk: 1, mGaze: 0.2, ...mBoth2(1.8, 1.2, 1.4) }],
  // панда за окном, обезьянка бежит к стеклу
  [90, { ...GONE2, ...M2, mJump: 0.6, ...mBoth2(1.6, 2.4, 3) }],
  [98, { ...JOG, ...MR, mSmile: 1 }],
  [124, { ...JOG, ...MR, mSmile: 1 }],
  [130, { ...JOG, ...M2, ...mBoth2(2.4, 2.4, 3.4), mPitch: -0.2, mSmile: 1 }],
  [138, { ...GONE2, ...M2, ...mBoth2(2.9, 1.7, 2.6), mPop: 0.4, mBrowUp: 1, mGaze: -0.35, mLookX: -0.7 }],
  [146, { ...GONE2, ...M2, ...mBoth2(2.9, 1.7, 2.9), mPop: 0.4, mBrowUp: 1, mGaze: 0.4, mLookX: 0.7 }],
  [153, { ...JOG, ...M2, ...HUSH, mBrowUp: 0.6 }],
  [166, { ...JOG, ...M2, ...HUSH, mTilt: 0.16 }],
  [172, { ...JOG, ...M2, ...HUSH, mWink: 1, mTilt: 0.16 }],
  [178, { ...JOG, ...M2, ...mHand2("R", 2.2, 2.4, 3.8), ...mHand2("L", 1.2, -2.2, 0), mSmile: 1 }],
  [184, { gait: 0, ...both2(6, 3, 21), ...MR, mSmile: 1 }],
  // роща: ухватил стебель и трясёт
  [190, { ...both2(7, 3, 22), pitch: -0.16, ...MR, mSmile: 1 }],
  [195, { ...both2(7, 3, 20), pitch: 0.14, ...MR, mSmile: 1 }],
  [200, { ...both2(7, 3, 22), pitch: -0.2, ...MR, mSmile: 1 }],
  [205, { ...BACK, ...both2(5, 8, 20), pitch: 0.05, jump: 3, air: 1, ...M2, mJump: 1, ...mBoth2(1.8, 2.4, 3) }],
  [213, { ...BACK, ...JOG, ...M2, ...mBoth2(2.2, 1.2, 2.4), mTongue: 1, mSmile: 1 }],
  [220, { ...BACK, ...JOG, ...M2, ...mHand2("L", 2.8, -1.2, 1.6), ...mHand2("R", 2.2, 1.6, 2), mTongue: 1, mSmile: 1 }],
  [225, { ...BACK, ...JOG, ...M2, mLid: 1, ...mHand2("L", 0.8, -2.8, 2.4), ...mHand2("R", 3.2, 0.8, 0), mPitch: 0.3, mTongue: 1 }],
  [229, { ...BACK, ...JOG, ...M2, mLid: 1, mBun: 1, ...mHand2("L", 0.8, -2.8, 1.4), ...mHand2("R", 2.2, 2, 3.4), mPop: 0.3, mSmile: 1 }],
  [236, { ...BACK, ...JOG, ...M2, ...MUNCH(1) }],
  [241, { ...GONE2, ...M2, ...MUNCH(0) }],
  // лицо во всё окно
  [246, { ...BACK, ...both2(6, 9, 16), browUp: 0.8, ...M2, ...MUNCH(1) }],
  [251, { ...BACK, ...both2(8, 8.6, 21), browUp: 0.8, pop: 0.2, ...M2, ...MUNCH(0) }],
  [256, { ...BACK, ...both2(8, 8.6, 21.5), gaze: -0.5, lookX: -0.7, pop: 0.9, browUp: 1, mouth: 0.5, ...M2, ...MUNCH(1) }],
  [262, { ...BACK, ...both2(8, 8.6, 21), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.4, ...M2, ...MUNCH(0) }],
  [266, { ...BACK, ...hand2("L", 8, -8.6, 21), ...hand2("R", 9.6, 6.6, 24), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.5, ...M2, mSit: 1, mBun: 1, mLid: 1, ...mHand2("R", 2.4, 1.4, 1.8), ...mHand2("L", 0.6, -2.8, 0.4), mPop: 0.9, mBrowUp: 1, mGaze: 0.9 }],
  [274, { ...BACK, ...hand2("L", 8, -8.6, 21), ...hand2("R", 9.6, 6.6, 22), gaze: -0.5, lookX: -0.7, browIn: 1, teeth: 1, mouth: 0.5, ...M2, mSit: 1, mBun: 1, mLid: 1, ...mHand2("R", 2, 1.8, 1.4), ...mHand2("L", 0.6, -2.8, 0.4), mPop: 1, mBrowUp: 1, mGaze: 0.9 }],
  [282, { ...GONE2, ...M2, mJump: 0.4, mBun: 1, mLid: 1, ...mHand2("R", 1.6, 2.2, 3), ...mHand2("L", 1, -2.6, 2.4), mPop: 0.8, mBrowUp: 1, mGaze: 0.4 }],
  // вылетает из двери и тормозит у стекла
  [286, { ...DASH, sqx: -0.3, sqz: -0.17, ...M2, mJump: 1, mBun: 1, mLid: 0, ...mHand2("R", 1.6, 2.2, 3), ...mHand2("L", 1.6, -2.6, 3.4), mPop: 0.9, mMouth: 0.8 }],
  [292, { ...DASH, ...MR, mBun: 1, ...mHand2("R", 1.2, 2, 2.6), mMouth: 0.8 }],
  [312, { ...DASH, ...M2, ...PEEP }],
  [320, { ...DASH, pitch: -0.18, ...both2(6, 9.5, 19), ...M2, ...PEEP }],
  [326, { ...SEEK, sqz: -0.08, gaze: 0, ...M2, ...PEEP }],
  [334, { ...SEEK, gaze: 0.5, lookX: 0.8, ...M2, ...PEEP, mGaze: -0.4 }],
  [340, { ...SEEK, gaze: 0.5, lookX: 0.8, blink: 1, ...M2, ...PEEP }],
  [348, { ...SEEK, gaze: -0.5, lookX: -0.8, ...MR, mRun: 0.5, ...PEEP }],
  [356, { ...SEEK, gaze: 0, browIn: 0.3, browSad: 0.6, ...M2, mJump: -0.5, ...PEEP }],
  [362, { ...SEEK, gaze: 0, browSad: 0.6, mOn: 0.3, ...PEEP, mSmile: 1 }],
  [367, { ...BACK, ...both2(6, 8.6, 14), sqz: -0.07, pop: 0.7, browUp: 1, lookY: 0.9, mOn: 1, mBun: 1, ...mHand2("R", 3.2, 0.8, 0.6), ...mHand2("L", 1, -3.2, -0.8), mSmile: 1 }],
  // мир: булочка сама падает ему в рот
  [372, { ...BACK, ...both2(5, 8.8, 13), mouth: 0.9, browUp: 0.8, lookY: 0.8, mOn: 1, mBun: 0, ...mHand2("R", 3.6, 0.4, -0.4), ...mHand2("L", 1, -3.2, -0.8), mSmile: 1 }],
  [381, { ...BACK, ...both2(6, 7, 13), mouth: 1, wide: 1, browUp: 0.6, mOn: 1, ...mBoth2(1.6, 2, -0.6), mSmile: 1, mNod: 0.4 }],
  [385, { ...BACK, ...both2(6.4, 6, 12), chew: 1, lid: 0.9, smile: 1, mOn: 1, ...mBoth2(1.6, 2, -0.6), mSmile: 1, mNod: 0.3 }],
  [398, { ...BACK, ...both2(6.4, 6, 12), chew: 1, lid: 0.8, smile: 1, mOn: 1, ...mBoth2(2, 0.6, 1.4), mSquint: 0.6, mSmile: 1 }],
  [404, { ...BACK, ...JOG, chew: 1, lid: 0.3, smile: 1, mOn: 1, ...mBoth2(1, 3.3, -1) }],
  [432, { ...BACK, ...JOG, smile: 1, mOn: 1, ...mBoth2(1, 3.3, -1) }],
  [438, { ...REST, chew: 0, toMouth: 0.5, smile: 0.5 }],
  [444, { ...REST }]
];
var sadP = pathLanes([
  stay2(0, 20, HOME, 0),
  run(22, 42, HOME, DOOR),
  stay2(43, 48, DOOR, FACE.away),
  run(49, 56, DOOR, [-7, -45], true, -Math.PI / 2 - 1),
  run(57, 66, [-7, -45], [-7, -50], true, -Math.PI / 2 - 1),
  run(67, 74, [-7, -50], [-7, -72], true, -Math.PI / 2 - 1),
  run(75, 89, [-7, -72], [30, -80]),
  run(97, 137, [12, -262], [76, -274]),
  run(148, 180, [16, -412], [49, -420]),
  stay2(181, 206, [49, -420], -1),
  run(208, 240, [49, -420], [100, -412]),
  stay2(246, 281, SILL, Math.PI / 2 - 1),
  stay2(284, 285, [-7, -72], Math.PI / 2 - 1),
  way(286, 318, [[-7, -72], [-7, -42], [-2, -14], [5, 20], GLASS2]),
  stay2(320, 396, GLASS2, Math.PI / 2 - 1.05),
  way(402, 432, [GLASS2, [20, 30], [12, 6], HOME]),
  stay2(438, 444, HOME, 0)
]);
var hopTo = (a, b, p, z0, q, z1, h, yaw) => ({ a, b, at: (u) => ({ x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, z: z0 + (z1 - z0) * u + h * 4 * u * (1 - u), yaw }) });
var sadM = pathLanes([
  stay2(0, 35, HOME, 0),
  hopTo(37, 47, [-6, -23], 27, ON_TB, TB2.top, 7, FACE.left),
  stay2(48, 88, ON_TB, FACE.right, TB2.top),
  hopTo(90, 98, ON_TB, TB2.top, [-18, -12], 0, 6, FACE.us),
  way(99, 124, [[-18, -12], [-18, 8], M_LEAP]),
  hopTo(126, 134, M_LEAP, 0, M_GLASS, 19, 5, FACE.us),
  stay2(135, 178, M_GLASS, FACE.us, 19),
  hopTo(180, 187, M_GLASS, 19, [-14, 34], 0, 3, FACE.us),
  way(188, 204, [[-14, 34], [-18, 10], [-18, -12]]),
  hopTo(205, 213, [-18, -12], 0, ON_TB, TB2.top, 8, FACE.away),
  stay2(214, 230, ON_TB, FACE.right + 0.25, TB2.top),
  stay2(234, 284, ON_TB, FACE.us - 0.35, TB2.top),
  hopTo(286, 293, ON_TB, TB2.top, [-34, -13], 0, 7, FACE.left),
  run(294, 300, [-34, -13], HIDE),
  stay2(302, 341, HIDE, FACE.us),
  way(342, 356, [HIDE, [-27, 6], [-16, 24], [-8, 32]]),
  hopTo(357, 367, [-8, 32], 0, GLASS2, 30, 6, 0),
  stay2(368, 444, HOME, 0)
], true);
var Z = [[0, 0], [90, 0], [92, -31.5], [140, -32.5], [146, -69.5], [240, -71.6], [244, -22], [246, -22], [254, 0], [274, 0], [281, -24], [283, 0], [444, 0]];
var K2 = { ...F2, pitch: -0.05, gaze: 0.25, ...hand2("R", 2.8, 9.8, 12.4), ...hand2("L", 6.2, -5.4, 12.2), spoonFwd: -0.4, spoonOut: 0.45, mOn: 0, mStick: 1, mLid: 1, mStickFwd: 0.4, mBrowIn: 0.6, mSmirk: 0.5, ...mHand2("R", 2.4, 1.8, 1), ...mHand2("L", 2.2, -1.6, -0.4) };
var MF = [21, 8];
var MARCH = (k, m = 1) => ({ ...K2, visor: 1, gaze: 0, gait: 1, pitch: -0.1, browIn: 1, ...hand2("R", 3.4, 9.4, 13.5 + k), mRun: 0.55 * m, mPitch: -0.18, mStickFwd: -0.2, mSmile: 1, mSquint: 0.4 });
var ATT = { ...K2, visor: 1, gaze: 0, pitch: -0.14, browIn: 1 };
var OPEN = { ...K2, visor: 0, gaze: 0, lean: 1.4, pitch: 0.16, pop: 0.35, browIn: 0.7, mStickFwd: -0.7, ...mHand2("L", 1.2, -3, 0.9) };
var watch = { halt: 184, clang: 192, visor: 204, bump: 226, end: 324 };
var dozor = [
  [0, { ...K2 }],
  [6, { ...K2, visor: 1, gaze: 0, pitch: -0.14 }],
  [12, { ...K2, visor: 1, gaze: 0, pitch: -0.14, crouch: 0.6 }],
  ...Array.from({ length: 21 }, (_, i) => [16 + i * 8, MARCH(i % 2 ? 1.6 : 0, i < 2 ? 0.4 : 1)]),
  // стой! щёлк — забрало вверх, рассматривает нас
  [184, { ...ATT, crouch: 1.4, sqz: -0.06, mRun: 0.55, mSmile: 1 }],
  [190, { ...ATT, ...hand2("R", 6.4, 1.6, 15.4), spoonFwd: 0.1, spoonOut: 0, mRun: 0.55, mSmile: 1 }],
  [193, { ...ATT, ...hand2("R", 6.8, 0.2, 13.6), spoonFwd: 0.1, spoonOut: 0, mRun: 0.55, mSmile: 1 }],
  [200, { ...ATT, ...hand2("R", 4, 6, 21), spoonDown: 0.5, mRun: 0.55, mSmile: 1 }],
  [205, { ...OPEN, ...hand2("R", 3.4, 7.6, 21), spoonDown: 0.5, mRun: 0.55, mGaze: 0.7, mSmile: 1 }],
  [212, { ...OPEN, gaze: -0.3, lookX: -0.6, mRun: 0.55, mGaze: 0.8, mSmile: 1 }],
  [220, { ...OPEN, gaze: 0.3, lookX: 0.6, lid: 0.3, mRun: 0.55, mGaze: 0.8, mSmile: 1 }],
  // обезьянка засмотрелась и врезалась в спину
  [226, { ...OPEN, pitch: 0.34, lean: 2.4, pop: 0.9, browIn: 0, browUp: 1, mouth: 0.6, ...both2(6, 10, 15), helmetSlide: 0.4, mRun: 0, mPop: 0.9, mMouth: 0.8, mPitch: -0.3, mJump: 1 }],
  [232, { ...OPEN, pitch: 0.2, lean: 1.6, helmetSlide: 0.85, mouth: 0.3, ...both2(5, 9.6, 14), mSit: 1, mDizzy: 1, mPitch: -0.3 }],
  [240, { ...OPEN, pitch: 0.05, lean: 0.4, helmetSlide: 0.8, ...hand2("R", 3, 5.2, 21.5), spoonDown: 0.6, mSit: 1, mDizzy: 1, mPitch: -0.2 }],
  [246, { ...OPEN, pitch: 0, lean: 0, helmetSlide: 0, ...hand2("R", 2.6, 8.8, 21), spoonDown: 0.6, gaze: 0.7, lookX: 0.8, mSit: 1, mDizzy: 0, mShut: 0.3 }],
  [252, { ...K2, mStickFwd: -0.7, ...mHand2("L", 1.2, -3, 0.9), gaze: 0.75, lookX: 0.8, browIn: 1, mPitch: -0.2, mPop: 0.4, mSmile: 1 }],
  [260, { ...K2, mStickFwd: -0.7, ...mHand2("L", 1.2, -3, 0.9), gaze: 0.75, lookX: 0.8, browIn: 1, lid: 0.35, mPitch: -0.24, mBrowIn: 1, mSmile: 0, mSmirk: 0 }],
  [266, { ...K2, mStickFwd: -0.7, gaze: 0, visor: 1 }],
  [272, MARCH(0)],
  [280, MARCH(1.6)],
  [288, MARCH(0)],
  [296, MARCH(1.6)],
  [306, { ...ATT }],
  [316, { ...K2, visor: 1 }],
  [324, { ...K2 }]
];
var POST = [2, 43];
var ROUTE = [[0, 0], [16, -16], [6, -34], [-6, -30], [-7, -8], [-16, 14], [-11, 32], POST];
var dozorP = pathLanes([stay2(0, 12, HOME, 0), way(14, 180, ROUTE), stay2(184, 266, POST, Math.PI / 2 - 1), way(270, 304, [POST, [16, 34], [12, 10], HOME]), stay2(312, 324, HOME, 0)]);
var dozorM = pathLanes([stay2(0, 14, MF, FACE.left), way(20, 224, [MF, [20, -12], [8, -34], [-6, -31], [-7, -8], [-16, 14], [-14, 24], [-6, 30]]), hopTo(226, 231, [-6, 30], 0, [-17, 30], 0, 4, FACE.us), stay2(232, 268, [-17, 30], FACE.usRight), way(286, 317, [[-17, 30], [4, 29], [18, 20], MF]), stay2(319, 324, MF, FACE.left)], true);
SWITCHES.add("Zw");
Object.assign(tracks, { \u0441\u0430\u0434: sad, "\u0434\u043E\u0437\u043E\u0440-f2": dozor });
Object.assign(lanes, { \u0441\u0430\u0434: { ...sadP, ...sadM, Z }, "\u0434\u043E\u0437\u043E\u0440-f2": { ...dozorP, ...dozorM } });
clips.\u0441\u0430\u0434 = { seconds: garden.end / 24 };
clips["\u0434\u043E\u0437\u043E\u0440-f2"] = { seconds: watch.end / 24 };

// works/ponchik/src/props.ts
var prog = (f, a, b) => sat((f - a) / (b - a));
var arcOf = (a, b, h, u) => arc(a, b, h, u);
var up2 = (p, yaw = 0) => F3.yaw(Math.PI / 2 + yaw, p);
var arc = (a, b, h, u) => {
  const p = mixV(a, b, u);
  return [p[0], p[1], p[2] + Math.sin(u * Math.PI) * h];
};
var ring = (f, at3, amp, life = 40) => f >= at3 ? amp * Math.max(0, 1 - (f - at3) / life) : 0;
var hopAt = (f, at3, n, h) => f >= at3 && f < at3 + n ? Math.sin(prog(f, at3, at3 + n) * Math.PI) * h : 0;
var TOP = KITCHEN.table.top;
var STEAM = [KITCHEN.table.x + 7.3, KITCHEN.table.y + 0.6, TOP];
var LIDZ = 5.6;
var RIM = [KITCHEN.barrel.x, KITCHEN.barrel.y, KITCHEN.barrel.h];
var BENCH = [KITCHEN.jar.x, KITCHEN.jar.y + 1.4, 11];
var JK = 0.36;
var BEAM = [-4.3, POLE.y, POLE.z - 0.6];
var HAT = [0, 0, 12.6];
var LADDER = [KITCHEN.ladder.x, -43.4, 60];
var FOOTL = [-16.6, -40, 2.4];
var basket = (h) => ({ T: T.basket, alt: (q) => {
  const u = (q[1] / 1.25 % 1 + 1) % 1;
  return Math.abs(q[0] - h * 0.5) < 0.26 ? T.wood : u < 0.14 ? [T.basket[0], T.basket[0], T.basket[1], T.basket[2], T.basket[3]] : null;
} });
function lid(r, F4, k = 1) {
  r.tag = "\u043A\u0440\u044B\u0448\u043A\u0430";
  if (r.thin) {
    r.ell(F4, [0, 0, 0], [4.2 * k, 4.2 * k, 0.8 * k], M.basket);
    return;
  }
  lathe(r, F4, [[-0.5 * k, 4.15 * k], [0.4 * k, 4.2 * k], [0.55 * k, 3.7 * k], [1.35 * k, 2.2 * k], [1.6 * k, 0.3 * k]], { T: T.basket, alt: (q) => q[0] < 0.95 * k ? T.wood : Math.floor(q[0] / (0.62 * k)) + Math.floor(q[1] / (0.9 * k)) & 1 ? [T.basket[0], T.basket[1], T.basket[2], T.basket[2], T.basket[3]] : null }, { n: 26, m: 10, cap0: true, cap1: true, two: M.basket });
  r.ball(F4.p(0, 0, 2 * k), 0.62 * k, M.red);
}
function steamers(r, hop, buns) {
  for (let i = 0; i < 2; i++) {
    r.tag = "\u043F\u0430\u0440\u043E\u0432\u0430\u0440\u043A\u0430";
    const F5 = up2([STEAM[0], STEAM[1], TOP + 0.1 + i * 2.6 + hop * (0.7 + i * 0.3)]);
    lathe(r, F5, [[0, 3.8], [0.1, 4], [2.4, 4], [2.55, 3.7]], basket(2.5), { n: 26, m: 4, two: M.basket });
    for (const z of [0.3, 2.3]) hoop(r, F5.p(0, 0, z), F5.f, F5.s, 4.02, 0.24, () => M.wood, 26);
  }
  const F4 = up2([STEAM[0], STEAM[1], TOP + 4.4 + hop]);
  r.ell(F4, [0, 0, 0], [3.7, 3.7, 0.3], M.leaf);
  [[-1.3, 1.2], [-1.3, -1.3], [1.3, 0]].forEach(([x, y], i) => {
    if (i < buns) {
      r.tag = "\u0431\u0443\u043B\u043E\u0447\u043A\u0430";
      bunAt(r, F4.at(x, y, 0.8), 1.4);
    }
  });
}
function stalk2(r, n, held, spring, shoot) {
  const b = [KITCHEN.tub.x, KITCHEN.tub.y, 4.6], idle2 = Math.sin(n.T / 4 * TAU3) * 0.35, tip = held ?? [b[0] + 1 + idle2 + spring * 7 * Math.sin(n.f * 1.1), b[1] + spring * 1.5, KITCHEN.tub.stalk - Math.abs(spring) * 2.4], c = [b[0] + (tip[0] - b[0]) * 0.1, b[1] + (tip[1] - b[1]) * 0.1, b[2] + (Math.max(tip[2], 30) - b[2]) * 0.72], q = (u) => mixV(mixV(b, c, u), mixV(c, tip, u), u);
  r.tag = "\u0441\u0442\u0435\u0431\u0435\u043B\u044C";
  const N3 = 16;
  for (let i = 0; i < N3; i++) r.cap(q(i / N3), q((i + 1) / N3), 1 - i * 0.03, 0.97 - i * 0.03, M.bam);
  for (let i = 1; i < 8; i++) {
    const u = i / 8, p = q(u), d = norm(sub(q(u + 0.02), p)), w = 1.24 - u * 0.5;
    r.cap(add(p, d, -0.16), add(p, d, 0.16), w, w, M.node);
    if (i > 2) {
      const s2 = i % 2 ? 1 : -1, l = 6.6 - i % 3 * 0.6;
      leaf(r, p, [s2, 0.35, 0.35], [0, 0, 1], l, 0.95, M.leaf, 0.35);
      leaf(r, p, [s2 * 0.75, 0.6, -0.05], [0, 0, 1], l * 0.78, 0.8, M.leaf, 0.35);
    }
  }
  if (shoot) {
    const d = norm(sub(q(1), q(0.94))), m = { T: P("#2c6a26 #6cb038 #b4e85c #f0ffb4"), spec: true };
    r.tag = "\u0440\u043E\u0441\u0442\u043E\u043A";
    r.cap(tip, add(tip, d, 2.2), 0.85, 0.95, m);
    r.spike(add(tip, d, 1.8), d, 2.6, 0.95, m, 7);
  }
}
function door(r, th) {
  const { hinge: h, len: L2, h: Hh } = DOOR_LEAF, d = [-Math.cos(th), Math.sin(th), 0], o = [h[0], h[1] + 0.25, 0], nn2 = [d[1], -d[0], 0], n = nn2[1] < 0 ? mul(nn2, -1) : nn2;
  r.tag = "\u0434\u0432\u0435\u0440\u044C";
  const m = (t) => ({ T: T.red, alt: (q) => {
    const x = q[0], z = q[1], e = Math.min(x, L2 - x, z, Hh - z);
    if (Math.hypot(x - L2 + 1.5, z - 13) < 0.85) return T.brass;
    if (e < 1.3) return Math.abs(e - 1.05) < 0.13 ? T.brass : null;
    if (z < 9) {
      const u2 = Math.abs(x - L2 / 2) / (L2 / 2 - 1.3), v2 = Math.abs(z - 5.1) / 3.6, k = Math.max(u2, v2);
      return k > 0.94 ? [T.red[0], T.red[0], T.red[1], T.red[1], T.red[2]] : Math.abs(u2 + v2 - 0.75) < 0.07 ? T.brass : null;
    }
    if (z < 10) return null;
    const u = (x - 1.3) / 2.05, v = (z - 10) / 2, a = u - Math.floor(u), b = v - Math.floor(v);
    return Math.min(a, 1 - a) < 0.1 || Math.min(b, 1 - b) < 0.1 ? [T.red[0], T.red[1], T.red[1], T.red[2], T.red[3]] : t ? P("#8c6a78 #c09c94 #e8d0ac #f8ecca #fffaea") : P("#8a7088 #bca4a4 #e4d0b4 #f6ead0 #fffaf0");
  } });
  const F4 = (w) => [add(o, n, w), add(add(o, d, L2), n, w), add(add(o, d, L2), [n[0] * w, n[1] * w, Hh]), add(o, [n[0] * w, n[1] * w, Hh])], uv = [[0, 0], [L2, 0], [L2, Hh], [0, Hh]], A = F4(0.32), B = F4(-0.32);
  r.poly(A, m(0), 0, void 0, void 0, uv);
  r.poly([...B].reverse(), m(1), 0, void 0, void 0, [...uv].reverse());
  r.poly([A[1], B[1], B[2], A[2]], M.red);
  r.poly([A[2], B[2], B[3], A[3]], M.red);
  for (const s2 of [0.4, -0.4]) r.ball(add(add(add(o, d, L2 - 1.5), n, s2 * 1.6), [0, 0, 13]), 0.62, M.brass);
}
function lantern(r, i, n, swing, k) {
  const L2 = LAMP[i], a = [L2[0], L2[1], POLE.z - 0.9], sw = swing * Math.sin(n.f * 0.5 + i * 0.9) + 0.035 * Math.sin(n.T / 4 * TAU3 + i * 1.6), u = [Math.sin(-sw), 0, Math.cos(sw)], l = a[2] - L2[2], c = add(a, u, -l), F4 = frame(c, [0, 1, 0], u);
  r.tag = "\u0444\u043E\u043D\u0430\u0440\u044C" + i;
  r.cap(a, add(c, u, 3), 0.14, 0.14, M.wood);
  const g = { T: k > 0.5 ? P("#c42a2c #f0602c #ff9c3c #ffd068 #fff2b0") : T.red, glow: k * 0.6, alt: (q) => {
    const x = (q[1] / 1.72 % 1 + 1) % 1;
    return x < 0.12 ? k > 0.5 ? P("#8c1a28 #c43a28 #e8702c #f8a044 #ffd070") : [T.red[0], T.red[0], T.red[1], T.red[1], T.red[2]] : null;
  } };
  lathe(r, F4, [[-2.7, 1.3], [-2.2, 2.4], [-1, 3.35], [0.2, 3.5], [1.3, 3.1], [2.3, 2], [2.6, 1.2]], g, { n: 20, m: 12 });
  for (const z of [-2.8, 2.7]) {
    r.cap(F4.p(0, 0, z - 0.3), F4.p(0, 0, z + 0.3), 1.45, 1.45, M.brass);
  }
  r.cap(F4.p(0, 0, -3.2), F4.p(0, 0, -4.1), 0.22, 0.22, M.red);
  r.ball(F4.p(0, 0, -4.4), 0.5, M.brass);
  for (const [x, y] of [[-0.35, 0], [0, 0.25], [0.35, 0]]) r.cap(F4.p(y, x, -4.7), F4.p(y + 0.05, x * 1.6 - sw * 3, -7.2), 0.24, 0.2, M.red);
}
function pot(r, F4, k) {
  r.tag = "\u043A\u0430\u0441\u0442\u0440\u044E\u043B\u044F";
  if (r.thin) {
    r.ell(F4.at(0, 0, 1.4 * k), [0, 0, 0], [2.1 * k, 2.1 * k, 1.5 * k], M.iron);
    return;
  }
  lathe(r, F4, [[0, 1.75 * k], [0.25 * k, 2.02 * k], [2.7 * k, 2.1 * k]], { T: T.iron, spec: true, alt: (q) => q[0] > 1.4 * k && q[0] < 1.75 * k ? T.brass : null }, { n: 26, m: 6, cap0: true, two: M.dark });
  hoop(r, F4.p(0, 0, 2.7 * k), F4.f, F4.s, 2.14 * k, 0.16 * k, () => M.steel, 26);
  for (const s2 of [-1, 1]) curve(r, [F4.p(-0.5 * k, s2 * 2.05 * k, 2.1 * k), F4.p(-0.4 * k, s2 * 2.75 * k, 2.25 * k), F4.p(0.4 * k, s2 * 2.75 * k, 2.25 * k), F4.p(0.5 * k, s2 * 2.05 * k, 2.1 * k)], 0.17 * k, 0.17 * k, M.wood);
}
function ironLid(r, F4, k = 1) {
  r.tag = "\u043A\u0440\u044B\u0448\u043A\u0430\u041A";
  lathe(r, F4, [[0, 2.7 * k], [0.4 * k, 2.4 * k], [0.9 * k, 0.4 * k]], M.steel, { n: 20, cap1: true, two: M.dark });
  r.ball(F4.p(0, 0, 1.3 * k), 0.45 * k, M.wood);
}
function ladle(r, p, d, k = 1) {
  r.tag = "\u043F\u043E\u043B\u043E\u0432\u043D\u0438\u043A";
  const D2 = norm(d);
  r.cap(p, add(p, D2, 6.4 * k), 0.36 * k, 0.3 * k, M.steel);
  r.ball(add(p, D2, 6.5 * k), 0.45 * k, M.steel);
  r.ell(frame(add(p, D2, -0.6 * k), D2, [0, 0, 1]), [0, 0, 0], [1.6 * k, 1.6 * k, 1.2 * k], M.steel, (q) => q[2] > 0.25);
}
var spinF = (o, a, b) => up2(o).roll(b).pitch(a);
function path(f, q) {
  for (let i = 0; i + 1 < q.length; i++) if (f >= q[i][0] && f < q[i + 1][0]) return arc(q[i][1], q[i + 1][1], q[i + 1][2], prog(f, q[i][0], q[i + 1][0]));
  return null;
}
var swingOf = (c, f) => {
  const b = beats;
  switch (c) {
    case "trick":
      return ring(f, b.trick.land, 0.5);
    case "trick_b":
      return ring(f, b.trick_b.splash, 0.35);
    case "trick_c":
      return Math.max(ring(f, b.trick_c.door, 0.25), ring(f, b.trick_c.table, 0.35));
    case "trick-f2":
      return Math.max(ring(f, b["trick-f2"].bong, 0.4), ring(f, b["trick-f2"].bong2, 0.3), ring(f, b["trick-f2"].table, 0.25));
    case "show":
    case "calm":
      return Math.max(ring(f, b.show.floor, 0.35), ring(f, b.show.bong, 0.25));
    case "trick_c-f2":
      return Math.max(ring(f, b["trick_c-f2"].slam, 0.35), ring(f, b["trick_c-f2"].bong, 0.3));
    case "trick_b-f2":
      return Math.max(ring(f, b["trick_b-f2"].splat, 0.5), ring(f, b["trick_b-f2"].thud, 0.25));
  }
  return 0;
};
function props(r, front, n, k) {
  const { clip: c, f, j } = n;
  let hop = 0, buns = 3, held = null, spring = 0, shoot = true, th = 0, wall2 = true, wsw = 0, jar2 = true;
  const home = [STEAM[0], STEAM[1], TOP + LIDZ];
  let lidF = up2(home);
  const show2 = c === "show" || c === "calm", J = (nm) => j[nm] ?? [0, 0, 0];
  if (c === "trick") {
    const b = beats.trick;
    buns = f < b.snatch ? 3 : 2;
    hop = hopAt(f, b.land, 8, 1.6);
    const lo = f < b.lid[0] ? 0 : f < b.lid[1] ? sm3(prog(f, b.lid[0], b.lid[1])) : f < b.lid[2] ? 1 : 1 - prog(f, b.lid[2], b.lid[2] + 4) ** 2, hand3 = f <= b.lid[2] ? J("handL") : n.at(b.lid[2], "handL");
    if (lo > 0) lidF = up2(mixV(home, add(hand3, [-0.4, 0.6, -2.4]), lo)).roll(-0.35 * lo);
    const [b0, b1] = b.bunFly;
    if (f >= b0 && f < b1) {
      const u = prog(f, b0, b1), p = arc(add(n.at(b0 - 1, "mHandR"), [0, 0, 1.5]), n.at(b1, "mouth"), 14, u);
      r.tag = "\u0431\u0443\u043B\u043E\u0447\u043A\u0430";
      bunAt(r, spinF(p, u * 7, u * 3), 1.85);
    }
  }
  if (c === "\u0441\u0430\u0434") {
    const g = garden;
    th = gardenDoor(f);
    buns = f < g.bun ? 3 : 2;
    if (f >= g.lid[0] && f < g.lid[1]) lidF = f < g.lid[0] + 3 ? up2(mixV(home, add(J("mHandL"), [0, 0, 1]), prog(f, g.lid[0], g.lid[0] + 3))) : null;
    else if (f >= g.lid[1] && f < g.lidHome) {
      const u = prog(f, g.lid[1], g.lidHome);
      lidF = spinF(arc(n.at(g.lid[1] - 1, "mHandL"), home, 13, u), 0, -u * TAU3);
    }
    if (f >= g.drop && f < g.eat) {
      const u = prog(f, g.drop, g.eat);
      r.tag = "\u0431\u0443\u043B\u043E\u0447\u043A\u0430";
      bunAt(r, spinF(arc(add(n.at(g.drop - 1, "mHandR"), [0, 0, 1.5]), J("mouth"), 5, u), u * 5, 0), 1.6);
    }
  }
  if (c === "trick_b") {
    const b = beats.trick_b, h = b.hold.find(([a, z]) => f >= a && f < z), A = J("handL"), B = J("handR");
    if (h && j.handL) held = add(Math.hypot(...sub(A, B)) > 11 ? B : mixV(A, B, 0.5), [0, 0, 1.2]);
    else {
      const rel = [b.hold[0][1], b.hold[1][1]].filter((x) => f >= x).pop();
      if (rel !== void 0) spring = Math.max(0, 1 - (f - rel) / 30) * (rel === b.hold[1][1] ? 1.2 : 0.9);
    }
    shoot = f < b.shoot;
    const [t0, t1] = b.ladleToss;
    if (f >= t0 && f < t1) {
      const u = prog(f, t0, t1), p = arc(n.at(t0, "crown"), RIM, 12, u);
      ladle(r, p, [Math.cos(u * 9), 0.2, Math.sin(u * 9)], 1.3);
    }
  }
  if (c === "trick_c") {
    const b = beats.trick_c;
    jar2 = f < b.lift[0] || f >= b.jarFly[1];
    hop = hopAt(f, b.table, 6, 1.5);
    if (f >= b.lift[0] && f < b.lift[1] && j.handL) {
      const u = prog(f, b.lift[0], b.lift[1]);
      r.tag = "\u0433\u043E\u0440\u0448\u043E\u043A";
      jarAt(r, up2(add(mixV(J("handL"), J("handR"), 0.5), [0, 0, 1])).pitch(u * Math.PI), JK + (0.9 - JK) * u, true);
    }
    const pa = n.at(b.pop - 1, "jar");
    if (f >= b.jarFly[0] && f < b.jarFly[1]) {
      const u = prog(f, b.jarFly[0], b.jarFly[1]);
      jarAt(r, spinF(arc(pa, [BENCH[0], BENCH[1], BENCH[2] + 8.6 * JK], 22, u), Math.PI * (3 * (1 - u)), 0), 1 + (JK - 1) * sm3(u), true);
    }
    if (f > b.table && f < b.lidHome) lidF = bounce(f, home, b.table, b.lids[0], b.lids[1], b.lidHome, add(n.at(Math.min(f, b.lids[1]), "jar"), [0, 0, 10.2]));
  }
  if (c === "trick-f2") {
    const b = beats["trick-f2"];
    hop = hopAt(f, b.table, 6, 1.5);
    if (f > b.table && f < b.lidHome) lidF = bounce(f, home, b.table, b.bonk, b.bonk, b.lidHome, add(n.at(b.bonk - 0.5, "mHead"), [0, 0, 3.4]));
  }
  if (c === "phase") {
    const b = beats.phase, [a0, a1] = b.lidRoll;
    if (f >= b.items[0]) clatter(r, f, b.items[0]);
    if (f >= a0 && f < a1) {
      const u = prog(f, a0, a1), q0 = [CUP_AT[0] - 4, CUP_AT[1] + 6, 3.4], to = n.at(a1, "mFootL"), q1 = [to[0] + 3, to[1] - 1, 3.4], p = mixV(q0, q1, sm3(u)), d = norm(sub(q1, q0));
      p[2] += Math.abs(Math.sin(u * Math.PI * 3)) * 4 * (1 - u);
      const ax = norm(cross(d, [0, 0, 1])), t = u * 14;
      lid(r, new F3(p, add(mul(d, Math.cos(t)), [0, 0, 1], Math.sin(t)), norm(cross(ax, add(mul(d, Math.cos(t)), [0, 0, 1], Math.sin(t)))), ax), 0.84);
    }
  }
  if (c === "trick_b-f2") hop = hopAt(f, beats["trick_b-f2"].thud, 6, 1.8);
  if (c === "trick_c-f2") {
    const b = beats["trick_c-f2"], hk = [PAN_HOOK.x, KITCHEN.wall + 1.1, PAN_HOOK.z];
    th = doorAngle(f);
    wall2 = f < b.slam + 2 || f >= b.hook;
    wsw = f >= b.hook ? 0.5 * Math.exp(-(f - b.hook) / 7) * Math.cos((f - b.hook) * 0.9) : 0;
    const s0 = n.at(b.slam, "spoonTip"), fl = [PAN_FLOOR[0], PAN_FLOOR[1], 0.9];
    if (f >= b.slam + 1 && f < b.tink + 4) {
      let p, d;
      const hel = f >= b.tink - 2 ? add(n.at(b.tink + 1, "helmet"), [0, 0, 1]) : BEAM;
      r.tag = "\u043B\u043E\u0436\u043A\u0430";
      if (f < b.slam + 7) {
        const u = prog(f, b.slam + 1, b.slam + 7), a = u * Math.PI * 5;
        p = arc(s0, BEAM, 8, u);
        d = [Math.sin(a), 0, -Math.cos(a) * -1];
        if (u > 0.85) d = [0, 0, -1];
      } else if (f < b.tink - 2) {
        const a = 0.35 * Math.exp(-(f - b.slam - 7) / 6) * Math.sin((f - b.slam - 7) * 1.3);
        p = BEAM;
        d = [Math.sin(a), 0.05, -Math.cos(a)];
      } else if (f < b.tink + 1) {
        const u = prog(f, b.tink - 2, b.tink + 1);
        p = mixV(BEAM, add(hel, [0, 0, 17]), u * u);
        d = [0.2 * u, 0, -1];
      } else {
        const u = prog(f, b.tink + 1, b.tink + 4), a = Math.PI - u * Math.PI;
        p = arc(add(hel, [0, 0, 17]), add(n.at(b.tink + 4, "handR"), [0, 0, -2]), 5, u);
        d = [Math.sin(a), 0, Math.cos(a)];
      }
      spoonAt(r, p, norm(d), [0, 1, 0]);
    }
    r.tag = "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430";
    const back = j.body;
    if (f >= b.slam + 2 && f < b.bloop && back) {
      const edge = f >= b.thin[0] - 3 && f < b.thin[1] + 3;
      pan(r, edge ? frame(add(back, [-1.9, 0, 0.5]), [-1, 0.25, 0], [0, 0, -1]) : frame(add(back, [0, -3.6, 0.5]), [0, -1, 0], [0, 0, -1]), 1);
    }
    const face = (o2, a) => new F3(o2, [Math.sin(a), Math.cos(a), 0], [Math.cos(a), -Math.sin(a), 0], [0, 0, -1]), flat = new F3(fl, [0, 0, 1], norm([-0.3, 1, 0]), norm([-1, -0.3, 0]));
    if (f >= b.bloop && f < b.catch[1]) {
      const u = prog(f, b.bloop, b.catch[1]);
      pan(r, face(arc(add(n.at(b.bloop, "body"), [0, 0, 4]), n.at(b.catch[1], "pan"), 15, u), u * Math.PI * 4), 1);
    }
    if (f >= b.drop && f < b.drop + 3) {
      const u = prog(f, b.drop, b.drop + 3), p0 = n.at(b.drop - 1, "pan");
      pan(r, face([p0[0] + (fl[0] - p0[0]) * u, p0[1] + (fl[1] - p0[1]) * u, p0[2] + (fl[2] - p0[2]) * u * u], u), 1);
    }
    if (f >= b.drop + 3 && f < b.flick) {
      pan(r, f >= b.flick - 2 ? flat.at(1.4, 0, 0).pitch(0.25) : flat, 1);
    }
    if (f >= b.flick && f < b.hook) {
      const u = prog(f, b.flick, b.hook);
      pan(r, face(arc(fl, [hk[0], hk[1], hk[2] - 11.8], 34, u), u * Math.PI * 4), 1);
    }
  }
  if (c === "hatch") {
    const b = beats.hatch, a = f - b.shellOff;
    if (a >= 0 && a < 20) {
      r.tag = "\u0441\u043A\u043E\u0440\u043B\u0443\u043F\u0430";
      const p = [(n.A.X ?? 0) - a * 2.6, 3 + a * 0.6, 6 + a * 2 - a * a * 0.16];
      if (p[2] > 0) {
        const F4 = up2(p).roll(a * 0.45);
        const E = { T: P("#6b5a9e #a899cc #dcd2e8 #fbf6ee #ffffff"), spec: true }, z = (q) => q[2] > -0.02 + 0.12 * Math.asin(Math.sin(Math.atan2(q[1], q[0]) * 9));
        r.ell(F4, [0, 0, 0], [8.8, 8.8, 6.4], E, z);
      }
    }
  }
  if (show2) showProps(r, n, true);
  if (show2) hop = hopAt(f, beats.show.potB[2], 6, 1.5);
  const o = n.A.overAll ?? 0;
  steamers(r, hop, buns);
  if (lidF) lid(r, hop ? lidF.at(0, 0, hop) : lidF);
  stalk2(r, n, held, spring, shoot);
  if (jar2) {
    r.tag = "\u0433\u043E\u0440\u0448\u043E\u043A";
    jarAt(r, F3.yaw(Math.PI / 2, [BENCH[0], BENCH[1], BENCH[2] + 8.6 * JK]), JK, true);
  }
  door(c === "trick_c-f2" && f >= beats["trick_c-f2"].slam + 2 && f < beats["trick_c-f2"].shut[1] ? front : r, th);
  if (wall2) {
    r.tag = "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430";
    const q = [PAN_HOOK.x, KITCHEN.wall + 1.1, PAN_HOOK.z];
    r.cap([q[0], q[1] - 1, q[2]], [q[0], q[1] + 0.4, q[2] + 0.1], 0.3, 0.3, M.brass);
    const u = [Math.sin(wsw), 0, -Math.cos(wsw)];
    pan(r, frame(add(q, u, 11.8), [0, 1, 0], u), 1);
  }
  const sw = swingOf(c, f);
  for (let i = 0; i < 4; i++) lantern(r, i, n, sw, k);
}
function bounce(f, home, t, h0, h1, end, hit) {
  if (f < h0) {
    const u2 = prog(f, t + 1, h0);
    return spinF(arc(home, hit, 14, u2), 0, u2 * TAU3);
  }
  if (f < h1) {
    const u2 = prog(f, h0, h1);
    return spinF([hit[0], hit[1], hit[2] + Math.sin(u2 * Math.PI) * 9], 0, u2 * Math.PI * 2);
  }
  const u = prog(f, h1, end);
  return spinF(arc(hit, home, 13, u), 0, -u * TAU3);
}
function clatter(r, f, t0) {
  for (let i = 0; i < 8; i++) {
    const a = f - t0 - i * 3.2;
    if (a < 0 || a > 26) continue;
    const v = 0.55 + hash(i, 42) * 1.3, y = 0.3 + hash(i, 45) * 1.1, z = 1.8 + hash(i, 43) * 1.1, p = [CUP_AT[0] - 2 + (i % 3 === 1 ? -v * 0.7 : v) * a, CUP_AT[1] + 4 + y * a, 14 + z * a - 0.15 * a * a];
    if (p[2] < 0.8) continue;
    const w = a * (0.35 + hash(i, 44) * 0.35);
    if (i % 3 === 0) pot(r, spinF(p, w, w * 0.4), 1.5);
    else if (i % 3 === 1) ironLid(r, spinF(p, w, w * 0.7), 1.4);
    else ladle(r, p, [Math.cos(w), 0.3, Math.sin(w)], 1.3);
  }
}
function showProps(r, n, first) {
  const b = beats.show, f = n.f;
  if (first && f >= b.bun[0] && f < b.grab) {
    const u = 1 - (1 - prog(f, b.bun[0], b.bun[1])) ** 2;
    r.tag = "\u0431\u0443\u043B\u043E\u0447\u043A\u0430";
    bunAt(r, up2([60 - 57 * u, 2.6 + 0.4 * u, 1.5]).roll(-u * 57 / 1.5), 1.55);
  }
  const T1 = [KITCHEN.table.x + 4, KITCHEN.table.y, TOP], lo = [LADDER[0], LADDER[1], LADDER[2]], A = path(f, [[b.potA[0], lo, 0], [b.potA[1], FOOTL, 0], [b.potA[2], RIM, 16]]), B = path(f, [[b.potB[0], lo, 0], [b.potB[1], add(FOOTL, [-1, 0, 0]), 0], [b.potB[2], T1, 9], [b.potB[3], RIM, 12]]);
  if (A) pot(r, spinF(A, f * 0.5, 0.4), 1.75);
  if (B) pot(r, spinF(B, -f * 0.45, 0.6), 1.75);
  const K32 = 3.1, foot3 = n.at(b.foot, "footR"), hat = (g) => add(n.at(g, "crown"), HAT);
  if (f >= b.potC[0] && f < b.potC[1]) {
    const p = path(f, [[b.potC[0], lo, 0], [b.potC[1], FOOTL, 0]]);
    pot(r, spinF(p, f * 0.35, 0), K32);
  } else if (f >= b.potC[1] && f < b.potC[2]) {
    const u = prog(f, b.potC[1], b.potC[2]), e = [foot3[0] - 7, foot3[1] + 1, 0], p = mixV(FOOTL, e, u);
    p[2] = 6.6 + Math.abs(Math.sin(u * 9)) * 2 * (1 - u);
    const g = -u * 9;
    r.tag = "\u043A\u0430\u0441\u0442\u0440\u044E\u043B\u044F";
    pot(r, new F3(add(p, [0, 4, 0]), [Math.cos(g), 0, Math.sin(g)], [-Math.sin(g), 0, Math.cos(g)], [0, -1, 0]), K32);
  } else if (f >= b.potC[2] && f < b.potC[3]) {
    const u = prog(f, b.potC[2], b.potC[3]);
    pot(r, spinF(arc([foot3[0] - 7, foot3[1] + 1, 6], hat(b.potC[3]), 13, u), Math.PI * 3 * u, 0), K32);
  } else if (f >= b.potC[3] && f < b.fling[0]) {
    const l = prog(f, b.lift[0], b.lift[1]), w = f < b.bong + 6 ? 0.1 * Math.sin((f - b.bong) * 2.5) : 0, hd = add(n.j.crown ?? n.at(f, "crown"), HAT), mh = add(n.j.mHandR ?? hd, [0, 0, 8.4]);
    pot(r, spinF(mixV(hd, mh, sm3(l)), Math.PI + w, 0), K32);
  } else if (f >= b.fling[0] && f < b.fling[1]) {
    const u = prog(f, b.fling[0], b.fling[1]);
    pot(r, spinF(arc(add(n.at(b.fling[0], "mHandR"), [0, 0, 8.4]), RIM, 22, u), Math.PI + u * 9, 0), K32 - 1.2 * u);
  }
}

// works/ponchik/src/fx.ts
var INK2 = "#140a24";
var Q = 1.36;
var ell = (p, x, y, rx, ry, c, a = 1) => {
  if (a <= 0 || rx < 0.4) return;
  p.col(c, a);
  p.oval(x, y, rx, ry);
};
var seg = (p, x0, y0, x1, y1, w, c, a = 1) => {
  if (a <= 0) return;
  p.col(c, a);
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w;
  if (w < 0.7) p.line(x0, y0, x1, y1);
  else {
    fillPoly(p, [x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny]);
    p.oval(x0, y0, w, w);
    p.oval(x1, y1, w, w);
  }
};
var dot2 = (p, x, y, r, c, a = 1, line = INK2) => {
  ell(p, x, y, r + 1, r + 1, line, a);
  ell(p, x, y, r, r, c, a);
};
var starInk = (p, x, y, r, rot, c, a = 1) => {
  if (r <= 0.5) return;
  r *= Q;
  p.col(INK2, a);
  star(p, x, y, r + 1.6, 5, rot);
  p.col(c, a);
  star(p, x, y, r, 5, rot);
  p.col("#fffbe0", a);
  star(p, x - r * 0.12, y - r * 0.16, r * 0.45, 5, rot);
};
function boom(p, x, y, r, age, seed2 = 0) {
  if (age < 0 || age > 6) return;
  r *= Q;
  const k = age < 2 ? 0.6 + age * 0.3 : 1.2 - (age - 2) * 0.12, a = age < 4 ? 1 : 1 - (age - 4) / 2;
  p.col(INK2, a);
  star(p, x, y, r * k + 2.4, 9, seed2);
  p.col("#ff6a48", a);
  star(p, x, y, r * k + 0.6, 9, seed2);
  p.col("#fff6d0", a);
  star(p, x, y, r * k * 0.84, 9, seed2);
  p.col("#ffd23a", a);
  star(p, x, y, r * k * 0.46, 9, seed2 + 0.3);
  for (let i = 0; i < 7; i++) {
    const g = seed2 + i / 7 * TAU3 + 0.26, r0 = r * k * 1.3, r1 = r0 + 6 + age * 1.4;
    seg(p, x + Math.cos(g) * r0, y + Math.sin(g) * r0 * 0.85, x + Math.cos(g) * r1, y + Math.sin(g) * r1 * 0.85, 1, INK2, a);
  }
}
function rush(p, x, y, dx, dy, L2, n, sp, seed2, a = 0.85) {
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  L2 *= Q;
  sp *= Q;
  for (let i = 0; i < n; i++) {
    const o = (i / Math.max(1, n - 1) - 0.5) * sp, j = hash(i, Math.round(seed2)) * 0.6 + 0.4, sx = x - ux * 7 - uy * o, sy = y - uy * 7 + ux * o, ex = sx - ux * L2 * j, ey = sy - uy * L2 * j;
    seg(p, sx, sy, ex, ey, 1.1, "#fff6dc", a);
    seg(p, (sx + ex) / 2, (sy + ey) / 2, ex, ey, 0.5, "#ffc88c", a * 0.8);
  }
}
function tear(p, x, y, r, a = 1) {
  p.col("#1c3c78", a);
  fillPoly(p, [x, y - r * 2.6, x + r + 1, y + 0.4, x - r - 1, y + 0.4]);
  p.oval(x, y, r + 1, r + 1);
  p.col("#7fd0f8", a);
  fillPoly(p, [x, y - r * 1.8, x + r * 0.8, y, x - r * 0.8, y]);
  p.oval(x, y, r, r);
  p.col("#ffffff", a);
  p.dot(x - r * 0.5, y - r * 0.3, 1, 1);
}
function sweat(p, x, y, age, seed2) {
  if (age < 0 || age > 10) return;
  for (let i = 0; i < 4; i++) {
    const s2 = i % 2 ? 1 : -1, u = age / 10;
    tear(p, x + s2 * 12 + s2 * (7 + hash(i, seed2) * 9) * u * 2, y - 9 - (12 + hash(i, seed2 + 1) * 8) * u * 2 + 46 * u * u, 2.1, 1 - u * 0.5);
  }
}
var DUST = ["#8a5a78", "#d8a894", "#fbe2bc"];
var STEAMC = ["#b4a4d4", "#f0eaf8", "#ffffff"];
function puff(p, x, y, r, age, life, seed2, c = DUST) {
  if (age < 0 || age > life) return;
  if (c === STEAMC) {
    const u2 = age / life;
    p.soft = true;
    for (let i = 0; i < 4; i++) {
      const g = seed2 + i / 4 * TAU3, R2 = r * Q * (0.5 + u2 * 0.8);
      ell(p, x + Math.cos(g) * R2 * 0.7, y + Math.sin(g) * R2 * 0.4 - u2 * 7, R2 * (0.56 + 0.12 * Math.sin(seed2 * 5 + i * 2)), R2 * 0.5, "#ffffff", 0.42 * (1 - u2 * u2));
    }
    p.soft = false;
    return;
  }
  const u = age / life, a = 1 - u * u, R = r * Q * (0.55 + u * 0.8), q = Array.from({ length: 5 }, (_, i) => {
    const g = seed2 + i / 5 * TAU3;
    return [x + Math.cos(g) * R * 0.75, y + Math.sin(g) * R * 0.36 - u * 7, R * (0.5 + 0.14 * Math.sin(seed2 * 7 + i * 2.3))];
  });
  for (const [X, Y, k] of q) ell(p, X, Y, k + 1.1, k * 0.86 + 1.1, INK2, a * 0.85);
  for (const [X, Y, k] of q) ell(p, X, Y, k, k * 0.86, c[0], a);
  for (const [X, Y, k] of q) ell(p, X - k * 0.1, Y - k * 0.16, k * 0.84, k * 0.7, c[1], a);
  for (const [X, Y, k] of q) ell(p, X - k * 0.28, Y - k * 0.32, k * 0.42, k * 0.32, c[2], a);
}
function ringP(p, x, y, r, c, a, sy = 1) {
  if (a <= 0 || r < 1) return;
  p.col(c, a);
  const n = Math.max(16, Math.round(r * 5));
  for (let i = 0; i < n; i++) {
    const g = i / n * TAU3;
    p.dot(x + Math.cos(g) * r, y + Math.sin(g) * r * sy, 1.6, 1.6);
  }
}
function clang(p, x, y, age, r, seed2) {
  if (age < 0 || age > 7) return;
  for (let k = 0; k < 2; k++) ringP(p, x, y, r * 1.6 + age * 4 + k * 7, "#ffe9a0", 0.8 - age * 0.1 - k * 0.15);
  boom(p, x, y, r, age, seed2);
}
function bunMini(p, x, y, r) {
  ell(p, x, y, r + 1.2, r + 1, INK2);
  ell(p, x, y, r, r * 0.88, "#e0c4b8");
  ell(p, x - r * 0.12, y - r * 0.16, r * 0.84, r * 0.7, "#fff6e8");
  p.col("#c89a90");
  p.dot(x - 1, y - r * 0.8, 2, 2);
}
function halo(U2, A, at3, w, ph, k) {
  w *= Q;
  for (let i = 0; i < 6; i++) {
    const g = ph + i / 6 * TAU3, x = at3[0] + Math.cos(g) * w, y = at3[1] + Math.sin(g) * w * 0.34, f = Math.sin(g) > 0, s2 = (f ? 1 : 0.78) * k;
    if (i % 2) bunMini(f ? A : U2, x, y, 4 * s2);
    else starInk(f ? A : U2, x, y, 5.4 * s2, g * 2, "#ffd23a");
  }
}
function drops(p, x, y, age, life, n, v0, seed2, up3 = 1) {
  if (age < 0 || age > life) return;
  for (let i = 0; i < n; i++) {
    const g = -Math.PI / 2 * up3 + (hash(i, seed2) - 0.5) * 3.4, v = v0 * Q * (0.5 + hash(i, seed2 + 1));
    tear(p, x + Math.cos(g) * v * age, y + Math.sin(g) * v * age + 0.42 * age * age, 1.2 + i % 3 * 0.7, 1 - (age / life) ** 2);
  }
}
var note = (p, x, y, a) => {
  dot2(p, x, y, 2.4, "#ffe9a0", a);
  seg(p, x + 2.4, y, x + 2.4, y - 10, 0.9, INK2, a);
  seg(p, x + 2.4, y - 10, x + 6, y - 7, 0.9, INK2, a);
};
function rug(px2, pl, sx, k, crease, ph) {
  const R = KITCHEN.rug, d = px2.data, [x0] = at2([R.x + sx - R.rx - 2, 0, 0]), [x1] = at2([R.x + sx + R.rx + 2, 0, 0]), [, y0] = at2([0, R.y - R.ry - 1, 0]), [, y1] = at2([0, R.y + R.ry + 1, 0]), A = T.teal, B = T.cream, C = T.red, G = T.brass;
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, x1); x++) {
    let put2 = function(M3, q) {
      let c = M3[Math.max(0, Math.min(M3.length - 1, Math.round(q)))];
      if (k > 0) {
        const n = dusk(c, [pl.pos[i * 3], pl.pos[i * 3 + 1], 0], 0, 0, x, y);
        c = [c[0] + (n[0] - c[0]) * k, c[1] + (n[1] - c[1]) * k, c[2] + (n[2] - c[2]) * k];
      }
      if (pl.shut[i]) c = [c[0] * 0.6, c[1] * 0.5, c[2] * 0.7];
      const o = i * 4;
      d[o] = c[0];
      d[o + 1] = c[1];
      d[o + 2] = c[2];
    };
    var put = put2;
    const i = y * W + x;
    if (pl.obj[i]) continue;
    const X = pl.pos[i * 3] / S - R.x - sx, Y = pl.pos[i * 3 + 1] / S - R.y, u = X / R.rx, v = Y / R.ry, e = Math.hypot(u, v), a = Math.atan2(v, u);
    if (e > 1) {
      if (Math.abs(u) > 0.86 && Math.abs(v) < 0.5 && e < 1.13 && Math.abs((Y * 1.1 + 40) % 1 - 0.5) < 0.24) put2(B, 2);
      continue;
    }
    const w = crease ? Math.sin(X * 1.1 + ph) * crease : 0, l = 2 + Math.round(w * 1.6 + (bay(x, y) - 0.5) * 0.7 + (e > 0.965 && v > 0 ? -1.4 : 0));
    const pet = 0.3 + 0.1 * Math.cos(a * 8), big = 0.66 + 0.045 * Math.cos(a * 16);
    if (e > 0.93) put2(G, l);
    else if (e > 0.82) put2(C, l);
    else if (e > 0.79) put2(B, l);
    else if (Math.abs(e - big) < 0.022) put2(G, l);
    else if (e > 0.79 - 0.2 && Math.abs((a / TAU3 * 16 + 16) % 1 - 0.5) < 0.12 && e < 0.72) put2(B, l);
    else if (e < 0.1) put2(G, l);
    else if (e < pet) put2(C, l);
    else if (e < pet + 0.035) put2(B, l);
    else put2(A, l - (Math.floor(X * 1.6) + Math.floor(Y * 1.6) & 1 ? 0 : 0.6));
  }
}
function wave(p, c, age) {
  const r = 4 + age * 2.3, a = 1 - age / 14;
  for (let i = 0; i < 90; i++) {
    const g = i / 90 * TAU3, b = [c[0] + Math.cos(g) * r, c[1] + Math.sin(g) * r, 0], q = at2(b);
    if (b[1] < KITCHEN.wall + 1) continue;
    p.col("#2a0f2e", a);
    p.dot(q[0] - 1, q[1] + 1, 3, 2);
    p.col("#ffc890", a);
    p.dot(q[0] - 1, q[1] - 1, 3, 1.4);
  }
}
function draw2(px2, L2, n, k, pl) {
  const { clip: c, f, A: P0, j } = n, U2 = new Pen(px2), O = new Pen(px2);
  U2.mute = L2 !== "under";
  O.mute = L2 !== "top";
  const v = (s2) => P0[s2] ?? 0;
  const behind = (y) => {
    U2.mask = (i) => !pl.obj[i] || pl.pos[i * 3 + 1] / S < y + 1.5;
  };
  if (L2 === "under") behind(j.body && c !== "hatch" ? v("mRun") > 0.5 ? Math.max(j.body[1], j.mBody?.[1] ?? -99) : j.body[1] : 99);
  if (L2 === "floor") {
    const rx = v("rugX"), moving = c === "trick" && (f > 188 && f < 200 || f > 247 && f < 260);
    rug(px2, pl, rx, k, moving ? 0.9 : 0, f);
    if (c === "trick_b") {
      const b = beats.trick_b, a = f < b.splash ? 0 : f < 250 ? Math.min(1, (f - b.splash) / 4) : 1 - prog(f, 250, 274);
      if (a > 0.02) puddle(px2, pl, [KITCHEN.barrel.x + 6, KITCHEN.barrel.y + 4.4], a, f);
    }
    return;
  }
  const pt = (s2) => j[s2] ? at2(j[s2]) : null, at3 = (t, s2) => at2(n.at(t, s2)), gr = (s2) => j[s2] ? at2([j[s2][0], j[s2][1], 0]) : null, grAt = (t, s2) => {
    const q = n.at(t, s2);
    return at2([q[0], q[1], 0]);
  };
  const head2 = pt("head"), nose = pt("nose"), body = pt("body"), mouth = pt("mouth"), mHead = pt("mHead"), mBody = pt("mBody"), helmet2 = pt("helmet"), bg = gr("body"), mg = gr("mBody"), shield = pt("shield");
  const whoosh = (s2, m, col = "#fff6dc") => {
    for (let i = 1; i <= m; i++) {
      const a = at3(Math.max(0, f - i + 1), s2), b = at3(Math.max(0, f - i), s2);
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 2) seg(U2, a[0], a[1], b[0], b[1], 2.4 - i * 0.45, col, 0.9 - i * 0.2);
    }
  };
  const steam0 = at2([STEAM[0], STEAM[1], TOP + 7]);
  if (L2 === "under") {
    const t = n.T % 4, wok = at2([-44, -42.6, 19.5]);
    for (let i = 0; i < 4; i++) {
      const u = (t / 4 + i / 4) % 1;
      ell(U2, wok[0] + Math.sin(u * 5 + i * 2) * 5 + (i % 2 ? 5 : -5), wok[1] - u * 34, 2 + u * 4, 1.6 + u * 3, i % 2 ? "#e8dcf0" : "#ffffff", 0.5 * Math.sin(u * Math.PI));
    }
  }
  if (c === "look") {
    const [a, b] = beats.look.sniff;
    if (f >= a && f <= b + 6 && nose) for (let q = 0; q < 3; q++) for (let i = 0; i < 26; i++) {
      const u = (i / 26 + f * 0.03 + q * 0.33) % 1, al = Math.min(prog(f, a, a + 4), 1 - prog(f, b, b + 6));
      O.col(q % 2 ? "#ffe0a8" : "#fff6e0", al * (0.35 + 0.65 * Math.sin(u * Math.PI)));
      O.dot(steam0[0] + (nose[0] - steam0[0]) * u + Math.sin(u * 9 + q) * 6, steam0[1] + (nose[1] - steam0[1]) * u - Math.sin(u * Math.PI) * 18, 2.4, 1.6);
    }
  }
  if (c === "fidget_a" && head2) sweat(O, head2[0], head2[1] - 26, f - beats.fidget_a.sweat, 3);
  if (c === "fidget_b") {
    const s2 = beats.fidget_b.sneeze, a = f - s2;
    if (nose && a >= 0 && a < 12) {
      puff(O, nose[0] + 12 + a * 2.6, nose[1] + 4 + a * 0.6, 14, a, 12, 1.3, STEAMC);
      for (let i = 0; i < 8; i++) tear(O, nose[0] + 8 + a * (4 + hash(i, 4) * 4), nose[1] + (hash(i, 5) - 0.5) * 26 + a * 1.4, 1.2, 1 - a / 12);
    }
    if (mBody && a > 0 && a < 9) rush(O, mBody[0], mBody[1], -1, -1.2, 18, 4, 14, 9);
  }
  if (c === "happy") {
    const b = beats.happy, l = pt("footL"), r = pt("footR");
    if (l && r) boom(O, (l[0] + r[0]) / 2, (l[1] + r[1]) / 2, 8, f - b.click, 0.4);
    if (bg) for (const s2 of [-1, 1]) puff(U2, bg[0] + s2 * 30, bg[1] + 3, 10, f - b.land, 10, s2 + 1.4);
  }
  if (c === "sleep" || c === "sleep_in" || c === "sleep_out") {
    let r = c === "sleep" ? 5 + 4.5 * (0.5 + 0.5 * Math.sin(f / 72 * TAU3)) : c === "sleep_in" ? 5 * prog(f, 24, 36) : f < 4 ? 5 + f : 0;
    if (nose && r > 0.6) {
      r *= Q;
      const x = nose[0] + 2 + r * 0.6, y = nose[1] - 2 - r * 0.7;
      ell(O, x, y, r, r, "#a8dcff", 0.4);
      ringP(O, x, y, r, "#ffffff", 1);
      ell(O, x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.16, "#ffffff");
    }
    if (nose && c === "sleep_out") {
      const a = f - 4;
      if (a >= 0 && a < 6) for (let i = 0; i < 9; i++) {
        const g = i / 9 * TAU3;
        dot2(O, nose[0] + 7 + Math.cos(g) * (8 + a * 2.4), nose[1] - 9 + Math.sin(g) * (8 + a * 2.4), 0.8, "#ffffff", 1 - a / 6, "#7fd0f8");
      }
    }
    if (c === "sleep" && head2) for (let i = 0; i < 2; i++) {
      const u = (f / 72 + i / 2) % 1;
      zed(O, head2[0] + 26 + u * 22 + Math.sin(u * 6) * 4, head2[1] - 22 - u * 40, 3.5 + u * 5, Math.sin(u * Math.PI));
    }
  }
  if (c === "hatch") {
    const b = beats.hatch, g = at2([v("X"), v("Y"), 15]), m = at2([9, 6, 6]);
    const bits = (x, y, a, N3, sp, cols, s0) => {
      for (let i = 0; i < N3; i++) {
        const w = -Math.PI / 2 + (hash(i, s0) - 0.5) * 2.9, q = sp * (0.6 + hash(i, s0 + 1) * 0.7), X = x + Math.cos(w) * q * a, Y = y + Math.sin(w) * q * a + 0.5 * a * a, z = 2.4 + i % 3 * 1.1, t = a * 0.5 + i, tri2 = (e) => [0, 2.1, 4.2].flatMap((o) => [X + Math.cos(t + o) * (z + e), Y + Math.sin(t + o) * (z + e)]);
        O.col(INK2);
        fillPoly(O, tri2(1.6));
        O.col(cols[i % cols.length]);
        fillPoly(O, tri2(0));
      }
    };
    if (f >= b.burst && f < b.burst + 14) {
      bits(g[0], g[1], f - b.burst, 16, 9, ["#fbf6ee", "#dcd2e8", "#271c4a"], 2);
      boom(O, g[0], g[1] - 6, 17, f - b.burst, 0.2);
    }
    if (f >= b.mBurst && f < b.mBurst + 12) {
      bits(m[0], m[1], f - b.mBurst, 10, 6, ["#ffd058", "#fff6c4", "#d42c34"], 6);
      boom(O, m[0], m[1], 10, f - b.mBurst, 1.1);
    }
  }
  if (c === "peek") {
    const b = beats.peek, h = at2([0, 0, 0]);
    puff(U2, h[0] - 5, h[1] - 5, 20, f - b.dash[0], 12, 0.4);
    puff(U2, h[0] + 13, h[1] - 2, 12, f - b.dash[0] - 1, 9, 1.7);
    if (body && f >= b.dash[0] && f <= b.dash[1]) rush(O, body[0], body[1], -1, -0.12, 38, 6, 44, f);
    if (body && f >= b.back[0] + 3 && f <= b.back[1]) rush(O, body[0], body[1], 1, 0.2, 38, 6, 44, f + 7);
    puff(U2, h[0] + 18, h[1], 18, f - b.skid, 12, 2.2);
    puff(U2, h[0] - 10, h[1], 13, f - b.skid, 10, 0.9);
    if (head2) {
      boom(O, 8, head2[1] - 20, 15, f - b.bonk, 0.7);
      boom(O, head2[0] + 6, head2[1] - 40, 12, f - b.drop, 1.9);
    }
  }
  if (c === "trick") {
    const b = beats.trick;
    if (f >= b.lid[0] && f < b.lid[2]) for (let i = 0; i < 4; i++) {
      const u = ((f - b.lid[0]) * 0.05 + i / 4) % 1;
      puff(U2, steam0[0] - 7 + i * 5 + Math.sin(u * 6 + i) * 3, steam0[1] + 4 - u * 34, 4 + u * 3, u * 10, 10, i, STEAMC);
    }
    if (f >= b.snatch - 2 && f < b.snatch + 4 && j.mHandR) {
      const q = pt("mHandR");
      rush(O, q[0], q[1], -1, -0.4, 14, 3, 10, 3);
    }
    if (v("wheel") > 0.5 && bg && body) {
      const q = grAt(Math.max(0, f - 2), "body");
      for (let i = 0; i < 3; i++) {
        const age = (f + i * 3) % 9, t = grAt(Math.max(0, f - age - 1), "body");
        puff(U2, t[0], t[1] + 2, 11, age, 9, i * 1.7 + f * 0.1);
      }
      if (Math.hypot(bg[0] - q[0], bg[1] - q[1]) > 1) rush(U2, body[0], body[1], bg[0] - q[0], bg[1] - q[1], 30, 6, 64, f >> 1);
    }
    if (v("mRun") > 0.5 && mBody && mg) {
      const q = grAt(Math.max(0, f - 2), "mBody");
      if (Math.hypot(mg[0] - q[0], mg[1] - q[1]) > 1) rush(U2, mBody[0], mBody[1], mg[0] - q[0], mg[1] - q[1], 16, 3, 20, (f >> 1) + 5);
    }
    if (f >= 176 && f < 192 && mHead) for (let i = 0; i < 3; i++) {
      const u = (f * 0.5 + i) % 3;
      seg(O, mHead[0] + 18 + u * 4, mHead[1] - 6 - i * 6, mHead[0] + 23 + u * 4, mHead[1] - 9 - i * 6, 0.9, INK2, 1 - u / 3);
    }
    if (f >= b.yank && f < b.yank + 8) {
      const g = at2([1.5, 3, 0]), e = at2([KITCHEN.rug.x + v("rugX") + KITCHEN.rug.rx, KITCHEN.rug.y, 0]);
      puff(U2, g[0], g[1], 15, f - b.yank, 8, 0.8);
      rush(U2, e[0] + 26, e[1], -1, 0, 26, 4, 24, 2);
    }
    if (body) boom(O, body[0], body[1] + 10, 24, f - b.land, 0.3);
    if (bg) for (const s2 of [-1, 1]) puff(U2, bg[0] + s2 * 44, bg[1], 13, f - b.land, 12, s2 + 1.2);
    if (f >= b.land && f < b.land + 14) wave(U2, [1.5, 3, 0], f - b.land);
    if (f >= b.munch[0] && f < b.munch[1] && mouth && f % 6 < 3) for (const [x, y] of [[8, -4], [-6, -7], [2, 5]]) dot2(O, mouth[0] + x + f % 3, mouth[1] + y, 1.2, "#fff6e8");
  }
  if (c === "trick_b") bambooFx();
  if (c === "trick_c") honeyFx();
  if (c === "phase") phaseFx();
  if (c === "trick-f2") duelFx();
  if (c === "trick_b-f2") ramFx();
  if (c === "trick_c-f2") panFx();
  if (c === "show" || c === "calm") showFx();
  if (c === "happy-f2") {
    const b = beats["happy-f2"];
    if (shield) for (const q of b.clangs) clang(O, shield[0], shield[1], f - q, 12, q);
    if (f < b.spin[0]) whoosh("spoonTip", 3);
    if (body && f >= b.spin[0] && f < b.spin[1]) spin(body, 40, 0.8, 3);
    const s2 = pt("mStickTip");
    if (s2) {
      for (const q of b.clangs) if (f >= q && f < q + 3) starInk(O, s2[0], s2[1], 4, f, "#ffe9a0");
    }
  }
  if (c === "stow") {
    for (const q of [18, 23, 28, 33, 38, 43]) {
      const a = f - q;
      if (a >= 0 && a < 3 && bg) starInk(O, bg[0] + (q % 2 ? 9 : -9), bg[1] - 5, 4 - a, f, "#ffe9a0");
    }
    if (f > 88 && f < 104) {
      const q = at2([KITCHEN.ladder.x, -42, 52]);
      for (let i = 0; i < 7; i++) dot2(O, q[0] - 18 + hash(i, 3) * 36, q[1] + (f - 88 + i * 3) % 14 * 7, 1.1, "#f4d8b4", 1 - (f - 88 + i * 3) % 14 / 14, "#8a5a78");
    }
    if (mBody && v("mRun") > 0.5 && f < 54) rush(U2, mBody[0], mBody[1], 1, 0, 16, 3, 18, f >> 1);
  }
  if (v("dizzy") > 0.5 && head2 && c !== "trick-f2") halo(U2, O, [head2[0], head2[1] - 46], 32, f / 24 * TAU3 * 1.2, 1);
  if (v("mDizzy") > 0.5 && mHead) halo(U2, O, [mHead[0], mHead[1] - 17], 14, -(f / 24) * TAU3 * 1.5, 0.62);
  if (v("pop") > 0.5 && head2 && v("hidden") < 0.5 && v("air") < 0.5) sweat(O, head2[0], head2[1] - 30, f % 10, 11);
  if (c === "show" && f < beats.show.iris[1] && L2 === "top") {
    const r = sm3(prog(f, 0, beats.show.iris[1])) * 320, d = px2.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - W / 2, y - H / 2) > r) {
      const o = (y * W + x) * 4;
      d[o] = 12;
      d[o + 1] = 6;
      d[o + 2] = 20;
    }
  }
  function spin(o, r, w, N3) {
    for (let i = 0; i < N3; i++) {
      const g = f * w + i / N3 * TAU3, x = o[0] + Math.cos(g) * r, y = o[1] - 6 + Math.sin(g) * r * 0.34;
      seg(Math.sin(g) > 0 ? O : U2, x, y, x - Math.sin(g) * 12, y + Math.cos(g) * 4, 1.1, "#fff6dc", 0.9);
    }
  }
  function bambooFx() {
    const b = beats.trick_b, top = at2(RIM), foot3 = pt("footR");
    if (nose) boom(O, nose[0], nose[1] - 6, 18, f - b.smack, 0.9);
    if (f >= b.spin[0] && f < b.spin[1] && body) spin(body, 40, 0.9, 4);
    if (f >= b.tickle[0] + 6 && f < b.tickle[1] && foot3) for (let i = 0; i < 3; i++) {
      const q = (f + i * 2) % 6;
      seg(O, foot3[0] - 10 + i * 10, foot3[1] - 13 - q, foot3[0] - 7 + i * 10, foot3[1] - 18 - q, 0.9, INK2, 1 - q / 6);
    }
    if (f >= b.launch && f < b.launch + 10 && body) rush(O, body[0], body[1] + 40, 0, -1, 54, 7, 50, f);
    if (f >= b.leaves[0] && f < b.leaves[1] + 26) for (let i = 0; i < 14; i++) {
      const a2 = f - b.leaves[0] - hash(i, 4) * 26;
      if (a2 < 0) continue;
      const x = 90 + hash(i, 5) * 330 + Math.sin(a2 * 0.25 + i) * 13, y = -6 + a2 * (3.4 + hash(i, 6)), t = Math.sin(a2 * 0.3 + i), dx = Math.cos(t) * 7, dy = Math.sin(t) * 7;
      if (y > 340) continue;
      O.col(INK2);
      fillPoly(O, [x - dx - 1, y - dy, x + dy * 0.45, y - dx * 0.45 - 1, x + dx + 1, y + dy, x - dy * 0.45, y + dx * 0.45 + 1]);
      O.col(i % 2 ? "#78cc48" : "#36963a");
      fillPoly(O, [x - dx, y - dy, x + dy * 0.32, y - dx * 0.32, x + dx, y + dy, x - dy * 0.32, y + dx * 0.32]);
      O.col("#ccf680");
      O.line(x - dx * 0.7, y - dy * 0.7, x + dx * 0.7, y + dy * 0.7);
    }
    const a = f - b.splash;
    if (a >= 0 && a < 14) {
      const up1 = Math.sin(prog(a, -1, 9) * Math.PI), tongue = (p, i, n2, e, c2) => {
        const g = i / n2 * TAU3 + 0.2, cx = Math.cos(g), sy = Math.sin(g), hh = up1 * (44 + hash(i, 6) * 46) * (sy > 0 ? 0.6 : 1), bx = top[0] + cx * 23, by = top[1] + sy * 9 + 2, tx = bx + cx * (14 + a * 2.2), ty = by - hh + Math.max(0, a - 5) ** 2 * 0.5, L3 = [], R = [];
        for (let k2 = 0; k2 <= 7; k2++) {
          const u = k2 / 7, x = bx + (tx - bx) * u * u, y = by + (ty - by) * (1 - (1 - u) ** 1.7), w = (7.5 * (1 - u) ** 0.8 + 1.4) * e + (e > 1 ? 1 : 0);
          L3.push(x - w, y);
          R.unshift(x + w, y);
        }
        const q = [...L3];
        for (let k2 = 0; k2 < R.length; k2 += 2) q.push(R[k2], R[k2 + 1]);
        p.col(c2);
        fillPoly(p, q);
        ell(p, tx, ty - 2, 2.6 * e, 3.2 * e, c2);
      };
      if (a < 9) for (const back of [true, false]) {
        const p = back ? U2 : O;
        for (const [e, c2] of [[1.3, "#1c3c78"], [1, "#38a0e0"], [0.45, "#a8e8ff"]]) for (let i = 0; i < 13; i++) if (Math.sin(i / 13 * TAU3 + 0.2) < 0 === back) tongue(p, i, 13, e, c2);
      }
      drops(O, top[0], top[1] - 12, a, 14, 34, 10, 7);
    }
    if (f >= b.kick[0] && f < b.kick[1]) for (let i = 0; i < 4; i++) {
      const q = (f + i * 3) % 12;
      ringP(O, top[0] - 14 + i * 9, top[1] - q * 2, 2 + q * 0.25, "#dff4ff", 1 - q / 12);
    }
    if (f >= b.spit[0] && f < b.spit[1] && mouth) {
      const u = prog(f, b.spit[0], b.spit[1]), to = mHead ?? [mouth[0] + 60, mouth[1] + 24];
      const arcs = (w, col) => {
        for (let i = 0; i < 120; i++) {
          const s2 = i / 120;
          if (s2 > u * 1.6) break;
          ell(O, mouth[0] + (to[0] - mouth[0]) * s2, mouth[1] + (to[1] - mouth[1]) * s2 - Math.sin(s2 * Math.PI) * 28, w, w, col);
        }
      };
      arcs(4, "#1c3c78");
      arcs(2.8, "#7fd0f8");
      arcs(1, "#ffffff");
      if (u > 0.5) drops(O, to[0], to[1], (f - b.spit[0]) % 4, 4, 9, 4, 9, 0.6);
    }
    if (body) drops(O, body[0], body[1] - 14, f - b.shake[0], 9, 26, 7, 3, 0.2);
    if (mBody) drops(O, mBody[0], mBody[1] - 6, f - b.dry[0], 7, 14, 5, 5, 0.2);
  }
  function honeyFx() {
    const b = beats.trick_c, bench = at2([KITCHEN.jar.x, KITCHEN.jar.y, 18]), jar2 = pt("jar"), jt = jar2 && [jar2[0], jar2[1] - 38];
    if (f >= b.sniff[0] && f < b.sniff[1] && nose) for (let i = 0; i < 4; i++) for (let q = 0; q < 6; q++) {
      const u = (f * 0.05 + i / 4 + q * 0.012) % 1;
      ell(O, bench[0] + (nose[0] - bench[0]) * u + Math.sin(u * 11 + i) * 7, bench[1] + (nose[1] - bench[1]) * u - Math.sin(u * Math.PI) * 10, 1.8, 1.2, q % 2 ? "#ffd248" : "#fff0b0", Math.sin(u * Math.PI));
    }
    if (jar2) for (const s2 of [27, 33, 39]) sweat(O, jar2[0], jar2[1] - 26, f - s2, s2);
    if (jar2 && f >= b.door && f < b.door + 10) {
      const a2 = f - b.door;
      for (let q = 0; q < 3; q++) ringP(O, jar2[0], jar2[1], 46 + a2 * 4 + q * 8, "#ffe9a0", 0.8 - a2 * 0.07 - q * 0.15);
      boom(O, jar2[0] - 8, jar2[1] - 38, 16, a2, 2);
    }
    if (body) boom(O, body[0] - 32, body[1] + 6, 13, f - b.table, 3);
    for (const h of b.lids) if (jt) clang(O, jt[0], jt[1] - 4, f - h, 14, h);
    boom(O, steam0[0], steam0[1], 9, f - b.lidHome, 5);
    if (jt && f >= b.lids[1] + 2 && f < 112) halo(U2, O, [jt[0], jt[1] - 2], 36, f * 0.35, 1);
    if (mHead && f >= b.laugh[0] && f < b.laugh[1]) for (const s2 of [-1, 1]) {
      const q = f % 5;
      tear(O, mHead[0] + s2 * (12 + q * 4), mHead[1] - 4 - q * 3 + q * q, 1.5, 1 - q / 6);
    }
    const mf = gr("mFootL");
    if (mf && f >= b.tug[0] && f < b.tug[1]) puff(U2, mf[0] + 9, mf[1], 6, f % 6, 6, f - f % 6);
    if (jar2 && f >= b.tug[0] + 4 && f < b.tug[1]) for (const s2 of [10, 22, 34]) sweat(O, jar2[0], jar2[1] - 30, f - b.tug[0] - s2, s2);
    if (f >= b.pop && f < b.pop + 7) {
      const q = at3(b.pop - 1, "jar");
      boom(O, q[0], q[1], 30, f - b.pop, 7);
      for (let q2 = 0; q2 < 2; q2++) ringP(O, q[0], q[1], 40 + (f - b.pop) * 9 + q2 * 10, "#ffe9a0", 0.9 - (f - b.pop) * 0.12);
    }
    boom(O, bench[0], bench[1], 9, f - b.jarFly[1], 8);
    if (mBody && f >= b.pop && f < b.flour) rush(O, mBody[0], mBody[1], 1, 0.4, 28, 5, 22, f);
    const sk = at2([KITCHEN.sack.x, KITCHEN.sack.y, 8]), a = f - b.flour;
    if (a >= 0 && a < 60) {
      const g = Math.min(1, a / 6), fd = a < 24 ? 1 : 1 - (a - 24) / 36, q = Array.from({ length: 14 }, (_, i) => {
        const w = i / 11 * TAU3 + 0.3, r = (i > 10 ? 9 : 26 + hash(i, 11) * 22) * g;
        return [sk[0] + Math.cos(w) * r * 1.35, sk[1] - 18 - Math.sin(w) * r * 0.85 + a * 0.2, (15 + hash(i, 12) * 10) * g];
      });
      if (fd > 0.6) for (const [x, y, r] of q) ell(O, x, y, r + 1.3, r * 0.86 + 1.3, "#8078ac", fd);
      for (const [x, y, r] of q) ell(O, x, y, r, r * 0.86, "#d4cce8", fd);
      for (const [x, y, r] of q) ell(O, x - r * 0.12, y - r * 0.2, r * 0.82, r * 0.66, "#ffffff", fd);
    }
    if (a >= 10 && a < 90) for (let i = 0; i < 26; i++) {
      const y = sk[1] - 90 + ((a - 10) * (0.9 + hash(i, 15) * 0.7) + hash(i, 16) * 110) % 120;
      O.col("#ffffff", 0.9 * (1 - (a - 10) / 80));
      O.dot(sk[0] - 84 + hash(i, 14) * 140 + Math.sin(a * 0.1 + i) * 5, y, 1 + i % 2, 1 + i % 2);
    }
    const mm = pt("mMouth");
    if (mm) puff(O, mm[0] + 11, mm[1], 12, f - b.sneeze, 12, 17, STEAMC);
    if (mBody) for (let i = 0; i < 6; i++) puff(O, mBody[0] + Math.cos(i * 1.1) * 16, mBody[1] - 6 + Math.sin(i * 1.1) * 10, 8, f - b.shake, 10, 20 + i, STEAMC);
  }
  function phaseFx() {
    const b = beats.phase;
    if (head2 && f >= b.steam[0] && f < b.steam[1]) for (const s2 of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a2 = (f - b.steam[0] + i * 3) % 9;
      puff(O, head2[0] + s2 * (36 + a2 * 3), head2[1] - 30 - a2 * 3, 6 + a2 * 0.6, a2, 9, i + (s2 > 0 ? 5 : 0), STEAMC);
    }
    if (body && f >= b.dash[0] + 1 && f < b.dash[1]) {
      const q = at3(Math.max(0, f - 3), "body"), g = grAt(Math.max(0, f - 2), "body");
      rush(U2, body[0], body[1], body[0] - q[0], body[1] - q[1], 40, 6, 44, f);
      puff(U2, g[0], g[1], 9, f % 4, 4, f);
    }
    const cc = at2([CUP_AT[0] - 2, CUP_AT[1] + 3, 16]), a = f - b.cloud[0], life = b.cloud[1] - b.cloud[0];
    if (a >= 0 && a < life + 6) {
      const g = Math.min(1, a / 4), fd = a < life ? 1 : 1 - (a - life) / 6, q = Array.from({ length: 13 }, (_, i) => {
        const w = i / 13 * TAU3 + a * 0.22 * (i % 2 ? 1 : -1), r = (30 + 11 * Math.sin(a * 0.7 + i)) * g;
        return [cc[0] + Math.cos(w) * r * 1.3, cc[1] + Math.sin(w) * r * 0.95, (22 + i % 3 * 3) * g];
      });
      if (a < life && a % 6 < 3) {
        const m = a / 6 | 0, w = hash(m, 41) * TAU3, x = cc[0] + Math.cos(w) * 58, y = cc[1] + Math.sin(w) * 40;
        if (m % 2) {
          ell(O, x, y, 9, 7, INK2);
          ell(O, x, y, 7.6, 5.8, "#3f3270");
          ell(O, x + Math.cos(w) * 2, y + Math.sin(w) * 2, 3.4, 2.6, "#f896a4");
        } else {
          seg(O, cc[0], cc[1], x, y, 3, INK2);
          seg(O, cc[0], cc[1], x, y, 1.6, "#98a6c8");
          ell(O, x, y, 8, 6, INK2);
          ell(O, x, y, 6.6, 4.8, "#98a6c8");
        }
      }
      for (const [x, y, r] of q) ell(O, x, y, r + 1.6, r * 0.88 + 1.6, INK2, fd);
      for (const [x, y, r] of q) ell(O, x, y, r, r * 0.88, "#b4a4d4", fd);
      for (const [x, y, r] of q) ell(O, x - r * 0.1, y - r * 0.14, r * 0.86, r * 0.72, "#f0eaf8", fd);
      q.forEach(([x, y, r], i) => {
        ell(O, x - r * 0.24, y - r * 0.34, r * 0.5, r * 0.34, "#ffffff", fd);
        if (i % 3 === 0) ringArc(O, x, y, r * 0.55, a * 0.6 + i, "#8c78bc", fd);
      });
      if (a < life) for (let i = 0; i < 3; i++) starInk(O, cc[0] + Math.cos(a * 0.9 + i * 2.1) * 66, cc[1] - 16 + Math.sin(a * 1.1 + i) * 34, 6.5, a * 0.3, ["#ffd23a", "#ff7a5a", "#7fd0f8"][i]);
      if (a < life && a % 5 < 2) ringP(O, cc[0], cc[1], 76 + a % 5 * 8, "#ffe9a0", 0.7);
    }
    if (helmet2 && f >= b.helmet && f < b.helmet + 8) {
      const q = f - b.helmet;
      for (let i = 0; i < 3; i++) ringP(O, helmet2[0], helmet2[1] + 14, 40 + q * 4 + i * 8, "#ffe9a0", 0.8 - q * 0.08 - i * 0.15);
      boom(O, helmet2[0], helmet2[1] - 10, 19, q, 9);
    }
    b.clanks.forEach((q, i) => {
      const t = pt(i % 2 ? "footR" : "footL");
      if (f >= q && f < q + 3 && t) starInk(O, t[0] + 9, t[1] - 5, 4.4 - (f - q), f, "#ffe9a0");
    });
    if (helmet2 && f >= b.visor && f < b.visor + 5) starInk(O, helmet2[0] + 28, helmet2[1] + 18, 7 - (f - b.visor), f, "#ffe9a0");
  }
  function duelFx() {
    const b = beats["trick-f2"], sp = pt("spoonTip"), ms = pt("mStickTip"), ft = gr("footR");
    if (f < 70) whoosh("spoonTip", 3);
    if (f >= 66 && f < 112) whoosh("mStickTip", 2, "#e0ff8c");
    for (const q of b.clacks) if (sp && ms) {
      const s2 = at3(q, "spoonTip"), m = at3(q, "mStickTip");
      boom(O, (s2[0] + m[0]) / 2, (s2[1] + m[1]) / 2, 9, f - q, q);
    }
    if (sp && f >= b.thrust && f < b.thrust + 4) rush(O, sp[0], sp[1], 1, 0.2, 24, 3, 14, f);
    if (ft) puff(U2, ft[0] + 6, ft[1], 9, f - b.stumble, 8, 3);
    for (const q of b.parries) if (shield) boom(O, shield[0] + 5, shield[1], 9, f - q, q);
    if (mg && f >= b.duck[0] && f < b.duck[1]) puff(U2, mg[0], mg[1], 6, f % 4, 4, f);
    if (helmet2) {
      if (f >= b.stars[0] + 2 && f < b.stars[1]) halo(U2, O, [helmet2[0], helmet2[1] - 8], 36, f * 0.35, 1);
      clang(O, helmet2[0], helmet2[1] - 6, f - b.bong, 20, 4);
      clang(O, helmet2[0] + 12, helmet2[1] - 4, f - b.bong2, 14, 6);
    }
    if (bg && f >= b.table && f < b.table + 8) {
      const a = f - b.table;
      for (let i = 0; i < 2; i++) ringP(U2, bg[0], bg[1], 20 + a * 9 + i * 9, "#ffc890", 0.7 - a * 0.08, 0.5);
      for (const s2 of [-1, 1]) puff(U2, bg[0] + s2 * 26, bg[1] + 4, 10, a, 8, 11 + s2);
    }
    const h = at3(b.bonk - 0.5, "mHead");
    boom(O, h[0], h[1] - 18, 13, f - b.bonk, 8);
    boom(O, steam0[0], steam0[1], 9, f - b.lidHome, 5);
    if (mHead && f >= b.mStars[0] + 2 && f < b.mStars[1] && v("mDizzy") < 0.5) halo(U2, O, [mHead[0], mHead[1] - 15], 15, f * 0.4, 0.62);
  }
  function ramFx() {
    const b = beats["trick_b-f2"], fr2 = gr("footR");
    for (const q of [22, 26, 30, 34]) if (fr2) puff(U2, fr2[0] - 9, fr2[1] + 1, 8, f - q, 8, q);
    for (const q of [28, 36]) if (nose) for (const s2 of [-1, 1]) puff(O, nose[0] + s2 * 14, nose[1] + 8, 6, f - q, 7, q + s2, STEAMC);
    if (f >= b.charge[0] + 3 && f < b.charge[1]) {
      const u = prog(f, b.charge[0], b.charge[1]);
      if (bg) puff(U2, bg[0] + (f % 2 ? 14 : -14), bg[1] - 2, 8 + u * 9, f % 5, 5, f);
      if (body) rush(U2, body[0], body[1] - 20, 0, 1, 26 + u * 40, 8, 80 + u * 50, f, 0.95);
    }
    if (f >= b.ole - 3 && f < b.ole + 4) whoosh("mBody", 3, "#ffe9a0");
    const h0 = at3(b.splat + 2, "gHelmet");
    if (f >= b.splat && f < b.splat + 14) {
      const a = f - b.splat;
      for (let i = 0; i < 3; i++) ringP(O, h0[0], h0[1] + 80, 130 + a * 11 + i * 11, "#f4fbff", 0.8 - a * 0.05 - i * 0.12);
    }
    clang(O, h0[0] - 104, h0[1] + 6, f - b.splat, 24, 2);
    clang(O, h0[0] + 108, h0[1] + 10, f - b.splat - 1, 21, 5);
    if (f >= b.splat + 2 && f < b.splat + 16) {
      const x = -70 + prog(f, b.splat + 2, b.splat + 16) * (W + 220);
      for (const [o, w, a] of [[0, 13, 0.4], [22, 5, 0.3]]) {
        O.col("#ffffff", a);
        fillPoly(O, [x + o, 0, x + o + w, 0, x + o + w - H * 0.5, H, x + o - H * 0.5, H]);
      }
    }
    const tp = at3(b.slide[0] + 1, "gHelmet"), now = at3(Math.min(f, b.slide[1]), "gHelmet");
    if (f >= b.slide[0] && f < 140 && now[1] - tp[1] > 5) {
      const fd = f < b.slide[1] ? 0.5 : 0.5 * (1 - prog(f, b.slide[1], 140));
      for (let i = 0; i < 9; i++) {
        const xo = (i - 4) * 19 + (hash(i, 7) - 0.5) * 10, l = (now[1] - tp[1]) * (0.55 + 0.45 * hash(i, 9)), w = 2.4 + hash(i, 11) * 4;
        seg(O, tp[0] + xo, tp[1] + 4, tp[0] + xo + (now[0] - tp[0]) * 0.8, tp[1] + 4 + l, w, "#e6f2ff", fd * (0.5 + 0.4 * hash(i, 13)));
        if (i % 2) tear(O, tp[0] + xo + (now[0] - tp[0]) * 0.8, tp[1] + 8 + l, 2, fd * 2);
      }
    }
    if (f >= b.slide[0] && f < b.slide[1]) for (let q = b.slide[0]; q < b.slide[1]; q += 9) for (const s2 of [-1, 1]) {
      const a = f - q - (s2 > 0 ? 4 : 0);
      if (a < 0 || a > 5) continue;
      for (let i = 0; i < 3; i++) {
        const x = now[0] + s2 * (122 + a * 2), y = now[1] + 22 + i * 9;
        seg(O, x, y, x + s2 * 6, y - 3, 1, INK2, 1 - a / 6);
        seg(O, x + s2 * 6, y - 3, x + s2 * 12, y, 1, INK2, 1 - a / 6);
      }
    }
    if (bg) {
      boom(U2, bg[0], bg[1] - 8, 15, f - b.drop - 2, 3);
      for (const s2 of [-1, 1]) puff(U2, bg[0] + s2 * 26, bg[1], 11, f - b.drop - 2, 9, 4 + s2);
    }
    if (helmet2 && f >= b.thud && f < b.thud + 8) {
      const a = f - b.thud;
      for (let i = 0; i < 2; i++) ringP(O, helmet2[0] - 10, helmet2[1] + 6, 34 + a * 6 + i * 8, "#ffe9a0", 0.7 - a * 0.08);
      boom(O, helmet2[0] - 34, helmet2[1] - 4, 16, a, 9);
    }
  }
  function panFx() {
    const b = beats["trick_c-f2"], pin = at2([PAN_HOOK.x + 2, -44, 20]), sl = f - b.slam - 3;
    if (sl >= 0 && sl < 8) {
      for (let i = 0; i < 2; i++) ringP(O, pin[0], pin[1], 40 + sl * 8 + i * 10, "#ffe9a0", 0.8 - sl * 0.09);
      boom(O, pin[0] + 34, pin[1] - 10, 19, sl, 3);
    }
    const sh2 = at2([DOOR_LEAF.hinge[0] - DOOR_LEAF.len, -47, 14]);
    boom(O, sh2[0] + 5, sh2[1], 10, f - b.shut[1], 6);
    if (mHead && f >= b.giggle[0] && f < b.giggle[1] && f % 4 < 2) starInk(O, mHead[0] + 16, mHead[1] - 16, 3.4, f, "#ffe9a0");
    if (helmet2 && f > b.tink && f < b.tink + 5) starInk(O, helmet2[0] - 4, helmet2[1] - 12, 7, f, "#ffe9a0");
    if (body) {
      const a = f - b.bloop;
      for (let i = 0; i < 3; i++) if (a >= 0 && a < 8) ringP(O, body[0], body[1] - 14, 40 + a * 7 + i * 8, "#fff6dc", 0.85 - a * 0.09 - i * 0.15);
      for (const s2 of [-1, 1]) puff(O, body[0] + s2 * 36, body[1] + 12, 9, a, 8, 2 + s2, STEAMC);
    }
    if (helmet2 && f >= b.catch[1] && f < 178) for (const s2 of [-1, 1]) puff(O, helmet2[0] + s2 * 40, helmet2[1] + 22 - (f - b.catch[1]) % 6 * 3, 6, (f - b.catch[1]) % 6, 6, s2 + (f - (f - b.catch[1]) % 6), STEAMC);
    if (mHead && f >= b.hum[0] && f < b.hum[1]) for (let i = 0; i < 2; i++) {
      const a = (f - b.hum[0] + i * 12) % 24;
      note(O, mHead[0] + 14 + a * 0.9 + Math.sin(a * 0.5) * 3, mHead[1] - 18 - a * 1.5, 1 - (a / 24) ** 2);
    }
    if (f >= b.swing - 3 && f <= b.floor && j.pan) whoosh("pan", 3);
    const fl = at2([PAN_FLOOR[0], PAN_FLOOR[1], 0]);
    if (f >= b.floor && f < b.floor + 8) {
      for (const s2 of [-1, 1]) puff(U2, fl[0] + s2 * 24, fl[1], 9, f - b.floor, 8, 9 + s2);
      boom(O, fl[0], fl[1] - 3, 14, f - b.floor, 7);
      wave(U2, [PAN_FLOOR[0], PAN_FLOOR[1], 0], f - b.floor);
    }
    if (helmet2) {
      const a = f - b.bong;
      if (a >= 1 && a < 14) for (let i = 0; i < 2; i++) ringP(O, helmet2[0], helmet2[1] + 24, 44 + a * 7 + i * 11, "#ffe9a0", 0.75 - a * 0.05 - i * 0.15);
      clang(O, helmet2[0], helmet2[1] - 2, a - 1, 21, 4);
    }
    boom(O, fl[0], fl[1] - 6, 11, f - b.drop - 3, 5);
    if (f >= b.flick - 2 && f < b.flick + 3) whoosh("mStickTip", 3, "#e0ff8c");
    const hk = at2([PAN_HOOK.x, KITCHEN.wall, PAN_HOOK.z]);
    if (f >= b.hook && f < b.hook + 4) starInk(O, hk[0], hk[1], 6, f, "#ffe9a0");
    if (mouth && f >= b.chatter[0] && f < b.chatter[1] && f % 2 === 0) {
      const s2 = f % 4 ? 1 : -1;
      starInk(O, mouth[0] + s2 * 16, mouth[1] + 1, 3.2, f, "#ffffff");
    }
    if (head2) puff(O, head2[0], head2[1] - 4, 14, f - 258, 7, 6, STEAMC);
  }
  function showFx() {
    const b = beats.show;
    if (f >= b.rumble[0] && f < b.tumble[1]) {
      const q = at2([KITCHEN.ladder.x, -42, 52]);
      for (let i = 0; i < 10; i++) {
        const a = (f - b.rumble[0] + i * 3) % 14;
        dot2(O, q[0] - 22 + hash(i, 3) * 44, q[1] + a * 9, 1.2, "#f4d8b4", 1 - a / 14, "#8a5a78");
      }
    }
    if (body) for (const q of b.rungs) puff(O, body[0] - 16, body[1] + 20, 9, f - q, 7, q);
    if (bg) {
      for (const q of [b.floor, b.stop]) boom(O, bg[0], bg[1] - 8, q === b.floor ? 17 : 13, f - q, q);
      if (f >= b.floor && f < b.floor + 10) for (let i = 0; i < 2; i++) ringP(U2, bg[0], bg[1], 18 + (f - b.floor) * 8 + i * 9, "#ffc890", 0.7 - (f - b.floor) * 0.07, 0.5);
      if (f >= b.roll[0] && f < b.roll[1]) {
        puff(U2, bg[0] - 16, bg[1] - 3, 8, f % 4, 4, f);
        if (body) rush(U2, body[0], body[1], 18, 26, 32, 5, 44, f);
      }
    }
    if (mBody) boom(O, mBody[0], mBody[1], 12, f - b.sweep, 6);
    const rim = at2(RIM), tt = at2([KITCHEN.table.x + 4, KITCHEN.table.y, TOP]);
    for (const [q, s2] of [[b.potA[2], 1], [b.potB[3], 2], [b.fling[1], 3]]) {
      const a = f - q;
      if (a >= 0 && a <= 12) {
        for (let i = 0; i < 2; i++) ringP(O, rim[0], rim[1], 9 + a * 2 + i * 6, "#bfe8ff", 0.9 - a * 0.07, 0.45);
        drops(O, rim[0], rim[1], a, 12, 14, 3.4, s2);
      }
    }
    boom(O, tt[0], tt[1] - 6, 10, f - b.potB[2], 5);
    const ft = at3(b.foot, "footR");
    boom(O, ft[0] - 10, ft[1] - 6, 9, f - b.foot, 3);
    if (head2) {
      clang(O, head2[0], head2[1] - 96, f - b.bong, 21, 4);
      const hl = pt("handL");
      for (const q of b.knocks) if (f >= q && f < q + 2 && hl) starInk(O, hl[0], hl[1] - 8, 4.6, f, "#ffe9a0");
      if (f >= b.bonk && f < b.bonk + 10) {
        boom(O, head2[0] + 5, head2[1] - 34, 11, f - b.bonk, 7);
        halo(U2, O, [head2[0], head2[1] - 40], 22, f * 0.4, 0.7);
      }
      if (mHead) puff(O, mHead[0] + 12, mHead[1] + 3, 5, f - b.gulp, 6, 8, STEAMC);
    }
  }
}
function ringArc(p, x, y, r, g0, c, a) {
  p.col(c, a);
  for (let i = 0; i < 18; i++) {
    const g = g0 + i * 0.13, k = r * (1 - i / 40);
    p.dot(x + Math.cos(g) * k, y + Math.sin(g) * k * 0.86, 1.6, 1.4);
  }
}
function zed(p, x, y, r, a) {
  const q = (w, c) => {
    seg(p, x - r, y - r, x + r, y - r, w, c, a);
    seg(p, x + r, y - r, x - r, y + r, w, c, a);
    seg(p, x - r, y + r, x + r, y + r, w, c, a);
  };
  q(2.3, INK2);
  q(1.1, "#fff6dc");
}
function puddle(px2, pl, [cx, cy], k, f) {
  const d = px2.data, R = T.water;
  for (let i = 0; i < W * H; i++) {
    if (pl.obj[i]) continue;
    const z = pl.pos[i * 3 + 2];
    if (Math.abs(z) > 0.1) continue;
    const x = pl.pos[i * 3] / S - cx, y = pl.pos[i * 3 + 1] / S - cy, a = Math.atan2(y, x), e = Math.hypot(x / 10.5, y / 5.4) / (1 + 0.16 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7));
    if (e > k) continue;
    const q = e > k * 0.93 ? 0 : 2 + Math.sin(x * 0.9 + f * 0.35) * 0.7 + Math.sin(y * 2 - f * 0.2) * 0.5, c = R[Math.max(0, Math.min(4, Math.round(q)))], o = i * 4;
    d[o] = c[0] * 0.8 + d[o] * 0.2;
    d[o + 1] = c[1] * 0.8 + d[o + 1] * 0.2;
    d[o + 2] = c[2] * 0.8 + d[o + 2] * 0.2;
  }
}

// works/ponchik/src/monkey.ts
var K3 = 1.3;
var at = (n, t, a0, a1) => Array.from({ length: n }, (_, i) => [t + (hash(i, n, Math.round(t * 100)) - 0.5) * 0.05, a0 + (i + 0.5) / n * (a1 - a0)]);
var beside = (j, Hd, p, off) => {
  if (off || !Hd || !j.body) return p;
  const z = p[2] + 3 * K3;
  let q = p;
  for (const [o, r, h] of [[j.body, 9.3, 11.5], [Hd.o, 10.4, 9.6]]) {
    const k = (z - o[2]) / h;
    if (Math.abs(k) >= 1) continue;
    const w = r * Math.sqrt(1 - k * k), dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy);
    if (d < w && d > 0.01) q = [o[0] + dx / d * w, o[1] + dy / d * w, q[2]];
  }
  return q;
};
function monkey(r, base, A, j, Hd, cx) {
  const a = (k) => A[k] ?? 0, on = Hd ? sm3(sat(a("mOn"))) : 0, free = F3.yaw(base + a("mYaw"), beside(j, Hd, [a("mX"), a("mY"), a("mZ") + 0.75], a("egg") > 0.5 || a("hidden") > 0.5 || a("sx") > 0.05 || a("clipZ") > 0.01)), seat = Hd ? Hd.at(-1, 0, HEAD[2] - 0.6).turn(Math.atan2(Math.sin(a("mYaw")), Math.cos(a("mYaw"))) * 0.3).pitch(-HEAD_PITCH * 0.7) : free, Q2 = blend(free, seat, on);
  const white = a("mFlour") > 0.5, wet = a("mWet") > 0.5, G = white ? T.flour : wet ? T.wetGold : T.gold, MN = white ? T.flour : wet ? T.gold : T.mane, fur = { T: G, fur: 0.55, rim: P("#fff0b0")[0] }, hi = { T: G, low: 0.45, bias: 0.12 }, lo = { T: G, low: 0.45, bias: -0.3 }, mh = { T: MN, low: 0.45, bias: 0.1 }, ml = { T: MN, low: 0.45, bias: -0.3 }, hand3 = white ? { T: T.flour } : M.hand, faceT = white ? T.flour : T.blue;
  const sit = sat(a("mSit") + on), run2 = a("mRun"), rp = a("mGait") * TAU3, hop = run2 > 0.01 ? Math.abs(Math.sin(rp)) * 0.7 * run2 : 0, full = !r.dry && !r.thin;
  const B = Q2.at(a("mLean") * 0.6 * K3, 0, (3 - sit * 0.7 + a("mJump") + hop) * K3).pitch(a("mPitch") + run2 * 0.7).roll(a("mRoll")).turn(a("mTwist"));
  r.tag = "\u043C\u0422\u0435\u043B\u043E";
  r.hull("\u043C\u0422\u0435\u043B\u043E", B.p(0, 0, -1 * K3), B.p(0, 0, 1.4 * K3), 1.9 * K3, 1.8 * K3);
  const S4 = lathe(r, B, [[-2.9, 0.9], [-2.4, 1.8], [-1.2, 2.25], [0.4, 2.15], [1.8, 1.8], [2.9, 1]].map(([z, w]) => [z * K3, w * K3]), { ...fur, alt: (q, _p) => {
    const b = q[1] / (2.2 * K3);
    return !white && b > 1 && b < 2.15 && q[0] < 5.4 * K3 ? wet ? T.gold : T.cream : null;
  } }, { n: 18, m: 10, kx: 1.08, cap0: true, cap1: true });
  locks(r, S4, [...at(8, 0.16, 0, TAU3), ...at(9, 0.36, -2.6, -0.5)], 1 * K3, 0.32 * K3, hi, lo);
  if (full && !white) {
    r.tag = "\u0436\u0438\u043B\u0435\u0442";
    const vest = { T: T.teal, alt: (q) => (q[0] * 0.9 - Math.floor(q[0] * 0.9) - 0.5) ** 2 + (q[1] * 0.9 - Math.floor(q[1] * 0.9) - 0.5) ** 2 < 0.035 ? T.brass : null }, V = [];
    for (let i = 0; i <= 5; i++) {
      const t = 0.86 - i * 0.1, op = 0.42 + i * 0.06;
      V.push(Array.from({ length: 17 }, (_, k) => S4(t, Math.PI / 2 + op + k / 16 * (TAU3 - 2 * op), 0.24 * K3 + (i === 5 ? 0.12 * K3 : 0)).p));
    }
    sheet(r, V, vest, { ...vest, bias: -0.35 }, (i, k) => [i * 0.95 * K3, k * 0.8 * K3], -1);
    for (let k = 0; k < 16; k++) r.cap(V[5][k], V[5][k + 1], 0.17 * K3, 0.17 * K3, M.brass);
    for (const k of [0, 16]) for (let i = 0; i < 5; i++) r.cap(V[i][k], V[i + 1][k], 0.17 * K3, 0.17 * K3, M.brass);
  }
  r.tag = "\u043C\u0413\u0440\u0438\u0432\u0430";
  const C = B.at(0.1 * K3, 0, 2.3 * K3);
  r.ell(C, [0, 0, 0], [2 * K3, 2.35 * K3, 1 * K3], { T: MN, fur: 0.5 });
  if (full) for (const [n, el, l, w] of [[17, -0.35, 1.9, 0.62], [15, 0.15, 1.7, 0.6]]) for (let i = 0; i < n; i++) {
    const g = (i + el) / n * TAU3, d = norm(C.v(Math.cos(g), Math.sin(g) * 1.1, -0.35)), p0 = C.p(Math.cos(g) * 1.7 * K3, Math.sin(g) * 2.05 * K3, el * K3);
    tuft(r, p0, add(add(p0, d, l * K3 * (0.85 + 0.3 * hash(i, 5))), B.u, -0.55 * K3), w * K3, norm(add(d, B.u, 0.6)), mh, ml);
  }
  r.tag = "\u043C\u0425\u0432\u043E\u0441\u0442";
  const sway = Math.sin(cx.t * TAU3 * 0.75) * 0.35, pts = [B.p(-1.4 * K3, 0.9 * K3, -2 * K3)], N3 = 12, L2 = 12.5 * K3, fw = sat(a("mTailFwd"));
  for (let i = 1; i <= N3; i++) {
    const u = i / N3, th = (-0.2 + u * (2.9 + a("mTail"))) * (1 - fw) + (1.3 + u * 2.7) * fw, side = (1 - fw) * (1 * Math.cos(th) + sway * u) + fw * 0.15;
    pts.push(add(pts[i - 1], norm(B.v(-(0.35 + 0.6 * fw) * Math.cos(th), side, Math.sin(th))), L2 / N3));
  }
  if (a("mHangTail") < 0.5) {
    for (const p of pts) if (p[2] < 0.8 && B.o[2] > 0.5) p[2] = 0.8;
  }
  for (let i = 1; i < pts.length; i++) r.hull("\u043C\u0425\u0432\u043E\u0441\u0442", pts[i - 1], pts[i], 0.6 * K3);
  limb(r, Array.from({ length: 7 }, (_, i) => spline(pts, i / 6)), Array.from({ length: 7 }, (_, i) => {
    const w = (0.78 - i * 0.03) * K3;
    return [w, w, w];
  }), B.s, fur, 10);
  if (full) for (let i = 2; i < pts.length; i++) {
    const ax = norm(sub(pts[i], pts[i - 1]));
    for (let k = 0; k < 3; k++) {
      const n = norm(add(cross(ax, [Math.cos(k * 2.1 + i), Math.sin(k * 2.1 + i), 0.4]), ax, 0.2));
      tuft(r, add(pts[i], n, 0.5 * K3), add(add(pts[i], n, 0.95 * K3), ax, 0.9 * K3), 0.3 * K3, n, hi, lo);
    }
  }
  const tp = pts[N3];
  j.mTail = tp;
  r.ball(tp, 1 * K3, { T: MN, fur: 0.5 });
  if (full) for (let i = 0; i < 14; i++) {
    const z = 1 - 2 * (i + 0.5) / 14, g = i * 2.4, n = [Math.cos(g) * Math.sqrt(1 - z * z), Math.sin(g) * Math.sqrt(1 - z * z), z];
    tuft(r, add(tp, n, 0.7 * K3), add(tp, n, 1.95 * K3), 0.42 * K3, n, mh, ml);
  }
  const H2 = B.at(0.4 * K3, 0, 4.4 * K3).turn(a("mGaze") + (1 - on) * toUs(B, 0.5, 0.7) * Math.max(0, Math.cos(a("mPitch")))).pitch(a("mNod")).roll(a("mTilt"));
  r.tag = "\u043C\u0413\u043E\u043B\u043E\u0432\u0430";
  r.hull("\u043C\u0413\u043E\u043B\u043E\u0432\u0430", H2.p(0, 0, -0.2 * K3), H2.p(0, 0, 0.3 * K3), 2.1 * K3);
  const R = [2.35 * K3, 2.6 * K3, 2.45 * K3];
  r.ell(H2, [0, 0, 0], R, fur);
  const FR = [2.05 * K3, 2.15 * K3, 2.05 * K3], O = H2.at(0.62 * K3, 0, -0.18 * K3);
  r.ell(O, [0, 0, 0], FR, { T: white ? T.flour : T.cream, alt: (q) => {
    const y = Math.abs(q[1]), e = (y / 0.84) ** 2 + ((q[2] + 0.02) / (0.72 + 0.16 * Math.min(1, y * 3))) ** 2;
    return e < 1 + 0.08 * Math.sin(Math.atan2(q[2], q[1]) * 15) ? faceT : null;
  } });
  r.ell(H2, [2.1 * K3, 0, -0.95 * K3], [0.75 * K3, 1.12 * K3, 0.78 * K3], { T: faceT, bias: 0.12 });
  r.ell(H2, [2.62 * K3, 0, -0.08 * K3], [0.42 * K3, 0.5 * K3, 0.36 * K3], { T: faceT, bias: 0.1 });
  for (const s2 of [-1, 1]) r.dot(H2.p(2.98 * K3, s2 * 0.2 * K3, -0.1 * K3), P("#0c1440")[0], 0, 0.15 * K3, 0.4);
  if (full) {
    for (let i = 0; i < 16; i++) {
      const g = -0.75 + i / 15 * (Math.PI + 1.5), n = norm(H2.v(0.25, Math.cos(g), Math.sin(g))), b = H2.p(0.55 * K3, Math.cos(g) * 2.15 * K3, Math.sin(g) * 2.1 * K3 - 0.1 * K3);
      tuft(r, b, add(b, n, (1 + 0.5 * hash(i, 9)) * K3), 0.42 * K3, norm(add(H2.f, n, 0.5)), mh, ml);
    }
    for (const [k, l] of [[-0.9, 1.5], [-0.35, 2.3], [0.2, 2.6], [0.75, 1.7]]) tuft(r, H2.p(0.3 * K3, k * 0.7 * K3, 2.15 * K3), H2.p(0.9 * K3, k * 1.5 * K3, (2.1 + l) * K3), 0.45 * K3, H2.f, mh, ml, 0.5);
    locks(r, (t, g, o = 0) => {
      const q = onHead(H2, R, g, t);
      return { p: add(q.p, q.n, o), n: q.n, d: H2.u };
    }, [...at(9, 0.1, 1.7, 4.6), ...at(7, 0.7, 1.7, 4.6)], 1.1 * K3, 0.36 * K3, hi, lo);
  }
  for (const s2 of [-1, 1]) {
    r.tag = "\u043C\u0423\u0445\u043E";
    const E = H2.at(-0.25 * K3, s2 * 2.55 * K3, 0.35 * K3).turn(s2 * 0.5);
    r.ell(E, [0, s2 * 0.2 * K3, 0], [0.42 * K3, 0.85 * K3, 1 * K3], { T: G });
    r.ell(E, [0.24 * K3, s2 * 0.25 * K3, 0], [0.26 * K3, 0.55 * K3, 0.68 * K3], { T: white ? T.flour : T.pink });
    r.tag = "\u043C\u0413\u043E\u043B\u043E\u0432\u0430";
    const E2 = frame(H2.p(2.22 * K3, s2 * 0.86 * K3, 0.52 * K3), H2.v(1, s2 * 0.34, 0.1), H2.u);
    j["mEye" + (s2 < 0 ? "L" : "R")] = eye(r, E2, 0.8 * K3, 0.98 * K3, { lx: a("mLookX"), ly: a("mLookY"), lid: Math.max(a("mShut"), a("mBlink")), squint: a("mSquint"), pop: a("mPop"), dizzy: a("mDizzy"), spin: cx.spin, lidM: { T: faceT }, iris: M.irisM });
    const up3 = a("mBrowUp") * 0.5, an = a("mBrowIn"), ck = s2 > 0 ? 0.25 * (1 - an) : 0;
    curve(r, [H2.p(2.4 * K3, s2 * 0.45 * K3, (1.78 + up3 + ck * 0.6 - an * 0.6) * K3), H2.p(2.35 * K3, s2 * 0.95 * K3, (1.92 + up3 + ck - an * 0.1) * K3), H2.p(2.02 * K3, s2 * 1.45 * K3, (1.74 + up3 + ck + an * 0.2) * K3)], 0.26 * K3, 0.14 * K3, { T: white ? T.flour : P("#4a1408 #7c2c10 #a84c18 #d8802c") });
  }
  const mo = sat(a("mMouth"));
  if (mo > 0.08) {
    const O2 = H2.at(2.42 * K3, 0, -1.2 * K3);
    r.ell(O2, [0, 0, 0], [0.5 * K3, (0.66 + mo * 0.32) * K3, (0.24 + mo * 0.6) * K3], M.mouth);
    r.ell(O2, [0.2 * K3, 0, (-0.12 - mo * 0.34) * K3], [0.4 * K3, 0.48 * K3, (0.14 + mo * 0.22) * K3], M.tongue);
    if (mo > 0.35) r.ell(O2, [0.42 * K3, 0, (0.1 + mo * 0.42) * K3], [0.12 * K3, 0.42 * K3, 0.13 * K3], M.tooth);
  } else curve(r, Array.from({ length: 7 }, (_, i) => {
    const u = i / 6 - 0.5;
    return H2.p((2.9 - Math.abs(u) * 0.85) * K3, u * 1.7 * K3, (-1.12 + (a("mSmile") + 0.7) * (u * u * 1.5) + u * a("mSmirk") * 0.5) * K3);
  }), 0.14 * K3, 0.14 * K3, INKM);
  if (a("mTongue") > 0.1) r.ell(H2.at(2.85 * K3, 0, (-1.5 - a("mTongue") * 0.4) * K3), [0, 0, 0], [0.3 * K3, 0.42 * K3, 0.6 * K3], M.tongue);
  j.mHead = H2.o;
  j.mMouth = H2.p(2.6 * K3, 0, -1.1 * K3);
  j.mCrown = H2.p(0, 0, 2.4 * K3);
  const stick = a("mStick") > 0.5, sd2 = norm(B.v(0.7 + a("mStickFwd"), 0.1, 0.7 - a("mStickDown"))), lid2 = a("mLid") > 0.5;
  let LF2 = null;
  for (const s2 of [-1, 1]) {
    const n = s2 < 0 ? "L" : "R", sh2 = B.p(0.3 * K3, s2 * 1.8 * K3, 1.7 * K3), rh = on > 0.5 ? [1.7, s2 * 2.4, -0.4] : [1.2 + Math.sin(rp + (s2 < 0 ? 0 : Math.PI)) * 1.6 * run2, s2 * 2, -1.8 + run2 * 0.4], g = goalAt(A, "mHand" + n, rh) ?? rh, d0 = sub(B.p(g[0] * K3, g[1] * K3, g[2] * K3), sh2), hd = add(sh2, d0, Math.min(1, 4.9 * K3 / Math.max(1e-3, Math.hypot(...d0))));
    if (hd[2] > -2 && hd[2] < 0.75 * K3) hd[2] = 0.75 * K3;
    j["mHand" + n] = hd;
    const el0 = ik(sh2, hd, 2.3 * K3, 2.3 * K3, B.v(-0.5, s2, -0.3)), fo = norm(sub(hd, el0)), back = norm(add(mul(B.u, 0.7), B.v(0.1, s2 * 0.8, 0)));
    let grip, rad = 0.4 * K3;
    if (stick && s2 > 0) grip = sd2;
    if (lid2 && s2 < 0) {
      LF2 = frame(add(hd, B.v(0.75 * K3, -0.3 * K3, 0)), B.v(1, -0.4, 0), B.u);
      {
        const zl = 2.75 * K3 * Math.sqrt(Math.max(0, 1 - LF2.f[2] ** 2)) + 0.3;
        if (LF2.o[2] < zl && LF2.o[2] > -1) LF2.o[2] = zl;
      }
      grip = LF2.u;
      rad = 0.24 * K3;
    }
    const w = add(hd, fo, (grip ? -1 : -0.75) * K3), el = ik(sh2, w, 2.3 * K3, 1.8 * K3, B.v(-0.5, s2, -0.3));
    r.tag = "\u043C\u0420\u0443\u043A\u0430" + (s2 < 0 ? "\u041B" : "\u041F");
    r.hull(r.tag, sh2, el, 0.7 * K3);
    r.hull(r.tag, el, hd, 0.65 * K3);
    const L22 = limb(r, bend2(sh2, el, w), [[0.92, 0.9, 0.9], [0.88, 0.84, 0.84], [0.76, 0.76, 0.76], [0.68, 0.66, 0.66], [0.56, 0.54, 0.54]].map((q) => q.map((v) => v * K3)), back, fur, 10);
    locks(r, L22, [...at(5, 0.35, 0, TAU3), ...at(5, 0.7, 0, TAU3)], 0.8 * K3, 0.28 * K3, hi, lo, 1);
    paw(r, grip ? hd : add(w, fo, 0.35 * K3), fo, back, s2, 0.44 * K3, hand3, { grip, rad, spread: 0.3 });
    const hip = B.p(-0.2 * K3, s2 * 1.25 * K3, -1.9 * K3), ph = rp + (s2 < 0 ? Math.PI : 0), rf = sit > 0.5 ? [2, s2 * 1.6, -2.4] : [0.2 + Math.sin(ph) * 1.8 * run2, s2 * 1.3, -3 + Math.max(0, Math.cos(ph)) * 0.8 * run2], gf = goalAt(A, "mFoot" + n, rf) ?? rf, ft0 = B.p(gf[0] * K3, gf[1] * K3, gf[2] * K3), ft = ft0[2] > -2 && ft0[2] < (0.75 + 0.3 * run2) * K3 ? [ft0[0], ft0[1], (0.75 + 0.3 * run2) * K3] : ft0, kn = ik(hip, ft, 1.9 * K3, 1.9 * K3, B.v(1, s2 * 0.3, 0.4));
    if (kn[2] > -2 && kn[2] < (0.85 + 0.3 * run2) * K3) kn[2] = (0.85 + 0.3 * run2) * K3;
    r.tag = "\u043C\u041D\u043E\u0433\u0430" + (s2 < 0 ? "\u041B" : "\u041F");
    r.hull(r.tag, hip, kn, 0.75 * K3);
    r.hull(r.tag, kn, ft, 0.65 * K3);
    const L3 = limb(r, bend2(hip, kn, ft), [[1.2, 1.1, 1.1], [1.1, 1.02, 1.02], [0.88, 0.86, 0.86], [0.7, 0.68, 0.68], [0.56, 0.54, 0.54]].map((q) => q.map((v) => v * K3)), B.f, fur, 10);
    locks(r, L3, [...at(5, 0.3, 0, TAU3), ...at(5, 0.62, 0, TAU3)], 0.75 * K3, 0.28 * K3, hi, lo, 1);
    paw(r, add(ft, B.f, 0.15 * K3), B.v(1, s2 * 0.12, -0.05), B.u, s2, 0.46 * K3, hand3, { spread: 0.25 });
    j["mFoot" + n] = ft;
  }
  if (stick) {
    r.tag = "\u043C\u041F\u0430\u043B\u043A\u0430";
    const b0 = add(j.mHandR, sd2, -1.6 * K3), b1 = add(j.mHandR, sd2, 8.2 * K3);
    stalk(r, b0, b1, 0.5, [0.16, 0.42, 0.66, 0.86]);
    j.mStickTip = b1;
  }
  if (lid2 && LF2) {
    r.tag = "\u043C\u041A\u0440\u044B\u0448\u043A\u0430";
    const q = new F3(LF2.o, LF2.s, LF2.u, LF2.f);
    if (full) {
      lathe(r, q, [[-0.2, 2.75], [0.1, 2.7], [0.5, 1.9], [0.72, 0.3]].map(([z, w]) => [z * K3, w * K3]), { ...M.basket, alt: (u) => Math.abs(u[1] * 2 % 2 - 1) < 0.24 || u[0] > 1 && u[0] < 1.35 ? [T.basket[0], T.basket[1], T.basket[1], T.basket[2], T.basket[3]] : null }, { n: 20, cap1: true, two: M.node });
    } else r.ell(LF2, [0, 0, 0], [0.5 * K3, 2.7 * K3, 2.7 * K3], M.basket);
    r.ball(LF2.p(0.95 * K3, 0, 0), 0.42 * K3, M.red);
    curve(r, [LF2.p(-0.2 * K3, 0, -1.3 * K3), LF2.p(-0.75 * K3, 0, -0.7 * K3), LF2.p(-0.75 * K3, 0, 0.7 * K3), LF2.p(-0.2 * K3, 0, 1.3 * K3)], 0.22 * K3, 0.22 * K3, M.red);
    j.mShield = LF2.p(K3, 0, 0);
  }
  if (a("mBun") > 0.5) {
    r.tag = "\u043C\u041F\u0438\u0440\u043E\u0436\u043E\u043A";
    const q = add(j.mHandR, B.v(0.4 * K3, 0, 1.15 * K3));
    bunAt(r, frame(q, B.f, B.u), 1.55);
    j.mBunAt = q;
  }
  j.mBody = B.o;
  j.mGround = [Q2.o[0], Q2.o[1], 0];
}
var nn = (v) => norm(v);
var SPOTS = [[nn([0.8, 0.3, 0.4]), 0.32], [nn([0.5, -0.7, -0.1]), 0.26], [nn([-0.3, 0.8, -0.4]), 0.3], [nn([0.9, -0.1, -0.5]), 0.22], [nn([-0.7, -0.4, 0.5]), 0.28]];
var onSpot = (q, L2 = SPOTS) => L2.some(([d, k]) => (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / Math.hypot(...q) > 1 - k * k * 0.5 + 4e-3 * Math.sin(q[1] * 40));
var EGG = { T: P("#6b5a9e #a899cc #dcd2e8 #fbf6ee #ffffff"), spec: true, alt: (q) => onSpot(q) ? T.black : null };
var GOLDEGG = { T: T.brass, spec: true, alt: (q) => Math.sin(q[2] * 14 + Math.sin(Math.atan2(q[1], q[0]) * 8) * 0.8) > 0.72 ? T.red : null };
var INSIDE = { T: P("#a08cb8 #d0c0dc #f0e6f0 #ffffff") };
function egg(r, base, x, y, R, pitch, roll, crack, gold) {
  const E = F3.yaw(base, [x, y, 0]).pitch(pitch).roll(roll).at(0, 0, R[2]);
  r.tag = gold ? "\u044F\u0439\u0446\u043E\u041C" : "\u044F\u0439\u0446\u043E";
  r.ell(E, [0, 0, 0], R, gold ? GOLDEGG : EGG);
  r.hull(r.tag, E.p(0, 0, -R[2] * 0.2), E.p(0, 0, R[2] * 0.2), R[0] * 0.95);
  if (crack > 0.02) {
    const n = Math.max(2, Math.round(22 * crack)), pts = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / 22 - crack / 2) * TAU3 * 0.95, z = 0.2 + (i % 2 ? 0.11 : -0.07), k = Math.sqrt(1 - z * z);
      pts.push(E.p(Math.cos(u) * k * R[0] * 1.01, Math.sin(u) * k * R[1] * 1.01, z * R[2] * 1.01));
    }
    curve(r, pts, gold ? 0.16 : 0.3, gold ? 0.16 : 0.3, INKM);
  }
  return E.o;
}
var teeth = (q, n = 9) => 0.12 * Math.asin(Math.sin(Math.atan2(q[1], q[0]) * n));
function shells(r, base, A, j, Hd) {
  const a = (k) => A[k] ?? 0;
  if (a("shellHat") > 0.5 && Hd) {
    r.tag = "\u0441\u043A\u043E\u0440\u043B\u0443\u043F\u0430";
    r.ell(Hd.at(-0.6, 0, HEAD[2] - 2.2).roll(0.25), [0, 0, 0], [7.4, 7.4, 5.8], { ...EGG }, (q) => q[2] < 0.15 + teeth(q));
  }
  if (a("mShellHat") > 0.5 && j.mHead) {
    r.tag = "\u0441\u043A\u043E\u0440\u043B\u0443\u043F\u0430\u041C";
    r.ell(new F3(add(j.mHead, [0, 0, 1.4 * K3]), [1, 0, 0], [0, 1, 0], [0, 0, 1]).roll(-0.3), [0, 0, 0], [3.2 * K3, 3.2 * K3, 2.7 * K3], GOLDEGG, (q) => q[2] < 0.12 + teeth(q));
  }
  if (a("shellBottom") > 0.5) {
    r.tag = "\u0441\u043A\u043E\u0440\u043B\u0443\u043F\u0430\u041D\u0438\u0437";
    const B = F3.yaw(base, [a("X"), a("Y"), 6.4]);
    r.ell(B, [0, 0, 0], [8.8, 8.8, 6.4], EGG, (q) => q[2] > -0.02 + teeth(q));
    r.ell(B, [0, 0, 0], [8.4, 8.4, 6.1], INSIDE, (q) => q[2] > -0.05 + teeth(q));
  }
}

// works/ponchik/src/sim.ts
var ACTS = { \u043F\u0438\u0440\u043E\u0436\u043E\u043A: ["trick"], \u0431\u0430\u043C\u0431\u0443\u043A: ["trick_b"], \u043C\u0451\u0434: ["trick_c"], \u0441\u0430\u0434: ["\u0441\u0430\u0434"], \u0434\u043E\u0437\u043E\u0440: ["phase", "idle-f2", "\u0434\u043E\u0437\u043E\u0440-f2", "happy-f2", "stow", "calm"], \u0441\u043E\u043D: ["tired", "sleep_in", "sleep", "sleep", "sleep_out"], \u043F\u043E\u0435\u0434\u0438\u043D\u043E\u043A: ["phase", "idle-f2", "trick-f2", "happy-f2", "stow", "calm"], \u0442\u0430\u0440\u0430\u043D: ["phase", "idle-f2", "trick_b-f2", "happy-f2", "stow", "calm"], \u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430: ["phase", "idle-f2", "trick_c-f2", "happy-f2", "stow", "calm"] };
var ORDER = [["\u043F\u0438\u0440\u043E\u0436\u043E\u043A", "\u043F\u043E\u0435\u0434\u0438\u043D\u043E\u043A"], ["\u0441\u0430\u0434", "\u0434\u043E\u0437\u043E\u0440"], ["\u0431\u0430\u043C\u0431\u0443\u043A", "\u0442\u0430\u0440\u0430\u043D"], ["\u043C\u0451\u0434", "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430"], ["\u0441\u043E\u043D"]];
var SMALL = ["look", "fidget_a", "fidget_b", "happy"];
var CALM = 12;
var SEC = { calm: (168 - CALM) / 24 };
var YAW = 1;
var ANG = /* @__PURE__ */ new Set(["yaw", "mYaw", "twist", "mTwist", "pitch", "mPitch", "roll", "mRoll"]);
var secs = (c) => {
  const s2 = SEC[c] ?? clips[c]?.seconds;
  if (!s2) throw Error("\u043D\u0435\u0442 \u0441\u0446\u0435\u043D\u044B " + c);
  return s2;
};
var Ponchik = class {
  T = 0;
  now = "\u0440\u043E\u0436\u0434\u0430\u0435\u0442\u0441\u044F";
  log = [];
  shade = SHADE;
  flash = 0;
  home = false;
  leap = false;
  shift = [0, 0];
  n = 0;
  q;
  i = 0;
  f = 0;
  from = null;
  rnd;
  bag = [];
  cur = null;
  full = null;
  memo = /* @__PURE__ */ new Map();
  was = null;
  constructor(seed2) {
    this.rnd = rng(seed2);
    this.q = [{ clip: "hatch", n: clips.hatch.seconds * 24 }];
    this.fill(this.q);
  }
  rest(n) {
    return { clip: "idle", n, idle: Math.max(1, Math.round(n / 72)) };
  }
  small() {
    const c = SMALL[Math.floor(this.rnd() * SMALL.length)];
    return { clip: c, n: Math.round(secs(c) * 24) };
  }
  /** Дополнить покоем до стыка круга кухни: там он снова в исходной позе. */
  fill(q, lead = false) {
    const R = ROUND * 24, used = q.reduce((a2, s2) => a2 + s2.n, 0), left = Math.ceil((this.n + used + 48) / R) * R - this.n - used + (this.rnd() < 0.3 ? R : 0);
    let a = lead ? Math.round(Math.min(left * 0.4, 60)) : 0, b = left - a;
    if (a < 24) {
      b += a;
      a = 0;
    }
    if (a) q.unshift(this.rest(a));
    if (b >= 140) {
      const s2 = this.small(), h = Math.round((b - s2.n) / 2);
      q.push(this.rest(h), s2, this.rest(b - s2.n - h));
    } else q.push(this.rest(b));
  }
  plan(act) {
    return (ACTS[act] ?? [act]).map((c) => ({ clip: c, n: Math.round(secs(c) * 24) }));
  }
  go(q, name) {
    this.from = this.pose(this.step, this.time());
    this.q = q;
    this.i = 0;
    this.f = 0;
    this.now = name;
    this.log.push(`${this.T.toFixed(0)}:${name}`);
    this.cur = this.full = null;
    this.memo.clear();
  }
  start(act) {
    const q = this.plan(act);
    this.fill(q);
    this.go(q, act);
  }
  poke() {
    if (this.step.clip !== "idle") return;
    const q = this.plan(this.rnd() < 0.5 ? "happy" : "fidget_a");
    this.fill(q);
    this.go(q, "\u043A\u0430\u0441\u0430\u043D\u0438\u0435");
  }
  /** Где сейчас земля под Пончиком: в саду за окном она ниже пола. */
  get low() {
    return (this.bare().A.Z ?? 0) * S;
  }
  get step() {
    return this.q[this.i];
  }
  time(f = this.f, s2 = this.step) {
    return s2.idle ? f / s2.n * s2.idle * 3 % 3 : f / 24;
  }
  tick() {
    this.was = this.bare().A;
    this.n++;
    this.T = this.n / 24;
    this.f++;
    if (this.f >= this.step.n) {
      const s2 = this.step;
      this.from = this.pose(s2, s2.idle ? 0 : (s2.n - 1e-3) / 24);
      this.f = 0;
      this.i++;
      this.memo.clear();
    }
    if (this.i >= this.q.length) {
      if (!this.bag.length) {
        const o = [...ORDER];
        for (let k = o.length - 1; k > 0; k--) {
          const j = Math.floor(this.rnd() * (k + 1));
          [o[k], o[j]] = [o[j], o[k]];
        }
        this.bag = o.flat();
      }
      const a = this.bag.shift(), q = this.plan(a);
      this.fill(q, true);
      this.q = q;
      this.i = 0;
      this.now = a;
      this.log.push(`${this.T.toFixed(0)}:${a}`);
    }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === "idle" && this.f === 0;
    this.cur = this.full = null;
    const A = this.bare().A, B = this.was, far = (k, m) => Math.abs((A[k] ?? 0) - (B[k] ?? 0)) > m;
    this.leap = far("X", 9) || far("mX", 9) || far("hidden", 0.5) || far("mHidden", 0.5) || far("egg", 0.5) || far("mEgg", 0.5) || (A.lift ?? 0) > 40 || (A.hidden ?? 0) > 0.5 || (A.sx ?? 0) > 0.05 || (A.clipZ ?? 0) > 0.01 || far("clipZ", 0.01) || far("jar", 0.5) || far("mZ", 3.4) || far("mOn", 0.2) || far("twist", 0.35) || far("pitch", 0.5);
  }
  // ——— поза ———
  raw(s2, t) {
    return s2.clip === "calm" ? gesture("show", t + CALM / 24) : gesture(s2.clip, t);
  }
  /** Поза сцены; первые семь кадров вытекают из последней позы прежней. */
  pose(s2, t) {
    const A = this.raw(s2, t), k = t * 24 / 7, F4 = this.from;
    if (!F4 || k >= 1 || s2 !== this.step || s2.idle && this.f > 7) return A;
    const e = 1 - k * k * (3 - 2 * k), p = { ...A };
    for (const n of /* @__PURE__ */ new Set([...Object.keys(A), ...Object.keys(F4)])) {
      if (SWITCHES.has(n) || n === "gaitT" || n === "turnT" || n === "mGait") continue;
      const b = A[n] ?? 0;
      let a = F4[n] ?? 0;
      if (ANG.has(n)) a -= Math.round((a - b) / TAU3) * TAU3;
      p[n] = b + (a - b) * e;
    }
    return p;
  }
  breath(t) {
    const c = clips[this.step.clip];
    return c?.loop ? Math.sin(t * TAU3 / c.seconds) : 0;
  }
  /** Оба героя по позе. */
  heroes(A, bear, imp, t, ghost = false) {
    const g = (k) => A[k] ?? 0, planted = [], P2 = {}, F4 = F3.yaw(YAW + g("yaw"), [g("X"), g("Y"), 0]), FT = g("twist") ? F4.turn(g("twist")) : F4, cx = { t: this.T % ROUND, spin: this.T % ROUND / ROUND * TAU3 * 4, breath: this.breath(t), planted };
    let Hd = null;
    if (g("egg") > 0.5) P2.egg = egg(bear, YAW, g("X"), g("Y"), [8.6, 8.6, 10.8], g("eggRock"), g("eggRoll"), g("eggCrack"), false);
    else if (g("hidden") < 0.5 || ghost) Hd = panda(bear, F4, FT, A, P2, cx).Hd;
    if (g("mEgg") > 0.5) P2.mEgg = egg(imp, YAW, g("mX"), g("mY"), [3.3, 3.3, 4.3], g("mEggRock"), 0, g("mEggCrack"), true);
    else if (g("mHidden") < 0.5 || ghost) {
      const S0 = imp.skin;
      imp.skin = 9e3;
      monkey(imp, YAW, A, P2, Hd, cx);
    }
    shells(bear, YAW, A, P2, Hd);
    return { P: P2, planted };
  }
  /** Поза и точки тел без рисования: для шага жизни и проверки. */
  bare() {
    const key = `${this.i}|${this.f}`;
    if (this.cur?.key === key) return this.cur;
    const t = this.time(), A = this.pose(this.step, t), r = new Rig();
    r.dry = true;
    return this.cur = { key, A, b: this.heroes(A, r, r, t) };
  }
  /** Точка героя в другом кадре этой же сцены: откуда вещь вылетела и куда прилетит. */
  at(f, n) {
    const c = this.step.clip, off = c === "calm" ? CALM : 0, key = c + f;
    let b = this.memo.get(key);
    if (!b) {
      const A = gesture(c === "calm" ? "show" : c, clamp(f / 24, 0, secs(c) + off / 24)), r = new Rig();
      r.dry = true;
      b = this.heroes(A, r, r, 0, true);
      this.glass(A, b.P);
      this.memo.set(key, b);
    }
    return b.P[n] ?? b.P.body ?? [0, 0, 0];
  }
  /** Прилип к стеклу: растёт к зрителю и плющится вдоль взгляда. Считается в единицах книги поз. */
  squash(A) {
    const k = A.sx ?? 0;
    if (k < 5e-3) return null;
    const c = [A.X ?? 0, A.Y ?? 0, 13], v = norm(sub(c.map((q) => q * S), CAM)), z = 1 + k * 1.02, fl = 1 - 0.55 * step(0.2, 1.4, k), dn = -((A.dy ?? 0) * 1.05) / (S * 2.1);
    return (p) => {
      const d = sub(p, c), w = dot(d, v), q = add(d, v, w * (fl - 1));
      return [c[0] + q[0] * z, c[1] + q[1] * z, c[2] + q[2] * z + dn];
    };
  }
  glass(A, P2) {
    const g = this.squash(A);
    if (g) {
      for (const n of ["helmet", "head", "body"]) if (P2[n]) P2["g" + n[0].toUpperCase() + n.slice(1)] = g(P2[n]);
    }
    if (!g && P2.helmet) P2.gHelmet = P2.helmet;
  }
  get when() {
    const { A, b } = this.bare(), s2 = this.step;
    return { clip: s2.clip, f: this.time() * 24 + (s2.clip === "calm" ? CALM : 0), T: this.T, A, j: b.P, at: (f, n) => this.at(f, n) };
  }
  /** Вечер: наступает, пока гремит буфет, кончается, пока рыцарь лезет на чердак. */
  get evening() {
    const c = this.step.clip, f = this.f;
    return c === "phase" ? step(38, 70, f) : c.endsWith("-f2") ? 1 : c === "stow" ? 1 - step(58, 106, f) : 0;
  }
  build(thin = false, things = true) {
    const { A } = this.bare(), mk = () => {
      const r = new Rig();
      r.thin = thin;
      return r;
    }, bear = mk(), imp = mk(), th = mk(), door2 = mk(), { P: P2 } = this.heroes(A, bear, imp, this.time());
    th.skin = 12e3;
    door2.skin = 14e3;
    if (things) props(th, door2, this.when, this.evening);
    return { A, bear, imp, things: th, door: door2, P: P2 };
  }
  world(q) {
    const vib = (q.A.vib ?? 0) > 0.05 ? (this.n % 2 ? 1 : -1) * (0.12 + 0.22 * (q.A.vib ?? 0)) : 0, g = this.squash(q.A);
    if (g) mapRig(q.bear, g, 1 + (q.A.sx ?? 0));
    if ((q.A.clipZ ?? 0) > 0.01) q.bear.clipZ = q.A.clipZ;
    const low = q.A.Z ?? 0;
    mapRig(q.bear, (p) => [(p[0] + vib) * S, p[1] * S, (p[2] + low) * S], S);
    for (const r of [q.imp, q.things, q.door]) mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S);
    return q;
  }
  cooked() {
    this.bare();
    return this.full ??= this.world(this.build());
  }
  effects(px2, l, pl, k) {
    draw2(px2, l, this.when, k, pl);
  }
  scene() {
    const q = this.cooked(), stuck = (q.A.sx ?? 0) > 0.3;
    return { rigs: stuck ? [q.imp, q.things] : [q.bear, q.imp, q.things], front: q.door.prims.length ? [q.door] : [], glass: stuck ? [q.bear] : [], k: this.evening };
  }
  // ——— для проверки ———
  bodies() {
    const q = this.world(this.build(true, false)), name = (t) => /^(тело|голова|хвост|рука[ЛП]|нога[ЛП]|шлем|панцирь|щит|ложка|сковорода|бамбук|горшок|мТело|мГолова|мХвост|мРука[ЛП]|мНога[ЛП]|мПалка|мКрышка)$/.test(t) ? t : null;
    return [{ prims: [...(q.A.sx ?? 0) > 0.05 || (q.A.clipZ ?? 0) > 0.01 ? [] : solids(q.bear, name), ...solids(q.imp, name)], ink: [18, 8, 30] }];
  }
  far(n) {
    const p = this.bare().b.P[n] ?? this.bare().b.P.egg ?? [0, 0, 0];
    return [p[0] * S, p[1] * S, p[2] * S];
  }
  marks() {
    const o = {};
    for (const n of ["head", "body", "handL", "handR", "mHead", "mBody"]) o[n] = this.far(n);
    return o;
  }
  feet() {
    const { b } = this.bare();
    return ["footL", "footR"].map((n) => {
      const p = this.far(n);
      return [p[0], p[1], b.planted.includes(n) ? Math.max(0, p[2] - 1 * S) : 99];
    });
  }
  back() {
  }
};

// works/ponchik/src/stage.ts
var place = null;
var lay = new Px();
var sh = new Shade();
function scenery(px2, t, k = 0) {
  place ??= new Place();
  px2.z.fill(1e9);
  place.paint(px2, t, k);
}
function compose2(S4, px2, mode = "full", parts = []) {
  const Q2 = S4.scene(), pl = place ??= new Place(), k = Q2.k;
  sh.build([...Q2.rigs, ...Q2.front]);
  const tint = k > 0.01 ? (c, p, g) => {
    const q = project(p), n2 = dusk(c, p, g, 1, q[0] | 0, q[1] | 0);
    return k > 0.99 ? n2 : [c[0] + (n2[0] - c[0]) * k, c[1] + (n2[1] - c[1]) * k, c[2] + (n2[2] - c[2]) * k];
  } : void 0, ink = { out: INK, inner: 1.7 };
  const bodies = (to2) => {
    to2.obj.fill(0);
    to2.z.set(pl.z);
    for (const r of Q2.rigs) paintRig(to2, r, 1, ink, sh, tint);
    if (Q2.front.length) {
      to2.z.set(pl.z);
      for (const r of Q2.front) paintRig(to2, r, 1, ink, sh, tint);
    }
    for (const r of Q2.glass) {
      to2.z.fill(1e9);
      paintRig(to2, r, 1, ink, null, tint);
    }
  };
  if (mode === "draw") {
    bodies(px2);
    return;
  }
  if (mode === "full") {
    bodies(lay);
    parts = [lay];
  }
  px2.z.set(pl.z);
  px2.obj.fill(0);
  pl.paint(px2, S4.T % ROUND, k);
  const d = px2.data, P2 = pl.pos;
  S4.effects(px2, "floor", pl, k);
  for (let i = 0; i < W * H; i++) if (!pl.shut[i] && sh.hit(P2[i * 3], P2[i * 3 + 1] + 0.3, P2[i * 3 + 2] + 0.3, 1.8)) {
    const o = i * 4;
    d[o] *= SHADE[0];
    d[o + 1] *= SHADE[1];
    d[o + 2] *= SHADE[2];
  }
  S4.effects(px2, "under", pl, k);
  const n = parts.length, part = (y) => parts[n > 1 ? (y >> 2) % n : 0], to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) {
    const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H);
    for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) {
      to[i] = from[i];
      px2.obj[i] = p.obj[i];
    }
  }
  S4.effects(px2, "top", pl, k);
}

// works/ponchik/src/painting.ts
var joined = [["\u0442\u0435\u043B\u043E", "\u0433\u043E\u043B\u043E\u0432\u0430"], ["\u0442\u0435\u043B\u043E", "\u0445\u0432\u043E\u0441\u0442"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0448\u043B\u0435\u043C"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0433\u043E\u0440\u0448\u043E\u043A"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430"], ["\u0448\u043B\u0435\u043C", "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430"], ["\u0442\u0435\u043B\u043E", "\u0448\u043B\u0435\u043C"], ["\u0433\u043E\u0440\u0448\u043E\u043A", "\u0440\u0443\u043A\u0430\u041B"], ["\u0433\u043E\u0440\u0448\u043E\u043A", "\u0440\u0443\u043A\u0430\u041F"], ["\u0442\u0435\u043B\u043E", "\u0433\u043E\u0440\u0448\u043E\u043A"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u043C\u0422\u0435\u043B\u043E"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u043C\u0425\u0432\u043E\u0441\u0442"], ["\u043C\u0422\u0435\u043B\u043E", "\u043C\u0413\u043E\u043B\u043E\u0432\u0430"], ["\u043C\u0422\u0435\u043B\u043E", "\u043C\u0425\u0432\u043E\u0441\u0442"], ["\u043D\u043E\u0433\u0430\u041B", "\u043D\u043E\u0433\u0430\u041F"], ["\u043C\u041D\u043E\u0433\u0430\u041B", "\u043C\u041D\u043E\u0433\u0430\u041F"], ["\u0440\u0443\u043A\u0430\u041F", "\u043B\u043E\u0436\u043A\u0430"], ["\u0440\u0443\u043A\u0430\u041B", "\u0449\u0438\u0442"], ["\u0449\u0438\u0442", "\u043C\u041F\u0430\u043B\u043A\u0430"], ["\u043D\u043E\u0433\u0430\u041F", "\u043C\u0425\u0432\u043E\u0441\u0442"], ["\u0440\u0443\u043A\u0430\u041F", "\u043C\u0425\u0432\u043E\u0441\u0442"], ["\u0440\u0443\u043A\u0430\u041F", "\u0441\u043A\u043E\u0432\u043E\u0440\u043E\u0434\u0430"], ["\u0440\u0443\u043A\u0430\u041F", "\u0431\u0430\u043C\u0431\u0443\u043A"], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0431\u0430\u043C\u0431\u0443\u043A"], ["\u043C\u0420\u0443\u043A\u0430\u041F", "\u043C\u041F\u0430\u043B\u043A\u0430"], ["\u043C\u0420\u0443\u043A\u0430\u041B", "\u043C\u041A\u0440\u044B\u0448\u043A\u0430"], ["\u043C\u0425\u0432\u043E\u0441\u0442", "\u043C\u041D\u043E\u0433\u0430\u041B"], ["\u043C\u0425\u0432\u043E\u0441\u0442", "\u043C\u041D\u043E\u0433\u0430\u041F"], ...["\u041B", "\u041F"].flatMap((s2) => [["\u0442\u0435\u043B\u043E", "\u043D\u043E\u0433\u0430" + s2], ["\u043D\u043E\u0433\u0430" + s2, "\u0440\u0443\u043A\u0430" + s2], ["\u0442\u0435\u043B\u043E", "\u0440\u0443\u043A\u0430" + s2], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0440\u0443\u043A\u0430" + s2], ["\u043C\u0422\u0435\u043B\u043E", "\u043C\u041D\u043E\u0433\u0430" + s2], ["\u043C\u0420\u0443\u043A\u0430" + s2, "\u043C\u041D\u043E\u0433\u0430" + s2], ["\u043C\u0422\u0435\u043B\u043E", "\u043C\u0420\u0443\u043A\u0430" + s2], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u043C\u041D\u043E\u0433\u0430" + s2], ["\u0433\u043E\u043B\u043E\u0432\u0430", "\u043C\u0420\u0443\u043A\u0430" + s2], ["\u043C\u0413\u043E\u043B\u043E\u0432\u0430", "\u043C\u0420\u0443\u043A\u0430" + s2]])];
var painting_default = { title: "\u041F\u043E\u043D\u0447\u0438\u043A \u0438 \u0428\u0443\u0441\u0442\u0440\u0438\u043A", create: (seed2) => new Ponchik(seed2), joined, loop: { sec: ROUND, n: 2, paint: scenery }, compose: (s2, px2, m = "full", p = []) => compose2(s2, px2, m, p) };

// tools/studio/roblox.ts
var art = painting_default;
var compose3 = art.compose ?? compose;
var [min, fps, seed] = process.argv.slice(2, 5).map(Number);
var dir = process.argv[5];
var player = process.argv[6];
if (W % 4) throw new Error("\u0448\u0438\u0440\u0438\u043D\u0430 \u0445\u043E\u043B\u0441\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0434\u0435\u043B\u0438\u0442\u044C\u0441\u044F \u043D\u0430 4");
if (24 % fps) throw new Error("\u043A/\u0441: 24, 12 \u0438\u043B\u0438 8");
var N2 = W * H;
var step2 = 24 / fps;
var CH = 2 * fps;
var s = art.create(seed);
var px = new Px();
var LT = art.loop ? art.loop.sec * 24 : step2;
var LF = LT / step2;
if (LT % (2 * 24) && art.loop) throw new Error("\u043A\u0440\u0443\u0433 \u0444\u043E\u043D\u0430 \u2014 \u0447\u0451\u0442\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u0441\u0435\u043A\u0443\u043D\u0434");
var FINE = 6e3;
var ids = /* @__PURE__ */ new Map();
var seen = [];
var pack2 = () => {
  const f = new Uint16Array(N2);
  for (let k = 0, o = 0; k < N2; k++, o += 4) {
    const c = px.data[o] << 16 | px.data[o + 1] << 8 | px.data[o + 2];
    let i = ids.get(c);
    if (i === void 0) {
      if (seen.length < FINE) {
        i = seen.length;
        seen.push(c);
      } else {
        const d = c & 16316664 | 263172;
        i = ids.get(d);
        if (i === void 0) {
          i = seen.length;
          ids.set(d, i);
          seen.push(d);
        }
      }
      ids.set(c, i);
    }
    f[k] = i;
  }
  return f;
};
if (!isMainThread) {
  const { frames, pokes } = workerData;
  let n = 0;
  for (const at3 of frames) {
    while (n < at3) {
      if (pokes.includes(n)) s.poke?.([0, 0, 0]);
      s.tick();
      n++;
    }
    compose3(s, px);
    const f = pack2();
    parentPort.postMessage({ at: at3, f }, [f.buffer]);
  }
  parentPort.postMessage({ seen });
} else await main();
async function main() {
  const loops = [];
  for (let k = 0; art.loop && k < art.loop.n; k++) loops.push(Array.from({ length: LF }, (_, i) => {
    px.z.fill(1e9);
    px.obj.fill(0);
    art.loop.paint(px, i * step2 / 24, k);
    return pack2();
  }));
  const takes = [], warn = [], pokes = [], none = new Uint16Array(0);
  let n = 0, from = null, apart = 0, where = "";
  const go = (t) => {
    s.tick();
    n++;
    if (!t) return;
    if (n % step2 === 0) {
      const [dx, dy] = s.shift ?? [0, 0];
      t.f.push({ at: n, f: none, c: [], dx, dy, flash: Math.round((s.flash ?? 0) * 255) });
    }
    if (!t.name.split(", ").includes(s.now)) t.name += (t.name ? ", " : "") + s.now;
  };
  const meet = () => {
    if (n % LT) throw new Error(`\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u043F\u043E\u0437\u0430 \u043D\u0435 \u043D\u0430 \u0441\u0442\u044B\u043A\u0435 \u043A\u0440\u0443\u0433\u0430 \u0444\u043E\u043D\u0430: \u0442\u0430\u043A\u0442 ${n}, \u043A\u0440\u0443\u0433 ${LT}`);
    const m = s.marks();
    if (!from) {
      from = m;
      return;
    }
    for (const k in m) if (from[k]) {
      const d = len(sub(m[k], from[k]));
      if (d > apart) {
        apart = d;
        where = `${k}, ${s.T.toFixed(1)} \u0441`;
      }
    }
  };
  const record = (tap, cap) => {
    const t = { tap, name: "", f: [] };
    if (tap) {
      pokes.push(n);
      s.poke?.([0, 0, 0]);
    }
    for (let i = 0; i < cap * 24; i++) {
      go(t);
      if (i >= 48 && s.home) {
        meet();
        return t;
      }
    }
    return null;
  };
  if (s.home === void 0) {
    while (n < 72 || n % LT) go();
    const t = { tap: false, name: "", f: [] };
    for (let i = 0; i < min * 60 * 24 || n % LT; i++) go(t);
    takes.push(t);
    warn.push("\u0443 \u043A\u0430\u0440\u0442\u0438\u043D\u044B \u043D\u0435\u0442 home: \u0432 \u0438\u0433\u0440\u0435 \u043E\u0434\u0438\u043D \u0438 \u0442\u043E\u0442 \u0436\u0435 \u043A\u0443\u0441\u043E\u043A \u043F\u043E \u043A\u0440\u0443\u0433\u0443, \u0430 \u043D\u0435 \u0436\u0438\u0432\u0430\u044F \u0436\u0438\u0437\u043D\u044C");
  } else {
    while (!s.home && n < 24 * 120) go();
    if (!s.home) throw new Error("\u0437\u0430 2 \u043C\u0438\u043D\u0443\u0442\u044B \u0433\u0435\u0440\u043E\u0439 \u043D\u0438 \u0440\u0430\u0437\u0443 \u043D\u0435 \u0432\u0441\u0442\u0430\u043B \u0432 \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u043F\u043E\u0437\u0443 (home)");
    meet();
    for (let sec2 = 0; sec2 < min * 60; ) {
      const t = record(false, 150);
      if (!t) throw new Error(`\u0433\u0435\u0440\u043E\u0439 \u043D\u0435 \u0432\u0435\u0440\u043D\u0443\u043B\u0441\u044F \u0432 \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u043F\u043E\u0437\u0443 \u0437\u0430 150 \u0441: ${s.now} @${s.T.toFixed(1)}`);
      takes.push(t);
      sec2 += t.f.length / fps;
    }
    if (s.poke) for (let i = 0; i < 2; i++) {
      const t = record(true, 90);
      if (t) takes.push(t);
      else {
        warn.push("\u043F\u043E\u0441\u043B\u0435 \u043A\u0430\u0441\u0430\u043D\u0438\u044F \u0433\u0435\u0440\u043E\u0439 \u043D\u0435 \u0432\u0435\u0440\u043D\u0443\u043B\u0441\u044F \u0432 \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u043F\u043E\u0437\u0443 \u0437\u0430 90 \u0441: \u043A\u0430\u0441\u0430\u043D\u0438\u044F \u0432 \u0437\u0430\u043F\u0438\u0441\u0438 \u043D\u0435\u0442");
        break;
      }
    }
    if (apart > 6) warn.push(`\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u043F\u043E\u0437\u0430 \u043A\u0430\u0436\u0434\u044B\u0439 \u0440\u0430\u0437 \u0440\u0430\u0437\u043D\u0430\u044F, \u043D\u0430 \u0441\u0442\u044B\u043A\u0435 \u0431\u0443\u0434\u0435\u0442 \u0441\u043A\u0430\u0447\u043E\u043A: \u0434\u043E ${apart.toFixed(0)} (${where})`);
  }
  {
    const all = takes.flatMap((t) => t.f), by = new Map(all.map((q) => [q.at, q])), K4 = Math.max(1, Math.min(8, cpus().length));
    await Promise.all(Array.from({ length: K4 }, (_, k) => new Promise((done, fail) => {
      const mine = all.filter((_2, i) => Math.floor(i / CH) % K4 === k), w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { frames: mine.map((q) => q.at), pokes } });
      w.on("error", fail);
      w.on("message", (m) => {
        if ("at" in m) {
          by.get(m.at).f = m.f;
          return;
        }
        const c = m.seen.map((v) => {
          let i = ids.get(v);
          if (i === void 0) {
            i = seen.length;
            ids.set(v, i);
            seen.push(v);
          }
          return i;
        });
        for (const q of mine) q.c = c;
        done();
      });
    })));
  }
  const use = seen.map(() => 0);
  for (const l of loops) for (const f of l) for (let k = 0; k < N2; k++) use[f[k]]++;
  for (const t of takes) for (const q of t.f) for (let k = 0; k < N2; k++) use[q.c[q.f[k]]]++;
  const gap = (a, b) => ((a >> 16) - (b >> 16)) ** 2 + ((a >> 8 & 255) - (b >> 8 & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
  const order = seen.map((_, i) => i).sort((a, b) => use[b] - use[a]), to = new Uint8Array(seen.length);
  let far = 0, tot = 0;
  const pick2 = () => {
    const near2 = /* @__PURE__ */ new Map();
    if (seen.length > 3e3) for (const i of order) {
      const k = seen[i] & 15790320, v = near2.get(k);
      if (v) v[1] += use[i];
      else near2.set(k, [i, use[i]]);
    }
    else for (const i of order) near2.set(-i - 1, [i, use[i]]);
    const top = [...near2.values()].sort((a, b) => b[1] - a[1]).slice(0, 3e3), id3 = top.map((v) => v[0]), sum = top.map((v) => v[1]), M3 = id3.length, off = new Float64Array(M3).fill(1e6), D2 = new Float32Array(M3 * M3), out = [];
    for (let i = 0; i < M3; i++) for (let j = 0; j < M3; j++) D2[i * M3 + j] = gap(seen[id3[i]], seen[id3[j]]);
    while (out.length < Math.min(255, M3)) {
      let b = 0, best = -1;
      for (let c = 0; c < M3; c++) {
        let win = 0;
        for (let i = 0, k = c * M3; i < M3; i++, k++) if (D2[k] < off[i]) win += (off[i] - D2[k]) * sum[i];
        if (win > best) {
          best = win;
          b = c;
        }
      }
      out.push(id3[b]);
      for (let i = 0; i < M3; i++) off[i] = Math.min(off[i], D2[b * M3 + i]);
    }
    return out;
  };
  const pal = seen.length > 255 ? pick2() : order;
  pal.forEach((c, i) => to[c] = i + 1);
  for (const c of order) {
    tot += use[c];
    if (to[c]) continue;
    let b = 0, bd = 1e9;
    pal.forEach((t, i) => {
      const d = gap(seen[c], seen[t]);
      if (d < bd) {
        bd = d;
        b = i;
      }
    });
    to[c] = b + 1;
    if (bd > 300) far += use[c];
  }
  if (far > tot * 2e-3) warn.push(`\u0446\u0432\u0435\u0442\u043E\u0432 ${seen.length}, \u0432\u043B\u0435\u0437\u0430\u0435\u0442 255: \u0437\u0430\u043C\u0435\u0442\u043D\u043E \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u043E\u0441\u044C ${(100 * far / tot).toFixed(1)}% \u0442\u043E\u0447\u0435\u043A`);
  const palette = Buffer.alloc(1024);
  palette[3] = 255;
  pal.forEach((c, i) => palette.set([seen[c] >> 16, seen[c] >> 8 & 255, seen[c] & 255, 255], i * 4 + 4));
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  let ref = 0;
  const items = [], PART = 19e4;
  const mod = (name, src) => `<Item class="ModuleScript" referent="R${ref++}"><Properties><string name="Name">${name}</string><ProtectedString name="Source">${esc(src)}</ProtectedString></Properties></Item>`;
  const squeeze = promisify(zstdCompress);
  let busy = 0;
  const line = [];
  const press = async (b) => {
    if (busy >= 4) await new Promise((go2) => line.push(go2));
    else busy++;
    try {
      return await squeeze(b, { params: { [constants.ZSTD_c_compressionLevel]: 19, [constants.ZSTD_c_windowLog]: 23 } });
    } finally {
      const next = line.shift();
      if (next) next();
      else busy--;
    }
  };
  const store = (z) => {
    const text = z.toString("base64"), names = [];
    for (let o = 0; o < text.length; o += PART) {
      const d = `D${items.length + 1}`;
      items.push(mod(d, `return "${text.slice(o, o + PART)}"`));
      names.push(`"${d}"`);
    }
    return [`{ ${names.join(", ")} }`, z.length];
  };
  const put = (b, at3, f, c) => {
    for (let k = 0; k < N2; k++) b[at3 + k] = to[c ? c[f[k]] : f[k]];
  };
  let base = 0, bytes = 0, frames = 0, shown = 0;
  const flat = loops.map((l) => {
    const b = Buffer.alloc(l.length * N2);
    l.forEach((f, i) => put(b, i * N2, f));
    return b;
  });
  const loopSpec = (await Promise.all(flat.map(press))).map((b) => {
    const [d, z] = store(b);
    base += z;
    return d;
  });
  const chunksOf = (t) => {
    const out = [];
    for (let i = 0; i < t.f.length; i += CH) {
      const part = t.f.slice(i, i + CH), b = Buffer.alloc(part.length * (N2 + 4)), body = part.length * 4;
      part.forEach((q, j) => {
        const at3 = body + j * N2;
        put(b, at3, q.f, q.c);
        let best = 0, same = -1;
        flat.forEach((l, k) => {
          const o = (i + j + 1) % LF * N2;
          let c = 0;
          for (let x = 0; x < N2; x++) if (l[o + x] === b[at3 + x]) c++;
          if (c > same) {
            same = c;
            best = k;
          }
        });
        if (flat.length) {
          const o = (i + j + 1) % LF * N2, l = flat[best];
          for (let x = 0; x < N2; x++) if (l[o + x] === b[at3 + x]) {
            b[at3 + x] = 0;
            shown++;
          }
        }
        b.set([best, q.dx + 128, q.dy + 128, q.flash], j * 4);
      });
      out.push({ n: part.length, b });
    }
    return out;
  };
  const spec = [];
  for (const t of takes) {
    const parts = chunksOf(t), zs = await Promise.all(parts.map((c) => press(c.b))), chunks = [];
    let weight = 0;
    zs.forEach((zb2, i) => {
      const [d, z] = store(zb2);
      weight += z;
      frames += parts[i].n;
      chunks.push(`{ n = ${parts[i].n}, d = ${d} }`);
    });
    bytes += weight;
    if (process.env.STUDIO_PARTS) console.log(`  ${(t.f.length / fps).toFixed(0).padStart(3)} \u0441  ${(weight / 1048576).toFixed(2)} \u041C\u0411  ${(weight / 1048576 / (t.f.length / fps) * 60).toFixed(1)} \u041C\u0411/\u043C\u0438\u043D  ${t.name}${t.tap ? " (\u043A\u0430\u0441\u0430\u043D\u0438\u0435)" : ""}`);
    spec.push(`		{ tap = ${t.tap}, name = ${JSON.stringify(t.name)}, chunks = { ${chunks.join(", ")} } },`);
  }
  const info = `return {
	title = ${JSON.stringify(art.title)}, w = ${W}, h = ${H}, fps = ${fps},
	palette = "${palette.toString("base64")}",
	loopFrames = ${flat.length ? LF : 1}, loops = { ${loopSpec.join(", ")} },
	takes = {
${spec.join("\n")}
	},
}`;
  const id2 = dir.replace(/\/out$/, "").split("/").at(-1), file = join(dir, `${id2}.rbxmx`);
  writeFileSync(file, `<roblox version="4"><Item class="Folder" referent="ROOT"><Properties><string name="Name">${id2}</string></Properties>${mod("Player", readFileSync(player, "utf8"))}${mod("Info", info)}<Item class="Folder" referent="DATA"><Properties><string name="Name">Data</string></Properties>${items.join("")}</Item></Item></roblox>`);
  if (process.env.STUDIO_DUMP) writeFileSync(process.env.STUDIO_DUMP, Buffer.concat(takes.flatMap((t) => t.f.map((q) => {
    const b = Buffer.alloc(N2 * 4), light = q.flash / 255;
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
      const c = to[q.c[q.f[Math.min(H - 1, Math.max(0, y + q.dy)) * W + Math.min(W - 1, Math.max(0, x + q.dx))]]] * 4;
      for (let i = 0; i < 3; i++) {
        const v = palette[c + i];
        b[k * 4 + i] = q.flash ? Math.floor(v + (255 - v) * light + 0.5) : v;
      }
      b[k * 4 + 3] = 255;
    }
    return b;
  }))));
  const mb = (b) => b / 1048576, sec = frames / fps, rate = mb(bytes) / sec * 60;
  console.log(`${file}
${sec.toFixed(0)} \u0441, ${takes.filter((t) => !t.tap).length} \u043A\u0443\u0441\u043A\u043E\u0432${takes.some((t) => t.tap) ? " \u0438 \u043A\u0430\u0441\u0430\u043D\u0438\u0435" : ""}, ${fps} \u043A/\u0441, \u0446\u0432\u0435\u0442\u043E\u0432 ${seen.length}; \u0432\u0435\u0441\u0438\u0442 ${mb(bytes + base).toFixed(1)} \u041C\u0411: \u0444\u043E\u043D ${mb(base).toFixed(1)} \u043E\u0434\u0438\u043D \u0440\u0430\u0437, \u043C\u0438\u043D\u0443\u0442\u0430 ${rate.toFixed(1)} \u041C\u0411${flat.length ? `; \u0444\u043E\u043D\u043E\u043C \u0437\u0430\u043A\u0440\u044B\u0442\u043E ${(100 * shown / frames / N2).toFixed(0)}% \u044D\u043A\u0440\u0430\u043D\u0430` : ""}`);
  if (rate > 4) warn.push("\u0442\u044F\u0436\u0435\u043B\u043E: \u0431\u043E\u043B\u044C\u0448\u0435 4 \u041C\u0411 \u043D\u0430 \u043C\u0438\u043D\u0443\u0442\u0443. \u0412\u0435\u0441\u0438\u0442 \u0442\u043E, \u0447\u0442\u043E \u0448\u0435\u0432\u0435\u043B\u0438\u0442\u0441\u044F: \u043A\u0430\u0447\u0430\u043D\u0438\u0435 \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D \u043A\u043B\u0430\u0434\u0438 \u0432 loop, \u0442\u0440\u044F\u0441\u043A\u0443 \u0438 \u0432\u0441\u043F\u044B\u0448\u043A\u0443 \u2014 \u0432 shift \u0438 flash");
  for (const w of warn) console.log("\u26A0 " + w);
}
