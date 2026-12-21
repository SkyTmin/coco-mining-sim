// Сборка кадра: фон кругом → отражения тел в воде → тела → усы, круги на воде, искры.
import { clamp, draw, H, hex, hyp, len, mix, outlines, project, Px, ShadowMap, sub, CAM, W, type Prim, type RGB, type V3 } from '../engine/all';
import type { Body } from '../engine/frame';
import { glint, HOR, mirror, Place, tint, wave } from './world';

export interface Bod extends Body { still?: boolean }
export interface Ripple { x: number; y: number; r: number; t: number; life: number }
export interface View {
  t: number; bodies(): Bod[]; whisk(): V3[][]; ripples: Ripple[]; off(i: number): boolean; eye?: (px: Px) => void; con: number[];
  over(px: Px): void; whiskInk: RGB;
}
let place: Place | null = null;
const lay = new Px(), sm = new ShadowMap();
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, () => false); }
const RIP: RGB[] = ['#9fd0ff', '#4a86ec', '#2450c4'].map(hex);

function bodies(S: View, to: Px): void {
  to.z.fill(1e9); to.obj.fill(0);
  const bs = S.bodies(); sm.build(bs.filter((b) => !b.still).flatMap((b) => b.prims));
  bs.forEach((b, i) => { if (!b.prims.length) return; draw(to, b.prims, 1 + i, b.ink, b.still ? null : sm); const low = b.prims.filter((p: Prim) => p.c[2] - p.br < 78); if (low.length) draw(to, mirror(low), 200 + i, b.ink, null, null, 0, true); });
}
export function compose(S: View, px: Px, mode: 'full' | 'draw' | 'merge' = 'full', parts: Px[] = []): void {
  if (mode === 'draw') { bodies(S, px); return; }
  if (mode === 'full') { bodies(S, lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.t, (i) => S.off(i), S.eye, S.con);
  const n = parts.length, to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), of = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], D = px.data;
  // отражение
  for (let y = HOR + 1; y < H; y++) { const p = of(y), dx = wave(y, S.t); for (let x = 0; x < W; x++) { const X = x - dx; if (X < 0 || X >= W) continue; const s = y * W + X; if (p.obj[s] < 200) continue; const i = y * W + x; if (px.z[i] < 1e8 || glint(x, y, S.t)) continue; const v = tint(p.data[s * 4], p.data[s * 4 + 1], p.data[s * 4 + 2]); D[i * 4] = v[0]; D[i * 4 + 1] = v[1]; D[i * 4 + 2] = v[2]; } }
  for (const r of S.ripples) ripple(px, r);
  for (let y = 0; y < H; y++) { const p = of(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && p.obj[i] < 200 && p.z[i] < px.z[i]) { to[i] = from[i]; px.z[i] = p.z[i]; px.obj[i] = p.obj[i]; px.ol[i * 3] = p.ol[i * 3]; px.ol[i * 3 + 1] = p.ol[i * 3 + 1]; px.ol[i * 3 + 2] = p.ol[i * 3 + 2]; } }
  outlines(px);
  for (const w of S.whisk()) for (let k = 0; k + 1 < w.length; k++) thread(px, w[k], w[k + 1], S.whiskInk);
  S.over(px);
}
/** Тонкая линия с честной глубиной. */
export function thread(px: Px, a: V3, b: V3, c: RGB, slack = 3): void {
  const A = project(a), B = project(b), za = len(sub(a, CAM)), zb = len(sub(b, CAM)), n = Math.ceil(Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), 1));
  for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(mix(A[0], B[0], k)), y = Math.round(mix(A[1], B[1], k)); if (x < 0 || y < 0 || x >= W || y >= H || px.z[y * W + x] < mix(za, zb, k) - slack) continue; px.set(x, y, c); }
}
function ripple(px: Px, r: Ripple): void {
  const k = r.t / r.life; if (k >= 1 || k < 0) return;
  for (const [f, c0] of [[1, 0], [0.62, 1]] as const) {
    const R = r.r * Math.sqrt(k) * f, q = project([r.x, r.y, 0]), n = Math.ceil(R * q[3] * 5) + 6, c = RIP[clamp(c0 + Math.floor(k * 2.4), 0, 2)];
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; if (k > 0.55 && Math.sin(a * 7 + r.x) > 1.3 - k) continue; const p = project([r.x + Math.cos(a) * R, r.y + Math.sin(a) * R, 0]), x = Math.round(p[0]), y = Math.round(p[1]); if (y <= HOR || x < 0 || x >= W || y >= H || px.z[y * W + x] < 1e8) continue; px.set(x, y, c); }
  }
}
void hyp;
