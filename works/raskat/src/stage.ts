// Сборка кадра: буря и вершина → то, что лежит на камнях и бьёт вдали → тела → контур → молнии, искры, стекло.
import { CAM, draw, H, len, mix, outlines, project, Px, shadows, ShadowMap, sub, W, type RGB, type V3 } from '../engine/all';
import type { Body, Mode } from '../engine/frame';
import { bay, CALM, h2, lift, Place, ROUND, SHADE, VEIN, type Sky } from './world';

export interface View { T: number; heaven: Sky; bodies(): Body[]; under(px: Px): void; over(px: Px): void }
let place: Place | null = null; const lay = new Px(), sm = new ShadowMap(), dark = new Uint8Array(W * H);
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, CALM); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const bs = S.bodies(); sm.build(bs.flatMap((b) => b.prims));
  const bodies = (to: Px) => { to.z.fill(1e9); to.obj.fill(0); bs.forEach((b, i) => b.prims.length && draw(to, b.prims, 1 + i, b.ink, sm)); };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND, S.heaven); S.under(px); dark.fill(0); shadows(px, sm, SHADE, dark, place.floor, 1);
  const n = parts.length, to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = parts[n > 1 ? (y >> 2) % n : 0], from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) { to[i] = from[i]; px.z[i] = p.z[i]; px.obj[i] = p.obj[i]; px.ol[i * 3] = p.ol[i * 3]; px.ol[i * 3 + 1] = p.ol[i * 3 + 1]; px.ol[i * 3 + 2] = p.ol[i * 3 + 2]; } }
  outlines(px); S.over(px);
}
export type P2 = [number, number];
/** Ломаная молнии от a к b в точках экрана. */
export function zig(a: P2, b: P2, seed: number, amp = 0.16): P2[] {
  let p: P2[] = [a, b]; for (let l = 0, w = amp; l < 5; l++, w *= 0.92) { const q: P2[] = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1], o = (h2(seed + l * 13.7, i * 3.1 + 7) - 0.5) * 2 * w; q.push([(x0 + x1) / 2 - (y1 - y0) * o, (y0 + y1) / 2 + (x1 - x0) * o], p[i + 1]); } p = q; } return p;
}
export function line(px: Px, a: P2, b: P2, f: (x: number, y: number, k: number) => void): void { const n = Math.max(1, Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])))); for (let i = 0; i < n; i++) f(Math.round(mix(a[0], b[0], i / n)), Math.round(mix(a[1], b[1], i / n)), i / n); void px; }
/** Молния: сияние по палитре места, бирюзовый край, белая сердцевина, ветки. w — толщина 1…4. */
export function bolt(px: Px, a: P2, b: P2, seed: number, w: number, C: RGB[] = VEIN, glow = 7, branch = 4, depth = 1e9, amp = 0.16): void {
  const paths: { p: P2[]; w: number }[] = [{ p: zig(a, b, seed, amp), w }], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < branch; i++) { const m = paths[0].p, k = Math.floor((0.15 + h2(seed, i + 50) * 0.7) * (m.length - 1)), s = m[k], an = Math.atan2(b[1] - a[1], b[0] - a[0]) + (h2(seed, i + 70) < 0.5 ? -1 : 1) * (0.4 + h2(seed, i + 60) * 0.5), l = L * (0.12 + h2(seed, i + 80) * 0.24); paths.push({ p: zig(s, [s[0] + Math.cos(an) * l, s[1] + Math.sin(an) * l], seed + i * 9 + 1), w: Math.max(0.5, w * 0.4) }); }
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && px.z[y * W + x] >= depth - 6;
  if (glow) for (const q of paths) for (let i = 0; i + 1 < q.p.length; i += 2) { const [cx, cy] = q.p[i], g = Math.round(glow * (0.5 + q.w * 0.3)); for (let v = -g; v <= g; v++) for (let u = -g; u <= g; u++) { const X = Math.round(cx) + u, Y = Math.round(cy) + v, d = Math.hypot(u, v) / g; if (d < 1 && bay(X, Y) > d + 0.35 && ok(X, Y) && !px.obj[Y * W + X]) lift(px, X, Y, 1); } }
  for (const pass of [0, 1, 2]) for (const q of paths) { const r = pass === 0 ? q.w + 1 : pass === 1 ? q.w : Math.max(0.4, q.w - 1), c = C[pass === 0 ? 1 : pass === 1 ? 2 : 3]; if (pass === 0 && q.w < 1) continue; for (let i = 0; i + 1 < q.p.length; i++) line(px, q.p[i], q.p[i + 1], (x, y) => { const R = Math.floor(r); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) if (u * u + v * v <= r * r + 0.3 && ok(x + u, y + v)) px.set(x + u, y + v, c); }); }
}
export const scr = (p: V3): P2 => { const q = project(p); return [q[0], q[1]]; };
export const far = (p: V3) => len(sub(p, CAM));
