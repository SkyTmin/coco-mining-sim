// Рама «Раската»: кольцо громовых барабанов вокруг картины. Искра бежит по медному проводу, барабаны бьют по очереди, внизу клубится туча, наверху громоотвод с кристаллом.
import { add, clamp, hex, hyp, mix, type Dec, type Prim, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, R, shape, slab, spin } from './kit';
const ROCK = R('#0c0c24', '#1e2040', '#383a60', '#60648c', '#989cc0'), COP = R('#5c1c24', '#a8482c', '#e48c44', '#ffcc80', '#fff4cc'), SKIN = R('#a8684c', '#e4b07c', '#ffe8bc', '#fffae4', '#ffffff'), RED = R('#5c0c28', '#a41c30', '#e4403c', '#ff8860'), VOLT = R('#0878a0', '#18c8dc', '#74f8f0', '#dcfff8', '#ffffff'), CL = R('#38245c', '#684084', '#a868a0', '#e8a0a8', '#ffd8c0'), ICE = R('#1888ac', '#48ccd8', '#98f4ec', '#e4fffa', '#ffffff');
export const opening = { w: 320, h: 400 };
export const ink: RGB = hex('#060618');
const F = box2(160, 200, 8), n = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Зигзаг-молния: расстояние до ломаной. */
const Z: [number, number][] = [[4, 14], [-5.5, 1], [2.5, 1], [-4, -14]];
const zz = (x: number, z: number, k: number) => { let d = 99; for (let i = 0; i < 3; i++) { const [ax, az] = Z[i], [bx, bz] = Z[i + 1], u = x / k - ax, v = z / k - az, p = bx - ax, q = bz - az, h = clamp((u * p + v * q) / (p * p + q * q)); d = Math.min(d, hyp(u - p * h, v - q * h)); } return d * k; };
// барабаны по часовой от верхнего левого угла; доля круга, когда в него бьёт искра
const D: [number, number, number][] = [[-187, 214, 33], [-96, 240, 25], [96, 240, 25], [187, 214, 33], [201, 74, 27], [201, -74, 27], [187, -206, 33], [-187, -206, 33], [-201, -74, 27], [-201, 74, 27]];
const hit = (i: number, t: number) => { const q = ((t * 2 - i / 10) % 1 + 1) % 1; return q < 0.3 ? Math.exp(-q * 16) * Math.cos(q * 40) : 0; };
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [];
  // ——— базальт в трещинах, в трещинах ток ———
  const crack: Dec = (q) => { const x = q[1], z = q[2], d = F(x, z), along = Math.abs(x) > 160 ? z : x, side = Math.abs(x) > 160 ? 1 : 0, w = Math.sin(along * 0.09 + side) * 5 + Math.sin(along * 0.23) * 2.4, l = Math.abs(d - 12 - w); const a = Math.atan2(x / 160, z / 200) / 6.2832, run = (((a - t * 2) % 1) + 1) % 1; if (l < 0.95) return run > 0.86 ? VOLT[3] : run > 0.7 ? VOLT[1] : ROCK[0]; if (l < 2 && run > 0.92) return VOLT[1]; const j = Math.floor(along / 27 + (side ? 0.4 : 0)); if (Math.abs(((along / 27 + (side ? 0.4 : 0)) % 1 + 1) % 1 - 0.5) > 0.475) return ROCK[0]; return n(j, side) > 0.6 ? ROCK.slice(1).concat([ROCK[4]]) : n(Math.floor(x / 3), Math.floor(z / 3)) > 0.95 ? ROCK[0] : null; };
  o.push(band(F, -3, 25, 9, ROCK, crack), bead(F, -1.6, 2.2, 9, COP), bead(F, 25, 2.6, 5, COP));
  // ——— провод-обруч: идёт от барабана к барабану, провисает ———
  const spark = (t * 2 * 10) % 10;
  for (let i = 0; i < 10; i++) { const A = D[i], B = D[(i + 1) % 10]; if (i === 6 || i === 1) continue; const N = 9, out = i === 0 || i === 2 ? [0, 9] : i === 3 || i === 4 || i === 5 ? [11, 0] : [-11, 0]; let p: V3 | null = null; for (let k = 0; k <= N; k++) { const u = k / N, e = Math.sin(u * Math.PI), q: V3 = [mix(A[0], B[0], u) + out[0] * e, 4, mix(A[1], B[1], u) + out[1] * e]; if (p) { o.push(cone(p, q, 4.4, 4.4, COP, 0, (_q, _n, w) => (((w[0] + w[2] * 1.3 + 900) % 6) < 1.4 ? COP[1] : null))); } p = q; }
    const u = spark - i; if (u >= 0 && u < 1) { const e = Math.sin(u * Math.PI), q: V3 = [mix(A[0], B[0], u) + out[0] * e, 14, mix(A[1], B[1], u) + out[1] * e]; o.push({ ...slab(q, spin(t * 90), 20, (x, z) => (Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(z)) - 3.9) * 2.2, 2, VOLT, (w) => (hyp(w[1], w[2]) < 4.5 ? VOLT[4] : VOLT[2]), 0.4), flat: true }); } }
  // ——— туча внизу: завитки, медленно дышит ———
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const x = s * (14 + i * 23), r = 19 + n(i, s + 3) * 9 - i * 0.8, b = Math.sin(T + i * 1.3 + s) * 1.8; o.push(ell([x, 10 + (i % 2) * 8, -236 + (i % 2) * 10 + b - Math.max(0, i - 4) * -2], FR, [12, r + b * 0.5, r * 0.86], CL, 5, (q) => { const a = Math.atan2(q[2], q[1] * s), d = hyp(q[1], q[2] / 0.86) / r, w = (((d * 1.7 - a / 6.283) % 1) + 1) % 1; return i % 2 && w < 0.12 && d < 0.86 ? CL[1] : null; })); }
  // из тучи бьют короткие молнии
  for (let i = 0; i < 3; i++) { const q = (t * 3 + i / 3) % 1; if (q > 0.22) continue; const x0 = [-62, 70, 6][i]; let p: V3 = [x0, 32, -250]; for (let k = 1; k <= 4; k++) { const r: V3 = [x0 + (k % 2 ? 8 : -6) + k * (i - 1) * 3, 32, -250 - k * 8]; o.push({ ...cone(p, r, 2.6 - k * 0.45, 2.2 - k * 0.45, VOLT, 0, () => (q < 0.12 ? VOLT[4] : VOLT[2])), flat: true }); p = r; } }
  // ——— барабаны ———
  D.forEach(([x, z, r], i) => {
    const h = hit(i, t), a = Math.atan2(z, x), jx = Math.cos(a) * h * 3.4, jz = Math.sin(a) * h * 3.4, c: V3 = [x + jx, 12, z + jz], hot = h > 0.25;
    o.push(shape(c, FR, r + 14, (f, u, v) => { const d = hyp(u, v), bulge = r - (f * f) / 46; return Math.max(d - bulge, Math.abs(f) - 13) * 0.8; }, RED, (q) => { const A2 = Math.atan2(q[2], q[1]); return Math.abs(Math.sin(A2 * 8)) > 0.97 ? RED[0] : null; }));
    o.push(slab([c[0], 25 + h * 2.4, c[2]], FR, r + 4, (u, v) => hyp(u, v) - r + 5, 2, SKIN, (q) => { const d = hyp(q[1], q[2]); return zz(q[1], q[2], r / 21) < r * 0.105 ? (hot ? VOLT[1] : RED) : Math.abs(d - r * 0.8) < 0.9 ? (hot ? VOLT[1] : COP[1]) : hot && d < r * 0.76 ? VOLT[3] : null; }, 1));
    o.push(shape([c[0], 23, c[2]], FR, r + 4, (f, u, v) => hyp(hyp(u, v) - r + 2.5, f) - 3.2, COP)); const N = r > 30 ? 12 : 10; for (let k = 0; k < N; k++) { const b = (k / N) * 6.2832; o.push(ell([c[0] + Math.cos(b) * (r - 2.5), 27, c[2] + Math.sin(b) * (r - 2.5)], FR, [2, 2, 2], COP)); }
    if (h > 0.12) for (let k = 0; k < 7; k++) { const b = (k / 7) * 6.2832 + i, r0 = r + 5 + (1 - h) * 7, p: V3 = [c[0] + Math.cos(b) * r0, 30, c[2] + Math.sin(b) * r0], e: V3 = [c[0] + Math.cos(b) * (r0 + 9 * h), 30, c[2] + Math.sin(b) * (r0 + 9 * h)]; o.push({ ...cone(p, e, 1.8, 0.8, VOLT, 0, () => VOLT[2]), flat: true }); }
  });
  // ——— громоотвод: камень-зуб, медная спираль, кристалл ———
  { const g = 0.5 + 0.5 * Math.sin(T * 2);
    o.push(shape([0, 4, 226], FR, 46, (f, x, z) => Math.max(Math.abs(x) - 40 + (z + 8) * 0.95 + Math.sin(z * 0.6) * 1.2, -z - 8, Math.abs(f) - 13 + z * 0.2, z - 30) * 0.65, ROCK, (q) => (zz(q[1], q[2] - 8, 0.8) < 1.5 ? VOLT[g > 0.5 ? 3 : 1] : n(Math.floor(q[1] / 4), Math.floor(q[2] / 4)) > 0.9 ? ROCK[0] : null)));
    for (let k = 0; k < 4; k++) o.push(shape([0, 5, 249 + k * 5.4], spin(0.14, -0.2), 17, (f, x, z) => hyp(hyp(f, x) - 10 + k * 1.5, z) - 2, COP)); o.push(cone([0, 5, 244], [0, 5, 272], 3.6, 2.6, COP));
    o.push(shape([0, 8, 274 + g * 0.8], spin(0), 16, (f, x, z) => (Math.abs(x) * 1.2 + Math.abs(f) + Math.abs(z) * 0.62 - 8) * 0.55, ICE)); for (const s of [1, -1]) o.push(shape([s * 27, 8, 247], spin(-s * 0.5), 20, (f, x, z) => (Math.abs(x) * 1.5 + Math.abs(f) + Math.abs(z) * 0.5 - 8.5) * 0.5, ICE), shape([s * 41, 8, 236], spin(-s * 0.95), 14, (f, x, z) => (Math.abs(x) * 1.5 + Math.abs(f) + Math.abs(z) * 0.55 - 6.5) * 0.5, ICE)); }
  void add; return o;
}
