// Мурлен, лунный фокусник. Скелет, позы и фокусы — от принятой картины, тело вылеплено заново: шкура с прядями и
// полосками, рубашка с подвязками, жилет в ромбах, плащ, который обходит руки, перчатки, сжатые на палочке и на полях.
// Единицы — «рост»: до бедра 30, до темени 73, с цилиндром 90. Левая рука (Л, дальняя) — с палочкой, правая (П) — со шляпой.
import { add, clamp, cross, dot, hex, len, mix, mixV, norm, sub, type RGB, type V3 } from '../engine/all';
import { bone, hide, hoop, lump, mul, sheet, smooth, spline, talon, TAU, tuft, wire } from '../engine/body';
import { goalAt, hash, ik, toLocal, type JointPose } from '../engine/old';
import { F3, Rig, type Mat } from '../engine/rig';
import { brimAt, card, CAT, chain, crescent, DOOR, dove, HAT, hat, silks, star, SUIT, wand } from './kit';
import { beats, clips } from './poses';
import { CLOTH, eye, G, INK, LINING, look, lunar, M, MOONSTONE, STAR, WAIST, WHITE } from './skin';

type J = Record<string, V3>;
const sat = (x: number) => clamp(x), HP = Math.PI / 2, SX: V3 = [1, 0, 0], SZ: V3 = [0, 0, 1], ease = (k: number) => { const x = clamp(k); return x * x * (3 - 2 * x); }, prog = (f: number, a: number, b: number) => clamp((f - a) / (b - a));
const fold = (a: number) => (a > HP && a < Math.PI + HP ? Math.PI - a : a > Math.PI ? a - TAU : a);
interface Cap { a: V3; b: V3; R: number }
type Surf = (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 };
const near = (p: V3, c: Cap): V3 => { const d = sub(c.b, c.a), k = clamp(dot(sub(p, c.a), d) / (dot(d, d) || 1)); return add(c.a, d, k); };
const bite = (a: V3, b: V3, c: V3, R: number): number => Math.max(0, R - len(sub(c, near(c, { a, b, R }))));
const secs = (K: number[][], at: (x: number, y: number, z: number) => V3, s: V3, f: V3) => K.map(([x, z, w, u, d, e]) => ({ c: at(x, 0, z), s, f, w, a: u, b: d, e: e ?? 2 }));

// ——— уши ———
function ear(r: Rig, Hd: F3, s: number, a: number, flick: number, j: J): void {
  const N = s < 0 ? 'Л' : 'П', E = Hd.at(-2.4 - a * 1.2, s * 7.5, 6.4).turn(s * (0.42 + clamp(-a, 0, 0.6) * 0.7) + flick).roll(s * clamp(0.52 - a * 0.28, 0.3, 0.95)).pitch(-0.1 - a * 0.35), L = 14.6; r.tag = 'ухо' + N;
  const wd = (v: number) => 5.9 * Math.pow(1 - v, 0.72) * (1 - 0.1 * v), at = (y: number, v: number, dp: number): V3 => E.p(-dp * (1 - y * y) * (1 - v * 0.75) - 0.9 * v * v, y * wd(v) + 0.7 * s * v * v, v * L - 1.6 * (1 - y * y) * 0);
  const grid = (dp: number, w: number, v1: number) => Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, k) => at((k / 4 - 1) * w, (i / 8) * v1, dp)));
  sheet(r, grid(3.4, 1, 0.995), M.furDk, M.furDk, (i, k) => [i * 1.7, k * 1.3], 1); sheet(r, grid(2.1, 0.96, 0.97), M.innerDk, M.furDk, (i, k) => [i, k], -1); sheet(r, grid(1.95, 0.72, 0.84), M.inner, M.furDk, (i, k) => [i, k], -1, 0.12);
  for (const y of [-1, 1]) for (let i = 0; i < 10; i++) { const v = i / 10, q = (i + 1) / 10; r.cap(at(y, v, 0), at(y, q, 0), 1.0 - v * 0.45, 1.0 - q * 0.45, v > 0.62 ? M.bar : M.fur); if (i === 1 || i === 3 || i === 5) { const b = at(y * 0.97, v, 0); tuft(r, b, add(at(y * 0.93, v + 0.17, 0), E.v(0.2, y, 0), 0.75), 0.9, E.f, i === 3 ? M.furHi : M.lock, M.lockDk, 0.18); } }
  tuft(r, at(0, 0.9, 0), add(at(0, 1, 0), E.v(-0.35, s * 0.35, 1), 1.8), 0.8, E.f, M.barLock, M.furDk, 0.2);
  for (let k = 0; k < 5; k++) { const y = (k / 4) * 1.6 - 0.8, b = at(y, 0.03, 1.5), t = at(y * 0.55 + (k % 2 ? 0.1 : -0.06), 0.4 + 0.14 * Math.cos(y * 1.6) + (k % 2) * 0.08, 1.2); tuft(r, b, add(t, E.f, 0.3), 1.25, E.f, k % 2 ? M.creamHi : M.cream, M.creamDk, 0.12); }
  if (s > 0) { r.tag = 'серьга'; const c = at(1, 0.3, 0); hoop(r, add(c, E.u, -0.4), E.f, E.s, 1.35, 0.3, (k) => (k % 4 === 1 ? M.gold : M.goldDk), 12); }
  j['ear' + (s < 0 ? 'L' : 'R')] = at(0, 1, 0);
}

