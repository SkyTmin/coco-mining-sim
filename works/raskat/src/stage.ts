// Сборка кадра: буря и вершина → то, что лежит на камнях → тень → призрак рывка → Раскат → молнии и искры → осколки.
import { CAM, GND, H, paintRig, Px, RAY, Shade, W, type RGB, type Rig, type V3 } from '../engine/all';
import type { Mode } from '../engine/frame';
import { Pen } from '../engine/pen';
import { look } from './skin';
import { CALM, Place, ROUND, SHADE, type Sky } from './world';

export interface View { T: number; /** Глубина мира, на которой он сейчас. */ depth: number; heaven: Sky; scene(): Scene; effects(pens: { backdrop: Pen; under: Pen; above: Pen }): void }
export interface Scene { rig: Rig | null; front: Rig | null; form: number; white: number; over: boolean; ghost: { a: number; at: [number, number]; now: [number, number]; k: number } | null }
const INK_OUT: RGB = [5, 6, 22], GHOST: RGB = [150, 214, 255], B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Тело из молнии: в миг превращения он не белое пятно, а разряд — свет и тень остаются, краски раскаляются. */
const BOLT: RGB[] = [[74, 52, 190], [128, 98, 240], [178, 166, 255], [222, 226, 255], [255, 255, 255]];
let place: Place | null = null; const lay = new Px(), sh = new Shade(), deep = new Float32Array(W * H);
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, CALM); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(), rigs = [Q.rig, Q.front].filter((r): r is Rig => !!r); look(Q.form); sh.build(Q.rig ? [Q.rig] : []);
  const tint = Q.white > 0.02 ? (c: RGB): RGB => { const l = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2, e = BOLT[l < 26 ? 0 : l < 52 ? 1 : l < 92 ? 2 : l < 150 ? 3 : 4], w = Math.min(1, Q.white * 1.15); return [c[0] + (e[0] - c[0]) * w, c[1] + (e[1] - c[1]) * w, c[2] + (e[2] - c[2]) * w]; } : undefined;
  const bodies = (to: Px) => { to.obj.fill(0); deep.fill(1e9); rigs.forEach((r) => { to.z.fill(1e9); paintRig(to, r, 1, { out: INK_OUT, inner: 1.7 }, sh, tint); if (rigs.length > 1) for (let i = 0; i < W * H; i++) if (to.z[i] < 1e9) deep[i] = to.z[i]; }); if (rigs.length > 1) to.z.set(deep); };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND, S.heaven); const fl = place.floor, d = px.data;
  const mk = () => { const p = new Pen(px); p.floor = (i) => fl[i] === 1; const y = S.depth; p.hide = (i) => place!.deep[i] > y; return p; }, backdrop = mk(), under = mk(), above = mk();
  above.mute = true; S.effects({ backdrop, under, above }); above.mute = false; backdrop.mute = under.mute = true;
  if (Q.rig) for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  const dp = place.deep, n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], hero = () => {
    if (Q.ghost) { const g = Q.ghost; for (let y = 0; y < H; y++) { const sy = Math.round(g.now[1] + (y - g.at[1]) / g.k); if (sy < 0 || sy >= H) continue; const p = part(sy); for (let x = 0; x < W; x++) { const sx = Math.round(g.now[0] + (x - g.at[0]) / g.k), k = sy * W + sx; if (sx < 0 || sx >= W || !p.obj[k] || (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 > g.a) continue; const o = (y * W + x) * 4, l = (p.data[k * 4] + p.data[k * 4 + 1] + p.data[k * 4 + 2]) / 420; d[o] = GHOST[0] * (0.35 + l); d[o + 1] = GHOST[1] * (0.35 + l); d[o + 2] = GHOST[2] * (0.45 + l); } } }
    const to = new Uint32Array(d.buffer, d.byteOffset, W * H); for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && (dp[i] < -1e8 || p.z[i] < (dp[i] - CAM[1]) / RAY[i * 3 + 1])) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
    // свечение жил и рогов ложится на соседние точки
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (px.obj[i]) continue; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = (y + v) * W + x + u, p = part(y + v); if (p.obj[k] && p.ol[k * 3] > 150) { const o = i * 4, g = p.ol[k * 3] / 640; for (let c = 0; c < 3; c++) d[o + c] += (p.data[k * 4 + c] - d[o + c]) * g; break; } } }
  };
  if (Q.over) { S.effects({ backdrop, under, above }); hero(); } else { hero(); S.effects({ backdrop, under, above }); }
}
export type { V3 };
