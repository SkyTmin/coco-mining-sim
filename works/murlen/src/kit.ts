// Реквизит фокусника: цилиндр с настоящим нутром, карты, голуби, шёлковые платки, палочка. Всё — тела, а не рисунки
// поверх кадра: их закрывает лапа, на них падает тень, в цилиндр можно заглянуть.
import { add, clamp, cross, dot, len, mix, mixV, norm, sub, type V3 } from '../engine/all';
import { hide, hoop, mul, sheet, smooth, spline, TAU, tuft, type Sec } from '../engine/body';
import { hash } from '../engine/old';
import { F3, Rig, type Mat } from '../engine/rig';
import { BACKS, face, G, lunar, M, MOONSTONE, silkCloth, WHITE, type Suit } from './skin';

export const chain = (P: V3[], R: [number, number, number][], side: V3): Sec[] => P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), s = norm(add(side, d, -dot(side, d))); return { c, s, f: cross(s, d), w: R[i][0], a: R[i][1], b: R[i][2] }; });
/** Звезда в плоскости f = const рамки, с гранями. */
export function star(r: Rig, S: F3, R: number, m: Mat, turn = 0, deep = 0.35): void { const g0 = r.skin; void g0; const P = (k: number): V3 => { const a = turn + (k / 10) * TAU, q = k % 2 ? R * 0.45 : R; return S.p(0, Math.sin(a) * q, Math.cos(a) * q); }, mid = S.p(R * deep, 0, 0), bk = S.p(-R * 0.18, 0, 0); for (let k = 0; k < 10; k++) { r.poly([mid, P(k), P(k + 1)], { ...m, bias: k % 2 ? 0.28 : -0.12 }, 0.25); r.poly([bk, P(k + 1), P(k)], m, 0.05); } }
export function crescent(r: Rig, S: F3, R: number, m: Mat, turn = 0.5, bias = 0.4): void { const n = 12, P = (k: number, i: number): V3 => { const a = turn + Math.PI * (0.2 + (1.6 * k) / n), q = Math.sin((Math.PI * k) / n) * 0.52, d = i ? R * (1 - q) + 0.02 : R; return S.p(0, Math.cos(a) * d, Math.sin(a) * d); }; for (let k = 0; k < n; k++) r.poly([P(k, 0), P(k + 1, 0), P(k + 1, 1), P(k, 1)], m, bias); }

