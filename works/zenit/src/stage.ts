// Сборка кадра: небо и площадка → то, что лежит на камне → тень → Зенит → свет, огонь и искры.
import { CAM, GND, H, paintRig, RAY, Px, Shade, W, type RGB, type Rig, type V3 } from '../engine/all';
import type { Mode } from '../engine/frame';
import { Pen } from '../engine/pen';
import { INK, look } from './skin';
import { CALM, Place, ROUND, SHADE, type Sky } from './world';

export interface View { T: number; /** Глубина мира, на которой он сейчас. */ depth: number; heaven: Sky; scene(): Scene; effects(pens: { backdrop: Pen; under: Pen; above: Pen }): void }
export interface Scene { rig: Rig | null; form: number; heat: number; t: number; white: number; over: boolean; shadow: boolean }
const HOT: RGB[] = [[150, 40, 20], [236, 110, 24], [255, 190, 70], [255, 236, 170], [255, 255, 255]];
let place: Place | null = null; const lay = new Px(), sh = new Shade();
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, CALM); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(); look(Q.form, Q.heat, Q.t); sh.build(Q.rig ? [Q.rig] : []);
  const tint = Q.white > 0.02 ? (c: RGB): RGB => { const l = c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2, e = HOT[l < 26 ? 0 : l < 60 ? 1 : l < 110 ? 2 : l < 170 ? 3 : 4], w = Math.min(1, Q.white); return [c[0] + (e[0] - c[0]) * w, c[1] + (e[1] - c[1]) * w, c[2] + (e[2] - c[2]) * w]; } : undefined;
  const bodies = (to: Px) => { to.obj.fill(0); if (Q.rig) { to.z.fill(1e9); paintRig(to, Q.rig, 1, { out: INK, inner: 1.7 }, sh, tint); } };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND, S.heaven); const fl = place.floor, d = px.data;
  const mk = () => { const p = new Pen(px); p.floor = (i) => fl[i] === 1; const y = S.depth; p.hide = (i) => place!.deep[i] > y; return p; }, backdrop = mk(), under = mk(), above = mk();
  above.mute = true; S.effects({ backdrop, under, above }); above.mute = false; backdrop.mute = under.mute = true;
  if (Q.rig && Q.shadow) for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  const dp = place.deep, n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], hero = () => {
    const to = new Uint32Array(d.buffer, d.byteOffset, W * H); for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && (dp[i] < -1e8 || p.z[i] < (dp[i] - CAM[1]) / RAY[i * 3 + 1])) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
    // светится: жемчужина, корона, стёкла — свет ложится на соседние точки
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (px.obj[i]) continue; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = (y + v) * W + x + u, p = part(y + v); if (p.obj[k] && p.ol[k * 3] > 150) { const o = i * 4, g = p.ol[k * 3] / 640; for (let c = 0; c < 3; c++) d[o + c] += (p.data[k * 4 + c] - d[o + c]) * g; break; } } }
  };
  if (Q.over) { S.effects({ backdrop, under, above }); hero(); } else { hero(); S.effects({ backdrop, under, above }); }
}
export type { V3 };
