// Гравис — чёрная пантера, бог тяжести, который всё равно кот. Скелет и точки те же, что в старой книге поз (позвоночник
// дугой, четыре ноги с настоящими суставами, хвост из двенадцати звеньев), а тело вылеплено заново: цельная шкура с
// мышцами, морда с подушечками усов, пальцы с когтями, гранёные каменные плиты с горящими трещинами.
// Мир рига: x — вправо, y — к зрителю, z — вверх; начало — точка между лапами на земле.
import { add, clamp, cross, dot, len, mixV, norm, sub, type RGB, type V3 } from '../engine/math';
import { hide, hoop, lump, mul, sheet, spline, talon, tuft, wire, type Sec } from '../engine/body';
import { hash, ik, mixc } from '../engine/old';
import { F3, type Mat, Rig } from '../engine/rig';
import { clock, crackC, eye, form, INK, LIME, LIMEDK, LIMEHI, limb, M, wingPat } from './skin';

export type Pose = Record<string, number>;
export const g = (p: Pose, k: string, d = 0) => p[k] ?? d;
const TAU = Math.PI * 2, HP = Math.PI / 2, SZ: V3 = [0, 0, 1];
const smooth = (u: number) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const HEAD = 1.3;
/** Радиус внутреннего кольца второй формы; внешнее — во столько раз больше. */
export const RING_R = 35, OUT = 1.48;
export const DIM = { hipZ: 25, shoulderZ: 24, foreX: 20, hindX: -19, footS: 6, upperFore: 12.6, lowerFore: 12.2, thigh: 12.8, shin: 12.6, tailSeg: 4.6, tailN: 12 };
export const restFeet: Record<string, V3> = { fl: [DIM.foreX, -DIM.footS, 0], fr: [DIM.foreX, DIM.footS, 0], hl: [DIM.hindX, -DIM.footS - 0.5, 0], hr: [DIM.hindX, DIM.footS + 0.5, 0] };

const bez = (a: V3, c: V3, b: V3, u: number): V3 => add(add(mul(a, (1 - u) ** 2), mul(c, 2 * u * (1 - u))), mul(b, u * u));
const bezD = (a: V3, c: V3, b: V3, u: number): V3 => add(mul(sub(c, a), 2 * (1 - u)), mul(sub(b, c), 2 * u));
function frameAlong(o: V3, f: V3, up: V3): F3 { const F = norm(f); let S = cross(up, F); if (len(S) < 1e-4) S = cross([0, 1, 0], F); S = norm(S); return new F3(o, F, S, norm(cross(F, S))); }
function rot(v: V3, k: V3, a: number): V3 { const c = Math.cos(a), s = Math.sin(a), n = norm(k), d = dot(n, v); return add(add(mul(v, c), mul(cross(n, v), s)), mul(n, d * (1 - c))); }
/** Кости подряд: сечения с одной и той же боковой осью — нога не перекручивается. */
const chain = (P: V3[], R: number[][], front: V3): Sec[] => P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])); let f = add(front, d, -dot(front, d)); if (len(f) < 0.05) f = cross(d, [0, 1, 0]); f = norm(f); return { c, s: norm(cross(d, f)), f, w: R[i][0], a: R[i][1], b: R[i][2] }; });
type Surf = ReturnType<typeof hide>;
/** Прядь на шкуре: t, a — место, l — длина вдоль шерсти, up — насколько отстаёт. */
const hair = (r: Rig, S: Surf, t: number, a: number, l: number, w: number, m: Mat, dk: Mat, up = 0.5, sg = 1): void => { const q = S(t, a, 0); tuft(r, q.p, add(add(q.p, q.d, l * sg), q.n, up), w, q.n, m, dk, 0.22); };

// ——— камень ———
/** Каменная плита: рваный шестиугольник, скошенный край, верхняя грань расколота светящейся трещиной. */
export function plate(r: Rig, F: F3, L: number, Wd: number, T: number, m: Mat, seed: number, k = 0, rivets = false): void {
  if (r.dry || r.thin) { r.ell(F, [0, 0, 0], [L, Wd, T], m); return; }
  const n = 7, R = (i: number) => 0.88 + 0.2 * hash(i, seed, 3), out: V3[] = [], top: V3[] = [], bot: V3[] = [], cs = (i: number) => { const a = ((i + 0.5) / n) * TAU; return [Math.cos(a) * L * R(i) * (Math.cos(a) > 0.8 ? 1.12 : 1), Math.sin(a) * Wd * R(i + 9)]; };
  for (let i = 0; i < n; i++) { const [x, y] = cs(i), z = -0.12 * T * (y / Wd) ** 2 * 3; out.push(F.p(x, y, z)); top.push(F.p(x * 0.7, y * 0.68, T * (0.72 + 0.28 * hash(i, seed, 5)))); bot.push(F.p(x * 0.82, y * 0.82, z - T * 0.85)); }
  const c = F.p(L * 0.06, Wd * (hash(1, seed, 6) - 0.5) * 0.3, T * 1.08);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; r.poly([out[i], out[j], top[j], top[i]], m, 0); r.poly([top[i], top[j], c], m, 0); r.poly([out[j], out[i], bot[i], bot[j]], m, 0); }
  r.poly([...bot].reverse(), m, 0);
  // трещины: от середины к трём краям, ломаные, уходят на скос
  const C = crackC(k), w = 0.42;
  for (const i of [0, 2 + (seed % 2), 5]) { const e = mixV(top[i], out[i], 0.55), a = mixV(c, top[i], 0.42), s = norm(cross(sub(top[i], c), F.u)), b = add(add(a, s, (hash(i, seed, 8) - 0.5) * 1.5), F.u, 0.05); wire(r, [add(c, F.u, 0.1), b, add(top[i], F.u, 0.1), add(e, F.u, 0.12)], C, 0.9, 0.7, w); wire(r, [b, add(mixV(b, top[(i + 1) % n], 0.4), F.u, 0.08)], C, 0.8, 0.65, w * 0.7); }
  if (rivets) for (const sd of [-1, 1]) { const q = F.p(-L * 0.56, sd * Wd * 0.52, T * 0.82); r.ball(q, 0.62, M.brass); }
}
/** Щит на плече или бедре: выпуклая плита стоймя, по краю латунь, в середине горящая руна. up/fw — оси плиты, F.f — наружу. */
function shield(r: Rig, F: F3, w: number, h: number, m: Mat, seed: number, rune: number, k: number): void {
  if (r.dry || r.thin) return; const n = 8, P = (a: number, q: number, x: number) => F.p(x, Math.cos(a) * w * q * (1 - 0.12 * Math.sin(a)), Math.sin(a) * h * q * (Math.sin(a) < 0 ? 1.18 : 0.94)), A = (i: number) => (i / n) * TAU + HP, j = (i: number, s: number) => 0.94 + 0.12 * hash(i % n, seed, s), O: V3[] = [], T: V3[] = [], B: V3[] = [], I: V3[] = [];
  for (let i = 0; i < n; i++) { O.push(P(A(i), j(i, 1), 0)); T.push(P(A(i), 0.76 * j(i, 2), 1.5)); I.push(P(A(i), 0.4 * j(i, 3), 2.0)); B.push(P(A(i), 0.86, -1.5)); }
  for (let i = 0; i < n; i++) { const q = (i + 1) % n; r.poly([O[i], O[q], T[q], T[i]], m, 0); r.poly([T[i], T[q], I[q], I[i]], m, 0); r.poly([O[q], O[i], B[i], B[q]], m, 0); } r.poly(I, m, 0);
  const C = crackC(k), u = (y: number, z: number) => F.p(2.25 - 0.5 * ((y / w) ** 2 + (z / h) ** 2), y, z);
  if (rune === 0) { for (const s of [-1, 1]) wire(r, [u(s * w * 0.42, h * 0.38), u(s * w * 0.12, -h * 0.02), u(s * w * 0.42, -h * 0.42)], C, 0.95, 0.8, 0.5); wire(r, [u(0, h * 0.56), u(0, -h * 0.72)], C, 0.95, 0.8, 0.5); }
  else { // планета с кольцом: дальняя дуга кольца прячется за шаром
    const at = (a: number): V3 => { const p = Math.cos(a) * w * 0.7, q = Math.sin(a) * h * 0.2; return u(p * 0.9 + q * 0.44, p * -0.44 + q * 0.9); }, c: V3[] = [], d: V3[] = []; for (let i = 0; i <= 12; i++) c.push(at(Math.PI * 0.87 + (i / 12) * Math.PI * 1.26)); for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; d.push(u(Math.cos(a) * w * 0.23, Math.sin(a) * h * 0.23)); } wire(r, d, C, 0.95, 0.8, 0.5); wire(r, c, C, 0.95, 0.8, 0.42); r.dot(u(0, 0), k > 0.05 ? LIMEHI : LIME, 0.95, 0.9, 1); }
  for (const i of [1, 3, 5, 7]) r.ball(mixV(O[i], T[i], 0.5), 0.6, M.brass);
}
/** Гранёный камень: две пирамиды основаниями друг к другу. */
export function gem(r: Rig, c: V3, ax: V3, R: number, m: Mat, tw = 0): void {
  if (r.dry || r.thin) return; const u = norm(ax), e1 = norm(cross(u, Math.abs(u[2]) > 0.9 ? [1, 0, 0] : SZ)), e2 = cross(u, e1), n = 6, q: V3[] = []; for (let i = 0; i < n; i++) { const a = tw + (i / n) * TAU; q.push(add(add(c, e1, Math.cos(a) * R), e2, Math.sin(a) * R)); }
  const t: V3[] = q.map((p) => add(add(c, sub(p, c), 0.56), u, R * 0.72)), b = add(c, u, -R * 0.95); for (let i = 0; i < n; i++) { const j = (i + 1) % n; r.poly([q[i], q[j], t[j], t[i]], m, 0); r.poly([q[j], q[i], b], m, 0); } r.poly(t, m, 0);
}
/** Осколок: гранёный клык из камня. */
const shard = (r: Rig, b: V3, d: V3, l: number, w: number, m: Mat, tw = 0) => { const D = norm(d), e1 = norm(cross(D, Math.abs(D[2]) > 0.95 ? [1, 0, 0] : SZ)), e2 = cross(D, e1), n = 5, A: V3[] = [], B: V3[] = []; for (let i = 0; i < n; i++) { const a = tw + (i / n) * TAU, q = add(mul(e1, Math.cos(a)), e2, Math.sin(a)); A.push(add(b, q, w * 0.82)); B.push(add(add(b, q, w), D, l * 0.42)); } const t = add(add(b, D, l), e1, w * 0.25); for (let i = 0; i < n; i++) { const j = (i + 1) % n; r.poly([A[i], A[j], B[j], B[i]], m, 0); r.poly([B[i], B[j], t], m, 0); } };

