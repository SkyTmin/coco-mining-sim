// Она: лицо, волосы под вуалью, платье, руки. Всё управляется числами, поэтому поза и выражение любые.
import { add, at, basis, clamp, cone, ell, hex, hyp, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
export const R = (...c: string[]): Ramp => c.map(hex);
export const SKIN = R('#54282e', '#a0603a', '#dfa652', '#fbdb8e'), SOCK = R('#4a1f2c', '#874638', '#bf7c46', '#dba660'), BLUSH = R('#6a2832', '#b8583c', '#ec9a56', '#ffc484'), HAIR = R('#0a0512', '#160a1a', '#2a1020', '#4a1c24'), CURL = R('#14081a', '#34121c', '#6a2a1e', '#a4501e'), VEIL = R('#1c1220', '#34222c', '#55382f', '#8a6038'), DRESS = R('#080818', '#121a2c', '#1f3238', '#3a5648'), SLEEVE = R('#30141e', '#7a3c18', '#c67e20', '#f6c24e'), GOLD = R('#5a2c12', '#a86a1a', '#e8b03a', '#fff0a0'), SHAWL = R('#1a1020', '#37283a', '#5c4a48', '#94805a'), WOOD = R('#120a18', '#2c1420', '#54261f', '#8c4a26');
export const INK = hex('#080410'), INK2 = hex('#0a0614'), WHITE = hex('#f6e6b8'), WHITE2 = hex('#c99a62'), LIP = R('#5a1c2c', '#8e3434', '#c45a44', '#e88a5c'), IRIS = hex('#7a3a14'), IRIS2 = hex('#d88a24'), MOUTH = hex('#2c0818'), TONGUE = hex('#d04a50'), MU = R('#080410', '#180a18', '#34141e', '#6a2c24');

export interface Brow { k: number; dx: number; dz: number; a: number; arch: number }
export interface Face { lid: [number, number]; gx: number; gy: number; smile: number; smirk: number; open: number; round: number; puff: number; squeeze: number; painted: number; brow: [Brow, Brow]; tongue: number; must: number; mustA: number }
/** Кисть: где запястье, куда смотрят пальцы, где тыльная сторона, согнутость пальцев от указательного, большой палец. */
export interface Hand { p: V3; to: V3; back: V3; curl: [number, number, number, number]; thumb: number }
export interface Pose { o: V3; yaw: number; lean: number; h: V3; hy: number; hp: number; hr: number; face: Face; hands: [Hand, Hand]; el: [V3, V3]; breath: number; shr: number; hem: [V3[], V3[]] }
export const UP = 40, LOW = 38;
export const bodyM = (P: Pose): M3 => basis(P.yaw, 0, P.lean);
export const headM = (P: Pose): M3 => basis(P.hy, P.hp, P.hr);
/** i: 0 — её правая (на экране слева), 1 — левая. */
export const shoulder = (P: Pose, i: number): V3 => at(P.o, bodyM(P), [0, i ? -33 : 33, 71 + P.breath + P.shr]);
export const headC = (P: Pose): V3 => add(at(P.o, bodyM(P), [5, 0, 134 + P.breath * 0.7]), P.h);
export const EYE: [number, number] = [10.8, -1.5];

const RED = hex('#7c3a34');
export function faceDec(F: Face): Dec {
  return (q) => {
    const [f, s, u] = q; if (f < 1) return null;
    for (const i of [0, 1]) {
      const S = i ? -1 : 1, y = (s - S * EYE[0]) * S, z = u - EYE[1]; // y — наружу от носа
      const b = F.brow[i];
      if (b.k > 0) { const w = 7.6, yy = y - b.dx, k = (yy + w) / (2 * w); if (k >= 0 && k <= Math.min(1, b.k)) { const m = 11.5 + b.dz + b.a * (yy / w) * 3.4 + b.arch * (1 - (yy / w) ** 2) * 2.8; if (Math.abs(z - m) < 2 - k * 0.8) return INK; } }
      const w = 8.8, e = 1 - (y / w) ** 2; if (e < -0.6) continue;
      const E = Math.max(0, e), lid = F.lid[i], sq = F.squeeze, wide = Math.max(0, -lid), top = (5.2 + wide * 4) * Math.pow(E, 0.7) + y * 0.05, bot = -(4 + wide * 2.4) * Math.pow(E, 0.75) + y * 0.06;
      if (sq > 0.7) { if (e > 0 && Math.abs(z - (E * 4.2 - 2.2)) < 1.05) return INK; if (e > -0.3 && z < 6 && z > -5) return SOCK; continue; }
      const cut = mix(top, bot, clamp(lid));
      if (e > 0 && z < top + 0.3 && z > bot) {
        if (z > cut - 0.7) {
          if (z < cut + 1.1) return INK; // край века с ресницами
          if (F.painted > 0 && lid > 0.85) { const ey = y + (i ? 1.2 : -1.4), ez = z - 0.5, r = hyp(ey, ez); return r < 1.9 ? INK : r < 3.6 ? hex('#3a9cc8') : Math.abs(y) < 7 && z < top - 0.8 && z > bot + 1.2 ? hex('#fffbe8') : INK; }
          return z > top - 0.9 ? SOCK : SKIN;
        }
        const gx = F.gx * 4 * S, gz = F.gy * 2.4 - 0.5, r = hyp(y - gx, z - gz);
        if (hyp(y - gx + S * -1.7, z - gz - 1.5) < 1.05) return hex('#fffbe8');
        if (r < 2) return INK; if (r < 4) return z - gz < -1.2 ? IRIS2 : IRIS; if (r < 4.7) return INK;
        return z > cut - 2 ? WHITE2 : WHITE;
      }
      if (e > 0 && z <= bot && z > bot - 0.9) return RED; // нижнее веко
      if (y < 9.4 && y > -9 && z >= top && z < top + 3.2 * Math.sqrt(E + 0.12)) return SOCK; // тяжёлое надбровье вместо бровей
      if (e > 0.1 && z < bot - 2 && z > bot - 2.9) return SOCK;
    }
    // маленький рот с загнутым уголком
    const w = mix(7.6 + F.smile * 3 + F.open * 2.4, 4.2, F.round), y = s / w, z = u + 21.6 - y * y * (F.smile * 3 + (s < 0 ? F.smirk * 2.6 : F.smirk * 0.5)), o = F.open;
    if (Math.abs(y) < 1) {
      const c = Math.sqrt(1 - y * y), up = o * 1.8 * c, dn = -o * 8.4 * c;
      if (o > 0.08 && z < up && z > dn) return z > up - 2.2 && o > 0.35 && F.round < 0.5 ? WHITE : hyp(s, (z - dn * 0.95) * 1.2) < 4.6 * o + 0.6 ? TONGUE : MOUTH;
      if (F.tongue > 0.05 && Math.abs(s + 1.5) < 3.2 && z < 0.4 && z > -7 * F.tongue) return Math.abs(s + 1.5) < 0.5 ? LIP[1] : TONGUE;
      if (z <= dn && z > dn - 3.3 * c) return o <= 0.08 && z > dn - 1 ? INK : LIP;
      if (z >= up && z < up + (2.2 - 0.9 * Math.exp(-s * s * 0.7)) * c) return LIP;
    }
    if (o < 0.1 && F.round < 0.4 && Math.abs(Math.abs(y) - 1.08) < 0.13 && Math.abs(z) < 1.5) return SOCK;
    if (o < 0.1 && Math.abs(s) < 3.6 && z < -4.4 && z > -5.6) return SOCK;
    if (Math.abs(u - 20.5 + s * s * 0.014) < 0.55) return SOCK; // край вуали через лоб
    return null;
  };
}
const dotM = (a: V3, p: V3, c: V3) => (p[0] - c[0]) * a[0] + (p[1] - c[1]) * a[1] + (p[2] - c[2]) * a[2];
export function head(P: Pose): Prim[] {
  const F = P.face, c = headC(P), M = headM(P), o: Prim[] = [], pf = F.puff, D = faceDec(F);
  const fd: Dec = (_q, n, p) => D([dotM(M.f, p, c), dotM(M.s, p, c), dotM(M.u, p, c)], n, p);
  o.push(ell(at(c, M, [0, 0, 3]), M, [23.5, 25.5, 32], SKIN, 0, fd));
  o.push(ell(at(c, M, [5.5, 0, -17 - F.open * 4]), M, [15.5, 17.5, 17], SKIN, 8, fd), ell(at(c, M, [12, 0, -28 - F.open * 6]), M, [7, 7.5, 6], SKIN, 7, fd));
  for (const s of [1, -1]) o.push(ell(at(c, M, [10 + pf * 1.6, s * (12.5 + pf * 2.8), -12.5 - pf * 3.4 + F.smile * 1.6 + F.squeeze * 1.5]), M, [9.5 + pf * 3.4, 8.6 + pf * 3.6, 9 + pf * 4.4], SKIN, 7 + pf * 3, fd));
  o.push(cone(at(c, M, [22, 0, 5]), at(c, M, [27.6, 0, -12.4]), 1.9, 3.3, SKIN, 4, fd));
  for (const s of [1, -1]) o.push(ell(at(c, M, [24.6, s * 3, -13.2]), M, [3, 2.5, 2.2], SKIN, 2, (q) => (q[2] < -1 && q[0] > -1 ? SOCK : null)));
  part('голова', o);
  // волосы: гладкий тёмный купол с ровным пробором, по бокам две тяжёлые волны до плеч
  const h: Prim[] = [], G = [HAIR[0], HAIR[0], HAIR[1], HAIR[2]], comb: Dec = (q) => { if (Math.abs(q[1]) < 0.7 && q[2] > 8 && q[0] > 2) return CURL; const e = q[0] - 7 + q[2] * 0.36; return Math.abs(e) < 0.9 ? VEIL : null; };
  h.push(ell(at(c, M, [-5.5, 0, 5]), M, [28, 31.4, 37], HAIR, 0, comb));
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, w: V3[] = [[15, 2, 31], [15.6, 10.5, 29], [14.4, 19, 21], [11.2, 24.6, 7], [8.6, 26, -9], [8.5, 25, -25]], r = [3.4, 4, 4.8, 5.4, 6.2, 7.4];
    const pts = w.map(([f, a, u]): V3 => at(c, M, [f, a * s, u]));
    const L = [...pts, ...P.hem[i]], rr = [...r, 8, 7.8, 6.6, 3.6];
    for (let j = 1; j < L.length; j++) h.push(cone(L[j - 1], L[j], rr[j - 1], rr[j], HAIR, 6, (_q, n, p) => { const u = dotM(M.u, p, c); if (u > -4) return null; const d = dotM(M.s, p, c) * s, k = d * 0.9 + Math.sin(u * 0.42 + i * 1.7) * 2.2; void n; return Math.sin(k * 1.1) > 0.3 ? CURL : null; })); // ниже ушей мелкие рыжие кудри
  }
  part('волосы', h);
  if (F.must > 0.02) o.push(...moustache(at(c, M, [28, 0, -15.5]), basis(P.hy, P.hp, P.hr + F.mustA), F.must));
  return [...o, ...h];
}
export function moustache(c: V3, M: M3, k = 1): Prim[] {
  const o: Prim[] = [ell(c, M, [2.4, 3 * k, 2.6 * k], MU)];
  for (const s of [1, -1]) { let a = c, r = 3.8 * k; for (let i = 1; i <= 6; i++) { const b = at(c, M, [-i * 0.6, s * i * 3.5 * k, [0, -1.2, -2.2, -2, -0.2, 3, 6.6][i] * k]), r2 = Math.max(0.9, (4.2 - i * 0.55) * k); o.push(cone(a, b, r, r2, MU, 1.2)); a = b; r = r2; } }
  return part('усы', o);
}
/** Кисть с пальцами. S — в какую сторону большой палец. */
export function handPrims(H: Hand, S: number, g: string, z = 1, mat = SKIN): Prim[] {
  const f = norm(H.to), u = norm(add(H.back, f, -(H.back[0] * f[0] + H.back[1] * f[1] + H.back[2] * f[2]))), s: V3 = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], M: M3 = { f, s, u }, o: Prim[] = [];
  o.push(ell(at(H.p, M, [7 * z, 0, 0]), M, [9.4 * z, 7.8 * z, 5 * z], mat, 0));
  for (let i = 0; i < 4; i++) { const y = S * (5.9 - i * 3.95) * z, L = [8.6, 9.6, 9.1, 7.4][i] * z, c = H.curl[i], a = at(H.p, M, [(13 - Math.abs(i - 1.3) * 0.9) * z, y, 0.6 * z]), t1 = -c * 1.15, a2 = at(a, M, [Math.cos(t1) * L * 0.62, y * 0.12, Math.sin(t1) * L * 0.62]), t2 = t1 - c * 1.5, b = at(a2, M, [Math.cos(t2) * L * 0.62, y * 0.03, Math.sin(t2) * L * 0.62]); o.push(cone(a, a2, 2.8 * z, 2.5 * z, mat, 0.5), cone(a2, b, 2.5 * z, 2 * z, mat, 0.2)); }
  const t = H.thumb, a = at(H.p, M, [4 * z, S * 5.8 * z, -z]), a2 = at(a, M, [mix(6.4, 4, t) * z, S * mix(2.6, 6, t) * z, -1.6 * z]); o.push(cone(a, a2, 3.3 * z, 2.8 * z, mat, 1.5), cone(a2, at(a2, M, [6 * z, S * mix(-1.6, 2, t) * z, -0.8 * z]), 2.8 * z, 2.1 * z, mat, 0.5));
  return part(g, o);
}
export const wrist = (H: Hand): V3 => add(H.p, norm(H.to), -2.5);
export function arm(s: V3, e: V3, H: Hand, L: string, S: number, hand = true): Prim[] {
  const w = wrist(H), d = norm(sub(w, e)), o: Prim[] = [];
  const fold: Dec = (_q, _n, p) => { const k = (p[0] - e[0]) * d[0] + (p[1] - e[1]) * d[1] + (p[2] - e[2]) * d[2]; return Math.sin(k * 0.72 + Math.sin(p[2] * 0.26 + p[0] * 0.2) * 1.5) > 0.72 ? [SLEEVE[0], SLEEVE[0], SLEEVE[1], SLEEVE[2]] : null; };
  o.push(...part('плечо' + L, [cone(s, e, 12.5, 12, DRESS, 0), ell(mixV(s, e, 0.16), basis(0), [14, 14, 13], DRESS, 4)]));
  o.push(...part('рука' + L, [cone(mixV(e, w, 0.02), mixV(e, w, 0.84), 11.6, 7.8, SLEEVE, 0, fold), cone(mixV(e, w, 0.83), mixV(e, w, 0.88), 8.4, 8.2, GOLD, 0.5), cone(mixV(e, w, 0.88), w, 5, 4.7, SKIN, 0)]));
  if (hand) o.push(...handPrims(H, S, 'кисть' + L)); return o;
}
export function body(P: Pose, noHand = -1): Prim[] {
  const B = bodyM(P), O = P.o, br = P.breath, o: Prim[] = [];
  const DD = [DRESS[0], DRESS[0], DRESS[1], DRESS[2]];
  const dress: Dec = (q) => { const k = q[2] - (3 + (q[1] * q[1]) / 26 + (q[0] < 0 ? 60 : 0)); if (k > 0) return SKIN; if (k > -4.6) return k < -1.6 && k > -3 && Math.sin(q[1] * 1.5) > 0 ? DRESS : GOLD; if (k > -20 && Math.sin(q[1] * 1.1) > 0.7) return DD; return null; };
  o.push(ell(at(O, B, [1, 0, 60 + br * 0.6]), B, [22 + br * 0.5, 34, 27], DRESS, 0, dress), cone(at(O, B, [0, 0, 52]), at(O, B, [0, 0, 4]), 25, 34, DRESS, 10, (_q, _n, p) => (Math.sin((p[0] - O[0]) * 0.36 + p[2] * 0.03) > 0.9 ? DD : null)));
  for (const i of [0, 1]) o.push(ell(at(shoulder(P, i), B, [0, i ? 5 : -5, -3]), B, [14, 17, 14], DRESS, 11));
  o.push(cone(at(O, B, [1, 0, 72 + br]), at(headC(P), headM(P), [-4, 0, -18]), 11, 10, SKIN, 6));
  // шаль через её левое плечо
  const A = at(O, B, [-8, -26, 84 + br]), C = at(O, B, [21, -15, 67 + br]), D = at(O, B, [27, 5, 48]), E = at(O, B, [15.5, 19, 34]);
  for (let i = 0; i < 4; i++) { const d: V3 = [i * 2.6, 0, -i * 3.6]; o.push(cone(add(A, d), add(C, d), 3.4, 3.1, SHAWL, 0.7), cone(add(C, d), add(D, d), 3.1, 2.8, SHAWL, 0.7), cone(add(D, d), add(E, [i * 0.9, 0, -i * 2.6]), 2.8, 1.8, SHAWL, 0.7)); }
  part('тело', o);
  for (const i of [0, 1]) o.push(...arm(shoulder(P, i), P.el[i], P.hands[i], i ? 'Л' : 'П', i ? 1 : -1, i !== noHand));
  return o;
}
export function chair(): Prim[] {
  return part('кресло', [cone([-110, 33, 8], [110, 33, 8], 7.5, 7.5, WOOD, 0, (_q, _n, p) => (Math.sin(p[0] * 0.2 + Math.sin(p[2] * 0.8) * 0.8) > 0.93 ? [WOOD[0], WOOD[0], WOOD[1], WOOD[2]] : null))]);
}
void shape; void BLUSH; export type { RGB };
