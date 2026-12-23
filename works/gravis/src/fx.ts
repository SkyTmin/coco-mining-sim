// То, что трюки делают с воздухом и землёй: пыль, следы, рябь, линза, колодец, метеор. Всё считается от точек мира и
// рисуется точками самой картины.
import { clamp, H, hyp, mix, project, Px, W, type RGB, type V3 } from '../engine/all';
import { mixc } from '../engine/old';
import { S, type Dust, type GFrame } from './poses'; // позы — первыми: книги трюков ссылаются на них по кругу
import { CRUSH, FALL0, FILL1, HIT, IMPACT, LIFT0 } from './tricks2';
import { bay, h2, spot, TAU } from './world';

export type Layer = 'floor' | 'back' | 'top';
const at = (p: V3) => project([p[0] * S, p[1] * S, p[2] * S]), LIME: RGB = [198, 255, 58], HI: RGB = [244, 255, 206], DK: RGB = [95, 154, 16];
const SAND: RGB[] = [[110, 44, 66], [190, 92, 70], [246, 164, 88], [255, 224, 160]], NSAND: RGB[] = [[36, 48, 110], [74, 104, 178], [140, 190, 240], [226, 246, 255]];
/** Круглое пятно сеткой: a — густота. */
function blob(px: Px, x: number, y: number, r: number, c: RGB, a: number, sq = 1): void { const R = Math.ceil(r); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const d = hyp(u, v / sq); if (d > r) continue; const X = Math.round(x + u), Y = Math.round(y + v); if (a * (1.15 - 0.5 * (d / r)) > bay(X, Y)) px.set(X, Y, c); } }
function ring(px: Px, x: number, y: number, rx: number, ry: number, c: RGB, a: number, w = 1): void { const n = Math.ceil((rx + ry) * 4); for (let i = 0; i < n; i++) { const t = (i / n) * TAU, X = Math.round(x + Math.cos(t) * rx), Y = Math.round(y + Math.sin(t) * ry); for (let k = 0; k < w; k++) if (a > bay(X, Y + k)) px.set(X, Y + k, c); } }
function line(px: Px, a: number[], b: number[], c: RGB, w = 1, k = 1): void { const n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1])) + 1; for (let i = 0; i <= n; i++) { const x = mix(a[0], b[0], i / n), y = mix(a[1], b[1], i / n); blob(px, x, y, w, c, k); } }
const copy = new Uint8ClampedArray(W * H * 4);
/** Свет гнётся: точки кольца берут цвет ближе к середине или дальше от неё. */
function bend(px: Px, x: number, y: number, R: number, wd: number, amp: number, sq = 1): void {
  copy.set(px.data); const m = R + wd; for (let Y = Math.max(0, Math.floor(y - m * sq)); Y <= Math.min(H - 1, y + m * sq); Y++) for (let X = Math.max(0, Math.floor(x - m)); X <= Math.min(W - 1, x + m); X++) { const u = X - x, v = (Y - y) / sq, d = hyp(u, v), e = 1 - Math.abs(d - R) / wd; if (e <= 0) continue; const k = 1 - (amp * e * e) / Math.max(4, d), sx = clamp(Math.round(x + u * k), 0, W - 1), sy = clamp(Math.round(y + v * k * sq), 0, H - 1), i = (Y * W + X) * 4, j = (sy * W + sx) * 4; px.data[i] = copy[j]; px.data[i + 1] = copy[j + 1]; px.data[i + 2] = copy[j + 2]; }
}
const dust = (px: Px, D: Dust, i: number, night: number) => { const p = spot(D.at[0], D.at[1]), q = project([p[0], p[1], (D.z ?? 0) * S]), l = D.light ?? 0.3, R = night > 0.5 ? NSAND : SAND, r = 1.2 + (i % 3) * 0.75 + D.a * 0.9; blob(px, q[0], q[1], r, R[clamp(Math.floor(l * 3 + (i % 2) * 0.8), 0, 2)], D.a); blob(px, q[0] - 0.6, q[1] - 0.8, r * 0.55, R[clamp(Math.floor(l * 3 + 1.2), 0, 3)], D.a); };
/** Звезда, которую он подцепит когтем: место на небе. */
const STAR: [number, number] = [338, 44];
const hitW = () => spot(HIT[0], HIT[1]);
/** Где метеор в кадре f: срывается медленно, у земли летит. */
export function meteorAt(f: number): [number, number] { const u = clamp((f - FALL0) / (IMPACT - FALL0)), e = u ** 2.3, h = project(hitW()), c = [STAR[0] + 66, STAR[1] + 40]; return [(1 - e) ** 2 * STAR[0] + 2 * e * (1 - e) * c[0] + e * e * h[0], (1 - e) ** 2 * STAR[1] + 2 * e * (1 - e) * c[1] + e * e * h[1]]; }
/** Валун: где лежит (единицы героя) и горячий ли ещё. Рисуется телом, чтобы лапа и кратер его загораживали. */
export function boulder(f: number, lift: number): { at: V3; hot: number; grip: number } | null { if (f < IMPACT + 1 || f >= CRUSH + 1) return null; const h = hitW(); return { at: [h[0] / S, h[1] / S, 2.6 + lift * 15], hot: clamp(1 - (f - IMPACT) / 34), grip: clamp((f - LIFT0) / 10) }; }