// ——— голова ———
interface Face { blink: number; lid: number; smile: number; mouth: number; lookX: number; lookY: number; cheek: number; wide: number }
function head(r: Rig, Hd: F3, j: J, p: Face, pocket: V3): void {
  const H = (x: number, y: number, z: number) => Hd.p(x, y, z), open = sat(p.mouth); r.tag = 'голова';
  const S = hide(r, secs([[-10.4, 0.8, 1.8, 1.8, 1.8], [-9.0, 0.9, 6.6, 6.4, 6.0], [-5.2, 1.0, 10.2, 9.2, 8.6, 2.1], [-0.6, 0.8, 11.7, 9.9, 9.6, 2.15], [3.8, 0.2, 11.5, 9.2, 9.4, 2.2], [7.0, -0.9, 10.0, 7.6, 8.5, 2.2], [9.0, -2.2, 7.8, 5.2, 6.6, 2.2], [10.5, -3.0, 6.2, 3.7, 5.1, 2.2], [11.8, -3.3, 4.7, 2.7, 3.7, 2.2], [12.7, -3.3, 2.5, 1.7, 2.1]], H, Hd.s, Hd.u), { n: 36, m: 36, cap0: true, cap1: true, bump: (t, a) => { const m = (a0: number, tt: number, rt: number, ra: number, h: number) => lump(t, a, tt, a0, rt, ra, h) + lump(t, a, tt, Math.PI - a0, rt, ra, h); return m(-0.35, 0.5, 0.1, 0.45, 0.06 + 0.05 * p.cheek) + m(-0.28, 0.86, 0.07, 0.6, 0.17) + lump(t, a, 0.76, HP, 0.06, 0.35, -0.1); },
    mat: (t, a) => { const y = fold(a), w = Math.abs(a - HP), z = (hash(Math.floor(t * 36), Math.floor(a * 6), 3) - 0.5) * 0.14; if (t > 0.56 && w < 0.1 + (t - 0.56) * 0.5) return M.cream; if (t > 0.7 && y < 0.95 - (t - 0.7) * 1.2 + z) return M.cream; if (t > 0.42 && y < -0.32 + (t - 0.42) * 1.0 + z) return M.cream;
      if (t > 0.2 && t < 0.58 && ((w > 0.16 && w < 0.3) || (w > 0.46 && w < 0.6 && t < 0.52) || (w < 0.07 && t < 0.5))) return M.bar; if (t > 0.18 && t < 0.4 && ((y > 0.18 && y < 0.34) || (y > -0.16 && y < 0.0))) return M.bar; return t < 0.14 ? M.furDk : M.fur; } });
  // затылок и чуб между ушами
  for (let q = 0; q < 3; q++) for (let k = 0; k < 8; k++) { const y = (k - 3.5) * 2.2; tuft(r, H(-7.4 - q * 0.7 + Math.abs(y) * 0.28, y, 6.0 - q * 3.8 - Math.abs(y) * 0.2), H(-11.2 - q * 0.7, y * 1.16, 2.2 - q * 4.0 - Math.abs(y) * 0.2), 1.05, Hd.v(-1, 0, 0.4), (k + q) % 2 ? M.furHi : M.lock, M.lockDk, 0.3); }
  for (let k = -2; k <= 2; k++) tuft(r, H(5.2 - Math.abs(k) * 0.4, k * 1.5, 8.6), H(1.2 - (k & 1) * 1.6, k * 2.4 + 0.5, 11.6 - Math.abs(k) * 0.5), 0.95, Hd.v(0.3, 0, 1), k & 1 ? M.lock : M.furHi, M.lockDk, 0.4);
  // бакенбарды: три яруса прядей
  for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let k = 0; k < 7; k++) { const b = H(4.6 - k * 1.05 - q * 0.5, s * (9.5 + q * 0.2 + Math.sin(k * 0.5) * 1.1), -0.4 - q * 2.2 - k * 0.45), l = 3.5 + q * 0.8 + hash(k, q) * 1.5 + p.cheek * 0.8; tuft(r, b, add(b, norm(Hd.v(-0.5 - k * 0.06, s * (0.95 - q * 0.12), -0.36 - k * 0.09 - q * 0.14 + p.cheek * 0.12)), l), 0.95, Hd.v(0.5, s * 0.3, 0.8), q === 0 ? (k % 3 === 1 ? M.barLock : k % 2 ? M.furHi : M.lock) : (k + q) % 2 ? M.creamHi : M.cream, q === 0 ? M.lockDk : M.creamDk, 0.35); }
  // нос, усы, рот
  r.tag = 'нос'; r.poly([H(13.3, -1.75, -2.0), H(13.5, 0, -1.7), H(13.3, 1.75, -2.0), H(13.7, 0.7, -3.3), H(13.7, -0.7, -3.3)], M.nose, 0.6); r.ell(Hd, [12.5, 0, -2.4], [1.2, 1.75, 1.05], M.nose);
  r.tag = 'губы'; const L = M.creamDk.T[0]; wire(r, [H(13.4, 0, -3.5), H(12.9, 0, -4.6)], L, 0, 0.5, 0.7); for (const s of [-1, 1]) { const u = p.smile * (s > 0 ? 1 : 0.75); wire(r, [H(12.9, 0, -4.6), H(12.2, s * 1.9, -5.5), H(10.8, s * 3.6, -5.2 + u * 0.6), H(9.7, s * 5.1, -4.5 + u * 1.3), H(8.8, s * 5.9, -3.8 + u * 1.9)], L, 0, 0.55, 1.0); for (let k = 0; k < 6; k++) r.dot(S(0.875 - (k % 3) * 0.035, s > 0 ? -0.2 - (k >> 1) * 0.26 : Math.PI + 0.2 + (k >> 1) * 0.26, 0.1).p, M.creamDk.T[0], 0, 0.42, 0.5); }
  if (open > 0.1) { r.tag = 'рот'; const J1 = Hd.at(9.1, 0, -6.8 - 2.2 * open).pitch(0.12 + open * 0.3); r.ell(J1, [0, 0, -0.7], [3.4, 3.1 + 0.6 * open, 1.4], M.cream); const C = Hd.at(10.5, 0, -5.9 - open * 1.5); r.ell(C, [0, 0, 0], [1.6, 1.8 + 1.1 * open, 0.5 + 2.1 * open], M.mouth); r.ell(C, [0.7, 0, -1.1 * open - 0.15], [1.2, 1.2 + 0.5 * open, 0.4 + 0.7 * open], M.tongue); r.tag = 'зубы'; for (const s of [-1, 1]) r.poly([H(12.4, s * 1.0, -5.2), H(12.2, s * 2.1, -5.4), H(12.1, s * 1.6, -7.3)], M.tooth, 1.4); }
  r.tag = 'усы'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) wire(r, [H(10.5 - k * 0.4, s * 3.7, -3.2 - k * 0.6), H(10.4 - k * 0.5, s * (8.4 + k * 0.3), -2.0 - k * 1.5 + p.cheek * 0.5), H(8.8 - k * 0.9, s * (14.6 + (k % 2) * 1.4), -1.8 - k * 2.7 + p.cheek)], [255, 246, 240], 0.15, 0.34, 0.8);
  // глаза
  for (const s of [-1, 1]) {
    const e = Hd.at(7.9, s * 5.25, 1.75).turn(s * 0.46).pitch(-0.06), Q = (y: number, z: number, x = 1.8) => e.p(x, s * y, z), shut = p.blink > 0.5, lid = shut ? 1 : sat(p.lid), rw = 4.25 + p.wide * 0.3, rh = 4.7 + p.wide * 0.4; r.tag = 'глаз' + (s < 0 ? 'Л' : 'П');
    r.ell(e, [-0.35, 0, 0], [1.5, rw + 0.95, rh + 0.95], M.ring); r.ell(e, [0.4, 0, 0], [1.55, rw, rh], eye(s, p.lookX, p.lookY, p.wide, lid));
    if (lid > 0.02) { const lv = shut ? -1.1 : 1 - 2 * lid, z = rh * Math.max(-1, lv), hw = rw * Math.sqrt(Math.max(0, 1 - lv * lv)); r.ell(e, [0.55, 0, 0], [1.65, rw + 0.2, rh + 0.2], M.lid, (q) => q[2] < lv); wire(r, [Q(-2.4, rh * 0.72, 1.4), Q(0, rh * 0.86, 1.5), Q(2.4, rh * 0.7, 1.4)], M.lockDk.T[1], 0, 0.45, 0.8);
      if (!shut) wire(r, [Q(-hw, z - 0.1, 1.3), Q(-hw * 0.5, z - 0.25, 2.1), Q(0, z - 0.32, 2.2), Q(hw * 0.5, z - 0.2, 2.1), Q(hw, z + 0.1, 1.3)], INK, 0, 0.85, 1.2); }
    if (shut) { const up = p.smile > 0.8 ? 1 : -1; wire(r, [Q(-3.4, -0.7 * up - 0.4, 1.5), Q(-1.7, 0.6 * up - 0.4, 2.0), Q(0, 1.0 * up - 0.4, 2.2), Q(1.7, 0.6 * up - 0.4, 2.0), Q(3.6, -0.8 * up - 0.4, 1.4)], INK, 0, 0.85, 1.2); }
    const lz = shut ? -0.8 : Math.min(rh * 0.72, rh * (1 - 2 * lid)); for (let k = 0; k < 3; k++) wire(r, [Q(3.2 - k * 0.8 + (shut ? 0.2 : 0), lz + k * 0.4, 1.3), Q(5.3 - k * 0.9, lz + 1.1 + k * 0.85, 0.8)], INK, 0, 0.58, 1.2);
    // бровь: тёмная полоска пряди, одна всегда чуть выше — он всё знает заранее
    const up = p.wide * 0.8 + (s < 0 ? 0.9 : 0) + p.smile * 0.4; tuft(r, Q(-2.6, rh + 1.2 + up * 0.6, 0.6), Q(3.4, rh + 1.5 + up, -0.6), 0.95, Hd.v(1, 0, 0.5), M.barLock, M.bar, 0.22);
    j[s > 0 ? 'eyeR' : 'eyeL'] = Q(0, 0, 1);
    if (s < 0) { // монокль: оправа, блик на стекле, цепочка к карману
      r.tag = 'монокль'; const c = e.p(2.7, 0, -0.1), R = rh + 1.0; hoop(r, c, e.s, e.u, R, 0.52, (k) => (k % 7 < 2 ? M.goldDk : M.gold), 24); wire(r, [e.p(3.0, s * -3.4, 1.6), e.p(3.1, s * -1.5, 3.7)], WHITE, 0.6, 0.6, 1.4); wire(r, [e.p(3.0, s * -2.0, 0.9), e.p(3.1, s * -0.8, 2.3)], WHITE, 0.5, 0.42, 1.4);
      const a = add(add(c, e.s, s * R * 0.75), e.u, -R * 0.66), mid = add(mixV(a, pocket, 0.5), add(Hd.v(1.5, 0, 0), [0, 0, -3.6])); r.ball(a, 0.75, M.gold); let q = a; for (let k = 1; k <= 16; k++) { const v = k / 16, n = add(add(mul(a, (1 - v) ** 2), mid, 2 * v * (1 - v)), pocket, v * v); r.line(q, n, G.gold[k % 2 ? 4 : 2], 0.1, 0.7, 0.62); q = n; } j.monocle = c;
    }
  }
  if (lunar > 0.02) { r.tag = 'месяц'; crescent(r, Hd.at(8.6, 0, 7.4).pitch(-0.7), 2.3 * lunar, M.light, 0.5, 1.0); }
  r.hull('голова', H(-2.4, 0, 1.0), H(2.4, 0, 0.3), 9.2, 8.9); r.hull('голова', H(5.4, 0, -2.0), H(10.2, 0, -3.6), 5.8, 3.1);
  j.nose = H(13.4, 0, -2.2); j.mouth = H(12.2, 0, -5.6); j.crown = H(0, 0, 11); j.head = H(0, 0, 0);
}

