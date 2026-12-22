// Как они двигаются. Плывущие идут по одной общей дорожке в пространстве: тело повторяет путь головы, поэтому повороты настоящие.
// Идущие стоят в кадре, а мир едет назад ровно на шаг: опорная лапа прибита к земле и не скользит.
import { add, at, basis, clamp, cross, dot, hyp, len, mix, mixV, norm, sub, type M3, type V3 } from '../engine/all';
import type { Kin, Limb } from './kin';
import * as folk from './kinfolk';
import { N } from './kinfolk';
import { n1 } from './paint';
const TAU = Math.PI * 2, rej = (v: V3, f: V3): V3 => norm(add(v, f, -dot(v, f))), E = (u: number) => u * u * (3 - 2 * u);
const cat = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const many = (L: V3[], x: number): V3 => { const n = L.length, i = clamp(Math.floor(x), 0, n - 2), t = x - i, g = (j: number): V3 => (j < 0 ? add(L[0], sub(L[0], L[1])) : j >= n ? add(L[n - 1], sub(L[n - 1], L[n - 2])) : L[j]), [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2].map((k) => cat(a[k], b[k], c[k], d[k], t)) as V3; };
// ——— дно моря в мире: строка → высота ———
/** Строка дна в столбце экрана. */
export const bed = (x: number) => 318 - clamp((92 - x) / 92) ** 1.4 * 40 - clamp((x - 216) / 72) ** 1.5 * 74 + (n1(x * 0.05, 301) - 0.5) * 11;
/** Дорожка в море от червячка до рыбы с крепкими плавниками. Первые точки — поза, в которую вытянулась стайка. */
const WAY: V3[] = [[-92, 20, 2], [-80, 26, -8], [-58, 28, -8], [-36, 22, 6], [-20, 12, 30], [-14, 4, 58], [-6, 0, 86], [10, 0, 110], [26, 0, 126],
  [60, 10, 136], [98, 38, 116], [98, 76, 78], [52, 92, 40], [-10, 76, 4], [-66, 46, -22], [-98, 18, -30], [-82, 2, -39], [-44, 0, -47], [-14, 0, -56], [14, 0, -47], [48, 0, -47],
  [88, 8, -30], [112, 36, 14], [92, 66, 62], [34, 74, 92], [-40, 56, 96], [-92, 26, 76], [-106, 0, 36], [-86, -4, -6], [-64, 0, -42], [-46, 0, -80], [-18, 0, -106], [14, 0, -110], [40, 0, -86], [50, 0, -34],
  [70, 6, 22], [104, 34, 56], [92, 74, 92], [30, 88, 112], [-46, 66, 108], [-100, 26, 84], [-106, -6, 44], [-66, -8, 20], [-10, 0, 20], [50, 0, 32],
  [106, 24, 54], [116, 64, 78], [68, 92, 92], [-10, 80, 88], [-78, 44, 84], [-108, 4, 78], [-76, -8, 86], [-34, 0, 106], [2, 0, 136], [34, 0, 150],
  [74, 10, 136], [110, 40, 96], [92, 78, 54], [30, 88, 26], [-46, 64, 16], [-100, 26, 16], [-104, 0, 26], [-62, 0, 30], [-14, 0, 32], [22, 0, 38], [44, 0, 46]];
