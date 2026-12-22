// Чёрный Квадратыч: куб с лицом на передней грани. Руки, ноги и брови — плоские бруски, они держатся рядом сами, без суставов.
import { add, at, basis, clamp, cross, hyp, inv, len, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type V3 } from '../engine/all';
import { BLACK, BLUE, CREAM, crack, INK, R, RED, under, YEL } from './paint';
export const A = 52; // половина ребра
export interface Eye { open: number; tilt: number; x: number; y: number; pup: number; low: number }
export interface Hand { p: V3; m: M3; curl: number[]; spread: number }
export interface Pose {
  c: V3; m: M3; size: V3; eyes: [Eye, Eye]; brow: [[number, number], [number, number]]; mouth: { w: number; open: number; bend: number; x: number; tooth: number };
  hands: [Hand, Hand] | null; feet: [V3, V3] | null; toe: [number, number]; glow: number; color: number; face: number;
}
export const eye = (o: Partial<Eye> = {}): Eye => ({ open: 1, tilt: 0, x: 0, y: 0, pup: 1, low: 0, ...o });
/** Брусок со скруглёнными рёбрами: c — середина, h — половины сторон вдоль f, s, u. */
export function box(c: V3, m: M3, h: V3, r: number, mat: Ramp, dec?: Dec): Prim {
  const a = h[0] - r, b = h[1] - r, d = h[2] - r;
  return shape(c, m, hyp(h[0], h[1], h[2]), (f, s, u) => { const x = Math.abs(f) - a, y = Math.abs(s) - b, z = Math.abs(u) - d; return hyp(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)) - r; }, mat, dec);
}
/** Оси бруска, вытянутого от a к b. */
export function along(a: V3, b: V3, side: V3): M3 { const u = norm(sub(b, a)), s0 = add(side, u, -(side[0] * u[0] + side[1] * u[1] + side[2] * u[2])), s = norm(s0); return { f: cross(s, u), s, u }; }
const LIP = R('#3a0a24', '#5c1030', '#7c1a34', '#9c2c3c'), LID = R('#1b1426', '#2c2240', '#43335c', '#644e84');

export function body(P: Pose): Prim[] {
  const { c, m, size: h, mouth: M } = P, out: Prim[] = [];
  const dec: Dec = (q) => {
    const a = q[0] / h[0], b = q[1] / h[1], d = q[2] / h[2], aa = Math.abs(a), ab = Math.abs(b), ad = Math.abs(d);
    const n = aa >= ab && aa >= ad ? (a > 0 ? 1 : 2) : ab >= ad ? (b > 0 ? 3 : 4) : d > 0 ? 5 : 6, x = (n < 3 ? b : a) * A, y = (n > 4 ? b : d) * A;
    if (n === 1 && P.face > 0.5) { // рот — прорезь, а за ней видно цвет
      const u = x - M.x, w = M.w / 2, t = u / w; if (Math.abs(t) < 1) { const mid = -26 + M.bend * (t * t - 0.4) * 9, o = (M.open * 15 + 1.1) * Math.sqrt(1 - t ** 4), up = mid + o * 0.55, dn = mid - o; if (y < up && y > dn) { if (M.open < 0.08) return RED; if (M.tooth && y > up - 4.4 && Math.abs(t) < 0.86) return Math.abs(((u + 40) % 8) - 4) > 3.5 ? LIP : CREAM; if (P.color > 0.5) return y < dn + o * 0.55 ? RED : BLACK; return under(x * 1.2, y * 1.2, 2); } if (y < up + 1.4 && y > dn - 1.4) return P.color > 0.5 ? BLACK : LID; }
      if (P.color < 0.5 && P.glow < 0.5 && hyp(u / (w + 6), (y + 26) / 13) < 1) return null; // вокруг рта лак цел, иначе он теряется в трещинах
    }
    const r = P.color > 0.5 ? under(x, y, n) : crack(x, y, n, P.glow);
    if (r && P.color < 0.5 && P.glow > 0.5) return r[P.glow > 0.8 && hyp(x, y) < 46 ? 3 : 2]; // свет изнутри, тени на нём нет
    return P.face > 0.5 ? r : (r ?? BLACK)[r ? 2 : 1]; // в позе он плоский: ни рёбер, ни бликов
  };
  out.push(...part('тело', [box(c, m, h, P.face > 0.5 ? 3.2 : 1.6, BLACK, dec)]));
  if (P.face > 0.5) for (const i of [0, 1]) {
    const e = P.eyes[i], sg = i ? -1 : 1, w = 15.5, H = 18.5, o = at(c, m, [h[0] + 1.2, sg * 21 * (h[1] / A), 9 * (h[2] / A)]), top = mix(-H - 2, H + 2, e.open), low = mix(-H - 2, H, e.low);
    const d: Dec = (q) => { const s = q[1], u = q[2], l = top + s * sg * -e.tilt; if (u > l || u < low) return u > l && u < l + 2.2 ? BLACK : LID; const px = s - e.x * 6.5, py = u - e.y * 8, r = hyp(px, py); if (r < 9.6 * e.pup) { if (hyp(px - 3.4, py - 3.6) < 3 || hyp(px + 3.4, py + 3.8) < 1.5) return CREAM; return r < 6 * e.pup ? PUP : IRIS; } return CREAM; };
    out.push(...part('глаз' + (i ? 'П' : 'Л'), [box(o, m, [4.5, w, H], 4.4, CREAM, d)]));
    const [bh, ba] = P.brow[i], bm = m, q: M3 = { f: bm.f, s: add([0, 0, 0], add(bm.s, bm.u, -ba * sg)), u: bm.u }, s = norm(q.s), bb: M3 = { f: m.f, s, u: cross(m.f, s) };
    out.push(...part('бровь' + (i ? 'П' : 'Л'), [box(at(c, m, [h[0] + 6, sg * 22 * (h[1] / A), (33 + bh) * (h[2] / A)]), bb, [3, 19, 4.6], 1.4, i ? YEL : RED)]));
  }
  return out;
}
const PUP = R('#0b0812', '#0b0812', '#120c1c', '#1c1428'), IRIS = R('#2a0c3a', '#3c1454', '#5a2278', '#7a38a0');

