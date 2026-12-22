// Тонкое: ткань, карты, крылья. Треугольники с честной глубиной поверх объёмных тел.
import { CAM, clamp, cross, dot, H, L, len, norm, project, sub, W, type Px, type Ramp, type RGB, type ShadowMap, type V3 } from '../engine/all';
import { LOOK } from './look';

/** Цвет точки: u, v — место на полотне, front — лицевая сторона, k — ступень света 0…3. */
export type Skin = (u: number, v: number, front: boolean, k: number, p: V3) => RGB | null;
export interface Quad { p: V3[]; uv: [number, number][]; n?: V3[] }
export interface Mesh { quads: Quad[]; skin: Skin; ink: RGB; id: number; glow?: boolean; lift?: number }
const [S1, S2, S3] = LOOK.steps;

function tri(px: Px, M: Mesh, a: V3, b: V3, c: V3, ua: [number, number], ub: [number, number], uc: [number, number], na: V3, nb: V3, nc: V3, sm: ShadowMap | null): void {
  const A = project(a), B = project(b), C = project(c); if (A[2] < 8 || B[2] < 8 || C[2] < 8) return;
  const ar = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(ar) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
  const gn = cross(sub(b, a), sub(c, a)), front = dot(gn, sub(CAM, a)) > 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = x + 0.5, Y = y + 0.5;
    let wb = ((X - A[0]) * (C[1] - A[1]) - (Y - A[1]) * (C[0] - A[0])) / ar, wc = ((B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0])) / ar, wa = 1 - wb - wc;
    if (wa < -0.001 || wb < -0.001 || wc < -0.001) continue;
    wa /= A[2]; wb /= B[2]; wc /= C[2]; const s = wa + wb + wc; wa /= s; wb /= s; wc /= s;
    const p: V3 = [a[0] * wa + b[0] * wb + c[0] * wc, a[1] * wa + b[1] * wb + c[1] * wc, a[2] * wa + b[2] * wb + c[2] * wc], z = len(sub(p, CAM)) - (M.lift ?? 0), i = y * W + x;
    if (z >= px.z[i]) continue;
    let n = norm([na[0] * wa + nb[0] * wb + nc[0] * wc, na[1] * wa + nb[1] * wb + nc[1] * wc, na[2] * wa + nb[2] * wb + nc[2] * wc]); if (dot(n, sub(CAM, p)) < 0) n = [-n[0], -n[1], -n[2]];
    let l = dot(n, L); if (!M.glow && sm && l > 0 && sm.hit(p[0] + n[0] * 3, p[1] + n[1] * 3, p[2] + n[2] * 3, 3.4)) l = Math.min(l, 0.05);
    const k = M.glow ? 3 : l > S3 ? 3 : l > S2 ? 2 : l > S1 ? 1 : 0;
    const col = M.skin(ua[0] * wa + ub[0] * wb + uc[0] * wc, ua[1] * wa + ub[1] * wb + uc[1] * wc, front, k, p); if (!col) continue;
    px.set(x, y, col); px.z[i] = z; px.obj[i] = M.id; const o = i * 3; px.ol[o] = M.ink[0]; px.ol[o + 1] = M.ink[1]; px.ol[o + 2] = M.ink[2];
  }
}
export function drawMesh(px: Px, M: Mesh, sm: ShadowMap | null): void {
  for (const q of M.quads) {
    const n0 = norm(cross(sub(q.p[1], q.p[0]), sub(q.p[2], q.p[0]))), n = q.n ?? [n0, n0, n0, n0];
    tri(px, M, q.p[0], q.p[1], q.p[2], q.uv[0], q.uv[1], q.uv[2], n[0], n[1], n[2], sm);
    if (q.p.length > 3) tri(px, M, q.p[0], q.p[2], q.p[3], q.uv[0], q.uv[2], q.uv[3], n[0], n[2], n[3], sm);
  }
}
/** Сетка nu×nv точек → полотно с плавными нормалями. */
export function sheet(p: V3[], nu: number, nv: number, cut?: (i: number, j: number) => boolean): Quad[] {
  const at = (i: number, j: number) => p[clamp(j, 0, nv - 1) * nu + clamp(i, 0, nu - 1)], N: V3[] = [], out: Quad[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) N.push(norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))));
  for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) if (!cut?.(i, j)) {
    const id = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    out.push({ p: id.map(([a, b]) => at(a, b)), uv: id.map(([a, b]) => [a / (nu - 1), b / (nv - 1)]), n: id.map(([a, b]) => N[b * nu + a]) });
  }
  return out;
}
export const pick = (r: Ramp, k: number): RGB => r[k];

