// Шмыг, воришка снов. Скелет, позы и трюки — от принятой картины, тело вылеплено заново: шкура с прядями, уши-тарелки
// с жилками, лоскутный плащ, который обходит руки, зонт с клиньями и спицами, лапы, которые сжимаются на рукояти.
// Единицы — «рост»: до бедра 10.5, до кончиков ушей 53.
import { add, clamp, cross, dot, hex, len, mix, mixV, norm, sub, type RGB, type V3 } from '../engine/all';
import { bone, hide, hoop, lump, mul, sheet, smooth, spline, talon, TAU, tuft, wire, type Sec } from '../engine/body';
import { goalAt, hash, ik, toLocal, type JointPose } from '../engine/old';
import { F3, Rig, type Mat } from '../engine/rig';
import { clips, HIP } from './poses';
import { CAP, CLOTH, curl, dream, eye, G, gore, HEM, HOOD, INK, LINING, look, M, MOON, SPARK, STAR, STRAP, UNDER, WHITE } from './skin';

type J = Record<string, V3>;
export const SHEEP = [0, TAU / 3, (2 * TAU) / 3];
const sat = (x: number) => clamp(x), HP = Math.PI / 2, SX: V3 = [1, 0, 0], SZ: V3 = [0, 0, 1];
const chain = (P: V3[], R: [number, number, number][], side: V3): Sec[] => P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), s = norm(add(side, d, -dot(side, d))); return { c, s, f: cross(s, d), w: R[i][0], a: R[i][1], b: R[i][2] }; });
/** Угол вокруг оси, сложенный пополам: −π/2 низ, π/2 верх (или зад — перед). */
const fold = (a: number) => (a > HP && a < Math.PI + HP ? Math.PI - a : a > Math.PI ? a - TAU : a);
type Surf = (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 };
interface Cap { a: V3; b: V3; R: number }
const near = (p: V3, c: Cap): V3 => { const d = sub(c.b, c.a), k = clamp(dot(sub(p, c.a), d) / (dot(d, d) || 1)); return add(c.a, d, k); };
/** Насколько отрезок входит в шар. */
const bite = (a: V3, b: V3, c: V3, R: number): number => Math.max(0, R - len(sub(c, near(c, { a, b, R }))));

// ——— уши ———
function ear(r: Rig, Hd: F3, s: number, droop: number, flick: number, j: J): void {
  const N = s < 0 ? 'Л' : 'П', up0 = Math.max(droop, -0.02 + 0.06 * droop), E = Hd.at(-1.2, s * 4.9, 5.1).turn(s * clamp(0.78 + 0.3 * droop, 0.6, 1.5) + clamp(flick, -0.24, 0.24)).roll(s * (0.4 + 0.92 * up0)).pitch(-0.1 + 0.6 * droop), rx = 6.5, rz = 8.6, cz = 8.4; r.tag = 'ухо' + N;
  const on = (k: number, a: number, x = 0): V3 => E.p(x, Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k);
  // ножка уха и тыльная сторона
  hide(r, [[-1.2, 2.5, 2.2], [1.2, 2.7, 1.9], [3.4, 3.4, 1.2]].map(([z, w, d]) => ({ c: E.p(-0.5, 0, z), s: E.s, f: E.f, w, a: d * 0.7, b: d })), { n: 14, m: 6, mat: M.fur });
  r.ell(E, [-0.35, 0, cz], [1.7, rx * 1.01, rz * 1.01], M.fur, (q) => q[0] > 0.12);
  // раковина: вогнутая, к серёдке темнее, по ней веером жилки
  const rings = [0, 0.3, 0.55, 0.78, 0.97], g = ++r.skin, dp = (k: number) => -0.75 + 1.35 * k * k, nn = (k: number, a: number): V3 => norm(E.v(1, -Math.cos(a) * k * 0.75, -Math.sin(a) * k * 0.75));
  for (let i = 0; i + 1 < rings.length; i++) for (let q = 0; q < 22; q++) { const a = (q / 22) * TAU, b = ((q + 1) / 22) * TAU, k = rings[i], l = rings[i + 1]; r.poly([on(k, a, dp(k)), on(l, a, dp(l)), on(l, b, dp(l)), on(k, b, dp(k))], i < 1 ? M.innerDk : i < 3 ? M.inner : M.creamHi, 0, [nn(k, a), nn(l, a), nn(l, b), nn(k, b)], undefined, undefined, i < 3 ? g : g + 1); } r.skin++;
  for (let k = 0; k < 7; k++) { const u = (k - 3) / 3, P: V3[] = []; for (let i = 0; i <= 5; i++) { const v = i / 5, y = u * 0.66 * Math.sin(v * 1.35), z = -0.86 + v * (1.52 - 0.5 * u * u), q = Math.hypot(y, z); P.push(E.p(dp(q) + 0.16, y * rx, cz + z * rz)); } wire(r, P, M.innerDk.T[k % 2 ? 1 : 0], 0, k === 3 ? 0.42 : 0.3, 0.25); if (k % 2) wire(r, [P[3], add(P[4], E.v(0.05, (u < 0 ? -1 : 1) * 0.9, -0.2))], M.innerDk.T[1], 0, 0.28, 0.25); }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 7; k++) { const h = hash(i, k, 60 + s), y = ((k + (i % 2) * 0.5) / 6.5) * 2 - 1, z = 0.8 - i * 0.29, q = y * y + z * z; if (q > 0.86 || h < 0.2) continue; const x = -0.4 - 1.65 * Math.sqrt(1 - q), b = E.p(x, y * rx, cz + z * rz); tuft(r, b, add(E.p(x - 0.45, y * rx * 1.03, cz + z * rz), E.u, 1.7 + h), 0.6, mul(E.f, -1), h > 0.7 ? M.furHi : M.lock, M.lockDk, 0.25); }
  // тёмный валик по краю, внизу светлеет
  for (let q = 0; q < 26; q++) { const a = (q / 26) * TAU, b = ((q + 1) / 26) * TAU, up = Math.sin((a + b) / 2), w = 0.62 + 0.34 * sat(up); r.cap(on(1, a, 0.3), on(1, b, 0.3), w, w, up > 0.25 ? M.indigo : up > -0.35 ? M.furDk : M.furHi); }
  for (let k = 0; k < 9; k++) { const a = 0.15 + (k / 8) * 2.85, c = on(1.02, a, -0.2), o = norm(E.v(-0.35, Math.cos(a) * rx, Math.sin(a) * rz)); tuft(r, c, add(add(c, o, 1.5 + (k % 2) * 0.6), E.u, 0.4), 0.55, E.f, k % 2 ? M.indigoHi : M.indigo, M.indigo, 0.2); }
  // кисточка и подшёрсток
  for (let k = -1; k <= 1; k++) tuft(r, on(1.04, HP - k * 0.12, -0.1), add(on(1.04, HP - k * 0.12, -0.1), E.v(-0.7 - droop, -k * 0.9 + s * flick * 2, 1), 2.9 - Math.abs(k) * 0.8), 0.62, E.f, k ? M.indigoHi : M.indigo, M.indigo, 0.35);
  for (let k = 0; k < 7; k++) { const y = (k - 3) * 0.75; tuft(r, E.p(0.4, y * 0.9, 0.9 + Math.abs(y) * 0.25), E.p(1.3, y * 1.7, 5.6 - Math.abs(y) * 0.7), 0.5, E.f, k % 2 ? M.creamHi : M.cream, M.creamDk, 0.25); }
  if (s > 0) { r.tag = 'серьга'; const c = on(1.02, -0.35, 0.5); hoop(r, add(c, E.u, -0.7), E.f, E.u, 1.0, 0.2, (k) => (k % 4 === 1 ? M.gold : M.goldDk), 12); const d = add(c, E.u, -2.1); r.line(add(c, E.u, -1.6), d, G.gold[3], 0.1, 0.4, 0.3); star(r, add(d, [0, 0.3, -0.7]), 1.0, M.gold, flick * 4); }
  j['ear' + (s < 0 ? 'L' : 'R')] = E.p(-0.6, 0, 17);
}
/** Звезда лицом к зрителю. */
function star(r: Rig, c: V3, R: number, m: Mat, spin = 0): void { const P = (k: number): V3 => { const a = spin + (k / 10) * TAU, q = k % 2 ? R * 0.45 : R; return add(add(c, SX, Math.sin(a) * q), SZ, Math.cos(a) * q); }, mid = add(c, [0, 0.3, 0]); for (let k = 0; k < 10; k++) r.poly([mid, P(k), P(k + 1)], { ...m, bias: k % 2 ? 0.25 : -0.05 }, 0.4); }