// ——— туловище: рубашка, жилет, бабочка, часы ———
function torso(r: Rig, B: F3, j: J): Surf {
  r.tag = 'тело'; const vee = (t: number) => (t < 0.45 ? 0 : 0.86 * Math.pow(prog(t, 0.45, 0.86), 0.8)), hem = (w: number) => 0.205 - 0.055 * Math.max(0, 1 - Math.abs(w - 0.32) / 0.3);
  const S = hide(r, secs([[-1.2, -5.8, 3.6, 3.6, 3.6], [-1.0, -3.6, 7.4, 6.8, 7.0], [-0.5, 0, 8.9, 7.9, 7.9], [0, 4, 8.7, 8.0, 7.2], [0.2, 8, 8.2, 7.5, 6.7], [0.3, 12, 8.6, 7.7, 6.9], [0.3, 15.5, 8.6, 7.1, 6.8], [0.4, 18.4, 7.2, 5.6, 5.8], [0.8, 21, 5.0, 4.6, 4.8]], (x, y, z) => B.p(x, y, z), B.s, B.f), { n: 36, m: 40, cap0: true, mat: (t, a) => { const w = Math.abs(a - HP); if (t < hem(w)) return w < 0.6 ? M.cream : M.fur; if (t > 0.87) return M.shirt; if (w < vee(t)) return M.shirt; return WAIST; } });
  // канты жилета
  const line = (P: [number, number][], m: Mat, R: number, out = 0.1) => { let q = S(P[0][0], P[0][1], out).p; for (let i = 1; i < P.length; i++) { const n = S(P[i][0], P[i][1], out).p; r.cap(q, n, R, R, m); q = n; } };
  for (const s of [-1, 1]) { r.tag = 'кант'; line(Array.from({ length: 9 }, (_, i) => { const t = mix(0.45, 0.86, i / 8); return [t, HP + s * (vee(t) + 0.02)] as [number, number]; }), M.trim, 0.42);
    // лацкан: складка ткани поверх жилета
    const lp = [0.5, 0.6, 0.7, 0.8, 0.86].map((t, i) => [S(t, HP + s * (vee(t) + 0.03), 0.35).p, S(t - 0.01, HP + s * (vee(t) + 0.2 + 0.17 * Math.sin(((i + 0.6) / 4.6) * Math.PI)), 0.75).p, S(t - 0.015, HP + s * (vee(t) + 0.34 + 0.24 * Math.sin(((i + 0.4) / 4.4) * Math.PI)), 0.3).p]); sheet(r, lp, M.silkHi, M.silk, (i, k) => [i, k], -s, 0.25); wire(r, lp.map((q) => q[2]), G.gold[3], 0, 0.42, 0.7); }
  r.tag = 'кант'; line(Array.from({ length: 37 }, (_, i) => { const a = (i / 36) * TAU, w = Math.abs(((a + Math.PI - HP) % TAU + TAU) % TAU - Math.PI); return [hem(w), a] as [number, number]; }), M.trim, 0.42); line([[0.21, HP], [0.33, HP], [0.45, HP]], M.trim, 0.3);
  // складки рубашки и запонки на ней, пуговицы жилета
  for (const k of [-0.24, -0.12, 0.12, 0.24]) wire(r, [0.6, 0.68, 0.76, 0.84].map((t) => S(t, HP + k * (t < 0.65 ? 0.6 : 1), 0.12).p), M.shirtDk.T[1], 0, 0.36, 0.3); for (const t of [0.62, 0.72]) { const c = S(t, HP, 0.25); r.ball(c.p, 0.58, M.silver); }
  for (const t of [0.25, 0.32, 0.39]) { const c = S(t, HP - 0.1, 0.3); r.ell(new F3(c.p, c.n, B.s, B.u), [0, 0, 0], [0.5, 0.95, 0.95], M.gold); r.dot(c.p, G.gold[0], 0, 0.35, 0.7); }
  // карманы: на ближнем — платок, на дальнем — цепочка часов с полумесяцем
  for (const s of [-1, 1]) line([[0.335, HP - s * 0.5], [0.345, HP - s * 0.95]], M.trim, 0.45, 0.25);
  { r.tag = 'платочек'; const c = S(0.35, HP - 0.72, 0.4); for (const [k, m] of [[-1, M.redDk], [1, M.redDk], [0, M.red]] as [number, Mat][]) r.poly([add(c.p, B.s, k * 1.0 - 1.1), add(c.p, B.s, k * 1.0 + 1.1), add(add(add(c.p, B.s, k * 1.9), B.u, 2.9 - Math.abs(k) * 0.7), c.n, 0.4)], m, 0.4 + (k ? 0 : 0.2)); }
  { r.tag = 'цепочка'; const a = S(0.36, HP + 0.12, 0.6).p, b = S(0.35, HP + 0.72, 0.6).p, m = add(add(mixV(a, b, 0.5), [0, 0, -3.4]), B.f, 1.6); let q = a; for (let k = 1; k <= 12; k++) { const v = k / 12, n = add(add(mul(a, (1 - v) ** 2), m, 2 * v * (1 - v)), b, v * v); r.line(q, n, G.gold[k % 2 ? 4 : 2], 0, 0.6, 0.62); q = n; } const f = new F3(add(add(mixV(a, b, 0.5), [0, 0, -2.9]), B.f, 1.4), B.f, B.s, B.u); crescent(r, f, 1.5, M.trim, 0.5, 0.8); j.watch = b; }
  // воротничок и бабочка
  r.tag = 'воротничок'; for (const s of [-1, 1]) r.poly([B.p(6.0, s * 0.3, 21.2), B.p(3.4, s * 5.3, 21.6), B.p(4.6, s * 5.0, 18.4), B.p(7.4, s * 2.3, 16.8)], M.shirt, 0.5, undefined, M.shirtDk);
  r.tag = 'бабочка'; const K = B.at(7.6, 0, 19.0); for (const s of [-1, 1]) { const w = [[0, 0.7], [1.6, 1.3], [3.6, 2.5], [5.6, 2.8]].map(([y, h], i) => [K.p(0.9 - i * 0.4, s * y, h), K.p(1.7 - i * 0.35, s * y, h * 0.3), K.p(1.4 - i * 0.4, s * y, -h * 0.35), K.p(0.7 - i * 0.4, s * y, -h)]); sheet(r, w, M.red, M.redDk, (i, k) => [i, k], s, 0.6); for (const [y, z] of [[2.6, 0.8], [4.4, 1.2], [4.3, -1.1], [2.8, -0.7]]) r.dot(K.p(1.5 - y * 0.18, s * y, z), G.gold[4], 0, 0.55, 1.4); } r.ell(K, [1.3, 0, 0], [1.1, 1.05, 1.25], M.red);
  // бока: пряди из-под жилета
  r.tag = 'шерсть'; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, c = S(0.17, a, 0), h = hash(i, 5), f = Math.abs(a - HP) < 0.6; tuft(r, c.p, add(add(c.p, c.d, -2.2 - h * 1.6), c.n, 0.7), 0.85, c.n, f ? (i % 2 ? M.creamHi : M.cream) : h > 0.72 ? M.barLock : i % 2 ? M.furHi : M.lock, f ? M.creamDk : M.lockDk, 0.25); }
  r.hull('тело', B.p(-0.4, 0, 0), B.p(0.2, 0, 8), 6.9, 6.8); r.hull('тело', B.p(0.2, 0, 10), B.p(0.4, 0, 16), 6.8, 5.8); j.chest = B.p(5, 0, 11); return S;
}