/** Кисть: ладонь-дощечка и бруски пальцев. m: f — куда смотрит ладонь, u — куда пальцы; i: 0 слева на экране. */
export function hand(h: Hand, i: number, mat: Ramp): Prim[] {
  const { p, m } = h, sg = i ? 1 : -1, out = [box(p, m, [4.4, 10.5, 10], 2.4, mat)];
  for (let k = 0; k < 4; k++) {
    const th = k === 3, c = h.curl[k], root: V3 = th ? [1, sg * 11, -3] : [0, sg * (k - 1) * -7.2, 10.5], fan = th ? sg * (0.95 - c * 0.3) : -sg * (k - 1) * h.spread;
    let o = at(p, m, root), a = 0; const L = th ? [9.5, 8] : [k === 1 ? 12.5 : 11, 9.5];
    for (let j = 0; j < 2; j++) { a += c * (j ? 1.35 : 1.2); const v: V3 = [Math.sin(a), Math.sin(fan) * Math.cos(a), Math.cos(fan) * Math.cos(a)], u = add(add([m.f[0] * v[0], m.f[1] * v[0], m.f[2] * v[0]], m.s, v[1]), m.u, v[2]), e = add(o, u, L[j]); out.push(box(mixV(o, e, 0.5), along(o, e, th ? m.f : m.s), [3.5, 3.5, L[j] / 2 + 1.6], 1.6, mat)); o = e; }
  }
  return out;
}
export function limbs(P: Pose): Prim[] {
  const out: Prim[] = [], { c, m, size: h } = P;
  if (P.hands) P.hands.forEach((q, i) => {
    const sg = i ? -1 : 1, sh = at(c, m, [4, sg * (h[1] + 7), 6]), wr = at(q.p, q.m, [0, 0, -15]), d = sub(wr, sh), l = len(d), L = 34, k = Math.sqrt(Math.max(0, L * L - (l / 2) ** 2)), pole = norm(add(add([0, 0, -0.9], m.s, sg * 0.8), m.f, -0.35)), dn = norm(d), pp = norm(add(pole, dn, -(pole[0] * dn[0] + pole[1] * dn[1] + pole[2] * dn[2]))), el = add(mixV(sh, wr, 0.5), pp, k), g = i ? 'П' : 'Л';
    const bar = (a: V3, b: V3, w: number, mat: Ramp, dec?: Dec) => { const n = len(sub(b, a)); return box(mixV(a, b, 0.5), along(a, b, m.f), [w, 3, Math.max(4, n / 2 - 2.6)], 1.2, mat, dec); };
    out.push(...part('плечо' + g, [bar(sh, el, 5.4, i ? RED : YEL)]), ...part('рука' + g, [bar(el, wr, 6.2, BLACK, (z) => (Math.floor((z[2] + 60) / 5.5) % 2 ? CREAM : null))]), ...part('кисть' + g, hand(q, i, RED)));
  });
  if (P.feet) P.feet.forEach((f, i) => {
    const sg = i ? -1 : 1, g = i ? 'П' : 'Л', hip = at(c, m, [0, sg * 22, -h[2] - 3]), an: V3 = add(f, [0, 0, 13]), fm = basis(Math.atan2(m.f[1], m.f[0]) + sg * 0.32, P.toe[i]);
    if (hip[2] > an[2] + 3) out.push(...part('нога' + g, [box(mixV(hip, an, 0.5), along(an, hip, m.s), [4, 7, Math.max(2, len(sub(hip, an)) / 2 - 1.5)], 1.2, BLUE)]));
    out.push(...part('ступня' + g, [box(at(f, fm, [7, 0, 6]), fm, [17, 10.5, 5.6], 2.6, BLACK, (z) => (z[2] < -3 ? YEL : null))]));
  });
  return out;
}
export { INK, inv, clamp };