// ——— голова ———
interface Face { blink: number; lid: number; smile: number; mouth: number; lookX: number; lookY: number; cheek: number; wide: number }
function head(r: Rig, Hd: F3, j: J, p: Face): void {
  const H = (x: number, y: number, z: number) => Hd.p(x, y, z), open = sat(p.mouth); r.tag = 'голова';
  const K = ([[-6.9, 0.7, 1.2, 1.2, 1.2, 2], [-6.0, 0.7, 4.4, 4.2, 4.0, 2], [-3.4, 0.7, 7.2, 6.5, 6.0, 2.1], [-0.2, 0.5, 8.3, 7.4, 6.8, 2.15], [2.6, 0.1, 7.9, 6.9, 6.5, 2.2], [4.7, -0.5, 6.6, 5.7, 5.6, 2.2], [6.2, -1.5, 4.7, 3.7, 3.9, 2.2], [7.5, -2.3, 3.4, 2.2, 2.6, 2.2], [8.7, -2.6, 2.5, 1.5, 1.8, 2.2], [9.4, -2.6, 1.3, 0.9, 1.0, 2]] as number[][]).map(([x, z, w, u, d, e]) => ({ c: H(x, 0, z), s: Hd.s, f: Hd.u, w, a: u, b: d, e }));
  const S = hide(r, K, { n: 30, m: 32, cap0: true, cap1: true, bump: (t, a) => { const m = (a0: number, tt: number, rt: number, ra: number, h: number) => lump(t, a, tt, a0, rt, ra, h) + lump(t, a, tt, Math.PI - a0, rt, ra, h); return m(-0.3, 0.52, 0.1, 0.45, 0.08 + 0.05 * p.cheek) + m(-0.25, 0.83, 0.07, 0.6, 0.16) + lump(t, a, 0.74, HP, 0.06, 0.3, -0.1); },
    mat: (t, a) => { const y = fold(a), z = (hash(Math.floor(t * 32), Math.floor(a * 5), 3) - 0.5) * 0.16; return t > 0.66 && y < 1.0 - (t - 0.66) * 1.2 + z ? M.cream : t > 0.4 && y < -0.1 + (t - 0.4) * 1.1 + z ? M.cream : t < 0.12 ? M.furDk : M.fur; } });
  // затылок, макушка, чуб
  for (let q = 0; q < 3; q++) for (let k = 0; k < 8; k++) { const y = (k - 3.5) * 1.5; tuft(r, H(-5.2 - q * 0.5 + Math.abs(y) * 0.28, y, 4.4 - q * 2.6 - Math.abs(y) * 0.2), H(-7.6 - q * 0.5, y * 1.18, 1.7 - q * 2.8 - Math.abs(y) * 0.2), 0.75, Hd.v(-1, 0, 0.4), (k + q) % 2 ? M.furHi : M.lock, M.lockDk, 0.3); }
  if (dream < 0.9) for (let k = 0; k < 7; k++) { const y = (k - 3) * 0.95; tuft(r, H(1.4 - Math.abs(y) * 0.3, y, 7.0 - Math.abs(y) * 0.1), H(-1.4 - (k % 2) * 0.9, y * 1.5, 10.4 - Math.abs(y) * 0.65), 0.72, Hd.v(0.3, 0, 1), k % 2 ? M.furHi : M.lock, M.lockDk, 0.45); }
  for (let k = -1; k <= 1; k++) tuft(r, H(4.0, k * 1.0, 6.0), H(7.2, k * 1.5 + 0.5, 7.4 - Math.abs(k) * 1.1), 0.62, Hd.v(0.2, 0, 1), k ? M.lock : M.furHi, M.lockDk, -0.35);
  // щёки: три яруса прядей
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let k = 0; k < 7; k++) { const b = H(3.6 - k * 0.72 - q * 0.4, s * (6.2 + q * 0.3 + Math.sin(k * 0.5) * 0.8), -0.6 - q * 1.35 - k * 0.32), l = 2.2 + q * 0.3 + hash(k, q) * 0.9 + p.cheek * 0.6; tuft(r, b, add(b, norm(Hd.v(-0.5 - k * 0.06, s * (0.95 - q * 0.12), -0.42 - k * 0.09 - q * 0.12 + p.cheek * 0.1)), l), 0.62, Hd.v(0.5, s * 0.3, 0.8), q === 0 ? (k % 2 ? M.furHi : M.lock) : (k + q) % 2 ? M.creamHi : M.cream, q === 0 ? M.lockDk : M.creamDk, 0.35); }
  // румянец
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) r.line(H(6.0 - k * 0.6, s * (4.5 + k * 0.62), -2.6), H(5.8 - k * 0.6, s * (4.5 + k * 0.62), -3.4), M.nose.T[2], 0, 0.7, 0.4);
  // нос, усы, рот
  r.tag = 'нос'; r.ell(Hd, [9.35, 0, -1.55], [0.95, 1.35, 0.95], M.nose); for (const s of [-1, 1]) r.dot(H(10.1, s * 0.55, -1.75), M.nose.T[0], 0, 0.34, 0.5);
  r.tag = 'губы'; const L = M.creamDk.T[0]; wire(r, [H(10.0, 0, -2.4), H(9.7, 0, -3.1)], L, 0, 0.36, 0.5); for (const s of [-1, 1]) { const u = p.smile * (s > 0 ? 1 : 0.7); wire(r, [H(9.7, 0, -3.1), H(9.2, s * 1.3, -3.75), H(8.2, s * 2.5, -3.5 + u * 0.4), H(6.9, s * 3.55, -3.1 + u * 0.9), H(6.2, s * 4.0, -2.6 + u * 1.3)], L, 0, 0.4, 0.75); for (let k = 0; k < 5; k++) r.dot(S(0.86 - (k % 3) * 0.035, s > 0 ? -0.25 - (k >> 1) * 0.28 : Math.PI + 0.25 + (k >> 1) * 0.28, 0.1).p, M.creamDk.T[1], 0, 0.3, 0.4); }
  if (open > 0.1) { r.tag = 'рот'; const J1 = Hd.at(6.8, 0, -4.6 - 1.5 * open).pitch(0.12 + open * 0.3); r.ell(J1, [0, 0, -0.5], [2.3, 2.1 + 0.4 * open, 0.95], M.cream); const C = Hd.at(8.15, 0, -4.0 - open * 1.0); r.ell(C, [0, 0, 0], [1.1, 1.25 + 0.75 * open, 0.35 + 1.4 * open], M.mouth); r.ell(C, [0.45, 0, -0.75 * open - 0.1], [0.85, 0.85 + 0.35 * open, 0.25 + 0.5 * open], M.tongue); }
  r.tag = 'зубы'; for (const s of [-1, 1]) { const z = -3.2, l = 1.25; r.poly([H(9.45, s * 0.06, z), H(9.35, s * 0.86, z - 0.1), H(9.2, s * 0.78, z - l), H(9.3, s * 0.1, z - l - 0.08)], M.tooth, 1.1); }
  r.tag = 'усы'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) wire(r, [H(8.0 - k * 0.3, s * 2.5, -2.2 - k * 0.42), H(7.4 - k * 0.4, s * (5.6 + k * 0.2), -1.7 - k * 0.95 + p.cheek * 0.3), H(6.4 - k * 0.6, s * (9.6 + (k % 2)), -1.9 - k * 1.7 + p.cheek * 0.7)], [240, 230, 255], 0.15, 0.24, 0.6);
  // глаза
  for (const s of [-1, 1]) {
    const e = Hd.at(5.55, s * 3.75, 1.35).turn(s * 0.46).pitch(-0.06), Q = (y: number, z: number, x = 1.3) => e.p(x, s * y, z), shut = p.blink > 0.5, lid = shut ? 1 : sat(p.lid), rw = 3.15 + p.wide * 0.25, rh = 3.45 + p.wide * 0.35; r.tag = 'глаз' + (s < 0 ? 'Л' : 'П');
    r.ell(e, [-0.25, 0, 0], [1.05, rw + 0.72, rh + 0.7], M.ring);
    r.ell(e, [0.3, 0, 0], [1.1, rw, rh], eye(s, p.lookX, p.lookY, p.wide, lid));
    if (lid > 0.02) { const lv = shut ? -1.1 : 1 - 2 * lid, z = rh * Math.max(-1, lv), hw = rw * Math.sqrt(Math.max(0, 1 - lv * lv)); r.ell(e, [0.4, 0, 0], [1.17, rw + 0.14, rh + 0.14], M.lid, (q) => q[2] < lv); wire(r, [Q(-1.7, rh * 0.72, 1.0), Q(0, rh * 0.86, 1.05), Q(1.7, rh * 0.7, 1.0)], M.lockDk.T[1], 0, 0.34, 0.6);
      if (!shut) wire(r, [Q(-hw, z - 0.05, 0.9), Q(-hw * 0.5, z - 0.18), Q(0, z - 0.24, 1.55), Q(hw * 0.5, z - 0.16), Q(hw, z + 0.05, 0.9)], INK, 0, 0.62, 0.9); }
    if (shut) { const up = p.smile > 0.8 ? 1 : -1; wire(r, [Q(-2.5, -0.5 * up - 0.3, 1.1), Q(-1.2, 0.45 * up - 0.3, 1.45), Q(0, 0.75 * up - 0.3, 1.6), Q(1.2, 0.45 * up - 0.3, 1.45), Q(2.6, -0.6 * up - 0.3, 1.0)], INK, 0, 0.6, 0.9); }
    // ресницы и бровь
    const lz = shut ? -0.6 : Math.min(rh * 0.72, rh * (1 - 2 * lid)); for (let k = 0; k < 3; k++) wire(r, [Q(2.35 - k * 0.6 + (shut ? 0.2 : 0), lz + k * 0.3, 0.95), Q(3.9 - k * 0.7, lz + 0.8 + k * 0.62, 0.6)], INK, 0, 0.42, 0.9);
    wire(r, [Q(-1.7, rh + 1.35 + p.wide * 0.5, 0.3), Q(0.2, rh + 1.75 + p.wide * 0.8, 0.2), Q(2.2, rh + 1.1 + p.wide * 0.6, -0.4)], M.indigo.T[1], 0, 0.75, 0.9);
    j[s > 0 ? 'eyeR' : 'eyeL'] = Q(0, 0, 1);
  }
  // месяц на лбу
  r.tag = 'месяц'; const C = Hd.at(6.55, 0, 4.6).pitch(-0.62), mm = dream > 0.5 ? M.moon : M.gold; crescent(r, (y, z) => C.p(0.1, y, z), 1.55, 0.72, mm, 0.5, 0.6);
  r.hull('голова', H(-1.4, 0, 0.8), H(1.6, 0, 0.3), 6.3, 6.1); r.hull('голова', H(4, 0, -1.5), H(8.2, 0, -2.6), 4.0, 1.9);
  j.nose = H(10.2, 0, -1.5); j.mouth = H(9.4, 0, -3.8); j.crown = H(0, 0, 7.8); j.head = H(0, 0, 0);
}
function crescent(r: Rig, at: (y: number, z: number) => V3, R: number, w: number, m: Mat, turn: number, bias: number): void { const n = 12, P = (k: number, i: number): V3 => { const a = turn + Math.PI * (0.2 + (1.6 * k) / n), q = Math.sin((Math.PI * k) / n) * w, d = i ? R * (1 - q) + 0.02 : R; return at(Math.cos(a) * d, Math.sin(a) * d); }; for (let k = 0; k < n; k++) r.poly([P(k, 0), P(k + 1, 0), P(k + 1, 1), P(k, 1)], m, bias); }

