// Памятник: бронзовый генерал, у которого украли монокль, пуговицы и ордена. Терпит. Глаза живые, пока сорока не видит.
import { bone, hide, hoop } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, curve, F3, fbm, frame, hash, lathe, mix, norm, nz, onHead, sat, smoothLine, TAU, type Mat, type RGB, type V3 } from './kit';
import { INK, M, T } from './skin';
export type SPose = 'slx' | 'sly' | 'slid' | 'sb' | 'mus' | 'sroll' | 'bt' | 'btx' | 'bty' | 'btz' | 'sjaw';
export const HEAD: V3 = [0, -2, 18.5];
/** Патина: в складках тёмная, по наветренным местам протёрта до бронзы, сверху вниз потёки. */
const pat = (p: V3): RGB[] => { const x = p[0] / 2, y = p[1] / 2, z = p[2] / 2, dr = nz(x * 1.5 + 40, z * 0.16 + y * 0.1), n = fbm(x / 4 + 30, z / 4 + y / 5); if (n > 0.665) return T.brz; if (dr > 0.72) return [T.pat[1], T.pat[2], T.pat[3], T.pat[4], T.pat[5]]; if (dr < 0.22) return [T.pat[0], T.pat[0], T.pat[1], T.pat[2], T.pat[3]]; return T.pat; };
const PM: Mat = { T: T.pat, alt: (_q, p) => pat(p), spec: true }, DK: Mat = { ...PM, bias: -0.3 }, CLEAN: Mat = { T: T.brz, spec: true };
export function statue(r: Rig, A: Record<SPose, number>, t: number): { brow: V3 } {
  r.skin = 3000; r.tag = 'памятник'; const F = F3.yaw(Math.PI / 2, HEAD).roll(A.sroll), HR: V3 = [12, 12.6, 15.4]; r.hull('памятник', F.p(0, 0, 4), F.p(0, 0, -2), 11, 10);
  // плечи, грудь, воротник
  r.tag = 'бюст';
  const C = F3.yaw(Math.PI / 2, [0, -2, 0]); hide(r, bone([C.p(-1, 27, -3), C.p(-0.5, 19, 0), C.p(0, 9, 0.5), C.p(0, 0, 0.5), C.p(0, -9, 0.5), C.p(-0.5, -19, 0), C.p(-1, -27, -3)], [[7, 6, 8], [9, 7, 12], [11, 7, 14], [11.6, 7, 14], [11, 7, 14], [9, 7, 12], [7, 6, 8]], [0, 0, 1]), { n: 26, m: 34, cap0: true, cap1: true, mat: PM });
  lathe(r, F3.yaw(Math.PI / 2, [0, -2, 0]), [[2, 11.6], [6, 11], [9.4, 11.6]], PM, { n: 30, m: 8 }); { const Q = Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * TAU; return C.p(Math.cos(a) * 11.9, Math.sin(a) * 11.9, 9.2); }); curve(r, Q, 0.7, 0.7, CLEAN); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = -0.5 + i * 0.25, w = 1.9 - Math.abs(i - 2) * 0.35; r.cap(C.p(11.6, s * (3.4 + i * 1.2), 3.6 + i * 0.1), C.p(11.2 - i * 0.35, s * (3.9 + i * 1.5), 3.6 + w * 1.6 - 0.8), 0.5, 0.35, CLEAN); void g; }
  for (const s of [-1, 1]) { const E = F3.yaw(Math.PI / 2, [-s * 21.5, 0, 6.8]).roll(s * 0.2); r.ell(E, [0, 0, 0], [6.4, 7.4, 1.7], CLEAN); r.ell(E, [0, 0, 0.9], [4.6, 5.4, 1.5], PM); for (let i = 0; i < 17; i++) { const a = (i / 16) * Math.PI - Math.PI / 2, x = Math.cos(a) * 6.2, y = s * (Math.sin(a) * 7.0); r.cap(E.p(x, y, -0.7), E.p(x * 1.05, y * 1.05, -5.4), 0.78, 0.95, i & 1 ? CLEAN : DK); } }
  // ленты без орденов: на бронзе остались светлые звёзды
  for (const [s, u] of [[-9, -1.6], [-13.4, -1.2]] as const) { const q = C.p(13.9 - Math.abs(s) * 0.05, s, u + 1.6), E = frame(q, C.v(1, s * 0.02, 0.1), [0, 0, 1]); r.ell(E, [0, 0, 0], [0.4, 1.5, 1.2], M.red); r.ell(E, [0.05, 0, -2.6], [0.25, 1.6, 1.6], CLEAN); }
  r.tag = 'памятник'; // ——— голова ———
  hide(r, bone([F.p(-0.5, 0, 15.4), F.p(-0.4, 0, 13.4), F.p(-0.2, 0, 8), F.p(0, 0, 1), F.p(0.3, 0, -5), F.p(0.8, 0, -10), F.p(0.6, 0, -13.6)], [[3, 3, 3], [8.4, 8, 8], [12.2, 11.2, 11.6], [12.8, 11.6, 11.8], [11.8, 11.4, 10.8], [9.2, 9.4, 8], [4, 5, 4]], F.f), { n: 34, m: 40, cap0: true, cap1: true, mat: PM });
  for (const s of [-1, 1]) { // щёки, уши, бакенбарды завитками
    r.ell(F, [8.0, s * 6.6, -4.2], [4.2, 4.4, 3.8], PM); r.ell(F, [-0.6, s * 12.9, 0], [2.4, 1.5, 3.6], PM); r.ell(F, [0.3, s * 13.8, 0], [1.4, 0.7, 2.3], DK);
    for (let i = 0; i < 6; i++) { const u = 1.5 - i * 2.4, sd = 12.4 - i * i * 0.13, c = F.p(4 + i * 0.75, s * sd, u - 1.5), E = frame(c, norm(F.v(0.55, s, 0)), F.u); r.ell(E, [0, 0, 0], [1.2, 2.3, 2.1], PM); const Q = Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * TAU * 1.25 + i, rr = 0.25 + (k / 10) * 1.7; return E.p(1.15 - rr * 0.18, Math.cos(a) * rr, Math.sin(a) * rr); }); curve(r, Q, 0.35, 0.35, { T: [T.pat[0], T.pat[0], T.pat[1], T.pat[1]] }); }
    // глаз: бронзовое яблоко со сверлёным зрачком; правый (для нас) обведён чистым кругом от монокля
    const E = frame(F.p(10.0, s * 5.0, 2.6), norm(F.v(1, s * 0.16, 0)), F.u); r.ell(E, [-0.9, 0, 0], [1.8, 3.5, 2.8], { ...DK, bias: -0.55 }); r.ell(E, [0, 0, 0], [1.9, 2.8, 2.4], { T: [T.pat[2], T.pat[3], T.pat[4], T.pat[5], T.pat[5]] }); const ix = A.slx * 1.15, iu = A.sly * 0.9, I = E.at(1.25, ix, iu); r.ell(I, [0, 0, 0], [0.75, 1.55, 1.55], { T: [T.pat[0], T.pat[1], T.pat[1], T.pat[2]] }); r.ell(I, [0.4, 0, 0], [0.55, 0.8, 0.85], M.ink); r.ell(I, [0.8, -0.55, 0.6], [0.3, 0.42, 0.42], { T: [T.pat[5], T.pat[5], T.pat[5], T.pat[5]] });
    const lid = sat(A.slid), c = 1 - 2 * lid; r.ell(E, [0.1, 0, 0], [2.15, 3.15, 2.75], PM, (q) => q[2] < c); r.ell(E, [0.1, 0, 0], [2.1, 3.1, 2.7], DK, (q) => q[2] > -0.62); curve(r, [-0.9, -0.45, 0, 0.45, 0.9].map((u) => E.p(2.2 * Math.sqrt(Math.max(0.05, 1 - u * u * 0.75 - c * c * 0.75)), u * 3.0, c * 2.7)), 0.26, 0.26, { T: [T.pat[0], T.pat[0], T.pat[1], T.pat[1]] });
    if (s < 0) hoop(r, E.p(1.0, 0, -0.2), E.s, E.u, 4.0, 0.42, () => CLEAN, 20); // след от монокля
    for (let i = 0; i < 2; i++) curve(r, [F.p(9.6 - i * 0.2, s * 2.6, -0.9 - i * 0.9), F.p(9.7 - i * 0.2, s * 5, -2.0 - i * 1.0), F.p(8.4, s * 7.8, -1.2 - i * 1.0)], 0.28, 0.18, { T: [T.pat[0], T.pat[1], T.pat[1], T.pat[2]] });
    // бровь: щётка; ту, что слева от нас, сорока тянет
    const bt = s > 0 ? sat(A.bt) : 0, B0 = F.p(11.6, s * 1.9, 5.6 + A.sb * 1.1), B2 = F.p(8.6, s * 9.4, 5.7 + A.sb * 0.5), B1 = F.p(11.6, s * 5.8, 7.4 + A.sb * 1.7), P1: V3 = [mix(B1[0], A.btx, bt), mix(B1[1], A.bty, bt), mix(B1[2], A.btz, bt)], Q = smoothLine([B0, P1, B2], 8); hide(r, bone(Q, Q.map((_, i) => { const w = (1 - Math.abs(i / 8 - 0.45) * 0.9) * (1 - bt * 0.45); return [1.7 * w, 1.7 * w, 1.7 * w] as [number, number, number]; }), F.f), { n: 12, m: 20, cap0: true, cap1: true, mat: PM }); if (!r.thin) for (let i = 0; i < 9; i++) { const q = Q[Math.min(8, i)], d = norm(F.v(0.7, s * (0.3 + i * 0.1), 0.35 - i * 0.03)); r.spike(add(q, F.f, 0.7), d, 2.3, 0.7, PM, 4, i); }
    // усы: два витка наверх
    const mu = A.mus, U = [F.p(13.4, s * 0.8, -4.4), F.p(14.0, s * 4.6, -6.0 + mu * 0.4), F.p(12.4, s * 9.4, -5.6 + mu * 1.0), F.p(10.6, s * 13.0, -2.2 + mu * 1.7), F.p(10.4, s * 13.6, 1.4 + mu * 2.0), F.p(11.0, s * 11.4, 2.4 + mu * 2.0), F.p(11.4, s * 10.3, 0.7 + mu * 1.8)], V = smoothLine(U, 18); hide(r, bone(V, V.map((_, i) => { const w = 2.5 * (1 - (i / 18) ** 1.4 * 0.78); return [w, w * 0.9, w * 0.9] as [number, number, number]; }), F.f), { n: 14, m: 44, cap0: true, cap1: true, mat: { ...PM, alt: (q, p) => (Math.abs(((q[1] * 0.9) % 1 + 1) % 1 - 0.5) < 0.12 ? [T.pat[0], T.pat[1], T.pat[1], T.pat[2]] : pat(p)) } }); }
  // нос: натёрт до блеска, его гладят на удачу
  hide(r, bone([F.p(10.6, 0, 4.4), F.p(13.4, 0, 1.2), F.p(16.4, 0, -1.6), F.p(15.2, 0, -4.0)], [[1.7, 1.6, 1.6], [2.0, 2.0, 1.8], [2.8, 2.7, 2.2], [2.0, 1.6, 1.4]], F.f), { n: 18, m: 20, cap0: true, cap1: true, mat: { T: T.brz, spec: true, alt: (_q, p) => (p[2] / 2 > HEAD[2] + 2.4 + nz(p[0], 2) ? pat(p) : null) } }); for (const s of [-1, 1]) { r.ell(F, [13.8, s * 2.5, -2.6], [1.9, 1.5, 1.6], CLEAN); r.ell(F, [15.0, s * 1.4, -4.2], [0.8, 0.7, 0.4], M.ink); }
  // губа и бородка-клин
  r.ell(F, [11.2, 0, -8.4 - A.sjaw * 1.2], [2.0, 3.2, 1.1], PM); if (A.sjaw > 0.1) r.ell(F, [12.0, 0, -7.2 - A.sjaw * 0.4], [1.3, 2.6, 0.9 * A.sjaw], M.ink); hide(r, bone([F.p(10.4, 0, -10), F.p(11.8, 0, -12.4), F.p(12.4, 0, -15.4)], [[2.6, 1.8, 1.8], [1.9, 1.5, 1.5], [0.4, 0.4, 0.4]], F.f), { n: 12, m: 10, cap0: true, mat: DK });
  for (let i = 0; i < 2; i++) curve(r, [F.p(9.6 - i * 0.7, 6, 10 + i * 1.7), F.p(11.0 - i * 0.9, 1, 9.4 + i * 1.8 + A.sb * 0.6), F.p(9.6 - i * 0.7, -6, 10 + i * 1.7)], 0.25, 0.25, { T: [T.pat[0], T.pat[1], T.pat[1], T.pat[2]] });
  void onHead; void hash; void INK; void t; return { brow: F.p(12.4, 5.8, 7.8) };
}