// ——— руки ———
const Q1 = 1.55;
function glove(r: Rig, P0: F3, s: number, c: number, fan: number, N: string): void {
  const P = P0.scale(Q1), R = (x: number) => x * Q1; r.tag = 'кисть' + N;
  hide(r, ([[-0.6, 0.95, 0.9, 0.88], [0.4, 1.25, 0.88, 0.88], [1.3, 1.52, 0.8, 0.8], [2.05, 1.38, 0.58, 0.66]] as number[][]).map(([x, w, u, d]) => ({ c: P.p(x, 0, 0), s: P0.s, f: P0.u, w: R(w), a: R(u), b: R(d), e: 2.4 })), { n: 16, m: 8, cap1: true, mat: M.glove });
  for (let k = -1; k <= 1; k++) r.line(P.p(0.3, k * 0.55, 0.86), P.p(1.55, k * 0.75, 0.82), M.gloveDk.T[0], 0, 0.35, 0.42);
  for (let k = 0; k < 3; k++) { const y = (k - 1) * 0.98, sp = (k - 1) * fan * 0.34, d0 = -0.14 * (1 - c) + c * 1.35, d1 = d0 + 0.2 + c * 1.5, d = (a: number): V3 => norm(P0.v(Math.cos(a) * Math.cos(sp), Math.sin(sp), -Math.sin(a))), a = P.p(1.85 - Math.abs(k - 1) * 0.12, y, 0.05), b = add(a, d(d0), R(1.2)), e = add(b, d(d1), R(1.05)); r.tag = 'палец' + N; r.cap(a, b, R(0.58), R(0.55), M.glove); r.cap(b, e, R(0.55), R(0.44), M.glove); }
  const th = (x: number, y: number, z: number): V3 => P.p(x, -s * y, z), a = th(0.4, 1.1, -0.15), b = mixV(th(1.2, 1.95, -0.1), th(1.45, 1.45, -1.0), c), e = mixV(th(2.0, 2.25, -0.2), th(2.25, 0.55, -1.45), c); r.tag = 'палец' + N; r.cap(a, b, R(0.62), R(0.55), M.glove); r.cap(b, e, R(0.55), R(0.45), M.glove);
}
interface Grip { d: V3; k: number; bend?: number }
const REST = [12.8, 12.0];
function arm(r: Rig, B: F3, s: number, goal: V3, j: J, fist: number, grip: Grip | undefined, palm: number, shun: { c: V3; R: number }[], caps: Cap[]): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', hi = smooth(14, 28, dot(sub(goal, B.p(0, 0, 16)), norm(B.u))), A = B.p(0.6 + hi * 0.8, s * (8.6 + hi * 0.9), 16.6 + hi * 2.2), [l1, l2] = REST; let pole = B.v(-0.75, s * 0.75, -0.55);
  { const u = norm(sub(goal, A)), p0 = norm(add(pole, u, -dot(pole, u))), q0 = cross(u, p0); let sw = 0, an = 0; for (let i = -6; i <= 6; i++) { const a = i * 0.26, p = add(mul(p0, Math.cos(a)), q0, Math.sin(a)), E = ik(A, goal, l1, l2 + 1.6, p); let cost = Math.abs(a) * 0.35 + Math.max(0, 2.2 - E[2]) * 2; for (const o of shun) cost += (bite(add(A, sub(E, A), 0.35), E, o.c, o.R + 2) + bite(E, goal, o.c, o.R + 1.8)) * 0.7; const w = Math.exp(-cost * 3.2); sw += w; an += w * a; } an /= sw || 1; pole = add(mul(p0, Math.cos(an)), q0, Math.sin(an)); }
  let E = ik(A, goal, l1, l2 + 1.6, pole), W!: F3, wr!: V3; const c = sat(fist);
  for (let q = 0; q < 2; q++) {
    const d = norm(sub(goal, E)), up = sat(dot(d, norm(B.u))), ref = add(add(mul(norm(B.s), s * 0.75), norm(B.u), 0.75 * (1 - up)), norm(B.f), -0.95 * up); let f = d, sd = norm(cross(ref, f));
    if (palm) { const a = palm * s * 1.2, u0 = cross(f, sd); sd = norm(add(mul(sd, Math.cos(a)), u0, Math.sin(a))); }
    if (grip && grip.k > 0) { const lim = grip.bend ?? 0.95, g = dot(grip.d, sd) < 0 ? mul(grip.d, -1) : grip.d, an = clamp(Math.atan2(dot(g, d), dot(g, sd)), -lim, lim) * grip.k, tw = clamp(Math.atan2(dot(g, cross(d, sd)), Math.hypot(dot(g, sd), dot(g, d))), -1.3, 1.3) * grip.k, cs = Math.cos(an), sn = Math.sin(an), s1 = add(mul(sd, cs), d, sn); f = add(mul(d, cs), sd, -sn); const u1 = cross(f, s1); sd = norm(add(mul(s1, Math.cos(tw)), u1, Math.sin(tw))); }
    W = new F3([0, 0, 0], f, sd, norm(cross(f, sd))); wr = add(add(goal, W.f, -mix(1.3, 1.85, c) * Q1), W.u, 0.8 * c * Q1); E = ik(A, wr, l1, l2, pole);
  }
  const fd = norm(sub(wr, E)); wr = add(E, fd, l2); W = new F3(wr, W.f, W.s, W.u); const ud = norm(sub(E, A)), front = norm(add(B.f, B.s, s * 0.25)); r.tag = 'рука' + N;
  // рукав рубашки: пышный у плеча, подвязка, складки у локтя, манжета с запонкой
  const cr = (t: number, a: number) => 0.045 * Math.sin(t * 34 + Math.sin(a) * 1.6) * smooth(0.45, 1, t) + 0.05 * Math.sin(a * 5 + t * 3) * (1 - t);
  hide(r, bone([add(A, ud, -2.6), add(A, ud, -0.2), mixV(A, E, 0.3), mixV(A, E, 0.5), mixV(A, E, 0.62), mixV(A, E, 0.82), add(E, ud, 0.5)], [[1.6, 1.6, 1.6], [4.1, 4.0, 4.1], [4.2, 4.0, 4.2], [3.4, 3.3, 3.4], [3.0, 2.9, 3.0], [3.5, 3.3, 3.5], [2.3, 2.3, 2.3]], front), { n: 20, m: 26, cap0: true, cap1: true, bump: cr, mat: M.shirt }); { const c0 = mixV(A, E, 0.565), e1 = norm(cross(ud, front)), e2 = cross(e1, ud); r.tag = 'подвязка' + N; hoop(r, c0, e1, e2, 3.05, 0.85, () => M.red, 16); for (const q of [-0.85, 0.85]) hoop(r, add(c0, ud, q), e1, e2, 3.2, 0.3, () => M.gold, 16); }
  r.tag = 'рука' + N; hide(r, bone([add(E, fd, -1.2), mixV(E, wr, 0.14), mixV(E, wr, 0.4), mixV(E, wr, 0.66), mixV(E, wr, 0.8)], [[2.2, 2.2, 2.2], [3.2, 3.1, 3.2], [3.3, 3.1, 3.2], [2.7, 2.5, 2.6], [2.2, 2.1, 2.1]], add(W.u, front, 0.2)), { n: 20, m: 18, cap0: true, bump: (t, a) => 0.05 * Math.sin((1 - t) * 26 + Math.sin(a) * 1.5) * smooth(0.6, 0.1, t) + 0.04 * Math.sin(a * 5) * t, mat: M.shirt });
  { const e1 = norm(cross(fd, W.u)), e2 = cross(e1, fd), cc = mixV(E, wr, 0.8); r.tag = 'манжета' + N; hide(r, chain([add(cc, fd, -0.9), cc, add(cc, fd, 1.6), add(cc, fd, 2.1)], [[2.4, 2.4, 2.4], [2.75, 2.75, 2.75], [2.85, 2.85, 2.85], [2.3, 2.3, 2.3]], e1), { n: 16, m: 6, cap0: true, cap1: true, mat: M.shirt }); const o = add(cc, add(mul(e1, -s * 0.5), e2, 0.86), 2.75); r.ball(add(o, fd, 0.5), 0.72, M.gold); r.dot(add(add(o, fd, 0.5), e2, 0.5), G.gold[4], 0.3, 0.4, 0.6); hoop(r, add(cc, fd, 2.4), e1, e2, 2.05, 0.4, () => M.gloveDk, 14); }
  r.hull('рука' + N, A, E, 2.9, 2.3); r.hull('рука' + N, E, wr, 2.4, 1.6); r.hull('кисть' + N, W.p(0.4, 0, 0), W.p(2.2, 0, 0), 1.25);
  glove(r, W, s, c, clamp(0.6 - fist, 0, 1.4), N); caps.push({ a: A, b: E, R: 4.7 }, { a: E, b: wr, R: 4.0 }, { a: wr, b: W.p(4.4, 0, 0), R: 3.0 });
  j['shoulder' + n] = A; j['elbow' + n] = E; j['hand' + n] = W.p(mix(1.3, 1.85, c) * Q1, 0, -0.8 * c * Q1); j['back' + n] = W.u; j['fwd' + n] = W.f; j['side' + n] = W.s;
}

// ——— ноги ———
function leg(r: Rig, B: F3, G0: F3, s: number, foot: V3, pt: number, knees: number, j: J, caps: Cap[]): void {
  const N = s < 0 ? 'Л' : 'П', n = s < 0 ? 'L' : 'R', hip = B.p(-0.6, s * 4.7, -0.6), T = norm(add(mul(G0.v(Math.cos(s * 0.2), Math.sin(s * 0.2), 0), Math.cos(pt)), G0.u, -Math.sin(pt))), sd = norm(cross(G0.u, T)), up = cross(T, sd), at = (x: number, y: number, z: number): V3 => add(add(add(foot, T, x), sd, y), up, z);
  let hock = at(-5.0, 0, 8.6); const lim = 22.4, dh = sub(hock, hip), L = len(dh); if (L > lim) hock = add(hip, dh, lim / L); const knee = ik(hip, hock, 12.2, 10.6, add(add(B.f, B.s, s * (0.24 + knees * 1.6)), B.u, 0.15)), ank = at(-1.6, 0, 2.6); r.tag = 'нога' + N;
  const S = hide(r, chain([add(hip, B.u, 2.6), mixV(hip, knee, 0.2), mixV(hip, knee, 0.6), knee, mixV(knee, hock, 0.36), mixV(knee, hock, 0.8), hock, mixV(hock, ank, 0.5), ank], [[2.4, 3.0, 3.4], [4.9, 5.2, 5.6], [4.4, 4.5, 4.4], [3.1, 3.2, 2.8], [2.8, 2.3, 3.1], [2.1, 1.9, 2.2], [2.0, 1.9, 2.3], [2.1, 2.0, 2.0], [2.6, 2.6, 2.2]], mul(B.s, s)), { n: 22, m: 36, cap0: true, cap1: true, mat: (t, a) => { void a; const z = (hash(Math.floor(a * 5), s + 2) - 0.5) * 0.05; if (t > 0.7 + z) return M.cream; const k = t * 14; return t > 0.12 && Math.abs(k - Math.floor(k) - 0.5 + 0.14 * Math.sin(a)) < 0.17 && Math.sin(a - 0.6) > -0.7 ? M.bar : M.fur; } });
  r.tag = 'шерсть'; for (let i = 0; i < 7; i++) for (let k = 0; k < 8; k++) { const h = hash(i, k, 20 + s); if (h < 0.4) continue; const q = S(0.12 + i * 0.055, (k / 8) * TAU + (i % 2) * 0.35, 0), l = 2.2 + h * 1.6; tuft(r, q.p, add(add(q.p, norm(add(q.d, G0.u, -0.7)), l), q.n, 0.6), 0.8, q.n, h > 0.74 ? M.furHi : M.lock, M.lockDk, 0.25); }
  for (let k = 0; k < 10; k++) { const q = S(0.69, (k / 10) * TAU, 0); tuft(r, q.p, add(add(q.p, q.d, 2.1), q.n, 0.5), 0.75, q.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.25); } for (let k = 0; k < 3; k++) { const q = S(0.6 + k * 0.05, -HP, 0); tuft(r, q.p, add(add(q.p, q.d, 1.6), q.n, 1.3), 0.7, q.n, k % 2 ? M.furHi : M.lock, M.lockDk, 0.2); }
  r.tag = 'стопа' + N; hide(r, ([[-3.0, 1.2, 1.4, 1.1, 1.9], [-1.4, 2.6, 2.6, 1.7, 1.9], [1.2, 3.2, 2.7, 1.75, 1.8], [3.8, 3.6, 2.1, 1.7, 1.75], [5.6, 3.2, 1.5, 1.4, 1.55]] as number[][]).map(([x, w, u, d, z]) => ({ c: at(x, 0, z), s: sd, f: up, w, a: u, b: d, e: 2.3 })), { n: 20, m: 14, cap0: true, cap1: true, mat: M.cream });
  for (let k = 0; k < 4; k++) { const y = (k - 1.5) * 1.72, x = 5.2 - Math.abs(k - 1.5) * 0.7, a = at(x, y, 1.6), b = at(x + 2.0, y * 1.08, 1.35); r.tag = 'палецН' + N; r.cap(a, b, 1.35, 1.2, M.creamHi); r.ell(new F3(b, T, sd, up), [0.3, 0, -0.75], [0.8, 0.75, 0.5], M.pad); talon(r, add(b, T, 0.95), T, mul(up, -1), 1.0, 0.3, M.ivory); } for (let k = -1; k <= 1; k++) tuft(r, at(2.6, k * 1.4, 3.6), at(5.4, k * 1.6, 4.0 - Math.abs(k) * 0.4), 0.75, up, k ? M.cream : M.creamHi, M.creamDk, 0.25);
  r.hull('нога' + N, hip, knee, 4.0, 2.6); r.hull('нога' + N, knee, hock, 2.3, 1.7); r.hull('нога' + N, hock, at(3.6, 0, 1.7), 1.6, 1.6); caps.push({ a: hip, b: knee, R: 6.2 }, { a: knee, b: hock, R: 4.2 }); j['knee' + n] = knee; j['foot' + n] = at(0, 0, 0);
}
// ——— хвост: идёт вниз под плащом, выходит из-под подола и загибается вопросом ———
function tail(r: Rig, B: F3, F: F3, w: number, up: number, lagW: number, floor: number, j: J): void {
  const base = B.p(-6.8, 0.6, -1.4), T = (x: number, y: number, z: number, k: number): V3 => { const p = F.p(x, y + (w + lagW * k) * k * 9, z); return [p[0], p[1], Math.max(p[2], floor + 1.7)]; }, P = [base, T(-10.5, 2.5, 19, 0.1), T(-12, 6, 8, 0.2), T(-15.5, 13, 3.4, 0.35), T(-19, 22, 6 + up * 5, 0.55), T(-20.5, 28, 15 + up * 9, 0.72), T(-19, 29 - up * 3, 25 + up * 11, 0.86), T(-15.5, 25.5 - up * 2, 31 + up * 11, 0.95), T(-13.5, 21.5, 29.5 + up * 10, 1)], n = 24, Q = Array.from({ length: n }, (_, i) => spline(P, i / (n - 1))); r.tag = 'хвост';
  const S = hide(r, chain(Q, Q.map((_, i) => { const k = i / (n - 1), R = 2.3 + 0.9 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.9) - 0.9 * k * k; const q = R * (k > 0.8 ? Math.sqrt(Math.max(0.02, 1 - ((k - 0.8) / 0.2) ** 2)) : 1); return [q, q, q]; }), F.s), { n: 16, m: 60, cap0: true, cap1: true, mat: (t) => (t > 0.84 ? M.cream : t > 0.2 && Math.floor(t * 30) % 3 === 0 ? M.bar : M.fur) });
  r.tag = 'шерсть'; for (let i = 0; i < 27; i++) for (let k = 0; k < 4; k++) { const h = hash(i, k, 40), t = 0.1 + i * 0.029; if (h < 0.45) continue; const q = S(t, (k / 4) * TAU + h * 2, 0); tuft(r, q.p, add(add(q.p, q.d, 2.2 + h * 1.6), q.n, 0.45), 0.9, q.n, t > 0.84 ? (h > 0.7 ? M.creamHi : M.cream) : h > 0.8 ? M.furHi : M.lock, t > 0.84 ? M.creamDk : M.lockDk, 0.25); } const e = Q[n - 1];
  { const i = 16, dd = norm(sub(Q[i + 1], Q[i - 1])), e1 = norm(cross(dd, F.f)), e2 = cross(dd, e1); r.tag = 'кольцо'; for (const q of [-0.5, 0.5]) hoop(r, add(Q[i], dd, q), e1, e2, 3.0, 0.55, (k) => (k % 5 === 1 ? M.goldDk : M.gold), 16); }
  for (let i = 1; i + 1 < n; i++) r.hull('хвост', Q[i], Q[i + 1], 2.0); j.tailTip = e;
}