// ——— мелкие спутники ———
/** Любимый камень: речная галька с белой жилкой и крапом, крутится, когда катится. */
export function drawPebble(r: Rig, at: V3, spin: number, R = 3.1): void {
  r.tag = 'галька'; const F = F3.yaw(0.2, at).pitch(spin), T = M.pebble.T, m: Mat = { ...M.pebble, pat: (q, l) => { const v = q[0] * 0.5 + q[2] * 0.86 + 0.14 * Math.sin(q[1] * 5); if (Math.abs(v - 0.12) < 0.13) return l > 0.1 ? [255, 255, 255] : T[3]; if (Math.abs(v + 0.42) < 0.05) return T[l > 0.2 ? 3 : 2]; return hash(Math.floor(q[0] * 5 + 9), Math.floor(q[1] * 5 + 9), Math.floor(q[2] * 5 + 9)) > 0.9 ? T[l > 0.2 ? 1 : 0] : null; } };
  r.ell(F, [0, 0, 0], [R, R * 0.92, R * 0.84], m); r.tag = undefined;
}
/** Мотылёк: мохнатое тельце, перистые усики, две пары крыльев с глазками. */
export function drawMoth(r: Rig, at: V3, head: number, flap: number, rest: number, bank = 0, k = 1.75): void {
  r.tag = 'мотылёк'; const F = F3.yaw(head, at).roll(bank), q = (x: number, y: number, z: number) => F.p(x * k, y * k, z * k);
  r.cap(q(1.3, 0, 0.3), q(-0.2, 0, 0.1), 0.95 * k, 0.85 * k, M.fuzz); r.cap(q(-0.2, 0, 0.1), q(-2.4, 0, -0.3), 0.75 * k, 0.35 * k, M.fuzz); r.ball(q(2.1, 0, 0.45), 0.7 * k, M.fuzz); for (const s of [-1, 1]) r.ball(q(2.5, s * 0.42, 0.62), 0.26 * k, M.ring);
  const open = rest > 0.5 ? 0.25 : 0.12 + 0.88 * (0.5 + 0.5 * Math.sin(flap * TAU)), an = (1 - open) * 1.45;
  if (!r.dry && !r.thin) for (const s of [-1, 1]) {
    const wing = (x0: number, x1: number, tipX: number, L: number, back: number, z0: number) => { const G: V3[][] = []; for (let i = 0; i <= 4; i++) { const u = i / 4, row: V3[] = []; for (let j = 0; j <= 4; j++) { const v = j / 4, w = (x0 - x1) * (0.45 + 1.15 * Math.sin(Math.min(1, u * 0.86 + 0.14) * Math.PI * 0.75)), y = L * Math.pow(u, 0.9), x = x0 + (tipX - x0) * u - v * w, lag = an - 0.22 * u * Math.cos(flap * TAU) * (1 - rest); row.push(q(x - back, s * (0.35 + y * Math.cos(lag)), z0 + y * Math.sin(lag))); } G.push(row); } const m: Mat = { ...M.wing, pat: (p, l) => wingPat(p, l) }; sheet(r, G, m, m, (i, j) => [i / 4, j / 4], s); };
    wing(0.4, -1.6, 0.2, 2.9, 0.4, 0); wing(1.7, -0.3, 2.6, 4.3, 0, 0.25);
    for (let i = 0; i < 4; i++) { const a = q(2.4 + i * 0.5, s * (0.3 + i * 0.42), 0.9 + i * 0.34), b = q(2.9 + i * 0.5, s * (0.72 + i * 0.42), 1.24 + i * 0.34); r.line(a, b, M.fuzz.T[1], 0, 0.3, 0.6); r.line(a, q(2.3 + i * 0.5, s * (0.9 + i * 0.42), 0.9 + i * 0.34), M.fuzz.T[2], 0, 0.3, 0.45); }
  } r.tag = undefined;
}
/** Наклон колец: морда остаётся чистой внутри эллипса. */
const ringAt = (p: Pose) => { const tilt = 0.34 + g(p, 'ringTilt'), roll = -0.2 + g(p, 'ringRoll'); return (l: V3): V3 => { const a: V3 = [l[0], l[1] * Math.cos(tilt) - l[2] * Math.sin(tilt), l[1] * Math.sin(tilt) + l[2] * Math.cos(tilt)]; return [a[0] * Math.cos(roll) - a[2] * Math.sin(roll), a[1], a[0] * Math.sin(roll) + a[2] * Math.cos(roll)]; }; };

