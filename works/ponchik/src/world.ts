// Кухня чайного домика. Стены и пол красим по точкам, мебель лепим по-настоящему: герои заходят ей за спину.
// Утром в лунное окно светит персиковое солнце. Во второй форме та же кухня вечером: синева, луна, печь и фонари,
// «кухня как замок». Круг фона — 4 секунды.
import { add, CAM, clamp, H, hex, mix, norm, paintRig, project, Px, ray, RAY, Rig, Shade, W, type RGB, type V3 } from '../engine/all';
import { hash, mixc } from '../engine/old';
import { mapRig } from '../engine/all';
import { hoop } from '../engine/body';
import { F3, type Mat, type Tones } from '../engine/rig';
import { KITCHEN as KT } from './poses';
import { curve, frame, lathe, leaf, sm, stalk, step, TAU } from './shape';
import { INK, M, P, T } from './skin';

/** Единицы книги поз → мир: 4.3 точки картины на единицу. */
export const S = 2.05, ROUND = 4, SHADE: RGB = [0.56, 0.44, 0.68], WALL = KT.wall;
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bay = (x: number, y: number) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const nz = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x: number, y: number) => nz(x, y) * 0.55 + nz(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + nz(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
const pick = (R: RGB[], v: number, x: number, y: number, k = 0.8): RGB => R[clamp(Math.floor(v + (bay(x, y) - 0.5) * k), 0, R.length - 1)];
/** Точка книги поз → точка картины. */
export const at2 = (p: V3): [number, number] => { const q = project([p[0] * S, p[1] * S, p[2] * S]); return [q[0], q[1]]; };

const JADE = P('#0e3440 #15484e #1d5f5c #2b7a6c #46987c #74b890'), WAIN = P('#0a2434 #0f3240 #16444c #226058 #348068'), LAC = P('#4a0a24 #7c1430 #b8263a #e4483c #ff7e50 #ffb47c'), GOLD = P('#5a2a10 #a0601a #e0a030 #ffd868 #fff6c4');
const PLANK = P('#2a0f2e #43183a #5e2444 #7c344c #9c4a52 #bc6a5c #d88e68'), SKY = P('#ff9a78 #ffb48c #ffcaa0 #ffdeb4 #fff0d0'), HILL = [P('#d49ac0 #e8b0c0 #f8c8c0'), P('#a078b8 #b488bc #cc9cc0'), P('#6c58a0 #8068a8 #987cb0')], RAF = P('#1e0a24 #34122e #521c38 #742a40 #9a4048'), BRICK = P('#4c1630 #7c2838 #ac4440 #d46a4c #f29868');
/** Окно, печь и фонари: где они стоят. */
export const WIN = { x: 22.8, z: 29.5, r: 10.8 }, POLE = { y: -30, z: 56 }, FIRE: V3 = [-40, -37.4, 5], SUN = { x: 27.5, z: 33.5 }, MOON = { x: 19.2, z: 33.2, r: 4.0 };
export const LAMP = [0, 1, 2, 3].map((i): V3 => [-6 + i * 14.5, POLE.y, 49.4 - (i % 2) * 1.2]);

// ——— вечерний свет: синева и тёплые круги от печи и фонарей, ступенями ———
const near = (p: V3, q: V3, r: number, w: number) => { const x = p[0] / S - q[0], y = p[1] / S - q[1], z = p[2] / S - q[2]; return w / (1 + (x * x + y * y + z * z) / (r * r)); };
export function warmth(p: V3): number { let w = near(p, FIRE, 13, 1.15); for (const l of LAMP) w += near(p, [l[0], l[1], l[2] - 4], 15, 0.42); return w; }
export function dusk(c: RGB, p: V3, g: number, hero: number, sx: number, sy: number): RGB {
  if (g > 0.4) return c; const f = Math.floor((Math.min(1.3, warmth(p)) + (hero ? 0.3 : 0)) * 7 + bay(sx, sy) * (hero ? 0.25 : 0.4)) / 7, a: RGB = hero ? [0.7, 0.62, 0.84] : [0.27, 0.29, 0.62], w: RGB = hero ? [0.62, 0.42, 0.12] : [1.02, 0.64, 0.24];
  return [Math.min(255, c[0] * (a[0] + w[0] * f) + (hero ? 0 : 5)), Math.min(255, c[1] * (a[1] + w[1] * f) + (hero ? 0 : 5)), Math.min(255, c[2] * (a[2] + w[2] * f) + (hero ? 4 : 20))];
}

// ——— лепка мебели ———
const LM: Mat = { T: LAC, spec: true }, LD: Mat = { T: LAC, bias: -0.3 }, GM: Mat = { T: GOLD, spec: true }, WD: Mat = { T: T.wood, grain: 0.55 }, WK: Mat = { T: P('#2c0e22 #4e1c2c #783434 #a45a40 #d08a54'), grain: 0.55 };
type Box = (r: Rig, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, top?: Mat) => void;
/** Ящик: видны перёд, верх и бока; узор ложится по грани. */
export const box: Box = (r, x0, x1, y0, y1, z0, z1, m, top) => {
  const q = (a: V3, b: V3, c: V3, d: V3, w: number, h: number, k: Mat, bias = 0) => r.poly([a, b, c, d], bias ? { ...k, bias: (k.bias ?? 0) + bias } : k, 0, undefined, undefined, [[0, 0], [w, 0], [w, h], [0, h]]);
  q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], x1 - x0, z1 - z0, m, 0.05); q([x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], x1 - x0, y1 - y0, top ?? m, 0.08); q([x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], y1 - y0, z1 - z0, m, -0.05); q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], y1 - y0, z1 - z0, m);
};
const up = (x: number, y: number, z: number) => new F3([x, y, z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]);
const BLUEW: Mat = { T: T.porcelain, spec: true, alt: (q) => { const a = Math.sin(q[1] * 2.6) * 0.5 + Math.sin(q[1] * 5.3 + q[0] * 4) * 0.4 + Math.sin(q[0] * 5) * 0.35; return a > 0.72 ? T.indigo : null; } };
/** Горшок по профилю на полке: высота h, радиус w. */
export function jar(r: Rig, x: number, y: number, z: number, w: number, h: number, m: Mat, cap: Mat = M.wood): void { lathe(r, up(x, y, z), [[0, w * 0.66], [h * 0.12, w * 0.78], [h * 0.5, w], [h * 0.78, w * 0.8], [h * 0.9, w * 0.52], [h, w * 0.6]], m, { n: 14, m: 8, cap1: true }); r.ell(up(x, y, z + h), [0, 0, 0], [w * 0.62, w * 0.62, w * 0.2], cap); r.ball([x, y, z + h + w * 0.24], w * 0.18, cap); }
function teapot(r: Rig, x: number, y: number, z: number, k: number, m: Mat): void { const F = up(x, y, z); lathe(r, F, [[0, k * 0.8], [k * 0.3, k * 1.15], [k * 0.9, k * 1.3], [k * 1.4, k * 0.95], [k * 1.6, k * 0.5]], m, { n: 16, cap1: true }); r.ell(F.at(0, 0, k * 1.6), [0, 0, 0], [k * 0.6, k * 0.6, k * 0.22], m); r.ball(F.p(0, 0, k * 1.95), k * 0.22, GM); curve(r, [F.p(0, -k * 1.1, k * 0.6), F.p(0, -k * 1.75, k * 0.9), F.p(0, -k * 2.05, k * 1.55)], k * 0.36, k * 0.2, m); curve(r, [F.p(0, k * 0.7, k * 1.35), F.p(0, k * 0.75, k * 2.5), F.p(0, -k * 0.75, k * 2.5), F.p(0, -k * 0.7, k * 1.35)], k * 0.13, k * 0.13, GM); }
/** Бочка и кадка: клёпки, обручи, пустое нутро. */
function tun(r: Rig, x: number, y: number, prof: [number, number][], hoops: number[], m: Tones, inner: Mat): void {
  const F = up(x, y, 0), n = 28, stave: Mat = { T: m, grain: 0.5, alt: (q) => { const u = (((q[1] / 2.6) % 1) + 1) % 1; return u < 0.09 ? [m[0], m[0], m[0], m[1], m[2]] : null; } }; lathe(r, F, prof, stave, { n, m: 12, two: inner });
  const top = prof[prof.length - 1]; lathe(r, F, [[top[0], top[1]], [top[0] + 0.05, top[1] - 0.75]], { T: m, bias: 0.25 }, { n, m: 1, two: { T: m, bias: 0.25 } }); lathe(r, F, [[top[0] - 4, top[1] - 0.95], [top[0] + 0.05, top[1] - 0.75]], inner, { n, m: 2, two: inner });
  for (const z of hoops) { let R = prof[0][1]; for (let i = 1; i < prof.length; i++) if (z >= prof[i - 1][0]) R = mix(prof[i - 1][1], prof[i][1], clamp((z - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0]))); for (const d of [-0.28, 0.28]) hoop(r, F.p(0, 0, z + d), F.f, F.s, R + 0.12, 0.34, () => GM, 30); }
}
export const WATER = 11.4;
function furniture(r: Rig): void {
  // стол: красный лак, золотая кромка, резной пояс, гнутые ножки
  const { x: tx, y: ty, r: tr, top } = KT.table, F = up(tx, ty, 0), k = KT.barrel;
  for (let i = 0; i < 5; i++) { const g = 0.35 + (i / 5) * TAU, d: V3 = [Math.cos(g), Math.sin(g), 0], q = (u: number, z: number): V3 => [tx + d[0] * u, ty + d[1] * u, z]; curve(r, [q(9.2, 10), q(10.2, 7.5), q(8.4, 4), q(8.8, 1.4), q(10.4, 0.6)], 1.15, 0.8, LM); r.ball(q(10.6, 0.8), 0.95, GM); }
  lathe(r, F, [[8.6, 9.6], [9.0, 10.4], [10.6, 10.6]], { T: LAC, bias: -0.12, alt: (q) => (Math.abs(((q[1] / 3.2) % 1) - 0.5) + Math.abs(q[0] - 1) * 0.5 < 0.32 ? GOLD : null) }, { n: 30, m: 4 }); lathe(r, F, [[10.6, 11.4], [11.0, tr], [11.8, tr], [top, tr - 0.4], [top + 0.02, 0.2]], { T: LAC, alt: (q) => (q[0] > 0.9 && q[0] < 1.6 ? GOLD : null) }, { n: 36, m: 6 }); r.ell(F, [0, 0, top], [tr - 0.9, tr - 0.9, 0.18], { T: LAC, bias: 0.05, alt: (q) => { const d = Math.hypot(q[0], q[1]), a = Math.atan2(q[1], q[0]); return Math.abs(d - 0.86) < 0.025 || Math.abs(d - 0.45 - 0.1 * Math.cos(a * 8)) < 0.03 ? GOLD : null; } });
  teapot(r, tx - 5.6, ty + 0.6, top, 2.1, BLUEW); for (const [x, y] of [[-1.2, 6.2], [-8.8, 5.4]]) lathe(r, up(tx + x, ty + y, top), [[0, 0.6], [0.3, 0.9], [1.6, 1.25]], BLUEW, { n: 14, two: { T: P('#1c3a2a #2f6a34 #5a9a3a #8ac850') } }); lathe(r, up(tx - 0.6, ty - 6, top), [[0, 1.0], [2.8, 1.25]], { T: T.bam }, { n: 12, two: M.dark }); for (const [a, b] of [[0.3, 0.5], [-0.4, 0.2], [0.1, -0.5]]) r.cap([tx - 0.6, ty - 6, top + 1], [tx - 0.6 + a * 1.8, ty - 6 + b, top + 5.6], 0.2, 0.17, { T: LAC });
  // печь: кирпич, изразцы, устье, котёл с крышкой, дымоход
  const br: Mat = { T: BRICK, alt: (q) => { const j = Math.floor(q[1] / 1.9), u = q[0] / 4 + (j & 1) * 0.5; return q[1] / 1.9 - j < 0.12 || u - Math.floor(u) < 0.06 ? [BRICK[0], BRICK[0], BRICK[1], BRICK[1], BRICK[2]] : hash(Math.floor(u), j) > 0.7 ? [BRICK[0], BRICK[1], BRICK[1], BRICK[2], BRICK[3]] : null; } }, tile: Mat = { T: T.porcelain, spec: true, alt: (q) => { const u = q[0] / 3.1, v = q[1] / 3.1, a = u - Math.floor(u) - 0.5, b = v - Math.floor(v) - 0.5; return Math.max(Math.abs(a), Math.abs(b)) > 0.45 ? T.iron : a * a + b * b < 0.075 || Math.abs(Math.abs(a) - Math.abs(b)) < 0.05 ? T.indigo : null; } };
  box(r, -53, -27.5, WALL, -38, 0, 12.4, br); box(r, -53.6, -26.9, WALL, -37.4, 12.4, 14.6, tile, { T: P('#3c2438 #5c3a50 #84586a #b08488 #dcb4a4') }); box(r, -36, -29.5, WALL, -44.6, 14.6, 60, br);
  const wk = up(-44, -42.6, 14.4); lathe(r, wk, [[-0.6, 5.2], [0.8, 6.2], [1.5, 6.6]], M.iron, { n: 26, cap1: true }); hoop(r, wk.p(0, 0, 1.5), wk.f, wk.s, 6.5, 0.32, () => M.steel, 26); r.ell(wk.at(0, 0, 1.5), [0, 0, 0], [6.1, 6.1, 1.5], { T: T.wood, bias: -0.1, alt: (q) => (Math.abs(((q[1] * 2.6 + 40) % 1) - 0.5) > 0.43 ? [T.wood[0], T.wood[0], T.wood[0], T.wood[1], T.wood[1]] : Math.hypot(q[0], q[1]) > 0.9 ? T.basket : null) }, (q) => q[2] < 0); r.cap(wk.p(0, -1.9, 3.5), wk.p(0, 1.9, 3.5), 0.6, 0.6, LM); for (const s of [-1, 1]) curve(r, [wk.p(-1.3, s * 6.4, 1.3), wk.p(-0.9, s * 7.6, 1.8), wk.p(0.9, s * 7.6, 1.8), wk.p(1.3, s * 6.4, 1.3)], 0.42, 0.42, M.iron);
  for (const [x, y, z, l] of [[-33, -35.6, 0.9, 7], [-31.5, -34, 0.9, 6.5], [-32.4, -35, 2.5, 6.6]]) { r.cap([x - l / 2, y, z], [x + l / 2, y + 0.4, z], 0.95, 0.9, WK); r.ell(new F3([x + l / 2, y + 0.4, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [0.5, 0, 0], [0.5, 0.85, 0.85], { T: T.wood }); }
  // полка над печью, связки перца и чеснока, половники
  box(r, -54, -37.4, WALL, -44, 31, 32.2, LM); for (const x of [-51.6, -40]) curve(r, [[x, -47.3, 26.4], [x, -45.6, 28], [x, -44.4, 31]], 0.6, 0.6, LM); jar(r, -50.8, -45.8, 32.2, 2.3, 6.2, BLUEW); jar(r, -45.6, -45.8, 32.2, 1.9, 4.6, { T: T.jar, spec: true, alt: (q) => (q[0] < 1.4 ? T.brass : null) }); jar(r, -41, -45.8, 32.2, 2.0, 5.6, { T: T.teal, spec: true, alt: (q) => (Math.abs(q[0] - 3) < 0.35 ? T.brass : null) }, GM);
  for (const [x, l] of [[-52.4, 0], [-48.6, 1], [-44.8, 2]]) { r.ball([x, -44.6, 30.4], 0.3, GM); r.cap([x, -44.6, 30], [x, -44.6, 23.5 - l * 0.3], 0.3, 0.3, l === 1 ? M.wood : M.steel); if (l === 1) { r.ell(frame([x, -44.4, 22], [0, 0.2, -1], [0, 1, 0]), [0, 0, 0], [1.9, 1.4, 0.6], M.wood); } else r.ell(up(x, -44.2, 22.4 - l * 0.3), [0, 0, 0], [1.75, 1.75, 1.4], M.steel, (q) => q[2] > 0.25); }
  for (let i = 0; i < 9; i++) { const z = 43 - i * 1.55; r.spike([-26.3 + (i % 2 ? 0.7 : -0.7), -46, z + 0.4], [i % 2 ? 0.7 : -0.7, 0.4, -1], 2.5, 0.62, { T: T.red, spec: true }, 6); } r.cap([-26.3, -46.3, 46], [-26.3, -46.3, 29], 0.26, 0.26, M.wood); for (let i = 0; i < 6; i++) r.ell(up(-24 + (i % 2 ? 0.75 : -0.75), -45.9, 42 - i * 1.7), [0, 0, 0], [0.95, 0.95, 0.85], { T: P('#8c6a90 #cdb0c4 #f4e6ec #ffffff') }); r.cap([-24, -46.3, 46], [-24, -46.3, 32], 0.22, 0.22, M.wood);
  // лестница на чердак
  const A = (s: number, u: number): V3 => [KT.ladder.x + s * (3.3 - u * 0.5), -41.6 - u * 5.6, u * 62]; for (const s of [-1, 1]) r.cap(A(s, 0), A(s, 1), 0.75, 0.65, WD); for (let i = 1; i < 12; i++) { const u = i / 12.2; r.cap(A(-1.12, u), A(1.12, u), 0.52, 0.52, { T: T.wood, bias: 0.1 }); for (const s of [-1, 1]) { const q = A(s, u); r.cap(add(q, [-0.7, 0.35, -0.3]), add(q, [0.7, 0.35, 0.3]), 0.24, 0.24, M.red); r.cap(add(q, [-0.7, 0.35, 0.3]), add(q, [0.7, 0.35, -0.3]), 0.24, 0.24, M.red); } }
  // скамья под окном, персики в миске, бонсай
  box(r, 5.4, 31.6, WALL, -44.1, 9.8, 11, LM, { T: LAC, bias: 0.05, grain: 0.6 }); for (const x of [7, 30]) { box(r, x - 0.8, x + 0.8, -47.2, -44.6, 0, 9.8, LD); } box(r, 7.8, 29.2, -47, -44.8, 7.6, 9.8, { T: LAC, bias: -0.2, alt: (q) => { const u = (q[0] % 4.2) / 4.2; return Math.abs(Math.abs(u - 0.5) - 0.28) < 0.05 || (Math.abs(q[1] - 1.1) < 0.16 && Math.abs(u - 0.5) > 0.28) ? GOLD : null; } });
  const bw = up(16.4, -45.8, 11); lathe(r, bw, [[0, 0.9], [0.4, 1.2], [1.7, 2.5]], BLUEW, { n: 18, two: { T: T.porcelain } }); const pc: Mat = { T: P('#a83a54 #ec6e64 #ffa67c #ffd2a0 #fff0d8') }; for (const [x, y, z] of [[-1, 0.5, 1.9], [1, 0.6, 1.9], [0, -0.7, 2], [0.1, 0.2, 3.1]]) { r.ball(bw.p(y, x, z), 1.15, pc); } leaf(r, bw.p(0.2, 0.1, 4.1), [0.8, 0.5, 0.5], [0, 0, 1], 1.7, 0.5); leaf(r, bw.p(0.2, 0.1, 4.1), [-0.8, 0.5, 0.4], [0, 0, 1], 1.5, 0.45);
  // кадка с бамбуком (сам стебель живой)
  tun(r, KT.tub.x, KT.tub.y, [[0, 3.5], [5.6, 4.7]], [1.2, 4.2], T.wood, WK); r.ell(up(KT.tub.x, KT.tub.y, 4.6), [0, 0, 0], [3.85, 3.85, 0.7], { T: P('#1e0c1e #341a2a #523038 #74484a'), grain: 0.5 }); for (let i = 0; i < 9; i++) { const g = i * 2.4; r.ball([KT.tub.x + Math.cos(g) * 2.7, KT.tub.y + Math.sin(g) * 2.7, 5.1], 0.55 + (i % 3) * 0.12, { T: T.porcelain }); }
  // буфет: лаковый, внизу дверцы с медью, наверху открытые полки с посудой, на крыше кастрюли
  const cx0 = 34.6, cx1 = 51.4, cy = -42.8; box(r, cx0, cx1, WALL, cy, 0, 17, LM); for (const [a, b] of [[35.4, 42.7], [43.3, 50.6]]) { box(r, a, b, cy, cy + 0.35, 2, 15.4, { T: LAC, bias: 0.06, alt: (q) => { const u = q[0] / (b - a) - 0.5, v = q[1] / 13.4 - 0.5, e = Math.max(Math.abs(u) - 0.36, Math.abs(v) - 0.4), d = Math.hypot(u * 7.3, v * 13.4); return Math.abs(e) < 0.03 || Math.abs(d - 2 - 0.35 * Math.cos(Math.atan2(v, u) * 6)) < 0.2 ? GOLD : null; } }); } r.ell(up(43, cy + 0.6, 9), [0, 0, 0], [0.35, 1.7, 1.7], GM); for (const s of [-1, 1]) hoop(r, [43 + s * 0.8, cy + 1.1, 7.9], [1, 0, 0], [0, 0, 1], 0.75, 0.17, () => GM, 12);
  box(r, cx0 - 0.8, cx1 + 0.8, WALL, cy + 0.8, 17, 18.2, GM); box(r, cx0, cx0 + 1.3, WALL, cy - 0.2, 18.2, 42, LM); box(r, cx1 - 1.3, cx1, WALL, cy - 0.2, 18.2, 42, LM); r.poly([[cx0, WALL + 0.1, 18.2], [cx1, WALL + 0.1, 18.2], [cx1, WALL + 0.1, 42], [cx0, WALL + 0.1, 42]], { T: P('#1c0820 #2c0e28 #401630 #5a2038') }); box(r, cx0, cx1, WALL, cy - 0.2, 29.4, 30.4, LM); box(r, cx0 - 1.2, cx1 + 1.2, WALL, cy + 1, 42, 44, LM); box(r, cx0 - 1.7, cx1 + 1.7, WALL, cy + 1.4, 44, 44.8, GM);
  for (const [x, z] of [[38.4, 32.7], [43, 32.7], [47.6, 32.7]]) { const q = frame([x, -45.6, z], [0, 1, 0.28], [0, 0, 1]); r.ell(q, [0, 0, 0], [0.4, 2.15, 2.15], { T: T.porcelain, spec: true, alt: (v) => { const d = Math.hypot(v[1], v[2]), a = Math.atan2(v[2], v[1]); return (d > 0.8 && d < 0.88) || d < 0.34 + 0.14 * Math.cos(a * 5 + x) ? T.indigo : null; } }); }
  jar(r, 38.6, -45, 18.2, 2.2, 6.4, { T: T.teal, spec: true, alt: (q) => (Math.sin(q[1] * 3) * 0.8 + q[0] - 3 > 1.2 && q[0] < 4.4 ? T.brass : null) }, GM); teapot(r, 43.6, -44.8, 18.2, 1.8, { T: T.jar, spec: true }); for (let i = 0; i < 4; i++) lathe(r, up(48, -44.9, 18.2 + i * 1.05), [[0, 0.8], [0.9, 1.9]], i % 2 ? BLUEW : { T: T.porcelain, spec: true }, { n: 14, two: { T: T.porcelain } });
  lathe(r, up(39.4, -44.6, 44.8), [[0, 3.6], [4.4, 3.8], [4.7, 4.1]], M.iron, { n: 22, cap1: true }); lathe(r, up(39.4, -44.6, 49.5), [[0, 3.9], [1.1, 2.6], [1.6, 0.4]], M.steel, { n: 22, cap1: true }); r.ball([39.4, -44.6, 51.6], 0.6, M.wood); lathe(r, up(47.4, -44.8, 44.8), [[0, 2.6], [3.2, 2.9]], { T: T.brass, spec: true }, { n: 18, cap1: true });
  // бочка с водой
  tun(r, k.x, k.y, [[0, 5.2], [4, 6.2], [7, 6.5], [10, 6.3], [k.h, 5.6]], [2, 11.4], T.wood, WK);
  // мешок муки, совок, рассыпанная мука
  const q = up(KT.sack.x, KT.sack.y, 0), lin: Mat = { T: T.cream, grain: 0.5, alt: (v) => { const u = v[1], z = v[0]; return z > 3.4 && z < 9.6 && Math.abs(u - 8.9) < 3.1 ? (Math.hypot(u - 8.9, (z - 6.4) * 1.05) < 2.6 ? T.towel : null) : z > 11.4 && z < 12 ? T.towel : null; } };
  lathe(r, q, [[0, 4.4], [0.8, 5.6], [4, 5.9], [8, 5.2], [10.4, 3.4], [11.6, 1.7], [12.4, 2.0], [14, 3.2]], lin, { n: 24, m: 16, two: { T: T.cream, bias: -0.3 }, cap0: true }); hoop(r, q.p(0, 0, 11.7), q.f, q.s, 1.9, 0.42, () => M.red, 14); r.ell(q.at(5.75, 0, 6.2), [0, 0, 0], [0.5, 1.5, 1.7], { T: T.bun }); for (const s of [-1, 0, 1]) r.line(q.p(6.35, s * 0.5, 6.4), q.p(6.1, s * 0.25, 7.4), T.bun[1], 0, 0.3, 0.3);
  curve(r, [q.p(8.4, -3.4, 0.9), q.p(6.7, -5.6, 1.2)], 0.4, 0.5, M.wood); r.ell(frame(q.p(9.4, -2.1, 0.8), [0.6, 0.8, 0], [0, 0, 1]), [0, 0, 0], [2.0, 1.3, 0.9], M.steel, (v) => v[2] > 0.3);
  // корзина с зеленью и редисом в переднем углу
  const g = up(-36.5, 33, 0); lathe(r, g, [[0, 4.6], [1, 5.4], [5.4, 6.4]], { ...M.basket, alt: (v) => (((Math.floor(v[0] / 1.1) + Math.floor(v[1] / 1.5)) & 1) ? [T.basket[0], T.basket[1], T.basket[1], T.basket[2], T.basket[3]] : null) }, { n: 26, m: 8, two: M.dark }); hoop(r, g.p(0, 0, 5.5), g.f, g.s, 6.4, 0.55, () => M.basket, 24);
  for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.cos(a) * 3.2, y = Math.sin(a) * 3.2; r.ell(g.at(x, y, 6), [0, 0, 0], [1.9, 1.9, 1.7], { T: i % 3 === 0 ? T.pink : i % 3 === 1 ? P('#5c1a50 #94286c #cc4a88 #f488b0 #ffd0e0') : T.leaf, spec: true }); for (let n = 0; n < 3; n++) leaf(r, g.p(x, y, 7.3), g.v(Math.cos(a + n * 1.3 - 1.3) * 0.8, Math.sin(a + n * 1.3 - 1.3) * 0.8, 1), [0, 0, 1], 4.4, 0.95); }
  // связка бамбука и метла у правого края
  for (const [x, y, l] of [[52.4, -34, 34], [54, -33, 30], [51.6, -31.6, 26]]) stalk(r, [x, y, 0], [x + 1.4, y - 9, l], 0.95, [0.2, 0.42, 0.64, 0.86], false); r.cap([-54.6, -31, 5], [-54, -40, 30], 0.42, 0.42, M.wood); for (let i = 0; i < 11; i++) { const a = (i - 5) * 0.28; r.cap([-54.6 + Math.sin(a) * 0.6, -31, 6.4], [-54.8 + Math.sin(a) * 3.4, -29.4 + (i % 3) * 0.5, 0.4], 0.42, 0.28, M.basket); } hoop(r, [-54.6, -31, 6.2], [1, 0, 0], [0, 1, 0], 1, 0.35, () => M.red, 10);
  // роща на гребне холма за окном: туда Пончик ходит за бамбуком
  for (const [x, y, l, w] of [[62, -423, 52, 1.5], [77, -424, 50, 1.5], [83, -432, 58, 1.7], [89, -421, 46, 1.5], [95, -430, 54, 1.6]]) { const z = -73, t: V3 = [x + 5 + (x % 7), y, z + l]; stalk(r, [x, y, z], t, w, [0.15, 0.32, 0.5, 0.68, 0.86], false); for (let i = 0; i < 5; i++) { const u = 0.5 + i * 0.12, s = i % 2 ? 1 : -1; leaf(r, [x + (t[0] - x) * u, y, z + l * u], [s, 0.4, 0.1 - (i % 3) * 0.3], [0, 0, 1], 11, 1.7, { T: P('#2c7a40 #4ca048 #86c850 #c4ec70 #f0ffb0') }, 0.35); } }
  // бамбуковая жердь под потолком: на ней висят фонари
  r.cap([-60, POLE.y, POLE.z], [60, POLE.y, POLE.z], 0.85, 0.85, { T: P('#24100e #4c2a16 #7c4e22 #b07c38'), spec: false }); for (const x of [-46, -31, -17, 3, 17, 31, 46]) r.cap([x - 0.3, POLE.y, POLE.z], [x + 0.3, POLE.y, POLE.z], 1.08, 1.08, { T: P('#1e0c0e #3a1c12 #5e3618 #8a5628') });
}

// ——— стены, пол, вид из окна ———
interface Spot { c: RGB; glow?: boolean }
function view(x: number, z: number, sx: number, sy: number, t: number, k: number): RGB {
  const a = (t / ROUND) * TAU; let day = pick(SKY, 0.4 + (z - 19) * 0.2 + 1.6 * Math.exp(-Math.hypot(x - SUN.x, z - SUN.z) / 5), sx, sy), nt: RGB = pick(P('#3a4a9c #2c388a #202a74 #18205e'), (z - 20) * 0.19, sx, sy); if (hash(Math.round(x * 4), Math.round(z * 4), 3) > 0.985) nt = [200, 214, 255];
  const d = Math.hypot(x - SUN.x, z - SUN.z); if (d < 2.6) day = d < 2.2 ? [255, 250, 226] : [255, 226, 160]; const m = Math.hypot(x - MOON.x, z - MOON.z); if (m < MOON.r) nt = Math.hypot(x - MOON.x - 1.2, z - MOON.z - 0.8) < 1 || Math.hypot(x - MOON.x + 1.3, z - MOON.z + 1.2) < 0.7 ? [226, 224, 236] : [255, 252, 232]; else if (m < MOON.r + 1.2 + bay(sx, sy)) nt = [96, 116, 200];
  const cl = Math.sin(x * 0.5 + 1 + Math.sin(a) * 0.12) * 0.5 + Math.sin(x * 1.3) * 0.3; if (Math.abs(z - 34.5 - cl) < 0.55 + 0.3 * Math.sin(x * 0.9)) { day = [255, 246, 236]; nt = mixc(nt, [120, 136, 208], 0.6); }
  HILL.forEach((h, i) => { const y = 28.6 - i * 2.7 + Math.sin(x * (0.35 + i * 0.13) + i * 2.4) * (2.2 - i * 0.4) + Math.sin(x * 1.1 + i) * 0.6; if (z < y) { const v = (y - z) * 0.6; day = pick(h, 2 - v, sx, sy); nt = pick([P('#26327e #2e3e90'), P('#1c2568 #232e78'), P('#141a50 #1a2260')][i], 1.4 - v, sx, sy); } });
  // бамбук за окном качается
  for (const [bx, w, ph] of [[14.6, 0.42, 0], [31.2, 0.5, 2], [29.3, 0.34, 4]]) { const X = bx + Math.sin(a + ph) * 0.35 * ((z - 18) / 14) + (z - 24) * 0.04; if (Math.abs(x - X) < w) { day = x < X ? [92, 148, 74] : [58, 104, 72]; nt = [16, 30, 66]; if (Math.abs(((z * 0.32 + ph) % 1) - 0.5) < 0.05) day = [44, 82, 62]; } for (let i = 0; i < 7; i++) { const lz = 21 + i * 2.7 + ph * 0.3, s = i % 2 ? 1 : -1, u = (x - X) * s, dz = z - lz + u * 0.35 + Math.sin(a + i) * 0.12 * u; if (u > 0 && u < 3.2 && Math.abs(dz) < 0.42 * Math.sin((u / 3.2) * Math.PI)) { day = dz > 0 ? [132, 186, 84] : [78, 136, 78]; nt = [20, 38, 78]; } } }
  return k <= 0 ? day : k >= 1 ? nt : mixc(day, nt, k);
}
/** Стена в точке (x, z). */
function wall(x: number, z: number, sx: number, sy: number): Spot | null {
  const wd = Math.hypot(x - WIN.x, z - WIN.z);
  if (wd < WIN.r) { const bar = Math.abs(x - WIN.x) < 0.42 || Math.abs(z - WIN.z) < 0.42 || Math.abs(Math.hypot(x - WIN.x, z - WIN.z) - 5.2) < 0.38 || (wd > 5.2 && Math.abs(Math.abs(x - WIN.x) - Math.abs(z - WIN.z)) < 0.55); return bar ? { c: pick(LAC, 1.6 + (z - WIN.z) * 0.06, sx, sy) } : null; }
  if (wd < WIN.r + 2) { const e = (wd - WIN.r) / 2, a = Math.atan2(z - WIN.z, x - WIN.x); if (e > 0.36 && e < 0.62) return { c: pick(GOLD, 2.2 + Math.sin(a + 2.4) * 1.6 + (Math.sin(a * 40) > 0.6 ? -1 : 0), sx, sy) }; return { c: pick(LAC, 2.4 + Math.sin(a + 2.4) * (e < 0.5 ? -1.4 : 1.4), sx, sy) }; }
  const post = (c: number, w: number): Spot | null => { const u = (x - c) / w; return Math.abs(u) < 1 ? { c: Math.abs(z - 4) < 0.5 || Math.abs(z - 3) < 0.3 || Math.abs(z - 43) < 0.5 ? pick(GOLD, 2.6 - u * 1.6, sx, sy) : pick(LAC, 2.3 - u * 1.9 + (fbm(x * 2, z * 0.4) - 0.5) * 1.2, sx, sy) } : null; };
  if (z > 46 && z < 52) { const v = z - 46; if (v < 0.5 || v > 5.5) return { c: pick(GOLD, v < 0.5 ? 1.4 : 2.6, sx, sy) }; const u = (((x + 60) / 7.5) % 1) - 0.5, d = Math.hypot(u * 7.5, (v - 3) * 1.15), a = Math.atan2(v - 3, u * 7.5); if (Math.abs(d - 1.5 - 0.3 * Math.cos(a * 6)) < 0.3 || d < 0.6) return { c: pick(GOLD, 2.4, sx, sy) }; if (Math.abs(Math.abs(u * 7.5) - 3 + Math.abs(v - 3) * 0.5) < 0.24) return { c: pick(T.teal, 2.6, sx, sy) }; return { c: pick(LAC, 1.4 + v * 0.22, sx, sy) }; }
  if (z >= 52) { const r = (((x + 61) / 10) % 1) - 0.5; return { c: Math.abs(r) < 0.17 ? pick(RAF, 2.6 - r * 8 - (z - 52) * 0.12, sx, sy) : pick(RAF, 0.5 + (Math.abs(((z * 0.6) % 1) - 0.5) < 0.06 ? -1 : 0), sx, sy) }; }
  // дверной проём и рама
  const { x0, x1 } = KT.door; if (x > x0 - 1.8 && x < x1 + 1.8 && z < 33) { if (x > x0 && x < x1 && z < 31.1) return { c: z < 3 ? pick(P('#14081e #1e0c26 #2a122e'), 2 - z * 0.6 + (Math.abs(((x * 0.45) % 1) - 0.5) < 0.06 ? -1 : 0), sx, sy) : pick(P('#0c0616 #140a20 #1c0e2a'), 1.6 - z * 0.06, sx, sy) }; const e = Math.min(Math.abs(x - x0 + 0.9), Math.abs(x - x1 - 0.9), Math.abs(z - 32)); return { c: e < 0.22 ? pick(GOLD, 2.2, sx, sy) : pick(LAC, 2.6 - (x - x0 < 0 ? x - x0 + 0.9 : 0) * 0.8, sx, sy) }; }
  const p = post(-25.2, 1.9) ?? post(55.4, 2.2) ?? post(-56.4, 2.2); if (p) return p;
  // свиток над сковородой
  if (Math.abs(x - 5) < 4.2 && z > 26.5 && z < 43) { const u = x - 5; if (z > 42.2 || z < 27.3) return { c: pick(T.wood, 2.6 - (z % 0.8), sx, sy) }; if (Math.abs(u) > 3.6 || z > 40.8 || z < 28.8) return { c: pick(T.teal, 1.7, sx, sy) }; const hl = 34.5 + Math.sin(u * 1.3) * 1.6 + Math.sin(u * 3) * 0.5, h2 = 31.4 + Math.sin(u * 1.1 + 2) * 1.1; if (Math.hypot(u - 1.6, z - 38.6) < 0.95) return { c: [226, 66, 56] }; if (z < h2) return { c: pick(P('#4a5490 #6a78ac #a4b0cc #e8e6dc'), 0.4 + (h2 - z) * 1.5, sx, sy) }; if (z < hl) return { c: pick(P('#8a96be #b4bed4 #dcdcd8 #f6eedc'), 0.6 + (hl - z) * 1.4, sx, sy) }; return { c: pick(P('#e8dcc0 #f6eedc #fffbee'), 1 + fbm(x, z) * 1.4, sx, sy) }; }
  // панели и нефритовая штукатурка с золотыми облаками
  if (z < 11.6) { if (z > 10.6) return { c: pick(GOLD, 1.2 + (z - 10.6) * 1.6, sx, sy) }; if (z < 1.6) return { c: pick(LAC, 0.8 + z * 0.6, sx, sy) }; const u = ((x + 60) % 7) / 7 - 0.5, v = (z - 6.1) / 9, e = Math.max(Math.abs(u) - 0.36, Math.abs(v) - 0.34); return { c: Math.abs(e) < 0.018 ? pick(GOLD, 1.5, sx, sy) : pick(WAIN, (e < 0 ? 2.1 : 1.3) + (Math.abs(e) < 0.05 ? (u + v > 0 ? 1 : -1) : 0) + fbm(x * 0.6, z * 0.6), sx, sy) }; }
  const i = Math.floor((x + 60) / 9.5 + (Math.floor((z - 12) / 7) & 1) * 0.5), j = Math.floor((z - 12) / 7), u = ((x + 60) / 9.5 + (j & 1) * 0.5 - i - 0.5) * 9.5, v = z - 12 - j * 7 - 3.5; let c = 1.6 + fbm(x * 0.09 + 3, z * 0.13) * 2.6 + (z - 12) * 0.022; c += (fbm(x * 1.4, z * 1.4) - 0.5) * 0.9; void i;
  const sw = (a: number, b: number, r: number) => Math.abs(Math.hypot(u - a, v - b) - r) < 0.17; if ((sw(-1, 0, 1) && v > -0.2) || (sw(0.6, 0.2, 1.3) && v > -0.2) || (sw(2.1, 0, 0.8) && v > -0.2) || (Math.abs(v + 0.25) < 0.16 && u > -2.8 && u < 3.8)) return { c: pick(P('#3a8a6c #6cae7c #c8c46c'), 1.1 + c * 0.18, sx, sy) };
  return { c: pick(JADE, c, sx, sy) };
}
/** Пол в точке (x, y): доски вдоль стены, светлый круг окна, тёплый отсвет. */
function floor(x: number, y: number, sx: number, sy: number): RGB {
  const wv = 5.2, j = Math.floor((y + 200) / wv), v = (y + 200) / wv - j, off = hash(j, 5) * 30, i = Math.floor((x + 200 + off) / 27), u = (x + 200 + off) / 27 - i, tone = hash(i, j) * 1.5; if (v < 0.06 || u < 0.012) return PLANK[0]; const edge = v < 0.14 ? 0.7 : v > 0.9 ? -0.6 : 0;
  const g = fbm(x * 0.12 + i * 7, y * 1.6 + j * 3), kn = Math.hypot((x + 200 + off) % 27 - 9 - hash(i, j, 2) * 10, (v - 0.5) * wv * 1.7), ring = kn < 2.6 && hash(i, j, 3) > 0.6 ? Math.sin(kn * 5) * 0.8 : 0; let c = 1.9 + tone + (g - 0.5) * 2.6 + edge + ring; if (Math.min(u, 1 - u) < 0.03 && Math.abs(Math.abs(v - 0.5) - 0.28) < 0.05) c -= 2;
  // свет окна лёг кругом с переплётом
  const lx = x - 17 - (y + 14) * 0.42, ly = (y + 16) * 0.92, d = Math.hypot(lx * 0.92, ly); if (d < 13.5) { const bar = Math.abs(lx) < 0.55 || Math.abs(ly) < 0.6 || Math.abs(d - 6.6) < 0.5 || (d > 6.6 && Math.abs(Math.abs(lx) - Math.abs(ly)) < 0.7); if (!bar) c += 1.55; }
  c -= 2.2 * Math.exp(-(y - WALL) / 3.4) + clamp((Math.abs(x) - 44) / 16) * 1.2 + clamp((y - 20) / 16) * 0.8; return pick(PLANK, c, sx, sy);
}

export class Place {
  z = new Float32Array(W * H).fill(1e9); pos = new Float32Array(W * H * 3); shut = new Uint8Array(W * H); obj = new Uint8Array(W * H);
  private day = new Uint32Array(W * H); private night = new Uint32Array(W * H); private win: number[] = []; private blend = new Uint32Array(W * H); private bk = -1;
  constructor() {
    const px = new Px(), D = px.data, near2: V3 = [0, 0, 0], gate: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, r: V3 = [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], tw = (WALL * S - CAM[1]) / r[1], tf = r[2] < -1e-4 ? -CAM[2] / r[2] : 1e9, t = Math.min(tw, tf), p = add(CAM, r, t); this.z[i] = t; let c: RGB, n: RGB | null = null;
      if (tf < tw) c = floor(p[0] / S, p[1] / S, x, y); else { const s = wall(p[0] / S, p[2] / S, x, y); if (s) { c = s.c; const e = p[2] / S; if (e > 40 && e < 46) c = mixc(c, [20, 10, 44], 0.34 * step(41, 46, e)); } else { c = [0, 0, 0]; this.win.push(i); this.z[i] = 1e9; } if (p[2] / S < 31.1 && p[0] / S > KT.door.x0 && p[0] / S < KT.door.x1) gate.push(i); }
      n = dusk(c, p, 0, 0, x, y); const o = i * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; this.night[i] = 0xff000000 | (n[2] << 16) | (n[1] << 8) | n[0];
    }
    const r = new Rig(); furniture(r); mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S); const sh = new Shade(); sh.build([r]); const base = new Uint8ClampedArray(D);
    // тени мебели на пол и стену, потом сама мебель днём и вечером
    for (let i = 0; i < W * H; i++) { if (this.z[i] > 1e8) continue; const p = add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], this.z[i]); if (sh.hit(p[0], p[1] + 0.3, p[2] + 0.2, 1.6)) { this.shut[i] = 1; for (let c = 0; c < 3; c++) base[i * 4 + c] *= SHADE[c]; const n = this.night[i], q = [n & 255, (n >> 8) & 255, (n >> 16) & 255].map((v, c) => v * (0.5 + SHADE[c] * 0.4)); this.night[i] = 0xff000000 | (q[2] << 16) | (q[1] << 8) | q[0]; } }
    const shot = (tint?: (c: RGB, p: V3, g: number) => RGB) => { px.obj.fill(0); px.z.set(this.z); D.set(base); paintRig(px, r, 1, { out: [24, 8, 34], inner: 1.6 }, sh, tint); };
    shot((c, p, g) => { const q = project(p); return dusk(c, p, g, 0, q[0] | 0, q[1] | 0); }); const u = new Uint32Array(D.buffer, D.byteOffset, W * H); for (let i = 0; i < W * H; i++) if (px.obj[i] || u[i] !== new Uint32Array(base.buffer)[i]) this.night[i] = u[i];
    shot(); this.day.set(u); for (let i = 0; i < W * H; i++) if (px.obj[i]) this.obj[i] = 1; for (const i of this.win) this.shut[i] = 1; this.win = this.win.filter((i) => !px.obj[i]); this.z.set(px.z); for (const i of gate) if (!px.obj[i]) this.z[i] += 60; for (let i = 0; i < W * H; i++) { const p = this.z[i] < 1e8 ? add(CAM, [RAY[i * 3], RAY[i * 3 + 1], RAY[i * 3 + 2]], this.z[i]) : near2; this.pos.set(p, i * 3); }
  }
  /** Комната целиком: k — вечер 0…1. */
  paint(px: Px, t: number, k: number): void {
    const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H); k = Math.round(clamp(k) * 24) / 24;
    if (k <= 0) d.set(this.day); else if (k >= 1) d.set(this.night); else { if (this.bk !== k) { this.bk = k; for (let i = 0; i < W * H; i++) { const a = this.day[i], b = this.night[i], m = (s: number) => Math.round(mix((a >> s) & 255, (b >> s) & 255, k)); this.blend[i] = 0xff000000 | (m(16) << 16) | (m(8) << 8) | m(0); } } d.set(this.blend); }
    const put = (i: number, c: RGB) => { d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; };
    for (const i of this.win) { const x = i % W, y = (i / W) | 0, tt = (WALL * S - CAM[1]) / RAY[i * 3 + 1]; put(i, view((CAM[0] + RAY[i * 3] * tt) / S, (CAM[2] + RAY[i * 3 + 2] * tt) / S, x, y, t, k)); }
    this.hearth(px, d, t); this.water(d, t, k);
  }
  /** Устье печи: арка, угли, язычки огня. */
  private hearth(px: Px, d: Uint32Array, t: number): void {
    void px; const a = (t / ROUND) * TAU, [x0, y0] = at2([-45.6, -37.9, 9.6]), [x1, y1] = at2([-34.4, -37.9, 0.6]), F = P('#3a0a18 #a01c1c #f0501c #ff9c30 #ffe070 #fffbd8');
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const i = y * W + x; if (this.pos[i * 3 + 1] / S > -37.2 || this.pos[i * 3 + 1] / S < -38.6) continue; const u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2), v = (y1 - y) / (y1 - y0), e = v < 0.55 ? Math.abs(u) : Math.hypot(u, (v - 0.55) / 0.45); if (e > 1) continue; if (e > 0.84) { const s = Math.floor(Math.atan2(v - 0.5, u) * 4); d[i] = s & 1 ? 0xff4c6ad4 : 0xff383c9c; continue; }
      let h = 0; for (let n = 0; n < 5; n++) { const c = -0.62 + n * 0.31, ph = n * 1.7; h = Math.max(h, (0.52 + 0.18 * Math.sin(a * (2 + (n % 3)) + ph) + 0.1 * Math.sin(a * 5 + ph * 2)) * (1 - Math.abs(u - c - 0.07 * Math.sin(a * 3 + ph + v * 5)) / 0.3)); } const q = (h - v) * 6 + (v < 0.16 ? 2 : 0); const c = q <= 0 ? ([44, 8, 26] as RGB) : F[clamp(Math.floor(q + bay(x, y) * 0.6), 0, 5)]; d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; }
  }
  private pool: { i: number; x: number; y: number }[] | null = null;
  /** Вода в бочке: дрожит и ловит окно. */
  private water(d: Uint32Array, t: number, k: number): void {
    if (!this.pool) { this.pool = []; const b = KT.barrel; for (let i = 0; i < W * H; i++) { const r2 = RAY[i * 3 + 2]; if (r2 >= 0) continue; const tt = (WATER * S - CAM[2]) / r2, x = (CAM[0] + RAY[i * 3] * tt) / S - b.x, y = (CAM[1] + RAY[i * 3 + 1] * tt) / S - b.y; if (Math.hypot(x, y) < 5.0 && tt < this.z[i] + 0.4) { this.pool.push({ i, x, y }); this.z[i] = tt; } } }
    const a = (t / ROUND) * TAU, R = T.water; for (const q of this.pool) { const v = 1.5 + Math.sin(q.x * 1.1 + a) * 0.6 + Math.sin(q.y * 1.7 - a * 2 + q.x * 0.6) * 0.6 - Math.exp((Math.hypot(q.x, q.y) - 5) * 1.4) * 1.2, gl = Math.hypot(q.x - 1.4 + Math.sin(a) * 0.2, (q.y + 1) * 1.6) < 1.1 ? 2 : 0, x = q.i % W, y = (q.i / W) | 0; let c = pick(R, v + gl, x, y); if (k > 0) c = mixc(c, [c[0] * 0.45 + 20, c[1] * 0.5 + 16, c[2] * 0.8 + 20], k); d[q.i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; }
  }
}
export { INK }; export const hexc = hex; void norm; void ray;
