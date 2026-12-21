// Рама «Надвое»: алые ворота-тории, разрубленные одним ударом. Половины съехали, верхняя уже по ту сторону. Шов залит золотом.
import { clamp, hex, hyp, type Dec, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, box2, FR, R, shape } from './kit';
const RED = R('#5e0d35', '#b01c3c', '#ee3b3f', '#ff8462'), BLK = R('#0b0a22', '#1a1840', '#2f2c68', '#6a62b4', '#dcd8ff'), GOLD = R('#8a4312', '#d98d1c', '#ffd045', '#fff3b4', '#ffffff'), STONE = R('#2a2358', '#4c4488', '#7e76bc', '#c0b8ea');
const RED2 = R('#062c4a', '#0a6f86', '#17c9b0', '#a8ffe2'), BLK2 = R('#1c0a34', '#3a1262', '#6a24a0', '#c05ce0', '#ffd6ff'), GOLD2 = R('#5a2a9a', '#9a6af0', '#e2ccff', '#ffffff', '#ffffff'), STONE2 = R('#0a1c3a', '#123c5e', '#1f7088', '#5cc8c4');
const ROPE = R('#7a4a24', '#c98f4a', '#f2cf86', '#fff2c4'), PAPER = R('#8a84c8', '#cfcaf2', '#fbf8ff', '#ffffff'), ROPE2 = R('#1c3a5a', '#2f7f94', '#86e6d0', '#e4fff4');
export const opening = { w: 320, h: 240 };
/** Разруб сквозной, поэтому проём задан числом: картина не выглядывает в щель. */
export const hole: [number, number, number] = [306, -112, 119];
export const ink: RGB = hex('#0a0620');
const AN = 1.12, D: V3 = [Math.cos(AN), 0, Math.sin(AN)], N: V3 = [-Math.sin(AN), 0, Math.cos(AN)], C0 = -4; // разрез: точки, где N·p = C0
export function prims(t: number): Prim[] {
  const out: Prim[] = [], T = t * Math.PI * 2;
  for (const up of [0, 1]) {
    const o: V3 = up ? [0, 0, 0] : [-D[0] * 12 - N[0] * 4, 0, -D[2] * 12 - N[2] * 4], M = (a: Ramp, b: Ramp) => (up ? a : b), sg = up ? -1 : 1;
    const red = M(RED, RED2), blk = M(BLK, BLK2), gold = M(GOLD, GOLD2), stone = M(STONE, STONE2), rope = M(ROPE, ROPE2);
    // в осях рамы: q — к зрителю, x, z; каждая форма обрезана своей стороной
    const add = (fn: (f: number, x: number, z: number) => number, mat: Ramp, dec?: Dec) => out.push(shape(o, FR, 340, (f, x, z) => Math.max(fn(f, x, z), (x * N[0] + z * N[2] - C0) * sg), mat, (q, n, p) => { const e = (q[1] * N[0] + q[2] * N[2] - C0) * sg; if (e > -0.9) return GOLD[3] as never; if (e > -3 && Math.sin(q[1] * 0.5 + q[2] * 0.31) > -0.5) return GOLD; return dec ? dec(q, n, p) : null; }));
    const rb = (hx: number, hz: number, hy: number, r = 2) => (f: number, x: number, z: number) => { const a = Math.abs(x) - hx + r, b = Math.abs(z) - hz + r, c = Math.abs(f) - hy + r; return Math.min(Math.max(a, b, c), 0) + hyp(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) - r; };
    // внутренняя кромка-лак вокруг картины
    { const F = box2(153, 113), p = band(F, 0, 8, 7, blk).fn!; add(p, blk); add((f, x, z) => (hyp(F(x, z) - 1.4, f - 6.4) - 1.7) * 0.8, gold); }
    for (const s of [1, -1]) {
      // столбы чуть расставлены книзу
      const px = (z: number) => s * (172 - z * 0.035);
      add((f, x, z) => Math.max(hyp(x - px(z), f - 2) - 13.5, Math.abs(z + 4) - 142) * 0.9, red, (q) => (Math.abs(q[2] - 78) < 2 || Math.abs(q[2] + 86) < 2 ? gold : null));
      add((f, x, z) => { const b = rb(18, 17, 17, 4); return b(f - 2, x - px(-128), z + 128); }, blk, (q) => { const u = q[1] - px(-128), v = q[2] + 128; return Math.abs(hyp(u, v) - 8) < 1.2 || hyp(u, v) < 2.6 ? gold : null; });
      add((f, x, z) => rb(25, 6, 22, 3)(f - 2, x - px(-150), z + 150), stone);
      // клинышки у верхней балки
      add((f, x, z) => rb(5, 8, 17, 1)(f - 2, x - px(116) - s * 19, z - 121), gold);
    }
    // нижняя балка между столбами
    add((f, x, z) => rb(158, 8, 9, 2)(f - 1, x, z + 128), red, (q) => (Math.abs(q[2] + 128) < 1 ? gold : null));
    // нижняя перекладина ворот — нуки
    add((f, x, z) => rb(200, 9, 10, 2)(f, x, z - 126), red);
    // верхняя балка: алая и чёрная шапка с загнутыми концами
    const lift = (x: number) => Math.pow(clamp(Math.abs(x) / 226), 3) * 19;
    add((f, x, z) => rb(214, 8, 15, 2)(f, x * 1, z - 154 - lift(x)) * 0.85, red);
    add((f, x, z) => rb(228, 8, 21, 3)(f, x * 1, z - 169 - lift(x)) * 0.85, blk, (q) => (Math.abs(q[2] - 164.5 - lift(q[1])) < 1.4 ? gold : null));
    // табличка: разрубленная луна
    add((f, x, z) => rb(20, 15, 8, 2)(f - 14, x - 66, z - 141), blk, (q) => { const u = q[1] - 66, v = q[2] - 141; if (Math.max(Math.abs(u) - 17.6, Math.abs(v) - 12.6) > -1.2 && Math.max(Math.abs(u) - 17.6, Math.abs(v) - 12.6) < 0.4) return gold; return hyp(u, v) < 9 ? (Math.abs(u * N[0] + v * N[2]) < 1 ? null : gold) : null; });
    // верёвка симэнава с бумажными молниями
    const sag = (x: number) => 112 - 9 * Math.cos((x / 160) * Math.PI * 2) * 0.5 - (x * x) / 6000;
    add((f, x, z) => (Math.max(hyp(z - sag(x), f - 17) - 5.4 + Math.sin(x * 0.42 + (z - sag(x)) * 0.5) * 0.9, Math.abs(x) - 164)) * 0.75, rope, (q) => (Math.sin(q[1] * 0.42 + (q[2] - sag(q[1])) * 0.5) > 0.86 ? [rope[0], rope[0], rope[1], rope[1]] : null));
    for (const [i, x0] of [-116, -48, 48, 116].entries()) { const sw = Math.sin(T + i * 1.3) * 2.6; for (let j = 0; j < 3; j++) add((f, x, z) => { const zz = z - sag(x0) + 11 + j * 10, xx = x - x0 - (j % 2 ? 4.5 : -4.5) - sw * (j + 1) * 0.5; return Math.max(Math.abs(xx) - 6, Math.abs(zz + xx * 0.25) - 5.4, Math.abs(f - 18 - j) - 0.8) * 0.8; }, PAPER); }
  }
  return out;
}
/** Блик бежит по золотому шву. */
export const glint = (t: number): { p: V3; r: number } => { const k = ((t * 1.6) % 1.6) * 2 - 1; return { p: [D[0] * k * 270 + N[0] * C0, 40, D[2] * k * 270 + N[2] * C0], r: t * 1.6 < 1 ? 3 : 0 }; };
