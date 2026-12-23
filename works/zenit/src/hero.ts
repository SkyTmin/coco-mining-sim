// Зенит, дракон солнца. Скелет, походка, крылья и все расстояния — из старой книги поз, чтобы трюки остались теми же;
// тело вылеплено заново: одна шкура от морды до хвоста с чешуёй внахлёст, рога с кольцами, бирюзовый гребень,
// крылья-витражи из гнутых полотнищ, солнце в золотой оправе на груди. Мир рига: x вправо, y к зрителю, z вверх.
import { add, clamp, cross, dot, len, mixV, norm, sub, type RGB, type V3 } from '../engine/math';
import { CAM } from '../engine/camera';
import { hide, lump, mul, sheet, spline, talon, tuft, wire, type Sec } from '../engine/body';
import { goalAt, hash, ik, toLocal, type JointPose } from '../engine/old';
import { F3, Rig, type Mat } from '../engine/rig';
import { clips, HIP, TAU } from './poses';
import { CLAW, CORONA, CORONA_D, eye, FIREMAT, GEM, GLASS, GLASS_D, GOLD, GOLD_D, INK, look, M, MOON, MOUTH, night, PEARL, S, SOCKET, TONGUE, TOOTH, WEB, WINGFLIP, type Duo } from './skin';

export interface Pose { r: Rig; front: Rig | null; j: Record<string, V3>; dx: number; dy: number; sx: number; sy: number; flash: number; hidden: boolean; overAll: boolean; form: number; shadow: boolean; heat: number; night: number }
const sat = (x: number) => clamp(x), smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a: number, b: number, u: number) => a + (b - a) * u, HP = Math.PI / 2, SZ: V3 = [0, 0, 1];
const vlerp = (a: V3, b: V3, u: number): V3 => mixV(a, b, u);
type J = Record<string, V3>;
export const YAW = 0.62, HEAD_SCALE = 1.42, STRIDE = 40 / 4.6, PEEK_TOP = 80, REST_OPEN = 0.4;
const NM = (s: number) => (s < 0 ? 'Л' : 'П'), LR = (s: number) => (s < 0 ? 'L' : 'R');
/** Насколько далеко волна переворота ушла от груди: части по этому числу выбирают день или ночь. */
const limbHide = (r: Rig, P: V3[], R: number[][], front: V3, mat: (t: number, a: number) => Mat, tag: string, n = 14, m = 0, bump?: (t: number, a: number) => number) => {
  r.tag = tag; for (let i = 0; i + 1 < P.length; i++) r.hull(tag, P[i], P[i + 1], R[i][0] * 0.86, R[i + 1][0] * 0.86);
  const K: Sec[] = P.map((c, i) => { const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])); let f = add(front, d, -dot(front, d)); if (len(f) < 0.05) f = cross(d, [0, 1, 0]); f = norm(f); return { c, s: norm(cross(d, f)), f, w: R[i][0], a: R[i][1], b: R[i][2] ?? R[i][1] }; });
  return hide(r, K, { n, m: m || (P.length - 1) * 4, mat, bump, cap0: true, cap1: true });
};
function frameF(o: V3, fwd: V3, up: V3): F3 { const f = norm(fwd); let s = cross(up, f); if (len(s) < 1e-4) s = cross(SZ, f); s = norm(s); return new F3(o, f, s, cross(f, s)); }
function lineFrames(P: V3[], start: number, up0: V3): F3[] {
  const n = P.length, tan = (i: number) => norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])), make = (i: number, up: V3) => { const f = tan(i); let u = add(up, f, -dot(up, f)); if (len(u) < 1e-4) u = cross(f, [0, 1, 0]); u = norm(u); return new F3(P[i], f, cross(u, f), u); };
  const out: F3[] = new Array(n); out[start] = make(start, up0); for (let i = start + 1; i < n; i++) out[i] = make(i, out[i - 1].u); for (let i = start - 1; i >= 0; i--) out[i] = make(i, out[i + 1].u); return out;
}
const blendFrame = (a: F3, b: F3, u: number): F3 => frameF(vlerp(a.o, b.o, u), norm(vlerp(a.f, b.f, u)), norm(vlerp(a.u, b.u, u)));
/** Язык пламени короны. */
function tongue(r: Rig, a: V3, dir: V3, side: V3, l: number, w: number, ph: number, m: Mat = CORONA): void { if (r.dry || r.thin) return; let p = a; for (let k = 1; k <= 4; k++) { const u = k / 4, q = add(add(a, dir, l * u), side, Math.sin(ph + u * 2.6) * l * 0.26 * u); r.cap(p, q, w * (1.25 - u * 0.95), w * (1.25 - u * 1.18) + 0.05, k > 2 ? CORONA_D : m); p = q; } }