// ——— голова ———
function head(r: Rig, H: F3, p: Pose, j: Record<string, V3>): void {
  const mouth = g(p, 'mouth'), snarl = g(p, 'snarl'), scr = g(p, 'scrunch'), P = (x: number, y: number, z: number) => H.p(x, y, z), frown = g(p, 'frown') + scr * 0.9; r.tag = 'голова';
  const K: number[][] = [[-9.2, 1.4, 1.2, 1.0, 1.0], [-8.2, 1.4, 5.2, 4.6, 4.4], [-5.2, 1.3, 8.1, 6.9, 6.8, 2.1], [-1.4, 1.0, 9.2, 7.3, 7.4, 2.15], [2.2, 0.4, 8.8, 6.6, 7.2, 2.2], [4.9, -0.5, 7.2, 5.4, 6.3, 2.2], [6.9, -1.3, 5.5, 4.0, 5.2, 2.25], [8.7, -1.9, 4.6, 3.05, 4.3, 2.3], [10.3, -2.2, 4.0, 2.5, 3.5, 2.3], [11.6, -2.3, 2.9, 1.9, 2.5, 2.2], [12.2, -2.3, 1.2, 0.9, 1.1]];
  const S = hide(r, K.map(([x, z, w, a, b, e]) => ({ c: P(x, 0, z), s: H.s, f: H.u, w: w * 1.0, a, b, e })), { n: 36, m: 40, cap0: true, cap1: true,
    bump: (t, a) => { const m = (tt: number, aa: number, rt: number, ra: number, h: number) => lump(t, a, tt, aa, rt, ra, h) + lump(t, a, tt, Math.PI - aa, rt, ra, h); return m(0.86, -0.32, 0.09, 0.62, 0.2 + snarl * 0.08 + scr * 0.05) + m(0.42, -0.28, 0.14, 0.5, 0.08) + m(0.55, 0.72, 0.08, 0.32, 0.09 - frown * 0.05) + lump(t, a, 0.66, HP, 0.07, 0.3, -0.12) + lump(t, a, 0.3, HP, 0.14, 0.18, -0.05); },
    mat: (t, a) => { const y = Math.abs(a) > HP && a < Math.PI + HP ? Math.PI - a : a > Math.PI ? a - TAU : a, w = Math.abs(a - HP), z = (hash(Math.floor(t * 40), Math.floor(a * 7), 3) - 0.5) * 0.12; if (t > 0.78 && y < 0.5 + z) return M.muz; if (t > 0.6 && y < -0.35 + (t - 0.6) * 2 + z) return M.muz; if (t > 0.6 && w < 0.16 + (t - 0.6) * 0.3) return M.muz; return M.sleek; } });
  // лоб и щёки: пряди от переносицы назад, бакенбарды в три яруса
  for (let q = 0; q < 4; q++) for (let k = -2; k <= 2; k++) hair(r, S, 0.5 - q * 0.085, HP + k * (0.2 + q * 0.03), 2.6, 0.8, (k + q) & 1 ? M.furHi : M.lock, M.lockDk, 0.35, -1);
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let k = 0; k < 6; k++) { const b = P(3.4 - k * 1.25 - q * 0.6, s * (8.0 + Math.sin(k * 0.6) * 0.9 - q * 0.5), -1.2 - q * 1.9 - k * 0.3), l = 2.6 + q * 0.7 + hash(k, q, 2) * 1.2; tuft(r, b, add(b, norm(H.v(-0.72 - k * 0.05, s * (0.75 - q * 0.16), -0.36 - q * 0.2)), l), 0.85, H.v(0.4, s, 0.4), (k + q) & 1 ? M.furHi : M.lock, M.lockDk, 0.3); }
  // нос
  r.tag = 'нос'; const nz = scr * 0.5; r.poly([P(12.3, -2.0, -0.6 + nz), P(12.5, 0, -0.2 + nz), P(12.3, 2.0, -0.6 + nz), P(12.9, 1.1, -2.0 + nz), P(13.0, 0, -2.7 + nz), P(12.9, -1.1, -2.0 + nz)], M.nose, 0.7); r.ell(H, [11.5, 0, -1.1 + nz], [1.35, 2.1, 1.25], M.nose); for (const s of [-1, 1]) wire(r, [P(12.9, s * 0.7, -1.6 + nz), P(12.7, s * 1.6, -1.3 + nz)], M.nose.T[0], 0, 0.9, 0.7);
  if (scr > 0.25) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) wire(r, [P(9.6 - k * 1.1, s * 0.4, 1.3 + k * 0.5), P(9.2 - k * 1.1, s * 1.8, 0.9 + k * 0.5)], M.muzDk.T[0], 0, 0.6, 0.6);
  // пасть
  const J = H.at(1, 0, -3).pitch(mouth * 0.62).at(-1, 0, 3);
  if (mouth > 0.07) {
    r.tag = 'рот'; r.ell(H.at(8.6, 0, -4.6 - mouth * 1.8), [0, 0, 0], [3.3, 2.7, 0.8 + mouth * 2.7], M.mouth); r.tag = 'челюсть'; r.ell(J, [7.6, 0, -6.6], [3.5, 2.9, 1.5], M.muz); r.ell(J, [8.3, 0, -5.5], [2.4, 1.7, 0.8], M.tongue);
    r.tag = 'зубы'; for (const s of [-1, 1]) { talon(r, P(11.1, s * 1.75, -4.4), H.v(0.05, 0, -1), H.v(-1, 0, 0), 2.0 + mouth, 0.62, M.tooth); talon(r, J.p(10.2, s * 1.55, -5.8), H.v(0.05, 0, 1), H.v(-1, 0, 0), 1.5, 0.5, M.tooth); for (let k = 0; k < 2; k++) r.ball(P(11.8, s * (0.35 + k * 0.6), -4.5), 0.34, M.tooth); }
  } else {
    r.tag = 'губы'; const c = M.muzDk.T[0]; wire(r, [P(12.6, 0, -2.8), P(12.3, 0, -4.2)], c, 0, 0.7, 0.8); for (const s of [-1, 1]) wire(r, [P(12.3, 0, -4.2), P(11.8, s * 1.4, -5.1), P(10.6, s * 2.9, -5.2 + snarl * 0.6), P(9.0, s * 4.1, -4.6 + snarl), P(7.6, s * 4.9, -3.9 + snarl)], c, 0, 0.75, 1);
  }
  const out = g(p, 'tongue'); if (out > 0.02) { r.tag = 'язык'; const tu = g(p, 'tongueUp'), a = J.p(8.5, 0, -5.2), b = J.p(10.8 + out * 1.6, g(p, 'tongueSide') * 0.8, -5.5 + tu), e = J.p(11.4 + out * 3.6, g(p, 'tongueSide') * 1.6, -6.0 + tu * 4.4); r.cap(a, b, 1.5, 1.55, M.tongue); r.cap(b, e, 1.55, 1.1, M.tongue); wire(r, [add(a, H.u, 1.3), add(b, H.u, 1.5), add(e, H.u, 0.9)], M.tongue.T[0], 0, 0.4, 0.5); j.tongue = e; }
  // глаза
  const lid0 = clamp(g(p, 'lid') + scr), flash = clamp(g(p, 'glow') + form), empty = form > 0.5 || g(p, 'eyeLime') > 0.5;
  for (const s of [-1, 1]) {
    const lid = clamp(lid0 + g(p, s > 0 ? 'winkR' : 'winkL')), E = H.at(6.0, s * 4.35, 2.1).turn(s * 0.56).pitch(-0.12).roll(-s * 0.2), Q = (y: number, z: number, x = 1.6) => E.p(x, s * y, z), rw = 3.25, rh = 2.85, shut = lid > 0.86; r.tag = 'глаз' + (s < 0 ? 'Л' : 'П');
    r.ell(E, [-0.3, 0, 0], [1.25, rw + 0.9, rh + 0.85], M.ring); r.ell(E, [0.35, 0, 0], [1.35, rw, rh], eye(s, { x: g(p, 'eyeX'), y: g(p, 'eyeY'), cross: g(p, 'cross'), pupil: clamp(g(p, 'pupil', 0.25)), flash, lid, empty }));
    if (lid > 0.01) { const lv = shut ? -0.9 : 1 - 2 * lid, z = rh * lv, hw = rw * Math.sqrt(Math.max(0, 1 - lv * lv)); r.ell(E, [0.5, 0, 0], [1.45, rw + 0.2, rh + 0.2], M.lid, (q) => q[2] < lv); wire(r, [Q(-1.9, rh * 0.74, 1.2), Q(0, rh * 0.86, 1.4), Q(2.1, rh * 0.72, 1.1)], M.lockDk.T[1], 0, 0.45, 0.7); if (!shut) wire(r, [Q(-hw, z, 1.2), Q(-hw * 0.5, z - 0.16, 1.8), Q(0, z - 0.2, 1.95), Q(hw * 0.5, z - 0.12, 1.8), Q(hw, z + 0.1, 1.2)], INK, 0, 0.8, 1.15); }
    if (shut) wire(r, [Q(-3.0, 0.1, 1.2), Q(-1.5, -0.8, 1.7), Q(0, -1.15, 1.9), Q(1.6, -0.7, 1.7), Q(3.4, 0.5, 1.0)], INK, 0, 0.9, 1.25);
    // стрелки: внутренний угол уходит к носу, внешний — к уху, под глазом светлая полоска
    wire(r, [Q(-3.1, -0.9, 1.1), Q(-4.1, -2.4, 0.9), Q(-4.5, -3.9, 0.6)], INK, 0, 0.6, 1.0); wire(r, [Q(3.2, 0.5, 0.9), Q(4.9, 1.5, 0.1)], INK, 0, 0.6, 1.0); wire(r, [Q(-2.5, -3.3, 1.0), Q(0, -3.95, 1.1), Q(2.7, -3.2, 0.6)], M.muz.T[4], form * 0.2, 0.5, 0.85);
    // надбровье: тяжёлая складка, опускается, когда хмурится
    const by = rh + 1.0 - frown * 1.4 + g(p, 'eyeY') * 0.3; tuft(r, Q(-3.4, by - 1.0 - frown * 0.4, 0.9), Q(3.9, by + 0.7, -0.4), 0.95, H.v(1, 0, 0.7), M.furHi, M.lock, 0.24); tuft(r, Q(-2.6, by + 0.5, 0.4), Q(2.0, by + 1.7, -0.6), 0.6, H.v(1, 0, 0.7), M.lock, M.lockDk, 0.2);
    j[s > 0 ? 'eyeR' : 'eyeL'] = Q(0, 0, 1.6);
  }
  // усы и вибриссы
  r.tag = 'усы'; const wh = g(p, 'whisk'), wc = mixc([236, 222, 255], LIMEHI, form); for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) wire(r, [P(10.7 - k * 0.45, s * (3.3 + k * 0.1), -2.6 - k * 0.55), P(11.0 + wh * 1.6 - k * 0.5, s * (7.0 - k * 0.2), -2.2 - k * 1.0 + wh * 0.5), P(9.6 + wh * 3.4 - k * 0.9, s * (12.6 - k * 0.9), -2.6 - k * 1.9 + wh * 1.1)], wc, 0.1, 0.35, 0.72); for (let k = 0; k < 6; k++) r.dot(P(10.9 - (k % 3) * 0.75, s * (2.7 + (k % 3) * 0.55), -2.5 - (k >> 1) * 0.7), M.muzDk.T[0], 0, 0.42, 0.9); for (let k = 0; k < 2; k++) wire(r, [P(5.0, s * (3.6 + k * 1.0), 5.2), P(7.4 + wh, s * (6.4 + k * 1.5), 8.6 - k * 0.8)], wc, 0.05, 0.3, 0.55); }
  // уши: круглые, с бахромой внутри
  for (const s of [-1, 1]) {
    const e = g(p, s < 0 ? 'earL' : 'earR'), fl = g(p, s < 0 ? 'flopL' : 'flopR'), E = H.at(-2.6 - Math.max(0, -e) * 1.4, s * 6.7, 4.6).roll(s * (0.5 + Math.max(0, -e) * 0.85 + fl * 1.05)).pitch(-e * 0.4 - 0.05).turn(s * (0.34 - e * 0.22)), L = 9.4, N = s < 0 ? 'Л' : 'П'; r.tag = 'ухо' + N;
    const wd = (v: number) => 4.9 * Math.pow(Math.max(0, 1 - Math.pow(v, 2.1)), 0.62), at = (y: number, v: number, dp: number): V3 => E.p(-dp * (1 - y * y) * (1 - v * 0.7) - 0.8 * v * v, y * wd(v), v * L - 1.4), grid = (dp: number, w: number, v1: number) => Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, k) => at((k / 4 - 1) * w, Math.sin((i / 8) * HP) * v1, dp)));
    sheet(r, grid(2.8, 1, 0.99), M.furDk, M.furDk, (i, k) => [i * 1.4, k * 1.2], 1); sheet(r, grid(1.7, 0.95, 0.95), M.innerDk, M.furDk, (i, k) => [i, k], -1); sheet(r, grid(1.5, 0.68, 0.8), M.inner, M.furDk, (i, k) => [i, k], -1, 0.12);
    for (const y of [-1, 1]) for (let i = 0; i < 9; i++) { const v = Math.sin((i / 9) * HP) * 0.99, q = Math.sin(((i + 1) / 9) * HP) * 0.99; r.cap(at(y, v, 0), at(y, q, 0), 0.95 - v * 0.25, 0.95 - q * 0.25, M.sleek); }
    for (let k = 0; k < 5; k++) { const y = (k / 4) * 1.5 - 0.75; tuft(r, at(y, 0.02, 1.1), add(at(y * 0.6, 0.42 + 0.14 * Math.cos(y * 1.8) + (k & 1) * 0.08, 0.9), E.f, 0.3), 0.95, E.f, k & 1 ? M.muzHi : M.muz, M.muzDk, 0.14); }
    j[s < 0 ? 'earL' : 'earR'] = E.p(0, 0, 7.4);
  }
  r.hull('голова', P(-2.6, 0, 1.0), P(2.2, 0, 0.2), 7.6, 7.0); r.hull('голова', P(5, 0, -1.4), P(9.8, 0, -2.4), 4.9, 2.9); j.nose = P(12.9, 0, -0.8); j.chin = J.p(8, 0, -7);
}