export function draw(px: Px, L: Layer, fr: GFrame, form: number): void {
  const w = fr.world ?? {}, X = fr.fx ?? {}, night = form;
  if (L === 'floor') {
    for (const p of w.prints ?? []) { const q = spot(p.at[0], p.at[1]), s = project(q), c: RGB = night > 0.5 ? [8, 10, 40] : [84, 26, 58], hi: RGB = night > 0.5 ? [90, 120, 200] : [255, 190, 110]; blob(px, s[0], s[1] + 1, 5.6, hi, p.a * 0.6, 0.42); blob(px, s[0] - 1, s[1], 5, c, p.a, 0.42); for (let k = 0; k < 4; k++) { const t = project([q[0] + 5.2, q[1] + (k - 1.5) * 3.4 + 2, 0]); blob(px, t[0], t[1], 1.5, c, p.a, 0.7); } }
    for (const p of w.ripples ?? []) { const s = project(spot(p.at[0], p.at[1])); ring(px, s[0], s[1], p.r * 2.2, p.r * 0.85, night > 0.5 ? HI : [255, 240, 190], p.a); ring(px, s[0], s[1] + 1, p.r * 2.2, p.r * 0.85, night > 0.5 ? DK : [150, 50, 110], p.a * 0.7); }
    if (X.meteor) crater(px, X.meteor.f);
    (w.dust ?? []).forEach((d, i) => { if ((d.at[1] - 172) / 0.6 < 0) dust(px, d, i, night); });
    if (X.lens !== undefined) { const k = X.lens / 16, R = 22 + X.lens * 21; bend(px, 176, 200, R, 40, 26 * (1 - k)); ring(px, 176, 200, R, R, HI, 1 - k, 2); ring(px, 176, 200, R - 5, R - 5, LIME, 0.8 - k, 1); }
    return;
  }
  if (L === 'back') { if (X.meteor) sky(px, X.meteor.f); return; }
  (w.dust ?? []).forEach((d, i) => { if ((d.at[1] - 172) / 0.6 >= 0) dust(px, d, i, night); });
  if (X.well) {
    const { at: c, R, streams } = X.well, q = at(c), r = R * S * q[3];
    for (const s of streams) { const p = at(s.p), n = s.u; const col = n < 0.45 ? mixc(NSAND[1], NSAND[3], s.clump) : mixc(mixc(NSAND[2], LIME, (n - 0.45) * 2.4), HI, s.clump * 0.6); blob(px, p[0], p[1], 0.9 + s.clump * 1.5 * (1 - n * 0.35), col, s.a); if (s.clump > 0.86) px.set(Math.round(p[0]), Math.round(p[1]) - 1, HI); }
    if (r > 0.6) { bend(px, q[0], q[1], r * 1.7, r * 1.9, r * 0.9); const T = streams.length * 0.01; for (let v = -Math.ceil(r * 1.5); v <= r * 1.5; v++) for (let u = -Math.ceil(r * 2.9); u <= r * 2.9; u++) { const d = hyp(u, v), e = hyp(u / (r * 2.7), (v + u * 0.18) / (r * 0.55)); let k: RGB | null = null; if (d < r) k = [2, 2, 8]; else if (d < r + 2) k = [255, 255, 255]; else if (d < r + 5) k = d < r + 3.4 ? HI : LIME; if (e < 1 && e > 0.3 && (v + u * 0.18 > -1 || d > r)) { const z = 1.25 - e + 0.3 * Math.sin(Math.atan2(v * 5, u) * 5 - T * 40); k = z > 0.75 ? [255, 255, 255] : z > 0.5 ? HI : z > 0.25 ? LIME : bay(u + 400, v + 400) < 0.5 ? DK : k; } if (k) px.set(Math.round(q[0] + u), Math.round(q[1] + v), k); } }
    else { blob(px, q[0], q[1], 1.6, [255, 255, 255], 1); }
  }
  if (X.wave) { const q = at(X.wave.at), a = X.wave.age, k = a / 18, R = 8 + a * 15; bend(px, q[0], q[1], R, 26, 18 * (1 - k), 0.86); ring(px, q[0], q[1], R, R * 0.86, [255, 255, 255], 1.1 - k * 1.2, 2); ring(px, q[0], q[1], R * 0.9, R * 0.77, LIME, 0.85 - k, 1); if (a < 4) star(px, q[0], q[1], 26 - a * 5); }
  if (X.meteor) top(px, X.meteor.f);
  if (X.burst) { const q = at(X.burst.at), a = Math.max(0, X.burst.a), k = clamp(a / 5), R = 46 + a * 24; if (a < 3) { blob(px, q[0], q[1], 74 - a * 18, HI, 1.2 - a * 0.3); blob(px, q[0], q[1], 50 - a * 14, [255, 255, 255], 1.6 - a * 0.4); } ring(px, q[0], q[1], R, R * 0.8, LIME, 1.1 - k, 3); ring(px, q[0], q[1], R + 5, R * 0.8 + 4, HI, 0.9 - k, 1); for (let i = 0; i < 14; i++) { const t = (i / 14) * TAU + 0.2, l = 20 + h2(i, 4) * 34; line(px, [q[0] + Math.cos(t) * (R * 0.7), q[1] + Math.sin(t) * R * 0.56], [q[0] + Math.cos(t) * (R * 0.7 + l * (1 - k)), q[1] + Math.sin(t) * (R * 0.56 + l * 0.8 * (1 - k))], i % 3 ? LIME : HI, 1, 1 - k); } }
  // запотевшее стекло: плотное светлое пятно, тает от края к середине; след носа остаётся прозрачным
  if (X.fog) { const q = at(X.fog.at), k = X.fog.k; for (let v = -36; v <= 36; v++) for (let u = -56; u <= 56; u++) { const d = Math.sqrt((u / 54) ** 2 + (v / 33) ** 2) + 0.05 * Math.sin(Math.atan2(v, u) * 5) + 0.03 * Math.sin(Math.atan2(v, u) * 9 + 1); const x = Math.round(q[0] + u), y = Math.round(q[1] + v + 8), nose = hyp(u / 11, (v + 6) / 7) < 1, e = Math.sqrt(k) - d; if (nose || e < -0.06) continue; const t = e + (bay(x, y) - 0.5) * 0.12; if (t > 0) px.blend(x, y, [232, 236, 255], t > 0.3 ? 0.62 : t > 0.12 ? 0.48 : 0.3); } }
}
function star(px: Px, x: number, y: number, L: number): void { for (const [u, v, k] of [[1, 0, 1], [0, 1, 0.75], [0.7, 0.7, 0.4], [0.7, -0.7, 0.4]]) for (let i = -L * k; i <= L * k; i++) { const X = Math.round(x + u * i), Y = Math.round(y + v * i), e = Math.abs(i) / (L * k); px.set(X, Y, e < 0.6 ? [255, 255, 255] : HI); if (e < 0.35) { px.set(X + (v ? 1 : 0), Y + (v ? 0 : 1), HI); px.set(X - (v ? 1 : 0), Y - (v ? 0 : 1), HI); } } blob(px, x, y, L * 0.16 + 1.5, [255, 255, 255], 2); }
const FIRE: RGB[] = [[90, 20, 60], [206, 48, 44], [255, 124, 40], [255, 210, 90], [255, 252, 220]];
/** Звезда разгорается, потом падает огненным шаром. */
function sky(px: Px, f: number): void {
  if (f >= 6 && f < FALL0) { const k = clamp((f - 6) / 20), tw = 0.75 + 0.25 * Math.sin(f * 0.9); star(px, STAR[0], STAR[1] + (f > 40 ? (f - 40) * 0.7 : 0), (3 + 15 * k) * tw); return; }
  if (f < FALL0 || f >= IMPACT) return; const n = 34, u = clamp((f - FALL0) / (IMPACT - FALL0)), R = 4 + u * 7;
  for (let i = n; i >= 0; i--) { const g = f - i * 0.42; if (g < FALL0) continue; const p = meteorAt(g), k = 1 - i / n, wob = Math.sin(i * 1.7 + f * 1.3) * (1 - k) * 4; blob(px, p[0] + wob, p[1] - (1 - k) * 3, R * (0.35 + 0.85 * k), FIRE[k > 0.86 ? 4 : k > 0.66 ? 3 : k > 0.4 ? 2 : k > 0.2 ? 1 : 0], 0.35 + k); if (i % 5 === 0) blob(px, p[0] + wob * 3 + (h2(i, Math.floor(f)) - 0.5) * 12, p[1] - 4, 1.3, FIRE[3], 1); }
  const p = meteorAt(f); blob(px, p[0], p[1], R, FIRE[4], 2); blob(px, p[0] + 1, p[1] + 1, R * 0.62, [120, 40, 60], 2); blob(px, p[0] - R * 0.2, p[1] - R * 0.2, R * 0.3, FIRE[3], 2);
}
const fillK = (f: number) => clamp((f - CRUSH) / (FILL1 - CRUSH));
/** Кратер: вал по краю, тёмная чаша, раскалённое дно; потом его засыпает песком. */
function crater(px: Px, f: number): void {
  if (f < IMPACT) { if (f > IMPACT - 14) { const q = project(hitW()), k = (f - IMPACT + 14) / 14; blob(px, q[0], q[1], 26 * k, [255, 150, 70], k * 0.5, 0.34); } return; }
  const q = project(hitW()), open = clamp((f - IMPACT + 1) / 3), fill = fillK(f), out = clamp((f - FILL1) / 26); if (out >= 1) return; const R = 17 * q[3] * open, r = R * 0.33, hot = clamp(1 - (f - IMPACT) / 40);
  for (let v = -Math.ceil(r * 1.25); v <= r * 1.25; v++) for (let u = -Math.ceil(R * 1.2); u <= R * 1.2; u++) { const a = Math.atan2(v / r, u / R), d = hyp(u / R, v / r) * (1 + 0.07 * Math.sin(a * 7 + 1) + 0.05 * Math.sin(a * 13)), X = Math.round(q[0] + u), Y = Math.round(q[1] + v), b = bay(X, Y); if (d > 1.16 || out > b) continue; let c: RGB; if (d > 0.9) c = v < 0 ? NSAND[1] : NSAND[2]; else if (d < fill * 0.95) c = NSAND[b > 0.6 ? 2 : 1]; else if (v < -r * 0.2) c = [10, 12, 46]; else c = d < 0.62 && hot > b * 0.9 ? FIRE[hot > 0.55 && d < 0.35 ? 3 : 2] : v > r * 0.45 ? [46, 62, 130] : [20, 26, 78]; px.set(X, Y, c); }
}
function top(px: Px, f: number): void {
  const q = project(hitW()), a = f - IMPACT;
  if (a >= 0 && a < 5) { const k = 1 - a / 5; for (let i = 0; i < 18; i++) { const t = Math.PI + (i / 17) * Math.PI, l = (30 + h2(i, 9) * 52) * (0.5 + a * 0.2); line(px, [q[0] + Math.cos(t) * 12, q[1] + Math.sin(t) * 6], [q[0] + Math.cos(t) * l, q[1] + Math.sin(t) * l], FIRE[i % 2 ? 3 : 2], 1.4 * k + 0.5, k + 0.1); } blob(px, q[0], q[1] - 6, 40 * k + 6, FIRE[3], 1.2 * k + 0.1, 0.8); blob(px, q[0], q[1] - 4, 26 * k + 3, FIRE[4], 1.6 * k, 0.8); }
  if (a >= 3 && f < LIFT0 + 10) for (let i = 0; i < 16; i++) { const l = (((f * 0.026 + i * 0.137) % 1) + 1) % 1, th = clamp((LIFT0 + 10 - f) / 22) * clamp(a / 8); blob(px, q[0] + Math.sin(l * 5 + i * 2) * (4 + l * 9) + l * 10, q[1] - 10 - l * 74, 2.5 + l * 6, l < 0.18 ? FIRE[2] : l < 0.5 ? [96, 84, 150] : [60, 62, 128], th * 0.62 * (1 - l)); }
  if (f >= CRUSH && f < CRUSH + 22) { const k = (f - CRUSH) / 22, c = project([hitW()[0], hitW()[1], 24]); for (let i = 0; i < 60; i++) { const s = clamp(k * 1.5 - h2(i, 6) * 0.5), x = c[0] + (h2(i, 1) - 0.5) * (18 - s * 8), y = mix(c[1] + (h2(i, 2) - 0.5) * 12, q[1] + (h2(i, 3) - 0.5) * 6, s * s); if (s < 1) blob(px, x, y, 1.3 + h2(i, 5), i % 5 === 0 ? LIME : NSAND[1 + (i % 3)], 1); } }
}