// ——— голова ———
interface Face { blink: number; lid: number; snarl: number; roar: number; lookX: number; lookY: number; wide: number; fire: number; ph: number; fold: number; barbel: V3 }
function head(r: Rig, H: F3, j: J, p: Face): void {
  const d = 0.75, P = (x: number, y: number, z: number) => H.p(x, y, z), open = sat(p.roar + p.snarl * 0.3 + p.fire * 0.9), fine = M(S.fine, d), back = M(S.back, d), lip = M(S.lip, d), bone = M(S.bone, d), horn = M(S.horn, d), finM = M(S.fin, 0.9), finD = M(S.finDk, 0.9);
  r.tag = 'голова'; const K = [[-4.6, 0.7, 0.6, 0.6, 0.6], [-3.8, 0.75, 2.3, 2.1, 2.2], [-1.9, 0.85, 3.3, 2.75, 2.7, 2.2], [0.4, 0.85, 3.5, 2.75, 2.6, 2.3], [2.3, 0.62, 3.05, 2.3, 2.3, 2.4], [4.1, 0.2, 2.4, 1.72, 1.9, 2.5], [5.9, -0.15, 2.05, 1.32, 1.6, 2.6], [7.7, -0.42, 1.88, 1.16, 1.4, 2.6], [9.2, -0.5, 1.8, 1.36, 1.35, 2.4], [10.3, -0.72, 1.35, 1.05, 1.15, 2.2], [10.9, -0.85, 0.5, 0.45, 0.5]];
  const mir = (t: number, a: number, tt: number, aa: number, rt: number, ra: number, h: number) => lump(t, a, tt, aa, rt, ra, h) + lump(t, a, tt, Math.PI - aa, rt, ra, h);
  const S1 = hide(r, K.map(([x, z, w, a, b, e]) => ({ c: P(x, 0, z), s: H.s, f: H.u, w, a, b, e })), { n: 34, m: 38, cap0: true, cap1: true,
    bump: (t, a) => mir(t, a, 0.36, 0.62, 0.13, 0.5, 0.17 + p.snarl * 0.05) + mir(t, a, 0.45, 0.2, 0.09, 0.32, -0.16) + mir(t, a, 0.26, -0.42, 0.13, 0.5, 0.12) + mir(t, a, 0.82, 0.75, 0.07, 0.4, 0.22) + mir(t, a, 0.62, -0.5, 0.16, 0.34, 0.07 + p.snarl * 0.1) + lump(t, a, 0.62, HP, 0.2, 0.2, 0.06),
    mat: (t, a) => { const y = a > Math.PI + HP ? a - TAU : a > HP ? Math.PI - a : a; if (t > 0.3 && y < -0.52) return lip; if (Math.abs(a - HP) < 0.34 && t < 0.86) return back; return fine; } });
  r.hull('голова', P(-1.6, 0, 0.8), P(1.6, 0, 0.6), 2.6, 2.4); r.hull('голова', P(3.4, 0, 0), P(9, 0, -0.5), 1.8, 1.3);
  // нижняя челюсть на шарнире
  const JJ = H.at(0.9, 0, -1.55).pitch(open * 0.66).at(-0.9, 0, 1.55), Q = (x: number, y: number, z: number) => JJ.p(x, y, z); r.tag = 'челюсть';
  const JK = [[0.2, -1.7, 1.4, 1.0, 1.0], [1.6, -2.05, 2.5, 0.75, 1.15], [3.6, -2.2, 2.2, 0.62, 1.1], [5.8, -2.3, 1.8, 0.5, 0.95], [7.8, -2.35, 1.55, 0.5, 0.85], [9.2, -2.35, 1.15, 0.45, 0.75], [9.9, -2.3, 0.4, 0.3, 0.3]];
  const belly = M(S.belly, d); hide(r, JK.map(([x, z, w, a, b]) => ({ c: Q(x, 0, z), s: JJ.s, f: JJ.u, w, a, b, e: 2.3 })), { n: 20, m: 20, cap0: true, cap1: true, mat: (_t, a) => { const w = Math.abs(a - 3 * HP); return w < 0.62 ? belly : w < 1.32 ? fine : lip; } });
  for (let k = 0; k < 3; k++) { const b = Q(8.6 - k * 1.7, 0, -3.05); tuft(r, b, add(b, JJ.v(-0.75, 0, -1), 1.7 - k * 0.3), 0.55, H.s, finM, finD, 0.25); }
  if (open > 0.05) {
    r.tag = 'рот'; r.ell(H.at(4.9, 0, -1.75 - open * 1.35), [0, 0, 0], [4.0, 1.75, 0.5 + open * 1.55], p.fire > 0.2 ? FIREMAT : MOUTH); r.ell(JJ, [5.0, 0, -1.72], [3.0, 1.05, 0.42], TONGUE); const tt = Q(8.4, 0, -1.55 + open * 0.3); r.cap(Q(6.4, 0, -1.6), tt, 0.6, 0.28, TONGUE);
  } else for (const s of [-1, 1]) { r.tag = 'губы'; wire(r, [P(10.4, s * 0.6, -1.72), P(8.6, s * 1.62, -1.86), P(6.4, s * 1.86, -1.82), P(4.2, s * 2.3, -1.75 + p.snarl * 0.3), P(2.4, s * 3.1, -1.35 + p.snarl * 0.5), P(1.2, s * 2.9, -0.7 + p.snarl * 0.4)], INK, 0, 0.75, 0.8); }
  r.tag = 'зубы'; const dn = H.v(0, 0, -1), jup = JJ.v(0, 0, 1);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) talon(r, P(9.7 - k * 1.12, s * (1.1 + k * 0.19), -1.55), dn, H.v(-1, 0, 0), k === 1 ? 1.75 + open * 0.35 : 0.72 + 0.32 * open + (k === 4 ? 0.35 : 0), k === 1 ? 0.42 : 0.3, TOOTH); if (open > 0.1) for (let k = 0; k < 5; k++) talon(r, Q(9.0 - k * 1.15, s * (0.95 + k * 0.2), -1.85), jup, H.v(-1, 0, 0), k === 0 ? 1.4 : 0.7, 0.3, TOOTH); }
  // ноздри, дымок в них, рог на носу и пластины по переносице
  r.tag = 'морда'; for (const s of [-1, 1]) { r.ell(H.at(10.0, s * 0.92, 0.12).turn(s * 0.5).pitch(-0.4), [0, 0, 0], [0.62, 0.3, 0.34], M(SOCKET, d)); }
  const nh = P(8.9, 0, 0.72); tuft(r, nh, add(nh, H.v(0.35, 0, 1), 2.1), 0.75, H.s, finM, finD, -0.25); for (let k = 0; k < 4; k++) { const b = P(7.4 - k * 1.35, 0, 0.75 + k * 0.32); tuft(r, b, add(b, H.v(-0.55, 0, 0.8), 1.25), 0.6, H.s, finM, finD, 0.2); }
  // глаз: янтарный, со щелью; тяжёлое веко в чешуе и костяная бровь
  for (const s of [-1, 1]) {
    const E = H.at(2.75, s * 2.5, 0.92).turn(s * 0.86).roll(-s * 0.16), ry = 1.72 + p.wide * 0.12, rz = 1.12 + p.wide * 0.26, sh = p.blink > 0.5, top = sh ? -0.75 : 0.62 - p.lid * 1.15 - p.snarl * 0.25 + p.wide * 0.3, A = (y: number, z: number, x = 0.72) => E.p(x, s * y, z); r.tag = 'глаз' + NM(s);
    r.ell(E, [-0.12, 0, 0], [0.62, ry + 0.42, rz + 0.4], M(SOCKET, d)); r.ell(E, [0.12, 0, 0], [0.66, ry, rz], eye(p.lookX * s, p.lookY, p.wide, -s));
    r.ell(E, [0.2, 0, 0], [0.72, ry + 0.14, rz + 0.14], fine, (q) => q[2] < top); r.ell(E, [0.2, 0, 0], [0.7, ry + 0.12, rz + 0.12], fine, (q) => q[2] > (sh ? -0.7 : -0.74)); const hw = Math.sqrt(Math.max(0.05, 1 - top * top)) * ry; wire(r, [A(-hw, top * rz - 0.1, 0.55), A(-hw * 0.4, top * rz + 0.04, 0.95), A(hw * 0.4, top * rz + 0.06, 0.95), A(hw, top * rz - 0.02, 0.5)], INK, 0, 0.5, 0.75);
    // бровь: гребень из трёх костяных пластин, конец отрывается шипом
    r.tag = 'бровь'; const b0 = P(4.7, s * 1.75, 1.15 - p.snarl * 0.35), b1 = P(2.6, s * 3.0, 2.35 - p.snarl * 0.2 + p.wide * 0.25), b2 = P(-0.4, s * 3.7, 3.0); r.cap(b0, b1, 0.42, 0.72, back); r.cap(b1, b2, 0.72, 0.4, back); talon(r, b2, H.v(-1, s * 0.45, 0.35), H.v(0, 0, 1), 2.3, 0.45, bone); for (let k = 0; k < 3; k++) { const q = vlerp(b0, b1, 0.35 + k * 0.36); tuft(r, q, add(q, H.v(-0.5, s * 0.5, 0.75), 0.95), 0.42, H.v(1, s, 0.4), finM, finD, 0.2); }
    j[s > 0 ? 'eyeR' : 'eyeL'] = A(0, 0);
  }
  // корона: два длинных витых рога и по два луча с перепонкой по бокам; во сне ложится назад
  for (const s of [-1, 1]) {
    r.tag = 'рог' + NM(s); const f = p.fold, B = P(-1.7, s * 1.65, 2.7), D1 = H.v(-0.9, s * (0.22 + 0.3 * f), 0.5 - 0.75 * f), c1 = add(B, D1, 4.4), c2 = add(add(B, D1, 8.6), H.v(0.15, s * 0.5, 1.3 * (1 - f))), tip = add(add(B, D1, 11.4), H.v(1.2, s * 0.7, 3.9 * (1 - f))), C = [B, c1, c2, tip], N = 7;
    for (let k = 0; k < N; k++) r.cap(spline(C, k / N), spline(C, (k + 1) / N), 1.12 * (1 - (k / N) ** 1.4 * 0.84), 1.12 * (1 - ((k + 1) / N) ** 1.4 * 0.84), horn); r.cap(add(B, D1, -0.4), add(B, D1, 0.7), 1.36, 1.24, GOLD); for (const g of [0.36, 0.42]) { const q = spline(C, g), q2 = spline(C, g + 0.03); r.cap(q, q2, 1.02, 1.0, GOLD); } j[s > 0 ? 'ray0' : 'rayL0'] = tip; j[s > 0 ? 'hornR' : 'hornL'] = tip; if (night > 0.05) r.dot(tip, [255, 255, 255], night, 1.1);
    r.tag = 'корона'; const rays: V3[][] = []; for (let k = 0; k < 4; k++) { const a = P(-1.0 - k * 0.25, s * (3.0 - k * 0.12), 1.5 - k * 1.05), dir = norm(H.v(-1, s * (0.52 + 0.05 * k), (0.42 - k * 0.42) * (1 - 0.6 * f))), l = [6.6, 7.0, 5.8, 4.0][k] * (1 - 0.35 * f), m = add(add(a, dir, l * 0.55), H.v(0, s * 0.45, 0)), t = add(a, dir, l); rays.push([a, m, t]); r.cap(a, m, 0.42, 0.32, bone); r.cap(m, t, 0.32, 0.07, bone); if (k < 2) j[(s > 0 ? 'ray' : 'rayL') + (k + 1)] = t; }
    for (let k = 0; k < 3; k++) { const G: V3[][] = []; for (let i = 0; i <= 4; i++) { const u = i / 4, row: V3[] = []; for (let q = 0; q <= 4; q++) { const v = q / 4, e = u * (0.94 - 0.3 * Math.sin(v * Math.PI)); row.push(add(vlerp(spline(rays[k], e), spline(rays[k + 1], e), v), H.s, s * 0.3 * Math.sin(v * Math.PI) * u)); } G.push(row); } sheet(r, G, M(S.web, 1), M(S.web, 1), (i, q) => [i / 4, k + q / 4], s); }
    if (night > 0.2) for (let k = 0; k < 4; k++) tongue(r, rays[k][2], norm(sub(rays[k][2], rays[k][0])), H.u, 2.4 * night, 0.4, p.ph + k * 2 + s);
    // усы-барбели от губы, отстают от головы
    r.tag = 'усы'; const w0 = P(8.2, s * 1.75, -1.2), w1 = add(P(6.4, s * 3.0, -2.9), p.barbel, 0.3), w2 = add(P(3.4, s * 3.9, -5.0 + Math.sin(p.ph * 0.33) * 0.5), p.barbel, 0.9), w3 = add(P(0.2, s * 5.0, -4.4 + Math.sin(p.ph * 0.33 + 1) * 1.1), p.barbel, 1.5), W = [w0, w1, w2, w3]; for (let k = 0; k < 9; k++) r.cap(spline(W, k / 9), spline(W, (k + 1) / 9), 0.3 * (1 - k / 10), 0.3 * (1 - (k + 1) / 10), k > 6 ? finM : lip);
    for (let k = 0; k < 4; k++) { const q = S1(0.2 - k * 0.012, -0.55 - k * 0.12 + (s < 0 ? 0 : 0), 0); void q; const b = P(0.6 - k * 0.95, s * (2.95 - k * 0.1), -1.1 - k * 0.15); tuft(r, b, add(b, H.v(-1, s * 0.4, -0.35), 1.5 - k * 0.12), 0.45, H.v(0, s, 0.2), k & 1 ? finM : back, k & 1 ? finD : back, 0.3); }
  }
  j.nose = P(10.7, 0, -0.4); j.mouth = P(8.8, 0, -1.9 - open * 1.1); j.crown = P(-1.8, 0, 3.4); j.head = P(0, 0, 0); j.snout = P(6, 0, 0);
}