/** Повороты не ближе к раме, чем тело: дальние точки подтянуты внутрь. */
WAY.forEach((p, i) => { if (i > 7) { const a = Math.abs(p[0]); if (a > 60) p[0] = Math.sign(p[0]) * (60 + (a - 60) * 0.42); } });
const Q: V3[] = [], AT: number[] = [0], KNOT: number[] = []; for (let i = 0; i < (WAY.length - 1) * 24 + 1; i++) { const p = many(WAY, i / 24); if (i) AT.push(AT[i - 1] + len(sub(p, Q[i - 1]))); Q.push(p); if (i % 24 === 0) KNOT.push(AT[i]); }
/** Сколько пройдено до точки номер k. */
export const knot = (k: number) => KNOT[k];
export function track(s: number): V3 { if (s <= 0) return add(Q[0], norm(sub(Q[1], Q[0])), s); const n = Q.length - 1; if (s >= AT[n]) return add(Q[n], norm(sub(Q[n], Q[n - 4])), s - AT[n]); let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (AT[m] <= s) a = m; else b = m; } return mixV(Q[a], Q[b], (s - AT[a]) / (AT[b] - AT[a] || 1)); }
interface Local { X: number[]; L: number; tail: V3; limbs: { end: V3; pole: V3; dir: V3 }[] }
const memo = new WeakMap<Kin, Local>(), frame = (s: V3[], u: number, side: V3, up: V3): { p: V3; m: M3 } => { const i = clamp(Math.floor(u), 0, s.length - 2), f = norm(sub(s[i + 1], s[i])), w = rej(up, f); void side; return { p: mixV(s[i], s[i + 1], u - i), m: { f, s: cross(w, f), u: w } }; }, loc = (m: M3, v: V3): V3 => [dot(v, m.f), dot(v, m.s), dot(v, m.u)], out = (m: M3, v: V3): V3 => add(add([m.f[0] * v[0], m.f[1] * v[0], m.f[2] * v[0]], m.s, v[1]), m.u, v[2]);
function local(K: Kin): Local { let q = memo.get(K); if (!q) { const X = [0]; for (let i = 1; i < K.s.length; i++) X.push(X[i - 1] + len(sub(K.s[i], K.s[i - 1]))); const t = frame(K.s, 0, K.side, K.up); q = { X, L: X.at(-1)!, tail: loc(t.m, K.tail[1]), limbs: K.limbs.map((l) => { const c = frame(K.s, l.u, K.side, K.up); return { end: loc(c.m, sub(l.end, c.p)), pole: loc(c.m, l.pole), dir: loc(c.m, l.dir) }; }) }; const M = (v: V3): V3 => [v[0], -v[1], v[2]], b = q.limbs[1]; if (b && K.limbs[1].fin > 1.5) q.limbs[0] = { end: M(b.end), pole: M(b.pole), dir: M(b.dir) }; memo.set(K, q); } return q; }
/** Поставить плывущего на дорожку: голова в точке s. amp — размах волны, ph — её фаза, flap — взмах плавников. */
export function swim(K: Kin, s: number, amp: number, ph: number, flap = 1): Kin {
  const q = local(K), dir2 = norm(sub(track(s), track(s - 34))), f = norm(sub(track(s - q.L * 0.3), track(s - q.L * 0.7))), side = norm(cross([0, 0, 1], f)), up = norm(cross(f, side));
  const S = q.X.map((x, i) => { const w = 1 - i / (K.s.length - 1), a = amp * (0.1 + w ** 1.3) * Math.sin(ph - w * 4.6); return add(add(track(s - (q.L - x)), side, a * 0.75), up, a * 0.55); });
  const yaw = Math.atan2(dir2[1], dir2[0]), cy = Math.cos(yaw), limbs = K.limbs.map((l, i): Limb => { const c = frame(S, l.u, side, up), b = q.limbs[i], w = Math.sin(ph * 0.8 + i * 2.2) * 0.4 * flap; return { ...l, end: add(c.p, out(c.m, b.end)), pole: out(c.m, b.pole), dir: norm(add(out(c.m, l.aim > 0.5 ? b.dir : norm(b.end)), c.m.s, w)), aim: Math.max(l.aim, l.fin > 2 ? 0.8 : 0) }; });
  const t = frame(S, 0, side, up); return { ...K, s: S, side, up, limbs, head: { ...K.head, yaw: yaw + cy * 0.42, pitch: Math.asin(clamp(dir2[2], -1, 1)) * 0.85, roll: -0.05 }, tail: [K.tail[0], norm(add(out(t.m, q.tail), side, Math.sin(ph - 5.4) * 0.5)), K.tail[2]] };
}
// ——— сухопутный шаг ———
/** Ступня: phase — доля шага, S — длина шага, b — доля времени на земле. */
const step = (phase: number, S: number, b: number, lift: number, a: number): [number, number, number] => { const c = phase - Math.floor(phase), R = (S * b) / 2; if (c < b) return [(R - S * c) * a, 0, 0]; const w = (c - b) / (1 - b), e = w * w * (3 - 2 * w); return [mix(-R, R, e) * a, Math.sin(w * Math.PI) * lift * a, Math.sin(w * Math.PI) * a * (1 - w * 0.9)]; };
interface Walk { S: number; b: number; lift: number; ph: [number, number, number, number]; s: [number, number][]; slope: number; yaw: number; front: [number, number]; hind: [number, number]; pads: [number, number]; bend: number; bob: number; hy: number; hp: number; v: number; hl?: [number, number] }
/** Как ходит каждый. ph — когда ставит лапу: [дальняя передняя, ближняя передняя, ближняя задняя, дальняя задняя]. */
export const GAIT: Record<string, Walk> = {
  // ползёт враскоряку, лапы наискосок вместе, тело гнётся дугой
  tetra: { S: 62, b: 0.62, lift: 11, ph: [0, 0.5, 0, 0.5], s: [[-116, 12], [-94, 10], [-68, 16], [-41, 24], [-12, 29], [12, 33], [32, 42]], slope: 0.2, yaw: 0.32, front: [22, 36], hind: [-36, 38], pads: [5, 4], bend: 9, bob: 1.5, hy: 0.62, hp: 0.12, v: 95 },
  liz: { S: 84, b: 0.46, lift: 15, ph: [0, 0.5, 0, 0.5], s: [[-104, 14], [-86, 12], [-65, 14], [-42, 22], [-17, 28], [7, 31], [28, 37], [43, 46]], slope: 0.18, yaw: 0.3, front: [28, 24], hind: [-26, 27], pads: [4, 3], bend: 8, bob: 2.5, hy: 0.55, hp: 0.16, v: 165 },
  // зверь: задняя, за ней передняя с той же стороны
  cyno: { S: 74, b: 0.58, lift: 12, ph: [0.75, 0.25, 0, 0.5], s: [[-98, 26], [-80, 25], [-58, 31], [-34, 37], [-6, 39], [20, 43], [38, 55]], slope: 0.16, yaw: 0.28, front: [33, 17], hind: [-40, 20], pads: [8, 9], bend: 3, bob: 2, hy: 0.55, hp: 0.12, v: 125 },
  // лазун: задняя, за ней передняя с другой стороны, хвост трубой
  lemur: { S: 96, b: 0.5, lift: 13, ph: [0.3, 0.8, 0, 0.5], s: [[-84, 102], [-98, 84], [-98, 62], [-84, 44], [-62, 36], [-38, 38], [-10, 41], [16, 47], [29, 56]], slope: 0.1, yaw: 0.26, front: [24, 8], hind: [-40, 9], pads: [4, 3], bend: 2, bob: 3, hy: 0.6, hp: 0.14, v: 150, hl: [27, 26] },
  ape: { S: 84, b: 0.6, lift: 10, ph: [0.28, 0.78, 0, 0.5], s: [[-40, 47], [-19, 57], [8, 64], [27, 73]], slope: 0.14, yaw: 0.3, front: [27, 19], hind: [-39, 19], pads: [8, 5], bend: 2, bob: 2.5, hy: 0.6, hp: 0.08, v: 95 },
};
const flip = (l: Limb): Limb => ({ ...l, out: [-l.out[0], l.out[1], l.out[2]], pole: [l.pole[0], -l.pole[1], l.pole[2]], dir: [l.dir[0], -l.dir[1], l.dir[2]] });
/** На четырёх. p — фаза, a — сила шага: 0 стоит. */
export function quad(who: string, K: Kin, p: number, a: number): Kin {
  const g = GAIT[who], n = g.s.length, w = p * TAU, side = basis(g.yaw).s, s: V3[] = [];
  for (let i = 0; i < N; i++) { const u = i / (N - 1), [x, , z] = many(g.s.map(([x, z]): V3 => [x, 0, z]), u * (n - 1)), t = Math.max(0, 0.45 - u) / 0.45, c = Math.sin(w + 0.4) * Math.sin((u - 0.35) * 5) * (1 - t) + Math.sin(w - t * 2.6) * t * 1.8; s.push([x, x * g.slope + c * g.bend * a, z + Math.sin(w * 2 + u * 1.5) * g.bob * a * (1 - t)]); }
  const F = { ...K.limbs[1], thumb: Math.abs(K.limbs[1].thumb) < 0.3 ? 0 : K.limbs[1].thumb }, H = K.limbs[2], hl = g.hl ?? H.l, limbs = [flip(F), F, { ...H, l: hl }, flip({ ...H, l: hl })].map((l, i): Limb => { const fr = i < 2, near = i === 1 || i === 2, h = fr ? g.front : g.hind, [dx, dz, tip] = step(p + g.ph[i] * -1 + 1, g.S, g.b, g.lift, a), x = h[0] + dx; return { ...l, end: [x, x * g.slope + (near ? h[1] : -h[1]), g.pads[fr ? 0 : 1] + dz], dir: norm([1 - tip * 0.35, near ? 0.12 : -0.05, -0.08 - tip * 0.9]), aim: 1, pole: fr ? [-0.7, near ? 0.5 : -0.5, 0.1] : [0.9, near ? 0.5 : -0.5, 0.3], curl: 0 }; });
  if (who === 'tetra' || who === 'liz') limbs.forEach((l, i) => { const near = i === 1 || i === 2; l.pole = [i < 2 ? -0.4 : 0.4, near ? 0.7 : -0.7, 0.8]; l.dir = [l.dir[0], near ? 0.35 : -0.3, l.dir[2]]; });
  return { ...K, s, side, up: [-0.15, 0, 1], limbs, head: { ...K.head, yaw: g.hy, pitch: g.hp + Math.sin(w * 2) * 0.03 * a, roll: Math.sin(w) * 0.04 * a, gaze: [0.05, 0.05] }, tail: [K.tail[0], [-0.95, 0.2 * Math.sin(w - 3) * a, 0.15], K.tail[2]] };
}
export const BI = { S: 80, b: 0.6, v: 88 };
/** На двух: таз ныряет, руки качаются накрест. low — присел. */
export function biped(K: Kin, p: number, a: number, low = 0, wide = 0): Kin {
  const w = p * TAU, bob = Math.cos(w * 2) * 1.8 * a - 2.5 * a, sw = Math.sin(w + 0.5) * 15 * a, side = basis(0.34).s, up: V3 = [-1, -0.05, 0.05], base = K.s, s = base.map((q, i): V3 => { const u = i / (base.length - 1); return [q[0] * 0.6 + 3 * a * u + low * (-14 + 30 * u), q[1] * 0.4, q[2] + bob - low * (27 + 6 * u)]; });
  const leg = (i: number): Limb => { const l = K.limbs[i], near = i === 2, [dx, dz, tip] = step(p + (near ? 0 : 0.5), BI.S, BI.b, 9, a), c = (p + (near ? 0 : 0.5)) % 1, off = c < BI.b ? clamp((c / BI.b - 0.72) / 0.28) * a : 0, heel = c < 0.09 ? (0.09 - c) / 0.09 * a : c > BI.b + 0.25 ? clamp((c - BI.b - 0.25) / 0.15) * a : 0; return { ...l, end: [-1 + dx + (near ? 3 : -3) * (1 - a) + low * (near ? 9 : -2), near ? 10 : -7, 5 + dz + off * 7], dir: norm([1, near ? 0.12 : 0.04, -off * 0.9 - tip * 0.7 + heel * 0.45]), aim: 1, pole: [1, near ? 0.2 : -0.1, 0.2] }; };
  const arm = (i: number): Limb => { const l = K.limbs[i], e = i ? 1 : -1, q = i ? sw : -sw, S = s[Math.round(l.u)]; return { ...l, end: [S[0] - 1 + q, S[1] * 0.5 + e * (18 + wide), S[2] - 47 + Math.abs(q) * 0.35], dir: norm([0.25 + q * 0.02, 0, -1]), aim: 0.8, pole: [-1, e * (0.35 + wide * 0.1), -0.1], curl: 0.45 }; };
  return { ...K, s, side, up, limbs: [arm(0), arm(1), leg(2), leg(3)], head: { ...K.head, yaw: 0.5, pitch: 0.06, roll: Math.sin(w) * 0.04 * a, gaze: [0.05, 0.05] } };
}
/** Зверёк скачет: тело то сжимается, то вытягивается. */
export const bound = (p: number, a: number): Kin => { const K = folk.scurry(-p), Z = folk.scurry(-0.25); void Z; return a >= 1 ? K : { ...K, limbs: K.limbs.map((l, i) => ({ ...l, end: [mix(i < 2 ? 34 : -16, l.end[0], a), l.end[1], mix(3, l.end[2], a)] as V3 })) }; };
/** Где рот. */
export const mouthOf = (K: Kin): { p: V3; m: M3 } => { const n = K.s.length, h = K.head, hc = add(K.s[n - 1], norm(sub(K.s[n - 1], K.s[n - 2])), h.fwd), m = basis(h.yaw, h.pitch, h.roll); return { p: at(hc, m, [h.r[0] * 0.45 + h.sn[0], 0, h.sn[3] - h.sn[1] * h.lip]), m }; };
/** Держит еду у рта двумя руками. f: 0 внизу, 1 у рта. food — где еда. */
export function hold(K: Kin, f: number, gap: number, down: V3): { K: Kin; food: V3 } {
  const { p, m } = mouthOf(K), k = K.k, up = add(add(add(p, m.f, gap + 1.5 * k), m.u, -gap * 0.45), m.s, 2 * k), food = mixV(down, up, E(clamp(f))), s = m.s, limbs = K.limbs.map((l, i): Limb => { if (i > 1) return l; const near = i === 1, end = near ? add(add(add(food, m.u, -gap - l.r[2] - 0.5 * k), m.f, -4 * k), s, 1.5 * k) : add(add(add(food, s, -gap - l.r[2]), m.u, -gap * 0.5), m.f, -2 * k), dir = near ? norm(add(add([0, 0, 0], m.f, 1), m.u, 0.25)) : norm(add(add([0, 0, 0], m.f, 0.8), m.u, 0.6)); return { ...l, end, dir, aim: 0.95, curl: 0.3, pole: [-0.5, near ? 0.7 : -0.7, -1], spread: 0.35 }; });
  return { K: { ...K, limbs }, food };
}
/** Сидит, лапы перед грудью. */
export function sit(K: Kin, end: V3): Kin { return { ...K, limbs: K.limbs.map((l, i) => (i ? l : { ...l, end, dir: norm([0.8, 0.1, -0.55]), aim: 1, curl: 0.3, pole: [-0.2, -0.6, -1] })) }; }
/** Пружина прыжка: присел, вытянулся, приземлился. */
export const hop = (u: number, h: number) => Math.sin(clamp(u) * Math.PI) * h;
void hyp;
