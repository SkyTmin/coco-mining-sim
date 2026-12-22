// Цвета и два слоя краски: сверху чёрный лак в трещинах, под ним разноцветная картина. Сеть трещин и лоскуты считаются по месту на грани.
import { clamp, hex, hyp, type Ramp, type RGB } from '../engine/all';
export const R = (...a: string[]): Ramp => a.map(hex);
export const INK = hex('#0d0812');
export const BLACK = R('#08060e', '#130e1c', '#1f172c', '#382b4e', '#6f5c8e'), RED = R('#7a1030', '#b81a2c', '#e23428', '#ff6a44', '#ffc09a'), YEL = R('#a8501a', '#dc8a1c', '#f8bc28', '#ffe06a', '#fffbd0'), BLUE = R('#141a5c', '#1c3298', '#2c58d0', '#5c92f4', '#c4e0ff'), CREAM = R('#a994bc', '#e8dcdc', '#f6ecd8', '#fffaec', '#ffffff'), GREEN = R('#0e4a48', '#16785a', '#34a860', '#84d878', '#e0ffc8'), PINK = R('#8a2466', '#cc4484', '#f47aa4', '#ffb4c4', '#fff0f0');
const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Расстояние до ближайшей границы клеток и номер клетки. */
export function cells(x: number, y: number, z: number, s: number): [number, number] {
  const u = x / z, v = y / z, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const d = hyp(i + m + 0.1 + 0.8 * h2(i + m, j + n, s) - u, j + n + 0.1 + 0.8 * h2(i + m, j + n, s + 9) - v); if (d < a) { b = a; a = d; id = h2(i + m, j + n, s + 5); } else if (d < b) b = d; }
  return [(b - a) * z, id];
}
/** Картина под краской: острые плоскости внахлёст, как у кубофутуристов. x, y — место на грани, −52…52. */
const MIX = [PINK, YEL, BLUE, GREEN, RED, CREAM, YEL, PINK, GREEN, BLUE];
export function under(x: number, y: number, s: number): Ramp {
  const a = s * 1.7, c = Math.cos(a), d = Math.sin(a), u = x * c - y * d, v = x * d + y * c; // каждая грань повёрнута по-своему
  if (hyp(u - 16, v + 10) < 17) return hyp(u - 16, v + 10) < 9 ? RED : u > 16 ? CREAM : YEL;
  if (Math.abs(u + v * 0.5 + 20) < 5) return CREAM; if (Math.abs(u * 0.3 - v + 24) < 3.4) return BLACK;
  const k = Math.floor((u + v * 0.35 + 90) / 23), m = Math.floor((v - u * 0.5 + 90 + k * 9) / 31);
  return MIX[Math.floor(h2(k, m, s) * MIX.length)];
}
/** Чёрный лак. glow 0…1 — насколько цвет ломится наружу; null — здесь сплошная чернота. */
export function crack(x: number, y: number, s: number, glow: number): Ramp | null {
  const far = s !== 1; if (far && glow < 0.3) glow = Math.min(glow, 0.05);
  const [a] = cells(x + Math.sin(y * 0.21) * 1.6, y + Math.sin(x * 0.17) * 1.6, far ? 33 : 21, s), [b, id] = cells(x, y, 9.5, s + 3), w = (far ? 1.5 : 0.75) + glow * 1.7;
  if (a < w) return glow > 0.06 || h2(Math.floor(x / 7), Math.floor(y / 7), s) > 0.55 ? under(x, y, s) : DIM;
  if (!far && b < 0.5 + glow * 0.7 && id > 0.5 - glow * 0.4) return glow > 0.3 ? under(x, y, s) : DIM;
  return null;
}
const DIM = R('#1c1428', '#352944', '#51425c', '#6e5c74');
export const lit = (r: Ramp): RGB => r[3];
export const c01 = (v: number) => clamp(v);
