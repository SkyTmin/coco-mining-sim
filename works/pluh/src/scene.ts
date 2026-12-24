// Гравюра: небо размывкой от синего к лимонному, красное солнце, волны чешуёй с пеной-когтями, гора. Ниже ватерлинии разрез моря.
import { H, type Px, W } from '../engine/all';
import { bay, fbm, hash, nz, P, pick, sat, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
export const ROUND = 4, WY = 218;
const SKY = P('#1c3888 #2c60a8 #5c9cbc #a8ccb8 #e8e4a8 #fce48c #fcc468 #f89c58'), WV = P('#14246c #1c4494 #3478b8 #78b8d0 #d0ecdc'), FOAM = P('#a8d0e0 #ecf8f0 #ffffff'), SEA = P('#5cd4b4 #2cb0b0 #1488a4 #0c6090 #0c407c #0c2860 #0c1848'), RED = P('#c01830 #ec3c30'), MNT = P('#3c4c94 #6078ac #ffffff'), RCK = P('#081440 #101c54 #1c2c6c #30448c');
/** Поверхность воды у стекла, строка экрана. */
export const line = (x: number, t: number): number => WY + 2.6 * Math.sin(Math.PI * 2 * (x / 150 + t / ROUND)) + 1.3 * Math.sin(Math.PI * 2 * (x / 61 - t / ROUND) + 1);
const HUMP: [number, number, number][] = [[-10, 214, 108], [92, 232, 74], [470, 226, 92], [380, 240, 62], [170, 246, 58], [250, 250, 54], [318, 252, 52], [40, 254, 58], [120, 260, 52], [430, 258, 56], [205, 268, 56], [290, 270, 54], [360, 268, 52]];
function waves(x: number, y: number): RGB | null { let c: RGB | null = null; HUMP.forEach(([a, b, R], i) => { const dx = x - a, dy = y - b, d = Math.hypot(dx, dy), g = Math.atan2(dy, dx), fing = R * 0.075 * Math.abs(Math.sin(g * (i < 3 ? 17 : 11) + i)) + 2, big = i < 5; if (dy > 6 || d > R + (big ? fing : 1)) return; const e = R - d; if (big && e < 5) { c = e < -fing + 2 || (e < 1.2 && e > -0.4) ? WV[0] : e < 0 ? FOAM[2] : FOAM[1]; return; } if (e < 1.6) { c = WV[0]; return; } const q = (e - (big ? 5 : 1.6)) / (big ? 13 : 10), f = q - Math.floor(q); if (big && e < 15 && Math.hypot((g * R / 7) % 1 - 0.5 + (((g * R / 7) % 1) < 0 ? 1 : 0), (e - 10) / 7) < 0.3) { c = FOAM[2]; return; } c = f < 0.12 ? WV[0] : f < 0.42 ? WV[4] : f < 0.62 ? WV[3] : pick(WV, 1.2 + sat(dy / -R), x, y, 0.4); }); return c; }
const MIST: [number, number, number, number][] = [[196, 92, 92, 7], [240, 106, 70, 6], [30, 62, 60, 6], [388, 40, 70, 7], [410, 54, 50, 6], [330, 128, 66, 6]];
export function spot(x: number, y: number, _r: V3): Spot {
  if (y >= WY + 1) { const u = (y - WY) / (H - WY), sh = Math.sin((x - (y - WY) * 0.55) / 21) + 0.6 * Math.sin((x - (y - WY) * 0.5) / 9 + 2), ry = H - 24 - 12 * fbm(x / 38, 3) - 26 * Math.max(0, Math.abs(x - W / 2) / (W / 2) - 0.6) - 5 * Math.abs(Math.sin(x / 13)); if (y > ry) return [1500, y < ry + 2 ? RCK[3] : pick(RCK, 0.4 + nz(x / 9, y / 5) * 1.8 - (y - ry) / 30, x, y, 0.3), false]; for (let i = 0; i < 9; i++) { const cx = [14, 40, 66, 384, 410, 436, 128, 300, 350][i], h = 24 + hash(i, 4) * 30, by = H - 18; if (y > by - h && y < by) { const v = (by - y) / h, br = Math.abs(((x - cx) * (1 + 0.2 * Math.sin(i)) + 60) % 9 - 4.5); if (Math.abs(x - cx) < 4 + v * 10 && br < 1.6 + 0.8 * Math.sin(y / 3 + i)) return [1450, RCK[(i & 1) + 1], false]; } } return [1500, pick(SEA, u * 6.2 + 0.1 - (sh > 0.7 ? 0.9 * (1 - u) : 0), x, y, 0.45), false]; }
  const wv = waves(x, y); if (wv) return [1400, wv, false];
  const mx = x - 306, mh = 176 - 62 * Math.exp(-Math.abs(mx) / 36) + 1.5 * Math.sin(x * 1.3); if (y > mh) return [1450, y < mh + 1.6 ? WV[0] : y < 136 + 5 * Math.abs(Math.sin(x / 4.5)) ? MNT[2] : mx < 0 ? MNT[1] : MNT[0], false];
  for (const [a, b, w, h] of MIST) { const dx = Math.max(0, Math.abs(x - a) - w + h), d = Math.hypot(dx, y - b); if (d < h) return [1460, d > h - 1.3 ? SKY[4] : FOAM[1], false]; }
  const ds = Math.hypot(x - 112, y - 78); if (ds < 46) return [1480, ds > 44.4 ? RED[0] : pick(RED, 1.9 - Math.max(0, (y - 78) / 46), x, y, 0.5), false];
  return [1500, pick(SKY, (y / 176) * 7.6 + 0.2 + (nz(x / 90, y / 3) - 0.5) * 0.5, x, y, 0.5), false];
}
const KELP: [number, number, number][] = [[24, 128, 0], [52, 92, 1.4], [424, 134, 2.2], [396, 84, 3.6], [440, 100, 4.4]], KC = P('#0c4458 #146c64 #2c9864 #78c868');
export function live(px: Px, t: number, st: Still): void {
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), u = (t / ROUND) * Math.PI * 2, put = (x: number, y: number, c: RGB) => { x = Math.round(x); y = Math.round(y); const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && !st.set[i]) d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
  // полоска между волнами и стеклом
  for (let x = 0; x < W; x++) { const l = line(x, t); for (let y = WY - 6; y < l; y++) put(x, y, y > l - 3 ? WV[3] : WV[2]); for (let y = Math.ceil(l); y < WY + 6; y++) put(x, y, SEA[0]); }
  for (const [kx, h, f] of KELP) for (let i = 0; i < h; i++) { const v = i / h, x = kx + Math.sin(u + f - v * 3) * 9 * v + 4 * Math.sin(i / 17 + f), y = H - 12 - i; for (let k = -1; k <= 1; k++) put(x + k, y, KC[k < 0 ? 2 : 0]); if (i % 12 === 5) for (const s of [-1, 1]) for (let q = 0; q < 13; q++) { const w = 2.6 * Math.sin((q / 13) * Math.PI); for (let k = -w; k <= w; k++) put(x + s * q + 1, y - q * 0.7 + k + Math.sin(u + f + q / 5) * 1.5, KC[k < -0.6 ? 3 : k < 1 ? 2 : 1]); } }
  for (let i = 0; i < 14; i++) { const v = (hash(i, 2) + t / ROUND) % 1, x = 30 + hash(i, 1) * 390 + 4 * Math.sin(v * 12 + i), y = H - 20 - v * (H - WY - 26), R = 1 + Math.floor(hash(i, 5) * 3); for (let a = 0; a < 12; a++) put(x + Math.cos(a / 1.91) * R, y + Math.sin(a / 1.91) * R, SEA[0]); if (R > 1) put(x - 1, y - 1, FOAM[2]); }
  // лодочка качается на волне
  { const a = 0.13 * Math.sin(u), bx = 270, by = 186 + 2 * Math.sin(u + 1), c = Math.cos(a), s = Math.sin(a), q = (x: number, y: number, k: RGB) => put(bx + x * c - y * s, by + x * s + y * c, k); for (let x = -15; x <= 15; x++) { const e = (Math.abs(x) / 15) ** 2.4 * 6; for (let y = -e; y < 4 - e * 0.5; y++) q(x, y, y < 1 - e ? FOAM[1] : WV[0]); } for (let y = -26; y < 0; y++) { q(1, y, WV[0]); for (let x = 2; x < 13; x++) if (y > -24 && y < -5 && x < 12 + Math.sin(y / 5 + u)) q(x, y, (y & 5) === 0 ? FOAM[0] : FOAM[2]); } }
  void bay;
}
/** Что под водой, то зеленее: пересчёт цвета с запоминанием. */
const memo = new Map<number, number>();
export function wet(c: number): number { let v = memo.get(c); if (v === undefined) { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; v = 0xff000000 | (Math.round((b * 0.74 + 46) / 6) * 6 << 16) | (Math.round((g * 0.86 + 18) / 6) * 6 << 8) | Math.round((r * 0.88) / 6) * 6; memo.set(c, v); } return v; }
export const FO = FOAM, SE = SEA;