// ——— плащ ———
const CC = 30, CR = 17;
function cape(r: Rig, B: F3, flare: number, lift: number, lag: V3, wave: number, wrap: number, floor: number, caps: Cap[], j: J): void {
  const back = mul(B.f, -1), push = (p: V3, v: number): V3 => { for (const c of caps) { const q = near(p, c), d = sub(p, q), l = len(d); if (l < c.R) { const o = norm(add(add(mul(d, 1 / (l || 1)), back, 0.9 * (1 - wrap)), B.u, 0.15 * (1 - v))); p = add(q, o, c.R); } } return p; };
  const at = (u: number, v: number): V3 => { const a = (u - 0.5) * 2 * mix(mix(1.62, 1.86, v), 3.08, wrap), sh = smooth(0, 0.2, v), rx = mix(5.6 + 3.6 * sh + (5.6 + flare * 9) * v, 7 + 8.5 * smooth(0, 0.35, v) + 1.5 * v, wrap), ry = mix(6.6 + 6.4 * sh + (6.6 + flare * 9) * v, 7.5 + 8.5 * smooth(0, 0.3, v) + 2 * v, wrap), fo = Math.sin(a * 6.2 + 0.6) * (0.15 + 1.25 * v) + Math.sin(a * 3 + wave) * 0.7 * v, z = 19.6 - 2.6 * sh * (1 - wrap * 0.4) - 35.5 * v + (lift + flare * 9) * v * v; const p = add(B.p(-0.8 - Math.cos(a) * (rx + fo), Math.sin(a) * (ry + fo), z), lag, v * v); return [p[0], p[1], Math.max(p[2], floor + 0.8)]; };
  if (r.dry || r.thin) { j.capeHem = at(0.5, 1); j.capeL = at(0.05, 0.9); j.capeR = at(0.95, 0.9); return; }
  let P = Array.from({ length: CR }, (_, i) => Array.from({ length: CC + 1 }, (_, k) => push(at(k / CC, i / (CR - 1)), i / (CR - 1))));
  for (let q = 0; q < 3; q++) P = P.map((row, i) => row.map((p, k) => { if (!i) return p; const L = row[Math.max(0, k - 1)], R = row[Math.min(CC, k + 1)], U = P[i - 1][k], D = P[Math.min(CR - 1, i + 1)][k]; return push(mixV(p, [(L[0] + R[0] + U[0] + D[0]) / 4, (L[1] + R[1] + U[1] + D[1]) / 4, (L[2] + R[2] + U[2] + D[2]) / 4], 0.42), i / (CR - 1)); }));
  r.tag = 'плащ'; sheet(r, P, CLOTH, LINING, (i, k) => [(k / CC) * 62, (i / (CR - 1)) * 37], 1);
  const H = P[CR - 1]; for (let k = 0; k < CC; k++) { r.cap(H[k], H[k + 1], 0.55, 0.55, M.trim); r.cap(P[CR - 2][k], P[CR - 2][k + 1], 0.24, 0.24, M.trim); } for (const k of [0, CC]) for (let i = 0; i + 1 < CR; i++) r.cap(P[i][k], P[i + 1][k], 0.46, 0.46, M.trim);
  for (const k of [0, CC]) { const a = H[k]; r.ball(add(a, [0, 0, -0.8]), 0.95, M.trim); for (let q = -1; q <= 1; q++) r.line(add(a, [0, 0, -1.4]), add(add(a, [0, 0, -3.8]), B.s, q * 0.7), G.gold[q ? 2 : 3], 0, 0.5, 0.6); }
  j.capeHem = H[CC >> 1]; j.capeL = H[2]; j.capeR = H[CC - 2];
}
/** Стоячий воротник и застёжка: поверх плаща, под подбородком. */
function collar(r: Rig, B: F3, wrap: number): void {
  if (r.dry || r.thin) return; r.tag = 'ворот'; const n = 18, amax = mix(1.9, 2.3, wrap), P = Array.from({ length: 5 }, (_, i) => Array.from({ length: n + 1 }, (_, k) => { const u = (k / n) * 2 - 1, a = u * amax, v = i / 4, tip = Math.pow(Math.abs(u), 3) * 1.6; return B.p(-0.8 - Math.cos(a) * mix(5.8, 10.2, v ** 0.8), Math.sin(a) * mix(7.4, 13.4, v ** 0.8), 18.8 + v * (8.6 + tip)); })); sheet(r, P, LINING, CLOTH, (i, k) => [k * 1.6, i * 2.2], -1, 0.2); for (let k = 0; k < n; k++) r.cap(P[4][k], P[4][k + 1], 0.45, 0.45, M.trim); for (const k of [0, n]) for (let i = 0; i < 4; i++) r.cap(P[i][k], P[i + 1][k], 0.4, 0.4, M.trim);
  r.tag = 'застёжка'; const a = B.p(4.6, 7.0, 18.2), b = B.p(4.6, -7.0, 18.2); for (const c of [a, b]) { r.ell(new F3(c, B.f, B.s, B.u), [0.4, 0, 0], [0.9, 1.7, 1.7], M.gold); r.ell(new F3(c, B.f, B.s, B.u), [1.1, 0, 0], [0.6, 0.95, 0.95], MOONSTONE); } let q = a; for (let k = 1; k <= 12; k++) { const v = k / 12, p = add(mixV(a, b, v), B.v(4.6 * Math.sin(Math.PI * v), 0, -4.4 * Math.sin(Math.PI * v))); r.line(q, p, G.gold[k % 2 ? 4 : 2], 0, 0.8, 0.7); q = p; }
}

