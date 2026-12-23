import { L } from './camera';
import { dot, hyp, norm, type V3 } from './math';
import { sd, type Prim } from './shapes';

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
