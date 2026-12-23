// Раскат, повелитель грозы. Скелет, позы и трюки — от принятой картины, тело вылеплено заново: цельная шкура с
// мышцами, пряди, морда, пальцы, которые сжимаются вокруг древка. Единицы — «рост»: до бедра 14.5.
import { add, clamp, cross, dot, len, mix, mixV, norm, sub, type RGB, type V3 } from '../engine/all';
import { bone, hide, hoop, lump, mul, smooth, spark, spline, talon, TAU, tuft, wire, type Sec } from '../engine/body';
import { goalAt, hash, ik, mixc, toLocal, type JointPose } from '../engine/old';
import { F3, Rig, type Mat } from '../engine/rig';
import { clips, HIP } from './poses';
import { BLAZE, look, M, storm, vein, VEIN, WHITE, INK } from './skin';

type J = Record<string, V3>;
const VIO: RGB = [104, 58, 190];
const sat = (x: number) => clamp(x), HP = Math.PI / 2;
/** Сечения вдоль ломаной, ось вбок задана: для ног, хвоста. */
const chain = (P: V3[], R: [number, number, number][], side: V3): Sec[] => P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), s = norm(add(side, d, -dot(side, d))); return { c, s, f: cross(s, d), w: R[i][0], a: R[i][1], b: R[i][2] }; });
type Surf = (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 };
/** Жила: зигзаг по самой шкуре, тёмный ободок и светящаяся середина. */
function veinOn(r: Rig, S: Surf, t0: number, t1: number, a0: number, a1: number, seed: number, l: number, w = 0.42, n = 7, amp = 0.2): void {
  r.tag = 'жила'; const P: V3[] = []; for (let i = 0; i <= n; i++) { const k = i / n, z = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * amp * (0.6 + hash(i, seed) * 0.7); P.push(S(mix(t0, t1, k), mix(a0, a1, k) + z, 0.06).p); }
  wire(r, P, mixc([24, 30, 84], VIO, storm), 0.1, w * 1.7, 0.12); wire(r, P, vein(0.35 + 0.65 * l), 0.45 + 0.55 * l, w, 0.3);
}