// ——— сборка ———
export const YAW = 1.02;
const PERIOD: Record<string, number> = { idle: 3, sleep: 3.5, 'idle-f2': 1.5 };
/** Дверь-карта: куда поставлена (вперёд по сцене и вглубь), высота. */
export const DOORWAY = { x: 30, y: -26, h: 80 };
/** Всё, что уже прошло сквозь карту-дверь, не видно: m, X, Y, Z — куда поставлена сцена фокуса в мире. */
export const gateOf = (m: number, X: number, Y: number, Z: number, wide = false) => { const N = new F3([X + DOORWAY.x * m, Y + DOORWAY.y * m, Z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]).turn(0.16), w = (DOORWAY.h * 0.34 + 0.8) * m; return (p: V3): boolean => { const d = sub(p, N.o); return dot(d, N.f) < 0.2 && (wide || Math.abs(dot(d, N.s)) < w); }; };
export interface Pose { r: Rig; still: Rig; j: J; form: number; flash: number; hidden: boolean; k: number; dx: number; dy: number; dz: number; clip: number | null; blob: number; gate: number }
const mixF = (a: F3, b: F3, k: number): F3 => { const f = norm(mixV(a.f, b.f, k)), u0 = mixV(a.u, b.u, k), s = norm(cross(u0, f)); return new F3(mixV(a.o, b.o, k), f, s, cross(f, s)); };
export function figure(sample: (a: string, t: number) => JointPose, anim: string, t: number, dry = false, thin = false): Pose {
  const A = sample(anim, t), get = (k: string) => A[k] ?? 0, C = clips[anim], D = C?.seconds ?? 2, period = C?.loop ? D : (PERIOD[anim] ?? 0), q = period ? (t * TAU) / period : 0, f = t * 24;
  const cyc = (n: number) => Math.max(1, Math.round(D * n)), osc = (n: number, p = 0) => Math.sin((TAU * cyc(n) * t) / D + p) - Math.sin(p), prev = (n: number) => { const x = t - n / 24; return sample(anim, period ? ((x % period) + period) % period : Math.max(0, x)); }, of = (p: JointPose, k: string) => p[k] ?? 0;
  const mk = () => { const x = new Rig(); x.dry = dry; x.thin = thin; return x; }, r = mk(), still = mk(), j: J = {}, F0 = F3.yaw(YAW + get('yaw')), form = get('form'); look(form); const caps: Cap[] = [];
  const L2 = prev(2), L3 = prev(3), L4 = prev(4), jl = (p: JointPose) => of(p, 'jump') - of(p, 'squat'), jump = get('jump'), tw = get('twist'), full = smooth(0.4, 0.95, Math.abs(tw)), F = F0.turn(tw * full); r.face = F.f; still.face = F0.f;
  const breath = period ? 0.45 * Math.sin(q) : 0, cross0 = get('crossLegs'), tuck = get('tuck'), hz = 30 + jump - get('squat') * (jump > 1 ? 0.5 : 1) + breath, B = F0.at(0, 0, hz).turn(tw).pitch(get('pitch')).roll(get('roll'));
  const place = dance(anim, f); if (get('gone') > 0.5) place.hidden = true; const aim = (k: string, rest: V3): V3 => { const g = goalAt(A, k, toLocal(F, rest)); return g ? F.p(...g) : rest; };
  const Hd = B.at(2.6, 0, 32.8).turn(get('gaze')).roll(get('tilt')).pitch(get('nod') - 0.02 - get('pitch') * 0.25), wrap = sat(get('capeWrap')), floor = get('sky') ? -400 : 0;
  if (!place.hidden) {
    const S = torso(r, B, j); void S;
    for (const s of [-1, 1]) { const n = s < 0 ? 'L' : 'R', stand = F.p(s * 2.6 - 0.6, s * (6.2 + tuck), jump * (1 - 0) + tuck * 16), lotus = B.p(9.5 + (s > 0 ? 2.2 : 0), -s * 4.2, -9.4 + (s > 0 ? 2.8 : 0)), foot = aim('foot' + n, mixV(stand, lotus, ease(cross0))); leg(r, B, get('aim_foot' + n) ? F.turn(get('aim_foot' + n)) : F, s, foot, sat(jump / 14) * 0.75 * (1 - cross0) + tuck * 0.4 + cross0 * 0.1, cross0, j, caps); }
    r.tag = 'шея'; hide(r, [{ c: B.p(0.8, 0, 19), s: B.s, f: B.f, w: 5.4, a: 4.8, b: 5.0 }, { c: B.p(1.2, 0, 22), s: B.s, f: B.f, w: 5.2, a: 4.6, b: 4.8 }, { c: Hd.p(-0.8, 0, -6.6), s: Hd.s, f: Hd.f, w: 5.8, a: 5.4, b: 5.4 }], { n: 18, m: 8, mat: (_t, a) => (Math.sin(a) > 0.35 ? M.cream : M.fur) });
    const gz = get('gaze'), nxt = sample(anim, period ? (t + 3 / 24) % period : Math.min(D, t + 3 / 24)), lookX = clamp((of(nxt, 'gaze') - gz) * 2.2 + (get('hatInHand') > 0.5 && f < 60 ? 0.45 : 0), -0.9, 0.9);
    head(r, Hd, j, { blink: get('blink'), lid: 0.16 + 0.1 * (1 - sat(form)) - 0.14 * sat(get('mouth')) - 0.1 * get('ear'), smile: Math.min(1, 0.45 + get('smile') * 0.6), mouth: get('mouth'), lookX, lookY: clamp(-get('nod') * 1.4 + (of(nxt, 'nod') - get('nod')) * -1, -0.8, 0.8), cheek: get('smile') * 0.6 + 0.3 * osc(0.33), wide: sat(get('ear') * 0.6 + get('mouth') * 0.6) }, j.watch);
    for (const s of [-1, 1]) { const E = s < 0 ? L3 : L2; ear(r, Hd, s, clamp(of(E, 'ear') + 0.4 * (of(E, 'nod') - get('nod')) + 0.04 * osc(0.66, s), -0.8, 0.7), s * 0.05 * osc(0.5, s) + 0.4 * (of(E, 'gaze') - gz), j); }
    tail(r, B, F.at(0, 0, jump + get('tailLift')), 0.16 * osc(0.33) + get('tailSway') + get('tailWag') * 0.35 * Math.sin(t * 13), get('tailUp') + form * 0.3, of(L4, 'tailSway') - get('tailSway') + 0.8 * (of(L4, 'twist') - tw), place.under + floor, j);
    // ——— цилиндр: на голове, над головой или в правой перчатке. Рука держит поля в одной и той же точке и с ней же переворачивает ———
    const lift = get('hatLift') + 0.7 * Math.max(0, jl(L2) - jl(A)) * (1 - get('hatInHand')), onHead = Hd.at(1.0, 0, 9.0 + lift + (lift > 3 ? 0.5 * osc(0.66) : 0)).pitch(-0.1 + get('hatTilt')).roll(0.09).turn(get('hatSpin'));
    const hk = sat(get('hatInHand')), turnK0 = ease(hk), holdA = 0.8 - 0.62 * (1 - turnK0), tip = 0.3 + get('hatTipToward'), gHat = goalAt(A, 'handR', [16, 6, 46]) ?? [16, 6, 46], turnK = ease(hk), pitch = turnK * (Math.PI + tip), c0 = F.p(Math.max(gHat[0], 13) + 1.5 + HAT.h * 0.6 * Math.sin(tip), Math.min(gHat[1], 6) - 3.5, gHat[2] + 1), pos = add(add(mixV(onHead.o, c0, turnK), F.v(9 * Math.sin(Math.PI * turnK), 0, 0), 1), [0, 0, 5 * Math.sin(Math.PI * turnK)]), held = new F3(pos, onHead.f, onHead.s, onHead.u), flat = mixF(held, new F3(pos, F.f, F.s, F.u), turnK).pitch(pitch), inHand = hk > 0.001, T = inHand ? flat : onHead;
    const showHat = get('hatOff') < 0.5, grabK = anim === 'trick' ? (f < 60 ? ease(prog(f, 4, 11)) : 1 - ease(prog(f, 161, 165))) : anim === 'happy' ? ease(prog(f, 10, 14)) * (1 - ease(prog(f, 20, 24))) : 0; if (showHat) hat(r, T); if (showHat) { j.hatTop = T.p(0, 0, HAT.h); j.hatOpening = T.p(0, 0, 0); j.hatUp = T.u; }
    // ——— руки ———
    const shun = [{ c: Hd.p(0, 0, 0.3), R: 10.4 }, { c: Hd.p(8.6, 0, -3.2), R: 4.6 }, { c: Hd.p(2, -6.5, -4), R: 5.5 }, { c: Hd.p(2, 6.5, -4), R: 5.5 }], outHead = (p: V3): V3 => { for (let i = 0; i < 3; i++) for (const [c, R] of [[Hd.at(0.6, 0, 0.3), [13.6, 15.2, 13]], [Hd.at(9.4, 0, -3.4), [8.4, 8.4, 7]]] as [F3, V3][]) { const d = sub(p, c.o), l: V3 = [dot(d, c.f), dot(d, c.s), dot(d, c.u)], k = Math.hypot(l[0] / R[0], l[1] / R[1], l[2] / R[2]); if (k < 1) p = add(p, d, 1 / Math.max(k, 0.2) - 1); } return p; };
    const wrapGoal = (s: number): V3 => B.p(9.5, s * 3.2, 15), restL = B.p(8.4, -13, 1.5), restR = B.p(7.4, 11.6, 3.4); let gL = outHead(aim('handL', restL)), gR = outHead(aim('handR', restR)); gL = mixV(gL, wrapGoal(-1), wrap); gR = mixV(gR, wrapGoal(1), wrap); const edge = brimAt(T, holdA, 0.97); if (grabK > 0) gR = mixV(gR, edge, grabK);
    // палочка: перчатка сжата на ней; в вертушке палочка бежит между пальцами, а кисть стоит
    const sp = get('shaftPitch'), whirl = sat(Math.abs(Math.sin(sp / 2)) * 1.6), ax = (p: number) => { const T = F.turn(get('shaftYaw')), r = 0.62 - get('shaftRoll'), c = Math.cos(p + 0.24), n = Math.sin(p + 0.24); return norm(T.v(n * Math.cos(r), -Math.sin(r), c * Math.cos(r))); }, wandOn = get('wandHidden') < 0.5; let dir = ax(sp), gd = ax(0); const gw = goalAt(A, 'wandTip'), ww = Math.min(1, get('goal.wandTip.weight')); if (gw && ww > 0) { dir = norm(mixV(dir, norm(sub(F.p(...gw), gL)), ww)); gd = dir; }
    const pinch = anim === 'fidget_b' ? smooth(8, 14, f) * (1 - smooth(34, 40, f)) : 0, fan = anim === 'trick_b' ? smooth(8, 12, f) * (1 - smooth(48, 54, f)) : 0;
    arm(r, B, -1, gL, j, wandOn ? 1 - 0.5 * whirl : 0.2 + 0.7 * get('fist') + (anim === 'trick_b' ? 0.45 * fan + 0.5 * smooth(52, 56, f) * (1 - smooth(58, 60, f)) : 0) + wrap * 0.6, wandOn ? { d: gd, k: 1 } : undefined, wandOn ? 0 : get('palmL'), shun, caps);
    arm(r, B, 1, gR, j, Math.max(0.9 * grabK, 0.18 + 0.6 * Math.max(pinch, fan) + wrap * 0.6, 0.9 * get('fist')), grabK > 0.02 ? { d: norm(T.v(Math.cos(holdA), -Math.sin(holdA), 0)), k: grabK, bend: 0.8 } : undefined, get('palmR'), shun, caps);
    if (wandOn) wand(r, j.handL, dir, F.f, Math.max(form, get('wandGlow')), t, j); else j.wandTip = j.handL;
    const wind = of(L4, 'cape') * 1.0 + 0.06 * osc(0.33) + form * 0.12, fall = sat((jl(L3) - jl(A)) * 0.25); cape(r, B, wind + 0.35 * fall + 0.25 * Math.min(1, Math.abs(of(L3, 'twist') - tw) * 2), 4 * fall + tuck * 4, F.v(-2 * form * (1 - wrap) + get('capeBack'), (0.7 * osc(0.33, 1) + 9 * clamp(of(L3, 'twist') - tw, -1, 1) * (1 - wrap)), 0), (TAU * cyc(0.33) * t) / D, wrap, floor + place.under, caps, j); collar(r, B, wrap);
    if (pinch > 0.02) { const c = held3(j, 'R'), a = Math.max(0, (f - 18) / 12); if (f >= 12 && f < 36) card(r, new F3(add(c.o, c.u, 5.2), F.f, F.s, F.u).turn(0.35 + clamp(a) * TAU).roll(0.12), 11, SUIT[2]); }
  }
  // ——— то, что живёт само: цилиндр на полу, голуби, платки, карты, дверь ———
  const home = F0.at(0, 0, 0); loose(still, j, anim, get('ring') || f, t, home, F, dry, A); j.body = B.p(0, 0, 8); j.head ??= Hd.o; j.chest ??= B.p(5, 0, 11); j.floor = [0, 0, 0]; for (const n of ['handL', 'handR', 'wandTip', 'hatTop', 'hatOpening', 'monocle', 'capeHem', 'footL', 'footR', 'tailTip']) j[n] ??= j.chest;
  return { r, still, j, form, flash: Math.min(1, get('flash')), hidden: place.hidden, k: place.k, dx: place.dx, dy: place.dy, dz: place.dz, clip: place.clip, gate: place.gate, blob: 1 - 0.6 * sat(jump / 30) };
}
/** Рамка вещи, зажатой в кулаке. */
const held3 = (j: J, n: 'L' | 'R'): F3 => { const u = norm(add(SZ, j['fwd' + n], 0.15)); return new F3(j['hand' + n], j['back' + n], j['side' + n], u); };

