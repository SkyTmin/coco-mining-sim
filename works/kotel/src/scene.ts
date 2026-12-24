// Ночной пляж: полосы неба как на гравюре, бирюзовая вода со светящейся пеной, медузы-фонари на верёвке, лужа у стекла.
import { tint } from '../engine/palette';
import { H, project, type Px, W } from '../engine/all';
import type { Rig } from '../engine/rig';
import { bone, hide } from '../engine/body';
import { cube, teacup } from './crab';
import { add, bay, curve, EYE, F3, fbm, frame, hash, lathe, mix, norm, nz, P, pick, S, sat, smoothLine, step, TAU, type Mat, type RGB, type Spot, type V3 } from './kit';
import type { Still } from './show';
import { M, T } from './skin';
const SKY = P('лазурь0 бирюза0.6 бирюза1 бирюза1.5 бирюза2.2 бирюза3 бирюза4 янтарь5 янтарь4'), SEA = P('лазурь0 бирюза0.6 бирюза1 бирюза2 бирюза3 бирюза4 бирюза5'), SAND = P('дерево0 кость0.6 дерево1.1 кость1.3 дерево1.9 кость2.3 дерево4'), WARM = P('дерево0 дерево1 янтарь1.3 янтарь2 янтарь3 янтарь4 янтарь5'), POOL = P('лазурь0 бирюза0.6 бирюза1 бирюза1.6 бирюза2.5 бирюза4 бирюза5');
export const ROUND = 4, SHORE = (x: number) => -40 + 5 * Math.sin(x / 15) + 3 * Math.sin(x / 6.3 + 1), PO = { x: 23, y: 37, rx: 25, ry: 12.5 };
/** Лужа: 0 в середине, 1 на берегу. */
const pool = (x: number, y: number) => { const a = Math.atan2((y - PO.y) / PO.ry, (x - PO.x) / PO.rx); return Math.hypot((x - PO.x) / PO.rx, (y - PO.y) / PO.ry) / (1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7)); };
const ROPE = smoothLine([[-47, -16, 47], [-31, -15, 41.5], [-12, -14, 41.5], [2, -14, 46.8], [18, -14, 41.6], [34, -15, 41], [48, -16, 47]], 48);
export const LAMPS = [[-36, 40.4, 0], [-24, 39.0, 1], [-11.5, 39.3, 2], [15, 40.2, 1], [27, 38.4, 0], [39.5, 40.6, 2]].map(([x, z, k]) => ({ p: [x, -14.5, z - 4] as V3, k })), GLOW: RGB[] = [tint('коралл4'), tint('янтарь3.6'), tint('бирюза3.6')];
let LP: { x: number; y: number; k: number }[] | null = null;
const halo = (x: number, y: number, c: RGB, k = 1): RGB => { LP ??= LAMPS.map((l) => { const q = project([l.p[0] * S, l.p[1] * S, l.p[2] * S]); return { x: q[0], y: q[1], k: l.k }; }); let o = c; for (const l of LP) { const d = Math.hypot(x - l.x, y - l.y) / 44, a = Math.floor(sat(1 - d) * 4 + bay(x, y) * 0.9) / 4 * 0.42 * k; if (a > 0) { const g = GLOW[l.k]; o = [mix(o[0], g[0], a), mix(o[1], g[1], a), mix(o[2], g[2], a)]; } } return o; };
const cape = (x: number) => 97 - 22 * step(300, 392, x) - 5 * nz(x / 12, 3) * step(290, 330, x);
export function spot(x: number, y: number, r: V3): Spot {
  const tg = r[2] < -1e-4 ? -EYE[2] / r[2] : 1e9, gx = EYE[0] + r[0] * tg, gy = EYE[1] + r[1] * tg;
  if (tg > 1e8 || gy < -900) { // небо ровными полосами, край полосы волнистый — как мазок по доске
    const cap = cape(x); if (y > cap && x > 292) return [1400, halo(x, y, pick(P('лазурь0 бирюза0.5 бирюза1 бирюза1.5'), 0.4 + (y - cap < 2 ? 2 : 0) + nz(x / 7, y / 5) * 1.6, x, y, 0.4)), false];
    const mx = Math.hypot(x - 92, y - 34), m2 = Math.hypot(x - 100, y - 30); if (mx < 17 && m2 > 15) return [1500, [255, 246, 214], false];
    const w = 2.4 * Math.sin(x / 34 + 0.6) + 1.6 * Math.sin(x / 13), v = (y + w) / 103; let c = pick(SKY, v * v * 7.4 + v * 1.4, x, y, 0.5); const cl = fbm(x / 60 + 2, y / 9 + x / 200); if (cl > 0.57 && y > 26) c = pick(SKY, v * v * 7.4 + v * 1.4 + (cl > 0.62 ? 1.7 : 0.9), x, y, 0.2);
    if (hash(x, y) > 0.9965 && y < 70) c = hash(y, x) > 0.5 ? [255, 255, 240] : tint('лазурь4.6'); if (hash(x >> 1, (y >> 1) + 50) > 0.999 && y < 60) c = [255, 255, 255]; return [1500, halo(x, y, c), false]; }
  if (gy < SHORE(gx)) return [tg, tint('лазурь0'), false];
  const d = pool(gx, gy); if (d < 1) return [tg + (d < 0.94 ? 1 : 0), POOL[1], false];
  // песок: рябь, светлый мокрый край, тёплый круг от чайника
  const heat = Math.exp(-(((gx - 2) / 25) ** 2) - ((gy - 5) / 15) ** 2), rip = Math.sin(gy * 1.1 + 2.5 * nz(gx / 9, gy / 6) + gx * 0.08), n = fbm(gx / 6, gy / 4), wet = sat(1 - (gy - SHORE(gx)) / 9), edge = d < 1.09 ? 1.4 : 0;
  let v = 1.9 + n * 1.9 + rip * 0.42 - wet * 1.3 + edge + sat((gy + 30) / 100) * 0.4; const g = hash(x, y); if (g > 0.985) v += 1.3; else if (g < 0.02) v -= 1.2; const hot = heat * 1.5 + (bay(x, y) - 0.5) * 0.24;
  const c = hot > 0.52 ? pick(WARM, v - 0.6 + heat * 1.5, x, y, 0.5) : hot > 0.36 ? pick(WARM, v - 1.0, x, y, 0.5) : pick(SAND, v, x, y, 0.5);
  // дорожка следов к чайнику
  for (const f of TRACK) { const u = Math.hypot((gx - f[0]) / 1.0, (gy - f[1]) / 0.75); if (u < 1) return [tg, SAND[1], true]; if (u < 1.6 && gy > f[1]) return [tg, SAND[5], true]; } return [tg, halo(x, y, c, 0.5), true];
}
const TRACK: [number, number][] = Array.from({ length: 22 }, (_, i) => { const u = i / 21, x = 74 - u * 46, y = -22 + u * 17 + 2 * Math.sin(u * 9); return [x + (i % 2) * 0.6, y + (i % 2 ? 2.6 : -2.6)]; });
let sea: { i: number; x: number; y: number; s: number }[] | null = null, wet: { i: number; x: number; y: number; d: number }[] = [];
/** Вода живёт по кругу: гребни идут к берегу, пена светится, маяк моргает, в луже дрожат фонари. */
export function live(px: Px, t: number, st: Still): void {
  if (!sea) { sea = []; for (let i = 0; i < W * H; i++) { if (st.set[i] || !st.shut[i]) continue; const x = st.pos[i * 3] / S, y = st.pos[i * 3 + 1] / S, z = st.pos[i * 3 + 2] / S; if (z > 3 || y < -890) continue; if (y < SHORE(x)) sea.push({ i, x, y, s: SHORE(x) }); else { const d = pool(x, y); if (d < 1.02) wet.push({ i, x, y, d }); } } }
  const d = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H), put = (i: number, c: RGB) => { d[i] = 0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]; }, ph = (t / ROUND) * TAU;
  for (const q of sea) { const X = q.i % W, Y = (q.i / W) | 0, far = q.s - q.y, k = Math.log(1 + far / 9), wob = 0.7 * Math.sin(q.x / (9 + far * 0.25) + 1) + 0.4 * Math.sin(q.x / 5.2 + ph), u = (k * 3.1 + wob * 0.5) * 1.0 + t / ROUND * 2, c = u - Math.floor(u), foam = far < 2.6 + 1.6 * Math.sin(ph) + 0.8 * Math.sin(q.x * 0.9) + 0.6 * nz(q.x, 3), br = c < 0.13 && nz(q.x / (4 + far * 0.2), Math.floor(u)) > 0.4 - 0.2 * Math.exp(-far / 20); let v = 1.2 + 1.5 * (1 - c) - k * 0.12 + 0.5 * nz(q.x / (3 + far * 0.1), q.y / 3); if (br) v = far < 40 ? 6 : 5; else if (c < 0.24) v += 1.1; if (foam) v = nz(q.x * 1.2, q.y * 1.4) > 0.45 ? 6 : 5; const mo = Math.abs(X - 92 - 5 * Math.sin(Y * 0.9 + ph)) < 9 + (Y - 100) * 0.12 && c < 0.5 && far > 20; if (mo) v += 2; put(q.i, halo(X, Y, pick(SEA, v, X, Y, 0.4), 0.8)); }
  for (const q of wet) { const X = q.i % W, Y = (q.i / W) | 0, rim = Math.max(0, (q.d - 0.8) * 5), rp = Math.sin(q.y * 2.2 + 1.2 * Math.sin(q.x * 0.5 + ph) + ph); let c: RGB = pick(POOL, 1.3 + rp * 0.55 + rim * 1.6 + (q.d > 0.97 ? 1.6 : 0), X, Y, 0.45); for (const l of LAMPS) { const dx = q.x - l.p[0] * 0.78 - 0.5 * rp, dy = (q.y - 33 - (l.p[2] - 34) * 0.8) / 3.2; if (Math.abs(dx) < 1.7 * (1 - dy * dy * 0.6) && Math.abs(dy) < 1 && rp > -0.5) c = GLOW[l.k]; } const oc = Math.hypot((q.x - 25) / 8.6, (q.y - 37) / 5), rg = (oc - 1) * 2.4 - t / ROUND; if (oc < 1.9 && oc > 0.8 && rg - Math.floor(rg) < 0.24 && nz(q.x * 0.5, 3) > 0.3) c = POOL[oc < 1.35 ? 6 : 5]; if (hash(X, Y) > 0.994) c = [220, 255, 240]; put(q.i, c); }
  const b = Math.max(0, Math.cos(ph)); // маяк на мысу
  for (let y = 48; y < 77; y++) { const w = 2.2 + (y - 48) * 0.09; for (let x = Math.round(371 - w); x <= 371 + w; x++) if (!st.set[y * W + x]) px.set(x, y, y < 51 ? tint('алый3') : y < 56 ? (b > 0.2 ? [255, 250, 200] : tint('янтарь4')) : ((y - 56) / 5 | 0) % 2 ? tint('алый3') : x > 372 ? tint('камень4') : tint('камень5')); }
  if (b > 0.15) for (let x = 0; x < W; x++) { const dx = x - 371, h = Math.abs(dx) * 0.075 + 0.6; if (Math.abs(dx) < 4) continue; for (let y = Math.max(0, Math.ceil(53 - h - dx * 0.05)); y <= 53 + h - dx * 0.05 && y < 97; y++) { const i = y * W + x; if (st.set[i] || (x > 300 && y > cape(x))) continue; if (bay(x, y) < b * 0.62 * (1 - Math.abs(dx) / 420)) { const o = i * 4; for (let c = 0; c < 3; c++) px.data[o + c] = mix(px.data[o + c], [255, 246, 200][c], 0.42); } } }
}
const up = (x: number, y: number, z: number) => new F3([x, y, z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]);
const ROCK: Mat = { T: T.rock, grain: 0.9 };
export function props(r: Rig): void {
  r.skin = 9000; // столбы из плавника, верёвка, медузы
  for (const s of [-1, 1]) { const x = s * 46.5, Q: V3[] = [[x, -16, -1], [x - s * 1.2, -16, 14], [x + s * 0.8, -16, 30], [x, -16, 49]]; hide(r, bone(smoothLine(Q, 8), Array.from({ length: 9 }, (_, i) => { const w = 2.3 - i * 0.1 + 0.3 * Math.sin(i * 2.3); return [w, w, w] as [number, number, number]; }), [0, 1, 0]), { n: 12, m: 30, cap1: true, mat: { ...M.wood, alt: (q) => (Math.abs(nz(q[1] * 1.1, q[0] * 0.18) - 0.5) < 0.05 ? [T.wood[0], T.wood[0], T.wood[1], T.wood[1], T.wood[2]] : null) } }); for (let i = 0; i < 4; i++) lathe(r, up(x + 0.2 * Math.sin(i * 3), -16, 43.6 + i * 1.35), [[-0.75, 2.0], [0, 2.75], [0.75, 2.0]], { T: T.shell, bias: -0.25, alt: (q) => (Math.abs((((q[1] * 0.55 + q[0]) % 1) + 1) % 1 - 0.5) < 0.12 ? [T.shell[0], T.shell[1], T.shell[1], T.shell[2], T.shell[2]] : null) }, { n: 16, m: 6 }); }
  curve(r, ROPE, 0.42, 0.42, { T: T.shell, bias: -0.3 });
  LAMPS.forEach(({ p, k }, i) => { const TT = [T.jel, T.jy, T.jt][k], F = up(...p), m: Mat = { T: TT, glow: 0.8, bias: 0.05, alt: (q) => (Math.abs(((q[1] / 2.0) % 1 + 1) % 1 - 0.5) > 0.4 ? [TT[0], TT[1], TT[1], TT[2], TT[2]] : null) }; r.cap([p[0], p[1], p[2] + 4.6], F.p(0, 0, 3), 0.25, 0.25, { T: T.shell }); lathe(r, F, [[-1.5, 3.9], [-0.6, 4.1], [1.2, 3.5], [2.6, 2.0], [3.2, 0.3]], m, { n: 20, m: 10, two: { T: [TT[3], TT[3], TT[4], TT[4], TT[4]], glow: 0.8 } }); for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU, L = 5 + 3 * hash(i, j); curve(r, smoothLine([F.p(Math.cos(a) * 2.8, Math.sin(a) * 2.8, -1.3), F.p(Math.cos(a) * 2.9 + 0.4, Math.sin(a) * 2.6 + 0.8, -1.3 - L * 0.5), F.p(Math.cos(a) * 2.2, Math.sin(a) * 2.6 - 0.5, -1.3 - L)], 6), 0.4, 0.14, { T: TT, glow: 0.7 }); } });
  // плоский камень-стойка справа: стопка чашек, сахарница, полотенце
  const st = up(37, 4, 0); lathe(r, st, [[-1, 13.5], [3, 13], [7, 11.6], [8.6, 10.6], [9.2, 9]], { ...ROCK, alt: (q) => (q[0] > 9 && nz(q[1] * 0.4, 2) > 0.45 ? T.slug : null) }, { n: 30, m: 16, cap1: true, bump: (_t, a) => 0.09 * Math.sin(a * 5 + 1) + 0.06 * Math.sin(a * 9) }); const tp = 9.4;
  for (let i = 0; i < 4; i++) teacup(r, [32.4 + 0.35 * Math.sin(i * 2.1), 7, tp + i * 2.5], 0.86, 0, [T.por, T.jt, T.por, T.jel][i], [0, 0.04, -0.05, 0.08][i]);
  lathe(r, up(41.5, 6, tp), [[0, 2.4], [1.2, 3.6], [3.6, 3.9], [5, 3.1]], { T: T.shell, spec: true, alt: (q) => (Math.abs(q[0] - 3) < 0.35 ? T.blue : null) }, { n: 22, m: 10, two: { T: T.shell, bias: -0.3 } }); for (const [a, b, c] of [[-1, 0.6, 4.6], [1.2, 0.2, 4.9], [0, -0.4, 6.4], [0.3, 1.6, 4.9]]) cube(r, [41.5 + a, 6 + b, tp + c], [hash(a, 1) - 0.5, 1, 0.2], [0, 0.2, 1]);
  // камни с ракушками слева, крупная раковина и звёздный песок
  for (const [x, y, R, h] of [[-50, -4, 11, 13], [-35.5, -8, 6.6, 7], [53, -6, 9, 11]]) lathe(r, up(x, y, -1), [[0, R], [h * 0.4, R * 0.92], [h * 0.8, R * 0.62], [h, R * 0.2]], { ...ROCK, alt: (q) => (q[0] > h * 0.62 && nz(q[1] * 0.35, q[0] * 0.3) > 0.42 ? T.slug : null) }, { n: 24, m: 14, cap1: true, bump: (t, a) => 0.1 * Math.sin(a * 4 + x) + 0.07 * Math.sin(a * 7 + t * 5) });
  const sh = (x: number, y: number, k: number, a: number, TT: RGB[]) => { const F = F3.yaw(a, [x, y, 0.6 * k]).pitch(-0.5); for (let i = -4; i <= 4; i++) { const g = i * 0.27, d = F.v(Math.cos(g), Math.sin(g), 0.1); r.cap(F.o, add(F.o, d, 3.2 * k * (1 - 0.02 * i * i)), 0.3 * k, 0.72 * k, { T: TT, spec: true }); } }; sh(-8, 40, 1.2, 1.3, T.shell); sh(-13, 24, 0.9, 2.1, T.star); sh(50, 22, 1.2, 1.9, T.jel); sh(14, 21, 0.7, 0.6, T.shell); sh(-47, 14, 0.9, 1.2, T.jt);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.2, x = PO.x + Math.cos(a) * (PO.rx + 1.4), y = PO.y + Math.sin(a) * (PO.ry + 1.0); if (y > 49) continue; r.ell(up(x, y, 0.5), [0, 0, 0], [1.4 + hash(i, 1), 1.7 + 1.3 * hash(i, 2), 1.0 + hash(i, 3)], ROCK); }
  // водоросли на краю лужи
  for (const [x, y] of [[3, 30], [46, 33]]) for (let i = 0; i < 6; i++) { const g = i - 2.5; curve(r, smoothLine([[x + g * 0.6, y, 0], [x + g * 1.2, y - 0.6, 3], [x + g * 1.5 + 0.8, y, 5.5 + (i % 3)], [x + g * 2.3 + 1.4, y, 8 + (i % 3) * 1.2]], 8), 0.8, 0.25, { T: T.slug, spec: true }); } void norm; void frame;
}
