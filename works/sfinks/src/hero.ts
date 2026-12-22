// Сфинкс: львиное тело, лицо фараона, повадки кота. Камень и краска — одно и то же тело: краска проступает чешуйками.
import { add, at, basis, clamp, cone, dir, ell, hyp, inv, joint, mix, mixV, norm, dot, cross, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { BLACK, cells, CHIP, CREAM, FACE, FUR, FURD, GOLD, GREEN, h2, INK, LAPIS, MARB, n1, PINK, RED, SAND, SANDD, TEAL } from './paint';
const HOLE = ['#5a2c44', '#94604c', '#b4805c'].map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)) as RGB);
export type Nose = 'нет' | 'чужой' | 'клоун' | 'морковь';
export interface Pose {
  yaw: number; c: number; h: V3; hy: number; hp: number; hr: number; // c — насколько ожил цвет; h — сдвиг головы, дальше поворот, кивок, наклон
  lid: [number, number]; gaze: [number, number]; brow: [number, number]; smile: number; open: number; nose: Nose;
  paw: [V3 | null, V3 | null]; claw: [number, number]; tail: V3[]; snake: number; lean: number;
}
export const TOP = 46; // высота постамента
export const still = (): Pose => ({ yaw: 0.52, c: 0, h: [0, 0, 0], hy: 0.62, hp: 0, hr: 0, lid: [0.3, 0.3], gaze: [0, 0], brow: [0, 0], smile: 0.15, open: 0, nose: 'нет', paw: [null, null], claw: [0, 0], tail: [[-84, 4, 14], [-98, 26, 9], [-78, 46, 8], [-48, 52, 8], [-24, 50, 9]], snake: 0, lean: 0 });
/** Песчаник слоями: ветер выел мягкие пласты. */
const layer = (p: V3): boolean => { const w = p[2] + Math.sin(p[0] * 0.05 + p[1] * 0.04) * 2.6, k = ((w % 15) + 15) % 15; return k < 0.6 + n1(p[0] * 0.09 + p[1] * 0.05, Math.floor(w / 15)) * 2.6; };
const pit = (p: V3) => h2(Math.floor(p[0] / 2.4), Math.floor((p[2] + p[1] * 0.6) / 2.4), 3) > 0.97;
export interface Built { prims: Prim[]; head: V3; hm: M3; paws: V3[]; noseAt: V3 }
export function sphinx(P: Pose): Built {
  const B = basis(P.yaw), O: V3 = [0, 0, TOP], w = (f: number, s: number, u: number): V3 => at(O, B, [f, s, u]), out: Prim[] = [];
  /** Краска или камень в этой точке. */
  const skin = (live: (q: V3, n: V3, p: V3) => Ramp | RGB, crack = 0): Dec => (q, n, p) => { const l = inv(B, sub(p, O)); if (P.c > 0) { const [, id] = cells(l[0] + l[1] * 0.5, l[2] + l[1] * 0.35, 11, 4); if (id * 0.85 + 0.08 < P.c) return live(q, n, p); } if (crack && Math.abs(l[0] + 20 + Math.sin(l[2] * 0.22) * 4 + (l[2] * 0.25)) < 0.8) return SAND[0]; return pit(p) ? SAND[1] : layer(p) ? SANDD : SAND; };
  const fur = skin((_q, n, p) => { const l = inv(B, sub(p, O)); return n[2] < -0.45 ? CREAM : Math.sin(l[0] * 0.17 + Math.sin(l[2] * 0.12) * 0.8) > 0.8 && l[2] > 22 && l[0] < 8 ? FURD : FUR; }, 1), coat = skin(() => FUR), matt: Ramp = [FUR[0], FUR[1], FUR[2], FUR[3], FUR[3]], rope = skin(() => matt);
  // тело
  const cx = P.lean, chest = w(28 + cx, 0, 40);
  out.push(...part('тело', [cone(w(-56, 0, 32), chest, 28, 27, FUR, 8, fur), ell(w(-64, 0, 32), B, [28, 28, 30], FUR, 8, fur), ell(chest, basis(0, 0.2, 0, B), [25, 29, 35], FUR, 8, fur), cone(w(30 + cx, 0, 60), at(w(36 + cx, 0, 84), B, P.h), 19, 17, FUR, 8, fur)]));
  for (const e of [1, -1]) out.push(...part('бедро', [ell(w(-56, e * 24, 27), basis(0, 0.35, 0, B), [31, 17, 27], FUR, 4, fur), cone(w(-44, e * 36, 9), w(-16, e * 38, 9), 9.5, 9, FUR, 4, coat), ...[-1, 0, 1].map((k) => ell(w(-8, e * 38 + k * 6, 7), B, [7, 4.4, 6.6], FUR, 1.5, coat))]));
  // передние лапы: лежат вытянутые или тянутся куда надо
  const paws: V3[] = [];
  [1, -1].forEach((e, i) => {
    const sh = w(26 + cx, e * 21, 36), t = P.paw[i], end: V3 = t ?? w(84, e * 24, 11), el = t ? joint(sh, end, 44, 46, dir(B, [0.1, e * 0.75, -0.65])) : w(34 + cx * 0.5, e * 28, 13), fw = t ? norm(sub(end, el)) : B.f, m = t ? basis(Math.atan2(fw[1], fw[0]), Math.asin(clamp(fw[2], -1, 1))) : B; paws[i] = end;
    out.push(...part('плечо' + i, [cone(sh, el, 17, 13, FUR, 5, fur)]), ...part('лапа' + i, [cone(el, end, 12.5, 11, FUR, 3, coat), ell(at(end, m, [5, 0, 0]), m, [15, 14, 11], FUR, 3, coat), ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => { const c = at(end, m, [16, k * 6.6, -1]); return [ell(c, m, [7.4, 4.3, 7], FUR, 1.2, coat), ...(P.claw[i] > 0.05 ? [cone(at(c, m, [5, 0, 1]), at(c, m, [6 + 9 * P.claw[i], 0, -3 * P.claw[i]]), 1.7, 0.5, CREAM)] : [])]; })]));
  });
  const kt = P.tail.map((q) => w(...q)), tl: V3[] = []; for (let i = 0; i < kt.length - 1; i++) { const a = kt[Math.max(0, i - 1)], b = kt[i], c = kt[i + 1], d = kt[Math.min(kt.length - 1, i + 2)]; for (let j = 0; j < 4; j++) { const t = j / 4; tl.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as V3); } } tl.push(kt[kt.length - 1]);
  for (let i = 0; i < tl.length - 1; i++) out.push(...part('хвост', [cone(tl[i], tl[i + 1], 6.4 - i * 0.14, 6.3 - i * 0.14, matt, 0, rope)])); { const a = tl[tl.length - 1], b = tl[tl.length - 2], d = norm(sub(a, b)); out.push(...part('хвост', [cone(add(a, d, 3), add(a, d, 9), 8.4, 6, FURD, 3, skin(() => FURD)), cone(add(a, d, 9), add(a, d, 20), 6, 1.5, FURD, 3, skin(() => FURD))])); }
  // ——— голова ———
  const hc = at(w(42 + cx, 0, 106), B, P.h), hm = basis(P.hy, P.hp, P.hr, B), h = (f: number, s: number, u: number): V3 => at(hc, hm, [f, s, u]), hd = out.length;
  const CUT = norm([1, 0, -0.5] as V3), stripe = skin((_q, _n, p) => { const l = inv(hm, sub(p, hc)); if (l[0] * CUT[0] + (l[2] - 9) * CUT[2] > 3.6 - CUT[0] * 4 && l[2] > 6) return GOLD; const v = l[2] + Math.abs(l[1]) * 0.42 + (l[0] < -4 ? l[0] * 0.3 : 0); return ((v % 9) + 9) % 9 < 4.4 ? GOLD : LAPIS; });
  out.push(...part('платок', [
    { ...ell(h(-4, 0, 9), hm, [33, 35, 31], LAPIS, 0, stripe), cuts: [{ n: CUT, d: 9 }] },
    { noShadow: true, ...shape(h(-9, 0, -10), hm, 66, (f, s, u) => { const k = clamp((30 - u) / 58), W = mix(29, 50, k ** 0.85); return (Math.max(Math.abs(s) - W, Math.abs(f + k * 3 + (s * s) / 210) - 7, u - 24, -30 - u) - 3) * 0.72; }, LAPIS, stripe) }]));
  // лицо
  const sm = P.smile, op = P.open;
  const face = skin((q) => { const [f, s, u] = q; if (f > 6 && hyp((Math.abs(s) - 19) / 7, (u + 12) / 5) < 1) return RED[2]; return mouth(q) ?? FACE; });
  const mouth = (q: V3): Ramp | RGB | null => { const [f, s, u] = q; if (f < 4) return null; const a = Math.abs(s), W = 13.5 + sm * 4, z = u + 19 - (sm * s * s) / 26; if (a > W) return null; const k = Math.sqrt(1 - (a / W) ** 2), lo = -op * 11 * k; if (z < 0.9 && z > lo - 0.9) { if (op > 0.12 && z < -0.4 && z > lo + 0.4) { if (z > -3.2 * k - 0.4) return Math.abs(((s + 40) % 5) - 2.5) > 2.1 ? CREAM[1] : CREAM[2]; if (Math.abs(a - 8) < 2.4 - (-3.2 * k - z) * 0.42 && z > -8.5) return CREAM[2]; return z < lo + 4 * k ? RED[2] : INK; } return INK; } return Math.abs(z - (z > 0 ? 2.2 : lo - 2.4)) < 1.8 * k ? RED : null; };
  const rough: Dec = (q, n, p) => { const [f, s, u] = q, d = hyp(s / 8, (u + 4.5) / 9.5) + (h2(Math.floor(s / 2.5), Math.floor(u / 2.5), 7) - 0.5) * 0.3; if (f > 10 && u > -15 && u < 6) { const W = 3.4 + (6 - u) * 0.36 + (h2(Math.floor(u / 2.2), s > 0 ? 1 : 2, 7) - 0.5) * 2.4, z = Math.min(W - Math.abs(s), u + 14 - Math.abs(s) * 0.25, 6 - u); if (z > 0) { if (z < 1.5) return u < -11 || s < -2 ? CHIP[2] : SAND[0]; if (u > 0 || s > 2.6 + (h2(3, Math.floor(u / 2), 1) - 0.5) * 2) return HOLE[0]; if (Math.abs(s - 1.4 - u * 0.12) < 0.75 && u < 1 && u > -11) return HOLE[0]; if (Math.abs(s + 3.2 - u * 0.2) < 0.75 && u < -3) return HOLE[0]; return h2(Math.floor(s / 2.2), Math.floor(u / 1.8), 2) > 0.7 ? HOLE[2] : HOLE[1]; } } void d; if (P.c < 0.5) { const m = mouth(q); if (m) return m === INK ? SAND[0] : Array.isArray(m[0]) ? SANDD : SAND[0]; } return face(q, n, p); };
  out.push(...part('голова', [ell(hc, hm, [29, 28, 33], FACE, 0, rough), ell(h(5, 0, -17), hm, [22, 23, 17], FACE, 7, (q, n, p) => rough([q[0] + 5, q[1], q[2] - 17], n, p)), ...[1, -1].map((e) => ell(h(5, e * 30, -2), basis(e * 0.7, 0, 0, hm), [4.5, 6.5, 10.5], FACE, 1.5, skin((q) => (hyp(q[1], q[2]) < 3.6 && q[0] > 0 ? FACE[0] : FACE))))]));
  // глаза: миндаль с чёрной стрелкой, зрачок щёлкой, как у кота
  [1, -1].forEach((e, i) => {
    const c = h(23.4, e * 12.6, 5), em = basis(e * 0.38, 0.05, e * -0.12, hm), live = P.c > 0.5, lid = P.lid[i];
    out.push(...part('глаз', [ell(c, em, [6, 10.6, 9.4], CREAM, 0, (q) => { const y = q[1], z = q[2], al = Math.abs(z + (y * e < 0 ? 1.2 : -0.6) * Math.abs(y) / 10.6) / (9.6 * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.abs(y) / 11, 1.7)))), rim = al > 0.84, top = 9.6 - lid * 17 - Math.abs(y) * 0.2; if (al > 1.02) return live ? (al < 1.12 ? INK : FACE) : SAND; if (z > top) return z < top + 1.8 || (live && rim) ? (live ? INK : SAND[0]) : live ? LAPIS : SAND; if (rim) return live ? INK : SAND[0]; const g = hyp(y - P.gaze[0] * 4.4, z - P.gaze[1] * 3.4), gy = y - P.gaze[0] * 4.4, gz = z - P.gaze[1] * 3.4; if (!live) return g < 2.6 ? SAND[0] : g < 6 ? SANDD : SAND; if (g < 6.8) { if (hyp(gy + 2.2, gz - 2.8) < 1.6) return CREAM[4]; return Math.abs(gy) < 2.1 * Math.sqrt(Math.max(0, 1 - (gz / 6) ** 2)) ? INK : g > 5.7 ? GREEN[0] : gz < -1.5 ? GREEN[3] : GREEN[2]; } return CREAM[2]; }), cone(at(c, em, [-1.5, e * 8.6, -1]), at(c, em, [-6.5, e * 15, 1.5]), 2.3, 0.8, BLACK, 0, skin(() => BLACK))]));
    const b = P.brow[i], z = 17.5 + b * 4.5; out.push(...part('бровь', [cone(h(25.5 - Math.abs(b), e * 5, z - 1.6 - (b < 0 ? 2.4 : 0)), h(21, e * 14, z + 1.8), 2.4, 2.6, BLACK, 0, skin(() => BLACK)), cone(h(21, e * 14, z + 1.8), h(13.5, e * 22.5, z - 2.5), 2.6, 1.2, BLACK, 0, skin(() => BLACK))]));
  });
  const noseAt = h(28.5, 0, -5);
  if (P.nose === 'чужой') out.push(...part('нос', [ell(h(31, 0, -6), hm, [8, 7.4, 7], PINK), ell(h(27, 0, -0.5), hm, [4.5, 4, 7], PINK, 3)]));
  if (P.nose === 'клоун') out.push(...part('нос', [ell(h(32, 0, -5), hm, [9.5, 9.5, 9.5], RED)]));
  if (P.nose === 'морковь') out.push(...part('нос', [cone(h(27, 0, -5), h(58, 0, -8), 6.6, 1.4, [...FURD], 0, (_q, _n, p) => { const l = inv(hm, sub(p, hc)); return Math.abs(((l[0] % 6) + 6) % 6 - 3) < 0.5 && l[1] > -2 ? FURD[0] : null; })]));
  // кобра на лбу, живёт своей жизнью
  { let a = h(26, 0, 27); const sway = P.snake; for (let i = 1; i <= 5; i++) { const b = h(26 + Math.sin(i * 0.75) * 7, Math.sin(sway * 2 + i * 0.6) * 2.4 * Math.min(1, Math.abs(sway) * 2), 27 + i * 3.6); out.push(...part('кобра', [cone(a, b, 3.4, 3.2, TEAL, 1, skin(() => (i % 2 ? TEAL : GOLD)))])); a = b; }
    out.push(...part('кобра', [ell(add(a, hm.u, -4), hm, [2.6, 7.4, 7.6], TEAL, 2, skin((q) => (hyp(q[1], q[2]) < 4 && q[0] > 0 ? GOLD : TEAL))), ell(at(a, hm, [2.4, 0, 3]), hm, [5.6, 4.4, 4], TEAL, 1, skin((q) => (q[0] > 1 && hyp(Math.abs(q[1]) - 2.6, q[2] - 1) < 1.2 ? INK : TEAL)))])); }
  const K = 1.2, sc = (v: V3): V3 => add(hc, sub(v, hc), K), un = (v: V3): V3 => add(hc, sub(v, hc), 1 / K);
  for (let i = hd; i < out.length; i++) { const o = out[i], q: Prim = { ...o, c: sc(o.c), br: o.br * K, k: o.k * K }; if (o.t === 1) { q.r = sc(o.r!); q.b = sc(o.b!); q.ra = o.ra! * K; q.rb = o.rb! * K; } else if (o.t === 0) q.r = [o.r![0] * K, o.r![1] * K, o.r![2] * K]; else { const g = o.fn!; q.fn = (x, y, z) => g(x / K, y / K, z / K) * K; } if (o.cuts) q.cuts = o.cuts.map((c) => ({ n: c.n, d: c.d * K })); if (o.dec) { const d = o.dec; q.dec = (a, n, p) => d([a[0] / K, a[1] / K, a[2] / K], n, un(p)); } out[i] = q; }
  for (const e of [1, -1]) { // концы платка лежат на груди плоскими лентами
    const a = sc(h(6, e * 22, -14)), b = add(w(54 + cx, e * 17, 36), P.h, 0.2), u = norm(sub(a, b)), L = Math.sqrt(dot(sub(a, b), sub(a, b))) / 2, s0 = norm(cross(u, B.f)), m: M3 = { f: norm(cross(s0, u)), s: s0, u }; out.push(...part('платок', [shape(mixV(a, b, 0.5), m, L + 14, (f, s, z) => (hyp(Math.max(Math.abs(f) - 2, 0), Math.max(Math.abs(s) - 9 - z * 0.06, 0), Math.max(Math.abs(z) - L, 0)) - 2.6) * 0.9, LAPIS, skin((q) => (q[2] < -L + 2 ? GOLD : (((q[2] % 9) + 9) % 9) < 4.4 ? GOLD : LAPIS)))]));
  }
  return { prims: out, head: hc, hm, paws, noseAt: sc(noseAt) };
}
/** Постамент: мрамор, спереди выбит нос в рамке. */
export function plinth(yaw: number): Prim[] {
  const B = basis(yaw), box = (a: number, b: number, c: number) => (f: number, s: number, u: number) => hyp(Math.max(Math.abs(f) - a, 0), Math.max(Math.abs(s) - b, 0), Math.max(Math.abs(u) - c, 0)) + Math.min(0, Math.max(Math.abs(f) - a, Math.abs(s) - b, Math.abs(u) - c)) - 1.5;
  const glyph: Dec = (q, n) => { const side = Math.abs(inv(B, n)[1]) > 0.6 ? q[0] : null; if (side === null) return null; const k = Math.floor((side + 100) / 25), x = side + 100 - k * 25 - 12.5, z = q[2]; if (Math.abs(z) > 10.5 && Math.abs(z) < 12) return GOLD; if (Math.abs(z) > 9) return null; const g = k % 4; const on = g === 0 ? (Math.abs(x + z * 0.3) < 1.2 && z > -5 && z < 8) || (hyp((x - 1) / 6, (z + 5) / 3.4) < 1 && hyp((x - 1) / 4, (z + 5) / 1.8) > 1) : g === 1 ? (hyp(x / 8, z / 4.5) < 1 && hyp(x / 6, z / 2.8) > 1) || hyp(x, z) < 1.9 : g === 2 ? Math.abs(z - Math.abs((((x + 40) % 7) - 3.5)) + 1) < 1.1 || Math.abs(z - Math.abs((((x + 40) % 7) - 3.5)) - 5) < 1.1 : hyp(x + 2, z + 2) < 4 || (Math.abs(x - 3 - z * 0.4) < 1.1 && Math.abs(z) < 7) || Math.abs(z + 6.5) < 1 ; return on && Math.abs(x) < 9 ? GOLD : null; };
  return part('постамент', [shape(at([0, 0, 0], B, [8, 0, 24]), B, 130, box(100, 47, 14), MARB, glyph), shape(at([0, 0, 0], B, [8, 0, 41]), B, 132, box(107, 53, 3), MARB), shape(at([0, 0, 0], B, [8, 0, 6]), B, 132, box(107, 53, 4), MARB)]);
}
void RED;