// ——— цилиндр: начало рамки — середина полей, u — вдоль тульи ———
export const HAT = { R: 9.0, r0: 5.7, r1: 6.6, h: 15.5 };
/** Точка на краю полей: угол от бока (s) к переду (f). */
export const brimAt = (T: F3, a: number, k = 1): V3 => T.p(Math.sin(a) * HAT.R * k, Math.cos(a) * HAT.R * k, 0.9 * k * Math.cos(a) ** 2);
const FACE_STAR = face('star');
export function hat(r: Rig, T: F3, k = 1, tag = 'цилиндр'): void {
  if (r.dry) return; r.tag = tag; const n = 30, H = HAT.h * k, wall = (a: number, v: number, o = 0): V3 => { const q = (mix(HAT.r0, HAT.r1, v ** 1.7) - 0.35 * Math.sin(v * Math.PI) + o) * k; return T.p(Math.cos(a) * q, Math.sin(a) * q, 0.2 * k + v * H); }, out = (a: number): V3 => norm(T.v(Math.cos(a), Math.sin(a), 0)), g = ++r.skin; r.skin += 6;
  const sheen = (i: number): Mat => { const a = (i + 0.5) / n; return (a > 0.055 && a < 0.12) || (a > 0.79 && a < 0.82) ? M.silkHi : M.silk; };
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, N = [out(a), out(b), out(b), out(a)]; for (let q = 0; q < 5; q++) r.poly([wall(a, q / 5), wall(b, q / 5), wall(b, (q + 1) / 5), wall(a, (q + 1) / 5)], sheen(i), 0, N, q < 2 ? M.redDk : M.silkIn, undefined, g + (sheen(i) === M.silk ? 0 : 1));
    // лента с золотым кантом
    for (let q = 0; q < 2; q++) r.poly([wall(a, 0.05 + q * 0.1, 0.28), wall(b, 0.05 + q * 0.1, 0.28), wall(b, 0.15 + q * 0.1, 0.28), wall(a, 0.15 + q * 0.1, 0.28)], q ? M.red : M.redDk, 0.05, N, undefined, undefined, g + 2); r.cap(wall(a, 0.265, 0.25), wall(b, 0.265, 0.25), 0.26 * k, 0.26 * k, M.gold);
    r.cap(wall(a, 1, -0.1), wall(b, 1, -0.1), 0.34 * k, 0.34 * k, M.silkHi); }
  r.poly(Array.from({ length: n }, (_, i) => wall((i / n) * TAU, 1)), M.silkHi, 0, Array.from({ length: n }, () => T.u), M.redDk); r.poly(Array.from({ length: n }, (_, i) => add(wall((i / n) * TAU, 1, -2.2), T.u, 0.12 * k)), M.silk, 0.1, Array.from({ length: n }, () => T.u), M.redDk);
  // поля: загнуты по бокам, сверху шёлк, снизу темнее
  const rim = [HAT.r0 - 0.1, 7.2, 8.4, HAT.R], pt = (a: number, i: number): V3 => { const p = rim[i], c = Math.sin(a) ** 2; return T.p(Math.cos(a) * p * k * 1.04, Math.sin(a) * p * k, (1.9 * c * ((p - 5.6) / 3.4) ** 2 - 0.5 * (1 - c) * ((p - 5.6) / 3.4) ** 2) * k); };
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; for (let q = 0; q < 3; q++) r.poly([pt(a, q), pt(a, q + 1), pt(b, q + 1), pt(b, q)], q === 1 ? M.silkHi : M.silk, 0, [T.u, T.u, T.u, T.u].map((u, w) => norm(add(u, out(w === 0 || w === 1 ? a : b), -0.35))), M.silk, undefined, g + 3 + (q === 1 ? 1 : 0)); r.cap(pt(a, 3), pt(b, 3), 0.42 * k, 0.42 * k, i % 2 ? M.silkHi : M.silk); }
  // пряжка-звезда с лунным камнем, туз за лентой, бант
  const F = T.at((HAT.r0 + 0.75) * k, 0, 2.7 * k); r.tag = 'пряжка'; if (lunar > 0.5) { r.ell(F, [-0.2, 0, 0], [0.5 * k, 2.3 * k, 2.3 * k], M.black); crescent(r, F.at(0.4 * k, 0, 0), 2.1 * k, M.light); } else { star(r, F, 2.7 * k, M.gold); r.ell(F, [0.75 * k, 0, 0], [0.5 * k, 0.75 * k, 0.75 * k], MOONSTONE); }
  const ca = 0.98, C = T.turn(ca).at((HAT.r0 + 0.95) * k, 0, 4.4 * k).roll(0.22).pitch(-0.06); r.tag = 'туз'; card(r, C, 9.2 * k, FACE_STAR, BACKS);
  const B = T.turn(-1.25).at((HAT.r0 + 0.6) * k, 0, 2.7 * k); r.tag = 'бант'; for (const d of [-1, 1]) { r.poly([B.p(0.3 * k, 0, 0), B.p(0.9 * k, d * 2.9 * k, 1.7 * k), B.p(0.7 * k, d * 3.2 * k, -1.2 * k)], d > 0 ? M.red : M.redDk, 0.2, undefined, M.redDk); r.poly([B.p(0.2 * k, 0, 0), B.p(0.6 * k, d * 0.4 * k, -4.6 * k), B.p(0.6 * k, d * 1.9 * k, -4.0 * k)], M.redDk, 0.15, undefined, M.redDk); } r.ball(B.p(0.7 * k, 0, 0), 0.8 * k, M.red);
  r.hull('цилиндр', T.p(0, 0, 5 * k), T.p(0, 0, H - 7 * k), 4.8 * k, 5 * k);
}

