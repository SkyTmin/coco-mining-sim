// Рама «Чёрного квадрата»: красный угол избы. На выставке 1915 года картину повесили под потолок, в угол, где в домах было самое почётное место. Сруб, резной верх с солнцем и вышитое полотенце. Знаков веры нет.
import { clamp, hex, hyp, type Dec, type Prim, type RGB, type V3 } from '../engine/all';
import { box2, cone, ell, FR, R, shape, slab } from './kit';
const LOG = R('#4a1c24', '#8c3c28', '#c86c30', '#f0a850', '#ffe0a0'), CUT = R('#8c4c2c', '#d08c48', '#f4c878', '#fff0b8', '#ffffff'), PINE = R('#5c2430', '#a8502c', '#e08c3c', '#fcc868', '#fff0c0'), LIN = R('#8c84b0', '#c8c4dc', '#f4f0ec', '#ffffff', '#ffffff'), RED = hex('#d42434'), REDD = hex('#8c1434'), MOSS = R('#1c3c34', '#2c6440', '#549848', '#98c860');
export const ink: RGB = hex('#1c0c18'), opening = { w: 320, h: 320 };
const n = (x: number, s: number) => { const v = Math.sin(x * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Бревно: прожилки вдоль, сучки. */
const bark = (ax: 0 | 2, s: number): Dec => (_q, _n, p) => { const a = p[ax], b = p[2 - ax], w = b + Math.sin(a * 0.045 + s) * 2.4; for (let k = 0; k < 4; k++) { const c = (n(k, s) - 0.5) * 330, d = (n(k + 9, s) - 0.5) * 12, e = hyp((a - c) * 0.55, w - Math.round(w / 400) * 400 - (ax ? Math.sign(b) * 176 : Math.sign(b) * 176) - d); if (e < 2.1) return LOG[0]; if (e < 4.4 && e > 3.4) return LOG[1]; } return Math.abs(((w * 0.5 + 400) % 4) - 2) < 0.34 && n(Math.floor(a / 23), Math.floor(w / 8) + s) > 0.4 ? LOG[1] : null; };
/** Спил: годовые кольца. */
const rings: Dec = (q) => { const d = hyp(q[1] + 1.5, q[2] - 1); return d > 14 ? LOG[1] : Math.abs((d % 4.4) - 2.2) < 0.75 ? CUT[0] : null; };
// вышивка по клеточкам: ромбы, ёлочки, кони
const HORSE = ['0110000', '1110000', '0111110', '0111111', '0101010', '0101010'];
const stitch = (x: number, y: number): RGB | null => {
  const i = Math.round(x / 2.2), j = Math.floor(y / 2.2); if (j < 1) return null; if (j === 2 || j === 3 || j === 21 || j === 22 || j === 33) return RED;
  if (j > 4 && j < 20) { const v = Math.abs(j - 12), u = Math.abs((((i + 6) % 13) + 13) % 13 - 6); if (u + v === 6 || u + v < 3) return RED; if (u + v === 8) return REDD; return null; }
  if (j > 23 && j < 31) { const r = HORSE[j - 24], u = i < 0 ? -i - 2 : i - 2; return r && u >= 0 && r[6 - u] === '1' ? RED : null; }
  return null;
};
export function prims(t: number): Prim[] {
  const o: Prim[] = [], tau = Math.PI * 2;
  // сруб: боковые брёвна, поверх них верхнее и нижнее с торцами наружу
  for (const s of [1, -1]) o.push(cone([s * 176, 0, -196], [s * 176, 0, 192], 17, 17, LOG, 0, bark(2, s + 3)));
  for (const s of [1, -1]) { o.push(cone([-212, 9, s * 176], [212, 9, s * 176], 18, 18, LOG, 0, bark(0, s + 7))); }
  for (const s of [1, -1]) for (const v of [1, -1]) { const c: V3 = [s * 176, 22, v * 176]; o.push(slab(c, FR, 22, (x, z) => hyp(x, z) - 16.5, 9, CUT, rings, 2)); for (let k = 0; k < 5; k++) o.push(ell([s * (158 - k * 1.5) + (n(k, s + v) - 0.5) * 4, 11, v * (158 - n(k, s * 2 + v) * 5) - v * 0], FR, [4.4, 5, 3.4], MOSS, 2)); }
  // тонкая светлая кромка у самой картины
  o.push(shape([0, 0, 0], FR, 250, (f, x, z) => { const a = Math.abs(box2(161, 161)(x, z)) - 2.4, b = Math.abs(f - 8) - 4; return Math.max(a, b); }, PINE));
  // резной верх: доска с солнцем и волной по краю
  const top = (x: number, z: number) => { const u = Math.abs(x), roof = 254 - 0.44 * Math.pow(u, 1.06) + Math.abs(Math.sin(u * 0.105)) * 5.5; return Math.max((z - roof) * 0.72, 186 - z, u - 128); };
  o.push(shape([0, 0, 206], FR, 150, (f, x, z) => { const Z = z + 206, d = top(x, Z), h = 6 + (d > -5 ? 2.4 : 0); return Math.max(d, Math.abs(f) - h) * 0.8; }, PINE, (q) => { const x = q[1], z = q[2] + 206, d = top(x, z); if (Math.abs(d + 5) < 0.9) return PINE[0]; const u = Math.abs(x), r = hyp(x, z - 194); if (r > 21 && r < 42 && z > 194) { const a = Math.atan2(z - 194, x) / Math.PI * 11; if (Math.abs(a - Math.round(a)) < 0.3 - (r - 21) * 0.008) return RED; } if (u > 42 && u < 108 && d < -8) { const c = ((u - 42) % 22) - 11, y = z - 200 + (u - 42) * 0.06; if (Math.abs(c) + Math.abs(y) < 6) return Math.abs(c) + Math.abs(y) < 2.6 ? CUT[3] : RED; } return null; }));
  o.push(shape([0, 8, 194], FR, 24, (f, x, z) => Math.max(hyp(x, z, f * 1.7) - 17, -z) * 0.8, R('#a83020', '#e86428', '#ffb038', '#ffe880', '#ffffff'), (q) => (Math.abs(hyp(q[1], q[2]) - 11) < 0.8 ? PINE[0] : null)));
  // полотенце: лежит на верхнем бревне за резной доской, концы свисают и чуть качаются
  for (const s of [1, -1]) {
    const wave = (z: number, x: number) => { const k = clamp((170 - z) / 230); return Math.sin(x * 0.24 + z * 0.012) * (1.2 + k * 1.6) + Math.sin(tau * t + s + k * 2.2) * 4 * k; }, sw = (z: number) => Math.sin(tau * t + (s > 0 ? 0 : 1.3) - clamp((170 - z) / 230) * 1.5) * 4.5 * clamp((170 - z) / 230) ** 1.4;
    o.push(shape([s * 181, 27, 72], FR, 150, (f, x, z) => { const Z = z + 72, w = 24 + clamp((Z - 100) / 95) * -5, X = x - sw(Z); const over = Z > 176 ? (Z - 176) ** 2 / 26 : 0; const d = Math.abs(f - wave(Z, X) + over) - 1.7, e = Math.max(Math.abs(X) - w, Z - 196, -58 - Z); return Math.max(d, e) * 0.62; }, LIN, (q) => { const Z = q[2] + 72, X = q[1] - sw(Z); if (Math.abs(X) > 21.2 && Z < 150) return RED; return stitch(X, Z + 52) ?? (Z > 96 && Z < 118 && Math.abs(((X + 60) % 12) - 6) + Math.abs(Z - 107) < 4 ? RED : null); }));
    for (let k = -7; k <= 7; k++) { const x = s * 181 + k * 3.2 + sw(-58), y = 27 + wave(-58, k * 3.2); o.push(cone([x, y, -57], [x + Math.sin(tau * t + k * 0.5 + s) * 1.8 + sw(-58) * 0.2, y, -72 - (k & 1) * 2], 1.3, 1, k % 3 ? LIN : R('#8c1434', '#d42434', '#f04848', '#ff9080'))); }
  }
  return o;
}
