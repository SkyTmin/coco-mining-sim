// Реквизит номеров: лента платков, карты, портрет на карте, ночь из плаща, кольцо, монета, ножницы, розы.
import { add, at, basis, clamp, cone, cross, draw, ell, H, hex, hyp, len, mix, mixV, norm, outlines, project, Px, shape, ShadowMap, sub, CAM, W, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import type { Mesh, Quad, Skin } from './mesh';
import { bay, CREAM, GOLD, h2, NIGHTS, RED, star } from './world';

const R = (...h: string[]): Ramp => h.map(hex), GD = GOLD as Ramp;
const SILK: Ramp[] = [R('#8c0f34', '#c81e3e', '#ff4a4a', '#ff9a7a'), R('#a8580c', '#e89418', '#ffcf3a', '#fff2a0'), R('#065a48', '#0c8a62', '#1fc484', '#8af2ae'), R('#1c2c86', '#2f50c8', '#4f86f2', '#a8ccff'), R('#8a7ab0', '#d4c8e4', '#fff6ea', '#ffffff')];
/** Лента из связанных платков: нить с узлами, новые звенья выходят из цилиндра, пока её тянут. */
export class Chain {
  p: V3[] = []; private o: V3[] = []; readonly link = 4.2;
  constructor(public mouth: V3) { this.p = [[...mouth], [...mouth]]; this.o = this.p.map((v) => [...v] as V3); }
  /** pins — какие звенья в лапах; back — сколько звеньев в секунду утягивает назад. */
  step(dt: number, mouth: V3, pins: Map<number, V3>, max: number, solid: (p: V3) => V3): void {
    this.mouth = mouth; const N = 3, h = dt / N, { p, o } = this;
    for (let s = 0; s < N; s++) {
      for (let i = 0; i < p.length; i++) { const v = sub(p[i], o[i]); o[i] = p[i]; p[i] = [p[i][0] + v[0] * 0.95, p[i][1] + v[1] * 0.95, p[i][2] + v[2] * 0.95 - 330 * h * h]; }
      for (let it = 0; it < 6; it++) {
        p[p.length - 1] = [...mouth]; for (const [i, v] of pins) if (i < p.length) p[i] = [...v];
        for (let i = 1; i < p.length; i++) { const d = sub(p[i], p[i - 1]), l = len(d) || 1; if (l <= this.link) continue; const e = (l - this.link) / l, a = pins.has(i - 1) ? 0 : 0.5, b = pins.has(i) || i === p.length - 1 ? 0 : 0.5, S = a + b; if (!S) continue; p[i - 1] = add(p[i - 1], d, e * a / S); p[i] = add(p[i], d, -e * b / S); }
      }
      for (let i = 0; i < p.length - 1; i++) if (!pins.has(i)) { const q = solid(p[i]); if (q !== p[i]) { p[i] = q; o[i] = mixV(o[i], q, 0.5); } }
    }
    while (p.length < max && len(sub(p[p.length - 2], mouth)) > this.link * 1.02) { const k = p.length - 1; p.splice(k, 0, mixV(p[k - 1], mouth, Math.min(1, this.link / len(sub(p[k - 1], mouth))))); o.splice(k, 0, [...p[k]]); }
  }
  /** Утянуть n звеньев обратно. */
  suck(n: number): void { for (let i = 0; i < n && this.p.length > 2; i++) { this.p.splice(this.p.length - 2, 1); this.o.splice(this.o.length - 2, 1); } }
  quads(): Mesh[] {
    const { p } = this, per: Quad[][] = SILK.map(() => []), side = (i: number): V3 => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], t = norm(sub(b, a)), v = norm(sub(CAM, p[i])), s = norm(cross(t, v)), n = cross(s, t), w = Math.sin(i * 0.9) * 0.7, k = i % 7, W0 = k === 0 ? 0.9 : 2.2 + Math.min(k, 7 - k) * 0.95; return add([s[0] * Math.cos(w) * W0, s[1] * Math.cos(w) * W0, s[2] * Math.cos(w) * W0], n, Math.sin(w) * W0); };
    for (let i = 0; i + 1 < p.length; i++) { const a = side(i), b = side(i + 1); per[Math.floor(i / 7) % 5].push({ p: [add(p[i], a), add(p[i], a, -1), add(p[i + 1], b, -1), add(p[i + 1], b)], uv: [[0, i], [1, i], [1, i + 1], [0, i + 1]] }); }
    return per.map((quads, c) => ({ quads, skin: ((u, v, _f, k) => SILK[c][Math.abs(u - 0.5) > 0.36 ? Math.max(0, k - 1) : (Math.floor(v * 2.2) + Math.floor(u * 4)) % 5 === 0 ? Math.min(3, k + 1) : k]) as Skin, ink: hex('#2a0a2a'), id: 70 }));
  }
}

