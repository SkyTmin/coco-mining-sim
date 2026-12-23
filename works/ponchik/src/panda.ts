// Пончик: медвежонок панды. Поза приходит из книги (poses.ts), здесь по ней строится тело: шкура с чёрной повязкой
// на плечах, круглая голова, лапы с пальцами, фартук. Во второй форме на нём всё, что нашлось в буфете.
import { add, cross, dot, len, mapRig, mixV, norm, Rig, sub, type V3 } from '../engine/all';
import { mul, talon, tuft, sheet, hoop } from '../engine/body';
import { goalAt, hash, ik, type JointPose } from '../engine/old';
import { F3, tone, type Mat, type Tones } from '../engine/rig';
import { CAM } from '../engine/camera';
import { S } from './world';
import { STRIDE } from './poses';
import { bend, curve, eye, frame, lathe, leaf, limb, locks, paw, sat, sm, stalk, step, TAU } from './shape';
import { INKM, jag, M, P, T } from './skin';
void leaf; void step; void cross;

export const BODY_Z = 10, HEAD: V3 = [7.6, 9.4, 8.2], HEAD_PITCH = -0.2;
const SHOULDER: V3 = [0.4, 6.2, 4.6], HIP: V3 = [0.6, 4.1, -5.0], UPPER = 4.1, FORE = 3.9, THIGH = 2.6, SHIN = 2.5;
/** Стебель не идёт сквозь щёку: пока не во рту, верх отклоняется от головы. */
const clear = (q: V3, t: V3, Hd: F3, tm: number): V3 => { let p = t; for (let n = 0; n < 6; n++) { let w = 0, dir: V3 = [0, 0, 0]; for (let i = 4; i <= 10; i++) { const u = i / 10; if (tm > 0.5 && u > 0.82) continue; const x = mixV(q, p, u), d = sub(x, Hd.o), l: V3 = [dot(d, Hd.f) / (HEAD[0] + 1.2), dot(d, Hd.s) / (HEAD[1] + 1.2), dot(d, Hd.u) / (HEAD[2] + 1.2)], e = len(l); if (e < 1 && (1 - e) / u > w) { w = (1 - e) / u; dir = norm(Hd.v(l[0] + 0.25, l[1], l[2] * 0.3)); } } if (w < 0.01) break; p = add(p, dir, w * 9); } return p; };
const RHAND: V3 = [2.6, 8.4, 8.6], RFOOT: V3 = [1.3, 4.4, 1.35], AZ = 0.44, EL = 0.08;
export type Pts = Record<string, V3>;
export interface Ctx { t: number; spin: number; breath: number; planted: string[] }
/** Насколько повернуть голову к зрителю. */
export function toUs(F: F3, share: number, cap: number): number { let d = Math.PI / 2 - Math.atan2(F.f[1], F.f[0]); while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.max(-cap, Math.min(cap, d * share)); }
/** Держак обходит голову: ось отклоняется ровно настолько, чтобы не задеть щёку и кастрюлю. */
const around = (q: V3, d0: V3, Hd: F3, L: number): V3 => {
  let d = d0; for (let n = 0; n < 30; n++) { let w = 0, out: V3 = [0, 0, 0]; for (let i = 2; i <= 12; i++) { const u = i / 12, v = sub(add(q, d, L * u), Hd.o), e: V3 = [dot(v, Hd.f) / (HEAD[0] + 2.2), dot(v, Hd.s) / (HEAD[1] + 2.0), dot(v, Hd.u) / (HEAD[2] + 2.4)], l = Math.hypot(...e); if (1 - l > w) { w = 1 - l; out = norm(v); } } if (w <= 0) break; d = norm(add(d, out, 0.12 + w * 0.5)); } return d;
};
/** Кулак с ложкой не вжимается в щёку: точка выходит из головы на толщину рукавицы. */
const outside = (q: V3, Hd: F3, m: number): V3 => { const v = sub(q, Hd.o), l = Math.hypot(dot(v, Hd.f) / (HEAD[0] + m), dot(v, Hd.s) / (HEAD[1] + m), dot(v, Hd.u) / (HEAD[2] + m)); return l >= 1 ? q : add(Hd.o, v, 1 / Math.max(l, 0.3)); };
const within = (a: V3, b: V3, m: number): V3 => { const d = sub(b, a), l = len(d); return l > m ? add(a, d, m / l) : b; };
/** Точка головы по азимуту и высоте. */
export const onHead = (F: F3, R: V3, az: number, el: number) => { const d: V3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)]; return { p: F.p(R[0] * d[0], R[1] * d[1], R[2] * d[2]), n: norm(F.v(d[0] / R[0], d[1] / R[1], d[2] / R[2])) }; };
/** Пятна вокруг глаз: слёзка вниз и наружу, край рваный. */
const patch = (q: V3): boolean => { if (q[0] < 0.2) return false; for (const s of [-1, 1]) { const az = Math.atan2(q[1] * s, q[0]) - AZ, el = Math.asin(Math.max(-1, Math.min(1, q[2]))) - EL, a = az * 0.825 + el * 0.565, b = -az * 0.565 + el * 0.825, e = (a / 0.31) ** 2 + (b / (b < 0 ? 0.5 : 0.35)) ** 2; if (e < 1 + 0.1 * Math.sin(Math.atan2(b, a) * 11)) return true; } return false; };
const strideFoot = (t: number, off: number) => { const p = t + off - Math.floor(t + off); if (p < 0.5) return { f: STRIDE * (0.25 - p), up: 0, on: true }; const u = 2 * (p - 0.5); return { f: STRIDE * (-0.25 - 0.5 * u + 3 * u * u - 2 * u * u * u), up: Math.sin(Math.PI * u) ** 2, on: false }; };
const rowsAt = (n: number, t: number, a0: number, a1: number, dt = 0.03): [number, number][] => Array.from({ length: n }, (_, i) => [t + (hash(i, n, Math.round(t * 100)) - 0.5) * dt * 2, a0 + ((i + 0.5) / n) * (a1 - a0)]);
const BUTTON: Mat = { T: P('#8a5a10 #e0a020 #ffe060 #fffbd0'), spec: true };
const apron = (red: boolean): Mat => ({ T: red ? T.red : T.brass, alt: (q) => { const x = q[0] / 2.1, y = q[1] / 2.1, i = Math.floor(y), u = x + (i & 1) * 0.5 - Math.floor(x + (i & 1) * 0.5) - 0.5, v = y - i - 0.5; return u * u + v * v < 0.05 ? T.cream : null; } });
const APRON: Mat = { ...apron(true), bias: 0.22 }, TRIM: Mat = { T: T.brass, bias: 0.15 };
const TOWEL: Mat = { T: T.towel, alt: (q) => { const v = q[0] - Math.floor(q[0] / 5) * 5; return v < 0.8 || (v > 1.4 && v < 1.8) ? T.cream : null; } }, TOWEL2: Mat = { T: T.towel, bias: -0.25 };
const MITT: Mat = { T: T.red, alt: (q) => (Math.abs(((q[0] + 40) % 1.5) - 0.75) < 0.1 ? [T.red[0], T.red[1], T.red[1], T.red[2], T.red[3]] : null) };

