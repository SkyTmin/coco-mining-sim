// Комната: горчичные обои, распахнутое окно в снежную саванну, кресло, столик с лампой и последним печеньем.
import { H, project, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { bone, hide, hoop, sheet } from '../engine/body';
import { add, bay, box, curve, EYE, F3, fbm, frame, hash, lathe, mix, norm, nz, onHead, P, pick, S, sat, smoothLine, step, TAU, type Mat, type RGB, type Spot, type V3 } from './kit';
import { BASE, scaleBall } from './pangolin';
import type { Still } from './show';
import { INK, M, T } from './skin';
export const ROUND = 4, WALL = -29, WIN = { x: 33.5, w: 13.4, z0: 23, z1: 47 };
const PAPER = P('#5c2c50 #944440 #cc7430 #eca038 #fcc454 #ffe490'), WAIN = P('#0c2840 #10404c #187060 #34986c #7cc88c'), FLOOR = P('#200c3c #381450 #5c2058 #883858 #b85c54 #e0905c'), RUG = P('#083040 #0c4c58 #14746c #38a488 #98dcb0'), ROSE = P('#5c0c48 #981c54 #d83c60 #ff7878 #ffc0a0');
const NIGHT = P('#1c1458 #281c78 #38309c #5050c0 #7c78dc #b0a4f0'), SNOW = P('#3c3498 #5c58c0 #8c90e4 #c0ccfc #f0f8ff');
/** Окно: прямоугольник с полукруглым верхом. >0 внутри. */
const pane = (X: number, Z: number) => { const u = Math.abs(X - WIN.x); return Math.min(WIN.w - u, Z - WIN.z0, Z > WIN.z1 ? WIN.w - Math.hypot(u, Z - WIN.z1) : 99); };
const LAMP: V3 = [9.5, -15, 34]; let lp: V3 | null = null;
const glow = (x: number, y: number) => { if (!lp) { const q = project([LAMP[0] * S, LAMP[1] * S, LAMP[2] * S]); lp = [q[0], q[1], 0]; } return Math.exp(-(((x - lp[0]) / 118) ** 2) - ((y - lp[1]) / 104) ** 2); };
function outside(x: number, y: number): RGB {
  const hz = 166 + 7 * Math.sin(x / 26), m = Math.hypot(x - 383, y - 62); if (m < 13) return m < 11 ? [255, 250, 220] : [255, 226, 170];
  if (y > hz) return pick(SNOW, 1.5 + fbm(x / 20, y / 8) * 2.6 + (y < hz + 2 ? 1.4 : 0), x, y, 0.4);
  // зонтичные акации под снегом
  for (const [ax, ay, k] of [[310, 122, 0.62], [396, 134, 0.6]]) { const u = (x - ax) / (34 * k), v = (y - ay) / (9 * k), e = u * u + v * v + 0.35 * (nz(x / 4, y / 3) - 0.5); if (e < 1 && v < 0.45) return v < -0.25 ? pick(SNOW, 2.6 + nz(x / 5, y / 2) * 2, x, y, 0.4) : NIGHT[0]; if (y > ay && y < hz + 3 && (Math.abs(x - ax - (y - ay) * 0.12) < 1.6 * k || (y < ay + 16 * k && Math.abs(Math.abs(x - ax) - (ay + 17 * k - y) * 0.9) < 1.2 * k))) return NIGHT[0]; }
  return pick(NIGHT, (y / 166) * 4.2 + 2.2 * Math.exp(-m / 40) + fbm(x / 40, y / 12) * 1.1 - 0.3, x, y, 0.5);
}
export function spot(x: number, y: number, r: V3): Spot {
  const tg = r[2] < -1e-4 ? -EYE[2] / r[2] : 1e9, gy = EYE[1] + r[1] * tg, gx = EYE[0] + r[0] * tg, L = glow(x, y);
  if (tg < 1e8 && gy > WALL) { // пол: доски вдоль, круглый ковёр с каймой-ромашкой
    const d = Math.hypot((gx - 1) / 41, (gy - 9) / 27), a = Math.atan2((gy - 9) / 27, (gx - 1) / 41), sc = 1 + 0.022 * Math.cos(a * 34); if (d < sc) { const e = d / sc, ln = nz(gx * 0.9, gy * 0.9) * 0.7, pet = Math.cos(a * 17) * 0.5 + 0.5; let R = RUG, v = 1.5 + ln; if (e > 0.955) { R = PAPER; v = 3.2 + ln; } else if (e > 0.76) { const q = Math.abs(e - 0.855) / 0.085; if (q < pet) { R = ROSE; v = 1.6 + ln + pet; } } else if (e > 0.73) { R = PAPER; v = 2.6 + ln; } else if (Math.abs(e - 0.52) < 0.03 + 0.05 * Math.abs(Math.sin(a * 9))) { R = ROSE; v = 1.4 + ln; } return [tg, pick(R, v + L * 1.1, x, y, 0.5), true]; }
    const i = Math.floor(gx / 7.2 + 40), u = gx / 7.2 + 40 - i, j = Math.floor(gy / 26 + hash(i, 2) * 5), g = nz(gx * 1.3, gy / 7 + i * 9); let v = 1.5 + hash(i, j) * 1.1 + (g > 0.62 ? 0.8 : 0) + L * 2.2 + (d < 1.07 ? -0.8 : 0); if (u < 0.05) v = 0; const cold = Math.exp(-(((gx - 36) / 15) ** 2) - ((gy + 18) / 17) ** 2); return [tg, cold + (bay(x, y) - 0.5) * 0.4 > 0.62 ? pick(NIGHT, 2 + v * 0.6, x, y) : pick(FLOOR, v, x, y, 0.5), true]; }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t; if (pane(X, Z) > 0) return [1200, outside(x, y), false];
  if (Z < 3) return [t, pick(WAIN, Z > 2.5 ? 4 : 1.2 + L * 2 - (Z < 0.5 ? 1 : 0), x, y), true];
  if (Z < 17.5) { const k = Math.floor(X / 8.4 + 30), u = (X / 8.4 + 30 - k - 0.5) * 8.4, v = Z - 9.6, e = Math.max(Math.abs(u) / 3.3, Math.abs(v) / 5.2); let q = 1.5 + L * 2.1 + nz(X, Z / 6 + k) * 0.6; if (Z > 16) q = Z > 17 ? 4 : 2.8; else if (e < 1 && e > 0.86) q += (u + -v * 0.6 > 0 ? -1.2 : 1.4); return [t, pick(WAIN, q, x, y, 0.5), true]; }
  // обои: веера-чешуйки, в каждой завиток
  const w = 7.6, row = Math.floor(Z / 3.8), n = (() => { let best: [number, number, number] = [0, 0, 9]; for (const j of [row, row + 1]) { const ox = (j & 1) * w * 0.5, i = Math.round((X - ox) / w), dx = X - ox - i * w, dy = Z - j * 3.8, d = Math.hypot(dx, dy); if (d < w * 0.56 && dy < 0.6) { best = [dx, dy, d]; break; } } return best; })(), fan = Math.atan2(n[0], -n[1]); let v = 2.05 + L * 2.1 + nz(X / 11, Z / 11) * 0.7 - sat((X - 38) / 14) * 0.5 - sat((-X - 24) / 22) * 0.7;
  if (n[2] > w * 0.5) v += 0.95; else if (n[2] < w * 0.36 && n[2] > w * 0.31) v -= 0.8; else if (n[2] < w * 0.3 && Math.abs(((fan * 5) / Math.PI + 9.5) % 1 - 0.5) < 0.16) v -= 0.75; const pw = pane(X, Z); if (pw > -4) v -= 0.4; return [t, pick(PAPER, v, x, y, 0.45), true];
}
const cookie = (r: Rig, c: V3, k = 1) => { const F = F3.yaw(1.3, c); k *= 1.4; r.ell(F, [0, 0, 0], [2.1 * k, 2.1 * k, 0.65 * k], { T: P('#944420 #d07c38 #f4b868 #ffe0a0'), grain: 0.4 }); for (let i = 0; i < 6; i++) { const a = i * 1.9, q = 0.35 + (i % 3) * 0.42; r.ball(F.p(Math.cos(a) * q * 1.5 * k, Math.sin(a) * q * 1.5 * k, 0.5 * k), 0.36 * k, { T: P('#280c28 #4c1c30 #743030 #a05040') }); } };
export { cookie };
export const PLATE: V3 = [15.6, -9.4, 21.2];
/** Всё, что стоит: кресло, столик, лампа, рама окна, портреты. */
export function props(r: Rig): void {
  const K = BASE, C: Mat = { T: T.chair }, dk: Mat = { T: T.chair, bias: -0.4 }; r.skin = 6000;
  const slab = (Q: [V3, number, number][], fwd: V3, m: Mat = C, e = 3.4) => hide(r, Q.map(([c, w, d], i) => { const p = Q[Math.max(0, i - 1)][0], n = Q[Math.min(Q.length - 1, i + 1)][0], u = norm([n[0] - p[0], n[1] - p[1], n[2] - p[2]]), s = norm([u[1] * fwd[2] - u[2] * fwd[1], u[2] * fwd[0] - u[0] * fwd[2], u[0] * fwd[1] - u[1] * fwd[0]]), f: V3 = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]]; return { c, s, f, w, a: d, b: d, e }; }), { n: 28, m: 22, cap0: true, cap1: true, mat: m });
  // спинка с ушами, сиденье, подлокотники-валики, юбка
  slab([[K.p(-9.5, 0, -6), 12, 3.2], [K.p(-10, 0, 6), 12.4, 3.6], [K.p(-11, 0, 18), 13, 3.8], [K.p(-12, 0, 27), 11.4, 3.6], [K.p(-12.6, 0, 32), 6, 2.4]], K.f); for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - (i & 1); j++) { const s = (j - (3 - (i & 1)) / 2) * 6.2, u = 11 + i * 5; r.ball(K.p(-6.7 - (u - 6) * 0.075, s, u), 0.7, M.gold); }
  slab([[K.p(-6, 0, -3.4), 10.4, 3.5], [K.p(4, 0, -3.2), 10.4, 3.7], [K.p(10.6, 0, -3.4), 9.6, 3.0]], K.u); slab([[K.p(-6, 0, -9.4), 10.6, 3], [K.p(9.2, 0, -9.4), 10.6, 3]], K.u, dk);
  for (const s of [-1, 1]) { slab([[K.p(-8, s * 11.6, -3), 2.6, 8.4], [K.p(8.4, s * 11.8, -3.4), 2.6, 7.8]], K.u, C, 4); hide(r, bone([K.p(-9, s * 11.6, 5.2), K.p(0, s * 12, 5.4), K.p(9.4, s * 12.2, 4.8)], [[3.4, 3, 3], [3.5, 3, 3], [3.4, 3, 3]], K.u), { n: 20, m: 12, cap1: true, mat: C }); const q = K.p(9.7, s * 12.2, 4.8), F = frame(q, K.f, K.u); hoop(r, q, F.s, F.u, 2.5, 0.32, () => M.gold, 14); r.ell(F, [0.1, 0, 0], [0.6, 0.9, 0.9], M.gold); for (let i = 0; i < 9; i++) { const a = K.p(9.9, s * 11.8 + (i - 4) * 0.58, -4 - 0 * i); void a; }
    r.cap(K.p(8.6, s * 11, -11.6), K.p(9.4, s * 11.4, -14.8), 1.4, 0.8, M.wood); hide(r, bone([K.p(-11, s * 10.6, 13), K.p(-7.6, s * 12.8, 18), K.p(-8.6, s * 12.6, 25), K.p(-12, s * 10, 29)], [[1.6, 2, 2], [2.2, 3.4, 2.6], [2, 3, 2.4], [1.4, 1.6, 1.6]], K.f), { n: 16, m: 14, cap0: true, cap1: true, mat: C }); }
  for (let i = 0; i < 27; i++) { const s = (i / 26 - 0.5) * 20.4; r.cap(K.p(12.4, s, -7.4), K.p(12.7, s, -10.6), 0.42, 0.52, { T: T.gold }); } curve(r, Array.from({ length: 13 }, (_, i) => K.p(12.4, (i / 12 - 0.5) * 21, -7.2)), 0.55, 0.55, M.gold);
  // салфетка на спинке
  { const G: V3[][] = Array.from({ length: 6 }, (_, i) => Array.from({ length: 13 }, (_, j) => { const s = (j / 12 - 0.5) * 12.6, u = 32.2 - i * 2.1 + (i === 5 ? -0.9 * Math.abs(Math.sin((j / 12) * Math.PI * 4)) : 0) - 0.03 * s * s; return K.p(-9.9 + i * 0.32 - (i === 0 ? 1.4 : 0), s, u); })); sheet(r, G, { T: T.lace, alt: (q) => (q[0] > 1 && Math.hypot((q[1] % 2) - 1, (q[0] % 2) - 1) < 0.5 ? T.chair : null) }, { T: T.lace }, (i, j) => [i, j], -1); }
  // столик на одной ноге, лампа с чешуйчатым абажуром, тарелка
  const TF = F3.yaw(0, [11.5, -13, 0]); lathe(r, TF, [[0, 5.6], [0.8, 5], [1.6, 1.8], [6, 1.1], [10, 1.9], [13, 1.1], [18, 1.5], [19, 3]], M.wood, { n: 18, cap0: true }); lathe(r, TF, [[18.8, 9.4], [19.6, 10], [20.3, 9.6]], M.wood, { n: 32, cap0: true, cap1: true });
  { const G: V3[][] = [0, 1, 2, 3].map((i) => Array.from({ length: 41 }, (_, j) => { const a = (j / 40) * TAU, q = i === 0 ? 6 : 10.1 + i * 0.12; return TF.p(Math.cos(a) * q, Math.sin(a) * q, (i === 0 ? 20.7 : 20.7 - (i - 1) * 1.6) - (i === 3 ? 0.9 * Math.abs(Math.cos(a * 9)) : 0)); })); sheet(r, G, { T: T.lace, alt: (q) => (q[0] > 1.3 && Math.hypot((q[1] % 2) - 1, q[0] - 2.1) < 0.42 ? T.slip : null) }, { T: T.lace }, (i, j) => [i, j], -1); }
  const LF = F3.yaw(0, [LAMP[0] - 1.5, LAMP[1] + 0.5, 20.5]); lathe(r, LF, [[0, 3], [0.8, 3.2], [1.4, 1.4], [3.6, 2.4], [5.6, 1.6], [6.6, 0.7], [9.5, 0.6]], M.gold, { n: 18, cap0: true }); const sh = lathe(r, LF, [[8.2, 7.6], [10.5, 7.0], [14, 4.8], [16.6, 2.2]], { T: T.shade, glow: 0.35, alt: (q) => (Math.abs(q[1] % 2.6) < 0.22 ? T.gold : null) }, { n: 24, cap1: true }); void sh; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, p = LF.p(Math.cos(a) * 7.5, Math.sin(a) * 7.5, 8.2); r.cap(p, add(p, [0, 0, -1.5]), 0.3, 0.42, { T: T.yel }); } r.ball(LF.p(0, 0, 17.2), 0.9, M.gold);
  lathe(r, F3.yaw(0, [PLATE[0], PLATE[1], 20.4]), [[0, 1.6], [0.3, 2.4], [0.9, 3.5]], { T: T.por }, { n: 22, cap0: true });
  // рама окна: резной наличник, раскрытые ставни, снег на подоконнике
  const y = WALL + 0.4, arc: V3[] = [[WIN.x - WIN.w - 1, y, WIN.z0 - 1], [WIN.x - WIN.w - 1, y, (WIN.z0 + WIN.z1) / 2], ...Array.from({ length: 15 }, (_, i): V3 => { const a = Math.PI - (i / 14) * Math.PI; return [WIN.x + Math.cos(a) * (WIN.w + 1), y, WIN.z1 + Math.sin(a) * (WIN.w + 1)]; }), [WIN.x + WIN.w + 1, y, (WIN.z0 + WIN.z1) / 2], [WIN.x + WIN.w + 1, y, WIN.z0 - 1]]; curve(r, arc, 1.5, 1.5, M.wood); curve(r, arc.map((p) => add(p, [0, 1.2, 0])), 0.45, 0.45, M.gold);
  slab([[[WIN.x - 17.4, WALL + 1.6, WIN.z0 - 0.6], 3.4, 0.9], [[WIN.x + 17.4, WALL + 1.6, WIN.z0 - 0.6], 3.4, 0.9]], [0, 0, 1], M.wood, 4); for (let i = 0; i < 13; i++) { const u = i / 12, X = WIN.x - 12 + u * 24; if (Math.abs(X - 33.6) < 4) continue; r.ell(F3.yaw(0, [X, WALL + 0.6 + hash(i, 4), WIN.z0 + 0.5]), [0, 0, 0], [1.9 + hash(i, 1), 1.7, 0.9 + hash(i, 2) * 0.9], { T: T.snow, soft: true }); }
  // створка, распахнутая внутрь: переплёт, стекло с инеем
  { const hx = WIN.x - WIN.w - 0.4, F = new F3([hx, WALL + 1.2, WIN.z0 + 1], [0, 0, 1], norm([-0.62, 0.78, 0]), norm([0.78, 0.62, 0])); const q = (s: number, u: number) => F.p(u, s, 0), Wd = 10.6, top = 25; for (const [a, b] of [[[0, 0], [0, top]], [[Wd, 0], [Wd, top - 5]], [[0, 0], [Wd, 0]], [[0, top], [Wd, top - 5]], [[0, 11.5], [Wd, 11.5]], [[Wd / 2, 0], [Wd / 2, top - 2]]] as [number[], number[]][]) r.cap(q(a[0], a[1]), q(b[0], b[1]), 0.75, 0.75, M.wood); }
  // семейные портреты: вся родня свернулась от вспышки
  for (const [px, pz, k, h] of [[-39.5, 47, 1.05, 0], [-24.5, 53.5, 0.9, 1], [-42, 30.5, 0.72, 2], [2.5, 51, 0.82, 3]] as const) { const F = frame([px, WALL + 0.9, pz], [0, 1, 0], [0, 0, 1]), Q = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return F.p(0, Math.cos(a) * 6 * k, Math.sin(a) * 7.4 * k); }); r.poly(Q.slice(0, 24).map((p) => add(p, [0, -0.5, 0])), { T: [T.lace[0], T.lace[1], T.lace[1], T.lace[2]] }, 0); curve(r, Q, 1.0 * k, 1.0 * k, M.gold); scaleBall(r, F.p(0.3, 0, -1.6 * k), [4 * k, 1.2, 4 * k], { ...M.sc }, h); const c = F.p(1.4, 0, 2.4 * k);
    if (h === 0) { r.ell(F, [1.6, 0, 2.7 * k], [0.7, 3.4 * k, 0.55 * k], M.ink); r.ell(F, [1.6, 0, 4 * k], [0.9, 2 * k, 1.7 * k], M.ink); r.ell(F, [1.9, 0, 3.4 * k], [0.8, 2.1 * k, 0.4 * k], { T: T.slip }); } if (h === 1) { for (const s of [-1, 1]) r.ell(F, [1.6, s * 1.5 * k, 2.9 * k], [0.7, 1.5 * k, 1 * k], { T: T.slip }); r.ball(F.p(1.9, 0, 2.9 * k), 0.7 * k, { T: T.yel }); } if (h === 2) { hoop(r, F.p(1.7, 0, -1.4 * k), F.s, F.u, 1.7 * k, 0.32, () => M.gold, 12); } if (h === 3) { for (const s of [-1, 1]) curve(r, smoothLine([F.p(1.7, s * 0.2, -2.6 * k), F.p(1.9, s * 1.8 * k, -3.2 * k), F.p(1.7, s * 3.2 * k, -2.0 * k)], 5), 0.6 * k, 0.15, M.ink); } void c; }
  void add; void onHead; void INK; void mix; void step; void box; void cookie;
}
let air: { i: number }[] | null = null, open: Uint8Array;
/** За окном по кругу идёт снег, маятник ходит, лампа чуть дышит. */
export function live(px: Px, t: number, st: Still): void {
  if (!air) { air = []; open = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (!st.set[i] && st.z[i] > 2000) open[i] = 1; }
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), put = (x: number, y: number, c: RGB) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && open[y * W + x]) d[y * W + x] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
  const x0 = 284, ww = W - x0; for (let i = 0; i < 90; i++) { const k = hash(i, 3), y = ((hash(i, 2) + t / ROUND) % 1) * 196, x = x0 + ((hash(i, 1) + (t / ROUND) * 1) % 1) * ww + 4 * Math.sin((t / 2) * Math.PI + i), c: RGB = k > 0.5 ? [255, 255, 255] : [196, 196, 252]; put(x, y, c); if (k > 0.45) { put(x + 1, y, c); put(x, y + 1, c); put(x + 1, y + 1, c); } if (k > 0.85) { put(x - 1, y, c); put(x + 2, y + 1, c); put(x, y - 1, c); put(x + 1, y + 2, c); } }
}
