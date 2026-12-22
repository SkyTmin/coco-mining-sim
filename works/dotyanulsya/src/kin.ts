// Конструктор предка: хребет, голова, четыре лапы, плавники, шкура. Все от червячка до человека собраны из одних и тех же
// чисел, поэтому один плавно становится другим. Семейная примета у всех: янтарный глаз со звездой и рыжий хохолок.
import { add, at, basis, clamp, cone, cross, ell, hyp, inv, joint, len, mix, mixV, norm, part, REL, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { cells, CLAW, F1, F2, F3, h2, INK, MAW, MINT, n1, n2, R, TONG, WHITE } from './paint';
/** m основной, d тёмный, e светлый/край, b живот, bd складки живота. kind: чешуя, шерсть, мягкое тело, голая кожа. */
export interface Skin { m: Ramp; d: Ramp; e: Ramp; b: Ramp; bd: Ramp; kind: 'scale' | 'fur' | 'soft' | 'bare'; belly: number; from: number; band?: (x: number, t: number) => boolean; more?: 'worm' | 'lancet' | 'fish' }
export interface Limb { u: number; out: V3; end: V3; l: [number, number]; r: [number, number, number]; pole: V3; n: number; d: number; w: number; dir: V3; aim: number; fin: number; claw: number; pad: Ramp; spread: number; thumb: number; curl: number }
export interface Head { yaw: number; pitch: number; roll: number; fwd: number; r: V3; sn: [number, number, number, number]; eye: [number, number, number, number, number]; gaze: [number, number]; mouth: number; ear: [number, number, number, number]; nose: number; noseC: Ramp; brow: number; face: number; ball: number; hair: number; hairC: Ramp; lip: number; feel: number; whisk: number; lid: number; paint: number }
export interface Robe { k: number; m: Ramp; d: Ramp; spot: Ramp; top: number; drop: number; r: [number, number]; beads: number }
export interface Kin { s: V3[]; r: number[]; side: V3; up: V3; skin: Skin; next: Skin | null; f: number; head: Head; limbs: Limb[]; tail: [number, V3, number]; dors: [number, number, number][]; tuft: number; ruff: number; fluff: number; gill: number; chest: [number, V3, number, number]; robe: Robe; k: number }
const HL = (c: Ramp): Ramp => [c[1], c[2], c[3], c[4] ?? c[3], c[4] ?? c[3]];
const hl = new Map<Ramp, Ramp>(); const HI = (c: Ramp): Ramp => { let q = hl.get(c); if (!q) hl.set(c, (q = HL(c))); return q; };
const rej = (v: V3, f: V3): V3 => norm(add(v, f, -(v[0] * f[0] + v[1] * f[1] + v[2] * f[2])));
const fr = (x: number) => x - Math.floor(x), BLUSH = R('#a83c4c', '#dc6454', '#f48468', '#ffa890'), SHELL = R('#8c6078', '#d8a898', '#fff0d8', '#ffffff', '#ffffff');
/** Чешуя рядами: [сдвиг света, номер чешуйки]. */
export function rows(x: number, y: number, w: number): [number, number] { const v = y / (w * 0.82), j = Math.floor(v), u = x / w + (j & 1) * 0.5, i = Math.floor(u), a = u - i - 0.5, b = v - j - 0.5, d = hyp(a, b * 0.95); return [d > 0.47 ? -0.42 : a * 0.42 - b * 0.12 + 0.05, h2(i, j, 611)]; }
/** Шерсть: прядки вдоль тела. */
export function hairs(x: number, y: number): number { return (n2(x * 0.17 + y * 0.12, y * 0.85, 621) - 0.5) * 0.72 + (n2(x * 0.42, y * 1.7, 622) - 0.5) * 0.36; }
/** Плавник веером: перепонка, лучи, зубчатый край. */
export function fan(g: string, a: V3, d: V3, up: V3, L: number, spread: number, n: number, c: Ramp[] = [F1, F2, F3]): Prim[] {
  if (L < 1.5) return []; const f = norm(d), u = rej(up, f), m: M3 = { f, s: cross(u, f), u };
  return part(g, [shape(add(a, f, L * 0.5), m, L, (x, y, z) => { const q = x + L * 0.5, r = hyp(q, z), t = Math.atan2(z, q); return Math.max(r - L * (0.88 + Math.cos((t * n * 2) / spread) * 0.06), (Math.abs(t) - spread) * r, Math.abs(y) - 1.5 + (r / L) * 0.6) * 0.75; }, c[1], (q) => { const x = q[0] + L * 0.5, r = hyp(x, q[2]) / L, t = Math.atan2(q[2], x), k = fr((t / spread) * n * 0.5), ray = Math.abs(k - 0.5) < 0.15; REL.v = ray ? 0.3 : (k - 0.5) * 0.3 - (fr(r * L * 0.17) < 0.2 ? 0.25 : 0); if (ray) return r > 0.8 ? c[1] : c[0]; if (r < 0.7 && h2(Math.floor(r * 7), Math.floor((t / spread) * n * 0.5), 631) > 0.82) return c[0]; return r > 0.74 ? c[2] : r > 0.44 ? c[1] : c[0]; })]);
}
/** Глаз: белок, янтарь с лучиками, зрачок, звезда, веко. */
function eyeball(c: V3, m: M3, r: number, g: [number, number], rim: Ramp, lid: number): Prim {
  return ell(c, m, [r * 0.86, r, r], F3, 0, (q): Ramp | RGB => {
    const u = q[1] / r, v = q[2] / r, top = 1.02 - lid * 1.75; if (v > top) return v < top + 0.9 / r + 0.08 ? INK : rim; if (hyp(u, v) > 0.93) return rim;
    const x = u - g[0], y = v - g[1], h = hyp(x, y), k = Math.min(1.6, 9 / r), a = Math.abs(x + 0.14), b = Math.abs(y - 0.14);
    if (a + b < 0.2 * k + 0.02 || (r > 7 && ((a < 0.08 && b < 0.36) || (b < 0.08 && a < 0.36)))) return MINT[4]; if (r > 6 && hyp(x - 0.2, y + 0.22) < 0.1 * k) return MINT[2];
    if (h < 0.46) return INK; if (h < 0.73) return h > 0.64 ? F2[1] : Math.sin(Math.atan2(y, x) * 9) > 0.55 ? F2[2] : y < -0.05 ? F3[2] : F3[1]; if (h < 0.8 && r > 6) return INK; return v > top - 0.28 || hyp(u, v) > 0.84 ? SHELL[1] : WHITE;
  });
}
export interface Shot { whiskers: [V3, V3][]; prims: Prim[]; hc: V3; hm: M3; hands: V3[]; elbows: V3[]; mouth: V3 }
/** Плавник не бывает виден ребром: веер довёрнут к зрителю хотя бы на треть. */
const broad = (f: V3, v: V3): V3 => { let n = cross(f, v); if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; const w = rej([0, 1, 0], f), k = clamp(0.62 - n[1], 0, 0.62); return norm(cross(norm(add(n, w, k * 1.5)), f)); };
export function kin(K: Kin): Shot {
  const whiskers: [V3, V3][] = [], o: Prim[] = [], S = K.s, n = S.length, k = K.k, A = K.skin, Z = K.next, h = K.head, big = (v: number) => v * k;
  let tot = 0; const X: number[] = [0]; for (let i = 0; i < n - 1; i++) { tot += len(sub(S[i + 1], S[i])); X.push(tot); }
  /** Чья шкура в этом месте: волна перемены идёт от головы к хвосту клочками. w — доля пути от хвоста к голове. */
  let edge = false; const whose = (w: number, p: V3): Skin => { edge = false; if (!Z) return A; const [, id] = cells(p[0] + p[1] * 0.6, p[2], 5 * Math.max(0.6, k), 641), e = 1.12 - w * 0.92 + (id - 0.5) * 0.2 - K.f * 1.36; edge = Math.abs(e) < 0.028; return e < 0 ? Z : A; };
  const tex = (C: Skin, x: number, a: number, r: number): Ramp | RGB => {
    x /= k; r /= k; let t = Math.abs(a); if (x < C.from) t = Math.min(t, 1.5); const y = a * Math.max(7, r), hx = tot / k - x;
    if (edge) return MINT[3];
    if (C.kind === 'fur') {
      REL.v = hairs(x, y); const wob = Math.sin(x * 0.4) * 0.08 + (n2(x * 0.5, y * 0.5, 623) - 0.5) * 0.3; if (t > C.belly + wob) return C.b; const [, id] = cells(x * 0.45, y + Math.sin(x * 0.4) * 0.6, 2.4, 5);
      if (t > C.belly - 0.26 + wob && id > 0.45) return C.b; if (C.band?.(x + (n2(x * 0.6, y * 0.6, 624) - 0.5) * 4, t)) return id > 0.16 ? C.d : C.m; return id > 0.86 ? C.d : id < 0.12 ? C.e : C.m;
    }
    if (C.kind === 'bare') { REL.v = (n2(x * 0.12, y * 0.2, 651) - 0.5) * 0.3; return h2(Math.floor(x), Math.floor(y), 652) > 0.985 ? C.d : C.m; }
    if (C.kind === 'soft') {
      const q = fr(x / 6.4); REL.v = q < 0.16 ? -0.5 : 0.2 - q * 0.34;
      if (C.more === 'worm') { if (hx > 28 && hx < 46) { REL.v = (q - 0.5) * 0.2 + 0.18; return C.e; } if (t > 1.45 && t < 1.7 && q > 0.35 && q < 0.7) return C.bd; if (t < 0.13) return C.d; if (t > C.belly - 0.1) return C.b; return q < 0.16 ? C.d : h2(Math.floor(x / 3), Math.floor(y / 3), 653) > 0.86 ? C.e : C.m; }
      // хорда: просвечивает струна вдоль спины, мышцы ёлочкой, щёлочки жабр
      REL.v = 0; if (hx > 5 && hx < 34 && t > 1.05 && t < 1.85) { const s = fr((hx + t * 5) / 5); if (s < 0.4) { REL.v = -0.4; return C.d; } } if (Math.abs(t - 0.62) < 0.1) { REL.v = 0.25; return C.bd; } if (t > C.belly - 0.1) return C.b; if (Math.abs(t - 2) < 0.09) return C.e; const v = fr((x + Math.abs(t - 1.2) * 9) / 7); REL.v = v < 0.16 ? -0.45 : (v - 0.4) * 0.3; return v < 0.16 ? C.d : C.m;
    }
    if (t > C.belly) { const q = fr(x / 5.4); REL.v = q < 0.2 ? -0.5 : 0.18 - q * 0.3; return q < 0.2 ? C.bd : C.b; }
    const [v, id] = rows(x, y, 5.2); REL.v = v;
    if (K.gill > 0.3 && C.more === 'fish') { const g = hx - 12 - Math.cos((t - 1.3) * 1.35) * 5; if (t > 0.45 && t < 2.1 && Math.abs(g) < 1.3) { REL.v = -0.7; return C.d; } if (t > 0.5 && t < 2.1 && g > 1.2 && g < 3.4) { REL.v = 0.3; return C.e; } if (g < -1 && t > 0.3) { REL.v *= 0.3; return id > 0.85 ? C.d : C.m; } }
    if (C.more === 'fish' && Math.abs(t - 1.32) < 0.07) { REL.v = fr(x / 5) < 0.4 ? -0.5 : 0.35; return C.e; } if (t > C.belly - 0.12) return C.e; if (C.band?.(x, t)) return C.d; return id > 0.88 ? C.d : id < 0.14 ? C.e : C.m;
  };
  type Ax = { a: V3; f: V3; u: V3; s: V3 }; const axes = (a: V3, b: V3, up: V3): Ax => { const f = norm(sub(b, a)), u = rej(up, f); return { a, f, u, s: cross(u, f) }; };
  const coat = (q: Ax, L: number, ra: number, rb: number, x0: number): Dec => (_q, _n, p) => { const v = sub(p, q.a), x = v[0] * q.f[0] + v[1] * q.f[1] + v[2] * q.f[2], y = v[0] * q.s[0] + v[1] * q.s[1] + v[2] * q.s[2], z = v[0] * q.u[0] + v[1] * q.u[1] + v[2] * q.u[2], w = clamp((x0 + x) / tot); return tex(whose(w, p), x0 + x, Math.atan2(y, z), mix(ra, rb, x / L)); };
  for (let i = 0; i < n - 1; i++) { const a = S[i], b = S[i + 1], L = len(sub(b, a)); if (L < 0.4) continue; o.push(...part('тело', [cone(a, b, K.r[i], K.r[i + 1], A.m, Math.min(8 * k, K.r[i] * 0.5 + 0.5), coat(axes(a, b, K.up), L, K.r[i], K.r[i + 1], X[i]))])); }
  const on = (u: number): { p: V3; f: V3; r: number } => { const i = clamp(Math.floor(u), 0, n - 2), q = u - i; return { p: mixV(S[i], S[i + 1], q), f: norm(sub(S[i + 1], S[i])), r: mix(K.r[i], K.r[i + 1], q) }; };
  const C = Z && K.f > 0.5 ? Z : A; // чья голова, лапы, уши, когда выбирать приходится целиком
  if (K.chest[3] > 0.05) { const c = on(K.chest[0]), up = c.f, s = rej(K.side, up), m: M3 = { f: cross(s, up), s, u: up }, q = K.chest[3], r = K.chest[1]; o.push(...part('тело', [ell(add(c.p, m.f, K.chest[2]), m, [r[0] * q, r[1] * q, r[2] * q], C.m, 6 * k, (v, _n, p) => { const t = Math.atan2(v[1], -v[0]), w = K.chest[0] / (n - 1), I = whose(w, p); const c2 = tex(I, w * tot + v[2], t, 14 * k); if (Math.abs(t) > 2.55 && (Math.abs(Math.abs(t) - 3.14) < 0.09 || Math.abs(v[2] + 5 * k - Math.abs(v[1]) * 0.2) < 0.7 * k)) REL.v -= 0.35; return c2; })])); }
  if (K.tail[0] > 1.5) o.push(...fan('хвост', S[0], K.tail[1], broad(K.tail[1], K.up), K.tail[0], K.tail[2], 11));
  for (const [u, L, w] of K.dors) if (L > 1.5) { const c = on(u), up = rej(K.up, c.f); o.push(...fan('гребень', add(c.p, up, c.r * 0.8), add(up, c.f, -0.55), broad(norm(add(up, c.f, -0.55)), c.f), L, w, 6)); }
  // щетинки червячка
  const bris = Math.max(A.more === 'worm' ? (Z ? 1 - K.f * 1.6 : 1) : 0, Z?.more === 'worm' ? K.f * 1.6 - 0.6 : 0); if (bris > 0.1) for (let i = 0; i < 17; i++) { const c = on((0.06 + i * 0.0585) * (n - 1)), sd = rej(K.side, c.f); for (const e of [1, -1]) o.push(...part('щетинки', [cone(add(c.p, sd, e * c.r * 0.92), add(add(add(c.p, sd, e * (c.r + 4.5 * bris * k)), c.f, -2.4 * k), K.up, -2.5 * k), 1.1 * k, 0.5 * k, F2, 0.6)])); }
  // вихры шерсти по спине и по горлу
  if (K.ruff > 0.6) for (let i = 0; i < 24; i++) { const c = on((0.3 + i * 0.028) * (n - 1)), up = rej(K.up, c.f), L = K.ruff * k * (0.75 + h2(i, 1, 661) * 0.6); for (const e of [-0.5, 0.05, 0.55]) o.push(...part('тело', [cone(add(add(c.p, up, c.r * 0.8), K.side, e * c.r), add(add(c.p, up, c.r + L), c.f, -L * 1.2), 2.2 * k, 0.5 * k, e > 0.3 ? C.m : i % 3 ? C.d : C.e, 0.8 * k)])); }
  if (K.fluff > 0.6) for (let i = 0; i < 9; i++) { const c = on((0.62 + i * 0.044) * (n - 1)), up = rej(K.up, c.f), L = K.fluff * k * (0.8 + h2(i, 2, 661) * 0.5); for (const e of [-0.35, 0.25]) o.push(...part('тело', [cone(add(add(c.p, up, -c.r * 0.82), K.side, e * c.r), add(add(add(c.p, up, -c.r - L * 0.7), c.f, -L), K.side, e * c.r), 2.6 * k, 0.6 * k, i % 2 ? C.b : HI(C.b), 1 * k)])); }
  // ——— голова ———
  const nf = norm(sub(S[n - 1], S[n - 2])), hc = add(S[n - 1], nf, h.fwd), hm = basis(h.yaw, h.pitch, h.roll), H = (x: number, y: number, z: number): V3 => at(hc, hm, [x, y, z]), [rx, ry, rz] = h.r, [sl, s0, s1, sz] = h.sn, tip = rx * 0.45 + sl, lipz = sz - s1 * h.lip, human = h.face > 1.5, plate = h.face > 0.3;
  const drawn = h.ball < 0.5; // глаза нарисованы на лице
  const face: Dec = (_q, nn, p) => {
    const q = inv(hm, sub(p, hc)), x = q[0], y = Math.abs(q[1]), z = q[2], I = whose(0.98, p); if (edge) return MINT[3]; const g = k, bend = sl < 3 * g ? y * y * 0.05 / g - 1 : 0, lip = lipz + Math.max(0, tip * 0.45 - x) ** 2 * (plate ? 0.03 : 0.012) / g + bend;
    if (drawn && x > 0) {
      const [, ey, ez, er] = h.eye, sg = q[1] > 0 ? 1 : -1, u = (y - ey) / (er * 0.78), v = (z - ez) / er, d = hyp(u, v), top = 1.0 - h.lid * 1.7;
      if (d < 1.16) { if (v > top) { if (v < top + 0.26) return INK; if (d < 1.02) return I.kind === 'fur' ? I.b : I.e; } else { if (d > 0.92) return v > 0.05 ? INK : I.kind === 'fur' ? I.d : I.bd; const gx = u * sg - h.gaze[0], gy = v - h.gaze[1], a = Math.abs(gx + 0.16), b = Math.abs(gy - 0.18); if (a + b < 0.36) return MINT[4]; if (hyp(gx - 0.25, gy + 0.3) < 0.14) return MINT[2]; const e = hyp(gx, gy); return e < 0.46 ? INK : e < 0.74 ? (Math.sin(Math.atan2(gy, gx) * 8) > 0.6 ? F2[2] : F3[gy < -0.05 ? 2 : 1]) : v > top - 0.25 ? SHELL[1] : WHITE; } }
      if (Math.abs(z - ez - er * (1.42 + h.brow * 0.2) + (y - ey) * 0.14) < 0.8 * g && Math.abs(y - ey) < er * 0.8) return h.hair > 4 ? h.hairC[0] : I.d;
      if (human && hyp(y - ey * 1.6, z - ez + er * 1.5) < 2.1 * g) return BLUSH; if (h.paint > 0.5 && y > ey * 0.7 && y < ey * 1.9 && z < ez - er * 1.1 && z > ez - er * 1.9 && fr((z + y * 0.3) / (2.7 * g)) < 0.4) return y % 2 < 1.4 ? F1 : F2;
      const w = s1 * 0.62, m = z - lipz - (q[1] * q[1]) * 0.05 / g, tp = 0.5 * g; if (Math.abs(q[1]) < w && m < tp && m > tp - g - h.mouth * 4.2 * g * (1 - (q[1] / w) ** 2)) return m > tp - g ? INK : m > tp - 2.1 * g ? WHITE : m < tp - g - h.mouth * 2.2 * g ? TONG[2] : MAW[2];
      if (x > tip * 0.72 && y > 0.8 * g && hyp((y - 1.9 * g) / 1.1, z - sz - s1 * 0.32) < 1 * g) return I.kind === 'fur' ? INK : I.d; // ноздри
      if (Math.abs(y - s1 * 0.95 - (lipz - z) * 0.2) < 0.55 * g && z < lipz + s1 * 0.6 && z > lipz - 3 * g && x > rx * 0.4) REL.v = -0.35;
    }
    if (!drawn && h.mouth > 0.02) { const c = clamp((x - tip * 0.3) / (tip * 0.62)), op = Math.sin(c * 3.14) ** 0.7 * h.mouth * 6 * g; if (x > tip * 0.3 && z < lip && z > lip - op) return z < lip - op + g ? INK : z > lip - 1.7 * g && I.kind !== 'soft' && fr((x + y) / (3.6 * g)) < 0.62 ? CLAW[3] : z < lip - op * 0.5 ? TONG[2] : MAW[1]; }
    if (!drawn && x > tip * (sl < 3 * g ? 0.5 : 0.18) && Math.abs(z - lip) < 0.75 * g) return INK;
    if (plate) { const v = (z - rz * 0.02) / (rz * h.face), w = y / (ry * 0.86); if (human || (x > 0 && w * w + v * v * (v > 0 ? 1.25 : 0.7) < 1 - 0.18 * Math.max(0, 1 - y / (4 * g)) * (v > 0.4 ? 1 : 0))) { REL.v += (n2(y * 0.5, z * 0.5, 671) - 0.5) * 0.18; if (!human && x > rx * 0.3 && Math.abs(z - (h.eye[2] - h.eye[3] * 1.5) + y * 0.4) < 0.5 * g && y > 3 * g && y < 11 * g) REL.v = -0.45; return h2(Math.floor(y / g), Math.floor(z / g), 672) > 0.975 ? I.d : I.kind === 'bare' ? I.m : I.b; } REL.v = hairs(z / g, y / g * 1.2 + x / g); const [, id] = cells(y / g, (z / g) * 0.45, 2.4, 6); return id > 0.8 ? I.d : I.m; }
    if (z < lip && x > -rx * 0.4) { if (I.kind === 'scale') { const q2 = fr(x / (5 * g)); REL.v = z < lip - 3 * g && q2 < 0.2 ? -0.45 : 0.1; return z > lip - 2.4 * g ? I.e : I.b; } if (I.kind === 'fur') REL.v = hairs(x / g, z / g); return I.b; }
    if (h.nose < 0.3 && hyp((x - tip * 0.93) / 1.6, (y - s1 * 0.45) / 1.3) < g && nn[2] > 0 && sl > 3 * g) return INK;
    if (I.kind === 'fur') { REL.v = hairs(x / g, y / g + z / g); const [, id] = cells((x / g) * 0.45, (y + z) / g, 2.4, 6); if (y < 2.2 * g && z > 0 && x > rx * 0.3) return I.b; { const er = h.eye[3], m1 = hyp((x - h.eye[0] + er * 0.25) / 1.15, z - h.eye[2]); if (er > 2 && y > 2.2 * g && m1 < er * 1.62) { REL.v = 0; return m1 < er * 1.34 ? I.d : I.b; } } return id > 0.84 ? I.d : I.m; }
    if (I.kind === 'soft') { const q2 = fr(x / (5 * g)); REL.v = x < 0 && q2 < 0.2 ? -0.35 : 0.05; return h2(Math.floor(x / 2), Math.floor(y / 2 + z), 673) > 0.93 ? I.d : I.m; }
    if (I.kind === 'bare') return I.m; const [v, id] = rows(x / g + 40, y / g + z / g, 4.4); REL.v = v * 0.9; if (z < lip + 2.6 * g) { REL.v = fr(x / (4 * g)) < 0.25 ? -0.4 : 0.15; return I.e; } return id > 0.76 ? I.d : id < 0.12 ? I.e : I.m;
  };
  const hd: Prim[] = [ell(hc, hm, [rx, ry, rz], C.m, 5 * k, face)]; if (sl > 0.5) hd.push(cone(H(rx * 0.35, 0, sz * 0.5), H(tip - s1, 0, sz), s0, s1, C.m, 5 * k, face)); if (plate) hd.push(cone(H(rx * 0.84, 0, h.eye[2] - 1 * k), H(tip + (human ? 1.6 : -1) * k, 0, sz + s1 * 0.62), 1.6 * k, (human ? 2.5 : 1.8) * k, C.m, 2.4 * k, face)); o.push(...part('голова', hd));
  if (h.nose > 0.1 && !plate) o.push(...part('голова', [ell(H(tip, 0, sz + s1 * 0.35), hm, [s1 * 0.5 * h.nose, s1 * 0.6 * h.nose, s1 * 0.45 * h.nose], h.noseC, 1, (q) => (hyp((Math.abs(q[1]) - s1 * 0.27) * 1.2, q[2] + s1 * 0.12) < s1 * 0.16 && q[0] > 0 ? INK : null))]));
  for (const e of [1, -1]) {
    const [ex, ey, ez, er, eyaw] = h.eye;
    if (er > 0.5 && !drawn) { const c = H(ex, e * ey, ez), m = basis(e * eyaw, 0.08, 0, hm); if (er > 3 * k) o.push(...part('веко', [ell(add(add(c, hm.f, -er * 0.25), hm.s, -e * er * 0.14), hm, [er * 1.02, er * 0.97, er * 1.03], C.m, 2.5 * k, face), cone(H(ex + er * 0.45, e * (ey - er * 0.55), ez + er * 0.98), H(ex - er * 0.5, e * (ey + er * 0.25), ez + er * 0.95), er * 0.2, er * 0.16, C.kind === 'scale' ? C.e : C.d, 1.6 * k)])); o.push(...part('глаз', [eyeball(c, m, er, h.gaze, C.d, h.lid)])); }
    if (h.ear[0] > 0.6) { const [er2, ax, ay, az] = h.ear, em = basis(e * 0.75, 0, e * -0.35, hm); o.push(...part('уши', [ell(H(ax, e * ay, az), em, [er2 * 0.3, er2 * 0.85, er2], C.m, 0.8, (q) => { const v = hyp(q[1] / 0.6, q[2] / 0.72); if (q[0] > 0 && v < er2) { REL.v = v < er2 * 0.45 ? -0.35 : 0; return plate ? C.b : C.bd; } if (C.kind === 'fur') REL.v = hairs(q[2], q[1]); return C.d; })])); if (C.kind === 'fur' && !plate && er2 > 4 * k) for (const a of [-0.5, 0, 0.5]) o.push(...part('уши', [cone(H(ax + 0.5, e * (ay + a * er2 * 0.5), az - er2 * 0.35), H(ax + 2, e * (ay + a * er2 * 0.9), az + er2 * 0.35), 1.2 * k, 0.4 * k, C.b, 0.3)])); }
    if (h.feel > 1) for (const [j, q] of [[0, 1], [1, 0.55]] as const) { const a = H(rx * 0.1 + j * rx * 0.5, e * ry * (0.45 + j * 0.3), rz * (0.8 - j * 0.25)), b = H(rx * 0.1 + j * rx * 0.9, e * (ry * 0.45 + h.feel * (0.35 + j * 0.5)), rz * 0.8 + h.feel * q); o.push(...part('усик', [cone(a, b, 1.5 * k, 0.9 * k, F2, 0.8), ell(b, hm, [(2.4 - j) * k, (2.4 - j) * k, (2.4 - j) * k], F3, 0.5)])); }
    if (h.whisk > 1) for (const a of [-0.35, 0.05, 0.42]) { const p = H(tip - s1 * 0.5, e * s1 * 0.8, lipz + 2.2 * k), d = norm(add(add(add([0, 0, 0], hm.f, 0.25), hm.s, e), hm.u, a * 0.8 - 0.12)); whiskers.push([p, add(add(p, d, h.whisk), [0, 0, -1], h.whisk * 0.12)]); }
    if (C.kind === 'fur' && !plate && K.fluff > 1) for (const j of [0, 1, 2]) o.push(...part('голова', [cone(H(-rx * 0.15 - j * 2 * k, e * ry * 0.86, -rz * (0.1 + j * 0.24)), H(-rx * 0.45 - j * 3 * k, e * (ry * 1.02 + K.fluff * 0.7 * k), -rz * (0.35 + j * 0.3)), 2.6 * k, 0.6 * k, j === 1 ? C.b : C.m, 1.2 * k)]));
  }
  if (h.hair > 1) { // грива: шапка, чёлка, пряди назад, косичка с бусиной
    const L = h.hair, c = h.hairC, g = Math.min(1, L / 14), hr = HI(c), tone: Dec = (q) => { REL.v = Math.sin(q[1] * 1.7 + q[2] * 0.4) * 0.28; return Math.sin(q[1] * 1.1 + q[2] * 0.35) > 0.62 ? hr : null; }, st: Dec = (_q, _n, p) => { REL.v = Math.sin((p[0] * 0.8 + p[1]) * 1.9) * 0.3; return null; };
    const cap = ell(H(-rx * 0.1, 0, rz * 0.12), hm, [rx * (1 + 0.1 * g), ry * (1 + 0.12 * g), rz * (1 + 0.12 * g)], c, 1, tone); cap.cuts = [{ n: norm([1, 0, -0.62]), d: rx * 0.3 }]; o.push(...part('волосы', [cap]));
    for (let i = 0; i < 9; i++) { const a = -1.25 + i * 0.3125, b = H(rx * 0.36, Math.sin(a) * ry * 0.86, rz * 1.02 * Math.cos(a * 0.8)); o.push(...part('волосы', [cone(b, add(add(add(b, hm.f, (5.5 - Math.abs(a) * 2) * g), hm.u, (1.5 + (i % 2) * 2.4) * g), hm.s, a * 3 * g), 3.4 * g, 0.9, i % 3 ? c : hr, 1.2, st)])); }
    for (let i = 0; i < 19; i++) { const a = -1.9 + i * 0.211, b = H(-rx * (0.55 + 0.3 * Math.cos(a)), Math.sin(a) * ry * 0.92, rz * 0.35 * Math.cos(a) - 2), sw = K.robe.k ? hairSway[i % 3] : 0, m = add(add(b, hm.f, -5 + sw * 0.5), [0, 0, -1], L * 0.5), z = add(add(m, hm.f, -2.5 + (i % 3) + sw * 1.6), [0, 0, -1], L * (0.45 + (i % 2) * 0.16)); o.push(...part('волосы', [cone(b, m, 3.9 * g, 3.3 * g, i % 3 ? c : hr, 1.4, st), cone(m, z, 3.3 * g, 0.8, i % 3 ? c : hr, 1.2, st)])); }
    if (h.paint > 0.5) { let p = H(rx * 0.1, ry * 1.02, 2); for (let j = 0; j < 6; j++) { const q = add(add(p, hm.f, hairSway[0] * 0.3), [0, 0, -1], 5.2); o.push(...part('волосы', [ell(mixV(p, q, 0.5), basis(0, 0, j % 2 ? 0.3 : -0.3, hm), [2.7, 2.7, 3.4], j % 2 ? c : hr, 0.5)])); p = q; } o.push(...part('бусы', [ell(p, hm, [2.4, 2.4, 2], CLAW, 0), cone(add(p, [0, 0, -1], 2), add(add(p, [0, 0, -1], 11), hm.f, 2), 1.7, 0.5, F2, 0)])); }
  }
  if (K.tuft > 0.5) for (let i = 0; i < 9; i++) { const a = 0.05 + i * 0.25, L = K.tuft * (1 - Math.abs(i - 3) * 0.1), e = (i % 2 ? 1 : -1) * ry * 0.2, b = H(Math.cos(a + 0.5) * rx * 0.85, e, Math.sin(a + 0.5) * rz * 0.92), d = norm(add(add(add([0, 0, 0], hm.f, Math.cos(a + 0.5) * 0.6 - 0.65), hm.u, Math.sin(a + 0.5) * 0.9 + 0.1), hm.s, e * 0.06)); o.push(...part('хохолок', [cone(b, add(b, d, L), 1.2 * k + K.tuft * 0.1, 0.6 * k, F1, 0.6 * k, (_q, _n, p) => { const v = len(sub(p, b)) / L; REL.v = fr(v * 5) < 0.3 ? -0.2 : 0.1; return v > 0.72 ? F3 : v > 0.35 ? F2 : F1; })])); }
  // ——— накидка из шкуры ———
  if (K.robe.k > 0.05) { const b = K.robe, t = on(b.top), d = on(0.007 * (n - 1)), dn: V3 = [0, 0, -1], hem = mixV(add(t.p, dn, 4), add(d.p, dn, b.drop), b.k), rf: V3 = norm(cross(K.side, [0, 0, 1])), r0 = mix(b.r[1], b.r[0], b.k), hide: Dec = (_q, _n, p) => { const q = sub(p, hem), an = Math.atan2(q[0] * K.side[0] + q[1] * K.side[1], q[0] * rf[0] + q[1] * rf[1]), a = an * 11, z = q[2]; REL.v = Math.sin(an * 9 + Math.sin(z * 0.11) * 1.2) * 0.24 * clamp(1.4 - z / 50) + (n2(a * 0.7, z * 0.28, 681) - 0.5) * 0.5;
      if (Math.abs(z - 24 - Math.sin(an * 2)) < 1.7) { REL.v = fr(a / 4) < 0.3 ? -0.4 : 0.2; return CLAW; } // пояс
      if (b.beads > 0.5) { if (z < 3 || Math.abs(z - 8 - Math.abs(fr(a / 5) - 0.5) * 8) < 1.3) return b.d; if (z > 11 && z < 13.4 && fr(a / 5) < 0.35) return F2; if (Math.abs(an - 0.5) < 0.05 && z > 27) return fr(z / 4) < 0.5 ? b.d : null; return null; } if (z < 2.4) return b.d; const [, id] = cells(a, z, 6.5, 12); return id > 0.8 ? b.spot : id < 0.12 ? b.d : null; };
    o.push(...part('накидка', [cone(hem, t.p, r0, b.r[1], b.m, 2, hide)])); for (let i = 0; i < 17; i++) { const a = i * 0.37, q = add(add(hem, K.side, Math.sin(a) * r0 * 0.88), rf, Math.cos(a) * r0 * 0.88), sw = hairSway[i % 3] * 0.7; o.push(...part('накидка', [cone(add(q, dn, r0 * 0.33), add(add(q, dn, r0 * 0.5 + 4 + (i % 3) * 1.8), rf, sw), 2.7, 0.7, i % 2 ? b.m : b.d, 1.2)])); }
    if (b.k > 0.9) { const w = add(add(on(0.25 * (n - 1)).p, K.side, r0 * 0.86), rf, 6); o.push(...part('сумка', [ell(add(w, dn, 1), basis(0.8), [4, 5, 6], b.beads > 0.5 ? F1 : CLAW, 1, (q) => (Math.abs(q[2] - 2) < 0.7 ? INK : q[2] > 2 ? F2 : null)), ...[-2, 0, 2].map((j) => cone(add(add(w, rf, j), dn, 6), add(add(w, rf, j * 1.3 + hairSway[1] * 0.5), dn, 12), 0.8, 0.5, F2, 0))])); }
    if (b.beads > 0.5 && b.k > 0.9) for (let i = -6; i <= 6; i++) { const a = i * 0.21, c = on(b.top + (n - 1) * 0.2), q = add(add(add(c.p, K.side, Math.sin(a) * 14), rf, 3 + Math.cos(a) * 14), dn, 1 + Math.cos(a * 1.4) * 6); o.push(...part('бусы', [ell(q, basis(0), [1.9, 1.9, 1.9], i ? (i % 3 ? CLAW : i % 2 ? F2 : F3) : F1, 0), ...(i % 3 ? [] : [cone(add(q, dn, 1), add(q, dn, i ? 5.5 : 9), i ? 1.5 : 2.4, 0.5, CLAW, 0)])])); } }
  // ——— лапы ———
  const hands: V3[] = [], elbows: V3[] = [];
  K.limbs.forEach((l, i) => {
    const c = on(l.u), up = rej(K.up, c.f), sh = add(add(add(c.p, K.side, l.out[0]), up, l.out[1]), c.f, l.out[2]), D = sub(l.end, sh), Rr = l.l[0] + l.l[1] - 0.4, end = len(D) > Rr ? add(sh, norm(D), Rr) : l.end; hands[i] = end; if (l.r[0] < 0.7 * k) { elbows[i] = end; return; }
    const el = joint(sh, end, l.l[0], l.l[1], l.pole), f0 = norm(sub(end, el)), f = norm(mixV(f0, norm(l.dir), l.aim)), side = add([0, 0, 0], K.side, Math.sign(l.out[0]) || 1), w0 = l.u / (n - 1); elbows[i] = el;
    const vz = clamp((0.72 - Math.abs(f[2])) / 0.25) * l.aim, va: V3 = rej([0, 1, 0], f), vb: V3 = norm(cross([0, 1, 0], f)), v0 = norm(cross([0, 0, 1], f)), v = rej(add([vb[0] * (1 - vz), vb[1] * (1 - vz), vb[2] * (1 - vz)], v0, vz), f), m: M3 = { f, s: cross(v, f), u: v }; void va;
    const bone = (a: V3, b: V3, ra: number, rb: number, kk: number, x0: number): Prim => { const q = axes(a, b, add(side, K.up, 0.6)), L = len(sub(b, a)); return cone(a, b, ra, rb, C.m, kk, (_q, _n, p) => { const e = sub(p, a), x = e[0] * q.f[0] + e[1] * q.f[1] + e[2] * q.f[2], y = e[0] * q.s[0] + e[1] * q.s[1] + e[2] * q.s[2], z = e[0] * q.u[0] + e[1] * q.u[1] + e[2] * q.u[2], I = whose(clamp(w0 + (i < 2 ? (x0 + x) / (90 * k) * 0.25 : -(x0 + x) / (90 * k) * 0.25)), p); if (edge) return MINT[3]; const c2 = tex({ ...I, from: 0, more: undefined, band: I.kind === 'fur' ? (s) => fr(s / 11) < 0.3 : undefined }, x0 + x, Math.atan2(y, z), mix(ra, rb, x / L)), hin = Math.min(x0 ? x : L - x, 99) / k; if (hin < 2.4 && fr(hin / 1.7) < 0.35) REL.v -= 0.25; return c2 === I.b || c2 === I.bd ? (plate || h.hair > 4 ? I.m : I.e) : c2; }); };
    o.push(...part('плечо' + i, [bone(sh, el, l.r[0], l.r[1], l.r[0] * 0.55, 0)]), ...part('рука' + i, [bone(el, end, l.r[1], l.r[2], l.r[1] * 0.35, 30 * k)]));
    if (C.kind === 'fur' && K.ruff + K.fluff > 2) for (let j = 0; j < 4; j++) { const q = mixV(el, end, j * 0.2), back = rej(sub(el, mixV(sh, end, 0.5)), f0); o.push(...part('рука' + i, [cone(add(q, back, l.r[1] * 0.6), add(add(q, back, l.r[1] + 2.4 * k), f0, 4 * k), 1.8 * k, 0.4 * k, j % 2 ? C.d : C.m, 0.7 * k)])); }
    const lobed = l.l[1] > 8 * k; if (l.fin > 1.5) o.push(...fan('перепонка' + i, lobed ? mixV(el, end, 0.05) : add(end, f, -l.r[2] * 0.6), f, broad(f, v), l.fin + (lobed ? l.l[1] * 0.95 : 0), l.spread, lobed ? 15 : 11));
    if (l.d < 1.5 * k || l.n < 1) return;
    const pr = l.r[2], P2 = l.pad, scute: Dec = (_q, _n, p) => { const x = len(sub(p, end)) / k; REL.v = fr(x / 3.2) < 0.26 ? -0.34 : 0.1; return null; };
    o.push(...part('ладонь' + i, [ell(add(end, f, pr * 0.5), m, [pr * 1.25, pr * 0.85, Math.max(pr * 1.05, l.n * l.w * 0.62)], P2, pr * 0.4, (q) => { REL.v = Math.abs(q[2] - q[0] * 0.4) < 0.5 * k || Math.abs(q[2] + 1.5 * k + q[0] * 0.2) < 0.45 * k ? -0.3 : 0; return null; })]));
    for (let j = 0; j < l.n; j++) { const t = l.n > 1 ? (j / (l.n - 1)) * 2 - 1 : 0, a = t * l.spread, d = norm(add(add([0, 0, 0], f, Math.cos(a)), v, Math.sin(a))), b = add(add(end, f, pr * 0.8), v, t * l.n * l.w * 0.55), L = l.d * (1 - Math.abs(t) * 0.22), cu = l.curl, dn: V3 = add([0, 0, l.aim > 0.5 ? -0.35 : 0.12], m.s, -cu * 1.1), q = add(b, d, L * 0.55), z = add(q, norm(add(d, dn)), L * 0.45);
      o.push(...part('пальцы' + i, [cone(b, q, l.w, l.w * 0.9, P2, 0.5, scute), ell(q, m, [l.w * 1.08, l.w * 1.08, l.w * 1.08], P2, 0.5), cone(q, z, l.w * 0.9, l.w * 0.72, P2, 0.4, scute)])); if (l.claw > 0.2) o.push(...part('пальцы' + i, [cone(z, add(z, norm(add(d, [0, 0, l.aim > 0.5 ? -0.5 : 0])), l.w * 2 * l.claw), l.w * 0.7, 0.3, CLAW, 0)])); else if (P2 !== C.m || h.hair > 4) o.push(...part('пальцы' + i, [ell(add(z, m.s, l.w * 0.3), m, [l.w * 0.75, l.w * 0.5, l.w * 0.6], SHELL, 0)])); }
    if (Math.abs(l.thumb) > 0.25) { const d = norm(add(add([0, 0, 0], f, 0.55), v, l.thumb)), b = add(add(end, f, pr * 0.3), v, l.thumb * pr * 0.7); o.push(...part('пальцы' + i, [cone(b, add(b, d, l.d * 0.75), l.w * 1.15, l.w * 0.85, P2, 0.8)])); }
    if (K.robe.beads > 0.5 && i < 2) for (let j = 0; j < 7; j++) { const a = j * 0.9, q = add(add(add(end, f0, -pr * 1.1), m.s, Math.cos(a) * pr * 1.15), v, Math.sin(a) * pr * 1.15); o.push(...part('бусы', [ell(q, m, [1.3, 1.3, 1.3], j % 2 ? F1 : CLAW, 0)])); }
  });
  void n1; void big; return { whiskers, prims: o, hc, hm, hands, elbows, mouth: H(tip, 0, lipz) };
}
/** Как сейчас качаются пряди и бахрома. */
export const hairSway: [number, number, number] = [0, 0, 0];
