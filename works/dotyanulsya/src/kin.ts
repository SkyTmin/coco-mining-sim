// Конструктор предка: хребет, голова, лапы, шкура. Все от червячка до человека собраны из одних и тех же частей,
// поэтому один может плавно стать другим. Семейная примета у всех: янтарный глаз со звездой и рыжий хохолок.
import { add, at, clamp, basis, cone, cross, ell, hyp, inv, joint, len, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { cells, CLAW, DEEP, F1, F2, F3, INK, MAW, MINT, R, WHITE } from './paint';
export interface Skin { m: Ramp; d: Ramp; e: Ramp; b: Ramp; bd: Ramp; kind: 'scale' | 'fur' | 'soft'; belly: number; from?: number; band?: (x: number, t: number) => boolean }
export interface Limb { u: number; out: V3; end: V3; l: [number, number]; r: [number, number, number]; pole: V3; n: number; d: number; w: number; dir?: V3; fin?: number; claw?: boolean; pad?: Ramp; spread?: number; thumb?: number; front?: boolean }
export interface Head { yaw: number; pitch: number; roll: number; fwd: number; r: V3; sn: [number, number, number, number]; eye: [number, number, number, number, number]; gaze: [number, number]; mouth: number; ear?: [number, number, number, number]; nose?: Ramp; brow?: number; face?: number; hair?: [number, Ramp]; lip?: number; feel?: number; spots?: boolean }
export interface Kin { s: V3[]; r: number[]; side: V3; up: V3; skin: Skin; head: Head; limbs: Limb[]; tail?: [number, V3, number]; dors?: [number, number, number][]; tuft?: number; ruff?: number; robe?: { m: Ramp; d: Ramp; spot: Ramp; top: number; drop: number; r: [number, number]; beads?: boolean }; chest?: [number, V3, V3] }
const HL = (c: Ramp): Ramp => [c[1], c[2], c[3], c[4] ?? c[3], c[4] ?? c[3]];
export function moved(K: Kin, d: V3): Kin { return { ...K, s: K.s.map((p) => add(p, d)), limbs: K.limbs.map((l) => ({ ...l, end: add(l.end, d) })) }; }
const rej = (v: V3, f: V3): V3 => norm(add(v, f, -(v[0] * f[0] + v[1] * f[1] + v[2] * f[2])));
export function eyeball(c: V3, m: M3, r: number, g: [number, number], ring: [Ramp, Ramp] = [F3, F2], rim: Ramp = DEEP): Prim {
  return ell(c, m, [r * 0.86, r, r], F3, 0, (q): Ramp | RGB => { const u = q[1] / r, v = q[2] / r, x = u - g[0], y = v - g[1], h = hyp(x, y), k = Math.min(1.6, 9 / r), a = Math.abs(x + 0.14), b = Math.abs(y - 0.14); if (hyp(u, v) > 0.93) return rim; if (a + b < 0.2 * k + 0.02 || (r > 7 && ((a < 0.08 && b < 0.36) || (b < 0.08 && a < 0.36)))) return MINT[4]; if (r > 6 && hyp(x - 0.2, y + 0.22) < 0.1 * k) return MINT[2]; return h < 0.48 ? INK : h < 0.72 ? (y < -0.05 ? ring[0][2] : ring[0][1]) : h < 0.8 && r > 6 ? INK : WHITE; });
}
/** Плавник веером: перепонка с лучами. */
export function fan(g: string, a: V3, d: V3, up: V3, L: number, spread: number, n: number, c: Ramp[] = [F1, F2, F3]): Prim[] {
  const f = norm(d), u = rej(up, f), m: M3 = { f, s: cross(u, f), u };
  return part(g, [shape(add(a, f, L * 0.5), m, L, (x, y, z) => { const q = x + L * 0.5, r = hyp(q, z), t = Math.atan2(z, q); return Math.max(r - L * (0.88 + Math.cos((t * n * 2) / spread) * 0.06), (Math.abs(t) - spread) * r, Math.abs(y) - 1.5 + (r / L) * 0.6) * 0.75; }, c[1], (q) => { const x = q[0] + L * 0.5, r = hyp(x, q[2]) / L, t = Math.atan2(q[2], x); if (Math.abs(((((t / spread) * n * 0.5) % 1) + 1) % 1 - 0.5) < 0.15) return c[0]; return r > 0.72 ? c[2] : r > 0.42 ? c[1] : c[0]; })]);
}
export function kin(K: Kin): { prims: Prim[]; hc: V3; hm: M3; hands: V3[] } {
  const o: Prim[] = [], S = K.s, C = K.skin, n = S.length;
  const tex = (x: number, t: number, r: number): Ramp => {
    if (x < (C.from ?? 0)) t = Math.min(t, 1.5);
    if (t > C.belly) return C.kind === 'fur' ? C.b : ((x % 6) + 6) % 6 < 1.1 ? C.bd : C.b;
    if (C.kind === 'fur') { const [, id] = cells(x * 0.45, t * Math.max(6, r) + Math.sin(x * 0.4) * 0.6, 2.4, 5); if (t > C.belly - 0.22 && id > 0.5) return C.b; if (C.band?.(x, t)) return id > 0.2 ? C.d : C.m; return id > 0.84 ? C.d : id < 0.1 ? C.e : C.m; }
    if (C.kind === 'soft') { if (t > C.belly - 0.1) return C.e; return C.band?.(x, t) ? C.d : C.m; }
    if (t > C.belly - 0.1) return C.e; const [e, id] = cells(x, t * Math.max(8, r), 5, 3); if (C.band?.(x, t)) return e < 0.9 ? C.e : C.d; return id > 0.86 ? C.d : e < 0.95 ? C.e : C.m;
  };
  const bald = !!K.head.face; // у обезьян и людей руки без светлой изнанки
  const coat = (a: V3, b: V3, ra: number, rb: number, x0: number, up: V3): Dec => { const f = norm(sub(b, a)), u = rej(up, f), s = cross(u, f), L = len(sub(b, a)); return (_q, _n, p) => { const q = sub(p, a), x = q[0] * f[0] + q[1] * f[1] + q[2] * f[2], y = q[0] * s[0] + q[1] * s[1] + q[2] * s[2], z = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; return tex(x0 + x, Math.abs(Math.atan2(y, z)), mix(ra, rb, x / L)); }; };
  const sleeve = (a: V3, b: V3, ra: number, rb: number, x0: number, up: V3): Dec => { const d = coat(a, b, ra, rb, x0, up); return (q, nn, p) => { const c = d(q, nn, p); return c === C.b || c === C.bd ? (bald ? C.m : C.e) : c; }; };
  let x0 = 0; const X: number[] = [0];
  for (let i = 0; i < n - 1; i++) { const a = S[i], b = S[i + 1]; o.push(...part('тело', [cone(a, b, K.r[i], K.r[i + 1], C.m, Math.min(8, K.r[i] * 0.5 + 0.5), coat(a, b, K.r[i], K.r[i + 1], x0, K.up))])); x0 += len(sub(b, a)); X.push(x0); }
  const on = (u: number): { p: V3; f: V3; r: number } => { const i = Math.min(n - 2, Math.floor(u)), k = u - i; return { p: mixV(S[i], S[i + 1], k), f: norm(sub(S[i + 1], S[i])), r: mix(K.r[i], K.r[i + 1], k) }; };
  if (K.chest) { const c = on(K.chest[0]), up = c.f, s = rej(K.side, up), m: M3 = { f: cross(s, up), s, u: up }; o.push(...part('тело', [ell(add(c.p, m.f, K.chest[2][0]), m, K.chest[1], C.m, 6, (q) => { const t = Math.atan2(Math.abs(q[1]), -q[0]); return tex(q[2] + 60, t, 14); })])); }
  if (K.tail) o.push(...fan('хвост', S[0], K.tail[1], K.up, K.tail[0], K.tail[2], 9));
  for (const [u, L, w] of K.dors ?? []) { const c = on(u), up = rej(K.up, c.f); o.push(...fan('гребень', add(c.p, up, c.r * 0.8), add(up, c.f, -0.55), c.f, L, w, 5)); }
  if (K.ruff) for (let u = 0.6; u < n - 1.1; u += 0.22) { const c = on(u), up = rej(K.up, c.f); for (const e of [-0.5, 0.5]) o.push(...part('тело', [cone(add(add(c.p, up, c.r * 0.82), K.side, e * c.r), add(add(c.p, up, c.r + K.ruff), c.f, -K.ruff * 1.1), 2, 0.5, e > 0 ? C.m : C.d, 0.8)])); }
  // голова
  const h = K.head, nf = norm(sub(S[n - 1], S[n - 2])), hc = add(S[n - 1], nf, h.fwd), hm = basis(h.yaw, h.pitch, h.roll), H = (x: number, y: number, z: number): V3 => at(hc, hm, [x, y, z]), [rx, ry, rz] = h.r, [sl, s0, s1, sz] = h.sn, tip = rx * 0.45 + sl, lipz = sz - s1 * (h.lip ?? 0.35);
  const face: Dec = (_q, nn, p) => {
    const q = inv(hm, sub(p, hc)), x = q[0], y = Math.abs(q[1]), z = q[2], lip = lipz + Math.max(0, tip * 0.45 - x) ** 2 * (h.face ? 0.03 : 0.012) + (sl ? 0 : y * y * 0.05 - 1);
    if (h.face && x > 0) { // глаза и рот нарисованы на лице
      const [, ey, ez, er] = h.eye, sg = q[1] > 0 ? 1 : -1, u = (y - ey) / (er * 0.78), v = (z - ez) / er, d = hyp(u, v);
      if (d < 1.16) { if (d > 0.92) return v > 0.05 ? INK : C.kind === 'fur' ? C.d : C.bd; const gx = u * sg - h.gaze[0], gy = v - h.gaze[1], a = Math.abs(gx + 0.16), b = Math.abs(gy - 0.18); if (a + b < 0.36) return MINT[4]; if (hyp(gx - 0.25, gy + 0.3) < 0.14) return MINT[2]; const k = hyp(gx, gy); return k < 0.46 ? INK : k < 0.74 ? F3[gy < -0.05 ? 2 : 1] : WHITE; }
      if (Math.abs(z - ez - er * 1.42 + (y - ey) * 0.14) < 0.8 && Math.abs(y - ey) < er * 0.8) return h.hair ? h.hair[1][0] : C.d;
      if (C.kind === 'soft' && hyp(y - ey * 1.6, z - ez + er * 1.5) < 2.1) return R('#a83c4c', '#dc6454', '#f48468', '#ffa890');
      const w = s1 * 0.62, m = z - lipz - (q[1] * q[1]) * 0.05, top = 0.5; if (Math.abs(q[1]) < w && m < top && m > top - 1 - h.mouth * 4.2 * (1 - (q[1] / w) ** 2)) return m > top - 1 ? INK : m > top - 2.1 ? WHITE : MAW[2];
    }
    if (h.mouth > 0 && !h.face) { const k = clamp((x - tip * 0.3) / (tip * 0.62)), o = Math.sin(k * 3.14) ** 0.7 * h.mouth * 6; if (x > tip * 0.3 && z < lip && z > lip - o) return z < lip - o + 1 ? INK : z > lip - 1.7 && ((x + y) % 4) < 2.4 && C.kind !== 'fur' ? CLAW[3] : z < lip - o * 0.55 ? F1[3] : MAW[1]; }
    if (h.mouth >= 0 && !h.face && x > tip * 0.18 && Math.abs(z - lip) < 0.85 ) return INK;
    if (h.face) { const v = (z - rz * 0.02) / (rz * h.face), w = y / (ry * 0.86); if (x > 0 && w * w + v * v * (v > 0 ? 1.25 : 0.7) < 1 - 0.18 * Math.max(0, 1 - y / 4) * (v > 0.4 ? 1 : 0)) return C.b; const [, id] = cells(y, z * 0.45, 2.4, 6); return id > 0.8 ? C.d : C.m; }
    if (z < lip && x > -rx * 0.4) return C.kind === 'scale' && ((x % 7) + 7) % 7 < 1 && z < lip - 4 ? C.bd : C.b;
    if (!h.nose && hyp((x - tip * 0.93) / 1.6, (y - s1 * 0.45) / 1.3) < 1 && nn[2] > 0) return INK;
    if (C.kind === 'fur') { const [, id] = cells(x * 0.45, y + z, 2.4, 6); if (y < 2 && z > 0 && x > rx * 0.3) return C.b; return id > 0.84 ? C.d : C.m; }
    if (C.kind === 'soft') return C.band?.(x0 + x, 0.4) ? C.d : C.m; const [e, id] = cells(x, y, 5, 8); return id > 0.72 ? C.d : e < 0.9 ? C.e : C.m;
  };
  const hd: Prim[] = [ell(hc, hm, [rx, ry, rz], C.m, 5, face)]; if (sl > 0) hd.push(cone(H(rx * 0.35, 0, sz * 0.5), H(tip - s1, 0, sz), s0, s1, C.m, 5, face)); o.push(...part('голова', hd));
  if (h.nose) o.push(...part('голова', [ell(H(tip + (h.face ? -s1 * 0.12 : 0), 0, sz + s1 * (h.face ? 0.75 : 0.35)), hm, h.face ? [s1 * 0.32, s1 * 0.42, s1 * 0.26] : [s1 * 0.5, s1 * 0.6, s1 * 0.45], h.nose, 1)]));
  for (const e of [1, -1]) {
    const [ex, ey, ez, er, eyaw] = h.eye; if (er > 0 && !h.face) { const c = H(ex, e * ey, ez), m = basis(e * eyaw, 0.08, 0, hm); if (er > 3 && !h.face) o.push(...part('веко', [ell(add(add(c, hm.f, -er * 0.25), hm.s, -e * er * 0.14), hm, [er * 1.02, er * 0.97, er * 1.03], C.m, 2.5, face)])); o.push(...part('глаз', [er < 3 ? ell(c, m, [er * 0.8, er, er], F3, 0, (q) => (q[1] + q[2] * -1 < -er * 0.5 ? MINT[4] : INK)) : eyeball(c, m, er, [h.gaze[0], h.gaze[1]], [F3, F2], C.d)])); }
    if (h.brow) o.push(...part('голова', [cone(H(ex + er * 0.35, e * 1.5, ez + er * 1.02), H(ex - er * 0.1, e * (ey + er * 0.9), ez + er * 0.8), h.brow, h.brow * 0.75, C.kind === 'fur' ? C.d : C.b, 1.6)]));
    if (h.ear) { const [er2, ax, ay, az] = h.ear, em = basis(e * 0.75, 0, e * -0.35, hm); o.push(...part('уши', [ell(H(ax, e * ay, az), em, [er2 * 0.3, er2 * 0.85, er2], C.m, 0.8, (q) => (q[0] > 0 && hyp(q[1] / 0.6, q[2] / 0.72) < er2 ? (h.face ? C.b : F1.length ? C.bd : C.b) : C.d))])); }
    if (h.feel) o.push(...part('усик', [cone(H(rx * 0.1, e * ry * 0.45, rz * 0.8), H(rx * 0.1, e * (ry * 0.45 + h.feel * 0.35), rz * 0.8 + h.feel), 1.5, 0.9, F2, 0.8), ell(H(rx * 0.1, e * (ry * 0.45 + h.feel * 0.35), rz * 0.8 + h.feel), hm, [2.2, 2.2, 2.2], F3, 0.5)]));
  }
  if (h.hair) { // грива: шапка, чёлка и пряди назад
    const [L, c] = h.hair, tone: Dec = (q) => (Math.sin(q[1] * 1.1 + q[2] * 0.35) > 0.62 ? HL(c) : null), cap = ell(H(-rx * 0.1, 0, rz * 0.12), hm, [rx * 1.1, ry * 1.12, rz * 1.12], c, 1, tone); cap.cuts = [{ n: norm([1, 0, -0.62]), d: rx * 0.3 }]; o.push(...part('волосы', [cap]));
    for (let i = 0; i < 9; i++) { const a = -1.25 + i * 0.3125, b = H(rx * 0.36, Math.sin(a) * ry * 0.86, rz * 1.02 * Math.cos(a * 0.8)); o.push(...part('волосы', [cone(b, add(add(add(b, hm.f, 5.5 - Math.abs(a) * 2), hm.u, 1.5 + (i % 2) * 2.4), hm.s, a * 3), 3.4, 0.9, i % 3 ? c : HL(c), 1.2)])); }
    for (let i = 0; i < 17; i++) { const a = -1.9 + i * 0.2375, b = H(-rx * (0.55 + 0.3 * Math.cos(a)), Math.sin(a) * ry * 0.92, rz * 0.35 * Math.cos(a) - 2), m = add(add(b, hm.f, -5), [0, 0, -1], L * 0.5), z = add(add(m, hm.f, -2.5 + (i % 3)), [0, 0, -1], L * (0.45 + (i % 2) * 0.16)); o.push(...part('волосы', [cone(b, m, 4.2, 3.6, i % 3 ? c : HL(c), 1.4), cone(m, z, 3.6, 0.9, i % 3 ? c : HL(c), 1.2)])); }
  }
  if (K.tuft) for (let i = 0; i < 7; i++) { const a = 0.15 + i * 0.3, L = K.tuft * (1 - Math.abs(i - 2.2) * 0.12), e = (i % 2 ? 1 : -1) * ry * 0.18, b = H(Math.cos(a + 0.5) * rx * 0.85, e, Math.sin(a + 0.5) * rz * 0.92), d = norm(add(add(add([0, 0, 0], hm.f, Math.cos(a + 0.5) * 0.6 - 0.65), hm.u, Math.sin(a + 0.5) * 0.9 + 0.1), hm.s, e * 0.06)); o.push(...part('хохолок', [cone(b, add(b, d, L), 1.3 + K.tuft * 0.1, 0.6, F1, 0.6, (_q, _n, p) => { const k = len(sub(p, b)) / L; return k > 0.72 ? F3 : k > 0.35 ? F2 : F1; })])); }
  // шкура на плечах
  if (K.robe) { const b = K.robe, t = on(b.top), d = on(0.02), dn: V3 = [0, 0, -1], hem = add(d.p, dn, b.drop), rf: V3 = norm(cross(K.side, [0, 0, 1])), hide: Dec = (_q, _n, p) => { const q = sub(p, hem), a = Math.atan2(q[0] * K.side[0] + q[1] * K.side[1], q[0] * rf[0] + q[1] * rf[1]) * 11, z = q[2]; if (b.beads) return z < 3 || Math.abs(z - 8 - Math.abs((((a / 5) % 1) + 1) % 1 - 0.5) * 8) < 1.3 ? b.d : null; if (z < 2.4) return b.d; const [, id] = cells(a, z, 6.5, 12); return id > 0.8 ? b.spot : id < 0.12 ? b.d : null; };
    o.push(...part('накидка', [cone(hem, t.p, b.r[0], b.r[1], b.m, 2, hide)])); for (let i = 0; i < 13; i++) { const a = i * 0.483, q = add(add(hem, K.side, Math.sin(a) * b.r[0] * 0.86), rf, Math.cos(a) * b.r[0] * 0.86); o.push(...part('накидка', [cone(add(q, dn, b.r[0] * 0.35), add(q, dn, b.r[0] * 0.5 + 4 + (i % 3) * 1.6), 3, 0.7, i % 2 ? b.m : b.d, 1.2)])); }
    if (b.beads) for (let i = -4; i <= 4; i++) { const a = i * 0.3, c = on(b.top + 0.72), q = add(add(add(c.p, K.side, Math.sin(a) * 14), rf, 3 + Math.cos(a) * 14), dn, 1 + Math.cos(a * 1.4) * 6); o.push(...part('бусы', [ell(q, basis(0), [2.1, 2.1, 2.1], i ? (i % 2 ? CLAW : F2) : F1, 0), ...(i ? [] : [cone(add(q, dn, 1), add(q, dn, 8), 2.4, 0.6, CLAW, 0)])])); } }
  // лапы
  const hands: V3[] = [];
  K.limbs.forEach((l, i) => {
    const c = on(l.u), up = rej(K.up, c.f), sh = add(add(add(c.p, K.side, l.out[0]), up, l.out[1]), c.f, l.out[2]), D = sub(l.end, sh), R = l.l[0] + l.l[1] - 0.4, end = len(D) > R ? add(sh, norm(D), R) : l.end, el = joint(sh, end, l.l[0], l.l[1], l.pole), f0 = norm(sub(end, el)), f = l.dir ? norm(l.dir) : f0; hands[i] = end;
    const v: V3 = l.dir && Math.abs(f[2]) < 0.6 ? norm(cross([0, 0, 1], f)) : norm(cross([0, 1, 0], f)), m: M3 = { f, s: cross(v, f), u: v }, g = i, out = add([0, 0, 0], K.side, Math.sign(l.out[0]) || 1), skinRamp = l.pad ?? C.m;
    o.push(...part('плечо' + g, [cone(sh, el, l.r[0], l.r[1], C.m, l.r[0] * 0.55, sleeve(sh, el, l.r[0], l.r[1], 0, add(out, K.up, 0.6)))]), ...part('рука' + g, [cone(el, end, l.r[1], l.r[2], C.m, l.r[1] * 0.35, sleeve(el, end, l.r[1], l.r[2], 30, add(out, K.up, 0.6)))]));
    if (l.fin) { o.push(...fan('перепонка' + g, l.l[1] > 8 ? mixV(el, end, 0.05) : add(end, f, -l.r[2] * 0.6), f, v, l.fin + (l.l[1] > 8 ? l.l[1] * 0.95 : 0), l.spread ?? 0.95, l.l[1] > 8 ? 13 : 9)); return; }
    const pr = l.r[2]; o.push(...part('ладонь' + g, [ell(add(end, f, pr * 0.5), m, [pr * 1.25, pr * 0.85, Math.max(pr * 1.05, l.n * l.w * 0.62)], skinRamp, pr * 0.4)]));
    const sp = l.spread ?? 0.9; for (let k = 0; k < l.n; k++) { const t = l.n > 1 ? (k / (l.n - 1)) * 2 - 1 : 0, a = t * sp, d = norm(add(add([0, 0, 0], f, Math.cos(a)), v, Math.sin(a))), b = add(add(end, f, pr * 0.8), v, t * l.n * l.w * 0.55), L = l.d * (1 - Math.abs(t) * 0.22), j = add(b, d, L * 0.55), z = add(j, norm(add(d, l.dir ? [0, 0, -0.35] : [0, 0, 0.12])), L * 0.45); o.push(...part('пальцы' + g, [cone(b, j, l.w, l.w * 0.9, skinRamp, 0.5), cone(j, z, l.w * 0.9, l.w * 0.72, skinRamp, 0.4), ...(l.claw ? [cone(z, add(z, norm(add(d, [0, 0, l.dir ? -0.5 : 0])), l.w * 2), l.w * 0.7, 0.3, CLAW, 0)] : [])])); }
    if (l.thumb) { const d = norm(add(add([0, 0, 0], f, 0.55), v, l.thumb)), b = add(add(end, f, pr * 0.3), v, l.thumb * pr * 0.7); o.push(...part('пальцы' + g, [cone(b, add(b, d, l.d * 0.75), l.w * 1.15, l.w * 0.85, skinRamp, 0.8)])); }
  });
  return { prims: o, hc, hm, hands };
}