// ——— карты ———
const PAPER = R('#c9a88a', '#efdcb8', '#fff8e6', '#ffffff'), RD = hex('#d8203a'), BK = hex('#1c1438');
/** Масть: 0 черви, 1 пики, 2 бубны, 3 трефы. */
export function suit(s: number, x: number, y: number): boolean {
  if (s === 2) return Math.abs(x) * 1.25 + Math.abs(y) < 1; if (s === 1) { if (Math.abs(x) < 0.14 && y < -0.2 && y > -1) return true; y = -y; }
  if (s === 3) return hyp(x, y - 0.4) < 0.42 || hyp(Math.abs(x) - 0.45, y + 0.2) < 0.42 || (Math.abs(x) < 0.13 && y < 0.2 && y > -1);
  return hyp(Math.abs(x) - 0.42, y - 0.3) < 0.48 || (y < 0.36 && y > -0.95 && Math.abs(x) < (y + 0.95) * 0.68);
}
export const cardSkin = (s: number, inner?: (u: number, v: number) => RGB | null, big = 1): Skin => (u, v, front, k) => {
  const X = (u - 0.5) * 7, Y = (0.5 - v) * 10, e = Math.min(3.5 - Math.abs(X), 5 - Math.abs(Y));
  if (!front) { if (e < 0.4 / big + 0.15) return PAPER[k]; const g = Math.floor((X + Y) * 1.1 + 40) + Math.floor((X - Y) * 1.1 + 40); return big > 2 && star(X * 1, Y * 1, 2.4) ? GOLD[Math.min(3, k + 1)] : g & 1 ? RED[Math.min(3, k)] : RED[Math.min(4, k + 1)]; }
  if (big > 1) for (const q of [1, -1]) { const a = Math.abs(X * q + 2.72), b = Math.abs(Y * q - 3.95); if (suit(s, (X * q + 2.72) / 0.72, (Y * q - 3.95) / 0.72)) return RD; if (a < 0.62 && b < 0.72) return a > 0.55 || b > 0.65 ? GOLD[1] : PAPER[k]; }
  if (inner) { const c = inner(u, v); if (c) return c; if (Math.abs(e - 0.62) < 0.05) return GOLD[1]; }
  const c = s === 0 || s === 2 ? RD : BK; if (!inner && suit(s, X / 1.7, Y / 1.7)) return c;
  const m = big > 2 ? 0.62 : 0.8; for (const q of [1, -1]) if (suit(s, (X * q + 2.75) / m, (Y * q - 3.7) / m)) return c;
  return PAPER[k];
};
/** Карта как лист: середина c, оси m (f — лицом, s — вбок, u — вверх), размер w×h. */
export const cardQuad = (c: V3, m: M3, w = 7, h = 10): Quad => ({ p: [[w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2], [w / 2, -h / 2]].map(([a, b]) => at(c, m, [0, a, b])), uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });

/** Кот на карте: его же фигура, нарисованная один раз. */
export const FACE_K = 1.45;
export class Portrait {
  px = new Px();
  constructor(bodies: { prims: Prim[]; ink: RGB }[]) { const sm = new ShadowMap(); sm.build(bodies.flatMap((b) => b.prims)); this.px.z.fill(1e9); bodies.forEach((b, i) => draw(this.px, b.prims, 1 + i, b.ink, sm)); outlines(this.px); }
  at(x: number, y: number): RGB | null { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return null; const i = (y * W + x) * 4, d = this.px.data; return d[i + 3] ? [d[i], d[i + 1], d[i + 2]] : null; }
}

