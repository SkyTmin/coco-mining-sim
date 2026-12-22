// Действующие лица: барашек, который не спит, овцы, зонт снов, забор, кит из одеяла.
import { add, at, basis, clamp, cone, cross, dot, ell, hex, hyp, mix, mixV, norm, shape, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import type { Quad, Skin } from './mesh';
import { CREAM, h2, INKW, MOON, quilt, R, star, TAU, WOOD } from './world';
const WOOL = R('#9a86cc', '#dccdf0', '#fffaf4', '#ffffff') as Ramp, FACE = R('#2a1248', '#472064', '#6c3784', '#9a5aa8') as Ramp, GD = MOON as Ramp, PK = R('#a83c70', '#ee7a98', '#ffaab0', '#ffdcd4') as Ramp;
const W0 = hex('#ffffff'), EYE = hex('#1a0a38'), SKYB = hex('#7fe0ff');
/** Барашек. glow — звёздный; eye: 1 — таращится, 0 — спит; joy — глаза дугой; legs — фаза бега; roll — кувырок. */
export interface Lamb { p: V3; yaw: number; roll: number; pitch: number; hy: number; hp: number; eye: number; joy: number; legs: number; run: number; sq: number; mouth: number; s: number; bell: boolean; gx: number; id: number; glow: number }
export const lamb = (id: number, p: V3, o: Partial<Lamb> = {}): Lamb => ({ p, yaw: Math.PI / 2, roll: 0, pitch: 0, hy: 0, hp: 0, eye: 0, joy: 0, legs: 0, run: 0, sq: 0, mouth: 0, s: 1, bell: false, gx: 0, id, glow: 0, ...o });
export function lambPrims(L: Lamb): Prim[] {
  const s = L.s, m = basis(L.yaw, L.pitch, L.roll), c: V3 = add(L.p, [0, 0, (12.4 - L.sq * 3) * s]), P = (x: number, y: number, z: number): V3 => at(c, m, [x * s, y * s, z * s]), out: Prim[] = [], g = 'барашек' + L.id, q = 1 - L.sq * 0.18, w = 1 + L.sq * 0.12;
  out.push(ell(c, m, [10 * s * w, 8.4 * s * w, 8 * s * q], WOOL, 0)); for (let i = 0; i < 13; i++) { const a = i * 2.4, z = 1 - (i + 0.5) / 7.6, r = Math.sqrt(Math.max(0, 1 - z * z)); if (z < -0.62) continue; out.push(ell(P(Math.cos(a) * r * 8.2 * w, Math.sin(a) * r * 6.8 * w, z * 6.4 * q), m, [4.6 * s, 4.6 * s, 4.4 * s], WOOL, 0.8)); }
  out.push(ell(P(-11 * w, 0, 3), m, [3 * s, 2.6 * s, 2.6 * s], WOOL, 0.6));
  for (const [i, x, y] of [[0, 6, 4], [1, 6, -4], [2, -6, 4], [3, -6, -4]]) { const a = Math.sin(L.legs + (i === 0 || i === 3 ? 0 : Math.PI)) * L.run, up = Math.max(0, Math.cos(L.legs + (i === 0 || i === 3 ? 0 : Math.PI))) * L.run * 2.4, t = P(x, y, -5 * q), f = P(x + a * 5, y, -12.4 + L.sq * 3 + 1.6 + up); out.push(cone(t, f, 2.1 * s, 1.9 * s, FACE)); }
  const hm = basis(L.hy, L.hp, 0, m), hc = P(9.6 * w, 0, 6.4 * q), H = (x: number, y: number, z: number): V3 => at(hc, hm, [x * s, y * s, z * s]);
  const face: Dec = (e) => { const a = Math.atan2(e[1] / s, e[0] / s), v = e[2] / s, sg = a > 0 ? 1 : -1, u = (Math.abs(a) - 0.6) / 0.46, k = (v - 1) / 3.3; if (e[0] < 0) return null; if (L.joy > 0.5) return Math.abs(u) < 0.9 && Math.abs(k - 0.2 + u * u * 0.6) < 0.2 ? W0 : null; if (L.eye > 0.15) { const r = hyp(u, k / clamp(L.eye, 0.2, 1.2)); if (r < 1) { if (r > 0.86) return EYE; const x = u * sg - L.gx * 0.3; return hyp(x + 0.2, k - 0.3) < 0.24 ? W0 : hyp(x, k) < 0.62 ? EYE : L.eye > 1 ? SKYB : W0; } } else if (Math.abs(u) < 0.8 && Math.abs(k + 0.1 - u * u * 0.4) < 0.17) return W0; return null; };
  out.push(ell(hc, hm, [6.4 * s, 5.4 * s, 6 * s], FACE, 0, face), ell(H(4.6, 0, -2.8), hm, [3.6 * s, 3.3 * s, 2.7 * s], FACE, 1.4, (e) => (e[0] > 2 * s && Math.abs(Math.abs(e[1]) - 1.1 * s) < 0.4 * s && e[2] > 0 ? EYE : null)));
  if (L.mouth > 0.06) out.push(ell(H(7, 0, -4.2 - L.mouth), hm, [1.8 * s, (1.6 + L.mouth) * s, (0.5 + L.mouth * 1.9) * s], PK));
  for (const k of [1, -1]) { out.push(ell(H(-0.6, k * 7.4, 1 - L.sq), basis(0, 0, k * 0.35, hm), [2 * s, 4 * s, 1.8 * s], FACE, 0.5, (e, n) => (n[1] > 0.4 && Math.abs(e[1]) < 2.4 * s ? PK : null))); const h0 = H(-0.4, k * 4, 5); out.push(cone(h0, H(-2.4, k * 6.4, 7), 1.5 * s, 1.2 * s, GD, 0.4), cone(H(-2.4, k * 6.4, 7), H(0, k * 7.6, 7.6), 1.2 * s, 0.4 * s, GD, 0.4)); }
  for (const [x, y, z] of [[-1, 0, 6.4], [1.4, 2, 5.6], [1.4, -2, 5.6]]) out.push(ell(H(x, y, z), hm, [3 * s, 3 * s, 2.8 * s], WOOL, 0.8));
  if (L.bell) out.push(ell(H(1.4, 0, -8), hm, [2.4 * s, 2.4 * s, 2.6 * s], GD, 0, (e) => (e[2] < -0.6 * s && Math.abs(e[1]) < 0.5 * s ? WOOD[0] : null)), ell(H(0, 0, -6), hm, [4.4 * s, 4.6 * s, 1.1 * s], [WOOD[1], WOOD[2], WOOD[3], WOOD[4]] as Ramp));
  if (L.glow > 0) { const T4 = (r: Ramp): Ramp => (r === WOOL ? R('#3a7ce0', '#7cc4ff', '#dff6ff', '#ffffff') as Ramp : r === FACE ? R('#0c1a5c', '#1c3aa0', '#3f6fe0', '#8cc0ff') as Ramp : r); return out.map((p) => ({ ...p, g, mat: T4(p.mat) })); }
  return out.map((p) => ({ ...p, g }));
}

/** Зонт снов: o — где держат, d — куда смотрит остриё, open: 0 сложен, 1 раскрыт, 1.6 вывернут. */
export interface Umb { o: V3; d: V3; open: number; spin: number; grip: number; k?: number; cut?: number; l?: number }
const UL0 = 45, VIO = R('#2c1670', '#5128a4', '#8848dc', '#c48cff'), VIO2 = R('#5c1c68', '#a0388c', '#e868a4', '#ffa8b8'), LIN = R('#1c1458', '#2e2488', '#4a46bc', '#8c8cf0');
export const axis = (d: V3): M3 => { const u = norm(d), f0: V3 = Math.abs(u[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0], f = norm(add(f0, u, -dot(f0, u))); return { f, s: cross(u, f), u }; };
export function umbPrims(U: Umb): Prim[] {
  const UL = UL0 + (U.l ?? 0), m = axis(U.d), C = U.cut ?? 0, P = (h: number, a = 0, r = 0): V3 => at(U.o, m, [Math.cos(a) * r, Math.sin(a) * r, h - U.grip]), W4 = WOOD.slice(1) as Ramp, out: Prim[] = [cone(P(C), P(UL + 3), 1.15, 1, W4), ell(P(UL + 6), m, [2.6, 2.6, 2.6], GD), cone(P(UL + 6), P(UL + 11), 1.6, 0.2, GD)];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 3.5, b = ((i + 1) / 6) * 3.5, q = (t: number): V3 => at(U.o, m, [0, 4 - Math.cos(t) * 4, C - U.grip - Math.sin(t) * 4]); out.push(cone(q(a), q(b), 1.7, 1.7, W4, 0.6)); }
  out.push(ell(P(C + 2), m, [1.9, 1.9, 1.1], GD), ell(P(Math.max(C + 4, UL * 0.42)), m, [2, 2, 1.4], GD)); const k = ribs(U); if (U.open > 0.25) for (let i = 0; i < 8; i++) { const a = U.spin + i / 8 * TAU; out.push(cone(P(Math.max(C, UL * 0.52) + 2), at(U.o, m, [Math.cos(a) * k[3][0], Math.sin(a) * k[3][0], k[3][1] - U.grip - 0.6]), 0.45, 0.45, GD)); }
  for (let i = 0; i < 8; i++) { const a = U.spin + i / 8 * TAU, e = k[5]; out.push(ell(at(U.o, m, [Math.cos(a) * e[0], Math.sin(a) * e[0], e[1] - U.grip]), m, [1.2, 1.2, 1.2], GD)); }
  return out.map((p) => ({ ...p, g: 'зонт' }));
}
/** Дуга спицы: [от оси, вдоль оси]. */
function ribs(U: Umb): [number, number][] {
  const UL = UL0 + (U.l ?? 0), o = clamp(U.open), inv = clamp((U.open - 1) / 0.6), out: [number, number][] = [], K = U.k ?? 1;
  for (let i = 0; i <= 5; i++) { const k = i / 5, th = mix(0.08, 1.12, o) * k ** 0.85, Rr = 33 * k, r0 = mix(2.6 * Math.sin(k * 2.6) + 0.8, Math.sin(th) / Math.sin(1.12) * 29 * k ** 0.05, o), z0 = mix(UL + 3 - Rr, UL + 3 - (1 - Math.cos(th)) * 24, o); out.push([mix(r0, r0 * 0.94, inv) * K, UL + 3 + (mix(z0, UL + 3 + (UL + 3 - z0) * 0.9, inv) - UL - 3) * K]); } return out;
}
export function umbQuads(U: Umb): Quad[] {
  const m = axis(U.d), k = ribs(U), N = 24, out: Quad[] = [], fl = 1 - clamp(U.open), P = (i: number, j: number): V3 => { const a = U.spin + i / N * TAU, w = Math.cos(i / N * TAU * 4) ** 2, r = k[j][0] * (1 - (1 - w) * (0.1 * (j / 5) + fl * 0.35)), z = k[j][1] + (1 - w) * (j / 5) ** 2 * 2.4 * clamp(U.open); return at(U.o, m, [Math.cos(a) * r, Math.sin(a) * r, z - U.grip]); };
  for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) out.push({ p: [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], uv: [[i / N, j / 5], [(i + 1) / N, j / 5], [(i + 1) / N, (j + 1) / 5], [i / N, (j + 1) / 5]] }); return out;
}
export const umbSkin: Skin = (u, v, front, k) => {
  const w = (u * 8) % 1, i = Math.floor(u * 8) & 1; if (v > 0.93) return MOON[Math.min(3, k)]; if (Math.min(w, 1 - w) < 0.035) return MOON[1]; if (front) return LIN[k];
  const x = (w - 0.5) * v * 21, z = (v - 0.68) * 30; if (i ? star(x, -z, 4.6) : hyp(x, z) < 4.2 && hyp(x - 2, z + 1) > 3.4) return MOON[Math.max(2, k)]; return (i ? VIO2 : VIO)[k];
};

