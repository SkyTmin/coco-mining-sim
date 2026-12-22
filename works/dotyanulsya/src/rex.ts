// Рекс-мечтатель. Огромный, добрый, с оранжевым хохлом и руками, которых ни на что не хватает.
import { add, at, basis, cone, cross, dir, ell, hyp, inv, joint, len, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { BELLY, BELLYD, cells, CLAW, DEEP, F1, F2, F3, INK, MAW, MINT, SCALE, SKIN, TONG, WHITE } from './paint';
export const HS = 1.16;
export interface RexPose {
  o: V3; yaw: number; up: number; lean: number; // up — насколько выпрямился, lean — вес на носки
  hy: number; hp: number; hr: number; hz: number; jaw: number; lid: number; gaze: [number, number]; brow: number; pup: number; glint: number;
  reach: [V3, V3]; spread: number; tail: V3[]; foot: [V3, V3]; toe: [number, number]; crest: number; breath: number; tongue: number; head?: number;
}
export const reach = (): RexPose => ({ o: [-14, -10, 0], yaw: 0.66, up: 1, lean: 0.8, hy: 0.36, hp: 0.26, hr: -0.14, hz: 2, jaw: 0.36, lid: 0.1, gaze: [-0.3, 0.3], brow: 1, pup: 1, glint: 1, reach: [[86, 16, 124], [82, -24, 132]], spread: 1, tail: [[-104, 52, 78], [-98, 44, 56], [-76, 28, 46], [-48, 10, 56], [-24, 0, 72]], foot: [[10, 21, 0], [-16, -20, 0]], toe: [0.25, 0.75], crest: 0.6, breath: 0, tongue: 0.5 });
const one = (r: Ramp | RGB): r is RGB => typeof r[0] === 'number'; void one;
/** Кожа вдоль кости: s — длина, a — угол от хребта, r — толщина. */
type Coat = (s: number, a: number, r: number) => Ramp | RGB;
const hide = (belly: number, stripe = 1): Coat => (s, a, r) => {
  const b = Math.abs(a), w = belly + Math.sin(s * 0.9) * 0.04;
  if (b > w) return ((s % 6) + 6) % 6 < 1 ? BELLYD : BELLY;
  if (b > w - 0.13) return SCALE;
  const st = stripe && b < 1.75 - (Math.sin(s * 0.13 + 1) + 1) * 0.35 && Math.sin(s * 0.33 + b * 1.1 + Math.sin(s * 0.11) * 1.2) > 0.42 + b * 0.22;
  const [e, id] = cells(s, a * Math.max(7, r), 5.4, 3); if (st) return e < 0.8 && id > 0.4 ? SCALE : DEEP;
  if (id > 0.9 && e > 1.4) return DEEP; return e < 0.85 && id > 0.35 ? SCALE : SKIN;
};
/** Увеличить формы вокруг точки. */
export function grow(p: Prim, o: V3, k: number): Prim {
  const w = (v: V3): V3 => add(o, sub(v, o), k), q: Prim = { ...p, c: w(p.c), br: p.br * k, k: p.k * k };
  if (p.t === 1) { q.r = w(p.r!); q.b = w(p.b!); q.ra = p.ra! * k; q.rb = p.rb! * k; } else q.r = [p.r![0] * k, p.r![1] * k, p.r![2] * k];
  if (p.dec) { const d = p.dec; q.dec = (a, n, v) => d(p.m ? [a[0] / k, a[1] / k, a[2] / k] : add(o, sub(v, o), 1 / k), n, add(o, sub(v, o), 1 / k)); }
  return q;
}
export interface Joints { T: V3[]; hip: V3; gut: V3; ch: V3; nk: V3; hc: V3; hm: M3; jm: M3; j0: V3; B: M3; legs: V3[][]; arms: V3[][] }
export interface Rex { j: Joints; prims: Prim[]; hc: V3; hm: M3; hands: V3[]; feet: V3[]; eyes: V3[]; tail: V3 }
export function rex(P: RexPose): Rex {
  const out: Prim[] = [], B = basis(P.yaw), w = (x: number, y: number, z: number): V3 => at(P.o, B, [x, y, z]), W3 = (v: V3) => w(v[0], v[1], v[2]);
  const br = Math.sin(P.breath) * 0.9, U = P.up, side = B.s;
  /** Кость с кожей: s0 — сколько длины уже прошло, чтобы полосы не рвались на стыке. */
  const bone = (a: V3, b: V3, ra: number, rb: number, k: number, coat: Coat, s0 = 0, sd = side): Prim => { const f = norm(sub(b, a)), s = norm(add(sd, f, -(sd[0] * f[0] + sd[1] * f[1] + sd[2] * f[2]))), u = cross(f, s), L = len(sub(b, a)); return cone(a, b, ra, rb, SKIN, k, (_q, _n, p) => { const q = sub(p, a), x = q[0] * f[0] + q[1] * f[1] + q[2] * f[2], y = q[0] * s[0] + q[1] * s[1] + q[2] * s[2], z = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; return coat(s0 + x, Math.atan2(y, z), mix(ra, rb, x / L)); }); };
  // ——— хребет: хвост, таз, живот, грудь, шея ———
  const T = P.tail.map(W3), hip = w(-8, 0, 80 + P.lean * 4), gut = w(mix(14, 5, U), 0, mix(80, 93, U) + P.lean * 4), ch = w(mix(36, 21, U), 0, mix(88, 114, U) + P.lean * 4 + br), nk = w(mix(52, 30, U), 0, mix(100, 136, U) + P.lean * 4 + br), hc = add(w(mix(66, 38, U), 0, mix(116, 154, U) + P.lean * 4 + br), [0, 0, 1], P.hz);
  const chain: [V3, number][] = [[T[0], 2.2], [T[1], 5], [T[2], 9], [T[3], 14], [T[4], 20], [hip, 26], [gut, 28], [ch, 24 + br * 0.6], [nk, 18], [hc, 15]]; let s0 = 0; const S: number[] = [];
  chain.forEach(([p, r], i) => { S[i] = s0; if (i === chain.length - 1) return; const [q, r2] = chain[i + 1]; out.push(...part(i < 4 ? 'хвост' : 'тело', [bone(p, q, r, r2, i < 4 ? 5 : 9, hide(i < 4 ? 2.2 : i < 7 ? 1.95 : 1.85), s0)])); s0 += len(sub(q, p)); });
  out.push(...part('тело', [1, -1].map((e) => ell(add(ch, dir(B, [4, e * 13, -4])), basis(0, U * 0.7, 0, B), [13, 12, 16], SKIN, 6, (_q, _n, p) => { const l = inv(B, sub(p, ch)); return hide(1.7)(S[7] + l[2], Math.atan2(Math.abs(l[1]), -l[0] * 0.9 - 2), 24); }))));
  // ——— ноги: бедро-окорок, голень, плюсна, три пальца с когтями ———
  const feet: V3[] = [], legs: V3[][] = [], arms: V3[][] = [];
  [1, -1].forEach((e, i) => {
    const F = P.foot[i], tp = P.toe[i], root = w(-6, e * 17, 76 + P.lean * 4), ball = w(F[0], F[1], F[2] + 5), an = w(F[0] - 14 + tp * 5, F[1] - e * 1, F[2] + 20 + tp * 13), kn = joint(root, an, 40, 38, dir(B, [1, e * 0.24, 0.1])), leg = hide(3.4, 1), out2: V3 = norm(add(side, B.f, 0)); feet[i] = w(F[0], F[1], F[2]); legs[i] = [root, kn, an, ball];
    const sd: V3 = [out2[0] * e, out2[1] * e, out2[2] * e];
    out.push(...part('бедро' + i, [ell(mixV(root, kn, 0.32), { f: norm(sub(kn, root)), s: sd, u: cross(norm(sub(kn, root)), sd) }, [27, 14, 21], SKIN, 6, (q) => leg(q[0] + 20, Math.atan2(q[1], q[2]) * 0.8, 18)), bone(root, kn, 18, 11.5, 6, leg, 0)]));
    out.push(...part('голень' + i, [bone(kn, mixV(kn, an, 0.4), 11, 11.5, 4, leg, 40), bone(mixV(kn, an, 0.4), an, 11.5, 6.4, 3, leg, 55), bone(an, ball, 6.4, 6.8, 2.5, (s, a, r) => (((s % 4.5) + 4.5) % 4.5 < 1 && Math.abs(a) > 1.4 ? SCALE : hide(3.4, 0)(s, a, r)), 0)]));
    for (const [j, t] of [-0.62, 0, 0.62].entries()) { const d = norm(add(add([0, 0, 0], B.f, Math.cos(t)), B.s, Math.sin(t) + e * 0.1)), L = j === 1 ? 20 : 16, a = add(ball, d, 2), m = add(add(ball, d, L * 0.55), [0, 0, 1], 1.2), z = add(add(ball, d, L), [0, 0, 1], -0.8), scute: Coat = (s, an2) => (Math.abs(an2) < 1.2 && ((s % 4) + 4) % 4 < 1.1 ? SCALE : SKIN); out.push(...part('лапа' + i, [bone(a, m, 6, 5.2, 1.5, scute), bone(m, z, 5.2, 4.6, 0.8, scute, L * 0.5), cone(add(z, [0, 0, 1], 0.8), add(add(z, d, 8), [0, 0, 1], -3), 2.7, 0.5, CLAW, 0)])); }
    out.push(...part('лапа' + i, [cone(add(ball, B.f, -5), add(add(ball, B.f, -12), [0, 0, 1], -3), 2.6, 0.5, CLAW, 0)]));
  });
  // ——— голова ———
  const n0 = out.length;
  const hm = basis(P.hy, P.hp, P.hr, B), H3 = (x: number, y: number, z: number): V3 => at(hc, hm, [x, y, z]), jm = basis(0, -P.jaw, 0, hm), j0 = H3(0, 0, -9), J = (x: number, y: number, z: number): V3 => at(j0, jm, [x, y, z]);
  const face: Dec = (_q, n, p) => {
    const q = inv(hm, sub(p, hc)), nu = n[0] * hm.u[0] + n[1] * hm.u[1] + n[2] * hm.u[2], x = q[0], y = Math.abs(q[1]), z = q[2];
    if (nu < -0.6 && x > 10 && z < -6) return MAW;
    const lip = -7.5 + Math.sin(x * 0.5) * 0.6 + Math.max(0, 9 - x) ** 2 * 0.07; if (z < lip && x > -2) return x < 12 ? (z > lip - 1.4 ? INK : SKIN) : BELLY; // губа, угол рта вверх
    if (z < lip + 1.2 && x > -2) return SCALE;
    // пятна под глазом и полосы по носу
    if (x > 22 && y < 9 && z > 6 && Math.sin(x * 0.8 + y * 0.35) > 0.62) return DEEP;
    if (x < 2 && z > -4 && Math.sin(x * 0.42 - z * 0.24) > 0.55) return DEEP;
    if (hyp(x - 27, z - 1) < 1.5 || hyp(x - 22, z + 1.5) < 1.2 || hyp(x - 31.5, z + 2) < 1.1) return DEEP;
    const [e, id] = cells(x + y * 0.3, z + y * 0.6, 4.6, 7); return e < 0.8 && id > 0.45 ? SCALE : SKIN;
  };
  out.push(...part('голова', [ell(H3(-1, 0, 3), hm, [19, 18.5, 17.5], SKIN, 7, face), cone(H3(8, 0, 1), H3(36, 0, -0.5), 14.5, 10.8, SKIN, 7, face), cone(H3(14, 0, 10), H3(37, 0, 6.5), 5.5, 5, SKIN, 5, face), ...[1, -1].flatMap((e) => [ell(H3(4, e * 11, -4), hm, [13, 8.5, 9], SKIN, 5, face), cone(H3(10, e * 9, -4), H3(36, e * 5.5, -4.5), 6, 5.4, SKIN, 4, face), cone(H3(3, e * 12, 17.5 + P.brow * 2.5), H3(18, e * 9.5, 15.5 + P.brow * 3), 4, 3, SKIN, 3, face), ell(H3(43, e * 5.2, 5), hm, [4.2, 3.6, 3.4], SKIN, 2.5, (q) => (hyp(q[0] - 1.8, q[1] - e * 1.6, q[2] - 0.8) < 2.4 ? INK : SKIN))])]));
  // нижняя челюсть: сверху пасть, снизу светлая
  const chin: Dec = (_q, n, p) => { const q = inv(jm, sub(p, j0)), nu = n[0] * jm.u[0] + n[1] * jm.u[1] + n[2] * jm.u[2]; if (nu > 0.5 && q[0] > 9) return MAW; return q[2] > -0.6 || q[0] < 4 ? SKIN : ((q[0] % 6) + 6) % 6 < 1 && q[2] < -3 ? BELLYD : BELLY; };
  out.push(...part('челюсть', [cone(J(-2, 0, -3), J(33, 0, -3.4), 8, 5.6, BELLY, 3, chin), ...[1, -1].map((e) => cone(J(0, e * 9, -1), J(30, e * 4.6, -1.6), 3.4, 2.8, SKIN, 2.5, chin))]));
  const jo = Math.min(1, P.jaw * 2.4); if (P.jaw > 0.06) out.push(...part('язык', [cone(J(6, 0, 3), J(20, 0, 3.5 + P.tongue * 2), 5.6, 5.4, TONG, 0), cone(J(20, 0, 3.5 + P.tongue * 2), J(31, 1, 2.5 + P.tongue * 4), 5.4, 3.6, TONG, 2)]));
  // зубов немного и вразнобой: он не страшный
  const teeth: Prim[] = [], lit: Dec = (_q, n) => (n[2] < -0.75 ? CLAW[1] : CLAW[3]);
  for (const e of [1, -1]) for (const [x, l] of [[17, 3], [23.5, 4.4], [30, 3.2], [36.5, 5]] as const) { const y = e * mix(12.6, 7, (x - 14) / 24); teeth.push(cone(H3(x, y, -8), H3(x + 0.6, y * 0.95, -8.6 - l), 2.1, 0.5, CLAW, 0, lit)); }
  for (const y of [-3, 1.6]) teeth.push(cone(H3(44 - Math.abs(y) * 0.25, y, -7.4), H3(44.6 - Math.abs(y) * 0.25, y, -10.4), 1.9, 0.5, CLAW, 0, lit));
  for (const e of [1, -1]) if (jo > 0.2) teeth.push(cone(J(31, e * 5.4, 0), J(31.6, e * 5.6, 5.4), 1.9, 0.5, CLAW, 0, lit)); // два нижних клыка торчат
  out.push(...part('зубы', teeth));
  // глаза: янтарь, большой зрачок, в нём звезда
  const eyes: V3[] = [], IR = [F2[1], F3[1], F3[2]];
  [1, -1].forEach((e) => {
    const c = H3(11.5, e * 13.2, 8.5), r = 9.4, em = basis(e * 0.92, 0.1, 0, hm); eyes.push(c);
    const d: Dec = (q) => { const u = q[1] / r, v = q[2] / r; if (v > 0.98 - P.lid * 1.9 || v < -0.62 + u * u * 0.3) return Math.abs(v - (0.98 - P.lid * 1.9)) < 0.14 && P.lid > 0.1 ? INK : DEEP; const x = u - P.gaze[0] * 0.8, y = v - P.gaze[1] * 0.55, h = hyp(x, y); if (P.glint > 0) { const a = x + 0.16, b = y - 0.16, g = 0.36 * P.glint; if (Math.abs(a) + Math.abs(b) < g * 0.62 || (Math.abs(a) < 0.075 && Math.abs(b) < g) || (Math.abs(b) < 0.075 && Math.abs(a) < g)) return MINT[4]; if (hyp(x - 0.22, y + 0.24) < 0.1) return MINT[2]; } if (h < 0.3 + P.pup * 0.22) return INK; if (h < 0.76) return h > 0.66 ? IR[0] : y < -0.08 ? IR[2] : IR[1]; return h < 0.84 ? INK : WHITE; };
    out.push(...part('глаз', [ell(c, em, [r * 0.86, r, r], F3, 0, d)]));
  });
  for (let i = n0; i < out.length; i++) out[i] = grow(out[i], hc, HS * (P.head ?? 1));
  // ——— руки: обе вытянуты изо всех сил, и всё равно коротко ———
  const hands: V3[] = [];
  [1, -1].forEach((e, i) => {
    const sh = add(ch, dir(B, [19, e * 17, -5])), R0 = W3(P.reach[i]), d0 = sub(R0, sh), L = Math.min(len(d0), 31), hd = add(sh, norm(d0), L), el = joint(sh, hd, 16, 15.6, dir(B, [-0.1, e * 0.8, -0.8])), f = norm(sub(hd, el)), up = norm(cross(f, cross([0, 0, 1], f))), sd = cross(up, f); hands[i] = hd; arms[i] = [sh, el, hd];
    const arm = hide(2.5, 0); out.push(...part('плечо' + i, [bone(sh, el, 7.6, 5.4, 4, arm)]), ...part('рука' + i, [bone(el, hd, 5.4, 4.2, 1.5, arm), ell(add(hd, f, 2), { f, s: sd, u: up }, [4.8, 4.6, 3.8], SKIN, 1.5)]));
    for (const k of [1, -1]) { const g = norm(add(add(f, sd, k * 0.52 * P.spread), up, k > 0 ? 0.12 : -0.05)), a = add(add(hd, f, 3), sd, k * 2.2), b = add(a, g, 6.4), c = add(b, norm(add(g, up, 0.25)), 4.6); out.push(...part('пальцы' + i, [cone(a, b, 2.7, 2.3, SKIN, 1), cone(b, c, 2.3, 2, SKIN, 0.6), cone(c, add(c, norm(add(g, up, -0.35)), 5.6), 1.9, 0.4, CLAW, 0)])); }
    for (let j = 0; j < 4; j++) out.push(...part('рука' + i, [quill(mixV(el, hd, j * 0.24), norm(add(add([0, 0, -0.75], f, -0.6), dir(B, [0, e * 0.35, 0]), 1)), 11 - j * 1.6, 2.4, e)]));
  });
  // ——— хохол: от бровей по затылку на спину, перья веером ———
  const cr: Prim[] = [], st = 13; for (let i = 0; i < st; i++) { const t = i / (st - 1), onHead = t < 0.4; for (const e of i % 2 ? [0.55, -0.55] : [0, 1, -1]) { let a: V3, d: V3; if (onHead) { const h = 1.05 + t * 3.4; a = H3(-1 + Math.cos(h) * 17, e * 8, 3 + Math.sin(h) * 16); d = norm(add(add(add([0, 0, 0], hm.f, Math.cos(h) * 0.75 - 0.55), hm.u, Math.sin(h) + 0.12), hm.s, e * 0.5)); } else { const k = (t - 0.4) / 0.6, q = mixV(add(hc, dir(B, [-13, 0, -6])), k < 0.45 ? add(nk, dir(B, [-15, 0, 4])) : add(ch, dir(B, [-22, 0, 4])), k < 0.45 ? k / 0.45 : 1), q2 = k > 0.45 ? mixV(add(nk, dir(B, [-15, 0, 4])), add(gut, dir(B, [-25, 0, 8])), (k - 0.45) / 0.55) : q; a = add(q2, side, e * 7); d = norm(dir(B, [-1, e * 0.5, 0.42 + P.crest * 0.45 - k * 0.3])); } if (onHead) a = add(hc, sub(a, hc), HS); cr.push(quill(a, d, (onHead ? 25 - Math.abs(t - 0.2) * 20 : 25 - t * 12) * (e ? 0.8 : 1) * (0.8 + P.crest * 0.4), 5.2, e)); } } out.push(...part('хохол', cr));
  out.push(...part('кисточка', [0, 1, 2, 3, 4].map((i) => quill(mixV(T[0], T[1], i * 0.08), norm(add(add(sub(T[0], T[1]), side, (i - 2) * 6), [0, 0, 1], (i % 2) * 7 - 2)), 17 - Math.abs(i - 2) * 2.5, 3, 0))));
  return { j: { T, hip, gut, ch, nk, hc, hm, jm, j0, B, legs, arms }, prims: out, hc, hm, hands, feet, eyes, tail: T[0] };
}
/** Перо: у корня малиновое, к кончику жёлтое. */
function quill(a: V3, d: V3, L: number, r: number, e: number): Prim { const b = add(a, d, L); void e; return cone(a, b, r, 0.7, F1, 0.6, (_q, _n, p) => { const x = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L; return x > 0.74 ? F3 : x > 0.36 ? F2 : F1; }); }
void shape;
