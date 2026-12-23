// Сборка кадра: кухня с её глубиной → коврик и лужа → тени → герои и живые вещи → дым и звёзды. Герой честно заходит
// за стол, печь и бочку: точки кухни уже знают, как далеко они от зрителя.
import { H, paintRig, project, Px, Shade, W, type RGB, type Rig, type V3 } from '../engine/all';
import type { Mode } from '../engine/frame';
import type { Layer } from './fx';
import { INK } from './skin';
import { dusk, Place, ROUND, SHADE } from './world';

export interface View { T: number; scene(): Scene; effects(px: Px, layer: Layer, pl: Place, k: number): void }
/** rigs стоят в кухне, front перед ними (дверь, что прижала рыцаря), glass — прямо на стекле картины. k — вечер. */
export interface Scene { rigs: Rig[]; front: Rig[]; glass: Rig[]; k: number }
let place: Place | null = null; const lay = new Px(), sh = new Shade();
/** Кухня по кругу: 0 — утро, 1 — вечер второй формы. */
export function scenery(px: Px, t: number, k = 0): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, k); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(), pl = (place ??= new Place()), k = Q.k; sh.build([...Q.rigs, ...Q.front]);
  const tint = k > 0.01 ? (c: RGB, p: V3, g: number): RGB => { const q = project(p), n = dusk(c, p, g, 1, q[0] | 0, q[1] | 0); return k > 0.99 ? n : [c[0] + (n[0] - c[0]) * k, c[1] + (n[1] - c[1]) * k, c[2] + (n[2] - c[2]) * k]; } : undefined, ink = { out: INK, inner: 1.7 };
  const bodies = (to: Px) => { to.obj.fill(0); to.z.set(pl.z); for (const r of Q.rigs) paintRig(to, r, 1, ink, sh, tint); if (Q.front.length) { to.z.set(pl.z); for (const r of Q.front) paintRig(to, r, 1, ink, sh, tint); } for (const r of Q.glass) { to.z.fill(1e9); paintRig(to, r, 1, ink, null, tint); } };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  px.z.set(pl.z); px.obj.fill(0); pl.paint(px, S.T % ROUND, k); const d = px.data, P = pl.pos;
  S.effects(px, 'floor', pl, k);
  for (let i = 0; i < W * H; i++) if (!pl.shut[i] && sh.hit(P[i * 3], P[i * 3 + 1] + 0.3, P[i * 3 + 2] + 0.3, 1.8)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  S.effects(px, 'under', pl, k);
  const n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
  S.effects(px, 'top', pl, k);
}