/** Ткань: точки на пружинящих нитях, выкройка — веер от ворота. */
export class Cloth {
  p: V3[]; o: V3[]; private c: [number, number, number, number][] = []; w: Float32Array;
  constructor(public nu: number, public nv: number, public rest: (i: number, j: number) => [number, number], start: (i: number, j: number) => V3) {
    this.p = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.p.push(start(i, j)); this.o = this.p.map((v) => [...v] as V3); this.w = new Float32Array(nu * nv).fill(1);
    const link = (i: number, j: number, a: number, b: number, s: number) => { if (a < 0 || a >= nu || b < 0 || b >= nv) return; const P = rest(i, j), Q = rest(a, b); this.c.push([j * nu + i, b * nu + a, Math.hypot(P[0] - Q[0], P[1] - Q[1]), s]); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { link(i, j, i + 1, j, 1); link(i, j, i, j + 1, 1); link(i, j, i + 1, j + 1, 0.5); link(i + 1 < nu ? i + 1 : -1, j, i, j + 1, 0.5); link(i, j, i + 2, j, 0.12); link(i, j, i, j + 2, 0.12); }
  }
  /** hold — куда прибита точка (или null), force — ветер, out — вытолкнуть из тела. */
  step(dt: number, hold: (k: number) => V3 | null, force: (k: number, p: V3) => V3, out: (p: V3, k: number) => V3, g = 260, damp = 0.965): void {
    const N = 3, h = dt / N, { p, o, w } = this, H0 = p.map((v) => [...v] as V3), T = p.map((_, k) => hold(k));
    for (let s = 1; s <= N; s++) {
      for (let k = 0; k < p.length; k++) {
        const t = T[k]; if (t) { o[k] = p[k]; p[k] = [H0[k][0] + (t[0] - H0[k][0]) * s / N, H0[k][1] + (t[1] - H0[k][1]) * s / N, H0[k][2] + (t[2] - H0[k][2]) * s / N]; w[k] = 0; continue; }
        w[k] = 1; const q = p[k], f = force(k, q), v: V3 = [(q[0] - o[k][0]) * damp, (q[1] - o[k][1]) * damp, (q[2] - o[k][2]) * damp]; o[k] = q; p[k] = [q[0] + v[0] + f[0] * h * h, q[1] + v[1] + f[1] * h * h, q[2] + v[2] + (f[2] - g) * h * h];
      }
      for (let it = 0; it < 7; it++) for (const [a, b, l, st] of this.c) {
        const wa = w[a], wb = w[b], W2 = wa + wb; if (!W2) continue; const A = p[a], B = p[b], x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], d = Math.sqrt(x * x + y * y + z * z) || 1; if (st < 0.2 && d > l) continue; const e = ((d - l) / d) * st / W2;
        p[a] = [A[0] + x * e * wa, A[1] + y * e * wa, A[2] + z * e * wa]; p[b] = [B[0] - x * e * wb, B[1] - y * e * wb, B[2] - z * e * wb];
      }
      for (let k = 0; k < p.length; k++) if (w[k]) { const q = out(p[k], k); if (q !== p[k]) { o[k] = [o[k][0] + (q[0] - o[k][0]) * 0.35, o[k][1] + (q[1] - o[k][1]) * 0.35, o[k][2] + (q[2] - o[k][2]) * 0.35]; p[k] = q; } }
    }
  }
}
