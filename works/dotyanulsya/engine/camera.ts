import { LOOK } from '../src/look';
import { norm, type V3 } from './math';

// ——— Камера: настоящая перспектива, ближе — крупнее ———
export const W = LOOK.w;
export const H = LOOK.h;
const TH = LOOK.tilt;
const D = LOOK.dist;
const F: V3 = [0, -Math.cos(TH), -Math.sin(TH)];
const U: V3 = [0, -Math.sin(TH), Math.cos(TH)];
const TGT: V3 = LOOK.target;
export const CAM: V3 = [TGT[0] - F[0] * D, TGT[1] - F[1] * D, TGT[2] - F[2] * D];
const CX = W / 2;
const CY = LOOK.cy;
export const ZM = LOOK.zoom;
/** Точка мира → [x, y, глубина, масштаб]. */
export function project(p: V3): [number, number, number, number] {
  const vx = p[0] - CAM[0], vy = p[1] - CAM[1], vz = p[2] - CAM[2];
  const d = vx * F[0] + vy * F[1] + vz * F[2];
  const k = ZM / d;
  return [CX + vx * k, CY - (vx * U[0] + vy * U[1] + vz * U[2]) * k, d, k];
}
export function ray(sx: number, sy: number): V3 {
  const a = (sx - CX) / ZM, b = (CY - sy) / ZM;
  return norm([F[0] + a, F[1] + U[1] * b, F[2] + U[2] * b]);
}
// лучи всех точек экрана и точки земли под ними — один раз
export const RAY = new Float32Array(W * H * 3);
export const GND = new Float32Array(W * H * 2).fill(NaN);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const r = ray(x + 0.5, y + 0.5), i = y * W + x;
    RAY.set(r, i * 3);
    if (r[2] < -0.02 && y < LOOK.cut) { const t = -CAM[2] / r[2]; GND[i * 2] = CAM[0] + r[0] * t; GND[i * 2 + 1] = CAM[1] + r[1] * t; }
  }
/** Видимая полуширина земли на глубине y. */
export const halfW = (y: number) => CX / project([0, y, 0])[3];
export function groundAt(sx: number, sy: number): V3 | null {
  const r = ray(sx, sy);
  if (r[2] > -0.02) return null;
  const t = -CAM[2] / r[2];
  return [CAM[0] + r[0] * t, CAM[1] + r[1] * t, 0];
}
export const L: V3 = norm(LOOK.light);

