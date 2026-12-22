// Шмыг: лунный тушканчик, сонный лазутчик. Уши больше головы, глаза лемура под тяжёлыми веками, задние лапы-пружины, хвост с месяцем.
import { add, at, basis, clamp, cone, cross, dot, ell, hex, hyp, joint, len, mix, mixV, norm, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { h2, MOON, R } from './world';

export const FUR = R('#4a2f8c', '#7d58c0', '#b08ae4', '#dcc2ff') as Ramp, FUR2 = R('#2c1c68', '#4c3496', '#7452b8', '#9a78d8') as Ramp;
export const SNOW = R('#a07cc0', '#e6c8e4', '#fff0e4', '#ffffff') as Ramp, EAR = R('#a83c86', '#ec6ca0', '#ff9cb0', '#ffccc4') as Ramp, DARKF = R('#20123f', '#33205e', '#4c327e', '#6a4aa0') as Ramp;
const PINK = R('#a83c70', '#ee7a98', '#ffaab0', '#ffdcd4') as Ramp, GD = MOON as Ramp, LEATH = R('#4a1c3c', '#7c3848', '#b8644c', '#eca064') as Ramp;
export const INK: RGB = hex('#1c0f42');
const IR: RGB[] = ['#c4570e', '#ff9a1e', '#ffc93c', '#ffee8a'].map(hex), W0 = hex('#ffffff'), MOUTH = hex('#5a1450'), PUP = hex('#1a0a38');

export interface Pose {
  o: V3; yaw: number; pi: number; ro: number; bend: number; lean: number; tw: number; hy: number; hp: number; hr: number; hz: number;
  feet: [V3, V3]; heel: [number, number]; toe: [number, number];
  lidL: number; lidR: number; gx: number; gy: number; pup: number; happy: number; brow: number; brA: number;
  mouth: number; smile: number; puff: number; earL: number; earR: number; earF: number; fluff: number;
  hands: [V3, V3]; hd: [V3, V3]; curl: [number, number]; elb: [V3, V3] | null; tail: V3[]; star: number;
}
export interface Bones { hip: M3; chest: M3; head: M3; cc: V3; hc: V3; sh: [V3, V3]; hs: [V3, V3] }
export const ARM = 12, HS = 1.16, HR: V3 = [17, 20.5, 16.6];
export function bones(p: Pose): Bones {
  const hip = basis(p.yaw, p.pi, p.ro), chest = basis(p.tw, p.bend, p.lean, hip), cc = at(at(p.o, hip, [0, 0, 4]), chest, [0.5, 0, 9]);
  const head = basis(p.hy, p.hp, p.hr, chest), hc = at(at(cc, chest, [1.5, 0, 8]), head, [3, 0, 14 + p.hz]);
  return { hip, chest, head, cc, hc, sh: [1, -1].map((s) => at(cc, chest, [2.4, s * 8.6, 3.4])) as [V3, V3], hs: [1, -1].map((s) => at(p.o, hip, [-1, s * 8, -1])) as [V3, V3] };
}
export function grow(p: Prim, o: V3, k: number): Prim {
  const w = (v: V3): V3 => add(o, sub(v, o), k), q: Prim = { ...p, c: w(p.c), br: p.br * k, k: p.k * k };
  if (p.t === 1) { q.r = w(p.r!); q.b = w(p.b!); q.ra = p.ra! * k; q.rb = p.rb! * k; } else if (p.t === 0) q.r = [p.r![0] * k, p.r![1] * k, p.r![2] * k]; else { const f = p.fn!; q.fn = (x, y, z) => f(x / k, y / k, z / k) * k; }
  if (p.dec) { const d = p.dec; q.dec = (a, n, v) => d([a[0] / k, a[1] / k, a[2] / k], n, v); }
  return q;
}
export function carry(ps: Prim[], piv: V3, k: number, off: V3): Prim[] {
  const mv = (v: V3): V3 => add(v, off);
  return ps.map((p) => { const q = k === 1 ? { ...p } : grow(p, piv, k); q.c = mv(q.c); if (q.t === 1) { q.r = mv(q.r!); q.b = mv(q.b!); } if (q.dec) { const d = q.dec; q.dec = (a, n, w) => d(a, n, add(piv, sub(sub(w, off), piv), 1 / k)); } return q; });
}
export const big = (b: Bones, v: V3): V3 => add(b.hc, sub(v, b.hc), HS);
/** Точка на голове: вперёд, вбок, вверх. */
export const onHead = (b: Bones, v: V3): V3 => big(b, at(b.hc, b.head, v));
function face(p: Pose): Dec {
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2], l = hyp(x, y, z) || 1, a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1)), aa = Math.abs(a), sg = a > 0 ? 1 : -1;
    if (hyp(a / 0.19, (e - 0.74) / 0.16) < 1 && hyp((a + 0.09) / 0.17, (e - 0.79) / 0.15) > 1) return p.star > 0.5 ? [MOON[3], MOON[3], MOON[4], MOON[4]] : GD; // месяц на лбу
    if (x < 0.02) return aa > 2.6 && Math.abs(aa - 2.85) < 0.12 ? FUR2 : null;
    const lid = sg > 0 ? p.lidL : p.lidR, u = (aa - 0.52) / 0.385, v = (e + 0.0) / 0.43, r = hyp(u, v);
    if (r < 1.62) {
      if (p.happy > 0.5) { if (Math.abs(u) < 0.95 && Math.abs(v - 0.3 + u * u * 0.8) < 0.17) return INK; return r < 1.34 ? DARKF : null; }
      const cut = mix(1.06, -0.82, clamp(lid)) + u * (-0.2 - p.brA * 0.4) - u * u * 0.12 * clamp(lid * 2);
      if (r < 1) {
        if (lid > 0.9) { if (Math.abs(v + 0.5 - u * u * 0.42) < 0.13 && Math.abs(u) < 0.92) return INK; return FUR2; }
        if (v > cut + 0.15) return FUR2; if (v > cut) return INK; if (r > 0.9) return INK;
        const iu = u * sg - p.gx * 0.34, iv = v - p.gy * 0.3, ri = hyp(iu, iv), pw = 0.3 + p.pup * 0.42;
        const hu = iu + 0.26, hv = iv - 0.3; if (Math.abs(hu) + Math.abs(hv) < 0.26 || (Math.abs(hu) < 0.07 && Math.abs(hv) < 0.34) || (Math.abs(hv) < 0.07 && Math.abs(hu) < 0.34)) return W0;
        if (hyp(iu - 0.26, iv + 0.34) < 0.11) return W0;
        if (ri < pw) return PUP; if (ri < pw + 0.1) return IR[0]; return v > cut - 0.3 ? IR[0] : iv < -0.42 ? IR[3] : iv < 0.02 ? IR[2] : IR[1];
      }
      if (r < 1.12) return INK; if (r < 1.42 - (aa < 0.4 ? 0.16 : 0)) return DARKF;
      if (r < 1.62 && v > 0.95 && Math.abs(u) < 0.5) return SNOW; // светлая бровь
    }
    if (e < -0.3 - Math.max(0, aa - 0.7) * 0.1 + Math.sin(aa * 11) * 0.03 || (aa < 0.12 && e < 0.32)) return SNOW;
    return null;
  };
}
const ER = 18.5;
const earFn = (f: number, s: number, u: number): number => { const v = u - ER * 0.94, d = hyp(s * 1.04, v), c = f - (s * s + v * v) / 56 + 2.4; return Math.max(d - ER, Math.abs(c) - (1.7 - d * 0.03)) * 0.72; };
export function earM(b: Bones, p: Pose, i: number): M3 { const s = i ? -1 : 1, e = i ? p.earR : p.earL; return basis(s * 0.16, 0, 0, basis(0, -0.06 + p.earF * 0.9, s * -(0.58 + e), b.head)); }
/** Лапка: ладошка и три пальца. */
function paw(h: V3, d: V3, i: number, curl: number, g: string): Prim[] {
  const to: V3 = [0, 1, 0.2], n = norm(add(to, d, -dot(to, d))), s = cross(n, d), m: M3 = { f: d, s, u: n }, out: Prim[] = [ell(h, m, [3.6, 3.6, 3], SNOW, 1)], c = clamp(curl);
  for (const k of [-1, 0, 1]) { const a = at(h, m, [2.2, k * 2.1, 0]), b = at(h, m, [2.4 + 3.6 * (1 - c * 0.8), k * (2.4 + (1 - c)), c * 3]); out.push(cone(a, b, 1.7, 1.4, SNOW, 0.6)); }
  out.push(cone(at(h, m, [0, (i ? -1 : 1) * 2.6, 0.4]), at(h, m, [1.8, (i ? -1 : 1) * 4.4 * (1 - c * 0.4), 1.6]), 1.5, 1.2, SNOW, 0.5)); return out.map((p) => ({ ...p, g }));
}
export const pole = (b: Bones, i: number): V3 => add(add([0, 0, -0.8], b.chest.s, i ? -0.8 : 0.8), b.chest.f, -0.3);
const NF = R('#0c1a5c', '#1c3aa0', '#3f6fe0', '#8cc0ff') as Ramp, NF2 = R('#081040', '#122470', '#2444a8', '#4a78d8') as Ramp, NS = R('#5c7cd0', '#b4d4ff', '#eaf8ff', '#ffffff') as Ramp;
const swap = (m: Ramp | RGB | null, base: Ramp): Ramp | RGB | null => { const q = m ?? base; return q === FUR ? NF : q === FUR2 || q === DARKF ? NF2 : q === SNOW ? NS : m; };
/** Сон наяву: шерсть становится куском ночи; wave — до какой высоты дошла волна. */
export function starry(ps: Prim[], wave: number, T: number): Prim[] {
  if (wave < -50) return ps;
  return ps.map((p) => { const d = p.dec, m = p.mat; if (m !== FUR && m !== FUR2 && m !== DARKF && m !== SNOW && !d) return p; return { ...p, dec: (q, n, w) => { const r = d ? d(q, n, w) : null, e = w[2] - wave + Math.sin(w[0] * 0.4 + w[1] * 0.3) * 1.6; if (e > 0) return r; if (e > -2.2) return W0; if (!r && (m === FUR || m === FUR2)) { const u = Math.floor((q[1] + q[0] * 0.7) / 2.1), v = Math.floor(q[2] / 2.1), h = h2(u + 50, v + 50); if (h > 0.93 && Math.sin(T * 3.14 + h * 900) > -0.3) return h > 0.965 ? W0 : MOON[3]; } return swap(r, m); } }; });
}
export function heroPrims(p: Pose, b = bones(p)): Prim[] {
  const out: Prim[] = [], { hip, chest, head, cc, hc } = b, fl = p.fluff; let n0 = 0; const tag = (g: string) => { while (n0 < out.length) out[n0++].g ??= g; };
  const belly: Dec = (q) => (q[0] > 1 && hyp(q[1] / 8.6, (q[2] + 1) / 12) < 1 ? SNOW : q[0] < -3 && Math.abs(Math.abs(q[1]) - 4) < 1 ? FUR2 : null);
  out.push(ell(at(p.o, hip, [-0.5, 0, 0]), hip, [11.6 + fl, 12.6 + fl, 11 + fl], FUR, 2.5, belly), ell(at(cc, chest, [0, 0, 0]), chest, [9.4 + fl, 10 + fl, 9.6], FUR, 3, belly)); tag('тело');
  // ремешок и мешочек сонного песка
  const st = (k: number): V3 => at(cc, chest, [Math.cos(k * 2.6 - 1.3) * 10.6, 8.6 - k * 18.6, 3.4 - k * 10.4]); for (let i = 0; i < 6; i++) out.push(cone(st(i / 6), st((i + 1) / 6), 1.1, 1.1, LEATH)); tag('тело'); const bg = at(p.o, hip, [6.4, -13, 1.6]);
  out.push(ell(bg, hip, [4.8, 4.8, 5.6], LEATH, 1, (q) => (Math.abs(q[2] - 1) < 0.6 ? GD : star4(q[1], q[2] + 1.6) && q[0] > 0 ? GD : null)), cone(at(bg, hip, [0, 0, 4.4]), at(bg, hip, [0, 0, 7.6]), 2, 3, LEATH, 0.5), { ...ell(at(bg, hip, [0, 0, 7.8]), hip, [2.2, 2.2, 1.2], [MOON[3], MOON[3], MOON[4], MOON[4]] as Ramp), flat: true }); tag('мешочек');
  for (const i of [0, 1]) { // нога-пружина: бедро вперёд, голень назад, длинная плюсна
    const s = i ? -1 : 1, h = b.hs[i], f = p.feet[i], ft = basis(Math.PI / 2 + p.toe[i] + (p.yaw - Math.PI / 2) * 0.6), up = p.heel[i], hk = add(add(f, ft.f, -7 + up * 5), [0, 0, 1], 7 + up * 7), kn = joint(h, hk, 13, 13, add(hip.f, hip.s, s * 0.75));
    out.push(cone(h, kn, 8 + fl * 0.4, 5.4, FUR, 3)); out.push(cone(kn, hk, 4.8, 3, FUR, 1.4, (_q, _n, w) => { const d = sub(hk, kn), k = dot(sub(w, kn), d) / dot(d, d); return k > 0.7 ? SNOW : null; }));
    const bl = add(f, [0, 0, 1], 3); out.push(cone(hk, bl, 3, 3.5, SNOW, 1.4)); for (const y of [-3.4, 0, 3.4]) out.push(cone(at(bl, ft, [0, y * 0.6, 0]), at(bl, ft, [9.4 - Math.abs(y) * 0.6, y * 1.25, -0.6]), 2.7, 2.3, SNOW, 0.8)); out.push(ell(at(bl, ft, [1, 0, -1]), ft, [6, 5, 2], SNOW, 1)); tag('нога' + (i ? 'П' : 'Л'));
  }
  const T = p.tail, n = T.length; for (let i = 0; i + 1 < n; i++) { const r = (k: number) => 2.7 - k * 0.8 + Math.max(0, 0.18 - k) * 5; out.push(cone(T[i], T[i + 1], r(i / n), r((i + 1) / n), i > n - 4 ? DARKF : i % 4 === 3 ? FUR2 : FUR, 1.2)); } tag('хвост');
  { const c = T[n - 1], d = norm(sub(c, T[n - 2])), m: M3 = { f: norm(cross(d, [0, 1, 0.001])), s: [0, 1, 0], u: d }, C = add(c, d, 6), q = shape(C, m, 12, (x, y, z) => Math.max(hyp(x, z) - 9.6, Math.abs(y) - 3.2, 7.4 - hyp(x - 5, z - 4.6)) * 0.8, [MOON[2], MOON[3], MOON[3], MOON[4]] as Ramp); out.push({ ...q, g: 'месяц' }); n0 = out.length; }
  for (const i of [0, 1]) { const el = p.elb?.[i] ?? joint(b.sh[i], p.hands[i], ARM, ARM, pole(b, i)), h = p.hands[i], g = i ? 'П' : 'Л'; out.push({ ...cone(b.sh[i], el, 4 + fl * 0.3, 3.3, FUR, 1.6), g: 'плечо' + g }, { ...cone(el, mixV(el, h, 0.86), 3.3, 2.9, FUR, 1.6), g: 'рука' + g }, ...paw(h, p.hd[i], i, p.curl[i], 'лапа' + g)); }
  const h0 = out.length; n0 = h0;
  out.push(ell(hc, head, [HR[0] + fl * 0.6, HR[1] + fl * 0.8, HR[2] + fl * 0.6], FUR, 0, face(p))); const o = p.mouth;
  for (const s of [1, -1]) out.push(ell(at(hc, head, [14.4, s * 3.3, -6.2 + p.smile * 0.4]), head, [4.2, 4.3 + p.puff * 3, 3.3 + p.puff * 1.4], SNOW, 1.2, (q) => (q[0] > 1.4 && (hyp(q[1] * s - 1.4, q[2] - 0.2) < 0.55 || hyp(q[1] * s - 2.7, q[2] + 1.1) < 0.5) ? SNOW[0] : null)), ell(at(hc, head, [6.6, s * 14.6, -8.6]), head, [6.6, 6 + p.puff * 5, 5.6 + p.puff * 2.4], SNOW, 3));
  out.push(ell(at(hc, head, [11.6, 0, -9.6 - o * 5]), head, [4.6, 4.6 + o, 2.8], SNOW, 1.4));
  if (o < 0.25) { for (const s of [1, -1]) { const sm = p.smile, M4 = [MOUTH, MOUTH, MOUTH, MOUTH] as Ramp, k = s > 0 ? sm * 1.25 : sm * 0.8, a = at(hc, head, [17.9, 0, -8.9]), b1 = at(hc, head, [17.6, s * 3.4, -9.9]), c = at(hc, head, [15.9, s * 7, -9.2 + k * 1.1]), d = at(hc, head, [14.2, s * 9.2, -8.4 + k * 2.4]); out.push(cone(a, b1, 0.3, 0.4, M4), cone(b1, c, 0.4, 0.45, M4), cone(c, d, 0.45, 0.3, M4)); } for (const s of [1, -1]) out.push(ell(at(hc, head, [17, s * 1.15, -10.9]), head, [0.9, 1.1, 1.7], SNOW)); }
  if (o > 0.06) { out.push({ ...ell(at(hc, head, [14.6, 0, -9.6 - o * 3.6]), head, [4, 4.2 + o * 2, 0.8 + o * 5.4], [MOUTH, MOUTH, MOUTH, MOUTH] as Ramp) }); if (o > 0.25) { out.push(ell(at(hc, head, [16, 0, -11.4 - o * 5.4]), head, [3.4, 3, 1.6 + o], PINK)); for (const s of [1, -1]) out.push(ell(at(hc, head, [18, s * 1.4, -9.4]), head, [1, 1.3, 2], SNOW)); } }
  out.push(ell(at(hc, head, [18.6, 0, -3.4]), head, [2, 2.6, 1.9], PINK));
  for (const s of [1, -1]) for (const [a, l] of [[-0.12, 9], [-0.55, 10]]) out.push(cone(at(hc, head, [1, s * 16 * Math.cos(a), 15 * Math.sin(a)]), at(hc, head, [-1, s * (18 + l * (1 + fl * 0.15)) * Math.cos(a), (16 + l) * Math.sin(a) - 1]), 5.2, 0.7, a < -0.3 ? SNOW : FUR, 2));
  for (const [y, f, h] of [[-3, 3, 20.5], [1.5, 5, 22], [4.4, 1, 19.5]]) out.push(cone(at(hc, head, [f - 2, y * 0.7, 13]), at(hc, head, [f, y * 1.8, h + fl]), 2.8, 0.5, FUR, 1.6));
  tag('голова');
  for (const i of [0, 1]) { const m = earM(b, p, i), c = at(hc, head, [-3, i ? -10.6 : 10.6, 10.4]), g = i ? 'ухоП' : 'ухоЛ'; out.push({ ...shape(c, m, ER * 2 + 3, earFn, FUR, (q) => { const v = q[2] - ER * 0.94, d = hyp(q[1] * 1.04, v), fr = q[0] - (q[1] * q[1] + v * v) / 56 + 2.4 > 0.2; if (d > ER - 2.4) return fr || v > 0 ? DARKF : FUR2; if (!fr) return Math.abs(q[1]) < 1.4 ? FUR2 : null; const a = Math.atan2(q[1], v + ER), k = Math.abs(((a * 5.2 + 40.5) % 1) - 0.5) + (d > ER - 6 ? 0.2 : 0); if (d > ER - 4.2) return FUR; return k < 0.07 ? EAR[0] : p.star > 0.5 ? [EAR[2], EAR[3], EAR[3], W0] as Ramp : d < ER * 0.42 ? [EAR[1], EAR[2], EAR[3], EAR[3]] as Ramp : EAR; }), g }); for (const y of [-2, 2.4]) out.push({ ...cone(at(c, m, [0.6, y, 1]), at(c, m, [2.6, y * 2, 8]), 1.9, 0.4, SNOW), g }); }
  for (let i = h0; i < out.length; i++) out[i] = grow(out[i], hc, HS); return out;
}
const star4 = (u: number, v: number) => Math.abs(u) ** 0.6 + Math.abs(v) ** 0.6 < 1.7;
/** Усы. */
export function whiskers(p: Pose, b: Bones): V3[][] { const out: V3[][] = []; for (const s of [1, -1]) for (const k of [0, 1, 2]) { const W1: V3[] = []; for (let j = 0; j <= 6; j++) W1.push(onHead(b, [15 - j * 0.9, s * (6 + j * 3.9), -6 - k * 1.5 + (1 - k) * j * 0.8 - j * j * 0.09])); out.push(W1); } void p; return out; }
void len; void h2;