// ——— ночь из плаща ———
const SKY = ['#060820', '#0b1138', '#161d5c', '#2f2a86', '#5c3fa6', '#9a5cb4'].map(hex), GL: RGB[] = ['#ffffff', '#bfe6ff', '#8fa2f0'].map(hex);
const seg = (px: Px, a: [number, number], b: [number, number], k: number, c: RGB): void => { const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1)); for (let i = 0; i <= n * k; i++) px.set(Math.round(mix(a[0], b[0], i / n)), Math.round(mix(a[1], b[1], i / n)), c); };
/** Небо расходится от плаща: cx, cy — середина, r — докуда дошло. */
export function night(px: Px, cx: number, cy: number, r: number, T: number): void {
  if (r < 2) return;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - cx, dy = y - cy, d = hyp(dx, dy), a = Math.atan2(dy, dx), R1 = r * (1 + 0.06 * Math.sin(a * 7 + T * 2) + 0.03 * Math.sin(a * 13 - T * 3)); if (d > R1) continue;
    const i = y * W + x; px.z[i] = 1e9; if (d > R1 - 2.5 && r < 330) { px.set(x, y, d > R1 - 1.3 ? GOLD[2] : GOLD[3]); continue; }
    const b = (x - 300) * 0.62 + (y - 20) * 0.78, w = Math.sin(x * 0.03 + y * 0.018) + Math.sin(x * 0.017 - y * 0.036 + 2) + 0.7 * Math.sin((x + y) * 0.05), way = clamp(1 - Math.abs(b - 62 + w * 9) / 52);
    const v = 0.75 + w * 0.3 + way * way * 4.4 - clamp((y - 250) / 110) * 0.8 - (way > 0.6 && Math.sin(x * 0.09 - y * 0.06 + w * 2) > 0.5 ? 0.55 : 0);
    px.set(x, y, SKY[clamp(Math.floor(v + (bay(x, y) - 0.5) * 0.9), 0, 5)]);
    const s = h2(x, y); if (s > 0.9915 - way * 0.006) px.set(x, y, GL[s > 0.997 ? 0 : s > 0.994 ? 1 : 2]);
  }
  for (let k = 0; k < 26; k++) { // крупные звёзды мигают
    const x = Math.floor(h2(k, 91) * W), y = Math.floor(h2(k, 92) * 280), q = Math.sin(T * 1.57 * (1 + (k % 2)) + k * 2.4), n = q > 0.5 ? 3 : q > -0.4 ? 2 : 1; if (hyp(x - cx, y - cy) > r * 0.86) continue;
    px.set(x, y, GL[0]); for (let e = 1; e <= n; e++) for (const [u, w] of [[e, 0], [-e, 0], [0, e], [0, -e]]) px.set(x + u, y + w, GL[e === n ? 2 : 1]);
  }
}
/** Звёздная мышь: точки по порядку, как их ставит палочка (нос справа). */
const MP: [number, number][] = [[-74, 4], [-62, -4], [-50, 6], [-35, 0], [-24, -11], [-4, -14], [10, -12], [8, -26], [18, -32], [27, -24], [23, -12], [39, 3], [26, 10], [8, 14], [12, 25], [6, 14], [-20, 14], [-25, 25], [-28, 12], [-35, 0]];
export interface StarMouse { x: number; y: number; s: number; rot: number; flip: number; u: number; fill: number; run: number; chew: number; fat: number; wide: number }
const place2 = (m: StarMouse, x: number, y: number): [number, number] => { const c = Math.cos(m.rot), s = Math.sin(m.rot), X = x * m.s, Y = y * m.s; return [m.x + (X * c - Y * s) * m.flip, m.y + X * s + Y * c]; };
export const mouseTip = (m: StarMouse): [number, number] => { const n = MP.length - 1, f = clamp(m.u) * n, k = Math.min(n - 1, Math.floor(f)); return place2(m, mix(MP[k][0], MP[k + 1][0], f - k), mix(MP[k][1], MP[k + 1][1], f - k)); };
export function starMouse(px: Px, m: StarMouse, T: number): void {
  if (m.u <= 0) return; const R1 = 48 * m.s, c = Math.cos(m.rot), s = Math.sin(m.rot);
  if (m.fill > 0) for (let y = Math.floor(m.y - R1); y <= m.y + R1; y++) for (let x = Math.floor(m.x - R1); x <= m.x + R1; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue; const dx = (x - m.x) * m.flip, dy = y - m.y, u = (dx * c + dy * s) / m.s, v = (-dx * s + dy * c) / m.s;
    const body = hyp((u + 8) / (27 + m.fat * 3), v / (14 + m.fat * 7)) - 1, sn = u > 18 ? Math.max(0, (u - 18) / 21) : 0, head = hyp((u - 22) / 17, (v - sn * 2) / (12 - sn * 7)) - 1, ear = hyp(u - 17, v + 21) / 11 - 1, cheek = m.chew > 0 ? hyp(u - 24, v - 5) / (7 + 3 * m.chew) - 1 : 1, d = Math.min(body, head, ear, cheek);
    if (d > 0 || bay(x, y) > m.fill) continue; const inEar = ear < -0.36, e = hyp(u - 25, v + 2.5); let q = d > -0.09 ? GOLD[3] : inEar ? hex('#ff9ec4') : v < -6 + Math.sin(u * 0.4) ? hex('#8fd6ff') : v > 7 ? hex('#4a5ad8') : hex('#6a9cff');
    if (d <= -0.09 && !inEar && h2(Math.floor(u) + 60, Math.floor(v) + 60) > 0.965) q = GL[0]; if (e < 2.6 + m.wide * 1.6) q = e < 1.3 + m.wide * 0.2 && !(u > 25.2 && v < -2.8) ? hex('#0b1138') : GL[0]; if (hyp(u - 39, v - 3) < 2.6) q = hex('#ff7fae');
    px.set(x, y, q);
  }
  const P = MP.map(([x, y], i): [number, number] => { const leg = i === 14 || i === 17 ? Math.sin(m.run * 26 + i * 1.1) * 9 : 0, tail = i < 3 ? Math.sin(T * 5 + i * 1.4) * (3 - i) * 2 : 0; return place2(m, x + leg, y + (leg ? -Math.abs(leg) * 0.3 : 0) + tail + (i >= 13 && i !== 14 && i !== 17 ? m.fat * 5 : 0)); }), n = MP.length - 1;
  for (let i = 0; i < n; i++) { const q = clamp(m.u * n - i); if (q <= 0) break; if (m.fill > 0.5 && !(i < 3 || (i >= 13 && i < 18))) continue; seg(px, P[i], P[i + 1], q, GOLD[3]); seg(px, [P[i][0], P[i][1] + 1], [P[i + 1][0], P[i + 1][1] + 1], q, GOLD[2]); }
  for (let i = 0; i <= n; i++) { if (m.u * n < i) break; if (m.fill > 0.5 && i > 3 && i < 13) continue; const x = Math.round(P[i][0]), y = Math.round(P[i][1]), f = clamp(1 - (m.u * n - i) * 0.8), k = f > 0.2 ? 4 : 2; for (let e = 1; e <= k; e++) for (const [a, b] of [[e, 0], [-e, 0], [0, e], [0, -e]]) px.set(x + a, y + b, e === k ? GOLD[3] : GL[0]); px.set(x, y, GL[0]); }
}