/** Невидимка: в темноте видны одни глаза — моргают, косятся, переглядываются с луной. */
function eyesOnly(r: Rig, Hd: F3, lx: number, shut: number): void {
  for (const s of [-1, 1]) { const e = Hd.at(5.55, s * 3.75, 1.35).turn(s * 0.46).pitch(-0.06), rh = 3.5 * (1 - shut); r.tag = 'глаз'; if (rh < 0.5) { wire(r, [e.p(1.1, -2.6, 0.2), e.p(1.4, -1.2, -0.5), e.p(1.5, 0, -0.7), e.p(1.4, 1.2, -0.5), e.p(1, 2.6, 0.2)], hex('#ffd850'), 0.8, 0.6, 0.9); continue; } r.ell(e, [-0.2, 0, 0], [1.0, 3.7, rh + 0.5], M.ring); r.ell(e, [0.3, 0, 0], [1.1, 3.2, rh], { ...eye(s, lx, 0, 0.6, 0), glow: 0.95 }); }
}
// ——— ночной колпак второй формы ———
const PUFF = (n: number, seed: number) => Array.from({ length: n }, (_, i) => curl(i % 3 === 0 ? M.woolHi : i % 3 === 1 ? M.wool : M.woolDk, i % 2 ? 1 : -1, hash(i, seed)));
const BRIM = PUFF(20, 3), SLIP = PUFF(18, 5), FLEECE = PUFF(26, 9);
function nightcap(r: Rig, Hd: F3, k: number, sway: number, droop: number, t: number, j: J): void {
  if (k < 0.03) return; const C = Hd.at(-0.6, 0, 6.2), w = sway + 0.14 * Math.sin(t * 1.9), Z = ([[0, 0, -0.8, 5.3], [0.2, 0, 2.2, 4.5], [0.6, 0.3 + w * 0.3, 5.0, 3.5], [1.6, 1.8 + w * 0.7, 7.2, 2.7], [3.2, 4.2 + w * 1.2, 7.4 - droop * 0.5, 2.0], [4.6, 6.8 + w * 1.7, 5.4 - droop * 0.8, 1.45], [5.2, 8.4 + w * 2, 2.2 - droop, 0.95], [5.4, 8.9 + w * 2.1, 0.2 - droop, 0.6]] as number[][]); r.tag = 'колпак';
  hide(r, chain(Z.map(([x, y, z]) => C.p(x * k, y * k, z * k)), Z.map(([, , , R], i) => { const q = R * k * (1 + (i % 2 ? 0.05 : -0.03)); return [q, q, q]; }), Hd.s), { n: 20, m: 30, cap1: true, bump: (u, a) => 0.05 * Math.sin(a * 3 + u * 14) * smooth(0.1, 0.4, u), mat: CAP });
  r.tag = 'опушка'; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + 0.1; r.ball(Hd.p(-0.8 + Math.cos(a) * 5.5 * k, Math.sin(a) * 5.7 * k, 5.6 + 0.35 * Math.cos(a) * -1 + 0.25 * Math.sin(i * 2.6)), (1.35 + 0.3 * hash(i, 4)) * k, BRIM[i]); }
  r.tag = 'помпон'; const tip = C.p(5.5 * k, (9.0 + w * 2.1) * k, (-1.6 - droop) * k); r.ell(new F3(tip, [0, 1, 0], [1, 0, 0], [0, 0, 1]), [0, 0, 0], [1.9 * k, 1.9 * k, 1.9 * k], MOON); for (let n = 0; n < 3; n++) { const a = t * 3.1 + (n * TAU) / 3; r.dot(add(tip, Hd.v(Math.cos(a) * 3.1 * k, Math.sin(a) * 3.1 * k, 0.8 * Math.sin(a * 2))), n ? SPARK : WHITE, 0.9, 0.5); } j.capTip = tip;
}

// ——— туловище ———
function torso(r: Rig, B: F3, puff: number, j: J): Surf {
  r.tag = 'тело'; const q = 1 + puff * 0.1, K = ([[-4.0, -1.0, 2.2, 2.2, 2.5], [-2.6, -0.9, 4.7, 4.2, 4.5], [0.2, -0.4, 6.2, 5.2, 5.4], [3.4, 0.1, 6.25 * q, 5.7 * q, 5.3], [6.6, 0.4, 5.6 * q, 5.4 * q, 4.8], [9.4, 0.5, 4.8 * q, 4.5 * q, 4.3], [11.8, 0.5, 4.3, 3.8, 3.9], [13.8, 0.6, 3.6, 3.2, 3.3], [15.6, 1.0, 3.1, 2.9, 2.9]] as number[][]).map(([z, x, w, a, b]) => ({ c: B.p(x, 0, z), s: B.s, f: B.f, w, a, b, e: 2.1 }));
  const S = hide(r, K, { n: 30, m: 30, cap0: true, mat: (t, a) => { const w = Math.abs(a - HP), z = (hash(Math.floor(t * 30), a > HP ? 5 : 6) - 0.5) * 0.24, b = Math.abs(a - Math.PI - HP); if (w < (t < 0.8 ? 0.62 + 0.42 * Math.sin(t * 3.2) : 0.95) + z && t > 0.07) return M.cream; for (const k of [-0.62, 0, 0.62]) if (Math.abs(a - Math.PI - HP - k) < 0.13 && t > 0.12) return M.indigo; void b; return M.fur; } });
  r.tag = 'шерсть'; for (let i = 0; i < 11; i++) for (let k = 0; k < 9; k++) { const h = hash(i, k, 7); if (h < 0.3) continue; const c = S(0.9 - i * 0.075, Math.PI + 0.15 + ((k + (i % 2) * 0.5) / 9) * (Math.PI - 0.2), 0), l = 1.5 + h * 1.2; tuft(r, c.p, add(add(c.p, c.d, -l), c.n, 0.5 + h * 0.4), 0.5, c.n, h > 0.7 ? M.furHi : M.lock, M.lockDk, 0.25); }
  // граница живота: пряди заходят на светлое
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = 0.78 - i * 0.075, c = S(u, HP - s * (0.78 + 0.42 * Math.sin(u * 3.2)), 0), l = 1.6 + hash(i, s + 3) * 0.8; tuft(r, c.p, add(add(add(c.p, c.d, -l), c.n, 0.45), B.s, -s * 0.5), 0.52, c.n, i % 2 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) { const h = hash(i, k, 17); if (h < 0.45) continue; const c = S(0.62 - i * 0.1, HP + (k - 2) * 0.22 + (i % 2) * 0.1, 0); tuft(r, c.p, add(add(c.p, c.d, -1.3 - h * 0.5), c.n, 0.25), 0.42, c.n, M.creamHi, M.creamDk, 0.2, 0.3); }
  // манишка: три яруса
  for (let q2 = 2; q2 >= 0; q2--) for (let k = 0; k < 8 - q2; k++) { const u = (k / (7 - q2)) * 2 - 1, c = S(0.95 - q2 * 0.055, HP - u * (0.95 - q2 * 0.12), 0.1 + (2 - q2) * 0.14), l = 2.6 + hash(k, q2, 5) * 1.1 - Math.abs(u) * 0.6; tuft(r, c.p, add(c.p, norm(add(add(mul(B.u, -1), c.n, 0.4), B.s, u * 0.3)), l), 0.62, c.n, (k + q2) % 2 ? M.creamHi : M.cream, M.creamDk, 0.4); }
  r.hull('тело', B.p(-0.6, 0, 0.6), B.p(0.1, 0, 5), 4.8, 4.9); r.hull('тело', B.p(0.4, 0, 7), B.p(0.6, 0, 12.5), 4.5, 3.4);
  j.chest = B.p(3.0, 0, 9.8); return S;
}

