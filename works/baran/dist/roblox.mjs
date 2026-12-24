// tools/studio/roblox.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { cpus as cpus2 } from "node:os";
import { join } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { isMainThread, parentPort as parentPort2, Worker as Worker2, workerData as workerData2 } from "node:worker_threads";

// works/baran/src/look.ts
var LOOK = {
  w: 480,
  h: 408,
  tilt: 0.25,
  dist: 380,
  zoom: 800,
  target: [0, 0, 44],
  cy: 236,
  light: [-0.5, 0.62, 0.8],
  steps: [-0.28, 0.24, 0.76],
  edge: 7
};

// works/baran/engine/math.ts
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
var inv = (m2, d) => [dot(d, m2.f), dot(d, m2.s), dot(d, m2.u)];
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

// works/baran/engine/camera.ts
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

// works/baran/engine/shapes.ts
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
  const m2 = p.m;
  const f = dx * m2.f[0] + dy * m2.f[1] + dz * m2.f[2];
  const s2 = dx * m2.s[0] + dy * m2.s[1] + dz * m2.s[2];
  const u = dx * m2.u[0] + dy * m2.u[1] + dz * m2.u[2];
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

// works/baran/engine/draw.ts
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
    const m2 = p.m, r = p.r;
    a[o + 5] = 0;
    for (let i = 0; i < 3; i++) {
      a[o + 6 + i] = m2.f[i] / r[0];
      a[o + 9 + i] = m2.s[i] / r[1];
      a[o + 12 + i] = m2.u[i] / r[2];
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
function draw(px2, prims, id2, outline, sm3, mask, side = 0) {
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
      let near = false;
      for (let n = 0; n < 40 && nr < fr2; n++) {
        const d = map(CAM[0] + cr[0] * nr, CAM[1] + cr[1] * nr, CAM[2] + cr[2] * nr), w = nr * (TS * 0.74 / ZM);
        if (d < w + 0.3) {
          near = true;
          break;
        }
        nr += d - w;
      }
      if (!near) continue;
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
          const m2 = list[nearI];
          const e = 0.8;
          const a = map(p[0] + e, p[1] - e, p[2] - e), b = map(p[0] - e, p[1] - e, p[2] + e);
          const c = map(p[0] - e, p[1] + e, p[2] - e), g = map(p[0] + e, p[1] + e, p[2] + e);
          const n = norm([a - b - c + g, -a - b + c + g, -a + b - c + g]);
          px2.z[i] = t;
          px2.obj[i] = id2;
          let ramp = m2.mat;
          let flat = null;
          if (m2.dec) {
            const q = m2.m ? inv(m2.m, sub(p, m2.c)) : p;
            const res = m2.dec(q, n, p);
            if (res) {
              if (typeof res[0] === "number") flat = res;
              else ramp = res;
            }
          }
          let col;
          if (flat) col = flat;
          else {
            let l = dot(n, L);
            if (m2.flat) l = -dot(n, r) * 1.3 - 0.2;
            else if (l > 0) {
              const o2 = add(p, n, 2.4);
              if (sm3 && sm3.hit(o2[0], o2[1], o2[2], 2.6)) l = Math.min(l, 0.05);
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
      const me = px2.obj[i], near = src[i] - (me ? thr : 0), other = src[i] - (me ? 0.8 : 0);
      let best = -1, bz = 1e9;
      if (x > 0 && px2.obj[i - 1] && src[i - 1] < bz && src[i - 1] < (px2.obj[i - 1] === me ? near : other)) {
        best = i - 1;
        bz = src[best];
      }
      if (x < W - 1 && px2.obj[i + 1] && src[i + 1] < bz && src[i + 1] < (px2.obj[i + 1] === me ? near : other)) {
        best = i + 1;
        bz = src[best];
      }
      if (y > 0 && px2.obj[i - W] && src[i - W] < bz && src[i - W] < (px2.obj[i - W] === me ? near : other)) {
        best = i - W;
        bz = src[best];
      }
      if (y < H - 1 && px2.obj[i + W] && src[i + W] < bz && src[i + W] < (px2.obj[i + W] === me ? near : other)) {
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
function shadows(px2, sm3, mul2, dark2, mask, side = 0) {
  for (let i = 0; i < W * H; i++) {
    if (mask && mask[i] !== side) continue;
    const gx = GND[i * 2];
    if (gx !== gx || !sm3.hit(gx, GND[i * 2 + 1], 0.1, 0.5)) continue;
    dark2[i] = 1;
    const d = i * 4;
    px2.data[d] *= mul2[0];
    px2.data[d + 1] *= mul2[1];
    px2.data[d + 2] *= mul2[2];
  }
}

// works/baran/engine/light.ts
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

// works/baran/engine/frame.ts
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

// works/baran/engine/move.ts
var Springs = class {
  constructor(def) {
    this.def = def;
    this.keys = Object.keys(def);
    for (const k of this.keys) {
      this.to[k] = this.now[k] = def[k][0];
      this.v[k] = 0;
    }
  }
  to = {};
  now = {};
  v = {};
  keys;
  /** Вернуть цели к покою. */
  rest() {
    for (const k of this.keys) this.to[k] = this.def[k][0];
  }
  /** Толкнуть: мгновенная скорость, дальше гасит пружина. */
  hit(k, v) {
    this.v[k] += v;
  }
  step(dt) {
    const h = dt / 2;
    for (const k of this.keys) {
      const [, f, z] = this.def[k];
      for (let i = 0; i < 2; i++) {
        this.v[k] += ((this.to[k] - this.now[k]) * f * f - this.v[k] * 2 * z * f) * h;
        this.now[k] += this.v[k] * h;
      }
    }
  }
};

// works/baran/engine/rig.ts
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
    const o = this.o, F2 = this.f, S4 = this.s, U2 = this.u;
    return [o[0] + F2[0] * f + S4[0] * s2 + U2[0] * u, o[1] + F2[1] * f + S4[1] * s2 + U2[1] * u, o[2] + F2[2] * f + S4[2] * s2 + U2[2] * u];
  }
  v(f, s2, u) {
    const F2 = this.f, S4 = this.s, U2 = this.u;
    return [F2[0] * f + S4[0] * s2 + U2[0] * u, F2[1] * f + S4[1] * s2 + U2[1] * u, F2[2] * f + S4[2] * s2 + U2[2] * u];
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
var lin = (a, k, b, m2 = 0) => b ? [a[0] * k + b[0] * m2, a[1] * k + b[1] * m2, a[2] * k + b[2] * m2] : [a[0] * k, a[1] * k, a[2] * k];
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
  ell(F2, c, r, m2, cut) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: F2.p(c[0], c[1], c[2]), a: [lin(F2.f, r[0]), lin(F2.s, r[1]), lin(F2.u, r[2])], m: m2, cut });
    return this;
  }
  ball(c, r, m2) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c, a: [[r, 0, 0], [0, r, 0], [0, 0, r]], m: m2 });
    return this;
  }
  cap(a, b, r0, r1, m2, ref) {
    if (!this.dry) this.prims.push({ k: 1, t: this.tag, a, b, r0, r1, m: m2, ref: ref ?? this.face });
    return this;
  }
  /** Грань. nn — нормали углов: тогда соседние грани светятся плавно, как ткань. two — изнанка. */
  poly(pts, m2, bias = 0, nn, two, uv, g) {
    if (pts.length >= 3 && !this.dry && !this.thin) this.prims.push({ k: 2, t: this.tag, pts, m: m2, bias, nn, two, uv, g });
    return this;
  }
  /** Номер цельной поверхности: между её гранями линий нет. */
  skin = 0;
  spike(b, d, l, w, m2, n = 4, tw = 0) {
    const D2 = norm(d), ref = Math.abs(D2[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], e1 = norm(cross(D2, ref)), e2 = cross(D2, e1), tip = add(b, D2, l), ring = [];
    for (let i = 0; i < n; i++) {
      const a = tw + i / n * Math.PI * 2;
      ring.push(add(add(b, e1, Math.cos(a) * w), e2, Math.sin(a) * w));
    }
    for (let i = 0; i < n; i++) this.poly([ring[i], ring[(i + 1) % n], tip], m2);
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
      const l = p.a.map(len), m2 = { f: norm(p.a[0]), s: norm(p.a[1]), u: norm(p.a[2]) };
      if (Math.max(...l) > 0.3) out.push({ t: 0, c: p.c, br: Math.max(...l), k: 0, mat, m: m2, r: l, g });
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
  let X02 = W, Y02 = H, X1 = -1, Y1 = -1;
  const n0 = BAND.n, mine = (y) => n0 < 2 || (y >> 2) % n0 === BAND.k, row = (y) => n0 < 2 || mine(y) || mine(y - 1) || mine(y + 1);
  const shade = (m2, n, q, p, fu, fv, sd2, back) => {
    const g = m2.glow ?? 0;
    let l = dot(n, L) + (m2.bias ?? 0) + back;
    if (g < 0.5 && l > -0.1 && sh2?.hit(p[0] + n[0] * 0.7, p[1] + n[1] * 0.7, p[2] + n[2] * 0.7, 1.6)) l = Math.min(l * 0.55 + 0.02, 0.36);
    if (m2.pat) {
      const c = m2.pat(q, l, n);
      if (c) return c;
    }
    const T2 = m2.alt?.(q, p) ?? m2.T;
    if (m2.flat !== void 0) return T2[m2.flat];
    if (m2.fur) l += lock(fu / m2.fur, fv / (m2.fur * 0.72), sd2) * 0.46;
    else if (m2.grain) l += (hs(Math.floor(fu / m2.grain), Math.floor(fv / m2.grain) + sd2) - 0.5) * 0.34;
    if (m2.spec && l > 0.5 && dot(n, HALF) > 0.965) return [255, 255, 255];
    if (m2.rim) {
      const e = -dot(n, camF);
      if (e < 0.4 && n[0] * -0.5 + n[1] * -0.45 + n[2] * 0.74 > 0.52) return m2.rim;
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
      const [A, B, C] = q.a, c = project(q.c), K = c[3] * 1.06;
      if (c[2] < 8) return;
      const ex = Math.hypot(A[0], B[0], C[0]) * K + 1, ey = Math.hypot(dot(A, UP), dot(B, UP), dot(C, UP)) * K + 1, x0 = Math.max(0, Math.floor(c[0] - ex)), x1 = Math.min(W - 1, Math.ceil(c[0] + ex)), y0 = Math.max(0, Math.floor(c[1] - ey)), y1 = Math.min(H - 1, Math.ceil(c[1] + ey));
      if (x0 > x1 || y0 > y1) return;
      const ia = 1 / (dot(A, A) || 1e-9), ib = 1 / (dot(B, B) || 1e-9), ic = 1 / (dot(C, C) || 1e-9), o = add(CAM, q.c, -1), oa = dot(o, A) * ia, ob = dot(o, B) * ib, oc = dot(o, C) * ic, cc = oa * oa + ob * ob + oc * oc - 1, la = 1 / Math.sqrt(ia), lb = 1 / Math.sqrt(ib), lc = 1 / Math.sqrt(ic), g = q.m.glow ?? 0;
      for (let y = y0; y <= y1; y++) if (row(y)) for (let x = x0; x <= x1; x++) {
        const i = y * W + x, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], da = (r0 * A[0] + r1 * A[1] + r2 * A[2]) * ia, db = (r0 * B[0] + r1 * B[1] + r2 * B[2]) * ib, dc = (r0 * C[0] + r1 * C[1] + r2 * C[2]) * ic;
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
        P2[0] = CAM[0] + r0 * t;
        P2[1] = CAM[1] + r1 * t;
        P2[2] = CAM[2] + r2 * t;
        if (clip !== void 0 && P2[2] < clip || gone && gone(P2)) continue;
        let n = norm([Q[0] * A[0] * ia + Q[1] * B[0] * ib + Q[2] * C[0] * ic, Q[0] * A[1] * ia + Q[1] * B[1] * ib + Q[2] * C[1] * ic, Q[0] * A[2] * ia + Q[1] * B[2] * ib + Q[2] * C[2] * ic]);
        if (bk) n = [-n[0], -n[1], -n[2]];
        const an = q.m.fur || q.m.grain ? Math.atan2(Q[1], Q[0]) : 0;
        put(i, t, k, shade(q.m, n, Q, P2, -Math.asin(Q[2] < -1 ? -1 : Q[2] > 1 ? 1 : Q[2]) * lc, an * (la + lb) * 0.5 * Math.sqrt(Math.max(0.08, 1 - Q[2] * Q[2])), k % 97, bk), g, P2);
      }
      X02 = Math.min(X02, x0);
      X1 = Math.max(X1, x1);
      Y02 = Math.min(Y02, y0);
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
        let Q = [t, 0, 0], ang = 0;
        if (need) {
          Q = [t, dot(n, s2), dot(n, f)];
          ang = Math.atan2(Q[1], Q[2]);
        }
        put(i, T2, k, shade(q.m, n, Q, P2, t * ln, ang * rm, k % 97, 0), g, P2);
      }
      X02 = Math.min(X02, x0);
      X1 = Math.max(X1, x1);
      Y02 = Math.min(Y02, y0);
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
      const m2 = !face && q.two ? q.two : q.m, sg = face ? 1 : -1, bk = !face && !q.nn && !q.two ? -0.1 : 0, g = m2.glow ?? 0, s2 = p.map((v) => project(v));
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
          let nn = sg > 0 ? n : [-n[0], -n[1], -n[2]];
          if (wn) {
            const a = 1 - uu - vv;
            nn = norm([(wn[0][0] * a + wn[1][0] * uu + wn[2][0] * vv) * sg, (wn[0][1] * a + wn[1][1] * uu + wn[2][1] * vv) * sg, (wn[0][2] * a + wn[1][2] * uu + wn[2][2] * vv) * sg]);
          }
          const w0 = 1 - uu - vv, uv = q.uv, fu = uv ? uv[0][0] * w0 + uv[j][0] * uu + uv[j + 1][0] * vv : P2[2], fv = uv ? uv[0][1] * w0 + uv[j][1] * uu + uv[j + 1][1] * vv : P2[0];
          put(i, t, q.g ? 2e4 + q.g : k, shade(m2, nn, uv ? [fu, fv, 0] : [P2[0], P2[1], P2[2]], P2, fu, fv, 1, bk), g, P2);
          if (x < X02) X02 = x;
          if (x > X1) X1 = x;
          if (y < Y02) Y02 = y;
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
          if (x < X02) X02 = x;
          if (x > X1) X1 = x;
          if (y < Y02) Y02 = y;
          if (y > Y1) Y1 = y;
        }
      }
    }
  });
  if (X1 < X02) return;
  X02 = Math.max(0, X02 - 1);
  Y02 = Math.max(0, Y02 - 1);
  X1 = Math.min(W - 1, X1 + 1);
  Y1 = Math.min(H - 1, Y1 + 1);
  const matOf = (k) => k >= 2e4 ? skinM[k - 2e4] : mats[k];
  const thr = ink.inner ?? 2.2, O = ink.out;
  ow.fill(0);
  for (let y = Y02; y <= Y1; y++) if (mine(y)) for (let x = X02; x <= X1; x++) {
    const i = y * W + x, me = id[i];
    let near = 1e9, nk = -1, op = -1;
    if (x > 0 && zb[i - 1] < near) {
      near = zb[i - 1];
      nk = id[i - 1];
      op = x < W - 1 ? i + 1 : -1;
    }
    if (x < W - 1 && zb[i + 1] < near) {
      near = zb[i + 1];
      nk = id[i + 1];
      op = x > 0 ? i - 1 : -1;
    }
    if (y > 0 && zb[i - W] < near) {
      near = zb[i - W];
      nk = id[i - W];
      op = y < H - 1 ? i + W : -1;
    }
    if (y < H - 1 && zb[i + W] < near) {
      near = zb[i + W];
      nk = id[i + W];
      op = y > 0 ? i - W : -1;
    }
    if (me < 0) {
      if (nk >= 0 && gl[i] === 0) {
        const m3 = matOf(nk);
        if (!m3?.soft && !(m3 === null || (m3.glow ?? 0) > 0.75) && near < px2.z[i]) ow[i] = 1;
      }
      continue;
    }
    if (ink.lines === 0) continue;
    if (nk < 0 || nk === me && zb[i] - near < thr) continue;
    if (nk === me && op >= 0 && id[op] === me && Math.abs(zb[op] - 2 * zb[i] + near) < Math.max(0.6, (zb[i] - near) * 0.35)) continue;
    const m2 = matOf(me), a = matOf(nk);
    if (!m2 || !a || m2.soft || a.soft || (m2.glow ?? 0) > 0.6 || (a.glow ?? 0) > 0.6) continue;
    const dz = zb[i] - near;
    if (dz >= thr) ow[i] = 2;
    else if (a.low !== void 0 && dz >= a.low) ow[i] = 3;
  }
  for (let y = Y02; y <= Y1; y++) if (mine(y)) for (let x = X02; x <= X1; x++) {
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

// works/baran/engine/palette.ts
var P = (s2) => s2.split(" ").map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
var FAMILY = {
  \u0430\u043B\u044B\u0439: P("#380e27 #760138 #b1053d #de3b47 #fe9d84 #fee1d1"),
  \u043A\u043E\u0440\u0430\u043B\u043B: P("#380f23 #7b2133 #bd4138 #ef7048 #feb58b #fee6ce"),
  \u044F\u043D\u0442\u0430\u0440\u044C: P("#39101d #812e22 #c45e06 #f4992a #fec97e #fbebc9"),
  \u0437\u043E\u043B\u043E\u0442\u043E: P("#391118 #853d15 #c37e03 #f3c443 #f9de8a #f7f0ce"),
  \u0442\u0440\u0430\u0432\u0430: P("#002532 #03564c #1d8e45 #89b645 #c2d887 #ebefcd"),
  \u0438\u0437\u0443\u043C\u0440\u0443\u0434: P("#002437 #034c50 #007965 #33a36d #99d19d #dfefd4"),
  \u0431\u0438\u0440\u044E\u0437\u0430: P("#0d2235 #004e62 #0c7e86 #2bada7 #8bd8cd #d4f2ea"),
  \u043B\u0430\u0437\u0443\u0440\u044C: P("#141f39 #154673 #0572a7 #259ed1 #7fd1ee #cef1f8"),
  \u0441\u0438\u043D\u044C: P("#191b41 #273178 #324bad #4469d1 #81b5fe #d2e9fe"),
  \u0444\u0438\u0430\u043B\u043A\u0430: P("#21193f #422b75 #6641a9 #885fce #caa3f4 #f3ddfe"),
  \u043F\u0438\u043E\u043D: P("#34102f #6d1e58 #a8357f #d85ba2 #ffa3c0 #fde1e3"),
  \u0434\u0435\u0440\u0435\u0432\u043E: P("#311720 #56312f #7e4d3c #9e6e50 #d1b095 #f0e5d7"),
  \u043A\u0430\u043C\u0435\u043D\u044C: P("#1e1d35 #3d3d4e #5d5d75 #7d7d98 #b4bace #e3e8f0"),
  \u043A\u043E\u0441\u0442\u044C: P("#32171c #614b43 #9a826c #cdbb9e #e4d8c2 #f2eee4")
};
var NIGHT = [19, 13, 41];
var WHITE = [252, 250, 241];
var ton = (f, from = 1) => FAMILY[f].slice(from, from + 5);
var hue = (f, k) => FAMILY[f][k];
var mixRGB = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// works/baran/src/actor.ts
var Actor = class {
  constructor(seed2, def, round = 4) {
    this.def = def;
    this.round = round;
    this.s = new Springs(def);
    this.rnd = rng(seed2);
  }
  T = 0;
  n = 0;
  now = "\u0441\u0442\u043E\u0438\u0442";
  log = ["0.0 \u0441\u0442\u043E\u0438\u0442"];
  home = true;
  s;
  rnd;
  next = null;
  g = null;
  w = 0;
  past = [];
  get p() {
    return this.s.now;
  }
  go(k) {
    Object.assign(this.s.to, k);
  }
  set(k) {
    Object.assign(this.s.to, k);
    Object.assign(this.s.now, k);
    for (const i in k) this.s.v[i] = 0;
  }
  hit(k, v) {
    this.s.hit(k, v);
  }
  rest(...k) {
    if (!k.length) this.s.rest();
    else for (const i of k) this.s.to[i] = this.def[i][0];
  }
  chance(p) {
    return this.rnd() < p;
  }
  start(a) {
    this.begin(a);
  }
  poke(_p) {
    if (this.now === "\u0441\u0442\u043E\u0438\u0442") this.next = this.onPoke;
  }
  onPoke = "";
  begin(a) {
    this.now = a;
    this.log.push(`${this.T.toFixed(1)} ${a}`);
    this.g = this.acts[a][1]();
    this.w = 0;
    this.home = false;
    this.past.push(a);
    if (this.past.length > 2) this.past.shift();
  }
  choose() {
    if (this.next) {
      const a = this.next;
      this.next = null;
      return a;
    }
    const L2 = Object.entries(this.acts).filter(([k]) => !this.past.includes(k) || k === "\u0441\u0442\u043E\u0438\u0442"), sum = L2.reduce((a, [, v]) => a + v[0], 0);
    let x = this.rnd() * sum;
    for (const [k, v] of L2) if ((x -= v[0]) < 0) return k;
    return L2[0][0];
  }
  /** Каждый такт: то, что живёт само (снаряды, капли). */
  always(_dt) {
  }
  /** Всё улеглось кроме пружин? */
  calm() {
    return true;
  }
  tick() {
    this.n++;
    this.T = this.n / 24;
    const dt = 1 / 24;
    if (this.home) this.begin(this.choose());
    this.home = false;
    this.s.step(dt);
    this.always(dt);
    if (this.g) {
      if (this.w > 0) this.w--;
      else {
        const r = this.g.next();
        if (r.done) {
          this.g = null;
          this.s.rest();
        } else this.w = Math.max(0, Math.round(r.value * 24) - 1);
      }
    } else if (this.n % Math.round(this.round * 24) === 0 && this.calm()) {
      let m2 = 0;
      for (const k in this.def) m2 = Math.max(m2, Math.abs(this.s.now[k] - this.def[k][0]) + Math.abs(this.s.v[k]) * 0.1);
      if (m2 < 0.06) {
        for (const k in this.def) {
          this.s.now[k] = this.def[k][0];
          this.s.v[k] = 0;
        }
        this.home = true;
      }
    }
  }
  back() {
  }
};

// works/baran/src/gait.ts
var smoothstep = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
var wrap = (x) => (x % 1 + 1) % 1;
var quadOffsets = (lag = 0.25) => ({ hindL: 0, foreL: lag, hindR: 0.5, foreR: 0.5 + lag });
function quadFoot(phase, leg, stride, duty = 0.75, lag = 0.25) {
  const w = wrap(phase - quadOffsets(lag)[leg]);
  if (w < duty) return { forward: stride * (0.5 - w / duty), lift: 0, planted: true, swing: 0 };
  const u = (w - duty) / (1 - duty);
  return { forward: stride * (-0.5 + smoothstep(Math.max(0, Math.min(1, (u - 0.12) / 0.68)))), lift: Math.sin(Math.PI * u) ** 2, planted: false, swing: u };
}

// works/baran/engine/body.ts
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var spline = (P2, t) => {
  const x = clamp(t, 0, 0.999999) * (P2.length - 1), i = Math.floor(x), a = x - i, b = a * a, c = b * a, p = P2[Math.max(0, i - 1)], q = P2[i], u = P2[i + 1], v = P2[Math.min(P2.length - 1, i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * q[k] + (u[k] - p[k]) * a + (2 * p[k] - 5 * q[k] + 4 * u[k] - v[k]) * b + (3 * q[k] - p[k] - 3 * u[k] + v[k]) * c));
};
var num = (P2, t) => {
  const x = clamp(t, 0, 0.999999) * (P2.length - 1), i = Math.floor(x), a = x - i, p = P2[Math.max(0, i - 1)], q = P2[i], u = P2[i + 1], v = P2[Math.min(P2.length - 1, i + 2)];
  return 0.5 * (2 * q + (u - p) * a + (2 * p - 5 * q + 4 * u - v) * a * a + (3 * q - p - 3 * u + v) * a * a * a);
};
var TAU = Math.PI * 2;
function hide(r, K, o) {
  if (r.dry || r.thin) return (t) => ({ p: K[Math.round(clamp(t) * (K.length - 1))].c, n: [0, 0, 1], d: [1, 0, 0] });
  const n = o.n ?? 18, m2 = o.m ?? (K.length - 1) * 4, g = ++r.skin, C = K.map((k) => k.c), S4 = K.map((k) => k.s), F2 = K.map((k) => k.f), w = K.map((k) => k.w), fa = K.map((k) => k.a), fb = K.map((k) => k.b), e = K.map((k) => k.e ?? 2);
  let ct = -1, c = C[0], s2 = S4[0], f = F2[0], wt = 0, at0 = 0, bt = 0, ex = 1;
  const at2 = (t, a) => {
    if (t !== ct) {
      ct = t;
      c = spline(C, t);
      s2 = spline(S4, t);
      f = spline(F2, t);
      wt = num(w, t);
      at0 = num(fa, t);
      bt = num(fb, t);
      ex = 2 / num(e, t);
    }
    const ca = Math.cos(a), sa = Math.sin(a), k = 1 + (o.bump?.(t, a) ?? 0), x = Math.sign(ca) * Math.pow(Math.abs(ca), ex) * wt * k, y = Math.sign(sa) * Math.pow(Math.abs(sa), ex) * (sa > 0 ? at0 : bt) * k;
    return [c[0] + s2[0] * x + f[0] * y, c[1] + s2[1] * x + f[1] * y, c[2] + s2[2] * x + f[2] * y];
  };
  const G = [], N3 = [], L2 = [0], per = [];
  for (let i = 0; i <= m2; i++) {
    G.push(Array.from({ length: n }, (_, j) => at2(i / m2, j / n * TAU)));
    if (i) L2.push(L2[i - 1] + Math.hypot(...sub(spline(C, i / m2), spline(C, (i - 1) / m2))));
    per.push(num(w, i / m2) + (num(fa, i / m2) + num(fb, i / m2)) / 2);
  }
  for (let i = 0; i <= m2; i++) {
    const c2 = spline(C, i / m2);
    N3.push(G[i].map((_, j) => {
      const u = sub(G[Math.min(m2, i + 1)][j], G[Math.max(0, i - 1)][j]), v = sub(G[i][(j + 1) % n], G[i][(j + n - 1) % n]);
      let q = cross(v, u);
      if (dot(q, sub(G[i][j], c2)) < 0) q = mul(q, -1);
      return norm(q);
    }));
  }
  const width = Math.max(...per);
  for (let i = 0; i < m2; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, M2 = typeof o.mat === "function" ? o.mat((i + 0.5) / m2, (j + 0.5) / n * TAU) : o.mat, v = (q) => q / n * TAU * width * 0.5;
    r.poly([G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]], M2, 0, [N3[i][j], N3[i][k], N3[i + 1][k], N3[i + 1][j]], o.two, [[L2[i], v(j)], [L2[i], v(j + 1)], [L2[i + 1], v(j + 1)], [L2[i + 1], v(j)]], g);
  }
  for (const [on, i, sg] of [[o.cap0, 0, -1], [o.cap1, m2, 1]]) if (on) {
    const d = norm(mul(sub(spline(C, 1 * (i ? 1 : 0.02)), spline(C, i ? 0.98 : 0)), sg)), M2 = typeof o.mat === "function" ? o.mat(i ? 1 : 0, 1) : o.mat;
    r.poly(G[i], M2, 0, G[i].map((_, j) => norm(add(N3[i][j], d, 1))), void 0, G[i].map((q) => [q[0], q[1]]), g);
  }
  return (t, a, out = 0) => {
    const p = at2(t, a), q = sub(at2(t, a + 0.05), at2(t, a - 0.05)), d = sub(at2(Math.min(1, t + 0.02), a), at2(Math.max(0, t - 0.02), a));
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

// works/baran/src/kit.ts
var TAU2 = Math.PI * 2;
var sat = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
var sm2 = (x) => x * x * (3 - 2 * x);
var hash = (a, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
};
var nz = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = sm2(x - i), v = sm2(y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
var pick = (R, v, x, y, k = 0.7) => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * k), 0, R.length - 1)];
function frame(o, fwd, up) {
  const f = norm(fwd);
  let s2 = cross(up, f);
  if (len(s2) < 1e-4) s2 = cross([0, 0, 1], f);
  if (len(s2) < 1e-4) s2 = cross([1, 0, 0], f);
  s2 = norm(s2);
  return new F3(o, f, s2, norm(cross(f, s2)));
}
function lathe(r, F2, prof, mat, o = {}) {
  return hide(r, prof.map(([z, w]) => ({ c: F2.p(0, 0, z), s: F2.s, f: F2.f, w: w * (o.kx ?? 1), a: w, b: w, e: o.e })), { ...o, n: o.n ?? 20, m: o.m ?? (prof.length - 1) * 2, mat });
}
function curve(r, Q, w0, w1, m2) {
  for (let i = 1; i < Q.length; i++) r.cap(Q[i - 1], Q[i], w0 + (w1 - w0) * (i - 1) / (Q.length - 1), w0 + (w1 - w0) * i / (Q.length - 1), m2);
}
var smoothLine = (Q, n) => Array.from({ length: n + 1 }, (_, i) => spline(Q, i / n));
function box(r, F2, a, b, m2, top) {
  const c = (i, j, k) => F2.p(i ? b[0] : a[0], j ? b[1] : a[1], k ? b[2] : a[2]), L2 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = (A, B, C, D2, w, h, M2) => r.poly([A, B, C, D2], M2, 0, void 0, void 0, [[0, 0], [w, 0], [w, h], [0, h]]);
  q(c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), c(1, 0, 1), L2[1], L2[2], m2);
  q(c(0, 1, 0), c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), L2[1], L2[2], m2);
  q(c(1, 1, 0), c(0, 1, 0), c(0, 1, 1), c(1, 1, 1), L2[0], L2[2], m2);
  q(c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1), L2[0], L2[2], m2);
  q(c(1, 0, 1), c(1, 1, 1), c(0, 1, 1), c(0, 0, 1), L2[1], L2[0], top ?? m2);
  q(c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), c(1, 0, 0), L2[1], L2[0], m2);
}
var S = 2;
var EYE = [CAM[0] / S, CAM[1] / S, CAM[2] / S];