// ——— линия тела ———
interface Knot { p: V3; w: number; h: number; d: number }
const LN = 76;
function bodyLine(r: Rig, K: Knot[], start: number, up0: V3, from = 0) {
  const pts = K.map((k) => k.p), n = K.length - 1, P: V3[] = [], W: number[] = [], Hh: number[] = [], D: number[] = [];
  for (let i = 0; i <= LN; i++) { const u = i / LN, x = u * n, a = Math.min(n - 1, Math.floor(x)), f = x - a; P.push(spline(pts, u)); W.push(lerp(K[a].w, K[a + 1].w, f)); Hh.push(lerp(K[a].h, K[a + 1].h, f)); D.push(lerp(K[a].d, K[a + 1].d, f)); }
  const Fr = lineFrames(P, Math.round((start / n) * LN), up0), Rg = r;
  if (!r.dry) { // «плоть» для проверки
    for (let i = 0; i < LN; i += 4) { const e = Math.min(LN, i + 4), x = (i / LN) * n; Rg.hull(x < 8 ? 'хвост' : x < 12.6 ? 'тело' : 'шея', P[i], P[e], Math.min(W[i], Hh[i]) * 0.88, Math.min(W[e], Hh[e]) * 0.88); }
    if (!r.thin) {
      r.tag = 'тело'; const at = (t: number) => D[Math.min(LN, Math.round(t * LN))];
      hide(r, Fr.map((F, i) => ({ c: P[i], s: F.s, f: F.u, w: W[i], a: Hh[i] * 1.0, b: Hh[i] * 1.0, e: 2.05 })), { n: 26, m: LN, cap0: true, cap1: true,
        bump: (t, a) => { const x = t * n, m = (aa: number, xx: number, rx: number, ra: number, h: number) => lump(x, a, xx, aa, rx, ra, h) + lump(x, a, xx, Math.PI - aa, rx, ra, h); return lump(0, a, 0, HP, 1, 0.3, 0.06) + m(0.35, 10.9, 1.1, 0.7, 0.09) + m(-0.5, 11.2, 0.9, 0.55, 0.08) + m(0.2, 8.9, 1.0, 0.7, 0.1) + (x > 9.4 && x < 10.8 ? Math.max(0, Math.sin(x * 14)) * 0.022 * Math.max(0, Math.cos(a) ** 2) : 0) - lump(0, a, 0, 3 * HP - 0.72, 1, 0.12, 0.035) - lump(0, a, 0, 3 * HP + 0.72, 1, 0.12, 0.035); },
        mat: (t, a) => { const d = at(t), w = Math.abs(a - 3 * HP); if (w < 0.66 && t > 0.2) return M(S.belly, d); if (Math.abs(a - HP) < 0.5) return M(S.back, d); return M(t < 0.3 || t > 0.82 ? S.fine : S.scale, d); } });
      // гребень: бирюзовые плавники, крупный — малый; выше всего на шее и крестце, у крыльев ниже
      for (let i = from + 2; i < LN - 2; i += 2) { const F = Fr[i], h = Hh[i]; if (h < 0.5) continue; const x = (i / LN) * n, big = (i >> 1) & 1, wing = Math.exp(-(((x - 11) / 1.1) ** 2)), l = (0.9 + 0.62 * h) * (big ? 1.25 : 0.78) * (1 - wing * 0.45), b = F.p(0, 0, h * 0.94), f = M(S.fin, D[i]), k = M(S.finDk, D[i]); r.tag = 'гребень'; tuft(r, b, add(b, norm(add(F.u, F.f, -0.8)), l), 0.5 + 0.17 * h, F.s, big ? f : M(S.lip, D[i]), k, 0.28); }
    }
  }
  return { P, W, H: Hh, D, Fr };
}
/** Полумесяц на хвосте: гранёный клинок из лунного металла в золотой оправе. */
function crescent(r: Rig, tip: V3, dirT: V3, side: V3, j: J): void {
  r.tag = 'полумесяц'; const up = norm(cross(side, dirT)), sd = norm(cross(dirT, up)), m = M(MOON, 1), C = (a: number, rad: number, off: number, h = 0): V3 => add(add(add(tip, dirT, 8.1 + (off - 1.9) * 0.9 - Math.cos(a) * rad), up, Math.sin(a) * rad), sd, h), N = 16, A = 2.25;
  if (!r.dry && !r.thin) { for (let k = 0; k < N; k++) { const a = -A + (k / N) * 2 * A, b = -A + ((k + 1) / N) * 2 * A; for (const s of [-1, 1]) { r.poly([C(a, 6.6, 1.9), C(b, 6.6, 1.9), C(b, 5.3, 2.35, s * 0.55), C(a, 5.3, 2.35, s * 0.55)], m, 0.1); r.poly([C(a, 5.3, 2.35, s * 0.55), C(b, 5.3, 2.35, s * 0.55), C(b, 4.3, 3.3), C(a, 4.3, 3.3)], m, 0.1); } } if (night > 0.3) for (let k = 0; k < 7; k++) { const a = -A * 0.8 + (k / 6) * 1.6 * A; tongue(r, C(a, 6.5, 1.9), norm(add(mul(dirT, -Math.cos(a)), up, Math.sin(a))), sd, 1.8 * night, 0.3, k * 2.1 + night, CORONA); } }
  r.cap(add(tip, dirT, -1.4), add(tip, dirT, -2.9), 0.92, 0.98, GOLD); r.cap(add(tip, dirT, -1.8), add(tip, dirT, 1.2), 0.75, 0.55, GOLD_D); r.ball(add(tip, dirT, 2.7), 0.8, M(GEM, 1)); r.hull('хвост', tip, add(tip, dirT, 5), 0.6, 0.6);
  j.tailTip = tip; j.crescent = add(tip, dirT, 5); j.crescentA = C(-A, 5.4, 2.4); j.crescentB = C(A, 5.4, 2.4);
}
/** Жемчужина-солнце в золотом ожерелье из лучей. F.f смотрит из груди. */
function pearl(r: Rig, F: F3, glow: number, ph: number, dark: boolean, j: J): void {
  r.tag = 'жемчужина'; if (!r.dry && !r.thin) {
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, b = F.p(-0.15, Math.cos(a) * 3.4, Math.sin(a) * 3.4), o = F.v(0, Math.cos(a), Math.sin(a)); tuft(r, add(b, F.f, 0.25), add(b, norm(add(o, F.f, -0.22)), k & 1 ? 1.7 : 2.7), 0.62, F.f, k & 1 ? M(S.fin, 0) : GOLD, k & 1 ? M(S.finDk, 0) : GOLD_D, -0.12); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, b = ((k + 1) / 16) * TAU; r.cap(F.p(0.25, Math.cos(a) * 3.1, Math.sin(a) * 3.1), F.p(0.25, Math.cos(b) * 3.1, Math.sin(b) * 3.1), 0.52, 0.52, k & 1 ? GOLD : GOLD_D); } }
  const q = 2.7 + glow * 0.18; r.ell(F, [0.1, 0, 0], [1.5, q, q], PEARL(dark)); if (dark) for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU + ph * 0.2, up = Math.sin(a); if (up > 0.5) continue; const o = F.v(0, Math.cos(a), up); tongue(r, add(F.p(0.9, 0, 0), o, 2.3), norm(add(o, F.f, 0.4)), F.f, 1.4 + 0.5 * Math.sin(ph + k), 0.36, ph + k * 1.7); }
  j.chest = F.p(0, 0, 0); j.pearl = F.p(1.6, 0, 0);
}