// ——— голова ———
export interface Face { blink: number; lid: number; snarl: number; roar: number; lookX: number; lookY: number; wide: number; charge: number; t: number }
function ear(r: Rig, Hd: F3, s: number, back: number, flick: number, j: J): void {
  const N = s < 0 ? 'Л' : 'П', E = Hd.at(-1.5, s * 2.9, 3.0).turn(s * (0.34 + 0.2 * back) + flick).roll(s * (0.34 + 0.3 * back)).pitch(-1.02 - 0.5 * back); r.tag = 'ухо' + N;
  const K: Sec[] = ([[-0.6, 1.3, 0.9], [1.2, 1.75, 0.8], [3.6, 1.75, 0.6], [6.2, 1.15, 0.45], [8.6, 0.5, 0.3], [10.4, 0.06, 0.06]] as V3[]).map(([z, w, d], i) => ({ c: E.p(-0.05 * i * i * 0.4, 0, z), s: E.s, f: E.f, w, a: d * 0.35, b: d }));
  hide(r, K, { n: 12, m: 14, mat: (t, a) => (Math.sin(a) > 0.35 ? M.furDk : t > 0.72 ? M.furDk : M.fur) });
  // подшёрсток внутри уха
  for (let k = 0; k < 5; k++) { const y = (k - 2) * 0.42; tuft(r, E.p(0.3, y * 0.9, 1.0 + Math.abs(k - 2) * 0.3), E.p(0.55, y * 1.9, 4.2 - Math.abs(k - 2) * 0.5), 0.34, E.f, M.silver, M.silverDk, 0.1); }
  for (const q of [-1, 1]) tuft(r, E.p(-0.2, q * 0.5, 8.6), E.p(-0.9 - back, q * 0.9, 11.4), 0.4, E.v(0, q, 0), M.lock, M.lockDk);
  r.tag = 'серьга' + N; for (const [z, R] of [[2.9, 0.82], [4.7, 0.66]] as const) hoop(r, E.p(0.1, s * (1.72 - z * 0.03), z), E.f, E.u, R, 0.2, (k) => (k % 5 === 1 ? M.gold : M.goldDk), 10);
  j['ear' + (s < 0 ? 'L' : 'R')] = E.p(-0.2, 0, 9.6);
}
/** Рог: в грозе — гранёный хрусталь с веткой, в Буре — ветвистая молния вдвое выше. */
function horn(r: Rig, Hd: F3, s: number, k: number, charge: number, t: number, j: J): void {
  const N = s < 0 ? 'Л' : 'П', b = Hd.p(1.5, s * 2.05, 3.5), L = 8.6 + 4.6 * k, D = norm(Hd.v(-0.85 + 0.3 * k, s * (0.36 + 0.12 * k), 1)), sd = norm(cross(D, Hd.s)); r.tag = 'рог' + N;
  const pt = (u: number): V3 => add(add(b, D, L * u), Hd.v(-1, 0, 0.1), Math.sin(u * Math.PI) * (1.1 + 0.4 * k)); // лёгкий изгиб назад
  // гранёный ствол: пять граней, три яруса сколов
  const lay = [0, 0.16, 0.42, 0.7, 1], rad = [1.42, 1.32, 0.98, 0.6, 0.02].map((v) => v * (1 + 0.18 * k)); const ring = lay.map((u, i) => { const c = pt(u), n = 5; return Array.from({ length: n }, (_, q) => { const a = (q / n) * TAU + i * 0.32 + s * 0.4; return add(add(c, sd, Math.cos(a) * rad[i]), Hd.s, Math.sin(a) * rad[i]); }); });
  for (let i = 0; i + 1 < ring.length; i++) for (let q = 0; q < 5; q++) { const z = (q + 1) % 5; r.poly([ring[i][q], ring[i][z], ring[i + 1][q]], M.crystal); r.poly([ring[i][z], ring[i + 1][z], ring[i + 1][q]], M.crystal); }
  // золотой венец у корня
  hoop(r, add(b, D, 0.35), sd, Hd.s, 1.5, 0.3, (q) => (q % 3 ? M.goldDk : M.gold), 9);
  const br = (u: number, d: V3, l: number, w: number) => r.spike(pt(u), d, l, w, M.crystal, 4, 0.3); br(0.4, norm(add(mul(D, 0.62), Hd.s, s * 0.75)), 3.7 + 2.4 * k, 0.72); br(0.62, norm(add(mul(D, 0.8), Hd.f, 0.6)), 2.2 + 1.6 * k, 0.5);
  const c = vein(0.5 + 0.5 * charge); wire(r, [pt(0.05), pt(0.3), pt(0.55), pt(0.8)], c, 0.6 + 0.4 * charge, 0.42, 1.2);
  if (k > 0.02) { r.tag = 'молния'; const F: [number, V3, number][] = [[0.52, norm(add(mul(D, 0.45), Hd.s, s * 0.9)), 6], [0.7, norm(add(mul(D, 0.75), Hd.s, s * 0.55)), 5], [0.8, norm(add(mul(D, 0.8), Hd.s, -s * 0.4)), 3.6], [0.96, norm(add(D, Hd.s, s * 0.25)), 5]];
    F.forEach(([u, d, l], i) => { const a = pt(u), z = add(a, d, l * k), P = spark(a, z, 40 + i * 9 + s, 0.75 * k, 4, Hd.f); for (let q = 0; q + 1 < P.length; q++) r.cap(P[q], P[q + 1], 0.52 * k * (1 - q / 5), 0.52 * k * (1 - (q + 1) / 5), M.core); const f = spark(P[2], add(P[2], norm(add(d, Hd.s, s * 0.9)), 2.2 * k), Math.floor(t * 12) + i, 0.4, 3, Hd.f); wire(r, f, BLAZE[2], 1, 0.36, 0.4); }); }
  j['horn' + (s < 0 ? 'L' : 'R')] = pt(1);
}
function head(r: Rig, Hd: F3, j: J, p: Face): void {
  const H = (x: number, y: number, z: number) => Hd.p(x, y, z), sn = p.snarl, open = sat(p.roar + sn * 0.3); r.tag = 'голова';
  // череп и верхняя челюсть — одна лепка: [вперёд, высота середины, полуширина, вверх, вниз, угловатость]
  const K = ([[-4.7, 0.9, 0.8, 0.8, 0.8, 2], [-3.7, 0.9, 3.0, 2.7, 2.6, 2], [-1.6, 0.9, 4.15, 3.6, 3.4, 2.1], [0.7, 0.9, 4.35, 3.5, 3.5, 2.2], [2.5, 0.7, 3.75, 2.9, 3.0, 2.3], [3.9, 0.15, 2.75, 2.15, 2.2, 2.3], [5.3, -0.45, 2.15, 1.65, 1.35, 2.4], [7.2, -0.75, 1.85, 1.4, 1.05, 2.5], [8.8, -0.85, 1.5, 1.15, 0.9, 2.5], [9.7, -0.85, 0.9, 0.75, 0.6, 2.3]] as number[][]).map(([x, z, w, u, d, e]) => ({ c: H(x, 0, z), s: Hd.s, f: Hd.u, w, a: u, b: d, e }));
  const S = hide(r, K, { n: 26, m: 30, cap0: true, cap1: true,
    // надбровья, глазницы, скулы, вмятина переносицы, губные подушки
    bump: (t, a) => { const m = (a0: number, tt: number, rt: number, ra: number, h: number) => lump(t, a, tt, a0, rt, ra, h) + lump(t, a, tt, Math.PI - a0, rt, ra, h); return m(1.0, 0.475, 0.06, 0.34, 0.17) + m(0.42, 0.53, 0.045, 0.3, -0.13) + m(-0.25, 0.42, 0.09, 0.45, 0.13) + lump(t, a, 0.6, HP, 0.07, 0.35, -0.12) + m(-0.5, 0.82, 0.07, 0.5, 0.13 + sn * 0.1) + m(0.5, 0.74, 0.05, 0.4, sn * 0.1); },
    mat: (t, a) => { const v = Math.abs(a > Math.PI + HP ? a - TAU : a) , y = a > HP && a < Math.PI + HP ? Math.PI - a : a > Math.PI ? a - TAU : a; void v; if (t > 0.5 && y < 0.95 - (t - 0.5) * 0.5 + (hash(Math.floor(t * 30), 3) - 0.5) * 0.3) return M.silver; if (t > 0.36 && t <= 0.5 && y < 0.12) return M.silver; if (t > 0.6 && y > 1.05) return M.furDk; return M.fur; } });
  // шерсть скул: три яруса прядей назад и вниз, снизу серебро
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let k = 0; k < (q === 2 ? 4 : 6); k++) { const b = H(1.9 - k * 0.85 - q * 0.6, s * (3.7 + q * 0.25 + Math.sin(k * 0.6) * 0.3), 0.2 - q * 1.1 - k * 0.28), l = 1.9 + q * 0.35 + hash(k, q) * 0.8, fan = 0.35 + k * 0.13; tuft(r, b, add(b, norm(Hd.v(-0.35 - fan * 0.55, s * (0.42 + hash(q, k) * 0.2), -1.05 + fan * 0.55)), l), 0.5, Hd.v(0.1, s, 0.25), q === 2 ? M.silver : k % 2 ? M.furHi : M.lock, q === 2 ? M.silverDk : M.lockDk, 0.4, 0.3); }
  // загривок и чуб между рогами
  for (let q = 0; q < 2; q++) for (let k = 0; k < 7; k++) { const y = (k - 3) * 1.05; tuft(r, H(-2.2 - q * 1.6 + Math.abs(y) * 0.1, y, 4.1 - Math.abs(y) * 0.28 - q * 0.7), H(-5.9 - q * 1.2, y * 1.35, 4.5 - Math.abs(y) * 0.45 - q * 1.7), 0.72, Hd.v(-0.2, 0, 1), k % 2 ? M.furHi : M.lock, M.lockDk, 0.35); }
  for (let k = -2; k <= 2; k++) tuft(r, H(2.3 - Math.abs(k) * 0.25, k * 0.62, 3.5), H(-0.9 - Math.abs(k) * 0.3, k * 1.05, 6.6 - Math.abs(k) * 0.7), 0.55, Hd.v(0.6, 0, 1), k % 2 ? M.lock : M.furHi, M.lockDk, 0.3);
  // нос с ноздрями
  r.tag = 'нос'; r.ell(Hd, [9.75, 0, -0.35], [0.85, 1.12, 0.8], M.nose); for (const s of [-1, 1]) r.dot(H(10.35, s * 0.5, -0.5), INK, 0, 0.5, 0.5); r.dot(H(10.3, -0.35, 0.1), [150, 160, 190], 0, 0.42, 0.7);
  if (sn > 0.25) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) wire(r, [H(7.0 - k * 0.9, s * 0.5, 0.75 + k * 0.12), H(6.5 - k * 0.9, s * 1.45, 0.05 + k * 0.1)], M.silverDk.T[0], 0, 0.3, 0.6);
  // челюсть
  const U = Hd.at(1.6, 0, -2.1).pitch(open * 0.62 + 0.04); r.tag = 'челюсть';
  hide(r, ([[-1.2, -0.3, 2.3, 1.0, 1.2], [1.0, -0.35, 2.25, 0.75, 1.25], [3.6, -0.3, 1.65, 0.5, 1.0], [6.0, -0.2, 1.25, 0.42, 0.8], [7.4, -0.1, 0.62, 0.3, 0.45]] as number[][]).map(([x, z, w, u, d]) => ({ c: U.p(x, 0, z), s: U.s, f: U.u, w, a: u, b: d, e: 2.4 })), { n: 16, m: 14, cap1: true, mat: (_t, a) => (Math.sin(a) > 0.55 ? M.lip : M.silver) });
  for (let k = -1; k <= 1; k++) tuft(r, U.p(5.4 - Math.abs(k) * 1.2, k * 0.7, -0.9), U.p(4.0 - Math.abs(k) * 1.4, k * 1.0, -3.1 + Math.abs(k) * 0.6), 0.55, U.f, M.silverHi, M.silverDk, 0.2);
  if (open > 0.06) { r.tag = 'пасть'; r.ell(Hd.at(4.6, 0, -1.75 - open * 0.5).pitch(open * 0.3), [0, 0, 0], [3.9, 1.5, 0.35 + open * 1.0], M.mouth); r.ell(U, [3.7, 0, 0.42], [2.7, 0.95, 0.3], M.tongue); wire(r, [U.p(1.6, 0, 0.78), U.p(5.6, 0, 0.7)], M.tongue.T[0], 0, 0.28, 0.4); }
  // линия губ: уголок поднимается в оскале
  r.tag = 'губы'; for (const s of [-1, 1]) wire(r, [H(9.3, s * 0.55, -1.5), H(7.6, s * 1.5, -1.72 + sn * 0.35), H(5.6, s * 1.92, -1.72 + sn * 0.45), H(3.7, s * 2.35, -1.75 + sn * 0.6), H(2.6, s * 2.7, -1.3 + sn * 0.7)], M.lip.T[0], 0, 0.42, 0.55);
  // клыки: верхние видны всегда, остальные — в оскале
  r.tag = 'зубы'; for (const s of [-1, 1]) { talon(r, H(8.0, s * 1.25, -1.5 + sn * 0.2), Hd.v(0.12, 0, -1), Hd.v(-1, 0, 0), 1.5 + 0.7 * Math.max(sn, open), 0.34, M.fang); if (sn > 0.15 || open > 0.1) for (let k = 0; k < 4; k++) r.spike(H(6.9 - k * 0.85, s * (1.5 + k * 0.12), -1.45 + sn * 0.25), Hd.v(0, 0, -1), 0.75 + (k === 3 ? 0.3 : 0), 0.3, M.fang, 4, 0.7); if (open > 0.1) { talon(r, U.p(6.6, s * 0.85, 0.2), U.v(0.15, 0, 1), U.v(-1, 0, 0), 1.35, 0.3, M.fang); for (let k = 0; k < 3; k++) r.spike(U.p(5.4 - k * 0.9, s * (1.15 + k * 0.1), 0.3), U.v(0, 0, 1), 0.6, 0.26, M.fang, 4, 0.7); } }
  // глаза: чёрная глазница, раскалённая радужка, щель зрачка, тяжёлая бровь
  for (const s of [-1, 1]) {
    const N = s < 0 ? 'Л' : 'П', E = Hd.at(3.35, s * 2.62, 1.55).turn(s * 0.72).pitch(-0.12).roll(s * -0.3), P = (y: number, z: number, x = 0) => E.p(x, s * y, z); r.tag = 'глаз' + N; // y: к носу минус, к уху плюс
    const shut = p.blink > 0.5, h = shut ? 0.06 : 1 + p.wide * 0.4, lid = shut ? 1 : clamp(p.lid * 0.8 + sn * 0.12), alm = (k: number, up: number, dn: number, x: number): V3[] => [P(-1.75 * k, -0.42 * k, x), P(-1.0 * k, 0.3 * up, x), P(0, 0.78 * up, x), P(1.05 * k, 0.82 * up, x), P(1.95 * k, 0.55 * k, x), P(1.1 * k, -0.35 * dn, x), P(0, -0.72 * dn, x), P(-1.0 * k, -0.74 * dn, x)];
    r.poly(alm(1.22, 1.5, 1.35, 0.42), M.socket, 0.5);
    if (!shut) {
      const top = h * (1 - lid * 0.75); r.poly(alm(1, top, h, 0.5), M.eye, 0.75); const lx = p.lookX * 0.55 * s, lz = p.lookY * 0.25;
      if (storm < 0.6) r.poly([P(0.05 + lx, 0.75 * top + lz, 0.55), P(0.36 + lx, lz, 0.55), P(0.05 + lx, -0.7 * h + lz, 0.55), P(-0.26 + lx, lz, 0.55)], M.pupil, 0.95);
      r.dot(P(-0.42 + lx, 0.28 * top, 0.6), WHITE, 1, 0.5, 1.2); if (storm > 0.3) { r.tag = 'молния'; wire(r, spark(P(1.6, 0.4, 0.5), P(4.6 + Math.sin(p.t * 9) * 0.5, 2.2, -0.8), Math.floor(p.t * 12) + s, 0.4, 4, E.f), BLAZE[2], storm, 0.4, 0.8); }
    } else wire(r, [P(-1.7, -0.35, 0.5), P(0, -0.62, 0.55), P(1.7, 0.1, 0.5)], INK, 0, 0.45, 0.9);
    // бровь — козырёк из двух прядей, сходится к переносице
    r.tag = 'голова'; const bz = 1.15 - lid * 0.35 - sn * 0.12; r.poly([P(-2.1, bz - 1.0, 0.75), P(-0.2, bz + 0.05, 0.95), P(2.4, bz + 0.45, 0.5), P(2.9, bz + 1.2, 0.0), P(0.2, bz + 1.15, 0.2), P(-1.7, bz + 0.1, 0.3)], M.furHi, 0.6); wire(r, [P(-2.1, bz - 1.05, 0.78), P(-0.2, bz, 0.98), P(2.4, bz + 0.4, 0.52)], INK, 0, 0.4, 0.85);
    // «слеза» к пасти и жила на скуле
    wire(r, [P(-1.9, -0.6, 0.4), H(5.2, s * 1.75, 0.0), H(6.4, s * 1.7, -0.5)], M.lockDk.T[0], 0, 0.55, 0.5);
    veinOn(r, S, 0.44, 0.34, s > 0 ? -0.05 : Math.PI + 0.05, s > 0 ? -0.95 : Math.PI + 0.95, 11 + s, p.charge, 0.36, 5, 0.12);
    j[s > 0 ? 'eyeR' : 'eyeL'] = P(0, 0, 0.5);
    r.tag = 'усы'; for (let k = 0; k < 3; k++) wire(r, [H(7.6 - k * 0.5, s * 1.85, -0.9 - k * 0.15), H(6.6 - k * 0.7, s * (4.6 - k * 0.3), -0.7 - k * 0.8)], [205, 214, 236], 0, 0.2, 0.5);
  }
  r.hull('голова', H(-1.4, 0, 0.8), H(1.6, 0, 0.7), 3.6, 3.3); r.hull('голова', H(3, 0, 0), H(9, 0, -0.9), 2.4, 1.2);
  j.nose = H(10.5, 0, -0.4); j.mouth = H(7.8, 0, -2.4 - open); j.crown = H(0, 0, 4.8); j.head = H(0, 0, 0);
}

