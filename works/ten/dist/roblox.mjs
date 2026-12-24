// tools/studio/roblox.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { cpus as cpus2 } from "node:os";
import { join } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { isMainThread, parentPort as parentPort2, Worker as Worker2, workerData as workerData2 } from "node:worker_threads";

// works/ten/src/look.ts
var LOOK = {
  w: 480,
  h: 408,
  tilt: 0.2,
  dist: 340,
  zoom: 600,
  target: [0, 0, 54],
  cy: 242,
  light: [-0.62, 0.7, 0.34],
  steps: [-0.28, 0.2, 0.7],
  edge: 7
};

// works/ten/engine/math.ts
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

// works/ten/engine/camera.ts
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

// works/ten/engine/shapes.ts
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

// works/ten/engine/draw.ts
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
          let flat2 = null;
          if (m2.dec) {
            const q = m2.m ? inv(m2.m, sub(p, m2.c)) : p;
            const res = m2.dec(q, n, p);
            if (res) {
              if (typeof res[0] === "number") flat2 = res;
              else ramp = res;
            }
          }
          let col;
          if (flat2) col = flat2;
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
  const put2 = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const me = px2.obj[i], near = src[i] - (me ? thr : 0), other2 = src[i] - (me ? 0.8 : 0);
      let best = -1, bz = 1e9;
      if (x > 0 && px2.obj[i - 1] && src[i - 1] < bz && src[i - 1] < (px2.obj[i - 1] === me ? near : other2)) {
        best = i - 1;
        bz = src[best];
      }
      if (x < W - 1 && px2.obj[i + 1] && src[i + 1] < bz && src[i + 1] < (px2.obj[i + 1] === me ? near : other2)) {
        best = i + 1;
        bz = src[best];
      }
      if (y > 0 && px2.obj[i - W] && src[i - W] < bz && src[i - W] < (px2.obj[i - W] === me ? near : other2)) {
        best = i - W;
        bz = src[best];
      }
      if (y < H - 1 && px2.obj[i + W] && src[i + W] < bz && src[i + W] < (px2.obj[i + W] === me ? near : other2)) {
        best = i + W;
        bz = src[best];
      }
      if (best >= 0) put2.push(i, best);
    }
  for (let k = 0; k < put2.length; k += 2) {
    const o = put2[k + 1] * 3, d = put2[k] * 4;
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

// works/ten/engine/light.ts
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

// works/ten/engine/frame.ts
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

// works/ten/engine/rig.ts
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
  ell(F2, c, r, m2, cut2) {
    if (!this.dry) this.prims.push({ k: 0, t: this.tag, c: F2.p(c[0], c[1], c[2]), a: [lin(F2.f, r[0]), lin(F2.s, r[1]), lin(F2.u, r[2])], m: m2, cut: cut2 });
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
  dot(p, c, glow2 = 0, s2 = 1, bias = 0.6) {
    if (!this.dry && !this.thin) this.prims.push({ k: 3, t: this.tag, p, c, glow: glow2, s: s2, bias });
    return this;
  }
  line(a, b, c, glow2 = 0, bias = 0.3, w = 1) {
    if (!this.dry && !this.thin) this.prims.push({ k: 4, t: this.tag, a, b, c, glow: glow2, bias, w });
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
function paintRig(px2, r, obj, ink, sh2, tint2) {
  zb.fill(1e9);
  id.fill(-1);
  gl.fill(0);
  const D2 = px2.data, col = px2.ol, mats = [], clip = r.clipZ, gone = r.gone;
  let X02 = W, Y0 = H, X1 = -1, Y1 = -1;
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
  const put2 = (i, t, k, c, g, p) => {
    if (tint2) c = tint2(c, p, g);
    zb[i] = t;
    id[i] = k;
    const o = i * 3;
    col[o] = c[0];
    col[o + 1] = c[1];
    col[o + 2] = c[2];
    gl[i] = g * 255;
  };
  const P3 = [0, 0, 0];
  r.prims.forEach((q, k) => {
    if (q.k === 2 && q.g) skinM[q.g] = q.m;
    if (q.k === 0) {
      mats.push(q.m);
      const [A, B, C] = q.a, c = project(q.c), K2 = c[3] * 1.06;
      if (c[2] < 8) return;
      const ex = Math.hypot(A[0], B[0], C[0]) * K2 + 1, ey = Math.hypot(dot(A, UP), dot(B, UP), dot(C, UP)) * K2 + 1, x0 = Math.max(0, Math.floor(c[0] - ex)), x1 = Math.min(W - 1, Math.ceil(c[0] + ex)), y0 = Math.max(0, Math.floor(c[1] - ey)), y1 = Math.min(H - 1, Math.ceil(c[1] + ey));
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
        P3[0] = CAM[0] + r0 * t;
        P3[1] = CAM[1] + r1 * t;
        P3[2] = CAM[2] + r2 * t;
        if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
        let n = norm([Q[0] * A[0] * ia + Q[1] * B[0] * ib + Q[2] * C[0] * ic, Q[0] * A[1] * ia + Q[1] * B[1] * ib + Q[2] * C[1] * ic, Q[0] * A[2] * ia + Q[1] * B[2] * ib + Q[2] * C[2] * ic]);
        if (bk) n = [-n[0], -n[1], -n[2]];
        const an = q.m.fur || q.m.grain ? Math.atan2(Q[1], Q[0]) : 0;
        put2(i, t, k, shade(q.m, n, Q, P3, -Math.asin(Q[2] < -1 ? -1 : Q[2] > 1 ? 1 : Q[2]) * lc, an * (la + lb) * 0.5 * Math.sqrt(Math.max(0.08, 1 - Q[2] * Q[2])), k % 97, bk), g, P3);
      }
      X02 = Math.min(X02, x0);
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
        P3[0] = CAM[0] + r0 * T2;
        P3[1] = CAM[1] + r1 * T2;
        P3[2] = CAM[2] + r2 * T2;
        if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
        const n = norm([nx - camF[0] * nz2 - UP[0] * ny, -camF[1] * nz2 - UP[1] * ny, -camF[2] * nz2 - UP[2] * ny]);
        let Q = [t, 0, 0], ang = 0;
        if (need) {
          Q = [t, dot(n, s2), dot(n, f)];
          ang = Math.atan2(Q[1], Q[2]);
        }
        put2(i, T2, k, shade(q.m, n, Q, P3, t * ln, ang * rm, k % 97, 0), g, P3);
      }
      X02 = Math.min(X02, x0);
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
      const m2 = !face && q.two ? q.two : q.m, sg = face ? 1 : -1, bk = !face && !q.nn && !q.two ? -0.1 : 0, g = m2.glow ?? 0, s2 = p.map((v) => project(v));
      if (s2.some((v) => v[2] < 8)) return;
      for (let j = 1; j + 1 < p.length; j++) {
        const T2 = [s2[0], s2[j], s2[j + 1]], wp = [p[0], p[j], p[j + 1]], wn = q.nn ? [q.nn[0], q.nn[j], q.nn[j + 1]] : null;
        tri([T2[0][0], T2[0][1], 1 / T2[0][2]], [T2[1][0], T2[1][1], 1 / T2[1][2]], [T2[2][0], T2[2][1], 1 / T2[2][2]], 0, 0, 1, W, H, (x, y, iz, uu, vv) => {
          if (n0 > 1 && !row(y)) return;
          const i = y * W + x, dep = 1 / iz, r0 = RAY[i * 3], r1 = RAY[i * 3 + 1], r2 = RAY[i * 3 + 2], t = dep / (r0 * camF[0] + r1 * camF[1] + r2 * camF[2]) - q.bias;
          if (t >= zb[i]) return;
          P3[0] = CAM[0] + r0 * t;
          P3[1] = CAM[1] + r1 * t;
          P3[2] = CAM[2] + r2 * t;
          if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) return;
          let nn = sg > 0 ? n : [-n[0], -n[1], -n[2]];
          if (wn) {
            const a = 1 - uu - vv;
            nn = norm([(wn[0][0] * a + wn[1][0] * uu + wn[2][0] * vv) * sg, (wn[0][1] * a + wn[1][1] * uu + wn[2][1] * vv) * sg, (wn[0][2] * a + wn[1][2] * uu + wn[2][2] * vv) * sg]);
          }
          const w0 = 1 - uu - vv, uv = q.uv, fu = uv ? uv[0][0] * w0 + uv[j][0] * uu + uv[j + 1][0] * vv : P3[2], fv = uv ? uv[0][1] * w0 + uv[j][1] * uu + uv[j + 1][1] * vv : P3[0];
          put2(i, t, q.g ? 2e4 + q.g : k, shade(m2, nn, uv ? [fu, fv, 0] : [P3[0], P3[1], P3[2]], P3, fu, fv, 1, bk), g, P3);
          if (x < X02) X02 = x;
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
          P3[0] = CAM[0] + RAY[i * 3] * T2;
          P3[1] = CAM[1] + RAY[i * 3 + 1] * T2;
          P3[2] = CAM[2] + RAY[i * 3 + 2] * T2;
          if (clip !== void 0 && P3[2] < clip || gone && gone(P3)) continue;
          put2(i, T2, k, q.c, q.glow, P3);
          if (x < X02) X02 = x;
          if (x > X1) X1 = x;
          if (y < Y0) Y0 = y;
          if (y > Y1) Y1 = y;
        }
      }
    }
  });
  if (X1 < X02) return;
  X02 = Math.max(0, X02 - 1);
  Y0 = Math.max(0, Y0 - 1);
  X1 = Math.min(W - 1, X1 + 1);
  Y1 = Math.min(H - 1, Y1 + 1);
  const matOf = (k) => k >= 2e4 ? skinM[k - 2e4] : mats[k];
  const thr = ink.inner ?? 2.2, O = ink.out;
  ow.fill(0);
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X02; x <= X1; x++) {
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
  for (let y = Y0; y <= Y1; y++) if (mine(y)) for (let x = X02; x <= X1; x++) {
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

// works/ten/engine/move.ts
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

// works/ten/src/actor.ts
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

// works/ten/engine/palette.ts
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
var mixRGB = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
var memo = /* @__PURE__ */ new Map();
var tint = (w) => {
  let c = memo.get(w);
  if (!c) {
    const m2 = /^([а-я]+)([\d.]*)$/.exec(w), k = +m2[2], f = FAMILY[m2[1]];
    c = w === "\u043D\u043E\u0447\u044C" ? NIGHT : w === "\u0431\u0435\u043B\u044B\u0439" ? WHITE : mixRGB(f[Math.floor(k)], f[Math.ceil(k)], k % 1);
    memo.set(w, c);
  }
  return c;
};

// works/ten/engine/body.ts
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var spline = (P3, t) => {
  const x = clamp(t, 0, 0.999999) * (P3.length - 1), i = Math.floor(x), a = x - i, b = a * a, c = b * a, p = P3[Math.max(0, i - 1)], q = P3[i], u = P3[i + 1], v = P3[Math.min(P3.length - 1, i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * q[k] + (u[k] - p[k]) * a + (2 * p[k] - 5 * q[k] + 4 * u[k] - v[k]) * b + (3 * q[k] - p[k] - 3 * u[k] + v[k]) * c));
};
var num = (P3, t) => {
  const x = clamp(t, 0, 0.999999) * (P3.length - 1), i = Math.floor(x), a = x - i, p = P3[Math.max(0, i - 1)], q = P3[i], u = P3[i + 1], v = P3[Math.min(P3.length - 1, i + 2)];
  return 0.5 * (2 * q + (u - p) * a + (2 * p - 5 * q + 4 * u - v) * a * a + (3 * q - p - 3 * u + v) * a * a * a);
};
var TAU = Math.PI * 2;
function hide(r, K2, o) {
  if (r.dry || r.thin) return (t) => ({ p: K2[Math.round(clamp(t) * (K2.length - 1))].c, n: [0, 0, 1], d: [1, 0, 0] });
  const n = o.n ?? 18, m2 = o.m ?? (K2.length - 1) * 4, g = ++r.skin, C = K2.map((k) => k.c), S4 = K2.map((k) => k.s), F2 = K2.map((k) => k.f), w = K2.map((k) => k.w), fa = K2.map((k) => k.a), fb = K2.map((k) => k.b), e = K2.map((k) => k.e ?? 2);
  let ct = -1, c = C[0], s2 = S4[0], f = F2[0], wt = 0, at0 = 0, bt = 0, ex = 1;
  const at = (t, a) => {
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
    G.push(Array.from({ length: n }, (_, j) => at(i / m2, j / n * TAU)));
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
    const p = at(t, a), q = sub(at(t, a + 0.05), at(t, a - 0.05)), d = sub(at(Math.min(1, t + 0.02), a), at(Math.max(0, t - 0.02), a));
    let k = norm(cross(q, d));
    if (dot(k, sub(p, spline(C, t))) < 0) k = mul(k, -1);
    return { p: add(p, k, out), n: k, d: norm(d) };
  };
}

// works/ten/src/kit.ts
var TAU2 = Math.PI * 2;
var P2 = (s2) => s2.split(" ").map((h) => h[0] === "#" ? hex(h) : tint(h));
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
var fbm = (x, y) => nz(x, y) * 0.55 + nz(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + nz(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
var B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
var bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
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
var WHITE2 = [255, 255, 255];
function eye(r, E, w, h, q) {
  r.ell(E, [0, 0, 0], [0.5 * w, w, h], q.white);
  const I = E.at(0, q.lx * 0.4 * w, q.ly * 0.36 * h), e = 1 - 0.2 * (q.lx * q.lx + q.ly * q.ly), k = q.pk ?? 1;
  r.ell(I, [0.36 * w * e, 0, 0], [0.2 * w, 0.62 * w * k, 0.68 * h * k], q.iris);
  r.ell(I, [0.43 * w * e, 0, 0], [0.18 * w, 0.4 * w * k, 0.48 * h * k], q.pupil);
  r.ell(I, [0.6 * w * e, -0.2 * w, 0.27 * h], [0.06 * w, 0.18 * w, 0.18 * w], { T: [WHITE2, WHITE2, WHITE2, WHITE2], glow: 0.55 });
  const sl = q.slant ?? 0;
  if (q.lid) {
    const c = 1 - 2 * q.lid;
    r.ell(E, [0.06 * w, 0, 0], [0.6 * w, 1.1 * w, 1.1 * h], q.skin, (z) => z[2] < c + sl * z[1]);
    curve(r, [-0.9, -0.5, 0, 0.5, 0.9].map((u) => {
      const z = c + sl * u;
      return E.p(0.66 * w * Math.sqrt(Math.max(0, 1 - u * u * 0.8 - z * z * 0.8)) + 0.05, u * w * 1.05, z * h * 1.08);
    }), 0.11 * w, 0.11 * w, q.ink);
  }
  if (q.low) {
    const c = -1 + 2 * q.low;
    r.ell(E, [0.06 * w, 0, 0], [0.6 * w, 1.1 * w, 1.1 * h], q.skin, (z) => z[2] > c);
  }
}
var S = 2;
var EYE = [CAM[0] / S, CAM[1] / S, CAM[2] / S];

// works/ten/src/skin.ts
var INK = tint("\u043D\u043E\u0447\u044C");
var T = {
  wall: P2("\u0438\u0437\u0443\u043C\u0440\u0443\u04340.5 \u0438\u0437\u0443\u043C\u0440\u0443\u04340.9 \u0438\u0437\u0443\u043C\u0440\u0443\u04341.25 \u0438\u0437\u0443\u043C\u0440\u0443\u04341.55 \u0438\u0437\u0443\u043C\u0440\u0443\u04341.9 \u0438\u0437\u0443\u043C\u0440\u0443\u04342.35 \u0438\u0437\u0443\u043C\u0440\u0443\u04342.9 \u0438\u0437\u0443\u043C\u0440\u0443\u04343.6 \u0437\u043E\u043B\u043E\u0442\u043E4.2 \u0437\u043E\u043B\u043E\u0442\u043E5"),
  table: P2("\u043D\u043E\u0447\u044C \u0434\u0435\u0440\u0435\u0432\u043E0 \u0434\u0435\u0440\u0435\u0432\u043E0.7 \u0434\u0435\u0440\u0435\u0432\u043E1.2 \u0434\u0435\u0440\u0435\u0432\u043E1.8 \u0434\u0435\u0440\u0435\u0432\u043E2.5 \u044F\u043D\u0442\u0430\u0440\u044C3.4 \u044F\u043D\u0442\u0430\u0440\u044C4.4"),
  core: P2("\u043D\u043E\u0447\u044C \u0438\u0437\u0443\u043C\u0440\u0443\u04340"),
  film: P2("\u0438\u0437\u0443\u043C\u0440\u0443\u04340 \u0438\u0437\u0443\u043C\u0440\u0443\u04340.5 \u0438\u0437\u0443\u043C\u0440\u0443\u04340.8"),
  red: P2("\u0430\u043B\u044B\u04390.5 \u0430\u043B\u044B\u04391.5 \u0430\u043B\u044B\u04392.6 \u0430\u043B\u044B\u04393.4 \u0430\u043B\u044B\u04394.3"),
  redd: P2("\u0430\u043B\u044B\u04390 \u0430\u043B\u044B\u04390.8 \u0430\u043B\u044B\u04391.6 \u0430\u043B\u044B\u04392.4 \u0430\u043B\u044B\u04393.2"),
  gold: P2("\u044F\u043D\u0442\u0430\u0440\u044C1 \u0437\u043E\u043B\u043E\u0442\u043E2 \u0437\u043E\u043B\u043E\u0442\u043E3 \u0437\u043E\u043B\u043E\u0442\u043E4 \u0437\u043E\u043B\u043E\u0442\u043E5"),
  brass: P2("\u0434\u0435\u0440\u0435\u0432\u043E0 \u044F\u043D\u0442\u0430\u0440\u044C1.4 \u0437\u043E\u043B\u043E\u0442\u043E2.4 \u0437\u043E\u043B\u043E\u0442\u043E3.4 \u0437\u043E\u043B\u043E\u0442\u043E5"),
  wax: P2("\u043A\u043E\u0441\u0442\u044C2 \u043A\u043E\u0441\u0442\u044C3 \u043A\u043E\u0441\u0442\u044C4 \u043A\u043E\u0441\u0442\u044C5 \u0431\u0435\u043B\u044B\u0439"),
  wood: P2("\u0434\u0435\u0440\u0435\u0432\u043E0 \u0434\u0435\u0440\u0435\u0432\u043E1 \u0434\u0435\u0440\u0435\u0432\u043E2 \u0434\u0435\u0440\u0435\u0432\u043E3 \u0434\u0435\u0440\u0435\u0432\u043E4"),
  pale: P2("\u0434\u0435\u0440\u0435\u0432\u043E1 \u0434\u0435\u0440\u0435\u0432\u043E3 \u0434\u0435\u0440\u0435\u0432\u043E4 \u043A\u043E\u0441\u0442\u044C5 \u0431\u0435\u043B\u044B\u0439"),
  steel: P2("\u043D\u043E\u0447\u044C \u043A\u0430\u043C\u0435\u043D\u044C1 \u043A\u0430\u043C\u0435\u043D\u044C3 \u043A\u0430\u043C\u0435\u043D\u044C4 \u0431\u0435\u043B\u044B\u0439"),
  wht: P2("\u043A\u0430\u043C\u0435\u043D\u044C4 \u043A\u0430\u043C\u0435\u043D\u044C5 \u0431\u0435\u043B\u044B\u0439 \u0431\u0435\u043B\u044B\u0439 \u0431\u0435\u043B\u044B\u0439"),
  flame: P2("\u044F\u043D\u0442\u0430\u0440\u044C3 \u0437\u043E\u043B\u043E\u0442\u043E3 \u0437\u043E\u043B\u043E\u0442\u043E4 \u0437\u043E\u043B\u043E\u0442\u043E5 \u0431\u0435\u043B\u044B\u0439"),
  box: P2("\u0438\u0437\u0443\u043C\u0440\u0443\u04340 \u0438\u0437\u0443\u043C\u0440\u0443\u04341 \u0438\u0437\u0443\u043C\u0440\u0443\u04342 \u0438\u0437\u0443\u043C\u0440\u0443\u04343 \u0438\u0437\u0443\u043C\u0440\u0443\u04344"),
  tip: P2("\u0430\u043B\u044B\u04390 \u0430\u043B\u044B\u04391 \u0430\u043B\u044B\u04392 \u0430\u043B\u044B\u04393 \u0430\u043B\u044B\u04394"),
  paper: P2("\u043A\u043E\u0441\u0442\u044C2 \u043A\u043E\u0441\u0442\u044C3 \u043A\u043E\u0441\u0442\u044C4 \u043A\u043E\u0441\u0442\u044C5 \u0431\u0435\u043B\u044B\u0439")
};
var m = (t, o = {}) => ({ T: t, ...o });
var M = { ink: m([INK, INK, INK, INK]), red: m(T.red), redd: m(T.redd), gold: m(T.gold, { spec: true }), brass: m(T.brass, { spec: true }), wax: m(T.wax), wood: m(T.wood), pale: m(T.pale), steel: m(T.steel, { spec: true }), wht: m(T.wht), flame: m(T.flame, { glow: 1, soft: true }), box: m(T.box), tip: m(T.tip), paper: m(T.paper), thread: m(T.red, { bias: -0.05 }) };

// works/ten/src/scene.ts
var ROUND = 4;
var WALL = -46;
var FRONT = 37;
var CAN = [-33, 10, 0];
var POST = [11, -7, 0];
var TOP = 26;
var HOT = [-9, 31];
var step = (T2, v, x, y, k) => T2[Math.max(0, Math.min(T2.length - 1, Math.floor(v + (bay(x, y) - 0.5) * k)))];
function damask(X, Z2) {
  const w = 21, h = 30, r = Math.floor(Z2 / h), u0 = X / w + (r & 1 ? 0.5 : 0), u = (u0 - Math.floor(u0) - 0.5) * w, v = (Z2 / h - r - 0.5) * h, e = 5.2 + 5.2 * Math.cos(v / h * TAU2);
  if (Math.abs(Math.abs(u) - e) < 0.42) return 1;
  if (Math.abs(Math.abs(u) - e + 1.5) < 0.22) return 1;
  const a = Math.atan2(v, u), d = Math.hypot(u, v), p = 3 + 2.7 * Math.abs(Math.cos(a * 2.5 + 0.785)) ** 0.7;
  if (d < 1.1) return -1;
  if (d < p) return Math.abs(Math.sin(a * 2.5 + 0.785)) < 0.14 && d > 1.6 ? -1 : 1;
  if (d > p + 1 && d < p + 1.5 && Math.abs(v) < 5) return 1;
  const l = Math.hypot(u, Math.abs(v) - 8.4);
  if (l < 1.3 - Math.abs(u) * 0.2) return 1;
  return 0;
}
var glow = (X, Z2) => {
  const a = Math.atan2(Z2 - HOT[1], X - HOT[0]), d = Math.hypot((X - HOT[0]) * 0.94, (Z2 - HOT[1]) * 1.06) * (1 + 0.035 * Math.sin(a * 9 + 1) + 0.03 * Math.sin(a * 5));
  return 9.7 - d / 9.6;
};
function spot(x, y, r) {
  if (r[2] < 0) {
    const t2 = -EYE[2] / r[2], X2 = EYE[0] + r[0] * t2, Y = EYE[1] + r[1] * t2;
    if (Y > WALL && Y < FRONT) {
      const d = Math.hypot(X2 - CAN[0], (Y - CAN[1]) * 1.15), lv = 7.6 - d / 12.5 + 1.2 * Math.max(0, 1 - Math.hypot(X2 - HOT[0], Y - WALL) / 40), k = Math.floor((Y + 100) / 13.4), v = (Y + 100) / 13.4 - k;
      {
        const c = Math.cos(-0.22), s2 = Math.sin(-0.22), u = (X2 - 47) * c + (Y + 20) * s2, w = -(X2 - 47) * s2 + (Y + 20) * c;
        if (Math.abs(u) < 15 && Math.abs(w) < 13) {
          if (cut(u + 1, w)) {
            if (cut(u + 1, w - 0.9)) return [t2, step(T.table, lv - 0.6, x, y, 0.6), true];
            return [t2, T.redd[0], true];
          }
          const e = 15 - Math.abs(u) < 0.5 || 13 - Math.abs(w) < 0.6;
          return [t2, e ? T.red[4] : Math.abs((u + w * 0) / 7.5 % 1) < 0.05 ? T.red[1] : step(T.red, 1.35 + lv * 0.24, x, y, 0.4), true];
        }
        if (Math.abs(u - 0.8) < 15 && Math.abs(w - 1) < 13) return [t2, T.table[0], true];
      }
      if (v < 0.05) return [t2, step(T.table, lv - 2.4, x, y, 0.4), true];
      const g = Math.sin(Y * 3.1 + 4 * nz(X2 * 0.045 + k * 7, v * 2.6)), kn = Math.hypot((X2 - (hash(k, 2) - 0.5) * 110) * 0.42, (v - 0.5) * 13.4);
      return [t2, step(T.table, lv + (kn < 3.4 ? Math.floor(kn * 1.3) & 1 ? -1 : 0.3 : g > 0.8 ? -0.95 : g < -0.86 ? 0.55 : 0) + (hash(k, 5) - 0.5) * 0.5, x, y, 0.55), true];
    }
    if (Y >= FRONT) {
      const t22 = (FRONT - EYE[1]) / r[1], Z3 = EYE[2] + r[2] * t22, X22 = EYE[0] + r[0] * t22;
      const q = Math.sin(Z3 * 2.6 + 3 * nz(X22 * 0.05, Z3 * 0.3));
      return [t22, Z3 > -1.3 ? T.table[5] : Z3 > -2 ? T.table[2] : step(T.table, 2.2 - Math.abs(X22 + 20) / 60 + (q > 0.7 ? -1 : 0) + Z3 * 0.05, x, y, 0.5), false];
    }
  }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z2 = EYE[2] + r[2] * t, L2 = glow(X, Z2);
  if (Z2 < 0.8) return [t, T.wall[0], false];
  return [t, step(T.wall, L2 + damask(X, Z2) * 0.8 + (fbm(X / 7, Z2 / 7) - 0.5) * 0.8, x, y, 0.62), false];
}
var HOLE = [[-11, -1], [-7.4, -4.4], [-4, -2], [0, -7.4], [6.6, -8], [4.4, -3], [11, -3.4], [12, 1.6], [5, 1.4], [0.6, 5], [-4.4, 4], [-7, 0.2]];
var cut = (x, y) => {
  let c = false;
  for (let i = 0, j = HOLE.length - 1; i < HOLE.length; j = i++) {
    const a = HOLE[i], b = HOLE[j];
    if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
function live(px2, t, st2) {
  const u = t / ROUND;
  for (let i = 0; i < 22; i++) {
    const q = (u + hash(i, 4)) % 1, x = Math.round((0.12 + hash(i, 1) * 0.6) * W + Math.sin((q + hash(i, 6)) * TAU2) * 9), y = Math.round((0.2 + hash(i, 2) * 0.5) * H - q * 16 + 8), o = y * W + x;
    if (q < 0.12 || q > 0.88 || st2.set[o]) continue;
    px2.set(x, y, T.wall[9]);
    if (i % 3 === 0) px2.set(x + 1, y, T.wall[9]);
  }
}
var flat = (o) => new F3(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]);
var props = (r) => {
  r.skin = 6e3;
  r.tag = "\u0441\u0432\u0435\u0447\u0430";
  const C = flat(CAN);
  lathe(r, C, [[0, 9], [0.5, 10.4], [2.2, 12.2], [2.7, 12], [1.3, 9.6], [1.2, 5]], M.brass, { n: 34, m: 14, cap1: true });
  lathe(r, C, [[1, 4.6], [2, 5], [4.6, 4.4], [6.4, 5.4], [7, 5.2]], M.brass, { n: 24, m: 10, cap1: true });
  {
    const Q = Array.from({ length: 13 }, (_, i) => {
      const a = i / 12 * TAU2;
      return [CAN[0] - 15 + Math.cos(a) * 3.8, CAN[1] + 2, 4.2 + Math.sin(a) * 3.4];
    });
    curve(r, Q, 0.85, 0.85, M.brass);
  }
  lathe(r, C, [[6.4, 3.6], [16.6, 3.5], [17.6, 3.7], [17.9, 3.1], [17.1, 1]], M.wax, { n: 22, m: 14, cap1: true });
  for (const [a, l, w] of [[1.1, 7, 0.95], [1.9, 4.4, 0.8], [2.6, 8.6, 1], [0.3, 5.4, 0.85], [3.6, 6, 0.9]]) {
    const p = (z, k = 0) => [CAN[0] + Math.cos(a) * (3.5 + k), CAN[1] + Math.sin(a) * (3.5 + k), z];
    r.cap(p(17.6), p(17.8 - l, 0.25), w * 0.7, w, M.wax);
    r.ball(p(17.5 - l, 0.35), w * 1.2, M.wax);
  }
  r.tag = "\u043A\u0430\u0442\u0443\u0448\u043A\u0430";
  const S4 = flat(POST);
  lathe(r, S4, [[0, 7.6], [0.5, 8], [2.2, 8], [2.8, 6.4]], M.pale, { n: 30, m: 8, cap1: true });
  lathe(r, S4, [[11.2, 6.4], [11.8, 8], [13.4, 8], [13.9, 7.6]], M.pale, { n: 30, m: 8, cap1: true });
  r.cap([POST[0], POST[1], 13.9], [POST[0], POST[1], 14.3], 1.4, 1.2, M.ink);
  for (let i = 0; i < 10; i++) for (let k = 0; k < 16; k++) {
    const g = (j) => S4.p(Math.sin(j / 16 * Math.PI) * 6.2, Math.cos(j / 16 * Math.PI) * 6.2, 3.2 + i * 0.86 + j / 16 * 0.5);
    r.cap(g(k), g(k + 1), 0.6, 0.6, i % 3 === 1 ? M.redd : M.thread);
  }
  r.tag = "\u043D\u0438\u0442\u043A\u0430";
  curve(r, smoothLine([add(POST, [6.2, 0.6, 4]), add(POST, [8.8, 6, 0.6]), [15, 9, 0.35], [24, 15, 0.35], [19, 24, 0.35], [8, 21, 0.35], [2, 25, 0.35], [-6, 24, 0.35]], 60), 0.42, 0.36, M.red);
  r.tag = "\u043D\u043E\u0436\u043D\u0438\u0446\u044B";
  {
    const O = [40, 14, 0.9];
    for (const [a, z] of [[2.62, 0], [3.42, 0.7]]) {
      const d = [Math.cos(a), Math.sin(a) * -1, 0], n = [-d[1], d[0], 0], s2 = z ? 1 : -1, p = (l, w) => [O[0] + d[0] * l + n[0] * w, O[1] + d[1] * l + n[1] * w, O[2] + z];
      r.poly([p(-3, -1.5 * s2), p(0, -1.9 * s2), p(12, -1.3 * s2), p(21, 0.5 * s2), p(-1, 1.3 * s2)], M.steel, 0.2);
      r.poly([p(0, -1.9 * s2), p(12, -1.3 * s2), p(21, 0.5 * s2), p(12, -0.5 * s2), p(0, -0.7 * s2)], M.wht, 0.5);
      const Q = Array.from({ length: 15 }, (_, i) => {
        const b = i / 14 * TAU2;
        return add(p(-10.6 + Math.cos(b) * 4.4, -2.7 * s2 + Math.sin(b) * 3.1), [0, 0, 0.6]);
      });
      curve(r, [p(-2, -0.4 * s2), p(-6.6, -1.8 * s2)], 1.4, 1.2, M.brass);
      curve(r, Q, 1.05, 1.05, M.brass);
    }
    r.ball(add(O, [0, 0, 1.4]), 1.1, M.gold);
  }
  r.tag = "\u043A\u043E\u0440\u043E\u0431\u043E\u043A";
  {
    const F2 = F3.yaw(0.32, [-56, -23, 0]), q = (a, b, c) => F2.p(a, b, c), g = (P3, m2, b = 0) => r.poly(P3, m2, b);
    g([q(-9, 5.6, 0), q(9, 5.6, 0), q(9, 5.6, 5.4), q(-9, 5.6, 5.4)], M.redd);
    g([q(-9, -5.6, 5.4), q(9, -5.6, 5.4), q(9, 5.6, 5.4), q(-9, 5.6, 5.4)], M.box);
    g([q(9, 5.6, 0), q(9, -5.6, 0), q(9, -5.6, 5.4), q(9, 5.6, 5.4)], M.pale);
    g([q(-6.8, -3.8, 5.45), q(6.8, -3.8, 5.45), q(6.8, 3.8, 5.45), q(-6.8, 3.8, 5.45)], M.paper, 0.3);
    g([q(-1, -3, 5.5), q(3.4, 0, 5.5), q(-1, 3, 5.5), q(-4.6, 0, 5.5)], M.red, 0.5);
    g([q(9, 4.8, 0.6), q(13, 4.8, 0.6), q(13, 4.8, 4.8), q(9, 4.8, 4.8)], M.pale);
    g([q(9, -4.8, 4.8), q(13, -4.8, 4.8), q(13, 4.8, 4.8), q(9, 4.8, 4.8)], M.wood);
    for (let i = 0; i < 5; i++) {
      r.cap(q(8.6, -3.6 + i * 1.7, 4.9), q(12, -3.6 + i * 1.7, 5), 0.42, 0.42, M.pale);
      r.ball(q(12.4, -3.6 + i * 1.7, 5), 0.78, M.tip);
    }
  }
  r.tag = "\u043E\u0431\u0440\u0435\u0437\u043E\u043A";
  for (const [x, y, a, l] of [[26, 4, 0.5, 4], [31, 27, 2, 3.4], [-8, 5, 1.1, 3], [56, 6, 0.1, 3.6], [20, -22, 2.6, 3]]) {
    const c = Math.cos(a) * l, s2 = Math.sin(a) * l;
    r.poly([[x - c, y - s2, 0.3], [x + s2 * 0.5, y - c * 0.5, 1.5], [x + c, y + s2, 0.4], [x - s2 * 0.4, y + c * 0.4, 0.2]], M.red, 0.3, void 0, M.redd);
  }
};
var LIE = [-13, 21, 0.5];
var LIEA = 0.24;
function match(r, p, a, b) {
  r.tag = "\u0441\u043F\u0438\u0447\u043A\u0430";
  const d = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
  r.cap(p, add(p, d, 9), 0.45, 0.45, M.pale);
  r.cap(add(p, d, 9), add(p, d, 12), 0.5, 0.62, M.ink);
}
function flame(r, t, k, g) {
  r.tag = "\u043F\u043B\u0430\u043C\u044F";
  const b = [CAN[0], CAN[1], 17.4], u = t / ROUND * TAU2;
  r.cap(b, [b[0] + 0.3, b[1], 19.4], 0.42, 0.36, M.ink);
  if (k < 0.06) {
    r.ball([b[0] + 0.3, b[1], 19.6], 0.5, { ...M.flame, T: [T.tip[3], T.tip[3], T.tip[3], T.tip[3]] });
    return;
  }
  const w = 0.5 * Math.sin(u * 5) + 0.35 * Math.sin(u * 9 + 1), h = (9.6 + 0.8 * Math.sin(u * 7)) * k, x = (z) => (w * 0.5 + g * 9) * Math.max(0, z / 9.6) ** 1.7, lay2 = (c, q, up, z0, f) => {
    const m2 = { T: [c, c, c, c], glow: 1, soft: true };
    let p = null, pr = 0;
    for (let i = 0; i <= 9; i++) {
      const e = i / 9, z = z0 + e * h * up, R = q * Math.sin(Math.PI * Math.min(1, (e * 0.86 + 0.14) ** 0.72)) * (1 - e * 0.25) * Math.sqrt(Math.min(1.15, k)), n = [b[0] + 0.3 + x(z), b[1] + f, 18.4 + z * (1 - Math.abs(g) * 0.42)];
      if (p) r.cap(p, n, Math.max(0.12, pr), Math.max(0.12, R), m2);
      p = n;
      pr = R;
    }
  };
  lay2(T.flame[0], 2.7, 1.12, -0.4, 0);
  lay2(T.flame[2], 2, 0.86, -0.1, 1.4);
  lay2(T.flame[4], 1.15, 0.52, 0.3, 2.6);
}

// works/ten/src/bird.ts
var Z = 1.22;
function bird(r, A, t) {
  r.skin = 1e3;
  const o = [POST[0], POST[1], TOP + 5 + A.bz + 0.25 * Math.sin(t * TAU2 / 2)], F2 = F3.yaw(A.byaw, o).pitch(A.bpit).roll(A.brol + 0.02 * Math.sin(t * TAU2 / 4)).scale(Z), p = (a, b, c) => F2.p(a, b, c);
  r.tag = "\u043F\u0430\u043B\u043E\u0447\u043A\u0430";
  r.cap([POST[0], POST[1], 13.6], [o[0], o[1], o[2] - 4], 0.62, 0.62, M.pale);
  r.tag = "\u0442\u0435\u043B\u043E";
  const N3 = p(5.6, 0, 4.4), B = p(-8, 0, 2.6), R = p(-1.5, 0, 5.4), Kl = p(-0.5, 0, -5), C = p(6.8, 0, -1.4);
  for (const s2 of [-1, 1]) {
    const L2 = p(0.4, s2 * 4.2, -0.2), g = (P3, m2 = M.red, b = 0) => r.poly(s2 > 0 ? P3 : [...P3].reverse(), m2, b);
    g([C, N3, L2]);
    g([N3, R, L2], M.red, 0.1);
    g([R, B, L2], M.redd);
    g([B, Kl, L2], M.redd);
    g([Kl, C, L2], M.red);
    for (const [a, b] of [[C, L2], [R, L2], [Kl, L2]]) r.line(add(a, F2.v(0, s2 * 0.16, 0)), add(b, F2.v(0, s2 * 0.16, 0)), T.red[0], 0, 0.5);
  }
  r.hull("\u0442\u0435\u043B\u043E", p(4, 0, 0), p(-6, 0, 1.4), 4 * Z, 2.4 * Z);
  const HF = F2.at(8.4, 0, 9.6).turn(A.hy).pitch(A.ht), h = (a, b, c) => HF.p(a, b, c);
  r.tag = "\u0433\u043E\u043B\u043E\u0432\u0430";
  for (const s2 of [-1, 1]) {
    const g = (P3, m2 = M.red, b = 0) => r.poly(s2 > 0 ? P3 : [...P3].reverse(), m2, b), sd2 = h(0.2, s2 * 3.3, 0.2), nl = p(3.6, s2 * 2.9, 2.2);
    g([C, sd2, nl]);
    g([C, h(2.6, 0, -2.6), sd2]);
    g([nl, sd2, h(-3.4, 0, 1)], M.redd);
    g([nl, h(-3.4, 0, 1), R], M.redd);
    g([h(2.6, 0, -2.6), h(4, 0, 0.6), sd2]);
    g([h(4, 0, 0.6), h(0.6, 0, 4.2), sd2], M.red, 0.1);
    g([h(0.6, 0, 4.2), h(-3.4, 0, 1), sd2], M.redd);
  }
  r.hull("\u0433\u043E\u043B\u043E\u0432\u0430", h(0, 0, 0.6), h(1, 0, 0.4), 3.4 * Z, 3 * Z);
  {
    const j = A.beak, tip = h(9.4 - j * 0.6, 0, -0.4 + j * 1.6), low = h(8 - j * 1.4, 0, -1.4 - j * 3.6);
    for (const s2 of [-1, 1]) {
      const g = (P3, m2) => r.poly(s2 > 0 ? P3 : [...P3].reverse(), m2);
      g([h(4, 0, 1.7), h(2.9, s2 * 1.7, -0.3), tip], M.gold);
      g([h(2.9, s2 * 1.7, -0.5), h(3, 0, -2), low], M.brass);
      if (j > 0.15) g([h(2.9, s2 * 1.6, -0.3), tip, h(3, 0, -0.6)], M.tip);
    }
  }
  for (const s2 of [-1, 1]) {
    const E = frame(h(1.5, s2 * 2.75, 1.35), HF.v(0.34, s2, 0.1), HF.u);
    eye(r, E, 2.15 * Z, 2.35 * Z, { lx: A.bex * s2 * -1, ly: A.bey, lid: sat(A.blid), low: 0, slant: 0, white: M.wht, iris: M.ink, pupil: M.ink, skin: M.redd, ink: M.ink, pk: 0.78 });
    const b = 2.9 + A.bbrow * 0.8;
    r.poly([E.p(2.2, -2.2, b - A.bbrow * 0.9 * s2 * 0), E.p(2.3, 2.2, b), E.p(2, 2, b + 0.9), E.p(2, -1.8, b + 1)], M.ink, 1);
  }
  for (let i = 0; i < 4; i++) {
    const a = 1.25 + i * 0.34 - A.crest * 0.5, l = 6.4 - i * 0.7, q = (u, w, e) => h(0.4 - i * 0.9 + Math.cos(a + u * 0.9) * l * u, w, 3.7 - i * 0.6 + Math.sin(a + u * 0.9) * l * u + e);
    for (let k = 0; k < 3; k++) r.poly([q(k / 3, -0.75, 0), q(k / 3, 0.75, 0), q((k + 1) / 3, k === 2 ? 0.1 : 0.75, 0), q((k + 1) / 3, k === 2 ? -0.1 : -0.75, 0)], i & 1 ? M.redd : M.red, 0.2);
  }
  r.tag = "\u0445\u0432\u043E\u0441\u0442";
  const n = 7, tl = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n - 0.5, a = u * (1.1 + A.fan * 1.2), l = 13.5 - Math.abs(u) * 3 + (i & 1 ? 0 : 1);
    tl.push(p(-7.4 - Math.cos(a) * l * 0.86, i & 1 ? 0.7 : -0.7, 2.8 + Math.sin(a + 0.55 + A.fan * 0.2) * l));
  }
  for (let i = 0; i < n; i++) {
    r.poly([B, tl[i], tl[i + 1]], i & 1 ? M.redd : M.red);
    r.line(tl[i], tl[i + 1], T.red[4], 0, 0.5);
  }
  const tips = [];
  for (const [s2, f] of [[1, A.fl], [-1, A.fr]]) {
    r.tag = s2 > 0 ? "\u043A\u0440\u044B\u043B\u043E\u041B" : "\u043A\u0440\u044B\u043B\u043E\u041F";
    const a = mix(-0.55, 1.35, f), out = F2.v(0, s2 * Math.cos(a), Math.sin(a)), up = F2.v(0, -s2 * Math.sin(a), Math.cos(a));
    for (let i = 5; i >= 0; i--) {
      const b = 0.1 + i * 0.3, d = add(mul(out, Math.cos(b)), F2.v(-1, 0, 0), Math.sin(b)), l = 16 - i * 1.5, w = 1.9, c = add(p(2.6 - i * 1.15, s2 * 3, 2.6), up, 0.12 * (5 - i)), v = norm(add(F2.v(1, 0, 0), d, -((F2.v(1, 0, 0)[0] * d[0] + F2.v(1, 0, 0)[1] * d[1] + F2.v(1, 0, 0)[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))), g = (u, k) => add(add(add(c, d, u * l), v, k * w), up, Math.sin(u * 2.2) * 0.9);
      const P3 = [g(0, -0.7), g(0, 0.7), g(0.45, 1.05), g(0.84, 0.9), g(1, 0), g(0.8, -0.9), g(0.45, -1)], m2 = i & 1 ? M.redd : M.red;
      r.poly(P3, m2, 0.1 * (5 - i));
      r.line(g(0.45, 1.05), g(0.84, 0.9), T.red[4], 0, 0.6 + 0.1 * (5 - i));
      r.line(g(0.84, 0.9), g(1, 0), T.red[4], 0, 0.6 + 0.1 * (5 - i));
      if (i === 0) tips.push(g(1, 0));
      r.hull(r.tag, g(0.2, 0), g(0.8, 0), 0.6, 0.5);
    }
  }
  return { c: o, head: h(0.6, 0, 1), beak: h(8, 0, -0.4), top: h(0, 0, 6), wl: tips[0], wr: tips[1], tail: tl[3] };
}

// works/ten/src/show.ts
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
  const d = px2.data, P3 = s2.pos;
  for (let i = 0; i < W * H; i++) if (!s2.shut[i] && sh.hit(P3[i * 3], P3[i * 3 + 1] + 0.3, P3[i * 3 + 2] + 0.3, 1.8)) {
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

// works/ten/src/silhouette.ts
var K = 5;
var X0 = -66;
var V0 = -84;
var MW = 132 * K;
var MH = 200 * K;
var Sheet = class {
  b = new Uint8Array(MW * MH);
  /** Сжатие вокруг палочки: тень крутится вместе с хозяином. */
  sq = 1;
  cx = 0;
  box = [MW, MH, 0, 0];
  clear() {
    this.b.fill(0);
    this.sq = 1;
    this.box = [MW, MH, 0, 0];
  }
  /** Рост тени от точки, где её держит палочка. */
  k = 1;
  t(p) {
    return [(this.cx + (p[0] - this.cx) * this.sq * this.k - X0) * K, ((p[1] - PZ) * this.k + PZ - V0) * K];
  }
  at(x, v) {
    const i = Math.floor((x - X0) * K), j = Math.floor((v - V0) * K);
    return i < 0 || j < 0 || i >= MW || j >= MH ? 0 : this.b[j * MW + i];
  }
  /** Деталь: сперва светлая щель вокруг неё по уже вырезанному, потом сама. seam — ширина щели, 0 — без неё. */
  poly(P3, v = 1, seam = 0.42) {
    const Q = P3.map((p) => this.t(p)), n = Q.length;
    if (n < 3) return;
    if (seam > 0) for (let i = 0; i < n; i++) this.seg(Q[i], Q[(i + 1) % n], seam * K);
    let lo = 1e9, hi = -1e9;
    for (const q of Q) {
      lo = Math.min(lo, q[1]);
      hi = Math.max(hi, q[1]);
    }
    const xs = [];
    for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(MH - 1, Math.ceil(hi)); y++) {
      xs.length = 0;
      const c = y + 0.5;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const a = Q[i], b = Q[j];
        if (a[1] > c !== b[1] > c) xs.push((b[0] - a[0]) * (c - a[1]) / (b[1] - a[1]) + a[0]);
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) this.b.fill(v, y * MW + Math.max(0, Math.min(MW, Math.round(xs[i]))), y * MW + Math.max(0, Math.min(MW, Math.round(xs[i + 1]))));
    }
  }
  seg(a, b, r) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)), R = Math.ceil(r);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(mix(a[0], b[0], i / n)), y = Math.round(mix(a[1], b[1], i / n));
      for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) {
        if (u * u + v * v > r * r) continue;
        const X = x + u, Y = y + v;
        if (X >= 0 && Y >= 0 && X < MW && Y < MH && this.b[Y * MW + X] === 1) this.b[Y * MW + X] = 2;
      }
    }
  }
  /** Полоса вдоль плавной линии с шириной по точкам. Возвращает середину и нормали. */
  limb(Q, w, v = 1, seam = 0.42, n = 26) {
    const L2 = Array.from({ length: n + 1 }, (_, i) => curveAt(Q, i / n)), O = L2.map((p, i) => {
      const a = L2[Math.max(0, i - 1)], b = L2[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = i / n * (w.length - 1), k = Math.min(w.length - 2, Math.floor(u));
      return { p, n: [-(b[1] - a[1]) / d, (b[0] - a[0]) / d], w: mix(w[k], w[k + 1], u - k) };
    });
    if (seam > 0) for (const s2 of [-1, 1]) for (let i = 0; i < n; i++) this.seg(this.t(off(O[i], s2)), this.t(off(O[i + 1], s2)), seam * K);
    for (let i = 0; i < n; i++) this.poly([off(O[i], 1), off(O[i + 1], 1), off(O[i + 1], -1), off(O[i], -1)], v, 0);
    for (let i = 1; i < n; i++) this.disc(O[i].p, O[i].w, O[i].w, v, 0);
    return O;
  }
  disc(c, a, b = a, v = 1, seam = 0.42, rot = 0) {
    const n = Math.max(10, Math.ceil(a * 3));
    this.poly(Array.from({ length: n }, (_, i) => {
      const t = i / n * TAU2, x = Math.cos(t) * a, y = Math.sin(t) * b;
      return [c[0] + x * Math.cos(rot) - y * Math.sin(rot), c[1] + x * Math.sin(rot) + y * Math.cos(rot)];
    }), v, seam);
  }
};
var off = (o, s2) => [o.p[0] + o.n[0] * o.w * s2, o.p[1] + o.n[1] * o.w * s2];
function curveAt(Q, t) {
  const n = Q.length - 1, u = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(u), f = u - i, g = (k) => Q[Math.max(0, Math.min(n, k))], c = (d) => {
    const a = g(i - 1)[d], b = g(i)[d], e = g(i + 1)[d], h = g(i + 2)[d];
    return b + 0.5 * f * (e - a + f * (2 * a - 5 * b + 4 * e - h + f * (3 * (b - e) + h - a)));
  };
  return [c(0), c(1)];
}
var axes = (o, a, k = 1) => {
  const f = [-Math.cos(a), -Math.sin(a)], u = [-Math.sin(a), Math.cos(a)];
  return (x, y) => [o[0] + (f[0] * x + u[0] * y) * k, o[1] + (f[1] * x + u[1] * y) * k];
};
var PX = 9;
var PZ = 26;
function arm(S4, A) {
  const L2 = A.lean;
  const sh2 = [-2 - L2 * 4, 47 + L2 * 8], hd = [A.ax - L2 * 5, A.az + L2 * 6], dx = hd[0] - sh2[0], dv = hd[1] - sh2[1], D2 = Math.min(23, Math.hypot(dx, dv) || 1), hh = Math.sqrt(Math.max(0, 12 ** 2 - (D2 / 2) ** 2)), el = [sh2[0] + dx / 2 + dv / D2 * hh, sh2[1] + dv / 2 - dx / D2 * hh], hn = [sh2[0] + dx / Math.hypot(dx, dv) * D2, sh2[1] + dv / Math.hypot(dx, dv) * D2], a = Math.atan2(hn[1] - el[1], hn[0] - el[0]);
  S4.limb([sh2, [mix(sh2[0], el[0], 0.5) + 0.6, mix(sh2[1], el[1], 0.5) - 0.6], el, hn], [4.6, 3.6, 2.6, 1.7], 1, 0.42, 18);
  for (let i = 0; i < 4; i++) {
    const b = a + (i - 1.5) * mix(0.62, 0.2, A.ag), q = (l, c) => [hn[0] + Math.cos(b + c * A.ag) * l, hn[1] + Math.sin(b + c * A.ag) * l];
    S4.limb([hn, q(2.8, -0.3), q(5.6, -0.8)], [1.1, 0.95, 0.2], 1, 0.2, 7);
  }
  return hn;
}
function dragon(S4, A, t) {
  const L2 = A.lean, br = 1 + 0.035 * Math.sin(t * TAU2 / 4) + A.br * 0.16, ch = [-3 - L2 * 4, 50 + L2 * 8 + A.br * 1.5], hip = [20 - L2 * 2, 37 + L2], W2 = [6 - L2 * 3, 56 + L2 * 7];
  wing(S4, [W2[0] - 3, W2[1] + 1], A, t, true);
  {
    const s2 = 0.1 * Math.sin(t * TAU2 / 4) + A.tail, q = (x, v, k) => {
      const d2 = [x - hip[0], v - hip[1]], c = Math.cos(s2 * k), i = Math.sin(s2 * k);
      return [hip[0] + d2[0] * c - d2[1] * i, hip[1] + d2[0] * i + d2[1] * c];
    };
    const O = S4.limb([[14 - L2 * 2, 40 + L2], hip, q(33, 28, 0.3), q(46, 27, 0.6), q(56, 36, 0.9), q(54, 48, 1.2), q(45, 50, 1.5), q(43, 43, 1.8)], [7, 7.5, 5.4, 4, 2.9, 2.1, 1.4, 0.7], 1, 0.42, 44);
    for (let i = 8; i < 42; i += 3) {
      const o = O[i], z = 2.3 * (1 - i / 60), s22 = -1;
      S4.poly([[o.p[0] - o.n[0] * o.w * 0.8 * s22 - o.n[1] * z * 0.7, o.p[1] - o.n[1] * o.w * 0.8 * s22 + o.n[0] * z * 0.7], [o.p[0] - o.n[0] * (o.w + z * 1.15) * s22 + o.n[1] * z * 0.5, o.p[1] - o.n[1] * (o.w + z * 1.15) * s22 - o.n[0] * z * 0.5], [o.p[0] - o.n[0] * o.w * 0.8 * s22 + o.n[1] * z * 0.7, o.p[1] - o.n[1] * o.w * 0.8 * s22 - o.n[0] * z * 0.7]], 1, 0);
    }
    for (let i = 7; i < 30; i += 2) {
      const o = O[i], a = o.w * 0.34;
      S4.disc([o.p[0] - o.n[0] * o.w * 0.25, o.p[1] - o.n[1] * o.w * 0.25], a, a * 0.5, 0, 0, Math.atan2(o.n[1], o.n[0]));
    }
    const e = O[44], d = Math.atan2(e.p[1] - O[42].p[1], e.p[0] - O[42].p[0]), sp = (x, y) => [e.p[0] + Math.cos(d) * x - Math.sin(d) * y, e.p[1] + Math.sin(d) * x + Math.cos(d) * y];
    S4.poly([sp(-1.5, 0.6), sp(-1, 3.6), sp(2.6, 2.4), sp(7.5, 0), sp(2.6, -2.4), sp(-1, -3.6), sp(-1.5, -0.6)]);
    S4.poly([sp(0.6, 1), sp(3.4, 0), sp(0.6, -1)], 0, 0);
  }
  leg(S4, [2, 41 + L2 * 3], [1.5, 33], [3, PZ], 5.2, 1);
  S4.limb([[hip[0] + 4, hip[1] + 1], [12 - L2 * 3, 44 + L2 * 4], ch], [6.5, 10 * br, 9.6 * br], 1, 0.42);
  {
    for (let i = 0; i < 6; i++) {
      const u = i / 5, c = curveAt([[17 - L2 * 2, 36 + L2], [8 - L2 * 3, 38 + L2 * 4], [-5 - L2 * 4, 44 + L2 * 8]], u);
      S4.poly([[c[0] - 1.7, c[1] + 0.7], [c[0] - 0.2, c[1] - 0.6 - u], [c[0] + 1.7, c[1] - 0.1], [c[0] + 0.1, c[1] + 0.3 - u * 0.4]], 0, 0);
    }
  }
  leg(S4, [17 - L2 * 2, 38 + L2 * 2], [20, 31], [15.5, PZ], 7, 0);
  const H2 = [A.hx, A.hz + 0.6 * Math.sin(t * TAU2 / 4)], h = axes(H2, A.hp, 1.12), far = Math.hypot(H2[0] - ch[0], H2[1] - ch[1]), p1 = [ch[0] - 5 - far * 0.12, ch[1] + 9 + far * 0.16], back = h(-far * 0.24 - 3, 2.6), bz = (u) => {
    const v = 1 - u, f = (d) => v * v * v * ch[d] + 3 * v * v * u * p1[d] + 3 * v * u * u * back[d] + u * u * u * H2[d];
    return [f(0), f(1)];
  }, N3 = S4.limb(Array.from({ length: 9 }, (_, i) => bz(i / 8)), [9.4 * br, 7.6, 6.4, 5.7, 5.2, 4.9, 4.8], 1, 0.42, 34);
  for (let i = 2; i < 33; i += 3) {
    const o = N3[i], z = 4.4 - i * 0.05 + 0.4 * Math.sin(t * TAU2 / 4 + i), s2 = o.n[0] * 1 + o.n[1] * 0.9 > 0 ? 1 : -1, g = (a, b) => [o.p[0] + o.n[0] * b * s2 + o.n[1] * a, o.p[1] + o.n[1] * b * s2 - o.n[0] * a];
    S4.poly([g(-2.2, o.w * 0.75), g(-2.4 * s2 * -1, o.w + z), g(2.2, o.w * 0.75)], 1, 0);
  }
  for (let i = 3; i < 32; i += 2) {
    const o = N3[i], s2 = o.n[0] + o.n[1] * 0.9 > 0 ? -1 : 1, c = [o.p[0] + o.n[0] * o.w * 0.5 * s2, o.p[1] + o.n[1] * o.w * 0.5 * s2], r = Math.atan2(o.n[1], o.n[0]);
    S4.disc(c, o.w * 0.3, 0.5, 0, 0, r);
    if (i % 4 === 3) S4.disc([o.p[0] - o.n[0] * o.w * 0.28 * s2, o.p[1] - o.n[1] * o.w * 0.28 * s2], 0.9, 0.55, 0, 0, r + 1.57);
  }
  const j = A.jaw * 0.85, jx = (x, y) => {
    const c = Math.cos(j), s2 = Math.sin(j);
    return h(1 + (x - 1) * c + y * s2, y * c - (x - 1) * s2);
  };
  S4.limb([h(1, 5), h(-6, 9.6), h(-14, 10.4), h(-19, 15)], [2.3, 1.9, 1.2, 0.25]);
  S4.limb([h(4, 6), h(0, 12), h(-6, 15.6), h(-8, 21)], [2.1, 1.7, 1.1, 0.25]);
  for (const [x, y] of [[-3, 8.1], [-6.4, 9.6], [-9.8, 10.2]]) S4.poly([h(x - 0.5, y + 1.3), h(x + 0.3, y - 1.3), h(x + 0.9, y - 1.3), h(x + 0.1, y + 1.3)], 0, 0);
  S4.poly([h(0, 4), h(-7, 6), h(-5.4, 2.6), h(-10, 1.6), h(-6, -0.8), h(-8.4, -4.6), h(-3, -3), h(-2, -6.6), h(1.4, -2)]);
  for (const [x, y] of [[-6, 4.4], [-8, 1.2], [-6.8, -3]]) S4.poly([h(-1.4, y * 0.3), h(x * 0.5, y * 0.7 + 0.5), h(x * 0.86, y * 0.94), h(x * 0.5, y * 0.7 - 0.5)], 0, 0);
  if (A.jaw > 0.12) {
    const k = Math.min(1, A.jaw * 1.2), w = 0.8 * Math.sin(t * 9) * A.tng, e = 12 + A.tng * 15;
    S4.limb([jx(3, -0.6), jx(9, 0.4 + k), jx(e * 0.8, 0.2 + k * 1.3 + w), jx(e, -1 + k * 2 + w * 2)], [1.5, 1.4, 1, 0.5], 1, 0);
    if (A.tng > 0.3) for (const s2 of [-1, 1]) S4.limb([jx(e - 0.5, -1 + k * 2 + w * 2), jx(e + 3, -1 + k * 2 + w * 3 + s2 * 1.7)], [0.5, 0.15], 1, 0, 4);
  }
  S4.poly([jx(-2.4, 1.6), jx(-1.6, -3), jx(3, -4.8), jx(10, -4.4), jx(16, -3.4), jx(20.6, -3.6), jx(22.6, -2), jx(23.2, 1.4), jx(21.8, -0.5), jx(19.4, -0.5), jx(18.8, 1.6), jx(17.8, -0.6), jx(15.4, -0.7), jx(14.8, 1), jx(13.8, -0.8), jx(11, -0.9), jx(10.4, 0.5), jx(9.6, -0.9), jx(3, 0)]);
  for (const [x, l] of [[4, 3.6], [8, 4.6], [12, 3.4]]) S4.poly([jx(x - 1.2, -3.8), jx(x - 1.8, -4 - l), jx(x + 1.6, -4)], 1, 0);
  S4.poly([h(-4, 0), h(-4.4, 4.6), h(0, 7.6), h(5, 7.6), h(7.4, 10.4 + A.brow * 1.4), h(11.6, 8.8 + A.brow * 0.6), h(13, 6.4), h(17.4, 5.4), h(20.4, 7.6), h(23.4, 6.8), h(25.2, 4), h(24.6, 1.4), h(23.4, 1.2), h(22.8, -1.8), h(21.6, 1.1), h(19.2, 1.2), h(18.4, -0.9), h(17.4, 1.2), h(15, 1.1), h(14.2, -0.6), h(13.2, 1), h(10.6, 0.8), h(9.8, -0.4), h(9, 0.6), h(3, 0.2)]);
  const E = [8.2, 4.9], ew = 2.7, eh = 2.05 * (1 - sat(A.lid));
  if (eh > 0.25) {
    S4.poly(Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * TAU2, y = Math.sin(a);
      return h(E[0] + Math.cos(a) * ew, E[1] + (y > 0 ? y * eh : y * 1.5) - (y > 0 ? Math.max(0, -A.brow) * 0.5 : 0));
    }), 3, 0);
    S4.disc(h(E[0] + A.ex * 1.5, E[1] + 0.1 + A.ey * 0.8), 0.75, 1.35, 1, 0, -A.hp + 1.57 * 0);
    S4.disc(h(E[0] + A.ex * 1.5 + 0.3, E[1] + 0.7 + A.ey * 0.8), 0.32, 0.32, 3, 0);
  } else S4.limb([h(E[0] - 2.7, E[1] + 0.2), h(E[0], E[1] - 0.9), h(E[0] + 2.7, E[1])], [0.2, 0.34, 0.2], 3, 0, 8);
  S4.disc(h(22, 4.9), 0.95, 0.6, 0, 0, 0.5 - A.hp);
  {
    const Q = Array.from({ length: 9 }, (_, i) => {
      const a = i * 0.75, r = 0.5 + i * 0.24;
      return h(2 + Math.cos(a) * r, 2.6 + Math.sin(a) * r);
    });
    S4.limb(Q, [0.2, 0.36, 0.2], 0, 0, 20);
  }
  wing(S4, W2, A, t, false);
  const hn = arm(S4, A);
  return { head: h(6, 3), mouth: jx(20, 1), hand: hn, eye: h(E[0], E[1]) };
}
function leg(S4, a, k, f, w, far) {
  S4.limb([a, k, [f[0] + 2.4, f[1] + 4], [f[0] + 0.6, f[1] + 1]], [w, w * 0.62, 2, 1.7], 1, 0.42, 16);
  for (let i = 0; i < 3 + (1 - far); i++) {
    const x = f[0] - 3.6 + i * 2.7;
    S4.limb([[f[0] + 0.6, f[1] + 1.4], [x, f[1] + 1.2], [x - 1.3, f[1] - 1.4]], [1.4, 1.1, 0.2], 1, 0.2, 7);
  }
}
function wing(S4, W2, A, t, far) {
  const g = sat(A.wg), fl = 0.05 * Math.sin(t * TAU2 / 4 + (far ? 0.6 : 0)), OP = [1.72, 1.3, 0.9, 0.5, 0.08], LN = [41, 48, 53, 51, 43], sh2 = (far ? 0.3 : 0) + A.wa + fl, k = far ? 0.9 : 1, wr = [W2[0] + Math.cos(mix(0.7, 1.75, g) + sh2) * mix(12, 15, g) * k, W2[1] + Math.sin(mix(0.7, 1.75, g) + sh2) * mix(12, 15, g) * k];
  const tip = OP.map((a, i) => {
    const b = mix(0.18 - i * 0.09, a, g) + sh2 * mix(0.4, 1, g), l = mix(30 - i * 2.4, LN[i] - 9, g) * k;
    return [wr[0] + Math.cos(b) * l, wr[1] + Math.sin(b) * l];
  }), P3 = [W2, wr, tip[0]];
  for (let i = 0; i < 4; i++) {
    const a = tip[i], b = tip[i + 1], m2 = [mix((a[0] + b[0]) / 2, wr[0], 0.24), mix((a[1] + b[1]) / 2, wr[1], 0.24)];
    for (let j = 1; j <= 8; j++) {
      const u = j / 8, v = 1 - u;
      P3.push([v * v * a[0] + 2 * v * u * m2[0] + u * u * b[0], v * v * a[1] + 2 * v * u * m2[1] + u * u * b[1]]);
    }
  }
  P3.push([W2[0] + 13, W2[1] - 9]);
  S4.poly(P3, far ? 1 : 2, far ? 0 : 0.42);
  if (far) return;
  const rib = (a, b, w0, w1, s2 = 1.6) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, c = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / d * s2, (a[1] + b[1]) / 2 + (b[0] - a[0]) / d * s2];
    S4.limb([a, c, b], [w0, (w0 + w1) * 0.5, w1], 1, 0, 14);
  };
  if (g > 0.3) for (let i = 0; i < 4; i++) for (const [u, r] of [[0.42, 0.9], [0.62, 1.5], [0.8, 0.8]]) {
    const m2 = [(tip[i][0] + tip[i + 1][0]) / 2, (tip[i][1] + tip[i + 1][1]) / 2], c = [mix(wr[0], m2[0], u), mix(wr[1], m2[1], u)], a = Math.atan2(m2[1] - wr[1], m2[0] - wr[0]), l = r * 2.6 * g, q = (x, y) => [c[0] + Math.cos(a) * x - Math.sin(a) * y, c[1] + Math.sin(a) * x + Math.cos(a) * y];
    S4.poly([q(-l, 0), q(l * 0.2, r * g), q(l * 0.8, r * 0.7 * g), q(l, 0), q(l * 0.8, -r * 0.7 * g), q(l * 0.2, -r * g)], 0, 0);
  }
  if (g > 0.3) for (let i = 0; i < 5; i++) {
    const b = tip[4], u = 0.2 + i * 0.16, c = [mix(W2[0] + 13, b[0], u) - 1, mix(W2[1] - 9, b[1], u) + 5 - i * 0.7], a = Math.atan2(b[1] - W2[1] + 9, b[0] - W2[0] - 13), l = 2.1 * g;
    S4.poly([[c[0] - Math.cos(a) * l, c[1] - Math.sin(a) * l], [c[0] - Math.sin(a) * 1.5, c[1] + Math.cos(a) * 1.5], [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l], [c[0] - Math.sin(a) * 0.4, c[1] + Math.cos(a) * 0.4]], 0, 0);
  }
  for (let i = 4; i >= 0; i--) rib(wr, tip[i], 1.25, 0.25, 1.4 + i * 0.3);
  rib([W2[0] + 1, W2[1] - 4], wr, 3.6, 1.7, -1.5);
  S4.poly([[wr[0] - 1.6, wr[1]], [wr[0] - 3, wr[1] + 6.4], [wr[0] + 1.4, wr[1] + 1]], 1, 0);
}
function other(S4, k) {
  const x = PX, z = PZ;
  if (k === "\u0437\u0430\u044F\u0446") {
    S4.limb([[x + 3, z + 34], [x + 1, z + 50], [x + 9, z + 66]], [3.4, 4.6, 1.4]);
    S4.disc([x + 6, z + 14], 17, 15);
    S4.disc([x + 23, z + 10], 5.4);
    S4.disc([x - 6, z + 30], 11.4, 10);
    S4.limb([[x - 6, z + 38], [x - 12, z + 54], [x - 9, z + 70]], [3.6, 5, 1.4]);
    S4.limb([[x - 7, z + 42], [x - 10.6, z + 54], [x - 9.4, z + 64]], [0.5, 2, 0.4], 2, 0);
    S4.disc([x - 9, z + 32], 2, 2.4, 3, 0);
    S4.disc([x - 9.4, z + 32], 1.1, 1.6, 1, 0);
    for (const v of [-1, 0, 1]) S4.poly([[x - 14, z + 27 + v * 0.8], [x - 25, z + 28 + v * 3.4], [x - 14, z + 27.6 + v * 0.8]], 1, 0);
    S4.disc([x + 14, z + 6], 10, 7.6);
    S4.limb([[x + 16, z + 1.6], [x - 1, z + 1.6]], [2.4, 2.2]);
    S4.limb([[x - 6, z + 16], [x - 12, z + 9], [x - 11, z + 1.4]], [3, 2.6, 2.4]);
    S4.poly([[x - 15.6, z + 23.4], [x - 13, z + 20], [x - 11.6, z + 23.6]], 2, 0);
  } else if (k === "\u0441\u043B\u043E\u043D") {
    S4.limb([[x + 27, z + 32], [x + 34, z + 24], [x + 32, z + 13]], [1.4, 1, 1.8]);
    for (const [a, w] of [[-3, 5.4], [21, 5.6]]) S4.poly([[x + a - w, z + 20], [x + a - w + 1, z], [x + a + w - 1, z], [x + a + w, z + 20]]);
    S4.disc([x + 11, z + 28], 21, 16.6);
    for (const [a, w] of [[4, 5.6], [15, 5.6]]) {
      S4.poly([[x + a - w, z + 18], [x + a - w + 1, z], [x + a + w - 1, z], [x + a + w, z + 18]]);
      for (let i = -1; i < 2; i++) S4.disc([x + a + i * 2.8, z + 1], 1, 0.9, 0, 0);
    }
    S4.disc([x - 13, z + 38], 13, 13.6);
    S4.limb([[x - 20, z + 34], [x - 31, z + 27], [x - 38, z + 36], [x - 34, z + 50], [x - 38, z + 60]], [6.4, 5, 3.8, 2.9, 2]);
    for (let i = 0; i < 6; i++) S4.limb([[x - 34 - i * 0.4, z + 32 + i * 3.6], [x - 38 + i * 0.4, z + 33 + i * 3.6]], [0.3, 0.3], 0, 0, 3);
    S4.limb([[x - 21, z + 29], [x - 29, z + 21], [x - 37, z + 23]], [1.9, 1.5, 0.3]);
    S4.poly([[x - 9, z + 50], [x + 6, z + 52], [x + 12, z + 40], [x + 6, z + 24], [x - 4, z + 22], [x - 10, z + 34]]);
    S4.disc([x - 18, z + 41], 1.8, 1.8, 3, 0);
    S4.disc([x - 18.5, z + 41], 1, 1.2, 1, 0);
  } else if (k === "\u043A\u043E\u0442") {
    S4.limb([[x + 18, z + 6], [x + 33, z + 9], [x + 35, z + 24], [x + 27, z + 34], [x + 32, z + 42]], [3.6, 3, 2.8, 2.6, 1.6]);
    S4.limb([[x + 6, z + 8], [x + 6, z + 24], [x - 2, z + 38]], [17, 14, 8]);
    S4.poly([[x - 17, z + 48], [x - 18, z + 64], [x - 8, z + 56], [x + 2, z + 57], [x + 10, z + 65], [x + 11, z + 48]]);
    S4.disc([x - 3, z + 46], 14.6, 12);
    for (const s2 of [-1, 1]) {
      S4.poly([[x - 3 + s2 * 9, z + 55], [x - 3 + s2 * 12, z + 61], [x - 3 + s2 * 12.4, z + 53]], 2, 0);
      S4.disc([x - 3 + s2 * 5.6, z + 47], 3.2, 2.6, 3, 0);
      S4.disc([x - 3.6 + s2 * 5.6, z + 47], 0.8, 2.4, 1, 0);
      for (const v of [-1, 0, 1]) S4.poly([[x - 3 + s2 * 9, z + 41 + v], [x - 3 + s2 * 24, z + 42 + v * 3.6], [x - 3 + s2 * 9, z + 41.7 + v]], 1, 0);
    }
    S4.poly([[x - 4.6, z + 43], [x - 1.4, z + 43], [x - 3, z + 41]], 0, 0);
    S4.limb([[x - 6.6, z + 39.6], [x - 4.6, z + 38.6], [x - 3, z + 40.4], [x - 1.4, z + 38.6], [x + 0.6, z + 39.6]], [0.3, 0.4, 0.3], 0, 0, 16);
    S4.limb([[x - 6, z + 22], [x - 7, z + 10], [x - 7, z + 2.4]], [4, 3.6, 3.6]);
    S4.limb([[x + 4, z + 22], [x + 3, z + 10], [x + 3, z + 2.4]], [4, 3.6, 3.6]);
  } else {
    const q = (a, b) => [x + a * 1.05, z + 9 + b * 1.05];
    S4.poly([q(-10, 6), q(-7, 9.6), q(-3.4, 8), q(0, 3.4), q(7, 3), q(15, 7), q(12, 1), q(5, -4), q(-2, -5), q(-5.6, 0), q(-6, 4)]);
    S4.poly([q(-1, 2), q(7, 10), q(9, 3)]);
  }
}
function stand(S4) {
  const x = PX;
  S4.poly([[x - 11.5, 0], [x - 11.5, 3], [x - 8, 5], [x - 8, 20], [x - 11.5, 22], [x - 11.5, PZ], [x + 11.5, PZ], [x + 11.5, 22], [x + 8, 20], [x + 8, 5], [x + 11.5, 3], [x + 11.5, 0]]);
  for (let i = 0; i < 5; i++) S4.limb([[x - 7, 6.6 + i * 2.8], [x + 7, 7.6 + i * 2.8]], [0.22, 0.22], 2, 0, 4);
  S4.poly([[x - 0.7, PZ - 1], [x - 0.7, PZ + 14], [x + 0.7, PZ + 14], [x + 0.7, PZ - 1]], 1, 0);
}
var GROW = 0.89;
var real = (p, k = GROW) => [PX + (p[0] - PX) * k, (p[1] - PZ) * k + PZ];
var aim = (x, v, hp) => {
  const m2 = axes([0, 0], hp, 1.12)(21.5, -0.4);
  return { hx: PX + (x - PX) / GROW - m2[0], hz: (v - PZ) / GROW + PZ - m2[1], hp };
};
function rings(S4, c, a, u, k = 1) {
  for (let i = 0; i < 3; i++) {
    const r = (7 + u * 26 - i * 6) * k;
    if (r < 5 * k || r > 30 * k) continue;
    const n = 13, w = 0.9 * k * (1 - r / (34 * k)) + 0.25, Q = Array.from({ length: n }, (_, j) => {
      const b = a + (j / (n - 1) - 0.5) * 1.15, z = r + (j & 1 ? 1.5 : -1.5) * k;
      return [c[0] + Math.cos(b) * z, c[1] + Math.sin(b) * z];
    });
    for (let j = 1; j < n; j++) S4.poly([[Q[j - 1][0], Q[j - 1][1] - w], [Q[j][0], Q[j][1] - w], [Q[j][0], Q[j][1] + w], [Q[j - 1][0], Q[j - 1][1] + w]], 1, 0);
  }
}