// works/baran/src/skin.ts
var INK = NIGHT;
var at = (f, k) => f === "\u0431\u0435\u043B\u044B\u0439" ? WHITE : hue(f, k);
var mixed = (...q) => q.map(([f, k]) => at(f, k));
var T = {
  storm: [hue("\u0441\u0438\u043D\u044C", 0), hue("\u0441\u0438\u043D\u044C", 1), mixRGB(hue("\u0441\u0438\u043D\u044C", 1), hue("\u0441\u0438\u043D\u044C", 2), 0.6), mixRGB(hue("\u0441\u0438\u043D\u044C", 2), hue("\u0441\u0438\u043D\u044C", 3), 0.35), hue("\u0441\u0438\u043D\u044C", 3)],
  blush: mixed(["\u043A\u043E\u0440\u0430\u043B\u043B", 3], ["\u043A\u043E\u0440\u0430\u043B\u043B", 4], ["\u043A\u043E\u0440\u0430\u043B\u043B", 5], ["\u043A\u043E\u0440\u0430\u043B\u043B", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  calm: mixed(["\u0441\u0438\u043D\u044C", 4], ["\u043B\u0430\u0437\u0443\u0440\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  face: mixed(["\u0444\u0438\u0430\u043B\u043A\u0430", 1], ["\u0434\u0435\u0440\u0435\u0432\u043E", 3], ["\u0434\u0435\u0440\u0435\u0432\u043E", 4], ["\u043A\u043E\u0441\u0442\u044C", 4], ["\u043A\u043E\u0441\u0442\u044C", 5]),
  blaze: mixed(["\u0434\u0435\u0440\u0435\u0432\u043E", 4], ["\u043A\u043E\u0441\u0442\u044C", 4], ["\u043A\u043E\u0441\u0442\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  leg: mixed(["\u0441\u0438\u043D\u044C", 0], ["\u0441\u0438\u043D\u044C", 1], ["\u0444\u0438\u0430\u043B\u043A\u0430", 1], ["\u0444\u0438\u0430\u043B\u043A\u0430", 2], ["\u0444\u0438\u0430\u043B\u043A\u0430", 4]),
  hoof: mixed(["\u0430\u043B\u044B\u0439", 0], ["\u0430\u043B\u044B\u0439", 0], ["\u044F\u043D\u0442\u0430\u0440\u044C", 1], ["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 4]),
  horn: mixed(["\u044F\u043D\u0442\u0430\u0440\u044C", 1], ["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 3], ["\u0437\u043E\u043B\u043E\u0442\u043E", 3], ["\u0437\u043E\u043B\u043E\u0442\u043E", 5]),
  hornd: mixed(["\u0444\u0438\u0430\u043B\u043A\u0430", 0], ["\u0430\u043B\u044B\u0439", 0], ["\u0430\u043B\u044B\u0439", 1], ["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 4]),
  eye: mixed(["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 3], ["\u0437\u043E\u043B\u043E\u0442\u043E", 3], ["\u0437\u043E\u043B\u043E\u0442\u043E", 4], ["\u0437\u043E\u043B\u043E\u0442\u043E", 5]),
  nose: mixed(["\u0444\u0438\u0430\u043B\u043A\u0430", 0], ["\u0444\u0438\u0430\u043B\u043A\u0430", 1], ["\u0430\u043B\u044B\u0439", 1], ["\u0430\u043B\u044B\u0439", 3], ["\u0430\u043B\u044B\u0439", 5]),
  mouth: mixed(["\u0430\u043B\u044B\u0439", 0], ["\u0430\u043B\u044B\u0439", 1], ["\u0430\u043B\u044B\u0439", 2], ["\u0430\u043B\u044B\u0439", 2]),
  tong: mixed(["\u0430\u043B\u044B\u0439", 2], ["\u0430\u043B\u044B\u0439", 3], ["\u0430\u043B\u044B\u0439", 4], ["\u0430\u043B\u044B\u0439", 4], ["\u0430\u043B\u044B\u0439", 5]),
  wht: mixed(["\u043A\u0430\u043C\u0435\u043D\u044C", 4], ["\u043A\u0430\u043C\u0435\u043D\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  skin: mixed(["\u043A\u043E\u0440\u0430\u043B\u043B", 1], ["\u043A\u043E\u0440\u0430\u043B\u043B", 2], ["\u043A\u043E\u0440\u0430\u043B\u043B", 3], ["\u043A\u043E\u0440\u0430\u043B\u043B", 4], ["\u043A\u043E\u0440\u0430\u043B\u043B", 5]),
  tig: mixed(["\u044F\u043D\u0442\u0430\u0440\u044C", 1], ["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 2], ["\u044F\u043D\u0442\u0430\u0440\u044C", 3], ["\u044F\u043D\u0442\u0430\u0440\u044C", 4]),
  red: mixed(["\u0430\u043B\u044B\u0439", 0], ["\u0430\u043B\u044B\u0439", 1], ["\u0430\u043B\u044B\u0439", 2], ["\u0430\u043B\u044B\u0439", 3], ["\u0430\u043B\u044B\u0439", 4]),
  gold: ton("\u0437\u043E\u043B\u043E\u0442\u043E"),
  brz: mixed(["\u0441\u0438\u043D\u044C", 0], ["\u043B\u0430\u0437\u0443\u0440\u044C", 1], ["\u0431\u0438\u0440\u044E\u0437\u0430", 2], ["\u0431\u0438\u0440\u044E\u0437\u0430", 3], ["\u0431\u0438\u0440\u044E\u0437\u0430", 5]),
  rope: mixed(["\u0434\u0435\u0440\u0435\u0432\u043E", 1], ["\u0434\u0435\u0440\u0435\u0432\u043E", 3], ["\u043A\u043E\u0441\u0442\u044C", 3], ["\u043A\u043E\u0441\u0442\u044C", 4], ["\u043A\u043E\u0441\u0442\u044C", 5]),
  pap: mixed(["\u043A\u0430\u043C\u0435\u043D\u044C", 4], ["\u043A\u0430\u043C\u0435\u043D\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  lamb: mixed(["\u0441\u0438\u043D\u044C", 4], ["\u043B\u0430\u0437\u0443\u0440\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  bolt: mixed(["\u043B\u0430\u0437\u0443\u0440\u044C", 2], ["\u043B\u0430\u0437\u0443\u0440\u044C", 3], ["\u043B\u0430\u0437\u0443\u0440\u044C", 4], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]),
  soot: mixed(["\u0441\u0438\u043D\u044C", 0], ["\u0441\u0438\u043D\u044C", 0], ["\u0444\u0438\u0430\u043B\u043A\u0430", 0], ["\u0444\u0438\u0430\u043B\u043A\u0430", 1], ["\u0444\u0438\u0430\u043B\u043A\u0430", 2]),
  wood: ton("\u0434\u0435\u0440\u0435\u0432\u043E", 0),
  pine: mixed(["\u0441\u0438\u043D\u044C", 0], ["\u043B\u0430\u0437\u0443\u0440\u044C", 1], ["\u0431\u0438\u0440\u044E\u0437\u0430", 1], ["\u0431\u0438\u0440\u044E\u0437\u0430", 2], ["\u0431\u0438\u0440\u044E\u0437\u0430", 4])
};
var m = (t, o = {}) => ({ T: t, ...o });
var W2 = WHITE;
var M = { ink: m([INK, INK, INK, INK]), face: m(T.face), soot: m(T.soot), blush: m(T.blush), blaze: m(T.blaze), leg: m(T.leg), hoof: m(T.hoof, { spec: true }), horn: m(T.horn, { spec: true }), hornd: m(T.hornd, { spec: true }), eye: m(T.eye, { glow: 0.6 }), nose: m(T.nose, { spec: true }), mouth: m(T.mouth), tong: m(T.tong), wht: m(T.wht), skin: m(T.skin), tig: m(T.tig), red: m(T.red, { spec: true }), gold: m(T.gold, { spec: true }), rope: m(T.rope), pap: m(T.pap), bolt: m(T.bolt, { glow: 1 }), wood: m(T.wood), pine: m(T.pine), pure: m([W2, W2, W2, W2]), lid: m(T.face, { bias: -0.25 }), beard: m(T.storm, { bias: 0.1 }) };
var cache = /* @__PURE__ */ new Map();
function cloud(k, dir2 = 1, bias = 0, pal = [T.storm, T.calm]) {
  const n = Math.round(Math.max(0, Math.min(1, k)) * 8), id2 = `${n}|${dir2}|${bias.toFixed(1)}|${pal[0][0][0]}`;
  let q = cache.get(id2);
  if (q) return q;
  const u = n / 8, L2 = pal[0].map((c, i) => [0, 1, 2].map((j) => Math.round(mix(c[j], pal[1][i][j], u)))), hi = u < 0.45 ? u < 0.2 ? [hue("\u0441\u0438\u043D\u044C", 2), hue("\u0441\u0438\u043D\u044C", 3), hue("\u0441\u0438\u043D\u044C", 4), hue("\u043B\u0430\u0437\u0443\u0440\u044C", 4), hue("\u043B\u0430\u0437\u0443\u0440\u044C", 5)] : [L2[2], L2[3], L2[4], L2[4], WHITE] : [L2[0], L2[0], L2[0], L2[1], L2[1]];
  q = { T: L2, bias, alt: (p) => {
    const r = Math.acos(Math.max(-1, Math.min(1, p[0]))) / (Math.PI / 2), a = Math.atan2(p[2], p[1]) / TAU2 * dir2, s2 = a + r * 2.1;
    return r > 0.05 && r < 0.8 && s2 - Math.floor(s2) < 0.21 ? hi : null;
  } };
  cache.set(id2, q);
  return q;
}
var seam = (m2, N3) => {
  const D2 = [m2.T[0], m2.T[0], m2.T[0], m2.T[1], m2.T[1]];
  return { ...m2, alt: (q, p) => {
    for (const { c, r } of N3) {
      const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
      if (Math.sqrt(x * x + y * y + z * z) < r + 1.15) return D2;
    }
    return m2.alt?.(q, p) ?? null;
  } };
};

// works/baran/src/scene.ts
var ROUND = 4;
var WALL = -90;
var EDGE = -56;
var BELL = [47, -34, 45];
var GOLD = [mixRGB(hue("\u0437\u043E\u043B\u043E\u0442\u043E", 2), hue("\u0437\u043E\u043B\u043E\u0442\u043E", 3), 0.55), hue("\u0437\u043E\u043B\u043E\u0442\u043E", 3), mixRGB(hue("\u0437\u043E\u043B\u043E\u0442\u043E", 3), hue("\u0437\u043E\u043B\u043E\u0442\u043E", 4), 0.5), hue("\u0437\u043E\u043B\u043E\u0442\u043E", 4)];
var CL = mixed(["\u043A\u0430\u043C\u0435\u043D\u044C", 4], ["\u043A\u0430\u043C\u0435\u043D\u044C", 5], ["\u0431\u0435\u043B\u044B\u0439", 5], ["\u0431\u0435\u043B\u044B\u0439", 5]);
var RK = mixed(["\u0441\u0438\u043D\u044C", 0], ["\u0441\u0438\u043D\u044C", 1], ["\u043B\u0430\u0437\u0443\u0440\u044C", 1], ["\u043B\u0430\u0437\u0443\u0440\u044C", 2], ["\u043B\u0430\u0437\u0443\u0440\u044C", 3]);
var DK = [hue("\u0434\u0435\u0440\u0435\u0432\u043E", 2), mixRGB(hue("\u0434\u0435\u0440\u0435\u0432\u043E", 2), hue("\u0434\u0435\u0440\u0435\u0432\u043E", 3), 0.6), hue("\u0434\u0435\u0440\u0435\u0432\u043E", 3), mixRGB(hue("\u0434\u0435\u0440\u0435\u0432\u043E", 3), hue("\u0434\u0435\u0440\u0435\u0432\u043E", 4), 0.5)];
var SEAM = hue("\u0434\u0435\u0440\u0435\u0432\u043E", 1);
var BANK = [[-66, 14, 11, 0], [-50, 11, 9, 1], [-82, 20, 12, 0], [70, 12, 12, 1], [54, 9, 8, 0], [86, 18, 12, 1], [-30, 4, 7, 0], [30, 3, 7, 1], [-14, 1, 6, 1], [12, 0, 6, 0], [-44, 82, 8, 0], [-56, 86, 9, 1], [-34, 87, 7, 1], [60, 90, 9, 0], [74, 86, 8, 1], [47, 93, 7, 1]];
var ISLE = [[-49, 50, 17, 1], [8, 73, 10, 0.6], [54, 57, 15, 0.9]];
function spot(x, y, r) {
  if (r[2] < 0) {
    const t2 = -EYE[2] / r[2], p = [EYE[0] + r[0] * t2, EYE[1] + r[1] * t2, 0];
    if (p[1] > EDGE) {
      if (p[1] < EDGE + 2.2) return [t2, p[1] < EDGE + 0.6 ? INK : T.red[2], true];
      const w = 9.6, k = Math.floor(p[1] / w), v2 = p[1] / w - k, L2 = 46, u0 = (p[0] + hash(k, 3) * L2 * 3) / L2, c = Math.floor(u0), u2 = u0 - c;
      if (v2 < 0.075 || u2 < 0.012) return [t2, SEAM, true];
      const n2 = Math.min(u2, 1 - u2) * L2, g2 = Math.hypot(n2 - 2.4, (Math.abs(v2 - 0.5) - 0.26) * w);
      if (g2 < 0.8) return [t2, g2 < 0.5 ? T.gold[3] : INK, true];
      const gr = Math.sin(p[1] * 2.6 + 3.2 * nz(p[0] * 0.05 + k * 9, v2 * 2.4) + c * 3), kn = Math.hypot((u2 - hash(k, c)) * L2 * 0.55, (v2 - 0.5) * w);
      if (kn < 3.2 && hash(c, k + 7) > 0.55) return [t2, Math.floor(kn * 1.5) & 1 ? DK[0] : DK[2], true];
      if (gr > 0.86) return [t2, DK[0], true];
      {
        const X2 = (p[0] - 2) / 32, Y = (p[1] - 8) / 32, q = Math.hypot(X2, Y);
        if (q < 1 && nz(p[0] * 0.35, p[1] * 0.9) < 0.87 && gr < 0.8) {
          let on = q > 0.88 && q < 0.96;
          for (let i = 0; i < 3; i++) {
            const a2 = i / 3 * TAU2 + 0.5;
            if (Math.hypot(X2 - Math.cos(a2) * 0.4, Y - Math.sin(a2) * 0.4) < 0.2) on = true;
            const w2 = ((Math.atan2(Y, X2) - a2) % TAU2 + TAU2) % TAU2 / 1.75;
            if (w2 < 1 && Math.abs(q - mix(0.52, 0.74, w2)) < 0.085 * (1 - w2) + 0.012) on = true;
          }
          if (on) return [t2, pick([T.red[1], hue("\u0430\u043B\u044B\u0439", 2), hue("\u043A\u043E\u0440\u0430\u043B\u043B", 2)], 0.7 + hash(k, c + 5) * 1.2, x, y, 0.3), true];
        }
      }
      return [t2, pick(DK, 1.35 + hash(k, c + 5) * 1.3 + (v2 < 0.2 ? 0.8 : 0) + (nz(p[0] / 9, p[1] / 3) - 0.5) * 0.9, x, y, 0.2), true];
    }
  }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t;
  {
    let best = -9, id2 = 0, bx = 0, bz = 0, br = 1;
    for (const [i, [cx, cz, q, d]] of BANK.entries()) {
      const e = q - Math.hypot(X - cx, (Z - cz) * 1.12);
      if (e > best) {
        best = e;
        id2 = d;
        bx = X - cx;
        bz = Z - cz;
        br = q;
      }
    }
    if (best > 0) {
      if (best < 0.8) return [t, INK, false];
      const a2 = Math.atan2(bz, bx) / TAU2 * (id2 ? 1 : -1), s2 = a2 + Math.hypot(bx, bz) / br * 1.7;
      if (s2 - Math.floor(s2) < 0.13 && best > 1.4) return [t, CL[0], false];
      return [t, bz < -br * 0.3 ? CL[1] : CL[2], false];
    }
  }
  for (const [cx, cz, w, k] of ISLE) {
    const u2 = (X - cx) / w, d = cz - Z, top = cz + 2.6 * k * Math.sin(u2 * 3 + cx) * (1 - u2 * u2);
    for (const [px2, h] of [[-0.55, 9], [0.1, 12], [0.55, 7]]) {
      const q = X - cx - px2 * w, z = (Z - top) / (h * k);
      if (z > 0 && z < 1 && Math.abs(q) < 0.55 * k + 0.2) return [t, INK, false];
      for (const [o, e, a2] of [[0.5, 3.4, -0.8], [0.72, 4.4, 1], [0.98, 3.2, -0.2]]) {
        const f = Math.hypot((q - a2 * k) / (e * k), (Z - top - o * h * k) / (1.7 * k));
        if (f < 1) return [t, f > 0.72 ? INK : Z - top - o * h * k > 0.1 ? T.pine[3] : T.pine[2], false];
      }
    }
    if (Math.abs(u2) < 1 && Z < top && d < 34 * k * (1 - Math.abs(u2) ** 1.4) + 3 * Math.sin(X * 0.9) * k) {
      const e = 34 * k * (1 - Math.abs(u2) ** 1.4) + 3 * Math.sin(X * 0.9) * k - d;
      if (e < 0.9 || top - Z < 0.7) return [t, INK, false];
      if (top - Z < 3 * k) return [t, T.pine[3], false];
      const f = Math.abs(u2 + 0.28 - 0.02 * Math.sin(Z)) * w;
      if (f < 1.5 * k) return [t, CL[3], false];
      const g2 = (X * 0.8 + d * 0.45 * Math.sign(u2) + 3 * nz(X * 0.2, Z * 0.12)) / (4.6 * k), fr2 = g2 - Math.floor(g2);
      if (fr2 < 0.14) return [t, INK, false];
      return [t, RK[Math.max(0, Math.min(4, Math.floor(4.6 - d / (34 * k) * 4.4 + (fr2 < 0.45 ? 0.7 : -0.3))))], false];
    }
  }
  const g = 13.5, a = Math.floor(X / g + 100.3), b = Math.floor(Z / g + 0.15), u = X / g + 100.3 - a, v = Z / g + 0.15 - b;
  if (u < 0.05 || v < 0.05) return [t, GOLD[3], false];
  const n = nz(X * 0.5, Z * 0.5);
  if (n > 0.86) return [t, GOLD[0], false];
  return [t, pick(GOLD, 1 + hash(a, b) * 1.25 + (nz(X / 9, Z / 9) - 0.5) * 1.1, x, y, 0.35), false];
}
function live(px2, t, st2) {
  const d = new Uint32Array(px2.data.buffer, px2.data.byteOffset, W * H), c = 4294048508;
  for (let i = 0; i < 30; i++) {
    const a = t / ROUND * TAU2 + i * 2.4, x = Math.round(hash(i, 1) * W + Math.sin(a) * 7), y = Math.round(hash(i, 2) * 190 + Math.cos(a) * 5), z = Math.sin(a + i);
    if (z < 0) continue;
    const w = z > 0.7 ? 2 : 1;
    for (let u = -w; u <= w; u++) for (const [p, q] of [[u, 0], [0, u]]) {
      const X = x + p, Y = y + q;
      if (X >= 0 && X < W && Y >= 0 && Y < H && !st2.set[Y * W + X]) d[Y * W + X] = c;
    }
  }
}
var shide = (r, p, k, a) => {
  const c = Math.cos(a), s2 = Math.sin(a);
  let x = 0, z = 0;
  for (let i = 0; i < 4; i++) {
    const e = i & 1 ? 1 : -1, q = (u, v) => add(p, [(u * c - v * s2) * k, 0.6 + i * 0.1, (u * s2 + v * c) * k]);
    r.poly([q(x - 1.5, z), q(x + 1.5, z), q(x + 1.5 + e * 1.3, z - 3.6), q(x - 1.5 + e * 1.3, z - 3.6)], M.pap);
    x += e * 1.6;
    z -= 3.2;
  }
};
var props = (r) => {
  r.skin = 6e3;
  const post = (x, y, h, w = 2.6) => {
    r.cap([x, y, 0], [x, y, h], w, w * 0.94, M.red);
    r.cap([x, y, 0], [x, y, 2.4], w + 0.9, w + 0.7, M.hornd);
    r.ell(new F3([x, y, h + 0.6], [0, 1, 0], [1, 0, 0], [0, 0, 1]), [0, 0, 0], [w + 0.7, w + 0.7, 1.2], M.gold);
    r.ell(new F3([x, y, h + 3], [0, 1, 0], [1, 0, 0], [0, 0, 1]), [0, 0, 0], [w * 0.85, w * 0.85, 2.7], M.gold);
  };
  r.tag = "\u0441\u0442\u043E\u043B\u0431";
  const PX = [-66, -40, -13, 14];
  for (const x of PX) post(x, EDGE + 5, 17);
  r.tag = "\u0432\u0435\u0440\u0451\u0432\u043A\u0430";
  for (let i = 0; i < PX.length; i++) {
    const a = [PX[i], EDGE + 5, 14], b = [PX[i + 1] ?? 34, EDGE + 5, 14], m2 = [(a[0] + b[0]) / 2, EDGE + 5, 8.5], Q = smoothLine([a, m2, b], 22);
    for (let j = 1; j < Q.length; j++) r.cap(Q[j - 1], Q[j], j & 1 ? 1.35 : 1, j & 1 ? 1 : 1.35, M.rope);
    for (const u of [5, 11, 17]) shide(r, add(Q[u], [0, 1.2, -0.6]), 0.62, 0.06 * (u - 11));
  }
  const [bx, by] = BELL;
  r.tag = "\u0432\u043E\u0440\u043E\u0442\u0430";
  for (const s2 of [-1, 1]) post(bx + s2 * 17, by, 50, 3.1);
  const up = (x, z) => [bx + x, by, z];
  curve(r, smoothLine([up(-26, 60), up(-13, 56.6), up(0, 55.6), up(13, 56.6), up(26, 60)], 14), 2.9, 2.9, M.red);
  curve(r, smoothLine([up(-26.5, 63), up(-13, 59.6), up(0, 58.6), up(13, 59.6), up(26.5, 63)], 14), 2.1, 2.1, M.hornd);
  r.cap(up(-19, 47), up(19, 47), 2.2, 2.2, M.red);
  for (const s2 of [-1, 1]) r.ell(new F3(up(s2 * 26.4, 61.4), [0, 1, 0], [1, 0, 0], [0, 0, 1]), [0, 0, 0], [2.2, 2.2, 3.6], M.gold);
  r.tag = "\u043A\u0430\u043D\u0430\u0442";
  for (let i = 0; i < 3; i++) {
    const n = 20;
    for (let j = 0; j < n; j++) {
      const a = j / n * TAU2, b = (j + 1) / n * TAU2, q = 7.6 - i * 0.7;
      r.cap([-55 + Math.cos(a) * q, 15 + Math.sin(a) * q, 1.4 + i * 2.5], [-55 + Math.cos(b) * q, 15 + Math.sin(b) * q, 1.4 + i * 2.5], j & 1 ? 1.5 : 1.25, j & 1 ? 1.25 : 1.5, M.rope);
    }
  }
  r.tag = "\u043E\u0431\u043B\u0430\u0447\u043A\u043E";
  for (const [x, y, k] of [[-58, -24, 1.1], [57, 14, 1.2]]) for (const [a, b, c, q] of [[0, 0, 2.6, 4.6], [6.4, 1, 1.6, 3.2], [-6, 1.6, 1.8, 3.6], [3, 3, 1.2, 2.6], [-1, -3, 4.6, 3.4]]) r.ell(new F3([x + a * k, y + b * k, c * k], [0, 0.96, 0.28], [1, 0, 0], [0, -0.28, 0.96]), [0, 0, 0], [q * 0.8 * k, q * k, q * k], cloud(1, a > 0 ? 1 : -1, 0, [T.storm, T.lamb]));
};

// works/baran/src/guests.ts
function lamb(r, q, t) {
  const k = q.g, z = q.sq, w = 1 / Math.sqrt(z), B = q.F.at(0, 0, 6.2 * k * z);
  r.skin = 3e3;
  r.tag = "\u0431\u0430\u0440\u0430\u0448\u0435\u043A";
  r.hull("\u0431\u0430\u0440\u0430\u0448\u0435\u043A", B.p(-1.5 * k, 0, 0), B.p(1.5 * k, 0, 0), 3.8 * k);
  const pal = [T.storm, T.lamb];
  r.ell(B, [0, 0, 0], [5 * k * w, 4.2 * k * w, 4 * k * z], cloud(1, 1, -0.2, pal));
  for (let i = 0; i < 20; i++) {
    const u = 1 - (i + 0.5) / 20 * 1.8, a = i * 2.4, e = Math.sqrt(1 - u * u), d = [Math.cos(a) * e, Math.sin(a) * e, u], n = norm(B.v(d[0], d[1], d[2])), s2 = (2.1 + hash(i, 3) * 0.8) * k;
    r.ell(frame(B.p(d[0] * 4.6 * k * w, d[1] * 3.9 * k * w, d[2] * 3.7 * k * z), n, [0, 0, 1]), [0, 0, 0], [s2 * 0.8, s2, s2], cloud(1, i & 1 ? 1 : -1, u < -0.3 ? -0.3 : 0, pal));
  }
  r.ell(frame(B.p(-6 * k, 0, 1 * k), B.v(-1, 0, 0.3), B.u), [0, 0, 0], [1.7 * k, 1.8 * k, 1.8 * k], cloud(1, 1, 0, pal));
  r.tag = "\u043D\u043E\u0436\u043A\u0438";
  for (const [f, s2, o] of [[2.4, 1, 0], [2.4, -1, 0.5], [-2.4, 1, 0.5], [-2.4, -1, 0]]) {
    const c = Math.sin((q.walk + o) * TAU2), l = Math.max(0, Math.cos((q.walk + o) * TAU2)) * (q.walk ? 1 : 0);
    r.cap(B.p(f * k, s2 * 2 * k, -2 * k), q.F.p((f + c * 1.6) * k, s2 * 2.2 * k, (0.9 + l * 1.3) * k), 1.15 * k, 0.95 * k, M.leg);
    r.ball(q.F.p((f + 0.3 + c * 1.6) * k, s2 * 2.2 * k, (0.8 + l * 1.3) * k), 1.05 * k, M.hoof);
  }
  r.tag = "\u043C\u043E\u0440\u0434\u043E\u0447\u043A\u0430";
  const H2 = B.at(5.2 * k, 0, 2.4 * k);
  r.ell(H2, [0, 0, 0], [3.2 * k, 3.1 * k, 3.1 * k], M.face);
  r.ell(H2, [2.4 * k, 0, -1 * k], [2.2 * k, 2.2 * k, 1.7 * k], M.blaze);
  r.ell(H2, [4.4 * k, 0, -0.5 * k], [0.6 * k, 0.9 * k, 0.6 * k], M.nose);
  if (q.jaw > 0.1) r.ell(H2, [4 * k, 0, -2 * k], [0.7 * k, 1 * k, 0.9 * q.jaw * k], M.mouth);
  for (const s2 of [1, -1]) {
    const E = H2.at(2.2 * k, s2 * 1.8 * k, 1 * k).turn(s2 * 0.4);
    if (q.lid < 0.5) {
      r.ell(E, [0, 0, 0], [0.9 * k, 1.25 * k, 1.5 * k], M.ink);
      r.ell(E, [0.7 * k, -0.35 * k, 0.55 * k], [0.4 * k, 0.5 * k, 0.55 * k], M.pure);
      r.ell(E, [0.7 * k, 0.4 * k, -0.5 * k], [0.3 * k, 0.28 * k, 0.28 * k], M.pure);
    } else curve(r, [E.p(1 * k, -1 * k, 0), E.p(1.1 * k, 0, -0.5 * k), E.p(1 * k, 1 * k, 0)], 0.3 * k, 0.3 * k, M.ink);
    if (q.brow < -0.1) r.cap(E.p(1.1 * k, -s2 * 1.2 * k, 1.2 * k), E.p(0.9 * k, s2 * 1.3 * k, 2.3 * k), 0.4 * k, 0.3 * k, M.ink);
    r.ell(H2.at(-0.4 * k, s2 * 2.9 * k, 0.8 * k).roll(s2 * (0.5 - q.ear)), [0, s2 * 1.2 * k, 0], [0.9 * k, 1.9 * k, 0.8 * k], M.face);
    r.spike(H2.p(0.2 * k, s2 * 1.5 * k, 2.4 * k), H2.v(0.1, s2 * 0.5, 1), 2.8 * k, 0.85 * k, M.horn, 6);
  }
  for (const [s2, o] of [[0, 0], [1.4, -0.5], [-1.4, -0.4]]) r.ell(frame(H2.p(0.5 * k, s2 * k, (3 + o) * k), H2.v(0.7, 0, 0.7), H2.u), [0, 0, 0], [1.2 * k, 1.5 * k, 1.5 * k], cloud(1, 1, 0.1, pal));
  return H2.o;
}
function bell(r, a, b) {
  const o = [BELL[0], BELL[1], BELL[2]], F2 = new F3(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]).roll(b).pitch(a);
  r.skin = 5e3;
  r.tag = "\u043A\u043E\u043B\u043E\u043A\u043E\u043B";
  r.cap(F2.p(0, 0, 0), F2.p(0, 0, -5), 1.1, 1.1, M.rope);
  const brz = { T: T.brz, spec: true };
  lathe(r, F2, [[-5, 1.5], [-6.4, 5.2], [-8.6, 7.2], [-14, 8.2], [-20, 8.9], [-26, 9.9], [-29, 11], [-30.4, 11.1], [-30.6, 9.4]], (u, w) => u > 0.86 ? M.gold : Math.abs(u - 0.33) < 0.025 || Math.abs(u - 0.7) < 0.025 ? M.gold : u > 0.38 && u < 0.62 && Math.abs(Math.sin(w * 6)) < 0.14 ? M.gold : brz, { n: 40, m: 40, cap0: true, cap1: true });
  for (let i = 0; i < 12; i++) {
    const w = i / 12 * TAU2;
    for (const z of [-10.4, -12.4]) r.ball(F2.p(Math.cos(w) * 7.9, Math.sin(w) * 7.9, z), 0.75, M.gold);
  }
  r.ball(F2.p(0, 0, -30.4), 2.6, M.hornd);
  return F2.p(0, 0, -20);
}
function orb(r, p, k, t) {
  if (k < 0.05) return;
  r.skin = 5400;
  r.tag = "\u043C\u043E\u043B\u043D\u0438\u044F";
  r.ball(p, 2.9 * k, M.bolt);
  r.ball(add(p, [0, 1.6 * k, 0.2]), 2 * k, M.pure);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU2 + t * 9, l = (3.4 + 2.2 * hash(i, Math.floor(t * 12))) * k;
    r.spike(add(p, [Math.cos(a) * 1.9 * k, 0.4, Math.sin(a) * 1.9 * k]), [Math.cos(a + 0.5), 0.1, Math.sin(a + 0.5)], l, 1.25 * k, M.bolt, 4);
  }
}

// works/baran/src/ram.ts
var BODY_H = 20;
var ik = (a, b, l1, l2, pole) => {
  const d = sub(b, a), n = Math.max(0.1, Math.hypot(...d)), m2 = clamp((l1 * l1 - l2 * l2 + n * n) / (2 * n), -l1, l1), h = Math.sqrt(Math.max(0.2, l1 * l1 - m2 * m2)), k = norm(d), q = pole[0] * k[0] + pole[1] * k[1] + pole[2] * k[2];
  return add(add(a, k, m2), norm(add(pole, k, -q)), h);
};
var PUFFS = [];
{
  const n = 34;
  for (let i = 0; i < n; i++) {
    const z = 1 - (i + 0.5) / n * 1.72, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - z * z));
    PUFFS.push({ d: [Math.cos(a) * q, Math.sin(a) * q, z], r: 4.3 + hash(i, 1) * 3.6 - (z < -0.3 ? 1.1 : 0), i });
  }
}
function fleece(r, F2, t, mood, k, spk, sq = 1) {
  if (r.thin) return;
  r.skin = 1500;
  r.tag = "\u0442\u0443\u0447\u0430";
  const RR = [15.5 * k, 11.6 * k, 10.6 * k * sq];
  r.ell(F2, [0, 0, 0], [RR[0] * 0.94, RR[1] * 0.94, RR[2] * 0.92], cloud(mood, 1, -0.4));
  const L2 = PUFFS.map(({ d, r: q, i }) => {
    const br = 1 + 0.035 * Math.sin(t * TAU2 / 4 * (1 + i % 2) + i * 2.1), lift = 0.2 + hash(i, 4) * 2.4 - (q - 6) * 0.35, n = norm(F2.v(d[0] / RR[0], d[1] / RR[1], d[2] / RR[2])), p = add(F2.p(d[0] * RR[0] * 0.92 * br, d[1] * RR[1] * 0.92 * br, d[2] * RR[2] * 0.92 * br), n, lift), z = q * (0.85 + 0.15 * k) * br;
    return { G: frame(p, add(n, [0, 1.15, 0.35]), [0, 0, 1]), z, n, p, d, i };
  });
  for (const e of L2) {
    const { G, z, n, p, d, i } = e, N3 = [];
    for (const o of L2) if (o !== e && Math.hypot(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) < o.z + z) N3.push({ c: o.p.map((v) => v * S), r: o.z * S });
    r.ell(G, [0, 0, 0], [z, z, z], seam(cloud(mood, i & 1 ? 1 : -1, d[2] < -0.25 ? -0.35 : 0), N3));
    if (spk > 0.05) {
      const m2 = cloud(mood, 1, 0.25);
      for (const [a, b] of [[0, 0], [0.5, 0.3], [-0.4, 0.5]]) r.spike(add(p, n, z * 0.4), norm(add(add(n, G.s, a * 1.1), G.u, b)), (5 + hash(i, 9) * 5) * spk, 1.7, m2, 4);
    }
  }
}
function horn(r, H2, s2) {
  const n = 40, Q = [], th0 = 1.35, all = 6.5;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = th0 + u * all, q = mix(9.6, 4.6, u ** 0.85);
    Q.push(H2.p(-3.4 + Math.cos(a) * q, s2 * (3.9 + 8.2 * u ** 0.8 + 2.4 * u * u), -0.6 + Math.sin(a) * q));
  }
  hide(r, bone(Q, Q.map((_, i) => {
    const u = i / n, w = mix(4.3, 0.7, u ** 1.25) * (1 + 0.075 * Math.sin(u * 88));
    return [w, w, w];
  }), H2.v(0, s2, 0)), { n: 18, m: 84, cap0: true, cap1: true, mat: (u) => u > 0.965 ? M.pap : u * 14 % 1 < 0.3 + u * 0.12 ? M.hornd : M.horn });
  return Q[n];
}
function ram(r, A, t) {
  r.skin = 1e3;
  const G = F3.yaw(A.hd, [A.x, A.y, A.z]), L2 = sat(A.lie), br = 1 + 0.015 * Math.sin(t * TAU2 / 2), h = mix(BODY_H - (A.cr + A.rcr) * 4.4, 11.4, L2), k = A.sq, B = G.at(0, 0, h).roll(A.lean).pitch(A.pit + (A.rcr - A.cr) * 8.8 / 21), out = { B, feet: [] }, wo = sat(A.wo);
  r.hull("\u0442\u0435\u043B\u043E", B.p(-7, 0, 0), B.p(7, 0, 0.5), 7.6);
  if (wo > 0.02) {
    r.tag = "\u0442\u0435\u043B\u043E";
    const TB = [[-15, 1, 3, 3, 3], [-13, 1.4, 6.4, 6, 6], [-7, 1.4, 7.4, 7, 7], [-1, 1.4, 6.4, 6.6, 6.8], [5, 1, 7.4, 7.6, 7.6], [10, 1.6, 6.6, 7, 6.6], [13.5, 2.4, 4.6, 5, 5]];
    hide(r, TB.map(([f, z, w, a, d]) => ({ c: B.p(f, 0, z * k), s: B.s, f: B.u, w: w / Math.sqrt(k), a: a * k * br, b: d * k, e: 2.2 })), { n: 40, m: 40, cap0: true, cap1: true, bump: (u, a) => u > 0.52 && u < 0.84 ? 0.035 * Math.sin(u * 70) * sat(1 - Math.abs(Math.sin(a)) * 1.1) : 0, mat: (u, a) => u < 0.46 ? u > 0.4 ? M.red : Math.abs((u * 11 + 0.35 * Math.sin(a * 2) + 9) % 1 - 0.5) < 0.05 + 0.17 * Math.abs(Math.sin(a * 1.5 + Math.floor(u * 11) * 1.9)) ? M.ink : M.tig : M.skin });
    r.ball(B.p(2, 0, -5.8 * k), 0.7, M.leg);
  }
  out.W = wo > 0.02 ? new F3([mix(B.p(-0.5, 0, 2)[0], A.wx, wo), mix(B.p(-0.5, 0, 2)[1], A.wy, wo), mix(B.p(-0.5, 0, 2)[2], A.wz, wo)], B.f, B.s, B.u).roll(A.wr) : B.at(-0.5, 0, 2);
  fleece(r, out.W, t, A.mood, A.pf * A.wk * br, A.spk, k);
  out.top = out.W.p(0, 0, 13);
  r.tag = "\u0445\u0432\u043E\u0441\u0442";
  {
    const p = B.p(-15, 0, 2), q = add(p, B.v(-3.4, A.tw * 2.4, -1.5 + Math.abs(A.tw))), e = add(p, B.v(-5, A.tw * 5, -4.5 + Math.abs(A.tw) * 3));
    r.cap(B.p(-13, 0, 2), q, 2, 1.6, M.skin);
    if (wo < 0.6) {
      r.ell(frame(q, B.v(-1, A.tw, 0), B.u), [0, 0, 0], [3.4, 3.6, 3.6], cloud(A.mood));
      r.ell(frame(e, B.v(-1, A.tw, -0.3), B.u), [0, 0, 0], [2.7, 2.8, 3.2], cloud(A.mood, -1));
    } else r.ball(e, 1.7, M.leg);
  }
  const legs = [["\u043B\u0430\u043F\u0430\u041F\u041B", 8.5, 1, A.af, A.az], ["\u043B\u0430\u043F\u0430\u041F\u041F", 8.5, -1, A.bf, A.bz], ["\u043B\u0430\u043F\u0430\u0417\u041B", -9.5, 1, A.cf, A.cz], ["\u043B\u0430\u043F\u0430\u0417\u041F", -9.5, -1, A.df, A.dz]];
  for (const [tg, f, s2, df, dz] of legs) {
    r.tag = tg;
    const fore = f > 0, hip = B.p(f, s2 * 5.4, -1.5), stand = G.p(f + df + (fore ? 1.2 : -1), s2 * 6.4, 2.8 + dz), stick = B.p(f + (fore ? 4 : -4) + df * 0.4, s2 * (5.6 + (fore ? 3.4 * L2 : 0)), -15.5 + dz * 0.4), fly = sat(A.fly), ft = [0, 1, 2].map((i) => mix(stand[i], stick[i], Math.max(L2, fly)));
    {
      const lo = 2.2 + 2.6 * Math.max(L2, fly);
      if (ft[2] < lo) ft[2] = lo;
    }
    const kn = ik(hip, ft, 8.4, 8.8, G.v(fore ? 0.9 - 0.7 * L2 : -0.9, s2 * (0.25 + (fore ? 1.1 * L2 : 0)), 0));
    {
      const lo = 2 + 1.2 * L2;
      if (kn[2] < lo) kn[2] = lo;
    }
    out.feet.push(ft);
    hide(r, bone(smoothLine([add(hip, B.u, 2), hip, kn, add(ft, sub(kn, ft), 0.12)], 14), Array.from({ length: 15 }, (_, i) => {
      const u = i / 14, w = u < 0.55 ? mix(4.6, 2.3, u / 0.55) : u < 0.7 ? 2.35 : mix(2.2, 1.9, (u - 0.7) / 0.3);
      return [w, w, w];
    }), G.f), { n: 16, m: 20, cap0: true, cap1: true, mat: (u) => wo > 0.3 && u < 0.3 ? fore ? M.skin : M.tig : M.leg });
    r.hull(tg, kn, ft, 1.9);
    const F2 = new F3(ft, G.f, G.s, G.u).pitch(-sat(dz / 7) * 0.8 * (fore ? -1 : 1) + L2 * 0.6), m2 = cloud(A.mood);
    for (const a of [0.4, 2.2, 4, 5.4]) r.ell(frame(F2.p(Math.cos(a) * 1.5, Math.sin(a) * 1.7, 1.3), F2.v(Math.cos(a), Math.sin(a), 0), F2.u), [0, 0, 0], [1.5, 1.7, 1.7], m2);
    for (const e of [1, -1]) r.cap(F2.p(0, e * 1.1, 0), F2.p(2.4, e * 1.35, -1.6), 1.7, 1.15, M.hoof);
  }
  const N0 = B.p(11.5, 0, 4), Fn = new F3(N0, B.f, B.s, B.u).turn(A.nx * 0.45).pitch(A.ny * 0.5 - 0.1), H2 = new F3(Fn.p(9.8 + A.ne, 0, 3.4), Fn.f, Fn.s, Fn.u).turn(A.nx * 0.55).pitch(A.ny * 0.5 + 0.28).roll(A.nr);
  out.H = H2;
  out.c = H2.o;
  out.nose = H2.p(17, 0, -1);
  out.mouth = H2.p(15, 0, -5);
  r.tag = "\u0448\u0435\u044F";
  {
    const Q = smoothLine([B.p(8, 0, 2), N0, H2.p(-2, 0, 0)], 8);
    hide(r, bone(Q, Q.map((_, i) => {
      const w = mix(6.6, 5, i / 8);
      return [w, w, w];
    }), B.u), { n: 22, m: 12, mat: wo > 0.3 ? M.skin : M.leg });
    r.hull("\u0448\u0435\u044F", Q[3], Q[6], 4);
    if (wo < 0.5) for (let i = 0; i < 13; i++) {
      const a = i / 13 * TAU2 + 0.2, C = Fn.at(3.4 + (i & 1) * 2.4, 0, 0.8), n = C.v(0.25, Math.cos(a), Math.sin(a));
      r.ell(frame(C.p(0, Math.cos(a) * 6.4, Math.sin(a) * 6.4), n, [0, 0, 1]), [0, 0, 0], [3, 3.9, 3.9].map((v) => v * (0.7 + 0.3 * A.pf)), cloud(A.mood, i & 1 ? 1 : -1, Math.sin(a) < -0.3 ? -0.3 : 0));
    }
  }
  r.tag = "\u0433\u043E\u043B\u043E\u0432\u0430";
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", H2.p(0, 0, 0), H2.p(11, 0, -0.5), 4.4);
  const HS = [[-6, 1.2, 4.4, 4.4, 4.4], [-2.5, 1.6, 6.8, 6.4, 6], [2, 1.4, 7, 6.6, 5.8], [6, 0.5, 5.9, 6.2, 5], [10, -0.6, 5, 5.2, 4.2], [13.6, -1.6, 4.7, 4, 3.4], [16.4, -2.2, 4.2, 3, 2.6], [17.8, -2.4, 2.9, 2, 1.8]], so = sat(A.soot);
  hide(r, HS.map(([f, z, w, a, d]) => ({ c: H2.p(f, 0, z), s: H2.s, f: H2.u, w, a, b: d, e: 2.3 })), { n: 40, m: 36, cap0: true, cap1: true, bump: (u, a) => 0.012 * Math.sin(a * 6 + u * 20), mat: (u, a) => so > 0.3 && u > 0.3 + 0.05 * Math.sin(a * 7) ? M.soot : Math.sin(a) > 0.84 - u * 0.16 || u > 0.83 ? M.blaze : M.face });
  for (const s2 of [1, -1]) r.ell(H2, [8.6, s2 * (4.9 + A.cheek), -1.8], [2.4, 1.1 + A.cheek * 0.9, 1.9], so > 0.3 ? M.soot : M.blush);
  r.tag = "\u043C\u043E\u0440\u0434\u0430";
  r.ell(H2, [17.4, 0, -1], [1.5, 3.3, 1.9], M.nose);
  for (const s2 of [1, -1]) r.ell(H2, [18.5, s2 * 1.5, -1], [0.6, 0.85, 0.55], M.ink);
  {
    const J = H2.at(3, 0, -4).pitch(sat(A.jaw) * 0.55);
    if (A.jaw > 0.06) {
      r.ell(H2, [11.5, 0, -4.4], [5, 3.6, 1], M.mouth);
      r.ell(J, [10.5 + A.tg * 4, 0, 0.1], [3.8, 2.2, 0.8], M.tong);
    }
    hide(r, [[-1, -0.4, 4.4, 1.3, 1.6], [4, -0.8, 4.4, 1.3, 1.9], [9, -1.1, 3.9, 1.2, 1.7], [12.4, -1.2, 3.2, 1, 1.3], [13.6, -1.1, 2, 0.7, 0.8]].map(([f, z, w, a, d]) => ({ c: J.p(f, 0, z), s: J.s, f: J.u, w, a, b: d, e: 2.3 })), { n: 22, m: 14, cap0: true, cap1: true, mat: so > 0.3 ? M.soot : M.blaze });
    for (const s2 of [1, -1]) curve(r, smoothLine([H2.p(18, s2 * 0.3, -3.6), H2.p(15.8, s2 * 3.9, -4.3), H2.p(12, s2 * 4.9, -4.2 + A.smile * 0.7), H2.p(9, s2 * 5.4, -3.8 + A.smile * 2)], 8), 0.36, 0.3, M.ink);
    if (A.jaw > 0.2) for (const s2 of [1, -1]) r.ell(J, [12.2, s2 * 0.9, 0.7], [0.6, 0.8, 1], M.wht);
    r.tag = "\u0431\u043E\u0440\u043E\u0434\u0430";
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2, p = J.p(9.5 - Math.abs(u) * 1.6, u * 2.4, -2), e = add(p, add(J.v(1.5, u * 0.8, 0), [0, 0, -6.5 + Math.abs(u) * 2.2]));
      curve(r, smoothLine([p, add(p, [0, 0, -3]), e], 5), 1.4, 0.25, M.beard);
    }
  }
  for (const s2 of [1, -1]) {
    r.tag = "\u0433\u043B\u0430\u0437";
    const E = H2.at(5, s2 * 5.1, 3.7).turn(s2 * 0.5).pitch(-0.12), lid = sat(A.lid), w = 3, hh = 3.3;
    r.ell(E, [-0.35, 0, 0], [1.9, w * 1.2, hh * 1.16], M.ink);
    r.ell(E, [0, 0, 0], [1.9, w, hh], M.eye);
    const px2 = clamp(-A.ex * 1.1 - s2 * 0.35, -1.4, 1.4), pz = A.ey * 1.1, fw = 0.98 - 0.13 * (px2 * px2 + pz * pz), pk = A.pup;
    r.ell(E, [fw, px2, pz], [1, 2 * pk, 1.15 * pk], M.ink);
    r.ell(E, [fw + 0.72, px2 - 0.8, pz + 1.15], [0.4, 0.7, 0.7], M.pure);
    r.ell(E, [fw + 0.72, px2 + 0.8, pz - 1], [0.4, 0.34, 0.34], M.pure);
    if (lid > 0.02) {
      const c = 1 - 2 * lid, sl = -s2 * Math.min(0, A.brow) * 0.4;
      r.ell(E, [0.12, 0, 0], [2.3, w * 1.1, hh * 1.1], M.lid, (z) => z[2] < c + sl * z[1]);
      if (lid > 0.6) curve(r, [-0.85, -0.45, 0, 0.45, 0.85].map((u) => E.p(2.42 * Math.sqrt(Math.max(0.05, 1 - u * u - c * c * 0.75)) + 0.1, u * w * 1.02, Math.max(c, -0.62) * hh * 1.1 - (1 - u * u) * 0.6)), 0.34, 0.34, M.ink);
    }
    r.tag = "\u0431\u0440\u043E\u0432\u044C";
    const b = A.brow, I = E.p(1, -s2 * 2.8, 3.7 + b * 1.5 + Math.min(0, b) * 0.7), O = E.p(0.2, s2 * 3.4, 4.3 + b * 0.5 - Math.min(0, b) * 0.9), mid2 = add(E.p(1.3, s2 * 0.2, 5 + b * 1.4), [0, 0, 0]);
    curve(r, smoothLine([I, mid2, O], 7), 1.35, 0.6, M.beard);
  }
  r.tag = "\u0447\u0451\u043B\u043A\u0430";
  if (wo < 0.5) for (const [f, s2, z, q, d] of [[0.5, 0, 9.6, 3.9, 1], [3.6, 1.7, 8.2, 2.7, -1], [3.6, -1.9, 8, 2.6, 1], [-3, 2.2, 8.8, 3.3, -1], [-3, -2.4, 8.7, 3.3, 1]]) r.ell(frame(H2.p(f, s2, z), H2.v(0.8, s2 * 0.15, 0.7), H2.u), [0, 0, 0], [q * 0.85, q, q].map((v) => v * (0.6 + 0.4 * A.pf)), cloud(A.mood, d, 0.15));
  else for (const s2 of [-1, 0, 1]) r.spike(H2.p(0, s2 * 1.2, 7), H2.v(-0.2, s2 * 0.5, 1), 4, 0.9, M.leg, 4);
  for (const s2 of [1, -1]) {
    r.tag = "\u0443\u0445\u043E";
    const e = A.ear, d = norm(H2.v(-0.25, s2, -0.35 + e * 0.8)), u = norm(cross(H2.v(1, 0, 0), d)), E = new F3(H2.p(-0.4, s2 * 6.2, 1.6), d, norm(cross(u, d)), u);
    r.ell(E, [4.6, 0, 0], [5, 2.5, 1.2], M.face);
    r.ell(E, [4.8, 0.55, -0.2 * s2], [3.7, 1.6, 1.2], M.skin);
  }
  out.tips = [H2.o, H2.o];
  if (!r.thin) for (const s2 of [1, -1]) {
    r.tag = "\u0440\u043E\u0433";
    out.tips[s2 > 0 ? 0 : 1] = horn(r, H2, s2);
  }
  else for (const s2 of [1, -1]) out.tips[s2 > 0 ? 0 : 1] = H2.p(-4, s2 * 14, 4);
  return out;
}

// works/baran/src/show.ts
var world = (r) => {
  mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S);
  return r;
};
var sh = new Shade();
var lay = new Px();
var st = null;
function still(C) {
  if (st) return st;
  const px2 = new Px(), r = new Rig(), k = new Shade(), D2 = px2.data;
  C.rig?.(r);
  world(r);
  k.build([r]);
  const n = W * H;
  st = { rgb: new Uint32Array(n), z: new Float32Array(n), pos: new Float32Array(n * 3), shut: new Uint8Array(n), set: new Uint8Array(n) };
  px2.obj.fill(0);
  for (let i = 0; i < n; i++) {
    const q = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]];
    let [t, c, on] = C.spot(i % W, i / W | 0, q);
    px2.z[i] = t * S;
    if (!on) st.shut[i] = 1;
    else {
      const p = add(CAM, q, t * S);
      if (k.hit(p[0], p[1] + 0.3, p[2] + 0.3, 1.8)) {
        c = [c[0] * C.shade[0], c[1] * C.shade[1], c[2] * C.shade[2]];
        st.shut[i] = 1;
      }
    }
    D2.set([c[0], c[1], c[2], 255], i * 4);
  }
  if (r.size) paintRig(px2, r, 1, { out: C.ink, inner: C.inner ?? 1.7 }, k);
  st.rgb.set(new Uint32Array(D2.buffer, D2.byteOffset, n));
  st.z.set(px2.z);
  for (let i = 0; i < n; i++) {
    if (px2.obj[i]) {
      st.set[i] = 1;
      st.shut[i] = 0;
    }
    st.pos.set(add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], px2.z[i]), i * 3);
  }
  return st;
}
function scenery(C, px2, t) {
  const s2 = still(C);
  new Uint32Array(px2.data.buffer, px2.data.byteOffset, W * H).set(s2.rgb);
  px2.z.set(s2.z);
  px2.obj.fill(0);
  C.live?.(px2, t, s2);
}
function compose2(C, sec, A, px2, mode = "full", parts = []) {
  const Q = A.rigs().map(world), s2 = still(C), bodies = (to2) => {
    to2.obj.fill(0);
    to2.z.set(s2.z);
    Q.forEach((r) => paintRig(to2, r, 1, { out: C.ink, inner: C.inner ?? 1.7 }, sh));
  };
  sh.build(Q);
  if (mode === "draw") return bodies(px2);
  if (mode === "full") {
    bodies(lay);
    parts = [lay];
  }
  scenery(C, px2, (A.T % sec + sec) % sec);
  const d = px2.data, P2 = s2.pos;
  for (let i = 0; i < W * H; i++) if (!s2.shut[i] && sh.hit(P2[i * 3], P2[i * 3 + 1] + 0.3, P2[i * 3 + 2] + 0.3, 1.8)) {
    const o = i * 4;
    d[o] *= C.shade[0];
    d[o + 1] *= C.shade[1];
    d[o + 2] *= C.shade[2];
  }
  A.under?.(px2, s2);
  const n = parts.length, to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) {
    const p = parts[n > 1 ? (y >> 2) % n : 0], from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H);
    for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) {
      to[i] = from[i];
      px2.obj[i] = p.obj[i];
      px2.z[i] = p.z[i];
    }
  }
  A.over?.(px2, s2);
}
var bodiesOf = (rigs, ink, name) => rigs.map((r) => ({ ink, prims: solids(world(r), name) }));
var thin = () => {
  const r = new Rig();
  r.thin = true;
  return r;
};

// works/baran/src/painting.ts
var SHADE = [0.6, 0.55, 0.8];
var SET = { spot, rig: props, ink: INK, shade: SHADE, live };
var UP2 = Math.PI / 2;
var HD = 0.72;
var X0 = -12;
var Y0 = -4;
var DEF = { x: [X0, 7, 0.9], y: [Y0, 7, 0.9], z: [0, 14, 0.8], hd: [HD, 6, 0.9], lean: [0, 9, 0.5], pit: [0, 9, 0.6], cr: [0, 11, 0.6], rcr: [0, 11, 0.6], sq: [1, 12, 0.35], af: [1, 13, 0.85], az: [0, 14, 0.85], bf: [-1.5, 13, 0.85], bz: [0, 14, 0.85], cf: [-1, 13, 0.85], cz: [0, 14, 0.85], df: [1.5, 13, 0.85], dz: [0, 14, 0.85], nx: [0.3, 8, 0.7], ny: [-0.05, 8, 0.6], nr: [0, 8, 0.5], ne: [0, 10, 0.6], ex: [0, 18, 0.9], ey: [0, 18, 0.9], lid: [0.1, 20, 0.95], brow: [-0.35, 14, 0.6], jaw: [0, 15, 0.7], smile: [0.2, 12, 0.7], ear: [0, 9, 0.4], tw: [0, 9, 0.3], mood: [0.1, 5, 0.9], pf: [1, 9, 0.35], spk: [0, 13, 0.4], lie: [0, 6, 0.8], wo: [0, 24, 1], wx: [X0, 4, 0.6], wy: [Y0, 4, 0.6], wz: [22, 4, 0.6], wr: [0, 6, 0.5], wk: [1, 9, 0.4], tg: [0, 14, 0.7], cheek: [0, 12, 0.6], soot: [0, 20, 1], pup: [1, 14, 0.6], fly: [0, 12, 0.9] };
var DEAD = -1.2;
var LEGS = [["foreL", "a"], ["foreR", "b"], ["hindL", "c"], ["hindR", "d"]];
var Baran = class extends Actor {
  shade = SHADE;
  flash = 0;
  shift = [0, 0];
  onPoke = "\u0440\u0430\u0437\u0440\u044F\u0434";
  q;
  bits = [];
  bolts = [];
  orbs = [];
  kids = [];
  ph = 0;
  ba = 0;
  va = 0;
  bb = 0;
  vb = 0;
  ring = false;
  rain = 0;
  blow = 0;
  quake = 0;
  constructor(seed2) {
    super(seed2, DEF, ROUND);
    this.build(thin());
  }
  start(a) {
    this.bits = [];
    this.bolts = [];
    this.orbs = [];
    this.kids = [];
    this.ba = this.va = this.bb = this.vb = this.rain = this.blow = this.quake = this.flash = 0;
    this.shift = [0, 0];
    for (const k in DEF) this.set({ [k]: DEF[k][0] });
    super.start(a);
  }
  acts = { "\u0442\u0430\u0440\u0430\u043D": [3, () => this.charge()], "\u0448\u0430\u0440\u043E\u0432\u0430\u044F": [3, () => this.juggle()], "\u0431\u0430\u0440\u0430\u0448\u0435\u043A": [3, () => this.kid()], "\u0432\u0435\u0442\u0435\u0440": [2.8, () => this.wind()], "\u0441\u043E\u043D": [2.4, () => this.sleep()], "\u0440\u0430\u0437\u0440\u044F\u0434": [0.5, () => this.zap()] };
  // ——— ходьба ———
  steps(st2, lift) {
    for (const [L2, k] of LEGS) {
      const f = quadFoot(this.ph, L2, st2, 0.68);
      this.set({ [k + "f"]: f.forward, [k + "z"]: f.lift * lift });
    }
  }
  plant() {
    this.rest("af", "az", "bf", "bz", "cf", "cz", "df", "dz", "lean", "z", "pit");
  }
  near(a) {
    const h = this.s.now.hd;
    return h + ((a - h + Math.PI) % TAU2 + TAU2) % TAU2 - Math.PI;
  }
  *turn(a, sp = 2.3) {
    const to = this.near(a), h0 = this.s.now.hd, n = Math.max(1, Math.round(Math.abs(to - h0) / sp * 24)), sg = Math.sign(to - h0);
    if (Math.abs(to - h0) < 0.1) {
      this.go({ hd: to });
      return;
    }
    this.go({ nx: sg * 0.6 });
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      this.ph += 0.05;
      for (const [L2, k] of LEGS) {
        const f = quadFoot(this.ph, L2, 3, 0.6);
        this.set({ [k + "z"]: f.lift * 3.4 });
      }
      this.set({ hd: mix(h0, to, u * u * (3 - 2 * u)) });
      yield 1 / 24;
    }
    this.go({ nx: 0 });
    this.plant();
  }
  *walk(x, y, st2 = 10, sec = 0.72, face) {
    const x0 = this.s.now.x, y0 = this.s.now.y, d = Math.hypot(x - x0, y - y0), a = Math.atan2(y - y0, x - x0);
    if (d < 1) return;
    if (face === void 0) yield* this.turn(a);
    const back = face === void 0 ? 1 : -1, v = st2 / 0.68 / sec / 24, n = Math.max(1, Math.round(d / v));
    for (let i = 1; i <= n; i++) {
      this.ph += back / sec / 24;
      this.steps(st2, 4);
      const w = Math.sin(this.ph * TAU2);
      this.set({ x: mix(x0, x, i / n), y: mix(y0, y, i / n) });
      this.go({ lean: w * 0.05, z: Math.cos(this.ph * TAU2 * 2) * 0.4, nr: -w * 0.05, tw: w * 0.8, ny: Math.cos(this.ph * TAU2 * 2) * 0.07 });
      yield 1 / 24;
    }
    this.plant();
    this.go({ nr: 0, tw: 0 });
  }
  /** Галоп: передняя пара, потом задняя, корпус качается. */
  *gallop(x, y, n) {
    const x0 = this.s.now.x, y0 = this.s.now.y;
    for (let i = 1; i <= n; i++) {
      const u = i / n, e = u * u * (1.5 - 0.5 * u), a = i * 0.95, f = Math.sin(a), g = Math.sin(a - 2.2);
      this.set({ x: mix(x0, x, e), y: mix(y0, y, e), z: 2.4 + 2.6 * Math.sin(a + 0.6), af: f * 8, bf: f * 8 - 2, az: 2.5 + 3 * Math.cos(a), bz: 2.5 + 3 * Math.cos(a - 0.3), cf: g * 8, df: g * 8 + 2, cz: 2.5 + 3 * Math.cos(a - 2.2), dz: 2.5 + 3 * Math.cos(a - 2.5), pit: -0.14 * Math.cos(a) });
      if (i % 2) this.puff([this.s.now.x, this.s.now.y - 3, 1], "\u043F\u044B\u043B\u044C", 1, 18);
      yield 1 / 24;
    }
  }
  *homeward() {
    if (Math.hypot(this.s.now.x - X0, this.s.now.y - Y0) > 3) yield* this.walk(X0, Y0);
    yield* this.turn(HD);
    this.set({ hd: this.s.now.hd - Math.round((this.s.now.hd - HD) / TAU2) * TAU2 });
    this.rest();
  }
  *blink(n = 1) {
    for (let i = 0; i < n; i++) {
      this.go({ lid: 1 });
      yield 0.11;
      this.go({ lid: 0.05 });
      yield 0.13;
    }
  }
  *shake(n = 24, each) {
    this.go({ lid: 1 });
    for (let i = 0; i < n; i++) {
      const e = Math.sin(i / n * Math.PI) ** 0.5, w = Math.sin(i * 1.6) * e;
      this.set({ lean: w * 0.17, nr: -Math.sin(i * 1.6 - 0.9) * 0.3 * e, tw: w * 1.6 });
      each?.(i);
      yield 1 / 24;
    }
    this.go({ lean: 0, nr: 0, tw: 0, lid: 0.05 });
  }
  at(p) {
    const H0 = this.q.H, c = H0.o, a = Math.atan2(p[1] - c[1], p[0] - c[0]) - this.s.now.hd, q = a - Math.round(a / TAU2) * TAU2, d = Math.hypot(p[0] - c[0], p[1] - c[1]), e = Math.atan2(c[2] - p[2], Math.max(8, d));
    this.go({ nx: Math.max(-1.1, Math.min(1.1, q)), ny: Math.max(-0.75, Math.min(0.9, e)), ex: Math.max(-0.8, Math.min(0.8, -(q - this.s.now.nx) * 1.5)), ey: Math.max(-0.8, Math.min(0.8, -(e - this.s.now.ny) * 1.5)) });
  }
  // ——— таран ———
  *charge() {
    const hx = BELL[0], hy = BELL[1], sx = -19, sy = 14, a = Math.atan2(hy - sy, hx - sx), D2 = 38, tx = hx - Math.cos(a) * D2, ty = hy - Math.sin(a) * D2;
    this.at([hx, hy, 34]);
    this.go({ brow: -0.9, ear: 0.5 });
    yield 0.7;
    this.go({ jaw: 0.35, mood: 0 });
    yield 0.16;
    this.go({ jaw: 0 });
    yield 0.4;
    yield* this.walk(sx, sy);
    yield* this.turn(a);
    this.go({ nx: 0, ny: 0.45, brow: -1, cr: 0.35, rcr: -0.1, mood: 0, pf: 1.1, spk: 0.35 });
    yield 0.3;
    for (let i = 0; i < 3; i++) {
      this.go({ bf: 7, bz: 3.5 });
      yield 0.15;
      this.go({ bf: -6, bz: 0 });
      yield 0.09;
      this.puff(this.q.feet[1], "\u043F\u044B\u043B\u044C", 4, 26);
      this.spark(2);
      yield 0.15;
    }
    this.go({ rcr: 0.45, cr: 0.2 });
    this.plant();
    yield 0.32;
    this.go({ rcr: 0, cr: 0, ny: 0.62, ne: 2 });
    yield* this.gallop(tx, ty, 21);
    this.plant();
    this.set({ z: 0 });
    this.ring = true;
    this.va = 3.6;
    this.vb = 0.55;
    this.hit("sq", -6);
    this.go({ pit: 0, ne: -1.5 });
    this.flash = 0.75;
    this.quake = 1;
    const c = [hx, hy, 24];
    for (let i = 0; i < 3; i++) this.bits.push({ p: c, v: [0, 0, 0], g: 0, t: -i * 0.16, l: 0.95, r: 74, k: "\u0433\u0443\u043B", a: 0 });
    this.strike(add(this.q.H.o, [0, 0, 11]), 0.32);
    this.puff(this.q.nose, "\u0437\u0432\u0435\u0437\u0434\u0430", 8, 46);
    yield 0.1;
    this.strike(add(this.q.H.o, [2, 0, 11]), 0.26);
    this.spark(8);
    this.go({ spk: 1, pup: 0.45, lid: 0, brow: 0.9, ny: 0.2 });
    for (let i = 0; i < 26; i++) {
      const e = 1 - i / 26, w = Math.sin(i * 1.5);
      this.set({ nr: w * 0.17 * e, lean: -w * 0.03 * e, ear: w * 0.8 * e });
      if (i % 5 === 0) this.arcs();
      yield 1 / 24;
    }
    this.go({ nr: 0, lean: 0, ear: -0.3, spk: 0.2, pup: 1, smile: 1, brow: 0.3, mood: 0.5, ny: -0.1, ne: 0 });
    yield 0.45;
    this.va = -3.4;
    yield 0.3;
    this.hit("sq", -5);
    this.puff(this.q.nose, "\u0437\u0432\u0435\u0437\u0434\u0430", 6, 40);
    this.quake = 0.5;
    this.go({ lid: 1, jaw: 0.5, tg: 0.8, brow: 0.8, ny: -0.4, smile: 0 });
    {
      const x0 = this.s.now.x, y0 = this.s.now.y;
      for (let i = 1; i <= 9; i++) {
        const u = i / 9;
        this.set({ x: x0 - Math.cos(a) * 15 * u, y: y0 - Math.sin(a) * 15 * u, z: Math.sin(u * Math.PI) * 7 });
        yield 1 / 24;
      }
      this.set({ z: 0 });
      this.hit("sq", -3);
      this.puff([this.s.now.x, this.s.now.y, 1], "\u043F\u044B\u043B\u044C", 6, 26);
    }
    this.go({ rcr: 1, cr: -0.25, ny: -0.1, lid: 0.35 });
    for (let i = 0; i < 34; i++) {
      const u = i * 0.42;
      this.set({ ex: Math.cos(u) * 0.9, ey: Math.sin(u) * 0.8 });
      this.go({ nr: Math.sin(i * 0.22) * 0.25 });
      if (i % 7 === 0) this.puff(this.q.H.p(-2, Math.sin(i) * 8, 12), "\u0437\u0432\u0435\u0437\u0434\u0430", 1, 6);
      yield 1 / 24;
    }
    this.ring = false;
    this.go({ ex: 0, ey: 0, nr: 0, jaw: 0.4, tg: 0, smile: 1, lid: 0.7, mood: 0.8, spk: 0 });
    yield 0.7;
    this.go({ jaw: 0, rcr: 0, cr: 0, lid: 0.1, mood: 0.1 });
    yield 0.3;
    yield* this.homeward();
    yield 0.5;
  }
  // ——— шаровая молния на лбу ———
  *juggle() {
    yield* this.turn(UP2 - 0.35);
    this.go({ mood: 0, spk: 0.5, brow: 0.4, lid: 0, ey: 0.8, nx: 0, ny: -0.25 });
    this.spark(6);
    yield 0.35;
    const top = () => this.q.H.p(5, 0, 16);
    {
      const o = { p: this.q.W.p(2, 0, 16), k: 0, on: true, h: 0 };
      this.orbs = [o];
      this.arcs();
      for (let i = 1; i <= 14; i++) {
        const u = i / 14, p = this.q.W.p(2, 0, 16), q = top();
        o.k = Math.min(1.35, u * 1.8);
        o.p = [mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u) + Math.sin(u * Math.PI) * 16];
        this.at(o.p);
        yield 1 / 24;
      }
    }
    this.go({ spk: 0.1, ny: -0.35, smile: 0.8, brow: 0.5, ex: 0, ey: 0.9 });
    let fall = 0;
    for (let i = 0; i < 58; i++) {
      const w = Math.sin(i * 0.26), o = this.orbs[0], q = top(), b = Math.abs(Math.sin(i * 0.2)) * 9;
      this.go({ nr: w * 0.22, lean: -w * 0.08, nx: w * 0.3, z: b < 2 ? -0.8 : 0.4 });
      if (b < 1.6) this.hit("ny", -1.4);
      this.ph += 0.03;
      for (const [L2, k] of LEGS) this.set({ [k + "z"]: quadFoot(this.ph, L2, 3, 0.6).lift * 3 });
      o.p = [q[0] + w * 1.6, q[1], q[2] + b];
      this.go({ ex: -w * 0.5 });
      yield 1 / 24;
    }
    this.plant();
    this.go({ brow: 0.9, jaw: 0.3 });
    {
      const o = this.orbs[0];
      this.orbs = [o, { p: [...o.p], k: 1.05, on: true, h: 1 }, { p: [...o.p], k: 1.05, on: true, h: 2 }];
      o.k = 1.05;
      this.flash = 0.3;
      this.puff(o.p, "\u0438\u0441\u043A\u0440\u0430", 10, 60);
    }
    const P0 = this.orbs[0].p;
    for (let i = 0; i < 74; i++) {
      const c = top(), sp = 0.024 + i * 22e-5;
      fall += sp;
      this.orbs.forEach((o, j) => {
        const u = (fall + j / 3) % 1, s2 = Math.sin(u * TAU2), e = sat(i / 8), p = [c[0] + Math.cos(u * TAU2) * 16, c[1] + 2, c[2] + 12 + s2 * 11];
        o.p = [mix(P0[0], p[0], e), mix(P0[1], p[1], e), mix(P0[2], p[2], e)];
      });
      const l = this.orbs.reduce((m2, o) => o.p[2] < m2.p[2] ? o : m2);
      this.go({ ex: Math.max(-0.8, Math.min(0.8, (l.p[0] - c[0]) * -0.05)), nr: (l.p[0] - c[0]) * 0.012, lean: (l.p[0] - c[0]) * -4e-3, ey: 0.8, tw: Math.sin(i * 0.8) });
      yield 1 / 24;
    }
    this.go({ pup: 0.5, lid: 0, brow: 1, jaw: 0.2, nr: 0, ex: 0, ey: 0.1, ny: 0, nx: 0 });
    {
      const f = this.orbs.map((o) => [...o.p]);
      for (let i = 1; i <= 9; i++) {
        const u = i / 9, n = this.q.nose;
        this.orbs.forEach((o, j) => {
          o.p = [mix(f[j][0], n[0], u), mix(f[j][1], n[1] + 3, u), mix(f[j][2], n[2] + 1, u * u)];
        });
        yield 1 / 24;
      }
    }
    yield 0.35;
    this.orbs = [];
    this.flash = 1;
    this.quake = 1;
    this.puff(this.q.nose, "\u0438\u0441\u043A\u0440\u0430", 22, 95);
    this.puff(this.q.nose, "\u0434\u044B\u043C", 12, 34);
    this.set({ soot: 1, lid: 1 });
    this.hit("sq", -5);
    this.hit("pf", 5);
    this.go({ spk: 1, pf: 1.28, mood: 0.35, ny: -0.12, ear: 0.9, jaw: 0, brow: 0 });
    yield 0.75;
    this.go({ lid: 0, pup: 0.7 });
    yield 0.25;
    yield* this.blink(2);
    yield 0.3;
    this.go({ jaw: 0.6, ny: 0.1 });
    this.puff(this.q.mouth, "\u0434\u044B\u043C", 5, 18);
    yield 0.35;
    this.go({ jaw: 0, ny: 0 });
    yield 0.4;
    yield* this.shake(28, (i) => {
      if (i === 6) this.go({ spk: 0, pf: 1, pup: 1 });
      if (i === 12) this.set({ soot: 0 });
      if (i > 4 && i % 3 === 0) this.puff(this.q.H.p(8, 0, 2), "\u0434\u044B\u043C", 2, 40);
    });
    this.go({ smile: 1, brow: 0.4, mood: 0.1 });
    yield 0.6;
    yield* this.homeward();
    yield 0.4;
  }
  // ——— барашек ———
  baby(p, h, g = 1.05) {
    const b = { x: p[0], y: p[1], z: p[2], h, sq: 1, lid: 0, jaw: 0, ear: 0, walk: 0, brow: 0, g, pit: 0, go: 0 };
    this.kids.push(b);
    return b;
  }
  hop(b, p, h, d) {
    b.hop = { a: [b.x, b.y, b.z], b: p, h, t: 0, d };
  }
  *trot(b, x, y, n, sp = 0.13) {
    const x0 = b.x, y0 = b.y;
    b.h = Math.atan2(y - y0, x - x0);
    for (let i = 1; i <= n; i++) {
      b.x = mix(x0, x, i / n);
      b.y = mix(y0, y, i / n);
      b.walk += sp;
      this.at([b.x + 14, b.y + 4, 14]);
      yield 1 / 24;
    }
    b.walk = 0;
  }
  *kid() {
    this.go({ mood: 0.4, brow: 0.5 });
    this.hit("pf", 2);
    yield 0.35;
    this.hit("pf", 3);
    this.go({ ear: 0.5, nx: 0.9, ny: -0.2, lid: 0 });
    yield 0.4;
    const b = this.baby(this.q.W.p(2, -2, 13), 0.4, 0.3);
    this.hit("pf", 5);
    this.puff(this.q.W.p(2, 0, 14), "\u043F\u0443\u0445", 7, 30);
    this.hop(b, [32, 16, 0], 22, 0.75);
    b.go = 1.15;
    this.at([32, 16, 6]);
    yield 0.8;
    b.h = Math.PI + 0.5;
    yield 0.45;
    b.brow = -1;
    b.jaw = 0.8;
    this.at([b.x, b.y, 5]);
    this.go({ brow: 0.8, smile: 0.4 });
    yield 0.3;
    b.jaw = 0;
    yield 0.25;
    for (let i = 0; i < 3; i++) {
      b.sq = 0.84;
      this.puff([b.x + 3, b.y, 1], "\u043F\u044B\u043B\u044C", 2, 12);
      yield 0.12;
      b.sq = 1;
      yield 0.12;
    }
    const knee = [7, 14, 0];
    yield* this.trot(b, knee[0], knee[1], 10, 0.24);
    b.sq = 0.65;
    this.puff([knee[0] - 3, knee[1], 7], "\u0437\u0432\u0435\u0437\u0434\u0430", 2, 16);
    this.hit("sq", -0.5);
    this.hop(b, [28, 13, 0], 7, 0.35);
    yield 0.4;
    b.sq = 1;
    b.lid = 1;
    yield 0.2;
    b.lid = 0;
    this.go({ nr: 0.25, brow: 0.9, smile: 0.1 });
    yield 0.6;
    this.go({ ex: 0, nx: 0.45, ny: 0, lid: 0.4, brow: 0.2, smile: 0.9 });
    yield 0.7;
    b.brow = -1;
    yield* this.trot(b, 44, 22, 14, 0.18);
    b.h = Math.PI + 0.5;
    yield 0.3;
    this.go({ lid: 0 });
    yield* this.trot(b, knee[0], knee[1], 11, 0.3);
    b.sq = 0.6;
    this.puff([knee[0] - 3, knee[1], 7], "\u0437\u0432\u0435\u0437\u0434\u0430", 6, 34);
    this.quake = 0.25;
    this.hop(b, [28, 14, 0], 9, 0.4);
    this.go({ jaw: 0.7, brow: 1, lid: 0, nr: -0.3, ny: -0.5, lean: -0.12 });
    this.hit("sq", -2);
    yield 0.35;
    b.sq = 1;
    b.brow = 0;
    for (let i = 0; i < 20; i++) {
      this.go({ lean: Math.sin(i * 0.55) * 0.12, nr: Math.sin(i * 0.55 + 1) * 0.3 });
      this.ph += 0.06;
      for (const [L2, k] of LEGS) this.set({ [k + "z"]: quadFoot(this.ph, L2, 3, 0.6).lift * 3 });
      yield 1 / 24;
    }
    this.plant();
    this.go({ lie: 1, lean: DEAD, ny: 0.1, nr: 0.25, jaw: 0.4, tg: 1, lid: 1, brow: 0, nx: 0.1 });
    yield 0.45;
    this.hit("sq", -3);
    this.quake = 0.35;
    this.puff([this.s.now.x, this.s.now.y + 8, 1], "\u043F\u044B\u043B\u044C", 9, 30);
    yield 0.6;
    b.h = Math.PI;
    yield 0.3;
    yield* this.trot(b, 20, 12, 10, 0.18);
    this.hop(b, add(this.q.W.o, [0, 0, 11]), 16, 0.55);
    yield 0.55;
    this.hit("pf", -2);
    b.h = 1;
    for (let i = 0; i < 4; i++) {
      this.hop(b, [b.x, b.y, b.z], 6, 0.28);
      b.jaw = i & 1 ? 0 : 0.9;
      yield 0.3;
      if (i === 1) this.go({ lid: 0.45, smile: 1, jaw: 0, tg: 0, ex: -0.4, ey: 0.6 });
      if (i === 2) this.go({ lid: 1 });
      this.hit("sq", -0.8);
    }
    b.jaw = 0;
    yield 0.3;
    this.go({ mood: 0.9, lid: 0.2, brow: 0.4 });
    {
      const o = this.q.W.o;
      this.hop(b, add(o, [0, 0, 5]), 10, 0.5);
      b.go = 0.25;
      yield 0.5;
      this.kids = [];
      this.hit("pf", 3);
      this.puff(this.q.W.p(0, 0, 13), "\u043F\u0443\u0445", 6, 24);
    }
    yield 0.4;
    this.go({ lie: 0, lean: 0, ny: 0, nr: 0, ex: 0, ey: 0 });
    yield 0.6;
    this.go({ mood: 0.1 });
    yield* this.homeward();
    yield 0.4;
  }
  // ——— ветер снял тучу ———
  *wind() {
    this.blow = 0.5;
    this.go({ nx: 0.8, ear: 0.8, brow: 0.3 });
    yield 0.7;
    this.go({ brow: -0.6, nx: 0.2 });
    this.blow = 1;
    this.go({ lean: -0.12, pf: 1.08, cr: 0.15, rcr: 0.15, lid: 0.45 });
    for (let i = 0; i < 22; i++) {
      this.hit("wk", Math.sin(i * 1.3) * 1.2);
      yield 1 / 24;
    }
    {
      const o = this.q.W.o;
      this.set({ wx: o[0], wy: o[1], wz: o[2], wo: 1, wr: 0, pf: 1, wk: 1 });
    }
    this.puff(this.q.W.o, "\u043F\u0443\u0445", 12, 50);
    this.go({ wx: -34, wy: -14, wz: 64, wr: 0.4, wo: 1 });
    this.hit("sq", 3);
    this.go({ lean: 0, cr: 0, rcr: 0, pf: 1 });
    yield 0.7;
    this.blow = 0;
    this.go({ wr: 0, wx: -20, wz: 62, wy: -8 });
    this.go({ lid: 0, brow: 1, pup: 0.6, nx: -0.5, ny: -0.2 });
    yield 0.5;
    this.go({ nx: 1.1, ex: -0.8, ny: 0.35 });
    yield 0.45;
    this.go({ jaw: 0.5, pup: 0.45 });
    yield 0.35;
    this.go({ jaw: 0.1, nx: 0, ex: 0, ny: 0.05, cr: 0.25, rcr: 0.25, cheek: 0.8 });
    for (let i = 0; i < 26; i++) {
      this.set({ lean: Math.sin(i * 1.7) * 0.03 });
      yield 1 / 24;
    }
    this.go({ lean: 0 });
    this.go({ wx: this.s.now.x + 4, wy: this.s.now.y + 2, wz: 61, mood: 0.12 });
    yield 0.7;
    this.go({ ny: -0.55, ey: 0.8, brow: 0.9, jaw: 0, cheek: 0, pup: 1 });
    yield 0.45;
    this.rain = 1;
    this.go({ mood: 0 });
    yield 0.5;
    this.go({ lid: 0.55, ny: 0.35, ey: 0, brow: 0.8, smile: -1, ear: -0.9, nx: 0.25 });
    yield 1.6;
    this.strike(this.q.H.p(-2, 0, 9), 0.2, add(this.q.W.o, [0, 0, -8]));
    this.hit("sq", -2.5);
    this.flash = 0.35;
    this.go({ lid: 0, pup: 0.5, brow: 1 });
    yield 0.5;
    this.rain = 0;
    this.go({ pup: 1, brow: -1, ny: -0.6, nx: 0, ear: 0.4, mood: 0.2 });
    yield 0.35;
    this.go({ jaw: 0.95, tg: 0.5 });
    this.hit("wz", 60);
    this.hit("wk", -4);
    for (let i = 0; i < 12; i++) {
      this.set({ nr: Math.sin(i * 1.6) * 0.06 });
      yield 1 / 24;
    }
    this.go({ jaw: 0, nr: 0, mood: 0.8 });
    yield 0.4;
    this.go({ wx: this.q.H.o[0], wy: this.q.H.o[1], wz: 41, wk: 0.62 });
    yield 0.75;
    this.hit("sq", -2);
    this.hit("wk", -3);
    yield 0.45;
    for (let i = 0; i < 10; i++) {
      this.go({ nx: Math.sin(i * 0.9) * 0.4 });
      yield 1 / 12;
    }
    this.go({ nx: 0 });
    {
      const o = this.q.B.p(-0.5, 0, 2);
      this.go({ wx: o[0], wy: o[1], wz: o[2] + 13, wk: 1 });
    }
    yield 0.4;
    {
      const o = this.q.B.p(-0.5, 0, 2);
      this.go({ wx: o[0], wy: o[1], wz: o[2] });
    }
    yield 0.45;
    this.set({ wo: 0 });
    this.hit("pf", 4);
    this.hit("sq", -2.5);
    this.puff(this.q.W.o, "\u043F\u0443\u0445", 8, 34);
    this.go({ cr: 0, rcr: 0, smile: 1, brow: 0.3, lid: 0.8, ny: -0.1, mood: 1, ear: 0 });
    yield 0.9;
    yield* this.shake(18);
    this.go({ mood: 0.1 });
    yield* this.homeward();
    yield 0.4;
  }
  // ——— считает барашков ———
  *sleep() {
    this.go({ jaw: 0.9, lid: 0.9, ny: -0.3, brow: 0.6, mood: 0.7 });
    yield 0.8;
    this.go({ jaw: 0, ny: 0.2, lid: 0.6 });
    yield 0.3;
    yield* this.turn(0.62);
    this.go({ lie: 1, ny: 0.1, nx: 0.3, mood: 0.6, smile: 0.5 });
    yield 1;
    const from = [44, 2, 0], over = 4;
    for (let i = 0; i < 4; i++) {
      const last = i === 3, b = this.baby([57, 10, 5], 2.9, 0.2);
      b.go = 1;
      this.puff([57, 12, 8], "\u043F\u0443\u0445", 3, 22);
      this.hop(b, from, 12, 0.45);
      yield 0.45;
      this.at([b.x, b.y, 8]);
      this.go({ lid: last ? 1 : 0.35 + i * 0.18, ex: 0 });
      b.h = Math.atan2(-10 - from[1], 32 - from[0]);
      {
        const x1 = 32, y1 = -10;
        for (let j = 1; j <= 9; j++) {
          b.x = mix(from[0], x1, j / 9);
          b.y = mix(from[1], y1, j / 9);
          b.walk += 0.2;
          yield 1 / 24;
        }
        b.walk = 0;
      }
      if (last) this.go({ ny: 0.42, nx: 0.25 });
      if (!last) {
        this.hop(b, [-46, -8 + i * 3, 0], 44, 0.95);
        b.h = 2.9;
        yield 0.5;
        this.go({ nx: 0.1, ny: -0.1, jaw: 0.25 });
        yield 0.2;
        this.go({ jaw: 0, ny: 0.1 + i * 0.12 });
        yield 0.25;
        this.puff([b.x, b.y, 1], "\u043F\u044B\u043B\u044C", 3, 14);
        this.hop(b, [-84, 8, 4], 9, 0.7);
        yield 0.35;
        b.go = 0.05;
        yield 0.4;
        this.kids = this.kids.filter((k) => k !== b);
      } else {
        const t = this.q.W.p(-1, 0, 10);
        this.hop(b, t, 20, 0.7);
        b.h = 2.4;
        yield 0.7;
        this.hit("pf", -2.5);
        this.hit("sq", -1);
        yield 0.35;
        b.lid = 1;
        b.sq = 0.82;
        b.h = 0.7;
        for (let j = 0; j < 4; j++) {
          this.zed(this.q.H.p(2, 0, 14));
          this.go({ cheek: 0.5, jaw: 0.12 });
          yield 0.45;
          this.zed([b.x + 5, b.y, b.z + 12], 0.7);
          this.go({ cheek: 0, jaw: 0 });
          b.sq = 0.88;
          yield 0.5;
          b.sq = 0.8;
        }
      }
    }
    this.go({ lid: 0.3, nx: 0.9, ny: -0.15 });
    yield 0.6;
    this.go({ smile: 1, brow: 0.5 });
    yield 0.7;
    {
      const b = this.kids[0];
      b.go = 0.2;
      this.hop(b, this.q.W.o, 1, 0.8);
      yield 0.8;
      this.kids = [];
      this.hit("pf", 2);
    }
    this.go({ lie: 0, nx: 0, ny: 0, lid: 0.1, mood: 0.1, brow: -0.2, smile: 0.3 });
    yield 0.8;
    yield* this.shake(16);
    yield* this.homeward();
    yield 0.4;
  }
  *zap() {
    this.go({ brow: 0.9, lid: 0, mood: 0 });
    this.hit("sq", 2.5);
    yield 0.18;
    this.flash = 0.5;
    this.strike(this.q.H.p(-2, 0, 11), 0.28);
    this.arcs();
    this.spark(14);
    this.hit("pf", 6);
    this.go({ spk: 1, pf: 1.2, pup: 0.5, ear: 1 });
    yield 0.7;
    this.arcs();
    yield 0.3;
    yield* this.blink(2);
    this.go({ smile: 1, brow: 0.4, pup: 1, mood: 0.6 });
    yield 0.5;
    yield* this.shake(16, (i) => {
      if (i === 5) this.go({ spk: 0, pf: 1 });
    });
    yield* this.homeward();
    yield 0.3;
  }
  // ——— частицы ———
  strike(b, l, a = [b[0] + 14, b[1] - 10, 122]) {
    this.bolts.push({ a, b, t: 0, l, w: 3, s: Math.floor(this.rnd() * 999) });
  }
  /** Мелкие разряды между рогами. */
  arcs() {
    const [a, b] = this.q.tips;
    this.bolts.push({ a: add(a, [0, 2, 4]), b: add(b, [0, 2, 4]), t: 0, l: 0.18, w: 1.4, s: Math.floor(this.rnd() * 999) });
  }
  spark(n) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * TAU2;
      this.puff(this.q.W.p(Math.cos(a) * 14, 0, Math.abs(Math.sin(a)) * 12), "\u0438\u0441\u043A\u0440\u0430", 1, 44);
    }
  }
  zed(p, k = 1) {
    this.bits.push({ p, v: [5, 0, 11], g: 0, t: 0, l: 1.4, r: 3 * k, k: "\u0437\u0435\u0442", a: 0 });
  }
  puff(p, k, n, sp = 22) {
    const Q = this.rnd;
    for (let i = 0; i < n; i++) {
      const a = Q() * TAU2, e = Q();
      this.bits.push({ p: add(p, [Math.cos(a) * 2, 1, Math.sin(a) * 2]), v: k === "\u043F\u044B\u043B\u044C" ? [Math.cos(a) * sp * e, Math.sin(a) * sp * 0.4, 5 + Q() * 9] : k === "\u0434\u044B\u043C" ? [Math.cos(a) * sp * e, 4, 8 + Math.abs(Math.sin(a)) * sp * 0.6] : [Math.cos(a) * sp * (0.4 + e * 0.6), 8 + Q() * sp * 0.3, Math.sin(a) * sp * 0.7 + sp * 0.3], g: k === "\u0438\u0441\u043A\u0440\u0430" ? 60 : k === "\u043F\u0443\u0445" ? 14 : 0, t: 0, l: k === "\u0437\u0432\u0435\u0437\u0434\u0430" ? 0.6 : k === "\u0438\u0441\u043A\u0440\u0430" ? 0.4 + e * 0.3 : k === "\u0434\u044B\u043C" ? 0.95 : k === "\u043F\u0443\u0445" ? 1.3 : 0.75, r: k === "\u043F\u044B\u043B\u044C" ? 2 + Q() * 2 : k === "\u0434\u044B\u043C" ? 3 + Q() * 2.5 : k === "\u0437\u0432\u0435\u0437\u0434\u0430" ? 3.2 : 1.6 + Q(), k, a: Q() * TAU2 });
    }
  }
  always(dt) {
    for (const b of this.bits) {
      b.t += dt;
      if (b.t < 0) continue;
      b.p = add(b.p, b.v, dt);
      const dr = b.k === "\u043F\u0443\u0445" ? 0.93 : b.k === "\u043F\u044B\u043B\u044C" || b.k === "\u0434\u044B\u043C" ? 0.92 : 1;
      b.v = [b.v[0] * dr, b.v[1] * dr, b.v[2] * (dr < 1 ? 0.96 : 1) - b.g * dt];
      if (b.p[2] < 0.3 && b.v[2] < 0) {
        b.p[2] = 0.3;
        if (b.k === "\u043A\u0430\u043F\u043B\u044F") b.t = b.l;
        b.v = [0, 0, 0];
      }
    }
    this.bits = this.bits.filter((b) => b.t < b.l);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter((b) => b.t < b.l);
    this.flash = this.flash > 0.04 ? this.flash * 0.62 : 0;
    this.quake = this.quake > 0.08 ? this.quake * 0.84 : 0;
    this.shift = this.quake ? [Math.round(Math.sin(this.n * 2.7) * 5 * this.quake), Math.round(Math.cos(this.n * 3.3) * 4 * this.quake)] : [0, 0];
    const dm = this.ring ? 0.5 : 3.2;
    this.va += (-22 * this.ba - dm * this.va) * dt;
    this.vb += (-22 * this.bb - dm * this.vb) * dt;
    this.ba += this.va * dt;
    this.bb += this.vb * dt;
    if (!this.ring && Math.abs(this.ba) + Math.abs(this.bb) < 0.012 && Math.abs(this.va) + Math.abs(this.vb) < 0.06) this.ba = this.bb = this.va = this.vb = 0;
    for (const b of this.kids) {
      if (b.go) b.g += (b.go - b.g) * 0.16;
      const j = b.hop;
      if (j) {
        j.t += dt;
        const u = Math.min(1, j.t / j.d);
        b.x = mix(j.a[0], j.b[0], u);
        b.y = mix(j.a[1], j.b[1], u);
        b.z = mix(j.a[2], j.b[2], u) + Math.sin(u * Math.PI) * j.h;
        b.sq = u >= 1 ? 0.8 : 1.08;
        if (u >= 1) b.hop = void 0;
      } else if (!b.lid) b.sq += (1 - b.sq) * 0.25;
    }
    if (this.rain > 0) for (let i = 0; i < 7; i++) {
      const o = this.q.W.o;
      this.bits.push({ p: [o[0] + (this.rnd() - 0.5) * 28, o[1] + (this.rnd() - 0.5) * 20, o[2] - 8], v: [0, 0, -88], g: 40, t: 0, l: 0.62, r: 1, k: "\u043A\u0430\u043F\u043B\u044F", a: 0 });
    }
    if (this.blow > 0 && this.rnd() < this.blow * 0.55) this.bits.push({ p: [74, -20 + this.rnd() * 40, 8 + this.rnd() * 66], v: [-150, 0, 0], g: 0, t: 0, l: 1, r: 20 + this.rnd() * 22, k: "\u0432\u0435\u0442\u0435\u0440", a: this.rnd() * 9 });
    this.build(thin());
  }
  calm() {
    return !this.bits.length && !this.bolts.length && !this.kids.length && !this.orbs.length && !this.ba && !this.bb && !this.flash && !this.quake && !this.blow && !this.rain;
  }
  build(r, g = r) {
    this.q = ram(r, this.p, this.T);
    bell(g, this.ba, this.bb);
    for (const b of this.kids) lamb(g, { ...b, F: F3.yaw(b.h, [b.x, b.y, b.z]).pitch(b.pit) }, this.T);
    for (const o of this.orbs) orb(g, o.p, o.k, this.T + o.h);
  }
  rigs() {
    const r = new Rig(), g = new Rig();
    this.build(r, g);
    return [r, g];
  }
  bodies() {
    const r = thin(), g = thin();
    this.build(r, g);
    return bodiesOf([r, g], INK, (t) => /лапа|голова|тело|шея/.test(t) ? t : null);
  }
  marks() {
    const s2 = (v) => [v[0] * S, v[1] * S, v[2] * S];
    return { \u0433\u043E\u043B\u043E\u0432\u0430: s2(this.q.c) };
  }
  over(px2) {
    for (const b of this.bits) {
      if (b.t < 0) continue;
      const [X, Y, z] = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), u = b.t / b.l;
      if (b.k === "\u043F\u044B\u043B\u044C" || b.k === "\u0434\u044B\u043C") {
        const Q = b.r * 2.4 * (0.6 + u) * (1 - u * u * 0.8), C = b.k === "\u043F\u044B\u043B\u044C" ? DUST : SMOKE;
        for (let y = -Q; y <= Q; y++) for (let x = -Q; x <= Q; x++) {
          const d = Math.hypot(x, y) / Q;
          if (d < 1) dot2(px2, X + x, Y + y, z, d > 0.78 ? C[0] : y < -Q * 0.1 && x < 0 ? C[2] : C[1], 30);
        }
      } else if (b.k === "\u043F\u0443\u0445") {
        const Q = b.r * 2.2 * (1 - u * 0.7);
        for (let y = -Q; y <= Q; y++) for (let x = -Q; x <= Q; x++) {
          const d = Math.hypot(x, y) / Q;
          if (d < 1) dot2(px2, X + x, Y + y, z, d > 0.7 ? T.storm[2] : T.calm[2], 30);
        }
      } else if (b.k === "\u0438\u0441\u043A\u0440\u0430") {
        const a = Math.atan2(-b.v[2], b.v[0]);
        for (let i = 0; i < 8 * (1 - u); i++) for (let w = 0; w < 2; w++) dot2(px2, X - Math.cos(a) * i, Y - Math.sin(a) * i + w, z, i < 3 ? T.bolt[3] : T.bolt[0], 90);
      } else if (b.k === "\u043A\u0430\u043F\u043B\u044F") {
        for (let i = 0; i < 12; i++) for (let w = 0; w < 3; w++) dot2(px2, X + w, Y - i, z, w === 2 || i > 9 ? DROP[0] : i < 3 ? T.wht[2] : DROP[1], 4);
      } else if (b.k === "\u0433\u0443\u043B") {
        const Q = b.r * u ** 0.7 * 2.2, th = 6 * (1 - u) + 2, n = Math.round(Q * 7);
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU2;
          if ((a * 6 / TAU2 + u) % 1 > 0.82) continue;
          for (let k = 0; k < th; k++) {
            const x = Math.floor(X + Math.cos(a) * (Q - k)), y = Math.floor(Y + Math.sin(a) * (Q - k));
            if (x >= 0 && y >= 0 && x < W && y < H) px2.set(x, y, k > th - 1.2 ? DROP[0] : T.wht[2]);
          }
        }
      } else if (b.k === "\u0432\u0435\u0442\u0435\u0440") {
        const L2 = b.r * 2.6, e = Math.sin(u * Math.PI);
        for (let i = 0; i < L2 * e; i++) {
          const y = Math.sin(i * 0.05 + b.a) * 3, c = i < 13 ? i / 13 : 1;
          const cx = i < 13 ? X + 6 - Math.cos(c * 4.4) * 6 * c : X + i - 1, cy = i < 13 ? Y - 6 + Math.sin(c * 4.4) * 6 * c + 6 : Y + y;
          for (let w = 0; w < (i < L2 * 0.7 ? 4 : 3); w++) dot2(px2, cx, cy + w, z, w > 1 ? DROP[0] : T.wht[2], 400);
        }
      } else if (b.k === "\u0437\u0432\u0435\u0437\u0434\u0430") {
        const Q = b.r * 3 * (1 - u * 0.6);
        for (let y = -Q; y <= Q; y++) for (let x = -Q; x <= Q; x++) {
          const f = Math.atan2(y, x) + b.a, d = Math.hypot(x, y) / Q, k = 0.42 + 0.5 * Math.abs((f / TAU2 * 5 % 1 + 1) % 1 - 0.5) * 2;
          if (d < k) dot2(px2, X + x, Y + y, z, d > k - 0.2 ? INK : T.gold[4], 90);
        }
      } else if (b.k === "\u0437\u0435\u0442") {
        const Q = Math.round((4 + u * 5) * b.r / 3);
        for (let i = 0; i <= Q * 2; i++) for (let w = -1; w < 4; w++) {
          const c = w < 0 || w > 2 ? INK : T.wht[2];
          dot2(px2, X - Q + i, Y - Q + w, z, c, 60);
          dot2(px2, X - Q + i, Y + Q - w, z, c, 60);
          if (w >= 0 && w < 3) dot2(px2, X + Q - i + w - 1, Y - Q + i, z, T.wht[2], 60);
        }
      }
    }
    for (const b of this.bolts) {
      const A = project(b.a.map((v) => v * S)), B = project(b.b.map((v) => v * S)), n = b.w > 2 ? 11 : 6, f = Math.floor(b.t * 14) + b.s, L2 = Math.hypot(B[0] - A[0], B[1] - A[1]), ox = -(B[1] - A[1]) / L2, oy = (B[0] - A[0]) / L2, Q = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n, o = i && i < n ? (hash(i, f) - 0.5) * L2 * 0.2 : 0;
        return [mix(A[0], B[0], u) + ox * o, mix(A[1], B[1], u) + oy * o];
      }), w = b.w * (1 - b.t / b.l * 0.6);
      for (const [e, c] of [[2.4, INK], [1.2, T.bolt[0]], [0, T.bolt[4]]]) for (let i = 1; i <= n; i++) line(px2, Q[i - 1], Q[i], w + e, c);
      if (b.w > 2) for (const j of [3, 6]) {
        const q = Q[j], s2 = hash(j, f) > 0.5 ? 1 : -1, e = [q[0] + s2 * 26, q[1] + 24], m2 = [q[0] + s2 * 9, q[1] + 15];
        for (const [d, c] of [[2, INK], [0.6, T.bolt[1]]]) {
          line(px2, q, m2, 1 + d, c);
          line(px2, m2, e, 0.4 + d, c);
        }
      }
    }
  }
};
var DUST = [hue("\u0434\u0435\u0440\u0435\u0432\u043E", 3), hue("\u0434\u0435\u0440\u0435\u0432\u043E", 4), hue("\u043A\u043E\u0441\u0442\u044C", 5)];
var SMOKE = [hue("\u0444\u0438\u0430\u043B\u043A\u0430", 0), hue("\u0444\u0438\u0430\u043B\u043A\u0430", 1), hue("\u043A\u0430\u043C\u0435\u043D\u044C", 3)];
var DROP = [hue("\u043B\u0430\u0437\u0443\u0440\u044C", 3), hue("\u043B\u0430\u0437\u0443\u0440\u044C", 4)];
var line = (px2, a, b, w, c) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1;
  for (let i = 0; i <= n; i++) {
    const X = mix(a[0], b[0], i / n), Y = mix(a[1], b[1], i / n);
    for (let y = -Math.ceil(w); y <= w; y++) for (let x = -Math.ceil(w); x <= w; x++) {
      const p = Math.floor(X + x), q = Math.floor(Y + y);
      if (x * x + y * y <= w * w && p >= 0 && q >= 0 && p < W && q < H) px2.set(p, q, c);
    }
  }
};
var dot2 = (px2, x, y, z, c, sl = 14) => {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x >= 0 && y >= 0 && x < W && y < H && z < px2.z[y * W + x] + sl) px2.set(x, y, c);
};
var joined = [["\u0448\u0435\u044F", "\u0433\u043E\u043B\u043E\u0432\u0430"], ["\u0448\u0435\u044F", "\u0442\u0435\u043B\u043E"], ["\u043B\u0430\u043F\u0430\u041F\u041B", "\u0442\u0435\u043B\u043E"], ["\u043B\u0430\u043F\u0430\u041F\u041F", "\u0442\u0435\u043B\u043E"], ["\u043B\u0430\u043F\u0430\u0417\u041B", "\u0442\u0435\u043B\u043E"], ["\u043B\u0430\u043F\u0430\u0417\u041F", "\u0442\u0435\u043B\u043E"]];
var painting_default = { title: "\u0413\u0440\u043E\u0437\u043E\u0432\u043E\u0439 \u0431\u0430\u0440\u0430\u043D", create: (seed2) => new Baran(seed2), joined, loop: { sec: ROUND, n: 1, paint: (px2, t) => scenery(SET, px2, t) }, compose: (s2, px2, m2, q) => compose2(SET, ROUND, s2, px2, m2, q) };