// ——— ноги ———
function toes(r: Rig, F: F3, fist: number, ground: number, big: number, m: Mat, tag: string, s: number): void {
  r.tag = tag; for (let k = 0; k < 3; k++) { const y = (k - 1) * 0.95 * big, a = F.p(0.9 * big, y * 0.95, 0.05), b = F.p((2.3 - Math.abs(k - 1) * 0.25) * big, y * 1.35, 0.42 * big - fist * 0.9), c = F.p((3.4 - Math.abs(k - 1) * 0.35 - fist * 1.9) * big, y * 1.5, -0.3 * big - fist * 1.5); r.cap(a, b, 0.72 * big, 0.6 * big, m); r.cap(b, c, 0.6 * big, 0.5 * big, m); const d = norm(sub(c, b)); r.cap(vlerp(b, c, 0.72), vlerp(b, c, 0.95), 0.63 * big, 0.6 * big, GOLD); talon(r, c, norm(add(d, F.u, ground > 0.5 ? 0.15 : -0.5 - fist * 0.6)), mul(F.u, -1), 2.1 * big, 0.46 * big, M(CLAW, 0.9)); }
  const b = F.p(-0.3, -s * 1.15 * big, 0.1); r.cap(b, F.p(0.7, -s * 1.75 * big, -0.1), 0.5 * big, 0.4 * big, m); talon(r, F.p(0.7, -s * 1.75 * big, -0.1), F.v(0.75, -s * 0.5, -0.35), mul(F.u, -1), 1.6 * big, 0.38 * big, M(CLAW, 0.9));
}
function leg(r: Rig, Pv: F3, BU: F3, s: number, hock: V3, toeDir: V3, j: J): void {
  const n = NM(s), hip = Pv.p(-0.9, s * 3.2, -1.2), knee = ik(hip, hock, 7.6, 7.0, BU.v(1, s * 0.25, 0.1)), ball = add(hock, toeDir, 5.0), pre = Pv.p(-1.0, s * 2.2, 1.4), L1 = (t: number) => (t < 0.45 ? 0.42 : t < 0.75 ? 0.6 : 0.78), P = [pre, vlerp(hip, knee, 0.32), vlerp(hip, knee, 0.78), knee, vlerp(knee, hock, 0.35), vlerp(knee, hock, 0.8), hock, vlerp(hock, ball, 0.55), ball];
  limbHide(r, P, [[1.5, 2.6, 2.6], [2.5, 3.6, 3.3], [2.0, 2.4, 2.2], [1.55, 1.85, 1.5], [1.5, 1.45, 2.0], [1.0, 1.05, 1.2], [1.05, 1.05, 1.15], [0.95, 0.95, 0.95], [1.15, 1.0, 0.9]], Pv.f, (t, a) => M(Math.abs(a - HP) < 0.5 && t > 0.36 ? S.belly : S.limb, L1(t)), 'нога' + n, 16, 34);
  r.tag = 'нога' + n; const kf = norm(add(Pv.f, vnorm2(sub(knee, hock)), 0.5)); tuft(r, add(knee, kf, 1.2), add(add(knee, kf, 1.2), norm(add(kf, SZ, 0.5)), 2.0), 0.95, Pv.s, M(S.fin, 0.6), M(S.finDk, 0.6), 0.2); const sp = add(hock, norm(sub(hock, vlerp(knee, ball, 0.5))), 0.7); talon(r, sp, norm(add(mul(norm([toeDir[0], toeDir[1], 0]), -1), SZ, 0.35)), SZ, 2.3, 0.5, M(CLAW, 0.9));
  const w0 = vlerp(hock, ball, 0.3), w1 = vlerp(hock, ball, 0.52); r.cap(w0, w1, 1.24, 1.22, GOLD); r.cap(vlerp(w0, w1, 0.35), vlerp(w0, w1, 0.65), 1.36, 1.34, GOLD_D);
  const fwd = norm([toeDir[0], toeDir[1], 0]), gr = sat((4 - ball[2]) / 3), F = frameF(ball, norm(vlerp(add(toeDir, fwd, 0.6), fwd, gr)), SZ); r.ell(F, [0.3, 0, 0], [1.6, 1.55, 0.95], M(S.limb, 0.8)); toes(r, F, 0, gr, 1.12, M(S.limb, 0.85), 'стопа' + n, s);
  r.hull('стопа' + n, ball, F.p(3.4, 0, 0), 0.9, 0.7); j['knee' + LR(s)] = knee; j['heel' + LR(s)] = hock; j['foot' + LR(s)] = ball;
}
const vnorm2 = norm, UPPER = 7.4, LOWER = 7.0;
function foreleg(r: Rig, Pv: F3, BU: F3, s: number, paw: V3, fist: number, ground: number, j: J, G = BU): void {
  const n = NM(s), sh = Pv.p(8.6, s * 3.9, -1.0); let to = paw; const d = sub(to, sh), L = len(d); if (L > (UPPER + LOWER) * 0.995) to = add(sh, d, ((UPPER + LOWER) * 0.995) / L); if (L < 3.2) to = add(sh, L > 1e-3 ? mul(d, 1 / L) : Pv.f, 3.2);
  const elbow = ik(sh, to, UPPER, LOWER, norm(Pv.v(-1, s * 0.3, 0.35))), pre = Pv.p(8.0, s * 2.9, 1.6), P = [pre, vlerp(sh, elbow, 0.18), vlerp(sh, elbow, 0.62), elbow, vlerp(elbow, to, 0.32), vlerp(elbow, to, 0.75), to];
  const bk = norm(sub(mul(vlerp(sh, to, 0.5), 1), elbow)); limbHide(r, P, [[1.5, 2.2, 2.2], [1.95, 2.5, 2.4], [1.45, 1.75, 1.6], [1.2, 1.35, 1.4], [1.35, 1.4, 1.55], [0.95, 1.0, 1.0], [0.95, 0.95, 0.95]], len(sub(vlerp(sh, to, 0.5), elbow)) > 0.3 ? bk : Pv.f, (t, a) => M(Math.abs(a - HP) < 0.42 && t > 0.3 ? S.belly : S.limb, 0.2 + t * 0.4), 'рука' + n, 15, 28);
  r.tag = 'рука' + n; const eo = norm(add(sub(elbow, to), sub(elbow, sh), 0.6)); tuft(r, add(elbow, eo, 0.7), add(elbow, eo, 3.1), 0.7, Pv.s, M(S.fin, 0.5), M(S.finDk, 0.5), 0.2);
  // браслет-циферблат: золото с делениями и камнем
  r.tag = 'браслет' + n; const b0 = vlerp(elbow, to, 0.52), b1 = vlerp(elbow, to, 0.78), ax = norm(sub(b1, b0)), out = norm(add(mul(Pv.s, s), ax, -s * dot(Pv.s, ax))); r.cap(b0, b1, 1.28, 1.2, GOLD); r.cap(vlerp(b0, b1, -0.08), vlerp(b0, b1, 0.08), 1.44, 1.44, GOLD_D); r.cap(vlerp(b0, b1, 0.92), vlerp(b0, b1, 1.08), 1.38, 1.38, GOLD_D); r.ball(add(vlerp(b0, b1, 0.5), out, 1.2), 0.62, M(GEM, 0.55));
  const fd = norm(sub(to, elbow)), flat = norm([G.f[0] + G.s[0] * s * 0.3, G.f[1] + G.s[1] * s * 0.3, -0.15]), F = frameF(to, norm(vlerp(norm(add(fd, BU.v(0.5, 0, 0))), flat, ground)), BU.u); r.tag = 'кисть' + n; r.ell(F, [0.35, 0, -0.1], [1.7, 1.55, 1.05], M(S.limb, 0.6)); toes(r, F, sat(fist), ground, 0.98, M(S.limb, 0.62), 'кисть' + n, s); r.hull('кисть' + n, to, F.p(2.6 - sat(fist), 0, -0.3), 0.95, 0.7);
  j['shoulder' + LR(s)] = sh; j['elbow' + LR(s)] = elbow; j['hand' + LR(s)] = F.p(2.4, 0, -0.4); j['fore' + LR(s)] = [to[0], to[1], Math.max(0, to[2] - 1.1)];
}