// ——— туловище ———
function torso(r: Rig, B: F3, breath: number, charge: number, j: J): void {
  r.tag = 'тело'; const q = 1 + breath * 0.035;
  const K = ([[-3.0, -1.0, 1.7, 1.4, 1.9], [-0.6, -0.8, 3.5, 2.3, 3.2], [1.6, -0.3, 3.75, 2.5, 3.0], [3.9, 0.1, 2.95, 2.2, 2.5], [6.0, 0.35, 3.15, 2.5, 2.8], [8.4, 0.65, 4.6 * q, 3.5 * q, 3.9], [10.8, 0.85, 5.45 * q, 4.2 * q, 4.6], [13.0, 0.9, 5.25 * q, 3.8 * q, 4.3], [15.0, 1.0, 3.7, 3.0, 3.4], [16.8, 1.3, 2.7, 2.5, 2.6]] as number[][]).map(([z, x, w, a, b]) => ({ c: B.p(x, 0, z), s: B.s, f: B.f, w, a, b, e: 2.2 }));
  const S = hide(r, K, { n: 32, m: 34, cap0: true,
    bump: (t, a) => { const m = (a0: number, tt: number, rt: number, ra: number, h: number) => lump(t, a, tt, a0, rt, ra, h) + lump(t, a, tt, Math.PI - a0, rt, ra, h); return m(1.02, 0.675, 0.085, 0.46, 0.2) + lump(t, a, 0.66, HP, 0.12, 0.13, -0.1) + m(1.27, 0.3, 0.036, 0.26, 0.13) + m(1.27, 0.385, 0.036, 0.26, 0.13) + m(1.27, 0.47, 0.036, 0.28, 0.12) + m(0.45, 0.5, 0.03, 0.3, 0.09) + m(0.4, 0.565, 0.03, 0.3, 0.09) + m(0.35, 0.63, 0.03, 0.3, 0.07) + m(-0.95, 0.74, 0.09, 0.45, 0.13) + lump(t, a, 0.6, -HP + TAU, 0.3, 0.16, -0.1); },
    mat: (t, a) => { const w = Math.abs(a - HP), z = (hash(Math.floor(t * 34), 5) - 0.5) * 0.12; return w < (t < 0.52 ? 0.5 + t * 0.25 : t > 0.86 ? 0.9 : 0) + z ? M.silver : M.fur; } });
  // пряди по спине и бокам, на бёдрах гуще
  r.tag = 'шерсть'; for (let i = 0; i < 15; i++) for (let k = 0; k < 9; k++) { const t = 0.92 - i * 0.058, a = Math.PI + 0.25 + ((k + (i % 2) * 0.5) / 9) * (Math.PI - 0.4) , h = hash(i, k, 7); if (h < 0.32) continue; const c = S(t, a, 0), l = 1.7 + h * 1.5; tuft(r, c.p, add(add(c.p, c.d, -l), c.n, 0.45 + h * 0.4), 0.44 + h * 0.16, c.n, h > 0.72 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const c = S(0.56 - i * 0.055, HP - s * (0.92 + (i % 2) * 0.12), 0), l = 1.8 + hash(i, s + 3) * 0.7; tuft(r, c.p, add(add(c.p, c.d, -l), c.n, 0.4), 0.5, c.n, i % 2 ? M.furHi : M.lock, M.lockDk, 0.25); }
  // знак на груди: молния в кольце, тёмная подложка, чтобы горел
  r.tag = 'знак'; const Z = B.at(5.5 + breath * 0.1, 0, 9.7), c = vein(0.4 + 0.6 * charge), g = 0.5 + 0.5 * charge, bow = (y: number) => -0.085 * y * y, ringP = (R: number, n = 22) => Array.from({ length: n + 1 }, (_, k) => { const y = Math.cos((k / n) * TAU) * R; return Z.p(bow(y), y, Math.sin((k / n) * TAU) * R); }); wire(r, ringP(2.35), M.lockDk.T[0], 0, 1.05, 1.0); wire(r, ringP(2.35), c, g, 0.46, 1.5);
  { const sg: Mat = { T: [c, c, c, c], glow: g }, q = (y: number, z: number, x = 0.25) => Z.p(x + bow(y), -y, z); for (const [k, m, h] of [[1.35, M.lockDk, 1.1], [1, sg, 1.6]] as [number, Mat, number][]) { r.poly([q(0.35 * k, 1.75 * k), q(1.05 * k, 1.75 * k), q(0.35 * k, 0.3 * k), q(-0.75 * k, 0.05 * k - (k - 1))], m, h); r.poly([q(1.0 * k, 0.42 * k), q(-0.55 * k, -1.95 * k), q(-0.1 * k, -0.22 * k), q(-0.75 * k, -0.15 * k), q(0.1, 0.45 * k)], m, h); } }
  // воротник: четыре яруса серебряных прядей от горла к груди
  r.tag = 'воротник'; for (let q = 3; q >= 0; q--) { const n = 13 - q; for (let k = 0; k < n; k++) { const u = (k / (n - 1)) * 2 - 1; if (Math.abs(u) > 0.93 && q > 0) continue; const c = S(0.985 - q * 0.052, HP - u * (1.5 - q * 0.16), 0.1 + (3 - q) * 0.14), h = hash(k, q, 5), l = 3.7 + h * 1.5 - Math.abs(u) * 0.8; tuft(r, c.p, add(add(c.p, norm(add(add(mul(B.u, -1), c.n, 0.36), B.s, u * 0.28)), l), B.f, 0.1), 0.62 + h * 0.16, c.n, Math.abs(u) > 0.72 ? (k % 2 ? M.furHi : M.lock) : (k + q) % 3 === 0 ? M.silver : M.silverHi, Math.abs(u) > 0.72 ? M.lockDk : M.silverDk, 0.4, 0.5); } }
  r.hull('тело', B.p(-0.4, 0, 0.4), B.p(0.3, 0, 6), 3.0, 2.6); r.hull('тело', B.p(0.6, 0, 8), B.p(0.8, 0, 13), 4.1, 3.9);
  j.chest = Z.p(0, 0, 0); j.sigil = Z.p(0.3, 0, 0);
}

// ——— руки ———
/** Кисть. W: вперёд — пальцы, вбок, вверх — тыльная сторона. curl: 0 раскрыта, 1 кулак. */
function hand(r: Rig, W: F3, s: number, curl: number, fan: number, charge: number, N: string): void {
  r.tag = 'кисть' + N; const P = W;
  const K = ([[-0.5, 0, 1.2, 1.05, 1.0], [0.5, 0.05, 1.5, 0.95, 0.95], [1.6, 0.1, 1.85, 0.85, 0.85], [2.5, 0, 1.72, 0.62, 0.7]] as number[][]).map(([x, z, w, u, d]) => ({ c: P.p(x, 0, z), s: P.s, f: P.u, w, a: u, b: d, e: 2.5 }));
  hide(r, K, { n: 16, m: 9, cap1: true, mat: (_t, a) => (Math.sin(a) < -0.5 ? M.pad : M.furDk), bump: (t, a) => 0.1 * Math.max(0, Math.cos((a - HP) * 5)) * smooth(0.5, 1, t) * (Math.sin(a) > 0 ? 1 : 0) });
  r.ell(P, [1.5, 0, -0.62], [0.95, 1.05, 0.42], M.pad);
  for (let k = 0; k < 3; k++) {
    const y = (k - 1) * 1.16, sp = (k - 1) * fan * 0.3, d0 = 0.14 * (1 - curl) * -1 + curl * 1.35, d1 = d0 + 0.18 + curl * 1.5, d2 = d1 + 0.35 + curl * 0.75, dir = (a: number): V3 => norm(P.v(Math.cos(a) * Math.cos(sp), Math.sin(sp), -Math.sin(a)));
    const a = P.p(2.35 - Math.abs(k - 1) * 0.12, y, 0.1), b = add(a, dir(d0), 1.35), c = add(b, dir(d1), 1.1), e = add(c, dir(d2), 0.35); r.tag = 'палец' + N;
    r.cap(a, b, 0.66, 0.6, M.furDk); r.cap(b, c, 0.62, 0.5, M.furDk); r.ball(b, 0.64, M.furHi); r.ball(add(c, dir(d2 + HP), 0.12), 0.42, M.pad);
    r.tag = 'коготь' + N; talon(r, e, dir(d2 - 0.25), dir(d2 + HP), 1.75, 0.38, M.claw);
  }
  // большой палец: в кулаке ложится поверх остальных
  const th = (x: number, y: number, z: number): V3 => P.p(x, -s * y, z), a = th(0.5, 1.35, -0.2), b = mixV(th(1.5, 2.35, -0.15), th(1.75, 1.75, -1.15), curl), c = mixV(th(2.5, 2.7, -0.3), th(2.75, 0.7, -1.75), curl); r.tag = 'палец' + N; r.cap(a, b, 0.72, 0.62, M.furDk); r.cap(b, c, 0.6, 0.46, M.furDk); r.ball(b, 0.62, M.furHi); r.tag = 'коготь' + N; talon(r, c, norm(sub(c, b)), P.v(0, 0, -1), 1.35, 0.33, M.claw);
}
interface Grip { d: V3; /** Насколько крепко держит. */ k: number }
function arm(r: Rig, B: F3, s: number, goal: V3, j: J, fist: number, charge: number, palm: number, grip?: Grip, shun: { c: V3; R: number }[] = []): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', A = B.p(1.0, s * 5.35, 13.7), l1 = 6.8, l2 = 5.5; let pole = B.v(-0.7, s * 0.75, -0.9);
  // локоть ищет место, где плечо и предплечье не входят в барабаны, морду и пол
  { const u = norm(sub(goal, A)), p0 = norm(add(pole, u, -dot(pole, u))), q0 = cross(u, p0); let sw = 0, an = 0; for (let i = -6; i <= 6; i++) { const a = i * 0.26, p = add(mul(p0, Math.cos(a)), q0, Math.sin(a)), E = ik(A, goal, l1, l2 + 1.4, p); let cost = Math.abs(a) * 0.35 + Math.max(0, 1.6 - E[2]) * 2; for (const o of shun) cost += bite(add(A, sub(E, A), 0.4), E, o.c, o.R + 1.5) + bite(E, add(goal, sub(goal, E), -0.12), o.c, o.R + 1.7); const w = Math.exp(-cost * 3.2); sw += w; an += w * a; } an /= sw || 1; pole = add(mul(p0, Math.cos(an)), q0, Math.sin(an)); }
  // куда смотрит кисть: продолжает предплечье; тыл ладони — наружу и вверх, у поднятой руки — назад
  let E = ik(A, goal, l1, l2 + 1.4, pole), W!: F3, wr!: V3;
  for (let q = 0; q < 2; q++) {
    const d = norm(sub(goal, E)), up = clamp(dot(d, norm(B.u))); let ref = add(add(mul(norm(B.s), s * 0.75), norm(B.u), 0.75 * (1 - up)), norm(B.f), -0.95 * up); if (palm) ref = norm(add(mul(norm(ref), 1 - palm), add(mul(norm(B.u), -1), norm(B.s), s * 0.3), palm));
    let f = d, sd = norm(cross(ref, f));
    if (grip && grip.k > 0) { // ось кулака идёт вдоль древка, но кисть не гнётся дальше, чем может
      const g = dot(grip.d, sd) < 0 ? mul(grip.d, -1) : grip.d; let an = Math.atan2(dot(g, d), dot(g, sd)), tw = Math.atan2(dot(g, cross(d, sd)), Math.hypot(dot(g, sd), dot(g, d))); an = clamp(an, -0.85, 0.85) * grip.k; tw = clamp(tw, -1.1, 1.1) * grip.k;
      const c = Math.cos(an), i = Math.sin(an), s1 = add(mul(sd, c), d, i); f = add(mul(d, c), sd, -i); const u1 = cross(f, s1); sd = norm(add(mul(s1, Math.cos(tw)), u1, Math.sin(tw)));
    }
    const u = norm(cross(f, sd)); W = new F3([0, 0, 0], f, sd, u); if (dot(u, ref) < 0 && !grip) W = new F3([0, 0, 0], f, mul(sd, -1), mul(u, -1));
    const c = clamp(fist); wr = add(add(goal, W.f, -mix(1.7, 2.3, c)), W.u, 0.95 * c); E = ik(A, wr, l1, l2, pole);
  }
  // у пола кисть ложится плашмя, а не уходит пальцами в камень
  { const z0 = Math.max(wr[2], 1.25), lo = (1.35 - z0) / 3.2, flat = sat((3.2 - z0) / 1.5); if (flat > 0 || W.f[2] < lo) { const h = Math.hypot(W.f[0], W.f[1]) || 1, fz = Math.max(W.f[2], lo), k = Math.sqrt(1 - fz * fz) / h, f: V3 = [W.f[0] * k, W.f[1] * k, fz], hz = norm(cross([0, 0, 1], f)), s0 = norm(add(W.s, f, -dot(W.s, f))), sd = norm(add(mul(s0, 1 - flat), hz, flat * (dot(s0, hz) < -0.6 ? -1 : 1))); W = new F3(W.o, f, sd, cross(f, sd)); wr = [wr[0], wr[1], z0]; E = ik(A, wr, l1, l2, pole); } }
  // не дотянулся — кисть едет за рукой, а не рука тянется
  const fd = norm(sub(wr, E)); wr = add(E, fd, l2); W = new F3(wr, W.f, W.s, W.u);
  const ud = norm(sub(E, A)), front = norm(add(B.f, mul(B.s, s), 0.25)); r.tag = 'рука' + N;
  const S = hide(r, bone([add(A, ud, -2.0), A, mixV(A, E, 0.32), mixV(A, E, 0.7), add(E, ud, 0.5)], [[0.9, 0.9, 0.9], [2.25, 2.3, 2.4], [2.1, 2.15, 2.25], [1.6, 1.75, 1.6], [1.25, 1.25, 1.3]], front), { n: 18, m: 16, cap0: true, cap1: true, bump: (t, a) => lump(t, a, 0.62, HP, 0.14, 0.7, 0.2) + lump(t, a, 0.55, HP + Math.PI, 0.16, 0.7, 0.16) + lump(t, a, 0.4, HP + 1.2, 0.05, 0.5, -0.08) + lump(t, a, 0.4, HP - 1.2, 0.05, 0.5, -0.08), mat: M.fur });
  const F = hide(r, bone([add(E, fd, -0.7), mixV(E, wr, 0.25), mixV(E, wr, 0.6), add(wr, fd, 0.2)], [[1.15, 1.2, 1.35], [1.75, 1.7, 1.75], [1.45, 1.4, 1.45], [1.12, 0.98, 1.0]], add(W.u, front, 0.2)), { n: 18, m: 14, cap0: true, mat: (t) => (t > 0.7 ? M.furDk : M.fur) });
  // шерсть локтя и плеча
  r.tag = 'шерсть'; const eo = norm(sub(E, mixV(A, wr, 0.5))); for (let k = -1; k <= 1; k++) tuft(r, add(E, cross(eo, ud), k * 0.7), add(add(E, eo, 2.1 - Math.abs(k) * 0.5), ud, -1.5 + k * 0.5), 0.55, eo, k ? M.lock : M.furHi, M.lockDk, 0.2);
  for (let k = 0; k < 7; k++) { const c = S(0.34 + (k % 3) * 0.09, (k / 7) * TAU, 0), l = 1.6 + hash(k, s + 2) * 0.8; tuft(r, c.p, add(add(c.p, c.d, l), c.n, 0.35), 0.55, c.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.25); }
  // наруч: сидит на той же оси, что предплечье, и толще его по всей длине
  r.tag = 'наруч' + N; const G = hide(r, bone([mixV(E, wr, 0.3), mixV(E, wr, 0.36), mixV(E, wr, 0.62), mixV(E, wr, 0.88), mixV(E, wr, 0.94)], [[2.2, 2.15, 2.2], [2.12, 2.05, 2.1], [1.85, 1.78, 1.85], [1.68, 1.55, 1.6], [1.8, 1.66, 1.7]], add(W.u, front, 0.2)), { n: 18, m: 12, mat: (t, a) => (t < 0.12 || t > 0.88 ? M.gold : Math.abs(((a / TAU) * 6 + 0.25) % 1 - 0.5) > 0.44 ? M.goldDk : M.copper), two: M.lash });
  const zz: V3[] = []; for (let k = 0; k <= 5; k++) zz.push(G(0.16 + k * 0.137, HP + (k % 2 ? 0.42 : -0.42) * (k === 0 || k === 5 ? 0.3 : 1), 0.12).p); wire(r, zz, M.copper.T[0], 0, 0.85, 0.2); wire(r, zz, storm > 0.4 ? vein(0.9) : M.gold.T[4], 0.15 + 0.7 * storm, 0.42, 0.4);
  const gem = G(0.5, HP + 1.25 * s, 0.1); r.ball(gem.p, 0.62, M.goldDk); r.ball(add(gem.p, gem.n, 0.28), 0.44, M.crystal);
  veinOn(r, S, 0.42, 0.95, HP - s * 1.1, HP - s * 0.7, 3 + s, charge, 0.4, 6, 0.28);
  r.hull('рука' + N, A, E, 1.8, 1.2); r.hull('рука' + N, E, wr, 1.3, 1.0); r.hull('наруч' + N, mixV(E, wr, 0.4), mixV(E, wr, 0.86), 1.9, 1.6); r.hull('кисть' + N, W.p(0.4, 0, 0), W.p(1.8, 0, 0), 0.95);
  hand(r, W, s, clamp(fist, 0, 1), clamp(0.6 - fist, 0, 1.4), charge, N);
  j['shoulder' + n] = A; j['elbow' + n] = E; j['wrist' + n] = wr; j['hand' + n] = W.p(mix(1.7, 2.3, clamp(fist)), 0, -0.95 * clamp(fist)); j['back' + n] = W.u; j['point' + n] = W.f;
}
// ——— нога ———
function leg(r: Rig, B: F3, s: number, hock: V3, toe: V3, j: J, charge: number): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', hip = B.p(-0.3, s * 2.9, 0.2), knee0 = ik(hip, hock, 8.6, 7.6, B.v(1, s * 0.25, 0.12)), kz = sat((3.2 - knee0[2]) / 2.4), knee = kz > 0 ? ik(hip, hock, 8.6, 7.6, add(B.v(1, s * (0.25 + 0.5 * kz), 0.12), [0, 0, 1], 1.5 * kz)) : knee0; if (hock[2] + toe[2] * 4.9 < 0.95) { const z = clamp((0.95 - hock[2]) / 4.9, -0.98, 0.4), h = Math.hypot(toe[0], toe[1]) || 1, w = Math.sqrt(1 - z * z) / h; toe = [toe[0] * w, toe[1] * w, z]; } const ball = add(hock, toe, 4.9); r.tag = 'нога' + N;
  const P = [add(hip, B.u, 1.6), mixV(hip, knee, 0.3), mixV(hip, knee, 0.72), knee, mixV(knee, hock, 0.36), mixV(knee, hock, 0.78), hock, mixV(hock, ball, 0.5), ball];
  const S = hide(r, chain(P, [[1.9, 2.3, 2.6], [2.75, 3.0, 3.1], [2.25, 2.45, 2.2], [1.62, 1.75, 1.45], [1.5, 1.3, 1.95], [1.02, 1.0, 1.12], [1.0, 0.95, 1.3], [0.98, 0.95, 0.9], [1.45, 0.9, 0.85]], mul(B.s, s)), { n: 20, m: 34, cap0: true, cap1: true,
    bump: (t, a) => lump(t, a, 0.2, HP + 0.5, 0.11, 0.55, 0.1) + lump(t, a, 0.27, HP - 0.4, 0.09, 0.45, 0.09) + lump(t, a, 0.2, -HP + TAU, 0.13, 0.6, 0.08) + lump(t, a, 0.375, HP, 0.03, 0.6, 0.1) + lump(t, a, 0.5, -HP + TAU, 0.07, 0.7, 0.14) + lump(t, a, 0.31, HP + 1.4, 0.05, 0.5, -0.07), mat: (t) => (t + hash(Math.floor(t * 60), 9) * 0.05 > 0.62 ? M.furDk : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 6; i++) for (let k = 0; k < 10; k++) { const h = hash(i, k, 20 + s), a = (k / 10) * TAU + (i % 2) * 0.3, fr = Math.sin(a) > 0.2; if (h < (fr ? 0.5 : 0.25)) continue; const c = S(0.12 + i * 0.05, a, 0), l = (fr ? 1.5 : 2.0) + h * 1.5; tuft(r, c.p, add(add(c.p, norm(add(c.d, B.u, -0.6)), l), c.n, fr ? 0.2 : 0.5), 0.4 + h * 0.12, c.n, h > 0.7 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let k = 0; k < 4; k++) { const c = S(0.5 + k * 0.055, -HP, 0); tuft(r, c.p, add(add(c.p, c.d, 1.3), c.n, 1.0 + (k === 3 ? 0.9 : 0)), 0.5, c.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.2); }
  veinOn(r, S, 0.13, 0.36, 0.35, 0.1, 21 + s, charge, 0.46, 7, 0.17); veinOn(r, S, 0.43, 0.62, 0.2, 0.45, 27 + s, charge * 0.8, 0.36, 5, 0.22);
  // лапа: три пальца дугой, подушечки, когти
  const f = norm([toe[0], toe[1], toe[2] * 0.12] as V3), sd = norm(cross([0, 0, 1], f)), dn: V3 = norm(mixV([0, 0, -1], toe, 0.25)); r.tag = 'стопа' + N; r.ell(new F3(ball, f, sd, mul(dn, -1)), [0.1, 0, -0.45], [1.2, 1.25, 0.4], M.pad);
  for (let k = 0; k < 3; k++) { const y = k - 1, d = norm(add(f, sd, y * 0.36)), a = add(add(ball, sd, y * 0.95), d, 0.35), b = add(add(a, d, 1.15), dn, -0.42), c = add(add(b, d, 0.95), dn, 0.55); r.cap(a, b, 0.86, 0.74, M.furDk); r.cap(b, c, 0.74, 0.56, M.furDk); r.ball(b, 0.76, M.furHi); r.ball(add(c, dn, 0.18), 0.5, M.pad); r.tag = 'коготьН' + N; talon(r, add(c, d, 0.3), norm(add(d, dn, 0.1)), dn, 1.65, 0.42, M.claw); r.tag = 'стопа' + N; }
  { const a = S(0.8, HP - s * 1.5, 0); r.tag = 'коготьН' + N; talon(r, a.p, norm(add(a.n, dn, 0.7)), dn, 1.2, 0.34, M.claw); }
  r.hull('нога' + N, hip, knee, 2.4, 1.5); r.hull('нога' + N, knee, hock, 1.4, 0.95); r.hull('нога' + N, hock, ball, 0.9);
  j['knee' + n] = knee; j['heel' + n] = hock; j['foot' + n] = ball;
}
// ——— облако: завитки, как на старых гравюрах ———
const RTx: V3 = [1, 0, 0], CU: V3 = [0, -0.11, 0.99], CF: V3 = [0, 0.99, 0.11];
const swirl = (m: Mat, dir: number, ph: number, big: boolean): Mat => ({ ...m, get T() { return m.T; }, get glow() { return m.glow; }, pat: (q, l, n) => {
  void n; const x = q[0] * dir, y = q[2] * 0.99 + q[1] * -0.11, d = Math.hypot(x, y); if (!big || d > 0.97) return null; const a = Math.atan2(y, x) / TAU, k = d * 2.05 - a + ph, f = k - Math.floor(k); if (d < 0.12) return null; const T = m.T; if (f < 0.2) return T[l > 0.45 ? 2 : l > 0.1 ? 1 : 0]; if (f < 0.42) return T[l > 0.6 ? 5 : l > 0.25 ? 4 : l > -0.1 ? 3 : 2]; return null; } });
interface Puff { a: V3; b: V3; r: number; r2: number; u: number; m: Mat; lumps: { a: number; k: number; m: Mat }[] }
const MANE: Puff[] = (() => {
  const out: Puff[] = [], mk = (a: V3, b: V3, r: number, r2: number, u: number, i: number) => { const o = Math.abs(a[1]) / 7 + (u < 0.1 ? 0.4 : 0), base = o > 0.55 ? M.cloud : M.cloudDk; out.push({ a, b, r, r2, u, m: swirl(base, i % 2 ? 1 : -1, hash(i, 9), i % 3 !== 0), lumps: [0, 1, 2, 3, 4].map((n) => { const an = (n / 5) * TAU + i * 1.3; return { a: an, k: 0.42 + 0.2 * hash(i, n, 3), m: swirl(Math.sin(an) > 0.3 ? M.cloudHi : M.cloud, n % 2 ? 1 : -1, hash(i, n, 4), hash(i, n, 8) > 0.3) }; }) }); };
  for (let k = 0; k < 13; k++) { const a = -2.15 + (k / 12) * 4.3, x = -1.3 - Math.cos(a) * 2.5, y = Math.sin(a) * 5.8; mk([x, y, 15.7 - Math.abs(Math.sin(a)) * 0.5], [x - 1.4, y * 1.2, 16.8 + Math.abs(Math.sin(a))], 1.65 + (k % 3) * 0.3, 2.1 + (k % 2) * 0.3, 0.05, 100 + k); }
  for (let i = 0; i < 58; i++) { const u = (i + hash(i, 1)) / 58, v = hash(i, 2) * 2 - 1, w = hash(i, 3) * 2 - 1, an = Math.max(0, (u - 0.72) / 0.28), half = 5.4 + u * 3.6 + an * 4; mk([-4.2 - u * 4.4 + w * (1.2 + u * 0.6) - Math.abs(v) * 0.6, v * (4.8 + u * 2.6), 15 - u * 20.5 + hash(i, 4) * 1.5], [-7.4 - u * 2 + w * (2.4 + u * 1.2) - Math.abs(v) * 1.6, v * half, 14.5 + u * 15 - Math.abs(v) * (2.4 + an * 2) + hash(i, 5) * 2.2], 1.5 + u * 0.8 + hash(i, 6) * 0.6, 2.1 + u * 1.6 + hash(i, 7) * 0.7, u, i); }
  return out;
})();
function mane(r: Rig, B: F3, F: F3, lag: V3, lift: number, charge: number, t: number, br: number, ch: number, j: J): void {
  const k = storm, C: V3[] = []; r.tag = 'грива';
  MANE.forEach((p, i) => { const q = mixV(p.a, p.b, k), at = add(B.p(q[0], q[1], q[2] + 0.35 * Math.sin(br + i * 1.7) + lift * p.u * (1 - k)), lag, p.u * (1 - 0.6 * k)), R = mix(p.r, p.r2, k); r.ball(at, R, p.m); for (const l of p.lumps) { const a = l.a + 0.25 * Math.sin(ch + i); r.ball(add(at, add(mul(RTx, Math.cos(a) * R * 0.78), add(mul(CU, Math.sin(a) * R * 0.78), CF, R * 0.42))), R * l.k, l.m); } C.push(at); });
  r.tag = 'молния'; const slot = Math.floor(t * 8), cz = 0.18 + 0.35 * charge + 0.35 * k; for (let n = 0; n < 3; n++) { if (hash(slot, n, 77) > cz) continue; const a = Math.floor(hash(slot, n, 78) * C.length), b = Math.floor(hash(slot, n, 79) * C.length); if (a !== b) { const P = spark(add(C[a], RTx, 0.2), C[b], slot * 3 + n, 1.4, 6); wire(r, P, vein(0.35), 0.7, 0.9, 1.2); wire(r, P, vein(1), 1, 0.4, 1.6); } }
  j.mane = C[C.length - 1]; j.maneTop = B.p(-6.6, 0, 17 + 13 * k);
}
function tail(r: Rig, F: F3, base: V3, sway: number, lag: number, curl: number, charge: number, t: number, j: J, balls: RingNow['balls'] = []): void {
  const w = (k: number) => (sway + lag * k) * k, T = (x: number, y: number, z: number, k: number): V3 => add(base, F.v(x, y + w(k) * 7, z)), P = [base, T(-4, 0.4, -4.4, 0.12), T(-9.8, 1.6, -8.4 + curl * 2, 0.3), T(-16, 3, -7.8 + curl * 5, 0.5), T(-20.6, 4.2, -2.6 + curl * 8 - 4 * storm, 0.68), T(-22.2 + curl * 5 - 3 * storm, 5, 3.6 + curl * 6 - 8 * storm, 0.85), T(-20.4 + curl * 8 - 6 * storm, 5, 8.6 + curl * 3 - 9.5 * storm, 1)]; r.tag = 'хвост';
  const n = 13, Q = Array.from({ length: n }, (_, i) => { const q = spline(P, i / (n - 1)), R = i === n - 1 ? 3.1 : 2.35 - (1.25 * i) / (n - 1); return [q[0], q[1], Math.max(q[2], R)] as V3; }); /* хвост огибает барабаны, а не проходит сквозь них */ for (let g = 0; g < 3; g++) { const P = Q.map(() => [0, 0, 0] as V3); Q.forEach((q, i) => { if (i < 2) return; const R = i > n - 3 ? 4.2 : 2.6 - (1.1 * i) / (n - 1); for (const b of balls) { const d = sub(q, b.c), l = len(d), need = b.R + R + 0.5 - l; if (need > 0) { const o = norm([d[0], d[1], d[2] * 0.4]); P[i] = add(P[i], o, need); if (i > 2) P[i - 1] = add(P[i - 1], o, need * 0.5); if (i + 1 < n) P[i + 1] = add(P[i + 1], o, need * 0.5); } } }); P.forEach((p, i) => { Q[i] = add(Q[i], p, 0.8); }); }
  const S = hide(r, chain(Q, Q.map((_, i) => { const k = i / (n - 1), R = 2.25 - 1.25 * k; return [R, R, R]; }), F.s), { n: 14, m: 40, cap0: true, mat: (q, a) => (Math.sin(a) > 0.55 || q > 0.8 ? M.furDk : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 24; i++) for (const a of [HP, 0.2, Math.PI - 0.2, -HP]) { const h = hash(i, Math.round(a * 9) + 40); if (h < 0.38) continue; const c = S(0.06 + i * 0.036, a + (h - 0.5) * 1.1, 0), l = 1.5 + h * 1.2; tuft(r, c.p, add(add(c.p, c.d, l), c.n, 0.55), 0.5, c.n, h > 0.75 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let i = 1; i + 1 < n; i++) r.hull('хвост', Q[i], Q[i + 1], 2.1 - (1.1 * i) / (n - 1));
  veinOn(r, S, 0.08, 0.82, 0.5, 0.5, 33, charge, 0.42, 17, 0.32);
  r.tag = 'кисть хвоста'; const tip = Q[n - 1]; ([[0, 0, 0, 2.6], [-1.7, 1.2, 1.5, 2.1], [1.5, -1, 1.7, 2.1], [0.2, 0.4, 3.3, 1.9], [-0.8, -1.4, -1, 1.8], [1.7, 1.4, -0.7, 1.7], [-2.2, -0.4, 3.1, 1.2], [1.6, 0.4, 4.4, 1.05]] as number[][]).forEach(([x, y, z, R], i) => r.ball(add(tip, F.v(x, y, z)), R, TUFT[i]));
  if (charge > 0.2 || storm > 0.3) { r.tag = 'молния'; const q = spark(add(tip, F.v(-2, 0.4, 1)), add(tip, F.v(2.2, -0.4, 3.4)), Math.floor(t * 10), 0.8, 5); wire(r, q, vein(0.35), 0.7, 0.8, 2.6); wire(r, q, vein(1), 1, 0.36, 3); }
  j.tailTip = tip;
}
const TUFT = Array.from({ length: 8 }, (_, i) => swirl(i === 4 || i === 5 ? M.cloudDk : i > 2 ? M.cloudHi : M.cloud, i % 2 ? 1 : -1, hash(i, 61), i < 4));

// ——— барабаны войны ———
export interface Ring { up: number; back: number; radius: number; tilt: number; spin: number; glow: number; hit: number; wave: number; big: number }
const STAVE: Mat = { ...M.lacquer, get T() { return M.lacquer.T; }, get glow() { return M.lacquer.glow; }, pat: (q, l) => { const a = (Math.atan2(q[1], q[2]) / TAU) * 14, f = a - Math.floor(a), T = M.lacquer.T; const w = Math.abs(q[0] - 0.2 * Math.sin(Math.atan2(q[1], q[2]) * 6)); if (w < 0.07) return M.gold.T[l > 0.4 ? 3 : l > 0 ? 2 : 1]; if (f < 0.12) return T[Math.max(0, l > 0.35 ? 1 : 0)]; return null; } };
function drum(r: Rig, c: V3, axis: V3, ref: V3, glow: number, pulse: number, k: number): V3 {
  const X = norm(axis), a = norm(cross(X, ref)), b = cross(X, a), R = 3.0 * k, D = 2.5 * k, cut = 0.78, hr = R * Math.sqrt(1 - cut * cut), on = (u: number, an: number, rr: number): V3 => add(add(add(c, X, u), a, Math.cos(an) * rr), b, Math.sin(an) * rr);
  r.tag = 'барабан'; r.ell(new F3(c, X, a, b), [0, 0, 0], [D, R, R], STAVE, (q) => Math.abs(q[0]) > cut);
  // шнуровка от обода к ободу и гвозди
  for (let i = 0; i < 12; i++) { const p = (i / 12) * TAU, q = ((i + (i % 2 ? 0.8 : -0.8)) / 12) * TAU; wire(r, [on(-D * cut * 0.9, p, hr * 1.12), on(-D * 0.42, (p + q) / 2, R * 0.97)], M.head.T[1], 0, 0.24 * k, 0.25); wire(r, [on(D * cut * 0.9, p, hr * 1.12), on(D * 0.42, (p + q) / 2, R * 0.97)], M.head.T[1], 0, 0.24 * k, 0.25); }
  for (const s of [-1, 1]) { hoop(r, add(c, X, s * D * cut), a, b, hr * 1.02, 0.34 * k, (i) => (i % 4 < 2 ? M.gold : M.goldDk), 16); for (let i = 0; i < 10; i++) r.dot(on(s * D * 0.55, (i / 10) * TAU, R * 0.9), M.gold.T[4], 0.1, 0.46 * k, 0.4); }
  const face = (s: number, m: Mat) => r.poly(Array.from({ length: 18 }, (_, i) => on(s * (D * cut + 0.12), (i / 18) * TAU, hr * 0.97)), m, 0.02, Array.from({ length: 18 }, (_, i) => norm(add(mul(X, s), sub(on(0, (i / 18) * TAU, 1), c), 0.25)))); r.tag = 'кожа'; face(1, M.head); face(-1, M.head);
  // знак: толстая молния в кольце
  const hc = add(c, X, D * cut + 0.12), mk = mixc(M.lacquer.T[1], vein(0.95), sat(glow * 0.75 + pulse)), g = sat(glow * 0.6 + pulse), at = (x: number, y: number): V3 => add(add(add(hc, X, 0.1), a, x * hr), b, y * hr), Z: Mat = { T: [mk, mk, mk, mk], glow: g }; r.poly([at(0.0, 0.7), at(0.42, 0.7), at(0.14, 0.12), at(-0.4, 0.0)], Z, 0.3); r.poly([at(0.45, 0.17), at(-0.24, -0.74), at(0.04, -0.06), at(-0.3, -0.04), at(-0.02, 0.18)], Z, 0.3); for (let i = 0; i < 18; i++) r.line(at(Math.cos((i / 18) * TAU) * 0.86, Math.sin((i / 18) * TAU) * 0.86), at(Math.cos(((i + 1) / 18) * TAU) * 0.86, Math.sin(((i + 1) / 18) * TAU) * 0.86), mk, g * 0.7, 0.3, 0.26 * k);
  return hc;
}
export interface RingNow { C: V3; e1: V3; e2: V3; radius: number; spin: number; balls: { c: V3; ax: V3; R: number; front: boolean }[] }
/** Насколько отрезок a–b входит в шар с запасом m. */
const bite = (a: V3, b: V3, c: V3, R: number): number => { const d = sub(b, a), k = clamp(dot(sub(c, a), d) / (dot(d, d) || 1)); return Math.max(0, R - len(sub(c, add(a, d, k)))); };
function drums(r: Rig, B: F3, R: Ring, j: J): RingNow {
  const st = Math.sin(R.tilt) ** 2, C0 = B.p(-11.2 + 9 * st - R.back, 0, 18.8 - 9.4 * st + R.up), e1 = B.s, e2 = ((): V3 => { const w = norm(add(mul(B.u, Math.cos(R.tilt)), B.f, -Math.sin(R.tilt))), k = 0.7 * sat((st - 0.5) / 0.35) * sat((B.u[2] - 0.2) / 0.4); return norm([w[0], w[1], w[2] * (1 - k)]); })(), // надетый обруч держится ровно, даже когда он наклонился
     k = (1 + 0.12 * storm) * (1 + R.big), C = add(C0, [0, 0, 1], Math.max(0, 3.2 * k - (C0[2] - R.radius * Math.hypot(e1[2], e2[2])))), rad = (a: number) => add(mul(e1, Math.cos(a)), e2, Math.sin(a)), nn = cross(e1, e2); const balls: RingNow['balls'] = []; let front = 0, best = -1e9;
  for (let i = 0; i < 8; i++) { const d = dot(rad(R.spin + (i / 8) * TAU), B.f); if (d > best) { best = d; front = i; } }
  for (let i = 0; i < 8; i++) { const q = rad(R.spin + (i / 8) * TAU), c = add(C, q, R.radius), ax = norm(add(mul(q, 1 - 0.5 * st), nn, 0.8 + 0.7 * st)), wd = R.wave > 0 ? Math.abs(((i - R.wave * 8 + 12) % 8) - 4) : 9, pulse = (i === front ? R.hit : 0) + Math.max(0, 1 - Math.abs(4 - wd)), h = drum(r, c, ax, nn, R.glow, sat(pulse), k); j['drum' + i] = h; balls.push({ c, ax, R: 3 * k, front: i === front }); if (i === front) { j.drumFront = h; j.drumHit = add(h, ax, 0.9); } }
  // обруч: витой канат в золотых муфтах
  r.tag = 'обруч'; const n = 72; for (let i = 0; i < n; i++) { const a = R.spin + (i / n) * TAU, b = R.spin + ((i + 1) / n) * TAU, z = i % 9; if (z === 0 || z === 8) continue; const tw = (q: number, s: number) => add(add(C, rad(q), R.radius + Math.cos(q * 54) * 0.2 * s), nn, Math.sin(q * 54) * 0.2 * s); r.cap(tw(a, 1), tw(b, 1), 0.3, 0.3, M.gold); r.cap(tw(a, -1), tw(b, -1), 0.3, 0.3, M.goldDk); if (z === 1 || z === 7) r.ball(add(C, rad(a), R.radius), 0.62, M.gold); }
  j.ring = C; return { C, e1, e2, radius: R.radius, spin: R.spin, balls };
}

// ——— то, чем он бьёт ———
function spear(r: Rig, hand: V3, d: V3, sink: number, t: number, j: J, F: F3): void {
  const c = add(hand, d, sink * 12), L = 17, a = add(c, d, -L), b = add(c, d, L), up = (p: V3) => p[2] > 0.3, cut = (p: V3, q: V3): V3 => (up(p) ? p : mixV(q, p, sat((0.3 - q[2]) / (p[2] - q[2])))); r.tag = 'копьё'; if (!up(a) && !up(b)) return; const A = cut(a, b), Z = cut(b, a), S = Math.floor(t * 16);
  // древко — витая молния: толстый зигзаг и ровная раскалённая середина, за которую держится лапа
  r.cap(A, Z, 0.5, 0.5, M.core); for (let n = 0; n < 3; n++) { const P = spark(A, Z, S * 3 + n, 1.25, 11, n % 2 ? F.u : F.s); wire(r, P, n ? VEIN[1] : BLAZE[0], 0.8, 0.62, 0.2); wire(r, P, n ? VEIN[3] : BLAZE[2], 1, 0.3, 0.5); }
  for (const [e, v] of [[b, d], [a, mul(d, -1)]] as [V3, V3][]) { if (!up(e)) continue; const s = norm(cross(v, F.u)), n = cross(v, s), P = (x: number, y: number, z = 0): V3 => add(add(add(e, v, x), s, y), n, z); for (const q of [-1, 1]) { r.poly([P(5.4, 0), P(1.6, q * 1.35), P(0.4, q * 0.4), P(0.9, 0, 0.55)], M.core); r.poly([P(5.4, 0), P(1.6, q * 1.35), P(0.4, q * 0.4), P(0.9, 0, -0.55)], M.core); r.poly([P(-0.2, q * 0.5), P(2.0, q * 2.7), P(-1.6, q * 1.5), P(-1.4, q * 0.4)], M.core); } }
  j.spearTip = b; j.spearButt = a; j.spear = c;
}
function slab(r: Rig, c: V3, x: V3, y: V3, z: V3, g: RGB): void {
  const P = (a: number, b: number, d: number): V3 => add(add(add(c, x, a), y, b), z, d), top: V3[] = [P(-0.9, -1, 1), P(0.85, -0.95, 1), P(1, 0.2, 1), P(0.75, 1, 1), P(-0.55, 0.92, 1), P(-1, 0.1, 1)], bot = [P(-0.7, -0.75, -1), P(0.6, -0.85, -0.8), P(0.85, 0.1, -1.1), P(0.5, 0.8, -0.7), P(-0.4, 0.7, -1.2), P(-0.8, 0, -0.8)];
  r.poly(top, M.rock); r.poly([...bot].reverse(), M.rockDk); for (let i = 0; i < 6; i++) { const k = (i + 1) % 6; r.poly([top[i], top[k], bot[k], bot[i]], i % 2 ? M.rock : M.rockDk); } const h = 1.06; wire(r, [P(-0.85, -0.5, h), P(-0.25, -0.05, h), P(-0.05, -0.4, h), P(0.75, 0.25, h)], g, 0.75, 0.45, 0.4); wire(r, [P(-0.25, -0.05, h), P(-0.1, 0.8, h)], g, 0.6, 0.35, 0.4);
}
function stones(r: Rig, F: F3, up: number, close: number, t: number, j: J): void {
  r.tag = 'камень'; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.35 * up + t * 0.35, R = 19 - 14 * close + hash(i, 3) * 2, toCam = sat(-F.v(Math.cos(a), Math.sin(a), 0)[1]), h = up * ((12 + hash(i, 4) * 16) * (1 - 0.55 * toCam * (1 - close)) + 4 * close) + 0.5 * Math.sin(t * 19 + i * 2.1) * up, c = F.p(Math.cos(a) * R, Math.sin(a) * R * 0.95, h), w = hash(i, 5) * TAU + t * (0.6 + hash(i, 6)) + up * 1.5, k = 1 + 0.6 * (1 - close); slab(r, c, mul(F.v(Math.cos(w), Math.sin(w), 0.2), (1.8 + hash(i, 7) * 1.4) * k), mul(F.v(-Math.sin(w), Math.cos(w), 0.3 * Math.sin(w)), (1.3 + hash(i, 8)) * k), mul(F.v(0.15, -0.1, 1), (0.95 + hash(i, 9) * 0.6) * k), VEIN[2]); j['stone' + i] = c; }
}
function orb(r: Rig, N: RingNow, hands: V3, B: F3, size: number, fly: number, burst: number, lap: number, on: number, t: number, j: J): void {
  r.tag = 'шар'; const a = N.spin + lap * TAU + 0.5, ringP = add(add(N.C, N.e1, Math.cos(a) * N.radius), N.e2, Math.sin(a) * N.radius), R0 = 1.2 + 2.6 * size, over = sat((hands[2] - B.p(0, 0, 19)[2]) / 4), home = mixV(add(add(hands, B.v(1.6 * (1 - over), 0, 0.6)), [0, 0, 1], over * (Math.min(R0, 5) + 2.2)), ringP, on), at = mixV(home, add(home, [0, 30, 6]), fly), R = (1.2 + 2.6 * size) * (1 + 1.5 * fly * fly) * (1 - 0.8 * burst), S = Math.floor(t * 18);
  if (burst < 0.02) { const c = Math.min(R, 5); r.ball(at, c, M.core); r.ball(add(at, [-c * 0.2, c * 0.3, c * 0.2]), c * 0.66, { T: [BLAZE[2], WHITE, WHITE, WHITE], glow: 1 }); for (let n = 0; n < 9 + Math.round(12 * fly); n++) { const u = hash(S, n) * TAU, v = hash(S, n, 2) * TAU, o = add(at, [Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)] as V3, R * (1.15 + hash(S, n, 3) * 0.9)), P = spark(add(at, norm(sub(o, at)), c * 0.7), o, S * 7 + n, Math.min(2.2, R * 0.28), 5); wire(r, P, n % 2 ? VEIN[1] : BLAZE[1], 0.8, 0.7, 0.2); wire(r, P, n % 2 ? VEIN[3] : BLAZE[3], 1, 0.32, 0.5); } }
  else { const k = burst; if (k < 0.3) r.ball(at, Math.min(R, 5) * (1 - k * 2), { T: [BLAZE[2], WHITE, WHITE, WHITE], glow: 1 }); for (let n = 0; n < 14; n++) { const u = (n / 14) * TAU + hash(n, 9) * 0.3, l = (40 + hash(n, 10) * 70) * Math.min(1, k * 2.2), e = add(at, [Math.cos(u) * l, 4, Math.sin(u) * l * 0.8]); if (k > 0.2 && k < 0.85) { const P = spark(at, e, n * 31 + S, 3 + l * 0.06, 10); wire(r, P, n % 3 ? VEIN[1] : BLAZE[1], 0.8, 1.3 * (1 - k * 0.6)); wire(r, P, n % 3 ? VEIN[3] : BLAZE[3], 1, 0.6 * (1 - k * 0.5), 0.6); } if (k > 0.2 && k < 0.6 && n % 2) wire(r, spark(mixV(at, e, 0.5), add(mixV(at, e, 0.5), [Math.cos(u + 0.8) * l * 0.3, 4, Math.sin(u + 0.8) * l * 0.3]), n * 17 + S, 2, 5), VEIN[3], 1, 0.4); } }
  j.orb = at; j.orbR = [R, 0, 0];
}
function debris(r: Rig, c: V3, k: number, t: number): void {
  r.tag = 'камень'; for (let i = 0; i < 24; i++) { const x = (hash(i, 41) - 0.5) * 100, z = hash(i, 42) * 58 - 10, g = Math.min(1, k * 4) * (1 - Math.max(0, (k - 0.7) / 0.3)); if (g <= 0) continue; const p = add(c, [x * (0.5 + 0.5 * Math.min(1, k * 3)), 20, z - k * k * 26 * hash(i, 43)]), q = (1.5 + hash(i, 44) * 2.3) * g; if (i % 3) { const w = hash(i, 45) * TAU + t * 3; slab(r, p, [Math.cos(w) * q, 0, Math.sin(w) * q], [0, q * 0.6, 0], [-Math.sin(w) * q * 0.5, 0, Math.cos(w) * q * 0.5], VEIN[1]); } else { r.line(p, add(p, [-2.5, 0, -12 * g]), [196, 212, 244], 0.45, 0.9, 0.4); r.dot(add(p, [-2.5, 0, -12 * g]), [232, 240, 255], 0.9, 0.9); } }
}

// ——— сборка ———
export const YAW = 0.86;
clips.road = { seconds: 9 }; clips['road-f2'] = { seconds: 9 }; clips['road-leap'] = { seconds: 9 };
const PERIOD: Record<string, number> = { idle: 3, sleep: 3, 'idle-f2': 2 };
export interface Pose { r: Rig; front: Rig | null; j: J; dx: number; dy: number; sx: number; sy: number; flash: number; ghost: { a: number; n: number } | null; hidden: boolean; overAll: boolean; form: number; ring: RingNow }
export function figure(sample: (a: string, t: number) => JointPose, anim: string, t: number, dry = false, thin = false): Pose {
  const A = sample(anim, t), get = (k: string) => A[k] ?? 0, C = clips[anim], D = C?.seconds ?? 2, period = C?.loop ? D : (PERIOD[anim] ?? 0), q = period ? (t * TAU) / period : 0;
  const cyc = (n: number) => Math.max(1, Math.round(D * n)), osc = (n: number, p = 0) => Math.sin((TAU * cyc(n) * t) / D + p) - Math.sin(p), turn = (n: number) => (TAU * cyc(n) * t) / D, spinD = anim === 'show' ? D - 17 / 24 : D, ringTurn = (n: number) => ((TAU / 8) * Math.max(1, Math.round(D * n * 8)) * Math.min(t, spinD)) / spinD;
  const prev = (f: number) => { const x = t - f / 24; return sample(anim, period ? ((x % period) + period) % period : Math.max(0, x)); }, of = (p: JointPose, k: string) => p[k] ?? 0;
  const r = new Rig(), j: J = {}; r.dry = dry; r.thin = thin; const F0 = F3.yaw(YAW), F = F0.turn(get('yaw')), form = get('form'), sleep = get('sleep'); r.face = F.f; look(form);
  const charge = sat(get('charge') + (0.3 + 0.2 * (0.5 + 0.5 * osc(0.5))) * (1 - sleep) + 0.3 * storm), breath = period ? 0.4 * Math.sin(q) : 0, hover = get('hover') + (storm > 0.5 ? 0.6 * Math.sin(turn(0.41)) : 0), hk = sat(hover / 4), crouch = get('crouch') + (1 - sat(sleep)) * (1 - hk) + sleep * 7.4, hz = HIP + get('lift') - crouch + get('jump') + hover + breath * 0.3;
  const Pp = get('pitch'), Pw = Math.atan2(Math.sin(Pp), Math.cos(Pp)), fl = sat((Math.abs(Pw) - 0.8) / 0.8) * 9, B = F.at(get('lean') - fl * Math.sin(Pp), get('drift'), hz + fl * (1 - Math.cos(Pp))).pitch(0.2 + Pp + sleep * 0.9).roll(get('roll')).turn(get('twist'));
  const tw = get('twist'), FT = tw ? F.at(get('lean'), get('drift'), 0).turn(tw).at(-get('lean'), -get('drift'), 0) : F, aimTo = (k: string, rest: V3): V3 => { const g = goalAt(A, k, toLocal(FT, rest)); return g ? FT.p(...g) : rest; };
  const side = () => { const q = new Rig(); q.dry = dry; return q; }; let front: Rig | null = null, ring: RingNow = { C: [0, 0, 0], e1: [0, 1, 0], e2: [0, 0, 1], radius: 16, spin: 0, balls: [] }; const hidden = get('hidden') > 0.5, L3 = prev(3), L4 = prev(4), L2 = prev(2), jl = (p: JointPose) => of(p, 'jump') + of(p, 'lift') - of(p, 'crouch') + of(p, 'hover');
  if (!hidden) {
    for (const s of [-1, 1]) {
      const n = s < 0 ? 'L' : 'R', stand = FT.p(-3.2 + (get('stride') + 1.1) * s, s * 4.4, 5.2), hang = B.p(-2.6 + s * 1.2, s * 4.2, -9.4 + (s > 0 ? 1.2 : 0)), curled = FT.p(1.4, s * 3.6, 2.2), air = add(stand, FT.v(0.8, 0, get('jump') * 0.85)), pk = (((Pp + 0.2) % TAU) + TAU) % TAU, flip = Math.max(sat((Math.min(pk, TAU - pk) - 1.3) / 0.6), pk > Math.PI ? sat((TAU - pk - 0.5) / 0.5) : 0), tuck = B.p(4, s * 4, -6.4);
      const hock = aimTo('foot' + n, mixV(mixV(mixV(mixV(stand, air, sat(get('jump') / 3)), hang, hk), curled, sat(sleep)), tuck, flip)), pt = sat(get('point') + hk * 0.6), FA = get('aim_foot' + n) ? FT.turn(get('aim_foot' + n)) : FT, toe = norm(mixV(mixV(FA.v(0.55, s * 0.08, -1), FA.v(0.25, s * 0.08, -1), pt), B.v(0.4, s * 0.08, -1), flip)); leg(r, B, s, hock, toe, j, charge);
    }
    const spin0 = get('ringSpin') + ringTurn(storm > 0.5 ? 0.25 : 0.08) + 0.4 * (of(L3, 'twist') - tw), low = goalAt(A, 'handR')?.[2] ?? 9, low2 = goalAt(A, 'handL')?.[2] ?? 9, snap = sat((Math.sin(get('ringTilt')) - 0.6) / 0.25) * sat((3 - Math.min(low, low2)) / 6), eighth = TAU / 8; // руки бьют в пол между барабанами, а не сквозь них
    if (get('drumsHidden') < 0.5) ring = drums(r, B, { up: get('ringUp'), back: get('ringBack'), radius: get('ringR') || 16, tilt: get('ringTilt') || 0.22, spin: spin0 + (Math.round(spin0 / eighth) * eighth - spin0) * snap, glow: sat(0.2 + charge * 0.6 + storm * 0.5), hit: Math.max(get('hitL'), get('hitR')), wave: get('drumWave'), big: get('drumBig') }, j);
    torso(r, B, breath, charge, j);
    const dash = clamp(-0.05 * (of(L3, 'dx') - get('dx')), -1.6, 1.6); mane(r, B, F, F.v(dash - 1.6 * (of(L3, 'twist') - tw), 0.3 * osc(0.5), 0), 2.4 * sat((jl(L3) - jl(A)) * 0.35) + get('maneLift'), charge, t, turn(0.38), turn(0.27), j);
    tail(r, F.pitch(Pp).roll(get('roll')).turn(tw), B.p(-3.6, 0, 0.4), 0.14 * osc(0.33) + get('tailSway'), of(L4, 'tailSway') - get('tailSway') + 0.5 * (of(L4, 'twist') - tw) + 0.05 * (jl(L4) - jl(A)), get('tailCurl') + hk * 0.35, charge, t, j, ring.balls);
    const Hd = B.at(3.4 + sleep * 3.4, 0, 20.9 - sleep * 6.6).turn((0.3 + 0.16) * (1 - sat(sleep)) + get('gaze')).roll(get('tilt')).pitch(0.1 + get('nod') + sleep * 0.5 - 0.8 * clamp(Pw, 0, 1.1)), HD = Hd.scale(1.08); r.tag = 'шея';
    hide(r, [[-0.6, 14.6, 3.1], [0.4, 16.6, 2.8]].map(([x, z, w]) => ({ c: B.p(x + 0.8, 0, z), s: B.s, f: B.f, w, a: w, b: w })).concat([{ c: HD.p(-2.6, 0, -1.4), s: Hd.s, f: Hd.f, w: 2.7, a: 2.5, b: 2.5 }, { c: HD.p(-1.8, 0, 0.6), s: Hd.s, f: Hd.f, w: 2.4, a: 2.2, b: 2.2 }]), { n: 18, m: 10, mat: (_t, a) => (Math.sin(a) > 0.45 ? M.silver : M.fur) });
    head(r, HD, j, { blink: Math.max(get('blink'), sleep > 0.6 ? 1 : 0, period && ((q % TAU) + TAU) % TAU > 5.95 ? 1 : 0), lid: get('lid'), snarl: get('snarl'), roar: get('roar'), lookX: get('lookX'), lookY: get('lookY'), wide: get('wide'), charge, t });
    for (const s of [-1, 1]) ear(r, HD, s, (s < 0 ? get('earL') : get('earR')) + get('snarl') * 0.6 + sleep * 0.4 + (of(L2, 'nod') - get('nod')) * 0.6, s * ((of(L2, 'gaze') - get('gaze')) * 1.2 + 0.04 * osc(0.5, s)), j);
    for (const s of [-1, 1]) horn(r, HD, s, sat((storm - 0.05) / 0.9), charge, t, j);
    if (charge > 0.55 && hash(Math.floor(t * 12), 5) < charge - 0.2) { r.tag = 'молния'; const P = spark(j.hornL, j.hornR, Math.floor(t * 12), 1.1, 7); wire(r, P, vein(0.35), 0.8, 0.8); wire(r, P, vein(1), 1, 0.36, 0.6); }
    const pr = B.p(5.4, 7.0, 5.6), pl = B.p(1.4, -7.6, 3.0); let hR = aimTo('handR', mixV(pr, FT.p(5.6, 2.6, 2.2), sat(sleep))), hL = aimTo('handL', mixV(pl, FT.p(6, -2.2, 2), sat(sleep)));
    // лапа не ложится на морду: у головы своё место, рука обходит её снаружи
    { const c = HD.p(1.2, 0, 0); for (const s of [1, -1]) { const h = s > 0 ? hR : hL, d = sub(h, c), z = dot(d, B.u), y = dot(d, B.s) * s; if (z < -7.5 || z > 13 ) continue; const need = (get('orbOn') > 0.5 ? 6 : 7.4) * sat((z + 7.5) / 3.5) - y; if (need > 0) { const q = add(h, B.s, s * need); if (s > 0) hR = q; else hL = q; } } }
    if (j.drumHit) { if (get('hitR') > 0) hR = mixV(hR, add(j.drumHit, B.v(0, 0.9, 0)), sat(get('hitR'))); if (get('hitL') > 0) hL = mixV(hL, add(j.drumHit, B.v(0, -0.9, 0)), sat(get('hitL'))); }
    const spOn = get('spearOn') > 0.5, sp = get('spearP'), sy = get('spearY') + get('spearSpin'), sd = norm(B.v(Math.cos(sp) * Math.cos(sy), Math.cos(sp) * Math.sin(sy), Math.sin(sp)));
    // лапа обходит барабан поверх кожи, если не бьёт по нему
    const over = (h: V3, hit: number): V3 => { for (const b of ring.balls) { const d = sub(h, b.c), l = len(d), need = b.R + 1.5 - l; if (need > 0) h = add(h, norm(add(mul(d, 1 / (l || 1)), b.ax, 0.8)), need * 1.25 * (b.front ? 1 - sat(hit * 1.4) : 1)); } return h; }; hR = over(hR, get('hitR')); hL = over(hL, get('hitL')); const shun = [...ring.balls, { c: HD.p(0.6, 0, 0.6), R: 3.6 }];
    { const z = (f: number) => (f > 0.4 ? 2.2 : 1.6); hR = [hR[0], hR[1], Math.max(hR[2], z(get('fistR')))]; hL = [hL[0], hL[1], Math.max(hL[2], z(get('fistL')))]; } // ладонь лежит на камне, а не в камне
    arm(r, B, 1, hR, j, 0.15 + get('fistR'), charge, get('palm'), spOn ? { d: sd, k: 1 } : undefined, shun); arm(r, B, -1, hL, j, 0.15 + get('fistL'), charge, get('palm'), undefined, shun);
    if (spOn) spear(r, j.handR, sd, get('spearSink'), t, j, F);
    if (get('stonesUp') > 0.001 && get('stonesGone') < 0.5) stones(r, F0, get('stonesUp'), get('stonesIn'), t, j);
    if (get('orbOn') > 0.5) orb(get('orbFront') > 0.5 ? (front ??= side()) : r, ring, mixV(j.handL, j.handR, 0.5), B, get('orb'), get('orbFly'), get('orbBurst'), get('orbLap'), get('orbRing'), t, j);
    if (get('glassHit') > 0.001) debris((front ??= side()), B.p(0, 0, 8), get('glassHit'), t);
    if (hk > 0.3) { r.tag = 'молния'; const S = Math.floor(t * 12); for (let n = 0; n < 3; n++) { if (hash(S, n, 91) > 0.55 + 0.3 * storm) continue; const a = n === 2 ? mixV(j.footL, j.footR, 0.5) : n ? j.footR : j.footL, z = F.p(-1 + (hash(S, n, 92) - 0.5) * 10, (hash(S, n, 93) - 0.5) * 10, 0), P = spark(a, z, S * 5 + n, 1.2, 6); wire(r, P, vein(0.35), 0.8, 0.8); wire(r, P, vein(1), 1, 0.36, 0.5); } }
  }
  if (!hidden && get('dy') < -18 && storm < 0.5) { r.tag = 'туча'; const cl = [[0, 0, -2.6, 3.4], [-4.4, 1, -2.4, 2.8], [4.2, -1, -2.5, 3], [-7.6, 0, -3, 2.1], [7.8, 0.4, -3, 2.2], [1.8, 3.4, -2.8, 2.6], [-2.4, 3.2, -3, 2.5], [0, 1, -5.4, 2.6], [3.8, 1, -5, 2], [-4, 1, -5, 2.1]]; cl.forEach(([x, y, z, R], i) => r.ball([x, y, z + 0.3 * Math.sin(t * 5 + i)], R, TUFT[i % 8])); }
  j.body = B.p(0, 0, 8); j.head ??= B.p(3.2, 0, 20.6); j.floor = F.p(0, 0, 0);
  return { r, front, j, dx: get('dx'), dy: get('dy'), sx: 1 + get('sx'), sy: 1 + get('sy'), flash: Math.min(1, get('flash')), ghost: get('ghostA') > 0.01 ? { a: Math.min(0.85, get('ghostA')), n: get('ghostN') } : null, hidden, overAll: get('overAll') > 0.5, form: storm, ring };
}
void len;