// ——— где он сам: прыжок сквозь дверь, выход из цилиндра ———
interface Place { gate: number; hidden: boolean; k: number; dx: number; dy: number; dz: number; clip: number | null; under: number }
const HK = 1.35, HTOP = HAT.h * HK;
function dance(anim: string, f: number): Place {
  const o: Place = { gate: 0, hidden: false, k: 1, dx: 0, dy: 0, dz: 0, clip: null, under: 0 };
  if (anim === 'trick_b') { const b = beats.trick_b, w = f < 107 ? prog(f, 87, 99) ** 1.25 : 1 - ease(prog(f, b.flipEnd - 1, 126)); o.dx = DOORWAY.x * ease(w / 0.42); if (f >= 88 && f < 124) o.gate = f < 119 ? 2 : 1; o.dy = -62 * w; o.k = 1 - 0.2 * w; o.hidden = f >= 99 && f < b.flipEnd; }
  const out = (a: number, b: number, c: number) => { if (f < a) { o.hidden = true; return; } const p = ease(prog(f, a, b)), l = prog(f, b, c); o.k = mix(0.4, 0.46, p) + 0.54 * ease(l * 1.5); o.dz = f < b ? mix(-34 * 0.4, 2, p) + HTOP * 0.55 : (HTOP * 0.55 + 2) * (1 - l) + 26 * 4 * l * (1 - l); if (f < b + 5) o.clip = HTOP + 0.3; if (f >= c) { o.k = 1; o.dz = 0; o.clip = null; } o.under = -o.dz / o.k; };
  if (anim === 'trick_b-f2') { if (f >= beats['trick_b-f2'].vanish) out(80, 92, 104); } if (anim === 'show') out(58, 64, 80); return o;
}
/** Свободный цилиндр: падает, стоит вверх дном, покачивается, взлетает на голову. */
function freeHat(anim: string, f: number, F: F3, head: V3): { T: F3; k: number } | null {
  const onFloor = (z = 0, tilt = 0, lean = 0): F3 => new F3([0, 0, HTOP + z], F.f, F.s, F.u).pitch(Math.PI + 0.02 + lean).roll(tilt), fly = (k: number): { T: F3; k: number } => { const e = ease(k), P = [[0, 0, HTOP], [-24, 20, 44], [-20, 16, 92], [2, 0, 104], head] as V3[], p = spline(P, e); return { T: new F3(p, F.f, F.s, F.u).pitch(Math.PI * (1 + ease(k * 1.1)) - 0.1 * k).turn(e * TAU), k: mix(HK, 1, e) }; };
  if (anim === 'show') { const b = beats.show; if (f < b.hatLand) { const k = f / b.hatLand; return { T: onFloor(96 * (1 - k * k), (1 - k) * 2.2, (1 - k) * 4.4), k: HK }; } if (f < b.stallStart) { const k = (f - b.hatLand) / (b.stallStart - b.hatLand); return { T: onFloor(Math.abs(Math.sin(k * Math.PI * 2)) * 7 * (1 - k), 0.12 * Math.sin(k * 9) * (1 - k)), k: HK }; } if (f < 72) { const sh = f >= 44 && f < 60 ? 0.07 * Math.sin(f * 2.4) * prog(f, 44, 56) : 0; return { T: onFloor(0, sh), k: HK }; } if (f < b.hatOn) return fly((f - 72) / (b.hatOn - 72)); }
  if (anim === 'trick_b-f2') { const b = beats['trick_b-f2']; if (f >= b.vanish && f < 98) { const drop = prog(f, b.vanish, b.vanish + 7), bn = prog(f, b.vanish + 7, b.vanish + 13), w = f >= b.wobble && f < 82 ? 0.14 * Math.sin((f - b.wobble) * 1.4) * (1 - prog(f, 76, 82)) : 0; return { T: onFloor(52 * (1 - drop * drop) + 4 * Math.sin(Math.PI * bn) * (bn < 1 ? 1 : 0), w, (1 - drop) * -2.6), k: mix(1, HK, drop) }; } if (f >= 98 && f < 110) return fly((f - 98) / 12); }
  return null;
}
function loose(r: Rig, j: J, anim: string, f: number, t: number, F: F3, Ft: F3, dry: boolean, A: JointPose): void {
  const flat = new F3([0, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]); void Ft; void dry;
  const h = freeHat(anim, f, F, F.p(3.6, 0, 73)); if (h) { hat(r, h.T, h.k, 'шляпа'); j.hatTop = h.T.p(0, 0, HAT.h * h.k); j.hatOpening = h.T.o; j.freeHat = h.T.o; }
  if (A.hatRun) runaway(r, j, F, A, t);
  if (anim === 'trick') { const b = beats.trick; if (f >= b.pullStart && f < b.burst) { const a = j.hatOpening, tip = j.wandTip, L = len(sub(tip, a)); silks(r, add(a, [0, 0, -3]), tip, clamp(L / 7.6, 1, 9), Math.min(9, L * 0.16) + Math.sin(f * 0.5), t, F.f); }
    const from = j.burstAt ?? j.handL, open = j.hatOpening; if (f >= b.burst && f < b.landHat + 1) for (let i = 0; i < 5; i++) { const at = (f: number): V3 => { const k = (f - b.burst) / (b.flyEnd - b.burst), a = -0.5 + i * (TAU / 5) + Math.min(1.08, k) * TAU * 1.15, L: V3 = [Math.cos(a) * (43 + i * 2.4), Math.sin(a) * (Math.sin(a) > 0 ? 24 : 168) + 4, 78 + Math.sin(a * 2 + i) * 6 + i * 2.6 - 4 * Math.min(1, k) + (Math.sin(a) < 0 ? -Math.sin(a) * 22 : 0)]; let p = f < b.burst + 7 ? mixV(F.p(7, -29, 99), L, ease((f - b.burst) / 7)) : L; if (f >= b.flyEnd) { const e = clamp((f - b.flyEnd - i * 0.5) / 6.5); p = add(mixV(L, open, ease(e)), [0, 0, 16 * Math.sin(Math.PI * e)]); } return p; }, p = at(f), d = norm(sub(at(f + 0.6), at(f - 0.6))), e = clamp((f - b.flyEnd - i * 0.5) / 6.5), k = Math.min(1, 0.35 + (f - b.burst) / 6) * (1 - 0.55 * e) * 1.05; if (e >= 1) continue; const s = norm(cross(SZ, d)), u = cross(d, s); dove(r, new F3(p, d, s, u).roll(0.25 * Math.sin(f * 0.3 + i)), k, f / 7 + i * 0.27); } void from;
    if (f >= b.popDove) { const a = f - b.popDove, p = add(j.hatTop, [a * 1.5, 2, 4 + a * 3.4]), d = norm([0.45, 0.35, 0.72]), s = norm(cross(SZ, d)); dove(r, new F3(p, d, s, cross(d, s)), 1.0, f / 6); } }
  if (anim === 'show') { const b = beats.show; if (f >= b.burst && f < b.burst + 34) for (let i = 0; i < 4; i++) { const k = (f - b.burst) / 34, x = [-1, 1, -0.45, 0.6][i], d = norm([x * 1.1, 0.35, 1 - 0.25 * Math.abs(x)] as V3), s = norm(cross(SZ, d)), p: V3 = [x * 96 * k, 6 + 14 * k, HTOP + 8 + 104 * k - 10 * Math.abs(x) * k]; dove(r, new F3(p, d, s, cross(d, s)), Math.min(1, 0.4 + k * 4), f / 6 + i * 0.3); } }
  if (anim === 'trick_b') cards(r, j, f, F, flat);
  if (anim === 'trick-f2' || anim === 'road-fly') { const b = beats['trick-f2']; if (f >= b.ringIn && f < b.deck + 2) { const c = j.chest; for (let i = 0; i < 12; i++) { const born = b.ringIn + i * 1.2; if (f < born) continue; const out = ease((f - born) / 9), bk = ease(prog(f, b.ringOut + i * 0.5, b.deck)), a = -(i / 12) * TAU + (f - b.ringIn) * 0.085 + (A.ringTurn ?? 0), R = 41 * out, q: V3 = [c[0] - F.f[0] * 5 + Math.cos(a) * R, c[1] - F.f[1] * 5 + Math.sin(a) * R * 0.92, c[2] - 3 + 3.2 * Math.sin(a * 2 + f * 0.05) + Math.cos(a) * 3], p = mixV(q, add(j.handR, [0, 0, 5]), bk), o = norm([Math.cos(a), Math.sin(a) * 1.05, 0.12]); card(r, new F3(p, o, norm(cross(SZ, o)), SZ).roll(0.16 * Math.sin(a + i)), 13.5, SUIT[i % 4]); } } if (anim === 'trick-f2' && f >= b.deck && f < 128) deck(r, j, 1 - prog(f, 124, 128)); }
}
/** Цилиндр удрал сам: скачет вверх дном, наружу торчат кончики ушей. */
function runaway(r: Rig, j: J, F: F3, A: JointPose, t: number): void {
  const sq = A.hatSquash ?? 0, T = new F3([0, 0, HTOP * (1 - 0.18 * sq)], F.f, F.s, F.u).pitch(Math.PI + (A.hatLean ?? 0)).roll(A.hatRoll ?? 0); hat(r, T, HK, 'шляпа'); j.hatTop = T.p(0, 0, HAT.h * HK); j.hatOpening = T.o; j.freeHat = T.o;
  const up = mul(T.u, -1), k = A.earsUp ?? 0; if (k > 0.02) for (const s of [-1, 1]) { r.tag = 'шерсть'; const a = add(add(T.o, T.s, s * 4.4), up, -3), tip = add(add(a, up, 12 * k), T.s, s * (2.4 + 1.2 * Math.sin(t * 11 + s))); r.cap(a, tip, 3.4, 0.7, M.fur); r.cap(add(a, T.f, -1.5), add(tip, T.f, -0.6), 2.1, 0.5, M.inner); }
}
/** Дверь-карта на досках: h — высота, m — что на ней. Для второй двери, у дальнего занавеса. */
export function portal(r: Rig, h: number, turn: number, cat: boolean): void { card(r, new F3([DOORWAY.x, DOORWAY.y, h / 2 + 0.6], [0, 1, 0], [-1, 0, 0], [0, 0, 1]).turn(0.16 + turn), h, h < 16 ? SUIT[2] : cat ? CAT : DOOR, undefined, 0.2 + 0.7 * h / DOORWAY.h); }
/** Карта в полёте, k — кувырок. */
export function flyCard(r: Rig, p: V3, k: number, size: number): void { card(r, new F3(p, [0, 1, 0], [-1, 0, 0], [0, 0, 1]).turn(k * TAU * 3).pitch(k * TAU * 2), size, SUIT[2]); }
const deck = (r: Rig, j: J, k: number): void => { if (k <= 0) return; for (let i = 0; i < 4; i++) { const c = held3(j, 'R'); card(r, new F3(add(add(c.o, c.u, 4.4), [0.35 * i, 0.5 * i, 0.15 * i]), [0.35, 0.9, 0.2], [-0.93, 0.36, 0], SZ).roll(0.05 * i), 11 * k, SUIT[2]); } };
function cards(r: Rig, j: J, f: number, F: F3, V: F3): void {
  const b = beats.trick_b, L = j.handR, R = j.handL, to = norm([0.28, 0.95, 0.12]), base = new F3(L, to, norm(cross(SZ, to)), SZ);
  // веер: карты зажаты в кулаке нижним краем, раскрываются из одной точки
  if (f >= b.fanStart && f < b.springStart + 15) { const k = ease(prog(f, b.fanStart, b.fanEnd)), left = 7 - Math.floor(prog(f, b.springStart, b.springStart + 15) * 7); for (let i = 0; i < left; i++) { const a = (i - 3) * 0.27 * k - 0.1, C = new F3(add(L, F.f, 0.6), base.f, base.s, base.u).roll(a); card(r, C.at(-i * 0.16, 0, 7.4), 15.5, SUIT[i % 2 ? 1 : 0]); } }
  // пружина: поток карт перелетает из перчатки в перчатку
  if (f >= b.springStart && f < b.springEnd + 6) for (let i = 0; i < 18; i++) { const k = prog(f - b.springStart - i * 1.0, 0, 9); if (k <= 0 || k >= 1) continue; const p = add(mixV(add(L, SZ, 7), add(R, SZ, 4), k), [2 * Math.sin(Math.PI * k), 12 * Math.sin(Math.PI * k), -3 * Math.sin(Math.PI * k)]); card(r, new F3(p, to, base.s, SZ).roll(-0.5 + k * 0.9 + 0.2 * Math.sin(i * 2)).turn(0.55 * Math.sin(k * 6 + i)), 11, SUIT[i % 4]); }
  if (f >= b.springEnd - 6 && f < b.throwUp) card(r, new F3(add(R, SZ, 4.6), to, base.s, SZ).roll(-0.1), 11, SUIT[2]);
  // одна карта летит, втыкается в доски и вырастает в дверь
  const D: V3 = [DOORWAY.x, DOORWAY.y, 0], N = V.turn(0.16); if (f < b.throwUp || f >= b.caught) return;
  let h = 11, C: F3, m = DOOR, th = 0;
  if (f < b.cardLand) { const k = (f - b.throwUp) / (b.cardLand - b.throwUp), a = F.p(12, -14, 74), p = add(mixV(a, add(D, SZ, 5.5), k), SZ, 26 * Math.sin(Math.PI * k)); C = new F3(p, N.f, N.s, N.u).turn(k * TAU * 2).pitch(k * TAU); m = SUIT[2]; }
  else if (f < b.cardBack) { const g = prog(f, b.cardLand, b.growEnd), e = g >= 1 ? 1 : ease(g) * (1 + 0.1 * Math.sin(Math.PI * g)); h = mix(11, DOORWAY.h, e); th = 0.2 + 0.7 * e; const spin = f >= b.flipStart && f < b.flipEnd ? ease((f - b.flipStart) / (b.flipEnd - b.flipStart)) * TAU : 0, push = 0.09 * Math.exp(-Math.max(0, f - 96) / 4) * (f >= 96 ? Math.sin((f - 96) * 1.3) : 0); C = new F3(add(D, SZ, h / 2 + 0.6), N.f, N.s, N.u).turn(spin).pitch(push); if (g < 1 && g < 0.2) m = SUIT[2]; else if (f >= 99 && f < 113) m = CAT; }
  else { const k = ease((f - b.cardBack) / (b.caught - b.cardBack)); h = mix(DOORWAY.h, 11, Math.min(1, k * 1.5)); C = new F3(add(mixV(add(D, SZ, DOORWAY.h / 2), add(L, SZ, 4.5), k), [0, 10, 14], Math.sin(Math.PI * k)), N.f, N.s, N.u).turn(k * TAU); m = k > 0.4 ? SUIT[2] : DOOR; }
  card(r, C, h, m, undefined, th); j.door = [D[0], D[1], h / 2]; j.doorAt = D; void V;
}
void STAR; void hex; void star; void SX; void ({} as RGB);