// ——— карта: f — лицом куда, s — вбок, u — вверх; h — высота ———
export function card(r: Rig, C: F3, h: number, m: Mat, back: Mat = BACKS, thick = 0, bend = 0): void {
  const c = 0.09, w = h * 0.34, q: [number, number][] = [[-1 + c * 1.5, -1], [1 - c * 1.5, -1], [1, -1 + c], [1, 1 - c], [1 - c * 1.5, 1], [-1 + c * 1.5, 1], [-1, 1 - c], [-1, -1 + c]], at = (u: number, v: number, x = 0): V3 => C.p(x - bend * h * 0.1 * v * v, u * w, (v * h) / 2);
  if (!thick) { const P = q.map(([u, v]) => at(u, v)); r.poly(P, m, 0.1, P.map(() => norm(C.f)), back, q.map(([u, v]) => [-u, v])); return; }
  const A = q.map(([u, v]) => at(u, v, thick)), B = q.map(([u, v]) => at(u, v, -thick)); r.poly(A, m, 0, A.map(() => norm(C.f)), undefined, q.map(([u, v]) => [-u, v])); r.poly([...B].reverse(), back, 0, B.map(() => norm(mul(C.f, -1))), undefined, [...q].reverse()); for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; r.poly([A[i], B[i], B[k], A[k]], M.goldDk, 0); r.cap(A[i], A[k], thick * 0.5, thick * 0.5, M.gold); r.cap(B[i], B[k], thick * 0.5, thick * 0.5, M.gold); }
}
export const SUIT: Mat[] = (['heart', 'spade', 'star', 'moon'] as Suit[]).map(face), DOOR = face('door'), CAT = face('cat');