// ——— крылья: числа старого скелета, полотнища новые ———
const HUM = 12, FORE = 16, FINGERS = [40, 35, 29], SPAR: V3 = norm([0.12, 0.96, 0.26]), WING_BACK: V3 = norm(add([-1, 0, -0.25], SPAR, -dot([-1, 0, -0.25], SPAR))), FAN = [0.1, 0.74, 1.4], FLEX = [0.18, 0.3, 0.22], LAG = [0.25, 0.6, 1];
const MANTLE: V3[] = [[-0.1, 0.14, 0.98], [-0.55, 0.16, 0.82], [-0.9, 0.12, 0.42]], WRIST_FOLD: V3 = [2, 3.2, 1.6], WRIST_LIFT: V3 = [-0.5, 8, 19], WRIST_OPEN = mul(SPAR, (HUM + FORE) * 0.998), HOVER_BEAT = 0.75, DIVE_FWD = 0.55, FLY_TURN = 0.42, VIEW: V3 = norm(CAM);
function beatSweep(v: V3, beat: number, sweep: number): V3 { const y = v[1] * Math.cos(beat) - v[2] * Math.sin(beat), z = v[1] * Math.sin(beat) + v[2] * Math.cos(beat); return [v[0] * Math.cos(sweep) - y * Math.sin(sweep), v[0] * Math.sin(sweep) + y * Math.cos(sweep), z]; }
/** Крыло, которое встало бы к нам ребром, держим либо выше, либо ниже этого угла: через него оно только пролетает. */
const liftBeat = (beat: number, u: number, near = 0, edge = 0.3, vel = 0) => { const a = beat * 0.8 * u, e = a + 0.26, c = edge - 0.62, high = edge + 0.42 + Math.max(0, e - c) * 0.42, w = 0.08 + Math.min(0.3, 3 * Math.abs(vel * 0.8 * u)); return a + near * smooth((e - c) / w + 0.5) * (high - e); };
function wingEdge(BU: F3, s: number) { const out = BU.v(0, s, 0), back = BU.v(-1, 0, 0), A = dot(cross(out, back), VIEW), B = dot(cross(BU.u, back), VIEW), edge = Math.abs(B) < 1e-4 ? HP : Math.atan(-A / B); return { near: sat((edge + 0.02) / 0.16) * sat((1.35 - edge) / 0.2), edge }; }
interface Wing { open: number; beat: number; sweep: number; ph: number; wrap: number; mantle: number; air: V3; flex: number; lag: number; near: number; edge: number; vel: number }
function wingWrist(BU: F3, Pv: F3, sh: V3, s: number, open: number, beat: number, sweep: number, near: number, edge: number, vel: number): V3 {
  const u = smooth(open), v = beatSweep(WRIST_OPEN, liftBeat(beat, u, near, edge, vel), sweep), fold = Pv.v(WRIST_FOLD[0], s * WRIST_FOLD[1], WRIST_FOLD[2]), lift = BU.v(WRIST_LIFT[0], s * WRIST_LIFT[1], WRIST_LIFT[2]), out = BU.v(v[0], s * v[1], v[2]);
  return add(sh, add(add(mul(fold, (1 - u) * (1 - u)), lift, 2 * u * (1 - u)), out, u * u));
}
function wing(r: Rig, BU: F3, Pv: F3, sh: V3, s: number, st: Wing, j: J): void {
  const n = NM(s), u = smooth(st.open); let wrist = st.air; const rv = sub(wrist, sh), rl = len(rv), mx = (HUM + FORE) * (0.985 + 0.014 * u), mn = (FORE - HUM) * 1.15; if (rl > mx) wrist = add(sh, rv, mx / rl); if (rl < mn) wrist = add(sh, rl > 1e-3 ? mul(rv, 1 / rl) : BU.f, mn);
  const wr = smooth(st.wrap), pole = norm(vlerp(vlerp(Pv.v(-1, s * 0.25, 0.35), BU.v(-1, s * 0.3, -0.25), u), BU.v(-0.6, s, -0.3), wr)), elbow = ik(sh, wrist, HUM, FORE, pole), fd = norm(sub(wrist, elbow)), lift0 = liftBeat(st.beat, u, st.near, st.edge, st.vel);
  const place = (v: V3, by = 0): V3 => { const w = beatSweep(v, lift0 + by * 0.8 * u, st.sweep); return BU.v(w[0], s * w[1], w[2]); };
  const FOLD = [Pv.v(-0.97, -s * 0.04, -0.24), Pv.v(-0.9, -s * 0.02, -0.43), Pv.v(-0.8, 0, -0.6)].map(norm), WRAP = [BU.v(0.62, s * 0.26, -0.78), BU.v(0.12, s * 0.28, -1), BU.v(-0.42, s * 0.32, -0.9)].map(norm), RAISED = [BU.v(-0.15, s * 0.3, 0.95), BU.v(-0.5, s * 0.32, 0.8), BU.v(-0.85, s * 0.3, 0.45)].map(norm), mo = s > 0 ? 1 : 3.6;
  const fan = (k: number): V3 => { const a = FAN[k] + FLEX[k] * st.flex; return add(mul(SPAR, Math.cos(a)), WING_BACK, Math.sin(a)); }, spread = (k: number) => norm(vlerp(place(fan(k), st.lag * LAG[k]), BU.v(MANTLE[k][0], s * MANTLE[k][1] * mo, MANTLE[k][2]), st.mantle)), opening = (k: number): V3 => add(add(mul(FOLD[k], (1 - u) * (1 - u)), RAISED[k], 2 * u * (1 - u)), spread(k), u * u);
  const tips = FINGERS.map((l, k) => add(wrist, norm(vlerp(opening(k), WRAP[k], wr)), l * (0.52 + 0.48 * Math.max(u, wr) - 0.22 * wr))), hipP = Pv.p(-0.8, s * 2.6, 3.0), trail = Pv.p(-5.2, s * 1.7, 2.2);
  j['wingRoot' + LR(s)] = sh; j['wingElbow' + LR(s)] = elbow; j['wingWrist' + LR(s)] = wrist; j['wingTip' + LR(s)] = tips[0]; j['wingTrail' + LR(s)] = tips[2]; if (r.dry) return;
  // нормаль полотна: по ней пальцы чуть выгнуты, а ткань надута
  let nr = norm(cross(sub(tips[0], wrist), sub(tips[2], wrist))); if (dot(nr, BU.v(0, s * 0.3, 1)) < 0) nr = mul(nr, -1); const puff = 0.5 + 0.5 * u + st.vel * 1.5, arc = (k: number, t: number): V3 => add(add(wrist, sub(tips[k], wrist), t), nr, Math.sin(t * Math.PI) * [1.6, 1.3, 1.0][k] * (0.4 + 0.6 * u) - t * t * [1.8, 1.2, 0.6][k] * u);
  const tTo = (t: number): V3 => vlerp(wrist, trail, t), side = (k: number, t: number) => (k < 3 ? arc(k, t) : tTo(t)), mem = WINGFLIP, tag = 'перепонка' + n; r.tag = tag;
  const edgeAt = (k: number, v: number, t: number): V3 => { const sc = 1 - 0.2 * Math.pow(Math.sin(v * Math.PI), 0.8), q = t * (t > 0.5 ? 1 - (1 - sc) * ((t - 0.5) / 0.5) : 1), p = vlerp(side(k, q), side(k + 1, q), v); return add(p, nr, -Math.sin(v * Math.PI) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * 3.4 * puff); };
  if (!r.thin) {
    for (let k = 0; k < 3; k++) { const R = 8, C = 8, G: V3[][] = []; for (let i = 0; i <= R; i++) G.push(Array.from({ length: C + 1 }, (_, q) => edgeAt(k, q / C, 0.03 + (i / R) * 0.97))); sheet(r, G, mem, mem, (i, q) => [0.03 + (i / R) * 0.97, k + Math.min(0.999, q / C)], s); }
    // полотно от руки к боку и передний край от плеча к запястью
    const web = M(WEB, 0.6), quad = (a: V3, b: V3, c: V3, d: V3, m: number, o: number) => { const G: V3[][] = []; for (let i = 0; i <= m; i++) G.push(Array.from({ length: m + 1 }, (_, q) => { const x = i / m, y = q / m; return add(vlerp(vlerp(a, b, y), vlerp(d, c, y), x), nr, -Math.sin(x * Math.PI) * Math.sin(y * Math.PI) * o); })); const lx = len(sub(d, a)), ly = len(sub(b, a)) || 1; sheet(r, G, web, web, (i, q) => [(i / m) * Math.max(lx, 8), (q / m) * Math.max(ly, 8)], s); };
    quad(sh, elbow, trail, hipP, 5, 1.5 * puff); quad(elbow, wrist, trail, vlerp(elbow, trail, 0.98), 5, 1.2 * puff); quad(sh, wrist, vlerp(elbow, wrist, 0.6), elbow, 4, 0.8);
    if (night > 0.05 && u > 0.2) for (let k = 0; k < 3; k++) for (let q = 0; q < 6; q++) { const v = (q + 0.5) / 6, pt = edgeAt(k, v, 1); tongue(r, pt, norm(sub(pt, wrist)), cross(norm(sub(pt, wrist)), nr), (3.6 + 1.7 * Math.sin(st.ph + q * 1.9 + k)) * night * u, 0.62, st.ph + q + k); }
  }
  // рука крыла: плечо растёт из мышцы спины, пальцы — костяные, с суставом, золотым кольцом и когтем
  const T = 'крыло' + n, P = [Pv.p(4.2, s * 1.2, 3.6), vlerp(sh, elbow, 0.12), vlerp(sh, elbow, 0.55), elbow, vlerp(elbow, wrist, 0.35), vlerp(elbow, wrist, 0.8), wrist]; limbHide(r, P, [[2.2, 2.6], [2.0, 2.2], [1.45, 1.6], [1.3, 1.4], [1.35, 1.45], [1.0, 1.05], [1.15, 1.15]], BU.f, (t) => M(S.limb, 0.15 + t * 0.5), T, 14, 26);
  r.tag = T; const eo = norm(add(sub(elbow, wrist), sub(elbow, sh), 0.7)); tuft(r, add(elbow, eo, 0.8), add(elbow, eo, 3.4), 0.8, nr, M(S.fin, 0.6), M(S.finDk, 0.6), 0.2); const b0 = vlerp(elbow, wrist, 0.78), b1 = vlerp(elbow, wrist, 0.9); r.cap(b0, b1, 1.3, 1.26, GOLD); r.cap(vlerp(b0, b1, 0.85), vlerp(b0, b1, 1.1), 1.42, 1.42, GOLD_D);
  const bone = M(S.bone, 0.85), th = 0.62 + 0.38 * u; tips.forEach((tip, k) => { const N = 6; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; r.cap(arc(k, a), arc(k, b), (0.92 - a * 0.62 - k * 0.06) * th, (0.92 - b * 0.62 - k * 0.06) * th, bone); } const q = arc(k, 0.42); r.ball(q, 0.98 * th, M(S.lip, 0.85)); r.cap(arc(k, 0.12), arc(k, 0.17), 1.05 * th, 1.02 * th, GOLD); talon(r, arc(k, 1), norm(sub(arc(k, 1), arc(k, 0.8))), nr, 1.9 * th, 0.34, M(CLAW, 0.9)); });
  r.tag = T; r.ball(wrist, 1.3, M(S.limb, 0.62)); talon(r, add(wrist, fd, 0.7), norm(add(fd, BU.u, 0.6)), BU.u, 3.2, 0.58, M(CLAW, 0.9)); r.ball(add(wrist, nr, 1.05), 0.6, M(GEM, 0.7));
}