// works/ten/src/painting.ts
var SHADE = [0.5, 0.42, 0.5];
var SET = { spot, rig: props, ink: INK, shade: SHADE, live };
var LEFT = Math.PI - 0.42;
var DEF = {
  byaw: [LEFT, 9, 0.7],
  bpit: [0, 10, 0.5],
  brol: [0, 10, 0.4],
  bz: [0, 14, 0.6],
  fl: [0.42, 13, 0.6],
  fr: [0.42, 13, 0.6],
  hy: [0, 11, 0.8],
  ht: [0, 11, 0.7],
  blid: [0, 22, 0.95],
  bex: [0, 18, 0.9],
  bey: [0, 18, 0.9],
  bbrow: [0, 14, 0.7],
  beak: [0, 18, 0.8],
  crest: [0, 10, 0.4],
  fan: [0, 10, 0.5],
  hx: [-26, 6.5, 0.85],
  hz: [71, 6.5, 0.85],
  hp: [0.16, 7, 0.8],
  jaw: [0.22, 11, 0.7],
  lid: [0.12, 18, 0.95],
  ex: [0, 14, 0.9],
  ey: [0, 14, 0.9],
  brow: [0, 12, 0.7],
  wg: [0.86, 6, 0.7],
  wa: [0, 7, 0.6],
  tail: [0, 5, 0.5],
  lean: [0, 7, 0.7],
  br: [0, 7, 0.9],
  ax: [-19, 9, 0.75],
  az: [34, 9, 0.75],
  ag: [0.5, 12, 0.8],
  tng: [0, 12, 0.8],
  gust: [0, 9, 0.45],
  tall: [1, 9, 0.6],
  dim: [0, 14, 1],
  gk: [1, 9, 0.55],
  sh: [0, 20, 0.5]
};
var sheet = new Sheet();
var paw = new Sheet();
var Ten = class extends Actor {
  shade = SHADE;
  onPoke = "\u0440\u044B\u043A";
  b;
  d;
  shape = "\u0434\u0440\u0430\u043A\u043E\u043D";
  turn = 0;
  rg = [];
  bits = [];
  ember = false;
  hold = false;
  touch = false;
  fly = null;
  shift = [0, 0];
  constructor(seed2) {
    super(seed2, DEF, ROUND);
    this.cutOut();
    this.pose(thin());
  }
  start(a) {
    for (const k in DEF) this.set({ [k]: DEF[k][0] });
    this.shape = "\u0434\u0440\u0430\u043A\u043E\u043D";
    this.turn = 0;
    this.rg = [];
    this.bits = [];
    this.ember = false;
    this.hold = false;
    this.touch = false;
    this.fly = null;
    super.start(a);
  }
  acts = { "\u0442\u0435\u0430\u0442\u0440": [3, () => this.theatre()], "\u0437\u0430\u0434\u0443\u043B": [3, () => this.blow()], "\u0441\u043F\u0438\u0447\u043A\u0430": [3, () => this.pick()], "\u0443\u0447\u0438\u0442 \u0440\u044B\u0447\u0430\u0442\u044C": [3, () => this.lesson()], "\u0441\u043E\u043D": [2.4, () => this.nap()], "\u0440\u044B\u043A": [0.6, () => this.roar()] };
  *blink(b = true, d = true) {
    this.go({ ...b ? { blid: 1 } : {}, ...d ? { lid: 1 } : {} });
    yield 0.12;
    this.go({ ...b ? { blid: 0 } : {}, ...d ? { lid: 0.12 } : {} });
    yield 0.14;
  }
  aim(x, v, hp) {
    this.go(aim(x, v, hp));
  }
  /** Пол-оборота на палочке; на ребре тень меняет зверя. */
  *half(next, sec, pose) {
    const n = Math.round(sec * 24), a = this.turn, y = this.s.now.byaw;
    for (let i = 1; i <= n; i++) {
      const u = i / n, e = u * u * (3 - 2 * u);
      this.turn = a + Math.PI * e;
      this.set({ byaw: y + Math.PI * e });
      if (i === Math.ceil(n / 2)) {
        this.shape = next;
        this.go(pose);
      }
      yield 1 / 24;
    }
    this.hit("brol", 2);
  }
  roarAt(who) {
    this.rg.push({ who, t: 0 });
  }
  *theatre() {
    this.go({ ex: -0.4, ey: -0.9, hy: 0.35, ht: 0.35, bey: 0.7, crest: 0.4 });
    yield 0.5;
    yield* this.blink(true, false);
    this.go({ bbrow: 1, bex: 0.8, hy: -0.7, ht: 0, bey: 0 });
    yield 0.55;
    this.go({ hy: 0, bex: 0, bbrow: 0, bz: -2, fl: 0, fr: 0 });
    yield 0.3;
    this.go({ bz: 1.5 });
    this.hit("crest", 6);
    yield* this.half("\u0437\u0430\u044F\u0446", 0.5, { fl: 1.05, fr: 1.05, bz: 0, beak: 0.5, crest: 1 });
    this.turn = 0;
    for (let i = 0; i < 3; i++) {
      this.go({ fl: i & 1 ? 1.05 : 0.85, fr: i & 1 ? 0.85 : 1.05 });
      yield 0.24;
    }
    yield 0.2;
    yield* this.half("\u0441\u043B\u043E\u043D", 0.5, { fl: 0.5, fr: 0.5, ht: 0.75, beak: 0.7, crest: -0.5, fan: -0.5 });
    this.turn = 0;
    this.hit("bz", -8);
    yield 0.35;
    this.roarAt("\u043F");
    yield 0.6;
    yield* this.half("\u043A\u043E\u0442", 0.5, { fl: 0.2, fr: 0.2, ht: -0.1, beak: 0, crest: 0.9, fan: 1, blid: 0.4 });
    this.turn = 0;
    for (let i = 0; i < 3; i++) {
      this.go({ hy: i & 1 ? 0.3 : -0.2 });
      yield 0.26;
    }
    yield 0.2;
    this.go({ hy: 0, blid: 0 });
    yield* this.half("\u043F\u0442\u0438\u0447\u043A\u0430", 0.62, { fl: 0.42, fr: 0.42, crest: 0.3, fan: 0, beak: 0.2 });
    this.turn = 0;
    this.set({ byaw: LEFT });
    yield 0.35;
    this.go({ hy: 0.5, ht: 0.1, bex: 0.8, bbrow: 1.2, beak: 0 });
    yield 0.6;
    this.go({ crest: -1, bbrow: -0.6 });
    this.hit("bz", -5);
    yield 0.35;
    this.go({ hy: -0.8, bex: 0.8, blid: 0.3 });
    yield 0.5;
    this.go({ blid: 1, ht: -0.6, fl: 0, fr: 0, bz: -3, hy: -0.1 });
    yield 0.7;
    this.set({ gk: 0.14, wg: 0.1, jaw: 0, lid: 0.6, hz: 60, hx: -14 });
    this.shape = "\u0434\u0440\u0430\u043A\u043E\u043D";
    this.go({ gk: 1, wg: 1, wa: 0.1, jaw: 0.9, lid: 0 });
    this.rest("hx", "hz");
    this.hit("gk", 2);
    yield 0.45;
    this.go({ blid: 0, bbrow: 1.4, crest: 1 });
    this.hit("bz", 9);
    yield 0.35;
    this.rest("wg", "wa", "jaw");
    this.go({ hx: -13, hz: 62, hp: 0.95, ex: 0.4, ey: -1, brow: 0.6, hy: 0.3, ht: 0.5, bey: 1 });
    yield 0.6;
    this.touch = true;
    this.go({ ax: 1, az: 46, ag: 0.25 });
    yield 0.35;
    for (let i = 0; i < 3; i++) {
      this.go({ az: 37, ax: 0 });
      yield 0.1;
      this.hit("bz", -7);
      this.go({ blid: 1, ht: -0.1 });
      yield 0.12;
      this.go({ az: 45, blid: 0.5, ht: 0.25 });
      yield 0.17;
    }
    this.go({ blid: 0.75, bbrow: 0.4, fl: 0.7, fr: 0.7, lid: 0.55 });
    for (let i = 0; i < 4; i++) {
      this.go({ fl: i & 1 ? 0.75 : 0.5, fr: i & 1 ? 0.75 : 0.5 });
      yield 0.16;
    }
    this.rest();
    yield 0.6;
    this.touch = false;
    yield 0.4;
  }
  *blow() {
    this.go({ ex: 0.6, ey: -0.6 });
    yield 0.35;
    this.go({ brow: -0.8, lid: 0.4, hx: -18, hz: 68, hp: 0.5 });
    yield 0.45;
    this.aim(-13, 50, 0.72);
    this.go({ ex: 0.8, jaw: 0.05, hy: -0.2, ht: 0.45, bey: 0.9, bbrow: 0.9 });
    yield 0.6;
    for (let i = 0; i < 3; i++) {
      this.hit("hz", i & 1 ? 14 : -14);
      this.go({ br: i & 1 ? 0 : 0.5 });
      this.hit("crest", 4);
      this.hit("brol", i & 1 ? 1.4 : -1.4);
      yield 0.18;
    }
    this.go({ hx: -20, hz: 70, hp: 0.2, ex: -1, ey: -0.7, brow: 1, lid: 0, br: 0, bey: 0.2, ht: 0.2, bex: -0.3 });
    yield 0.45;
    yield* this.blink(false);
    this.go({ hx: -14, hz: 74, hp: 0.1, br: 1.6, jaw: 0.55, lean: 0.4, gust: 0.5, lid: 0.5 });
    this.hit("crest", -5);
    yield 0.75;
    this.aim(-22, 31, 0.62);
    this.go({ br: 0, jaw: 0.3, lean: 0, lid: 0.8, gust: -1.5, tall: 0.5, brow: -1, crest: 1, bbrow: 1.5, beak: 0.7 });
    yield 0.22;
    this.hit("sh", 8);
    this.go({ gust: -1.9, tall: 0.25, dim: 0.5, fl: 0.9, fr: 0.9 });
    yield 0.2;
    this.go({ tall: 0, dim: 1 });
    this.set({ tall: 0 });
    this.ember = true;
    yield 0.18;
    for (let i = 0; i < 5; i++) this.bits.push({ p: [CAN[0], CAN[1], 20], v: [(this.rnd() - 0.5) * 3, 0, 7 + this.rnd() * 3], t: -i * 0.16, l: 1.3, k: 1 });
    this.go({ gust: 0, lid: 0, hx: -24, hz: 72, hp: 0.15, ex: 0.8, ey: -0.4, jaw: 0.1 });
    yield 0.45;
    yield* this.blink(true, true);
    this.touch = true;
    this.go({ ax: 0, az: 46 });
    yield 0.25;
    {
      const y = this.s.now.byaw, n = 26;
      this.go({ fl: 0.9, fr: 0.9, beak: 0.8, blid: 0 });
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        this.set({ byaw: y + (TAU2 * 1.5 + 0.9) * (1 - (1 - u) ** 2.2) });
        yield 1 / 24;
      }
    }
    this.go({ ax: -19, az: 34, lid: 0.3 });
    yield 0.3;
    this.touch = false;
    this.go({ tall: 0.4 });
    this.ember = false;
    this.spark(6);
    this.go({ dim: 0.45 });
    yield 0.16;
    this.go({ tall: 1.15, dim: 0 });
    this.go({ hx: -20, hz: 84, hp: -0.55, ex: -0.8, ey: 1, lid: 0.45, jaw: 0, brow: 1, bbrow: 0.4, beak: 0.2, fl: 0.3, fr: 0.3, crest: -0.4 });
    this.set({ hx: -20, hz: 82, hp: -0.45, lid: 0.45, ex: -0.8, ey: 1 });
    yield 0.5;
    for (let i = 0; i < 4; i++) {
      this.go({ hp: i & 1 ? -0.5 : -0.62, tail: i & 1 ? 0.18 : -0.1 });
      {
        const m2 = real(this.d.mouth);
        this.bits.push({ p: [m2[0] - 3, WALL + 2, m2[1] + 1], v: [-9, 0, 5], t: 0, l: 0.9, k: 2 });
      }
      yield 0.24;
    }
    this.go({ hy: 0.6, bex: 0.6, blid: 0.35 });
    this.hit("brol", 3);
    yield 0.45;
    this.go({ ex: 1, ey: -1, hp: -0.3 });
    yield 0.35;
    this.go({ ex: -0.8, ey: 1 });
    yield 0.35;
    {
      const y = this.s.now.byaw, to = LEFT + TAU2 * 2;
      const n = 20;
      for (let i = 1; i <= n; i++) {
        const u = i / n, e = u * u * (3 - 2 * u);
        this.set({ byaw: y + (to - y) * e });
        yield 1 / 24;
      }
      this.set({ byaw: LEFT });
    }
    this.go({ bbrow: -1, ht: 0.6, hy: 0.3, bey: 0.9, blid: 0.25, beak: 0.6, crest: 1 });
    this.roarAt("\u043F");
    yield 0.6;
    this.go({ hp: 0.3, hx: -22, hz: 70, ex: 0.7, ey: -0.8, lid: 0.35, jaw: 0.5, brow: 0.6 });
    yield 0.7;
    this.rest();
    yield 0.9;
  }
  *pick() {
    this.go({ jaw: 0.4 });
    yield 0.2;
    for (let i = 0; i < 3; i++) {
      this.go({ jaw: i & 1 ? 0.12 : 0.6, tng: i & 1 ? 0 : 0.35, brow: -0.7 });
      yield 0.18;
    }
    this.go({ tng: 0, jaw: 0.2, ex: -0.4, ey: -1, brow: 0.4, hx: -22, hz: 66, hp: 0.5 });
    yield 0.45;
    this.go({ hy: 0.1, bbrow: 0.8, bex: -0.4, bey: -0.2 });
    this.aim(-12, 14, 1.15);
    this.go({ lid: 0 });
    yield 0.6;
    this.aim(-11, -24, 1.45);
    this.go({ bey: -0.8, ht: -0.4, bbrow: 1.4, crest: 0.8, jaw: 0.1 });
    yield 0.55;
    this.aim(-8, -63, 1.35);
    this.go({ jaw: 0.6, ht: -0.6, beak: 0.5 });
    yield 0.75;
    this.go({ jaw: 0.08 });
    yield 0.16;
    this.hold = true;
    this.hit("sh", 3);
    this.go({ lid: 0.3 });
    yield 0.25;
    this.aim(-12, -20, 1.4);
    yield 0.5;
    this.aim(-24, 40, 0.4);
    this.go({ ht: 0, bey: 0.2, beak: 0.1 });
    yield 0.55;
    this.rest("hx", "hz", "hp");
    yield 0.4;
    this.go({ ax: -33, az: 53, ag: 0.9, jaw: 0.75, lid: 0.55, ex: -0.8, ey: -1, brow: 0.6, tng: 0 });
    yield 0.45;
    for (let i = 0; i < 7; i++) {
      this.go({ ax: i & 1 ? -36 : -32, az: i & 1 ? 54.5 : 51, hp: i & 1 ? 0.05 : 0.2, jaw: i & 1 ? 0.8 : 0.65 });
      if (i === 3) this.go({ lid: 0.2, ex: 0.6 });
      yield 0.17;
    }
    this.go({ hy: 0.35, blid: 0.4, bbrow: -0.3, ht: 0.3, bey: 0.6 });
    yield 0.3;
    this.go({ ax: -40, az: 50, jaw: 0.1, lid: 0.8, brow: 0 });
    yield 0.4;
    this.go({ ax: -28, az: 62 });
    yield 0.14;
    {
      const h = this.held(), T0 = 0.72;
      this.hold = false;
      this.fly = { p: h.p, v: [(LIE[0] - h.p[0]) / T0, (LIE[1] - h.p[1]) / T0, (LIE[2] - h.p[2] + 0.5 * 150 * T0 * T0) / T0], a: h.a, b: h.b };
    }
    this.go({ ax: -44, az: 44, bey: -0.4, ht: -0.3, hy: 0 });
    yield 0.72;
    this.fly = null;
    this.hit("sh", 2);
    this.go({ blid: 1 });
    yield 0.14;
    this.go({ blid: 0, tng: 1, jaw: 0.35 });
    yield 0.45;
    this.rest();
    yield 1;
  }
  *lesson() {
    this.go({ hx: -20, hz: 74, hp: -0.1, lean: 0.4, br: 1, ex: 0.4, ey: -0.6, hy: 0.3, ht: 0.45, bey: 0.8, bbrow: 0.7 });
    yield 0.6;
    this.go({ jaw: 1.05, br: 0, lean: 0.9, wg: 1.1, wa: 0.12, brow: -1.2, ex: 0, ey: 0, hx: -29, hz: 78, hp: 0, tng: 0.7, gust: 0.8, crest: -1, bbrow: 1.4, brol: -0.25, blid: 0.6, fl: 0.1, fr: 0.1 });
    this.roarAt("\u0434");
    this.hit("sh", 10);
    yield 0.24;
    this.roarAt("\u0434");
    for (let i = 0; i < 5; i++) {
      this.hit("brol", i & 1 ? 3 : -3);
      this.hit("jaw", 2);
      yield 0.12;
    }
    yield 0.15;
    this.rest("jaw", "lean", "wg", "wa", "tng", "gust", "crest", "brol", "fl", "fr", "blid");
    this.go({ hx: -20, hz: 66, hp: 0.6, ex: 0.7, ey: -0.9, brow: 0.7, lid: 0.12 });
    yield 0.55;
    this.go({ ax: 0, az: 41, ag: 0 });
    yield 0.35;
    this.go({ hy: 0, ht: 0.2, br: 0, bbrow: -0.4, bz: 1 });
    yield 0.3;
    this.go({ beak: 0.5, crest: 0.4 });
    this.roarAt("\u043F");
    yield 0.45;
    this.go({ beak: 0 });
    yield 0.3;
    this.go({ lid: 0.55, ex: -0.6, ey: 0.3, brow: -0.3, hp: 0.4 });
    yield 0.35;
    this.go({ hp: 0.9, hx: -14, hz: 62, ax: -10, az: 58, ag: 0.9, lid: 0.3, ex: 0.6, ey: -1 });
    yield 0.6;
    this.go({ bz: -2.5, ht: 0.8, fl: -0.1, fr: -0.1, crest: -0.8, bbrow: -1.4, blid: 0.5 });
    for (let i = 0; i < 4; i++) {
      this.go({ bz: -2.5 + i * 0.5, fan: i * 0.3 });
      this.hit("brol", i & 1 ? 1.6 : -1.6);
      yield 0.17;
    }
    this.go({ gust: 0.5 });
    yield 0.15;
    this.go({ ht: -0.05, beak: 1.15, bz: 3.5, fl: 1.05, fr: 1.05, crest: 1.4, fan: 1.4, blid: 0, gust: -1.4, bpit: 0.12 });
    this.roarAt("\u043F");
    this.hit("sh", 14);
    this.go({ lean: 1, hx: -4, hz: 86, hp: -0.35, lid: -0.1, brow: 1.6, jaw: 0.75, wg: 0.15, wa: -0.3, ax: -14, az: 66, ag: 0.1, ex: -0.3, ey: -0.5, tail: 0.5 });
    yield 0.16;
    this.roarAt("\u043F");
    yield 0.16;
    this.roarAt("\u043F");
    for (let i = 0; i < 6; i++) {
      this.hit("hx", i & 1 ? 26 : -26);
      this.hit("brol", i & 1 ? 2 : -2);
      yield 0.1;
    }
    yield 0.25;
    this.go({ beak: 0.1, bz: 0.6, gust: 0, bpit: 0, fan: 0.6, crest: 0.6, blid: 0.4, bbrow: -0.4, ht: 0.35, fl: 0.2, fr: 0.2 });
    yield 0.5;
    this.go({ hy: -0.8, bex: 0.6 });
    yield 0.5;
    yield* this.blink(false, true);
    this.go({ hx: -20, hz: 70, hp: 0.4, lean: 0.2, wg: 0.7, wa: 0, brow: 0.8, jaw: 0.15, ex: 0.7, ey: -0.8, tail: 0 });
    yield 0.55;
    for (let i = 0; i < 6; i++) {
      this.go({ ax: i & 1 ? -20 : -15, az: i & 1 ? 52 : 55, ag: 0 });
      yield 0.13;
    }
    this.rest();
    yield 1;
  }
  *nap() {
    this.go({ blid: 0.5, tall: 0.75 });
    yield 0.4;
    this.go({ ht: 0.4, beak: 0.9, blid: 1, bz: 1, fl: 0.7, fr: 0.7 });
    yield 0.55;
    this.go({ beak: 0, ht: -0.2, blid: 0.6, bz: 0, fl: 0.3, fr: 0.3 });
    this.go({ ex: 0.6, ey: -0.8 });
    yield 0.45;
    this.go({ hx: -24, hz: 82, hp: -0.5, jaw: 1.15, lid: 1, tng: 0.8, br: 1.4, wg: 1.1, wa: 0.15 });
    yield 0.95;
    this.hit("wa", 3);
    yield 0.3;
    this.go({ jaw: 0.05, tng: 0, br: 0, lid: 0.6, hx: -22, hz: 62, hp: 0.4, wg: 0.5, tall: 0.5 });
    yield 0.7;
    this.go({ hx: -17, hz: 47, hp: 0.12, ax: -12, az: 33, lid: 0.85, wg: 0.72, wa: -1.15, tail: 0.35, ht: -0.7, hy: 0.7, blid: 1, bz: -1.6, crest: -0.7 });
    yield 1;
    this.go({ lid: 1, fl: 0.05, fr: 0.05 });
    for (let i = 0; i < 3; i++) {
      this.go({ br: 1, bz: -1.1, jaw: 0.12 });
      yield 0.75;
      this.go({ br: 0, bz: -1.8, jaw: 0.02 });
      this.bits.push({ p: [real(this.d.mouth)[0] - 2, WALL + 2, real(this.d.mouth)[1] + 3], v: [-3, 0, 6], t: 0, l: 1, k: 1 });
      yield 0.75;
    }
    this.go({ tall: 1.5, gust: 0.4 });
    this.spark(10);
    this.hit("sh", 5);
    yield 0.12;
    this.go({ lid: -0.1, blid: 0, hx: -24, hz: 80, hp: -0.1, wg: 1.1, wa: 0.1, brow: 1.4, jaw: 0.6, ht: 0.3, hy: 0, bz: 2.5, fl: 1, fr: 1, crest: 1.3, bbrow: 1.4, beak: 0.6, tail: -0.1, tall: 1 });
    yield 0.5;
    this.go({ ex: -0.8, ey: -0.8, hy: -0.3, bex: -0.5 });
    yield 0.4;
    this.go({ ex: 0.7, ey: -0.8, hy: 0.3, ht: 0.5, bey: 0.7, jaw: 0.2 });
    yield 0.45;
    yield* this.blink();
    this.rest();
    yield 1;
  }
  // свеча треснула
  *roar() {
    this.go({ br: 1.2, lean: 0.3, bz: -1.5, ht: 0.4 });
    yield 0.18;
    this.go({ jaw: 1.05, br: 0, lean: 1, wg: 1.12, wa: 0.12, brow: -1.2, hx: -30, hz: 79, hp: 0, tng: 0.7, gust: 0.7, beak: 1, fl: 1, fr: 1, crest: 1.2, bz: 2, ht: 0, bbrow: -1 });
    this.roarAt("\u0434");
    this.hit("sh", 12);
    yield 0.2;
    this.roarAt("\u043F");
    this.roarAt("\u0434");
    for (let i = 0; i < 5; i++) {
      this.hit("brol", i & 1 ? 2.4 : -2.4);
      yield 0.12;
    }
    yield 0.2;
    this.rest();
    this.go({ ex: 0.6, ey: -0.8, hy: 0.3, ht: 0.4, bey: 0.7 });
    yield 0.6;
    this.rest();
    yield 0.7;
  }
  spark(n) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * TAU2;
      this.bits.push({ p: [CAN[0], CAN[1] + 2, 22], v: [Math.cos(a) * 16, 3, 12 + this.rnd() * 18], t: 0, l: 0.5 + this.rnd() * 0.3, k: 0 });
    }
  }
  always(dt) {
    for (const q2 of this.rg) q2.t += dt / 0.55;
    this.rg = this.rg.filter((q2) => q2.t < 1);
    for (const b of this.bits) {
      b.t += dt;
      if (b.t > 0) {
        b.p = add(b.p, b.v, dt);
        if (b.k === 0) b.v = [b.v[0], b.v[1], b.v[2] - 70 * dt];
      }
    }
    this.bits = this.bits.filter((b) => b.t < b.l);
    if (this.fly) {
      const f = this.fly;
      f.p = add(f.p, f.v, dt);
      f.v = [f.v[0], f.v[1], f.v[2] - 150 * dt];
      f.a += dt * ((TAU2 * 2 + LIEA - Math.PI) / 0.72) * 0.5;
      f.b *= 0.9;
    }
    const q = this.p.sh;
    this.shift = Math.abs(q) < 0.06 ? [0, 0] : [Math.round(q * 4 * Math.sin(this.n * 2.3)), Math.round(q * 3 * Math.cos(this.n * 3.1))];
    this.cutOut();
    this.pose(thin());
  }
  calm() {
    return !this.rg.length && !this.bits.length && !this.fly && !this.hold && !this.touch && this.shape === "\u0434\u0440\u0430\u043A\u043E\u043D" && this.turn === 0;
  }
  pose(r) {
    this.b = bird(r, this.p, this.T);
  }
  /** Где спичка в лапе или в зубах: на стене стоймя, на столе лежит. */
  held() {
    const k = GROW * this.p.gk, up = this.s.to.az > 48, q = real(up ? this.d.hand : this.d.mouth, k), on = q[1] > 1;
    return on ? { p: up ? [q[0] + 1.6, WALL + 1.2, q[1] - 2.4] : [q[0] - 5, WALL + 1.2, q[1] - 1], a: up ? Math.PI : 0, b: up ? 1.05 : 0.1 } : { p: [q[0] - 5, WALL - q[1], 0.9], a: LIEA, b: 0 };
  }
  /** Вырезать тень заново. */
  cutOut() {
    const p = this.p, c = Math.abs(Math.cos(this.turn));
    sheet.clear();
    sheet.cx = PX;
    sheet.k = 1;
    stand(sheet);
    sheet.k = GROW * p.gk;
    sheet.sq = Math.max(0.05, c);
    if (this.shape === "\u0434\u0440\u0430\u043A\u043E\u043D") this.d = dragon(sheet, p, this.T);
    else other(sheet, this.shape);
    if (this.shape === "\u0434\u0440\u0430\u043A\u043E\u043D") {
      for (const q of this.rg) if (q.who === "\u0434") rings(sheet, this.d.mouth, Math.PI + p.hp, q.t);
    }
    sheet.k = 1;
    sheet.sq = 1;
    if (this.touch) {
      paw.clear();
      paw.cx = PX;
      paw.sq = 1;
      paw.k = GROW * p.gk;
      arm(paw, p);
    }
  }
  rigs() {
    const r = new Rig(), f = new Rig(), m2 = new Rig();
    this.pose(r);
    flame(f, this.T, this.p.tall, this.p.gust);
    if (this.fly) match(m2, this.fly.p, this.fly.a, this.fly.b);
    else if (this.hold) {
      const h = this.held();
      match(m2, h.p, h.a, h.b);
    } else match(m2, LIE, LIEA, 0);
    return [r, f, m2];
  }
  bodies() {
    const r = thin();
    this.pose(r);
    return bodiesOf([r], INK, (t) => /тело|голова|крыло/.test(t) ? t : null);
  }
  marks() {
    const s2 = (v) => [v[0] * S, v[1] * S, v[2] * S];
    return { \u0433\u043E\u043B\u043E\u0432\u0430: s2(this.b.head) };
  }
  under(px2, st2) {
    shadow(px2, st2);
  }
  over(px2) {
    if (this.touch) {
      const d = px2.data, h = real(this.d.hand, GROW * this.p.gk);
      for (let i = 0; i < W * H; i++) {
        const X = where[i * 2];
        if (!px2.obj[i] || X > 1e5 || Math.hypot(X - h[0], where[i * 2 + 1] - h[1]) > 13 || !paw.at(X, where[i * 2 + 1])) continue;
        const o = i * 4, l = d[o] * 0.3 + d[o + 1] * 0.55 + d[o + 2] * 0.15, q = l > 175 ? T.redd[0] : T.core[0];
        d[o] = q[0];
        d[o + 1] = q[1];
        d[o + 2] = q[2];
      }
    }
    const D2 = sat(this.p.dim);
    if (D2 > 0.02) dusk(px2, D2, this.ember);
    for (const b of this.bits) {
      if (b.t < 0) continue;
      const c = project([b.p[0] * S, b.p[1] * S, b.p[2] * S]), X = Math.round(c[0]), Y = Math.round(c[1]), u = b.t / b.l;
      if (b.k === 0) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) put(px2, X + i, Y + j, u < 0.5 ? T.gold[4] : T.gold[2]);
      else if (b.k === 1) {
        const R = 2 + u * 4, x0 = X + Math.round(Math.sin(u * 7) * 3);
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y < R * R && bay(x0 + x & 3, Y + y & 3) > 0.35 + u * 0.6) put(px2, x0 + x, Y + y, T.wht[0]);
      } else {
        for (let y = 0; y < 9; y++) for (let x = 0; x < 2; x++) put(px2, X + 3 + x, Y - y, T.core[0]);
        for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if ((x / 3) ** 2 + (y / 2) ** 2 <= 1) put(px2, X + 2 + x, Y + y, T.core[0]);
        for (let i = 0; i < 5; i++) for (let x = 0; x < 2; x++) put(px2, X + 4 + i, Y - 8 + i + x, T.core[0]);
      }
    }
    for (const q of this.rg) if (q.who === "\u043F") {
      const c = project([this.b.beak[0] * S, this.b.beak[1] * S, this.b.beak[2] * S]), big = sat(this.p.beak - 0.7) * 2 + 1;
      for (let k = 0; k < 2; k++) {
        const R = (5 + q.t * 15 - k * 5) * big;
        if (R < 4) continue;
        for (let i = -22; i <= 22; i++) {
          const a = Math.PI + i / 22 * 0.75, z = R;
          for (let w = 0; w < 2; w++) put(px2, Math.round(c[0] + Math.cos(a) * z + w), Math.round(c[1] + Math.sin(a) * z), T.tip[2]);
        }
      }
    }
  }
};
var put = (px2, x, y, c) => {
  if (x >= 0 && y >= 0 && x < W && y < H) px2.set(x, y, c);
};
var DK = [tint("\u043D\u043E\u0447\u044C"), tint("\u0441\u0438\u043D\u044C0"), tint("\u0441\u0438\u043D\u044C0.5"), tint("\u0441\u0438\u043D\u044C1"), tint("\u0441\u0438\u043D\u044C1.6")];
var keep = /* @__PURE__ */ new Set();
function dusk(px2, D2, ember) {
  const d = px2.data;
  if (!keep.size) for (const c of [T.gold[2], T.gold[3]]) keep.add(c[0] << 16 | c[1] << 8 | c[2]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (bay(x, y) > D2) continue;
    const o = i * 4, a = d[o], b = d[o + 1], c = d[o + 2];
    if (where[i * 2] < 1e5 && sheet.at(where[i * 2], where[i * 2 + 1]) === 3 && !px2.obj[i]) continue;
    if (ember && a > 200 && b < 110 && y < 285 && Math.abs(x - 117) < 5) continue;
    const l = (a * 0.3 + b * 0.55 + c * 0.15) / 255;
    const k = l < 0.12 ? 0 : px2.obj[i] ? l < 0.35 ? 1 : l < 0.7 ? 3 : 4 : l < 0.45 ? 0 : l < 0.7 ? 1 : 2, q = DK[k];
    d[o] = q[0];
    d[o + 1] = q[1];
    d[o + 2] = q[2];
  }
}
var where = null;
var cloth = null;
function shadow(px2, st2) {
  if (!where) {
    where = new Float32Array(W * H * 2).fill(1e6);
    cloth = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (st2.set[i]) continue;
      const X = st2.pos[i * 3] / S, Y = st2.pos[i * 3 + 1] / S, Z2 = st2.pos[i * 3 + 2] / S;
      if (Z2 < -0.5) continue;
      where[i * 2] = X;
      where[i * 2 + 1] = Y < WALL + 0.4 ? Z2 : WALL - Y;
      const c = st2.rgb[i], l = (c & 255) * 0.3 + (c >> 8 & 255) * 0.6 + (c >> 16 & 255) * 0.1;
      cloth[i] = l > 90 ? 1 : 0;
    }
  }
  const d = new Uint32Array(px2.data.buffer, px2.data.byteOffset, W * H), pk = (c) => (255 << 24 | Math.round(c[2]) << 16 | Math.round(c[1]) << 8 | Math.round(c[0])) >>> 0, C0 = pk(T.core[0]), C1 = pk(T.core[1]), F0 = pk(T.film[1]), F1 = pk(T.film[2]), E0 = pk(T.gold[3]), E1 = pk(T.gold[2]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, X = where[i * 2];
    if (X > 1e5) continue;
    const v = where[i * 2 + 1], m2 = sheet.at(X, v);
    if (!m2) continue;
    d[i] = m2 === 1 ? cloth[i] && bay(x, y) > 0.72 ? C1 : C0 : m2 === 2 ? bay(x, y) > 0.5 ? F1 : F0 : bay(x, y) > 0.8 ? E1 : E0;
  }
}
var joined = [["\u0433\u043E\u043B\u043E\u0432\u0430", "\u0442\u0435\u043B\u043E"], ["\u043A\u0440\u044B\u043B\u043E\u041B", "\u0442\u0435\u043B\u043E"], ["\u043A\u0440\u044B\u043B\u043E\u041F", "\u0442\u0435\u043B\u043E"], ["\u043A\u0440\u044B\u043B\u043E\u041B", "\u0433\u043E\u043B\u043E\u0432\u0430"], ["\u043A\u0440\u044B\u043B\u043E\u041F", "\u0433\u043E\u043B\u043E\u0432\u0430"]];
var painting_default = { title: "\u0422\u0435\u043D\u044C \u0431\u043E\u043B\u044C\u0448\u0435 \u0445\u043E\u0437\u044F\u0438\u043D\u0430", create: (seed2) => new Ten(seed2), joined, loop: { sec: ROUND, n: 1, paint: (px2, t) => scenery(SET, px2, t) }, compose: (s2, px2, m2, q) => compose2(SET, ROUND, s2, px2, m2, q) };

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
  const { w: W2, h: H2 } = S4, N3 = W2 * H2, BW = Math.ceil(W2 / 8), BH = Math.ceil(H2 / 8), t = S4.tracks[clip.track], X = new Uint8Array(t.frames), back = new Uint8Array(S4.back), zero = new Uint8Array(N3);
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
      for (let y = 1; y < H2 - 1; y++) for (let i = y * W2 + 1; i < y * W2 + W2 - 1; i++) if (!to[i] && (C2[i - 1] !== B[i - 1] ? 1 : 0) + (C2[i + 1] !== B[i + 1] ? 1 : 0) + (C2[i - W2] !== B[i - W2] ? 1 : 0) + (C2[i + W2] !== B[i + W2] ? 1 : 0) > 2) to[i] = C2[i];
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
        const x0 = bx * 8, y0 = by * 8, x1 = Math.min(W2, x0 + 8), y1 = Math.min(H2, y0 + 8);
        const cost2 = (P3, dx, dy, cap) => {
          if (Math.abs(dx) > 127 || Math.abs(dy) > 127 || x0 + dx < 0 || x1 + dx > W2 || y0 + dy < 0 || y1 + dy > H2) return 99;
          let e = 0;
          for (let y = y0; y < y1; y++) {
            let i = y * W2 + x0;
            for (let o = i + dy * W2 + dx, x = x0; x < x1; x++, i++, o++) if (P3[o] !== C[i]) e++;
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
          const P3 = past[r], try1 = (dx, dy) => {
            const e = cost2(P3, dx, dy, best - 2);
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
      const m2 = mv[b], x0 = bx * 8, x1 = Math.min(W2, x0 + 8), y1 = Math.min(H2, by * 8 + 8), dx = m2 << 24 >> 24, dy = m2 << 16 >> 24, P3 = past[m2 >> 16];
      let fix = 0;
      for (let y = by * 8; y < y1; y++) {
        let bits = 0;
        for (let x = x0, i = y * W2 + x0; x < x1; x++, i++) {
          const v = m2 ? P3[i + dy * W2 + dx] : F2[i];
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
          const x = bx * 8 + 31 - Math.clz32(q & -q), i = y * W2 + x, c = C[i];
          sink.dot(G[i], x ? G[i - 1] : 0, y ? G[i - W2] : 0, c);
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
  const ks = new Float64Array(all), at = /* @__PURE__ */ new Map();
  let o = 0;
  for (const p of parts) for (let i = 0; i < p.key.length; i++) {
    const k = p.key[i], j = at.get(k);
    if (j === void 0) {
      at.set(k, o);
      ks[o] = p.n[i];
      o++;
    } else ks[j] += p.n[i];
  }
  const list2 = [...at.keys()].sort((a, b) => a - b), pairs = /* @__PURE__ */ new Map(), ones = Array.from({ length: 256 }, () => /* @__PURE__ */ new Map()), bump = (m2, c, v) => m2.set(c, (m2.get(c) ?? 0) + v);
  const each = (f) => {
    for (let i = 0; i < list2.length; ) {
      const key = Math.floor(list2[i] / 256), h = /* @__PURE__ */ new Map();
      for (; i < list2.length && Math.floor(list2[i] / 256) === key; i++) h.set(list2[i] % 256, ks[at.get(list2[i])]);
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
  for (const [k, v] of at) {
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
    const out = [], step3 = CLIP * fps2;
    for (let from = 0; from < t.n; from += step3) out.push({ track, from, n: Math.min(step3, t.n - from), first: !from });
    return out;
  });
  const K2 = Math.max(1, Math.min(8, cpus().length)), done = [];
  const team = Array.from({ length: K2 }, (_, k) => new Worker(self.startsWith("file:") ? fileURLToPath(self) : self, { argv: process.argv.slice(2), workerData: { codec: { w, h, loopFrames, back, tracks, clips, at: clips.map((_2, i) => i).filter((i) => i % K2 === k) } } }));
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
  for (const at of frames) {
    while (n < at) {
      if (pokes.includes(n)) s.poke?.([0, 0, 0]);
      s.tick();
      n++;
    }
    compose3(s, px);
    const f = pack3();
    parentPort2.postMessage({ at, f }, [f.buffer]);
  }
  parentPort2.postMessage({ seen });
} else await main();
async function main() {
  const loops = [];
  for (let k = 0; art.loop && k < art.loop.n; k++) loops.push(Array.from({ length: LF }, (_, i) => {
    px.z.fill(1e9);
    px.obj.fill(0);
    art.loop.paint(px, i * step2 / 24, k);
    return pack3();
  }));
  const takes = [], warn = [], pokes = [], none = new Uint16Array(0);
  let n = 0, from = null, apart = 0, where2 = "";
  const go = (t) => {
    s.tick();
    n++;
    if (!t) return;
    if ((n - t.at) % step2 === 0) {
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
        where2 = `${k}, ${s.T.toFixed(1)} \u0441`;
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
    if (apart > 6) warn.push(`\u0438\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u043F\u043E\u0437\u0430 \u043A\u0430\u0436\u0434\u044B\u0439 \u0440\u0430\u0437 \u0440\u0430\u0437\u043D\u0430\u044F, \u043D\u0430 \u0441\u0442\u044B\u043A\u0435 \u0431\u0443\u0434\u0435\u0442 \u0441\u043A\u0430\u0447\u043E\u043A: \u0434\u043E ${apart.toFixed(0)} (${where2})`);
  }
  {
    const all2 = takes.flatMap((t) => t.f), by = new Map(all2.map((q) => [q.at, q])), K2 = Math.max(1, Math.min(8, cpus2().length));
    await Promise.all(Array.from({ length: K2 }, (_, k) => new Promise((done, fail) => {
      const mine = all2.filter((_2, i) => Math.floor(i / CH) % K2 === k), w = new Worker2(fileURLToPath2(import.meta.url), { argv: process.argv.slice(2), workerData: { frames: mine.map((q) => q.at), pokes } });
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
  const pick = () => {
    const near = /* @__PURE__ */ new Map();
    if (seen.length > 3e3) for (const i of order) {
      const k = seen[i] & 15790320, v = near.get(k);
      if (v) v[1] += use[i];
      else near.set(k, [i, use[i]]);
    }
    else for (const i of order) near.set(-i - 1, [i, use[i]]);
    const top = [...near.values()].sort((a, b) => b[1] - a[1]).slice(0, 3e3), id3 = top.map((v) => v[0]), sum = top.map((v) => v[1]), M2 = id3.length, off2 = new Float64Array(M2).fill(1e6), D2 = new Float32Array(M2 * M2), out = [];
    for (let i = 0; i < M2; i++) for (let j = 0; j < M2; j++) D2[i * M2 + j] = gap(seen[id3[i]], seen[id3[j]]);
    while (out.length < Math.min(255, M2)) {
      let b = 0, best = -1;
      for (let c = 0; c < M2; c++) {
        let win = 0;
        for (let i = 0, k = c * M2; i < M2; i++, k++) if (D2[k] < off2[i]) win += (off2[i] - D2[k]) * sum[i];
        if (win > best) {
          best = win;
          b = c;
        }
      }
      out.push(id3[b]);
      for (let i = 0; i < M2; i++) off2[i] = Math.min(off2[i], D2[b * M2 + i]);
    }
    return out;
  };
  const pal = seen.length > 255 ? pick() : order;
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
  const put2 = (b, at, f, c) => {
    for (let k = 0; k < N2; k++) b[at + k] = to[c ? c[f[k]] : f[k]];
  };
  const room = (n2) => {
    const b = new SharedArrayBuffer(n2 * N2);
    return [b, new Uint8Array(b)];
  };
  const shots = takes.flatMap((t) => t.f), frames = shots.length, [film, all] = room(frames);
  shots.forEach((q, i) => put2(all, i * N2, q.f, q.c));
  const [back, under] = room(loops.length * LF || 1);
  loops.forEach((l, k) => l.forEach((f, i) => put2(under, (k * LF + i) * N2, f)));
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
