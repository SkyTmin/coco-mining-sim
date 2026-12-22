// Раскат: поджарый двуногий громовой зверь. Кристальные рога, грива из живой тучи, жилы-молнии, медные наручи, кольцо боевых барабанов за спиной.
import { add, at, basis, clamp, cone, cross, dir, dot, ell, hex, hyp, joint, len, mix, mixV, norm, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { COP, FIRE, h2, TAU, VEIN } from './world';

const R = (...h: string[]): Ramp => h.map(hex);
export const FUR = R('#10144e', '#202c8c', '#3c54d0', '#83a2ff'), FUR2 = R('#0a0c36', '#161d64', '#2839a0', '#4f6ce6'), SIL = R('#6a6cae', '#b4b8e4', '#eef0ff', '#ffffff');
const STO = R('#150a2e', '#2e1658', '#54289a', '#a05ef0'), STO2 = R('#0c0620', '#1e0e40', '#3a1a70', '#6a38b8'), SSIL = R('#7a5ab0', '#c8a4e8', '#fff0f8', '#ffffff');
const CLD = R('#2b1c50', '#5b3f86', '#a272b4', '#f4bfc4'), CLD2 = R('#1c1030', '#3a2258', '#6a4488', '#c08ad0');
const CRY = R('#128a9c', '#3cd4d0', '#aefcf0', '#ffffff'), CRY2 = R('#d8641c', '#ffb02c', '#ffee9a', '#ffffff');
export const LAC = R('#4e0a1c', '#a4142a', '#ee3a34', '#ff8a64', '#ffe0c0'), GD = R('#6e3210', '#c07820', '#ffc040', '#fff2a8', '#ffffff'), HIDE = R('#8a6a5a', '#d8b890', '#fff0cc', '#ffffff'), BRZ = [...COP, hex('#fff2c8')] as Ramp;
const CLAW = R('#3a3450', '#8a86a0', '#dcdce8', '#ffffff'), NOSE = R('#04060e', '#0c1024', '#1e2648', '#4a5a90'), GUM = R('#4a0a28', '#8a1a3a', '#d84a5a', '#ff9a90'), TOOTH = R('#a89ab0', '#ece4e8', '#ffffff', '#ffffff');
export const INK: RGB = hex('#05061a'), INKC: RGB = hex('#0d1024');
const W0 = hex('#ffffff'), EYEC: RGB[] = ['#d86a08', '#ffb81c', '#fff07a'].map(hex);

export interface Pose {
  o: V3; yaw: number; pi: number; ro: number; bend: number; lean: number; tw: number; hy: number; hp: number; hr: number; hz: number;
  feet: [V3, V3]; heel: [number, number]; toe: [number, number]; lidL: number; lidR: number; gx: number; gy: number; brow: number; jaw: number; snarl: number; ear: number;
  hands: [V3, V3]; hd: [V3, V3]; palm: [V3 | null, V3 | null]; curl: [number, number]; elb: [V3, V3] | null; tail: V3[]; ch: number; f2: number; T: number; fluff: number; cross?: number; breath: number; white: number; mane: number;
}
export interface Bones { hip: M3; chest: M3; head: M3; cc: V3; hc: V3; nk: V3; sh: [V3, V3]; hs: [V3, V3] }
export const ARM = 21.5;
export function bones(p: Pose): Bones {
  const hip = basis(p.yaw, p.pi, p.ro), chest = basis(p.tw, p.bend, p.lean, hip), cc = at(at(p.o, hip, [0, 0, 9]), chest, [1, 0, 19]), nk = at(cc, chest, [3, 0, 14]);
  const head = basis(p.hy, p.hp, p.hr, chest), hc = at(nk, head, [8, 0, 13 + p.hz]);
  return { hip, chest, head, cc, hc, nk, sh: [1, -1].map((s) => at(cc, chest, [-1, s * 20, 6.5])) as [V3, V3], hs: [1, -1].map((s) => at(p.o, hip, [0, s * 8.6, -2])) as [V3, V3] };
}
/** Жила-молния по длине члена: front — куда смотрит лицевая сторона. */
function vein(a: V3, b: V3, front: V3, c: RGB[], ch: number, sd: number, amp = 0.5, k0 = 0.12, k1 = 0.9): Dec {
  const d = sub(b, a), n = norm(d), f = norm(add(front, n, -dot(front, n))), s = cross(n, f), L2 = dot(d, d), Z = [0.1, -0.75, 0.55, -0.35, 0.9, -0.15, 0.4], w = 0.13 + ch * 0.1;
  return (_q, _n, p) => { const v = sub(p, a), k = dot(v, d) / L2; if (k < k0 || k > k1) return null; const an = Math.atan2(dot(v, s), dot(v, f)), t = ((k - k0) / (k1 - k0)) * 4.99, i = Math.floor(t), z = mix(Z[(i + sd) % 7], Z[(i + 1 + sd) % 7], t - i) * amp, e = Math.abs(an - z); if (e < w) return c[ch > 0.75 ? 3 : 2]; if (e < w * 2.1) return c[ch > 0.4 ? 1 : 0]; const br = Math.abs(an - z - (t - i) * 0.9); return i % 2 === 1 && t - i < 0.7 && br < w * 0.7 ? c[1] : null; };
}
/** Гранёный кристалл от a к b. */
export function gem(a: V3, b: V3, ra: number, rb: number, mat: Ramp, tw = 0.3, hot = 0): Prim {
  const d = sub(b, a), L = len(d), u = norm(d), f0: V3 = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f = norm(add(f0, u, -dot(f0, u))), s = cross(u, f), m: M3 = { f: norm(add([f[0] * Math.cos(tw), f[1] * Math.cos(tw), f[2] * Math.cos(tw)], s, Math.sin(tw))), s: [0, 0, 0], u }; m.s = cross(u, m.f);
  return shape(mixV(a, b, 0.5), m, L / 2 + ra, (x, y, z) => { const k = clamp(z / L + 0.5), r = mix(ra, rb, k), ax = Math.abs(x), h = Math.max(ax, ax * 0.5 + Math.abs(y) * 0.866); return Math.max(h - r, Math.abs(z) - L / 2 - r * 0.6) * 0.8; }, mat, (q, n) => { const g = dot(n, m.f), k = q[2] / L + 0.5; if (Math.abs(q[1]) < 0.5 && g > 0.4 && k < 0.95) return mat[3]; return hot > 0.6 && k > 0.55 ? mat[3] : null; });
}
export const HR: V3 = [15.5, 16, 14.5];
function face(p: Pose, vc: RGB[], sil: Ramp): Dec {
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2], l = hyp(x, y, z) || 1, a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1)), aa = Math.abs(a), sg = a > 0 ? 1 : -1; if (x < -0.1) return null;
    const lid = sg > 0 ? p.lidL : p.lidR, u = (aa - 0.6) / 0.35, sl = 0.12 + p.brow * 0.1, v = (e - 0.13 - u * sl) / 0.3;
    if (Math.abs(u) < 1.5 && Math.abs(v) < 1.7) {
      const w = 1 - Math.abs(u) ** 1.7, top = w > 0 ? 0.92 * w ** 0.55 : -1, bot = w > 0 ? -0.8 * w ** 0.9 : 1, cut = Math.min(top, mix(1, -0.9, clamp(lid)) + u * 0.18);
      if (w > 0 && v < cut && v > bot && lid < 0.9) { if (p.f2 > 0.5) return v > cut - 0.3 ? FIRE[2] : W0; const iu = u * sg - p.gx * 0.36 + (p.cross ?? 0) * 0.5 * sg, iv = v - p.gy * 0.3; if (hyp(iu / 0.2, iv / 0.74) < 1) return INK; if (hyp(iu + 0.24, iv - 0.3) < 0.17) return W0; return v > cut - 0.34 ? EYEC[0] : iv < -0.1 ? EYEC[2] : EYEC[1]; }
      if (w > 0 && v <= bot + 0.1 && v > bot - 0.36) return INK; if (w > -0.1 && v >= Math.min(cut, 1) && v < cut + 0.42 && w > 0) return INK; if (u > 0.85 && u < 1.5 && Math.abs(v - 0.1 - (u - 0.85) * 0.5) < 0.26) return INK; if (u < -0.8 && u > -1.35 && Math.abs(v + 0.3 + (u + 0.8) * 0.8) < 0.26) return INK;
    }
    // молния под глазом
    const t = (0.02 - e) / 0.62; if (t > 0 && t < 1 && aa > 0.5) { const zz = [0.72, 0.98, 0.82, 1.14][Math.min(3, Math.floor(t * 4))], z2 = [0.98, 0.82, 1.14, 1.0][Math.min(3, Math.floor(t * 4))], c = mix(zz, z2, (t * 4) % 1), d = Math.abs(aa - c); if (d < 0.075) return vc[p.ch > 0.6 ? 3 : 2]; if (d < 0.15) return vc[0]; }
    if (e < -0.06 - aa * 0.16 || (aa < 0.2 - Math.max(0, e) * 0.16 && e < 0.85)) return sil; if (e > 0.36 && Math.abs(aa - 0.42 - (e - 0.36) * 0.2) < 0.07) return vc[p.ch > 0.6 ? 2 : 1]; return null;
  };
}
export const pole = (b: Bones, i: number): V3 => add(add([0, 0, -0.35], b.chest.s, i ? -1 : 1), b.chest.f, -0.55);
/** Лапа: ладонь, три когтистых пальца и большой. */
export function paw(h: V3, d: V3, i: number, curl: number, to: V3 | null, F: Ramp, S: Ramp, hot: number, g: string, vc: RGB[]): Prim[] {
  const out: Prim[] = [], t0 = to ?? [0, 1, 0.2], n = norm(add(t0, d, -dot(t0, d))), s = cross(n, d), m: M3 = { f: d, s, u: n }, sd = i ? -1 : 1, c = clamp(curl), CL: Ramp = hot > 0.5 ? [vc[1], vc[2], vc[3], vc[3]] : CLAW; const cl = (a: V3, b: V3, r: number) => out.push({ ...cone(a, b, r, 0.3, CL), flat: hot > 0.5, g });
  out.push(ell(h, m, [6.4, 6.2, 4.4], F, 1.5, (q) => (q[2] > 1.4 && c < 0.5 ? S : null)));
  for (const k of [-1, 0, 1]) { const l = k ? 0.9 : 1.05, a = at(h, m, [4, k * 4, 0.4]), kn = at(h, m, [4 + 6 * l * (1 - c * 0.35), k * (4.8 + (1 - c) * 2.4), 0.6 - c * -1.4]), e = at(h, m, [mix(13.5 * l, 5.4, c), k * (4.9 + (1 - c) * 4), mix(2, 7.8, c)]); { const FF: Ramp = k ? F : [F[0], F[1], F[1], F[2]]; out.push(cone(a, kn, 3.2, 3, FF, 0.4), cone(kn, e, 3, 2.5, FF, 0.6)); } const f = norm(sub(e, kn)); cl(add(e, f, 0.5), add(add(e, f, 7), n, mix(1.6, -0.5, c)), 1.9); }
  const ta = at(h, m, [-0.5, sd * 4.6, 1.2]), tb = at(h, m, [mix(4, 4.6, c), sd * mix(9.6, 4.4, c), mix(3, 7, c)]); out.push(cone(ta, tb, 2.9, 2.4, F, 1)); { const f = norm(sub(tb, ta)); cl(tb, add(tb, f, 6), 1.8); }
  return out.map((q) => ({ ...q, g }));
}
/** Боевой барабан: c — середина, d — куда смотрит кожа, hit — удар 0…1, hot — пылает. */
export function drum(c: V3, d: V3, r: number, hit: number, hot: number, g: string, roll = 0): Prim[] {
  const f = norm(d), m0: V3 = Math.abs(f[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], u0 = norm(add(m0, f, -dot(m0, f))), s0 = cross(u0, f), u = norm(add([u0[0] * Math.cos(roll), u0[1] * Math.cos(roll), u0[2] * Math.cos(roll)], s0, Math.sin(roll))), m: M3 = { f, s: cross(u, f), u }, L = r * 0.82;
  return [{ ...shape(c, m, r * 1.45, (x, y, z) => { const q = hyp(y, z), b = r * (1 + 0.16 * (1 - (x / L) ** 2)); return Math.max(q - b, Math.abs(x) - L) * 0.85; }, LAC, (q, n) => {
    const e = hyp(q[1], q[2]); if (dot(n, f) > 0.6) { if (e > r * 0.86) return GD; const X = -q[1] / r, Z = q[2] / r, bolt = Math.abs(Z) < 0.66 && (Z > 0.1 ? Math.abs(X - 0.02 - (Z - 0.1) * 0.62) < 0.15 - (Z - 0.1) * 0.05 : Z < -0.1 ? Math.abs(X + 0.02 - (Z + 0.1) * 0.62) < 0.15 + (Z + 0.1) * 0.2 : Math.abs(X) < 0.32); if (hot > 0.5) return bolt ? W0 : e > r * 0.6 ? FIRE[1] : FIRE[2]; if (hit > 0.4) return bolt ? VEIN[1] : W0; return bolt ? LAC : e > r * 0.72 ? [HIDE[0], HIDE[1], HIDE[1], HIDE[2]] : HIDE; }
    if (Math.abs(q[0]) > L * 0.72) return GD; const an = Math.atan2(q[2], q[1]); if (Math.abs(q[0]) > L * 0.42 && Math.abs(((an / TAU + 1) * 12) % 1 - 0.5) < 0.22) return GD; return null; }), g }];
}
export function heroPrims(p: Pose, b = bones(p)): { body: Prim[]; mane: Prim[]; horns: Prim[] } {
  const out: Prim[] = [], { hip, chest, head, cc, hc, nk } = b, s2 = p.f2 > 0.5, F = s2 ? STO : FUR, F2 = s2 ? STO2 : FUR2, S = s2 ? SSIL : SIL, V = s2 ? FIRE : VEIN, ch = p.ch, br = p.breath; let n0 = 0; const tag = (g: string) => { while (n0 < out.length) out[n0++].g ??= g; };
  // торс: широкая грудь клином в узкую талию
  const fur = (z0: number): Dec => (q) => { if (q[0] < 1) return Math.sin(q[2] * 0.9 + Math.sin(q[1] * 1.4) * 1.2) > 0.72 ? F2 : null; const y = Math.abs(q[1]), z = q[2] - z0; if (y < 0.5 && z < -3) return S[0]; const w = 9 + z * 0.55 + Math.abs(((q[2] * 0.5 + 40) % 2) - 1) * 2.2; return y < w ? S : null; };
  out.push(ell(at(cc, chest, [0.5, 0, 1]), chest, [12.4 + br * 0.7, 18.4 + br * 0.5, 14], F, 0, fur(-6)));
  for (const s of [1, -1]) out.push(ell(at(cc, chest, [7.4, s * 7, 2.4]), basis(s * 0.4, 0.1, 0, chest), [6.2 + br * 0.6, 8, 7], S, 2.5));
  out.push(cone(at(cc, chest, [1, 0, -8]), at(p.o, hip, [1, 0, 4]), 10.4, 8.6, F, 4, (_q, n, w) => { const v = sub(w, cc), y = Math.abs(dot(v, chest.s)), z = dot(v, chest.u); if (dot(n, chest.f) < 0.3 || y > 6.6) return null; if (y > 6.2 - Math.abs(((z + 60) % 5) - 2.5) * 0.7) return null; if (Math.abs(((z + 60 + y * 0.45) % 6.2) - 3.1) < 0.42 && y > 1 && y < 4.4) return S[0]; return S; }));
  out.push(ell(at(p.o, hip, [0, 0, 0]), hip, [9.6, 12, 8.6], F, 3)); tag('тело');
  // знак грома на груди
  { const k = at(cc, chest, [16.6 + br * 0.6, 0, 0.5]); out.push({ ...shape(k, chest, 6, (x, y, z) => Math.max(Math.abs(x) - 1.7, Math.abs(y) + Math.abs(z) * 0.9 - 4.6) * 0.7, GD, (q) => (Math.abs(q[1]) + Math.abs(q[2]) * 0.9 < 2.9 ? (Math.abs(q[1] + (q[2] > 0 ? -0.6 : 0.6)) < 0.9 ? V[3] : V[1]) : null)), g: 'знак' }); n0 = out.length; for (const s of [1, -1]) out.push({ ...cone(k, at(nk, chest, [3, s * 11, -1]), 1, 1, GD), g: 'знак' }); n0 = out.length; }
  out.push(cone(at(cc, chest, [0, 0, 9]), at(nk, head, [4, 0, 7]), 10, 8.4, F, 4, (_q, n) => (dot(n, chest.f) > 0.45 ? S : null))); { for (const [y, z, l] of [[0, 6, 13], [6, 8, 12], [-6, 8, 12], [11, 11, 10], [-11, 11, 10]] as const) out.push(cone(at(cc, chest, [9 - Math.abs(y) * 0.3, y, z + 5]), at(cc, chest, [15 - Math.abs(y) * 0.5, y * 1.35, z + 5 - l]), 5, 0.4, S, 2)); } tag('шея');
  // ноги пальцеходящие
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, h = b.hs[i], f = p.feet[i], ft = basis(Math.PI / 2 + p.toe[i]), he = p.heel[i], an = at(f, ft, [-9 + he * 3, 0, 15 + he * 7]), kn = joint(h, an, 21, 19.5, add(add([0, 0, 0.1], hip.f, 1), hip.s, s * 0.62));
    const fr = add(hip.f, hip.s, s * 0.7);
    out.push(cone(h, kn, 10.4, 7.2, F, 4, vein(h, kn, fr, V, ch, i * 3, 0.5, 0.2, 0.95)), ell(mixV(h, kn, 0.4), hip, [8.6, 9.8, 10.6], F, 3, (q) => { const y = q[1] * s; return y > 3.5 && Math.abs(((q[2] + y * 0.7 + 40) % 7) - 3.5) < 0.9 - (y < 5 ? 0.5 : 0) ? F2 : null; }), ell(at(kn, hip, [2, 0, 0]), hip, [5.6, 5.8, 6], F2, 1.5));
    out.push(cone(kn, an, 6.4, 4.3, F, 2, vein(kn, an, fr, V, ch, 2 + i, 0.6)), cone(an, at(f, ft, [2, 0, 4.4]), 4.2, 4.9, F, 2, (_q, _n, w) => (w[2] - f[2] < 7 ? S : null)));
    for (const y of [-5, 0, 5]) { const a = at(f, ft, [3, y * 0.8, 4.2]), e = at(f, ft, [9.6 - Math.abs(y) * 0.3, y * 1.25, 3]); out.push(cone(a, e, 3.7, 3.2, S, 1.2)); out.push({ ...cone(at(f, ft, [11.5 - Math.abs(y) * 0.3, y * 1.3, 3.4]), at(f, ft, [16.6 - Math.abs(y) * 0.36, y * 1.42, 0.5]), 1.8, 0.4, CLAW), g: 'коготьН' + (i ? 'П' : 'Л') }); }
    out.push({ ...cone(at(an, ft, [-3, 0, 1]), at(an, ft, [-8, 0, 3.6]), 2.2, 0.4, CLAW) }); tag('нога' + (i ? 'П' : 'Л'));
    // медный понож
    for (const [k, r] of [[0.34, 6.9], [0.46, 6.7]] as const) out.push({ ...cone(mixV(kn, an, k), mixV(kn, an, k + 0.1), r, r - 0.3, BRZ), g: 'нога' + (i ? 'П' : 'Л') }); n0 = out.length;
  }
  // руки
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, sh = b.sh[i], hd = p.hd[i], wr = add(p.hands[i], hd, -5.5), el = p.elb ? p.elb[i] : joint(sh, wr, ARM, ARM, pole(b, i)), N = i ? 'П' : 'Л', fr: V3 = [s * -0.35, 1, 0.15];
    out.push(ell(at(sh, chest, [0, s * 1.6, 1]), basis(0, 0, s * -0.5, chest), [8.4, 8.8, 9.6], F, 3, (q) => (Math.abs(q[1] * s - 2 - Math.abs(((q[2] + 20) % 6) - 3) * 0.7) < 0.7 && q[0] > 0 ? V[ch > 0.6 ? 3 : 2] : null)), cone(sh, el, 7, 5.6, F, 3), ell(mixV(sh, el, 0.52), basis(0, 0, 0, chest), [6.8, 6.8, 7.8], F, 3)); tag('плечо' + N);
    out.push(cone(el, mixV(el, wr, 0.4), 6, 7.2, F, 2, vein(el, wr, fr, V, ch, 4 - i, 0.7, 0, 0.5)), cone(mixV(el, wr, 0.4), wr, 7.2, 5, F, 2)); out.push(cone(add(el, norm(sub(el, wr)), 1), add(el, add(norm(sub(el, wr)), [0, 0, 0.3]), 7), 3, 0.4, F2, 1));
    // наруч: медь, грани, руна
    const A = mixV(el, wr, 0.42), B = mixV(el, wr, 0.92), d = sub(B, A), n = norm(d), ff = norm(add(fr, n, -dot(fr, n))), ss = cross(n, ff), L2 = dot(d, d); out.push(cone(A, B, 8.1, 6.6, BRZ, 0, (_q, _n, w) => { const v = sub(w, A), k = dot(v, d) / L2, a = Math.atan2(dot(v, ss), dot(v, ff)); if (k < 0.1 || k > 0.92) return GD; if (Math.abs(k - 0.17) < 0.03 || Math.abs(k - 0.85) < 0.03) return BRZ[0]; const z = Math.abs(k - 0.51) < 0.1 ? Math.abs(a) < 0.42 : Math.abs(a - (k < 0.5 ? 0.3 - (k - 0.2) * 1.2 : -0.3 - (k - 0.8) * 1.2)) < 0.15; if (z && k > 0.22 && k < 0.8) return V[ch > 0.35 ? 3 : 1]; return Math.abs(((a / TAU + 1) * 9) % 1 - 0.5) < 0.06 ? BRZ[0] : null; })); tag('рука' + N);
    out.push(...paw(p.hands[i], hd, i, p.curl[i], p.palm[i], F, S, ch > 0.55 ? 1 : 0, 'лапа' + N, V)); n0 = out.length;
  }
  // голова: череп, надбровья, морда клином, челюсть с клыками
  out.push(ell(hc, head, HR, F, 0, face(p, V, S)));
  for (const s of [1, -1]) {
    out.push(cone(at(hc, head, [14.6, s * 3.4, 6 - p.brow * 1.6]), at(hc, head, [10.4, s * 11.6, 9.4 + p.brow]), 2.7, 1.5, F2, 2.2)); out.push(ell(at(hc, head, [7, s * 9.6, -8.4]), basis(s * 0.5, 0, 0, head), [6, 4.6, 4.8], S, 2.5));
    for (const [q, l, w, m] of [[2, 9, 3.2, F], [-3.4, 11, 3.4, F2], [-8.6, 9, 3.2, S], [-12, 5, 2.6, S]] as [number, number, number, Ramp][]) out.push(cone(at(hc, head, [0, s * 12, q]), at(hc, head, [-5, s * (14 + l), q - 5]), w, 0.3, m, 0.8));
  }
  const jw = clamp(p.jaw), sn = p.snarl; out.push(cone(at(hc, head, [10, 0, -4.6]), at(hc, head, [22, 0, -6.4 + sn * 0.6]), 6.6, 4, S, 3, (_q, n, w) => { const v = sub(w, hc), z = dot(v, head.u), y = Math.abs(dot(v, head.s)), x = dot(v, head.f); if (z < -9.6 + sn && jw > 0.12) return GUM; if (sn > 0.25 && y > 2 && x > 14 && Math.abs(((x + z * 0.5) % 2.8) - 1.4) < 0.34 && z > -6) return S[0]; if (dot(n, head.f) > 0.5 && y < 0.5 && z < -7) return NOSE[1]; return dot(n, head.u) > 0.75 && y < 2 && x < 17 ? F : null; }));
  out.push(ell(at(hc, head, [24.6, 0, -4 + sn * 0.8]), head, [2.7, 3.8, 2.5], NOSE, 0.6)); tag('голова');
  const jm = basis(0, -jw * 0.75 - 0.06, 0, head), jo = at(hc, head, [6, 0, -9]); out.push({ ...cone(at(jo, jm, [2, 0, -1.6]), at(jo, jm, [14, 0, -1.9]), 5.4, 3.2, S, 0, (_q, n) => (dot(n, jm.u) > 0.45 ? GUM : null)), g: 'челюсть' }); for (const y of [-1.6, 1.6]) out.push({ ...cone(at(jo, jm, [11, y, -3]), at(jo, jm, [11.4, y * 1.4, -9]), 2.4, 0.3, S, 0.8), g: 'челюсть' });
  if (jw > 0.12) { out.push({ ...ell(at(jo, jm, [10, 0, 1.2]), jm, [5, 2.6, 1.3], [GUM[1], GUM[2], GUM[3], GUM[3]]), g: 'челюсть' }); out.push({ ...ell(at(hc, head, [10, 0, -10]), head, [6, 5.4, 3], NOSE), g: 'челюсть' }); }
  for (const s of [1, -1]) { out.push({ ...cone(at(hc, head, [19.4, s * 3.4, -9]), at(hc, head, [20, s * 3.9, -14.2 - sn * 1.2]), 1.35, 0.25, TOOTH), g: 'челюсть' }); if (jw > 0.12 || sn > 0.4) for (const x of [16, 13.4]) out.push({ ...cone(at(hc, head, [x, s * 4.8, -9.4]), at(hc, head, [x, s * 5, -12]), 1.1, 0.2, TOOTH), g: 'челюсть' }); if (jw > 0.12) out.push({ ...cone(at(jo, jm, [13, s * 2.7, 0.4]), at(jo, jm, [13.4, s * 2.9, 4.6]), 1.1, 0.2, TOOTH), g: 'челюсть' }); }
  n0 = out.length;
  // уши назад и в стороны, по два золотых кольца
  for (const s of [1, -1]) { const a = at(hc, head, [-3, s * 12, 7]), e = basis(0, 0, s * -(1.02 + p.ear), head), m = basis(s * 0.5, -0.1, 0, e), g = 'ухо' + (s > 0 ? 'Л' : 'П'); out.push({ ...shape(a, m, 23, (x, y, z) => { const k = clamp(z / 22), w = 4.9 * Math.sin(Math.min(1, k * 1.5 + 0.35) * 1.57) * (1 - k ** 3) + 0.3; return Math.max(Math.abs(y) - w, Math.abs(x + y * y * 0.08) - 1.8 * (1 - k * 0.5), -z - 3, z - 22) * 0.6; }, F, (q, n) => (dot(n, m.f) > 0.3 && Math.abs(q[1]) < 3 * (1 - q[2] / 24) ? (Math.abs(q[1]) < 0.7 ? S[1] : [V[0], S[0], S[1], S[2]]) : null)), g }); for (const z of [7, 11]) out.push({ ...ell(at(a, m, [0.6, s * 4.6, z]), m, [1.8, 1.5, 1.5], GD), g }); } n0 = out.length;
  // хвост с жилой
  for (let i = 0; i + 1 < p.tail.length; i++) { const k = i / (p.tail.length - 1); out.push(cone(p.tail[i], p.tail[i + 1], mix(6.4, 2.9, k), mix(6.4, 2.9, k + 0.08), F, 1.4, i % 3 === 1 ? vein(p.tail[i], p.tail[i + 1], [0, 1, 0.3], V, ch, i, 0.6, 0, 1) : i % 3 === 2 ? (_q, _n, w) => (dot(sub(w, p.tail[i]), [0, 1, 0.3]) > 3.4 ? F2 : null) : undefined)); } tag('хвост');
  // рога
  const horns: Prim[] = [], C = s2 ? CRY2 : CRY, hot = ch; for (const s of [1, -1]) { const P = (x: number, y: number, z: number): V3 => at(hc, head, [x, s * y, z]), a = P(4, 7.4, 11), k = s2 ? 1.5 : 1, q = P(-1, 13 * (1 + (k - 1) * 0.4), 12 + 12 * k), e = P(-1, 14 + 3.4 * k, 12 + 31 * k); horns.push(gem(a, q, 4.2, 3.4, C, 0.2, hot), gem(q, e, 3.4, 0.5, C, 0.5, hot), gem(mixV(a, q, 0.75), P(3, 17 + 6 * k, 18 + 7 * k), 2.4, 0.4, C, 0.1, hot)); if (s2) horns.push(gem(mixV(q, e, 0.3), P(-3, 9, 12 + 25 * k), 2, 0.4, C, 0.3, 1), gem(mixV(q, e, 0.55), P(1, 27, 12 + 25 * k), 1.8, 0.4, C, 0.3, 1)); horns.push({ ...cone(P(4.6, 6.8, 9), P(3.6, 7.6, 12), 4.9, 4.8, BRZ), g: 'голова' }); } for (const h of horns) { h.g ??= 'рог'; if (h.g === 'рог') h.flat = hot > 0.7 && !s2; }
  // грива-туча: клубы по плечам, спине и загривку
  const mane: Prim[] = [], M = s2 ? CLD2 : CLD, big = p.mane * (s2 ? 1.08 : 1), fl = p.fluff; const PF: [number, number, number, number][] = [[-9, 0, 20, 14], [-7, 14, 17, 12], [-7, -14, 17, 12], [-8, 25, 14, 10], [-8, -25, 14, 10], [-15, 8, 6, 13], [-15, -9, 5, 13], [-16, 0, -8, 13], [-13, 19, -2, 11], [-13, -20, -3, 11], [-14, 8, -20, 11], [-14, -9, -22, 10], [-4, 22, 23, 8], [-4, -22, 23, 8], [-10, 11, 30, 10], [-10, -11, 30, 10], [-12, 0, 38, 9.4], [-10, 30, 6, 7.4], [-10, -30, 5, 7.4], [-12, 17, 34, 6], [-12, -18, 35, 6]];
  PF.forEach(([x, y, z, r], i) => { const w = Math.sin((p.T / 8) * TAU * 2 + i * 1.7), c = at(cc, chest, [x * (1 + (big - 1) * 0.6), y * big, z * (1 + (big - 1) * 0.9) + w * 0.8]), rr = (r + w * 0.6 + fl * 1.6) * (0.72 + big * 0.28), fla = ch > 0.3 && h2(Math.floor(p.T * 7), i) < ch * 0.3; mane.push({ ...ell(c, basis(i, 0.2), [rr, rr * 0.94, rr * 0.9], fla ? [M[1], M[3], V[2], V[3]] : M, 1.2, fla ? undefined : (q, n) => (dot(n, [0, 1, 0]) > 0.35 && Math.abs(hyp(q[0] * 0.5, q[1], q[2] + rr * 0.2) - rr * 0.52) < 0.62 && q[2] > -rr * 0.2 ? M[1] : null)), g: 'грива' }); });
  { const t = p.tail[p.tail.length - 1], u = p.tail[p.tail.length - 3]; const d = norm(sub(t, u)); [[2, 0, 7.6], [7, 3.6, 6.4], [7.4, -4, 6], [12, 0, 5.4]].forEach(([l, y, r], i) => mane.push({ ...ell(add(add(t, d, l), [0.6 * y, 0, 0.8 * y]), basis(i), [r + fl, r + fl, r * 0.92 + fl], ch > 0.5 && h2(Math.floor(p.T * 8), i + 40) < 0.4 ? [M[1], M[3], V[2], V[3]] : M, 1.4), g: 'кисть' })); }
  if (p.white > 0) for (const a of [out, mane, horns]) for (const q of a) { q.flat = true; q.mat = [V[2], V[3], W0, W0]; q.dec = undefined; }
  void n0; void dir; return { body: out, mane, horns };
}