// ——— голубь: f — вперёд, k — размер, beat — фаза взмаха, open — раскрытие хвоста ———
export function dove(r: Rig, F: F3, k: number, beat: number, open = 1): void {
  if (r.dry || r.thin) return; r.tag = 'голубь'; const P = (x: number, y: number, z: number): V3 => F.p(x * k, y * k, z * k), w = Math.sin(beat * TAU), S = F.scale(1);
  hide(r, chain([P(-4.6, 0, 0.3), P(-3, 0, 0.1), P(-0.6, 0, -0.3), P(1.8, 0, -0.1), P(3.4, 0, 0.9), P(4.3, 0, 1.8)], [[0.5, 0.5, 0.4], [1.25, 1.1, 1.0], [2.0, 1.7, 1.9], [1.9, 1.6, 1.9], [1.25, 1.2, 1.2], [1.1, 1.1, 1.1]].map((q) => q.map((v) => v * k) as [number, number, number]), S.s), { n: 14, m: 12, cap0: true, cap1: true, mat: M.dove });
  r.ell(F, [4.9 * k, 0, 2.3 * k], [1.35 * k, 1.2 * k, 1.2 * k], M.dove); r.spike(P(6.0, 0, 2.2), F.v(1, 0, -0.18), 1.5 * k, 0.42 * k, M.beak); for (const s of [-1, 1]) { r.ball(P(5.5, s * 0.98, 2.6), 0.32 * k, M.black); r.dot(P(5.6, s * 1.2, 2.8), WHITE, 0.4, 0.22 * k, 0.4); r.cap(P(-1.2, s * 0.7, -1.7), P(-2.8, s * 0.7, -1.9), 0.25 * k, 0.2 * k, M.beak); }
  // хвост веером
  for (let i = -2; i <= 2; i++) { const a = i * 0.24 * open, d = F.v(-Math.cos(a), Math.sin(a), 0.1 + 0.12 * w), s = F.v(Math.sin(a), Math.cos(a), 0), b = P(-3.9, i * 0.25, 0.3 - Math.abs(i) * 0.05), e = add(b, d, 4.6 * k); r.poly([add(b, s, 0.35 * k), add(b, s, -0.35 * k), add(add(e, s, -0.75 * k), d, -0.5 * k), e, add(add(e, s, 0.75 * k), d, -0.5 * k)], i % 2 ? M.doveDk : M.dove, 0.05 * (3 - Math.abs(i)), undefined, M.doveDk); }
  // крылья: плечо, кисть, маховые перья с выемками
  for (const s of [-1, 1]) { const a = 0.25 + w * 0.85, b = a + 0.25 + Math.cos(beat * TAU) * 0.5, sh = P(1.4, s * 1.4, 0.9), e1 = F.v(0.18, s * Math.cos(a), Math.sin(a)), e2 = F.v(-0.25, s * Math.cos(b), Math.sin(b)), el = add(sh, e1, 4.4 * k), tip = add(el, e2, 5.6 * k), bk = F.v(-1, 0, -0.12);
    r.poly([sh, el, add(el, bk, 3.9 * k), add(sh, bk, 4.0 * k)], M.dove, 0.1, undefined, M.doveDk); r.cap(sh, el, 0.62 * k, 0.5 * k, M.dove); r.cap(el, tip, 0.5 * k, 0.24 * k, M.dove);
    for (let i = 0; i < 9; i++) { const u = i / 8, p = u < 0.45 ? mixV(sh, el, u / 0.45) : mixV(el, tip, (u - 0.45) / 0.55), dir = norm(add(bk, e2, smooth(0.35, 1, u) * 1.5)), L = (4.1 + 1.4 * Math.sin(u * Math.PI)) * k, sd = norm(add(u < 0.45 ? e1 : e2, dir, -dot(u < 0.45 ? e1 : e2, dir))), q = add(p, dir, L); r.poly([add(p, sd, 0.6 * k), add(p, sd, -0.6 * k), add(add(q, sd, -0.62 * k), dir, -0.9 * k), q, add(add(q, sd, 0.62 * k), dir, -0.9 * k)], i % 2 ? M.dove : M.doveDk, 0.14 + (i % 2) * 0.12, undefined, i % 2 ? M.doveDk : M.dove); } }
}
/** Платок за платком: связка от a до b, провисает и плещет. shown — сколько платков уже вышло. */
export function silks(r: Rig, a: V3, b: V3, shown: number, sag: number, t: number, side: V3): void {
  if (r.dry || r.thin) return; r.tag = 'платки'; const n = Math.max(1, Math.ceil(shown)), at = (k: number): V3 => { const p = mixV(b, a, k); return add(add(p, [0, 0, -1], sag * Math.sin(Math.PI * k)), side, Math.sin(k * 7 - t * 9) * 1.4 * Math.sin(Math.PI * k)); }, L = len(sub(a, b)), S = Math.min(9, Math.max(4.4, (L / n) * 1.15));
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), d = norm(sub(q, p)), o = norm(cross(d, side)), m = silkCloth(i), R = 6, C = 6, Pp = Array.from({ length: R + 1 }, (_, u) => Array.from({ length: C + 1 }, (_, v) => { const x = u / R, y = v / C - 0.5, w = Math.sin(Math.PI * x) ** 0.7, c = mixV(p, q, x), wave = Math.sin(x * 6 + y * 5 - t * 11 + i) * 0.7 * w; return add(add(add(c, side, y * S * 1.25 * w + 0.12 * y), o, wave), [0, 0, -1], w * (S * 0.34 + Math.abs(y) * S * 0.5)); })); sheet(r, Pp, m, m, (u, v) => [u / R, v / C], 1, 0.05); r.ball(p, 0.62, m); }
  r.ball(at(1), 0.6, silkCloth(n - 1));
}
/** Палочка: h — где держат, d — куда смотрит. */
export const WAND = 21;
export function wand(r: Rig, h: V3, d: V3, side: V3, glow: number, t: number, j: Record<string, V3>): void {
  const u = norm(d), s = norm(add(side, u, -dot(side, u))), at = (k: number): V3 => add(h, u, k); r.tag = 'палочка'; r.cap(at(-4.2), at(-2.0), 0.95, 0.95, M.ivory); r.cap(at(-2.0), at(WAND - 6.6), 0.86, 0.78, M.black); for (const k of [-2.0, WAND - 6.7]) r.cap(at(k), at(k + 0.7), 1.05, 1.02, M.gold); r.tag = 'кончик'; r.cap(at(WAND - 5.9), at(WAND - 2.8), 0.86, 0.82, M.ivory);
  const S = new F3(at(WAND - 0.4), [0, 1, 0], s[0] * s[0] + s[2] * s[2] > 0.01 ? [1, 0, 0] : [1, 0, 0], [0, 0, 1]); star(r, S, 2.9 + glow * 0.5, M.starGold, 0.1 * Math.sin(t * 3)); if (glow > 0.4) for (let k = 0; k < 4; k++) { const a = t * 2.2 + (k * TAU) / 4; r.dot(add(S.o, [Math.cos(a) * 5, 0, Math.sin(a) * 5]), k % 2 ? WHITE : G.gold[4], 0.95, 0.5); }
  r.hull('палочка', at(4.2), at(WAND - 3), 0.7, 0.6); j.wandTip = at(WAND - 0.4); j.wandHeel = at(-4.2);
}
export { hoop, tuft, spline, hash, clamp, type Mat };