// ——— руки ———
function hand(r: Rig, P: F3, s: number, curlK: number, fan: number, N: string): void {
  r.tag = 'кисть' + N; hide(r, ([[-0.5, 1.0, 0.92, 0.9], [0.4, 1.25, 0.86, 0.86], [1.3, 1.5, 0.76, 0.76], [2.0, 1.34, 0.55, 0.62]] as number[][]).map(([x, w, u, d]) => ({ c: P.p(x, 0, 0), s: P.s, f: P.u, w, a: u, b: d, e: 2.4 })), { n: 14, m: 7, cap1: true, mat: (_t, a) => (Math.sin(a) < -0.5 ? M.pad : M.creamHi) });
  r.ell(P, [1.15, 0, -0.55], [0.8, 0.85, 0.35], M.pad);
  for (let k = 0; k < 3; k++) { const y = (k - 1) * 0.98, sp = (k - 1) * fan * 0.34, d0 = -0.14 * (1 - curlK) + curlK * 1.35, d1 = d0 + 0.2 + curlK * 1.5, d = (a: number): V3 => norm(P.v(Math.cos(a) * Math.cos(sp), Math.sin(sp), -Math.sin(a))), a = P.p(1.85 - Math.abs(k - 1) * 0.12, y, 0.05), b = add(a, d(d0), 1.15), c = add(b, d(d1), 0.92); r.tag = 'палец' + N; r.cap(a, b, 0.58, 0.54, M.creamHi); r.cap(b, c, 0.55, 0.46, M.creamHi); r.ball(add(c, d(d1 + HP), 0.12), 0.38, M.pad); talon(r, add(c, d(d1), 0.3), d(d1 + 0.2), d(d1 + HP), 0.55, 0.2, M.claw); }
  const th = (x: number, y: number, z: number): V3 => P.p(x, -s * y, z), a = th(0.4, 1.1, -0.15), b = mixV(th(1.2, 1.95, -0.1), th(1.45, 1.45, -1.0), curlK), c = mixV(th(2.0, 2.25, -0.2), th(2.25, 0.55, -1.45), curlK); r.tag = 'палец' + N; r.cap(a, b, 0.6, 0.54, M.creamHi); r.cap(b, c, 0.54, 0.44, M.creamHi);
}
interface Grip { d: V3; k: number }
function arm(r: Rig, B: F3, s: number, goal: V3, j: J, fist: number, grip: Grip | undefined, shun: { c: V3; R: number }[], caps: Cap[]): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', A = B.p(0.9, s * 4.5, 12.1), l1 = 5.4, l2 = 4.5; let pole = B.v(-0.6, s * 0.8, -0.9);
  { const u = norm(sub(goal, A)), p0 = norm(add(pole, u, -dot(pole, u))), q0 = cross(u, p0); let sw = 0, an = 0; for (let i = -6; i <= 6; i++) { const a = i * 0.26, p = add(mul(p0, Math.cos(a)), q0, Math.sin(a)), E = ik(A, goal, l1, l2 + 1, p); let cost = Math.abs(a) * 0.35 + Math.max(0, 1.4 - E[2]) * 2; for (const o of shun) cost += bite(add(A, sub(E, A), 0.35), E, o.c, o.R + 1.3) + bite(E, goal, o.c, o.R + 1.2); const w = Math.exp(-cost * 3.2); sw += w; an += w * a; } an /= sw || 1; pole = add(mul(p0, Math.cos(an)), q0, Math.sin(an)); }
  let E = ik(A, goal, l1, l2 + 1, pole), W!: F3, wr!: V3; const c = sat(fist);
  for (let q = 0; q < 2; q++) {
    const d = norm(sub(goal, E)), up = sat(dot(d, norm(B.u))), ref = add(add(mul(norm(B.s), s * 0.75), norm(B.u), 0.75 * (1 - up)), norm(B.f), -0.95 * up); let f = d, sd = norm(cross(ref, f));
    if (grip && grip.k > 0) { const g = dot(grip.d, sd) < 0 ? mul(grip.d, -1) : grip.d, an = clamp(Math.atan2(dot(g, d), dot(g, sd)), -0.95, 0.95) * grip.k, tw = clamp(Math.atan2(dot(g, cross(d, sd)), Math.hypot(dot(g, sd), dot(g, d))), -1.25, 1.25) * grip.k, cs = Math.cos(an), sn = Math.sin(an), s1 = add(mul(sd, cs), d, sn); f = add(mul(d, cs), sd, -sn); const u1 = cross(f, s1); sd = norm(add(mul(s1, Math.cos(tw)), u1, Math.sin(tw))); }
    W = new F3([0, 0, 0], f, sd, norm(cross(f, sd))); wr = add(add(goal, W.f, -mix(1.3, 1.85, c)), W.u, 0.8 * c); E = ik(A, wr, l1, l2, pole);
  }
  if (wr[2] < 1.1) { wr = [wr[0], wr[1], 1.1]; E = ik(A, wr, l1, l2, pole); }
  const fd = norm(sub(wr, E)); wr = add(E, fd, l2); W = new F3(wr, W.f, W.s, W.u);
  const ud = norm(sub(E, A)), front = norm(add(B.f, B.s, s * 0.25)); r.tag = 'рука' + N;
  const S = hide(r, bone([add(A, ud, -1.6), add(A, ud, 0.1), mixV(A, E, 0.4), mixV(A, E, 0.75), add(E, ud, 0.4)], [[0.9, 0.9, 0.9], [2.0, 2.05, 2.1], [1.8, 1.8, 1.9], [1.5, 1.55, 1.5], [1.2, 1.2, 1.2]], front), { n: 16, m: 12, cap0: true, cap1: true, mat: M.fur }), F = hide(r, bone([add(E, fd, -0.6), mixV(E, wr, 0.25), mixV(E, wr, 0.65), add(wr, fd, 0.25)], [[1.15, 1.15, 1.2], [1.6, 1.55, 1.6], [1.4, 1.3, 1.35], [1.1, 0.92, 0.95]], add(W.u, front, 0.2)), { n: 16, m: 10, cap0: true, mat: (t) => (t > 0.66 ? M.cream : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const h = hash(k, i, s + 2); if (h < 0.3) continue; const q = S(0.3 + i * 0.2, (k / 6) * TAU + i * 0.4, 0); tuft(r, q.p, add(add(q.p, q.d, 1.2 + h * 0.8), q.n, 0.4), 0.48, q.n, h > 0.68 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let k = 0; k < 9; k++) { const q = F(0.5 + (k % 2) * 0.12, (k / 9) * TAU, 0); tuft(r, q.p, add(add(q.p, q.d, 1.5), q.n, 0.45), 0.46, q.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.25); }
  { const o = norm(sub(E, mixV(A, wr, 0.5))); for (let k = -1; k <= 1; k++) tuft(r, add(E, cross(o, ud), k * 0.6), add(add(E, o, 1.9 - Math.abs(k) * 0.5), ud, -0.8), 0.5, o, k ? M.lock : M.furHi, M.lockDk, 0.2); }
  r.hull('рука' + N, A, E, 1.5, 1.1); r.hull('рука' + N, E, wr, 1.15, 0.9); r.hull('кисть' + N, W.p(0.3, 0, 0), W.p(1.4, 0, 0), 0.8);
  hand(r, W, s, c, clamp(0.6 - fist, 0, 1.4), N); caps.push({ a: A, b: E, R: 2.3 }, { a: E, b: wr, R: 2.0 }, { a: wr, b: W.p(2.4, 0, 0), R: 1.9 });
  j['shoulder' + n] = A; j['elbow' + n] = E; j['hand' + n] = W.p(mix(1.3, 1.85, c), 0, -0.8 * c); j['back' + n] = W.u;
}
// ——— ноги тушканчика ———
function leg(r: Rig, B: F3, s: number, heel: V3, toe: V3, j: J, cloud: number, caps: Cap[]): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', hip = B.p(0.2, s * 3.3, -0.2), knee = ik(hip, heel, 6.7, 7.0, B.v(1, s * 0.28, 0.12)), low = (1.15 - heel[2]) / 7.4; if (toe[2] < low) { const h = Math.hypot(toe[0], toe[1]) || 1, w = Math.sqrt(1 - low * low) / h; toe = [toe[0] * w, toe[1] * w, low]; }
  r.tag = 'нога' + N; const S = hide(r, chain([add(hip, B.u, 1.9), mixV(hip, knee, 0.2), mixV(hip, knee, 0.62), knee, mixV(knee, heel, 0.38), mixV(knee, heel, 0.8), heel], [[2.0, 2.2, 2.4], [3.3, 3.5, 3.6], [2.9, 3.0, 2.7], [1.95, 2.0, 1.7], [1.7, 1.4, 1.9], [1.15, 1.05, 1.2], [1.1, 1.1, 1.35]], mul(B.s, s)), { n: 20, m: 26, cap0: true, cap1: true, mat: (t, a) => (t > 0.86 ? M.furDk : Math.sin(a) < -0.75 && t > 0.6 ? M.furDk : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) { const h = hash(i, k, 20 + s); if (h < 0.35) continue; const q = S(0.14 + i * 0.075, (k / 9) * TAU + (i % 2) * 0.35, 0), l = 1.5 + h * 1.1; tuft(r, q.p, add(add(q.p, norm(add(q.d, B.u, -0.7)), l), q.n, 0.45), 0.52, q.n, h > 0.72 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let k = 0; k < 4; k++) { const q = S(0.64 + k * 0.07, -HP, 0); tuft(r, q.p, add(add(q.p, q.d, 1.2), q.n, 0.9), 0.46, q.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.2); }
  // длинная ступня: шкура сверху, светлая щётка снизу
  const T = norm(toe), sd = norm(cross([0, 0, 1], T)), up = cross(T, sd), at = (x: number, y: number, z: number): V3 => add(add(add(heel, T, x), sd, y), up, z); r.tag = 'стопа' + N;
  const Z = hide(r, ([[-1.1, 0.75, 0.9, 0.8], [0.2, 1.25, 1.25, 1.05], [2.6, 1.2, 1.15, 0.95], [5.0, 1.45, 1.05, 0.9], [6.7, 1.85, 0.95, 0.85], [7.7, 1.6, 0.7, 0.7]] as number[][]).map(([x, w, u, d]) => ({ c: at(x, 0, 0.05), s: sd, f: up, w, a: u, b: d, e: 2.3 })), { n: 16, m: 14, cap0: true, cap1: true, mat: (t, a) => (Math.sin(a) < -0.35 ? M.creamHi : t > 0.72 ? M.cream : M.fur) });
  if (cloud < 0.6) for (const y of [-1, 1]) for (let k = 0; k < 6; k++) { const q = Z(0.2 + k * 0.12, y > 0 ? -0.25 : Math.PI + 0.25, 0); tuft(r, q.p, add(add(q.p, T, -0.9), add(mul(sd, y * 0.8), up, -0.35)), 0.42, q.n, k % 2 ? M.creamHi : M.cream, M.creamDk, 0.1); }
  for (let k = 0; k < 3; k++) { const y = k - 1, d = norm(add(T, sd, y * 0.26)), a = at(7.0, y * 1.05, 0.1), b = add(a, d, 1.5), c = add(b, d, 0.75); r.tag = 'палецН' + N; r.cap(a, b, 0.78, 0.74, M.creamHi); r.ball(b, 0.78, M.creamHi); r.ell(new F3(c, d, cross(up, d), up), [-0.1, 0, -0.42], [0.55, 0.45, 0.28], M.pad); talon(r, add(c, up, 0.02), d, mul(up, -1), 0.9, 0.26, M.claw); }
  if (cloud > 0.03) { r.tag = 'облако' + N; SLIP.forEach((m, i) => { const a = (i % 6) / 6 * TAU, x = Math.floor(i / 6) * 2.0 + 0.1, R = (1.25 + 0.35 * hash(i, 8)) * cloud, p = at(x + 0.4 * Math.cos(i), Math.cos(a) * 1.25, Math.sin(a) * 0.95 + 0.4); r.ball([p[0], p[1], Math.max(p[2], R * 0.86)], R, m); }); }
  r.hull('нога' + N, hip, knee, 2.7, 1.6); r.hull('нога' + N, knee, heel, 1.4, 1.0); r.hull('нога' + N, at(0.4, 0, 0.15), at(6.6, 0, 0.15), 0.9);
  caps.push({ a: hip, b: knee, R: 3.7 }); j['knee' + n] = knee; j['heel' + n] = heel; j['foot' + n] = at(6.8, 0, 0);
}
// ——— хвост ———
function tail(r: Rig, F: F3, base: V3, sway: number, lag: number, cu: number, spin: number, j: J): void {
  const w = (k: number) => (sway + lag * k) * k, T = (x: number, y: number, z: number, k: number): V3 => add(base, F.v(x, y + w(k) * 6, z)), P = [base, T(-4.6, 0.6, -4.6, 0.12), T(-10.6, 2.2, -9.4 + cu * 2, 0.3), T(-17.2, 3.4, -8.4 + cu * 4, 0.48), T(-22, 4.2, -3 + cu * 6, 0.64), T(-23.6 + cu * 4, 4.6, 4.4 + cu * 5, 0.8), T(-21.4 + cu * 6, 4.2, 11 + cu * 3, 1)], n = 17, Q = Array.from({ length: n }, (_, i) => { const q = spline(P, i / (n - 1)); return [q[0], q[1], Math.max(q[2], 1.55 - (0.75 * i) / n)] as V3; }); r.tag = 'хвост';
  const S = hide(r, chain(Q, Q.map((_, i) => { const R = 1.7 - (0.85 * i) / (n - 1); return [R, R, R]; }), F.s), { n: 12, m: 44, cap0: true, mat: (t) => (t > 0.74 && Math.floor(t * 40) % 3 ? M.indigo : t > 0.74 ? M.furHi : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) { const h = hash(i, k, 40); if (h < 0.45) continue; const q = S(0.05 + i * 0.029, (k / 4) * TAU + h * 2, 0); tuft(r, q.p, add(add(q.p, q.d, 1.3 + h), q.n, 0.45), 0.4, q.n, h > 0.8 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let i = 1; i + 1 < n; i++) r.hull('хвост', Q[i], Q[i + 1], 1.5 - (0.8 * i) / n);
  const tip = Q[n - 1], c = add(tip, [0.6, 0, 2.8]); r.tag = 'луна хвоста'; const day = 1 - sat(dream * 1.6 - 0.3), full = sat(dream * 1.6 - 0.6);
  if (day > 0.05) { // месяц: гладкий рожок из света, по спинке — огненные пряди
    const a0 = -0.5 + cu, arc = Array.from({ length: 11 }, (_, i) => { const a = a0 + Math.PI * (0.16 + (1.68 * i) / 10); return { a, p: add(add(c, SX, Math.cos(a) * 3.1 * day), SZ, Math.sin(a) * 3.1 * day) }; }); hide(r, chain(arc.map((q) => q.p), arc.map((_, i) => { const q = (0.12 + 1.35 * Math.sin((Math.PI * i) / 10)) * day; return [q, q * 0.9, q * 0.9]; }), [0, 1, 0]), { n: 12, m: 22, mat: M.moon });
    for (let k = 0; k < 11; k++) { const a = a0 + Math.PI * (0.28 + (1.44 * k) / 10), o: V3 = [Math.cos(a), 0, Math.sin(a)], b = add(c, o, (3.1 + 0.95 * Math.sin((Math.PI * k) / 10)) * day); tuft(r, b, add(add(b, o, (0.9 + 1.7 * Math.sin((Math.PI * k) / 10)) * day), cross(o, [0, 1, 0]), 0.7), 0.55 * day, [0, 1, 0], k % 2 ? M.sand : M.sandDk, M.sandDk, 0.3); } }
  if (full > 0.05) { r.ell(new F3(c, [0, 1, 0], [1, 0, 0], [0, 0, 1]), [0, 0, 0], [3.9 * full, 3.9 * full, 3.9 * full], MOON); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + spin, R = (k % 2 ? 5.4 : 6.2) * full, p = add(add(c, SX, Math.cos(a) * R), SZ, Math.sin(a) * R); if (k % 2) r.dot(p, STAR, 0.9, 0.45); else for (const v of [SX, SZ]) r.line(add(p, v, -0.55), add(p, v, 0.55), WHITE, 0.95, 0.3, 0.26); } }
  j.tailTip = c;
}

// ——— плащ, капюшон, ремень, мешочек ———
const CC = 24, CR = 13;
function cape(r: Rig, B: F3, flare: number, lift: number, lag: V3, wave: number, caps: Cap[], j: J): void {
  if (r.dry || r.thin) return; const back = mul(B.f, -1), push = (p: V3, v: number): V3 => { for (const c of caps) { const q = near(p, c), d = sub(p, q), l = len(d), R = c.R; if (l < R) { const o = norm(add(add(mul(d, 1 / (l || 1)), back, 0.9), B.u, 0.15 * (1 - v))); p = add(q, o, R); } } return p; };
  const at = (u: number, v: number): V3 => { const a = (u - 0.5) * 2 * mix(1.95, 2.0, v), sh = smooth(0, 0.2, v), rx = 3.1 + 2.0 * sh + (3.4 + flare) * v, ry = 4.1 + 3.4 * sh + (5.4 + flare) * v, fo = Math.sin(a * 6.5 + 0.6) * (0.12 + 0.62 * v) + Math.sin(a * 3 + wave) * 0.3 * v, z = 15.2 - 1.1 * smooth(0, 0.14, v) - 11.9 * v + lift * v; const p = add(B.p(-0.7 - Math.cos(a) * (rx + fo), Math.sin(a) * (ry + fo), z), lag, v * v); return [p[0], p[1], Math.max(p[2], 0.5)]; };
  let P = Array.from({ length: CR }, (_, i) => Array.from({ length: CC + 1 }, (_, k) => push(at(k / CC, i / (CR - 1)), i / (CR - 1))));
  for (let q = 0; q < 2; q++) P = P.map((row, i) => row.map((p, k) => { if (!i) return p; const L = row[Math.max(0, k - 1)], R = row[Math.min(CC, k + 1)], U = P[i - 1][k], D = P[Math.min(CR - 1, i + 1)][k]; return push(mixV(p, [(L[0] + R[0] + U[0] + D[0]) / 4, (L[1] + R[1] + U[1] + D[1]) / 4, (L[2] + R[2] + U[2] + D[2]) / 4], 0.45), i / (CR - 1)); }));
  r.tag = 'плащ'; sheet(r, P, CLOTH, LINING, (i, k) => [(k / CC) * 6.4, (i / (CR - 1)) * 3.1], 1);
  // золотой кант и кисточки по подолу
  const B0 = P[CR - 1]; for (let k = 0; k < CC; k++) r.cap(B0[k], B0[k + 1], 0.3, 0.3, HEM); for (const k of [0, CC]) for (let i = 0; i + 1 < CR; i++) r.cap(P[i][k], P[i + 1][k], 0.24, 0.24, HEM); for (const k of [0, CC]) { const a = B0[k]; r.ball(add(a, [0, 0, -0.5]), 0.6, M.gold); for (let q = -1; q <= 1; q++) r.line(add(a, [0, 0, -0.9]), add(add(a, [0, 0, -2.3]), B.s, q * 0.4), G.gold[q ? 2 : 3], 0, 0.4, 0.4); }
  void j;
}
function gear(r: Rig, B: F3, S: Surf, bob: number, lit: number, t: number, j: J): void {
  // капюшон валиком за шеей, опушка воротника
  r.tag = 'капюшон'; const H = [[2.6, -4.7, 14.0, 0.9], [0.4, -5.2, 15.2, 1.5], [-2.6, -4.2, 15.9, 2.1], [-4.9, 0, 15.6, 2.7], [-2.6, 4.2, 15.9, 2.1], [0.4, 5.2, 15.2, 1.5], [2.6, 4.7, 14.0, 0.9]]; hide(r, chain(H.map(([x, y, z]) => B.p(x, y, z)), H.map(([, , , w]) => [w * 0.8, w, w]), B.u), { n: 14, m: 24, cap0: true, cap1: true, bump: (u, a) => 0.09 * Math.sin(u * 26 + a * 2), mat: HOOD });
  r.tag = 'воротник'; for (let q = 0; q < 2; q++) for (let k = 0; k < 11; k++) { const u = (k / 10) * 2 - 1, a = u * 1.32, b = B.p(0.6 + Math.cos(a) * 3.6 + q * 0.2, Math.sin(a) * 5.0, 14.9 - Math.cos(a) * 1.0 - q * 0.5); tuft(r, b, add(b, norm(B.v(Math.cos(a) * 0.75, Math.sin(a) * 0.8, -0.95 + q * 0.2)), 2.1 + hash(k, q, 9) * 0.7), 0.7, norm(B.v(Math.cos(a), Math.sin(a), 0.4)), (k + q) % 2 ? M.creamHi : M.cream, M.creamDk, 0.4); }
  // ремень точно по груди и животу
  const L: V3[][] = [[], [], []]; r.tag = 'ремень'; for (let i = 0; i <= 14; i++) { const k = i / 14, c = S(mix(0.87, 0.4, k), HP + mix(0.95, -1.2, k), 0.5), d = S(mix(0.87, 0.4, Math.min(1, k + 0.04)), HP + mix(0.95, -1.2, Math.min(1, k + 0.04)), 0.5), x = norm(cross(c.n, norm(sub(d.p, k > 0.97 ? S(mix(0.87, 0.4, k - 0.04), HP + mix(0.95, -1.2, k - 0.04), 0.5).p : c.p)))); L[0].push(add(c.p, x, -0.85)); L[1].push(add(c.p, c.n, 0.12)); L[2].push(add(c.p, x, 0.85)); } sheet(r, L, STRAP, STRAP, (i, k) => [k * 1.0, (i - 1) * 0.85], -1);
  { const c = S(0.68, HP + 0.12, 0.75), x = B.s, y = B.u; r.tag = 'пряжка'; for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.8, b = a + HP; r.cap(add(add(c.p, x, Math.cos(a) * 1.15), y, Math.sin(a) * 1.15), add(add(c.p, x, Math.cos(b) * 1.15), y, Math.sin(b) * 1.15), 0.26, 0.26, M.gold); } }
  // мешочек со снами: складки у горловины, светится изнутри
  const p = B.at(2.6, 6.9, 3.2 + bob); r.tag = 'мешочек'; hide(r, ([[-2.9, 0.9, 0.8], [-2.2, 2.0, 1.7], [-0.6, 2.7, 2.15], [1.0, 2.2, 1.8], [2.0, 1.25, 1.1], [2.6, 1.5, 1.35], [3.3, 1.95, 1.75]] as number[][]).map(([z, w, d]) => ({ c: p.p(0, 0, z), s: p.f, f: p.s, w, a: d, b: d })), { n: 20, m: 20, cap0: true, bump: (u, a) => 0.1 * Math.sin(a * 7) * smooth(0.35, 0.75, u) + 0.05 * Math.sin(a * 3 + 1), mat: (u) => (u > 0.86 ? M.leatherDk : M.leather), two: M.leatherDk });
  r.ell(p, [0, 0, 3.0], [1.5, 1.35, 0.5 + 0.35 * lit], M.sand); hoop(r, p.p(0, 0, 2.0), p.f, p.s, 1.42, 0.24, (k) => (k % 2 ? M.gold : M.goldDk), 14); for (const y of [-0.5, 0.6]) { const a = p.p(y, 1.45, 1.9), b = p.p(y * 2.2, 2.7, -0.2 - y * 0.4); wire(r, [a, p.p(y * 1.6, 2.5, 1.2), b], G.gold[2], 0, 0.36, 0.5); r.ball(b, 0.42, M.gold); } crescent(r, (y, z) => p.p(-y - 0.1, 2.5 - 0.13 * y * y, z - 0.9), 1.05, 0.6, M.gold, 0.5, 0.5);
  for (let k = 0; k < 4 + Math.round(5 * lit); k++) { const u = (t * 0.8 + k * 0.27) % 1; r.dot(p.p(Math.sin(k * 2.4) * (0.6 + u), Math.cos(k * 2.4) * (0.6 + u), 3.4 + u * (1.6 + 3.2 * lit)), k % 2 ? STAR : SPARK, 0.95, 0.55 * (1 - u) + 0.2); }
  // застёжка-полумесяц с цепочкой
  r.tag = 'застёжка'; const C = B.at(5.3, 0, 13.3).pitch(-0.35); r.ell(C, [-0.3, 0, 0], [0.5, 1.75, 1.75], M.goldDk); crescent(r, (y, z) => C.p(0.35, y, z), 1.6, 0.66, M.gold, 0.6, 0.5); star(r, C.p(0.45, 0.35, 0.1), 0.72, M.moon); for (const s of [-1, 1]) wire(r, [C.p(0, s * 1.6, 0.3), B.p(4.7, s * 2.9, 13.5), B.p(3.2, s * 4.4, 14.3)], G.gold[2], 0, 0.45, 0.8);
  r.hull('мешочек', p.p(0, 0, -1.2), p.p(0, 0, 0.8), 1.7, 1.4); j.pouch = p.p(0, 0, 3.4);
}

// ——— зонт ———
const GORE = [0, 1].map((o) => Array.from({ length: 8 }, (_, i) => gore(i, o)));
function umbrella(r: Rig, h: V3, dir: V3, side: V3, open: number, spin: number, j: J): void {
  const u = norm(dir), s1 = norm(add(side, u, -dot(side, u))), w1 = cross(u, s1), L = 25 + 5 * open, up = (k: number): V3 => add(h, u, k); r.tag = 'рукоять';
  // крюк, накладка, кольца, древко
  const C = add(up(-2.8), s1, 1.9); let p = up(-2.8); for (let k = 1; k <= 9; k++) { const a = Math.PI + (Math.PI * 1.08 * k) / 9, q = add(add(C, s1, Math.cos(a) * 1.9), u, Math.sin(a) * 1.9); r.cap(p, q, 0.62, 0.6, M.wood); p = q; } r.ball(p, 0.74, M.gold); r.cap(up(-2.8), up(2.2), 0.62, 0.6, M.wood); for (const k of [-2.6, 2.2]) r.cap(up(k), up(k + 0.55), 0.74, 0.74, M.gold);
  r.tag = 'зонт'; r.cap(up(2.7), up(L - 1), 0.4, 0.34, M.goldDk); const slide = L - 1.4 - mix(9.6, 4.6, open); r.cap(up(slide - 0.7), up(slide + 0.7), 0.7, 0.6, M.gold);
  const top = up(L - 1.4), R = 2.35 + 11.9 * open, drop = 10.8 - 5.9 * open, rib = (a: number): V3 => add(mul(s1, Math.cos(a)), w1, Math.sin(a)), pt = (a: number, v: number): V3 => { const q = v * 1.42, ro = Math.sin(q) / Math.sin(1.42), ho = (1 - Math.cos(q)) / (1 - Math.cos(1.42)), rc = 0.25 * (v > 0 ? 1 : 0) + 0.95 * Math.sin(Math.min(1, v * 1.25) * 1.75) - 0.35 * v * v, hc = v; return add(add(top, rib(a), R * mix(rc, ro, open)), u, -drop * mix(hc, ho, open)); };
  const sh = open > 0.35 ? 1 : 0, tips: V3[] = []; for (let i = 0; i < 8; i++) { const a = spin + (i / 8) * TAU, b = a + TAU / 8, nr = 8, nc = 6; tips.push(pt(a, 1)); const P = Array.from({ length: nr + 1 }, (_, q) => Array.from({ length: nc + 1 }, (_, k) => { const x = k / nc, m = 4 * x * (1 - x), v = Math.max(0.05, q / nr) * (1 - 0.13 * m * open * (q / nr) ** 2), c = mixV(pt(a, v), pt(b, v), x), ax = add(top, u, dot(sub(c, top), u)); return add(ax, sub(c, ax), 1 - 0.16 * m * (1 - open) * smooth(0, 0.3, v) + 0.05 * m * open * Math.sin(v * 3)); }));
    sheet(r, P, GORE[sh][i], UNDER, (q, k) => [(k / nc) * 2 - 1, q / nr], -1); const wr = Array.from({ length: 7 }, (_, q) => pt(a, q / 6)); wire(r, wr, G.gold[2], 0, 0.34, 0.25); if (open > 0.3) wire(r, [up(slide), pt(a, 0.62)], G.gold[1], 0, 0.3, 0.05); }
  for (const q of tips) r.ball(q, 0.5, M.gold);
  if (open < 0.3) { r.tag = 'завязка'; hoop(r, add(top, u, -drop * 0.66), s1, w1, R * 0.98, 0.34, (k) => (k % 4 ? M.gold : M.goldDk), 14); const k = add(add(top, u, -drop * 0.66), s1, R * 0.98); star(r, add(k, [0, 0.4, 0]), 0.95, M.gold); }
  r.tag = 'маковка'; r.ell(new F3(top, u, s1, w1), [0.1, 0, 0], [0.7, 1.15, 1.15], M.gold); r.cap(top, add(top, u, 2.2), 0.42, 0.26, M.gold); star(r, add(top, u, 3.2), 1.55, dream > 0.5 ? M.moon : M.gold, spin * 0.2);
  // кисточка на крюке
  r.tag = 'кисточка'; const kx = add(p, [0, 0, -0.5]); r.line(p, add(kx, [0, 0, -1.2]), G.gold[2], 0, 0.3, 0.35); r.ball(add(kx, [0, 0, -1.4]), 0.45, M.gold); for (let q = -1; q <= 1; q++) r.line(add(kx, [0, 0, -1.6]), add(kx, [q * 0.5, 0, -3.1]), M.nose.T[q ? 1 : 2], 0, 0.3, 0.4);
  if (open < 0.3) r.hull('зонт', up(L - 10), up(L - 3), 1.6, 1.3); r.hull('рукоять', up(2.5), up(L - 12), 0.4); r.hull('рукоять', up(-2.6), up(2.4), 0.55);
  j.umbTop = add(top, u, 3.2); j.umbHandle = h; j.umbRim = tips[0]; j.umbHook = add(C, u, -1.9);
}
// ——— барашек ———
const BELL: Mat = M.gold;
function sheep(r: Rig, c: V3, face: V3, hop: number, blink: boolean, dizzy: boolean, k: number, t: number, air = false): void {
  const f = norm([face[0], face[1], 0]), S = new F3(add(c, [0, 0, hop]), f, [-f[1], f[0], 0], [0, 0, 1]).scale(1.35 * k); r.tag = 'барашек'; const q = 1.35 * k;
  for (let i = 0; i < 4; i++) { const y = i % 2 ? 1.15 : -1.15, x = i < 2 ? 1.4 : -1.3, sw = air ? Math.sin(t * 13 + i * 2.2) * 1.1 : Math.sin(hop * 1.6 + i * 2) * 0.35; r.cap(S.p(x, y, -1.2), S.p(x + sw, y, -2.8), 0.5 * q, 0.42 * q, M.face); r.cap(S.p(x + sw, y, -2.9), S.p(x + sw + 0.12, y, -3.3), 0.52 * q, 0.52 * q, M.hoof); }
  r.ell(S, [0, 0, 0], [2.7, 2.1, 1.9], M.woolDk); FLEECE.forEach((m, i) => { const a = i * 2.4, z = 1 - ((i + 0.5) / 26) * 1.75, h = Math.sqrt(Math.max(0, 1 - z * z)); r.ball(S.p(Math.cos(a) * h * 2.5 - 0.2, Math.sin(a) * h * 1.95, z * 1.75 + 0.2), (0.86 + 0.28 * hash(i, 2)) * q, m); });
  const H = S.at(2.9, 0, 0.9 + 0.1 * Math.sin(t * 5)).pitch(0.12), P = (x: number, y: number, z: number) => H.p(x, y, z); hide(r, ([[-0.9, 0.2, 0.9, 0.9], [0.1, 0.15, 1.12, 1.1], [1.1, -0.15, 0.9, 0.85], [1.8, -0.35, 0.62, 0.55]] as number[][]).map(([x, z, w, d]) => ({ c: P(x, 0, z), s: H.s, f: H.u, w: w * 1, a: d * 1, b: d })).map((o) => ({ ...o, w: o.w, a: o.a, b: o.b })), { n: 14, m: 8, cap1: true, mat: M.face });
  for (const s of [-1, 1]) { r.ell(H.at(-0.2, s * 1.55, 0.25).roll(s * 0.5), [0, 0, 0], [0.32, 0.85, 0.42], M.face); r.ell(H.at(-0.1, s * 1.6, 0.22).roll(s * 0.5), [0.16, 0, 0], [0.22, 0.6, 0.26], M.nose); let p = P(-0.5, s * 0.85, 0.85); for (let i = 1; i <= 7; i++) { const a = i * 0.85, z = P(-0.7 - Math.sin(a) * 0.72, s * (1.05 + i * 0.09), 0.75 + Math.cos(a) * 0.66 - 0.35); r.cap(p, z, (0.42 - i * 0.03) * q, (0.4 - i * 0.03) * q, i % 2 ? M.gold : M.goldDk); p = z; }
    const e = P(1.0, s * 0.62, 0.36); if (dizzy) { r.line(P(1.05, s * 0.4, 0.6), P(1.05, s * 0.85, 0.15), WHITE, 0.1, 0.6, 0.3); r.line(P(1.05, s * 0.85, 0.6), P(1.05, s * 0.4, 0.15), WHITE, 0.1, 0.6, 0.3); } else if (blink) r.line(P(1.05, s * 0.35, 0.3), P(0.95, s * 0.9, 0.35), WHITE, 0, 0.6, 0.35); else { r.ball(e, 0.42 * q, M.tooth); r.dot(P(1.4, s * 0.62, 0.36), INK, 0, 0.42, 0.6); } }
  for (let i = 0; i < 4; i++) r.ball(P(-0.35 + 0.2 * (i % 2), (i - 1.5) * 0.55, 1.1 + 0.15 * (i % 2)), 0.55 * q, FLEECE[i]); r.dot(P(2.05, 0, -0.2), M.nose.T[2], 0, 0.55, 0.4); r.tag = 'колокольчик'; r.ball(S.p(2.5, 0, -1.2), 0.5 * q, BELL);
}
/** Забор из песка снов: колья с резными верхушками, перекладины; растёт и осыпается. */
function fence(r: Rig, F0: F3, f: number, start: number, step: number, crumble: number, dust: number, j: J): void {
  const cr = sat((f - crumble) / 16), n = 5; r.tag = 'забор'; for (let i = 0; i < n; i++) { const g = sat((f - start - 4 - i * step) / 4), k = g * g * (3 - 2 * g) * (1 - cr) * (1 + 0.18 * Math.sin(Math.PI * g)), x = 1 + i * 3.6; if (k < 0.02) continue; const P = (a: number, y: number, z: number) => F0.p(8 + x - 9.4 + a, -27 + y, z * k), h = 9 + 0.7 * ((i * 37) % 3); for (const y of [-0.45, 0.45]) { const c = [P(-1.05, y, 0), P(1.05, y, 0), P(1.05, y, h - 1.6), P(0, y, h), P(-1.05, y, h - 1.6)]; r.poly(y > 0 ? c : [...c].reverse(), M.fence); }
    const e = [[-1.05, 0], [-1.05, h - 1.6], [0, h], [1.05, h - 1.6], [1.05, 0]]; for (let q = 0; q < 4; q++) r.poly([P(e[q][0], -0.45, e[q][1]), P(e[q][0], 0.45, e[q][1]), P(e[q + 1][0], 0.45, e[q + 1][1]), P(e[q + 1][0], -0.45, e[q + 1][1])], M.fenceDk); r.line(P(0.1, 0.5, 1), P(0.25, 0.5, h * 0.62), M.fenceDk.T[1], 0, 0.3, 0.3); if (i % 2 === 0) star(r, P(0, 0.75, h * 0.78), 0.8, M.moon); }
  const rail = sat((f - start - 4 - 2 * step - 2) / 8) * (1 - cr); if (rail > 0.05) for (const z of [2.8, 6.0]) { const a = F0.p(-1.6, -26.2, z * (1 - cr)), b = F0.p(-1.6 + 18 * rail, -26.2, (z + 0.3) * (1 - cr)); r.cap(a, b, 0.55, 0.55, M.fenceDk); for (let i = 0; i < n; i++) if (i / n < rail) r.ball(F0.p(-0.4 + i * 3.6, -25.6, (z + 0.1) * (1 - cr)), 0.36, M.gold); }
  void dust; r.hull('забор', F0.p(-0.4, -27, 1), F0.p(14, -27, 1), 0.8 * (rail > 0.5 ? 1 : 0.01)); j.fenceTop = F0.p(6.8, -27, 9);
}

/** Краденая звезда: пухлая, с пятью гранёными лучами. */
function loot(r: Rig, c: V3, out: V3, up: V3, R: number): void {
  const f = norm(out), s = norm(cross(up, f)), u = cross(f, s), P = (k: number, q: number, z: number): V3 => { const a = (k / 10) * TAU, d = (k % 2 ? 0.5 : 1) * q * R; return add(add(add(c, s, Math.sin(a) * d), u, Math.cos(a) * d), f, z * R); };
  for (let k = 0; k < 5; k++) { const t = P(k * 2, 0.86, 0), n = norm(sub(t, c)), w = cross(f, n); r.ell(new F3(add(c, n, R * 0.42), n, w, f), [0, 0, 0], [R * 0.56, R * 0.27, R * 0.24], M.moon); r.ball(t, R * 0.13, M.gold); } r.ell(new F3(c, u, s, f), [0, 0, 0], [R * 0.46, R * 0.46, R * 0.34], M.moon);
  for (const y of [-1, 1]) r.dot(add(add(add(c, s, y * R * 0.17), f, R * 0.35), u, R * 0.06), INK, 0, R * 0.07);
}
// ——— сборка ———
export const YAW = 1.0;
const PERIOD: Record<string, number> = { idle: 3, sleep: 3, 'idle-f2': 1.5 };
export interface Pose { r: Rig; front: Rig | null; still: Rig | null; j: J; dx: number; dy: number; sx: number; sy: number; flash: number; hidden: boolean; overAll: boolean; form: number; lids: number; zzz: number; shadow: boolean }
export interface Beat { fenceStart: number; postStep: number; crumble: number }
export function figure(sample: (a: string, t: number) => JointPose, anim: string, t: number, dry = false, thin = false, fb?: Beat): Pose {
  const A = sample(anim, t), get = (k: string) => A[k] ?? 0, C = clips[anim], D = C?.seconds ?? 2, period = C?.loop ? D : (PERIOD[anim] ?? 0), q = period ? (t * TAU) / period : 0;
  const cyc = (n: number) => Math.max(1, Math.round(D * n)), osc = (n: number, p = 0) => Math.sin((TAU * cyc(n) * t) / D + p) - Math.sin(p), turn = (n: number) => (TAU * cyc(n) * t) / D, prev = (f: number) => { const x = t - f / 24; return sample(anim, period ? ((x % period) + period) % period : Math.max(0, x)); }, of = (p: JointPose, k: string) => p[k] ?? 0;
  const mk = () => { const q = new Rig(); q.dry = dry; q.thin = thin; return q; }, r = mk(), j: J = {}, F0 = F3.yaw(YAW), F = F0.turn(get('yaw')), form = get('form'); r.face = F.f; look(form); const caps: Cap[] = [];
  const breath = period ? 0.35 * Math.sin(q) : 0, jump = get('jump'), tuck = sat(get('tuck')), Pp = get('pitch'), over = smooth(0.4, 1.5, Math.abs(Math.atan2(Math.sin(Pp), Math.cos(Pp)))) * (1 - Math.cos(Pp)) * 0.5, hz = HIP + get('lift') - get('crouch') + jump + breath + 19 * over, B = F.at(get('lean'), get('drift'), hz).pitch(Pp).roll(get('roll')).turn(get('twist')), tw = get('twist'), FT = tw ? F.at(get('lean'), get('drift'), 0).turn(tw).at(-get('lean'), -get('drift'), 0) : F, aim = (k: string, rest: V3): V3 => { const g = goalAt(A, k, toLocal(FT, rest)); return g ? FT.p(...g) : rest; };
  const hidden = get('hidden') > 0.5, L2 = prev(2), L3 = prev(3), L4 = prev(4), jl = (p: JointPose) => of(p, 'jump') + of(p, 'lift') - of(p, 'crouch'), clock = t; let front: Rig | null = null, still: Rig | null = null;
  if (!hidden) {
    for (const s of [-1, 1]) { const n = s < 0 ? 'L' : 'R', T8 = 7, ph = (t * 24) / T8 + (s > 0 ? 0.5 : 0), k0 = Math.floor(ph), Y = (k: number) => of(sample(anim, Math.min(D, Math.max(0, ((k + 0.5 - (s > 0 ? 0.5 : 0)) * T8) / 24))), 'yaw'), own = get('own') > 0.5, y0 = period || own ? get('yaw') : Y(k0 - 1), y1 = period || own ? y0 : Y(k0), u = smooth(0, 0.6, ph - k0), Q = F0.turn(y0 + (y1 - y0) * u), G = tw ? Q.turn(tw) : Q, stand = add(G.p(-2.6, s * 4.0, 1.5), [0, 0, 1], Math.min(2.6, Math.abs(y1 - y0) * 16) * Math.sin(Math.PI * u))/* поворот: переступает, а не едет юзом */
        , air = add(stand, FT.v(1.2 * tuck, 0, jump * 0.92 + 2.2 * tuck)), pk = ((Pp % TAU) + TAU) % TAU, flip = sat((pk - 0.8) / 0.8) * sat((5.9 - pk) / 0.8), heel = aim('foot' + n, mixV(mixV(stand, air, sat(jump / 2 + tuck)), B.p(5.4, s * 4.0, -5.0), flip)), pt = sat(tuck * 0.9 + get('point')); leg(r, B, s, heel, norm(mixV((get('aim_foot' + n) ? G.turn(get('aim_foot' + n)) : G).v(1, s * 0.1, -0.13 - 1.1 * pt), B.v(1, s * 0.1, -0.3), flip)), j, dream, caps); }
    const S = torso(r, B, get('puff'), j), Hd = B.at(1.6, 0, 19.2).turn(0.32 + get('gaze')).roll(get('tilt')).pitch(get('nod'));
    tail(r, F.pitch(Pp).roll(get('roll')).turn(tw), B.p(-4.6, 0, 0.6), 0.12 * osc(0.33) + get('tailSway'), of(L4, 'tailSway') - get('tailSway') + 0.5 * (of(L4, 'twist') - tw) + 0.05 * (jl(L4) - jl(A)), get('tailCurl') - 0.25 * tuck, turn(0.5), j);
    r.tag = 'шея'; hide(r, [{ c: B.p(0.7, 0, 13), s: B.s, f: B.f, w: 3.6, a: 3.3, b: 3.4 }, { c: B.p(0.8, 0, 14.6), s: B.s, f: B.f, w: 3.4, a: 3.1, b: 3.2 }, { c: Hd.p(-0.4, 0, -4.6), s: Hd.s, f: Hd.f, w: 3.8, a: 3.6, b: 3.6 }], { n: 16, m: 7, mat: (_t, a) => (Math.sin(a) > 0.4 ? M.cream : M.fur) });
    const sl = 0.13 + get('lid'); head(r, Hd, j, { blink: Math.max(get('blink'), period && ((q % TAU) + TAU) % TAU > 5.95 ? 1 : 0), lid: get('wide') > 0.3 ? sat(sl - get('wide')) : sat(sl - 0.13 * dream), smile: get('smile') + 0.35, mouth: get('mouth'), lookX: get('lookX'), lookY: get('lookY'), cheek: get('cheek') + 0.4 * osc(0.33), wide: get('wide') });
    for (const s of [-1, 1]) { const pk = 0.9 * over + (s < 0 ? get('earL') : get('earR')) + (of(L2, 'nod') - get('nod')) * 0.8 + 0.25 * tuck, dr = dream > 0 ? Math.max(pk, -1 + 0.8 * dream) : pk; ear(r, Hd, s, dr, s * ((of(L2, 'gaze') - get('gaze')) * 1.4 + 0.05 * osc(0.5, s)), j); }
    nightcap(r, Hd, dream, (of(L2, 'gaze') - get('gaze')) * 1.4 + 0.5 * (of(L2, 'twist') - tw) - get('tilt') * 2, clamp(0.35 * (jl(A) - jl(L2)) + (get('nod') - of(L2, 'nod')) * 1.5, -1, 1.6), clock, j);
    // руки: лапа обходит голову, вторая ложится на древко, если держит зонт обеими
    const outHead = (p: V3): V3 => { for (let i = 0; i < 3; i++) for (const [c, R] of [[Hd.at(1.0, 0, 0.3), [9.0, 9.9, 9.0]], [Hd.at(6.6, 0, -2.9), [5.2, 5.0, 4.6]]] as [F3, V3][]) { const d = sub(p, c.o), l: V3 = [dot(d, c.f), dot(d, c.s), dot(d, c.u)], k = Math.hypot(l[0] / R[0], l[1] / R[1], l[2] / R[2]); if (k < 1) p = add(p, d, 1 / Math.max(k, 0.2) - 1); } return p; };
    let gR = outHead(aim('handR', B.p(4.8, 6.4, 6.6))), gL = outHead(aim('handL', B.p(6.0, -4.6, 8.0))); const held = get('umbFree') < 0.5 && get('umbNose') < 0.5, inR = get('umbInR') > 0.5, tf = -0.3 + get('umbF'), ts = -0.55 + get('umbS'), bs = held ? B : F, d = norm(bs.v(Math.sin(tf), Math.sin(ts) * Math.cos(tf), Math.cos(tf) * Math.cos(ts)));
    const shun = [{ c: Hd.p(0, 0, 0.3), R: 6.9 }, { c: Hd.p(6.2, 0, -2.6), R: 2.6 }], gr: Grip = { d, k: 1 }, two = held && (inR ? get('gripL') : get('gripR')) > 0.5 && Math.min(...[2, 4, 6].map((k) => len(sub(inR ? gL : gR, add(inR ? gR : gL, d, k))))) < 5.5;
    const armOf = (s: number, g: V3, grip: boolean) => arm(r, B, s, g, j, grip ? 1 : 0.15 + (s > 0 ? get('gripR') * 0.55 + get('pinch') * 0.6 : get('gripL') * 0.55), grip ? gr : undefined, shun, caps);
    if (held) { armOf(inR ? 1 : -1, inR ? gR : gL, true); const h = inR ? j.handR : j.handL; if (two) armOf(inR ? -1 : 1, add(h, d, inR ? 4.6 : 4.9), true); else armOf(inR ? -1 : 1, inR ? gL : gR, false); } else { armOf(1, gR, false); armOf(-1, gL, false); }
    cape(r, B, get('flare') + dream * 0.9, 5 * sat((jl(L3) - jl(A)) * 0.4) + get('capeLift') + tuck * 2.4, F.v(-0.06 * (of(L3, 'dx') - get('dx')) - 2 * (of(L3, 'twist') - tw), 0.4 * osc(0.5), 0), turn(0.34), caps, j);
    const lit = sat(get('sand') + 0.3 * (0.5 + 0.5 * osc(1))); gear(r, B, S, 0.5 * sat(jl(L3) - jl(A)), lit, clock, j);
    if (get('pinch') > 0.02) { const a = add(j.handR, mul(j.backR, -0.2)), at = add(a, B.v(0.6, 0, 1.5)); r.tag = 'песок'; r.ball(at, 0.8 + 0.55 * get('pinch'), M.sand); for (let k = 0; k < 9; k++) { const u = k * 0.7 + t * 9; r.dot(add(at, B.v(Math.cos(u) * 1.9, Math.sin(u) * 1.9, 0.6 + (k % 3) * 0.9)), k % 2 ? SPARK : WHITE, 0.95, 0.4 + 0.25 * (k % 2)); } j.pinch = at; }
    if (get('loot') > 0.02) { const q = get('loot'), a = add(j.handR, B.v(1.3, -0.9 * q, 2.6 * q)); r.tag = 'звезда'; loot(r, a, B.v(1, 0.1, 0.15), B.u, 5.2 * q); j.loot = a; }
    const nose = get('umbNose') > 0.5, uz = get('umbZ'); let h = nose ? add(j.nose, d, 4.9) : held ? add(inR ? j.handR : j.handL, d, -get('umbSlide')) : F.p(get('umbX'), get('umbY'), uz - 14 * dream * sat((uz - 38) / 9));
    if (!held && !nose) for (let i = 0; i < 8; i++) { const c = Hd.p(-0.6, 0, 1), n = near(c, { a: add(h, d, -5), b: add(h, d, 28), R: 0 }), l = len(sub(c, n)); if (l >= 9.2) break; h = add(h, F.f, -(9.2 - l) * 0.8 - 0.1); } // парит за затылком, не сквозь голову
    umbrella(r, h, d, held || nose ? bs.f : F.v(-1, 0, 0), sat(get('umbOpen')) + Math.max(0, get('umbOpen') - 1) * 0.6, get('umbSpin') + (form > 0.5 ? turn(0.25) : 0), j);
    if (form > 0.01) { const ring = turn(1 / 3), rad = 16.5 + get('sheepR'), pch = j.pouch; for (let k = 0; k < 3; k++) { const a = ring + SHEEP[k], onR = F.p(Math.cos(a) * rad, Math.sin(a) * rad * 0.9, 4.7 + get('sheepZ')), w = sat(get('sj' + k)), u = sat(get('su' + k)), path = add(mixV(F0.p(8, -16, 0), F0.p(8, -38, 0), u), F0.v(0, 0, 4.7 + (get('sh' + k) || 1) * 11 * Math.sin(Math.PI * u))); let c = mixV(onR, path, w); const dir = w > 0.5 ? F0.v(0, -1, 0) : F.v(-Math.sin(a), Math.cos(a), 0), hop = 2.4 * Math.abs(Math.sin(turn(1.5) + k * 1.3)) * sat(form) * (1 - w), inn = get('in' + k), gone = anim === 'calm' ? inn : 0; let size = sat(anim === 'calm' ? 1 - gone * 0.85 : (form - 0.1) / 0.6); if (gone >= 1) continue; if (gone > 0) c = add(mixV(c, pch, gone), [0, 0, 12 * Math.sin(Math.PI * gone)]); if (anim === 'phase') c = add(c, F.v(0, 0, 20 * (1 - sat(form)))); if (size > 0.05) sheep(r, c, gone > 0 ? sub(pch, c) : dir, gone > 0 ? 0 : hop, Math.sin(t * 3 + k) > 0.92, get('dizzy' + k) > 0.5, size, t, w > 0.5 || (get('noShadow') > 0.5 && get('dy') < 0)); j['sheep' + k] = c; } }
    const blow = get('blow'); if (blow > 0.01) { front = mk(); front.tag = 'песок'; const m = j.mouth, sv = F.f; void sv; for (let i = 0; i < 110; i++) { const k = blow * 1.35 - (i % 16) * 0.05 - hash(i, 3) * 0.1; if (k <= 0 || k > 1) continue; const sp = 1.2 + 15 * k * k, a = i * 2.4, at = add(add(m, [2 * k, 6 + 62 * k * k, -4 * k - 9 * k * k]), [Math.cos(a) * sp * hash(i, 5), 0, Math.sin(a) * sp * 0.8 * hash(i, 6)]); if (i % 9 === 0) front.ball(at, 0.5 + 1.5 * k, M.sand); else if (i % 5 === 0) for (const v of [SX, SZ]) front.line(add(at, v, -0.6 - k), add(at, v, 0.6 + k), WHITE, 1, 0.3, 0.3); else front.dot(at, i % 2 ? G.sand[2] : G.sand[3], 0.95, 0.45 + 0.8 * k); } }
  }
  if (hidden && anim === 'trick') { const k = t * 24 - 112, dur = 30; if (k > 0 && k < dur) { const blink = (a: number, b: number) => (k > a && k < b ? Math.sin((Math.PI * (k - a)) / (b - a)) : 0); still = mk(); eyesOnly(still, F0.at(1.6, 0, HIP + 19.2).turn(0.32), k < 9 ? 0 : k < 14 ? -1.3 : k < 19 ? 1.3 : 0, clamp(Math.max(1 - k / 3, blink(5, 9), blink(18, 22), (k - 26) / 3))); } }
  if (anim === 'trick-f2' && fb && t * 24 > fb.fenceStart && t * 24 < fb.crumble + 18) { still = mk(); fence(still, F0, t * 24, fb.fenceStart, fb.postStep, fb.crumble, 0, j); }
  j.fence = F0.p(8, -27, 0); j.fenceNear = F0.p(17, -27, 0); j.fenceFar = F0.p(-1, -27, 0); j.body = B.p(0, 0, 7); j.head ??= B.p(1.6, 0, 19.2); j.chest ??= B.p(3, 0, 9.8); j.floor = F.p(0, 0, 0);
  return { r, front, still, j, dx: get('dx'), dy: get('dy'), sx: 1 + get('sx'), sy: 1 + get('sy'), flash: Math.min(1, get('flash')), hidden, overAll: get('overAll') > 0.5, form, lids: get('lids'), zzz: get('zzz'), shadow: get('noShadow') < 0.5 };
}
for (const n of ['road', 'road-hop', 'road-hop-f2', 'road-fly']) clips[n] = { seconds: 12 };