// ——— зеркала ———
export const MIRROR_POP = 0.25, MIRRORS: [number, number][] = [[14.4, -31.8], [30, -4], [-14, 14]];
function mirror(r: Rig, base: V3, face: V3, up: number, lit: number, j: J, key: string, turn: number): void {
  const n0 = norm([face[0], face[1], 0]), n: V3 = [n0[0] * Math.cos(turn) - n0[1] * Math.sin(turn), n0[0] * Math.sin(turn) + n0[1] * Math.cos(turn), 0], sd = norm(cross(SZ, n)), R = 6 * (0.4 + 0.6 * smooth(up)), c = add(base, SZ, R * 1.15 + 0.6 + 6.5 * smooth(up)); j[key] = c; if (r.dry) return; r.tag = 'зеркало';
  const at = (a: number, k: number, h = 0): V3 => add(add(add(c, sd, Math.cos(a) * R * k), SZ, Math.sin(a) * R * k * 1.15), n, h), N = 20; for (let k = 0; k < N; k++) { const a = (k / N) * TAU, b = ((k + 1) / N) * TAU; r.cap(at(a, 1), at(b, 1), 0.85, 0.85, k % 5 ? GOLD : GOLD_D); r.cap(at(a, 0.84, 0.3), at(b, 0.84, 0.3), 0.28, 0.28, GOLD_D); }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; if (k === 9) continue; const p = at(a, 1.08); tuft(r, p, add(p, norm(sub(p, c)), k % 3 ? 1.5 : 3), 0.6, n, k % 3 ? GOLD : S.fin.day, k % 3 ? GOLD_D : S.finDk.day, 0); }
  const g: Mat = { ...(lit > 0.3 ? GLASS : GLASS_D) }, T = g.T; g.pat = (q) => { const e = (q[0] - q[1] * 0.7 + 30) / 5; const f = e - Math.floor(e); return lit > 0.3 ? T[f < 0.2 ? 3 : f < 0.55 ? 2 : 1] : T[f < 0.14 ? 3 : f < 0.2 ? 2 : f < 0.6 ? 1 : 0]; }; if (!r.thin) for (let k = 0; k < N; k++) { const a = (k / N) * TAU, b = ((k + 1) / N) * TAU; r.poly([c, at(a, 0.92), at(b, 0.92)], g, 0.1, undefined, undefined, [[0, 0], [Math.cos(a) * R, Math.sin(a) * R], [Math.cos(b) * R, Math.sin(b) * R]]); }
  r.cap(add(c, SZ, -R * 1.15), add(base, SZ, -0.5), 0.8, 0.95, GOLD_D); r.ball(add(c, SZ, -R * 1.15 - 1.4), 1.25, GOLD); r.ell(new F3(base, sd, n, SZ), [0, 0, 0.3], [3, 3, 0.9], GOLD_D);
}

