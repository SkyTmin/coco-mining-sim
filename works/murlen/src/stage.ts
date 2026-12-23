// Сборка кадра: шатёр → ночь и свет прожектора → тени → вещи фокуса и Мурлен (общая глубина) → искры.
import { CAM, GND, H, paintRig, RAY, Px, Shade, W, type RGB, type Rig, type V3 } from '../engine/all';
import type { Mode } from '../engine/frame';
import { Pen } from '../engine/pen';
import { dusk } from './fx';
import { look } from './skin';
import { FEET, Place, ROUND, SHADE } from './world';

export interface View { T: number; depth: number; scene(): Scene; effects(pens: { backdrop: Pen; under: Pen; above: Pen }): void }
export interface Scene { rig: Rig | null; still: Rig; form: number; more: Rig[] }
const INK_OUT: RGB = [16, 6, 28]; let place: Place | null = null; const lay = new Px(), sh = new Shade();
/** Шатёр по кругу: 0 — вечер, 1 — ночь второй формы. */
export function scenery(px: Px, t: number, k = 0): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t); if (k) dusk(new Pen(px), FEET, 1, t % ROUND); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(), rigs = [...Q.more, Q.still, Q.rig].filter((r): r is Rig => !!r); look(Q.form, S.T); sh.build(rigs);
  const bodies = (to: Px) => { to.obj.fill(0); to.z.fill(1e9); for (const r of rigs) paintRig(to, r, 1, { out: INK_OUT, inner: 1.7 }, sh); };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND); const fl = place.floor, fr = place.front, d = px.data;
  const mk = () => { const p = new Pen(px); p.floor = (i) => fl[i] === 1; const y = S.depth; p.hide = (i) => fr[i] < 1e8 && CAM[1] + RAY[i * 3 + 1] * fr[i] > y; return p; }, backdrop = mk(), under = mk(), above = mk();
  above.mute = true; S.effects({ backdrop, under, above }); above.mute = false; backdrop.mute = under.mute = true;
  for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  const n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && p.z[i] < fr[i]) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
  // звезда на палочке, глаза и лунный мех чуть подсвечивают соседние точки
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (px.obj[i]) continue; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = (y + v) * W + x + u, p = part(y + v); if (p.obj[k] && p.ol[k * 3] > 150) { const o = i * 4, g = p.ol[k * 3] / 700; for (let c = 0; c < 3; c++) d[o + c] += (p.data[k * 4 + c] - d[o + c]) * g; break; } } }
  S.effects({ backdrop, under, above });
}
export type { V3 };