/** Нарисовать Грависа. yaw — курс, feet — ступни в рамке земли, tail — углы двенадцати звеньев. Возвращает точки тела. */
export function drawGravis(r: Rig, p: Pose, yaw: number, feet: Record<string, V3>, tail: [number, number][]): Record<string, V3> {
  const hum = g(p, 'hum'), j: Record<string, V3> = {}, sit = smooth(g(p, 'sit')), lie = smooth(g(p, 'lie')), curl = g(p, 'curl'), lift = g(p, 'lift'), G = F3.yaw(yaw + g(p, 'turn'), [g(p, 'x'), g(p, 'y'), g(p, 'z')]), drop = g(p, 'crouch') * 6 + sit * 14 + lie * 14.5 - lift, gz = g(p, 'z'), above = (v: V3, h: number): V3 => (v[2] < gz + h ? [v[0], v[1], gz + h] : v);
  let B = G.at(0, 0, 31 - drop + g(p, 'bob')).pitch(g(p, 'pitch')).roll(g(p, 'roll')).turn(g(p, 'yawB'));
  const sitA = sit * 0.95 + g(p, 'rear'); if (sitA) B = B.at(-19, 0, -2).pitch(-sitA).at(19, 0, 2); const str = g(p, 'stretch'); if (str) B = B.at(-19, 0, 0).pitch(str * 0.32).at(19, 0, 0);
  const bend = g(p, 'bend') + curl, arch = g(p, 'arch'), br = g(p, 'breathe'), P0 = B.p(-19, 0, 1), C1 = B.p(18 - curl * 4, 0, -1 + g(p, 'chestDip')), ctrl = add(B.p(0, 0, 2 + arch * 6), B.s, bend * 14), che = curl ? add(C1, B.s, curl * 16) : C1, pel = curl ? add(add(P0, B.s, curl * 4), B.f, curl * 2) : P0;
  const spF = (u: number) => frameAlong(bez(pel, ctrl, che, u), bezD(pel, ctrl, che, u), B.u), Pf = spF(0), Mf = spF(0.5), Cf = spF(1), scL = g(p, 'scapL'), scR = g(p, 'scapR');
  j.chest = Cf.p(10, 0, -4); j.back = Mf.p(0, 0, 9); j.rump = Pf.p(-12, 0, 2); j.belly = Mf.p(0, 0, -8);

  // ——— туловище ———
  r.tag = 'тело'; const Z = (F: F3, x: number, z: number, w: number, a: number, b: number, e = 2.1): Sec => ({ c: F.p(x, 0, z), s: F.s, f: F.u, w, a, b, e });
  const S = hide(r, [Z(Pf, -12.8, 1.4, 1.6, 1.4, 1.4), Z(Pf, -11.6, 1.2, 4.6, 4.4, 4.6), Z(Pf, -8.6, 0.7, 7.4, 7.0, 7.6), Z(Pf, -3.5, 0.2, 8.6, 8.4, 9.0), Z(spF(0.1), 0, 0.1, 8.6, 7.9, 8.4), Z(spF(0.28), 0, 0.4, 7.3 + br * 0.2, 7.4, 5.9), Z(spF(0.46), 0, 0.3, 7.4 + br * 0.5, 7.0, 6.6 + br * 0.4), Z(spF(0.64), 0, -0.5, 8.4 + br * 0.6, 7.9, 9.0 + br * 0.5), Z(spF(0.82), 0, -1.2, 9.2 + br * 0.6, 8.9, 11.0 + br * 0.5), Z(Cf, 0, -1.6, 9.3 + br * 0.4, 9.4, 11.6 + br * 0.4), Z(Cf, 5.5, -1.2, 8.4, 9.0, 11.0), Z(Cf, 9.6, -1.0, 6.4, 7.4, 8.4), Z(Cf, 12.2, -1.4, 3.4, 4.2, 4.6), Z(Cf, 13.0, -1.6, 1.0, 1.2, 1.2)], { n: 34, m: 62, cap0: true, cap1: true, mat: (t, a) => { const y = Math.sin(a); return y < -0.82 ? M.furDk : M.fur; },
    bump: (t, a) => { const m = (tt: number, aa: number, rt: number, ra: number, h: number, s = 0) => lump(t, a, tt, aa, rt, ra, h * (s > 0 ? 0 : 1)) + lump(t, a, tt, Math.PI - aa, rt, ra, h * (s < 0 ? 0 : 1)); void s0; return m(0.22, 0.2, 0.1, 0.75, 0.17) + m(0.36, -0.1, 0.07, 0.7, -0.09) + m(0.7, 0.95, 0.05, 0.34, 0.16) + lump(t, a, 0.7, 0.95, 0.05, 0.34, 0.07 * scR) + lump(t, a, 0.7, Math.PI - 0.95, 0.05, 0.34, 0.07 * scL) + m(0.74, 0.0, 0.08, 0.6, 0.17) + m(0.6, 0.1, 0.04, 0.7, -0.08) + m(0.5, -0.5, 0.1, 0.4, 0.06) + lump(t, a, 0.45, HP, 0.3, 0.16, -0.035) + (t > 0.44 && t < 0.62 ? 0.014 * Math.sin(t * 150) * Math.max(0, Math.cos(a) ** 2 - 0.2) : 0) + m(0.9, -0.9, 0.05, 0.4, 0.08); } });
  // пряди: загривок, грудь, край живота, круп
  r.tag = 'шерсть'; for (let i = 0; i < 9; i++) for (const k of [-1, 0, 1]) hair(r, S, 0.86 - i * 0.02 - Math.abs(k) * 0.008, HP + k * 0.34 + (i & 1) * 0.12, 2.8, 0.85, (i + k) & 1 ? M.furHi : M.lock, M.lockDk, 0.4, -1);
  for (let q = 0; q < 5; q++) for (let k = -3; k <= 3; k++) { const c = S(0.95 - q * 0.028, -HP + k * 0.24 + 3.4 * 0 + (q & 1) * 0.12, 0); tuft(r, c.p, add(add(add(c.p, c.d, -1.7), c.n, 0.9), B.u, -1.6), 0.95, c.n, (q + k) & 1 ? M.furHi : M.lock, M.lockDk, 0.3); }
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const t = 0.32 + i * 0.022; hair(r, S, t, s > 0 ? -0.95 : Math.PI + 0.95, 2.4, 0.75, i & 1 ? M.lock : M.furHi, M.lockDk, 0.7, -1); }
  // звёзды созвездия по хребту и бокам, тонкие нити между ними
  if (form > 0.05) { r.tag = 'звёзды'; for (const s of [-1, 1]) { const st = [[0.12, 0.7], [0.2, 0.28], [0.3, 0.72], [0.42, 0.2], [0.53, 0.66], [0.64, 0.12], [0.74, 0.5], [0.84, 0.02]].map(([t, a]) => S(t, s > 0 ? a : Math.PI - a, 0.25).p); st.forEach((q, i) => { const on = clamp(form * 9 - i); if (on <= 0) return; if (i) r.line(st[i - 1], mixV(st[i - 1], q, on), LIME, 0.7, 0.5, 0.42); r.dot(q, LIMEHI, 0.95, 0.75 + 0.25 * Math.sin(clock * 3 + i * 1.9), 0.8); }); } }
  r.hull('тело', Pf.p(-4, 0, 0), Mf.p(-3, 0, 0.2), 7.4, 6.4); r.hull('тело', Mf.p(0, 0, 0), Cf.p(3, 0, -1.8), 6.6, 8.2);

  // ——— ноги ———
  const fb = clamp(g(p, 'footBody')), ax = (a: V3, b: V3) => (fb ? norm(mixV(a, b, fb)) : a), LG = new F3(G.o, ax(G.f, B.f), ax(G.s, B.s), ax(G.u, B.u));
  for (const [key, hip, fore, side] of [['fl', Cf.p(4, -5.9, -6), true, -1], ['fr', Cf.p(4, 5.9, -6), true, 1], ['hl', Pf.p(-1, -6.2, -3), false, -1], ['hr', Pf.p(-1, 6.2, -3), false, 1]] as [string, V3, boolean, number][]) {
    const fp = feet[key], on = G.p(fp[0], fp[1], fp[2]), foot = above(fb ? mixV(on, B.p(fp[0], fp[1], fp[2] - (31 - drop - lift)), fb) : on, 0), reach = g(p, 'reach_' + key), N = { fl: 'ПЛ', fr: 'ПП', hl: 'ЗЛ', hr: 'ЗП' }[key]!; r.tag = 'нога' + N;
    const PF = new F3(foot, LG.f, LG.s, LG.u).turn(g(p, 'pawTurn_' + key)).pitch(g(p, 'pawPitch_' + key));
    if (fore) {
      let wr = add(add(foot, LG.u, 2.9 * (1 - lie * 0.5)), LG.f, -1.3 - lie * 2.5 - reach * 2); const L = DIM.upperFore + DIM.lowerFore - 0.2, d = sub(wr, hip); if (len(d) > L) wr = add(hip, d, L / len(d));
      wr = above(wr, 2); const el = above(ik(hip, wr, DIM.upperFore, DIM.lowerFore, add(mul(B.f, -1), LG.s, side * (0.25 + lie * 0.9))), 2.7), top = add(add(hip, B.u, 5.4), B.f, -1.4), ank = PF.p(-0.2, 0, 1.6);
      const Q = hide(r, chain([top, add(hip, B.u, 1.4), mixV(hip, el, 0.45), el, mixV(el, wr, 0.3), mixV(el, wr, 0.72), wr, ank], [[1.6, 3.0, 3.0], [4.3, 6.2, 5.6], [4.0, 4.9, 4.7], [3.2, 3.2, 3.9], [3.1, 3.5, 3.4], [2.4, 2.5, 2.5], [2.45, 2.6, 2.3], [2.5, 2.4, 2.2]], add(B.f, LG.f, 0.6)), { n: 20, m: 34, cap0: true, cap1: true, mat: (t) => (t > 0.86 ? M.sleek : limb), bump: (t, a) => lump(t, a, 0.36, side > 0 ? Math.PI : 0, 0.1, 0.6, 0.1) + lump(t, a, 0.62, HP * 0.7, 0.08, 0.5, 0.1) + lump(t, a, 0.45, -HP, 0.04, 0.5, 0.12) });
      r.tag = 'шерсть'; for (let i = 0; i < 6; i++) hair(r, Q, 0.4 + i * 0.062, -HP + (i & 1 ? 0.24 : -0.2), 2.2, 0.68, i & 1 ? M.furHi : M.lock, M.lockDk, 0.8);
      r.hull('нога' + N, hip, el, 3.7, 2.6); r.hull('нога' + N, el, wr, 2.6, 1.9); j['wrist_' + key] = wr;
    } else {
      const fold = Math.max(sit, lie), rise = 7.5 * (1 - fold) + 1.8 * fold; let hk = add(add(foot, LG.u, rise), LG.f, -3.6 - fold * 6); const L = DIM.thigh + DIM.shin - 0.2, d = sub(hk, hip); if (len(d) > L) hk = add(hip, d, L / len(d));
      hk = above(hk, 1.8); const kn = above(ik(hip, hk, DIM.thigh, DIM.shin, add(B.f, LG.s, side * 0.15)), 3), top = add(add(hip, B.u, 6.2), B.f, -2.0), ank = PF.p(-0.6, 0, 1.6);
      const Q = hide(r, chain([top, add(add(hip, B.u, 1.4), B.f, -1.2), mixV(hip, kn, 0.45), kn, mixV(kn, hk, 0.3), mixV(kn, hk, 0.78), hk, mixV(hk, ank, 0.5), ank], [[1.6, 3.4, 3.4], [4.2, 7.0, 7.0], [4.4, 6.0, 6.6], [3.3, 3.8, 4.0], [2.9, 3.0, 4.1], [2.1, 2.0, 2.5], [2.0, 2.0, 2.4], [2.1, 2.1, 2.0], [2.4, 2.4, 2.0]], add(B.f, LG.f, 0.5)), { n: 20, m: 38, cap0: true, cap1: true, mat: (t) => (t > 0.86 ? M.sleek : limb), bump: (t, a) => lump(t, a, 0.2, side > 0 ? Math.PI : 0, 0.13, 0.8, 0.1) + lump(t, a, 0.5, -HP, 0.07, 0.6, 0.12) });
      r.tag = 'шерсть'; for (let i = 0; i < 6; i++) hair(r, Q, 0.26 + i * 0.05, -HP + (i & 1 ? 0.3 : -0.2), 2.5, 0.75, i & 1 ? M.furHi : M.lock, M.lockDk, 0.8); hair(r, Q, 0.72, -HP, 1.6, 0.7, M.furHi, M.lockDk, 1.1);
      r.hull('нога' + N, hip, kn, 4.0, 2.9); r.hull('нога' + N, kn, hk, 2.5, 1.7); r.hull('нога' + N, hk, ank, 1.7, 1.7); j['hock_' + key] = hk;
    }
    // лапа: пясть, четыре пальца с костяшками и когтями, пряди между ними
    r.tag = 'лапа' + N; const k = fore ? 1 : 0.92; r.ell(PF, [1.0 * k, 0, 1.75], [3.9 * k, 3.1 * k, 1.95], M.paw);
    for (let t = 0; t < 4; t++) { const y = (t - 1.5) * 1.42 * k, x = (3.3 - Math.abs(t - 1.5) * 0.55) * k, a = PF.p(x, y, 1.75), b = PF.p(x + 1.7, y * 1.1, 1.12); r.cap(a, b, 1.2, 1.02, M.paw); if (g(p, 'pawPitch_' + key) < -0.5) r.ell(PF, [x + 1.3, y * 1.1, 0.25], [0.8, 0.62, 0.4], M.pad); talon(r, PF.p(x + 2.35, y * 1.12, 1.25), PF.f, mul(PF.u, -1), 1.75, 0.42, M.claw); }
    if (g(p, 'pawPitch_' + key) < -0.5) r.ell(PF, [1.0, 0, 0.1], [1.7, 1.8, 0.55], M.pad); for (let t = -1; t <= 1; t++) tuft(r, PF.p(1.4, t * 1.42, 3.2), PF.p(4.4, t * 1.44, 2.5), 0.6, PF.u, t ? M.lock : M.furHi, M.lockDk, 0.2);
    j['paw_' + key] = PF.p(fore ? 4 : 3.5, 0, 1.4);
  }

  // ——— хвост ———
  { let at = Pf.p(-10.6, 0, 3.4), dir = norm(add(mul(Pf.f, -1), Pf.u, -0.35)); const up = Pf.u, Q: V3[] = [add(at, dir, -2.6), at]; for (let i = 0; i < DIM.tailN; i++) { const [a, b] = tail[i] ?? [0, 0]; dir = norm(rot(rot(dir, up, a), cross(dir, up), -b)); const to = above(add(at, dir, DIM.tailSeg), 4.2); dir = norm(sub(to, at)); at = add(at, dir, DIM.tailSeg); Q.push(at); if (i === 5) j.tailMid = at; } j.tailTip = at; r.tag = 'хвост'; const n = Q.length;
    const T = hide(r, chain(Q, Q.map((_, i) => { const k = i / (n - 1), w = i === n - 1 ? 1.2 : 3.1 - k * 0.7 + 0.35 * Math.sin(k * 9); return [w, w, w]; }), add(up, Pf.s, 0.01)), { n: 16, m: 52, cap0: true, cap1: true, mat: (t) => (t > 0.9 ? M.furDk : t > 0.4 && Math.floor(t * 26) % 4 === 0 ? M.furDk : limb) });
    r.tag = 'шерсть'; for (let i = 0; i < 12; i++) for (let k = 0; k < 4; k++) { const h = hash(i, k, 40); if (h < 0.35 && i < 9) continue; const ta = (k / 4) * TAU + h * 2, tn = T(0.2 + i * 0.064, ta, 0); if (tn.n[2] < -0.3 && tn.p[2] < gz + 3) continue; hair(r, T, 0.2 + i * 0.064, ta, 2.4 + h * 1.4, 0.8, k & 1 ? M.furHi : M.lock, M.lockDk, 0.6); } for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, e1 = norm(cross(dir, Math.abs(dir[2]) > 0.9 ? [1, 0, 0] : SZ)), e2 = cross(dir, e1), o = add(mul(e1, Math.cos(a)), e2, Math.sin(a)); if (at[2] < gz + 5 && o[2] < -0.2) continue; tuft(r, add(add(at, dir, -3.4), o, 1.4), add(add(at, dir, 3.0 + (k & 1)), o, 0.7), 1.25, o, k & 1 ? M.furHi : M.lock, M.lockDk, 0.18); }
    for (let i = 2; i + 1 < n; i++) r.hull('хвост', Q[i], Q[i + 1], 2.2); }

  // ——— шея и голова ———
  const nb = Cf.p(8, 0, 4), Hb = new F3(nb, Cf.f, Cf.s, Cf.u).pitch(sitA * 0.92 - (str ? str * 0.32 : 0)), nu = 1.28 + g(p, 'neck'), nd = norm(add(mul(Hb.f, Math.cos(nu)), Hb.u, Math.sin(nu))), hy = g(p, 'headYaw') + curl * 2.2, hc = add(nb, rot(nd, Hb.u, hy * 0.4), 13.5 + g(p, 'neckLen')), Hf = new F3(hc, Hb.f, Hb.s, Hb.u).turn(hy).pitch(g(p, 'headPitch')).roll(g(p, 'headRoll')).scale(HEAD);
  r.tag = 'шея'; const nk = norm(sub(hc, nb)), NS = hide(r, chain([Cf.p(0, 0, 1), Cf.p(4.5, 0, 2.5), mixV(nb, hc, 0.3), mixV(nb, hc, 0.66), add(hc, norm(Hf.f), -3.2), add(hc, norm(Hf.f), -1)], [[5.0, 6.4, 5.0], [8.2, 9.0, 8.6], [7.8, 8.2, 8.4], [7.0, 7.2, 7.4], [6.4, 6.4, 6.6], [4, 4, 4]], norm(Hf.f)), { n: 24, m: 24, mat: M.sleek });
  r.tag = 'шерсть'; for (let q = 0; q < 4; q++) for (let k = 0; k < 11; k++) { const h = hash(q, k, 60); hair(r, NS, 0.68 - q * 0.1, (k / 11) * TAU + (q & 1) * 0.28, 2.8 + h * 1.2, 1.0, (q + k) & 1 ? M.furHi : M.lock, M.lockDk, 0.7, -1); }
  r.hull('шея', nb, mixV(nb, hc, 0.7), 6.6, 5.6); j.head = hc; j.neck = mixV(nb, hc, 0.3); head(r, Hf, p, j);

  // ——— каменные плиты ———
  const rk = smooth(g(p, 'rings')), gone = (i: number) => g(p, 'pl' + i) >= 1 || rk >= 0.98, gap = Math.max(1.1, 1.5 + g(p, 'plates') * 4) + hum * 0.4 * Math.sin(g(p, 'humT') * TAU * 6), pg = (i: number) => g(p, 'pg' + i) * 4, glow = clamp(g(p, 'plates') * 0.4);
  const crown = Hf.at(-0.6, 0, 7.5 + (gap * 0.55 + pg(0) + g(p, 'crownBob')) / HEAD); j.crown = crown.p(0, 0, 1.6);
  if (!gone(0)) { r.tag = 'корона'; const c = crown.pitch(-0.1 + g(p, 'pt0')).roll(g(p, 'pr0')); plate(r, c, 3.9, 3.8, 1.0, M.rock[4], 3, glow); // зубцы стоят по краю, посередине — гнездо для любимого камня
    for (const [y, x, l, w, o] of [[-3.4, 0.2, 4.6, 1.15, -0.34], [3.4, 0.2, 4.6, 1.15, 0.34], [-2.2, -2.0, 6.6, 1.2, -0.16], [2.2, -2.0, 6.6, 1.2, 0.16], [0, -3.0, 8.4, 1.4, 0]] as number[][]) { shard(r, c.p(x, y, 0.2), c.v(-0.24, o, 1), l * HEAD, w * HEAD, M.rock[4], y); wire(r, [c.p(x + 0.9, y * 1.02, 1.2), c.p(x + 0.95 - 0.05 * l, y * 1.02 + o * l * 0.35, 1 + l * 0.35), c.p(x + 0.5 - 0.1 * l, y + o * l * 0.62, l * 0.68)], crackC(glow), 0.9, 1.1, 0.36); }
    gem(r, c.p(4.3, 0, 1.1), c.v(1, 0, 0.35), 2.3, M.power); hoop(r, c.p(4.0, 0, 1.0), norm(c.s), norm(c.u), 2.5, 0.42, () => M.brass, 10); }
  r.tag = 'плиты'; const spine = (i: number) => spF(0.9 - i * 0.2).at(0, 0, 7.9 + Math.max(0, 2 - i) * 0.35 + gap + pg(i + 1) + g(p, 'plateWave') * Math.sin(g(p, 'phaseW') * TAU - i * 0.8) * 1.1);
  for (let i = 0; i < 5; i++) { if (gone(i + 1)) continue; const c = spine(i).pitch(0.16 + g(p, 'pt' + (i + 1))).roll(g(p, 'pr' + (i + 1))), k = 1 - Math.abs(i - 1.6) * 0.07; plate(r, c, 5.0 * k, 4.6 * k, 1.5, M.rock[(i * 3 + 1) % 5], 11 + i, glow, true); shard(r, c.p(-1.6 * k, 0, 0.9), c.v(-0.7, 0, 1), 4.6 * k, 1.5 * k, M.rock[(i * 3 + 1) % 5], i); if (i === 2) j.spinePlate = c.p(0, 0, 1); }
  for (const s of [-1, 1]) {
    const a = s < 0 ? 6 : 7, b = s < 0 ? 8 : 9, side = (F: F3, x: number, y: number, z: number, i: number, tip: number) => { const e = gap + pg(i), q = F.at(x, s * (y + e * 0.62), z + e * 0.42), o = norm(add(mul(F.s, s * Math.cos(tip)), F.u, Math.sin(tip))), f = F.f, u = norm(cross(o, f)); return new F3(q.o, o, f, mul(u, dot(u, F.u) < 0 ? -1 : 1)).roll(g(p, 'pr' + i)).pitch(g(p, 'pt' + i)); };
    if (!gone(a)) shield(r, side(Cf, 1.6, 9.2, 3.0, a, 0.3), 5.6, 5.6, M.rock[2], 21 + s, 0, glow); if (!gone(b)) shield(r, side(Pf, -2.2, 9.0, 1.2, b, 0.26), 5.8, 5.6, M.rock[1], 31 + s, 1, glow);
  }
  j.shoulder = Cf.p(2.5, 8.6, 4.5); const homeOf = (i: number): V3 => (i === 0 ? crown.o : i <= 5 ? spine(i - 1).o : i <= 7 ? Cf.p(1.6, (i === 6 ? -1 : 1) * (9.2 + (gap + pg(i)) * 0.62), 3.0 + (gap + pg(i)) * 0.42) : Pf.p(-2.2, (i === 8 ? -1 : 1) * (9 + (gap + pg(i)) * 0.62), 1.2 + (gap + pg(i)) * 0.42)); for (let i = 0; i < 10; i++) j['plate' + i] = homeOf(i);

  // ——— ошейник: семь огранённых камней на орбите ———
  r.tag = 'ошейник'; const cc = mixV(nb, hc, 0.24), n1 = norm(cross(nk, SZ)), n2 = cross(nk, n1), cR = 9.9 + g(p, 'collarOut') + rk * 2, spin = g(p, 'collarSpin') * TAU, on = (a: number, R = cR): V3 => add(add(cc, n1, Math.cos(a) * R), n2, Math.sin(a) * R);
  for (let i = 0; i < 56; i++) { const a = spin + (i / 56) * TAU; r.line(on(a, cR - 0.3), on(a + TAU / 56, cR - 0.3), (i * 7) % 56 < 8 ? LIMEHI : i & 1 ? LIME : LIMEDK, 0.7, 0.35, 0.5); }
  for (let i = 0; i < 7; i++) { if (g(p, 'c' + i) >= 1) continue; const a = spin + (i * TAU) / 7, c = on(a), o = norm(sub(c, cc)); gem(r, c, o, 2.15, M.gems[i % 5], i); hoop(r, add(c, o, -0.15), n2, nk, 0.01, 0.01, () => M.brass, 1); const e1 = norm(cross(o, nk)); hoop(r, c, e1, norm(nk), 2.3, 0.34, () => M.brass, 8); }
  // ——— отвес: латунный груз на витом шнурке, скользит по груди и щекам, а не сквозь них ———
  { r.tag = 'отвес'; const top = add(cc, n2, cR * 0.97), ang = g(p, 'grav') * Math.PI + g(p, 'swing'), L0 = 8.8; let dn = norm(rot(rot([0, 0, -1], G.s, ang), G.f, g(p, 'swingS') + g(p, 'plumbSpin'))), b = add(top, dn, L0);
    const solid: [V3, number][] = [[Hf.p(-0.6, 0, 0.8), 14], [Hf.p(6, 0, -2.4), 8.2], [Cf.p(2, 0, -2.0), 14.6], [cc, 9.4]]; for (let it = 0; it < 4; it++) for (const [c, R] of solid) { const d = sub(b, c), l = len(d); if (l < R && l > 1e-4) b = add(c, d, R / l); b = above(b, 2.6); } if (len(sub(b, top)) > 1e-4) dn = norm(sub(b, top)); { const dz = Math.max(dn[2], (gz + 1.6 - b[2]) / 8.4); if (dz > dn[2]) { let h: V3 = [dn[0], dn[1], 0]; if (len(h) < 0.05) h = [Cf.f[0], Cf.f[1], 0]; h = norm(h); const c = Math.sqrt(Math.max(0, 1 - dz * dz)); dn = [h[0] * c, h[1] * c, dz]; } }
    const ink = g(p, 'plumbIn', 1); b = add(b, [10, 14, 28], (1 - ink) ** 2); if (ink >= 0.98) for (let i = 0; i < 8; i++) r.line(mixV(top, b, i / 8), mixV(top, b, (i + 1) / 8), i & 1 ? M.brass.T[3] : M.brass.T[0], 0, 0.35, 0.75);
    if (ink > 0) { const q = (k: number) => add(b, dn, k), sx = norm(cross(dn, Math.abs(dn[2]) > 0.95 ? [0, 1, 0] : SZ)), sy = cross(dn, sx); r.ball(b, 0.95, M.brass); r.cap(q(0.8), q(1.5), 1.0, 1.95, M.brass); r.cap(q(1.5), q(2.6), 2.25, 2.25, M.brass); hoop(r, q(1.5), sx, sy, 2.3, 0.3, () => M.brassDk, 12); hoop(r, q(2.9), sx, sy, 2.3, 0.3, () => M.brassDk, 12); r.cap(q(2.8), q(6.4), 2.1, 0.55, M.brass); r.cap(q(6.2), q(8.0), 0.55, 0.12, M.steel); r.hull('отвес', b, q(6), 1.4, 0.7); } j.plumb = add(b, dn, 3); }

  // ——— кольца второй формы: две орбиты, внутренняя быстрее (как у настоящих спутников) ———
  if (rk > 0.01) {
    r.tag = 'кольца'; const ctr = Mf.p(0, 0, 3), or = ringAt(p), wob = g(p, 'ringWob'), fill = clamp(g(p, 'ringFill', 1));
    const orbit = (R: number, n: number, turn: number, big: number, seed: number) => {
      const at = (a: number, dz = 0, k = 1): V3 => add(ctr, or([Math.cos(a) * R * rk * k, Math.sin(a) * R * rk * k, dz])), wb = (u: number) => [1 + wob * 0.16 * Math.sin(u * 2.3 + seed), wob * 4 * Math.sin(u * 1.7 + seed * 2)];
      for (let k = 0; k < n; k++) { if (k >= n * fill - 1e-6) continue; const a = turn * TAU + (k * TAU) / n, [q, dz] = wb(k), c = at(a, dz, q), F = F3.yaw(a + HP, c).roll(0.5 + k).pitch(0.25 * Math.sin(k * 3 + clock)); if (k % big === 0) plate(r, F, 3.9 + (k % 2), 3.1, 1.4, M.rock[(k + seed) % 5], 40 + k, 0.4); else if (k % big === 1) gem(r, c, F.u, 1.75, M.gems[k % 5], k); else gem(r, c, F.f, 1.15, k % 3 ? M.rock[(k + 2) % 5] : M.power, k); }
      const m = Math.round(R * 4); for (let i = 0; i < m * fill; i++) { const a = turn * TAU + (i / m) * TAU, u = ((i / m) * n) / big, tr = 1 - (u - Math.floor(u)); r.line(at(a), at(a + TAU / m), tr > 0.72 ? LIMEHI : tr > 0.4 ? LIME : LIMEDK, 0.55 + tr * 0.4, 0.2, 0.34 + tr * 0.3); }
    };
    orbit(RING_R, 18, g(p, 'ringA'), 3, 1); orbit(RING_R * OUT, 28, g(p, 'ringB'), 4, 2);
    // плиты в полёте: со спины по дуге на орбиту, за ними лаймовый след
    for (let i = 0; i < 10; i++) { const fl = g(p, 'fly' + i); if (fl <= 0 || fl >= 1) continue; const far = g(p, 'flyR' + i) > 0.5, R = (far ? RING_R * OUT : RING_R) * Math.max(rk, 0.35), an = (g(p, far ? 'ringB' : 'ringA') + g(p, 'flyU' + i)) * TAU, goal = add(ctr, or([Math.cos(an) * R, Math.sin(an) * R, 0])), from = homeOf(i), pos = (e: number): V3 => { const q = mixV(from, goal, e * e * (3 - 2 * e)); return [q[0], q[1], q[2] + Math.sin(Math.PI * e) * 9]; }; plate(r, F3.yaw(fl * 7 + i, pos(fl)).roll(fl * 5 + i).pitch(fl * 3), 4.8 - fl, 4.2 - fl, 1.5, M.rock[(i * 3) % 5], 60 + i, 1); for (let q = 1; q <= 9; q++) { const e = fl - q * 0.03; if (e > 0) r.line(pos(e), pos(e + 0.03), q < 3 ? LIMEHI : q < 6 ? LIME : LIMEDK, 0.95 - q * 0.06, 0.3, 1.5 - q * 0.13); } }
    j.ringFront = add(ctr, or([0, RING_R * rk, 0])); j.ringCtr = ctr;
  }
  r.tag = undefined; return j;
}
const s0 = 0;
/** Точки тела без рисования. */
export const sockets2 = (p: Pose, yaw: number, feet: Record<string, V3>, tail: [number, number][]): Record<string, V3> => { const r = new Rig(); r.dry = true; return drawGravis(r, p, yaw, feet, tail); };
export type { RGB };
/** Каменные крошки и ядро метеорита. */
export function chip(r: Rig, at: V3, spin: number, R: number, k = 0): void { r.tag = 'камешки'; gem(r, at, [Math.sin(spin), Math.cos(spin * 0.7), 0.7], R * 1.35, M.rock[k % 5], spin); r.tag = undefined; }