// ——— сборка ———
const PERIOD: Record<string, number> = { idle: 3, walk: 1, sleep: 3, 'idle-f2': 2 }, HOCK: V3 = [-2.8, 4.3, 4.8], WRIST: V3 = [11.6, 4.6, 1.1], GAIT = { footL: 0, foreL: 0.25, footR: 0.5, foreR: 0.75 };
const wrap01 = (x: number) => ((x % 1) + 1) % 1, wrapT = (a: number) => ((a % TAU) + TAU) % TAU;
function strideFoot(t: number, off: number) { const ph = wrap01(t + off); if (ph < 0.5) return { fwd: STRIDE * (0.25 - ph), lift: 0 }; const u = 2 * (ph - 0.5); return { fwd: STRIDE * (-0.25 - 0.5 * u + 3 * u * u - 2 * u * u * u), lift: Math.sin(Math.PI * u) ** 2 }; }
const flipTuck = (pitch: number) => { const pk = wrapT(pitch); return Math.max(sat((Math.min(pk, TAU - pk) - 1.3) / 0.6), pk > Math.PI ? sat((TAU - pk - 0.5) / 0.5) : 0); };
const pivotLift = (p: number, rad: number): [number, number] => { const w = sat((Math.abs(wrapT(p + Math.PI) - Math.PI) - 0.8) / 0.8) * rad; return [-w * Math.sin(p), w * (1 - Math.cos(p))]; };
export function figure(sample: (clip: string, t: number) => JointPose, anim: string, t: number, dry = false, thin = false): Pose {
  const A = sample(anim, t), g = (k: string) => A[k] ?? 0, D = clips[anim]?.seconds ?? 2, period = PERIOD[anim] ?? 0, q = period ? (t * TAU) / period : 0, cyc = (h: number) => Math.max(1, Math.round((period || D) * h)), turn = (h: number, tt = t) => (TAU * cyc(h) * tt) / (period || D), osc = (h: number, p0 = 0, tt = t) => Math.sin(turn(h, tt) + p0) - Math.sin(p0);
  const prev = (f: number) => { const x = t - f / 24; return sample(anim, period ? ((x % period) + period) % period : Math.max(0, x)); }, lag = (p: JointPose, k: string) => p[k] ?? 0, r = new Rig(), j: J = {}; r.dry = dry; r.thin = thin;
  const form = g('form'), sl = sat(g('sleep')), ph = turn(1.5); look(form, g('wingHeat'), t); const nk = night;
  const flyOpen = Math.max(g('wingOpen') + g('wingOpenL'), g('wingOpen') + g('wingOpenR')) + nk, flyTurn = FLY_TURN * smooth(Math.max(g('hover'), g('jump') - 2) / 4) * smooth((flyOpen - 0.3) / 0.5) * (1 - sl), F0 = F3.yaw(YAW), F = F0.turn(g('yaw') - flyTurn); r.face = F.f;
  const glow = sat(g('charge') + 0.25 + 0.15 * osc(0.5)), gw = sat(g('gait')), gait = g('gaitT'), step = (k: keyof typeof GAIT) => { if (gw < 0.001) return { fwd: 0, lift: 0 }; const s = strideFoot(gait, GAIT[k]); return { fwd: s.fwd * gw, lift: s.lift * gw }; }, bob = 0.35 * gw * Math.cos(gait * TAU * 2), breath = period && gw < 0.01 ? 0.4 * Math.sin(q) : 0;
  const hover = g('hover') - nk * 0.7 * Math.sin(turn(1) - 0.6), hoverK = sat(hover / 4), brace = sat(g('brace')), wrapK = sat(g('wrap')), rear = g('rear'), rearK = sat(rear), crouch = g('crouch') + sl * 7.4, dive = g('dive'), hipZ = HIP + g('lift') - crouch + g('jump') + hover + breath * 0.25 + bob - dive, [pX, pZ] = pivotLift(g('pitch'), 8), tw = g('twist');
  const BU = F.at(g('lean') + pX + dive * DIVE_FWD, g('drift'), hipZ + pZ).pitch(g('pitch')).roll(g('roll') + 0.03 * gw * Math.sin(gait * TAU)).turn(tw), Pv = BU.pitch(-0.12 * (1 - sl) - rear * 0.95 * (1 - hoverK * 0.7) + g('bodyPitch') + 0.02 * gw), FT = tw ? F.at(g('lean'), g('drift'), 0).turn(tw).at(-g('lean'), -g('drift'), 0) : F;
  const target = (k: string, rest: V3): V3 => { const o = goalAt(A, k, toLocal(FT, rest)); return o ? FT.p(o[0], o[1], o[2]) : rest; }, overAll = g('overAll') > 0.5, peek = g('peekHang') > 0.001, hidden = g('hidden') > 0.5, nl = prev(2), tl = prev(4), wl = prev(3), lj = (p: JointPose) => lag(p, 'jump') + lag(p, 'lift') - lag(p, 'crouch') + lag(p, 'hover'); if (dive > 0.01) r.clipZ = 0;
  if (!hidden) {
    const tuck = Math.max(flipTuck(g('pitch')), sat(g('tuck')));
    for (const s of [-1, 1]) {
      const aim = g('aim_foot' + LR(s)), FA = aim ? FT.turn(aim) : FT, st = step(s < 0 ? 'footL' : 'footR'), stand = FT.p(HOCK[0] + st.fwd + g('stride') * s, s * HOCK[1], HOCK[2] + st.lift * 2.8), hang = BU.p(-4.6 + s * 0.8, s * 4.9, -8.6 + (s > 0 ? 1 : 0)), curled = FT.p(1.4, s * 4.4, 1.6), air = add(stand, FT.v(0.6, 0, g('jump') * 0.85)), tk = BU.p(2.6, s * 4.8, -5.2), rest = vlerp(vlerp(vlerp(vlerp(stand, air, sat(g('jump') / 3)), hang, hoverK), curled, sl), tk, tuck), pt = sat(g('point') + hoverK * 0.6 + st.lift * 0.5);
      leg(r, Pv, BU, s, target('foot' + LR(s), rest), norm(vlerp(vlerp(FA.v(0.5, s * 0.08, -1), FA.v(0.25, s * 0.08, -1), pt), Pv.v(0.4, s * 0.08, -1), tuck)), j);
    }
    const chest = Pv.p(8, 0, 0.8), CU = new F3(chest, BU.f, BU.s, BU.u), coil = g('coil'), nlag = 0.6 * (lag(nl, 'nod') - g('nod')) + 0.08 * (lj(nl) - lj(A)), hx = lerp(9.6, 6.6, rearK) - coil * 4.6 + g('neckReach'), hz = lerp(14.6, 13.8, rearK) - coil * 3.4 + g('neckUp') + nlag, awake = CU.at(hx, 0, hz).turn(0.3 + g('gaze') + flyTurn * 0.8).roll(g('tilt')).pitch(0.04 + g('nod') + coil * 0.35), Hd = (sl > 0 ? blendFrame(awake, FT.at(18.6, 6.6, 3.4).turn(1.35).roll(-0.12).pitch(0.08), smooth(sl)) : awake).scale(HEAD_SCALE);
    const sway = 0.12 * osc(0.33) + g('tailSway'), lT = lag(tl, 'tailSway') - g('tailSway') + 0.5 * (lag(tl, 'twist') - tw) + 0.05 * (lj(tl) - lj(A)), curl = g('tailCurl') + hoverK * 0.3, tup = g('tailLift'), root = Pv.p(-3.8, 0, 0.1), r1 = Pv.p(-7.8, sway * 1.2, -0.7), wsk = (k: number) => (sway + lT * k) * k * (1 - sl * 0.8), TW = [3.4, 2.95, 2.45, 2.0, 1.6, 1.25, 0.98, 0.76, 0.56], flyK = Math.max(hoverK, sat(g('jump') / 4)), TF = g('pitch') || lag(tl, 'pitch') ? FT.pitch(lerp(g('pitch'), lag(tl, 'pitch'), 0.45)) : FT;
    const tp = (n: number, x: number, y: number, z: number, wx: number, wy: number, wz: number, rad: number): V3 => { const k = n / 7, p = add(r1, TF.v(lerp(x * (1 + 0.15 * flyK), wx, sl), lerp(y, wy, sl) + wsk(k) * 7, lerp(z * (1 - 0.7 * flyK), wz, sl) + tup * k * k * 8 + curl * k * k * 6)); return [p[0], p[1], dive > 0.01 ? p[2] : Math.max(p[2], rad + 0.25)]; };
    const tail = [tp(1, -3.74, 0.42, -4.2, -3.6, 1.8, -3.4, TW[2]), tp(2, -8.16, 1.36, -8.6, -7.4, 5.4, -4.6, TW[3]), tp(3, -12.58, 2.38, -11, -8.6, 10.6, -4.8, TW[4]), tp(4, -16.83, 3.31, -11.6, -5.6, 15.6, -4.8, TW[5]), tp(5, -20.06, 3.91, -10.6, 0.2, 18.2, -4.7, TW[6]), tp(6, -21.76, 4.25, -8.2, 6.4, 18, -4.4, TW[7]), tp(7, -21.93, 4.42, -4.6, 11.2, 15.8, -3.4, TW[8])];
    const nb = Pv.p(11.2, 0, 2.6), hb = Hd.p(-2.4, 0, -0.9), n1 = add(vlerp(nb, hb, 0.34), CU.v(1.5 - coil * 1.4 + 2.2 * sl, 0, 0.4)), n2 = add(vlerp(nb, hb, 0.7), CU.v(-1.2 - coil * 0.8 + 1.2 * sl, 0, 0.6 - 0.8 * sl));
    const K: Knot[] = [...tail.slice().reverse().map((p, k) => ({ p, w: TW[8 - k], h: TW[8 - k], d: 1 - k * 0.075 })), { p: r1, w: TW[1], h: TW[1] * 0.98, d: 0.46 }, { p: root, w: TW[0], h: TW[0] * 0.98, d: 0.4 }, { p: Pv.p(-0.6, 0, 0.2), w: 3.9, h: 3.75, d: 0.32 }, { p: Pv.p(3.6, 0, -0.1), w: 4.05 + breath * 0.2, h: 4.25 + breath * 0.15, d: 0.18 }, { p: chest, w: 4.75 + breath * 0.25, h: 5.35 + breath * 0.2, d: 0.05 }, { p: nb, w: 3.75, h: 4.1, d: 0.12 }, { p: n1, w: 3.05, h: 3.3, d: 0.3 }, { p: n2, w: 2.65, h: 2.8, d: 0.5 }, { p: hb, w: 2.7, h: 2.75, d: 0.68 }];
    const line = bodyLine(r, K, 9, Pv.u); crescent(r, line.P[0], norm(sub(line.P[0], line.P[2])), FT.s, j); j.tailMid = line.P[Math.round(LN * 0.22)]; j.body = Pv.p(3.6, 0, -0.1); j.neck = n1;
    const cI = Math.round((11 / (K.length - 1)) * LN), CF = line.Fr[cI], nO = norm(CF.v(0.55, 0, -0.84)); pearl(r, frameF(add(chest, nO, line.H[cI] * 0.96), nO, CF.u), glow, ph, nk > 0.5 || g('pearlDark') > 0.5, j);
    const bv = F.v(0.6 * (lag(tl, 'lean') - g('lean')) + 2.4 * (lag(tl, 'nod') - g('nod')), 4 * (lag(tl, 'twist') - tw) + 3 * (lag(tl, 'gaze') - g('gaze')) + 0.35 * osc(0.33, 1), 0.5 * (lj(tl) - lj(A))), qi = wrapT(q), bl = period ? (qi > 6.04 ? 1 : qi > 5.86 ? 0.36 : 0) : 0;
    head(r, Hd, j, { barbel: bv.map((x) => Math.max(-3, Math.min(3, x))) as V3, blink: Math.max(g('blink'), sl > 0.6 ? 1 : 0, bl), lid: g('lid'), snarl: g('snarl'), roar: g('roar'), lookX: g('lookX'), lookY: g('lookY'), wide: g('wide'), fire: g('fire'), ph, fold: sat(sl * 1.6) }); j.headFloor = [Hd.o[0], Hd.o[1], 0];
    // крылья. В покое на четырёх лапах они полураскрыты за спиной; поза, сон, плащ и опора складывают их сами
    const p1 = prev(1), t1 = Math.max(0, t - 1 / 24), base = g('wingOpen') + nk * (1 - sl), hb0 = nk * HOVER_BEAT, bb = g('wingBeat') + hb0 * Math.sin(turn(1)) + (1 - nk) * 0.03 * osc(0.33), bp = lag(p1, 'wingBeat') + hb0 * Math.sin(turn(1, t1)) + (1 - nk) * 0.03 * osc(0.33, 0, t1), lb = 0.025 * (lag(wl, 'jump') - g('jump')) + 0.6 * (lag(wl, 'twist') - tw), restK = REST_OPEN * (1 - sl) * (1 - wrapK) * (1 - brace) * (1 - sat(g('vault'))) * (1 - nk) * (1 - sat(-g('wingOpen') * 3)) * (1 - tuck);
    for (const s of [-1, 1]) {
      const k = LR(s), open = sat(Math.max(base + g('wingOpen' + k), restK)), beat = bb + g('wingBeat' + k) + s * lb * 0.3, vel = beat - (bp + lag(p1, 'wingBeat' + k) + s * lb * 0.3), sw = g('wingSweep') + g('wingSweep' + k), sh = Pv.p(5, s * 1.5, 5.8), { near, edge } = wingEdge(BU, s), own = vlerp(vlerp(wingWrist(BU, Pv, sh, s, open, beat, sw, near, edge, vel), add(sh, BU.v(1.5, s * 7.5, 7.5)), brace * (1 - smooth(open) * 0.5)), add(sh, BU.v(6.5, s * 3, 4.5)), smooth(wrapK));
      wing(r, BU, Pv, sh, s, { open, beat, sweep: sw, ph: ph + s, wrap: wrapK, mantle: brace, air: target('wing' + k, own), flex: sat(vel * 3) * smooth(open), lag: -Math.max(-0.22, Math.min(0.22, vel * 0.5)), near, edge, vel }, j);
    }
    const airborne = (1 - hoverK) * (1 - sat(g('jump') / 2.5)) * (1 - tuck) * (1 - sat(g('lift') / 4));
    for (const s of [-1, 1]) {
      const k = LR(s), st = step(s < 0 ? 'foreL' : 'foreR'), foot = vlerp(FT.p(WRIST[0] + st.fwd - g('stride') * s * 0.6, s * WRIST[1], WRIST[2] + st.lift * 2.4), FT.p(11.6, s * 5.4, 1.1), sl), hw = Math.min(1, A['goal.hand' + k + '.weight'] ?? 0), ground = Math.max(sat(1 - 2.2 * rearK) * airborne * (1 - hw), Math.max(sat(g('vault')), brace) * (1 - hw)), air = target('hand' + k, vlerp(Pv.p(16, s * 5.6, -5), Pv.p(13.5, s * 4.4, -7.5), Math.max(hoverK, tuck, sat(g('jump') / 3))));
      foreleg(r, Pv, BU, s, vlerp(air, target('fore' + k, foot), ground), 0.15 + g('fist' + k), ground, j, g('aim_fore' + k) ? BU.turn(g('aim_fore' + k)) : BU);
    }
    if (g('mirrors') > MIRROR_POP) MIRRORS.forEach(([x, y], k) => { const at = F0.p(x, y, 0); mirror(r, at, add(norm(sub(F0.p(0, 0, 0), at)), F0.v(0.57, 0.82, 0), 1.3), g('mirrors'), g('mirrorLit' + k), j, 'mirror' + k, g('mirrorTurn' + k) * -2.6); });
  } else if (peek) {
    // голова свешивается сверху, вверх ногами: только морда и короткая шея
    const h = g('peekHang'), HZ0 = PEEK_TOP + 16 - h * 34, Hd = F.at(3, 0, HZ0).turn(0.25 + g('gaze') * 1.3).pitch(-0.12 - g('nod') * 0.6).roll(Math.PI + g('tilt')).scale(HEAD_SCALE * 1.7), hb = Hd.p(-3.6, 0, -1.2), P = [F.p(-4, 0, HZ0 + 60), F.p(-4.6, 0, HZ0 + 36), F.p(-6.4, 0, HZ0 + 17), hb]; bodyLine(r, P.map((p, k) => ({ p, w: 6.0 - k * 0.42, h: 6.4 - k * 0.5, d: 0.5 })), 0, mul(F.f, -1));
    head(r, Hd, j, { barbel: [0, 0, 2.6], blink: g('blink'), lid: 0, snarl: g('snarl'), roar: 0, lookX: g('lookX'), lookY: 0, wide: g('wide'), fire: 0, ph, fold: 0 });
  }
  j.body ??= F.p(3.6, 0, HIP); j.head ??= F.p(15, 0, HIP + 12); j.floor = F.p(0, 0, 0); j.headFloor ??= F.p(0, 0, 0); r.tag = undefined;
  return { r, front: null, j, dx: g('dx'), dy: g('dy'), sx: 1 + g('sx'), sy: 1 + g('sy'), flash: Math.min(1, g('flash')), hidden: hidden && !peek, overAll: overAll || peek, form, shadow: !(hidden || overAll || g('noShadow') > 0.5), heat: g('wingHeat'), night: nk };
}
void hash; export type { RGB, Duo };
