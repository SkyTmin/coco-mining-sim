// Сборка кадра: долина → то, что летит в небе → тела → ткань → контур → нити, искры, веки зрителя.
import { CAM, draw, H, len, mix, outlines, project, Px, shadows, ShadowMap, sub, W, type Prim, type RGB, type V3 } from '../engine/all';
import type { Body, Mode } from '../engine/frame';
import { drawMesh, type Mesh } from './mesh';
import { Place, ROUND, SHADE, type MoonFace } from './world';

export interface Thread { p: V3[]; c: RGB; slack?: number }
export interface View {
  T: number; bodies(): Body[]; meshes(): Mesh[]; proxies(): Prim[]; threads(): Thread[]; sky(px: Px): void; over(px: Px): void;
  drop: number; hill: boolean; face: MoonFace; moonAt: [number, number];
}
let place: Place | null = null;
const lay = new Px(), sm = new ShadowMap(), sm2 = new ShadowMap(), dark = new Uint8Array(W * H);
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const bs = S.bodies(), prims = bs.flatMap((b) => b.prims); sm.build([...prims.filter((p) => p.g !== 'кит'), ...S.proxies()]);
  const bodies = (to: Px) => { to.z.fill(1e9); to.obj.fill(0); bs.forEach((b, i) => b.prims.length && draw(to, b.prims, 1 + i, b.ink, sm)); };
  if (mode === 'draw') { bodies(px); return; }
  if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.obj.fill(0); place.paint(px, S.T % ROUND, S.drop, S.hill, S.face, 0, S.moonAt); S.sky(px); dark.fill(0);
  if (S.drop < 1) shadows(px, sm, SHADE, dark, place.floor, 1);
  const n = parts.length, to = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = parts[n > 1 ? (y >> 2) % n : 0], from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && p.z[i] < px.z[i]) { to[i] = from[i]; px.z[i] = p.z[i]; px.obj[i] = p.obj[i]; px.ol[i * 3] = p.ol[i * 3]; px.ol[i * 3 + 1] = p.ol[i * 3 + 1]; px.ol[i * 3 + 2] = p.ol[i * 3 + 2]; } }
  const ms = S.meshes(); if (ms.length) sm2.build(prims.filter((p) => p.g !== 'кит')); for (const m of ms) drawMesh(px, m, sm2);
  outlines(px);
  for (const t of S.threads()) for (let k = 0; k + 1 < t.p.length; k++) thread(px, t.p[k], t.p[k + 1], t.c, t.slack);
  S.over(px);
}
/** Тонкая линия с честной глубиной. */
export function thread(px: Px, a: V3, b: V3, c: RGB, slack = 3): void {
  const A = project(a), B = project(b), za = len(sub(a, CAM)), zb = len(sub(b, CAM)), n = Math.ceil(Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), 1));
  for (let i = 0; i <= n; i++) { const k = i / n, x = Math.floor(mix(A[0], B[0], k)), y = Math.floor(mix(A[1], B[1], k)); if (x < 0 || y < 0 || x >= W || y >= H || px.z[y * W + x] < mix(za, zb, k) - slack) continue; px.set(x, y, c); }
}
