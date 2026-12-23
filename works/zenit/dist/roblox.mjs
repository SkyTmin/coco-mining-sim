// tools/studio/roblox.ts
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { constants, zstdCompress } from "node:zlib";

// works/zenit/src/look.ts
var LOOK = {
  w: 448,
  h: 392,
  tilt: 0.24,
  dist: 300,
  zoom: 562.5,
  target: [0, 0, 0],
  cy: 342,
  light: [0.56, 0.4, 0.73],
  steps: [-0.28, 0.22, 0.66],
  edge: 6
};

// works/zenit/engine/math.ts
var hyp = (a, b, c2 = 0) => Math.sqrt(a * a + b * b + c2 * c2);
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

// works/zenit/engine/camera.ts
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
function groundAt(sx, sy) {
  const r = ray(sx, sy);
  if (r[2] > -0.02) return null;
  const t = -CAM[2] / r[2];
  return [CAM[0] + r[0] * t, CAM[1] + r[1] * t, 0];
}
var L = norm(LOOK.light);

// works/zenit/engine/shapes.ts
function sd(p, x, y, z) {
  let v = sd0(p, x, y, z);
  if (p.cuts && p.m) {
    const q = inv(p.m, [x - p.c[0], y - p.c[1], z - p.c[2]]);
    for (const c2 of p.cuts) v = Math.max(v, dot(q, c2.n) - c2.d);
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
  const f3 = dx * m.f[0] + dy * m.f[1] + dz * m.f[2];
  const s2 = dx * m.s[0] + dy * m.s[1] + dz * m.s[2];
  const u = dx * m.u[0] + dy * m.u[1] + dz * m.u[2];
  if (p.t === 0) {
    const r = p.r;
    const a = f3 / r[0], b = s2 / r[1], c2 = u / r[2];
    const k0 = Math.sqrt(a * a + b * b + c2 * c2);
    const a2 = a / r[0], b2 = b / r[1], c22 = c2 / r[2];
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c22 * c22);
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
  }
  return p.fn(f3, s2, u);
}

// works/zenit/engine/draw.ts
var Px = class {
  data = new Uint8ClampedArray(W * H * 4);
  z = new Float32Array(W * H);
  obj = new Uint8Array(W * H);
  // 0 — фон
  ol = new Uint8Array(W * H * 3);
  // цвет контура предмета
  set(x, y, c2) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    this.data[i] = c2[0];
    this.data[i + 1] = c2[1];
    this.data[i + 2] = c2[2];
    this.data[i + 3] = 255;
  }
  blend(x, y, c2, a) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) this.data[i + k] = mix(this.data[i + k], c2[k], a);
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
  const a = FL, n2 = list.length;
  for (let i = 0, o = 0; i < n2; i++, o += ST) {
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
      const f3 = ex * a[o + 6] + ey * a[o + 7] + ez * a[o + 8], s2 = ex * a[o + 9] + ey * a[o + 10] + ez * a[o + 11], u = ex * a[o + 12] + ey * a[o + 13] + ez * a[o + 14];
      const k0 = Math.sqrt(f3 * f3 + s2 * s2 + u * u), fa = f3 * a[o + 15], sa = s2 * a[o + 16], ua = u * a[o + 17];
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
function draw(px2, prims, id2, outline, sm4, mask, side = 0) {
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
      let nr = 1e9, fr3 = 0;
      for (const s2 of sc) if (hyp(s2.x - mx, s2.y - my) < s2.r + TS * 0.72 && list.length < 399) {
        pack(s2.p, list.length * ST);
        list.push(s2.p);
        nr = Math.min(nr, s2.n - s2.p.br - s2.p.k);
        fr3 = Math.max(fr3, s2.n + s2.p.br + s2.p.k);
      }
      if (!list.length) continue;
      nr *= 0.99;
      const cr = ray(mx, my);
      let near2 = false;
      for (let n2 = 0; n2 < 40 && nr < fr3; n2++) {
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
          const end = fr3;
          let hit = false;
          for (let n3 = 0; n3 < 34 && t < end; n3++) {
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
          const e2 = 0.8;
          const a = map(p[0] + e2, p[1] - e2, p[2] - e2), b = map(p[0] - e2, p[1] - e2, p[2] + e2);
          const c2 = map(p[0] - e2, p[1] + e2, p[2] - e2), g = map(p[0] + e2, p[1] + e2, p[2] + e2);
          const n2 = norm([a - b - c2 + g, -a - b + c2 + g, -a + b - c2 + g]);
          px2.z[i] = t;
          px2.obj[i] = id2;
          let ramp = m.mat;
          let flat2 = null;
          if (m.dec) {
            const q = m.m ? inv(m.m, sub(p, m.c)) : p;
            const res = m.dec(q, n2, p);
            if (res) {
              if (typeof res[0] === "number") flat2 = res;
              else ramp = res;
            }
          }
          let col;
          if (flat2) col = flat2;
          else {
            let l = dot(n2, L);
            if (m.flat) l = -dot(n2, r) * 1.3 - 0.2;
            else if (l > 0) {
              const o2 = add(p, n2, 2.4);
              if (sm4 && sm4.hit(o2[0], o2[1], o2[2], 2.6)) l = Math.min(l, 0.05);
            }
            let k = l > S3 ? 3 : l > S2 ? 2 : l > S1 ? 1 : 0;
            if (k === 0 && n2[2] < -0.55 && p[2] < 40) k = 1;
            col = ramp[k];
            if (ramp[4] && l > 0.2) {
              const hv = norm([L[0] - r[0], L[1] - r[1], L[2] - r[2]]);
              if (dot(hv, n2) > 0.972) col = ramp[4];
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
function shadows(px2, sm4, mul2, dark2, mask, side = 0) {
  for (let i = 0; i < W * H; i++) {
    if (mask && mask[i] !== side) continue;
    const gx = GND[i * 2];
    if (gx !== gx || !sm4.hit(gx, GND[i * 2 + 1], 0.1, 0.5)) continue;
    dark2[i] = 1;
    const d = i * 4;
    px2.data[d] *= mul2[0];
    px2.data[d + 1] *= mul2[1];
    px2.data[d + 2] *= mul2[2];
  }
}

// works/zenit/engine/light.ts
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
    const T = 8, half = T * SC * 0.72;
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

// works/zenit/engine/frame.ts
var sm = new ShadowMap();
var dark = new Uint8Array(W * H);
function compose(S5, px2, mode = "full", parts = []) {
  px2.z.fill(1e9);
  px2.obj.fill(0);
  dark.fill(0);
  const bs = S5.bodies();
  if (mode !== "draw") S5.back(px2);
  sm.build(bs.flatMap((b) => b.prims));
  if (mode !== "draw") shadows(px2, sm, S5.shade, dark);
  if (mode !== "merge") bs.forEach((b, i) => b.prims.length && draw(px2, b.prims, 1 + i % 255, b.ink, sm));
  if (mode === "draw") return;
  if (mode === "merge") merge(px2, parts);
  outlines(px2);
  S5.front?.(px2, dark);
}
var tmp = new Uint32Array(W * H);
function merge(px2, parts) {
  const to = new Uint32Array(px2.data.buffer);
  parts.forEach((p, k) => {
    const from = new Uint32Array(p.data.buffer, p.data.byteOffset);
    for (let y = 0; y < H; y++) {
      if ((y >> 2) % parts.length !== k) continue;
      for (let i = y * W, e2 = i + W; i < e2; i++) if (p.obj[i]) {
        to[i] = from[i];
        px2.z[i] = p.z[i];
        px2.obj[i] = p.obj[i];
        for (let c2 = i * 3; c2 < i * 3 + 3; c2++) px2.ol[c2] = p.ol[c2];
      }
    }
  });
}

// works/zenit/engine/rig.ts
var F3 = class _F3 {
  constructor(o, f3, s2, u) {
    this.o = o;
    this.f = f3;
    this.s = s2;
    this.u = u;
  }
  static yaw(a, o = [0, 0, 0]) {
    const c2 = Math.cos(a), s2 = Math.sin(a);
    return new _F3(o, [c2, s2, 0], [-s2, c2, 0], [0, 0, 1]);
  }
  p(f3, s2, u) {
    const o = this.o, F4 = this.f, S5 = this.s, U2 = this.u;
    return [o[0] + F4[0] * f3 + S5[0] * s2 + U2[0] * u, o[1] + F4[1] * f3 + S5[1] * s2 + U2[1] * u, o[2] + F4[2] * f3 + S5[2] * s2 + U2[2] * u];
  }
  v(f3, s2, u) {
    const F4 = this.f, S5 = this.s, U2 = this.u;
    return [F4[0] * f3 + S5[0] * s2 + U2[0] * u, F4[1] * f3 + S5[1] * s2 + U2[1] * u, F4[2] * f3 + S5[2] * s2 + U2[2] * u];
  }
  at(f3, s2, u) {
    return new _F3(this.p(f3, s2, u), this.f, this.s, this.u);
  }
  /** Нос вниз. */
  pitch(a) {
    const c2 = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, lin(this.f, c2, this.u, -i), this.s, lin(this.u, c2, this.f, i));
  }
  /** Верх уходит вправо. */
  roll(a) {
    const c2 = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, this.f, lin(this.s, c2, this.u, -i), lin(this.u, c2, this.s, i));
  }
  /** Поворот вокруг своей вертикали. */
  turn(a) {
    const c2 = Math.cos(a), i = Math.sin(a);
    return new _F3(this.o, lin(this.f, c2, this.s, i), lin(this.s, c2, this.f, -i), this.u);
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
  ell(F4, c2, r, m, cut) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: F4.p(c2[0], c2[1], c2[2]), a: [lin(F4.f, r[0]), lin(F4.s, r[1]), lin(F4.u, r[2])], m, cut });
    return this;
  }
  ball(c2, r, m) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: c2, a: [[r, 0, 0], [0, r, 0], [0, 0, r]], m });
    return this;
  }
  cap(a, b, r0, r1, m, ref) {
    if (!this.dry) this.prims.push({ k: 1, t: this.tag, a, b, r0, r1, m, ref: ref ?? this.face });
    return this;
  }
  /** Грань. nn — нормали углов: тогда соседние грани светятся плавно, как ткань. two — изнанка. */
  poly(pts, m, bias = 0, nn, two2, uv, g) {
    if (pts.length >= 3 && !this.dry && !this.thin) this.prims.push({ k: 2, t: this.tag, pts, m, bias, nn, two: two2, uv, g });
    return this;
  }
  /** Номер цельной поверхности: между её гранями линий нет. */
  skin = 0;
  spike(b, d, l, w, m, n2 = 4, tw = 0) {
    const D2 = norm(d), ref = Math.abs(D2[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(D2, ref)), e2 = cross(D2, e1), tip = add(b, D2, l), ring = [];
    for (let i = 0; i < n2; i++) {
      const a = tw + i / n2 * Math.PI * 2;
      ring.push(add(add(b, e1, Math.cos(a) * w), e2, Math.sin(a) * w));
    }
    for (let i = 0; i < n2; i++) this.poly([ring[i], ring[(i + 1) % n2], tip], m);
    return this;
  }
  dot(p, c2, glow2 = 0, s2 = 1, bias = 0.6) {
    if (!this.dry && !this.thin) this.prims.push({ k: 3, t: this.tag, p, c: c2, glow: glow2, s: s2, bias });
    return this;
  }
  line(a, b, c2, glow2 = 0, bias = 0.3, w = 1) {
    if (!this.dry && !this.thin) this.prims.push({ k: 4, t: this.tag, a, b, c: c2, glow: glow2, bias, w });
    return this;
  }
  explode(k, c2, seed2, spd = 10, grav = 26, from = 0, shrink = 0.5) {
    if (k <= 0) return this;
    const rnd = (i, s2) => {
      const v = Math.sin(i * 127.1 + s2 * 311.7 + seed2 * 74.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (let i = from; i < this.prims.length; i++) {
      const q = this.prims[i], mid3 = q.k === 0 ? q.c : q.k === 1 || q.k === 4 ? mixV(q.a, q.b, 0.5) : q.k === 3 ? q.p : lin(q.pts.reduce((s2, p) => add(s2, p), [0, 0, 0]), 1 / q.pts.length);
      const d = norm(add(add(mid3, c2, -1), [(rnd(i, 1) - 0.5) * 6, (rnd(i, 2) - 0.5) * 6, rnd(i, 3) * 4])), v = spd * (0.6 + rnd(i, 4) * 0.8);
      let o = [d[0] * v * k, d[1] * v * k, d[2] * v * k + v * 0.6 * k - grav * k * k];
      if (mid3[2] + o[2] < 0.6) o = [o[0], o[1], 0.6 - mid3[2]];
      const sk = 1 - shrink * k, mv = (p) => add(add(mid3, add(p, mid3, -1), sk), o);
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
function mapRig(r, pt2, k) {
  const o = pt2([0, 0, 0]), v = (a) => add(pt2(a), o, -1);
  for (const p of r.prims) {
    if (p.k === 0) {
      p.c = pt2(p.c);
      p.a = [v(p.a[0]), v(p.a[1]), v(p.a[2])];
    } else if (p.k === 1) {
      p.a = pt2(p.a);
      p.b = pt2(p.b);
      p.r0 *= k;
      p.r1 *= k;
      p.ref = v(p.ref);
    } else if (p.k === 2) p.bias *= k;
    else if (p.k === 3) {
      p.p = pt2(p.p);
      p.s *= k;
      p.bias *= k;
    } else {
      p.a = pt2(p.a);
      p.b = pt2(p.b);
      p.w *= k;
      p.bias *= k;
    }
  }
  for (const h of r.hulls) {
    h.a = pt2(h.a);
    h.b = pt2(h.b);
    h.r0 *= k;
    h.r1 *= k;
  }
  const mark = ++stamp, one2 = (q, n2) => {
    q[0] = n2[0];
    q[1] = n2[1];
    q[2] = n2[2];
    q[3] = mark;
  };
  for (const p of r.prims) if (p.k === 2) {
    for (const q of p.pts) if (q[3] !== mark) one2(q, pt2(q));
    if (p.nn) {
      for (const q of p.nn) if (q[3] !== mark) one2(q, norm(v(q)));
    }
  }
  if (r.eye) r.eye = pt2(r.eye);
  r.face = v(r.face);
  if (r.clipZ !== void 0) r.clipZ = pt2([0, 0, r.clipZ])[2];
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
  const a = project([CAM[0], CAM[1] - 100, CAM[2]]), n2 = [RAY[mid], RAY[mid + 1], RAY[mid + 2]];
  return n2;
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
        const u = dot(q, LS2), v = dot(q, LU2), R2 = p.k === 0 ? Math.max(len(p.a[0]), len(p.a[1]), len(p.a[2])) : p.k === 1 ? Math.max(p.r0, p.r1) : 0;
        u0 = Math.min(u0, u - R2);
        u1 = Math.max(u1, u + R2);
        v0 = Math.min(v0, v - R2);
        v1 = Math.max(v1, v + R2);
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
          let b = 0, c2 = -1;
          for (let i = 0; i < 3; i++) {
            const q = gu[i] * du + gv[i] * dv;
            b += q * gw[i];
            c2 += q * q;
          }
          const D2 = b * b - a2 * c2;
          if (D2 < 0) continue;
          const w = cw + (-b + Math.sqrt(D2)) / a2, k = y * SN2 + x;
          if (w > z[k]) z[k] = w;
        }
      } else if (p.k === 1) {
        const au = dot(p.a, LS2), av = dot(p.a, LU2), aw = dot(p.a, L), bu = dot(p.b, LS2) - au, bv = dot(p.b, LU2) - av, bw = dot(p.b, L) - aw, L22 = bu * bu + bv * bv, R2 = Math.max(p.r0, p.r1);
        for (let y = Math.max(0, Math.floor((Math.min(av, av + bv) - R2 - this.oy) / s2)); y <= Math.min(SN2 - 1, (Math.max(av, av + bv) + R2 - this.oy) / s2); y++) for (let x = Math.max(0, Math.floor((Math.min(au, au + bu) - R2 - this.ox) / s2)); x <= Math.min(SN2 - 1, (Math.max(au, au + bu) + R2 - this.ox) / s2); x++) {
          const du = this.ox + (x + 0.5) * s2 - au, dv = this.oy + (y + 0.5) * s2 - av;
          let t = L22 > 1e-6 ? (du * bu + dv * bv) / L22 : 0;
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
function tri(a, b, c2, ox, oy, s2, w, h, f3) {
  const ax = (a[0] - ox) / s2, ay = (a[1] - oy) / s2, bx = (b[0] - ox) / s2, by = (b[1] - oy) / s2, cx = (c2[0] - ox) / s2, cy = (c2[1] - oy) / s2, D2 = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (Math.abs(D2) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px2 = x + 0.5 - ax, py = y + 0.5 - ay, u = (px2 * (cy - ay) - (cx - ax) * py) / D2, v = ((bx - ax) * py - px2 * (by - ay)) / D2;
    if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    f3(x, y, a[2] + (b[2] - a[2]) * u + (c2[2] - a[2]) * v, u, v);
  }
}
var CUT4 = [-0.08, 0.32, 0.74];
var CUT5 = [-0.16, 0.14, 0.46, 0.8];
var CUT6 = [-0.24, 0, 0.27, 0.54, 0.84];
var tone = (T, l) => {
  const C2 = T.length === 4 ? CUT4 : T.length === 5 ? CUT5 : CUT6;
  let k = 0;
  while (k < C2.length && l > C2[k]) k++;
  return T[k];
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
  const shade = (m, n2, q, p, fu, fv, sd2, back) => {
    const g = m.glow ?? 0;
    let l = dot(n2, L) + (m.bias ?? 0) + back;
    if (g < 0.5 && l > -0.1 && sh2?.hit(p[0] + n2[0] * 0.7, p[1] + n2[1] * 0.7, p[2] + n2[2] * 0.7, 1.6)) l = Math.min(l * 0.55 + 0.02, 0.36);
    if (m.rim) {
      const e2 = -dot(n2, camF);
      if (e2 < 0.4 && n2[0] * 0.5 + n2[1] * -0.45 + n2[2] * 0.74 > 0.52) return m.rim;
    }
    if (m.pat) {
      const c2 = m.pat(q, l, n2);
      if (c2) return c2;
    }
    const T = m.alt?.(q, p) ?? m.T;
    if (m.flat !== void 0) return T[m.flat];
    if (m.fur) l += lock(fu / m.fur, fv / (m.fur * 0.72), sd2) * 0.46;
    else if (m.grain) l += (hs(Math.floor(fu / m.grain), Math.floor(fv / m.grain) + sd2) - 0.5) * 0.34;
    if (m.spec && l > 0.5 && dot(n2, HALF) > 0.965) return [255, 255, 255];
    return tone(T, l);
  };
  const put = (i, t, k, c2, g, p) => {
    if (tint) c2 = tint(c2, p, g);
    zb[i] = t;
    id[i] = k;
    const o = i * 3;
    col[o] = c2[0];
    col[o + 1] = c2[1];
    col[o + 2] = c2[2];
    gl[i] = g * 255;
  };
  const P3 = [0, 0, 0];
  r.prims.forEach((q, k) => {
    if (q.k === 2 && q.g) skinM[q.g] = q.m;
    if (q.k === 0) {
      mats.push(q.m);
      const [A, B, C2] = q.a, c2 = project(q.c), K3 = c2[3] * 1.06;
      if (c2[2] < 8) return;
      const ex = Math.hypot(A[0], B[0], C2[0]) * K3 + 1, ey = Math.hypot(dot(A, UP), dot(B, UP), dot(C2, UP)) * K3 + 1, x0 = Math.max(0, Math.floor(c2[0] - ex)), x1 = Math.min(W - 1, Math.ceil(c2[0] + ex)), y0 = Math.max(0, Math.floor(c2[1] - ey)), y1 = Math.min(H - 1, Math.ceil(c2[1] + ey));
      if (x0 > x1 || y0 > y1) return;
      const ia = 1 / (dot(A, A) || 1e-9), ib = 1 / (dot(B, B) || 1e-9), ic = 1 / (dot(C2, C2) || 1e-9), o = add(CAM, q.c, -1), oa = dot(o, A) * ia, ob = dot(o, B) * ib, oc = dot(o, C2) * ic, cc = oa * oa + ob * ob + oc * oc - 1, la = 1 / Math.sqrt(ia), lb = 1 / Math.sqrt(ib), lc = 1 / Math.sqrt(ic), g = q.m.glow ?? 0;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], da = (r0 * A[0] + r1 * A[1] + r2 * A[2]) * ia, db = (r0 * B[0] + r1 * B[1] + r2 * B[2]) * ib, dc = (r0 * C2[0] + r1 * C2[1] + r2 * C2[2]) * ic;
        const a = da * da + db * db + dc * dc, b = oa * da + ob * db + oc * dc, D22 = b * b - a * cc;
        if (D22 < 0) continue;
        const s2 = Math.sqrt(D22);
        let t = (-b - s2) / a;
        if (t >= zb[i]) continue;
        let Q = [oa + da * t, ob + db * t, oc + dc * t], bk = 0;
        if (q.cut && q.cut(Q)) {
          t = (-b + s2) / a;
          Q = [oa + da * t, ob + db * t, oc + dc * t];
          if (q.cut(Q) || t >= zb[i]) continue;
          bk = -0.35;
        }
        P3[0] = CAM[0] + r0 * t;
        P3[1] = CAM[1] + r1 * t;
        P3[2] = CAM[2] + r2 * t;
        if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
        let n2 = norm([Q[0] * A[0] * ia + Q[1] * B[0] * ib + Q[2] * C2[0] * ic, Q[0] * A[1] * ia + Q[1] * B[1] * ib + Q[2] * C2[1] * ic, Q[0] * A[2] * ia + Q[1] * B[2] * ib + Q[2] * C2[2] * ic]);
        if (bk) n2 = [-n2[0], -n2[1], -n2[2]];
        const an = q.m.fur || q.m.grain ? Math.atan2(Q[1], Q[0]) : 0;
        put(i, t, k, shade(q.m, n2, Q, P3, -Math.asin(Q[2] < -1 ? -1 : Q[2] > 1 ? 1 : Q[2]) * lc, an * (la + lb) * 0.5 * Math.sqrt(Math.max(0.08, 1 - Q[2] * Q[2])), k % 97, bk), g, P3);
      }
      X0 = Math.min(X0, x0);
      X1 = Math.max(X1, x1);
      Y0 = Math.min(Y0, y0);
      Y1 = Math.max(Y1, y1);
    } else if (q.k === 1) {
      mats.push(q.m);
      const a = project(q.a), b = project(q.b);
      if (a[2] < 8 || b[2] < 8) return;
      const ra = q.r0 * a[3], rb = q.r1 * b[3], R2 = Math.max(ra, rb) + 1, x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - R2)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + R2)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - R2)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + R2));
      if (x0 > x1 || y0 > y1) return;
      const bx = b[0] - a[0], by = b[1] - a[1], L22 = bx * bx + by * by, g = q.m.glow ?? 0, d = add(q.b, q.a, -1), ln = len(d), u = norm(d), f3 = norm(add(q.ref, u, -dot(q.ref, u))), s2 = cross(u, f3), need = q.m.pat || q.m.fur || q.m.grain, rm = (q.r0 + q.r1) / 2;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5 - a[0], cy = y + 0.5 - a[1];
        let t = L22 > 1e-6 ? (cx * bx + cy * by) / L22 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const rr = ra + (rb - ra) * t;
        if (rr <= 0.12) continue;
        const ox = cx - bx * t, oy = cy - by * t, d2 = ox * ox + oy * oy;
        if (d2 > rr * rr && !(rr < 0.62 && d2 < 0.3)) continue;
        const nx = ox / rr, ny = oy / rr, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), R3 = q.r0 + (q.r1 - q.r0) * t, dep = a[2] + (b[2] - a[2]) * t - nz * R3, i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], T = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]);
        if (T >= zb[i]) continue;
        P3[0] = CAM[0] + r0 * T;
        P3[1] = CAM[1] + r1 * T;
        P3[2] = CAM[2] + r2 * T;
        if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
        const n2 = norm([nx - camF[0] * nz - UP[0] * ny, -camF[1] * nz - UP[1] * ny, -camF[2] * nz - UP[2] * ny]);
        let Q = [t, 0, 0], ang = 0;
        if (need) {
          Q = [t, dot(n2, s2), dot(n2, f3)];
          ang = Math.atan2(Q[1], Q[2]);
        }
        put(i, T, k, shade(q.m, n2, Q, P3, t * ln, ang * rm, k % 97, 0), g, P3);
      }
      X0 = Math.min(X0, x0);
      X1 = Math.max(X1, x1);
      Y0 = Math.min(Y0, y0);
      Y1 = Math.max(Y1, y1);
    } else if (q.k === 2) {
      mats.push(q.m);
      const p = q.pts;
      let n2 = [0, 0, 0];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        n2[0] += (a[1] - b[1]) * (a[2] + b[2]);
        n2[1] += (a[2] - b[2]) * (a[0] + b[0]);
        n2[2] += (a[0] - b[0]) * (a[1] + b[1]);
      }
      n2 = norm(n2);
      if (q.nn && dot(n2, add(q.nn[0], q.nn[1])) < 0) n2 = [-n2[0], -n2[1], -n2[2]];
      const face = dot(n2, add(p[0], CAM, -1)) < 0;
      if (!face && q.g && q.nn && !q.two) return;
      const m = !face && q.two ? q.two : q.m, sg = face ? 1 : -1, bk = !face && !q.nn && !q.two ? -0.1 : 0, g = m.glow ?? 0, s2 = p.map((v) => project(v));
      if (s2.some((v) => v[2] < 8)) return;
      for (let j = 1; j + 1 < p.length; j++) {
        const T = [s2[0], s2[j], s2[j + 1]], wp = [p[0], p[j], p[j + 1]], wn = q.nn ? [q.nn[0], q.nn[j], q.nn[j + 1]] : null;
        tri([T[0][0], T[0][1], 1 / T[0][2]], [T[1][0], T[1][1], 1 / T[1][2]], [T[2][0], T[2][1], 1 / T[2][2]], 0, 0, 1, W, H, (x, y, iz, uu, vv) => {
          if (n0 > 1 && !row(y)) return;
          const i = y * W + x, dep = 1 / iz, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], t = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]) - q.bias;
          if (t >= zb[i]) return;
          P3[0] = CAM[0] + r0 * t;
          P3[1] = CAM[1] + r1 * t;
          P3[2] = CAM[2] + r2 * t;
          if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) return;
          let nn = sg > 0 ? n2 : [-n2[0], -n2[1], -n2[2]];
          if (wn) {
            const a = 1 - uu - vv;
            nn = norm([(wn[0][0] * a + wn[1][0] * uu + wn[2][0] * vv) * sg, (wn[0][1] * a + wn[1][1] * uu + wn[2][1] * vv) * sg, (wn[0][2] * a + wn[1][2] * uu + wn[2][2] * vv) * sg]);
          }
          const w0 = 1 - uu - vv, uv = q.uv, fu = uv ? uv[0][0] * w0 + uv[j][0] * uu + uv[j + 1][0] * vv : P3[2], fv = uv ? uv[0][1] * w0 + uv[j][1] * uu + uv[j + 1][1] * vv : P3[0];
          put(i, t, q.g ? 2e4 + q.g : k, shade(m, nn, uv ? [fu, fv, 0] : [P3[0], P3[1], P3[2]], P3, fu, fv, 1, bk), g, P3);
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
      const w = q.k === 3 ? Math.max(0.5, q.s * a[3] / 2) : Math.max(0.5, q.w * a[3] / 2), n2 = q.k === 3 ? 0 : Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))), wi = Math.ceil(w - 0.5);
      for (let j = 0; j <= n2; j++) {
        const t = n2 ? j / n2 : 0, X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, dep = a[2] + (b[2] - a[2]) * t - q.bias;
        for (let v = -wi; v <= wi; v++) for (let u = -wi; u <= wi; u++) {
          const x = Math.floor(X + u), y = Math.floor(Y + v);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          if (w <= 0.75 ? u || v : (x + 0.5 - X) ** 2 + (y + 0.5 - Y) ** 2 > w * w) continue;
          const i = y * W + x, T = dep / (RAY[i * 3] * camF[0] + RAY[i * 3 + 1] * camF[1] + RAY[i * 3 + 2] * camF[2]);
          if (T >= zb[i]) continue;
          P3[0] = CAM[0] + RAY[i * 3] * T;
          P3[1] = CAM[1] + RAY[i * 3 + 1] * T;
          P3[2] = CAM[2] + RAY[i * 3 + 2] * T;
          if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
          put(i, T, k, q.c, q.glow, P3);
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
      const T = matOf(id[i]).T;
      D2[d] = T[1][0];
      D2[d + 1] = T[1][1];
      D2[d + 2] = T[1][2];
    } else if (ow[i] === 2) {
      const T = matOf(id[i]).T[0];
      D2[d] = T[0] * 0.62;
      D2[d + 1] = T[1] * 0.62;
      D2[d + 2] = T[2] * 0.68;
    } else {
      D2[d] = col[o];
      D2[d + 1] = col[o + 1];
      D2[d + 2] = col[o + 2];
    }
    D2[d + 3] = 255;
    col[o] = gl[i];
  }
}

// works/zenit/engine/old.ts
var reach = (socket, p) => ({ [`goal.${socket}.forward`]: p[0], [`goal.${socket}.right`]: p[1], [`goal.${socket}.up`]: p[2], [`goal.${socket}.weight`]: 1 });
function goalAt(q, socket, rest) {
  const k = `goal.${socket}.`, w = q[k + "weight"] ?? 0;
  if (w <= 0) return void 0;
  const t = [q[k + "forward"] / w, q[k + "right"] / w, q[k + "up"] / w];
  const m = Math.min(w, 1);
  return rest ? [mix(rest[0], t[0], m), mix(rest[1], t[1], m), mix(rest[2], t[2], m)] : t;
}
var toLocal = (b, p) => {
  const d = sub(p, b.o);
  return [b.f, b.s, b.u].map((a) => dot(a, d) / dot(a, a));
};
var everyday = { idle: { seconds: 3, loop: true }, walk: { seconds: 1, loop: true }, look: { seconds: 1.5 }, sleep: { seconds: 3, loop: true }, turn: { seconds: 4, loop: true }, happy: { seconds: 1.1 }, tired: { seconds: 1.5 }, hatch: { seconds: 1.5 } };
function ik(a, b, l1, l2, pole) {
  const d = sub(b, a), L3 = Math.min(len(d), l1 + l2 - 1e-3), u = norm(d), x = (l1 * l1 - l2 * l2 + L3 * L3) / (2 * L3 || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = add(pole, u, -dot(pole, u));
  if (len(p) < 1e-4) p = cross(u, [0, 0, 1]);
  p = norm(p);
  return add(add(a, u, x), p, h);
}
var hash = (a, b, c2 = 0) => {
  let h = a * 374761393 + b * 668265263 + c2 * 1274126177 >>> 0;
  h = Math.imul(h ^ h >>> 13, 1274126177) >>> 0;
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};

// works/zenit/engine/pen.ts
var K = 0.765;
var TAU = Math.PI * 2;
var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var memo = /* @__PURE__ */ new Map();
var rgb = (c2) => {
  let v = memo.get(c2);
  if (!v) {
    const h = c2.length === 4 ? "#" + c2[1] + c2[1] + c2[2] + c2[2] + c2[3] + c2[3] : c2;
    v = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    if (v.some(Number.isNaN)) throw Error("\u0446\u0432\u0435\u0442 " + c2);
    memo.set(c2, v);
  }
  return v;
};
var Pen = class {
  /** oy, sy: земля лежит положе, чем в старой картине, — высоты сжаты к линии ног. add — свет складывается. mask: рисовать только здесь. */
  constructor(px2, oy = 0, sy = 1, add3 = false, mask) {
    this.px = px2;
    this.oy = oy;
    this.sy = sy;
    this.add = add3;
    this.mask = mask;
  }
  c = [0, 0, 0];
  a = 1;
  col(c2, a = 1) {
    this.c = rgb(c2);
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
  /** Точка закрыта вещью, которая стоит ближе к зрителю, чем занятие. */
  hide;
  /** Куда сдвинута сцена: занятие нарисовано для исходного места, а герой сейчас глубже или ближе. Масштаб и сдвиг в старых точках. */
  view = [1, 0, 0];
  X(x) {
    return (x * this.view[0] + this.view[1]) * K;
  }
  Y(y) {
    return ((this.oy + (y - this.oy) * this.sy) * this.view[0] + this.view[2]) * K;
  }
  /** Точка новой картины. */
  at(x, y) {
    if (this.mute || x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (this.mask && !this.mask(i) || this.hide?.(i)) return;
    let a = this.a;
    if (a < 1 && !this.soft) {
      a = Math.floor(a * 4 + (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 4;
      if (a <= 0) return;
    }
    const o = i * 4, d = this.px.data, c2 = this.c;
    if (this.add) {
      d[o] += c2[0] * a;
      d[o + 1] += c2[1] * a;
      d[o + 2] += c2[2] * a;
    } else if (a >= 1) {
      d[o] = c2[0];
      d[o + 1] = c2[1];
      d[o + 2] = c2[2];
    } else {
      d[o] += (c2[0] - d[o]) * a;
      d[o + 1] += (c2[1] - d[o + 1]) * a;
      d[o + 2] += (c2[2] - d[o + 2]) * a;
    }
  }
  /** Новые точки внутри прямоугольника старых координат. */
  rect(x, y, w, h) {
    if (this.mute) return;
    const x0 = Math.max(0, Math.round(this.X(x))), x1 = Math.min(W, Math.max(x0 + 1, Math.round(this.X(x + w)))), y0 = Math.max(0, Math.round(this.Y(y))), y1 = Math.min(H, Math.max(y0 + 1, Math.round(this.Y(y + h))));
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) this.at(u, v);
  }
  span(x, y, w) {
    this.rect(x, y, w, 1);
  }
  dot(x, y, w = 1, h = 1) {
    this.rect(x, y, w, h);
  }
  line(x0, y0, x1, y1, keep2) {
    if (this.mute) return;
    let x = Math.round(this.X(x0) + 0.5), y = Math.round(this.Y(y0) + 0.5);
    const xe = Math.round(this.X(x1) + 0.5), ye = Math.round(this.Y(y1) + 0.5), dx = Math.abs(xe - x), dy = Math.abs(ye - y), sx = x < xe ? 1 : -1, sy = y < ye ? 1 : -1, flat2 = dx > dy;
    let e2 = dx - dy;
    for (let n2 = 0; n2 < 2400; n2++) {
      if (!keep2 || keep2(Math.floor(n2 / K))) {
        this.at(x, y);
        if (this.sy === 1) {
          if (flat2) this.at(x, y + 1);
          else this.at(x + 1, y);
        }
      }
      if (x === xe && y === ye) break;
      const e22 = 2 * e2;
      if (e22 > -dy) {
        e2 -= dy;
        x += sx;
      }
      if (e22 < dx) {
        e2 += dx;
        y += sy;
      }
    }
  }
  lineS(x0, y0, x1, y1, c2, a, sh2 = 0.5) {
    if (sh2 > 0) {
      this.col("#1d2130", a * sh2);
      this.line(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5);
    }
    this.col(c2, a);
    this.line(x0, y0, x1, y1);
  }
  /** Многоугольник: пары старых координат. */
  poly(q) {
    if (this.mute) return;
    const n2 = q.length / 2, X = [], Y = [];
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n2; i++) {
      X.push(this.X(q[i * 2]));
      const y = this.Y(q[i * 2 + 1]);
      Y.push(y);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    for (let v = Math.max(0, Math.floor(lo)); v <= Math.min(H - 1, Math.ceil(hi)); v++) {
      const c2 = v + 0.5, xs = [];
      for (let i = 0; i < n2; i++) {
        const j = (i + 1) % n2;
        if (Y[i] <= c2 && Y[j] > c2 || Y[j] <= c2 && Y[i] > c2) xs.push(X[i] + (c2 - Y[i]) / (Y[j] - Y[i]) * (X[j] - X[i]));
      }
      if (!xs.length) continue;
      const a = Math.max(0, Math.ceil(Math.min(...xs) - 0.5)), b = Math.min(W - 1, Math.floor(Math.max(...xs) - 0.5));
      for (let u = a; u <= b; u++) this.at(u, v);
    }
  }
  oval(x, y, rx, ry) {
    if (this.mute) return;
    const cx = this.X(x), cy = this.Y(y), a = rx * K * this.view[0], b = ry * K * this.sy * this.view[0];
    for (let v = Math.max(0, Math.floor(cy - b)); v <= Math.min(H - 1, Math.ceil(cy + b)); v++) {
      const q = 1 - ((v + 0.5 - cy) / b) ** 2;
      if (q <= 0) continue;
      const w = a * Math.sqrt(q);
      for (let u = Math.max(0, Math.ceil(cx - w - 0.5)); u <= Math.min(W - 1, Math.floor(cx + w - 0.5)); u++) this.at(u, v);
    }
  }
};
var progress = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
function fillPoly(p, q, _dither = false) {
  p.poly(q);
}
function ellFill(p, at2, rx, ry, c2, a) {
  if (a <= 0 || rx < 0.1 || ry < 0.1) return;
  p.col(c2, a);
  p.oval(at2[0], at2[1], rx, ry);
}
function oval(p, at2, rx, ry, c2, a, from = 0, to = TAU) {
  if (a <= 0 || rx < 0.1 || ry < 0.1) return;
  const n2 = Math.max(8, Math.ceil(Math.max(rx, ry) * (to - from) * 0.9));
  p.col(c2, a);
  let x = at2[0] + rx * Math.cos(from), y = at2[1] + ry * Math.sin(from);
  for (let i = 1; i <= n2; i++) {
    const q = from + (to - from) * i / n2, u = at2[0] + rx * Math.cos(q), v = at2[1] + ry * Math.sin(q);
    p.line(x, y, u, v);
    x = u;
    y = v;
  }
}
function star(p, cx, cy, r, n2, rot) {
  const k = K * p.view[0], R2 = Math.ceil(r * k) + 1, X = Math.round(p.X(cx)), Y = Math.round(p.Y(cy));
  for (let v = -R2; v <= R2; v++) for (let u = -R2; u <= R2; u++) {
    const d = Math.hypot(u, v) / k;
    if (d > r) continue;
    const s2 = Math.abs(Math.cos((Math.atan2(v, u) - rot) * n2 / 2)) ** 3;
    if (d <= r * (0.4 + 0.6 * s2)) p.at(X + u, Y + v);
  }
}

// works/zenit/src/keys.ts
var smooth = (x) => x * x * (3 - 2 * x);
function keyframer({ tracks: tracks2, lanes: lanes2 = {}, switches = /* @__PURE__ */ new Set(), linear = /* @__PURE__ */ new Set() }) {
  const value = (name, K3, f3) => {
    if (f3 <= K3[0][0]) return K3[0][1];
    const i = K3.findIndex(([t]) => t >= f3);
    if (i < 0) return K3[K3.length - 1][1];
    const [a, va] = K3[i - 1], [b, vb] = K3[i];
    if (switches.has(name)) return f3 >= b ? vb : va;
    const u = (f3 - a) / (b - a);
    return va + (vb - va) * (linear.has(name) ? u : smooth(u));
  };
  return (clip, t) => {
    const K3 = tracks2[clip];
    if (!K3) throw Error("\u043D\u0435\u0442 \u0441\u0446\u0435\u043D\u044B " + clip);
    const f3 = t * 24, i = K3.findIndex(([q]) => q >= f3);
    let p = {};
    if (i <= 0) p = { ...K3[i === 0 ? 0 : K3.length - 1][1] };
    else {
      const [a, A] = K3[i - 1], [b, B] = K3[i], u = smooth((f3 - a) / (b - a));
      for (const n2 of /* @__PURE__ */ new Set([...Object.keys(A), ...Object.keys(B)])) {
        const x = A[n2] ?? 0, y = B[n2] ?? 0;
        p[n2] = switches.has(n2) ? f3 >= b ? y : x : x * (1 - u) + y * u;
      }
    }
    for (const [n2, l] of Object.entries(lanes2[clip] ?? {})) p[n2] = value(n2, l, f3);
    return p;
  };
}
function somersault({ at: at2, air, dir: dir2 = -1, turns = 1, height, crouch, rest = 0 }) {
  const land = at2 + air;
  const spin = dir2 * turns * Math.PI * 2;
  const arc = [];
  for (let k = 0; k <= 4; k++) {
    const u = k / 4;
    arc.push([at2 + air * u, height * 4 * u * (1 - u)]);
  }
  return {
    // the turn starts a frame after the launch and is complete a frame before the landing
    pitch: [
      [at2, rest],
      [at2 + 1, rest],
      [land - 1, rest + spin],
      [land + 9, rest + spin]
    ],
    jump: [[at2 - 4, 0], ...arc, [land + 9, 0]],
    crouch: [
      [at2 - 4, 0],
      [at2 - 1, crouch],
      [at2 + 1, 0],
      [land, 0],
      [land + 2, crouch * 0.8],
      [land + 8, 0]
    ]
  };
}

// works/zenit/src/poses.ts
var HIP = 14;
var clips = {
  ...everyday,
  look: { seconds: 1.5 },
  fidget_a: { seconds: 2.5 },
  fidget_b: { seconds: 2.5 },
  happy: { seconds: 2 },
  "happy-f2": { seconds: 2 },
  trick: { seconds: 11 },
  trick_b: { seconds: 11.5 },
  trick_c: { seconds: 11.5 },
  phase: { seconds: 5 },
  "idle-f2": { seconds: 2, loop: true },
  "trick-f2": { seconds: 12 },
  "trick_b-f2": { seconds: 11.5 },
  "trick_c-f2": { seconds: 12 },
  calm: { seconds: 4.25 },
  show: { seconds: 7 },
  peek: { seconds: 4.5 },
  hatch: { seconds: 3 },
  sleep: { seconds: 3, loop: true },
  sleep_in: { seconds: 1.5 },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1.2 }
};
var TAU2 = Math.PI * 2;
var hand = (name, x, y, z) => reach("hand" + name, [x, y, z]);
var L2 = (x, y, z, lift = 0) => hand("L", x, y, HIP + z + lift);
var R = (x, y, z, lift = 0) => hand("R", x, y, HIP + z + lift);
var footL = (x, y, z) => reach("footL", [x, y, z]);
var footR = (x, y, z) => reach("footR", [x, y, z]);
var foreL = (x, y, z) => reach("foreL", [x, y, z]);
var foreR = (x, y, z) => reach("foreR", [x, y, z]);
var size = (x, y = x) => ({ sx: x - 1, sy: y - 1 });
var F2 = { form: 1, hover: 5, charge: 0.5 };
var f2 = (p) => ({ ...F2, ...p });
var asleep = { sleep: 1, blink: 1 };
var SWITCHES = /* @__PURE__ */ new Set(["hidden", "overAll", "blink", "noShadow", "egg", "mirrorsOn", "pearlDark"]);
var LINEAR = /* @__PURE__ */ new Set(["dx", "dy", "twist", "pitch", "gaitT", "dive"]);
var WIDE = { wingOpen: 1, wingBeat: 1.1 };
var braced = (p = {}) => ({ brace: 1, wingOpen: 0.8, fistR: 0.7, fistL: 0.7, ...p });
var beats = {
  look: { shade: 8, glance: 22 },
  fidget_a: { nibbles: [18, 24, 30], scale: 31, clink: 44 },
  fidget_b: { yawn: 12, flame: 14, ring: 22, slap: 44 },
  happy: { clap: 12, launch: 10, land: 30, ring: 34 },
  wake_startled: { flash: 8 },
  sleep_out: { stretch: 22 },
  hatch: { crack: 8, rock: [14, 32], burst: 38, gone: 43, wings: 46, puff: 54 },
  // Голова сверху [owner 22.11: a short neck, slow, the head turns]: the snout slides down under the frame, he looks
  // left, right, at us with his head on one side, grins, puffs smoke, and is pulled back up.
  peek: { flap: 5, gone: 9, hang: [23, 36], blink: 64, grin: 74, puff: 82, up: [92, 96], land: 100 },
  // Солнечный луч [rewritten 22.11, owner: "not clear"]: he rears and opens the wings to the sun, two gulps of light
  // fill the membranes; he wraps the wings round himself and the light runs into the pearl, which blazes; down on four,
  // a small sun in the jaws; the beam burns a sun sign into the dial in front of him — a circle, then eight rays; the
  // sign blazes and a pillar of sunlight bursts up out of the painting, he flinches back with the claws scraping; the
  // sign cools to dark glass while he shakes his head and watches; he walks up to it, sniffs, snorts a ring of smoke
  // and rears into the sun pose. The sign fades at the end.
  trick: { gulps: [20, 32], sun: [12, 40], wrap: [40, 54], flare: 52, aim: [54, 62], land: 56, shot: 62, circle: [62, 88], rays: [88, 108], off: 108, blaze: 112, pillar: [112, 132], scrape: [112, 126], shake: [128, 140], cool: [112, 200], walk: [170, 196], sniff: 204, snort: 214, pose: [226, 246], fade: [238, 256] },
  // К зениту: low on four, the tail a spring; the wrists vault him up (dust ring), the wings open at the top and beat
  // him out of the painting; far away a small dark shape crosses the sun, loops, becomes a spark; the spark grows into
  // a comet diving at the viewer, the huge wings and fire pass over the whole painting; he glides back in from the
  // upper left, lands hind feet first and slams the wrists down (shock ring, molten cracks), skids braced, rears and
  // roars at the sky under falling embers, leans at us with the wings spread and roars at the viewer, folds the wings and walks home on four.
  trick_b: { crouch: [0, 20], launch: 22, gone: 40, far: [40, 90], comet: [90, 100], pass: [100, 112], back: [112, 130], land: 130, roar: [140, 184], roarFront: 166, shake: [186, 198], walk: [206, 246], cool: [140, 262] },
  // Зеркала зенита [rewritten 22.11]: a tail strike raises three mirrors out of the hour marks; he rears with the pearl
  // to the sun and its light jumps pearl → A → B → C — but C is turned wrong and the beam burns the glass of the
  // painting; he looks at us (oops), swats C round with his tail, the beam climbs to the tip of the gnomon, which
  // ignites; the twelve hour marks light one after another round the dial; the ring closes, he roars to the sky, the
  // mirrors sink back, the marks glow and fade.
  trick_c: { strike: 8, rise: [8, 24], sun: 36, legs: [40, 43, 46], miss: 49, swat: 74, turn: [74, 84], apex: 84, hours: [88, 121], ring: 124, off: 134, sink: [140, 160], fade: [228, 262] },
  // Затмение: head to the sun, a roar on the hind legs; the moon slides over the sun; its shadow runs across the
  // scene, stars; he opens the wings and rises; totality at 56 (the pearl goes black, the claws spread); the scales
  // flip in a wave 60–90 (the claws clench); shock wave; flight.
  phase: { roar: [4, 20], moon: [6, 56], shadow: [20, 50], rise: [24, 50], total: 56, flip: [60, 90], wave: 92, flight: [92, 120] },
  calm: { moon: [12, 62], light: [16, 56], land: 67 },
  "happy-f2": { loop: [10, 34], roar: 36 },
  // Вихрь короны [rewritten 22.11, owner: "he just spins?"]: a storm cloud creeps over the black sun, its corona goes out
  // and his own light sinks; he growls, pulls six ribbons of corona out of the black sun in his chest and spins — one
  // slow turn, three faster (the whips lash the stone: silver arcs) — the whips rise into a funnel that reaches the
  // cloud and swirls it; at the dead stop the funnel bursts up and tears the cloud to rags, the sun's corona flares back
  // and his light with it; the whips wrap him by inertia, the wings burst open, he lunges at the glass and roars (the
  // corona ring hits the glass); he gives his ribbons to the sun, which blazes; the arcs cool.
  "trick-f2": { cloud: [6, 30], dim: 24, growl: 31, pull: [34, 42], whips: 44, turns: [44, 140], funnel: [76, 112], lashes: [], stop: 140, tear: [140, 176], sunBack: 142, lunge: [140, 150], ring: 146, back: [176, 200], release: 214, flare: 226, cool: [146, 270] },
  // Лунная тень: he looks at his shadow, stoops into it head first with the wings folded, the shadow races over the
  // floor (left, deep, right, to the viewer) leaving ripples, bursts at the bottom edge — he comes out huge over the
  // frame, darkness on the glass; breathes on the glass and draws a crescent in the fog with the claws of his near
  // wing-hand; a back somersault home, the shadow returns under him, the ripples and drops fade.
  "trick_b-f2": { look: [0, 22], pool: [4, 24], rise: 25, dive: 30, entry: 31, gone: 46, race: [48, 110], burst: 110, glass: [110, 150], breath: 126, draw: [134, 144], flip: [150, 176], home: 180, slap: 224, fade: [110, 260] },
  // Звездопад: stars break off the corona and drift down; he snatches them one by one with the hands at the wrists
  // (each catch stops that wing — he dips and rights himself with the other) and presses each to his chest, where they
  // fuse into a ball; he drops onto the dial on his hind legs with the ball in both hands, lifts it overhead, turns
  // with it, throws it up out of the painting with a downstroke that lifts him again; a flash, the starfall over the
  // whole picture, crystals on the stone; the last big star batted with the crescent at the viewer, it smashes on the
  // glass; the crystals go out.
  "trick_c-f2": { reach: [0, 30], catches: [34, 46, 58, 70, 82], ball: [30, 90], land: 90, overhead: [100, 120], throw: 122, flash: 128, fall: [128, 172], bat: 176, smash: 184, fade: [184, 270] },
  // Восход: a huge winged shadow sweeps over the empty dial with wind and dust, sweeps back shrinking; he drops from
  // above with open wings, lands hind feet first and slams both wrists down wide (ring, dust, cracks), rises on the
  // hind legs with the wings thrown wide, the pearl flares; a roar to the sun with a column of flame and a smoke
  // ring; the heraldic pose — reared, the wings raised behind his back — held still.
  show: { cross: [4, 18], shadow: [0, 30], scale: [22, 46], back: [30, 50], beat: [40, 52], descend: [52, 66], drop: 60, land: 66, rise: [72, 100], flare: 88, roar: [100, 130], ring: 124, pose: [132, 144], hold: 144 }
};
var STRIDE_PX = 41;
function walkHome(from, to, dx0, dx1, base, every = 8) {
  if (dx1 <= dx0) throw new Error("walkHome walks to the right (towards his facing turned side on)");
  const cycles = Math.abs(dx1 - dx0) / STRIDE_PX;
  const keys = [];
  for (let f3 = from; f3 <= to; f3 += every) {
    const u = (f3 - from) / (to - from);
    keys.push([f3, { ...base, yaw: -0.62, gait: 1, nod: (base.nod ?? 0) + 0.04 * Math.sin(u * cycles * TAU2 * 2) }]);
  }
  if (keys[keys.length - 1][0] !== to) keys.push([to, { ...base, yaw: -0.62, gait: 1 }]);
  return { keys, dx: [[from, dx0], [to, dx1]], gaitT: [[from, 0], [to, cycles]] };
}
function shakeHead(keys, from, to, step2, amp, base = {}) {
  for (let f3 = from, i = 0; f3 <= to; f3 += step2, i++) {
    const k = 1 - (f3 - from) / (to - from + step2);
    const s2 = i % 2 ? 1 : -1;
    keys.push([f3, { ...base, tilt: s2 * amp * k, gaze: (base.gaze ?? 0) + s2 * amp * 0.6 * k, tailSway: 0.3 * s2 * k }]);
  }
}
var SIGN = { cx: 86, cy: 16, rx: 36, ry: 14, rim: 1.1, tip: 1.6, rays: 8 };
function signProgress(frame) {
  const b = beats.trick;
  if (frame < b.shot || frame > b.off) return null;
  if (frame <= b.circle[1]) return 0.5 * (frame - b.shot) / (b.circle[1] - b.shot);
  return 0.5 + 0.5 * (frame - b.rays[0]) / (b.rays[1] - b.rays[0]);
}
function signPoint(u) {
  const { rx, ry, rim, tip, rays } = SIGN;
  if (u <= 0.5) {
    const a2 = Math.PI + u / 0.5 * TAU2;
    return [rx * Math.cos(a2), ry * Math.sin(a2)];
  }
  const v = Math.min(rays - 1e-6, (u - 0.5) / 0.5 * rays), i = Math.floor(v), w = v - i, step2 = TAU2 / rays, a0 = Math.PI + i * step2;
  const [a, r] = w < 0.5 ? [a0 + step2 * w, rim + (tip - rim) * (w / 0.5)] : [a0 + step2 * w, tip - (tip - rim) * ((w - 0.5) / 0.5)];
  return [rx * r * Math.cos(a), ry * r * Math.sin(a)];
}
function aimAt(u) {
  const [x, y] = signPoint(u);
  return { gaze: 0.05 - 0.4 * (x / SIGN.rx) + 0.3 * (y / SIGN.ry), nod: 0.58 - 0.14 * (x / SIGN.rx) + 0.05 * (y / SIGN.ry) };
}
function trickTrack() {
  const b = beats.trick;
  const sun = (p = {}) => ({ rear: 1, ...WIDE, wingBeat: 1.25, ...p });
  const keys = [
    [0, {}],
    // Looks up at the sun, rears and throws the wings open to it (an overshoot), the membranes towards the light.
    [4, { gaze: 0.15, nod: -0.25, lookY: 0.5, crouch: 0.6, neckUp: 0.6 }],
    [8, sun({ gaze: 0.2, nod: -0.35, lookY: 0.5, wingOpen: 1.15, wingBeat: 1.45, crouch: 0.2, neckUp: 1.2 })],
    [12, sun({ gaze: 0.2, nod: -0.3, lookY: 0.5, neckUp: 1.1, lid: 0.2 })],
    // Two gulps of sunlight: the wings tip to the sun and flare, the chest heaves; the membranes fill band by band.
    [17, sun({ gaze: 0.2, nod: -0.32, lookY: 0.5, wingBeat: 1.1, neckUp: 1.1, lid: 0.25 })],
    [20, sun({ gaze: 0.22, nod: -0.45, lookY: 0.6, wingBeat: 1.45, lift: 0.9, neckUp: 1.8, charge: 0.6, lid: 0.3, ...size(0.98, 1.03) })],
    [26, sun({ gaze: 0.18, nod: -0.32, lookY: 0.55, wingBeat: 1.15, lift: 0.2, neckUp: 1.2, charge: 0.7, lid: 0.3 })],
    [32, sun({ gaze: 0.2, nod: -0.5, lookY: 0.65, wingBeat: 1.5, lift: 1.1, neckUp: 2, charge: 1, lid: 0.4, ...size(0.97, 1.04) })],
    [38, sun({ gaze: 0.15, nod: -0.3, lookY: 0.5, wingBeat: 1.2, neckUp: 1.2, charge: 1.1, lid: 0.35 })],
    // He wraps the full wings round himself: the light runs out of them into the pearl on his chest, which blazes.
    [42, sun({ wrap: 0.6, nod: 0.15, gaze: 0, lookY: -0.4, neckUp: 0.8, charge: 1.2 })],
    [46, sun({ wrap: 1, crouch: 0.8, nod: 0.3, lookY: -0.6, neckUp: 0.4, charge: 1.5, lid: 0.3, ...size(1.02, 0.98) })],
    [52, sun({ wrap: 1, crouch: 1, nod: 0.25, lookY: -0.5, neckUp: 0.4, charge: 1.9, flash: 0.08, lid: 0.5 })],
    // Down onto all four (the wrists slam, dust), the neck drawn back into an S, a small sun in the jaws.
    [56, { crouch: 2.6, coil: 0.6, nod: 0.25, gaze: 0, snarl: 0.6, charge: 1.6, ...size(1.05, 0.95) }],
    [60, { crouch: 2.2, coil: 1, neckUp: 0.5, nod: 0.15, snarl: 0.9, roar: 0.3, charge: 1.6 }],
    // The shot: the head snaps forward and down at the dial.
    [b.shot, { coil: 0, neckReach: 2.2, ...aimAt(0), fire: 1, crouch: 2.6, flash: 0.14, charge: 1.4, ...size(1.03, 0.97) }]
  ];
  for (let f3 = b.shot + 3; f3 < b.off; f3 += 3) {
    const u = signProgress(f3) ?? 0;
    keys.push([f3, { coil: 0.1, neckReach: 1.9, ...aimAt(u), fire: 1, crouch: 2.5, charge: 1.3 }]);
  }
  keys.push(
    [b.off, { coil: 0.2, neckReach: 1.4, ...aimAt(1), fire: 0, roar: 0.2, crouch: 2.2, charge: 1 }],
    // The sign blazes and a pillar of sunlight bursts up out of it: he flinches back, squinting, the claws scraping.
    [b.blaze, { crouch: 1.6, lean: -0.6, nod: -0.25, neckUp: 1.6, gaze: 0.25, lid: 0.85, snarl: 0.5, charge: 0.8, flash: 0.1 }],
    [118, { crouch: 2.4, lean: -0.9, nod: -0.1, neckUp: 1.2, gaze: 0.2, lid: 0.7, charge: 0.6, ...size(1.04, 0.96) }],
    [124, { crouch: 1.4, lean: -0.6, nod: 0.15, neckUp: 0.6, gaze: 0.1, lid: 0.3, charge: 0.5 }]
  );
  shakeHead(keys, b.shake[0], b.shake[1], 2, 0.3, { crouch: 1, lean: -0.4, nod: 0.25, snarl: 0.3, blink: 1 });
  keys.push(
    // watches the sign cool from white to orange to red to dark glass
    [144, { crouch: 0.8, nod: 0.45, gaze: -0.1, lookY: -0.3, lookX: 0.2 }],
    [158, { crouch: 0.7, nod: 0.5, gaze: -0.05, lookY: -0.4, lookX: 0.4, tailSway: 0.3 }],
    [166, { crouch: 0.6, nod: 0.35, gaze: 0, lookY: -0.2 }]
  );
  const home = walkHome(b.walk[0], b.walk[1], -30, 0, { nod: 0.35, gaze: 0.3, lookY: -0.2 });
  keys.push(
    ...home.keys,
    // looks down at the sign, sniffs it, snorts a ring of smoke, proud
    [b.sniff - 4, { nod: 0.5, neckReach: 1.2, gaze: -0.1, lookY: -0.5 }],
    [b.sniff, { nod: 0.62, neckReach: 2, gaze: -0.05, lookY: -0.6, lid: 0.3 }],
    [b.snort - 2, { coil: 0.4, nod: 0.2, neckReach: 0.8, gaze: 0.1 }],
    [b.snort, { coil: 0, neckReach: 1.2, nod: 0.15, flame: 1, snarl: 0.6, crouch: 1, ...size(1.02, 0.98) }],
    [b.snort + 6, { neckReach: 0.6, nod: 0.05, flame: 0.2, snarl: 0.4, gaze: 0.15 }],
    // and rears into the sun pose, the wings raised behind him
    [b.pose[0], sun({ lift: 0.8, neckUp: 1.6, nod: -0.25, gaze: 0.25, snarl: 0.5, charge: 0.6, ...size(0.98, 1.03) })],
    [b.pose[1] - 4, sun({ wingBeat: 1.15, lift: 0.6, neckUp: 1.4, nod: -0.2, gaze: 0.3, snarl: 0.4, charge: 0.5 })],
    [b.pose[1] + 2, { rear: 0.2, wingOpen: -0.08, lift: 0, crouch: 0.6, nod: 0.08, snarl: 0.2 }],
    [256, { nod: 0.02, lid: 0.25 }],
    [264, {}]
  );
  keys.sort((x, y) => x[0] - y[0]);
  const dx = [[0, 0], [b.blaze, 0], [118, -24], [126, -30], ...home.dx, [264, 0]];
  return {
    keys,
    lanes: { dx, gaitT: home.gaitT, wingHeat: [[0, 0], [12, 0], [38, 1], [42, 1], [54, 0], [264, 0]] }
  };
}
function trickBTrack() {
  const fly = (p = {}) => ({ ...WIDE, point: 1, tuck: 0.7, tailCurl: 0.3, fistR: 0.7, fistL: 0.7, ...p });
  const keys = [
    [0, {}],
    // The spring: low on four, the wrists drawn back under the chest, the tail coiled.
    [10, { crouch: 3.2, lean: 0.5, bodyPitch: 0.12, nod: 0.15, tailCurl: 0.6, lookY: 0.5, brace: 1, wingOpen: 0.25 }],
    [18, { crouch: 5.2, lean: 0.8, bodyPitch: 0.2, nod: 0.25, tailCurl: 0.9, lookY: 0.8, snarl: 0.5, brace: 1, wingOpen: 0.3, ...foreR(11.5, 6, 1.8), ...foreL(11.5, -6, 1.8) }],
    // The vault, as pterosaurs launched [вики: Pterosaur — Habib, Witton]: the wings fold tight, the hind legs throw
    // him forward over the planted wrists, the arms straighten and give the main push; the wings open only when the
    // wrists leave the stone, at the top, and the first downstroke follows.
    [20, { crouch: 4.6, lean: 1, bodyPitch: 0.28, nod: 0.3, tailCurl: 0.9, lookY: 0.8, snarl: 0.6, vault: 1, wingOpen: 0, ...foreR(12.5, 6, 1.8), ...foreL(12.5, -6, 1.8), ...size(1.06, 0.94) }],
    [22, { crouch: 0, jump: 3.2, lean: 0.6, bodyPitch: -0.1, vault: 1, wingOpen: 0.05, point: 0.9, nod: -0.2, tailCurl: 0.4, ...foreR(12.5, 6, 1.8), ...foreL(12.5, -6, 1.8), ...size(0.92, 1.12) }],
    [24, fly({ jump: 6.5, vault: 0, wingOpen: 0.8, wingBeat: 0.95, nod: -0.35, tuck: 0.4, ...size(0.88, 1.18) })],
    [26, fly({ jump: 10, wingBeat: -0.9, nod: -0.4, ...size(0.86, 1.2) })],
    [30, fly({ jump: 14, wingBeat: 0.7, nod: -0.45, ...size(0.84, 1.24) })],
    [34, fly({ jump: 17, wingBeat: -0.8, nod: -0.5, ...size(0.81, 1.28) })],
    [37, fly({ jump: 19, wingBeat: 0.6, nod: -0.5, ...size(0.79, 1.31) })],
    [39, fly({ jump: 20, wingBeat: -0.6, nod: -0.5, ...size(0.78, 1.32) })],
    [40, { hidden: 1 }],
    [99, { hidden: 1 }],
    // The comet: huge over the whole painting, flying across left to right, wings full, legs tucked, mouth open.
    [100, fly({ overAll: 1, noShadow: 1, bodyPitch: 0.75, wingBeat: 0.5, roar: 0.8, snarl: 1, neckReach: 3, nod: 0.6, ...size(2.4) })],
    [104, fly({ overAll: 1, noShadow: 1, bodyPitch: 0.75, wingBeat: -0.7, roar: 1, snarl: 1, neckReach: 3, nod: 0.6, ...size(2.5) })],
    [108, fly({ overAll: 1, noShadow: 1, bodyPitch: 0.7, wingBeat: 0.6, roar: 0.8, snarl: 1, neckReach: 3, nod: 0.6, ...size(2.6) })],
    [111, fly({ overAll: 1, noShadow: 1, bodyPitch: 0.7, wingBeat: -0.5, roar: 0.6, snarl: 1, neckReach: 3, nod: 0.6, ...size(2.6) })],
    [112, { hidden: 1 }],
    [123, { hidden: 1 }],
    // Back in from the upper left, gliding down, the feet reaching for the stone.
    [124, fly({ bodyPitch: 0.35, wingBeat: 0.5, jump: 14, nod: 0.2, ...size(0.9) })],
    // The stall before the touch [вики: Pterosaur; Crayssac landing track — it stalled to bleed off speed]: nose up,
    // the wings spread wide and swept forward like air brakes, the hind feet reaching ahead for the stone.
    [127, fly({ bodyPitch: 0.05, wingBeat: -0.3, jump: 7.5, point: 0.5, tuck: 0, nod: 0.2, wingOpen: 1.1 })],
    [128, { ...WIDE, wingOpen: 1.15, wingBeat: 0.4, wingSweep: -0.4, bodyPitch: -0.32, rear: 0.6, jump: 3.6, point: 0.2, nod: 0.32, tailCurl: 0.2, fistR: 0.5, fistL: 0.5, ...footR(0.6, 4.3, 5.2), ...footL(0.6, -4.3, 5.2) }],
    // the hind feet touch first, the wrists still up
    [129, { ...WIDE, wingOpen: 1.1, wingBeat: 0.55, wingSweep: -0.25, bodyPitch: -0.12, rear: 0.45, jump: 1.6, crouch: 1.5, nod: 0.3, fistR: 0.6, fistL: 0.6, ...size(1.04, 0.96) }],
    // The landing: hind feet, then both wrists slam down; the skid on four, the wings braking as a hood.
    [130, braced({ wingOpen: 0.95, wingBeat: 0.6, crouch: 5.5, lean: -0.8, bodyPitch: 0.2, nod: 0.35, snarl: 0.8, flash: 0.08, fistR: 0.8, fistL: 0.8, ...size(1.08, 0.92) })],
    [136, braced({ wingOpen: 0.85, wingBeat: 0.45, crouch: 4.4, lean: -0.6, bodyPitch: 0.15, nod: 0.3, snarl: 0.7, fistR: 0.8, fistL: 0.8 })],
    // Rears and roars at the sky, the wings thrown wide, the claws spread, embers raining.
    [144, { rear: 1, ...WIDE, wingOpen: 1.1, wingBeat: 0.45, crouch: 0.6, lift: 1.5, neckUp: 3.5, nod: -0.65, roar: 1, fistR: -0.6, fistL: -0.6, charge: 1.2 }],
    [158, { rear: 1, ...WIDE, wingOpen: 1.1, wingBeat: 0.35, crouch: 0.4, lift: 1.6, neckUp: 3.6, nod: -0.7, roar: 1, fistR: -0.6, fistL: -0.6, charge: 1.3 }],
    // Half down, leaning at us with the wings spread wide, and the second roar straight at the viewer.
    [163, { ...WIDE, wingOpen: 1.05, wingBeat: 0.3, crouch: 0.6, lean: 0.3, bodyPitch: 0.2, neckUp: 1.2, nod: 0.12, gaze: 0.5, roar: 0.35, charge: 1.1, fistR: -0.6, fistL: -0.6 }],
    [166, { ...WIDE, wingOpen: 1.1, wingBeat: 0.15, crouch: 1.5, lean: 0.8, bodyPitch: 0.34, neckReach: 2, nod: 0.2, gaze: 0.55, roar: 1, snarl: 1, charge: 1.3, flash: 0.05, fistR: -0.9, fistL: -0.9, ...size(1.03, 0.97) }],
    [178, { ...WIDE, wingOpen: 1.1, wingBeat: 0.22, crouch: 1.3, lean: 0.75, bodyPitch: 0.32, neckReach: 1.8, nod: 0.18, gaze: 0.5, roar: 0.9, snarl: 1, charge: 1.2, fistR: -0.9, fistL: -0.9 }],
    [184, braced({ wingOpen: 0.8, wingBeat: 0.2, crouch: 0.6, lean: 0.2, nod: 0.1, gaze: 0.3, roar: 0.15, snarl: 0.5, charge: 0.9 })],
    // Shakes the ash off: a shiver through the body and the raised wings.
    [188, braced({ wingBeat: 0.45, twist: 0.12, crouch: 0.5, nod: 0.15, blink: 1 })],
    [191, braced({ wingBeat: -0.05, twist: -0.12, crouch: 0.6, nod: 0.1, blink: 1 })],
    [194, braced({ wingBeat: 0.35, twist: 0.07, crouch: 0.5, nod: 0.12 })],
    [197, braced({ wingBeat: 0.15, twist: 0, crouch: 0.4, nod: 0.1 })],
    // Folds the wings (snap), looks at the cooling cracks, walks home on four.
    [198, { brace: 1, wingOpen: 0.85, nod: 0.1, gaze: -0.2 }],
    [201, { brace: 0.3, wingOpen: -0.06, nod: 0.2, gaze: -0.3, lookX: -0.5 }],
    [204, { wingOpen: 0, nod: 0.3, gaze: -0.3, lookX: -0.5 }]
  ];
  const home = walkHome(210, 242, -39, 0, { nod: 0.25, gaze: 0.35, lookX: 0.3 });
  keys.push(...home.keys, [250, { nod: 0.15, gaze: 0, lookX: 0 }], [256, { nod: 0, snarl: 0.3, lid: 0.25 }], [276, {}]);
  const back = [[0, 0], [123, 0], [124, -144], [128, -75], [130, -51], [136, -39], ...home.dx, [276, 0]];
  keys.sort((a, b) => a[0] - b[0]);
  return {
    keys,
    lanes: {
      dx: [[0, 0], [99, 0], [100, -285], [111, 285], [112, 0], [123, 0], ...back.slice(2)],
      gaitT: home.gaitT,
      dy: [[0, 0], [22, 0], [26, -36], [30, -105], [36, -240], [39, -345], [40, 0], [99, 0], [100, 45], [111, 78], [112, 0], [123, 0], [124, -225], [128, -60], [130, 0], [276, 0]]
    }
  };
}
function trickCTrack() {
  const b = beats.trick_c;
  const up = (p = {}) => ({ rear: 1, ...WIDE, wingBeat: 1.1, wingSweep: 0.2, wingSweepR: -0.4, yaw: 0.5, neckUp: 1.2, charge: 1.1, ...p });
  const keys = [
    [0, {}],
    // The tail strike that raises the three mirrors out of the hour marks.
    [4, { tailLift: 1.5, tailSway: -0.3, crouch: 0.8, nod: 0.1, gaze: -0.4, lookX: -0.6 }],
    [b.strike, { tailLift: -0.9, tailSway: 0.15, crouch: 1.4, nod: 0.2, gaze: -0.3, flash: 0.04, mirrorsOn: 1 }],
    [14, { tailLift: -0.2, crouch: 0.8, nod: 0.1, gaze: -0.35, lookX: -0.6, mirrorsOn: 1 }],
    [20, { crouch: 0.5, gaze: 0.2, nod: 0, lookX: 0.5, mirrorsOn: 1 }],
    // He rears with his chest to the sun: the pearl catches the light.
    [26, { rear: 0.6, crouch: 0.4, neckUp: 0.6, nod: -0.1, gaze: 0.15, yaw: 0.3, mirrorsOn: 1 }],
    [32, up({ nod: -0.25, gaze: 0.2, lookY: 0.4, mirrorsOn: 1 })],
    [38, up({ nod: -0.3, gaze: 0.2, lookY: 0.5, lid: 0.3, charge: 1.4, mirrorsOn: 1 })],
    // His eyes follow the beam: pearl → A (right, far, by the sun) → B (right, near) → C (left, by the tail).
    [42, up({ nod: -0.2, gaze: -0.2, lookX: 0.7, lookY: 0.3, charge: 1.4, mirrorsOn: 1 })],
    [45, up({ nod: 0.15, gaze: -0.1, lookX: 0.6, lookY: -0.4, charge: 1.4, mirrorsOn: 1 })],
    [48, up({ nod: 0.15, gaze: 0.45, lookX: -0.8, lookY: -0.4, charge: 1.4, mirrorsOn: 1 })],
    // C is turned wrong: the beam hits the glass of the painting. He jolts back from the flash, then slumps and
    // looks at us — oops — then a sharp look at C, the tail winds up and swats it round.
    [50, up({ rear: 1.15, wingBeat: 1.3, lift: 0.6, nod: -0.15, gaze: 0.5, wide: 1, charge: 1.4, mirrorsOn: 1, ...size(0.97, 1.04) })],
    [53, up({ rear: 1.05, wingBeat: 1.15, nod: 0.05, gaze: 0.7, wide: 0.8, charge: 1.4, mirrorsOn: 1, ...size(1.02, 0.98) })],
    [57, up({ rear: 0.85, wingBeat: 1, crouch: 0.6, neckUp: 0.8, nod: 0.25, gaze: 0.85, tilt: 0.3, lid: 0.25, snarl: 0.15, charge: 1.4, mirrorsOn: 1 })],
    [62, up({ rear: 0.85, wingBeat: 1, crouch: 0.7, neckUp: 0.7, nod: 0.3, gaze: 0.8, tilt: 0.38, lid: 0.3, snarl: 0.2, charge: 1.4, mirrorsOn: 1 })],
    [64, up({ nod: 0.25, gaze: 0.4, lookX: -0.9, lookY: -0.4, charge: 1.4, mirrorsOn: 1 })],
    [69, up({ nod: 0.2, gaze: 0.45, lookX: -0.8, tailSway: -0.9, tailLift: 0.6, crouch: 0.3, charge: 1.4, mirrorsOn: 1 })],
    [72, up({ nod: 0.2, gaze: 0.45, lookX: -0.8, tailSway: -1, tailLift: 0.7, crouch: 0.4, charge: 1.4, mirrorsOn: 1 })],
    [b.swat, up({ nod: 0.15, gaze: 0.5, lookX: -0.7, tailSway: 1, tailLift: -0.2, flash: 0.03, charge: 1.4, mirrorsOn: 1, ...size(1.02, 0.98) })],
    [77, up({ nod: 0.05, gaze: 0.45, lookX: -0.6, tailSway: 1.2, tailLift: 0, charge: 1.4, mirrorsOn: 1 })],
    [80, up({ nod: -0.1, gaze: 0.4, lookX: -0.4, lookY: 0.6, neckUp: 1.4, tailSway: 0.2, charge: 1.4, mirrorsOn: 1 })],
    // The beam climbs to the tip of the gnomon: it ignites; the hour marks light one after another round the dial.
    [b.apex, up({ nod: -0.35, gaze: 0.5, lookX: -0.6, lookY: 0.8, neckUp: 1.6, wide: 0.5, charge: 1.5, mirrorsOn: 1 })],
    // He follows the fire with his whole body, round the left to the front, pumping his wings as each mark catches;
    // he crouches as the two runs near each other in front of him, then rises with the ring.
    [92, up({ yaw: 0.7, crouch: 0.3, wingBeat: 1.2, nod: 0.1, gaze: -0.1, lookX: -0.7, lookY: -0.3, charge: 1.5, mirrorsOn: 1 })],
    [98, up({ yaw: 0.85, rear: 0.9, wingBeat: 1.05, nod: 0.3, gaze: 0, lookX: -0.5, lookY: -0.6, charge: 1.5, mirrorsOn: 1 })],
    [103, up({ yaw: 0.7, wingBeat: 1.28, nod: 0.25, gaze: 0.2, lookY: -0.6, charge: 1.55, mirrorsOn: 1 })],
    [109, up({ yaw: 0.4, rear: 0.9, wingBeat: 1.05, nod: 0.3, gaze: 0.35, lookX: 0.2, lookY: -0.7, charge: 1.6, mirrorsOn: 1 })],
    [114, up({ yaw: 0.2, wingBeat: 1.28, nod: 0.25, gaze: 0.1, lookX: 0.6, lookY: -0.6, charge: 1.6, mirrorsOn: 1 })],
    [119, up({ yaw: 0.25, rear: 0.8, crouch: 0.7, wingBeat: 1, nod: 0.35, gaze: 0.1, lookX: 0.5, lookY: -0.7, charge: 1.7, mirrorsOn: 1, ...size(1.03, 0.97) })],
    [121, up({ yaw: 0.25, rear: 0.8, crouch: 0.75, wingBeat: 1, nod: 0.35, gaze: 0.1, lookX: 0.5, lookY: -0.7, charge: 1.7, mirrorsOn: 1, ...size(1.04, 0.96) })],
    // The ring closes: a roar to the sky.
    [b.ring, up({ wingBeat: 1.3, wingSweepR: -0.15, lift: 1.5, neckUp: 2.4, nod: -0.7, gaze: -0.3, roar: 1, charge: 1.9, flash: 0.12, mirrorsOn: 1 })],
    [140, up({ wingBeat: 1.2, wingSweepR: -0.15, lift: 1.2, neckUp: 2.1, nod: -0.55, gaze: -0.25, roar: 0.8, charge: 1.4 })],
    // Down on four; the mirrors sink back; he looks round at the glowing marks, pleased.
    // the wings come down open, level, before they fold
    [149, { rear: 0.55, ...WIDE, wingBeat: 0.6, wingSweep: 0.45, yaw: 0.2, crouch: 0.4, nod: 0.05, charge: 1.1 }],
    [153, { rear: 0.42, wingOpen: 0.42, wingBeat: 0.3, wingSweep: 0.35, yaw: 0.1, crouch: 0.5, nod: 0.08, charge: 1 }],
    [157, { rear: 0.3, wingOpen: 0.2, crouch: 0.6, nod: 0.1, charge: 1 }],
    [166, { nod: 0.3, gaze: -0.4, lookX: -0.6, charge: 0.8 }],
    [180, { nod: 0.3, gaze: 0.4, lookX: 0.6, tailSway: 0.3, charge: 0.7 }],
    [192, { nod: 0.05, snarl: 0.4, lid: 0.3, charge: 0.6 }],
    // a pleased shake of the wings and a swish of the tail
    [200, { nod: -0.1, snarl: 0.5, lid: 0.35, charge: 0.6, wingOpen: 0.1 }],
    [204, { nod: -0.15, snarl: 0.5, lid: 0.3, charge: 0.7, wingOpen: 0.3, wingBeat: 0.2 }],
    [207, { nod: -0.1, snarl: 0.45, lid: 0.3, charge: 0.6, wingOpen: 0.15, wingBeat: 0.05 }],
    [210, { nod: -0.1, snarl: 0.4, lid: 0.3, charge: 0.6, wingOpen: 0.26, wingBeat: 0.15 }],
    [214, { nod: 0.05, snarl: 0.3, lid: 0.25 }],
    [224, { nod: 0.1, lid: 0.25, snarl: 0.2, tailSway: -0.45, tailLift: 0.3 }],
    [234, { nod: 0.08, lid: 0.2, snarl: 0.15, tailSway: 0.25, tailLift: 0 }],
    [250, { nod: 0.05, lid: 0.2 }],
    [276, {}]
  ];
  return {
    keys,
    lanes: {
      mirrors: [[0, 0], [b.rise[0], 0], [b.rise[1], 1], [b.sink[0], 1], [b.sink[1], 0], [276, 0]],
      mirrorLit0: [[0, 0], [b.legs[0] - 1, 0], [b.legs[0], 1], [b.off, 1], [b.off + 2, 0]],
      mirrorLit1: [[0, 0], [b.legs[1] - 1, 0], [b.legs[1], 1], [b.off, 1], [b.off + 2, 0]],
      mirrorLit2: [[0, 0], [b.legs[2] - 1, 0], [b.legs[2], 1], [b.off, 1], [b.off + 2, 0]],
      mirrorTurn2: [[0, 0], [b.turn[0], 0], [b.turn[1], 1], [276, 1]]
    }
  };
}
function phaseTrack() {
  return {
    keys: [
      [0, {}],
      [6, { crouch: 1.2, nod: 0.2, gaze: 0.15, lookY: 0.4, snarl: 0.4 }],
      [14, { rear: 0.8, neckUp: 3.2, nod: -0.6, lookY: 0.8, gaze: 0.2, roar: 1, charge: 1 }],
      [22, { rear: 0.85, neckUp: 3.2, nod: -0.62, lookY: 0.8, gaze: 0.2, roar: 0.6, wingOpen: 0.4, charge: 1.1 }],
      // He opens the wings and rises as the shadow runs over the scene.
      [32, { ...WIDE, wingBeat: -0.5, neckUp: 2.5, nod: -0.45, gaze: 0.15, point: 0.6, charge: 1.2 }],
      [38, { ...WIDE, wingBeat: 0.6, neckUp: 2.5, nod: -0.45, point: 0.8, tuck: 0.2, charge: 1.2 }],
      [44, { ...WIDE, wingBeat: -0.4, neckUp: 2.5, nod: -0.5, point: 1, tuck: 0.3, charge: 1.3 }],
      [50, { ...WIDE, wingBeat: 0.5, neckUp: 2.8, nod: -0.55, point: 1, tuck: 0.3, charge: 1.4 }],
      // Totality: the wings flung wide, the claws spread, the pearl goes black.
      [56, { ...WIDE, wingOpen: 1.15, wingBeat: 0.3, neckUp: 3, nod: -0.6, roar: 1, point: 1, fistR: -0.8, fistL: -0.8, charge: 1.6, pearlDark: 1, flash: 0.1 }],
      [76, { ...WIDE, wingOpen: 1.1, wingBeat: 0.2, neckUp: 2.6, nod: -0.4, roar: 0.5, point: 1, fistR: -0.8, fistL: -0.8, charge: 1.6, pearlDark: 1 }],
      // The scales flip: the claws clench.
      [88, { ...WIDE, wingBeat: 0.55, neckUp: 2, nod: -0.2, point: 1, fistR: 0.8, fistL: 0.8, charge: 1.4, pearlDark: 1 }],
      // The shock wave from the chest, a wing beat: flight.
      [92, { ...WIDE, wingBeat: -0.8, neckUp: 1.5, nod: 0, point: 1, fistR: -0.6, fistL: -0.6, charge: 1.6, pearlDark: 1, flash: 0.12 }],
      [100, f2({ wingOpen: 0.4, wingBeat: 0.3, neckUp: 2.8, nod: -0.5, roar: 1, pearlDark: 1 })],
      [110, f2({ roar: 0.3, nod: -0.1, pearlDark: 1 })],
      [120, f2({ pearlDark: 1 })]
    ],
    lanes: {
      form: [[0, 0], [58, 0], [90, 1], [120, 1]],
      hover: [[0, 0], [24, 0], [40, 2.5], [56, 4.5], [92, 4.8], [100, 6], [120, 5]]
    }
  };
}
function trickF2Track() {
  const whirl = (p = {}) => f2({ wingOpen: 0.4, wingBeat: 0.1, fistR: 0.7, fistL: 0.7, snarl: 0.6, charge: 1.2, ...p });
  const toSun = (p = {}) => f2({ ...R(13, 7.5, 24), ...L2(13, -7.5, 25), neckUp: 2, nod: -0.5, lookY: 0.8, gaze: 0.2, ...p });
  const keys = [
    [0, f2({})],
    // A storm cloud creeps over the black sun: he looks up at it; as it covers the sun the corona goes out and his own
    // light sinks with it (he sags a little in the air); he growls at it.
    [10, f2({ neckUp: 1.5, nod: -0.35, lookY: 0.7, gaze: 0.2, charge: 0.6 })],
    [20, f2({ neckUp: 2, nod: -0.45, lookY: 0.85, gaze: 0.2, wide: 0.6, charge: 0.4 })],
    [26, f2({ neckUp: 1.8, nod: -0.4, lookY: 0.8, lid: 0.3, charge: 0.2, hover: 4.2, wingBeat: -0.2 })],
    [31, f2({ neckUp: 1.2, nod: 0.05, gaze: 0.35, snarl: 1, roar: 0.5, charge: 0.25, crouch: 0.4 })],
    // He pulls ribbons of corona out of the black sun in his chest: both paws to the chest, then flung wide.
    [35, f2({ ...R(13, 3, 9), ...L2(13, -3, 9.5), fistR: 0.7, fistL: 0.7, nod: 0.35, lookY: -0.3, snarl: 0.8, charge: 0.4 })],
    [38, f2({ ...R(13, 3, 9), ...L2(13, -3, 9.5), fistR: 0.9, fistL: 0.9, nod: 0.3, lookY: -0.3, snarl: 0.9, charge: 0.6, crouch: 0.3 })],
    [42, f2({ ...R(14, 12, 11), ...L2(14, -12, 11.5), fistR: 0.9, fistL: 0.9, nod: 0.05, snarl: 1, charge: 0.9, flash: 0.04 })],
    // The whips burst out; one slow turn with the wings spread.
    [44, whirl({ flash: 0.06, roar: 0.6 })],
    [70, whirl({ roar: 0, nod: 0.05 })],
    // Faster: the wings drawn in like a skater's arms.
    [105, whirl({ wingOpen: -0.63, fistR: 0.9, fistL: 0.9, snarl: 0.9, charge: 1.4, nod: 0.1, neckUp: 0.6, lookY: 0.3 })],
    [137, whirl({ wingOpen: -0.88, fistR: 1, fistL: 1, snarl: 1, charge: 1.5, nod: 0.12 })],
    [138, whirl({ wingOpen: -0.88, wrap: 0.45, fistR: 1, fistL: 1, snarl: 1, charge: 1.5, nod: 0.12 })],
    // The dead stop: wings and whips wrap him.
    [140, whirl({ wingOpen: -0.88, wrap: 1, fistR: 1, fistL: 1, snarl: 1, charge: 1.5, ...size(1.04, 0.96) })],
    // The wings burst open; the lunge at the glass and the roar.
    [144, whirl({ overAll: 1, wrap: 0, wingOpen: 0.6, wingBeat: -0.5, fistR: -0.9, fistL: -0.9, roar: 1, neckReach: 3, nod: 0.3, gaze: 0.5, snarl: 1, charge: 1.8, flash: 0.1 })],
    [150, whirl({ overAll: 1, wingOpen: 0.6, wingBeat: 0.4, fistR: -0.9, fistL: -0.9, roar: 1, neckReach: 3, nod: 0.28, gaze: 0.5, snarl: 1, charge: 1.6 })],
    [172, whirl({ overAll: 1, wingOpen: 0.4, fistR: 0, fistL: 0, roar: 0.3, neckReach: 1, nod: 0.15, gaze: 0.4, snarl: 0.6, charge: 1.2, lid: 0.3 })],
    [176, whirl({ wingOpen: 0.4, fistR: 0, fistL: 0, roar: 0.2, nod: 0.12, gaze: 0.35, snarl: 0.5, charge: 1.1 })],
    [200, f2({ gaze: 0.2, snarl: 0.4, lid: 0.3, charge: 0.8 })],
    // He gives the corona back: fists up to the black sun, the claws open, the ribbons fly home, the corona flares.
    [208, toSun({ fistR: 0.8, fistL: 0.8, charge: 1, hover: 4 })],
    [212, toSun({ ...R(13, 7.5, 24.5), ...L2(13, -7.5, 25.5), fistR: 0.9, fistL: 0.9, neckUp: 2.1, lookY: 0.85, charge: 1.1, crouch: 0.8, hover: 3.6 })],
    [214, toSun({ ...R(13.5, 8, 26), ...L2(13.5, -8, 27), fistR: -0.9, fistL: -0.9, neckUp: 2.4, nod: -0.6, lookY: 0.9, lift: 0.6, charge: 1.3, flash: 0.03, hover: 4 })],
    [224, f2({ wingBeat: -0.6, neckUp: 2.2, nod: -0.55, lookY: 0.9, gaze: 0.2, charge: 0.9 })],
    [232, f2({ gaze: 0.1, nod: 0.1, snarl: 0.3, lid: 0.25, charge: 0.6 })],
    // Looks over the silver arcs going out on the stone.
    [248, f2({ gaze: -0.3, lookX: -0.6, nod: 0.25, charge: 0.6 })],
    [264, f2({ gaze: 0.05, nod: 0.05, snarl: 0.3, lid: 0.25 })],
    [288, f2({})]
  ];
  const twist = [[0, 0], [44, 0], [70, TAU2], [98, TAU2 * 2], [120, TAU2 * 3], [140, TAU2 * 4], [288, TAU2 * 4]];
  const lashes = [];
  for (let k = 1; k < twist.length - 2; k++) {
    const [f0] = twist[k], [f1] = twist[k + 1];
    if (f0 >= 44) lashes.push(Math.round((f0 + f1) / 2), f1);
  }
  beats["trick-f2"].lashes = lashes;
  return {
    keys,
    lanes: {
      twist,
      dy: [[0, 0], [140, 0], [144, 81], [172, 87], [176, 78], [196, 0], [288, 0]],
      sx: [[0, 0], [140, 0.04], [144, 0.5], [172, 0.52], [176, 0.45], [196, 0], [288, 0]],
      sy: [[0, 0], [140, -0.04], [144, 0.5], [172, 0.52], [176, 0.45], [196, 0], [288, 0]]
    }
  };
}
function trickBF2Track() {
  const glass3 = (p = {}) => f2({ overAll: 1, noShadow: 1, wingOpen: 0.45, neckUp: 1, charge: 1, ...p });
  const keys = [
    [0, f2({})],
    // Looks down at his shadow: it darkens and spreads into a pool of night in front of him.
    [10, f2({ nod: 0.6, lookY: -0.8, gaze: -0.1, neckReach: 1, charge: 0.7 })],
    [22, f2({ nod: 0.65, lookY: -0.8, gaze: 0.1, neckReach: 1.5, snarl: 0.5, charge: 0.9, wingBeat: 0.6 })],
    // Up a beat over the pool, then the stoop: the wings folded tight, head first, and down into it — the body slides
    // in along its own line through one spot (the skin cuts him at the floor), the crescent of the tail goes in last.
    [25, f2({ nod: 0.3, wingOpen: 0.4, wingBeat: 0.7, point: 1, hover: 8, noShadow: 1, snarl: 0.6 })],
    [28, f2({ nod: 0.3, wingOpen: -0.9, wingBeat: -0.2, point: 1, tuck: 0.6, hover: 8, noShadow: 1, dive: 0, ...size(0.95, 1.08) })],
    [30, f2({ nod: 0.25, wingOpen: -1, point: 1, tuck: 0.8, hover: 6, noShadow: 1, dive: 0, ...size(0.88, 1.18) })],
    [34, f2({ nod: 0.25, wingOpen: -1, point: 1, tuck: 0.8, hover: 6, noShadow: 1, dive: 8, ...size(0.92, 1.12) })],
    [38, f2({ nod: 0.25, wingOpen: -1, point: 1, tuck: 0.8, hover: 6, noShadow: 1, dive: 21 })],
    [42, f2({ nod: 0.25, wingOpen: -1, point: 1, tuck: 0.8, hover: 6, noShadow: 1, dive: 41 })],
    [46, f2({ nod: 0.25, wingOpen: -1, point: 1, tuck: 0.8, hover: 6, noShadow: 1, dive: 70 })],
    [47, { hidden: 1, form: 1 }],
    [109, { hidden: 1, form: 1 }],
    // Out of the shadow at the bottom edge: huge, wings over the frame, the roar.
    [110, glass3({ wingOpen: 0.5, wingBeat: 0.8, roar: 1, snarl: 1, neckUp: 2, nod: -0.2, gaze: 0.45, fistR: -0.9, fistL: -0.9, charge: 1.5, flash: 0.08 })],
    [114, glass3({ wingOpen: 0.5, wingBeat: -0.3, roar: 1, snarl: 1, neckUp: 2, nod: -0.15, gaze: 0.45, fistR: -0.9, fistL: -0.9, charge: 1.5 })],
    // Breathes on the glass (it fogs).
    [122, glass3({ wingBeat: 0.1, roar: 0.1, snarl: 0.3, neckReach: 2.5, nod: 0.12, gaze: 0.45, fistR: 0.5, fistL: 0.5, charge: 1.1 })],
    [126, glass3({ wingBeat: 0.25, roar: 0.55, snarl: 0, lid: 0.35, neckReach: 3, nod: 0.15, gaze: 0.45, fistR: 0.5, fistL: 0.5, lift: 0.4 })],
    // Draws a crescent in the fog with the claws of the near wing-hand, grins.
    [131, glass3({ wingBeat: 0.1, snarl: 0.2, neckReach: 2, nod: 0.1, gaze: 0.4, ...R(27, 7, 19), fistR: -0.4, fistL: 0.5 })],
    [134, glass3({ snarl: 0.3, neckReach: 2, nod: 0.12, gaze: 0.35, ...R(28.5, 9.5, 17), fistR: -0.5, fistL: 0.5 })],
    [139, glass3({ snarl: 0.4, neckReach: 2, nod: 0.15, gaze: 0.3, ...R(28, 6.5, 15), fistR: -0.5, fistL: 0.5 })],
    [144, glass3({ snarl: 0.5, neckReach: 2, nod: 0.12, gaze: 0.35, ...R(27, 9, 13.5), fistR: -0.5, fistL: 0.5 })],
    [147, glass3({ wingOpen: 0.4, wingBeat: 0.3, snarl: 1, nod: 0.05, gaze: 0.5, lid: 0.2, fistR: 0.6, fistL: 0.6, charge: 1.1 })],
    [150, glass3({ wingOpen: 0.4, wingBeat: 0.6, nod: 0.05, gaze: 0.3, fistR: 0.8, fistL: 0.8, point: 1, snarl: 0.6, charge: 1.1 })],
    // The back somersault home, legs tucked.
    [176, f2({ fistR: 0.6, fistL: 0.6, snarl: 0.4, charge: 0.9 })],
    // Admires his crescent on the glass and chuckles; then slaps his tail into his own shadow, which splashes and closes.
    [194, f2({ gaze: 0.5, lookX: 0.7, lookY: 0.5, nod: -0.2, snarl: 0.5, charge: 0.7 })],
    [202, f2({ gaze: 0.5, lookX: 0.7, lookY: 0.5, nod: -0.15, snarl: 0.9, crouch: 0.6, charge: 0.7 })],
    [205, f2({ gaze: 0.5, lookX: 0.6, lookY: 0.5, nod: -0.28, snarl: 0.9, crouch: -0.4, charge: 0.7 })],
    [208, f2({ gaze: 0.48, lookX: 0.6, lookY: 0.5, nod: -0.15, snarl: 0.8, crouch: 0.5, charge: 0.7 })],
    [211, f2({ gaze: 0.45, lookX: 0.5, lookY: 0.4, nod: -0.22, snarl: 0.7, crouch: -0.2, charge: 0.7 })],
    [220, f2({ nod: 0.42, lookY: -0.6, gaze: -0.15, tailLift: 1, tailSway: -0.6, tailCurl: 0.5, charge: 0.7 })],
    [224, f2({ nod: 0.48, lookY: -0.7, gaze: -0.1, tailLift: -0.7, tailSway: 0.35, tailCurl: -0.2, crouch: 0.6, flash: 0.02, charge: 0.8 })],
    [232, f2({ nod: 0.3, lookY: -0.4, gaze: 0, tailLift: 0, tailSway: 0, snarl: 0.4, charge: 0.6 })],
    [244, f2({ nod: 0.1, gaze: 0.25, snarl: 0.4, lid: 0.3, charge: 0.6 })],
    [276, f2({})]
  ];
  const flip = somersault({ at: 152, air: 22, dir: -1, height: 6, crouch: 0 });
  return {
    keys,
    lanes: {
      pitch: [[0, 0], [25, 0], [28, 0.7], [30, 1.45], [46, 1.5], [47, 0], ...flip.pitch.slice(0)],
      dy: [[0, 0], [109, 0], [110, 93], [150, 93], [174, 0], [276, 0]],
      sx: [[0, 0], [109, 0], [110, 0.62], [150, 0.62], [174, 0], [276, 0]],
      sy: [[0, 0], [109, 0], [110, 0.62], [150, 0.62], [174, 0], [276, 0]]
    }
  };
}
function trickCF2Track() {
  const lookUp = (p = {}) => f2({ neckUp: 2, nod: -0.45, lookY: 0.8, charge: 0.9, ...p });
  const catchKey = (side, i) => {
    const r = side !== "L" ? { ...R(20, side === "both" ? 8 : 13, 19), fistR: 0.9 } : { ...R(13, 3.5, 10), fistR: 0.4 };
    const l = side !== "R" ? { ...L2(22, side === "both" ? -8 : -1, 15), fistL: 0.9 } : { ...L2(13, -3.5, 10.5), fistL: 0.4 };
    const dir2 = side === "R" ? 1 : side === "L" ? -1 : 0;
    return f2({ ...r, ...l, nod: 0.1, lookY: 0.1, neckUp: 1.7, neckReach: -2.6, roll: dir2 * 0.14, gaze: dir2 * 0.3, snarl: 0.6, charge: 1.1 + i * 0.1, flash: 0.03, hover: side === "both" ? 3.6 : 4.3 });
  };
  const pressKey = (side, i) => f2({ ...side !== "L" ? { ...R(16, 2.8, 4.5), fistR: -0.4 } : {}, ...side !== "R" ? { ...L2(16, -2.8, 5), fistL: -0.4 } : {}, nod: 0.25, lookY: -0.3, snarl: 0.3, charge: 1.15 + i * 0.1, wingBeat: 0.3 });
  const keys = [
    [0, f2({})],
    [12, lookUp({})],
    [28, lookUp({ nod: -0.3, lookY: 0.5 })]
  ];
  const catches = beats["trick_c-f2"].catches;
  const sides = ["L", "R", "L", "R", "both"];
  catches.forEach((c2, i) => {
    const s2 = sides[i];
    keys.push([c2 - 3, f2({ nod: -0.1, gaze: s2 === "R" ? 0.3 : s2 === "L" ? -0.3 : 0, lookY: 0.3, charge: 1, wingBeat: 0.6 })]);
    keys.push([c2, catchKey(s2, i)]);
    keys.push([c2 + 5, pressKey(s2, i)]);
  });
  keys.push(
    // Down onto the dial on his hind legs with the ball in both hands before his chest, the wings folded.
    [90, f2({ hover: 0, rear: 1, wingOpen: -1, ...R(14, 3.2, 10.5), ...L2(14, -3.2, 11), fistR: -0.5, fistL: -0.5, nod: 0.3, charge: 1.6, snarl: 0.4, crouch: 1.2, ...size(1.03, 0.97) })],
    [94, f2({ hover: 0, rear: 1, wingOpen: -1, ...R(14, 3.2, 10.5), ...L2(14, -3.2, 11), fistR: -0.5, fistL: -0.5, nod: 0.3, charge: 1.6, snarl: 0.4 })],
    // Holds it out before him in both paws and turns once with it, looking down into it (his forelegs are short: the
    // ball cannot go over his head, so it is shown off in front).
    [100, f2({ hover: 0, rear: 1, wingOpen: -0.78, ...R(18, 3.6, 12), ...L2(18, -3.6, 12.5), fistR: -0.8, fistL: -0.8, neckReach: -1, neckUp: 0.4, nod: 0.35, lookY: -0.35, charge: 1.6 })],
    [118, f2({ hover: 0, rear: 1, wingOpen: -0.78, ...R(18, 3.6, 12.5), ...L2(18, -3.6, 13), fistR: -0.8, fistL: -0.8, neckReach: -1, neckUp: 0.4, nod: 0.3, lookY: -0.3, charge: 1.7 })],
    // The throw up out of the picture: down into a crouch with the ball at his belly, then both paws fling it up
    // past his face as the head snaps back out of its way; the same downstroke lifts him off the dial again.
    [120, f2({ hover: 0, rear: 1, wingOpen: -0.78, ...R(15, 3.4, 6), ...L2(15, -3.4, 6.5), fistR: -0.8, fistL: -0.8, crouch: 1.8, neckReach: -1, neckUp: 0.3, nod: 0.45, lookY: -0.4, charge: 1.7, wingBeat: 0.7, ...size(1.04, 0.96) })],
    [122, f2({ hover: 1.5, rear: 0.6, wingOpen: 0.3, wingBeat: -0.8, ...R(19, 4, 25), ...L2(19, -4, 25.5), fistR: -0.9, fistL: -0.9, crouch: -1, neckReach: -3.2, neckUp: 1.6, nod: -0.7, lookY: 0.9, roar: 0.8, charge: 1.8, flash: 0.06, ...size(0.96, 1.05) })],
    [132, f2({ wingBeat: 0.4, neckUp: 2.5, nod: -0.6, lookY: 0.9, charge: 1.2 })],
    // The starfall: he watches it come down round him.
    [150, f2({ gaze: -0.3, lookX: -0.6, nod: 0.2, charge: 1 })],
    [164, f2({ gaze: 0.3, lookX: 0.6, nod: 0.25, charge: 1, tailSway: -0.4, tailLift: 0.6 })],
    // The bat: the crescent swings round at the last big star, sending it at the viewer.
    [172, f2({ gaze: 0.2, nod: 0.1, snarl: 0.6, tailSway: -1, tailLift: 1, tailCurl: 0.8, crouch: 1.5, charge: 1.1 })],
    [176, f2({ gaze: 0.45, nod: 0.05, snarl: 0.9, tailSway: 1, tailLift: 0.8, tailCurl: -0.3, crouch: -0.5, wingBeat: -0.5, charge: 1.2, flash: 0.04 })],
    [182, f2({ gaze: 0.5, nod: 0.05, snarl: 0.8, tailSway: 0.6, tailLift: 0.4, charge: 1, wide: 0.5 })],
    [192, f2({ gaze: 0.35, snarl: 0.5, lid: 0.3, charge: 0.8 })],
    [230, f2({ gaze: -0.3, lookX: -0.5, nod: 0.3, charge: 0.6 })],
    [260, f2({ gaze: 0.05, nod: 0.05, snarl: 0.3, lid: 0.2 })],
    [288, f2({})]
  );
  keys.sort((a, b) => a[0] - b[0]);
  return {
    keys,
    lanes: {
      // the bat lives in the lane too: a wind-up turn away, then the whole body whips round past the front
      twist: [[0, 0], [100, 0], [118, TAU2], [160, TAU2], [172, TAU2 - 0.7], [175, TAU2 + 0.55], [177, TAU2 + 0.75], [186, TAU2 + 0.3], [204, TAU2], [288, TAU2]],
      orb: [[0, 0], [33, 0], [34, 0.25], [46, 0.4], [58, 0.55], [70, 0.7], [82, 0.9], [90, 1], [118, 1.25], [122, 1.25], [123, 0], [288, 0]]
    }
  };
}
function showTrack() {
  const heraldic = { rear: 0.95, wingOpen: 1, wingBeat: 1.3, wingSweep: 0.6, neckUp: 1.3, nod: -0.06, gaze: 0.2, snarl: 0.25, lid: 0.15, charge: 0.8, fistR: -0.3, fistL: -0.3 };
  const slam = { ...foreR(15.5, 7.5, 1.8), ...foreL(15.5, -7.5, 1.8) };
  return [
    [0, { hidden: 1 }],
    [51, { hidden: 1 }],
    // Comes down from above the frame, beating hard, legs tucked, then reaches for the ground.
    [52, { ...WIDE, wingBeat: -0.7, point: 1, tuck: 0.7, jump: 12, bodyPitch: 0.25, nod: 0.3, fistR: 0.6, fistL: 0.6 }],
    [55, { ...WIDE, wingBeat: 0.75, point: 1, tuck: 0.6, jump: 12, bodyPitch: 0.25, nod: 0.25, fistR: 0.6, fistL: 0.6 }],
    [58, { ...WIDE, wingBeat: -0.6, point: 1, tuck: 0.2, jump: 11, bodyPitch: 0.22, roar: 0.3, nod: 0.2, fistR: -0.6, fistL: -0.6 }],
    [60, { ...WIDE, wingBeat: 0.6, point: 1, jump: 10, bodyPitch: 0.2, roar: 0.6, nod: 0.2, fistR: -0.6, fistL: -0.6 }],
    // the stall over the stone: nose up, the wings swept forward as brakes, the hind feet reaching ahead
    [63, { ...WIDE, wingOpen: 1.15, wingBeat: 0.5, wingSweep: -0.4, bodyPitch: -0.3, rear: 0.6, jump: 4, point: 0.2, roar: 0.4, nod: 0.3, ...footR(0.6, 4.3, 5.2), ...footL(0.6, -4.3, 5.2) }],
    [65, { ...WIDE, wingOpen: 1.1, wingBeat: 0.6, wingSweep: -0.2, bodyPitch: -0.1, rear: 0.45, jump: 1, crouch: 1.8, roar: 0.3, nod: 0.3, ...size(1.04, 0.96) }],
    // The heavy landing: hind feet, then both wrists slammed down wide, the wings up.
    [66, braced({ wingOpen: 0.95, wingBeat: 0.5, crouch: 6.5, lean: 0.6, bodyPitch: 0.35, nod: 0.45, snarl: 0.8, flash: 0.12, fistR: 0.9, fistL: 0.9, ...slam, ...size(1.08, 0.92) })],
    [72, braced({ wingOpen: 0.85, wingBeat: 0.35, crouch: 6, lean: 0.5, bodyPitch: 0.3, nod: 0.45, snarl: 0.6, fistR: 0.9, fistL: 0.9, ...slam })],
    // Rises on the hind legs, the wings thrown wide; the pearl flares.
    [86, { rear: 1, ...WIDE, wingOpen: 1.15, wingBeat: 0.95, crouch: 1, lift: 0.6, neckUp: 1.5, nod: -0.1, fistR: -0.6, fistL: -0.6, charge: 1.8 }],
    [98, { rear: 1, ...WIDE, wingOpen: 1.1, wingBeat: 1.2, wingSweep: 0.35, crouch: 0.6, lift: 0.5, neckUp: 1.5, nod: -0.05, fistR: -0.6, fistL: -0.6, charge: 1.4 }],
    // The roar to the sun with a column of flame.
    [104, { rear: 1, ...WIDE, wingOpen: 1.1, wingBeat: 1.25, wingSweep: 0.6, bodyPitch: -0.15, lift: 1.4, neckUp: 3.6, nod: -1.45, fire: 1, fistR: 0.8, fistL: 0.8, charge: 1.6 }],
    [122, { rear: 1, ...WIDE, wingOpen: 1.1, wingBeat: 1.3, wingSweep: 0.6, bodyPitch: -0.17, lift: 1.5, neckUp: 3.6, nod: -1.45, fire: 1, fistR: 0.8, fistL: 0.8, charge: 1.6 }],
    [126, { rear: 1, ...WIDE, lift: 0.8, neckUp: 2.4, nod: -0.4, fire: 0, roar: 0.3, charge: 1 }],
    // The heraldic pose: reared, the wings raised behind his back, the head high; held still, then he settles.
    [132, heraldic],
    [144, heraldic],
    [151, {}],
    [168, {}]
  ];
}
var peekHang = (p = {}) => ({ hidden: 1, noShadow: 1, ...p });
var springUp = (p = {}) => ({ rear: 0.6, wingOpen: 0.8, wingBeat: 0.9, point: 1, ...p });
var tracks = {
  idle: [
    [0, {}],
    [18, { gaze: -0.08, tailSway: 0.15 }],
    [36, { nod: 0.04, charge: 0.25, tailSway: -0.1, wingBeatR: 0.08 }],
    [42, { nod: 0.04, charge: 0.25, tailSway: -0.08, wingBeatR: -0.03 }],
    [54, { tilt: 0.04, gaze: 0.06 }],
    [72, {}]
  ],
  "idle-f2": [
    [0, f2({})],
    [12, f2({ nod: -0.04, tailSway: 0.2, charge: 0.7 })],
    [24, f2({ gaze: 0.1, tilt: 0.03 })],
    [36, f2({ nod: 0.03, charge: 0.6 })],
    [48, f2({})]
  ],
  walk: [
    [0, { crouch: 0.6, nod: 0.06 }],
    [6, { crouch: 0.6, nod: -0.04, gaze: 0.04 }],
    [12, { crouch: 0.6, nod: 0.06 }],
    [18, { crouch: 0.6, nod: -0.04, gaze: -0.04 }],
    [24, { crouch: 0.6, nod: 0.06 }]
  ],
  // Sits up on the haunches and shades his eyes from the low sun with the hand of the near wing; glances away.
  look: [
    [0, {}],
    [4, { rear: 0.35, nod: -0.05, neckUp: 0.4 }],
    [8, { rear: 0.6, ...R(16, 3.6, 22.5), fistR: -0.5, nod: -0.22, lookY: 0.45, lid: 0.35, neckUp: 1.2, gaze: 0.12 }],
    [18, { rear: 0.6, ...R(16.2, 3.6, 22.7), fistR: -0.5, nod: -0.24, lookY: 0.45, lid: 0.4, neckUp: 1.3, gaze: 0.08 }],
    [22, { rear: 0.4, gaze: -0.6, lookX: -0.8, neckUp: 0.8 }],
    [28, { rear: 0.15, gaze: -0.55, lookX: -0.8, neckUp: 0.5 }],
    [36, {}]
  ],
  // Spreads the near wing high off his back and nibbles the membrane at its root; a glowing scale falls.
  fidget_a: [
    [0, {}],
    [6, { wingOpenR: 0.4, gaze: 0.3 }],
    [12, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.15, gaze: 2.1, nod: 0.35, neckReach: -3.9, tilt: 0.25, lookX: 0.6 }],
    [18, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.15, gaze: 2.13, nod: 0.38, neckReach: -4, tilt: 0.25, lookX: 0.6, roar: 0.25 }],
    [21, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.15, gaze: 2.13, nod: 0.36, neckReach: -4, tilt: 0.25, lookX: 0.6 }],
    [24, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.18, gaze: 2.17, nod: 0.4, neckReach: -4.1, tilt: 0.28, lookX: 0.6, roar: 0.25 }],
    [27, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.18, gaze: 2.17, nod: 0.38, neckReach: -4.1, tilt: 0.28, lookX: 0.6 }],
    [30, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.2, gaze: 2.2, nod: 0.42, neckReach: -4.2, tilt: 0.3, lookX: 0.6, roar: 0.3, snarl: 0.4 }],
    [33, { wingOpenR: 0.85, wingSweepR: 0.25, wingBeatR: 0.2, gaze: 2.15, nod: 0.38, neckReach: -4, tilt: 0.25, lookX: 0.6 }],
    // A shiver of the wing; he watches the scale fall.
    [36, { wingOpenR: 0.85, wingSweepR: 0.2, wingBeatR: 0.45, gaze: 0.6, nod: 0.3, lookX: 0.5, neckReach: -1 }],
    [38, { wingOpenR: 0.85, wingSweepR: 0.2, wingBeatR: -0.1, gaze: 0.5, nod: 0.3, lookX: 0.5 }],
    [40, { wingOpenR: 0.8, wingSweepR: 0.2, wingBeatR: 0.35, gaze: 0.45, nod: 0.35, lookX: 0.5, lookY: -0.4 }],
    [43, { wingOpenR: 0.75, wingSweepR: 0.15, wingBeatR: 0.05, gaze: 0.35, nod: 0.45, lookY: -0.6 }],
    [50, { brace: 0.4, wingOpenR: 0.15, gaze: 0.25, nod: 0.35, lookY: -0.5 }],
    [60, {}]
  ],
  fidget_b: [
    [0, {}],
    [6, { neckUp: 2, nod: -0.3, crouch: 0.2 }],
    [12, { neckUp: 3.6, nod: -0.62, roar: 1, lid: 0.6, wingOpen: 0.2, wingBeat: 0.2 }],
    [20, { neckUp: 3.2, nod: -0.55, roar: 0.95, blink: 1, wingOpen: 0.2, wingBeat: 0.25 }],
    [24, { neckUp: 1, nod: -0.1, roar: 0.1, blink: 1 }],
    [30, { nod: 0.05, lid: 0.2 }],
    [38, { tailLift: 0.9, tailSway: 0.3, gaze: -0.3, lookX: -0.5 }],
    [44, { tailLift: -0.35, tailSway: 0.1, gaze: -0.35, lookX: -0.6, crouch: 0.5 }],
    [48, { tailLift: 0, gaze: -0.3, lookX: -0.4 }],
    [60, {}]
  ],
  // Vaults off the wrists into a spinning hop, lands on all four, a happy roar.
  happy: [
    [0, {}],
    // a pterosaur launch: wings folded tight, the hind legs throw him over the planted wrists, the arms push, the
    // wings open only in the air
    [6, { crouch: 4, lean: 0.4, bodyPitch: 0.12, tailCurl: 0.3, wingOpen: 0 }],
    [8, { crouch: 4.6, lean: 0.75, bodyPitch: 0.24, tailCurl: 0.4, vault: 1, wingOpen: 0, ...foreR(12.5, 6, 1.8), ...foreL(12.5, -6, 1.8), ...size(1.05, 0.95) }],
    [10, { jump: 2.8, lean: 0.5, bodyPitch: -0.1, vault: 1, wingOpen: 0.05, point: 0.8, ...foreR(12.5, 6, 1.8), ...foreL(12.5, -6, 1.8), ...size(0.94, 1.08) }],
    [12, { ...WIDE, vault: 0, wingOpen: 0.9, wingBeat: 0.9, point: 1, jump: 6, tuck: 0.3 }],
    [14, { ...WIDE, wingBeat: -0.7, point: 1, jump: 9.5, tuck: 0.4 }],
    [16, { ...WIDE, wingBeat: 0.6, point: 1, jump: 13, tailCurl: 0.4, tuck: 0.5 }],
    [20, { ...WIDE, wingBeat: -0.4, point: 1, jump: 15, tailCurl: 0.4, tuck: 0.5 }],
    [26, { ...WIDE, wingBeat: 0.4, point: 0.6, jump: 8, tuck: 0.2 }],
    // stall: nose up, the wings spread forward as brakes, hind feet first
    [28, { ...WIDE, wingOpen: 1.1, wingBeat: 0.45, wingSweep: -0.35, bodyPitch: -0.25, rear: 0.5, jump: 3, point: 0.2 }],
    [29, { ...WIDE, wingBeat: 0.5, wingSweep: -0.2, bodyPitch: -0.1, rear: 0.4, jump: 1, crouch: 1.2 }],
    [30, braced({ wingOpen: 0.55, wingBeat: 0.1, crouch: 3.5, flash: 0.04, fistR: 0.3, fistL: 0.3, ...size(1.06, 0.94) })],
    [34, { brace: 0.6, wingOpen: 0.3, crouch: 1, roar: 1, nod: -0.4, neckUp: 1.6, snarl: 0.4 }],
    [40, { wingOpen: 0.1, roar: 0.2, nod: -0.1, neckUp: 0.4 }],
    [48, {}]
  ],
  tired: [
    [0, {}],
    [8, { crouch: 2, nod: 0.3, lid: 0.4, roar: 0.25, charge: -0.3, wingOpen: 0.1 }],
    [18, { crouch: 2.4, nod: 0.35, lid: 0.5, roar: 0.4, charge: -0.3, wingOpen: 0.1 }],
    [26, { crouch: 2.2, nod: 0.32, lid: 0.45, roar: 0.15, blink: 1, charge: -0.3 }],
    [36, {}]
  ],
  sleep_in: [
    [0, {}],
    [8, { crouch: 2.5, nod: 0.2, roar: 0.7, blink: 1, gaze: 0.2 }],
    [14, { crouch: 4.5, nod: 0.3, lid: 0.5, wingOpen: 0.3, wingSweep: 0.2, brace: 1 }],
    [22, { ...asleep, sleep: 0.6 }],
    [30, { ...asleep, sleep: 0.92 }],
    [36, asleep]
  ],
  // Wakes, bows into a stretch on the wrists (chest down, hips up), then rears with the wings thrown wide and yawns.
  sleep_out: [
    [0, asleep],
    [8, { ...asleep, sleep: 0.75, blink: 0, lid: 0.6 }],
    [12, { ...asleep, sleep: 0.4, blink: 0, lid: 0.4 }],
    [16, { brace: 1, lift: 1.6, bodyPitch: 0.42, ...foreR(19, 6.5, 1.8), ...foreL(19, -6.5, 1.8), neckReach: 2, nod: 0.3, roar: 0.6, blink: 1, lean: -0.6, tailLift: 0.5 }],
    [22, { rear: 1, ...WIDE, wingBeat: 0.5, neckUp: 3.2, nod: -0.55, roar: 1, blink: 1, fistR: -0.5, fistL: -0.5 }],
    [28, { wingOpen: 0.3, roar: 0.1, nod: 0.05, neckUp: 0.5 }],
    [36, {}]
  ],
  // Jolted awake: a jump with the wings thrown open, lands braced with the wings up as a hood, hissing.
  wake_startled: [
    [0, asleep],
    [3, { ...asleep, sleep: 0.7, blink: 0, wide: 1 }],
    [8, { ...WIDE, wingBeat: 0.7, jump: 5, wide: 1, snarl: 0.6, charge: 1.2, fistR: 0.5, fistL: 0.5 }],
    [13, braced({ wingOpen: 0.9, wingBeat: -0.2, crouch: 3, snarl: 1, charge: 1.4, flash: 0.1, fistR: 0.8, fistL: 0.8 })],
    [20, braced({ wingOpen: 0.35, crouch: 1, snarl: 0.3, charge: 0.7, fistR: 0.2, fistL: 0.2 })],
    [28, {}]
  ],
  hatch: [
    [0, { hidden: 1, egg: 1 }],
    [37, { hidden: 1, egg: 1 }],
    // Out of the egg: small, curled, the wings still wrapped round him, blinking.
    [38, { egg: 1, crouch: 7, ...size(0.7), blink: 1, tailCurl: 1, nod: 0.45, flash: 0.6, wrap: 0.6 }],
    [42, { egg: 1, crouch: 4.5, ...size(0.8), wide: 1, nod: 0.15, tailCurl: 0.6, wrap: 0.3 }],
    [43, { crouch: 4.2, ...size(0.82), wide: 1, nod: 0.12, tailCurl: 0.6, wrap: 0.25 }],
    // The wings unfold (he sits up to open them), the neck rises; a puff of flame.
    [46, { crouch: 2, ...size(0.9), wingOpen: 1.05, wingBeat: 0.5, neckUp: 2, nod: -0.3, wide: 0.6 }],
    [54, { crouch: 1, ...size(0.96), wingOpen: 0.6, wingBeat: 0.2, neckUp: 1.4, nod: -0.2, fire: 0.6, roar: 0.4 }],
    [58, { crouch: 0.6, wingOpen: 0.25, nod: 0, fire: 0, roar: 0.1, snarl: 0.3 }],
    [72, {}]
  ],
  peek: [
    [0, {}],
    [3, { crouch: 3, brace: 1, wingOpen: 0.4, bodyPitch: 0.12, lookY: 0.6, nod: -0.2 }],
    [5, springUp({ jump: 4, ...size(0.9, 1.15) })],
    [7, { ...WIDE, wingBeat: -0.7, point: 1, jump: 8, tuck: 0.4, ...size(0.86, 1.22) }],
    [8, { ...WIDE, wingBeat: 0.4, point: 1, jump: 10, tuck: 0.4, ...size(0.85, 1.25) }],
    [9, { hidden: 1, noShadow: 1 }],
    [22, { hidden: 1, noShadow: 1 }],
    // The head slides down from above the frame, upside down, slowly, nose first.
    [23, peekHang({ peekHang: 0.04, wide: 0.6, gaze: 0.1 })],
    [32, peekHang({ peekHang: 0.75, wide: 0.5, gaze: 0.05 })],
    [36, peekHang({ peekHang: 0.82, wide: 0.3 })],
    // looks along the painting to the left, then to the right
    [42, peekHang({ peekHang: 0.85, gaze: -0.55, lookX: -0.6, tilt: -0.05 })],
    [50, peekHang({ peekHang: 0.86, gaze: -0.6, lookX: -0.5, tilt: -0.08 })],
    [56, peekHang({ peekHang: 0.86, gaze: 0.5, lookX: 0.6, tilt: 0.05 })],
    [62, peekHang({ peekHang: 0.87, gaze: 0.55, lookX: 0.5 })],
    [64, peekHang({ peekHang: 0.87, gaze: 0.55, lookX: 0.5, blink: 1 })],
    // at us, the head on one side, a grin, two puffs of smoke
    [66, peekHang({ peekHang: 0.88, gaze: 0.15, lookX: 0, tilt: 0.12 })],
    [70, peekHang({ peekHang: 0.9, gaze: 0.12, tilt: 0.3, wide: 0.4 })],
    [74, peekHang({ peekHang: 0.92, gaze: 0.1, tilt: 0.32, snarl: 0.85 })],
    [84, peekHang({ peekHang: 0.92, gaze: 0.1, tilt: 0.3, snarl: 0.6 })],
    [90, peekHang({ peekHang: 0.95, gaze: 0, tilt: 0.1, snarl: 0.3 })],
    [92, peekHang({ peekHang: 0.97, gaze: 0, tilt: 0.05 })],
    [96, peekHang({ peekHang: 1e-3 })],
    // Drops home, lands on all four.
    [97, { ...WIDE, wingBeat: 0.5, point: 1, jump: 6 }],
    [100, braced({ wingOpen: 0.5, crouch: 3, flash: 0.04, fistR: 0.3, fistL: 0.3, ...size(1.05, 0.95) })],
    [104, {}],
    [108, {}]
  ],
  show: showTrack()
};
var lanes = {
  show: { dy: [[0, 0], [51, 0], [52, -255], [55, -165], [58, -87], [61, -33], [64, -9], [66, 0], [168, 0]] },
  happy: { twist: [[0, 0], [12, 0], [26, TAU2], [48, TAU2]] },
  hatch: {
    eggCrack: [[0, 0], [8, 0], [10, 0.2], [20, 0.4], [30, 0.7], [36, 1], [72, 1]],
    eggRock: [[0, 0], [14, 0], [16, 0.12], [18, -0.12], [20, 0.1], [22, 0], [28, 0], [30, 0.16], [32, -0.14], [34, 0], [72, 0]],
    eggOpen: [[0, 0], [37, 0], [38, 0.25], [42, 1], [72, 1]]
  },
  peek: { dy: [[0, 0], [4, 0], [5, -60], [8, -285], [9, 0], [50, 0], [51, -120], [54, 0], [60, 0]] },
  "happy-f2": {
    pitch: [[0, 0], [10, 0], [34, TAU2], [48, TAU2]]
  }
};
for (const [name, build] of [
  ["trick", trickTrack],
  ["trick_b", trickBTrack],
  ["trick_c", trickCTrack],
  ["phase", phaseTrack],
  ["trick-f2", trickF2Track],
  ["trick_b-f2", trickBF2Track],
  ["trick_c-f2", trickCF2Track]
]) {
  const { keys, lanes: l } = build();
  tracks[name] = keys;
  lanes[name] = l;
}
tracks["happy-f2"] = [
  [0, f2({})],
  [8, f2({ wingBeat: 0.8, crouch: 1, snarl: 0.4, fistR: 0.6, fistL: 0.6 })],
  [12, f2({ wingBeat: -0.7, point: 1, hover: 8, tuck: 0.35 })],
  [22, f2({ wingOpen: -0.68, point: 1, hover: 9, tuck: 0.35 })],
  [34, f2({ wingBeat: 0.6, point: 0.6, hover: 6, tuck: 0.3 })],
  [37, f2({ roar: 1, nod: -0.35, neckUp: 1.5, wingBeat: 0.3 })],
  [44, f2({ roar: 0.1 })],
  [48, f2({})]
];
tracks.sleep = [[0, asleep]];
tracks.calm = [
  [0, f2({})],
  [10, f2({ nod: -0.45, neckUp: 2, neckReach: 1, gaze: 0.35, wingBeat: 0.5 })],
  [26, f2({ nod: -0.5, neckUp: 2.5, neckReach: 1.5, gaze: 0.4, roar: 0.35, wingBeat: -0.2, hover: 6 })],
  [40, { form: 1, hover: 5, charge: 0.8, nod: -0.3, neckUp: 1, wingOpen: 1, wingBeat: 0.7 }],
  [52, { form: 0.55, hover: 3.5, charge: 1, wingOpen: 1, wingBeat: -0.35, point: 0.8 }],
  [62, { form: 0.12, hover: 1.2, charge: 0.9, wingOpen: 1, wingBeat: 0.9, point: 0.5 }],
  [68, { form: 0, crouch: 2.6, charge: 0.7, wingOpen: 0.85, wingBeat: 1, nod: 0.15 }],
  [78, { charge: 0.5, wingOpen: 0.75, wingBeat: 0.9, nod: -0.1 }],
  [92, { charge: 0.25, wingOpen: 0.5, wingBeat: 0.5 }],
  [102, {}]
];
var gesture = keyframer({ tracks, lanes, switches: SWITCHES, linear: LINEAR });

// works/zenit/src/spots.ts
var HOME = [-10, 0];
var SOL = { x: 356, y: 98, r: 29 };
var HOURS_R = 84;
var EDGE_R = 172;
var C0 = [0, 0];
var BLADE = { x0: -92, x1: -56, y: -60, h: 90 };
var ARM = { x: 96, y: -52, r: 24, h: 46 };
var at = (x, y, z = 0) => {
  const p = project([x, y, z]);
  return [p[0] / K, p[1] / K];
};
var c = at(C0[0], C0[1]);
var e = at(C0[0] + HOURS_R, C0[1]);
var n = at(C0[0], C0[1] + HOURS_R);
var f = at(C0[0], C0[1] - HOURS_R);
var DIAL = { cx: c[0], cy: (n[1] + f[1]) / 2, rx: (e[0] - c[0]) / 0.86, ry: (n[1] - f[1]) / 2 / 0.86 };
var g0 = at(BLADE.x0, BLADE.y);
var g1 = at(BLADE.x1, BLADE.y);
var ap = at(BLADE.x0 + 6, BLADE.y, BLADE.h);
var GNOMON = { x0: g0[0], x1: g1[0], foot: g0[1], apex: ap };
var SUN = { x: SOL.x / K, y: SOL.y / K, r: SOL.r / K };
var HORIZON = 252 / K;

// works/zenit/engine/body.ts
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var spline = (P3, t) => {
  const x = clamp(t, 0, 0.999999) * (P3.length - 1), i = Math.floor(x), a = x - i, b = a * a, c2 = b * a, p = P3[Math.max(0, i - 1)], q = P3[i], u = P3[i + 1], v = P3[Math.min(P3.length - 1, i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * q[k] + (u[k] - p[k]) * a + (2 * p[k] - 5 * q[k] + 4 * u[k] - v[k]) * b + (3 * q[k] - p[k] - 3 * u[k] + v[k]) * c2));
};
var num = (P3, t) => {
  const x = clamp(t, 0, 0.999999) * (P3.length - 1), i = Math.floor(x), a = x - i, p = P3[Math.max(0, i - 1)], q = P3[i], u = P3[i + 1], v = P3[Math.min(P3.length - 1, i + 2)];
  return 0.5 * (2 * q + (u - p) * a + (2 * p - 5 * q + 4 * u - v) * a * a + (3 * q - p - 3 * u + v) * a * a * a);
};
var TAU3 = Math.PI * 2;
function hide(r, K3, o) {
  if (r.dry || r.thin) return (t) => ({ p: K3[Math.round(clamp(t) * (K3.length - 1))].c, n: [0, 0, 1], d: [1, 0, 0] });
  const n2 = o.n ?? 18, m = o.m ?? (K3.length - 1) * 4, g = ++r.skin, C2 = K3.map((k) => k.c), S5 = K3.map((k) => k.s), F4 = K3.map((k) => k.f), w = K3.map((k) => k.w), fa = K3.map((k) => k.a), fb = K3.map((k) => k.b), e2 = K3.map((k) => k.e ?? 2);
  let ct = -1, c2 = C2[0], s2 = S5[0], f3 = F4[0], wt = 0, at0 = 0, bt = 0, ex = 1;
  const at2 = (t, a) => {
    if (t !== ct) {
      ct = t;
      c2 = spline(C2, t);
      s2 = spline(S5, t);
      f3 = spline(F4, t);
      wt = num(w, t);
      at0 = num(fa, t);
      bt = num(fb, t);
      ex = 2 / num(e2, t);
    }
    const ca = Math.cos(a), sa = Math.sin(a), k = 1 + (o.bump?.(t, a) ?? 0), x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * wt * k, y = Math.sign(sa) * Math.pow(Math.abs(sa), ex) * (sa > 0 ? at0 : bt) * k;
    return [c2[0] + s2[0] * x + f3[0] * y, c2[1] + s2[1] * x + f3[1] * y, c2[2] + s2[2] * x + f3[2] * y];
  };
  const G = [], N3 = [], L3 = [0], per = [];
  for (let i = 0; i <= m; i++) {
    G.push(Array.from({ length: n2 }, (_, j) => at2(i / m, j / n2 * TAU3)));
    if (i) L3.push(L3[i - 1] + Math.hypot(...sub(spline(C2, i / m), spline(C2, (i - 1) / m))));
    per.push(num(w, i / m) + (num(fa, i / m) + num(fb, i / m)) / 2);
  }
  for (let i = 0; i <= m; i++) {
    const c3 = spline(C2, i / m);
    N3.push(G[i].map((_, j) => {
      const u = sub(G[Math.min(m, i + 1)][j], G[Math.max(0, i - 1)][j]), v = sub(G[i][(j + 1) % n2], G[i][(j + n2 - 1) % n2]);
      let q = cross(v, u);
      if (dot(q, sub(G[i][j], c3)) < 0) q = mul(q, -1);
      return norm(q);
    }));
  }
  const width = Math.max(...per);
  for (let i = 0; i < m; i++) for (let j = 0; j < n2; j++) {
    const k = (j + 1) % n2, M3 = typeof o.mat === "function" ? o.mat((i + 0.5) / m, (j + 0.5) / n2 * TAU3) : o.mat, v = (q) => q / n2 * TAU3 * width * 0.5;
    r.poly([G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]], M3, 0, [N3[i][j], N3[i][k], N3[i + 1][k], N3[i + 1][j]], o.two, [[L3[i], v(j)], [L3[i], v(j + 1)], [L3[i + 1], v(j + 1)], [L3[i + 1], v(j)]], g);
  }
  for (const [on, i, sg] of [[o.cap0, 0, -1], [o.cap1, m, 1]]) if (on) {
    const d = norm(mul(sub(spline(C2, 1 * (i ? 1 : 0.02)), spline(C2, i ? 0.98 : 0)), sg)), M3 = typeof o.mat === "function" ? o.mat(i ? 1 : 0, 1) : o.mat;
    r.poly(G[i], M3, 0, G[i].map((_, j) => norm(add(N3[i][j], d, 1))), void 0, G[i].map((q) => [q[0], q[1]]), g);
  }
  return (t, a, out = 0) => {
    const p = at2(t, a), q = sub(at2(t, a + 0.05), at2(t, a - 0.05)), d = sub(at2(Math.min(1, t + 0.02), a), at2(Math.max(0, t - 0.02), a));
    let k = norm(cross(q, d));
    if (dot(k, sub(p, spline(C2, t))) < 0) k = mul(k, -1);
    return { p: add(p, k, out), n: k, d: norm(d) };
  };
}
function tuft(r, b, tip, w, out, m, dk, bend = 0.25, h = 0.45) {
  if (r.dry || r.thin) return;
  const d = sub(tip, b), l = Math.hypot(...d) || 1, D2 = mul(d, 1 / l), s2 = norm(cross(D2, out)), o = norm(cross(s2, D2)), g = ++r.skin, c2 = add(add(b, d, 0.52), o, l * bend * 0.5), A = add(b, s2, w), B = add(b, s2, -w), Ra = add(b, o, w * h * 1.6), a = add(c2, s2, w * 0.72), e2 = add(c2, s2, -w * 0.72), q = add(c2, o, w * h * 1.3), z = add(tip, o, -l * bend * 0.2);
  r.poly([A, Ra, q, a], m, 0, void 0, void 0, void 0, g);
  r.poly([a, q, z], m, 0, void 0, void 0, void 0, g);
  r.poly([Ra, B, e2, q], dk, 0, void 0, void 0, void 0, g);
  r.poly([q, e2, z], dk, 0, void 0, void 0, void 0, g);
}
function talon(r, b, d, dn, l, w, m) {
  if (r.dry || r.thin) return;
  const D2 = norm(d), s2 = norm(cross(D2, dn)), n2 = norm(cross(s2, D2)), sg = dot(n2, dn) > 0 ? 1 : -1, q = add(add(b, D2, l * 0.55), n2, sg * l * 0.06), t = add(add(b, D2, l * 0.95), n2, sg * l * 0.42), ring = (c2, k) => [add(c2, s2, k), add(c2, n2, -sg * k * 1.1), add(c2, s2, -k), add(c2, n2, sg * k * 0.8)], A = ring(b, w), B = ring(q, w * 0.66), g = ++r.skin;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    r.poly([A[i], A[j], B[j], B[i]], m, 0, void 0, void 0, void 0, g);
    r.poly([B[i], B[j], t], m, 0, void 0, void 0, void 0, g);
  }
}
function wire(r, P3, c2, glow2, w, bias = 0.3) {
  for (let i = 0; i + 1 < P3.length; i++) r.line(P3[i], P3[i + 1], c2, glow2, bias, w);
}
var lump = (t, a, t0, a0, rt, ra, h) => {
  let d = Math.abs(a - a0) % TAU3;
  if (d > Math.PI) d = TAU3 - d;
  const q = ((t - t0) / rt) ** 2 + (d / ra) ** 2;
  return q > 4 ? 0 : h * Math.exp(-q * 1.4);
};
function sheet(r, P3, m, two2, uv, sg = 1, bias = 0) {
  if (r.dry || r.thin) return;
  const g = ++r.skin, R2 = P3.length, C2 = P3[0].length, N3 = P3.map((row, i) => row.map((_, j) => {
    const u = sub(row[Math.min(C2 - 1, j + 1)], row[Math.max(0, j - 1)]), v = sub(P3[Math.min(R2 - 1, i + 1)][j], P3[Math.max(0, i - 1)][j]);
    return norm(mul(cross(u, v), sg));
  }));
  for (let i = 0; i + 1 < R2; i++) for (let j = 0; j + 1 < C2; j++) r.poly([P3[i][j], P3[i][j + 1], P3[i + 1][j + 1], P3[i + 1][j]], m, bias, [N3[i][j], N3[i][j + 1], N3[i + 1][j + 1], N3[i + 1][j]], two2, [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)], g);
}

// works/zenit/src/skin.ts
var P = (s2) => s2.split(" ").map(hex);
var cl = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
var fr2 = (x) => x - Math.floor(x);
var night = 0;
var front = -1;
var heat = 0;
var clock = 0;
function look(form, hot = 0, t = 0) {
  const k = cl((form - 0.05) / 0.9);
  night = k * k * (3 - 2 * k);
  front = form * 1.3 - 0.15;
  heat = hot;
  clock = t;
}
var flipA = { T: P("#ffb03a #ffd884 #fff6d8 #ffffff"), glow: 0.9, soft: true };
var flipB = { T: P("#a898ff #dfe2ff #ffffff #ffffff"), glow: 0.9, soft: true };
function M(m, d) {
  if (front <= -0.1) return m.day;
  if (front >= 1.15) return m.night;
  if (d < front - 0.07) return m.night;
  if (d < front) return d < front - 0.035 ? flipB : flipA;
  return m.day;
}
function scaled(T, ru, cv, edge, o = {}, dir2 = 1) {
  return { T, low: 0.5, ...o, pat: (q, l) => {
    let u = q[0] * dir2 / ru + 400, row = Math.floor(u), fu = u - row;
    const x = (r) => q[1] / cv + (r & 1) * 0.5 + 400;
    let c2 = x(row), k = Math.floor(c2), v = (c2 - k - 0.5) * 2;
    const cut = v * v * 0.62;
    if (fu < cut) {
      row--;
      fu += 1;
      c2 = x(row);
      k = Math.floor(c2);
      v = (c2 - k - 0.5) * 2;
      if (fu - 1 > cut - 0.3) return tone(T, l * 0.8 - 0.42);
    }
    const e2 = fu - v * v * 0.62;
    let s2 = l + (hs(row, k) - 0.5) * 0.16 + 0.12 - fu * 0.3;
    if (e2 < 0.2) {
      if (edge && l > 0.12) return tone(edge, l);
      s2 += 0.26;
    } else if (Math.abs(v) < 0.18 && fu < 0.7) s2 += 0.12;
    return tone(T, s2);
  } };
}
var plates = (T, seam, dim, o = {}) => ({ T, low: 0.5, ...o, pat: (q, l) => {
  const f3 = fr2(q[0] / 1.75 + 50);
  if (f3 < 0.17) return l > 0.05 ? seam : dim;
  return tone(T, l + 0.12 - (f3 - 0.17) * 0.42);
} });
var flat = (T, o = {}) => ({ T, ...o });
var COPPER = P("#2b0716 #5f0e1c #9c2119 #d6481b #fb8a34 #ffd680");
var COPPER_D = P("#1c0614 #3d0a1c #6a1420 #9c2a1e #cc5226 #f0903e");
var SAPH = P("#05061a #0e1238 #1b2464 #3044a0 #6684de #d6e4ff");
var SAPH_D = P("#040414 #0a0c2a #131a4a #222f78 #4058b0 #8ea6ec");
var RIM = hex("#ffe9a8");
var RIMN = hex("#c8d2ff");
var EDGE_N = P("#3a3c86 #6a72c8 #a8b6f8 #e6ecff");
var S = {
  scale: { day: scaled(COPPER, 2.3, 2.5, null, { rim: RIM }), night: scaled(SAPH, 2.3, 2.5, EDGE_N, { rim: RIMN }) },
  fine: { day: scaled(COPPER, 1.55, 1.75, null, { rim: RIM }), night: scaled(SAPH, 1.55, 1.75, EDGE_N, { rim: RIMN }) },
  limb: { day: scaled(COPPER, 2, 2.1, null, { rim: RIM }, -1), night: scaled(SAPH, 2, 2.1, EDGE_N, { rim: RIMN }, -1) },
  back: { day: scaled(COPPER_D, 2.3, 2.5, null, { rim: RIM }), night: scaled(SAPH_D, 2.3, 2.5, EDGE_N, { rim: RIMN }) },
  belly: { day: plates(P("#5a2a38 #97604f #d2a273 #f5d8a4 #fff4d2"), hex("#c8842a"), hex("#4a1c2a")), night: plates(P("#07061a #100f2a #1c1c44 #34386e #6a72b4"), hex("#9aa4ff"), hex("#2a2660")) },
  lip: { day: flat(P("#7a2c26 #b8603c #eaa262 #ffd596 #fff0c4")), night: flat(P("#141340 #2a2c70 #5056a8 #8e98e4 #e0e6ff")) },
  fin: { day: flat(P("#06283a #0b5563 #1a948f #56d2b4 #c8ffe0"), { low: 0.4 }), night: flat(P("#1a1450 #3a2c94 #6a5ad8 #a8a0ff #f0f0ff"), { glow: 0.25, low: 0.4 }) },
  finDk: { day: flat(P("#04182a #073c4c #106a70 #2ea698 #7ee0c0"), { low: 0.4 }), night: flat(P("#0e0a34 #241c68 #463aa6 #7a6ee4 #c4c0ff"), { glow: 0.2, low: 0.4 }) },
  web: { day: { T: P("#0a4454 #147a80 #35b8a4 #8cecc8 #e4fff0"), glow: 0.2, pat: (q, l) => {
    const s2 = Math.abs(Math.sin(q[1] * 9));
    return s2 < 0.2 ? hex("#073c4c") : tone(P0.web, l * 0.6 + 0.3 + q[0] * 0.3);
  } }, night: { T: P("#1a1450 #3a2c94 #6a5ad8 #a8a0ff"), glow: 0.4, pat: (q, l) => {
    const s2 = Math.abs(Math.sin(q[1] * 9));
    return s2 < 0.2 ? hex("#d8dcff") : tone(P0.webN, l * 0.6 + q[0] * 0.4);
  } } },
  horn: { day: ringed(P("#3a1c22 #7a4a38 #bc8a58 #ecc98c #fff2cc")), night: ringed(P("#16143a #34346e #6068b0 #a2ace8 #f4f6ff")) },
  bone: { day: flat(P("#5a2c2a #a06a48 #dcae74 #ffe2ac #fffbe4")), night: flat(P("#1c1a4a #3c3e84 #7278c4 #b2baf4 #ffffff")) }
};
var P0 = { web: P("#0a4454 #147a80 #35b8a4 #8cecc8 #e4fff0"), webN: P("#1a1450 #3a2c94 #6a5ad8 #a8a0ff") };
function ringed(T) {
  return { T, pat: (q, l) => {
    const f3 = fr2(q[0] * 4.2);
    return tone(T, l + 0.15 - (f3 < 0.24 ? 0.5 : 0) + (f3 > 0.24 && f3 < 0.5 ? 0.16 : 0));
  } };
}
var one = (m) => ({ day: m, night: m });
var GOLD = { T: P("#4a1e10 #8c4a14 #d08a1e #ffc83e #fff0a0"), spec: true };
var GOLD_D = { T: P("#2e1210 #5c2c12 #985a18 #d09428 #ffd868"), spec: true };
var goldDuo = one(GOLD);
var CLAW = { day: { T: P("#140810 #33161e #6a3a34 #b88462 #ffe6bc"), spec: true }, night: { T: P("#100c28 #2c2a60 #6a6cb8 #b8c0f4 #ffffff"), spec: true } };
var SOCKET = { day: { T: P("#16060e #340a14 #5c141a #8c281e") }, night: { T: P("#04040f #0a0a24 #14143e #22265c") } };
var TOOTH = { T: P("#a07a5e #dcc09a #fff6e0 #ffffff") };
var GEM = { day: { T: P("#083848 #0f8088 #38d0c0 #c8fff0"), glow: 0.3, spec: true }, night: { T: P("#3a2c94 #7a6ee4 #c4c0ff #ffffff"), glow: 0.7, spec: true } };
var MOUTH = { T: P("#1c0410 #3c0a1c #741628 #a83036") };
var TONGUE = { T: P("#5c1226 #a8303c #e8606a #ffa8a0") };
var FIREMAT = { T: P("#d0400e #ff8a20 #ffd060 #fff4c8"), glow: 0.95, soft: true };
var CORONA_D = { T: P("#3c2f9c #5c4ac8 #8272ee #a898ff"), glow: 0.9, soft: true };
var CORONA = { T: P("#7a68e8 #b4a8ff #dfe2ff #ffffff"), glow: 0.95, soft: true };
var MOON = { day: { T: P("#4a5c84 #8498bc #bcd0e4 #ecf6fa #ffffff"), spec: true }, night: { T: P("#6a5ad8 #a8a0ff #e0e4ff #ffffff"), glow: 0.6, spec: true } };
var INK = hex("#16060e");
var GLASS = { T: P("#c87a1e #ffc04a #ffe9a0 #fffbe8"), glow: 0.35, spec: true };
var GLASS_D = { T: P("#4a6a86 #8ab4c8 #c8ecec #ffffff"), glow: 0.1, spec: true };
var PANE = [P("#c06a12 #ffae24 #ffd858 #fff4b0"), P("#a84410 #f07a18 #ffae34 #ffe07a"), P("#8a1c16 #d8401c #ff7a2c #ffb860"), P("#6c1024 #b8202c #ee4a34 #ff9058"), P("#4c0c30 #8c163c #cc2c48 #ff6e60")];
var DEEP = P("#06283a #0a4a60 #126e80 #1f9a9a");
var TEAL = P("#06414e #0f8c90 #3cd2bc #c0fff0");
var ROSE = P("#6a1450 #b83478 #f470a0 #ffc4d0");
var HOT = P("#ff9a20 #ffd050 #fff0a8 #ffffff");
var VOID = [P("#0c1040 #1c2878 #3450c0 #7a9cf4"), P("#0a0c34 #181f66 #2a3ea6 #5a78e0"), P("#080a28 #141852 #222f88 #4460c8"), P("#06071e #101240 #1c2470 #3448a8"), P("#050516 #0c0c30 #181a56 #2c3488")];
var LEAD = hex("#2a0a18");
var LEAD_HI = hex("#8c4a1c");
var LEADN = hex("#02020c");
var LEADN_HI = hex("#5a62c0");
var GOLDC = hex("#ffd060");
var STAR = hex("#f4f6ff");
var STAR2 = hex("#a8b4ff");
var RINGS = [0, 0.13, 0.27, 0.42, 0.58, 0.75, 0.9, 1.01];
var CUTS = [1, 2, 2, 3, 3, 4, 5];
function glass(q, l, nt) {
  const t = cl(q[0]), k = Math.floor(q[1]), v = cl(q[1] - k), L3 = 33, wd = 3 + t * 21, wav = t + Math.sin(v * Math.PI) * 0.035;
  let b = 0;
  while (b < 6 && wav > RINGS[b + 1]) b++;
  const n2 = CUTS[b], off = b & 1 ? 0.5 : 0, c2 = v * n2 + off, i = Math.floor(c2), f3 = c2 - i, dT = Math.min(wav - RINGS[b], RINGS[b + 1] - wav) * L3, dV = Math.min(f3, 1 - f3) / n2 * wd, out = v < 0.02 || v > 0.98;
  const lit = cl(l * 0.42 + 0.46), dy = (t - 0.665) * L3, dx = (v - 0.5) * wd, R2 = Math.hypot(dx, dy);
  if (R2 < 4.6 && k < 3) {
    if (R2 > 3.9) return nt ? LEADN : LEAD;
    if (R2 > 3.1) return nt ? STAR2 : GOLDC;
    const a = Math.atan2(dy, dx), ray2 = Math.abs(fr2(a / Math.PI * 4 + 0.5) - 0.5) * 2;
    if (nt) return Math.hypot(dx - 1.1, dy - 0.5) > 2.5 && R2 < 2.9 ? STAR : VOID[1][lit > 0.6 ? 2 : 1];
    const hotStar = R2 < 1.35 || R2 < 3.1 && ray2 < 0.95 - (R2 - 1.2) * 0.5;
    return hotStar ? tone(R2 < 1.35 ? HOT : PANE[0], lit + 0.2) : tone(DEEP, lit - 0.1);
  }
  if (!out && (dT < 0.3 || dV < 0.3)) {
    if (nt) return dT < 0.3 && lit > 0.45 ? LEADN_HI : LEADN;
    return heat > 1 - t ? GOLDC : lit > 0.72 && dT < 0.16 ? LEAD_HI : LEAD;
  }
  const h = hs(i + k * 7, b + 3), mid3 = cl(Math.min(dT, dV) / 2.2) * 0.42 - 0.12, s2 = lit + mid3 + (h - 0.5) * 0.2;
  if (nt) {
    const gx = Math.floor(dx / 1.1), gy = Math.floor(dy / 1.1), st = hs(gx + k * 31, gy);
    if (st > 0.955) {
      const tw = 0.5 + 0.5 * Math.sin(clock * 5 + st * 900);
      return tw > 0.35 ? STAR : STAR2;
    }
    return tone(VOID[Math.min(4, b)], s2 - 0.12);
  }
  if (heat > 0 && t > 1 - heat * 1.02) return tone(HOT, s2 + 0.15);
  if (b === 6) return tone(i & 1 ? TEAL : PANE[4], s2);
  if (b === 3 && h > 0.6) return tone(ROSE, s2);
  return tone(PANE[Math.min(4, b)], s2);
}
var WING = { day: { T: PANE[2], glow: 0.35, soft: false, low: 0.5, pat: (q, l) => glass(q, l, false) }, night: { T: VOID[2], glow: 0.35, low: 0.5, pat: (q, l) => glass(q, l, true) } };
var WINGFLIP = { T: PANE[2], glow: 0.35, low: 0.5, pat: (q, l) => {
  const d = 0.6 + 0.4 * cl(q[0]) + (hs(Math.floor(q[1] * 5), Math.floor(q[0] * 8)) - 0.5) * 0.12;
  if (front > d || front >= 1.14) return glass(q, l, true);
  if (front > d - 0.06 && front > -0.1) return tone(HOT, l * 0.4 + 0.6);
  return glass(q, l, false);
} };
var arm = (q, l, nt) => {
  const u = q[0] * 0.24 + 40, v = q[1] * 0.24 + 40 + (Math.floor(u) & 1) * 0.5, a = Math.min(fr2(u), 1 - fr2(u)), b = Math.min(fr2(v), 1 - fr2(v)), h = hs(Math.floor(u), Math.floor(v)), s2 = cl(l * 0.42 + 0.44) + (h - 0.5) * 0.3 + Math.min(a, b) * 0.4;
  if (Math.min(a, b) < 0.075) return nt ? LEADN : LEAD;
  return tone(nt ? VOID[1 + Math.floor(h * 3)] : heat > 0.8 ? HOT : PANE[1 + Math.floor(h * 3)], s2);
};
var WEB = { day: { T: PANE[2], glow: 0.35, low: 0.5, pat: (q, l) => arm(q, l, false) }, night: { T: VOID[2], glow: 0.35, low: 0.5, pat: (q, l) => arm(q, l, true) } };
var IRIS = P("#8a2008 #e06a10 #ffb422 #ffe86a #fffbd0");
var IRISN = P("#5c4ac8 #a898ff #dfe2ff #ffffff");
function eye(look3, up, wide, back) {
  return { T: IRIS, glow: 0.7, pat: (q) => {
    const y = q[1] - look3 * 0.3, z = q[2] - up * 0.22, r = Math.hypot(y, z * 0.8);
    if (night > 0.5) return r > 0.82 ? IRISN[1] : r > 0.55 ? IRISN[2] : IRISN[3];
    if (Math.hypot(q[1] - back * 0.34, q[2] - 0.42) < 0.2) return [255, 255, 255];
    if (Math.abs(q[1]) > 0.93 || r > 0.97) return hex("#3a0a08");
    const slit = (0.1 + wide * 0.16) * Math.sqrt(Math.max(0, 1 - (z * 1.05) ** 2));
    if (Math.abs(y) < slit) return INK;
    if (Math.abs(y) < slit + 0.07) return IRIS[0];
    const st = Math.sin(Math.atan2(z, y) * 19 + r * 3) * 0.6;
    let v = 3.3 - r * 2.2 - z * 1.3 + st * 0.55;
    return IRIS[Math.max(1, Math.min(4, Math.round(v)))];
  } };
}
var SUNT = P("#e8640c #ffa01c #ffd050 #fff2a8 #ffffff");
var PEARL = (dark2) => dark2 ? { T: P("#02020a #06061a #0e0e30 #202458"), glow: 0.05, spec: true } : { T: SUNT, glow: 0.95, soft: true, pat: (q) => {
  const r = Math.hypot(q[1], q[2]), a = Math.atan2(q[2], q[1]), w = Math.sin(a * 3 + r * 7 - clock * 2.4) + Math.sin(a * 5 - r * 4 + clock * 1.7) * 0.6;
  return SUNT[Math.max(0, Math.min(4, Math.round(3.9 - r * 3.1 + w * 0.7)))];
} };

// works/zenit/src/hero.ts
var sat = (x) => clamp(x);
var smooth2 = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
var lerp = (a, b, u) => a + (b - a) * u;
var HP = Math.PI / 2;
var SZ = [0, 0, 1];
var vlerp = (a, b, u) => mixV(a, b, u);
var YAW = 0.62;
var HEAD_SCALE = 1.42;
var STRIDE = 40 / 4.6;
var PEEK_TOP = 80;
var REST_OPEN = 0.4;
var NM = (s2) => s2 < 0 ? "\u041B" : "\u041F";
var LR = (s2) => s2 < 0 ? "L" : "R";
var limbHide = (r, P3, R2, front2, mat, tag, n2 = 14, m = 0, bump) => {
  r.tag = tag;
  for (let i = 0; i + 1 < P3.length; i++) r.hull(tag, P3[i], P3[i + 1], R2[i][0] * 0.86, R2[i + 1][0] * 0.86);
  const K3 = P3.map((c2, i) => {
    const d = norm(sub(P3[Math.min(P3.length - 1, i + 1)], P3[Math.max(0, i - 1)]));
    let f3 = add(front2, d, -dot(front2, d));
    if (len(f3) < 0.05) f3 = cross(d, [0, 1, 0]);
    f3 = norm(f3);
    return { c: c2, s: norm(cross(d, f3)), f: f3, w: R2[i][0], a: R2[i][1], b: R2[i][2] ?? R2[i][1] };
  });
  return hide(r, K3, { n: n2, m: m || (P3.length - 1) * 4, mat, bump, cap0: true, cap1: true });
};
function frameF(o, fwd, up) {
  const f3 = norm(fwd);
  let s2 = cross(up, f3);
  if (len(s2) < 1e-4) s2 = cross(SZ, f3);
  s2 = norm(s2);
  return new F3(o, f3, s2, cross(f3, s2));
}
function lineFrames(P3, start, up0) {
  const n2 = P3.length, tan = (i) => norm(sub(P3[Math.min(n2 - 1, i + 1)], P3[Math.max(0, i - 1)])), make = (i, up) => {
    const f3 = tan(i);
    let u = add(up, f3, -dot(up, f3));
    if (len(u) < 1e-4) u = cross(f3, [0, 1, 0]);
    u = norm(u);
    return new F3(P3[i], f3, cross(u, f3), u);
  };
  const out = new Array(n2);
  out[start] = make(start, up0);
  for (let i = start + 1; i < n2; i++) out[i] = make(i, out[i - 1].u);
  for (let i = start - 1; i >= 0; i--) out[i] = make(i, out[i + 1].u);
  return out;
}
var blendFrame = (a, b, u) => frameF(vlerp(a.o, b.o, u), norm(vlerp(a.f, b.f, u)), norm(vlerp(a.u, b.u, u)));
function tongue(r, a, dir2, side, l, w, ph, m = CORONA) {
  if (r.dry || r.thin) return;
  let p = a;
  for (let k = 1; k <= 4; k++) {
    const u = k / 4, q = add(add(a, dir2, l * u), side, Math.sin(ph + u * 2.6) * l * 0.26 * u);
    r.cap(p, q, w * (1.25 - u * 0.95), w * (1.25 - u * 1.18) + 0.05, k > 2 ? CORONA_D : m);
    p = q;
  }
}
function head(r, H3, j, p) {
  const d = 0.75, P3 = (x, y, z) => H3.p(x, y, z), open = sat(p.roar + p.snarl * 0.3 + p.fire * 0.9), fine = M(S.fine, d), back = M(S.back, d), lip = M(S.lip, d), bone = M(S.bone, d), horn = M(S.horn, d), finM = M(S.fin, 0.9), finD = M(S.finDk, 0.9);
  r.tag = "\u0433\u043E\u043B\u043E\u0432\u0430";
  const K3 = [[-4.6, 0.7, 0.6, 0.6, 0.6], [-3.8, 0.75, 2.3, 2.1, 2.2], [-1.9, 0.85, 3.3, 2.75, 2.7, 2.2], [0.4, 0.85, 3.5, 2.75, 2.6, 2.3], [2.3, 0.62, 3.05, 2.3, 2.3, 2.4], [4.1, 0.2, 2.4, 1.72, 1.9, 2.5], [5.9, -0.15, 2.05, 1.32, 1.6, 2.6], [7.7, -0.42, 1.88, 1.16, 1.4, 2.6], [9.2, -0.5, 1.8, 1.36, 1.35, 2.4], [10.3, -0.72, 1.35, 1.05, 1.15, 2.2], [10.9, -0.85, 0.5, 0.45, 0.5]];
  const mir = (t, a, tt, aa, rt, ra, h) => lump(t, a, tt, aa, rt, ra, h) + lump(t, a, tt, Math.PI - aa, rt, ra, h);
  const S12 = hide(r, K3.map(([x, z, w, a, b, e2]) => ({ c: P3(x, 0, z), s: H3.s, f: H3.u, w, a, b, e: e2 })), {
    n: 34,
    m: 38,
    cap0: true,
    cap1: true,
    bump: (t, a) => mir(t, a, 0.36, 0.62, 0.13, 0.5, 0.17 + p.snarl * 0.05) + mir(t, a, 0.45, 0.2, 0.09, 0.32, -0.16) + mir(t, a, 0.26, -0.42, 0.13, 0.5, 0.12) + mir(t, a, 0.82, 0.75, 0.07, 0.4, 0.22) + mir(t, a, 0.62, -0.5, 0.16, 0.34, 0.07 + p.snarl * 0.1) + lump(t, a, 0.62, HP, 0.2, 0.2, 0.06),
    mat: (t, a) => {
      const y = a > Math.PI + HP ? a - TAU2 : a > HP ? Math.PI - a : a;
      if (t > 0.3 && y < -0.52) return lip;
      if (Math.abs(a - HP) < 0.34 && t < 0.86) return back;
      return fine;
    }
  });
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", P3(-1.6, 0, 0.8), P3(1.6, 0, 0.6), 2.6, 2.4);
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", P3(3.4, 0, 0), P3(9, 0, -0.5), 1.8, 1.3);
  const JJ = H3.at(0.9, 0, -1.55).pitch(open * 0.66).at(-0.9, 0, 1.55), Q = (x, y, z) => JJ.p(x, y, z);
  r.tag = "\u0447\u0435\u043B\u044E\u0441\u0442\u044C";
  const JK = [[0.2, -1.7, 1.4, 1, 1], [1.6, -2.05, 2.5, 0.75, 1.15], [3.6, -2.2, 2.2, 0.62, 1.1], [5.8, -2.3, 1.8, 0.5, 0.95], [7.8, -2.35, 1.55, 0.5, 0.85], [9.2, -2.35, 1.15, 0.45, 0.75], [9.9, -2.3, 0.4, 0.3, 0.3]];
  const belly = M(S.belly, d);
  hide(r, JK.map(([x, z, w, a, b]) => ({ c: Q(x, 0, z), s: JJ.s, f: JJ.u, w, a, b, e: 2.3 })), { n: 20, m: 20, cap0: true, cap1: true, mat: (_t, a) => {
    const w = Math.abs(a - 3 * HP);
    return w < 0.62 ? belly : w < 1.32 ? fine : lip;
  } });
  for (let k = 0; k < 3; k++) {
    const b = Q(8.6 - k * 1.7, 0, -3.05);
    tuft(r, b, add(b, JJ.v(-0.75, 0, -1), 1.7 - k * 0.3), 0.55, H3.s, finM, finD, 0.25);
  }
  if (open > 0.05) {
    r.tag = "\u0440\u043E\u0442";
    r.ell(H3.at(4.9, 0, -1.75 - open * 1.35), [0, 0, 0], [4, 1.75, 0.5 + open * 1.55], p.fire > 0.2 ? FIREMAT : MOUTH);
    r.ell(JJ, [5, 0, -1.72], [3, 1.05, 0.42], TONGUE);
    const tt = Q(8.4, 0, -1.55 + open * 0.3);
    r.cap(Q(6.4, 0, -1.6), tt, 0.6, 0.28, TONGUE);
  } else for (const s2 of [-1, 1]) {
    r.tag = "\u0433\u0443\u0431\u044B";
    wire(r, [P3(10.4, s2 * 0.6, -1.72), P3(8.6, s2 * 1.62, -1.86), P3(6.4, s2 * 1.86, -1.82), P3(4.2, s2 * 2.3, -1.75 + p.snarl * 0.3), P3(2.4, s2 * 3.1, -1.35 + p.snarl * 0.5), P3(1.2, s2 * 2.9, -0.7 + p.snarl * 0.4)], INK, 0, 0.75, 0.8);
  }
  r.tag = "\u0437\u0443\u0431\u044B";
  const dn = H3.v(0, 0, -1), jup = JJ.v(0, 0, 1);
  for (const s2 of [-1, 1]) {
    for (let k = 0; k < 6; k++) talon(r, P3(9.7 - k * 1.12, s2 * (1.1 + k * 0.19), -1.55), dn, H3.v(-1, 0, 0), k === 1 ? 1.75 + open * 0.35 : 0.72 + 0.32 * open + (k === 4 ? 0.35 : 0), k === 1 ? 0.42 : 0.3, TOOTH);
    if (open > 0.1) for (let k = 0; k < 5; k++) talon(r, Q(9 - k * 1.15, s2 * (0.95 + k * 0.2), -1.85), jup, H3.v(-1, 0, 0), k === 0 ? 1.4 : 0.7, 0.3, TOOTH);
  }
  r.tag = "\u043C\u043E\u0440\u0434\u0430";
  for (const s2 of [-1, 1]) {
    r.ell(H3.at(10, s2 * 0.92, 0.12).turn(s2 * 0.5).pitch(-0.4), [0, 0, 0], [0.62, 0.3, 0.34], M(SOCKET, d));
  }
  const nh = P3(8.9, 0, 0.72);
  tuft(r, nh, add(nh, H3.v(0.35, 0, 1), 2.1), 0.75, H3.s, finM, finD, -0.25);
  for (let k = 0; k < 4; k++) {
    const b = P3(7.4 - k * 1.35, 0, 0.75 + k * 0.32);
    tuft(r, b, add(b, H3.v(-0.55, 0, 0.8), 1.25), 0.6, H3.s, finM, finD, 0.2);
  }
  for (const s2 of [-1, 1]) {
    const E = H3.at(2.75, s2 * 2.5, 0.92).turn(s2 * 0.86).roll(-s2 * 0.16), ry = 1.72 + p.wide * 0.12, rz = 1.12 + p.wide * 0.26, sh2 = p.blink > 0.5, top = sh2 ? -0.75 : 0.62 - p.lid * 1.15 - p.snarl * 0.25 + p.wide * 0.3, A = (y, z, x = 0.72) => E.p(x, s2 * y, z);
    r.tag = "\u0433\u043B\u0430\u0437" + NM(s2);
    r.ell(E, [-0.12, 0, 0], [0.62, ry + 0.42, rz + 0.4], M(SOCKET, d));
    r.ell(E, [0.12, 0, 0], [0.66, ry, rz], eye(p.lookX * s2, p.lookY, p.wide, -s2));
    r.ell(E, [0.2, 0, 0], [0.72, ry + 0.14, rz + 0.14], fine, (q) => q[2] < top);
    r.ell(E, [0.2, 0, 0], [0.7, ry + 0.12, rz + 0.12], fine, (q) => q[2] > (sh2 ? -0.7 : -0.74));
    const hw = Math.sqrt(Math.max(0.05, 1 - top * top)) * ry;
    wire(r, [A(-hw, top * rz - 0.1, 0.55), A(-hw * 0.4, top * rz + 0.04, 0.95), A(hw * 0.4, top * rz + 0.06, 0.95), A(hw, top * rz - 0.02, 0.5)], INK, 0, 0.5, 0.75);
    r.tag = "\u0431\u0440\u043E\u0432\u044C";
    const b0 = P3(4.7, s2 * 1.75, 1.15 - p.snarl * 0.35), b1 = P3(2.6, s2 * 3, 2.35 - p.snarl * 0.2 + p.wide * 0.25), b2 = P3(-0.4, s2 * 3.7, 3);
    r.cap(b0, b1, 0.42, 0.72, back);
    r.cap(b1, b2, 0.72, 0.4, back);
    talon(r, b2, H3.v(-1, s2 * 0.45, 0.35), H3.v(0, 0, 1), 2.3, 0.45, bone);
    for (let k = 0; k < 3; k++) {
      const q = vlerp(b0, b1, 0.35 + k * 0.36);
      tuft(r, q, add(q, H3.v(-0.5, s2 * 0.5, 0.75), 0.95), 0.42, H3.v(1, s2, 0.4), finM, finD, 0.2);
    }
    j[s2 > 0 ? "eyeR" : "eyeL"] = A(0, 0);
  }
  for (const s2 of [-1, 1]) {
    r.tag = "\u0440\u043E\u0433" + NM(s2);
    const f3 = p.fold, B = P3(-1.7, s2 * 1.65, 2.7), D1 = H3.v(-0.9, s2 * (0.22 + 0.3 * f3), 0.5 - 0.75 * f3), c1 = add(B, D1, 4.4), c2 = add(add(B, D1, 8.6), H3.v(0.15, s2 * 0.5, 1.3 * (1 - f3))), tip = add(add(B, D1, 11.4), H3.v(1.2, s2 * 0.7, 3.9 * (1 - f3))), C2 = [B, c1, c2, tip], N3 = 7;
    for (let k = 0; k < N3; k++) r.cap(spline(C2, k / N3), spline(C2, (k + 1) / N3), 1.12 * (1 - (k / N3) ** 1.4 * 0.84), 1.12 * (1 - ((k + 1) / N3) ** 1.4 * 0.84), horn);
    r.cap(add(B, D1, -0.4), add(B, D1, 0.7), 1.36, 1.24, GOLD);
    for (const g of [0.36, 0.42]) {
      const q = spline(C2, g), q2 = spline(C2, g + 0.03);
      r.cap(q, q2, 1.02, 1, GOLD);
    }
    j[s2 > 0 ? "ray0" : "rayL0"] = tip;
    j[s2 > 0 ? "hornR" : "hornL"] = tip;
    if (night > 0.05) r.dot(tip, [255, 255, 255], night, 1.1);
    r.tag = "\u043A\u043E\u0440\u043E\u043D\u0430";
    const rays = [];
    for (let k = 0; k < 4; k++) {
      const a = P3(-1 - k * 0.25, s2 * (3 - k * 0.12), 1.5 - k * 1.05), dir2 = norm(H3.v(-1, s2 * (0.52 + 0.05 * k), (0.42 - k * 0.42) * (1 - 0.6 * f3))), l = [6.6, 7, 5.8, 4][k] * (1 - 0.35 * f3), m = add(add(a, dir2, l * 0.55), H3.v(0, s2 * 0.45, 0)), t = add(a, dir2, l);
      rays.push([a, m, t]);
      r.cap(a, m, 0.42, 0.32, bone);
      r.cap(m, t, 0.32, 0.07, bone);
      if (k < 2) j[(s2 > 0 ? "ray" : "rayL") + (k + 1)] = t;
    }
    for (let k = 0; k < 3; k++) {
      const G = [];
      for (let i = 0; i <= 4; i++) {
        const u = i / 4, row = [];
        for (let q = 0; q <= 4; q++) {
          const v = q / 4, e2 = u * (0.94 - 0.3 * Math.sin(v * Math.PI));
          row.push(add(vlerp(spline(rays[k], e2), spline(rays[k + 1], e2), v), H3.s, s2 * 0.3 * Math.sin(v * Math.PI) * u));
        }
        G.push(row);
      }
      sheet(r, G, M(S.web, 1), M(S.web, 1), (i, q) => [i / 4, k + q / 4], s2);
    }
    if (night > 0.2) for (let k = 0; k < 4; k++) tongue(r, rays[k][2], norm(sub(rays[k][2], rays[k][0])), H3.u, 2.4 * night, 0.4, p.ph + k * 2 + s2);
    r.tag = "\u0443\u0441\u044B";
    const w0 = P3(8.2, s2 * 1.75, -1.2), w1 = add(P3(6.4, s2 * 3, -2.9), p.barbel, 0.3), w2 = add(P3(3.4, s2 * 3.9, -5 + Math.sin(p.ph * 0.33) * 0.5), p.barbel, 0.9), w3 = add(P3(0.2, s2 * 5, -4.4 + Math.sin(p.ph * 0.33 + 1) * 1.1), p.barbel, 1.5), W2 = [w0, w1, w2, w3];
    for (let k = 0; k < 9; k++) r.cap(spline(W2, k / 9), spline(W2, (k + 1) / 9), 0.3 * (1 - k / 10), 0.3 * (1 - (k + 1) / 10), k > 6 ? finM : lip);
    for (let k = 0; k < 4; k++) {
      const q = S12(0.2 - k * 0.012, -0.55 - k * 0.12 + (s2 < 0 ? 0 : 0), 0);
      const b = P3(0.6 - k * 0.95, s2 * (2.95 - k * 0.1), -1.1 - k * 0.15);
      tuft(r, b, add(b, H3.v(-1, s2 * 0.4, -0.35), 1.5 - k * 0.12), 0.45, H3.v(0, s2, 0.2), k & 1 ? finM : back, k & 1 ? finD : back, 0.3);
    }
  }
  j.nose = P3(10.7, 0, -0.4);
  j.mouth = P3(8.8, 0, -1.9 - open * 1.1);
  j.crown = P3(-1.8, 0, 3.4);
  j.head = P3(0, 0, 0);
  j.snout = P3(6, 0, 0);
}
var LN = 76;
function bodyLine(r, K3, start, up0, from = 0) {
  const pts = K3.map((k) => k.p), n2 = K3.length - 1, P3 = [], W2 = [], Hh = [], D2 = [];
  for (let i = 0; i <= LN; i++) {
    const u = i / LN, x = u * n2, a = Math.min(n2 - 1, Math.floor(x)), f3 = x - a;
    P3.push(spline(pts, u));
    W2.push(lerp(K3[a].w, K3[a + 1].w, f3));
    Hh.push(lerp(K3[a].h, K3[a + 1].h, f3));
    D2.push(lerp(K3[a].d, K3[a + 1].d, f3));
  }
  const Fr = lineFrames(P3, Math.round(start / n2 * LN), up0), Rg = r;
  if (!r.dry) {
    for (let i = 0; i < LN; i += 4) {
      const e2 = Math.min(LN, i + 4), x = i / LN * n2;
      Rg.hull(x < 8 ? "\u0445\u0432\u043E\u0441\u0442" : x < 12.6 ? "\u0442\u0435\u043B\u043E" : "\u0448\u0435\u044F", P3[i], P3[e2], Math.min(W2[i], Hh[i]) * 0.88, Math.min(W2[e2], Hh[e2]) * 0.88);
    }
    if (!r.thin) {
      r.tag = "\u0442\u0435\u043B\u043E";
      const at2 = (t) => D2[Math.min(LN, Math.round(t * LN))];
      hide(r, Fr.map((F4, i) => ({ c: P3[i], s: F4.s, f: F4.u, w: W2[i], a: Hh[i] * 1, b: Hh[i] * 1, e: 2.05 })), {
        n: 26,
        m: LN,
        cap0: true,
        cap1: true,
        bump: (t, a) => {
          const x = t * n2, m = (aa, xx, rx, ra, h) => lump(x, a, xx, aa, rx, ra, h) + lump(x, a, xx, Math.PI - aa, rx, ra, h);
          return lump(0, a, 0, HP, 1, 0.3, 0.06) + m(0.35, 10.9, 1.1, 0.7, 0.09) + m(-0.5, 11.2, 0.9, 0.55, 0.08) + m(0.2, 8.9, 1, 0.7, 0.1) + (x > 9.4 && x < 10.8 ? Math.max(0, Math.sin(x * 14)) * 0.022 * Math.max(0, Math.cos(a) ** 2) : 0) - lump(0, a, 0, 3 * HP - 0.72, 1, 0.12, 0.035) - lump(0, a, 0, 3 * HP + 0.72, 1, 0.12, 0.035);
        },
        mat: (t, a) => {
          const d = at2(t), w = Math.abs(a - 3 * HP);
          if (w < 0.66 && t > 0.2) return M(S.belly, d);
          if (Math.abs(a - HP) < 0.5) return M(S.back, d);
          return M(t < 0.3 || t > 0.82 ? S.fine : S.scale, d);
        }
      });
      for (let i = from + 2; i < LN - 2; i += 2) {
        const F4 = Fr[i], h = Hh[i];
        if (h < 0.5) continue;
        const x = i / LN * n2, big = i >> 1 & 1, wing3 = Math.exp(-(((x - 11) / 1.1) ** 2)), l = (0.9 + 0.62 * h) * (big ? 1.25 : 0.78) * (1 - wing3 * 0.45), b = F4.p(0, 0, h * 0.94), f3 = M(S.fin, D2[i]), k = M(S.finDk, D2[i]);
        r.tag = "\u0433\u0440\u0435\u0431\u0435\u043D\u044C";
        tuft(r, b, add(b, norm(add(F4.u, F4.f, -0.8)), l), 0.5 + 0.17 * h, F4.s, big ? f3 : M(S.lip, D2[i]), k, 0.28);
      }
    }
  }
  return { P: P3, W: W2, H: Hh, D: D2, Fr };
}
function crescent(r, tip, dirT, side, j) {
  r.tag = "\u043F\u043E\u043B\u0443\u043C\u0435\u0441\u044F\u0446";
  const up = norm(cross(side, dirT)), sd2 = norm(cross(dirT, up)), m = M(MOON, 1), C2 = (a, rad, off, h = 0) => add(add(add(tip, dirT, 8.1 + (off - 1.9) * 0.9 - Math.cos(a) * rad), up, Math.sin(a) * rad), sd2, h), N3 = 16, A = 2.25;
  if (!r.dry && !r.thin) {
    for (let k = 0; k < N3; k++) {
      const a = -A + k / N3 * 2 * A, b = -A + (k + 1) / N3 * 2 * A;
      for (const s2 of [-1, 1]) {
        r.poly([C2(a, 6.6, 1.9), C2(b, 6.6, 1.9), C2(b, 5.3, 2.35, s2 * 0.55), C2(a, 5.3, 2.35, s2 * 0.55)], m, 0.1);
        r.poly([C2(a, 5.3, 2.35, s2 * 0.55), C2(b, 5.3, 2.35, s2 * 0.55), C2(b, 4.3, 3.3), C2(a, 4.3, 3.3)], m, 0.1);
      }
    }
    if (night > 0.3) for (let k = 0; k < 7; k++) {
      const a = -A * 0.8 + k / 6 * 1.6 * A;
      tongue(r, C2(a, 6.5, 1.9), norm(add(mul(dirT, -Math.cos(a)), up, Math.sin(a))), sd2, 1.8 * night, 0.3, k * 2.1 + night, CORONA);
    }
  }
  r.cap(add(tip, dirT, -1.4), add(tip, dirT, -2.9), 0.92, 0.98, GOLD);
  r.cap(add(tip, dirT, -1.8), add(tip, dirT, 1.2), 0.75, 0.55, GOLD_D);
  r.ball(add(tip, dirT, 2.7), 0.8, M(GEM, 1));
  r.hull("\u0445\u0432\u043E\u0441\u0442", tip, add(tip, dirT, 5), 0.6, 0.6);
  j.tailTip = tip;
  j.crescent = add(tip, dirT, 5);
  j.crescentA = C2(-A, 5.4, 2.4);
  j.crescentB = C2(A, 5.4, 2.4);
}
function pearl(r, F4, glow2, ph, dark2, j) {
  r.tag = "\u0436\u0435\u043C\u0447\u0443\u0436\u0438\u043D\u0430";
  if (!r.dry && !r.thin) {
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU2, b = F4.p(-0.15, Math.cos(a) * 3.4, Math.sin(a) * 3.4), o = F4.v(0, Math.cos(a), Math.sin(a));
      tuft(r, add(b, F4.f, 0.25), add(b, norm(add(o, F4.f, -0.22)), k & 1 ? 1.7 : 2.7), 0.62, F4.f, k & 1 ? M(S.fin, 0) : GOLD, k & 1 ? M(S.finDk, 0) : GOLD_D, -0.12);
    }
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU2, b = (k + 1) / 16 * TAU2;
      r.cap(F4.p(0.25, Math.cos(a) * 3.1, Math.sin(a) * 3.1), F4.p(0.25, Math.cos(b) * 3.1, Math.sin(b) * 3.1), 0.52, 0.52, k & 1 ? GOLD : GOLD_D);
    }
  }
  const q = 2.7 + glow2 * 0.18;
  r.ell(F4, [0.1, 0, 0], [1.5, q, q], PEARL(dark2));
  if (dark2) for (let k = 0; k < 11; k++) {
    const a = k / 11 * TAU2 + ph * 0.2, up = Math.sin(a);
    if (up > 0.5) continue;
    const o = F4.v(0, Math.cos(a), up);
    tongue(r, add(F4.p(0.9, 0, 0), o, 2.3), norm(add(o, F4.f, 0.4)), F4.f, 1.4 + 0.5 * Math.sin(ph + k), 0.36, ph + k * 1.7);
  }
  j.chest = F4.p(0, 0, 0);
  j.pearl = F4.p(1.6, 0, 0);
}
function toes(r, F4, fist, ground, big, m, tag, s2) {
  r.tag = tag;
  for (let k = 0; k < 3; k++) {
    const y = (k - 1) * 0.95 * big, a = F4.p(0.9 * big, y * 0.95, 0.05), b2 = F4.p((2.3 - Math.abs(k - 1) * 0.25) * big, y * 1.35, 0.42 * big - fist * 0.9), c2 = F4.p((3.4 - Math.abs(k - 1) * 0.35 - fist * 1.9) * big, y * 1.5, -0.3 * big - fist * 1.5);
    r.cap(a, b2, 0.72 * big, 0.6 * big, m);
    r.cap(b2, c2, 0.6 * big, 0.5 * big, m);
    const d = norm(sub(c2, b2));
    r.cap(vlerp(b2, c2, 0.72), vlerp(b2, c2, 0.95), 0.63 * big, 0.6 * big, GOLD);
    talon(r, c2, norm(add(d, F4.u, ground > 0.5 ? 0.15 : -0.5 - fist * 0.6)), mul(F4.u, -1), 2.1 * big, 0.46 * big, M(CLAW, 0.9));
  }
  const b = F4.p(-0.3, -s2 * 1.15 * big, 0.1);
  r.cap(b, F4.p(0.7, -s2 * 1.75 * big, -0.1), 0.5 * big, 0.4 * big, m);
  talon(r, F4.p(0.7, -s2 * 1.75 * big, -0.1), F4.v(0.75, -s2 * 0.5, -0.35), mul(F4.u, -1), 1.6 * big, 0.38 * big, M(CLAW, 0.9));
}
function leg(r, Pv, BU, s2, hock, toeDir, j) {
  const n2 = NM(s2), hip = Pv.p(-0.9, s2 * 3.2, -1.2), knee = ik(hip, hock, 7.6, 7, BU.v(1, s2 * 0.25, 0.1)), ball = add(hock, toeDir, 5), pre = Pv.p(-1, s2 * 2.2, 1.4), L1 = (t) => t < 0.45 ? 0.42 : t < 0.75 ? 0.6 : 0.78, P3 = [pre, vlerp(hip, knee, 0.32), vlerp(hip, knee, 0.78), knee, vlerp(knee, hock, 0.35), vlerp(knee, hock, 0.8), hock, vlerp(hock, ball, 0.55), ball];
  limbHide(r, P3, [[1.5, 2.6, 2.6], [2.5, 3.6, 3.3], [2, 2.4, 2.2], [1.55, 1.85, 1.5], [1.5, 1.45, 2], [1, 1.05, 1.2], [1.05, 1.05, 1.15], [0.95, 0.95, 0.95], [1.15, 1, 0.9]], Pv.f, (t, a) => M(Math.abs(a - HP) < 0.5 && t > 0.36 ? S.belly : S.limb, L1(t)), "\u043D\u043E\u0433\u0430" + n2, 16, 34);
  r.tag = "\u043D\u043E\u0433\u0430" + n2;
  const kf = norm(add(Pv.f, vnorm2(sub(knee, hock)), 0.5));
  tuft(r, add(knee, kf, 1.2), add(add(knee, kf, 1.2), norm(add(kf, SZ, 0.5)), 2), 0.95, Pv.s, M(S.fin, 0.6), M(S.finDk, 0.6), 0.2);
  const sp = add(hock, norm(sub(hock, vlerp(knee, ball, 0.5))), 0.7);
  talon(r, sp, norm(add(mul(norm([toeDir[0], toeDir[1], 0]), -1), SZ, 0.35)), SZ, 2.3, 0.5, M(CLAW, 0.9));
  const w0 = vlerp(hock, ball, 0.3), w1 = vlerp(hock, ball, 0.52);
  r.cap(w0, w1, 1.24, 1.22, GOLD);
  r.cap(vlerp(w0, w1, 0.35), vlerp(w0, w1, 0.65), 1.36, 1.34, GOLD_D);
  const fwd = norm([toeDir[0], toeDir[1], 0]), gr = sat((4 - ball[2]) / 3), F4 = frameF(ball, norm(vlerp(add(toeDir, fwd, 0.6), fwd, gr)), SZ);
  r.ell(F4, [0.3, 0, 0], [1.6, 1.55, 0.95], M(S.limb, 0.8));
  toes(r, F4, 0, gr, 1.12, M(S.limb, 0.85), "\u0441\u0442\u043E\u043F\u0430" + n2, s2);
  r.hull("\u0441\u0442\u043E\u043F\u0430" + n2, ball, F4.p(3.4, 0, 0), 0.9, 0.7);
  j["knee" + LR(s2)] = knee;
  j["heel" + LR(s2)] = hock;
  j["foot" + LR(s2)] = ball;
}
var vnorm2 = norm;
var UPPER = 7.4;
var LOWER = 7;
function foreleg(r, Pv, BU, s2, paw, fist, ground, j, G = BU) {
  const n2 = NM(s2), sh2 = Pv.p(8.6, s2 * 3.9, -1);
  let to = paw;
  const d = sub(to, sh2), L3 = len(d);
  if (L3 > (UPPER + LOWER) * 0.995) to = add(sh2, d, (UPPER + LOWER) * 0.995 / L3);
  if (L3 < 3.2) to = add(sh2, L3 > 1e-3 ? mul(d, 1 / L3) : Pv.f, 3.2);
  const elbow = ik(sh2, to, UPPER, LOWER, norm(Pv.v(-1, s2 * 0.3, 0.35))), pre = Pv.p(8, s2 * 2.9, 1.6), P3 = [pre, vlerp(sh2, elbow, 0.18), vlerp(sh2, elbow, 0.62), elbow, vlerp(elbow, to, 0.32), vlerp(elbow, to, 0.75), to];
  const bk = norm(sub(mul(vlerp(sh2, to, 0.5), 1), elbow));
  limbHide(r, P3, [[1.5, 2.2, 2.2], [1.95, 2.5, 2.4], [1.45, 1.75, 1.6], [1.2, 1.35, 1.4], [1.35, 1.4, 1.55], [0.95, 1, 1], [0.95, 0.95, 0.95]], len(sub(vlerp(sh2, to, 0.5), elbow)) > 0.3 ? bk : Pv.f, (t, a) => M(Math.abs(a - HP) < 0.42 && t > 0.3 ? S.belly : S.limb, 0.2 + t * 0.4), "\u0440\u0443\u043A\u0430" + n2, 15, 28);
  r.tag = "\u0440\u0443\u043A\u0430" + n2;
  const eo = norm(add(sub(elbow, to), sub(elbow, sh2), 0.6));
  tuft(r, add(elbow, eo, 0.7), add(elbow, eo, 3.1), 0.7, Pv.s, M(S.fin, 0.5), M(S.finDk, 0.5), 0.2);
  r.tag = "\u0431\u0440\u0430\u0441\u043B\u0435\u0442" + n2;
  const b0 = vlerp(elbow, to, 0.52), b1 = vlerp(elbow, to, 0.78), ax = norm(sub(b1, b0)), out = norm(add(mul(Pv.s, s2), ax, -s2 * dot(Pv.s, ax)));
  r.cap(b0, b1, 1.28, 1.2, GOLD);
  r.cap(vlerp(b0, b1, -0.08), vlerp(b0, b1, 0.08), 1.44, 1.44, GOLD_D);
  r.cap(vlerp(b0, b1, 0.92), vlerp(b0, b1, 1.08), 1.38, 1.38, GOLD_D);
  r.ball(add(vlerp(b0, b1, 0.5), out, 1.2), 0.62, M(GEM, 0.55));
  const fd = norm(sub(to, elbow)), flat2 = norm([G.f[0] + G.s[0] * s2 * 0.3, G.f[1] + G.s[1] * s2 * 0.3, -0.15]), F4 = frameF(to, norm(vlerp(norm(add(fd, BU.v(0.5, 0, 0))), flat2, ground)), BU.u);
  r.tag = "\u043A\u0438\u0441\u0442\u044C" + n2;
  r.ell(F4, [0.35, 0, -0.1], [1.7, 1.55, 1.05], M(S.limb, 0.6));
  toes(r, F4, sat(fist), ground, 0.98, M(S.limb, 0.62), "\u043A\u0438\u0441\u0442\u044C" + n2, s2);
  r.hull("\u043A\u0438\u0441\u0442\u044C" + n2, to, F4.p(2.6 - sat(fist), 0, -0.3), 0.95, 0.7);
  j["shoulder" + LR(s2)] = sh2;
  j["elbow" + LR(s2)] = elbow;
  j["hand" + LR(s2)] = F4.p(2.4, 0, -0.4);
  j["fore" + LR(s2)] = [to[0], to[1], Math.max(0, to[2] - 1.1)];
}
var HUM = 12;
var FORE = 16;
var FINGERS = [40, 35, 29];
var SPAR = norm([0.12, 0.96, 0.26]);
var WING_BACK = norm(add([-1, 0, -0.25], SPAR, -dot([-1, 0, -0.25], SPAR)));
var FAN = [0.1, 0.74, 1.4];
var FLEX = [0.18, 0.3, 0.22];
var LAG = [0.25, 0.6, 1];
var MANTLE = [[-0.1, 0.14, 0.98], [-0.55, 0.16, 0.82], [-0.9, 0.12, 0.42]];
var WRIST_FOLD = [2, 3.2, 1.6];
var WRIST_LIFT = [-0.5, 8, 19];
var WRIST_OPEN = mul(SPAR, (HUM + FORE) * 0.998);
var HOVER_BEAT = 0.75;
var DIVE_FWD = 0.55;
var FLY_TURN = 0.42;
var VIEW = norm(CAM);
function beatSweep(v, beat, sweep) {
  const y = v[1] * Math.cos(beat) - v[2] * Math.sin(beat), z = v[1] * Math.sin(beat) + v[2] * Math.cos(beat);
  return [v[0] * Math.cos(sweep) - y * Math.sin(sweep), v[0] * Math.sin(sweep) + y * Math.cos(sweep), z];
}
var liftBeat = (beat, u, near2 = 0, edge = 0.3, vel = 0) => {
  const a = beat * 0.8 * u, e2 = a + 0.26, c2 = edge - 0.62, high = edge + 0.42 + Math.max(0, e2 - c2) * 0.42, w = 0.08 + Math.min(0.3, 3 * Math.abs(vel * 0.8 * u));
  return a + near2 * smooth2((e2 - c2) / w + 0.5) * (high - e2);
};
function wingEdge(BU, s2) {
  const out = BU.v(0, s2, 0), back = BU.v(-1, 0, 0), A = dot(cross(out, back), VIEW), B = dot(cross(BU.u, back), VIEW), edge = Math.abs(B) < 1e-4 ? HP : Math.atan(-A / B);
  return { near: sat((edge + 0.02) / 0.16) * sat((1.35 - edge) / 0.2), edge };
}
function wingWrist(BU, Pv, sh2, s2, open, beat, sweep, near2, edge, vel) {
  const u = smooth2(open), v = beatSweep(WRIST_OPEN, liftBeat(beat, u, near2, edge, vel), sweep), fold = Pv.v(WRIST_FOLD[0], s2 * WRIST_FOLD[1], WRIST_FOLD[2]), lift = BU.v(WRIST_LIFT[0], s2 * WRIST_LIFT[1], WRIST_LIFT[2]), out = BU.v(v[0], s2 * v[1], v[2]);
  return add(sh2, add(add(mul(fold, (1 - u) * (1 - u)), lift, 2 * u * (1 - u)), out, u * u));
}
function wing(r, BU, Pv, sh2, s2, st, j) {
  const n2 = NM(s2), u = smooth2(st.open);
  let wrist = st.air;
  const rv = sub(wrist, sh2), rl = len(rv), mx = (HUM + FORE) * (0.985 + 0.014 * u), mn = (FORE - HUM) * 1.15;
  if (rl > mx) wrist = add(sh2, rv, mx / rl);
  if (rl < mn) wrist = add(sh2, rl > 1e-3 ? mul(rv, 1 / rl) : BU.f, mn);
  const wr = smooth2(st.wrap), pole = norm(vlerp(vlerp(Pv.v(-1, s2 * 0.25, 0.35), BU.v(-1, s2 * 0.3, -0.25), u), BU.v(-0.6, s2, -0.3), wr)), elbow = ik(sh2, wrist, HUM, FORE, pole), fd = norm(sub(wrist, elbow)), lift0 = liftBeat(st.beat, u, st.near, st.edge, st.vel);
  const place2 = (v, by = 0) => {
    const w = beatSweep(v, lift0 + by * 0.8 * u, st.sweep);
    return BU.v(w[0], s2 * w[1], w[2]);
  };
  const FOLD = [Pv.v(-0.97, -s2 * 0.04, -0.24), Pv.v(-0.9, -s2 * 0.02, -0.43), Pv.v(-0.8, 0, -0.6)].map(norm), WRAP = [BU.v(0.62, s2 * 0.26, -0.78), BU.v(0.12, s2 * 0.28, -1), BU.v(-0.42, s2 * 0.32, -0.9)].map(norm), RAISED = [BU.v(-0.15, s2 * 0.3, 0.95), BU.v(-0.5, s2 * 0.32, 0.8), BU.v(-0.85, s2 * 0.3, 0.45)].map(norm), mo = s2 > 0 ? 1 : 3.6;
  const fan = (k) => {
    const a = FAN[k] + FLEX[k] * st.flex;
    return add(mul(SPAR, Math.cos(a)), WING_BACK, Math.sin(a));
  }, spread = (k) => norm(vlerp(place2(fan(k), st.lag * LAG[k]), BU.v(MANTLE[k][0], s2 * MANTLE[k][1] * mo, MANTLE[k][2]), st.mantle)), opening = (k) => add(add(mul(FOLD[k], (1 - u) * (1 - u)), RAISED[k], 2 * u * (1 - u)), spread(k), u * u);
  const tips = FINGERS.map((l, k) => add(wrist, norm(vlerp(opening(k), WRAP[k], wr)), l * (0.52 + 0.48 * Math.max(u, wr) - 0.22 * wr))), hipP = Pv.p(-0.8, s2 * 2.6, 3), trail = Pv.p(-5.2, s2 * 1.7, 2.2);
  j["wingRoot" + LR(s2)] = sh2;
  j["wingElbow" + LR(s2)] = elbow;
  j["wingWrist" + LR(s2)] = wrist;
  j["wingTip" + LR(s2)] = tips[0];
  j["wingTrail" + LR(s2)] = tips[2];
  if (r.dry) return;
  let nr = norm(cross(sub(tips[0], wrist), sub(tips[2], wrist)));
  if (dot(nr, BU.v(0, s2 * 0.3, 1)) < 0) nr = mul(nr, -1);
  const puff2 = 0.5 + 0.5 * u + st.vel * 1.5, arc = (k, t) => add(add(wrist, sub(tips[k], wrist), t), nr, Math.sin(t * Math.PI) * [1.6, 1.3, 1][k] * (0.4 + 0.6 * u) - t * t * [1.8, 1.2, 0.6][k] * u);
  const tTo = (t) => vlerp(wrist, trail, t), side = (k, t) => k < 3 ? arc(k, t) : tTo(t), mem = WINGFLIP, tag = "\u043F\u0435\u0440\u0435\u043F\u043E\u043D\u043A\u0430" + n2;
  r.tag = tag;
  const edgeAt = (k, v, t) => {
    const sc = 1 - 0.2 * Math.pow(Math.sin(v * Math.PI), 0.8), q = t * (t > 0.5 ? 1 - (1 - sc) * ((t - 0.5) / 0.5) : 1), p = vlerp(side(k, q), side(k + 1, q), v);
    return add(p, nr, -Math.sin(v * Math.PI) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * 3.4 * puff2);
  };
  if (!r.thin) {
    for (let k = 0; k < 3; k++) {
      const R2 = 8, C2 = 8, G = [];
      for (let i = 0; i <= R2; i++) G.push(Array.from({ length: C2 + 1 }, (_, q) => edgeAt(k, q / C2, 0.03 + i / R2 * 0.97)));
      sheet(r, G, mem, mem, (i, q) => [0.03 + i / R2 * 0.97, k + Math.min(0.999, q / C2)], s2);
    }
    const web = M(WEB, 0.6), quad = (a, b, c2, d, m, o) => {
      const G = [];
      for (let i = 0; i <= m; i++) G.push(Array.from({ length: m + 1 }, (_, q) => {
        const x = i / m, y = q / m;
        return add(vlerp(vlerp(a, b, y), vlerp(d, c2, y), x), nr, -Math.sin(x * Math.PI) * Math.sin(y * Math.PI) * o);
      }));
      const lx = len(sub(d, a)), ly = len(sub(b, a)) || 1;
      sheet(r, G, web, web, (i, q) => [i / m * Math.max(lx, 8), q / m * Math.max(ly, 8)], s2);
    };
    quad(sh2, elbow, trail, hipP, 5, 1.5 * puff2);
    quad(elbow, wrist, trail, vlerp(elbow, trail, 0.98), 5, 1.2 * puff2);
    quad(sh2, wrist, vlerp(elbow, wrist, 0.6), elbow, 4, 0.8);
    if (night > 0.05 && u > 0.2) for (let k = 0; k < 3; k++) for (let q = 0; q < 6; q++) {
      const v = (q + 0.5) / 6, pt2 = edgeAt(k, v, 1);
      tongue(r, pt2, norm(sub(pt2, wrist)), cross(norm(sub(pt2, wrist)), nr), (3.6 + 1.7 * Math.sin(st.ph + q * 1.9 + k)) * night * u, 0.62, st.ph + q + k);
    }
  }
  const T = "\u043A\u0440\u044B\u043B\u043E" + n2, P3 = [Pv.p(4.2, s2 * 1.2, 3.6), vlerp(sh2, elbow, 0.12), vlerp(sh2, elbow, 0.55), elbow, vlerp(elbow, wrist, 0.35), vlerp(elbow, wrist, 0.8), wrist];
  limbHide(r, P3, [[2.2, 2.6], [2, 2.2], [1.45, 1.6], [1.3, 1.4], [1.35, 1.45], [1, 1.05], [1.15, 1.15]], BU.f, (t) => M(S.limb, 0.15 + t * 0.5), T, 14, 26);
  r.tag = T;
  const eo = norm(add(sub(elbow, wrist), sub(elbow, sh2), 0.7));
  tuft(r, add(elbow, eo, 0.8), add(elbow, eo, 3.4), 0.8, nr, M(S.fin, 0.6), M(S.finDk, 0.6), 0.2);
  const b0 = vlerp(elbow, wrist, 0.78), b1 = vlerp(elbow, wrist, 0.9);
  r.cap(b0, b1, 1.3, 1.26, GOLD);
  r.cap(vlerp(b0, b1, 0.85), vlerp(b0, b1, 1.1), 1.42, 1.42, GOLD_D);
  const bone = M(S.bone, 0.85), th = 0.62 + 0.38 * u;
  tips.forEach((tip, k) => {
    const N3 = 6;
    for (let i = 0; i < N3; i++) {
      const a = i / N3, b = (i + 1) / N3;
      r.cap(arc(k, a), arc(k, b), (0.92 - a * 0.62 - k * 0.06) * th, (0.92 - b * 0.62 - k * 0.06) * th, bone);
    }
    const q = arc(k, 0.42);
    r.ball(q, 0.98 * th, M(S.lip, 0.85));
    r.cap(arc(k, 0.12), arc(k, 0.17), 1.05 * th, 1.02 * th, GOLD);
    talon(r, arc(k, 1), norm(sub(arc(k, 1), arc(k, 0.8))), nr, 1.9 * th, 0.34, M(CLAW, 0.9));
  });
  r.tag = T;
  r.ball(wrist, 1.3, M(S.limb, 0.62));
  talon(r, add(wrist, fd, 0.7), norm(add(fd, BU.u, 0.6)), BU.u, 3.2, 0.58, M(CLAW, 0.9));
  r.ball(add(wrist, nr, 1.05), 0.6, M(GEM, 0.7));
}
var MIRROR_POP = 0.25;
var MIRRORS = [[14.4, -31.8], [30, -4], [-14, 14]];
function mirror(r, base, face, up, lit, j, key, turn) {
  const n0 = norm([face[0], face[1], 0]), n2 = [n0[0] * Math.cos(turn) - n0[1] * Math.sin(turn), n0[0] * Math.sin(turn) + n0[1] * Math.cos(turn), 0], sd2 = norm(cross(SZ, n2)), R2 = 6 * (0.4 + 0.6 * smooth2(up)), c2 = add(base, SZ, R2 * 1.15 + 0.6 + 6.5 * smooth2(up));
  j[key] = c2;
  if (r.dry) return;
  r.tag = "\u0437\u0435\u0440\u043A\u0430\u043B\u043E";
  const at2 = (a, k, h = 0) => add(add(add(c2, sd2, Math.cos(a) * R2 * k), SZ, Math.sin(a) * R2 * k * 1.15), n2, h), N3 = 20;
  for (let k = 0; k < N3; k++) {
    const a = k / N3 * TAU2, b = (k + 1) / N3 * TAU2;
    r.cap(at2(a, 1), at2(b, 1), 0.85, 0.85, k % 5 ? GOLD : GOLD_D);
    r.cap(at2(a, 0.84, 0.3), at2(b, 0.84, 0.3), 0.28, 0.28, GOLD_D);
  }
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU2;
    if (k === 9) continue;
    const p = at2(a, 1.08);
    tuft(r, p, add(p, norm(sub(p, c2)), k % 3 ? 1.5 : 3), 0.6, n2, k % 3 ? GOLD : S.fin.day, k % 3 ? GOLD_D : S.finDk.day, 0);
  }
  const g = { ...lit > 0.3 ? GLASS : GLASS_D }, T = g.T;
  g.pat = (q) => {
    const e2 = (q[0] - q[1] * 0.7 + 30) / 5;
    const f3 = e2 - Math.floor(e2);
    return lit > 0.3 ? T[f3 < 0.2 ? 3 : f3 < 0.55 ? 2 : 1] : T[f3 < 0.14 ? 3 : f3 < 0.2 ? 2 : f3 < 0.6 ? 1 : 0];
  };
  if (!r.thin) for (let k = 0; k < N3; k++) {
    const a = k / N3 * TAU2, b = (k + 1) / N3 * TAU2;
    r.poly([c2, at2(a, 0.92), at2(b, 0.92)], g, 0.1, void 0, void 0, [[0, 0], [Math.cos(a) * R2, Math.sin(a) * R2], [Math.cos(b) * R2, Math.sin(b) * R2]]);
  }
  r.cap(add(c2, SZ, -R2 * 1.15), add(base, SZ, -0.5), 0.8, 0.95, GOLD_D);
  r.ball(add(c2, SZ, -R2 * 1.15 - 1.4), 1.25, GOLD);
  r.ell(new F3(base, sd2, n2, SZ), [0, 0, 0.3], [3, 3, 0.9], GOLD_D);
}
var PERIOD = { idle: 3, walk: 1, sleep: 3, "idle-f2": 2 };
var HOCK = [-2.8, 4.3, 4.8];
var WRIST = [11.6, 4.6, 1.1];
var GAIT = { footL: 0, foreL: 0.25, footR: 0.5, foreR: 0.75 };
var wrap01 = (x) => (x % 1 + 1) % 1;
var wrapT = (a) => (a % TAU2 + TAU2) % TAU2;
function strideFoot(t, off) {
  const ph = wrap01(t + off);
  if (ph < 0.5) return { fwd: STRIDE * (0.25 - ph), lift: 0 };
  const u = 2 * (ph - 0.5);
  return { fwd: STRIDE * (-0.25 - 0.5 * u + 3 * u * u - 2 * u * u * u), lift: Math.sin(Math.PI * u) ** 2 };
}
var flipTuck = (pitch) => {
  const pk = wrapT(pitch);
  return Math.max(sat((Math.min(pk, TAU2 - pk) - 1.3) / 0.6), pk > Math.PI ? sat((TAU2 - pk - 0.5) / 0.5) : 0);
};
var pivotLift = (p, rad) => {
  const w = sat((Math.abs(wrapT(p + Math.PI) - Math.PI) - 0.8) / 0.8) * rad;
  return [-w * Math.sin(p), w * (1 - Math.cos(p))];
};
function figure(sample, anim, t, dry = false, thin = false) {
  const A = sample(anim, t), g = (k) => A[k] ?? 0, D2 = clips[anim]?.seconds ?? 2, period = PERIOD[anim] ?? 0, q = period ? t * TAU2 / period : 0, cyc = (h) => Math.max(1, Math.round((period || D2) * h)), turn = (h, tt = t) => TAU2 * cyc(h) * tt / (period || D2), osc = (h, p0 = 0, tt = t) => Math.sin(turn(h, tt) + p0) - Math.sin(p0);
  const prev = (f3) => {
    const x = t - f3 / 24;
    return sample(anim, period ? (x % period + period) % period : Math.max(0, x));
  }, lag = (p, k) => p[k] ?? 0, r = new Rig(), j = {};
  r.dry = dry;
  r.thin = thin;
  const form = g("form"), sl = sat(g("sleep")), ph = turn(1.5);
  look(form, g("wingHeat"), t);
  const nk = night;
  const flyOpen = Math.max(g("wingOpen") + g("wingOpenL"), g("wingOpen") + g("wingOpenR")) + nk, flyTurn = FLY_TURN * smooth2(Math.max(g("hover"), g("jump") - 2) / 4) * smooth2((flyOpen - 0.3) / 0.5) * (1 - sl), F0 = F3.yaw(YAW), F4 = F0.turn(g("yaw") - flyTurn);
  r.face = F4.f;
  const glow2 = sat(g("charge") + 0.25 + 0.15 * osc(0.5)), gw = sat(g("gait")), gait = g("gaitT"), step2 = (k) => {
    if (gw < 1e-3) return { fwd: 0, lift: 0 };
    const s2 = strideFoot(gait, GAIT[k]);
    return { fwd: s2.fwd * gw, lift: s2.lift * gw };
  }, bob = 0.35 * gw * Math.cos(gait * TAU2 * 2), breath = period && gw < 0.01 ? 0.4 * Math.sin(q) : 0;
  const hover = g("hover") - nk * 0.7 * Math.sin(turn(1) - 0.6), hoverK = sat(hover / 4), brace = sat(g("brace")), wrapK = sat(g("wrap")), rear = g("rear"), rearK = sat(rear), crouch = g("crouch") + sl * 7.4, dive = g("dive"), hipZ = HIP + g("lift") - crouch + g("jump") + hover + breath * 0.25 + bob - dive, [pX, pZ] = pivotLift(g("pitch"), 8), tw = g("twist");
  const BU = F4.at(g("lean") + pX + dive * DIVE_FWD, g("drift"), hipZ + pZ).pitch(g("pitch")).roll(g("roll") + 0.03 * gw * Math.sin(gait * TAU2)).turn(tw), Pv = BU.pitch(-0.12 * (1 - sl) - rear * 0.95 * (1 - hoverK * 0.7) + g("bodyPitch") + 0.02 * gw), FT = tw ? F4.at(g("lean"), g("drift"), 0).turn(tw).at(-g("lean"), -g("drift"), 0) : F4;
  const target = (k, rest) => {
    const o = goalAt(A, k, toLocal(FT, rest));
    return o ? FT.p(o[0], o[1], o[2]) : rest;
  }, overAll = g("overAll") > 0.5, peek = g("peekHang") > 1e-3, hidden = g("hidden") > 0.5, nl = prev(2), tl = prev(4), wl = prev(3), lj = (p) => lag(p, "jump") + lag(p, "lift") - lag(p, "crouch") + lag(p, "hover");
  if (dive > 0.01) r.clipZ = 0;
  if (!hidden) {
    const tuck = Math.max(flipTuck(g("pitch")), sat(g("tuck")));
    for (const s2 of [-1, 1]) {
      const aim = g("aim_foot" + LR(s2)), FA = aim ? FT.turn(aim) : FT, st = step2(s2 < 0 ? "footL" : "footR"), stand2 = FT.p(HOCK[0] + st.fwd + g("stride") * s2, s2 * HOCK[1], HOCK[2] + st.lift * 2.8), hang = BU.p(-4.6 + s2 * 0.8, s2 * 4.9, -8.6 + (s2 > 0 ? 1 : 0)), curled = FT.p(1.4, s2 * 4.4, 1.6), air = add(stand2, FT.v(0.6, 0, g("jump") * 0.85)), tk = BU.p(2.6, s2 * 4.8, -5.2), rest = vlerp(vlerp(vlerp(vlerp(stand2, air, sat(g("jump") / 3)), hang, hoverK), curled, sl), tk, tuck), pt2 = sat(g("point") + hoverK * 0.6 + st.lift * 0.5);
      leg(r, Pv, BU, s2, target("foot" + LR(s2), rest), norm(vlerp(vlerp(FA.v(0.5, s2 * 0.08, -1), FA.v(0.25, s2 * 0.08, -1), pt2), Pv.v(0.4, s2 * 0.08, -1), tuck)), j);
    }
    const chest = Pv.p(8, 0, 0.8), CU = new F3(chest, BU.f, BU.s, BU.u), coil = g("coil"), nlag = 0.6 * (lag(nl, "nod") - g("nod")) + 0.08 * (lj(nl) - lj(A)), hx = lerp(9.6, 6.6, rearK) - coil * 4.6 + g("neckReach"), hz = lerp(14.6, 13.8, rearK) - coil * 3.4 + g("neckUp") + nlag, awake = CU.at(hx, 0, hz).turn(0.3 + g("gaze") + flyTurn * 0.8).roll(g("tilt")).pitch(0.04 + g("nod") + coil * 0.35), Hd = (sl > 0 ? blendFrame(awake, FT.at(18.6, 6.6, 3.4).turn(1.35).roll(-0.12).pitch(0.08), smooth2(sl)) : awake).scale(HEAD_SCALE);
    const sway = 0.12 * osc(0.33) + g("tailSway"), lT = lag(tl, "tailSway") - g("tailSway") + 0.5 * (lag(tl, "twist") - tw) + 0.05 * (lj(tl) - lj(A)), curl = g("tailCurl") + hoverK * 0.3, tup = g("tailLift"), root = Pv.p(-3.8, 0, 0.1), r1 = Pv.p(-7.8, sway * 1.2, -0.7), wsk = (k) => (sway + lT * k) * k * (1 - sl * 0.8), TW = [3.4, 2.95, 2.45, 2, 1.6, 1.25, 0.98, 0.76, 0.56], flyK = Math.max(hoverK, sat(g("jump") / 4)), TF = g("pitch") || lag(tl, "pitch") ? FT.pitch(lerp(g("pitch"), lag(tl, "pitch"), 0.45)) : FT;
    const tp = (n3, x, y, z, wx, wy, wz, rad) => {
      const k = n3 / 7, p = add(r1, TF.v(lerp(x * (1 + 0.15 * flyK), wx, sl), lerp(y, wy, sl) + wsk(k) * 7, lerp(z * (1 - 0.7 * flyK), wz, sl) + tup * k * k * 8 + curl * k * k * 6));
      return [p[0], p[1], dive > 0.01 ? p[2] : Math.max(p[2], rad + 0.25)];
    };
    const tail = [tp(1, -3.74, 0.42, -4.2, -3.6, 1.8, -3.4, TW[2]), tp(2, -8.16, 1.36, -8.6, -7.4, 5.4, -4.6, TW[3]), tp(3, -12.58, 2.38, -11, -8.6, 10.6, -4.8, TW[4]), tp(4, -16.83, 3.31, -11.6, -5.6, 15.6, -4.8, TW[5]), tp(5, -20.06, 3.91, -10.6, 0.2, 18.2, -4.7, TW[6]), tp(6, -21.76, 4.25, -8.2, 6.4, 18, -4.4, TW[7]), tp(7, -21.93, 4.42, -4.6, 11.2, 15.8, -3.4, TW[8])];
    const nb = Pv.p(11.2, 0, 2.6), hb = Hd.p(-2.4, 0, -0.9), n1 = add(vlerp(nb, hb, 0.34), CU.v(1.5 - coil * 1.4 + 2.2 * sl, 0, 0.4)), n2 = add(vlerp(nb, hb, 0.7), CU.v(-1.2 - coil * 0.8 + 1.2 * sl, 0, 0.6 - 0.8 * sl));
    const K3 = [...tail.slice().reverse().map((p, k) => ({ p, w: TW[8 - k], h: TW[8 - k], d: 1 - k * 0.075 })), { p: r1, w: TW[1], h: TW[1] * 0.98, d: 0.46 }, { p: root, w: TW[0], h: TW[0] * 0.98, d: 0.4 }, { p: Pv.p(-0.6, 0, 0.2), w: 3.9, h: 3.75, d: 0.32 }, { p: Pv.p(3.6, 0, -0.1), w: 4.05 + breath * 0.2, h: 4.25 + breath * 0.15, d: 0.18 }, { p: chest, w: 4.75 + breath * 0.25, h: 5.35 + breath * 0.2, d: 0.05 }, { p: nb, w: 3.75, h: 4.1, d: 0.12 }, { p: n1, w: 3.05, h: 3.3, d: 0.3 }, { p: n2, w: 2.65, h: 2.8, d: 0.5 }, { p: hb, w: 2.7, h: 2.75, d: 0.68 }];
    const line2 = bodyLine(r, K3, 9, Pv.u);
    crescent(r, line2.P[0], norm(sub(line2.P[0], line2.P[2])), FT.s, j);
    j.tailMid = line2.P[Math.round(LN * 0.22)];
    j.body = Pv.p(3.6, 0, -0.1);
    j.neck = n1;
    const cI = Math.round(11 / (K3.length - 1) * LN), CF = line2.Fr[cI], nO = norm(CF.v(0.55, 0, -0.84));
    pearl(r, frameF(add(chest, nO, line2.H[cI] * 0.96), nO, CF.u), glow2, ph, nk > 0.5 || g("pearlDark") > 0.5, j);
    const bv = F4.v(0.6 * (lag(tl, "lean") - g("lean")) + 2.4 * (lag(tl, "nod") - g("nod")), 4 * (lag(tl, "twist") - tw) + 3 * (lag(tl, "gaze") - g("gaze")) + 0.35 * osc(0.33, 1), 0.5 * (lj(tl) - lj(A))), qi = wrapT(q), bl = period ? qi > 6.04 ? 1 : qi > 5.86 ? 0.36 : 0 : 0;
    head(r, Hd, j, { barbel: bv.map((x) => Math.max(-3, Math.min(3, x))), blink: Math.max(g("blink"), sl > 0.6 ? 1 : 0, bl), lid: g("lid"), snarl: g("snarl"), roar: g("roar"), lookX: g("lookX"), lookY: g("lookY"), wide: g("wide"), fire: g("fire"), ph, fold: sat(sl * 1.6) });
    j.headFloor = [Hd.o[0], Hd.o[1], 0];
    const p1 = prev(1), t1 = Math.max(0, t - 1 / 24), base = g("wingOpen") + nk * (1 - sl), hb0 = nk * HOVER_BEAT, bb = g("wingBeat") + hb0 * Math.sin(turn(1)) + (1 - nk) * 0.03 * osc(0.33), bp = lag(p1, "wingBeat") + hb0 * Math.sin(turn(1, t1)) + (1 - nk) * 0.03 * osc(0.33, 0, t1), lb = 0.025 * (lag(wl, "jump") - g("jump")) + 0.6 * (lag(wl, "twist") - tw), restK = REST_OPEN * (1 - sl) * (1 - wrapK) * (1 - brace) * (1 - sat(g("vault"))) * (1 - nk) * (1 - sat(-g("wingOpen") * 3)) * (1 - tuck);
    for (const s2 of [-1, 1]) {
      const k = LR(s2), open = sat(Math.max(base + g("wingOpen" + k), restK)), beat = bb + g("wingBeat" + k) + s2 * lb * 0.3, vel = beat - (bp + lag(p1, "wingBeat" + k) + s2 * lb * 0.3), sw = g("wingSweep") + g("wingSweep" + k), sh2 = Pv.p(5, s2 * 1.5, 5.8), { near: near2, edge } = wingEdge(BU, s2), own = vlerp(vlerp(wingWrist(BU, Pv, sh2, s2, open, beat, sw, near2, edge, vel), add(sh2, BU.v(1.5, s2 * 7.5, 7.5)), brace * (1 - smooth2(open) * 0.5)), add(sh2, BU.v(6.5, s2 * 3, 4.5)), smooth2(wrapK));
      wing(r, BU, Pv, sh2, s2, { open, beat, sweep: sw, ph: ph + s2, wrap: wrapK, mantle: brace, air: target("wing" + k, own), flex: sat(vel * 3) * smooth2(open), lag: -Math.max(-0.22, Math.min(0.22, vel * 0.5)), near: near2, edge, vel }, j);
    }
    const airborne = (1 - hoverK) * (1 - sat(g("jump") / 2.5)) * (1 - tuck) * (1 - sat(g("lift") / 4));
    for (const s2 of [-1, 1]) {
      const k = LR(s2), st = step2(s2 < 0 ? "foreL" : "foreR"), foot = vlerp(FT.p(WRIST[0] + st.fwd - g("stride") * s2 * 0.6, s2 * WRIST[1], WRIST[2] + st.lift * 2.4), FT.p(11.6, s2 * 5.4, 1.1), sl), hw = Math.min(1, A["goal.hand" + k + ".weight"] ?? 0), ground = Math.max(sat(1 - 2.2 * rearK) * airborne * (1 - hw), Math.max(sat(g("vault")), brace) * (1 - hw)), air = target("hand" + k, vlerp(Pv.p(16, s2 * 5.6, -5), Pv.p(13.5, s2 * 4.4, -7.5), Math.max(hoverK, tuck, sat(g("jump") / 3))));
      foreleg(r, Pv, BU, s2, vlerp(air, target("fore" + k, foot), ground), 0.15 + g("fist" + k), ground, j, g("aim_fore" + k) ? BU.turn(g("aim_fore" + k)) : BU);
    }
    if (g("mirrors") > MIRROR_POP) MIRRORS.forEach(([x, y], k) => {
      const at2 = F0.p(x, y, 0);
      mirror(r, at2, add(norm(sub(F0.p(0, 0, 0), at2)), F0.v(0.57, 0.82, 0), 1.3), g("mirrors"), g("mirrorLit" + k), j, "mirror" + k, g("mirrorTurn" + k) * -2.6);
    });
  } else if (peek) {
    const h = g("peekHang"), HZ0 = PEEK_TOP + 16 - h * 34, Hd = F4.at(3, 0, HZ0).turn(0.25 + g("gaze") * 1.3).pitch(-0.12 - g("nod") * 0.6).roll(Math.PI + g("tilt")).scale(HEAD_SCALE * 1.7), hb = Hd.p(-3.6, 0, -1.2), P3 = [F4.p(-4, 0, HZ0 + 60), F4.p(-4.6, 0, HZ0 + 36), F4.p(-6.4, 0, HZ0 + 17), hb];
    bodyLine(r, P3.map((p, k) => ({ p, w: 6 - k * 0.42, h: 6.4 - k * 0.5, d: 0.5 })), 0, mul(F4.f, -1));
    head(r, Hd, j, { barbel: [0, 0, 2.6], blink: g("blink"), lid: 0, snarl: g("snarl"), roar: 0, lookX: g("lookX"), lookY: 0, wide: g("wide"), fire: 0, ph, fold: 0 });
  }
  j.body ??= F4.p(3.6, 0, HIP);
  j.head ??= F4.p(15, 0, HIP + 12);
  j.floor = F4.p(0, 0, 0);
  j.headFloor ??= F4.p(0, 0, 0);
  r.tag = void 0;
  return { r, front: null, j, dx: g("dx"), dy: g("dy"), sx: 1 + g("sx"), sy: 1 + g("sy"), flash: Math.min(1, g("flash")), hidden: hidden && !peek, overAll: overAll || peek, form, shadow: !(hidden || overAll || g("noShadow") > 0.5), heat: g("wingHeat"), night: nk };
}

// works/zenit/src/fx.ts
var takeoffFrame = (b) => b - 2;
var C = {
  white: "#ffffff",
  hot: "#fff4c8",
  gold: "#ffd060",
  orange: "#ff8a20",
  red: "#d0400e",
  ember: "#7a1c08",
  glass: "#241a2c",
  glassLit: "#b8a4d0",
  silver: "#dfe2ff",
  corona: "#a898ff",
  violet: "#5c4ac8",
  ink: "#05040a",
  dust: "#5a4f6e",
  dustL: "#8a7c98",
  smoke: "#3a3446",
  smokeL: "#6a6278"
};
var goldDust = ["#fff0b0", "#ffd060", "#e8a634", "#bc701c"];
var frameOf = (f3) => f3.t * 24;
var K2 = 1.5;
var mid2 = (a, b, k = 0.5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
var add2 = (a, x, y) => [a[0] + x, a[1] + y];
var smooth3 = (x) => x * x * (3 - 2 * x);
function pt(f3, name, frame) {
  if (frame === void 0) return f3.points[name] ?? null;
  try {
    return f3.pointAt(Math.max(0, Math.min(frame, f3.duration * 24 - 0.01)) / 24, name);
  } catch {
    return null;
  }
}
function glow(p, at2, rx, ry, color, a, bands = 5) {
  if (a <= 0) return;
  for (let i = bands; i >= 1; i--) {
    const k = i / bands;
    ellFill(p, at2, rx * k * K2, ry * k * K2, color, a / bands * (1.2 - k * 0.4));
  }
}
function line(p, a, b, c2, alpha, w = 1) {
  if (alpha <= 0.01) return;
  p.col(c2, Math.min(1, alpha));
  if (w > 1) w = Math.round(w * K2);
  const flat2 = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  for (let k = 0; k < w; k++) {
    const o = Math.round(k - (w - 1) / 2);
    if (flat2) p.line(Math.round(a[0]), Math.round(a[1]) + o, Math.round(b[0]), Math.round(b[1]) + o);
    else p.line(Math.round(a[0]) + o, Math.round(a[1]), Math.round(b[0]) + o, Math.round(b[1]));
  }
}
function polyline(p, pts, c2, a, w = 1) {
  for (let i = 1; i < pts.length; i++) line(p, pts[i - 1], pts[i], c2, a, w);
}
function wash(p, f3, c2, a) {
  if (a <= 0.01) return;
  if (p === f3.above && c2 !== C.ink) return f3.flash?.(a);
  p.col(c2, Math.min(1, a));
  const v = p.view;
  p.view = [1, 0, 0];
  p.rect(0, 0, f3.w, f3.h);
  p.view = v;
}
function beam(p, a, b, width, alpha, seed2) {
  if (alpha <= 0.06) return;
  width *= K2 * (0.35 + 0.65 * Math.min(1, alpha));
  alpha = 1;
  const L3 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L3, ny = (b[0] - a[0]) / L3;
  const side = (k, w) => [a[0] + nx * w * k * 0.6, a[1] + ny * w * k * 0.6, b[0] + nx * w * k, b[1] + ny * w * k];
  for (const [w, c2, al] of [
    [width + 2.6 * K2, C.orange, 1],
    [width + 1.1 * K2, C.gold, 1],
    [Math.max(1, width * 0.45), C.hot, 1]
  ]) {
    const l = side(-1, w / 2), r = side(1, w / 2);
    p.col(c2, alpha * al);
    fillPoly(p, [l[0], l[1], l[2], l[3], r[2], r[3], r[0], r[1]]);
  }
  line(p, a, b, C.white, alpha, 1);
  for (let i = 0; i < 6; i++) {
    const u = hash(i, seed2, 1), o = (hash(i, seed2, 2) > 0.5 ? 1 : -1) * (width * 0.5 + 2 + hash(i, seed2, 3) * 2);
    const q = [a[0] + (b[0] - a[0]) * u + nx * o, a[1] + (b[1] - a[1]) * u + ny * o];
    p.col(C.hot, alpha * 0.5);
    p.rect(Math.round(q[0]), Math.round(q[1]), 2, 1);
  }
}
function flameJet(p, from, dir2, len2, w0, w1, alpha, frame) {
  if (alpha <= 0.02 || len2 < 2) return;
  const nx = -dir2[1], ny = dir2[0];
  const n2 = Math.max(2, Math.ceil(len2 / 3));
  const at2 = (i) => {
    const u = i / n2;
    const wob = Math.sin(frame * 0.5 + i * 0.7) * 3 * K2 * u;
    const w = w0 + (w1 - w0) * u + Math.sin(frame * 0.9 + i * 0.9) * 2.5 * K2;
    return { c: [from[0] + dir2[0] * len2 * u + nx * wob, from[1] + dir2[1] * len2 * u + ny * wob], w, u };
  };
  for (const [extra, core] of [
    [6 * K2, 0],
    [0, 0],
    [0, 1]
  ]) {
    for (let i = 0; i < n2; i++) {
      const A = at2(i), B = at2(i + 1);
      const wa = core ? A.w * 0.36 : A.w + extra, wb = core ? B.w * 0.36 : B.w + extra;
      if (extra) p.col(C.red, 0.55 * alpha);
      else if (core) p.col(A.u < 0.5 ? C.white : C.hot, alpha);
      else p.col(A.u < 0.25 ? C.gold : A.u < 0.6 ? C.orange : C.red, alpha * (1 - A.u * 0.3));
      fillPoly(p, [A.c[0] + nx * wa / 2, A.c[1] + ny * wa / 2, B.c[0] + nx * wb / 2, B.c[1] + ny * wb / 2, B.c[0] - nx * wb / 2, B.c[1] - ny * wb / 2, A.c[0] - nx * wa / 2, A.c[1] - ny * wa / 2]);
    }
  }
}
function sparks(p, at2, age, life, n2, speed, seed2, palette, dir2 = -Math.PI / 2, spread = 1.2, grav = 140, floorY = Infinity) {
  if (age < 0 || age > life) return;
  speed *= K2;
  grav *= K2;
  for (let i = 0; i < n2; i++) {
    const th = dir2 + (hash(i, seed2, 1) - 0.5) * spread * Math.PI, v = speed * (0.45 + 0.55 * hash(i, seed2, 2));
    const own = life * (0.6 + 0.4 * hash(i, seed2, 3));
    if (age > own) continue;
    const at22 = (s2) => {
      const tt = s2 / 24;
      return [at2[0] + Math.cos(th) * v * tt, Math.min(floorY, at2[1] + Math.sin(th) * v * tt + 0.5 * grav * tt * tt)];
    };
    const a = 1 - (age / own) ** 2;
    const [x0, y0] = at22(Math.max(0, age - 1.2)), [x1, y1] = at22(age);
    p.col(age < own * 0.3 ? palette[0] : palette[1 + i % (palette.length - 1)], a);
    p.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1));
  }
}
function motes(p, at2, age, life, n2, out, seed2, palette, fall = 26, floorY = Infinity) {
  if (age < 0 || age > life) return;
  const k = age / life;
  out *= K2;
  fall *= K2;
  for (let i = 0; i < n2; i++) {
    const th = hash(i, seed2, 1) * TAU, d = out * Math.sqrt(hash(i, seed2, 2)) * (1 - Math.exp(-age / 6));
    const x = at2[0] + Math.cos(th) * d + Math.sin(age * 0.2 + i) * 1.5 * K2, y = Math.min(floorY, at2[1] + Math.sin(th) * d * 0.7 + fall * k * k * (0.5 + hash(i, seed2, 3)));
    const a = (1 - k) * (0.6 + 0.4 * Math.sin(age * 0.7 + i * 2));
    p.col(palette[i % palette.length], Math.max(0, a));
    p.dot(Math.round(x), Math.round(y), i % 3 ? 1 : 2, 1);
  }
}
function shock(p, at2, r, a, c2 = C.gold, squash = 0.3) {
  if (a <= 0 || r < 1) return;
  r *= K2;
  oval(p, add2(at2, 0, 1), r * 0.96, r * squash * 0.92, C.ember, a * 0.45);
  oval(p, at2, r, r * squash, c2, a);
  if (r > 10 * K2) oval(p, add2(at2, 0, -1), r * 1.02, r * squash, C.hot, a * 0.5);
}
function airRing(p, at2, r, a, c2 = C.hot, edge = C.orange) {
  if (a <= 0 || r < 1) return;
  r *= K2;
  oval(p, at2, r * 1.04, r * 0.84, edge, a * 0.5);
  oval(p, at2, r, r * 0.8, c2, a);
}
function dust(p, at2, age, life, n2, out, seed2) {
  if (age < 0 || age > life) return;
  const k = age / life;
  for (let i = 0; i < n2; i++) {
    const s2 = hash(i, seed2, 1) > 0.5 ? 1 : -1;
    const d = out * K2 * (0.3 + 0.7 * hash(i, seed2, 2)) * (1 - Math.exp(-age / 4));
    const x = at2[0] + s2 * d, y = at2[1] - (2 + 5 * k * hash(i, seed2, 3)) * K2;
    ellFill(p, [x, y], (2 + 3 * k) * K2, (1.4 + 2 * k) * K2, i % 2 ? C.dust : C.dustL, 0.55 * (1 - k));
  }
}
function puff(p, at2, age, life, seed2, r0 = 1.5, rise2 = 18) {
  if (age < 0 || age > life) return;
  const k = age / life;
  const c2 = [at2[0] + Math.sin(k * 4 + seed2) * 2 * K2, at2[1] - rise2 * k * K2];
  const r = (r0 + 4 * k) * K2;
  ellFill(p, c2, r, r * 0.8, C.smoke, 0.6 * (1 - k));
  ellFill(p, add2(c2, -r * 0.25, -r * 0.25), r * 0.6, r * 0.45, C.smokeL, 0.5 * (1 - k));
}
function smokeRing(p, at2, age, life) {
  if (age < 0 || age > life) return;
  const k = age / life;
  const c2 = [at2[0], at2[1] - 26 * k * K2];
  const r = (2 + 7 * smooth3(k)) * K2;
  oval(p, c2, r, r * 0.45, C.smokeL, 0.8 * (1 - k));
  oval(p, add2(c2, 0, 1), r * 0.9, r * 0.38, C.smoke, 0.7 * (1 - k));
}
function flame(p, at2, dir2, len2, a, seed2) {
  if (a <= 0.02) return;
  len2 *= K2;
  for (let i = 0; i < 9; i++) {
    const u = i / 8, wob = Math.sin(seed2 * 1.7 + i * 1.3) * 2 * u * K2;
    const q = [at2[0] + Math.cos(dir2) * len2 * u - Math.sin(dir2) * wob, at2[1] + Math.sin(dir2) * len2 * u + Math.cos(dir2) * wob];
    const r = ((1 - u) * 3.6 + 1) * K2;
    ellFill(p, q, r, r * 0.85, u < 0.3 ? C.hot : u < 0.6 ? C.gold : u < 0.85 ? C.orange : C.red, a * (1 - u * 0.6));
  }
}
function starSpark(p, at2, r, a, c2 = C.silver) {
  if (a <= 0.02) return;
  p.col(c2, Math.min(1, a));
  star(p, at2[0], at2[1], r * 1.6 * K2, 4, 0);
  p.col(C.white, Math.min(1, a));
  p.rect(Math.round(at2[0]) - 1, Math.round(at2[1]) - 1, 3, 3);
}
function cracks(p, at2, n2, len2, heat2, seed2, reach2, a = 1) {
  if (a <= 0 || reach2 <= 0) return;
  for (let i = 0; i < n2; i++) {
    const ang = i / n2 * TAU + (hash(i, seed2) - 0.5) * 0.6, Lc = len2 * K2 * (0.6 + 0.6 * hash(i, seed2, 2)) * reach2;
    const pts = [at2];
    for (let k = 1; k <= 4; k++) {
      const u = k / 4, o = (hash(i, seed2, k + 3) - 0.5) * 3 * K2;
      pts.push([at2[0] + Math.cos(ang) * Lc * u - Math.sin(ang) * o, at2[1] + (Math.sin(ang) * Lc * u + Math.cos(ang) * o) * 0.32]);
    }
    polyline(p, pts, C.ink, 0.85 * a, 2);
    polyline(p, pts, moltenColor(heat2), Math.min(1, 0.3 + heat2 * 1.4) * a);
  }
}
function moltenColor(heat2) {
  return heat2 > 0.85 ? C.hot : heat2 > 0.6 ? C.gold : heat2 > 0.4 ? C.orange : heat2 > 0.2 ? C.red : C.glass;
}
function aura(f3, frame, form, charge) {
  const body = pt(f3, "body"), pearl2 = pt(f3, "pearl");
  if (!body) return;
  const pulse = 0.85 + 0.15 * Math.sin(frame / 24 * TAU * 0.5);
  if (form < 0.5) glow(f3.under, add2(body, 0, -6 * K2), 40, 46, "#ffb050", 0.1 * pulse, 4);
  else {
    glow(f3.under, add2(body, 0, -6 * K2), 44, 50, "#6a5ad0", 0.16 * pulse, 4);
    for (let i = 0; i < 10; i++) {
      const life = 30, age = (frame + i * 9) % life, a = hash(i, Math.floor((frame + i * 9) / life)) * TAU;
      const q = [body[0] + Math.cos(a) * 30 * K2, body[1] + (Math.sin(a) * 24 - age * 0.9) * K2];
      f3.under.col(i % 3 ? C.silver : C.corona, 0.7 * (1 - age / life));
      f3.under.dot(Math.round(q[0]), Math.round(q[1]));
    }
  }
  if (pearl2) {
    const night2 = form > 0.5;
    glow(f3.above, pearl2, 7 + charge * 3, 6 + charge * 2.5, night2 ? C.silver : C.gold, (night2 ? 0.12 : 0.22) * (0.6 + charge * 0.5) * pulse, 4);
  }
}
function walkFx(f3, frame) {
  const fl = frame % 24;
  for (const [name, at2] of [
    ["footL", 0],
    ["foreL", 6],
    ["footR", 12],
    ["foreR", 18]
  ]) {
    const age = fl - at2;
    const foot = pt(f3, name + "Ground");
    if (foot && age >= 0 && age < 8) dust(f3.under, foot, age, 8, 3, 6, at2 + Math.floor(frame / 24) * 7);
  }
}
function stepDust(f3, frame, from, every, n2, seed2) {
  for (let i = 0; i < n2; i++) {
    const side = i % 2 ? "L" : "R";
    for (const [name, at2] of [
      ["foot" + side, from + i * every + every * 0.5],
      ["fore" + side, from + (i + 1) * every]
    ]) {
      const q = pt(f3, name + "Ground", at2);
      if (q) dust(f3.under, q, frame - at2, 8, 3, 6, seed2 + i * 2 + (name[1] === "o" ? 1 : 0));
    }
  }
}
function lookFx(f3, frame) {
  const b = beats.look;
  const k = progress(frame, b.shade - 4, b.shade) * (1 - progress(frame, b.glance - 4, b.glance));
  if (k > 0) {
    glow(f3.backdrop, [SUN.x, SUN.y], 30, 30, C.hot, 0.25 * k, 4);
    line(f3.backdrop, [SUN.x - 30 * K2 * k, SUN.y], [SUN.x + 30 * K2 * k, SUN.y], C.hot, 0.6 * k);
    line(f3.backdrop, [SUN.x, SUN.y - 18 * K2 * k], [SUN.x, SUN.y + 18 * K2 * k], C.hot, 0.5 * k);
  }
}
function fidgetAFx(f3, frame) {
  const b = beats.fidget_a;
  for (const n2 of b.nibbles) {
    const m = pt(f3, "mouth");
    if (m && frame >= n2 && frame < n2 + 3) sparks(f3.above, m, frame - n2, 3, 3, 26, n2, [C.hot, C.gold], -Math.PI / 2, 1.4);
  }
  const from = pt(f3, "wingWristR", b.scale), floor = pt(f3, "floor");
  if (from && floor && frame >= b.scale) {
    const u = progress(frame, b.scale, b.clink);
    const land = [from[0] + 10 * K2, floor[1] + 3 * K2];
    const q = [from[0] + (land[0] - from[0]) * u + Math.sin(u * 9) * 3 * K2, from[1] + (land[1] - from[1]) * u * u];
    const heat2 = 1 - progress(frame, b.clink, 60);
    const spin = u < 1 ? Math.sin(frame * 0.9) : 0.2;
    f3.above.col(heat2 > 0.5 ? C.gold : C.orange, 0.95);
    fillPoly(f3.above, [q[0] - 3, q[1], q[0], q[1] - 2.2 * Math.abs(spin) - 0.8, q[0] + 3, q[1], q[0], q[1] + 2.2 * Math.abs(spin) + 0.8]);
    glow(f3.above, q, 4, 4, C.gold, 0.3 * heat2, 3);
    if (frame >= b.clink) sparks(f3.above, land, frame - b.clink, 6, 6, 30, 7, [C.hot, C.gold, C.orange], -Math.PI / 2, 1.2, 160, land[1]);
  }
}
function fidgetBFx(f3, frame) {
  const b = beats.fidget_b;
  const m = pt(f3, "mouth");
  if (m && frame >= b.flame && frame < b.flame + 6) flame(f3.above, m, -Math.PI / 2 + 0.3, 8 * (1 - progress(frame, b.flame + 3, b.flame + 6)), 0.9, frame);
  const m0 = pt(f3, "mouth", b.ring);
  if (m0) smokeRing(f3.above, m0, frame - b.ring, 24);
  const tip = pt(f3, "crescentGround", b.slap);
  if (tip) {
    sparks(f3.above, tip, frame - b.slap, 8, 7, 34, 11, [C.hot, C.gold, C.orange], -Math.PI / 2, 1.3, 160, tip[1]);
    dust(f3.under, tip, frame - b.slap, 12, 4, 10, 12);
  }
}
function happyFx(f3, frame) {
  const b = beats.happy;
  for (const s2 of ["L", "R"]) {
    const w = pt(f3, "wingTip" + s2, b.clap);
    if (w) airRing(f3.above, w, 2 + (frame - b.clap) * 1.2, frame >= b.clap ? 0.6 * (1 - progress(frame, b.clap, b.clap + 6)) : 0, C.hot, C.gold);
  }
  const lift = pt(f3, "floor", takeoffFrame(b.launch));
  if (lift) {
    shock(f3.under, lift, 4 + (frame - b.launch) * 2, frame >= b.launch ? 0.6 * (1 - progress(frame, b.launch, b.launch + 8)) : 0, C.dustL);
    dust(f3.under, lift, frame - b.launch, 10, 5, 14, 3);
  }
  const land = pt(f3, "floor", b.land);
  if (land) dust(f3.under, land, frame - b.land, 12, 6, 16, 4);
  const m = pt(f3, "mouth", b.ring);
  if (m) smokeRing(f3.above, m, frame - b.ring, 14);
}
function sleepFx(f3, frame) {
  const nose = pt(f3, "nose");
  if (nose) for (let i = 0; i < 2; i++) puff(f3.above, nose, (frame + i * 36) % 72, 40, i, 1, 12);
}
function wakeFx(f3, frame) {
  const b = beats.wake_startled;
  const p = pt(f3, "pearl");
  if (p && frame >= b.flash && frame < b.flash + 8) {
    const k = 1 - progress(frame, b.flash, b.flash + 8);
    glow(f3.above, p, 14, 12, C.hot, 0.5 * k, 4);
    airRing(f3.above, p, 3 + (frame - b.flash) * 2, 0.6 * k);
  }
  const fl = pt(f3, "floor", 13);
  if (fl) dust(f3.under, fl, frame - 13, 10, 5, 14, 5);
}
function hatchFx(f3, frame) {
  const b = beats.hatch;
  const egg = pt(f3, "egg", Math.min(frame, b.gone - 1)) ?? pt(f3, "floor");
  const floor = pt(f3, "floor");
  if (!egg || !floor) return;
  const heat2 = progress(frame, 0, b.burst);
  if (frame < b.gone) glow(f3.under, egg, 18 + heat2 * 6, 16 + heat2 * 5, C.gold, 0.12 + heat2 * 0.25, 4);
  if (frame >= b.burst && frame < b.burst + 12) {
    const k = 1 - progress(frame, b.burst, b.burst + 12);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      line(f3.backdrop, egg, [egg[0] + Math.cos(a) * 140 * K2, egg[1] + Math.sin(a) * 90 * K2], C.hot, 0.35 * k);
    }
    glow(f3.above, egg, 30, 26, C.hot, 0.55 * k, 4);
  }
  for (let i = 0; i < 9; i++) {
    const age = frame - b.gone;
    if (age < 0) break;
    const a = -Math.PI / 2 + (hash(i, 4) - 0.5) * 2.6, v = (40 + 40 * hash(i, 5)) * K2;
    const tt = Math.min(age, 14) / 24;
    const land = floor[1] + (hash(i, 6) - 0.4) * 12 * K2;
    const q = [egg[0] + Math.cos(a) * v * tt, Math.min(land, egg[1] + Math.sin(a) * v * tt + 120 * K2 * tt * tt)];
    const fade = 1 - progress(frame, 60, 72);
    f3.above.col(i % 2 ? "#f0c45a" : "#c48a2c", fade);
    fillPoly(f3.above, [q[0] - 3, q[1], q[0], q[1] - 3, q[0] + 3.6, q[1] + 0.7, q[0], q[1] + 1.5]);
    if (age > 14 && (frame + i) % 6 < 2) {
      f3.above.col(C.white, fade);
      f3.above.rect(Math.round(q[0]), Math.round(q[1]) - 1, 1, 1);
    }
  }
  const m = pt(f3, "mouth");
  if (m && frame >= b.puff && frame < b.puff + 5) flame(f3.above, m, -0.3, 7, 0.9, frame);
  const m0 = pt(f3, "mouth", b.puff + 4);
  if (m0) puff(f3.above, m0, frame - b.puff - 4, 14, 3);
}
function peekFx(f3, frame) {
  const b = beats.peek;
  const lift = pt(f3, "floor", takeoffFrame(b.flap + 2));
  if (lift) {
    shock(f3.under, lift, 4 + (frame - b.flap) * 2.2, frame >= b.flap ? 0.6 * (1 - progress(frame, b.flap, b.flap + 8)) : 0, C.dustL);
    dust(f3.under, lift, frame - b.flap, 10, 5, 14, 3);
  }
  const nose = pt(f3, "nose", b.puff);
  if (nose) for (const s2 of [-1, 1]) puff(f3.above, add2(nose, s2 * 2 * K2, 0), frame - b.puff, 16, s2, 1, -10);
  const land = pt(f3, "floor", b.land);
  if (land) dust(f3.under, land, frame - b.land, 10, 5, 14, 6);
}
function signAt(feet, u) {
  const [x, y] = signPoint(u);
  return [feet[0] + SIGN.cx + x, feet[1] + SIGN.cy + y];
}
function trickFx(f3, frame) {
  const b = beats.trick;
  const feet = pt(f3, "floor", b.shot) ?? f3.feet;
  const centre = [feet[0] + SIGN.cx, feet[1] + SIGN.cy];
  if (frame >= b.sun[0] && frame < b.sun[1] + 4) {
    const fade2 = Math.min(progress(frame, b.sun[0], b.sun[0] + 6), 1 - progress(frame, b.sun[1] - 2, b.sun[1] + 4));
    const pulse = Math.max(...b.gulps.map((g) => Math.max(0, 1 - Math.abs(frame - g) / 5)));
    for (const tip of ["wingTipL", "wingTipR", "wingWristR"]) {
      const q = pt(f3, tip);
      if (!q) continue;
      const dx = q[0] - SUN.x, dy = q[1] - SUN.y, L3 = Math.hypot(dx, dy) || 1;
      const nx = -dy / L3, ny = dx / L3, w0 = SUN.r * 0.5, w1 = (5 + pulse * 3) * K2;
      for (const [k, c2, al] of [
        [1, C.orange, 0.12],
        [0.55, C.gold, 0.18],
        [0.2, C.hot, 0.28]
      ]) {
        f3.under.col(c2, (al + pulse * al) * fade2);
        fillPoly(f3.under, [SUN.x + nx * w0 * k, SUN.y + ny * w0 * k, q[0] + nx * w1 * k, q[1] + ny * w1 * k, q[0] - nx * w1 * k, q[1] - ny * w1 * k, SUN.x - nx * w0 * k, SUN.y - ny * w0 * k]);
      }
      glow(f3.above, q, 4 + pulse * 5, 3 + pulse * 4, C.gold, (0.25 + pulse * 0.45) * fade2, 4);
    }
    for (let i = 0; i < 24; i++) {
      const life = 16, start = b.sun[0] + i * 1.15, u = (frame - start) / life;
      if (u < 0 || u > 1) continue;
      const target = pt(f3, i % 3 === 0 ? "wingTipL" : i % 3 === 1 ? "wingTipR" : "wingTrailR");
      if (!target) continue;
      const q = [SUN.x + (target[0] - SUN.x) * u + Math.sin(u * 6 + i) * 6 * K2 * (1 - u), SUN.y + (target[1] - SUN.y) * u - 14 * K2 * Math.sin(u * Math.PI)];
      f3.above.col(C.orange, 0.5);
      f3.above.rect(Math.round(q[0] - 4), Math.round(q[1]), 4, 3);
      f3.above.col(u > 0.7 ? C.hot : C.gold, 0.95);
      f3.above.rect(Math.round(q[0]), Math.round(q[1]), 3, 3);
    }
  }
  const pearl2 = pt(f3, "pearl");
  if (pearl2 && frame >= b.wrap[0] && frame < b.aim[1]) {
    for (let i = 0; i < 18; i++) {
      const start = b.wrap[0] + i * 0.6, u = (frame - start) / 8;
      if (u < 0 || u > 1) continue;
      const from = pt(f3, ["wingTipL", "wingTipR", "wingTrailL", "wingTrailR", "wingWristL", "wingWristR"][i % 6]);
      if (!from) continue;
      const q = [from[0] + (pearl2[0] - from[0]) * u * u, from[1] + (pearl2[1] - from[1]) * u * u];
      f3.above.col(u > 0.6 ? C.hot : C.gold, 0.9);
      f3.above.rect(Math.round(q[0]), Math.round(q[1]), 3, 3);
    }
    const k = progress(frame, b.wrap[0], b.flare), out = 1 - progress(frame, b.flare + 2, b.aim[1]);
    glow(f3.above, pearl2, 8 + 14 * k, 8 + 14 * k, C.gold, (0.3 + 0.5 * k) * out, 4);
    if (frame >= b.flare && frame < b.flare + 4) wash(f3.above, f3, C.hot, 0.16 * (1 - progress(frame, b.flare, b.flare + 4)));
  }
  for (const s2 of ["L", "R"]) {
    const w = pt(f3, "fore" + s2 + "Ground", b.land);
    if (w) dust(f3.under, w, frame - b.land, 10, 4, 10, s2 === "L" ? 21 : 22);
  }
  const mouth = pt(f3, "mouth");
  if (mouth && frame >= b.aim[0] && frame < b.shot) {
    const k = progress(frame, b.aim[0], b.shot);
    glow(f3.above, mouth, 4 + 6 * k, 4 + 6 * k, C.gold, 0.4 + 0.4 * k, 4);
    ellFill(f3.above, mouth, (1 + 2.5 * k) * K2, (1 + 2.5 * k) * K2, C.hot, 0.9);
  }
  const fade = 1 - progress(frame, b.fade[0], b.fade[1]);
  const burnt = signProgress(Math.min(frame, b.off));
  if (frame >= b.shot && burnt !== null && fade > 0) {
    const pts = [];
    for (let g = b.shot; g <= Math.min(frame, b.off); g += 0.5) {
      const u = signProgress(g);
      if (u !== null) pts.push({ q: signAt(feet, u), born: g });
    }
    const blaze = frame >= b.blaze ? 1 - progress(frame, b.blaze, b.cool[1]) : 0;
    for (let i = 1; i < pts.length; i++) {
      const own = Math.max(0, 1 - (frame - pts[i].born) / 40);
      const heat2 = Math.max(own, blaze);
      line(f3.under, pts[i - 1].q, pts[i].q, "#7a2c12", fade, 2);
      line(f3.under, pts[i - 1].q, pts[i].q, moltenColor(heat2), (0.45 + heat2) * fade, 1);
      if (heat2 < 0.2 && i % 5 === 0) {
        f3.under.col(C.glassLit, 0.8 * fade * (0.5 + 0.5 * Math.sin(frame * 0.3 + i)));
        f3.under.rect(Math.round(pts[i].q[0]), Math.round(pts[i].q[1]) - 1, 1, 1);
      }
      if (heat2 > 0.4 && i % 6 === 0) glow(f3.under, pts[i].q, 5, 2.5, C.orange, 0.25 * heat2 * fade, 3);
    }
    if (blaze > 0.3) glow(f3.under, centre, SIGN.rx / K2 + 10, SIGN.ry / K2 + 6, C.gold, 0.3 * blaze * fade, 4);
  }
  if (mouth && frame >= b.shot && frame < b.off + 3) {
    const at2 = signAt(feet, signProgress(Math.min(frame, b.off)) ?? 1);
    const a = frame < b.off ? 1 : 1 - progress(frame, b.off, b.off + 3);
    if (frame < b.shot + 3) wash(f3.above, f3, C.hot, 0.18 * (1 - progress(frame, b.shot, b.shot + 3)));
    glow(f3.above, mid2(mouth, at2), Math.abs(at2[0] - mouth[0]) * 0.5 / K2 + 6, Math.abs(at2[1] - mouth[1]) * 0.5 / K2 + 6, C.gold, 0.12 * a, 3);
    beam(f3.above, mouth, at2, 5, a, frame);
    glow(f3.above, mouth, 7, 7, C.hot, 0.6 * a, 4);
    glow(f3.above, at2, 14, 6, C.orange, 0.55 * a, 4);
    ellFill(f3.above, at2, 4 * K2, 2 * K2, C.hot, a);
    sparks(f3.above, at2, frame % 6, 6, 9, 46, Math.floor(frame / 6), [C.hot, C.gold, C.orange, C.red], -Math.PI / 2, 1.3, 200, at2[1] + 2);
  }
  if (frame >= b.pillar[0] && frame < b.pillar[1]) {
    const k = progress(frame, b.pillar[0], b.pillar[1]);
    if (frame < b.blaze + 3) wash(f3.above, f3, C.white, 0.35 * (1 - progress(frame, b.blaze, b.blaze + 3)));
    shock(f3.under, centre, SIGN.rx / K2 * (1 + 1.6 * k), 0.7 * (1 - k), C.gold, SIGN.ry / SIGN.rx);
    const w = SIGN.rx * 1.3 * (1 - 0.7 * k) * (frame < b.blaze + 2 ? progress(frame, b.blaze - 1, b.blaze + 2) : 1);
    const top = -10;
    for (const [ww, c2, al] of [
      [w + 4 * K2, C.orange, 0.35],
      [w, C.gold, 0.6],
      [w * 0.45, C.white, 0.9]
    ]) {
      f3.above.col(c2, al * (1 - k * k));
      fillPoly(f3.above, [centre[0] - ww / 2, centre[1], centre[0] + ww / 2, centre[1], centre[0] + ww * 0.35, top, centre[0] - ww * 0.35, top]);
    }
    sparks(f3.above, centre, frame - b.blaze, 16, 14, 70, 31, [C.hot, C.gold, C.orange], -Math.PI / 2, 0.5, 40);
  }
  if (frame > b.scrape[0] + 2) {
    const heat2 = 1 - progress(frame, b.scrape[1], b.scrape[1] + 40);
    for (const s2 of ["L", "R"]) {
      const a = pt(f3, "foot" + s2 + "Ground", b.scrape[0]), c2 = pt(f3, "foot" + s2 + "Ground", Math.min(frame, b.scrape[1]));
      if (a && c2)
        for (let k = -1; k <= 1; k++) {
          line(f3.under, add2(a, 2 * K2, k * 2), add2(c2, 0, k * 2), "#1a1424", 0.65 * fade);
          if (heat2 > 0) line(f3.under, add2(a, 2 * K2, k * 2 - 1), add2(c2, 0, k * 2 - 1), heat2 > 0.5 ? C.orange : C.red, 0.5 * heat2 * fade);
        }
      if (a && c2 && frame < b.scrape[1] && frame % 3 === 0) sparks(f3.above, c2, 1, 4, 3, 26, frame + (s2 === "L" ? 0 : 50), [C.hot, C.gold, C.orange], -Math.PI / 2 + 0.6, 0.6, 160, c2[1]);
    }
  }
  if (mouth && frame >= b.shake[0] && frame <= b.shake[1] && frame % 2 === 0) sparks(f3.above, mouth, 1, 3, 4, 40, frame, [C.hot, C.gold, C.orange], frame % 4 ? -0.4 : -2.7, 0.8);
  const nose = pt(f3, "nose", b.snort);
  if (nose) {
    if (frame >= b.snort && frame < b.snort + 5) {
      const k = progress(frame, b.snort, b.snort + 5);
      flame(f3.above, nose, 0.25, 17 * (1 - k * 0.4), 1 - k * 0.8, frame);
    }
    smokeRing(f3.above, add2(nose, 3 * K2, -2 * K2), frame - b.snort - 2, 22);
    puff(f3.above, add2(nose, 2 * K2, 0), frame - b.snort - 4, 18, 3);
    sparks(f3.above, nose, frame - b.snort, 14, 7, 34, 11, [C.hot, C.gold, C.orange], 0.3, 0.9, 160, feet[1] + 3 * K2);
  }
  if (frame >= b.pose[0] && frame < b.pose[1]) {
    const k = Math.min(progress(frame, b.pose[0], b.pose[0] + 3), 1 - progress(frame, b.pose[1] - 4, b.pose[1]));
    for (const tip of ["wingTipL", "wingTipR"]) {
      const q = pt(f3, tip);
      if (q) glow(f3.above, q, 7, 5, C.gold, 0.45 * k, 4);
    }
  }
}
function fireBand(f3, x1, y, frame, k) {
  if (k <= 0) return;
  const p = f3.backdrop, step2 = 11 * K2;
  for (const [c2, w, l] of [[C.red, 1, 1], [C.orange, 0.78, 0.86], [C.gold, 0.5, 0.66], [C.hot, 0.24, 0.46]]) {
    p.col(c2, 1);
    for (let i = 0, x = -step2; x < x1; i++, x += step2) {
      const n2 = 0.55 + 0.75 * hash(i, 61, frame >> 1), mid22 = Math.sin(i * 0.8 + frame * 0.5) * 3 * K2, cut = hash(i, 62) < 1 - k ? 0 : 1;
      const h = (30 * n2 + 7) * K2 * w * Math.min(1, k * 1.3) * cut * Math.min(1, (x1 - x) / (30 * K2) + 0.35), L3 = step2 * (1.5 + 2.2 * l * n2);
      if (h > 0.8) fillPoly(p, [x + step2 * 1.1, y + mid22 - h * 0.55, x + step2 * 1.4, y + mid22, x + step2 * 1.1, y + mid22 + h * 0.6, x - L3 * 0.4, y + mid22 + h * 0.36, x - L3, y + mid22 - h * (0.9 + 0.7 * hash(i, 63, frame >> 1)), x - L3 * 0.35, y + mid22 - h * 0.5]);
    }
  }
}
function trickBFx(f3, frame) {
  const b = beats.trick_b;
  const home = pt(f3, "floor", 0) ?? f3.feet;
  if (frame >= 12 && frame < b.launch) dust(f3.under, home, frame - 12, 14, 3, 8, 1);
  shock(f3.under, home, 5 + (frame - b.launch) * 2.6, frame >= b.launch ? 0.7 * (1 - progress(frame, b.launch, b.launch + 10)) : 0, C.dustL);
  dust(f3.under, home, frame - b.launch, 14, 7, 22, 2);
  if (frame >= b.far[0] && frame < b.comet[1]) {
    const u = progress(frame, b.far[0], 64);
    let q;
    if (frame < 64) q = [SUN.x + (-50 + 80 * u) * K2, SUN.y + (6 - 14 * u) * K2];
    else if (frame < 80) {
      const a = progress(frame, 64, 80) * TAU;
      q = [SUN.x + (30 + Math.sin(a) * 10) * K2, SUN.y - (8 + (1 - Math.cos(a)) * 8) * K2];
    } else q = [SUN.x + (30 - 20 * progress(frame, 80, 90)) * K2, SUN.y - (8 + 22 * progress(frame, 80, 90)) * K2];
    if (frame < 84) {
      f3.backdrop.col("#3a1030", 1);
      flyer(f3.backdrop, q, 1.7 * K2 * (1 - progress(frame, 78, 84) * 0.6), Math.cos(frame * 0.9) > -0.2 ? 0.75 + 0.3 * Math.cos(frame * 0.9) : -0.6);
    }
    if (frame >= 48 && frame < 62) {
      const k = Math.sin(progress(frame, 48, 62) * Math.PI);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU + 0.2;
        line(f3.backdrop, [SUN.x + Math.cos(a) * (SUN.r + 2 * K2), SUN.y + Math.sin(a) * (SUN.r + 2 * K2)], [SUN.x + Math.cos(a) * (SUN.r + (8 + 6 * k) * K2), SUN.y + Math.sin(a) * (SUN.r + (8 + 6 * k) * K2)], C.hot, 0.5 * k);
      }
      const fl = pt(f3, "floor", 0) ?? f3.feet;
      const x = f3.w + 40 * K2 - progress(frame, 48, 62) * (f3.w + 80 * K2);
      wingShadow(f3.under, [x, fl[1] - 2 * K2], 1.7, 0.45 * k + 0.15, Math.sin(frame * 1.3) * 6);
    }
    if (frame >= 80 && frame < b.comet[0]) starSpark(f3.backdrop, q, 1.5 + progress(frame, 80, 90) * 2, 0.9, C.hot);
    if (frame >= b.comet[0]) {
      const k = progress(frame, b.comet[0], b.comet[1]);
      const from = [SUN.x + 10 * K2, SUN.y - 30 * K2], to = [f3.w * 0.45, f3.h * 0.45];
      const c2 = [from[0] + (to[0] - from[0]) * k * k, from[1] + (to[1] - from[1]) * k * k];
      for (let i = 0; i < 18; i++) {
        const u2 = i / 18, back = Math.max(0, k - u2 * 0.5);
        const q2 = [from[0] + (to[0] - from[0]) * back * back, from[1] + (to[1] - from[1]) * back * back];
        const a = u2 * 9 + frame * 0.8, r = (2 + 10 * k) * K2 * (1 - u2);
        f3.above.col(u2 < 0.3 ? C.hot : u2 < 0.6 ? C.gold : C.orange, 0.9 * (1 - u2));
        f3.above.rect(Math.round(q2[0] + Math.cos(a) * r), Math.round(q2[1] + Math.sin(a) * r), 3, 3);
      }
      glow(f3.above, c2, 4 + 22 * k, 4 + 22 * k, C.gold, 0.6, 4);
      ellFill(f3.above, c2, (1 + 5 * k) * K2, (1 + 5 * k) * K2, C.hot, 1);
    }
  }
  if (frame >= b.pass[0] && frame < b.pass[1]) {
    wash(f3.above, f3, C.orange, 0.16 * (1 - progress(frame, b.pass[0], b.pass[0] + 6)));
    const m = pt(f3, "mouth");
    const bd = pt(f3, "body");
    if (m && bd) fireBand(f3, bd[0] - 6 * K2, bd[1] - 4 * K2, frame, 1);
    if (m) for (let k = 0; k < 5; k++) flame(f3.above, add2(m, -k * 5 * K2, (2 - k * 1.5) * K2), Math.PI + 0.35 + 0.25 * Math.sin(frame + k * 2), 34 - k * 3, 1, frame + k);
  }
  if (frame >= b.pass[1] - 1 && frame < b.pass[1] + 30) {
    const path = pt(f3, "body", Math.round((b.pass[0] + b.pass[1]) / 2)), t0 = frame - (b.pass[1] - 1);
    if (path) {
      fireBand(f3, f3.w + 20, path[1] - 4 * K2, frame, 1 - t0 / 13);
      for (let i = 0; i < 44; i++) {
        const age = t0 - 2 - hash(i, 7) * 10;
        if (age < 0 || age > 20) continue;
        const x = f3.w * hash(i, 3) + Math.sin(age * 0.3 + i) * 3 * K2, y = path[1] + ((hash(i, 5) - 0.5) * 22 + age * 1.3 + age * age * 0.04) * K2;
        f3.above.col(age < 7 ? C.hot : age < 14 ? C.gold : C.orange, 1);
        f3.above.rect(Math.round(x), Math.round(y), age < 12 ? 3 : 2, age < 12 ? 3 : 2);
      }
    }
  }
  const land = pt(f3, "floor", b.land);
  if (land && frame >= b.land) {
    const heat2 = Math.max(0, 1 - (frame - b.land) / 100);
    const out = 1 - progress(frame, 246, 262);
    cracks(f3.under, land, 7, 34, heat2, 13, progress(frame, b.land, b.land + 6), out);
    const skid = pt(f3, "floor", 136);
    if (skid) for (const k of [-3, 3]) line(f3.under, add2(land, -8 * K2, k * K2), add2(skid, 0, k * K2), "#1a1424", 0.7 * out, 2);
    shock(f3.under, land, 6 + (frame - b.land) * 3, 0.8 * (1 - progress(frame, b.land, b.land + 10)));
    dust(f3.under, land, frame - b.land, 16, 8, 26, 9);
  }
  if (frame >= b.roar[0] && frame < b.roar[1] + 20) {
    for (let i = 0; i < 22; i++) {
      const life = 40, start = b.roar[0] + hash(i, 3) * 50;
      const age = frame - start;
      if (age < 0 || age > life) continue;
      const x = hash(i, 4) * f3.w + Math.sin(age * 0.2 + i) * 4 * K2, y = (-4 + age * 4.2) * K2;
      f3.above.col(i % 3 ? C.orange : C.gold, 0.9 * (1 - age / life));
      f3.above.rect(Math.round(x), Math.round(y), 2, 3);
    }
    for (const r0 of [144, 152]) {
      const m = pt(f3, "mouth", r0);
      if (m && frame >= r0) airRing(f3.above, add2(m, 0, -(frame - r0) * 1.5 * K2), 3 + (frame - r0) * 1.6, 0.5 * (1 - progress(frame, r0, r0 + 12)), C.hot, C.gold);
    }
    for (const r0 of [b.roarFront, b.roarFront + 5, b.roarFront + 10]) {
      const m = pt(f3, "mouth", r0);
      if (m && frame >= r0) airRing(f3.above, add2(m, (frame - r0) * 1.2 * K2, (frame - r0) * 0.8 * K2), 4 + (frame - r0) * 3.2, 0.6 * (1 - progress(frame, r0, r0 + 12)), C.hot, C.gold);
    }
    wash(f3.above, f3, C.orange, frame >= b.roarFront && frame < b.roarFront + 14 ? 0.1 * (1 - progress(frame, b.roarFront, b.roarFront + 14)) : 0);
  }
  if (frame >= b.shake[0] && frame < b.shake[1] + 12) {
    for (const tip of ["wingTipL", "wingTipR", "wingWristR", "crown"]) {
      const q = pt(f3, tip, b.shake[0] + 2);
      if (q) puff(f3.above, q, frame - b.shake[0], 18, tip.length, 1.2, 10);
    }
    const back = pt(f3, "chest", b.shake[0] + 2);
    if (back) sparks(f3.above, back, frame - b.shake[0], 14, 10, 40, 23, [C.smokeL, C.smoke, C.dustL], -Math.PI / 2, 2.4, 160, (pt(f3, "floor", 0) ?? f3.feet)[1] + 3 * K2);
  }
  stepDust(f3, frame, b.walk[0], 10, 4, 20);
}
var GLASS_HIT = [118, 118];
var hourAngle = (i) => -Math.PI / 2 + i / 12 * TAU;
var onDial = (a, k = 0.86) => [DIAL.cx + Math.cos(a) * DIAL.rx * k, DIAL.cy + Math.sin(a) * DIAL.ry * k];
var RING_FROM = 10;
function hourLit(i, b) {
  const steps = ((i - RING_FROM) % 12 + 12) % 12;
  const k = Math.min(steps, 12 - steps);
  return b.hours[0] + (b.hours[1] - b.hours[0]) * k / 6;
}
function glassCracks(p, at2, n2, len2, seed2, a) {
  if (a <= 0.02) return;
  for (let i = 0; i < n2; i++) {
    const ang = i / n2 * TAU + (hash(i, seed2) - 0.5) * 0.7, L3 = len2 * K2 * (0.5 + 0.7 * hash(i, seed2, 2));
    const pts = [at2];
    for (let k = 1; k <= 3; k++) {
      const o = (hash(i, seed2, k + 4) - 0.5) * 2.4 * K2;
      pts.push([at2[0] + Math.cos(ang) * L3 * (k / 3) - Math.sin(ang) * o, at2[1] + Math.sin(ang) * L3 * (k / 3) + Math.cos(ang) * o]);
    }
    polyline(p, pts, "#e8ecff", 0.55 * a);
    if (hash(i, seed2, 9) > 0.5) {
      const m = pts[2], b2 = ang + (hash(i, seed2, 10) > 0.5 ? 0.7 : -0.7);
      line(p, m, [m[0] + Math.cos(b2) * L3 * 0.35, m[1] + Math.sin(b2) * L3 * 0.35], "#c8ccf0", 0.45 * a);
    }
  }
}
function trickCFx(f3, frame) {
  const b = beats.trick_c;
  const hit = b.strike + 2;
  const tip = pt(f3, "crescentGround", hit);
  if (tip) {
    sparks(f3.above, tip, frame - hit, 8, 9, 38, 3, [C.hot, C.gold, C.orange], -Math.PI / 2, 1.3, 160, tip[1]);
    shock(f3.under, tip, 3 + (frame - hit) * 1.6, frame >= hit ? 0.6 * (1 - progress(frame, hit, hit + 8)) : 0);
    if (frame >= hit && frame < hit + 3) glow(f3.above, tip, 10, 6, C.hot, 0.7, 3);
  }
  const bases = [0, 1, 2].map((k) => pt(f3, "mirror" + k + "Ground", 40));
  const mirrors = [0, 1, 2].map((k) => pt(f3, "mirror" + k));
  const upAt = (fr3) => gesture(f3.anim, Math.max(0, fr3) / 24).mirrors ?? 0;
  let popAge = -1;
  for (let back = 0; back < 6 && popAge < 0; back++) {
    const a = upAt(frame - back - 1) - MIRROR_POP, z = upAt(frame - back) - MIRROR_POP;
    if (a * z <= 0 && a !== z) popAge = back;
  }
  if (popAge >= 0)
    bases.forEach((bp, k) => {
      if (!bp) return;
      const c2 = add2(bp, 0, -26 * K2);
      glow(f3.above, c2, 14, 16, C.hot, 0.85 * (1 - popAge / 6), 4);
      starSpark(f3.above, c2, 9 * (1 - popAge / 6) + 2, 1 - popAge / 6, C.hot);
      sparks(f3.above, c2, popAge, 6, 6, 30, 90 + k, [C.white, C.hot, C.gold], -Math.PI / 2, 2, 120);
    });
  bases.forEach((bp, k) => {
    if (!bp) return;
    dust(f3.under, bp, frame - b.rise[0] - k * 2, 18, 4, 10, 30 + k);
    sparks(f3.above, bp, frame - b.rise[0] - k * 2, 10, 5, 30, 40 + k, ["#a08490", C.dust, C.dustL], -Math.PI / 2, 1.2, 180, bp[1]);
    dust(f3.under, bp, frame - b.sink[0] - k * 2, 18, 4, 10, 60 + k);
    const open = progress(frame, b.rise[0], b.rise[0] + 6) * (1 - progress(frame, b.sink[1] - 4, b.sink[1] + 4));
    if (open > 0) oval(f3.under, bp, 7 * K2 * open, 2.4 * K2 * open, C.gold, 0.7);
    const m = pt(f3, "mirror" + k, b.sink[0]);
    if (m && frame >= b.sink[0]) motes(f3.above, m, frame - b.sink[0] - k * 2, 40, 18, 10, 70 + k, goldDust, 40, bp[1]);
  });
  const pearl2 = pt(f3, "pearl");
  if (pearl2 && frame >= 24 && frame < b.off + 3) {
    const k = progress(frame, 24, b.sun), out = 1 - progress(frame, b.off, b.off + 3);
    const dx = pearl2[0] - SUN.x, dy = pearl2[1] - SUN.y, L3 = Math.hypot(dx, dy) || 1;
    const nx = -dy / L3, ny = dx / L3, w0 = SUN.r * 0.6, w1 = 4 * K2;
    for (const [s2, c2, al] of [
      [1, C.orange, 0.1],
      [0.55, C.gold, 0.16],
      [0.2, C.hot, 0.26]
    ]) {
      f3.under.col(c2, al * k * out);
      fillPoly(f3.under, [SUN.x + nx * w0 * s2, SUN.y + ny * w0 * s2, pearl2[0] + nx * w1 * s2, pearl2[1] + ny * w1 * s2, pearl2[0] - nx * w1 * s2, pearl2[1] - ny * w1 * s2, SUN.x - nx * w0 * s2, SUN.y - ny * w0 * s2]);
    }
    if (frame < b.legs[0] + 4)
      for (let i = 0; i < 12; i++) {
        const u = (frame - 24 - i * 1.2) / 10;
        if (u < 0 || u > 1) continue;
        const q = mid2([SUN.x, SUN.y], pearl2, u);
        f3.above.col(u > 0.7 ? C.hot : C.gold, 0.9);
        f3.above.rect(Math.round(q[0]), Math.round(q[1]), 2, 2);
      }
    glow(f3.above, pearl2, 6 + 8 * k, 6 + 8 * k, C.gold, (0.25 + 0.45 * k) * out, 4);
    ellFill(f3.above, pearl2, (1 + 1.5 * k) * K2, (1 + 1.5 * k) * K2, C.hot, 0.9 * k * out);
  }
  const glass3 = GLASS_HIT;
  const apex = [GNOMON.apex[0], GNOMON.apex[1]];
  const turnU = smooth3(progress(frame, b.turn[0], b.turn[1]));
  const on = frame >= b.legs[0] && frame < b.off + 3 ? 1 - progress(frame, b.off, b.off + 3) : 0;
  const pulse = 0.8 + 0.2 * Math.sin(frame * 0.9);
  if (on > 0 && pearl2 && mirrors.every(Boolean)) {
    const [A, B, Cm] = mirrors;
    const reach2 = (start) => Math.min(1, Math.max(0, (frame - start) / 2));
    const leg2 = (from, to, start, behind, seed2) => {
      const r = reach2(start);
      if (r <= 0) return;
      const part = (u0, u1, p) => {
        const a = Math.min(u0, r), z = Math.min(u1, r);
        if (z > a) beam(p, mid2(from, to, a), mid2(from, to, z), 1.4, on * pulse, seed2 + u0 * 7);
      };
      part(0, behind[0], f3.above);
      part(behind[0], behind[1], f3.under);
      part(behind[1], 1, f3.above);
      if (frame - start < 4 && r >= 1) glow(f3.above, to, 12, 12, C.hot, 0.7 * (1 - (frame - start - 2) / 2), 4);
    };
    leg2(pearl2, A, b.legs[0], [0.15, 1], 1);
    leg2(A, B, b.legs[1], [0, 0.5], 2);
    leg2(B, Cm, b.legs[2], [0, 0], 3);
    if (frame >= b.miss - 1) {
      const target = mid2(glass3, apex, turnU);
      const r = reach2(b.miss - 1);
      const end = mid2(Cm, target, r);
      if (turnU < 0.35) {
        const L3 = Math.hypot(end[0] - Cm[0], end[1] - Cm[1]) || 1;
        const dir2 = [(end[0] - Cm[0]) / L3, (end[1] - Cm[1]) / L3];
        const nx = -dir2[1], ny = dir2[0];
        const w1 = (3 + 5 * (1 - turnU / 0.35)) * K2;
        for (const [s2, c2, al] of [
          [1.35, C.orange, 1],
          [1, C.gold, 1],
          [0.35, C.hot, 1]
        ]) {
          f3.above.col(c2, on > 0.5 ? 1 : al * on);
          fillPoly(f3.above, [Cm[0] + nx * 1.2 * s2, Cm[1] + ny * 1.2 * s2, end[0] + nx * w1 * s2, end[1] + ny * w1 * s2, end[0] - nx * w1 * s2, end[1] - ny * w1 * s2, Cm[0] - nx * 1.2 * s2, Cm[1] - ny * 1.2 * s2]);
        }
        line(f3.above, Cm, end, C.white, on);
      } else beam(f3.under, Cm, end, 1.4, on * pulse, 4);
    }
    mirrors.forEach((m, k) => m && frame >= b.legs[k] + 2 && glow(f3.above, m, 9, 10, C.gold, 0.25 * on * pulse, 3));
  }
  if (frame >= b.miss) {
    const age = frame - b.miss;
    const left = b.turn[0] + 2;
    const heat2 = frame < left ? 1 : 1 - progress(frame, left, left + 36);
    const gone = 1 - progress(frame, b.fade[0], b.fade[1]);
    if (age < 6) {
      wash(f3.above, f3, C.hot, 0.22 * (1 - age / 6));
      airRing(f3.above, glass3, 3 + age * 3, 0.8 * (1 - age / 6));
    }
    glassCracks(f3.above, glass3, 9, 16 * Math.min(1, age / 3 + 0.4), 11, gone);
    for (const [o, L3] of [[-7, 9], [5, 6]]) {
      const q = add2(glass3, o * K2, -o * K2 * 0.4);
      line(f3.above, add2(q, -L3 * 0.5 * K2, L3 * 0.5 * K2), add2(q, L3 * 0.5 * K2, -L3 * 0.5 * K2), "#f4f6ff", 0.35 * gone);
    }
    const r = (2.4 + 2.4 * progress(frame, b.miss, left)) * K2;
    const live = heat2 > 0 ? 0.55 + 0.45 * heat2 : 1 - progress(frame, left + 36, left + 52);
    if (live > 0.02) {
      ellFill(f3.above, glass3, (r + 1.6 * K2) * live, (r + 1.6 * K2) * live, "#8a2f14", 1);
      ellFill(f3.above, glass3, (r + 0.4 * K2) * live, (r + 0.4 * K2) * live, heat2 > 0.35 ? C.orange : "#c4561c", 1);
      ellFill(f3.above, glass3, r * 0.6 * live, r * 0.6 * live, heat2 > 0.6 ? C.hot : C.gold, 1);
    }
    if (heat2 > 0.85) glow(f3.above, glass3, 10, 10, C.hot, 0.6, 4);
    if (live > 0 && heat2 <= 0.3 && (frame >> 2) % 6 === 0) starSpark(f3.above, add2(glass3, -2, -2), 1.6, 0.7 * gone, C.hot);
    for (let i = 0; i < 4; i++) {
      const start = b.miss + 2 + i * 6;
      if (start < left + 10) puff(f3.above, add2(glass3, 0, -2), frame - start, 22, i, 1.2, 22);
    }
  }
  const cAt = mirrors[2];
  if (cAt) {
    sparks(f3.above, cAt, frame - b.swat, 10, 8, 36, 13, [C.hot, C.gold, C.orange], Math.PI, 1.1, 160);
    if (frame >= b.turn[0] && frame < b.turn[1] + 2) {
      const a = 1 - progress(frame, b.turn[0], b.turn[1] + 2);
      for (let i = 0; i < 3; i++) {
        const r = (11 + i * 2) * K2, a0 = turnU * 5 + i * 2.1;
        const pts = [];
        for (let s2 = 0; s2 <= 6; s2++) pts.push([cAt[0] + Math.cos(a0 + s2 * 0.22) * r, cAt[1] + Math.sin(a0 + s2 * 0.22) * r * 0.45]);
        polyline(f3.above, pts, C.hot, 0.6 * a);
      }
    }
  }
  const lit = frame >= b.apex ? 1 - progress(frame, b.off, b.off + 30) : 0;
  if (lit > 0) {
    const flare = Math.max(0, 1 - (frame - b.apex) / 8), ringFlare = frame >= b.ring ? Math.max(0, 1 - (frame - b.ring) / 10) : 0;
    glow(f3.under, apex, 10 + flare * 14 + ringFlare * 10, 10 + flare * 14 + ringFlare * 10, C.gold, (0.5 + 0.4 * flare) * lit, 5);
    ellFill(f3.under, apex, 2.4 * K2, 2.4 * K2, C.hot, lit);
    starSpark(f3.under, apex, 5 + flare * 8 + Math.sin(frame * 0.8) * 1.5, lit, C.hot);
    if (flare > 0) sparks(f3.under, apex, frame - b.apex, 12, 10, 40, 17, [C.white, C.hot, C.gold], -Math.PI / 2, 2, 120);
    const foot = [(GNOMON.x0 + GNOMON.x1) / 2, GNOMON.foot];
    const run = progress(frame, b.apex, b.hours[0]);
    if (run > 0 && run < 1) {
      const q = mid2(apex, foot, run * run);
      line(f3.under, apex, q, C.gold, 0.8 * lit, 2);
      glow(f3.under, q, 6, 6, C.hot, 0.8, 3);
    } else if (run >= 1) line(f3.under, apex, foot, C.gold, 0.35 * lit * (0.8 + 0.2 * Math.sin(frame * 0.6)));
  }
  const glyphsOut = 1 - progress(frame, b.fade[0], b.fade[1]);
  if (frame >= b.hours[0] && glyphsOut > 0) {
    const u = progress(frame, b.hours[0], b.hours[1]);
    const a0 = hourAngle(RING_FROM);
    const trailA = frame < b.off ? 1 : 0.4 + 0.6 * (1 - progress(frame, b.off, b.off + 20));
    for (const s2 of [1, -1]) {
      const pts = [];
      for (let q = 0; q <= 24; q++) pts.push(onDial(a0 + s2 * Math.PI * u * (q / 24)));
      polyline(f3.under, pts, C.gold, 0.75 * trailA * glyphsOut);
      if (u < 1) {
        const head2 = onDial(a0 + s2 * Math.PI * u);
        glow(f3.under, head2, 7, 4, C.hot, 0.9, 3);
        sparks(f3.under, head2, (frame - b.hours[0]) % 6, 6, 3, 20, frame + (s2 > 0 ? 1 : 7), [C.white, C.hot, C.gold], -Math.PI / 2, 1, 120, head2[1] + 1);
      }
    }
    for (let i = 0; i < 12; i++) {
      const at2 = hourLit(i, b);
      if (frame < at2) continue;
      const g = onDial(hourAngle(i));
      const age = frame - at2;
      const flick = 0.75 + 0.25 * Math.sin(frame * 0.7 + i * 1.9);
      const ringFlare = frame >= b.ring ? Math.max(0, 1 - (frame - b.ring) / 12) : 0;
      if (age < 5) glow(f3.under, g, 12, 7, C.hot, 0.8 * (1 - age / 5), 4);
      glow(f3.under, g, 6 + ringFlare * 6, 3.5 + ringFlare * 4, C.gold, (0.5 * flick + ringFlare * 0.4) * glyphsOut, 3);
      flame(f3.under, add2(g, 0, -1), -Math.PI / 2, (3 + ringFlare * 8) * flick * glyphsOut, 0.8 * glyphsOut, frame + i);
      if (age < 8) sparks(f3.under, g, age, 8, 4, 26, 80 + i, [C.white, C.hot, C.gold], -Math.PI / 2, 0.8, 140, g[1] + 1);
      if (ringFlare > 0) {
        f3.under.col(C.hot, 0.5 * ringFlare);
        f3.under.rect(Math.round(g[0] - K2), Math.round(g[1] - 28 * K2 * ringFlare), Math.round(2 * K2), Math.round(28 * K2 * ringFlare));
      }
    }
  }
  if (frame >= b.ring && frame < b.ring + 14) {
    const k = 1 - progress(frame, b.ring, b.ring + 14);
    wash(f3.above, f3, C.gold, 0.26 * k * k);
    const age = frame - b.ring;
    oval(f3.under, [DIAL.cx, DIAL.cy], DIAL.rx * (0.86 + age * 0.03), DIAL.ry * (0.86 + age * 0.03), C.hot, 0.8 * k);
    oval(f3.under, [DIAL.cx, DIAL.cy + 1], DIAL.rx * (0.84 + age * 0.03), DIAL.ry * (0.84 + age * 0.03), C.orange, 0.5 * k);
    const mouth = pt(f3, "mouth");
    if (mouth) {
      airRing(f3.above, mouth, 4 + age * 4, 0.7 * k);
      airRing(f3.above, mouth, 2 + Math.max(0, age - 3) * 4, 0.5 * k);
    }
  }
}
function phaseFx(f3, frame) {
  const b = beats.phase;
  if (frame >= b.total && frame < b.total + 10) {
    const k = 1 - progress(frame, b.total, b.total + 10);
    airRing(f3.backdrop, [SUN.x, SUN.y], SUN.r / K2 + 2 + (frame - b.total) * 3, 0.9 * k, C.white, C.corona);
    wash(f3.above, f3, C.silver, 0.18 * k);
  }
  if (frame >= b.flip[0] && frame <= b.flip[1]) {
    const u = progress(frame, b.flip[0], b.flip[1]);
    const chest = pt(f3, "chest");
    if (chest)
      for (const [name, seed2] of [
        ["footL", 1],
        ["footR", 2],
        ["tailTip", 3],
        ["wingTipL", 4],
        ["wingTipR", 5],
        ["crown", 6]
      ]) {
        const to = pt(f3, name);
        if (!to) continue;
        const q = mid2(chest, to, u);
        sparks(f3.above, q, frame % 4, 4, 3, 24, frame * 7 + seed2, [C.white, C.silver, C.hot], -Math.PI / 2, 2, 60);
        glow(f3.above, q, 5, 5, C.silver, 0.3, 3);
      }
  }
  const chest0 = pt(f3, "chest", b.wave);
  if (chest0 && frame >= b.wave) {
    const k = 1 - progress(frame, b.wave, b.wave + 14);
    airRing(f3.above, chest0, 4 + (frame - b.wave) * 6, 0.85 * k, C.white, C.corona);
    const fl = pt(f3, "floor", b.wave);
    if (fl) {
      shock(f3.under, fl, 6 + (frame - b.wave) * 5, 0.6 * k, C.corona);
      dust(f3.under, fl, frame - b.wave, 16, 8, 30, 21);
    }
  }
  const lift = pt(f3, "floor", b.rise[0]);
  if (lift) dust(f3.under, lift, frame - b.rise[0], 14, 6, 20, 22);
}
function happyF2Fx(f3, frame) {
  const b = beats["happy-f2"];
  for (let g = b.loop[0]; g <= Math.min(frame, b.loop[1]); g += 2) {
    const q = pt(f3, "body", g);
    if (!q) continue;
    const age = frame - g, a = Math.max(0, 1 - age / 14);
    if (a > 0) glow(f3.above, q, 3, 3, C.silver, 0.5 * a, 2);
  }
  const m = pt(f3, "mouth", b.roar);
  if (m) airRing(f3.above, m, 3 + (frame - b.roar) * 2, frame >= b.roar ? 0.6 * (1 - progress(frame, b.roar, b.roar + 10)) : 0, C.silver, C.corona);
}
function ribbon(p, a, b, wave, ph, alpha, w = 2) {
  const L3 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L3, ny = (b[0] - a[0]) / L3;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, o = Math.sin(u * 7 + ph) * wave * K2 * Math.sin(u * Math.PI);
    pts.push([a[0] + (b[0] - a[0]) * u + nx * o, a[1] + (b[1] - a[1]) * u + ny * o]);
  }
  polyline(p, pts, C.violet, alpha * 0.6, w + 2);
  polyline(p, pts, C.corona, alpha * 0.9, w);
  polyline(p, pts, C.white, alpha, 1);
}
function stormCloud(f3, frame, c2, cover, swirl, tear) {
  if (cover <= 0.01 || tear >= 1) return;
  const p = f3.backdrop;
  const W2 = 120 * K2;
  const N3 = 26, puffs = [];
  for (let i = 0; i < N3; i++) {
    const a0 = i / N3 * TAU + hash(i, 50) * 0.4;
    const rr = (0.2 + 0.8 * Math.sqrt(hash(i, 51))) * W2 * 0.5;
    const a = a0 + swirl * (1.2 + frame * 0.05) * (1.15 - rr / W2);
    const out = tear * (1.2 + hash(i, 52)) * W2 * 0.9;
    const x = c2[0] + Math.cos(a) * (rr * (1 - 0.3 * swirl) + out) + Math.sin(frame * 0.05 + i) * 1.5 * K2;
    const y = c2[1] + Math.sin(a) * (rr * 0.36 * (1 - 0.3 * swirl) + out * 0.4) - tear * 16 * K2 * hash(i, 53);
    const r = (9 + 9 * hash(i, 54)) * K2 * (1 - 0.75 * tear);
    const al = cover * (1 - tear * tear);
    puffs.push([x, y, r, al]);
  }
  puffs.sort((m, n2) => m[1] - n2[1]);
  for (const [x, y, r, al] of puffs) if (al > 0.5) {
    ellFill(p, [x, y + 1.5 * K2], r * 1.06, r * 0.98, "#120d30", 1);
    ellFill(p, [x, y], r, r * 0.88, "#2c2160", 1);
    ellFill(p, [x + r * 0.12, y - r * 0.2], r * 0.74, r * 0.58, "#443488", 1);
    ellFill(p, [x + r * 0.24, y - r * 0.36], r * 0.42, r * 0.3, "#6a57b8", 1);
    oval(p, [x, y], r * 0.98, r * 0.86, "#a99cf0", 1, -Math.PI * 0.42, -Math.PI * 0.05);
  }
  if (swirl > 0.1 && tear < 0.3)
    for (let i = 0; i < 3; i++) {
      if (hash(i, frame >> 1) < 0.55) continue;
      const q = [c2[0] + (hash(i, frame) - 0.5) * W2 * 0.8, c2[1] + (hash(i + 5, frame) - 0.5) * W2 * 0.2];
      polyline(p, [q, add2(q, 4 * K2, 6 * K2), add2(q, 1 * K2, 9 * K2), add2(q, 6 * K2, 15 * K2)], C.silver, 0.9 * swirl, 1);
      glow(p, q, 8, 5, C.corona, 0.25 * swirl, 3);
    }
}
function trickF2Fx(f3, frame) {
  const b = beats["trick-f2"];
  const body = pt(f3, "body"), floor = pt(f3, "floor", 0) ?? f3.feet;
  const sun = [SUN.x, SUN.y];
  const cover = smooth3(progress(frame, b.cloud[0], b.cloud[1]));
  const swirl = smooth3(progress(frame, b.funnel[1] - 8, b.stop));
  const tear = progress(frame, b.tear[0], b.tear[1]);
  const cc = [SUN.x - 30 * K2 - (1 - cover) * 170 * K2, SUN.y - 14 * K2];
  const dull = cover * (1 - progress(frame, b.stop, b.stop + 10));
  if (dull > 0) f3.backdrop.soft = true, wash(f3.backdrop, f3, "#05040c", 0.42 * dull), f3.backdrop.soft = false;
  stormCloud(f3, frame, cc, Math.max(cover, 1e-3), swirl, tear);
  if (frame >= b.sunBack && frame < b.sunBack + 16) {
    const q = progress(frame, b.sunBack, b.sunBack + 16);
    airRing(f3.backdrop, sun, SUN.r / K2 + 2 + q * 34, 0.85 * (1 - q), C.white, C.corona);
    glow(f3.backdrop, sun, SUN.r / K2 + 16, SUN.r / K2 + 16, C.corona, 0.55 * (1 - q), 4);
  }
  if (frame >= b.pull[0] && frame < b.whips + 2) {
    const pearl2 = pt(f3, "pearl");
    for (const s2 of ["L", "R"]) {
      const h = pt(f3, "hand" + s2);
      if (pearl2 && h) ribbon(f3.above, pearl2, h, 3 + 3 * progress(frame, b.pull[0], b.pull[1]), frame * 0.5 + (s2 === "L" ? 1 : 0), 0.95);
    }
    const q = pearl2;
    if (q) glow(f3.above, q, 6, 6, C.corona, 0.6 * progress(frame, b.pull[0], b.pull[0] + 3), 3);
  }
  if (body && frame >= b.funnel[0] && frame < b.stop + 6) {
    const grow = smooth3(progress(frame, b.funnel[0], b.funnel[1]));
    const burst = progress(frame, b.stop, b.stop + 6);
    const bottom = body[1] + 4 * K2;
    const top = bottom + (cc[1] + 10 * K2 - bottom) * grow - burst * 80 * K2;
    const n2 = 10;
    for (let k = 0; k < n2; k++) {
      const u = k / (n2 - 1);
      const y = bottom + (top - bottom) * u;
      const x = body[0] + (cc[0] - body[0]) * u * u * grow;
      const r = (14 + 40 * u) * K2;
      const a = (1 - burst) * (0.3 + 0.5 * u) * Math.min(1, grow * 1.5);
      const ph = frame * (0.45 + 0.25 * u) + k * 0.9;
      if (k % 2) ellFill(f3.backdrop, [x, y], r, r * 0.3, "#2a1c6e", 0.22 * a);
      for (let d = 0; d < 3; d++) {
        const s0 = ((ph + d / 3 * TAU) % TAU + TAU) % TAU;
        const front2 = Math.sin(s0 + 0.7) > 0;
        for (let w = 0; w < (d === 0 ? 2 : 3); w++) oval(front2 ? f3.above : f3.backdrop, [x, y + w], r, r * 0.26, d === 0 ? C.white : w ? C.violet : C.corona, a > 0.25 ? 1 : a, s0 + w * 0.12, s0 + 1.7 - w * 0.2);
      }
    }
    for (let i = 0; i < 10; i++) {
      const age = (frame * 0.9 + i * 7) % 26;
      const u = age / 26;
      const ang = i * 2.4 + frame * 0.4;
      const q = [floor[0] + Math.cos(ang) * (36 - 20 * u) * K2, floor[1] + Math.sin(ang) * 8 * K2 - u * 70 * K2 * grow];
      (Math.sin(ang) > 0 ? f3.above : f3.under).col(C.silver, 0.5 * (1 - u) * grow * (1 - burst));
      (Math.sin(ang) > 0 ? f3.above : f3.under).dot(Math.round(q[0]), Math.round(q[1]));
    }
  }
  if (body && frame >= b.whips && frame < b.stop + 8) {
    const P3 = gesture(f3.anim, f3.t), tw = (P3.twist ?? 0) + frame * 0.16, wrap = progress(frame, b.stop, b.stop + 8), grow = progress(frame, b.whips, b.whips + 10);
    const hit = Math.max(0, ...b.lashes.map((g) => 1 - Math.abs(frame - g) / 4));
    for (let i = 0; i < 6; i++) {
      const base = i / 6 * TAU + tw, low = body[1] + (24 - i % 3 * 17) * K2, R2 = (22 + 34 * grow + i % 2 * 8) * K2 * (1 - wrap * 0.7), N3 = 16;
      const at2 = (k) => {
        const u = k / N3, a = base - u * 2.5, rr = R2 * (0.42 + 0.58 * u);
        return [body[0] + Math.cos(a) * rr, low + Math.sin(a) * rr * 0.3 - Math.sin(u * 6 + frame * 0.5 + i) * 3 * K2 * u + (i % 3 ? 0 : hit * 9 * K2 * u * u), Math.sin(a), (3.4 * Math.sin(Math.min(1, u * 1.6 + 0.12) * Math.PI * 0.5) * (1 - u * u) + 0.5) * K2];
      };
      for (const [c2, e2] of [["#2a1c6e", 1.25], [C.violet, 0.9], [C.corona, 0.5], [C.white, 0.2]])
        for (let k = 0; k < N3; k++) {
          const A = at2(k), B = at2(k + 1), pen = A[2] > 0 ? f3.above : f3.under;
          pen.col(k > N3 - 4 && e2 < 1 ? C.white : c2, 1);
          fillPoly(pen, [A[0], A[1] - A[3] * e2, B[0], B[1] - B[3] * e2, B[0], B[1] + B[3] * e2, A[0], A[1] + A[3] * e2]);
        }
    }
  }
  if (frame >= b.release && frame < b.flare + 14) {
    const k = progress(frame, b.release, b.flare);
    if (k < 1)
      for (const s2 of ["L", "R"]) {
        const h = pt(f3, "hand" + s2, b.release);
        if (h) ribbon(f3.above, mid2(h, [SUN.x, SUN.y], k * k), [SUN.x, SUN.y], 5, frame * 0.4 + (s2 === "L" ? 1 : 0), 0.9);
      }
    if (frame >= b.flare) {
      const q = progress(frame, b.flare, b.flare + 14);
      airRing(f3.backdrop, [SUN.x, SUN.y], SUN.r / K2 + 2 + q * 26, 0.8 * (1 - q), C.white, C.corona);
      glow(f3.backdrop, [SUN.x, SUN.y], SUN.r / K2 + 14, SUN.r / K2 + 14, C.corona, 0.5 * (1 - q), 4);
    }
  }
  const out = 1 - progress(frame, 250, 270);
  b.lashes.forEach((g, n2) => {
    if (frame < g) return;
    const age = frame - g;
    const heat2 = Math.max(0, 1 - age / 80);
    const a0 = n2 * 2.3 % TAU;
    const c2 = [floor[0] + Math.cos(a0) * 34 * K2, floor[1] + Math.sin(a0) * 9 * K2];
    oval(f3.under, c2, 9 * K2, 2.6 * K2, heat2 > 0.5 ? C.white : heat2 > 0.15 ? C.corona : C.violet, (0.4 + heat2 * 0.6) * out, a0, a0 + 2.2);
    if (age < 6) sparks(f3.above, c2, age, 6, 5, 30, g, [C.white, C.silver, C.corona], -Math.PI / 2, 1.2, 160, c2[1]);
  });
  const m = pt(f3, "mouth", b.ring);
  if (m && frame >= b.ring) {
    const k = progress(frame, b.ring, b.ring + 10);
    if (k < 1) airRing(f3.above, m, 4 + k * 120, 0.9 * (1 - k * 0.6), C.white, C.corona);
    for (let i = 0; i < 26; i++) {
      const age = frame - b.ring - 8 - hash(i, 2) * 6;
      if (age < 0 || age > 20) continue;
      const q = [hash(i, 3) * f3.w, hash(i, 4) * f3.h + age * 1.2 * K2];
      starSpark(f3.above, q, 1.5 + hash(i, 5) * 1.5, 1 - age / 20);
    }
  }
}
function trickBF2Fx(f3, frame) {
  const b = beats["trick_b-f2"];
  const home = pt(f3, "floor", 0) ?? f3.feet;
  const entry = pt(f3, "headFloor", b.entry + 1) ?? add2(home, 14 * K2, 4 * K2);
  const pool = mid2(home, entry, smooth3(progress(frame, b.pool[0], b.pool[1])));
  const path = [
    [b.race[0], 0, 0, 1],
    [58, -72, -4, 0.95],
    [68, -66, -30, 0.55],
    [80, 24, -37, 0.45],
    [92, 78, -14, 0.8],
    [102, 30, 12, 1.3],
    [b.burst, 4, 20, 1.5]
  ];
  const at2 = (g) => {
    if (g <= path[0][0]) return [entry, 1];
    let i = 0;
    while (i < path.length - 2 && g > path[i + 1][0]) i++;
    const [f0, x0, y0, s0] = path[i], [f1, x1, y1, s1] = path[Math.min(i + 1, path.length - 1)];
    const u = smooth3(Math.max(0, Math.min(1, (g - f0) / (f1 - f0))));
    return [[entry[0] + (x0 + (x1 - x0) * u) * K2, entry[1] + (y0 + (y1 - y0) * u) * K2], s0 + (s1 - s0) * u];
  };
  const shade = (q, s2, a) => {
    ellFill(f3.under, q, 22 * K2 * s2, 6 * K2 * s2, C.ink, 0.85 * a);
    oval(f3.under, q, 22 * K2 * s2, 6 * K2 * s2, C.silver, 0.7 * a);
  };
  const nightPool = (q, rx, a) => {
    if (a <= 0) return;
    const ry = rx * 0.3;
    ellFill(f3.under, q, rx * 1.08, ry * 1.08, C.violet, 0.25 * a);
    ellFill(f3.under, q, rx, ry, C.ink, 0.92 * a);
    for (let r = 0; r < 3; r++) {
      const k = (frame * 0.03 + r / 3) % 1 * 0.9;
      oval(f3.under, q, rx * k, ry * k, C.violet, 0.45 * a * (1 - k));
    }
    oval(f3.under, q, rx, ry, C.silver, 0.85 * a);
    for (let i = 0; i < 5; i++) {
      const tw = 0.5 + 0.5 * Math.sin(frame * 0.35 + i * 1.7);
      const g = [q[0] + (hash(i, 31) - 0.5) * rx * 1.3, q[1] + (hash(i, 32) - 0.5) * ry * 1.1];
      f3.under.col(C.silver, a * tw);
      f3.under.rect(Math.round(g[0]), Math.round(g[1]), 1, 1);
    }
    oval(f3.under, add2(q, -rx * 0.35, -ry * 0.1), 4 * K2, 1.6 * K2, C.silver, 0.8 * a, Math.PI * 0.55, Math.PI * 1.45);
  };
  const poolR = (22 + 14 * smooth3(progress(frame, b.pool[0], b.pool[1]))) * K2;
  if (frame < b.pool[0]) shade(home, 1, progress(frame, 0, b.pool[0]));
  else if (frame < b.gone + 4) nightPool(frame < b.dive ? pool : entry, poolR * (frame > b.gone ? 1 - progress(frame, b.gone, b.gone + 4) * 0.35 : 1), 1);
  if (frame >= b.entry && frame < b.gone + 2) {
    const k = progress(frame, b.entry, b.entry + 3) * (1 - progress(frame, b.gone - 2, b.gone + 2));
    const cr = (9 + 2 * Math.sin(frame * 1.3)) * K2;
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + frame * 0.05;
      const front2 = Math.sin(a) > 0;
      const base = [entry[0] + Math.cos(a) * cr, entry[1] + Math.sin(a) * cr * 0.3];
      const tall = (5 + 4 * hash(i, frame >> 1)) * K2 * k;
      const pen = front2 ? f3.above : f3.under;
      line(pen, base, add2(base, Math.cos(a) * 1.5 * K2, -tall), C.ink, 0.95, 2);
      pen.col(C.silver, 0.8 * k);
      pen.rect(Math.round(base[0] + Math.cos(a) * 1.5 * K2), Math.round(base[1] - tall), 1, 1);
    }
    oval(f3.above, entry, cr, cr * 0.3, C.silver, 0.7 * k, 0, Math.PI);
    oval(f3.under, entry, cr, cr * 0.3, C.silver, 0.5 * k, Math.PI, TAU);
  }
  for (const [g, q, n2] of [
    [b.entry, entry, 14],
    [b.gone, entry, 10],
    [b.burst, at2(b.burst)[0], 12]
  ]) {
    sparks(f3.above, q, frame - g, 14, n2, 70, g, [C.ink, C.ink, C.silver], -Math.PI / 2, 0.9, 240, q[1]);
    for (let r = 0; r < 3; r++) {
      const age = frame - g - r * 4;
      if (age >= 0 && age < 24) oval(f3.under, q, (10 + age * 1.8) * K2, (10 + age * 1.8) * 0.3 * K2, C.silver, 0.6 * (1 - age / 24));
    }
  }
  {
    const age = frame - b.gone;
    if (age >= 0 && age < 10) {
      const hgt = Math.sin(age / 10 * Math.PI) * 14 * K2;
      line(f3.above, entry, add2(entry, 0, -hgt), C.ink, 1, 3);
      ellFill(f3.above, add2(entry, 0, -hgt), 2 * K2, 2 * K2, C.ink, 1);
      f3.above.col(C.silver, 0.9);
      f3.above.rect(Math.round(entry[0]), Math.round(entry[1] - hgt - 1), 1, 1);
    }
  }
  const swim = (q, s2, d, a) => {
    const L3 = Math.hypot(d[0], d[1] * 3.3) || 1, fx = d[0] / L3, fy = d[1] * 3.3 / L3;
    const S5 = 1.6;
    const P3 = (u, v) => [q[0] + (fx * u - fy * v) * s2 * 1.35 * S5 * K2, q[1] + (fy * u + fx * v) * s2 * 0.4 * S5 * K2];
    const flap = Math.sin(frame * 0.9) * 0.35;
    const body = [...P3(16, 0), ...P3(7, 5), ...P3(-12, 4), ...P3(-34, 1), ...P3(-40, -2), ...P3(-12, -4), ...P3(7, -5)];
    const wings = [-1, 1].map((side) => [...P3(5, 4 * side), ...P3(-6, 34 * (0.8 + flap) * side), ...P3(-14, 22 * (0.8 + flap) * side), ...P3(-12, 5 * side)]);
    ellFill(f3.under, q, 30 * K2 * s2 * S5, 8 * K2 * s2 * S5, C.violet, 0.22 * a);
    f3.under.col(C.ink, 0.92 * a);
    fillPoly(f3.under, body);
    for (const w of wings) fillPoly(f3.under, w);
    oval(f3.under, q, 26 * K2 * s2 * S5, 7.5 * K2 * s2 * S5, C.silver, 0.5 * a);
    for (const side of [-1, 1]) {
      const e2 = P3(12, 2.2 * side);
      f3.under.col(C.white, a);
      f3.under.rect(Math.round(e2[0]), Math.round(e2[1]), 2, 2);
    }
  };
  if (frame >= b.race[0] && frame < b.burst) {
    const [q, s2] = at2(frame);
    const [q0] = at2(frame - 2), [q1] = at2(frame + 2);
    swim(q, s2 * (0.55 + 0.45 * progress(frame, b.race[0], b.race[0] + 4)), [q1[0] - q0[0] || 1, q1[1] - q0[1]], 1);
    for (let k = 1; k <= 4; k++) {
      const [w] = at2(frame - k * 4);
      const age = k * 4;
      oval(f3.under, w, (6 + age * 1.1) * K2, (6 + age * 1.1) * 0.3 * K2, C.silver, 0.4 * (1 - k / 5));
    }
  }
  {
    const [q] = at2(b.burst);
    const boil = progress(frame, b.burst - 6, b.burst);
    if (frame >= b.burst - 6 && frame < b.burst) {
      for (let r = 0; r < 4; r++) {
        const k = (frame * 0.25 + r / 4) % 1;
        oval(f3.under, q, (14 + 30 * k) * K2, (14 + 30 * k) * 0.3 * K2, C.silver, 0.7 * (1 - k) * boil);
      }
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU;
        const base = [q[0] + Math.cos(a) * 20 * K2, q[1] + Math.sin(a) * 6 * K2];
        line(f3.above, base, add2(base, 0, -(4 + 10 * hash(i, frame)) * K2 * boil), C.ink, 0.9, 2);
      }
    }
    const age = frame - b.burst;
    if (age >= -1 && age < 8) {
      wash(f3.above, f3, C.ink, 0.45 * (1 - Math.max(0, age) / 8));
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI / 2 + (hash(i, 41) - 0.5) * 2.4;
        const len2 = (60 + 120 * hash(i, 42)) * K2 * Math.min(1, (age + 2) / 4);
        const w = 3 + Math.round(3 * hash(i, 43));
        for (const [c2, e2] of [[C.violet, 1.6], ["#0c0a2a", 1]]) {
          const n2 = [-Math.sin(a) * w * 1.6 * e2, Math.cos(a) * w * 1.6 * e2], bend = Math.cos(a) * len2 * 0.12, m = [q[0] + Math.cos(a) * len2 * 0.55 + bend, q[1] + Math.sin(a) * len2 * 0.55];
          f3.above.col(c2, 0.95 * (1 - Math.max(0, age) / 8));
          fillPoly(f3.above, [q[0] - n2[0], q[1] - n2[1], m[0] - n2[0] * 0.6, m[1] - n2[1] * 0.6, q[0] + Math.cos(a) * len2 * e2 ** 0.2, q[1] + Math.sin(a) * len2 + 10 * K2 * Math.abs(Math.cos(a)), m[0] + n2[0] * 0.6, m[1] + n2[1] * 0.6, q[0] + n2[0], q[1] + n2[1]]);
        }
      }
    }
  }
  if (frame >= b.burst) {
    for (let i = 0; i < 14; i++) {
      const age = frame - b.burst - hash(i, 7) * 4;
      if (age < 0) continue;
      const x = 24 + hash(i, 8) * (f3.w - 48), y0 = 30 + hash(i, 9) * (f3.h * 0.7);
      const y = y0 + age * (0.15 + hash(i, 10) * 0.25) * K2;
      const a = 1 - progress(frame, 200, 260);
      const r = (1.5 + hash(i, 11) * 2.5) * K2;
      ellFill(f3.above, [x, y], r, r * 1.2, C.ink, 0.85 * a);
      line(f3.above, [x, y - r * 2], [x, y], C.ink, 0.6 * a);
      f3.above.col(C.silver, a);
      f3.above.rect(Math.round(x - r * 0.4), Math.round(y - r * 0.4), 2, 2);
    }
  }
  if (frame >= b.breath) {
    const grow = progress(frame, b.breath, b.breath + 6), clear = 1 - progress(frame, 162, 188);
    if (clear > 0) {
      const m = pt(f3, "mouth", b.breath + 2);
      const c2 = m ? [m[0] + 8 * K2, m[1]] : [f3.w * 0.85, f3.h * 0.44];
      const h = pt(f3, "handR", Math.round((b.draw[0] + b.draw[1]) / 2));
      const cc = h ?? c2;
      for (let i = 4; i >= 1; i--) ellFill(f3.above, c2, (10 + 20 * grow) * K2 * (i / 4), (8 + 16 * grow) * K2 * (i / 4), "#c8c4e0", 0.16 * clear);
      const k = progress(frame, b.draw[0], b.draw[1]);
      if (k > 0) {
        const arc = (r, ox, from, to) => {
          const pts = [];
          for (let i = 0; i <= 16; i++) {
            const a = from + (to - from) * (i / 16);
            pts.push([cc[0] + ox + Math.cos(a) * r, cc[1] + Math.sin(a) * r * 0.95]);
          }
          return pts;
        };
        const outer = arc(14 * K2, 0, -Math.PI * 0.85, Math.PI * 0.85), inner = arc(10.5 * K2, 4.5 * K2, Math.PI * 0.72, -Math.PI * 0.72);
        const all = [...outer, ...inner];
        const shown = all.slice(0, Math.max(2, Math.round(all.length * k)));
        polyline(f3.above, shown.map(([x, y]) => [x + 1, y + 1]), "#14102a", 0.6 * clear, 2);
        polyline(f3.above, shown, C.white, 0.9 * clear, 2);
      }
    }
  }
  const under = pt(f3, "floor") ?? home;
  if (frame >= b.home) shade(under, frame < b.slap ? 1 : 1 - progress(frame, b.slap, b.slap + 8) * 0.6, frame < b.slap ? 1 : 1 - progress(frame, b.slap, b.slap + 10));
  const slapAt = pt(f3, "crescentGround", b.slap) ?? under;
  sparks(f3.above, slapAt, frame - b.slap, 14, 12, 56, 71, [C.ink, C.ink, C.silver], -Math.PI / 2, 1.3, 220, slapAt[1] + 2);
  for (let r = 0; r < 2; r++) {
    const age = frame - b.slap - r * 4;
    if (age >= 0 && age < 18) oval(f3.under, under, (10 + age * 2) * K2, (10 + age * 2) * 0.27 * K2, C.silver, 0.6 * (1 - age / 18));
  }
}
function trickCF2Fx(f3, frame) {
  const b = beats["trick_c-f2"];
  const P3 = gesture(f3.anim, f3.t);
  const sides = ["handL", "handR", "handL", "handR", "handR"];
  b.catches.forEach((c2, i) => {
    const start = c2 - 22;
    const target = pt(f3, sides[i], c2);
    if (!target) return;
    const from = [SUN.x + Math.cos(-0.6 - i * 0.9) * (SUN.r + 2 * K2), SUN.y + Math.sin(-0.6 - i * 0.9) * (SUN.r + 2 * K2)];
    if (frame >= start - 3 && frame < start + 5) glow(f3.backdrop, from, 9, 9, C.white, 0.6 * (1 - Math.abs(frame - start) / 5), 4);
    if (frame >= start && frame <= c2) {
      const u = progress(frame, start, c2);
      const e2 = u * u;
      const q = [from[0] + (target[0] - from[0]) * e2 - Math.sin(u * Math.PI) * 26 * K2 * (i % 2 ? -1 : 1), from[1] + (target[1] - from[1]) * e2 - Math.sin(u * Math.PI) * 18 * K2];
      for (let k = 1; k <= 6; k++) {
        const v = Math.max(0, u - k * 0.04), ev = v * v;
        const t = [from[0] + (target[0] - from[0]) * ev - Math.sin(v * Math.PI) * 26 * K2 * (i % 2 ? -1 : 1), from[1] + (target[1] - from[1]) * ev - Math.sin(v * Math.PI) * 18 * K2];
        f3.above.col(k < 3 ? C.white : C.corona, 0.8 * (1 - k / 7));
        f3.above.rect(Math.round(t[0]), Math.round(t[1]), 3, 3);
      }
      glow(f3.above, q, 7, 7, C.corona, 0.5, 3);
      starSpark(f3.above, q, 4, 1);
    }
    if (frame >= c2 && frame < c2 + 6) {
      const k = progress(frame, c2, c2 + 6);
      glow(f3.above, target, 12 * (1 - k * 0.5), 12 * (1 - k * 0.5), C.white, 0.8 * (1 - k), 4);
      airRing(f3.above, target, 3 + k * 12, 0.7 * (1 - k), C.white, C.corona);
      starSpark(f3.above, target, 6 * (1 - k), 1 - k);
    }
    sparks(f3.above, target, frame - c2, 8, 6, 34, 80 + i, [C.white, C.silver, C.corona], -Math.PI / 2, 2.5, 120);
  });
  const orb = P3.orb ?? 0;
  const hl = pt(f3, "handL"), hr = pt(f3, "handR"), chest = pt(f3, "pearl");
  if (orb > 0.01 && hl && hr && chest && frame < b.throw + 1) {
    const held = smooth3(progress(frame, b.land - 4, b.land));
    const c2 = mid2(add2(chest, 4 * K2, -2 * K2), mid2(hl, hr), held);
    const r = 2 + 4 * orb;
    glow(f3.above, c2, r * 2.5, r * 2.5, C.corona, 0.5, 4);
    ellFill(f3.above, c2, r * K2, r * K2, C.silver, 1);
    ellFill(f3.above, c2, r * 0.5 * K2, r * 0.5 * K2, C.white, 1);
    for (let i = 0; i < 4; i++) starSpark(f3.above, add2(c2, Math.cos(frame * 0.3 + i * 1.57) * r * 1.4 * K2, Math.sin(frame * 0.3 + i * 1.57) * r * 1.4 * K2), 1.6, 0.9);
  }
  const up = pt(f3, "handL", b.throw);
  const up2 = pt(f3, "handR", b.throw);
  if (up && up2 && frame > b.throw && frame < b.flash) {
    const c0 = mid2(up, up2);
    const u = progress(frame, b.throw, b.flash - 1);
    const c2 = [c0[0], c0[1] - (c0[1] + 20 * K2) * u];
    glow(f3.above, c2, 10, 10, C.corona, 0.5, 4);
    ellFill(f3.above, c2, 5 * K2, 5 * K2, C.white, 1);
  }
  if (frame >= b.flash && frame < b.flash + 8) wash(f3.above, f3, C.silver, 0.3 * (1 - progress(frame, b.flash, b.flash + 8)));
  const floor = pt(f3, "floor", 0) ?? f3.feet;
  for (let i = 0; i < 24; i++) {
    const start = b.fall[0] + hash(i, 21) * 34;
    const fallLen = 10 + hash(i, 22) * 6;
    const landX = 24 + hash(i, 23) * (f3.w - 48), landY = floor[1] + (-18 + hash(i, 24) * 40) * K2;
    const age = frame - start;
    if (age < 0) continue;
    const out = frame - (b.fade[0] + i * 3.5);
    if (out > 12) continue;
    const big = i % 3 === 0 ? 1.6 : 1;
    if (age < fallLen) {
      const u = age / fallLen;
      const q = [landX - 40 * K2 * (1 - u), landY - (landY + 10 * K2) * (1 - u)];
      line(f3.above, q, add2(q, -22 * K2, -26 * K2), C.violet, 0.45, 3);
      line(f3.above, q, add2(q, -16 * K2, -19 * K2), C.corona, 0.8, 2);
      line(f3.above, q, add2(q, -7 * K2, -8 * K2), C.white, 1, 1);
      glow(f3.above, q, 5 * big, 5 * big, C.corona, 0.5, 3);
      starSpark(f3.above, q, 3.2 * big, 1);
    } else {
      const a = out > 0 ? 1 - out / 12 : 1;
      if (age < fallLen + 5) {
        const k = (age - fallLen) / 5;
        glow(f3.above, [landX, landY], 8 * big, 4 * big, C.white, 0.7 * (1 - k), 3);
        oval(f3.under, [landX, landY], (3 + k * 9) * big * K2, (1 + k * 2.5) * big * K2, C.silver, 0.7 * (1 - k));
      }
      if (age < fallLen + 6) sparks(f3.above, [landX, landY], age - fallLen, 6, 6, 30, i, [C.white, C.silver, C.corona], -Math.PI / 2, 1.3, 140, landY);
      const h = 7 * big * K2, w = 2.4 * big * K2;
      ellFill(f3.under, [landX, landY], w * 2.4, w * 0.8, C.corona, 0.3 * a);
      f3.under.col(C.violet, a);
      fillPoly(f3.under, [landX - w, landY, landX - w * 0.4, landY - h * 0.7, landX, landY - h, landX + w, landY]);
      f3.under.col(C.silver, a);
      fillPoly(f3.under, [landX - w * 0.2, landY, landX, landY - h, landX + w, landY]);
      const g = (frame + i * 4) % 14 / 14;
      if (g < 0.5) {
        f3.under.col(C.white, a);
        f3.under.rect(Math.round(landX), Math.round(landY - h * g * 2), 2, 1);
      }
      if (out > 0 && out < 10) sparks(f3.above, [landX, landY - h * 0.5], out, 10, 4, 20, i + 90, [C.silver, C.corona], -Math.PI / 2, 1.5, 40);
    }
  }
  const cres = pt(f3, "crescent", b.bat);
  if (cres) {
    if (frame >= 160 && frame < b.bat) {
      const u = progress(frame, 160, b.bat);
      const q = [cres[0] + 30 * K2 * (1 - u), cres[1] - 70 * K2 * (1 - u)];
      starSpark(f3.above, q, 4, 1);
      glow(f3.above, q, 8, 8, C.corona, 0.5, 3);
    }
    if (frame >= b.bat && frame < b.smash) {
      const u = progress(frame, b.bat, b.smash);
      const g = [f3.w * 0.55, f3.h * 0.42];
      const q = [cres[0] + (g[0] - cres[0]) * u, cres[1] + (g[1] - cres[1]) * u];
      starSpark(f3.above, q, 4 + 14 * u * u, 1);
      glow(f3.above, q, 10 + 20 * u, 10 + 20 * u, C.corona, 0.5, 4);
      if (frame < b.bat + 3) sparks(f3.above, cres, frame - b.bat, 3, 6, 40, 9, [C.white, C.silver], -0.6, 1.2);
    }
    if (frame >= b.smash) {
      const g = [f3.w * 0.55, f3.h * 0.42];
      const k = progress(frame, b.smash, b.smash + 50);
      const a = 1 - k;
      if (frame < b.smash + 4) wash(f3.above, f3, C.white, 0.35);
      for (let i = 0; i < 9; i++) {
        const ang = i / 9 * TAU + hash(i, 31);
        const L3 = (20 + hash(i, 32) * 34) * K2;
        const pts = [g];
        for (let s2 = 1; s2 <= 3; s2++) pts.push([g[0] + Math.cos(ang + (hash(i, s2) - 0.5) * 0.3) * L3 * (s2 / 3), g[1] + Math.sin(ang + (hash(i, s2 + 4) - 0.5) * 0.3) * L3 * (s2 / 3)]);
        polyline(f3.above, pts, C.silver, 0.8 * a);
      }
      starSpark(f3.above, g, 6 * (1 - k * 0.6), a);
      sparks(f3.above, g, frame - b.smash, 16, 14, 60, 41, [C.white, C.silver, C.corona], Math.PI / 2, 2, 160);
    }
  }
}
function flyer(p, at2, s2, f3, dir2 = 1, squash = 1, plan = false) {
  const P3 = (v) => fillPoly(p, v.map((x, i) => i % 2 ? at2[1] + x * s2 * squash : at2[0] + x * s2 * dir2));
  P3([14, -3.5, 10.5, -5.2, 8.5, -4.4, 5, -1.6, 0, -1.9, -6, -0.9, -13, 0.6, -13, 1.2, -6, 1, 0, 1.7, 5, 1.4, 9, -2, 13.6, -2.6]);
  P3([9.4, -4.8, 5.4, -7.6, 8, -4]);
  P3([10, -5, 7.2, -8.6, 9, -4.6]);
  P3([-12.4, 0.2, -16, -2.6, -14.8, 0.8, -16.4, 3.8, -12.4, 1.6]);
  const wing3 = (k, ox, m) => {
    const y = (v) => v * k;
    P3([4.5 * m + ox, -0.8, 6 * m + ox, y(-7 * m) - 1, -1 * m + ox, y(-17 * m), -2.4 * m + ox, y(-11 * m), -8.5 * m + ox, y(-14 * m), -6.4 * m + ox, y(-8 * m), -12.5 * m + ox, y(-8 * m), -7 * m + ox, y(-3.4 * m), -4 * m + ox, 0.6]);
  };
  wing3(f3, 0, 1);
  wing3(plan ? -f3 : f3 * 0.94, plan ? 0 : 3.4, plan ? 1 : 0.86);
}
function wingShadow(p, at2, s2, a, flap, dir2 = -1) {
  if (a <= 0.01 || s2 <= 0.01) return;
  const was = p.mask, soft = p.soft;
  p.mask = p.floor;
  p.soft = true;
  p.col("#4a2f78", Math.min(0.62, a));
  flyer(p, at2, s2 * K2 * 3, 0.85 + 0.12 * Math.sign(flap) * Math.min(1, Math.abs(flap) / 4), dir2, 0.34, true);
  p.mask = was;
  p.soft = soft;
}
function shadeOn(p, at2, rx, ry, a) {
  const was = p.mask, soft = p.soft;
  p.mask = p.floor;
  p.soft = true;
  ellFill(p, at2, rx, ry, "#4a2f78", a);
  p.mask = was;
  p.soft = soft;
}
function showFx(f3, frame) {
  const b = beats.show;
  const fl = pt(f3, "floor", 0) ?? f3.feet;
  if (frame >= b.cross[0] && frame < b.cross[1] + 4) {
    const u = progress(frame, b.cross[0], b.cross[1]);
    const q = [SUN.x + (-40 + 80 * u) * K2, SUN.y - (4 + 10 * Math.sin(u * Math.PI)) * K2];
    if (frame < b.cross[1]) {
      f3.backdrop.col("#3a1030", 1);
      flyer(f3.backdrop, q, 2.1 * K2 * 0.8, Math.cos(frame * 0.8) > -0.2 ? 0.75 + 0.3 * Math.cos(frame * 0.8) : -0.6);
    }
    const k = Math.sin(u * Math.PI);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU + 0.15;
      line(f3.backdrop, [SUN.x + Math.cos(a) * (SUN.r + 2 * K2), SUN.y + Math.sin(a) * (SUN.r + 2 * K2)], [SUN.x + Math.cos(a) * (SUN.r + (10 + 8 * k) * K2), SUN.y + Math.sin(a) * (SUN.r + (10 + 8 * k) * K2)], C.hot, 0.55 * k);
    }
  }
  const scaleAt = add2(fl, 6 * K2, 3 * K2);
  if (frame >= b.scale[0] && frame < b.land) {
    const u = progress(frame, b.scale[0], b.scale[1]);
    const q = frame < b.scale[1] ? [scaleAt[0] + Math.sin(u * 9) * 14 * K2 * (1 - u), -6 * K2 + (scaleAt[1] + 6 * K2) * u] : scaleAt;
    const spin = frame < b.scale[1] ? Math.abs(Math.cos(frame * 0.7)) : 0.25;
    ellFill(f3.above, q, 2.6 * K2, (0.6 + 1.8 * spin) * K2, "#bc701c", 1);
    ellFill(f3.above, add2(q, -0.6 * K2, -0.4 * K2), 1.4 * K2, (0.4 + spin) * K2, "#e8a634", 1);
    if (spin > 0.85 || frame >= b.scale[1]) glow(f3.above, q, 5, 5, C.gold, frame >= b.scale[1] ? 0.3 + 0.2 * Math.sin(frame * 0.6) : 0.6, 3);
    if (frame >= b.scale[1]) {
      sparks(f3.above, scaleAt, frame - b.scale[1], 6, 5, 20, 61, [C.hot, C.gold], -Math.PI / 2, 1.2, 160, scaleAt[1] + 1);
      glow(f3.under, scaleAt, 10 + 12 * progress(frame, b.descend[0], b.land), 4 + 4 * progress(frame, b.descend[0], b.land), C.gold, 0.35 * progress(frame, b.scale[1], b.land), 3);
    }
  }
  for (let g = b.beat[0]; g < b.descend[1]; g += 6) {
    const age = frame - g;
    if (age < 0 || age > 12) continue;
    const top = [fl[0], g < b.descend[0] ? -10 * K2 : fl[1] + (-120 + (g - b.descend[0]) * 7) * K2];
    oval(f3.above, add2(top, 0, age * 5 * K2), (16 + age * 4) * K2, (3 + age) * K2, C.dustL, 0.35 * (1 - age / 12));
    dust(f3.under, fl, age, 12, 6, 16 + (g - b.beat[0]), 100 + g);
  }
  if (frame >= b.beat[0] && frame < b.land) {
    const k = progress(frame, b.beat[0], b.land);
    shadeOn(f3.under, fl, (10 + 22 * k) * K2, (3 + 6 * k) * K2, 0.2 + 0.25 * k);
  }
  if (frame < b.descend[0]) {
    const sweep = frame < b.shadow[1] ? progress(frame, b.shadow[0], b.shadow[1]) : 0;
    const back = progress(frame, b.back[0], b.back[1]);
    const x = frame < b.shadow[1] ? f3.w + 70 * K2 - (f3.w + 140 * K2) * sweep : -70 * K2 + (fl[0] + 70 * K2) * smooth3(back);
    const s2 = frame < b.shadow[1] ? 1.7 : 1.7 - 1.1 * back;
    wingShadow(f3.under, [x, fl[1] - 4 * K2], s2, frame < b.shadow[1] || back < 1 ? 0.55 : 0, Math.sin(frame * 0.5) * 3 * s2, frame < b.shadow[1] ? -1 : 1);
    for (let i = 0; i < 18; i++) {
      const age = (frame * (1.5 + hash(i, 3)) + hash(i, 4) * 300) % 300 * K2;
      const q = [f3.w - age, fl[1] + (-50 + hash(i, 5) * 60 + Math.sin(age * 0.1 + i) * 4) * K2];
      f3.above.col(i % 3 ? C.dustL : "#e8b4b8", 0.7);
      f3.above.rect(Math.round(q[0]), Math.round(q[1]), i % 3 ? 2 : 3, i % 3 ? 1 : 2);
    }
  }
  if (frame >= b.land) {
    const out = 1 - progress(frame, 132, 148);
    cracks(f3.under, fl, 7, 30, Math.max(0, 1 - (frame - b.land) / 60), 17, progress(frame, b.land, b.land + 5), out);
    shock(f3.under, fl, 6 + (frame - b.land) * 3.2, 0.8 * (1 - progress(frame, b.land, b.land + 10)));
    dust(f3.under, fl, frame - b.land, 18, 8, 28, 18);
  }
  const pearl2 = pt(f3, "pearl");
  if (pearl2 && frame >= b.flare - 6 && frame < b.flare + 14) {
    const k = 1 - Math.abs(frame - b.flare) / 14;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      line(f3.backdrop, pearl2, [pearl2[0] + Math.cos(a) * 160 * K2, pearl2[1] + Math.sin(a) * 120 * K2], C.hot, 0.45 * k);
    }
    glow(f3.above, pearl2, 18, 16, C.hot, 0.5 * k, 4);
  }
  const m = pt(f3, "mouth"), nose = pt(f3, "nose"), head2 = pt(f3, "head");
  if (m && nose && head2 && frame >= b.roar[0] + 4 && frame < b.ring) {
    const a = 1 - progress(frame, b.ring - 3, b.ring);
    const dl = Math.hypot(nose[0] - head2[0], nose[1] - head2[1]) || 1;
    const dir2 = [(nose[0] - head2[0]) / dl, (nose[1] - head2[1]) / dl];
    const from = [(nose[0] + m[0]) / 2 + dir2[0] * 2 * K2, (nose[1] + m[1]) / 2 + dir2[1] * 2 * K2];
    const full = (from[1] + 10 * K2) / Math.max(0.35, -dir2[1]);
    const len2 = full * progress(frame, b.roar[0] + 4, b.roar[0] + 8);
    flameJet(f3.above, from, dir2, len2, 7 * K2, 19 * K2, a, frame);
    glow(f3.above, from, 14, 14, C.hot, 0.6 * a, 4);
    glow(f3.under, fl, 40, 10, C.gold, 0.35 * a, 4);
    const end = [from[0] + dir2[0] * len2, from[1] + dir2[1] * len2];
    sparks(f3.above, [end[0], Math.max(6, end[1])], (frame - b.roar[0]) % 10, 10, 6, 40, Math.floor(frame / 10), [C.hot, C.gold, C.orange], Math.atan2(-dir2[1], dir2[0]), 2.4, 60);
  }
  const m0 = pt(f3, "mouth", b.ring);
  if (m0) smokeRing(f3.above, m0, frame - b.ring, 24);
}
function comet(f3, frame) {
  const k = progress(frame, 88, 106);
  if (k <= 0) return;
  const now = pt(f3, "body");
  if (!now) return;
  const N3 = 16;
  for (const [col, wide, from] of [[C.red, 1.35, 1], [C.orange, 1, 0.85], [C.gold, 0.62, 0.62], [C.hot, 0.3, 0.4]])
    for (const [s2, name] of ["wingTipL", "wingTipR", "wingWristL", "wingWristR", "tailTip", "body"].entries()) {
      const L3 = [], R2 = [], len2 = N3 * k * from, fat = (name === "body" ? 15 : name === "tailTip" ? 7 : 5) * K2 * k * wide;
      let old = pt(f3, name);
      if (!old) continue;
      for (let i = 0; i <= 12; i++) {
        const u = i / 12, q = pt(f3, name, frame - u * len2) ?? old, q1 = pt(f3, name, frame - u * len2 - 0.7) ?? q;
        const dx = q1[0] - q[0], dy = q1[1] - q[1], d = Math.hypot(dx, dy) || 1, lick = 1 + 0.45 * Math.sin(i * 2.3 + s2 * 2 - frame * 1.4), w = fat * Math.sin(Math.min(1, u * 5 + 0.25) * 1.57) * (1 - u) * lick, sway = Math.sin(i * 1.1 - frame * 0.9 + s2) * 4 * K2 * u * k;
        L3.push([q[0] - dy / d * (w + sway), q[1] + dx / d * (w + sway)]);
        R2.push([q[0] + dy / d * (w - sway), q[1] - dx / d * (w - sway)]);
        old = q;
      }
      f3.under.col(col, 1);
      for (let i = 0; i < 12; i++) f3.under.poly([...L3[i], ...L3[i + 1], ...R2[i + 1], ...R2[i]]);
    }
  for (let i = 0; i < 40; i++) {
    const age = (frame + hash(i, 2) * 20) % 14, q = pt(f3, i % 2 ? "wingTipL" : "wingTipR", frame - age), c2 = pt(f3, "body", frame - age);
    if (!q || !c2 || frame - age < 96) continue;
    const u = hash(i, 7), x = c2[0] + (q[0] - c2[0]) * u + (hash(i, 9) - 0.5) * age * 3, y = c2[1] + (q[1] - c2[1]) * u + age * age * 0.12;
    f3.under.col(age < 5 ? C.hot : age < 9 ? C.gold : C.orange, 1);
    f3.under.rect(x, y, 3 - age * 0.12, 3 - age * 0.12);
  }
  const m = pt(f3, "mouth");
  if (m && frame > 118) for (let i = 0; i < 4; i++) flame(f3.above, add2(m, 0, (i - 1.5) * 2 * K2), -Math.PI / 2 + (i - 1.5) * 0.5, 20 * progress(frame, 118, 128), 1, frame + i);
}
function drakeEffects(f3) {
  const frame = frameOf(f3);
  if (f3.anim.startsWith("road")) {
    const night2 = f3.anim.endsWith("-f2");
    aura(f3, frame, night2 ? 1 : 0, night2 ? 0.5 : 0);
    if (f3.anim === "road-fire") comet(f3, frame);
    if (!night2) for (const n2 of ["footL", "foreL", "footR", "foreR"]) for (let k = 0; k < 7; k++) {
      const at2 = frame - k, a = pt(f3, n2, at2), b = pt(f3, n2, at2 - 1), g = pt(f3, n2 + "Ground", at2), g12 = pt(f3, n2 + "Ground", at2 - 1);
      if (at2 > 2 && a && b && g && g12 && Math.hypot(g[0] - g12[0], g[1] - g12[1]) > 0.4 && Math.abs(a[1] - g[1]) < 9 * K2 && b[1] - g12[1] < a[1] - g[1] - 0.6) dust(f3.under, g, k, 7, 2, 5, Math.round(at2) * 3 + n2.length);
    }
    return;
  }
  const P3 = gesture(f3.anim, f3.t);
  const hidden = (P3.hidden ?? 0) > 0.5;
  const form = P3.form ?? 0;
  if (!hidden) aura(f3, frame, form, P3.charge ?? 0);
  switch (f3.anim) {
    case "walk":
      return walkFx(f3, frame);
    case "look":
      return lookFx(f3, frame);
    case "fidget_a":
      return fidgetAFx(f3, frame);
    case "fidget_b":
      return fidgetBFx(f3, frame);
    case "happy":
      return happyFx(f3, frame);
    case "sleep":
      return sleepFx(f3, frame);
    case "wake_startled":
      return wakeFx(f3, frame);
    case "hatch":
      return hatchFx(f3, frame);
    case "peek":
      return peekFx(f3, frame);
    case "trick":
      return trickFx(f3, frame);
    case "trick_b":
      return trickBFx(f3, frame);
    case "trick_c":
      return trickCFx(f3, frame);
    case "phase":
      return phaseFx(f3, frame);
    case "happy-f2":
      return happyF2Fx(f3, frame);
    case "trick-f2":
      return trickF2Fx(f3, frame);
    case "trick_b-f2":
      return trickBF2Fx(f3, frame);
    case "trick_c-f2":
      return trickCF2Fx(f3, frame);
    case "show":
      return showFx(f3, frame);
  }
}

// works/zenit/engine/roam.ts
var TAU4 = Math.PI * 2;
var cl2 = (x, a, b) => x < a ? a : x > b ? b : x;
var sm2 = (x) => {
  x = cl2(x, 0, 1);
  return x * x * (3 - 2 * x);
};
var near = (a) => a - Math.round(a / TAU4) * TAU4;
function walk(a, pts, h1, o) {
  const T = { n: 0, x: [a.x], y: [a.y], z: [0], h: [a.h], g: [0], pitch: [0], bank: [0], air: false };
  let { x, y, h } = a, v = 0, w = 0, g = 0, k = 0;
  const push = () => {
    T.x.push(x);
    T.y.push(y);
    T.z.push(0);
    T.h.push(h);
    T.g.push(g);
    T.pitch.push(0);
    T.bank.push(0);
  };
  for (let n2 = 0; n2 < 1500; n2++) {
    const last = k >= pts.length, q = pts[Math.min(k, pts.length - 1)], dx = q[0] - x, dy = q[1] - y, d = Math.hypot(dx, dy), want = last ? h1 : Math.atan2(dy, dx), e2 = near(want - h);
    if (!last && d < (k === pts.length - 1 ? 2.5 : 13)) {
      k++;
      continue;
    }
    if (last && Math.abs(e2) < 0.012 && v < 0.5) break;
    const wt = cl2(e2 * 2.6, -o.turn, o.turn);
    w += cl2(wt - w, -0.22, 0.22);
    const slow = k === pts.length - 1 ? cl2(d / 20, 0.2, 1) : 1, vt = last ? 0 : o.speed * slow * cl2(1.25 - Math.abs(e2) * 1.05, 0.06, 1);
    v += cl2(vt - v, -3.4, 1.8);
    h += w / 24;
    x += Math.cos(h) * v / 24;
    y += Math.sin(h) * v / 24;
    g += v / 24 / o.stride + Math.abs(w) / 24 * o.arm / o.stride;
    push();
  }
  const N3 = T.x.length - 1, ex = pts[pts.length - 1][0] - T.x[N3], ey = pts[pts.length - 1][1] - T.y[N3], eh = near(h1 - T.h[N3]);
  for (let i = 0; i <= N3; i++) {
    const u = sm2(i / N3);
    T.x[i] += ex * u;
    T.y[i] += ey * u;
    T.h[i] += eh * u;
  }
  T.n = N3;
  return T;
}
var look2 = (T, g) => {
  const N3 = T.n;
  if (g <= 0) return [T.x[0], T.y[0], T.h[0]];
  if (g >= T.g[N3]) return [T.x[N3], T.y[N3], T.h[N3]];
  let a = 0, b = N3;
  while (b - a > 1) {
    const m = a + b >> 1;
    if (T.g[m] <= g) a = m;
    else b = m;
  }
  const u = (g - T.g[a]) / (T.g[b] - T.g[a] || 1), f3 = (q) => q[a] + (q[b] - q[a]) * u;
  return [f3(T.x), f3(T.y), f3(T.h)];
};
function print(T, i, rest, off) {
  const gN = T.g[T.n], cN = Math.floor(gN + off), uN = gN + off - cN, late = uN > 0.7, last = late ? cN + 1 : cN;
  const at2 = (c3) => {
    const [x, y, h] = look2(T, c3 <= 0 ? 0 : c3 >= last ? gN : c3 + 0.25 - off), c0 = Math.cos(h), s0 = Math.sin(h);
    return [x + c0 * rest[0] - s0 * rest[1], y + s0 * rest[0] + c0 * rest[1], h];
  };
  const k = Math.min(T.n, Math.max(0, i)), a = Math.floor(k), g = T.g[a] + (T.g[Math.min(T.n, a + 1)] - T.g[a]) * (k - a), ph = g + off, c2 = Math.floor(ph), u = ph - c2, A = at2(c2), from = c2 === 0 ? Math.min(0.5, off + 0.25) : 0.5, to = late && c2 === cN ? uN : 1;
  if (u < from || !late && c2 >= cN) return [A[0], A[1], 0, A[2]];
  const B = at2(c2 + 1), q = Math.min(1, (u - from) / (to - from)), e2 = sm2((q - 0.1) / 0.8), d = Math.hypot(B[0] - A[0], B[1] - A[1]), turn = near(B[2] - A[2]);
  return [A[0] + (B[0] - A[0]) * e2, A[1] + (B[1] - A[1]) * e2, Math.sin(Math.PI * q) ** 0.8 * Math.min(1, d / 6 + Math.abs(turn)), A[2] + turn * e2];
}
function flight(p, h02, h1, soft = 0.55, open = [false, false]) {
  const N3 = Math.round(p[p.length - 1][0] * 24), T = { n: N3, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true }, m = p.map((_, i) => [1, 2, 3].map((c2) => i === 0 ? open[0] ? (p[1][c2] - p[0][c2]) / (p[1][0] - p[0][0]) : 0 : i === p.length - 1 ? open[1] ? (p[i][c2] - p[i - 1][c2]) / (p[i][0] - p[i - 1][0]) : 0 : ((p[i + 1][c2] - p[i][c2]) / (p[i + 1][0] - p[i][0]) + (p[i][c2] - p[i - 1][c2]) / (p[i][0] - p[i - 1][0])) / 2));
  for (let n2 = 0; n2 <= N3; n2++) {
    const t = Math.min(n2 / 24, p[p.length - 1][0]);
    let i = 0;
    while (i < p.length - 2 && t > p[i + 1][0]) i++;
    const D2 = p[i + 1][0] - p[i][0], u = (t - p[i][0]) / D2, a = u * u * (2 * u - 3) + 1, b = u * (1 - u) ** 2 * D2, d = u * u * (u - 1) * D2, q = [1, 2, 3].map((c2, j) => a * p[i][c2] + (1 - a) * p[i + 1][c2] + b * m[i][j] + d * m[i + 1][j]);
    T.x.push(q[0]);
    T.y.push(q[1]);
    T.z.push(q[2]);
    T.g.push(0);
  }
  const raw = [], vz = [];
  let was = h02;
  for (let n2 = 0; n2 <= N3; n2++) {
    const a = Math.max(0, n2 - 1), b = Math.min(N3, n2 + 1), vx = T.x[b] - T.x[a], vy = T.y[b] - T.y[a], v = Math.hypot(vx, vy);
    if (v > 0.6) was += near(Math.atan2(vy, vx) - was);
    raw.push(was);
    vz.push(Math.atan2(T.z[b] - T.z[a], Math.max(v, 2)));
  }
  const avg = (q, n2, r) => {
    let s2 = 0;
    for (let k = -r; k <= r; k++) s2 += q[cl2(n2 + k, 0, N3)];
    return s2 / (2 * r + 1);
  }, end = h1 + Math.round((raw[N3] - h1) / TAU4) * TAU4;
  for (let n2 = 0; n2 <= N3; n2++) {
    const a = open[0] ? 1 : sm2(n2 / 24 / soft), b = open[1] ? 1 : sm2((N3 - n2) / 24 / soft);
    let h = h02 + (avg(raw, n2, 5) - h02) * a;
    h = end + (h - end) * b;
    T.h.push(h);
    T.pitch.push(avg(vz, n2, 4) * a * b);
  }
  for (let n2 = 0; n2 <= N3; n2++) {
    let s2 = 0;
    for (let k = -4; k <= 4; k++) s2 += T.h[cl2(n2 + k + 1, 0, N3)] - T.h[cl2(n2 + k, 0, N3)];
    T.bank.push(cl2(s2 / 9 * 24 * 0.42, -0.8, 0.8) * sm2(Math.min(n2, N3 - n2) / 12));
  }
  return T;
}

// works/zenit/src/ways.ts
var BODY = 3.6 / 1.875;
var STRIDE2 = 11.5 * BODY;
var sm3 = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
var memo2 = /* @__PURE__ */ new Map();
var keep = (k, f3) => {
  let v = memo2.get(k);
  if (!v) memo2.set(k, v = f3());
  return v;
};
function go(a, pts, o = {}) {
  const road = keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: STRIDE2, speed: o.speed ?? 34, turn: 1.45, arm: 26 }));
  return { clip: "road", n: road.n, road, look: o.look, at: pts[pts.length - 1] };
}
function wing2(pts, night2 = false) {
  const road = keep(JSON.stringify([pts, night2]), () => flight(pts, YAW, YAW, night2 ? 0.8 : 0.5)), e2 = pts[pts.length - 1];
  return { clip: night2 ? "road-f2" : "road", n: road.n, road, at: [e2[1], e2[2]] };
}
var stand = (at2, n2, face, look3) => ({ clip: "road", n: n2, at: at2, look: look3, road: keep(JSON.stringify(["s", at2, n2, face]), () => {
  const f3 = (v) => Array.from({ length: n2 + 1 }, () => v);
  return { n: n2, x: f3(at2[0]), y: f3(at2[1]), z: f3(0), h: f3(YAW + face), g: f3(0), pitch: f3(0), bank: f3(0), air: false };
}) });
var FEET = [["footL", [-2.8, -4.3], 0, footL], ["foreL", [11.6, -4.6], 0.25, foreL], ["footR", [-2.8, 4.3], 0.5, footR], ["foreR", [11.6, 4.6], 0.75, foreR]];
var FLYTURN = 0.42;
function roadPose(s2, i) {
  const T = s2.road, q = Math.max(0, Math.min(T.n, i)), k = Math.floor(q), u = q - k, f3 = (a) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u, h = f3(T.h), t = q / 24, extra = s2.look?.(q, T.n) ?? {}, dh = (T.h[Math.min(T.n, k + 5)] - T.h[Math.max(0, k - 1)]) * 4;
  if (T.air) {
    const night2 = s2.clip.endsWith("-f2"), z = f3(T.z), up = night2 ? sm3(Math.min(q, T.n - q) / 14) : sm3(z / 16), pitch = f3(T.pitch), climb = Math.max(0, Math.min(1, 0.45 + pitch * 1.6)), low = 1 - sm3(z / 26), beat = Math.max(-1.2 + low * 1.25, Math.sin(t * TAU2 * (night2 ? 2 : 2.6)) * (0.35 + 0.6 * climb) * 0.95 + 0.25);
    const o2 = night2 ? { ...F2, wingBeat: beat * up * 0.6 + low * up * 0.25 } : { wingOpen: up * 1.05, wingBeat: beat * up, jump: 6 * up, tuck: 0.75 * up, point: up, tailCurl: 0.3 * up, fistL: 0.7 * up, fistR: 0.7 * up, crouch: 3.4 * (1 - up) * sm3(Math.min(q, T.n - q) / 5) };
    if (s2.clip === "road-fire") {
      const k0 = sm3((q - 96) / 14);
      o2.wingBeat = (o2.wingBeat ?? 0) * (1 - k0) + (0.2 + 0.1 * Math.sin(q * 0.5)) * k0;
    }
    o2.yaw = h - YAW + (night2 ? 0 : FLYTURN * up);
    o2.bodyPitch = (s2.clip === "road-fire" ? (0.16 - pitch * 0.85) * (1 - sm3((q - 96) / 14)) - 0.5 * sm3((q - 96) / 14) : 0.16 - pitch * 0.85) * up;
    o2.roll = f3(T.bank) * up * (1 - low * 0.75);
    o2.gaze = Math.max(-0.5, Math.min(0.5, dh * 0.3)) * up;
    o2.nod = pitch * 0.25 * up;
    o2.tailSway = -Math.max(-0.8, Math.min(0.8, dh * 0.5));
    return { ...o2, ...extra };
  }
  const w = sm3(Math.min(q, T.n - q) / 7), moving = T.g[T.n] > 0 ? w : 0, o = { yaw: h - YAW, gait: moving, gaitT: f3(T.g), crouch: 0.7 * moving, nod: 0.05 * Math.sin(f3(T.g) * TAU2 * 2) * moving, gaze: Math.max(-0.75, Math.min(0.75, dh * 0.55)), tailSway: -Math.max(-0.7, Math.min(0.7, dh * 0.45)) };
  if (T.g[T.n] > 0) for (const [name, rest, off, put] of FEET) {
    const p = print(T, q, [rest[0] * BODY, rest[1] * BODY], off), dx = (p[0] - f3(T.x)) / BODY, dy = (p[1] - f3(T.y)) / BODY, c2 = Math.cos(h), n2 = Math.sin(h);
    Object.assign(o, put(dx * c2 + dy * n2, -dx * n2 + dy * c2, (rest[0] < 0 ? 4.8 : 1.1) + p[2] * 2.8), { ["aim_" + name]: p[3] - h });
  }
  return { ...o, ...extra };
}
var H2 = [HOME[0], HOME[1]];
var rise = (i, n2, a = 8) => sm3(Math.min(i, n2 - i) / a);
var abyss = (i, n2) => {
  const k = rise(i, n2, 14), w = sm3((i - 26) / 12) * sm3((n2 - 14 - i) / 12);
  return { nod: 0.7 * k * (1 - w) - 0.35 * w, neckReach: 3 * k * (1 - w), neckUp: 2.4 * w, crouch: 2 * k * (1 - w), wingOpen: 0.28 * k + 0.75 * w, wingBeat: (0.55 + 0.16 * Math.sin(i * 0.5)) * w, gaze: 0.55 * Math.sin(i * 0.085) * k, roar: 0.9 * w * sm3(Math.sin((i - 26) * 0.07) * 1.6), tailSway: 0.75 * Math.sin(i * 0.15) * k, tailLift: 0.6 * k };
};
var glass2 = (i, n2) => {
  const k = rise(i, n2, 10);
  return { nod: (0.16 + 0.12 * Math.sin(i * 0.11)) * k, neckReach: 3.4 * k, gaze: 0.35 * Math.sin(i * 0.07) * k, tilt: 0.32 * Math.sin(i * 0.055 + 0.4) * k, lookX: Math.sin(i * 0.09) * 0.8 * k, wide: 0.6 * k, snarl: 0.35 * k * sm3(Math.sin(i * 0.05)) };
};
var S4 = (clip, at2 = H2) => ({ clip, n: 0, at: at2 });
var comet2 = () => ({ clip: "road-fire", n: 156, at: H2, look: (i) => {
  const k = sm3((i - 96) / 14);
  return { wingSweep: 0.12 * k, roar: 0.9 * sm3((i - 118) / 8), snarl: k, neckReach: 1.6 * k, neckUp: -0.6 * k };
}, road: keep("comet", () => flight([[0, 30, -210, 130], [1.1, 130, -640, 190], [2.2, 330, -1150, 300], [2.9, 420, -1240, 390], [3.5, 330, -1260, 440], [4.1, 250, -1180, 370], [4.8, 190, -820, 220], [5.6, 60, -330, 90], [6.5, -30, 40, 34]], YAW, YAW, 0.5, [true, true])) });
var ACTS = {
  /** За стрелку часов, мимо сферы и обратно. У дальнего края раскрывает крылья над облаками. */
  \u043E\u0431\u0445\u043E\u0434: () => [go(H2, [[50, -30], [58, -105], [14, -142]], { face: -YAW - 1.5 }), stand([14, -142], 96, -YAW - 1.5, abyss), go([14, -142], [[-40, -124], [-92, -112], [-117, -74], [-92, -16], [-44, 18], H2], { from: -YAW - 1.5 })],
  \u0441\u0442\u0435\u043A\u043B\u043E: () => [go(H2, [[28, 34], [6, 92]], { face: 0.7 }), stand([6, 92], 92, 0.7, glass2), go([6, 92], [[-44, 74], [-66, 18], [-34, -34], [18, -44], [32, -10], H2], { from: 0.7 })],
  \u043E\u0431\u043B\u0451\u0442: () => [wing2([[0, H2[0], H2[1], 0], [0.35, -8, 0, 3], [1.3, 38, -60, 40], [2.6, 120, -330, 90], [4.2, 60, -900, 190], [5.6, -290, -1180, 190], [6.7, -455, -1080, 130], [7.6, -400, -780, 60], [8.6, -170, -420, 50], [9.7, -64, -80, 34], [10.6, 0, 66, 20], [11.5, 78, 12, 24], [12.4, 48, -66, 16], [13.4, H2[0], H2[1], 0]])],
  \u043B\u0443\u0447: () => [go(H2, [[26, -34], [22, -84], [2, -92]]), S4("trick", [2, -92]), go([2, -92], [[40, -70], [48, -10], [22, 22], H2])],
  \u0437\u0435\u043D\u0438\u0442: () => [{ clip: "trick_b", n: 39, at: H2 }, comet2(), { clip: "trick_b", n: 176, skip: 100, at: H2 }],
  \u0437\u0435\u0440\u043A\u0430\u043B\u0430: () => [S4("trick_c")],
  \u0432\u0438\u0445\u0440\u044C: () => [S4("phase"), wing2([[0, H2[0], H2[1], 0], [1, 40, -40, 16], [2.4, 60, -230, 30], [4.2, -60, -260, 26], [6, -4, -96, 0]], true), S4("trick-f2", [-4, -96]), wing2([[0, -4, -96, 0], [1.4, -60, -30, 12], [2.8, -24, 52, 4], [4.4, 46, 30, 8], [6, H2[0], H2[1], 0]], true), S4("calm")],
  \u0442\u0435\u043D\u044C: () => [S4("phase"), S4("idle-f2"), { clip: "trick_b-f2", n: 48, at: H2 }, { clip: "trick_b-f2", n: 124, skip: 48, rate: 0.5, at: H2 }, { clip: "trick_b-f2", n: 166, skip: 110, at: H2 }, S4("happy-f2"), S4("calm")],
  \u0437\u0432\u0435\u0437\u0434\u043E\u043F\u0430\u0434: () => [S4("phase"), wing2([[0, H2[0], H2[1], 0], [1.2, -70, -120, 24], [2.8, -240, -560, 80], [4.6, 60, -860, 130], [6.2, 200, -420, 60], [7.5, 70, -30, 14], [8.7, 20, 56, 4], [10, H2[0], H2[1], 0]], true), S4("trick_c-f2"), S4("idle-f2"), S4("calm")],
  \u043F\u043E\u0434\u0433\u043B\u044F\u0434\u044B\u0432\u0430\u0435\u0442: () => [S4("peek")],
  \u0441\u043E\u043D: () => [go(H2, [[34, -30], [36, -92]]), ...["sleep_in", "sleep", "sleep", "sleep", "sleep_out"].map((c2) => S4(c2, [36, -92])), go([36, -92], [[66, -60], [44, -4], H2])],
  \u0432\u0437\u0434\u0440\u043E\u0433\u043D\u0443\u043B: () => [S4("wake_startled")]
};

// works/zenit/src/world.ts
var ROUND = 8;
var TAU5 = Math.PI * 2;
var HZ = 254;
var SHADE = [0.56, 0.5, 0.72];
var P2 = (s2) => s2.split(" ").map(hex);
var SKY = P2("#1c4fb4 #2467c8 #2f82d8 #439ee4 #62b8ec #88cef0 #b0e0f0 #d8eeea #fbf0d4");
var SKYN = P2("#05061c #080a2a #0d0e3c #171250 #2a1a62 #4a2470 #86386c #d05c58 #ffa860");
var CLOUD = P2("#7c8cd0 #a0a8e0 #c6c2ec #e8d8ee #fff0e2 #fffdf4");
var CLOUDN = P2("#0c0c30 #161444 #261e5c #44306e #7a4672 #c06a68");
var PEAK = P2("#3c4c98 #5a6cb4 #8494d0 #b4c4e8 #e4ecf8 #ffffff");
var PEAKN = P2("#08081f #0e0e30 #181644 #2a2258 #4c3468 #8c4c68");
var STONE = P2("#6a5078 #94749a #c09cac #e0c2b8 #f4e2cc #fff8e6");
var STONEN = P2("#0c0a24 #161238 #221c50 #342c6c #4c4490 #7068b8");
var BRASS = P2("#4a1e18 #8a4218 #cc8020 #f8bc3c #fff0a4");
var BRASSN = P2("#241a5c #4a3ca4 #8478e0 #c4c0ff #ffffff");
var B42 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var bay = (x, y) => (B42[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
var h2 = (a, b) => {
  const s2 = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s2 - Math.floor(s2);
};
var clamp01 = (x) => Math.max(0, Math.min(1, x));
var ease = (x) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
var CALM = { dark: 0, moon: 0, out: false, lights: [] };
var PAIRS = [[SKY, SKYN], [CLOUD, CLOUDN], [PEAK, PEAKN], [STONE, STONEN], [BRASS, BRASSN]];
var enum1 = { sky: 0, cloud: 1, peak: 2, stone: 3, brass: 4 };
var CLOUD_Y = [-900, -700, -560, -440, -340, -260];
var GLYPH = ["0101110111011101", "1001011001101001", "0110100110010110", "1111100110011111", "0100111001000100", "1001100111111001", "0110111101100110", "1010010110100101", "1110001001001110", "0010011100101110", "1100011001101100", "0111100010000111"];
var Place = class {
  floor = new Uint8Array(W * H);
  /** Что стоит в глубине: на какой глубине мира (y) вещь в этой точке. Кто дальше неё, тот за ней не виден. */
  stand = new Float32Array(W * H).fill(-1e9);
  deep = new Float32Array(W * H).fill(-1e9);
  lays = new Uint8Array(W * H);
  mark = -1e9;
  /** Для каждой точки: какая краска (палитра × 8 + ступень) и как высоко; 255 — облака, они рисуются живьём. */
  back = new Uint8Array(W * H).fill(255);
  front = new Uint8Array(W * H).fill(255);
  cl = new Uint8Array(W * H).fill(255);
  at = -1;
  puffs = [];
  stars = [];
  constructor() {
    const r = rng(41);
    for (let i = 0; i < 190; i++) this.stars.push([Math.floor(r() * W), Math.floor(Math.pow(r(), 1.25) * (HZ - 8)), r(), r()]);
    this.sky();
    this.peaks();
    this.puff();
    this.dial();
    this.blade();
    this.posts();
    this.mark = -1e9;
  }
  put(a, x, y, pal, v) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (this.mark > -1e8) this.stand[y * W + x] = this.mark;
    a[y * W + x] = pal * 8 + clamp(Math.floor(v), 0, PAIRS[pal][0].length - 1);
  }
  sky() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = hyp(x - SOL.x, (y - SOL.y) * 1.1), a = Math.atan2(y - SOL.y, x - SOL.x), ray2 = Math.sin(a * 9 + 1) * 0.5 + Math.sin(a * 17 + 2.3) * 0.5, k = y / (HZ + 4);
      let v = 0.1 + Math.pow(k, 1.5) * 7.2 + Math.max(0, 1 - d / 215) ** 2 * 4.6 + ray2 * 0.42 * clamp01(1 - d / 260) * clamp01((d - 30) / 40);
      v = Math.max(0, Math.min(8, v));
      const f3 = v - Math.floor(v), e2 = f3 > 0.8 ? bay(x, y) < (f3 - 0.8) / 0.2 ? 1 : 0 : 0;
      this.put(this.back, x, y, enum1.sky, Math.floor(v) + e2);
    }
  }
  /** Снежные пики слева и справа, тают в дымке внизу. */
  peaks() {
    const M3 = [[150, 92, 58, 1.4], [112, 112, 122, 0.6], [12, 92, 76, 0], [404, 78, 62, 1], [444, 88, 92, 0.2], [262, 84, 34, 2]];
    for (const [cx, ww, h, far] of M3) for (let x = Math.floor(cx - ww); x <= cx + ww; x++) {
      const u = (x - cx) / ww, zig = (Math.abs((x * 0.09 + cx) % 2 - 1) - 0.5) * 9 * (1 - Math.abs(u)) + Math.sin(x * 0.31 + cx) * 2.2 + Math.sin(x * 0.73) * 1.2, top = HZ + 14 - h * Math.pow(1 - Math.abs(u), 1.12) - zig * Math.min(1, h / 80);
      for (let y = Math.floor(top); y < HZ + 34; y++) {
        const q = (y - top) / h, wob = Math.sin(y * 0.19 + cx) * 7 + Math.sin(y * 0.47 + x * 0.12) * 3, ridge = Math.sin((x - cx) * 0.17 + y * 0.13 + Math.sin(y * 0.11) * 2), side = x - cx + wob > 0 ? 1 : 0, snow = q < 0.36 + 0.16 * Math.sin(x * 0.42 + cx) + ridge * 0.12;
        let v = side ? 2.2 : 0.6;
        if (ridge > 0.45) v += 0.9;
        if (snow) v = side ? 5 : ridge > 0.3 ? 3.6 : 2.9;
        v += far * 0.6 + Math.max(0, q - 0.55) * 3.4 + (bay(x, y) - 0.5) * 0.3;
        this.put(this.back, x, y, enum1.peak, v);
      }
    }
  }
  puff() {
    const r = rng(12), add3 = (x, y, q, lay2) => this.puffs.push({ x, y, r: q, ph: r() * TAU5, n: 1 + Math.floor(r() * 2), lay: lay2 });
    const tower = (cx, base, wd, h, n2) => {
      for (let i = 0; i < n2; i++) {
        const k = i / n2, w = wd * Math.pow(1 - k, 0.62), rr = (7 + 13 * (1 - k) + r() * 5) * (h > 70 ? 1 : 0.72);
        add3(cx + (r() - 0.5) * 2 * w + k * wd * 0.16, base - k * h, rr, 0);
      }
    };
    const T0 = this.puffs.length;
    tower(30, HZ + 6, 60, 122, 44);
    tower(236, HZ + 6, 46, 34, 18);
    tower(428, HZ + 6, 48, 62, 24);
    const T = this.puffs.splice(T0).sort((a, b) => a.y + a.r * 0.4 - b.y - b.r * 0.4);
    this.puffs.push(...T);
    for (let l = 0; l < 5; l++) {
      const y = HZ + 8 + l * 13 + l * l * 1.2, sz = 6 + l * 4;
      const row = [];
      for (let x = -20; x < W + 24; x += sz * 1.05) row.push({ x: x + (r() - 0.5) * sz, y: y + (r() - 0.5) * sz * 0.8, r: sz * (0.8 + r() * 0.65), ph: r() * TAU5, n: 1 + Math.floor(r() * 2), lay: l + 1 });
      row.sort((a, b) => a.y - b.y);
      this.puffs.push(...row);
    }
  }
  /** Облака дышат: каждая шапка чуть растёт и опадает целое число раз за круг. Перерисовка — четыре раза в секунду. */
  clouds(u) {
    const c2 = this.cl;
    c2.fill(255);
    const LX = 0.62, LY = -0.72;
    for (const p of this.puffs) {
      const w = u * TAU5 * p.n + p.ph, R2 = p.r * (1 + 0.07 * Math.sin(w)), cx = p.x + Math.cos(w) * (0.8 + p.lay * 0.5), cy = p.y - Math.sin(w) * 0.9;
      const base = p.lay === 0 ? 3 : 3.25 - p.lay * 0.1;
      for (let y = Math.max(0, Math.ceil(cy - R2)); y < cy + R2 * 1.5 && y < H; y++) {
        const yy = Math.min(y, cy), dy = (yy - cy) / R2, half = Math.sqrt(Math.max(0, 1 - dy * dy)) * R2;
        for (let x = Math.max(0, Math.ceil(cx - half)); x <= cx + half && x < W; x++) {
          const dx = (x - cx) / R2, low = Math.max(0, (y - cy) / R2), n2 = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)), l = dx * LX + dy * LY + n2 * 0.25;
          let v = base + l * 2.3 - low * 1.5 + (h2(Math.floor((x + p.ph * 9) / 3), Math.floor(y / 2)) - 0.5) * 0.35;
          if (y > cy + R2 * 0.9 && p.lay === 0) continue;
          const f3 = v - Math.floor(v);
          v = Math.floor(v) + (f3 > 0.84 && bay(x, y) < 0.5 ? 1 : 0);
          c2[y * W + x] = v < 0 ? 0 : v > 5 ? 5 : v;
          this.lays[y * W + x] = p.lay;
        }
      }
    }
  }
  /** Площадка-циферблат: плиты по кругу, бронзовые кольца, двенадцать знаков, звезда лучей в середине, толстый край. */
  dial() {
    const { front: a } = this;
    const rimY = new Int16Array(W).fill(-1);
    for (let y = 250; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, gx = GND[i * 2], gy = GND[i * 2 + 1];
      if (!(gx === gx)) continue;
      const r = hyp(gx, gy), an = Math.atan2(gy, gx);
      if (r > EDGE_R) continue;
      if (rimY[x] < 0) rimY[x] = y;
      this.floor[i] = 1;
      const ring = r < 26 ? 0 : r < 50 ? 1 : r < 74 ? 2 : r < 94 ? 3 : r < 112 ? 4 : r < 140 ? 5 : 6, E = [0, 26, 50, 74, 94, 112, 140, EDGE_R], n2 = [1, 12, 18, 12, 24, 30, 36][ring], k = (an + Math.PI) / TAU5 * n2 + (ring & 1 ? 0.5 : 0), sec = Math.floor(k), fu = k - sec, sa = Math.min(fu, 1 - fu) * (TAU5 * r / n2), px1 = 1 / 1.9, se = Math.min(r - E[ring], E[ring + 1] - r);
      let v = 3.55 + (h2(sec, ring) - 0.5) * 0.9 + (h2(Math.floor(gx / 5), Math.floor(gy / 7) + 9) - 0.5) * 0.32, pal = enum1.stone;
      v += clamp01(1 - hyp(gx - 34, gy * 1.1) / 120) * 0.75 - clamp01((r - 80) / 60) * 0.4;
      if (ring === 3) v -= 0.7;
      if (sa < px1 * 0.9 && ring) v = 1.3;
      else if (sa < px1 * 2.1 && fu < 0.5 && ring) v += 0.9;
      if (se < 0.7) v = 1.2;
      const cr = Math.abs(Math.sin(an * 2.5 + Math.sin(r * 0.11) * 0.6 + 0.7)) * r;
      if (r > 52 && r < 110 && cr < 0.7 && h2(sec, 77) > 0.6) v = 1.4;
      const br = (s2, lit) => {
        pal = enum1.brass;
        v = s2 + lit;
      };
      if (Math.abs(r - 74) < 1.1 || Math.abs(r - 94) < 1.1 || Math.abs(r - 50) < 0.8) br(1.7, gy > 0 ? 1.1 : 0.2);
      if (r > 111 && r < 112.6 || r > 164 && r < 167) br(1.6, 0.8);
      if (r > 95.5 && r < 101) {
        const m = (an + Math.PI) / TAU5 * 60, d = Math.abs(m - Math.round(m)) * (TAU5 * r / 60);
        if (d < (Math.round(m) % 5 ? 0.45 : 1.1)) br(1.5, 0.6);
      }
      if (r < 48) {
        const s2 = (an / TAU5 * 8 + 80) % 1, w = Math.abs(s2 - 0.5) * 2, len2 = 47 * Math.pow(w, 2.1);
        if (r < 12) br(1.8 + (r < 9 ? 0.6 : 0), Math.sin(an * 8) * 0.5);
        else if (r < len2 || r < 30 && Math.abs(w - 0) < 0.22 && r < 30 - w * 60) br(s2 > 0.5 ? 2.5 : 1.3, 0);
      }
      if (r > 76 && r < 92) {
        const hN = (an + Math.PI) / TAU5 * 12, hi = Math.floor(hN) % 12, u = (hN - Math.floor(hN) - 0.5) * (TAU5 * r / 12) / 14 + 0.5, w = (r - 77) / 14;
        if (u >= 0 && u < 1 && w >= 0 && w < 1) {
          const g = GLYPH[hi];
          if (g[Math.floor(w * 4) * 4 + Math.floor(u * 4)] === "1") br(1.4, w * 4 % 1 < 0.3 ? 1.6 : 0.5);
        }
      }
      this.put(a, x, y, pal, v + (bay(x, y) - 0.5) * 0.16);
    }
    for (let x = 0; x < W; x++) {
      const y = rimY[x];
      if (y < 0) continue;
      for (let k = 0; k < 2; k++) this.put(a, x, y + k, enum1.stone, 5 - k);
    }
  }
  /** Стрелка часов: бронзовый клинок с прорезью-солнцем на мраморном цоколе. */
  blade() {
    this.mark = BLADE.y;
    const s2 = (x, z, y = BLADE.y) => project([x, y, z]), { x0, x1, h } = BLADE, a = this.front;
    const box = (xa, xb, z0, z1, ya, yb) => {
      const p = s2(xa, z1, yb), q = s2(xb, z0, yb), t = s2(xb, z1, ya);
      for (let y = Math.floor(t[1]); y <= q[1]; y++) for (let x = Math.floor(p[0]); x <= q[0]; x++) {
        const top = y < p[1], v = top ? 5 : y - p[1] < 1.5 ? 4.4 : x < p[0] + 2 ? 2 : x > q[0] - 2 ? 4 : 2.9 + (h2(x >> 3, y >> 2) - 0.5) * 0.7 - (y - p[1]) * 0.03;
        this.put(a, x, y, enum1.stone, v);
        this.floor[y * W + x] = 0;
      }
    };
    box(x0 - 7, x1 + 9, 0, 6, BLADE.y - 8, BLADE.y + 8);
    box(x0 - 3, x1 + 5, 6, 10, BLADE.y - 5, BLADE.y + 5);
    const A = s2(x0 + 6, h), B = s2(x0 - 1, 10), C2 = s2(x1 + 3, 10);
    for (let y = Math.floor(A[1]); y <= B[1]; y++) {
      const k = (y - A[1]) / (B[1] - A[1]), xa = A[0] + (B[0] - A[0]) * k, xb = A[0] + (C2[0] - A[0]) * Math.pow(k, 1.35) + 1.5;
      for (let x = Math.floor(xa); x <= xb; x++) {
        const e0 = x - xa, e1 = xb - x, cx = (xa + xb) / 2, cy = A[1] + (B[1] - A[1]) * 0.7, d = hyp(x - cx + 1, y - cy);
        if (d < 7.5) {
          if (d < 6.2) {
            const w = Math.atan2(y - cy, x - cx + 1);
            if (Math.abs(Math.sin(w * 4)) * d > 1.2 && d > 2.6) continue;
          }
          this.put(a, x, y, enum1.brass, d > 6.2 ? 3.4 : 2.6);
          continue;
        }
        const v = e1 < 1.6 ? 4 : e0 < 1.4 ? 0.6 : e1 < 4 ? 2.8 : e1 > 5 && e0 > 4 && (Math.abs(e1 - 7) < 0.6 || Math.abs(k - 0.9) < 6e-3) ? 3 : 1.5 + (h2(x >> 2, y >> 3) > 0.7 ? 0.5 : 0) + (k > 0.55 && x > cx ? 0.7 : 0);
        this.put(a, x, y, enum1.brass, v);
      }
    }
  }
  /** Передний план: две мраморные тумбы с бронзовыми шарами в углах. */
  posts() {
    this.mark = 62;
    for (const s2 of [-1, 1]) {
      const cx = s2 < 0 ? 18 : W - 18, top = H - 44;
      for (let y = top; y < H; y++) for (let x = cx - 21; x <= cx + 21; x++) {
        const u = (x - cx) / 21, cap = y < top + 9;
        if (!cap && Math.abs(u) > 0.8) continue;
        let v = cap ? y < top + 2 ? 5 : y > top + 7 ? 1 : 3.4 : 2.5;
        v += u * 0.95 + (h2(x >> 3, y >> 3) - 0.5) * 0.4;
        if (!cap && (y - top) % 17 === 12) v = 1;
        this.put(this.front, x, y, enum1.stone, v);
        this.floor[y * W + x] = 0;
      }
      const cy = top - 13, R2 = 14;
      for (let y = -R2; y <= R2; y++) for (let x = -R2; x <= R2; x++) {
        const d = hyp(x, y) / R2;
        if (d > 1) continue;
        const l = x / R2 * 0.6 - y / R2 * 0.62 + Math.sqrt(1 - d * d) * 0.5;
        let v = 1.3 + l * 2.3;
        const lat = Math.abs((y / R2 * 3 + x * 0.02 + 9) % 1 - 0.5);
        if (lat < 0.09) v -= 1.2;
        if (hyp(x - 5, y + 6) < 2.4) v = 4;
        if (d > 0.93) v -= 0.8;
        this.put(this.front, cx + x, cy + y, enum1.brass, v);
        this.floor[(cy + y) * W + cx + x] = 0;
      }
    }
  }
  paint(px2, T, S5 = CALM) {
    const u0 = (T % ROUND + ROUND) % ROUND / ROUND, u = Math.floor(u0 * ROUND * 4 + 1e-6) / (ROUND * 4), step2 = Math.round(u * ROUND * 4), d = px2.data, L3 = S5.lights;
    if (step2 !== this.at) {
      this.clouds(u);
      this.at = step2;
    }
    const nt = S5.dark, dk = new Float32Array(W);
    for (let x = 0; x < W; x++) dk[x] = nt <= 0 ? 0 : nt >= 1 ? 1 : S5.out ? 1 - ease((1 - nt) * 1.35 - x / W + 0) : ease((nt * 1.35 * W - x) / (W * 0.35));
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      let c2 = this.front[i];
      if (c2 === 255) {
        c2 = this.cl[i];
        c2 = c2 === 255 ? this.back[i] : 8 + c2;
      }
      const pal = c2 >> 3, v = c2 & 7, A = PAIRS[pal], k = dk[x], a = A[0][v];
      let r = a[0], g = a[1], b = a[2];
      if (k > 0) {
        const n2 = A[1][v];
        r += (n2[0] - r) * k;
        g += (n2[1] - g) * k;
        b += (n2[2] - b) * k;
      }
      if (L3.length) {
        let lit = 0;
        for (const q of L3) {
          const l = 1 - hyp(x - q.x, (y - q.y) * 1.3) / q.r;
          if (l > 0) lit += l * q.k;
        }
        if (lit > 0.05) {
          lit = Math.floor(lit * 5 + bay(x, y)) / 5;
          const m = Math.min(0.75, lit * 0.6);
          r += (255 - r) * m;
          g += (226 - g) * m;
          b += (150 - b) * m;
        }
      }
      const o = i * 4;
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
    for (let i = 0; i < W * H; i++) this.deep[i] = this.front[i] !== 255 ? this.stand[i] : this.cl[i] !== 255 ? CLOUD_Y[this.lays[i]] : this.back[i] >= 16 ? -2600 : -1e9;
    if (nt > 0.02) this.night(px2, u, dk);
    this.sun(px2, u, S5);
    this.birds(px2, u, nt);
    this.armillary(px2, u, nt);
  }
  open(i) {
    return this.front[i] === 255 && this.cl[i] === 255 && this.back[i] < 8;
  }
  night(px2, u, dk) {
    this.stars.forEach(([x, y, q, w], j) => {
      const i = y * W + x;
      if (!this.open(i) || dk[x] < 0.5) return;
      const tw = 0.5 + 0.5 * Math.sin(u * TAU5 * (1 + j % 3) + w * TAU5), a = dk[x];
      const c2 = q > 0.8 ? [200, 190, 255] : [240, 244, 255];
      if (q < 0.55 && tw < 0.25) return;
      const m = (0.45 + 0.55 * tw) * a;
      const o = i * 4;
      for (let k = 0; k < 3; k++) px2.data[o + k] += (c2[k] - px2.data[o + k]) * m;
      if (j % 17 === 0 && tw > 0.45) for (const [p, r] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + p, Y = y + r;
        if (X < 0 || Y < 0 || X >= W || !this.open(Y * W + X)) continue;
        const e2 = (Y * W + X) * 4;
        for (let k = 0; k < 3; k++) px2.data[e2 + k] += (c2[k] - px2.data[e2 + k]) * 0.6;
      }
    });
  }
  /** Солнце: белый диск в золотом ободе с двумя венцами. Луна наползает слева, при полном затмении — корона. */
  sun(px2, u, S5) {
    const { x: sx, y: sy, r: R2 } = SOL, d = px2.data, m = S5.moon, total = Math.abs(m - 1) < 4e-3, mx = sx + (m - 1) * 2.25 * R2, my = sy + (1 - m) * 5 * (m < 1 ? 1 : -1), day = 1 - S5.dark, C2 = P1;
    const mixAt = (x, y, c2, a) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = y * W + x;
      if (this.front[i] !== 255) return;
      const o = i * 4;
      for (let k = 0; k < 3; k++) d[o + k] += (c2[k] - d[o + k]) * a;
    };
    for (let y = -94; y <= 94; y++) for (let x = -94; x <= 94; x++) {
      const r = hyp(x, y), a = Math.atan2(y, x), X = sx + x, Y = sy + y;
      if (total) {
        if (r <= R2) continue;
        const f3 = Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 11 + u * TAU5) * 0.28 + Math.sin(a * 23 - u * TAU5 * 2) * 0.22, len2 = R2 * (1.55 + 0.85 * Math.max(-0.4, f3) + 0.5 * Math.abs(Math.cos(a - 0.5)) ** 6), q = (r - R2) / (len2 - R2);
        if (r < R2 + 2) mixAt(X, Y, C2.white, 1);
        else if (q < 1) {
          const t = 1 - q, s2 = Math.floor(t * 5 + bay(X, Y) * 0.9);
          mixAt(X, Y, s2 > 3 ? C2.white : s2 > 1 ? C2.silver : C2.violet, [0, 0.35, 0.5, 0.7, 0.85, 1][clamp(s2, 0, 5)]);
        } else if (r < R2 * 3.2) mixAt(X, Y, C2.violet, 0.16 * (1 - (r - R2) / (R2 * 2.2)));
        continue;
      }
      if (r <= R2) mixAt(X, Y, r > R2 - 1.6 ? C2.gold : r > R2 - 5 ? C2.pale : C2.white, 1);
      else if (day > 0.02) {
        const w = Math.sin(a * 12 + u * TAU5) * 1.6, h1 = r < R2 + 6 + w, h2_ = r < R2 + 15 - w;
        if (h1) mixAt(X, Y, C2.halo, day);
        else if (h2_) mixAt(X, Y, C2.halo2, day);
        const ra = Math.abs((a / TAU5 * 16 + 16.5) % 1 - 0.5), l = R2 + 34 + 10 * Math.sin(Math.floor(a / TAU5 * 16 + 16) * 2.4 + u * TAU5);
        if (!h2_ && r < l && ra * r * 0.4 < 1.5 * (1 - (r - R2) / (l - R2)) + 0.2) mixAt(X, Y, C2.pale, 0.5 * day);
      }
    }
    if (m > 1e-3 && m < 1.999) for (let y = -R2 - 1; y <= R2 + 1; y++) for (let x = -R2 - 1; x <= R2 + 1; x++) {
      const r = hyp(x, y);
      if (r > R2 + 0.4) continue;
      const X = Math.round(mx) + x, Y = Math.round(my) + y, over = hyp(X - sx, Y - sy) <= R2 + 1;
      const e2 = clamp01(1.25 - Math.abs(m - 1) * 1.25) * 0.9;
      mixAt(X, Y, !over && S5.dark < 0.55 ? C2.moonD : r > R2 - 1.5 ? C2.moonL : h2(X >> 3, Y >> 3) > 0.72 ? C2.moonC : C2.moon, over ? 1 : S5.dark > 0.55 ? 0.95 : 0.55 * e2);
    }
    if (m > 0.9 && m < 1.1 && !total) {
      const bx = m < 1 ? 1 : -1, X = sx + bx * R2, a = 1 - Math.abs(m - 1) / 0.1;
      for (let k = -16; k <= 16; k++) {
        mixAt(X + k, sy, C2.white, a * (1 - Math.abs(k) / 17));
        mixAt(X, sy + k, C2.white, a * (1 - Math.abs(k) / 17));
        if (Math.abs(k) < 7) {
          mixAt(X + k, sy + k, C2.white, a * 0.7);
          mixAt(X + k, sy - k, C2.white, a * 0.7);
        }
      }
    }
  }
  /** Клин журавлей пересекает небо за круг. Ночью их нет. */
  birds(px2, u, nt) {
    if (nt > 0.2) return;
    for (let k = 0; k < 7; k++) {
      const row = Math.ceil(k / 2), s2 = k & 1 ? 1 : -1, x = Math.round(150 + u * 120 - row * 9), y = Math.round(118 - u * 26 + row * (s2 > 0 ? 5 : -1.5) + Math.sin(u * TAU5 * 2 + k) * 1.2), fl = Math.floor(u * ROUND * 4 + k) % 4, a = u < 0.12 ? u / 0.12 : u > 0.86 ? (1 - u) / 0.14 : 1;
      if (bay(k, row) > a) continue;
      const w = [2, 1, -1, 1][fl], c2 = [36, 62, 132];
      for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [2, -w * 0.5], [-2, -w * 0.5], [3, -w], [-3, -w]]) {
        const X = x + p, Y = Math.round(y + q);
        if (this.open(Y * W + X)) px2.set(X, Y, c2);
      }
    }
  }
  /** Армиллярная сфера: кольца неба, медленно поворачиваются, внутри золотое солнышко. */
  armillary(px2, u, nt) {
    const { x: wx, y: wy, r: R2, h } = ARM, c0 = [wx, wy, h], A = nt > 0.5 ? BRASSN : BRASS, dot2 = (x, y, c2) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x >= 0 && y >= 0 && x < W && y < H && this.front[y * W + x] === 255 || this.floor[y * W + x]) {
        px2.set(x, y, c2);
        if (x >= 0 && y >= 0 && x < W && y < H) this.deep[y * W + x] = wy;
      }
    };
    const at2 = (a) => project([c0[0] + a[0], c0[1] + a[1], c0[2] + a[2]]), foot = project([wx, wy, 0]), cc = project(c0);
    for (let y = Math.floor(cc[1] + R2 * cc[3]); y <= foot[1]; y++) {
      const k = (y - cc[1] - R2 * cc[3]) / (foot[1] - cc[1] - R2 * cc[3]), w = k > 0.86 ? 15 : k > 0.74 ? 11 : 3.4 + Math.sin(k * 9) * 1.5 + k * 2;
      for (let x = -w; x <= w; x++) {
        const q = x / w;
        dot2(foot[0] + x, y, k > 0.74 ? (nt > 0.5 ? STONEN : STONE)[clamp(Math.floor(3 + q * 1.6), 0, 5)] : A[clamp(Math.floor(2 + q * 2), 0, 4)]);
      }
    }
    const ring = (tilt, spin, r, wd, front2) => {
      const n2 = 460;
      for (let i = 0; i < n2; i++) {
        const a = i / n2 * TAU5, x = Math.cos(a), y = Math.sin(a), Y = y * Math.cos(tilt), Z = y * Math.sin(tilt), X = x * Math.cos(spin) - Y * Math.sin(spin), YY = x * Math.sin(spin) + Y * Math.cos(spin);
        if (YY > 0 !== front2) continue;
        const p = at2([X * r, YY * r, Z * r]), l = X * 0.5 + Z * 0.6 + (front2 ? 0.35 : -0.5), c2 = A[clamp(Math.floor(2 + l * 2), front2 ? 1 : 0, 4)];
        for (let k = 0; k < wd; k++) {
          dot2(p[0], p[1] + k, k === wd - 1 ? A[clamp(Math.floor(1 + l * 2), 0, 3)] : c2);
          if (wd > 2) dot2(p[0] + 1, p[1] + k, c2);
        }
        if (i % 38 === 0 && wd > 2) dot2(p[0], p[1] + 1, A[0]);
      }
    };
    const s2 = u * TAU5;
    for (const f3 of [false, true]) {
      ring(Math.PI / 2, 0.5 + s2 / 2 * 2, R2, 2, f3);
      ring(0.42, s2, R2 * 0.93, 3, f3);
      ring(-0.55, -s2, R2 * 0.8, 2, f3);
      ring(1.2, s2 * 2 + 1, R2 * 0.62, 1, f3);
      if (!f3) for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
        const r = hyp(x, y);
        if (r <= 7) dot2(cc[0] + x, cc[1] + y, r > 6 ? A[1] : A[clamp(Math.floor(2.6 + (x - y) * 0.16), 1, 4)]);
      }
    }
  }
};
var P1 = { white: hex("#ffffff"), pale: hex("#fff6cc"), gold: hex("#ffd880"), silver: hex("#dfe2ff"), violet: hex("#8a78f0"), halo: hex("#fff0b8"), halo2: hex("#c4e8f4"), moon: hex("#14123a"), moonC: hex("#1c1a4a"), moonL: hex("#34306e"), moonD: hex("#1a4cb0") };

// works/zenit/src/sim.ts
var ORDER = [["\u043E\u0431\u0445\u043E\u0434", "\u0432\u0438\u0445\u0440\u044C"], ["\u043E\u0431\u043B\u0451\u0442", "\u0441\u043E\u043D"], ["\u043B\u0443\u0447", "\u0441\u0442\u0435\u043A\u043B\u043E", "\u0442\u0435\u043D\u044C"], ["\u0437\u0435\u0440\u043A\u0430\u043B\u0430", "\u043E\u0431\u0445\u043E\u0434"], ["\u0437\u0435\u043D\u0438\u0442", "\u0437\u0432\u0435\u0437\u0434\u043E\u043F\u0430\u0434"], ["\u043F\u043E\u0434\u0433\u043B\u044F\u0434\u044B\u0432\u0430\u0435\u0442", "\u0441\u0442\u0435\u043A\u043B\u043E"]];
var SMALL = ["look", "fidget_a", "fidget_b", "happy"];
var FAR = (d) => d * K * (1 + 0.9 * Math.min(2, Math.abs(d) / 300) ** 3);
var h0 = project([HOME[0], HOME[1], 0]);
var HOME2 = [h0[0], h0[1]];
var PPU = h0[3];
var M1 = 3.6 / PPU;
var M2 = M1 * 1.12;
var SUN0 = { ...SUN };
var DIAL0 = { ...DIAL };
var GNOMON0 = { ...GNOMON };
var G0 = groundAt(HOME2[0], HOME2[1]);
var p01 = (t, a, b) => clamp01((t - a) / (b - a));
function settle(r) {
  const up = (p, m) => {
    if (p[2] < m) p[2] = m + (p[2] - m) * 0.06;
  };
  for (const p of r.prims) {
    if (p.k === 0) up(p.c, 1.2);
    else if (p.k === 1) {
      up(p.a, p.r0 * 0.8);
      up(p.b, p.r1 * 0.8);
    } else if (p.k === 2) for (const q of p.pts) up(q, 0.4);
    else if (p.k === 3) up(p.p, 0.4);
    else {
      up(p.a, 0.4);
      up(p.b, 0.4);
    }
  }
  for (const h of r.hulls) {
    up(h.a, h.r0 * 0.8);
    up(h.b, h.r1 * 0.8);
  }
}
var Zenit = class {
  T = 0;
  depth = 0;
  now = "\u0432\u043E\u0441\u0445\u043E\u0434";
  log = [];
  shade = SHADE;
  flash = 0;
  home = false;
  leap = false;
  low = 0;
  shift = [0, 0];
  heaven = { ...CALM, lights: [] };
  n = 0;
  q = [];
  i = 0;
  f = 0;
  from = null;
  rnd;
  bag = [];
  memo = /* @__PURE__ */ new Map();
  full = null;
  cur = null;
  constructor(seed2) {
    this.rnd = rng(seed2);
    this.q = [{ clip: "show", n: clips.show.seconds * 24 }];
    this.fill(this.q);
    this.skies();
  }
  // ——— расписание ———
  rest(n2) {
    return { clip: "idle", n: n2, idle: Math.max(1, Math.round(n2 / 72)) };
  }
  small() {
    const c2 = SMALL[Math.floor(this.rnd() * SMALL.length)];
    return { clip: c2, n: Math.round(clips[c2].seconds * 24) };
  }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  fill(q, lead = false) {
    const R2 = ROUND * 24, used = q.reduce((a2, s2) => a2 + s2.n, 0), left = Math.ceil((this.n + used + 60) / R2) * R2 - this.n - used;
    let a = lead ? Math.round(left * 0.4) : 0, b = left - a;
    if (a < 30) {
      b += a;
      a = 0;
    }
    if (a) q.unshift(this.rest(a));
    if (b >= 150) {
      const s2 = this.small(), h = Math.round((b - s2.n) / 2);
      q.push(this.rest(h), s2, this.rest(b - s2.n - h));
    } else q.push(this.rest(b));
  }
  plan(act) {
    return (ACTS[act]?.() ?? [{ clip: act, n: 0 }]).map((s2) => s2.road || s2.n ? s2 : { ...s2, n: Math.round((clips[s2.clip]?.seconds ?? 2) * 24) });
  }
  go(q, name) {
    this.from = this.pose(this.step.clip, this.time());
    this.q = q;
    this.i = 0;
    this.f = 0;
    this.now = name;
    this.log.push(`${this.T.toFixed(0)}:${name}`);
  }
  start(act) {
    const q = this.plan(act);
    this.fill(q);
    this.go(q, act);
  }
  poke() {
    if (this.step.clip === "sleep") {
      const at2 = this.step.at, q2 = this.plan("\u0432\u0437\u0434\u0440\u043E\u0433\u043D\u0443\u043B").map((s2) => ({ ...s2, at: at2 })), w = this.q.find((s2, k) => k > this.i && s2.road);
      if (w) q2.push(w);
      this.fill(q2);
      this.go(q2, "\u0440\u0430\u0437\u0431\u0443\u0434\u0438\u043B\u0438");
      return;
    }
    if (this.step.clip !== "idle") return;
    const q = this.plan(this.rnd() < 0.5 ? "happy" : "look");
    this.fill(q);
    this.go(q, "\u043A\u0430\u0441\u0430\u043D\u0438\u0435");
  }
  /** Где он сейчас в мире: место занятия или точка дороги. */
  place(t) {
    const s2 = this.step, T = s2.road;
    if (!T) return s2.at ? [s2.at[0], s2.at[1], 0] : [HOME[0], HOME[1], 0];
    const q = Math.max(0, Math.min(T.n, t * 24)), k = Math.floor(q), u = q - k, f3 = (a) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u;
    return [f3(T.x), f3(T.y), f3(T.z)];
  }
  get step() {
    return this.q[this.i];
  }
  time(f3 = this.f, s2 = this.step) {
    return s2.idle ? f3 / s2.n * s2.idle * 3 % 3 : (f3 * (s2.rate ?? 1) + (s2.skip ?? 0)) / 24;
  }
  tick() {
    this.n++;
    this.T = this.n / 24;
    this.f++;
    if (this.f >= this.step.n) {
      this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.time(this.step.n));
      this.f = 0;
      this.i++;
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
    this.cur = null;
    if (this.f === 0) this.memo.clear();
    this.depth = this.place(this.time())[1];
    this.skies();
  }
  /** Свет, вспышки, удары и луна — числами, до рисования. */
  skies() {
    const s2 = this.step, c2 = s2.clip, fr3 = this.f * (s2.rate ?? 1) + (s2.skip ?? 0), B = beats, { P: P3 } = this.bare(), g = this.pose(c2, this.time()), L3 = [];
    this.flash = 0;
    const mute = () => {
      const p = new Pen(null);
      p.mute = true;
      return p;
    };
    drakeEffects(this.input(mute(), mute(), mute(), L3));
    this.low = c2 === "trick_b-f2" && fr3 >= B["trick_b-f2"].dive - 2 && fr3 <= B["trick_b-f2"].burst + 40 ? -9999 : 0;
    this.leap = P3.hidden || !!s2.road?.air || c2 === "peek" || Math.abs(g.dx ?? 0) + Math.abs(g.dy ?? 0) > 1 || (g.jump ?? 0) > 0.5 || (g.hover ?? 0) > 0.5 || c2 === "show" || c2 === "happy" || c2 === "wake_startled" || c2 === "calm" || /-f2$/.test(c2) || !!g.pitch;
    const h = this.heaven;
    h.lights = L3.slice(-6);
    h.out = false;
    if (c2 === "phase") {
      h.moon = p01(fr3, B.phase.moon[0], B.phase.moon[1]);
      h.dark = p01(fr3, B.phase.shadow[0], B.phase.shadow[1]);
    } else if (c2 === "calm") {
      h.moon = 1 + p01(fr3, B.calm.moon[0], B.calm.moon[1]);
      h.dark = 1 - p01(fr3, B.calm.light[0], B.calm.light[1]);
      h.out = true;
      if (h.moon >= 2) h.moon = 0;
    } else if (/-f2$/.test(c2)) {
      h.moon = 1;
      h.dark = 1;
    } else {
      h.moon = 0;
      h.dark = 0;
    }
    const hit = (b, a) => {
      const q = fr3 - b;
      return q >= 0 && q < 6 ? Math.round(a * (1 - q / 6)) * (q % 2 ? -1 : 1) : 0;
    };
    this.shift = [0, c2 === "show" ? hit(B.show.land, 3) : c2 === "trick" ? hit(B.trick.blaze, 2) : c2 === "trick_b" ? hit(B.trick_b.land, 3) : c2 === "trick_c" ? hit(B.trick_c.strike, 2) : c2 === "trick_b-f2" ? hit(B["trick_b-f2"].burst, 4) : c2 === "trick_c-f2" ? hit(B["trick_c-f2"].smash, 3) : 0];
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  pose(clip, t) {
    if (this.step.road && clip === this.step.clip) return roadPose(this.step, t * 24);
    return gesture(clip, clip === "idle" ? t % 3 : t);
  }
  sample = (clip, t) => {
    const p = this.pose(clip, t), k = t * 24 / 7;
    if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p;
    const e2 = 1 - k * k * (3 - 2 * k), o = { ...p }, TAU6 = Math.PI * 2, was = (n2) => {
      const f3 = this.from[n2] ?? 0;
      return n2 === "pitch" || n2 === "roll" || n2 === "yaw" || n2 === "twist" ? f3 - Math.round((f3 - (p[n2] ?? 0)) / TAU6) * TAU6 : f3;
    };
    for (const n2 of /* @__PURE__ */ new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n2) && n2 !== "gaitT" && !n2.startsWith("goal.f")) o[n2] = (p[n2] ?? 0) * (1 - e2) + was(n2) * e2;
    return o;
  };
  /** Куда ставится фигура. Вниз по экрану — ближе к нам по полу, вверх — подъём в воздух. */
  spot(P3, t) {
    const m = M1 + (M2 - M1) * P3.form, g = groundAt(HOME2[0] + FAR(P3.dx), Math.min(H + 60, HOME2[1] + Math.max(0, FAR(P3.dy)))) ?? [0, 0, 0], k = m * PPU / project(g)[3], z = Math.max(0, -FAR(P3.dy)) / project(g)[3] / 0.971, a = k * P3.sx, b = k * P3.sy, B = this.place(t), X = B[0] + g[0] - G0[0], Y = B[1] + g[1] - G0[1], Z = z + B[2];
    return { pt: (p) => [X + p[0] * a, Y + p[1] * a, Z + p[2] * b], k: Math.sqrt(a * b) };
  }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  bare() {
    const key = `${this.i}|${this.f}|${this.now}`;
    if (this.cur?.key === key) return this.cur;
    const s2 = this.step, P3 = figure(this.sample, s2.clip, this.time(), true), at2 = this.spot(P3, this.time()), pts = this.flat(P3, at2.pt);
    for (const n2 in P3.j) P3.j[n2] = at2.pt(P3.j[n2]);
    this.full = null;
    return this.cur = { key, P: P3, pts };
  }
  cooked() {
    this.bare();
    if (this.full) return this.full;
    const s2 = this.step, P3 = figure(this.sample, s2.clip, this.time()), at2 = this.spot(P3, this.time());
    mapRig(P3.r, at2.pt, at2.k);
    if (!this.low) settle(P3.r);
    return this.full = P3;
  }
  flat(P3, pt2) {
    const o = {}, up = P3.dy < 0 ? FAR(P3.dy) / K : 0;
    for (const n2 in P3.j) {
      const v = pt2(P3.j[n2]), a = project(v), b = project([v[0], v[1], 0]);
      o[n2] = [a[0] / K, a[1] / K];
      o[n2 + "Ground"] = [b[0] / K, b[1] / K + (P3.hidden ? up : 0)];
    }
    return o;
  }
  points(t) {
    const s2 = this.step, key = s2.clip + Math.round(t * 240);
    let v = this.memo.get(key);
    if (!v) {
      const P3 = figure(this.sample, s2.clip, t, true);
      this.memo.set(key, v = this.flat(P3, this.spot(P3, t).pt));
    }
    return v;
  }
  input(backdrop, under, above, lights) {
    const s2 = this.step, t = this.time(), len2 = s2.idle ? 3 : this.time(s2.n), B = this.place(t), pb = project([B[0], B[1], 0]), v = pb[3] / PPU, tx = (pb[0] - HOME2[0] * v) / K, ty = (pb[1] - HOME2[1] * v) / K, back = (o) => {
      if (v === 1 && !tx && !ty) return o;
      const q = {};
      for (const n2 in o) q[n2] = [(o[n2][0] - tx) / v, (o[n2][1] - ty) / v];
      return q;
    }, pts = back(this.bare().pts);
    for (const p of [backdrop, under, above]) p.view = [v, tx, ty];
    const ax = (x) => (x - tx) / v, ay = (y) => (y - ty) / v;
    Object.assign(SUN, { x: ax(SUN0.x), y: ay(SUN0.y), r: SUN0.r / v });
    Object.assign(DIAL, { cx: ax(DIAL0.cx), cy: ay(DIAL0.cy), rx: DIAL0.rx / v, ry: DIAL0.ry / v });
    Object.assign(GNOMON, { x0: ax(GNOMON0.x0), x1: ax(GNOMON0.x1), foot: ay(GNOMON0.foot), apex: [ax(GNOMON0.apex[0]), ay(GNOMON0.apex[1])] });
    return { backdrop, under, above, lens: above, light: above, anim: s2.clip, t, duration: len2, w: W / K, h: H / K, feet: [HOME2[0] / K, HOME2[1] / K], points: pts, pointAt: (q, n2) => {
      const p = back(this.points(Math.min(q, len2)))[n2];
      if (!p) throw Error("\u043D\u0435\u0442 \u0442\u043E\u0447\u043A\u0438 " + n2);
      return p;
    }, light0: (x, y, r, k) => {
      lights?.push({ x: (x * v + tx) * K, y: (y * v + ty) * K, r: r * v * K, k });
    }, flash: (k) => {
      if (lights) this.flash = Math.max(this.flash, Math.min(0.42, k * (s2.clip.endsWith("-f2") ? 0.4 : 1)));
    } };
  }
  effects(p) {
    drakeEffects(this.input(p.backdrop, p.under, p.above));
  }
  scene() {
    const P3 = this.cooked();
    return { rig: P3.hidden ? null : P3.r, form: P3.form, heat: P3.heat, t: this.T, white: P3.flash, over: P3.overAll, shadow: P3.shadow };
  }
  // ——— для проверки ———
  bodies() {
    this.bare();
    const st = this.step, P3 = figure(this.sample, st.clip, this.time(), false, true), at2 = this.spot(P3, this.time());
    mapRig(P3.r, at2.pt, at2.k);
    if (!this.low) settle(P3.r);
    if (P3.hidden) return [];
    return [{ prims: solids(P3.r, (t) => ["\u0442\u0435\u043B\u043E", "\u0448\u0435\u044F", "\u0433\u043E\u043B\u043E\u0432\u0430", "\u0445\u0432\u043E\u0441\u0442", "\u0440\u0443\u043A\u0430\u041B", "\u0440\u0443\u043A\u0430\u041F", "\u043A\u0438\u0441\u0442\u044C\u041B", "\u043A\u0438\u0441\u0442\u044C\u041F", "\u043D\u043E\u0433\u0430\u041B", "\u043D\u043E\u0433\u0430\u041F", "\u0441\u0442\u043E\u043F\u0430\u041B", "\u0441\u0442\u043E\u043F\u0430\u041F", "\u043A\u0440\u044B\u043B\u043E\u041B", "\u043A\u0440\u044B\u043B\u043E\u041F"].includes(t) ? t : null), ink: [5, 6, 22] }];
  }
  marks() {
    const { P: P3 } = this.bare(), o = {};
    for (const n2 of ["head", "body", "handL", "handR", "tailTip"]) o[n2] = P3.j[n2] ?? P3.j.body;
    return o;
  }
  feet() {
    const c2 = this.step.clip;
    const { P: P3 } = this.bare();
    return ["footL", "footR"].map((n2) => {
      const p = P3.j[n2] ?? P3.j.floor;
      return [p[0], p[1], this.leap || c2 === "sleep_in" || c2 === "sleep_out" ? 99 : Math.max(0, p[2] - 2.6)];
    });
  }
  back() {
  }
};

// works/zenit/src/stage.ts
var HOT2 = [[150, 40, 20], [236, 110, 24], [255, 190, 70], [255, 236, 170], [255, 255, 255]];
var place = null;
var lay = new Px();
var sh = new Shade();
function scenery(px2, t) {
  place ??= new Place();
  px2.z.fill(1e9);
  place.paint(px2, t, CALM);
}
function compose2(S5, px2, mode = "full", parts = []) {
  const Q = S5.scene();
  look(Q.form, Q.heat, Q.t);
  sh.build(Q.rig ? [Q.rig] : []);
  const tint = Q.white > 0.02 ? (c2) => {
    const l = c2[0] * 0.3 + c2[1] * 0.5 + c2[2] * 0.2, e2 = HOT2[l < 26 ? 0 : l < 60 ? 1 : l < 110 ? 2 : l < 170 ? 3 : 4], w = Math.min(1, Q.white);
    return [c2[0] + (e2[0] - c2[0]) * w, c2[1] + (e2[1] - c2[1]) * w, c2[2] + (e2[2] - c2[2]) * w];
  } : void 0;
  const bodies = (to) => {
    to.obj.fill(0);
    if (Q.rig) {
      to.z.fill(1e9);
      paintRig(to, Q.rig, 1, { out: INK, inner: 1.7 }, sh, tint);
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
  place ??= new Place();
  px2.z.fill(1e9);
  px2.obj.fill(0);
  place.paint(px2, S5.T % ROUND, S5.heaven);
  const fl = place.floor, d = px2.data;
  const mk = () => {
    const p = new Pen(px2);
    p.floor = (i) => fl[i] === 1;
    const y = S5.depth;
    p.hide = (i) => place.deep[i] > y;
    return p;
  }, backdrop = mk(), under = mk(), above = mk();
  above.mute = true;
  S5.effects({ backdrop, under, above });
  above.mute = false;
  backdrop.mute = under.mute = true;
  if (Q.rig && Q.shadow) {
    for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) {
      const o = i * 4;
      d[o] *= SHADE[0];
      d[o + 1] *= SHADE[1];
      d[o + 2] *= SHADE[2];
    }
  }
  const dp = place.deep, n2 = parts.length, part = (y) => parts[n2 > 1 ? (y >> 2) % n2 : 0], hero = () => {
    const to = new Uint32Array(d.buffer, d.byteOffset, W * H);
    for (let y = 0; y < H; y++) {
      const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H);
      for (let i = y * W, e2 = i + W; i < e2; i++) if (p.obj[i] && (dp[i] < -1e8 || p.z[i] < (dp[i] - CAM[1]) / RAY[i * 3 + 1])) {
        to[i] = from[i];
        px2.obj[i] = p.obj[i];
      }
    }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (px2.obj[i]) continue;
      for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const k = (y + v) * W + x + u, p = part(y + v);
        if (p.obj[k] && p.ol[k * 3] > 150) {
          const o = i * 4, g = p.ol[k * 3] / 640;
          for (let c2 = 0; c2 < 3; c2++) d[o + c2] += (p.data[k * 4 + c2] - d[o + c2]) * g;
          break;
        }
      }
    }
  };
  if (Q.over) {
    S5.effects({ backdrop, under, above });
    hero();
  } else {
    hero();
    S5.effects({ backdrop, under, above });
  }
}

// works/zenit/src/painting.ts
var two = (f3) => ["\u041B", "\u041F"].flatMap(f3);
var joined = [["\u0442\u0435\u043B\u043E", "\u0448\u0435\u044F"], ["\u0442\u0435\u043B\u043E", "\u0445\u0432\u043E\u0441\u0442"], ["\u0448\u0435\u044F", "\u0433\u043E\u043B\u043E\u0432\u0430"], ["\u0448\u0435\u044F", "\u0445\u0432\u043E\u0441\u0442"], ["\u043A\u0440\u044B\u043B\u043E\u041B", "\u043A\u0440\u044B\u043B\u043E\u041F"], ...two((s2) => [["\u0442\u0435\u043B\u043E", "\u043D\u043E\u0433\u0430" + s2], ["\u0445\u0432\u043E\u0441\u0442", "\u043D\u043E\u0433\u0430" + s2], ["\u0442\u0435\u043B\u043E", "\u0440\u0443\u043A\u0430" + s2], ["\u0440\u0443\u043A\u0430" + s2, "\u043A\u0438\u0441\u0442\u044C" + s2], ["\u043D\u043E\u0433\u0430" + s2, "\u0441\u0442\u043E\u043F\u0430" + s2], ["\u0442\u0435\u043B\u043E", "\u043A\u0440\u044B\u043B\u043E" + s2], ["\u0448\u0435\u044F", "\u0440\u0443\u043A\u0430" + s2]])];
var painting_default = { title: "\u0417\u0435\u043D\u0438\u0442", create: (seed2) => new Zenit(seed2), joined, loop: { sec: ROUND, n: 1, paint: scenery }, compose: (s2, px2, m = "full", p = []) => compose2(s2, px2, m, p) };

// tools/studio/roblox.ts
var art = painting_default;
var compose3 = art.compose ?? compose;
var [min, fps, seed] = process.argv.slice(2, 5).map(Number);
var dir = process.argv[5];
var player = process.argv[6];
if (W % 4) throw new Error("\u0448\u0438\u0440\u0438\u043D\u0430 \u0445\u043E\u043B\u0441\u0442\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0434\u0435\u043B\u0438\u0442\u044C\u0441\u044F \u043D\u0430 4");
if (24 % fps) throw new Error("\u043A/\u0441: 24, 12 \u0438\u043B\u0438 8");
var N2 = W * H;
var step = 24 / fps;
var CH = 2 * fps;
var s = art.create(seed);
var px = new Px();
var LT = art.loop ? art.loop.sec * 24 : step;
var LF = LT / step;
if (LT % (2 * 24) && art.loop) throw new Error("\u043A\u0440\u0443\u0433 \u0444\u043E\u043D\u0430 \u2014 \u0447\u0451\u0442\u043D\u043E\u0435 \u0447\u0438\u0441\u043B\u043E \u0441\u0435\u043A\u0443\u043D\u0434");
var FINE = 6e3;
var ids = /* @__PURE__ */ new Map();
var seen = [];
var pack2 = () => {
  const f3 = new Uint16Array(N2);
  for (let k = 0, o = 0; k < N2; k++, o += 4) {
    const c2 = px.data[o] << 16 | px.data[o + 1] << 8 | px.data[o + 2];
    let i = ids.get(c2);
    if (i === void 0) {
      if (seen.length < FINE) {
        i = seen.length;
        seen.push(c2);
      } else {
        const d = c2 & 16316664 | 263172;
        i = ids.get(d);
        if (i === void 0) {
          i = seen.length;
          ids.set(d, i);
          seen.push(d);
        }
      }
      ids.set(c2, i);
    }
    f3[k] = i;
  }
  return f3;
};
if (!isMainThread) {
  const { frames, pokes } = workerData;
  let n2 = 0;
  for (const at2 of frames) {
    while (n2 < at2) {
      if (pokes.includes(n2)) s.poke?.([0, 0, 0]);
      s.tick();
      n2++;
    }
    compose3(s, px);
    const f3 = pack2();
    parentPort.postMessage({ at: at2, f: f3 }, [f3.buffer]);
  }
  parentPort.postMessage({ seen });
} else await main();
async function main() {
  const loops = [];
  for (let k = 0; art.loop && k < art.loop.n; k++) loops.push(Array.from({ length: LF }, (_, i) => {
    px.z.fill(1e9);
    px.obj.fill(0);
    art.loop.paint(px, i * step / 24, k);
    return pack2();
  }));
  const takes = [], warn = [], pokes = [], none = new Uint16Array(0);
  let n2 = 0, from = null, apart = 0, where = "";
  const go2 = (t) => {
    s.tick();
    n2++;
    if (!t) return;
    if (n2 % step === 0) {
      const [dx, dy] = s.shift ?? [0, 0];
      t.f.push({ at: n2, f: none, c: [], dx, dy, flash: Math.round((s.flash ?? 0) * 255) });
    }
    if (!t.name.split(", ").includes(s.now)) t.name += (t.name ? ", " : "") + s.now;
  };
  const meet = () => {
    if (n2 % LT) throw new Error(`\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u043F\u043E\u0437\u0430 \u043D\u0435 \u043D\u0430 \u0441\u0442\u044B\u043A\u0435 \u043A\u0440\u0443\u0433\u0430 \u0444\u043E\u043D\u0430: \u0442\u0430\u043A\u0442 ${n2}, \u043A\u0440\u0443\u0433 ${LT}`);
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
      pokes.push(n2);
      s.poke?.([0, 0, 0]);
    }
    for (let i = 0; i < cap * 24; i++) {
      go2(t);
      if (i >= 48 && s.home) {
        meet();
        return t;
      }
    }
    return null;
  };
  if (s.home === void 0) {
    while (n2 < 72 || n2 % LT) go2();
    const t = { tap: false, name: "", f: [] };
    for (let i = 0; i < min * 60 * 24 || n2 % LT; i++) go2(t);
    takes.push(t);
    warn.push("\u0443 \u043A\u0430\u0440\u0442\u0438\u043D\u044B \u043D\u0435\u0442 home: \u0432 \u0438\u0433\u0440\u0435 \u043E\u0434\u0438\u043D \u0438 \u0442\u043E\u0442 \u0436\u0435 \u043A\u0443\u0441\u043E\u043A \u043F\u043E \u043A\u0440\u0443\u0433\u0443, \u0430 \u043D\u0435 \u0436\u0438\u0432\u0430\u044F \u0436\u0438\u0437\u043D\u044C");
  } else {
    while (!s.home && n2 < 24 * 120) go2();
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
    const all = takes.flatMap((t) => t.f), by = new Map(all.map((q) => [q.at, q])), K3 = Math.max(1, Math.min(8, cpus().length));
    await Promise.all(Array.from({ length: K3 }, (_, k) => new Promise((done, fail) => {
      const mine = all.filter((_2, i) => Math.floor(i / CH) % K3 === k), w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { frames: mine.map((q) => q.at), pokes } });
      w.on("error", fail);
      w.on("message", (m) => {
        if ("at" in m) {
          by.get(m.at).f = m.f;
          return;
        }
        const c2 = m.seen.map((v) => {
          let i = ids.get(v);
          if (i === void 0) {
            i = seen.length;
            ids.set(v, i);
            seen.push(v);
          }
          return i;
        });
        for (const q of mine) q.c = c2;
        done();
      });
    })));
  }
  const use = seen.map(() => 0);
  for (const l of loops) for (const f3 of l) for (let k = 0; k < N2; k++) use[f3[k]]++;
  for (const t of takes) for (const q of t.f) for (let k = 0; k < N2; k++) use[q.c[q.f[k]]]++;
  const gap = (a, b) => ((a >> 16) - (b >> 16)) ** 2 + ((a >> 8 & 255) - (b >> 8 & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
  const order = seen.map((_, i) => i).sort((a, b) => use[b] - use[a]), to = new Uint8Array(seen.length);
  let far = 0, tot = 0;
  const pick = () => {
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
      for (let c2 = 0; c2 < M3; c2++) {
        let win = 0;
        for (let i = 0, k = c2 * M3; i < M3; i++, k++) if (D2[k] < off[i]) win += (off[i] - D2[k]) * sum[i];
        if (win > best) {
          best = win;
          b = c2;
        }
      }
      out.push(id3[b]);
      for (let i = 0; i < M3; i++) off[i] = Math.min(off[i], D2[b * M3 + i]);
    }
    return out;
  };
  const pal = seen.length > 255 ? pick() : order;
  pal.forEach((c2, i) => to[c2] = i + 1);
  for (const c2 of order) {
    tot += use[c2];
    if (to[c2]) continue;
    let b = 0, bd = 1e9;
    pal.forEach((t, i) => {
      const d = gap(seen[c2], seen[t]);
      if (d < bd) {
        bd = d;
        b = i;
      }
    });
    to[c2] = b + 1;
    if (bd > 300) far += use[c2];
  }
  if (far > tot * 2e-3) warn.push(`\u0446\u0432\u0435\u0442\u043E\u0432 ${seen.length}, \u0432\u043B\u0435\u0437\u0430\u0435\u0442 255: \u0437\u0430\u043C\u0435\u0442\u043D\u043E \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u043E\u0441\u044C ${(100 * far / tot).toFixed(1)}% \u0442\u043E\u0447\u0435\u043A`);
  const palette = Buffer.alloc(1024);
  palette[3] = 255;
  pal.forEach((c2, i) => palette.set([seen[c2] >> 16, seen[c2] >> 8 & 255, seen[c2] & 255, 255], i * 4 + 4));
  const esc = (t) => t.replace(/[&<>]/g, (c2) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c2]);
  let ref = 0;
  const items = [], PART = 19e4;
  const mod = (name, src) => `<Item class="ModuleScript" referent="R${ref++}"><Properties><string name="Name">${name}</string><ProtectedString name="Source">${esc(src)}</ProtectedString></Properties></Item>`;
  const squeeze = promisify(zstdCompress);
  let busy = 0;
  const line2 = [];
  const press = async (b) => {
    if (busy >= 4) await new Promise((go3) => line2.push(go3));
    else busy++;
    try {
      return await squeeze(b, { params: { [constants.ZSTD_c_compressionLevel]: 19, [constants.ZSTD_c_windowLog]: 23 } });
    } finally {
      const next = line2.shift();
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
  const put = (b, at2, f3, c2) => {
    for (let k = 0; k < N2; k++) b[at2 + k] = to[c2 ? c2[f3[k]] : f3[k]];
  };
  let base = 0, bytes = 0, frames = 0, shown = 0;
  const flat2 = loops.map((l) => {
    const b = Buffer.alloc(l.length * N2);
    l.forEach((f3, i) => put(b, i * N2, f3));
    return b;
  });
  const loopSpec = (await Promise.all(flat2.map(press))).map((b) => {
    const [d, z] = store(b);
    base += z;
    return d;
  });
  const chunksOf = (t) => {
    const out = [];
    for (let i = 0; i < t.f.length; i += CH) {
      const part = t.f.slice(i, i + CH), b = Buffer.alloc(part.length * (N2 + 4)), body = part.length * 4;
      part.forEach((q, j) => {
        const at2 = body + j * N2;
        put(b, at2, q.f, q.c);
        let best = 0, same = -1;
        flat2.forEach((l, k) => {
          const o = (i + j + 1) % LF * N2;
          let c2 = 0;
          for (let x = 0; x < N2; x++) if (l[o + x] === b[at2 + x]) c2++;
          if (c2 > same) {
            same = c2;
            best = k;
          }
        });
        if (flat2.length) {
          const o = (i + j + 1) % LF * N2, l = flat2[best];
          for (let x = 0; x < N2; x++) if (l[o + x] === b[at2 + x]) {
            b[at2 + x] = 0;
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
    const parts = chunksOf(t), zs = await Promise.all(parts.map((c2) => press(c2.b))), chunks = [];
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
	loopFrames = ${flat2.length ? LF : 1}, loops = { ${loopSpec.join(", ")} },
	takes = {
${spec.join("\n")}
	},
}`;
  const id2 = dir.replace(/\/out$/, "").split("/").at(-1), file = join(dir, `${id2}.rbxmx`);
  writeFileSync(file, `<roblox version="4"><Item class="Folder" referent="ROOT"><Properties><string name="Name">${id2}</string></Properties>${mod("Player", readFileSync(player, "utf8"))}${mod("Info", info)}<Item class="Folder" referent="DATA"><Properties><string name="Name">Data</string></Properties>${items.join("")}</Item></Item></roblox>`);
  if (process.env.STUDIO_DUMP) writeFileSync(process.env.STUDIO_DUMP, Buffer.concat(takes.flatMap((t) => t.f.map((q) => {
    const b = Buffer.alloc(N2 * 4), light = q.flash / 255;
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
      const c2 = to[q.c[q.f[Math.min(H - 1, Math.max(0, y + q.dy)) * W + Math.min(W - 1, Math.max(0, x + q.dx))]]] * 4;
      for (let i = 0; i < 3; i++) {
        const v = palette[c2 + i];
        b[k * 4 + i] = q.flash ? Math.floor(v + (255 - v) * light + 0.5) : v;
      }
      b[k * 4 + 3] = 255;
    }
    return b;
  }))));
  const mb = (b) => b / 1048576, sec = frames / fps, rate = mb(bytes) / sec * 60;
  console.log(`${file}
${sec.toFixed(0)} \u0441, ${takes.filter((t) => !t.tap).length} \u043A\u0443\u0441\u043A\u043E\u0432${takes.some((t) => t.tap) ? " \u0438 \u043A\u0430\u0441\u0430\u043D\u0438\u0435" : ""}, ${fps} \u043A/\u0441, \u0446\u0432\u0435\u0442\u043E\u0432 ${seen.length}; \u0432\u0435\u0441\u0438\u0442 ${mb(bytes + base).toFixed(1)} \u041C\u0411: \u0444\u043E\u043D ${mb(base).toFixed(1)} \u043E\u0434\u0438\u043D \u0440\u0430\u0437, \u043C\u0438\u043D\u0443\u0442\u0430 ${rate.toFixed(1)} \u041C\u0411${flat2.length ? `; \u0444\u043E\u043D\u043E\u043C \u0437\u0430\u043A\u0440\u044B\u0442\u043E ${(100 * shown / frames / N2).toFixed(0)}% \u044D\u043A\u0440\u0430\u043D\u0430` : ""}`);
  if (rate > 4) warn.push("\u0442\u044F\u0436\u0435\u043B\u043E: \u0431\u043E\u043B\u044C\u0448\u0435 4 \u041C\u0411 \u043D\u0430 \u043C\u0438\u043D\u0443\u0442\u0443. \u0412\u0435\u0441\u0438\u0442 \u0442\u043E, \u0447\u0442\u043E \u0448\u0435\u0432\u0435\u043B\u0438\u0442\u0441\u044F: \u043A\u0430\u0447\u0430\u043D\u0438\u0435 \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D \u043A\u043B\u0430\u0434\u0438 \u0432 loop, \u0442\u0440\u044F\u0441\u043A\u0443 \u0438 \u0432\u0441\u043F\u044B\u0448\u043A\u0443 \u2014 \u0432 shift \u0438 flash");
  for (const w of warn) console.log("\u26A0 " + w);
}