// tools/studio/codec.ts
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { parentPort, Worker, workerData } from "node:worker_threads";
import { constants, zstdCompressSync } from "node:zlib";
var CLIP = 4;
var MASKS = 32;
var RANKS = 32;
var LITS = 16;
var squeeze = (b) => zstdCompressSync(b, { params: { [constants.ZSTD_c_compressionLevel]: 19, [constants.ZSTD_c_windowLog]: 23 } });
var slot = (key) => key * 40503 + (key >>> 9) & 131071;
var PAST = 4;
var PAIR = 16777216;
var ONE = 33554432;
function walk(S4, clip, mvs, sink) {
  const { w: W3, h: H2 } = S4, N3 = W3 * H2, BW = Math.ceil(W3 / 8), BH = Math.ceil(H2 / 8), t = S4.tracks[clip.track], X = new Uint8Array(t.frames), back = new Uint8Array(S4.back), zero = new Uint8Array(N3);
  const past = Array.from({ length: PAST + 1 }, () => new Uint8Array(N3));
  const C = new Uint8Array(N3), M2 = new Uint8Array(BW * H2), had = new Uint8Array(BW * BH);
  let mvp = new Int32Array(BW * BH);
  const search = !mvs.length, frame2 = (f) => X.subarray((t.from + f) * N3, (t.from + f + 1) * N3), under = (f) => {
    if (t.still) return zero;
    const o = (t.heads[f * 4] * S4.loopFrames + (f + 1) % S4.loopFrames) * N3;
    return back.subarray(o, o + N3);
  };
  const raw = (f, to) => {
    const C2 = frame2(f), B = under(f);
    for (let i = 0; i < N3; i++) to[i] = C2[i] === B[i] ? 0 : C2[i];
    if (!t.still) {
      for (let y = 1; y < H2 - 1; y++) for (let i = y * W3 + 1; i < y * W3 + W3 - 1; i++) if (!to[i] && (C2[i - 1] !== B[i - 1] ? 1 : 0) + (C2[i + 1] !== B[i + 1] ? 1 : 0) + (C2[i - W3] !== B[i - W3] ? 1 : 0) + (C2[i + W3] !== B[i + W3] ? 1 : 0) > 2) to[i] = C2[i];
    }
  };
  if (!clip.first) for (let r = 1; r <= PAST; r++) raw(clip.from - r, past[r - 1]);
  for (let f = clip.from; f < clip.from + clip.n; f++) {
    const mv = search ? new Int32Array(BW * BH) : mvs[f - clip.from], F2 = past[0], G = past[PAST], deep = Math.min(PAST, f);
    let l = 0;
    raw(f, C);
    if (search) {
      mvs.push(mv);
      if (!t.still) for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
        const x0 = bx * 8, y0 = by * 8, x1 = Math.min(W3, x0 + 8), y1 = Math.min(H2, y0 + 8);
        const cost2 = (P2, dx, dy, cap) => {
          if (Math.abs(dx) > 127 || Math.abs(dy) > 127 || x0 + dx < 0 || x1 + dx > W3 || y0 + dy < 0 || y1 + dy > H2) return 99;
          let e = 0;
          for (let y = y0; y < y1; y++) {
            let i = y * W3 + x0;
            for (let o = i + dy * W3 + dx, x = x0; x < x1; x++, i++, o++) if (P2[o] !== C[i]) e++;
            if (e >= cap) return e;
          }
          return e;
        };
        let best = cost2(F2, 0, 0, 99), mx = 0, my = 0, ref = 0;
        if (best < 4) continue;
        const seen2 = /* @__PURE__ */ new Set([0]), look = (dx, dy, p) => {
          const e = cost2(F2, dx, dy, best - p);
          if (e < best - p) {
            best = e;
            mx = dx;
            my = dy;
          }
        };
        const like = (v, p) => {
          const m2 = v << 16 >> 16;
          if (!seen2.has(m2)) {
            seen2.add(m2);
            look(m2 << 24 >> 24, m2 >> 8, p);
          }
        };
        like(l & 65535, 0);
        if (by) {
          like(mv[b - BW], 1);
          if (bx < BW - 1) like(mv[b - BW + 1], 1);
        }
        like(mvp[b], 1);
        for (let r = 1; r <= 7 && best > 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) look(dx, dy, 2);
        if (best > 16) {
          const ax = mx * 2, ay = my * 2;
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.max(Math.abs(ax + dx), Math.abs(ay + dy)) > 7) look(ax + dx, ay + dy, 3);
        }
        for (let r = 1; r < deep && best > 5; r++) {
          const P2 = past[r], try1 = (dx, dy) => {
            const e = cost2(P2, dx, dy, best - 2);
            if (e < best - 2) {
              best = e;
              mx = dx;
              my = dy;
              ref = r;
            }
          }, ax = ref ? mx : mx * (r + 1), ay = ref ? my : my * (r + 1);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            try1(ax + dx, ay + dy);
            if ((ax || ay) && Math.abs(dx) < 2 && Math.abs(dy) < 2) try1(dx, dy);
          }
        }
        mv[b] = mx & 255 | (my & 255) << 8 | ref << 16;
        if (mv[b]) l = mv[b];
      }
    }
    G.set(F2);
    M2.fill(0);
    let blocks = 0;
    for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
      const m2 = mv[b], x0 = bx * 8, x1 = Math.min(W3, x0 + 8), y1 = Math.min(H2, by * 8 + 8), dx = m2 << 24 >> 24, dy = m2 << 16 >> 24, P2 = past[m2 >> 16];
      let fix = 0;
      for (let y = by * 8; y < y1; y++) {
        let bits = 0;
        for (let x = x0, i = y * W3 + x0; x < x1; x++, i++) {
          const v = m2 ? P2[i + dy * W3 + dx] : F2[i];
          G[i] = v;
          if (v !== C[i]) bits |= 1 << x - x0;
        }
        M2[y * BW + bx] = bits;
        fix |= bits;
      }
      had[b] = (m2 ? 1 : 0) | (fix ? 2 : 0);
      if (had[b]) blocks++;
    }
    sink.frame(blocks, f);
    let last = 0;
    l = 0;
    for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
      if (!had[b]) continue;
      const m2 = mv[b];
      sink.block(b - last, m2, m2 !== 0 && m2 === l, had[b] > 1);
      last = b + 1;
      if (m2) l = m2;
      if (had[b] < 2) continue;
      for (let y = by * 8, y1 = Math.min(H2, y + 8); y < y1; y++) {
        const bits = M2[y * BW + bx];
        sink.row(y ? M2[(y - 1) * BW + bx] : 0, bits);
        for (let q = bits; q; q &= q - 1) {
          const x = bx * 8 + 31 - Math.clz32(q & -q), i = y * W3 + x, c = C[i];
          sink.dot(G[i], x ? G[i - 1] : 0, y ? G[i - W3] : 0, c);
          G[i] = c;
        }
      }
    }
    past.unshift(past.pop());
    mvp = mv;
  }
}
var lg = (v) => v > 0 ? v * Math.log2(v) : 0;
var cost = (h, a = 0, n = h.length) => {
  let t = 0, s2 = 0;
  for (let i = a; i < a + n; i++) {
    t += h[i];
    s2 -= lg(h[i]);
  }
  return s2 + lg(t);
};
function group(hist, k) {
  const live2 = hist.map((h, i) => ({ h, ids: [i], c: cost(h), n: h.reduce((a, b) => a + b, 0) })).filter((g) => g.n).sort((a, b) => b.n - a.n), to = new Uint8Array(hist.length);
  while (live2.length > k) {
    const s2 = live2.pop();
    let best = 0, gain = Infinity;
    live2.forEach((g2, i) => {
      let t = 0, e = 0;
      for (let j = 0; j < g2.h.length; j++) {
        const v = g2.h[j] + s2.h[j];
        t += v;
        e -= lg(v);
      }
      const d = e + lg(t) - g2.c - s2.c;
      if (d < gain) {
        gain = d;
        best = i;
      }
    });
    const g = live2[best];
    g.h = g.h.map((v, j) => v + s2.h[j]);
    g.ids.push(...s2.ids);
    g.n += s2.n;
    g.c = cost(g.h);
    live2.sort((a, b) => b.n - a.n);
  }
  live2.forEach((g, i) => g.ids.forEach((j) => to[j] = i));
  return to;
}
function learn(parts) {
  const rows = Array.from({ length: 256 }, () => new Float64Array(256));
  for (const p of parts) p.rows.forEach((v, i) => rows[i >> 8][i & 255] += v);
  let all = 0;
  for (const p of parts) all += p.key.length;
  const ks = new Float64Array(all), at2 = /* @__PURE__ */ new Map();
  let o = 0;
  for (const p of parts) for (let i = 0; i < p.key.length; i++) {
    const k = p.key[i], j = at2.get(k);
    if (j === void 0) {
      at2.set(k, o);
      ks[o] = p.n[i];
      o++;
    } else ks[j] += p.n[i];
  }
  const list2 = [...at2.keys()].sort((a, b) => a - b), pairs = /* @__PURE__ */ new Map(), ones = Array.from({ length: 256 }, () => /* @__PURE__ */ new Map()), bump = (m2, c, v) => m2.set(c, (m2.get(c) ?? 0) + v);
  const each = (f) => {
    for (let i = 0; i < list2.length; ) {
      const key = Math.floor(list2[i] / 256), h = /* @__PURE__ */ new Map();
      for (; i < list2.length && Math.floor(list2[i] / 256) === key; i++) h.set(list2[i] % 256, ks[at2.get(list2[i])]);
      f(key, h);
    }
  };
  const pairOf = (key) => PAIR + (key >>> 8);
  each((key, h) => {
    let p = pairs.get(pairOf(key));
    if (!p) pairs.set(pairOf(key), p = /* @__PURE__ */ new Map());
    for (const [c, v] of h) bump(p, c, v);
  });
  const row = (key, by2, h) => {
    const top = [...by2].sort((a, b) => b[1] - a[1]).slice(0, 8).map((v) => v[0]), r = new Float64Array(9);
    for (const [c, v] of h) {
      const i = top.indexOf(c);
      r[i < 0 ? 8 : i] += v;
    }
    return { key, top, h: r };
  };
  const MISS = 6, KEEP = 60, price = (r, as) => {
    let t = 0, b = 0;
    for (let i = 0; i < 9; i++) t += as[i] + 0.1;
    for (let i = 0; i < 9; i++) if (r.h[i]) b -= r.h[i] * Math.log2((as[i] + 0.1) / t);
    return b + r.h[8] * MISS;
  };
  const out = [], rest = /* @__PURE__ */ new Map();
  each((key, h) => {
    let n = 0;
    for (const v of h.values()) n += v;
    const p = pairs.get(pairOf(key)), own = row(key, h, h), old = row(key, p, h);
    if (n > 5 && price(own, own.h) + KEEP < price(old, row(key, p, p).h)) out.push(own);
    else {
      let q = rest.get(pairOf(key));
      if (!q) rest.set(pairOf(key), q = /* @__PURE__ */ new Map());
      for (const [c, v] of h) bump(q, c, v);
      for (const [c, v] of h) bump(ones[key & 255], c, v);
    }
  });
  for (const [key, h] of rest) {
    let n = 0;
    for (const v of h.values()) n += v;
    if (n > 12) out.push(row(key, h, h));
  }
  ones.forEach((h, p) => {
    if (h.size) out.push(row(ONE + p, h, h));
  });
  const cell = (r) => {
    let t = 0;
    for (const v of r.h) t += v;
    return Math.floor(15.99 * r.h[0] / t) * 4 + (t > r.h[0] ? Math.floor(3.99 * r.h[1] / (t - r.h[0])) : 0);
  };
  out.sort((a, b) => b.h.reduce((x, y) => x + y) - a.h.reduce((x, y) => x + y));
  out.length = Math.min(out.length, 9e4);
  const cells = Array.from({ length: 64 }, () => new Float64Array(9));
  for (const r of out) r.h.forEach((v, j) => cells[cell(r)][j] += v);
  const by = group(cells, RANKS), keys = new Uint32Array(131072), guess = new Uint8Array(131072 * 8), grp = new Uint8Array(131072);
  out.forEach((r) => {
    let s2 = slot(r.key + 1);
    while (keys[s2]) s2 = s2 + 1 & 131071;
    keys[s2] = r.key + 1;
    guess.set(r.top, s2 * 8);
    grp[s2] = by[cell(r)];
  });
  const T2 = { keys, guess, group: grp, mask: group(rows, MASKS), lit: new Uint8Array(256) }, lits = Array.from({ length: 256 }, () => new Float64Array(256));
  for (const [k, v] of at2) {
    const key = Math.floor(k / 256), c = k % 256, s2 = seek(T2, key);
    if (s2 < 0 || !guess.subarray(s2 * 8, s2 * 8 + 8).includes(c)) lits[key & 255][c] += ks[v];
  }
  T2.lit = group(lits, LITS);
  return T2;
}
var find = (T2, key) => {
  let s2 = slot(key + 1);
  for (; ; ) {
    const k = T2.keys[s2];
    if (k === key + 1) return s2;
    if (!k) return -1;
    s2 = s2 + 1 & 131071;
  }
};
var seek = (T2, key) => {
  let s2 = find(T2, key);
  if (s2 < 0) s2 = find(T2, PAIR + (key >>> 8));
  return s2 < 0 ? find(T2, ONE + (key & 255)) : s2;
};
var Out = class {
  b = new Uint8Array(1024);
  n = 0;
  put(v) {
    if (this.n === this.b.length) {
      const b = new Uint8Array(this.n * 2);
      b.set(this.b);
      this.b = b;
    }
    this.b[this.n++] = v;
  }
  done() {
    return this.b.subarray(0, this.n);
  }
};
function write(S4, clip, mvs, T2) {
  const heads = new Out(), gap = new Out(), kind = new Out(), mx = new Out(), my = new Out(), old = new Out(), pool = (n) => Array.from({ length: n }, () => new Out()), mask = pool(MASKS), rank = pool(RANKS), lit = pool(LITS), run = new Uint8Array(RANKS), t = S4.tracks[clip.track];
  walk(S4, clip, mvs, {
    frame(blocks, f) {
      for (let i = 0; i < 4; i++) heads.put(t.heads[f * 4 + i]);
      heads.put(blocks & 255);
      heads.put(blocks >> 8);
    },
    block(g, m2, same, fix) {
      while (g > 254) {
        gap.put(255);
        g -= 255;
      }
      gap.put(g);
      kind.put((m2 ? same ? 2 : 1 : 0) + (fix ? 4 : 0));
      if (m2 && !same) {
        mx.put(m2 & 255);
        my.put(m2 >> 8 & 255);
        old.put(m2 >> 16);
      }
    },
    row(up, m2) {
      mask[T2.mask[up]].put(m2);
    },
    dot(p, l, u, c) {
      const s2 = seek(T2, p + l * 256 + u * 65536);
      if (s2 >= 0) {
        const g = T2.group[s2];
        let i = 0;
        while (i < 8 && T2.guess[s2 * 8 + i] !== c) i++;
        if (i === 0) {
          if (++run[g] === 31) {
            rank[g].put(248);
            run[g] = 0;
          }
          return;
        }
        rank[g].put(run[g] * 8 + i - 1);
        run[g] = 0;
        if (i < 8) return;
      }
      lit[T2.lit[p]].put(c);
    }
  });
  run.forEach((r, g) => {
    if (r) rank[g].put(248);
  });
  const parts = [heads, gap, kind, mx, my, old, ...mask, ...rank, ...lit].map((o) => o.n ? squeeze(o.done()) : Buffer.alloc(0)), size = Buffer.alloc(parts.length * 4);
  parts.forEach((p, i) => size.writeUInt32LE(p.length, i * 4));
  return Buffer.concat([size, ...parts]);
}
function codecWorker() {
  const S4 = workerData.codec, moves = /* @__PURE__ */ new Map(), count = /* @__PURE__ */ new Map(), rows = new Float64Array(65536);
  for (const i of S4.at) {
    const mvs = [];
    walk(S4, S4.clips[i], mvs, { frame() {
    }, block() {
    }, row(up, m2) {
      rows[up * 256 + m2]++;
    }, dot(p, l, u, c) {
      const k = (p + l * 256 + u * 65536) * 256 + c;
      count.set(k, (count.get(k) ?? 0) + 1);
    } });
    moves.set(i, mvs);
  }
  parentPort.postMessage({ count: { key: Float64Array.from(count.keys()), n: Uint32Array.from(count.values()), rows } });
  parentPort.once("message", (T2) => {
    for (const i of S4.at) parentPort.postMessage({ i, b: write(S4, S4.clips[i], moves.get(i), T2) });
    parentPort.close();
  });
}
async function pack2(w, h, fps2, loopFrames, back, tracks, self) {
  const clips = tracks.flatMap((t, track) => {
    const out = [], step2 = CLIP * fps2;
    for (let from = 0; from < t.n; from += step2) out.push({ track, from, n: Math.min(step2, t.n - from), first: !from });
    return out;
  });
  const K = Math.max(1, Math.min(8, cpus().length)), done = [];
  const team = Array.from({ length: K }, (_, k) => new Worker(self.startsWith("file:") ? fileURLToPath(self) : self, { argv: process.argv.slice(2), workerData: { codec: { w, h, loopFrames, back, tracks, clips, at: clips.map((_2, i) => i).filter((i) => i % K === k) } } }));
  const once = (wk) => new Promise((ok, no) => {
    wk.once("error", no);
    wk.once("message", (m2) => ok(m2.count));
  });
  const T2 = learn(await Promise.all(team.map(once)));
  await Promise.all(team.map((wk) => new Promise((ok, no) => {
    wk.on("error", no);
    wk.on("exit", () => ok());
    wk.on("message", (m2) => done[m2.i] = m2.b);
    wk.postMessage(T2);
  })));
  const plan = Buffer.alloc(131072 * 13 + 512);
  plan.set(new Uint8Array(T2.keys.buffer));
  for (let i = 0; i < 131072; i++) {
    for (let j = 0; j < 8; j++) plan[(4 + j) * 131072 + i] = T2.guess[i * 8 + j];
    plan[12 * 131072 + i] = T2.group[i];
  }
  plan.set(T2.mask, 13 * 131072);
  plan.set(T2.lit, 13 * 131072 + 256);
  return { tables: squeeze(plan), tracks: tracks.map((_, t) => clips.flatMap((c, i) => c.track === t ? [{ n: c.n, b: done[i] }] : [])) };
}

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
var pack3 = () => {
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
if (!isMainThread && workerData2.codec) codecWorker();
else if (!isMainThread) {
  const { frames, pokes } = workerData2;
  let n = 0;
  for (const at2 of frames) {
    while (n < at2) {
      if (pokes.includes(n)) s.poke?.([0, 0, 0]);
      s.tick();
      n++;
    }
    compose3(s, px);
    const f = pack3();
    parentPort2.postMessage({ at: at2, f }, [f.buffer]);
  }
  parentPort2.postMessage({ seen });
} else await main();
async function main() {
  const loops = [];
  for (let k = 0; art.loop && k < art.loop.n; k++) loops.push(Array.from({ length: LF }, (_, i) => {
    px.z.fill(1e9);
    px.obj.fill(0);
    art.loop.paint(px, i * step / 24, k);
    return pack3();
  }));
  const takes = [], warn = [], pokes = [], none = new Uint16Array(0);
  let n = 0, from = null, apart = 0, where = "";
  const go = (t) => {
    s.tick();
    n++;
    if (!t) return;
    if ((n - t.at) % step === 0) {
      const [dx, dy] = s.shift ?? [0, 0];
      t.f.push({ at: n, f: none, c: [], dx, dy, flash: Math.round((s.flash ?? 0) * 255) });
    }
    if (!t.name.split(", ").includes(s.now)) t.name += (t.name ? ", " : "") + s.now;
  };
  const meet = () => {
    if (art.loop && n % LT) throw new Error(`\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u043F\u043E\u0437\u0430 \u043D\u0435 \u043D\u0430 \u0441\u0442\u044B\u043A\u0435 \u043A\u0440\u0443\u0433\u0430 \u0444\u043E\u043D\u0430: \u0442\u0430\u043A\u0442 ${n}, \u043A\u0440\u0443\u0433 ${LT}`);
    const m2 = s.marks();
    if (!from) {
      from = m2;
      return;
    }
    for (const k in m2) if (from[k]) {
      const d = len(sub(m2[k], from[k]));
      if (d > apart) {
        apart = d;
        where = `${k}, ${s.T.toFixed(1)} \u0441`;
      }
    }
  };
  const record = (tap, cap) => {
    const t = { tap, name: "", at: n, f: [] };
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
    const t = { tap: false, name: "", at: n, f: [] };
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
    const all2 = takes.flatMap((t) => t.f), by = new Map(all2.map((q) => [q.at, q])), K = Math.max(1, Math.min(8, cpus2().length));
    await Promise.all(Array.from({ length: K }, (_, k) => new Promise((done, fail) => {
      const mine = all2.filter((_2, i) => Math.floor(i / CH) % K === k), w = new Worker2(fileURLToPath2(import.meta.url), { argv: process.argv.slice(2), workerData: { frames: mine.map((q) => q.at), pokes } });
      w.on("error", fail);
      w.on("message", (m2) => {
        if ("at" in m2) {
          by.get(m2.at).f = m2.f;
          return;
        }
        const c = m2.seen.map((v) => {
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
    const near = /* @__PURE__ */ new Map();
    if (seen.length > 3e3) for (const i of order) {
      const k = seen[i] & 15790320, v = near.get(k);
      if (v) v[1] += use[i];
      else near.set(k, [i, use[i]]);
    }
    else for (const i of order) near.set(-i - 1, [i, use[i]]);
    const top = [...near.values()].sort((a, b) => b[1] - a[1]).slice(0, 3e3), id3 = top.map((v) => v[0]), sum = top.map((v) => v[1]), M2 = id3.length, off = new Float64Array(M2).fill(1e6), D2 = new Float32Array(M2 * M2), out = [];
    for (let i = 0; i < M2; i++) for (let j = 0; j < M2; j++) D2[i * M2 + j] = gap(seen[id3[i]], seen[id3[j]]);
    while (out.length < Math.min(255, M2)) {
      let b = 0, best = -1;
      for (let c = 0; c < M2; c++) {
        let win = 0;
        for (let i = 0, k = c * M2; i < M2; i++, k++) if (D2[k] < off[i]) win += (off[i] - D2[k]) * sum[i];
        if (win > best) {
          best = win;
          b = c;
        }
      }
      out.push(id3[b]);
      for (let i = 0; i < M2; i++) off[i] = Math.min(off[i], D2[b * M2 + i]);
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
  const store = (z) => {
    const text = Buffer.from(z).toString("base64"), names = [];
    for (let o = 0; o < text.length; o += PART) {
      const d = `D${items.length + 1}`;
      items.push(mod(d, `return "${text.slice(o, o + PART)}"`));
      names.push(`"${d}"`);
    }
    return `{ ${names.join(", ")} }`;
  };
  const put = (b, at2, f, c) => {
    for (let k = 0; k < N2; k++) b[at2 + k] = to[c ? c[f[k]] : f[k]];
  };
  const room = (n2) => {
    const b = new SharedArrayBuffer(n2 * N2);
    return [b, new Uint8Array(b)];
  };
  const shots = takes.flatMap((t) => t.f), frames = shots.length, [film, all] = room(frames);
  shots.forEach((q, i) => put(all, i * N2, q.f, q.c));
  const [back, under] = room(loops.length * LF || 1);
  loops.forEach((l, k) => l.forEach((f, i) => put(under, (k * LF + i) * N2, f)));
  if (!loops.length) {
    const c = new Uint32Array(256);
    for (let i = 0; i < N2; i++) {
      c.fill(0);
      let m2 = 0;
      for (let f = 0; f < frames; f += CH / 2) {
        const v = all[f * N2 + i];
        if (++c[v] > c[m2]) m2 = v;
      }
      under[i] = m2;
    }
  }
  const round = loops.length ? LF : 1, many = loops.length || 1, tracks = [];
  let shown = 0;
  for (const t of takes) {
    const from2 = tracks.reduce((a, b) => a + b.n, 0), heads = new Uint8Array(t.f.length * 4);
    t.f.forEach((q, i) => {
      let best = 0, same = -1;
      for (let k = 0; k < many; k++) {
        const o = (k * round + (i + 1) % round) * N2, a = (from2 + i) * N2;
        let c = 0;
        for (let x = 0; x < N2; x++) if (under[o + x] === all[a + x]) c++;
        if (c > same) {
          same = c;
          best = k;
        }
      }
      shown += same;
      heads.set([best, q.dx + 128, q.dy + 128, q.flash], i * 4);
    });
    tracks.push({ frames: film, from: from2, n: t.f.length, heads, still: false });
  }
  for (let k = 0; k < many; k++) {
    const n2 = round > 1 ? round + 1 : 1, [b, lap] = room(n2);
    for (let i = 0; i < n2; i++) lap.set(under.subarray((k * round + (i + 1) % round) * N2).subarray(0, N2), i * N2);
    tracks.push({ frames: b, from: 0, n: n2, heads: new Uint8Array(n2 * 4), still: true });
  }
  const packed = await pack2(W, H, fps, round, back, tracks, import.meta.url), weigh = (i) => packed.tracks[i].reduce((a, c) => a + c.b.length, 0), clips = (i) => `{ ${packed.tracks[i].map((c) => `{ n = ${c.n}, d = ${store(c.b)} }`).join(", ")} }`;
  const tables = store(packed.tables), loopSpec = loops.length ? loops.map((_, k) => clips(takes.length + k)) : [clips(takes.length)];
  let bytes = 0, base = packed.tables.length;
  for (let k = 0; k < many; k++) base += weigh(takes.length + k);
  const spec = takes.map((t, i) => {
    const weight = weigh(i);
    bytes += weight;
    if (process.env.STUDIO_PARTS) console.log(`  ${(t.f.length / fps).toFixed(0).padStart(3)} \u0441  ${(weight / 1048576).toFixed(2)} \u041C\u0411  ${(weight / 1048576 / (t.f.length / fps) * 60).toFixed(1)} \u041C\u0411/\u043C\u0438\u043D  ${t.name}${t.tap ? " (\u043A\u0430\u0441\u0430\u043D\u0438\u0435)" : ""}`);
    return `		{ tap = ${t.tap}, name = ${JSON.stringify(t.name)}, chunks = ${clips(i)} },`;
  });
  const info = `return {
	title = ${JSON.stringify(art.title)}, w = ${W}, h = ${H}, fps = ${fps},
	palette = "${palette.toString("base64")}",
	tables = ${tables},
	loopFrames = ${round}, loops = { ${loopSpec.join(", ")} },
	takes = {
${spec.join("\n")}
	},
}`;
  const id2 = dir.replace(/\/out$/, "").split("/").at(-1), file = join(dir, `${id2}.rbxmx`);
  writeFileSync(file, `<roblox version="4"><Item class="Folder" referent="ROOT"><Properties><string name="Name">${id2}</string></Properties>${mod("Player", readFileSync(player, "utf8"))}${mod("Info", info)}<Item class="Folder" referent="DATA"><Properties><string name="Name">Data</string></Properties>${items.join("")}</Item></Item></roblox>`);
  if (process.env.STUDIO_DUMP) writeFileSync(process.env.STUDIO_DUMP, takes.flatMap((t) => t.f.map((q) => {
    const b = Buffer.alloc(N2 * 4), light = q.flash / 255;
    for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) {
      const c = to[q.c[q.f[Math.min(H - 1, Math.max(0, y + q.dy)) * W + Math.min(W - 1, Math.max(0, x + q.dx))]]] * 4;
      for (let i = 0; i < 3; i++) {
        const v = palette[c + i];
        b[k * 4 + i] = q.flash ? Math.floor(v + (255 - v) * light + 0.5) : v;
      }
      b[k * 4 + 3] = 255;
    }
    return createHash("sha256").update(b).digest("hex");
  })).join("\n"));
  const mb = (b) => b / 1048576, sec = frames / fps, rate = mb(bytes) / sec * 60;
  console.log(`${file}
${sec.toFixed(0)} \u0441, ${takes.filter((t) => !t.tap).length} \u043A\u0443\u0441\u043A\u043E\u0432${takes.some((t) => t.tap) ? " \u0438 \u043A\u0430\u0441\u0430\u043D\u0438\u0435" : ""}, ${fps} \u043A/\u0441, \u0446\u0432\u0435\u0442\u043E\u0432 ${seen.length}; \u0432\u0435\u0441\u0438\u0442 ${mb(bytes + base).toFixed(1)} \u041C\u0411: \u0444\u043E\u043D \u0438 \u0442\u0430\u0431\u043B\u0438\u0446\u0430 ${mb(base).toFixed(1)} \u043E\u0434\u0438\u043D \u0440\u0430\u0437, \u043C\u0438\u043D\u0443\u0442\u0430 ${rate.toFixed(1)} \u041C\u0411${loops.length ? `; \u0444\u043E\u043D\u043E\u043C \u0437\u0430\u043A\u0440\u044B\u0442\u043E ${(100 * shown / frames / N2).toFixed(0)}% \u044D\u043A\u0440\u0430\u043D\u0430` : ""}`);
  if (rate > 4) warn.push("\u0442\u044F\u0436\u0435\u043B\u043E: \u0431\u043E\u043B\u044C\u0448\u0435 4 \u041C\u0411 \u043D\u0430 \u043C\u0438\u043D\u0443\u0442\u0443. \u0412\u0435\u0441\u0438\u0442 \u0442\u043E, \u0447\u0442\u043E \u0448\u0435\u0432\u0435\u043B\u0438\u0442\u0441\u044F: \u043A\u0430\u0447\u0430\u043D\u0438\u0435 \u043D\u0430 \u0432\u0435\u0441\u044C \u044D\u043A\u0440\u0430\u043D \u043A\u043B\u0430\u0434\u0438 \u0432 loop, \u0442\u0440\u044F\u0441\u043A\u0443 \u0438 \u0432\u0441\u043F\u044B\u0448\u043A\u0443 \u2014 \u0432 shift \u0438 flash");
  for (const w of warn) console.log("\u26A0 " + w);
}