export function panda(r: Rig, F: F3, FT: F3, A: JointPose, j: Pts, cx: Ctx): { Hd: F3; R: F3 } {
  const a = (k: string) => A[k] ?? 0, knight = a('form') > 0.5, heat = a('heat'), gait = a('gaitT'), gw = sat(a('gait')), walk = gw > 0.001, sway = gw * (1 - sat((a('dash') - 0.16) / 0.16)), sit = a('sit'), on = 1 - sat(a('air')), wheel = a('wheel') > 0.5;
  const hot = (k: number) => heat > 0.02 && k < heat * 1.08;
  const z = BODY_Z - a('crouch') + a('jump') + a('lift') + (walk ? 0.5 * sway * Math.abs(Math.sin(gait * TAU)) : 0) + cx.breath * 0.15 - sit * 4.2;
  const Ra = F.at(a('lean') - sit, a('drift'), z).pitch(a('pitch') - sit * 0.22).roll(a('roll') + (walk ? 0.1 * sway * Math.sin(gait * TAU) : 0)).turn(a('twist'));
  // тело лежит на полу, а не в полу (в бочке и на стекле пола под ним нет)
  const solid = a('clipZ') < 0.01 && a('sx') < 0.01 && a('hidden') < 0.5, low = Math.min(Ra.p(0, 0, -2.6)[2] - 5.9, Ra.p(0, 0, 3)[2] - 5.2, Ra.p(0.6, 0, 12.4)[2] - 7.8), R = solid && low < 0 ? new F3(add(Ra.o, [0, 0, 1], -low), Ra.f, Ra.s, Ra.u) : Ra;
  j.body = R.o; j.belly = R.p(7, 0, -0.5);
  // ——— туловище: груша с чёрной повязкой через плечи ———
  r.tag = 'тело'; r.hull('тело', R.p(0, 0, -2.2), R.p(0, 0, 3), 6.2, 5.2);
  const LT = 15.6, coat: Mat = { T: T.white, fur: 0.6, rim: P('#ffe6b0')[0], alt: (q) => { const L = q[0]; return L > 10.4 + jag(q[1], 1.5, 1.5) - 0.4 ? T.black : hot((L / LT) * 0.5) ? T.heat : null; } }, br = 1 + cx.breath * 0.012;
  const surf = lathe(r, R, [[-7.8, 3.2], [-6.8, 5.6], [-4.2, 7.0], [-0.6, 7.3], [2.6, 6.5], [5.4, 5.0], [7.4, 2.9]], coat, { n: 26, m: 14, kx: 1.1 * br, cap0: true, cap1: true });
  const wt = heat > 0.5 ? M.heatT : M.whiteT, wd = heat > 0.5 ? M.heatD : M.whiteD;
  locks(r, surf, [...rowsAt(13, 0.2, 0, TAU), ...rowsAt(9, 0.4, -2.9, -0.25), ...rowsAt(4, 0.44, -0.3, 0.35), ...rowsAt(4, 0.44, 2.8, 3.45)].filter((q) => !knight || Math.sin(q[1]) > -0.35), 1.5, 0.5, wt, wd); locks(r, surf, [...rowsAt(15, 0.68, 0, TAU), ...(knight ? [] : rowsAt(9, 0.83, -2.9, -0.2))].filter((q) => !knight || Math.sin(q[1]) > -0.35), 1.5, 0.5, M.blackT, M.blackD);
  r.tag = 'хвост'; if (!knight) { const c = R.p(-6.9, 0, -4.6); if (solid && c[2] < 2) c[2] = 2; r.ball(c, 1.75, { ...M.whiteT, fur: 0.6 }); if (!r.dry && !r.thin) for (let i = 0; i < 9; i++) { const b = i * 2.4, n = norm(R.v(-0.8, Math.cos(b), Math.sin(b))); tuft(r, add(c, n, 1.2), add(c, n, 2.7), 0.6, n, M.whiteT, M.whiteD); } }
  // ——— фартук: лежит на животе, завязан сзади бантом ———
  if (!r.dry && !r.thin) {
    r.tag = 'фартук'; const G: V3[][] = []; for (let i = 0; i <= 7; i++) { const t = 0.63 - i * 0.063, w = 0.86 + i * 0.035 - (i === 7 ? 0.14 : 0); G.push(Array.from({ length: 11 }, (_, k) => surf(t, Math.PI / 2 + ((k - 5) / 5) * w, 0.24 + (i === 7 ? 0.1 : 0) + 0.06 * Math.sin(k * 1.9 + i)).p)); } sheet(r, G, APRON, { ...APRON, bias: -0.4 }, (i, k) => [i * 1.35, (k - 5) * 1.5], -1);
    for (let k = 0; k < 10; k++) r.cap(G[7][k], G[7][k + 1], 0.2, 0.2, TRIM); for (const k of [0, 10]) for (let i = 0; i < 7; i++) r.cap(G[i][k], G[i + 1][k], 0.17, 0.17, TRIM);
    const Q: V3[][] = []; for (let i = 0; i < 4; i++) Q.push(Array.from({ length: 5 }, (_, k) => surf(0.46 - i * 0.052, Math.PI / 2 + (k - 2) * 0.17, 0.5 + (i === 0 ? 0.12 : 0)).p)); sheet(r, Q, { T: T.brass, bias: 0.28 }, { T: T.brass, bias: -0.2 }, (i, k) => [i, k], -1); for (let k = 0; k < 4; k++) r.cap(Q[0][k], Q[0][k + 1], 0.2, 0.2, M.red);
    const bn = surf(0.4, Math.PI / 2, 0.72), BF = frame(bn.p, bn.n, bn.d); r.ell(BF, [0, 0, 0], [0.34, 0.95, 0.78], { T: T.bun }); for (const k of [-0.4, 0, 0.4]) r.line(BF.p(0.36, k * 1.2, 0.05), BF.p(0.36, k * 0.4, 0.7), T.bun[1], 0, 0.3, 0.25);
    const str = Array.from({ length: 27 }, (_, k) => surf(0.63, (k / 26) * TAU, 0.22).p); curve(r, str, 0.3, 0.3, M.red); const kn = surf(0.63, -Math.PI / 2, 0.55); if (!knight) r.ball(kn.p, 0.62, M.red);
    if (!knight) for (const s of [-1, 1]) { const c = add(add(kn.p, R.s, s * 1.5), R.u, 0.55); r.ell(frame(c, kn.n, R.v(0, s * 0.45, 1)), [0, 0, 0], [0.34, 1.35, 0.72], M.red); curve(r, [kn.p, add(add(kn.p, R.s, s * 0.9), R.u, -1.5), add(add(kn.p, R.s, s * 1.25 + 0.2 * Math.sin(cx.t * TAU * 0.75 + s)), R.u, -3.1)], 0.3, 0.2, M.red); }
  }
  // ——— ноги ———
  if (wheel) { // сорвался с места: ноги сливаются в колесо
    const hub = R.p(0.8, 0, -6.4), ph = cx.t * TAU * 5; for (let i = 0; i < 6; i++) { const g = ph + (i * TAU) / 6, L = 4.6 * (Math.sin(g) > 0 ? 1 - 0.75 * Math.sin(g) : 1), e = add(hub, R.v(Math.cos(g) * L, (i % 2 ? 1 : -1) * 2.6, Math.sin(g) * L)); e[2] = Math.max(e[2], 2.8); r.tag = 'нога' + (i % 2 ? 'П' : 'Л'); r.cap(add(hub, R.s, i % 2 ? 1.6 : -1.6), e, 1.9, 1.65, M.black); foot(r, frame(e, R.v(-Math.sin(g), 0, Math.cos(g)), R.v(-Math.cos(g), 0, -Math.sin(g))), 0.85); }
    j.footL = R.p(0.8, -2.6, -11); j.footR = R.p(0.8, 2.6, -11);
  } else for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R', t = 'нога' + (s < 0 ? 'Л' : 'П'), st = walk ? strideFoot(gait, s < 0 ? 0 : 0.5) : { f: 0, up: 0, on: true }, hip = R.p(HIP[0], s * HIP[1], HIP[2]), rest: V3 = [RFOOT[0] + st.f * gw + sit * 3.6, s * (RFOOT[1] + sit * 0.6), RFOOT[2] + st.up * gw * 1.5 + sit * 0.3], goal = goalAt(A, 'foot' + n, rest), g = goal ?? rest;
    const air = R.p(1.4 + a('kick') * s * 1.2 + a('tuck') * 1.8 + a('legsUp') * 3, s * 4.3 * (1 - 0.8 * a('click')), -9.2 + a('tuck') * 3.2 + a('legsUp') * 2), tw = walk ? 0 : sat(a('turnW')), up = tw * Math.max(0, Math.sin(a('turnT') * 2.6 + (s < 0 ? 0 : Math.PI))) * 1.3, ft = within(hip, mixV(air, FT.p(g[0], g[1], g[2] + up), on), (THIGH + SHIN) * 1.12); if (on > 0.5 && st.on && !goal && tw < 0.15) cx.planted.push('foot' + n);
    const kn = ik(hip, ft, THIGH, SHIN, R.v(1, s * 0.2, 0.2)); if (solid && kn[2] < 1.7) kn[2] = 1.7; r.tag = t; r.hull(t, hip, kn, 1.7, 1.6); r.hull(t, kn, ft, 1.6, 1.4);
    const L = limb(r, bend(hip, kn, ft), [[2.6, 2.5, 2.5], [2.65, 2.6, 2.6], [2.3, 2.3, 2.3], [2.05, 2.05, 2.05], [1.8, 1.8, 1.8]], R.f, M.black); locks(r, L, [...rowsAt(7, 0.35, 0, TAU), ...rowsAt(8, 0.62, 0, TAU)], 1.3, 0.46, M.blackT, M.blackD, 1);
    if (solid && ft[2] < 1.35) ft[2] = 1.35; foot(r, frame(ft, on > 0.6 ? FT.v(1, s * 0.12, 0) : R.v(1, s * 0.12, -0.25 * (1 - on)), on > 0.6 ? [0, 0, 1] : R.u), 1); j['foot' + n] = ft;
  }
  // ——— голова ———
  const Hd0 = R.at(0.6, 0, 12.4 + a('neck')).turn(toUs(F, 0.65, 0.75) * Math.max(0, Math.cos(a('pitch'))) + a('gaze')).pitch(HEAD_PITCH + a('nod')).roll(a('tilt'));
  const sheet1 = sat(-a('sqy') / 0.45) * (a('sqx') < -0.4 ? 0 : 1), ff = Math.max(sat(a('flatFace')), sheet1), toCam: V3 = sheet1 > 0.3 ? [0, 1, 0.12] : norm(sub(mul(CAM, 1 / S), Hd0.o)), Hd = ff > 0.01 ? frame(Hd0.o, mixV(Hd0.f, toCam, ff), mixV(Hd0.u, norm(add([0, 0, 1], R.s, 0.16)), ff)) : Hd0;
  const h = new Rig(); h.skin = 6000; h.dry = r.dry; h.thin = r.thin; h.face = r.face; head(h, Hd, A, j, cx, knight, heat);
  if (a('flatFace') > 0.01) { const k = 0.55 * a('flatFace'), o = Hd.p(-HEAD[0] * 0.2, 0, 0); mapRig(h, (p) => add(p, Hd.f, -dot(sub(p, o), Hd.f) * k), 1); }
  if (a('jar') > 0.5) { h.prims = []; honeyPot(h, Hd, j); } r.prims.push(...h.prims); r.hulls.push(...h.hulls);
  // ——— вещь за ухом или в лапе ———
  const inPot = a('jar') > 0.5, bam = a('bamboo') > 0.5 && !(inPot && a('bambooEar') > 0.5), ear = sm(sat(a('bambooEar')));
  const handAt = (n: string, s: number): V3 => { const rest: V3 = [RHAND[0] + (walk ? -1.6 * s * Math.sin(gait * TAU) * gw : 0), s * RHAND[1], RHAND[2] + z - BODY_Z], g = goalAt(A, 'hand' + n, rest) ?? rest; return FT.p(g[0], g[1], g[2]); };
  for (const s of [-1, 1]) { const n = s < 0 ? 'L' : 'R', sh = R.p(SHOULDER[0], s * SHOULDER[1], SHOULDER[2]); j['hand' + n] = within(sh, handAt(n, s), (UPPER + FORE) * 1.04); if (solid && j['hand' + n][2] < 3) j['hand' + n][2] = 3; }
  const grip: Record<string, { g: V3; r: number } | undefined> = {}; let bot: V3 | null = null, top: V3 | null = null;
  if (bam) { const q = j.handR, tm = sat(a('toMouth') + (a('chew') ? 1 : 0)) * step(0.72, 0.93, dot(Hd.f, R.f)), tH0 = mixV(add(q, R.v(-0.4, 0.4, 9.5)), add(j.mouth, Hd.v(0.3, 1.6, 0.2)), tm), tH = clear(q, tH0, Hd, tm), bH = add(q, norm(sub(tH, q)), -6.5); top = mixV(tH, Hd.p(-4.6, 8.0, 9.0), ear); bot = mixV(bH, Hd.p(-2.4, 11.6, -5.4), ear); if (ear < 0.35) grip.R = { g: norm(sub(top, bot)), r: 0.72 }; }
  const spoon = knight && a('spoonOff') < 0.5 && a('pan') < 0.5; if (spoon) j.handR = outside(j.handR, Hd, 3.0); const sdir = around(j.handR, norm(R.v(0.4 + a('spoonFwd'), 0.1 + a('spoonOut'), 1 - a('spoonDown'))), Hd, 17); if (spoon) grip.R = { g: sdir, r: 0.55 };
  let pg: V3 | null = null, pd: V3 = [0, 0, 1]; if (a('pan') > 0.5) { pg = a('panOne') > 0.5 ? j.handR : mixV(j.handR, j.handL, 0.5); pd = norm(R.v(0.3 + a('panFwd'), 0.05 + a('panOut'), 1 - a('panDown'))); grip.R = { g: pd, r: 0.6 }; if (a('panOne') < 0.5) { grip.L = { g: pd, r: 0.6 }; j.handR = add(pg, pd, 0.9); j.handL = add(pg, pd, -1.2); } }
  const shield = knight && !(pg && a('panOne') < 0.5); if (shield) j.handL = outside(j.handL, Hd, 2.6); const SH = frame(add(j.handL, R.v(1.5, -0.6, 0)), R.v(1, -0.5 + a('shieldTurn'), 0), R.u); if (shield) grip.L = { g: SH.u, r: 0.45 };
  // ——— руки ———
  for (const s of [-1, 1]) {
    const n = s < 0 ? 'L' : 'R', t = 'рука' + (s < 0 ? 'Л' : 'П'), sh = R.p(SHOULDER[0], s * SHOULDER[1], SHOULDER[2]), hd = j['hand' + n], G = grip[n]; let el = ik(sh, hd, UPPER, FORE, R.v(-0.6, s, -0.5)), fo = norm(sub(hd, el)), w = add(hd, fo, G ? -2.0 : -0.9); el = ik(sh, w, UPPER, FORE - (G ? 1.4 : 0.7), R.v(-0.6, s, -0.5)); fo = norm(sub(w, el));
    r.tag = t; r.hull(t, sh, el, 1.6, 1.4); r.hull(t, el, w, 1.4, 1.2); const back = norm(add(mul(R.u, 0.75), R.v(0.1, s * 0.75, 0)));
    const L = limb(r, bend(sh, el, w), [[2.45, 2.35, 2.35], [2.35, 2.25, 2.25], [2.0, 2.0, 2.0], [1.85, 1.8, 1.8], [1.55, 1.45, 1.45]], back, M.black); locks(r, L, [...rowsAt(7, 0.3, 0, TAU), ...rowsAt(8, 0.55, 0, TAU), ...(knight ? [] : rowsAt(7, 0.8, 0, TAU))], 1.35, 0.46, M.blackT, M.blackD, 1);
    const m = knight ? { T: T.red } : M.sleek; if (!G) hd[2] += 0; paw(r, G ? hd : add(w, fo, 0.7), fo, back, s, knight ? 1.02 : 0.98, m, { grip: G?.g, rad: G?.r, claw: knight ? null : M.claw, pad: knight ? M.redS : M.pink });
    if (knight && !r.dry && !r.thin) { const c = add(w, fo, -1.5); lathe(r, frame(c, back, fo), [[-1.2, 2.35], [-0.2, 2.1], [1.7, 1.85]], MITT, { n: 14, cap0: true, cap1: true }); hoop(r, add(c, fo, -1.2), norm(cross(fo, back)), norm(cross(fo, cross(fo, back))), 2.3, 0.32, () => M.brass, 14); }
    if (knight) { r.tag = 'наплечник'; const q = frame(add(sh, R.v(-0.1, s * 0.9, 1.1)), R.f, R.v(0, s * 0.75, 1)); r.ell(q, [0, 0, 0], [3.0, 3.0, 2.2], { ...M.porcelain, alt: (v) => ((v[2] > 0.12 && v[2] < 0.24) || (v[2] > 0.62 && v[2] < 0.7) ? T.indigo : null) }, (v) => v[2] < 0); r.ell(q, [0, 0, 2.2], [1.1, 1.1, 0.4], { T: T.indigo }); }
  }
  // ——— то, что в лапах ———
  if (bam && bot && top) { r.tag = 'бамбук'; stalk(r, bot, top, 0.72, [0.18, 0.46, 0.7, 0.9]); j.bambooTip = top; }
  if (a('bun') > 0.5) { const q = add(j[a('bunL') > 0.5 ? 'handL' : 'handR'], R.v(1.1, 0, 2.1)); r.tag = 'пирожок'; bunAt(r, frame(q, R.f, R.u), 1.9); j.bun = q; }
  if (knight) armour(r, R, surf, j, cx, A, shield ? SH : null, spoon ? sdir : null);
  if (pg) { r.tag = 'сковорода'; const c = add(pg, pd, 10); pan(r, frame(c, norm(cross(pd, R.s)), pd), 1); j.pan = c; }
  if (a('panStuck') > 0.5) { r.tag = 'сковорода'; const c = Hd.p(4.0, 0, -a('panSlide') * 7.5); pan(r, frame(c, Hd.f, mul(Hd.u, -1)), 1.06); j.pan = c; }
  // ——— сжать и растянуть всего о пол ———
  const q: V3 = [1 + a('sqx'), 1 + a('sqy'), 1 + a('sqz')]; if (q[0] !== 1 || q[1] !== 1 || q[2] !== 1) { const f = (p: V3): V3 => [F.o[0] + (p[0] - F.o[0]) * q[0], F.o[1] + (p[1] - F.o[1]) * q[1], F.o[2] + (p[2] - F.o[2]) * q[2]]; mapRig(r, f, 1); for (const k of Object.keys(j)) j[k] = f(j[k]); }
  return { Hd, R };
}

