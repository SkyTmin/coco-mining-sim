// Сборка кадра: каньон → то, что лежит на карнизе → тень → пантера, камни и мотылёк (общая глубина) → пыль и свет.
import { GND, H, paintRig, Px, Shade, W, type RGB, type Rig } from '../engine/all';
import type { Mode } from '../engine/frame';
import type { Layer } from './fx';
import { look } from './skin';
import { Place, ROUND, SHADE } from './world';

export interface View { T: number; scene(): Scene; effects(px: Px, layer: Layer): void }
export interface Scene { rigs: Rig[]; form: number; hum: number }
const OUT: RGB = [9, 4, 22]; let place: Place | null = null; const lay = new Px(), sh = new Shade();
/** Каньон по кругу: 0 — закат, 1 — вторая форма. */
export function scenery(px: Px, t: number, k = 0): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t, k); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(); look(Q.form, Q.hum, S.T % ROUND); sh.build(Q.rigs);
  const bodies = (to: Px) => { to.obj.fill(0); to.z.fill(1e9); for (const r of Q.rigs) paintRig(to, r, 1, { out: OUT, inner: 1.7 }, sh); };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND, Q.form); const fl = place.floor, fr = place.front, d = px.data;
  S.effects(px, 'back'); S.effects(px, 'floor');
  for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  const n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && p.z[i] < fr[i]) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
  // трещины, глаза и кольца подсвечивают соседние точки
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (px.obj[i]) continue; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = (y + v) * W + x + u, p = part(y + v); if (p.obj[k] && px.obj[k] && p.ol[k * 3] > 150) { const o = i * 4, g = p.ol[k * 3] / 700; for (let c = 0; c < 3; c++) d[o + c] += (p.data[k * 4 + c] - d[o + c]) * g; break; } } }
  S.effects(px, 'top');
}
