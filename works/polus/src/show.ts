// Сборка кадра: неподвижная сцена считается один раз, потом живой фон → тени героев → герои → то, что поверх всего.
import { add, CAM, H, mapRig, paintRig, Px, RAY, Rig, Shade, solids, W, type Prim, type RGB, type V3 } from '../engine/all';
import type { Body, Life, Mode } from '../engine/frame';
import { S, type Spot } from './kit';
export interface Set { spot(x: number, y: number, r: V3): Spot; rig?: (r: Rig) => void; ink: RGB; shade: RGB; inner?: number; /** Шевелится сам по кругу: вода, снег. p — точка сцены (единицы лепки). */ live?(px: Px, t: number, st: Still): void }
export interface Still { rgb: Uint32Array; z: Float32Array; pos: Float32Array; shut: Uint8Array; set: Uint8Array }
export interface Show extends Life { rigs(): Rig[]; under?(px: Px, st: Still): void; over?(px: Px, st: Still): void }
const world = (r: Rig) => { mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S); return r; }, sh = new Shade(), lay = new Px();
let st: Still | null = null;
export function still(C: Set): Still {
  if (st) return st; const px = new Px(), r = new Rig(), k = new Shade(), D = px.data; C.rig?.(r); world(r); k.build([r]); const n = W * H; st = { rgb: new Uint32Array(n), z: new Float32Array(n), pos: new Float32Array(n * 3), shut: new Uint8Array(n), set: new Uint8Array(n) }; px.obj.fill(0);
  for (let i = 0; i < n; i++) { const q: V3 = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]]; let [t, c, on] = C.spot(i % W, (i / W) | 0, q); px.z[i] = t * S; if (!on) st.shut[i] = 1; else { const p = add(CAM, q, t * S); if (k.hit(p[0], p[1] + 0.3, p[2] + 0.3, 1.8)) { c = [c[0] * C.shade[0], c[1] * C.shade[1], c[2] * C.shade[2]]; st.shut[i] = 1; } } D.set([c[0], c[1], c[2], 255], i * 4); }
  if (r.size) paintRig(px, r, 1, { out: C.ink, inner: C.inner ?? 1.7 }, k); st.rgb.set(new Uint32Array(D.buffer, D.byteOffset, n)); st.z.set(px.z);
  for (let i = 0; i < n; i++) { if (px.obj[i]) { st.set[i] = 1; st.shut[i] = 0; } st.pos.set(add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], px.z[i]), i * 3); } return st;
}
/** Сцена без героев в секунду t — она же фон записи для Roblox. */
export function scenery(C: Set, px: Px, t: number): void { const s = still(C); new Uint32Array(px.data.buffer, px.data.byteOffset, W * H).set(s.rgb); px.z.set(s.z); px.obj.fill(0); C.live?.(px, t, s); }
export function compose(C: Set, sec: number, A: Show, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  const Q = A.rigs().map(world), s = still(C), bodies = (to: Px) => { to.obj.fill(0); to.z.set(s.z); Q.forEach((r) => paintRig(to, r, 1, { out: C.ink, inner: C.inner ?? 1.7 }, sh)); }; sh.build(Q);
  if (mode === 'draw') return bodies(px); if (mode === 'full') { bodies(lay); parts = [lay]; }
  scenery(C, px, ((A.T % sec) + sec) % sec); const d = px.data, P = s.pos;
  for (let i = 0; i < W * H; i++) if (!s.shut[i] && sh.hit(P[i * 3], P[i * 3 + 1] + 0.3, P[i * 3 + 2] + 0.3, 1.8)) { const o = i * 4; d[o] *= C.shade[0]; d[o + 1] *= C.shade[1]; d[o + 2] *= C.shade[2]; }
  A.under?.(px, s); const n = parts.length, to = new Uint32Array(d.buffer, d.byteOffset, W * H);
  for (let y = 0; y < H; y++) { const p = parts[n > 1 ? (y >> 2) % n : 0], from = new Uint32Array(p.data.buffer, p.data.byteOffset, W * H); for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) { to[i] = from[i]; px.obj[i] = p.obj[i]; px.z[i] = p.z[i]; } }
  A.over?.(px, s);
}
/** Тела для проверки: имя части → группа (null — не проверять). */
export const bodiesOf = (rigs: Rig[], ink: RGB, name: (t: string) => string | null): Body[] => rigs.map((r) => ({ ink, prims: solids(world(r), name) as Prim[] }));
/** Лист для проверки: только шары, капсулы и «плоть». */
export const thin = (): Rig => { const r = new Rig(); r.thin = true; return r; };