function foot(r: Rig, F: F3, k: number): void {
  r.ell(F, [0.5 * k, 0, 0.2 * k], [2.5 * k, 2.0 * k, 1.35 * k], M.sleek); r.ell(F, [0.3 * k, 0, -0.45 * k], [1.75 * k, 1.35 * k, 0.98 * k], M.pink); if (r.dry) return;
  for (const [u, x] of [[-1.15, 2.2], [-0.4, 2.65], [0.4, 2.65], [1.15, 2.2]]) { const c = F.p(x * k, u * k, 0.0); r.ell(new F3(c, F.f, F.s, F.u), [0, 0, 0], [0.92 * k, 0.6 * k, 0.85 * k], M.sleek); r.ell(new F3(c, F.f, F.s, F.u), [0.35 * k, 0, -0.52 * k], [0.55 * k, 0.4 * k, 0.45 * k], M.pink); talon(r, add(c, F.v(0.7 * k, 0, 0.1 * k)), F.v(1, u * 0.12, -0.15), mul(F.u, -1), 1.0 * k, 0.26 * k, M.claw); }
}
export function bunAt(r: Rig, F: F3, k: number): void {
  r.ell(F, [0, 0, 0], [k, k, 0.78 * k], M.bun); if (r.dry || r.thin) return; r.ell(F, [0, 0, 0.72 * k], [0.28 * k, 0.28 * k, 0.24 * k], M.bun);
  for (let i = 0; i < 9; i++) { const g = (i / 9) * TAU, q = (e: number, d: number): V3 => F.p(Math.cos(g + d) * Math.cos(e) * k * 1.01, Math.sin(g + d) * Math.cos(e) * k * 1.01, Math.sin(e) * k * 0.79); curve(r, [q(0.35, 0), q(0.8, 0.16), q(1.25, 0.5)], 0.07 * k, 0.05 * k, { T: [T.bun[0], T.bun[1], T.bun[1], T.bun[1]], soft: true }); }
}
/** Сковорода: чаша с бортом, дно с бликом, ручка с кольцом. F.f — куда смотрит нутро, −F.u — куда ручка. */
export function pan(r: Rig, F: F3, k: number): void {
  if (!r.dry && !r.thin) { lathe(r, new F3(F.o, F.s, F.u, F.f), [[-0.7 * k, 3.9 * k], [-0.62 * k, 4.3 * k], [0.7 * k, 4.95 * k], [0.72 * k, 4.6 * k], [-0.2 * k, 4.05 * k], [-0.3 * k, 0.4 * k]], M.iron, { n: 24, cap0: true, m: 10, two: M.dark }); hoop(r, F.p(0.7 * k, 0, 0), F.s, F.u, 4.8 * k, 0.22 * k, () => M.steel, 24); } else r.ell(F, [0, 0, 0], [0.7 * k, 4.8 * k, 4.8 * k], M.iron);
  r.cap(F.p(0.2 * k, 0, -4.7 * k), F.p(0.5 * k, 0, -6.6 * k), 0.62 * k, 0.5 * k, M.iron); r.cap(F.p(0.5 * k, 0, -6.6 * k), F.p(0.45 * k, 0, -11.4 * k), 0.62 * k, 0.72 * k, M.wood); r.ball(F.p(0.45 * k, 0, -11.8 * k), 0.7 * k, M.brass);
}
/** Глиняный горшок с мёдом, надетый на голову. */
function honeyPot(r: Rig, Hd: F3, j: Pts): void { const J = Hd.at(-0.2, 0, 0.9); j.jar = J.o; r.tag = 'горшок'; r.hull('голова', J.p(0, 0, -2), J.p(0, 0, 3), 7); jarAt(r, J, 1); }
/** Горшок мёда: глазурь, потёки, крафтовая этикетка с каплей. k = 1 — налез на голову, 0.36 — стоит на скамье. */
export function jarAt(to: Rig, J: F3, k: number, upright = false): void {
  const r = new Rig(); r.dry = to.dry; r.thin = to.thin; r.face = to.face; r.skin = 7000; r.tag = 'горшок'; const e = upright ? -1 : 1; if (upright) J = new F3(J.o, J.f, mul(J.s, -1), mul(J.u, -1));
  const glaze: Mat = { T: T.jar, spec: true, alt: (q) => (q[0] < 3.6 + jag(q[1], 2.6, 2.2) ? T.honey : q[0] > 14.4 && q[0] < 15.2 ? T.brass : q[0] > 17.6 && q[0] < 18.2 ? T.brass : null) };
  if (r.dry || r.thin) r.ell(J, [0, 0, 0], [9, 9.6, 9], M.iron); else lathe(r, J, [[-8.6, 5.6], [-8.2, 6.5], [-7.0, 6.2], [-4.6, 8.4], [0, 9.3], [4.4, 8.6], [7.6, 6.2], [9.2, 3.0], [9.5, 0.6]], glaze, { n: 26, m: 18, kx: 1.1, two: M.dark }); if (upright) r.ell(J, [0, 0, -7.6], [5.8, 6.3, 0.7], M.honey);
  const L: V3[][] = []; for (let i = 0; i < 5; i++) L.push(Array.from({ length: 7 }, (_, n) => { const u = (n - 3) * 0.22, z = 3.2 - i * 1.7; return J.p(Math.cos(u) * (9.62 - (z * z) * 0.034), Math.sin(u) * (10.5 - z * z * 0.034), z); })); if (!r.dry && !r.thin) sheet(r, L, { T: T.cream }, M.dark, (i, n) => [i, n], -1);
  r.ell(J, [9.75, 0, -0.9 * e], [0.4, 1.5, 1.5], M.honey); r.spike(J.p(9.7, 0, 0.1 * e), mul(J.u, e), 2.2, 1.0, M.honey, 5); for (const s of [-1, 1]) curve(r, [J.p(0, s * 9.6, 3.6), J.p(0, s * 11.9, 3.9), J.p(0, s * 12.1, 1.2), J.p(0, s * 10.2, -0.4)], 0.75, 0.6, { T: T.jar, spec: true });
  for (const [g, l] of [[-1, 1.8], [-0.35, 3], [0.25, 1.6], [0.8, 3.4], [1.5, 2]]) { const c = J.p(Math.cos(g) * (upright ? 6.5 : 6.3), Math.sin(g) * 7, -8.2), d = upright ? J.p(Math.cos(g) * 7.6, Math.sin(g) * 8.3, -7.2 + l) : add(c, J.v(0.25, 0, -l)); r.cap(c, d, 0.62, 0.42, M.honey); r.ball(d, 0.6, M.honey); }
  mapRig(r, (p) => [J.o[0] + (p[0] - J.o[0]) * k, J.o[1] + (p[1] - J.o[1]) * k, J.o[2] + (p[2] - J.o[2]) * k], k); to.prims.push(...r.prims);
}
function head(r: Rig, Hd: F3, A: JointPose, j: Pts, cx: Ctx, knight: boolean, heat: number): void {
  const a = (k: string) => A[k] ?? 0, honey = a('honey'), hotH = (q: V3) => heat > 0.02 && 0.5 + (q[2] + 1) / 4 < heat * 1.08 + 0.02 * Math.sin(q[1] * 14), edge = 1.02 - honey * 0.8;
  j.head = Hd.o; j.crown = Hd.p(-0.8, 0, HEAD[2]); r.tag = 'голова'; r.hull('голова', Hd.p(0, -1.6, 0), Hd.p(0, 1.6, 0), 6.6);
  r.ell(Hd, [0, 0, 0], HEAD, { T: T.white, fur: 0.6, rim: P('#ffe6b0')[0], alt: (q) => (honey > 0.05 && q[2] > edge + 0.1 * Math.sin(q[1] * 11 + q[0] * 5) ? T.honey : patch(q) ? T.black : hotH(q) ? T.heat : null) });
  const hot = heat > 0.75, wt = hot ? M.heatT : M.whiteT, wd = hot ? M.heatD : M.whiteD, full = !r.dry && !r.thin;
  if (honey > 0.15 && full) [-1.1, -0.55, -0.1, 0.4, 0.95].forEach((az, i) => { const o = onHead(Hd, HEAD, az, Math.asin(Math.min(0.98, edge)) - 0.04), l = (0.8 + hash(i, 31) * 1.6) * honey * 2, t = add(o.p, o.n, 0.1), b = add(add(t, Hd.u, -l), o.n, 0.25); r.cap(t, b, 0.7, 0.46, M.honey); r.ball(b, 0.72, M.honey); });
  // щёки, пряди по контуру, вихор
  for (const s of [-1, 1]) {
    const c = onHead(Hd, HEAD, s * 0.98, -0.5), C = new F3(add(c.p, c.n, -1.9), Hd.f, Hd.s, Hd.u); r.ell(C, [0, 0, 0], [3.4, 3.4, 2.9], { T: T.white, fur: 0.6, alt: (q) => { const d = (q[1] * s - 0.1) ** 2 * 1.5 + (q[2] - 0.12) ** 2 * 3; return q[0] > 0.3 && d < 0.28 ? T.pink : hot ? T.heat : null; } });
    if (full) { for (let i = 0; i < 9; i++) { const e = 0.5 - i * 0.18, o = onHead(C, [3.3, 3.3, 2.8], s * (1.35 + 0.12 * (i % 3)), e), t = add(o.p, add(mul(o.n, 1.0), Hd.v(-0.1, s * 0.25, -1.15)), 1.0); tuft(r, add(o.p, o.n, -0.35), t, 0.62, o.n, wt, wd); }
      for (let i = 0; i < 12; i++) { const el = -0.25 + (i % 6) * 0.24, o = onHead(Hd, HEAD, s * (1.62 + (i > 5 ? 0.45 : 0)), el); tuft(r, add(o.p, o.n, -0.3), add(add(o.p, o.n, 0.75), Hd.u, -1.2), 0.62, o.n, wt, wd); } }
  }
  if (full && !(knight && a('helmetSlide') < 0.2 && a('form') > 0.5 && false)) for (const [f, s, l, k] of [[0.8, -0.8, 2.6, -0.5], [0.4, 0.3, 3.3, 0.15], [0.9, 1.1, 2.3, 0.6], [-1.2, -0.2, 2.6, -0.1]]) if (!knight) tuft(r, Hd.p(f, s, HEAD[2] - 0.35), Hd.p(f + 1.1, s + k * 2.4, HEAD[2] + l), 0.75, Hd.f, honey > 0.3 ? M.honey : wt, honey > 0.3 ? M.honey : wd, 0.4);
  // морда: две подушечки, нос, челюсть
  const mz = onHead(Hd, HEAD, 0, -0.34), Z = new F3(add(mz.p, mz.n, -1.5), Hd.f, Hd.s, Hd.u), chat = a('chatter'), open = sat(a('mouth') + (a('chew') ? 0.18 + 0.18 * Math.sin(cx.t * TAU * 4) : 0) + chat * (0.16 + 0.16 * Math.sin(cx.t * TAU * 9))), mu: Mat = { T: heat > 0.75 ? T.heat : T.white, fur: 0.5 };
  for (const s of [-1, 1]) r.ell(Z, [0.1, s * 1.5, 0.15], [2.75, 2.55, 2.1], mu); r.ell(Z, [0.1, 0, -1.55 - open * 1.5], [2.2, 2.35 + open * 0.3 + a('wide') * 0.5, 1.35], mu);
  r.ell(Z, [2.55, 0, 1.35], [0.85, 1.55, 0.92], M.nose); r.ell(Z, [2.75, 0, 0.75], [0.6, 0.75, 0.7], M.nose); j.nose = Z.p(3.4, 0, 1.25); j.mouth = Z.p(2.7, 0, -0.9);
  if (open > 0.06) { const O = Z.at(1.95, 0, -0.85 - open * 0.55); r.ell(O, [0, 0, 0], [1.0, 1.35 + open * 1.0 + a('wide') * 0.9, 0.42 + open * 1.45], M.mouth); r.ell(O, [0.35, 0, -0.3 - open * 0.72], [0.85, 0.95 + open * 0.6, 0.3 + open * 0.55], M.tongue);
    if (a('teeth') > 0.3 || chat > 0.3 || open > 0.45) for (const s of [-1, 1]) r.ell(O, [0.78, s * 0.42, 0.32 + open * 0.85], [0.36, 0.38, 0.46], M.tooth); if (chat > 0.3) for (const s of [-1, 1]) r.ell(O, [0.78, s * 0.42, -0.35 - open * 0.8], [0.36, 0.38, 0.42], M.tooth);
    if (a('tongueOut') > 0.1) { const t = a('tongueOut'); curve(r, [O.p(0.6, 0.5, -0.4), O.p(1.5, 0.9, -0.9), O.p(1.7, 1.1, -1.6 - t * 1.7)], 0.66, 0.8, M.tongue); } }
  else { const sml = a('smile') + 0.6, wv = a('wavy'), pt = (u: number): V3 => Z.p(2.92 - Math.abs(u) * 1.25 - u * u * 0.6, u * 3.7, -0.75 + sml * (u * u * 2.8 - 0.15) + wv * 0.32 * Math.sin(u * 22 + cx.t * 30)); curve(r, Array.from({ length: 11 }, (_, i) => pt(i / 10 - 0.5)), 0.23, 0.23, INKM); r.cap(Z.p(3.05, 0, 0.35), Z.p(2.95, 0, -0.8), 0.2, 0.2, INKM); }
  // уши
  const under = knight ? step(-1.2, -0.2, a('helmetSlide')) : 0; for (const s of [-1, 1]) { r.tag = 'ухо'; const E = Hd.at(-1.2 - under * 0.4, s * (6.0 + under * 2.6), 6.3 - under * (1.6 + Math.max(0, a('helmetSlide')) * 3.8)).roll(s * (0.35 + a('earFlap') * 0.5 + under * 1.35)).pitch(-a('earBack') * 0.6); r.ell(E, [0, s * 0.8, 1.7], [1.5, 3.0, 2.9], M.black); r.ell(E, [0.95, s * 0.75, 1.5], [0.75, 1.95, 1.85], { T: P('#2c1a4a #5a3a78 #9a649c #dca0b4'), fur: 0.5 });
    if (full) { for (let i = 0; i < 9; i++) { const g = -0.3 + i * 0.43, n = norm(E.v(-0.15, Math.cos(g), Math.sin(g))); tuft(r, add(E.p(0, s * 0.8, 1.7), n, 2.4), add(E.p(-0.2, s * 0.8, 1.7), add(n, E.u, 0.25), 3.7), 0.6, E.f, M.blackT, M.blackD); } for (const k of [-0.6, 0.1, 0.8]) tuft(r, E.p(1.35, s * 0.6 + k, -0.2), E.p(1.75, s * 0.7 + k * 1.3, 2.0), 0.4, E.f, M.whiteT, M.whiteD); } }
  // глаза и брови
  r.tag = 'голова'; for (const s of [-1, 1]) {
    const o = onHead(Hd, HEAD, s * (AZ - 0.05), EL + 0.09), E = frame(add(o.p, o.n, -0.45), o.n, Hd.u), blind = knight && a('helmetSlide') > 0.6, er = blind ? new Rig() : r; if (blind) er.dry = true; j[s < 0 ? 'eyeL' : 'eyeR'] = eye(er, E, 1.72, 2.12, { lx: a('lookX'), ly: a('lookY'), lid: Math.max(a('lid'), a('blink')), squint: a('squint'), pop: a('pop'), dizzy: a('dizzy'), spin: cx.spin * s, lidM: M.lid, iris: M.iris });
    const up = a('browUp') * 0.16, an = a('browIn'), sd = a('browSad'), bp = (az: number, el: number): V3 => { const q = onHead(Hd, HEAD, s * az, el); return add(q.p, q.n, 0.12); }, B = [bp(0.17, 0.52 + up - an * 0.12 + sd * 0.12), bp(0.36, 0.63 + up + sd * 0.03), bp(0.56, 0.56 + up + an * 0.08 - sd * 0.12)]; if (full && !blind) { r.cap(B[0], B[1], 0.5, 0.58, M.sleek); r.cap(B[1], B[2], 0.58, 0.26, M.sleek); }
  }
  if (a('ladleHat') > 0.5) { r.tag = 'половник'; const L = Hd.at(-0.4, 0.6, HEAD[2] - 0.8).roll(0.3); r.ell(L, [0, 0, 0], [4.2, 4.2, 2.8], M.steel, (q) => q[2] < -0.1); hoopZ(r, L, 4.15, -0.25, 0.3); r.cap(L.p(0, 3.8, 0.2), L.p(-1.2, 11, 3.4), 0.55, 0.45, M.steel); r.ball(L.p(-1.3, 11.4, 3.6), 0.75, M.steel); }
  if (a('bump') > 0.02) { r.tag = 'шишка'; const b = a('bump'); r.ell(Hd, [1.0, 0.8, HEAD[2] - 0.6 + b * 0.9], [2.0 * b, 2.0 * b, 2.2 * b], M.bump); }
  if (a('welt') > 0.05) { r.tag = 'полоса'; const w = a('welt'), Q = [-0.75, -0.4, 0, 0.4, 0.75].map((az) => { const q = onHead(Hd, HEAD, az, -0.08); return add(q.p, q.n, az === 0 ? 1.2 : 0.2); }); curve(r, Q, 0.95 * w, 0.95 * w, M.welt); }
  if (a('panFace') > 0.05) { const k = a('panFace'); r.tag = 'полоса'; if (full) { for (let i = 0; i < 40; i++) { const g = (i / 40) * TAU; if (Math.abs(g - Math.PI * 1.5) < 0.2) continue; const g2 = g + TAU / 40, q = (v: number): V3 => Hd.p(4.6 - 1.4 * Math.abs(Math.cos(v)), Math.cos(v) * 6.6, Math.sin(v) * 6 - 0.6); r.cap(q(g), q(g2), 0.5 * k, 0.5 * k, M.welt); } } r.cap(Hd.p(3.0, 0, -6.2), Hd.p(3.4, 0, -6.2 - 5 * k), 1.5 * k, 1.25 * k, { T: T.white, fur: 0.5 }); for (const s of [-1, 1]) r.cap(Hd.p(4.2, s * 1.05, -6.4), Hd.p(4.4, s * 0.95, -6.2 - 5 * k), 0.36 * k, 0.34 * k, M.welt); }
  if (knight) helmet(r, Hd, A, j);
}
const hoopZ = (r: Rig, F: F3, R: number, z: number, w: number, m: Mat = M.steel, ky = 1): void => { if (r.dry || r.thin) return; for (let i = 0; i < 26; i++) { const q = (k: number): V3 => F.p(Math.cos((k / 26) * TAU) * R, Math.sin((k / 26) * TAU) * R * ky, z); r.cap(q(i), q(i + 1), w, w, m); } };
/** Кастрюля-шлем: обод с клёпками, две ручки, половник вместо плюмажа, дуршлаг-забрало. */
function helmet(r: Rig, Hd: F3, A: JointPose, j: Pts): void {
  const a = (k: string) => A[k] ?? 0, sl = a('helmetSlide'), H = Hd.at(-0.4, 0, 6.6 - sl * 4.2).pitch(a('helmetTip')), deep = Math.max(0, 2.3 + sl * 4.2 - 3.6), wd = Math.min(1, sl), X = 8.1 + 0.4 * wd, ky = (9.7 + 0.5 * wd) / X, h = 4.2 + deep; r.tag = 'шлем'; j.helmet = H.p(0, 0, h);
  const pot: Mat = { T: T.iron, spec: true, alt: (q) => (q[1] > 6 && q[1] < 8.2 && q[0] > 1.2 && q[0] < 4 ? T.steel : null) };
  if (r.dry || r.thin) r.ell(H, [0, 0, 0], [X, X * ky, h], M.iron); else { lathe(r, H, [[-0.5, X], [0.2, X * 1.0], [h * 0.55, X * 0.985], [h * 0.85, X * 0.93], [h * 0.98, X * 0.78], [h, X * 0.3]], pot, { n: 30, m: 12, kx: ky, cap1: true, two: M.dark }); hoopZ(r, H, X + 0.12, -0.4, 0.62, M.steel, ky); hoopZ(r, H, X * 0.99, h * 0.5, 0.2, M.dark, ky);
    for (let i = 0; i < 14; i++) { const g = (i / 14) * TAU + 0.1; r.ball(H.p(Math.cos(g) * X * 1.02, Math.sin(g) * X * ky * 1.02, 0.95), 0.34, M.brass); } }
  for (const s of [-1, 1]) curve(r, [H.p(-1.5, s * X * ky, 1.9), H.p(-1.3, s * (X * ky + 1.7), 2.2), H.p(1.3, s * (X * ky + 1.7), 2.2), H.p(1.5, s * X * ky, 1.9)], 0.5, 0.5, M.wood);
  r.tag = 'плюмаж'; r.ball(H.p(-1.2, 0, h + 0.3), 0.95, M.brass); r.cap(H.p(-1.2, 0, h + 0.2), H.p(-3.6, 0.4, h + 5.8), 0.42, 0.38, M.steel); const L = frame(H.p(-4.4, 0.4, h + 7.0), H.v(1, 0, 0.25), H.v(-0.3, 0, 1)); r.ell(L, [0, 0, 0], [1.9, 1.9, 1.5], M.steel, (q) => q[2] > 0.3);
  const V = a('visor'); if (V > 0.05) { r.tag = 'забрало'; const q = H.at(5.9, 0, -3.0 + (1 - V) * 4.9).pitch(-0.9 * (1 - V)); r.ell(q, [0, 0, 0], [2.9, 7.4, 3.5], { T: T.steel, spec: true, alt: (v) => { const x = v[1] * 6.2, y = v[2] * 3.6, i = Math.floor(y), u = x + (i & 1) * 0.5; return (u - Math.floor(u) - 0.5) ** 2 + (y - i - 0.5) ** 2 < 0.075 ? [T.iron[0], T.iron[0], T.iron[1], T.iron[1], T.iron[2]] : null; } }, (v) => v[0] < 0.05); for (const s of [-1, 1]) r.ball(H.p(4.4, s * 7.6, 0.9), 0.75, M.brass); }
}
/** Доспех из кухни: противень на груди, крышка-щит, ложка, полотенце-плащ. */
function armour(r: Rig, R: F3, surf: (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 }, j: Pts, cx: Ctx, A: JointPose, SH: F3 | null, sd: V3 | null): void {
  const a = (k: string) => A[k] ?? 0; if (!r.dry && !r.thin) {
    r.tag = 'панцирь'; const G: V3[][] = []; for (let i = 0; i < 5; i++) G.push(Array.from({ length: 9 }, (_, k) => surf(0.82 - i * 0.075, Math.PI / 2 + (k - 4) * 0.21, 0.55).p)); sheet(r, G, { T: T.steel, spec: true, alt: (q) => (Math.abs(q[0] - Math.round(q[0])) < 0.09 ? T.iron : null) }, M.dark, (i, k) => [i * 0.9 + 0.5, k], -1); const ed = [...G[0], ...G.map((q) => q[8]), ...[...G[4]].reverse(), ...G.map((q) => q[0]).reverse()]; for (let i = 0; i + 1 < ed.length; i++) if (len(sub(ed[i], ed[i + 1])) > 0.01) r.cap(ed[i], ed[i + 1], 0.34, 0.34, M.iron); for (const q of [G[0][0], G[0][8], G[4][0], G[4][8]]) r.ball(q, 0.55, M.brass);
    r.tag = 'плащ'; const f = (0.7 * Math.sin((cx.t * TAU) / 1)) + a('capeFly') * 1.6, C: V3[][] = []; for (let i = 0; i <= 9; i++) { const u = i / 9; C.push(Array.from({ length: 11 }, (_, k) => { const v = (k - 5) / 5, w = 5.4 + u * 3.6, fold = Math.sin(k * 1.55 + u * 1.4 + cx.t * TAU * 0.5) * (0.25 + u * 0.75); return R.p(-5.3 - 4.2 * Math.sin(Math.min(1, u * 1.5) * 1.5) * (1 - v * v * 0.55) - u * u * f * 1.6 + fold * 0.6 + v * v * 1.4, v * w, 6.6 - u * 14.2 + Math.max(0, u * u * f * 0.9) - (k % 2) * 0.12 * u); })); }
    // подол ложится на пол, а не уходит в него
    for (const q of C) for (const p of q) if (p[2] < 0.5) { p[2] = 0.5; } sheet(r, C, TOWEL, TOWEL2, (i, k) => [i * 1.7, k * 1.5], 1); for (let k = 0; k < 10; k++) r.cap(C[9][k], C[9][k + 1], 0.24, 0.24, { T: T.cream }); r.tag = 'застёжка'; for (const s of [-1, 1]) curve(r, [C[0][s < 0 ? 0 : 10], R.p(0.4, s * 5.0, 6.7), R.p(3.6, s * 2.6, 5.9), R.p(4.7, 0, 5.2)], 0.42, 0.42, { T: T.towel }); r.ball(R.p(5.0, 0, 5.1), 0.85, BUTTON); void tone; }
  if (SH) { r.tag = 'щит'; j.shield = SH.p(1.2, 0, 0); if (r.dry || r.thin) r.ell(SH, [0, 0, 0], [0.7, 4.9, 4.9], M.iron); else { const Q = new F3(SH.o, SH.s, SH.u, SH.f), m: Mat = { T: T.red, spec: true, alt: (q) => (q[0] < 0.9 ? T.steel : q[0] > 2.6 && q[0] < 3.1 ? T.cream : null) }; lathe(r, Q, [[-0.3, 5.2], [0.05, 5.15], [0.5, 4.2], [0.95, 2.6], [1.15, 0.5]], m, { n: 28, m: 12, cap1: true, two: M.dark }); hoop(r, Q.p(0, 0, -0.25), Q.f, Q.s, 5.15, 0.3, () => M.steel, 26); r.cap(SH.p(1.1, 0, 0), SH.p(1.7, 0, 0), 0.55, 0.6, M.wood); r.ell(SH, [2.0, 0, 0], [0.6, 1.0, 1.0], M.wood); r.cap(SH.p(-0.4, 0, -2.4), SH.p(-1.3, 0, -1.6), 0.35, 0.4, M.wood); r.cap(SH.p(-0.4, 0, 2.4), SH.p(-1.3, 0, 1.6), 0.35, 0.4, M.wood); r.cap(SH.p(-1.3, 0, -1.6), SH.p(-1.3, 0, 1.6), 0.42, 0.42, M.wood); } } else j.shield = j.handL;
  const o = j.handR, tip = add(o, sd ?? R.u, 10.5); if (sd) { r.tag = 'ложка'; spoonAt(r, add(o, sd, -2.6), sd, R.f); } j.spoonTip = add(tip, sd ?? R.u, 2.4);
}
/** Деревянная ложка: от нижнего конца вдоль оси. */
export function spoonAt(r: Rig, b: V3, d: V3, f: V3): void { r.cap(b, add(b, d, 7), 0.62, 0.5, M.wood); r.cap(add(b, d, 7), add(b, d, 13.2), 0.5, 0.56, M.wood); r.ball(b, 0.72, M.wood); r.cap(add(b, d, 0.9), add(b, d, 1.3), 0.76, 0.76, M.red); const S = frame(add(b, d, 15.4), d, f); r.ell(S, [0, 0, 0], [2.6, 1.95, 0.95], M.wood); r.ell(S, [0.1, 0, 0.42], [1.95, 1.4, 0.68], { T: [T.wood[0], T.wood[1], T.wood[1], T.wood[2], T.wood[3]] }); }