/** Забор: wob — шатается. */
export function fencePrims(c: V3, yaw: number, wob: number, up = 1): Prim[] { const m = basis(yaw, wob), W4 = WOOD.slice(1) as Ramp, out: Prim[] = [], P = (y: number, z: number): V3 => at(c, m, [0, y, z * up]); for (const y of [-15, 0, 15]) { out.push(cone(P(y, 0), P(y, 21), 2.3, 2.1, W4), cone(P(y, 21), P(y, 24.4), 2.2, 0.4, W4)); } for (const z of [7.6, 16]) out.push(cone(P(-19, z + 0.8), P(19, z - 0.6), 1.7, 1.7, W4)); return out.map((p) => ({ ...p, g: 'забор' })); }
export const lampPrims = (c: V3, sw: number, on: number): Prim[] => { const W4 = WOOD.slice(0, 4) as Ramp, b = basis(0), h: V3 = add(c, [-12 + sw * 3, 0, 44]), out: Prim[] = [cone(c, add(c, [0, 0, 60]), 2.2, 1.8, W4), cone(add(c, [0, 0, 58]), add(c, [-12, 0, 60]), 1.5, 1.3, W4), cone(add(c, [-12, 0, 59]), add(h, [0, 0, 8]), 0.5, 0.5, GD)]; const gl: Ramp = on > 0.5 ? [MOON[2], MOON[3], MOON[3], MOON[4]] : [WOOD[2], WOOD[3], MOON[1], MOON[2]]; out.push({ ...ell(h, b, [5.4, 5.4, 6.6], gl), flat: on > 0.5 }, cone(add(h, [0, 0, 5]), add(h, [0, 0, 9.4]), 6.4, 1.4, GD), ell(add(h, [0, 0, -6.4]), b, [4.6, 4.6, 1.5], GD)); return out.map((p) => ({ ...p, g: 'фонарь' })); };