// ——— мелочь ———
export function hoop(c: V3, m: M3, r: number): Prim[] { const n = 28, P = Array.from({ length: n }, (_, i) => at(c, m, [0, Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r])); return P.map((p, i) => ({ ...cone(p, P[(i + 1) % n], 1.5, 1.5, i % 4 < 2 ? GD : (RED.slice(1) as Ramp)), g: 'обруч' })); }
export const coin = (c: V3, m: M3, r = 5): Prim[] => [{ ...shape(c, m, r + 2, (x, y, z) => Math.max(hyp(y, z) - r, Math.abs(x) - 0.9) * 0.9, GD, (q) => (Math.abs(q[0]) > 0.7 ? (hyp(q[1], q[2]) > r - 1.1 ? GOLD[3] : star(q[1], q[2], r * 0.72) ? GOLD[1] : null) : null)), g: 'монета' }];
export function rose(c: V3, d: V3): Prim[] { const PET = SILK[0], LEAF = SILK[2], q = add(c, d, -13); return [cone(c, q, 0.7, 0.6, LEAF), ell(add(c, d, 1), basis(d[0] * 3, 0.4), [3.2, 3.2, 3], PET, 0, (e) => (Math.sin(hyp(e[0], e[1]) * 3 + Math.atan2(e[1], e[0])) > 0.6 ? PET[1] : null)), ell(add(mixV(c, q, 0.5), [1.8, 0, 0]), basis(0.4), [2, 1, 0.8], LEAF)].map((p) => ({ ...p, g: 'роза' })); }
export function cheese(c: V3, m: M3): Prim[] { return [{ ...shape(c, m, 9, (x, y, z) => Math.max(Math.abs(z) - 2.6, x - 5, -x * 0.42 + Math.abs(y) * 0.9 - 2.4) * 0.8, SILK[1], (q) => (hyp(((q[0] + 12) % 4) - 2, ((q[1] + q[2] + 12) % 4) - 2) < 0.9 ? SILK[1][0] : null)), g: 'сыр' }]; }
/** Ножницы: o — ушки, d — куда, a — раствор. */
export function shears(o: V3, d: V3, a: number): Prim[] { const s = norm(cross(d, [0, 1, 0])), out: Prim[] = [], ST = R('#4a5a86', '#9ab0d4', '#e8f4ff', '#ffffff'); for (const q of [1, -1]) { const e = norm(add(d, s, q * Math.tan(a))), b = norm(add(d, s, -q * Math.tan(a))); out.push(cone(add(o, d, 5), add(o, e, 16), 1.1, 0.35, ST), cone(add(o, d, 5), add(o, b, 1), 0.9, 0.9, SILK[0])); const c = add(o, b, -1.6); for (let i = 0; i < 8; i++) { const u = (i / 8) * 6.283, v = ((i + 1) / 8) * 6.283; out.push(cone(add(add(c, d, Math.cos(u) * 2.4), s, Math.sin(u) * 2.4), add(add(c, d, Math.cos(v) * 2.4), s, Math.sin(v) * 2.4), 0.7, 0.7, SILK[0])); } } return out.map((p) => ({ ...p, g: 'ножницы' })); }
void project; void CREAM; void NIGHTS;