/** Увеличить форму вокруг точки o. */
export function grow(p: Prim, o: V3, k: number): Prim {
  const w = (v: V3): V3 => add(o, sub(v, o), k), q: Prim = { ...p, c: w(p.c), br: p.br * k, k: p.k * k };
  if (p.t === 1) { q.r = w(p.r!); q.b = w(p.b!); q.ra = p.ra! * k; q.rb = p.rb! * k; } else if (p.t === 0) q.r = [p.r![0] * k, p.r![1] * k, p.r![2] * k]; else { const f = p.fn!; q.fn = (x, y, z) => f(x / k, y / k, z / k) * k; }
  if (p.dec) { const d = p.dec; q.dec = (a, n, v) => d([a[0] / k, a[1] / k, a[2] / k], n, add(o, sub(v, o), 1 / k)); }
  return q;
}
/** Обломок плиты: скошенный гранёный кусок. */
export function stone(c: V3, yaw: number, pitch: number, r: number, k: number, hot: number, g: string): Prim {
  const m = basis(yaw, pitch, yaw * 0.7), a = r, b = r * (0.62 + h2(k, 1) * 0.3), d = r * (0.42 + h2(k, 2) * 0.25), t1 = 0.5 + h2(k, 3) * 0.4, t2 = 0.4 + h2(k, 4) * 0.4;
  return { ...shape(c, m, r * 1.35, (x, y, z) => Math.max(Math.abs(x) - a, Math.abs(y) - b, Math.abs(z) - d, x * t1 + y * 0.8 + z * 0.3 - a * 0.92, -x * 0.7 + z * t2 - y * 0.4 - a * 0.8, x * 0.3 - y * 0.7 - z * 0.6 - a * 0.85) * 0.85, STONE, (q, n) => { const e = Math.abs(q[1] * 0.7 + Math.sin(q[0] * 0.5 + k) * 1.8); if (hot > 0.05 && e < 0.5 + hot * 0.7) return VEIN[hot > 0.6 ? 3 : 2]; return dot(n, m.u) > 0.8 ? [STONE[1], STONE[2], STONE[3], STONE[3]] : null; }), g };
}
export const STONE = R('#1f1629', '#3f3048', '#715a68', '#b8a290');
