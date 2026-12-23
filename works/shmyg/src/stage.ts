// Сборка кадра: долина → то, что лежит на лугу → тень → забор → Шмыг → песок и искры → веки самого зрителя.
import { CAM, GND, H, hex, paintRig, Px, RAY, Shade, W, type RGB, type Rig, type V3 } from '../engine/all';
import type { Mode } from '../engine/frame';
import { Pen } from '../engine/pen';
import { look } from './skin';
import { Place, ROUND, SHADE, type MoonFace, type Toy } from './world';

export interface View { T: number; /** Глубина мира, на которой он сейчас. */ depth: number; face: MoonFace; toy: Toy; scene(): Scene; effects(pens: { backdrop: Pen; under: Pen; above: Pen }): void }
export interface Scene { rig: Rig | null; front: Rig | null; still: Rig | null; form: number; over: boolean; shadow: boolean; lids: number; zzz: number; behind: boolean; y: number }
const INK_OUT: RGB = [18, 10, 40]; let place: Place | null = null; const lay = new Px(), sh = new Shade(), deep = new Float32Array(W * H);
export function scenery(px: Px, t: number): void { place ??= new Place(); px.z.fill(1e9); place.paint(px, t); }
export function compose(S: View, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = S.scene(), rigs = (Q.behind ? [Q.rig, Q.still, Q.front] : [Q.still, Q.rig, Q.front]).filter((r): r is Rig => !!r), casts = [Q.shadow ? Q.rig : null, Q.rig ? Q.still : null].filter((r): r is Rig => !!r); look(Q.form); sh.build(casts.length ? casts : Q.rig ? [Q.rig] : []);
  const bodies = (to: Px) => { to.obj.fill(0); deep.fill(1e9); rigs.forEach((r) => { to.z.fill(1e9); paintRig(to, r, 1, { out: INK_OUT, inner: 1.7 }, sh); if (rigs.length > 1) for (let i = 0; i < W * H; i++) if (to.z[i] < 1e9) deep[i] = to.z[i]; }); if (rigs.length > 1) to.z.set(deep); };
  if (mode === 'draw') { bodies(px); return; } if (mode === 'full') { bodies(lay); parts = [lay]; }
  place ??= new Place(); px.z.fill(1e9); px.obj.fill(0); place.paint(px, S.T % ROUND, S.face, S.toy); const fr = place.front, fl = place.floor, d = px.data;
  const mk = () => { const p = new Pen(px); p.floor = (i) => fl[i] === 1; const y = S.depth; p.hide = (i) => fr[i] < 1e8 && CAM[1] + RAY[i * 3 + 1] * fr[i] > y; return p; }, backdrop = mk(), under = mk(), above = mk();
  above.mute = true; S.effects({ backdrop, under, above }); above.mute = false; backdrop.mute = under.mute = true;
  if (casts.length) for (let i = 0; i < W * H; i++) if (fl[i] && sh.hit(GND[i * 2], GND[i * 2 + 1], 0.2, 1.2)) { const o = i * 4; d[o] *= SHADE[0]; d[o + 1] *= SHADE[1]; d[o + 2] *= SHADE[2]; }
  const n = parts.length, part = (y: number) => parts[n > 1 ? (y >> 2) % n : 0], to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = part(y), from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i] && p.z[i] < fr[i]) { to[i] = from[i]; px.obj[i] = p.obj[i]; } }
  // луна на хвосте, песок и глаза чуть подсвечивают соседние точки
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (px.obj[i]) continue; for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = (y + v) * W + x + u, p = part(y + v); if (p.obj[k] && p.ol[k * 3] > 150) { const o = i * 4, g = p.ol[k * 3] / 700; for (let c = 0; c < 3; c++) d[o + c] += (p.data[k * 4 + c] - d[o + c]) * g; break; } } }
  S.effects({ backdrop, under, above }); if (Q.lids > 0.001) eyelids(px, Q.lids, Q.zzz);
}
const SKIN = hex('#140c26'), RIM = hex('#2e1c48'), LIT = hex('#5a3c78'), LASH = hex('#040208'), ZED = hex('#cfc4f4');
/** Веки самого зрителя: песок попал в глаза. Верхнее опускается, нижнее поднимается, в темноте всплывают три Z. */
function eyelids(px: Px, closed: number, zzz: number): void {
  const cy = 148, open = 1 - Math.min(1, Math.max(0, closed)), set = (x: number, y: number, c: RGB) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(x, y, c); };
  for (let x = 0; x < W; x++) {
    const n = (x - W / 2) / 260, curve = 1 - 0.34 * Math.min(1, n * n), top = Math.round(cy - open * 210 * curve), bottom = Math.round(cy + open * 165 * curve), fold = (y: number, e: number) => { const q = e - y; return q < 3 ? LIT : q < 11 ? RIM : q > 26 && q < 29 ? RIM : SKIN; };
    for (let y = 0; y < H; y++) if (open < 0.02 ? y <= cy : y < top) px.set(x, y, fold(y, top)); else if (y > bottom) px.set(x, y, fold(-y, -bottom));
    if (open > 0.02) for (let k = 0; k < 3; k++) { set(x, top + k, LASH); if (k < 2) set(x, bottom - k, LASH); }
  }
  for (let x = 6; x < W; x += 13) { const n = (x - W / 2) / 260, curve = 1 - 0.34 * Math.min(1, n * n), top = Math.round(cy - open * 210 * curve), bottom = Math.round(cy + open * 165 * curve), o = n * 0.9; for (let s = 0; s < 15; s++) { const X = Math.round(x + o * s + (n * s * s) / 18), w = s < 6 ? 2 : 1; for (let k = 0; k < w; k++) set(X + k, top + 2 + s, LASH); } if (open > 0.02) for (let s = 0; s < 7; s++) set(Math.round(x + o * s), bottom - 1 - s, LASH); }
  if (zzz > 0.01 && closed > 0.97) for (let n = 0; n < 3; n++) { const k = Math.min(1, Math.max(0, zzz * 1.6 - n * 0.3)); if (k <= 0) continue; const s = 14 + n * 9, X = Math.round(W / 2 - 58 + n * 40 + Math.sin(k * 4 + n) * 4), Y = Math.round(cy + 8 - k * 26 - n * 26), T = 3; for (let q = 0; q <= s; q++) for (let w = 0; w < T; w++) { set(X + q, Y + w, ZED); set(X + q, Y + s + w, ZED); set(X + s - q + (w >> 1), Y + q, ZED); set(X + s - q - 1, Y + q, ZED); } }
}
export type { V3 };
