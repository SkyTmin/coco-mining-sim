// Она: лицо, волосы под вуалью, платье, руки. Всё управляется числами, поэтому поза и выражение любые.
import { add, at, basis, clamp, cone, cross, dot, ell, hex, hyp, mix, mixV, norm, part, sd, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
export const R = (...c: string[]): Ramp => c.map(hex);
export const SKIN = R('#54282e', '#a0603a', '#dfa652', '#fbdb8e'), SOCK = R('#4a1f2c', '#874638', '#bf7c46', '#dba660'), BLUSH = R('#6a2832', '#b8583c', '#ec9a56', '#ffc484'), HAIR = R('#0a0512', '#160a1a', '#2a1020', '#4a1c24'), CURL = R('#14081a', '#34121c', '#6a2a1e', '#a4501e'), VEIL = R('#1c1220', '#34222c', '#55382f', '#8a6038'), DRESS = R('#080818', '#121a2c', '#1f3238', '#3a5648'), SLEEVE = R('#30141e', '#7a3c18', '#c67e20', '#f6c24e'), GOLD = R('#5a2c12', '#a86a1a', '#e8b03a', '#fff0a0'), SHAWL = R('#1a1020', '#37283a', '#5c4a48', '#94805a'), WOOD = R('#120a18', '#2c1420', '#54261f', '#8c4a26');
const CUFF = R('#1a0c1c', '#3c1a22', '#6c3420', '#b06a28');
export const GAP = R('#54282e', '#7c4030', '#a86a3a', '#c98a48');
export const INK = hex('#080410'), INK2 = hex('#0a0614'), WHITE = hex('#f6e6b8'), WHITE2 = hex('#c99a62'), LIP = R('#5a1c2c', '#8e3434', '#c45a44', '#e88a5c'), IRIS = hex('#7a3a14'), IRIS2 = hex('#d88a24'), MOUTH = hex('#2c0818'), TONGUE = hex('#d04a50');

export interface Brow { k: number; dx: number; dz: number; a: number; arch: number }
export interface Face { lid: [number, number]; gx: number; gy: number; smile: number; smirk: number; open: number; round: number; puff: number; squeeze: number; painted: [number, number]; brow: [Brow, Brow]; tongue: number; none: number }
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

const RED = hex('#7c3a34'), PRINT = R('#8a4a3c', '#d09250', '#f2c878', '#fff0b8'), PINK = R('#6a1430', '#b83248', '#ec5c62', '#ff9c94'), BLU = hex('#2f8ed0');
/** Глаз, намалёванный кистью на закрытом веке: k — сколько уже нарисовано. Криво, у каждого века по-своему, сквозь краску видна кожа. */
function doodle(y: number, z: number, k: number, i: number): RGB | null {
  const cx = i ? -0.6 : 0.8, a = Math.atan2(z, y - cx), R1 = (i ? 6.2 : 7) + Math.sin(a * 3 + i * 2) * 0.55, r = hyp(y - cx, (z) * (i ? 1.42 : 1.6)), go = (a + Math.PI) / 6.283;
  if (Math.abs(r - R1) < 1.05) return go < k / 0.4 ? INK : null;
  if (r < R1) { if (k < 0.45) return null; const px = i ? 1.6 : -1.7, q = hyp(y - cx - px * (i ? 1 : 1), z * 1.05 + (i ? 0.3 : -0.2)); if (k > 0.86 && q < 1.35) return INK; if (k > 0.64 && q < 2.9) return BLU; return (y - cx + R1) / (2 * R1) < (k - 0.45) / 0.15 ? hex('#fffbe8') : null; }
  return null;
}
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
          if (F.painted[i] > 0 && lid > 0.8) { const c = doodle(y, z - 0.6, F.painted[i], i); if (c) return c; }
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
    // рот сняли: осталось светлое место, как от картины на обоях
    if (F.none > 0.5) { const y = s / 10.4, z = u + 21.4 - y * y * 3.4; if (Math.abs(y) < 1 && Math.abs(z) < 3.4 * Math.sqrt(1 - y * y)) return PRINT; return Math.abs(u - 20.5 + s * s * 0.014) < 0.55 ? SOCK : null; }
    // маленький рот с загнутым уголком
    const w = mix(7.6 + Math.abs(F.smile) * 1.6 + Math.max(0, F.smile) * 1.4 + F.open * 2.4, 4.2, F.round), y = s / w, z = u + 21.6 - y * y * (F.smile * 3 + (s < 0 ? F.smirk * 2.6 : F.smirk * 0.5)), o = F.open;
    if (Math.abs(y) < 1) {
      const c = Math.sqrt(1 - y * y), up = o * 1.8 * c, dn = -o * 8.4 * c;
      if (o > 0.08 && z < up && z > dn) return z > up - 2.2 && o > 0.35 && F.round < 0.5 ? WHITE : hyp(s, (z - dn * 0.95) * 1.2) < 4.6 * o + 0.6 ? TONGUE : MOUTH;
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
  for (const s of [1, -1]) o.push(ell(at(c, M, [10 + pf * 1.6, s * (12.5 + pf * 2.8), -12.5 - pf * 3.4 + Math.max(-0.3, F.smile) * 1.6 + F.squeeze * 1.5]), M, [9.5 + pf * 3.4, 8.6 + pf * 3.6, 9 + pf * 4.4], SKIN, 7 + pf * 3, fd));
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
  if (F.tongue > 0.04) { const t = F.tongue, a = at(c, M, [19, 0, -23.6 - F.open * 2]), b = at(c, M, [23.4 + t, 0, -24.6 - F.open * 2 - t * 7]); o.push(...part('голова', [cone(a, b, 3.6, 4.1, PINK, 0, (_q, n, p) => (Math.abs(dotM(M.s, p, c)) < 0.55 && dotM(M.u, p, c) > -30 - t * 3 ? [PINK[0], PINK[0], PINK[1], PINK[1]] : null))])); }
  return [...o, ...h];
}
/** Оси кисти: f — вдоль ладони, s — к большому пальцу правой стороны, u — тыльная сторона. */
export function handM(H: Hand): M3 { const f = norm(H.to), u = norm(add(H.back, f, -dot(H.back, f))); return { f, s: cross(u, f), u }; }
/** Палец i (0 — указательный) при сгибе c: основание, два сустава, кончик. */
export function finger(H: Hand, M: M3, S: number, i: number, c: number, z = 1): V3[] {
  const y = S * (5.1 - i * 3.4) * z, L = [13.6, 15, 14.2, 11.4][i] * z, o: V3[] = [at(H.p, M, [(14.2 - Math.abs(i - 1.2) * 0.9) * z, y, 0.5 * z])]; let t = 0;
  for (const [k, w] of [[0.46, 0.95], [0.31, 1.25], [0.23, 0.8]]) { t -= c * w; o.push(at(o[o.length - 1], M, [Math.cos(t) * L * k, y * 0.05 * (1 - Math.min(1, c)), Math.sin(t) * L * k])); } return o;
}
const FR = [2.55, 2.3, 2.05, 1.7];
/** Сжать пальцы, пока каждый не ляжет на вещь: насколько согнут каждый. */
export function wrap(H: Hand, S: number, obs: Prim[], max = 1.45): Hand['curl'] {
  const M = handM(H); return [0, 1, 2, 3].map((i) => { for (let c = 0.05; c < max; c += 0.06) { const p = finger(H, M, S, i, c); for (let j = 1; j < 4; j++) for (const k of [0.5, 1]) { const v = mixV(p[j - 1], p[j], k); for (const o of obs) if (sd(o, v[0], v[1], v[2]) < FR[j] - 0.35) return c; } } return max; }) as Hand['curl'];
}
/** Кисть с пальцами. S — в какую сторону большой палец. */
export function handPrims(H: Hand, S: number, g: string, z = 1, mat = SKIN): Prim[] {
  const M = handM(H), o: Prim[] = [], gap: Dec = (_q, n) => (n[0] * M.s[0] + n[1] * M.s[1] + n[2] * M.s[2] < -0.62 ? GAP : null);
  o.push(cone(at(H.p, M, [0, 0, 0]), at(H.p, M, [8 * z, 0, 0]), 4.7 * z, 5 * z, mat, 2), ell(at(H.p, M, [8.6 * z, 0, 0]), M, [8 * z, 7.3 * z, 4.1 * z], mat, 2.5));
  for (let i = 0; i < 4; i++) { const p = finger(H, M, S, i, H.curl[i], z); for (let j = 1; j < 4; j++) o.push(cone(p[j - 1], p[j], FR[j - 1] * z, FR[j] * z, mat, 0.25, gap)); }
  const t = H.thumb, a = at(H.p, M, [3 * z, S * 4 * z, -1.2 * z]), a2 = at(a, M, [mix(7.4, 5, t) * z, S * mix(3, 6.4, t) * z, -2 * z]), a3 = at(a2, M, [mix(6.2, 5.4, t) * z, S * mix(-0.6, 2.6, t) * z, -1.4 * z]);
  o.push(cone(a, a2, 3.6 * z, 2.7 * z, mat, 1.5), cone(a2, a3, 2.7 * z, 2.1 * z, mat, 0.4, gap));
  return part(g, o);
}
const turn = (v: V3, n: V3, a: number): V3 => add(add([v[0] * Math.cos(a), v[1] * Math.cos(a), v[2] * Math.cos(a)], cross(n, v), Math.sin(a)), n, dot(n, v) * (1 - Math.cos(a)));
export const BEND = 0.82, TWIST = 1.66;
/** Насколько согнуто запястье и вывернута кисть при таком локте: по-человечески это не больше BEND и TWIST. */
export function strain(e: V3, sh: V3, p: V3, to: V3, back: V3, S: number): { bend: number; twist: number; ref: V3; f: V3; d: V3 } {
  const d = norm(sub(p, e)), f = norm(to), bend = Math.acos(clamp(dot(d, f), -1, 1)), q = sub(sh, e), ref = norm(add(q, f, -dot(q, f))), u = norm(add(back, f, -dot(back, f))), s = cross(u, f), T: V3 = [s[0] * S, s[1] * S, s[2] * S];
  return { bend, twist: Math.atan2(dot(cross(ref, T), f), dot(ref, T)), ref, f, d };
}
/** Довернуть кисть до возможной. */
export function human(e: V3, sh: V3, p: V3, to: V3, back: V3, S: number, was: number): { to: V3; back: V3; twist: number } {
  let q = strain(e, sh, p, to, back, S), f = q.f;
  if (q.bend > BEND) { const n = norm(add(f, q.d, -dot(f, q.d))); f = norm(add([q.d[0] * Math.cos(BEND), q.d[1] * Math.cos(BEND), q.d[2] * Math.cos(BEND)], n, Math.sin(BEND))); q = strain(e, sh, p, f, back, S); }
  let a = q.twist; if (Math.abs(a) > 2.5) a = Math.abs(a) * Math.sign(was || a); a = clamp(a, -TWIST, TWIST); a = was + clamp(a - was, -0.34, 0.34);
  const T = turn(q.ref, f, a), s: V3 = [T[0] * S, T[1] * S, T[2] * S]; return { to: f, back: cross(f, s), twist: a };
}
export const wrist = (H: Hand): V3 => add(H.p, norm(H.to), -2.5);
export function arm(s: V3, e: V3, H: Hand, L: string, S: number, hand = true): Prim[] {
  const w = wrist(H), d = norm(sub(w, e)), o: Prim[] = [];
  const fold: Dec = (_q, _n, p) => { const k = (p[0] - e[0]) * d[0] + (p[1] - e[1]) * d[1] + (p[2] - e[2]) * d[2]; return Math.sin(k * 0.72 + Math.sin(p[2] * 0.26 + p[0] * 0.2) * 1.5) > 0.72 ? [SLEEVE[0], SLEEVE[0], SLEEVE[1], SLEEVE[2]] : null; };
  o.push(...part('плечо' + L, [cone(s, e, 12.5, 12, DRESS, 0), ell(mixV(s, e, 0.16), basis(0), [14, 14, 13], DRESS, 4)]));
  o.push(...part('рука' + L, [cone(mixV(e, w, 0.02), mixV(e, w, 0.8), 11, 6.9, SLEEVE, 0, fold), cone(mixV(e, w, 0.8), mixV(e, w, 0.86), 7.3, 7.1, CUFF, 0.4), cone(mixV(e, w, 0.86), w, 4.6, 4.5, SKIN, 0)]));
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
