// Рассвет, как на афише: облака кудрями с обводкой, крыши слоями, в окнах гаснет свет. Где висело солнце, остаётся дырка с гвоздиком.
import { tint } from '../engine/palette';
import { H, project, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { bay, fbm, hash, mix, nz, P, pick, S, sat, type RGB, type Spot, type V3 } from './kit';
import { sticks } from './nest';
import type { Still } from './show';
export const ROUND = 4;
const SKY = P('пион2 пион2.5 пион3 пион3.5 пион4 коралл4.3 янтарь4.6 золото5'), CL = P('пион3 пион4 пион4.6 пион5 кость5'), R1 = P('пион3 пион3.6 коралл4'), R2 = P('пион1.8 пион2.2 пион3 пион4'), R3 = P('пион0.8 пион1.2 пион1.8 пион2.6'), LIT: RGB = tint('золото4');
export const SUNP: V3 = [24.5, -16, 58.5], Q0 = project([SUNP[0] * S, SUNP[1] * S, SUNP[2] * S]), HOLE = { x: Math.round(Q0[0]), y: Math.round(Q0[1]) };
/** Облако-завиток: круги с обводкой, внутри спираль. */
const PUFFS: [number, number, number][] = [[24, 118, 26], [58, 104, 20], [-4, 138, 24], [84, 124, 17], [42, 134, 22], [350, 226, 24], [386, 210, 30], [322, 238, 16], [404, 240, 22], [300, 40, 15], [326, 30, 20], [352, 42, 16], [30, 258, 18], [56, 268, 13], [4, 270, 20]];
function cloud(x: number, y: number): RGB | null { let c: RGB | null = null; for (let i = 0; i < PUFFS.length; i++) { const [a, b, R] = PUFFS[i], dx = x - a, dy = y - b, d = Math.hypot(dx, dy); if (d > R || y > b + R * 0.52) continue; const g = Math.atan2(dy, dx), sp = (d / R) * 2.1 - g / (Math.PI * 2) + i * 0.3, f = sp - Math.floor(sp); c = d > R - 1.8 ? CL[0] : y > b + R * 0.52 - 2 ? CL[1] : f < 0.16 && d > R * 0.16 ? CL[1] : pick(CL, 3.5 - (dy / R) * 1.4 - (dx < 0 ? 0.5 : 0), x, y, 0.4); } return c; }
interface Hs { x: number; w: number; h: number; k: number }
const row = (n: number, s: number, y: number, dh: number): Hs[] => Array.from({ length: n }, (_, i) => ({ x: (i + (hash(i, s) - 0.5) * 0.4) * (W / (n - 1)) - 12, w: (W / (n - 1)) * (0.62 + hash(i, s + 1) * 0.24), h: y - hash(i, s + 2) * dh, k: Math.floor(hash(i, s + 3) * 4) }));
const A1 = row(13, 3, 344, 56), A2 = row(9, 13, 384, 62), A3 = row(6, 27, 432, 60);
export const smoke: V3[] = [];
function roofs(x: number, y: number, A: Hs[], R: RGB[], lit: number, win: number): RGB | null { let c: RGB | null = null; for (let i = 0; i < A.length; i++) { const q = A[i], u = (x - q.x) / q.w, sl = q.k === 0 ? 26 * (1 - Math.abs(u) * 2) : q.k === 1 ? 15 * Math.sqrt(Math.max(0, 1 - 4 * u * u)) + (Math.abs(u) < 0.05 ? 16 : 0) : q.k === 2 ? 12 - Math.abs(u) * 6 : 18 * Math.min(1, (0.5 - Math.abs(u)) * 5), ch = Math.abs(u - 0.27) < 0.075 && y > q.h - 26 && q.k !== 1; if (Math.abs(u) > 0.5) continue; if (y < q.h - sl && !ch) continue; const roof = y < q.h; let v = roof ? 1.1 + (u > 0 ? 1 : 0) + (((y - q.h) & 3) === 0 ? -0.5 : 0) : 0.35 + (u > 0.36 ? 0.8 : 0); if (roof && y < q.h - sl + 1.6) v = R.length - 0.6; if (ch && roof) v = y < q.h - 23 ? 2.2 : 0.8; if (!roof && win) { const wx = ((x - q.x + q.w) % 11) - 3, wy = (y - q.h) % 15 - 5, id = Math.floor((x - q.x + q.w) / 11) * 7 + Math.floor((y - q.h) / 15) * 3 + i; if (wx >= 0 && wx < 4 && wy >= 0 && wy < 6 && Math.abs(u) < 0.42) return hash(id, 5) < lit ? LIT : R[2]; } c = pick(R, v, x, y, 0.35); } return c; }
export function spot(x: number, y: number, _r: V3): Spot {
  const dh = Math.hypot(x - HOLE.x, y - HOLE.y); if (dh < 44) { const e = 42 + 0.6 * Math.sin(Math.atan2(y - HOLE.y, x - HOLE.x) * 7); if (dh < e) { const dx = x - HOLE.x, dy = y - HOLE.y; if (Math.hypot(dx, dy) < 3.4) return [1500, dx + dy < -1 ? [255, 255, 255] : tint('камень4'), false]; if (dx > 0 && dx < 9 && Math.abs(dy - dx * 0.8) < 1.6) return [1500, tint('пион0'), false]; return [1500, pick(P('пион1 пион1.5 пион2'), 1.0 + fbm(x / 9, y / 9) * 1.6 + (dh > e - 3 ? -1 : 0), x, y, 0.4), false]; } if (dh < e + 1.6) return [1500, SKY[7], false]; }
  const a3 = roofs(x, y, A3, R3, 0.4, 1); if (a3) return [1200, a3, false]; const a2 = roofs(x, y, A2, R2, 0.28, 1); if (a2) return [1300, a2, false]; const a1 = roofs(x, y, A1, R1, 0, 0); if (a1) return [1400, a1, false];
  const c = cloud(x, y); if (c) return [1450, c, false]; const g = Math.atan2(y - HOLE.y, x - HOLE.x), ray = Math.sin(g * 16) > 0.1 ? 0.55 : 0, near = Math.exp(-dh / 120); return [1500, pick(SKY, (y / 350) * 6.6 + near * 1.7 + ray * (0.6 + near) + nz(x / 40, y / 8) * 0.5 - 0.4, x, y, 0.45), false];
}
export const props = (r: Rig): void => { sticks(r); };
const CH: [number, number][] = [[62, 330], [318, 322], [150, 292]];
/** По кругу: дымки из труб, окна мигают, далёкие птицы. */
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), put = (x: number, y: number, c: RGB) => { x = Math.floor(x); y = Math.floor(y); const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !st.set[i]) d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
  for (const [cx, cy] of CH) for (let i = 0; i < 8; i++) { const u = ((i + (t / ROUND) * 2) % 8) / 8, R = 2.5 + u * 8, X = cx + u * 26 + 4 * Math.sin(u * 9 + cx), Y = cy - u * 74; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = (x * x + y * y) / (R * R); if (q > 1 || (u > 0.45 && bay(Math.floor(X + x), Math.floor(Y + y)) < (u - 0.45) * 1.9)) continue; put(X + x, Y + y, x - y > R * 0.5 ? CL[4] : x - y > -R * 0.4 ? CL[3] : CL[2]); } }
  for (let i = 0; i < 4; i++) { const u = (t / ROUND) * Math.PI * 2, x = 120 + i * 13 + 4 * Math.sin(u + i), y = 60 + ((i * 7) % 12) + 3 * Math.cos(u + i), f = Math.sin(u * 4 + i * 1.7) * 2.4; for (let k = -4; k <= 4; k++) put(x + k, y - Math.abs(k) * 0.25 * f + (Math.abs(k) > 2 ? 1 : 0), tint('пион1.5')); }
  void mix; void sat;
}
