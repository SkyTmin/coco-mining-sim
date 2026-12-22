// Краски: выветренный песчаник и то, какой статуя была раскрашенной.
import { hex, hyp, mix, type Ramp } from '../engine/all';
export const R = (...a: string[]): Ramp => a.map(hex);
export const INK = hex('#1c0a24');
export const SAND = R('#6c3c50', '#b07858', '#dcac70', '#f4d498', '#f8dca4'), SANDD = R('#52284c', '#8c5450', '#b88458', '#d8ac74', '#dcb27c'), CHIP = R('#7c5060', '#c8a088', '#f0d8b4', '#fff4dc', '#ffffff');
export const FUR = R('#8c2c30', '#d86420', '#fca030', '#ffd468', '#fff6c8'), FURD = R('#6c1c34', '#b04424', '#e47c24', '#fcb040', '#ffe498'), FACE = R('#6c1434', '#b03030', '#e4583c', '#fc9464', '#ffdcb4'), LAPIS = R('#141458', '#1c2c98', '#2c54dc', '#64a0fc', '#dcf0ff'), GOLD = R('#8c3c18', '#d8881c', '#fccc34', '#fff08c', '#ffffff'), CREAM = R('#a08cb8', '#e0d0dc', '#fcf4e4', '#ffffff', '#ffffff'), RED = R('#700c34', '#b81c38', '#f03c40', '#ff8c70', '#ffd8c0'), PINK = R('#a03048', '#e47c68', '#ffb490', '#ffd8bc', '#ffffff'), TEAL = R('#0c3c5c', '#107c8c', '#28c0ac', '#8cf0cc', '#ecfff4'), GREEN = R('#0c4a40', '#187c4c', '#44b850', '#a8e868', '#f0ffc0'), CLAY = R('#7a2418', '#c8502a', '#f58a4a', '#ffc48a', '#fff0d0'), NAVY = R('#101240', '#20286e', '#3c4ca8', '#7f94ea', '#d0dcff'), CARROT = R('#9c2c18', '#e05c14', '#ff8c28', '#ffbc5c', '#fff0c8'), BLACK = R('#0c0a26', '#1e1c46', '#36336e', '#6a66b0', '#c0bcf0'), MARB = R('#4c3c84', '#8878bc', '#c4b8ec', '#f0ecff', '#ffffff');
export const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
export const n1 = (x: number, s: number) => { const i = Math.floor(x), f = x - i; return mix(h2(i, 0, s), h2(i + 1, 0, s), f * f * (3 - 2 * f)); };
export function cells(x: number, y: number, z: number, s: number): [number, number] {
  const u = x / z, v = y / z, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9, id = 0;
  for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) { const d = hyp(i + m + 0.1 + 0.8 * h2(i + m, j + n, s) - u, j + n + 0.1 + 0.8 * h2(i + m, j + n, s + 9) - v); if (d < a) { b = a; a = d; id = h2(i + m, j + n, s + 5); } else if (d < b) b = d; }
  return [(b - a) * z, id];
}
