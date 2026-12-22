// Зверёк из норы: наш с вами прадед ростом с ладонь. Тянется к той же звезде.
import { add, at, basis, cone, cross, ell, hyp, inv, joint, mixV, norm, part, sub, type Dec, type M3, type Prim, type V3 } from '../engine/all';
import { cells, CLAW, FUR, FURL, INK, MINT, PINK, WHITE } from './paint';
export interface MousePose { o: V3; yaw: number; k: number; hy: number; hp: number; hr: number; lid: number; gaze: [number, number]; paw: [V3, V3]; tail: V3[]; ear: number; glint: number; open: number }
export const peek = (o: V3): MousePose => ({ o, yaw: 0.85, k: 1, hy: -0.1, hp: 0.42, hr: -0.12, lid: 0, gaze: [-0.2, 0.34], paw: [[21, 8, 24], [20, -7, 29]], tail: [[-17, 16, 15], [-22, 14, 7], [-18, 8, 2.5], [-8, 1, 4]], ear: 0.1, glint: 1, open: 0.5 });
export function mouse(P: MousePose): { prims: Prim[]; hc: V3 } {
  const B = basis(P.yaw), K = P.k, w = (x: number, y: number, z: number): V3 => at(P.o, B, [x * K, y * K, z * K]), out: Prim[] = [], hm = basis(P.hy, P.hp, P.hr, B), hc = w(6, 0, 29), H = (x: number, y: number, z: number): V3 => at(hc, hm, [x * K, y * K, z * K]);
  const coat: Dec = (_q, n, p) => { const q = inv(B, sub(p, P.o)), x = q[0] / K, y = q[1] / K, z = q[2] / K; if (n[0] * B.f[0] + n[1] * B.f[1] + n[2] * B.f[2] > 0.42 && Math.abs(y) < 7) return FURL; const [, id] = cells(x + y * 0.5, z * 0.6, 2.6, 5); return id > 0.82 ? FURD : FUR; };
  out.push(...part('тело', [ell(w(-2, 0, 9), B, [9.5 * K, 9.5 * K, 9.5 * K], FUR, 3, coat), cone(w(-1, 0, 11), w(4, 0, 22), 8.4 * K, 6 * K, FUR, 4, coat)]));
  for (const e of [1, -1]) { out.push(...part('бедро', [ell(w(0, e * 8, 6), B, [6.5 * K, 4 * K, 6 * K], FUR, 1.5, coat), cone(w(1, e * 9, 1.8), w(10, e * 10, 1.5), 2 * K, 1.7 * K, PINK, 0)])); }
  const face: Dec = (_q, _n, p) => { const q = inv(hm, sub(p, hc)), x = q[0] / K, y = Math.abs(q[1] / K), z = q[2] / K; if (z < -3.2 && x > -2) return FURL; if (x > 7 && z < 1) return FURL; if (y < 1.6 && x > 2 && z > 2) return FURL; const [, id] = cells(x + y * 0.5, z, 2.4, 6); return id > 0.85 ? FURD : FUR; };
  out.push(...part('голова', [ell(hc, hm, [10 * K, 10 * K, 9 * K], FUR, 2, face), cone(H(5, 0, -1.6), H(16, 0, -2.6), 6 * K, 2.4 * K, FUR, 4, face), ell(H(18, 0, -1.6), hm, [2 * K, 2.1 * K, 1.8 * K], PINK, 0)]));
  if (P.open > 0.1) out.push(...part('голова', [ell(H(11, 0, -5.4), hm, [2.4 * K, 1.8 * K, 1.8 * P.open * K], PINK, 0, () => INK)]));
  for (const e of [1, -1]) {
    const em = basis(e * 0.55, -0.2, e * -(0.45 + P.ear), hm); out.push(...part('уши', [ell(H(-3, e * 9, 9), em, [1.8 * K, 6.4 * K, 8 * K], FUR, 1, (q) => (q[0] > 0.2 && hyp(q[1] / 4.6, q[2] / 6) < K ? PINK : FURD))]));
    const c = H(5.2, e * 6.8, 2.4), r = 5.6 * K, m = basis(e * 0.75, 0.05, 0, hm);
    out.push(...part('глаз', [ell(c, m, [r * 0.8, r, r], FUR, 0, (q) => { const u = q[1] / r, v = q[2] / r; if (v > 1.02 - P.lid * 2) return FURD; const x = u - P.gaze[0], y = v - P.gaze[1], a = Math.abs(x), b = Math.abs(y); if (P.glint && a + b < 0.42) return MINT[4]; if (hyp(u - 0.3, v + 0.45) < 0.22) return FUR[2]; return hyp(u, v) > 0.88 ? WHITE : INK; })]));
    for (const a of [-0.25, 0.1, 0.4]) out.push(...part('усы', [cone(H(14, e * 2.4, -2.4), H(11, e * 13, -2 + a * 14), 0.34, 0.3, FURL)]));
  }
  [1, -1].forEach((e, i) => { const sh = w(6, e * 6, 18), h = w(...P.paw[i]), el = joint(sh, h, 7.6 * K, 7.6 * K, add(B.s, [0, 0, -1], 0.9)), f = norm(sub(h, el)), s = norm(cross([0, 0, 1], f)); void e; out.push(...part('лапка' + i, [cone(sh, el, 3 * K, 2.3 * K, FUR, 1.5, coat), cone(el, h, 2.3 * K, 1.7 * K, FUR, 1), ...[-1, 0, 1].map((k) => cone(h, add(add(h, f, 4.4 * K), s, k * 2.1 * K), 1.2 * K, 0.7 * K, PINK, 0.4))])); });
  const T = P.tail.map((v) => w(...v)); out.push(...part('хвостик', T.slice(1).map((p, i) => cone(T[i], p, (0.9 + i * 0.45) * K, (1.3 + i * 0.45) * K, PINK, 1))));
  void mixV; void CLAW; const _m: M3 | null = null; void _m;
  return { prims: out, hc };
}
const FURD = FUR.map((_, i) => FUR[Math.max(0, i - 1)]);
