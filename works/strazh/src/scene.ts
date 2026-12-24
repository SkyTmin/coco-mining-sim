// Лес в духе Билибина: закатное небо полосами, синие ели узором, толстые стволы в завитках коры, поляна в травах.
import { H, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { add, curve, EYE, F3, hash, hide2, nz, pick, sat, smoothLine, TAU, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { hue, mixRGB, WHITE, type Family } from '../engine/palette';
import { INK, M, T } from './skin';
import { leaf } from './warden';
export const ROUND = 4, WALL = -78, STUMP: V3 = [44, -20, 0];
const q6 = (...a: [Family, number][]): RGB[] => a.map(([f, k]) => hue(f, k)), SKY = [...q6(['золото', 5], ['трава', 5], ['бирюза', 5]), mixRGB(hue('бирюза', 5), hue('бирюза', 4), 0.5), hue('бирюза', 4), mixRGB(hue('бирюза', 4), hue('бирюза', 3), 0.5)], FAR = [hue('бирюза', 3), hue('бирюза', 2)], MID = [hue('бирюза', 2), hue('бирюза', 1)], SPR = [hue('изумруд', 1), hue('изумруд', 0)], TR = q6(['бирюза', 0], ['изумруд', 0], ['изумруд', 1], ['изумруд', 2]), BIR = [hue('бирюза', 4), hue('бирюза', 5), WHITE], GR = q6(['изумруд', 1], ['изумруд', 2], ['изумруд', 3], ['трава', 3]), PATH = q6(['кость', 3], ['кость', 4], ['кость', 5]);
/** Ель: сколько до края лап (больше 0 — внутри). */
const spruce = (X: number, Z: number, cx: number, z0: number, h: number, w: number): number => { const v = (Z - z0) / h; if (v < 0 || v > 1) return -9; const k = 6, u = (v * k) % 1, wd = w * (1 - v * 0.92) * (1.0 - u * 0.55); return wd - Math.abs(X - cx) + Math.sin(X * 2.4) * 0.25; };
const TRUNKS: [number, number, number, number][] = [[-52, 7.5, 0, 0.05], [-27, 4.6, 1, -0.04], [50, 8, 0, -0.06], [27, 3.6, 1, 0.05], [-70, 6, 0, 0.02], [71, 5, 1, 0]];
export function spot(x: number, y: number, r: V3): Spot {
  if (r[2] < 0) { const t = -EYE[2] / r[2], p: V3 = [EYE[0] + r[0] * t, EYE[1] + r[1] * t, 0]; if (p[1] > WALL) {
    // поляна: тропа петлёй, вокруг ступени зелени, по краю тёмный контур
    const q = Math.hypot(p[0] / 47, (p[1] + 14) / 30) + (nz(p[0] / 9, p[1] / 7) - 0.5) * 0.26; if (q < 0.97) { const n = nz(p[0] / 8 + 5, p[1] / 3.6); return [t, n > 0.74 ? PATH[2] : n < 0.24 ? PATH[0] : PATH[1], true]; } if (q < 1.0) return [t, GR[1], true]; if (q < 1.1) return [t, GR[3], true];
    const c = Math.floor(p[0] / 5.2), d = Math.floor(p[1] / 4.2), h = hash(c, d), u = p[0] / 5.2 - c - 0.5, v = p[1] / 4.2 - d - 0.5; if (h > 0.55) { const a = Math.hypot(u, v * 1.1), f = Math.atan2(v, u); if (h > 0.9 && a < 0.12) return [t, T.pol[2], true]; if (h > 0.9 && a < 0.2 + 0.09 * Math.cos(f * 5)) return [t, WHITE, true]; if (h <= 0.9 && a < 0.42 && a > 0.05 && Math.abs(Math.sin(f * 2.5 + h * 9)) < 0.2 && v < 0.15) return [t, GR[3], true]; }
    return [t, pick(GR, 1.15 + (nz(p[0] / 13, p[1] / 9) - 0.5) * 2.2 + (q > 1.9 ? -0.6 : 0), x, y, 0.25), true]; } }
  const t = (WALL - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t;
  // кусты у подножия
  { const b = 7 + 3.4 * Math.abs(Math.sin(X * 0.21 + 1)) + 2.2 * Math.abs(Math.sin(X * 0.47)); if (Z < b) return [t, Z > b - 0.9 ? INK : Math.hypot((((X + Z * 0.7) / 3.2) % 1 + 1) % 1 - 0.5, (((Z - X * 0.2) / 2.6) % 1 + 1) % 1 - 0.5) < 0.3 ? GR[1] : GR[0], false]; }
  for (const [cx, w, k, tilt] of TRUNKS) { const c = cx + tilt * Z + 1.2 * Math.sin(Z * 0.07 + cx), wd = w * (1 + 0.9 * Math.exp(-Z / 9)), u = (X - c) / wd; if (Math.abs(u) > 1) continue; if (Math.abs(u) > 1 - 0.75 / wd) return [t, INK, false];
    if (k) { const b = nz(cx + Math.floor(Z / 2.6), 4) , e = ((Z / 2.6) % 1 + 1) % 1; if (b > 0.52 && e < 0.45 && Math.sin(u * 3 + b * 20) > 0.1) return [t, INK, false]; return [t, u > 0.45 ? BIR[0] : u > -0.35 ? BIR[1] : BIR[2], false]; }
    const s = u * 3.4 + (nz(X * 0.12 + cx, Z * 0.09) - 0.5) * 2.4, f = s - Math.floor(s), eye = Math.hypot((X - c) * 0.9, (Z - 38 - (cx % 9)) * 0.7); if (eye < 5.4) return [t, Math.floor(eye * 1.15) & 1 ? TR[0] : TR[2], false]; if (f < 0.2) return [t, TR[0], false]; const o = nz(X * 0.5 + 30, Z * 0.28); if (o > 0.76) return [t, hue('изумруд', 2), false]; return [t, TR[u < -0.4 ? 3 : u < 0.3 ? 2 : 1], false]; }
  for (const [Q, st, z0, h, w, o] of [[SPR, 17, 0, 52, 9.5, 4], [MID, 13, 6, 58, 7.5, 9], [FAR, 10, 12, 62, 5.4, 2]] as [RGB[], number, number, number, number, number][]) { let d = -9; const n = Math.floor((X + o) / st); for (let i = n - 1; i <= n + 1; i++) d = Math.max(d, spruce(X, Z, (i + 0.5) * st - o + (hash(i, st) - 0.5) * 5, z0 - 5, h * (0.72 + 0.42 * hash(i, o)), w)); if (d > 0) return [t, d < 0.55 ? Q[1] : Q[0], false]; }
  { const sx = X + 3, sz = Z - 56, d = Math.hypot(sx, sz); if (d < 13) return [t, d > 12 ? hue('золото', 4) : WHITE, false]; if (d < 14.6) return [t, hue('золото', 5), false]; }
  const wv = Z + 2.2 * Math.sin(X * 0.09) + 1.2 * Math.sin(X * 0.21 + 2), b = (wv - 26) / 10.5, i = Math.floor(b), f = b - i; return [t, f > 0.9 && i >= 0 && i < 5 ? WHITE : SKY[Math.max(0, Math.min(5, i))], false];
}
/** По кругу: золотая пыльца плывёт над поляной. */
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), c = 0xffcef0f7; for (let i = 0; i < 26; i++) { const a = (t / ROUND) * TAU + i * 2.4, x = Math.round(hash(i, 1) * W + Math.sin(a) * 9), y = Math.round(70 + hash(i, 2) * 250 + Math.cos(a) * 6); if (Math.sin(a * 1 + i) < -0.35) continue; for (const [u, v] of i % 3 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, -1]]) { const X = x + u, Y = y + v; if (X < 0 || X >= W || Y < 0 || Y >= H || st.set[Y * W + X]) continue; d[Y * W + X] = c; } } }
/** Мухомор. */
export function shroom(r: Rig, F: F3, k: number): void { const p = (z: number): V3 => F.p(0, 0, z * k); r.cap(p(0), p(5), 1.5 * k, 1.05 * k, M.stem); r.ell(F, [0, 0, 5.2 * k], [4.2 * k, 4.2 * k, 3.4 * k], M.red, (q) => q[2] < -0.05); r.ell(F, [0, 0, 5 * k], [4.1 * k, 4.1 * k, 0.5 * k], M.stem); for (const [a, e] of [[0.3, 0.5], [1.5, 0.35], [2.7, 0.6], [0.9, 1.05], [2.1, 1.1], [4, 0.4], [5.2, 0.6]]) { const d = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; r.ball(F.p(d[0] * 4.1 * k, d[1] * 4.1 * k, 5.2 * k + d[2] * 3.3 * k), 0.75 * k, M.stem); } }
/** Пень с корнями, мухоморы, папоротники и трава по краям. */
export const props = (r: Rig): void => {
  r.skin = 6000; r.tag = 'пень'; const C = new F3(STUMP, [0, 1, 0], [1, 0, 0], [0, 0, 1]); hide2(r, C, [[0, 9.5], [2, 8.2], [6, 7.4], [12, 7.2], [13, 6.9]], M.stump, 30); r.ell(C, [0, 0, 13], [6.9, 6.9, 0.6], M.stcut); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); curve(r, smoothLine([C.p(c * 6.5, s * 6.5, 4), C.p(c * 10, s * 10, 1.6), C.p(c * 14, s * 14 + 1, 0.3)], 6), 2.4, 0.7, M.stump); } leaf(r, C.at(5, 4, 12).turn(0.5), 6, 2.2, 0.5, M.leaf2);
  const up = (x: number, y: number, a = 0): F3 => F3.yaw(a, [x, y, 0]); r.tag = 'гриб'; shroom(r, up(-41, 6).roll(-0.08), 1.25); shroom(r, up(-35.5, 11).roll(0.12), 0.8); shroom(r, up(-46, 13), 0.65); shroom(r, up(37, -33).roll(0.1), 0.9); shroom(r, up(-34, -52), 0.9);
  r.tag = 'трава'; for (const [x, y, k] of [[-47, -6, 1.2], [46, 12, 1.3], [40, 19, 0.9], [-39, 22, 1], [-55, -40, 1.4], [20, -58, 1.1], [-12, -60, 1.0], [55, -45, 1.3], [-50, 24, 1.2], [52, 24, 1.1]]) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + x, l = (5 + hash(i, x) * 5) * k, o: V3 = [x, y, 0], c = Math.cos(a), s = Math.sin(a); r.poly([add(o, [-0.8 * k, 0, 0]), add(o, [0.8 * k, 0.2, 0]), add(o, [c * l * 0.3 + 0.5 * k, s * l * 0.3, l * 0.65]), add(o, [c * l * 0.62, s * l * 0.5, l])], i & 1 ? M.vine : M.fern); }
  for (const [x, y, k, a0] of [[-52, 4, 1.5, 0.5], [54, 2, 1.5, 2.2], [47, 25, 1.1, 2.3], [-45, 27, 1.1, 0.8]]) for (let j = 0; j < 5; j++) { const a = a0 + (j - 2) * 0.5, c = Math.cos(a), s = Math.sin(a), Q = smoothLine([[x, y, 0], [x + c * 4 * k, y + s * 3 * k, 8 * k], [x + c * 11 * k, y + s * 7 * k, 9.5 * k - Math.abs(j - 2) * k]], 9); curve(r, Q, 0.4, 0.2, M.vine); for (let i = 1; i < 10; i++) for (const e of [1, -1]) { const l = (3.6 * (1 - i / 11) + 0.6) * k, d: V3 = [-s * e * l, c * e * l * 0.7, -l * 0.25]; r.poly([add(Q[i], [c * 0.7 * k, s * 0.7 * k, 0]), add(Q[i], [-c * 0.7 * k, -s * 0.7 * k, 0]), add(Q[i], d)], e > 0 ? M.fern : M.fern); } }
};
void sat;