/** Кит из одеяла: хребет — цепочка точек от морды к хвосту. eye — раскрыт ли глаз, mouth — зевает. */
export interface Whale { sp: V3[]; eye: number; mouth: number; flip: number; fluke: number }
export function whalePrims(w: Whale): Prim[] {
  const n = w.sp.length, out: Prim[] = [], Rr = [23, 32, 36, 35, 30, 23, 15, 8.5, 5], M = (i: number): M3 => { const f = norm(add(w.sp[Math.max(0, i - 1)], w.sp[Math.min(n - 1, i + 1)], -1)), s = norm(cross([0, 0, 1], f)); return { f, s, u: cross(f, s) }; };
  for (let i = 0; i < n; i++) { const m = M(i), r = Rr[i]; out.push(ell(w.sp[i], m, [r * 1.02, r, r * 0.86], [CREAM[0], CREAM[1], CREAM[2], CREAM[3]] as Ramp, 7, (q, nn) => {
    const a = Math.atan2(q[1], q[2]), x = i * 19 - q[0], z = q[2] / (r * 0.86), l = clamp(1.05 + dot(nn, [-0.5, 0.45, 0.74]) * 2, 0, 3.2);
    if (z < -0.34 && i < 6) return Math.sin(a * r * 0.62) > 0.5 ? CREAM[0] : null; if (z < -0.26 && i < 7) return MOON[1]; return quilt(x / 17 + 60, a * r / 17 + 40, l, Math.floor(x), Math.floor(a * r), 77); })); }
  const m0 = M(1), h = w.sp[1]; for (const s of [1, -1]) { // глаз с веком и плавник
    const e = at(h, m0, [7, s * 29.6, -3]), em = basis(Math.PI / 2 * s, 0, 0, m0); out.push(ell(e, em, [4.6, 7.4, 6.8], [INKW, INKW, INKW, INKW] as Ramp, 0, (q) => { const v = q[2] / 6.8, u = q[1] / 7.4; if (hyp(u, v) > 0.94) return INKW; if (v > mix(-0.7, 0.75, w.eye)) return R('#3a2478', '#5a38a0', '#8456c8', '#b48cec') as Ramp; if (hyp(u + 0.25, v - 0.3) < 0.2 || hyp(u - 0.2, v + 0.35) < 0.12) return W0; return hyp(u, v) < 0.5 ? EYE : hyp(u, v) < 0.8 ? hex('#ffb03a') : W0; }));
    const fa = at(w.sp[2], M(2), [2, s * 30, -14]), fb = at(w.sp[2], M(2), [-20, s * (48 + Math.abs(w.flip) * 4), -20 + w.flip * 22]); out.push(cone(fa, mixV(fa, fb, 0.55), 9, 7.5, R('#1c2a70', '#2a4494', '#3f6cbc', '#6ea0e0') as Ramp, 4), cone(mixV(fa, fb, 0.55), fb, 7.5, 2.4, R('#1c2a70', '#2a4494', '#3f6cbc', '#6ea0e0') as Ramp, 4)); }
  const mt = M(0), sm = [INKW, INKW, INKW, INKW] as Ramp; for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const q = (k: number): V3 => at(w.sp[0], mt, [Math.cos(k) * 23.6, s * Math.sin(k) * 23.4, -5.5 + (k / 1.9) ** 2 * 6]); if (w.mouth < 0.2) out.push(cone(q(i * 0.36), q((i + 1) * 0.36), 0.9, 0.9, sm)); } out.push(ell(at(w.sp[0], mt, [15, 0, -9 - w.mouth * 5]), mt, [9, 17, 1.2 + w.mouth * 9], [INKW, INKW, hex('#6a1a5a'), hex('#a83c70')] as Ramp)); const tm = M(n - 1), QT = R('#1c2a70', '#2a4494', '#3f6cbc', '#6ea0e0') as Ramp; for (let i = 5; i + 1 < n; i++) out.push(cone(w.sp[i], w.sp[i + 1], Rr[i] * 0.74, Rr[i + 1] * 0.8, QT, 5)); for (const s of [1, -1]) out.push(cone(w.sp[n - 1], at(w.sp[n - 1], tm, [-13, s * 14, w.fluke * 6]), 5, 6, R('#5c2458', '#983e60', '#dc6a60', '#ffa27a') as Ramp, 3), cone(at(w.sp[n - 1], tm, [-13, s * 14, w.fluke * 6]), at(w.sp[n - 1], tm, [-19, s * 27, w.fluke * 11]), 6, 1.6, R('#5c2458', '#983e60', '#dc6a60', '#ffa27a') as Ramp, 3));
  return out.map((p) => ({ ...p, g: 'кит' }));
}
void h2; void shape;
