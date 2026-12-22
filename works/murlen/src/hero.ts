// Мурлен: дымчатый кот-иллюзионист. Белая маска и перчатки, монокль, усы колечками, изумрудный жилет, золотой бант.
import { add, at, basis, clamp, cone, cross, dir, dot, ell, hex, hyp, joint, len, mix, mixV, norm, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { GOLD, h2 } from './world';

const R = (...h: string[]): Ramp => h.map(hex);
export const FUR = R('#2f3a63', '#5a72a0', '#8fb0d0', '#c4e2ee'), FUR2 = R('#1d2348', '#374878', '#56709e', '#7f9dc0');
export const WHITE = R('#8f86b8', '#d9cfe6', '#fff6ea', '#ffffff'), VEST = R('#053a34', '#08705a', '#12a878', '#6bea9f', '#e8ffe0'), VEST2 = R('#042c2c', '#075648', '#0d8a66', '#3fce8c');
export const PINK = R('#a03a5c', '#e87a8c', '#ffaea4', '#ffd8c8'), BLACK = R('#0c0a1e', '#1c1a38', '#343462', '#6a6ea8', '#d8e0ff'), BAND = R('#6e0a2c', '#b01638', '#ee3a42', '#ff8a6a');
const BOW = R('#a04a08', '#e88a14', '#ffc93a', '#fff0a0', '#ffffff'), GD = GOLD as Ramp;
export const INK: RGB = hex('#120a26');
const W0 = hex('#ffffff'), IR: RGB[] = ['#c85a08', '#ff9d1c', '#ffd84a'].map(hex), GLOW: RGB[] = ['#1fb8c0', '#7ff5e4', '#ffffff'].map(hex), MOUTH = hex('#5a0f34'), LIP = hex('#4a3a70'), DOTS = hex('#d0361c');

export interface Pose {
  o: V3; yaw: number; pi: number; ro: number; bend: number; lean: number; tw: number;
  hy: number; hp: number; hr: number; hz: number; feet: [V3, V3]; tip: [number, number]; toe: [number, number];
  lidL: number; lidR: number; gx: number; gy: number; pup: number; happy: number; brL: number; brR: number; brA: number;
  mouth: number; smile: number; tongue: number; puff: number; earL: number; earR: number; earB: number; fluff: number;
  hands: [V3, V3]; hd: [V3, V3]; curl: [number, number]; pads: [number, number]; elb: [V3, V3] | null;
  tail: V3[]; glow: number; mono: number; wh: number; scale: number;
}
export interface Bones { hip: M3; chest: M3; head: M3; cc: V3; hc: V3; sh: [V3, V3]; hs: [V3, V3] }
export const ARM = 17.5, HS = 1.12;
export function bones(p: Pose): Bones {
  const hip = basis(p.yaw, p.pi, p.ro), chest = basis(p.tw, p.bend, p.lean, hip), cc = at(at(p.o, hip, [0, 0, 5]), chest, [0, 0, 12]);
  const head = basis(p.hy, p.hp, p.hr, chest), hc = at(at(cc, chest, [1, 0, 13]), head, [3.5, 0, 17 + p.hz]);
  return { hip, chest, head, cc, hc, sh: [1, -1].map((s) => at(cc, chest, [-0.5, s * 11.5, 7])) as [V3, V3], hs: [1, -1].map((s) => at(p.o, hip, [0, s * 6.4, -2])) as [V3, V3] };
}
export const HR: V3 = [18.5, 23, 18.5];
export function grow(p: Prim, o: V3, k: number): Prim {
  const w = (v: V3): V3 => add(o, sub(v, o), k), q: Prim = { ...p, c: w(p.c), br: p.br * k, k: p.k * k };
  if (p.t === 1) { q.r = w(p.r!); q.b = w(p.b!); q.ra = p.ra! * k; q.rb = p.rb! * k; } else if (p.t === 0) q.r = [p.r![0] * k, p.r![1] * k, p.r![2] * k]; else { const f = p.fn!; q.fn = (x, y, z) => f(x / k, y / k, z / k) * k; }
  if (p.dec) { const d = p.dec; q.dec = (a, n, v) => d([a[0] / k, a[1] / k, a[2] / k], n, v); }
  return q;
}
export const big = (b: Bones, v: V3): V3 => add(b.hc, sub(v, b.hc), HS);
/** Где сидит цилиндр на голове. */
export const hatSeat = (b: Bones): { c: V3; m: M3 } => { const m = basis(0, 0.1, 0.13, b.head); return { c: big(b, at(b.hc, b.head, [-1.5, -1.5, 15.2])), m }; };

function face(p: Pose): Dec {
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2], l = hyp(x, y, z) || 1, a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1)), aa = Math.abs(a), sg = a > 0 ? 1 : -1;
    // полосы табби: «М» на лбу, по щекам, на затылке
    if (x < 0.02) return Math.sin(e * 11) > 0.55 && e > -0.3 ? FUR2 : null;
    const lid = sg > 0 ? p.lidL : p.lidR, u = (aa - 0.47) / 0.345, v = (e - 0.03 - u * 0.05) / 0.37;
    const eye = Math.abs(v) < 1.45 && u > -1.32 && u < 1.6;
    if (eye) {
      if (p.happy > 0.5) { if (Math.abs(u) < 1.1 && Math.abs(v - 0.4 + u * u * 0.85) < 0.21) return INK; }
      else {
        const w = 1 - u * u, top = w > 0 ? Math.pow(w, 0.5) : -1, bot = w > 0 ? -Math.pow(w, 0.6) * 0.86 : 1;
        const cut = mix(1.06, -0.55, clamp(lid)) + u * (0.02 - p.brA * 0.32) - Math.max(0, p.brA) * 0.16, t2 = Math.min(top, cut);
        if (lid > 0.85) { const c = -0.42 + u * u * 0.42; if (Math.abs(u) < 1.12 && Math.abs(v - c) < 0.18) return INK; }
        else if (w > 0) {
          if (v <= t2 + 0.2 && v >= bot - 0.16) {
            if (v > t2 || v < bot) return INK;
            if (p.glow > 0.5) { const r = hyp(u, v * 0.9); return r < 0.34 ? GLOW[2] : r < 0.7 ? GLOW[1] : GLOW[0]; }
            const iu = u * sg - p.gx * 0.42, iv = v - p.gy * 0.34, r = hyp(iu * 0.92, iv), pw = 0.24 + p.pup * 0.42, ph = 0.6 + p.pup * 0.1;
            if (r > 0.98) return W0;
            if (hyp(iu + 0.3, iv - 0.36) < 0.2) return W0; if (hyp(iu - 0.3, iv + 0.36) < 0.1) return W0;
            if (hyp(iu / pw, iv / ph) < 1) return INK;
            return v > t2 - 0.26 ? IR[0] : iv < -0.28 ? IR[2] : IR[1];
          }
          if (v > t2 && v < top && lid > 0.1) return v < t2 + 0.44 ? FUR2 : FUR;
          if (v > t2 && v < top + 0.18 && v > 0) return INK;
        } else if (hyp(u * 0.92, v) < 1.13 && Math.abs(v) < 0.26) return INK;
        // стрелка в уголке
        if (u > 0.9 && u < 1.6 && Math.abs(v - 0.12 - (u - 0.9) * 0.62) < 0.16 * (1.6 - u) / 0.7) return INK;
      }
    }
    // белая маска: клин по носу, щёки и низ
    const mask = e < -0.12 - Math.max(0, aa - 0.5) * 0.35 + Math.sin(aa * 9) * 0.03 || (aa < 0.13 + Math.max(0, 0.5 - e) * 0.12 && e < 0.72 - aa * 1.4);
    if (mask) return WHITE;
    if (e > 0.5 && (Math.abs(aa - 0.2 - (e - 0.5) * 0.25) < 0.05 || Math.abs(aa - 0.52 - (e - 0.5) * 0.2) < 0.055)) return FUR2;
    if (aa > 1.02 && Math.sin(e * 13 + aa * 3) > 0.45) return FUR2;
    return null;
  };
}
const earFn = (L: number, Wd: number) => (f: number, s: number, u: number): number => { const k = clamp(u / L), w = Wd * Math.pow(1 - k, 0.62) + 0.5, dep = 2.4 * (1 - k * 0.5), c = f + (s * s) / 26 - 1; return Math.max(Math.abs(s) - w, Math.abs(c) - dep, -u - 5, u - L) * 0.62; };
const EL = 22, EW = 10;
export function earM(b: Bones, p: Pose, i: number): M3 { const s = i ? -1 : 1, e = i ? p.earR : p.earL; return basis(s * 0.35, 0, 0, basis(0, 0.05 + p.earB, s * -(0.52 + e), b.head)); }
export function ring(c: V3, m: M3, r: number, w: number, n: number, mat: Ramp, g: string): Prim[] { const P = Array.from({ length: n }, (_, i) => at(c, m, [0, Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r])); return P.map((p, i) => ({ ...cone(p, P[(i + 1) % n], w, w, mat), g })); }
export const pole = (b: Bones, i: number): V3 => add(add([0, 0, -0.7], b.chest.s, i ? -0.8 : 0.8), b.chest.f, -0.35);
/** Перчатка: ладонь, три пальца и большой. d — куда смотрит кисть, open — раскрыта ли ладонь к зрителю, curl — сжат ли кулак. */
export function glove(h: V3, d: V3, i: number, open: number, curl: number, g: string, to: V3 = [0, 1, 0.15]): Prim[] {
  const out: Prim[] = [], n = norm(add(to, d, -dot(to, d))), s = cross(n, d), m: M3 = { f: d, s, u: n }, sd = i ? -1 : 1, W3 = WHITE;
  out.push(ell(h, m, [5.2, 5.2, 3.9], W3, 1));
  for (const [k, l] of [[-1, 0.92], [0, 1.06], [1, 0.9]] as const) { const sp = k * (3 + open * 1.2), a = at(h, m, [3.4, sp * 0.8, 0]), c1 = clamp(curl), b = at(h, m, [3.4 + 5.6 * l * (1 - c1 * 0.75), sp * (1 + open * 0.32), c1 * 4.2]); out.push(cone(a, b, 2.4, 2.1, W3, 0.8)); if (c1 > 0.4) out.push(cone(b, at(h, m, [2.2, sp, 4.6]), 2.1, 1.9, W3, 0.6)); }
  out.push(cone(at(h, m, [-0.6, sd * 3.6, 0.6]), at(h, m, [2.6 + open, sd * (6.6 + open * 1.2 - curl * 3), 1.6 + curl * 2.6]), 2.1, 1.8, W3, 0.8));
  if (open > 0.4) { out.push({ ...ell(at(h, m, [-0.6, 0, 2.9]), m, [2.4, 2.8, 1.4], PINK) }); }
  return out.map((p) => ({ ...p, g }));
}

export function heroPrims(p: Pose, b = bones(p)): Prim[] {
  const out: Prim[] = [], { hip, chest, head, cc, hc } = b, fl = p.fluff; let n0 = 0;
  const tag = (g: string) => { while (n0 < out.length) out[n0++].g ??= g; };
  // таз и жилет: вырез с белой манишкой, лацканы, пуговицы, карман с цепочкой
  const vest: Dec = (q) => {
    if (q[0] < 0) return Math.abs(q[1]) < 0.7 ? VEST2 : (Math.sin(q[1] * 1.5) > 0.86 ? VEST2 : null);
    const y = Math.abs(q[1]), z = q[2], v = 1.6 + (z + 1) * 0.62;
    if (z > -2 && y < v - 1.6) return y < 0.55 && z < 9 ? WHITE[0] : WHITE; if (z > -4 && y < v + 1.4) return z > 3 && z < 4.6 ? INK : VEST2;
    if (z <= -2 && y < 0.5) return INK; if (z < -2 && q[1] > 0 && hyp(q[1] - 2, ((z + 40.4) % 4.4) - 2.2) < 1.15) return GD;
    if (z < -9.6) return GD; if (Math.abs(y - 7) < 2.6 && Math.abs(z + 2.6) < 0.6) return GD[2];
    return Math.sin(q[1] * 1.5) > 0.86 ? VEST2 : null;
  };
  out.push(ell(at(p.o, hip, [0, 0, 1]), hip, [11 + fl, 12.4 + fl, 8.6 + fl], FUR, 0));
  out.push(ell(at(cc, chest, [0.4, 0, -1]), chest, [11.8, 13, 13.4], VEST, 2, vest));
  tag('тело');
  for (const [a, c] of [[[11.4, 7, -3.4], [12.6, 4, -6]], [[12.6, 4, -6], [12.6, 1.4, -5.4]]] as [V3, V3][]) out.push(cone(at(cc, chest, a), at(cc, chest, c), 0.7, 0.7, GD));
  // шея, воротничок, бант
  out.push(cone(at(cc, chest, [0, 0, 8]), at(cc, chest, [1, 0, 15]), 7.6, 6.6, WHITE, 1));
  tag('тело');
  { const k = at(cc, chest, [12.4, 0, 10.4]); for (const s of [1, -1]) out.push({ ...shape(at(k, chest, [0, s * 5.6, 0]), basis(0, 0, s * 0.12, chest), 9, (x, y, z) => { const t = clamp((s * y + 5) / 10); return Math.max(Math.abs(x + t * 1.2) - 2.2, Math.abs(z) - (1.6 + t * 4.4), Math.abs(y) - 5.2) * 0.7; }, BOW, (q) => (hyp(((q[1] + 20) % 4) - 2, ((q[2] + 20 + (Math.floor((q[1] + 20) / 4) & 1) * 2) % 4) - 2) < 0.95 ? DOTS : null)), g: 'бант' }); out.push({ ...ell(at(k, chest, [1.2, 0, 0]), chest, [2.6, 2.6, 3.1], BOW), g: 'бант' }); }
  n0 = out.length;
  // ноги: дымчатые, белые носки
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, h = b.hs[i], f = p.feet[i], an: V3 = add(f, [0, 0, 1], 5 + p.tip[i] * 7), ft = basis(Math.PI / 2 + p.toe[i] + p.yaw * 0 , 0), kn = joint(h, an, 15, 14.5, add(add([0, 0, 0], hip.f, 1), hip.s, s * 0.45));
    out.push(cone(h, kn, 7.4 + fl * 0.4, 5.6, FUR, 2.5)); out.push(cone(kn, an, 5.2, 4.2, FUR, 1, (_q, _n, w) => { const d = sub(an, kn), k = dot(sub(w, kn), d) / dot(d, d); return k > 0.52 ? WHITE : Math.sin(k * 15) > 0.6 ? FUR2 : null; }));
    const pt = p.tip[i], toe = at(f, ft, [8.4 - pt * 1.5, 0, 3.4]);
    out.push(cone(add(an, ft.f, -1), toe, 4.4, 4.6, WHITE, 1.5)); for (const y of [-3.6, 0, 3.6]) out.push(ell(at(toe, ft, [2.6 - Math.abs(y) * 0.25, y, -0.2]), ft, [3.2, 2.2, 3], WHITE, 0.6));
    tag('нога' + (i ? 'П' : 'Л'));
  }
  // хвост: полосатый, с белой кистью
  const T = p.tail, tn = T.length;
  for (let i = 0; i + 1 < tn; i++) { const k = i / (tn - 1), r = (x: number) => (3.6 + Math.sin(x * 3) * 1.5) * (1 + fl * 0.22); out.push(cone(T[i], T[i + 1], r(k), r((i + 1) / (tn - 1)), k > 0.8 ? WHITE : i % 3 === 2 ? FUR2 : FUR, 2)); }
  tag('хвост');
  // руки
  for (const i of [0, 1]) {
    const el = p.elb?.[i] ?? joint(b.sh[i], p.hands[i], ARM, ARM, pole(b, i)), h = p.hands[i], g = i ? 'П' : 'Л', d = norm(sub(h, el)), st = (a: V3, c: V3): Dec => (_q, _n, w) => { const e = sub(c, a), k = dot(sub(w, a), e) / dot(e, e); return Math.sin(k * 14 + 1) > 0.62 ? FUR2 : null; };
    out.push({ ...cone(b.sh[i], el, 5.4 + fl * 0.4, 4.4, FUR, 2, st(b.sh[i], el)), g: 'плечо' + g });
    out.push({ ...cone(mixV(el, h, 0.04), mixV(el, h, 0.72), 4.4, 3.8, FUR, 2, st(el, h)), g: 'рука' + g });
    const c0 = mixV(el, h, 0.7), c1 = mixV(el, h, 0.8); out.push({ ...cone(c0, c1, 4.9, 5.4, WHITE), g: 'рука' + g }, { ...ell(add(c1, norm(add([0, 1, 0.2], d, -d[1])), 4.6), basis(0), [1.4, 1.4, 1.4], GD), g: 'рука' + g });
    out.push(...glove(h, p.hd[i], i, p.pads[i], p.curl[i], 'лапа' + g));
  }
  // голова
  const h0 = out.length; n0 = h0;
  out.push(ell(hc, head, [HR[0] + fl * 0.6, HR[1] + fl * 0.9, HR[2] + fl * 0.6], FUR, 0, face(p)));
  const o = p.mouth, mz: Dec = (q) => (q[0] > 2 && hyp(((q[1] + 20) % 3) - 1.5, ((q[2] + 20) % 2.6) - 1.3) < 0.55 && Math.abs(q[1]) < 4.4 && q[2] < 1.6 && q[2] > -2.6 ? WHITE[0] : null);
  for (const s of [1, -1]) out.push(ell(at(hc, head, [15, s * 5, -6 + p.smile * 0.6]), head, [6.4, 6.6 + p.puff * 2.4, 5.2 + p.puff], WHITE, 1.2, mz));
  out.push(ell(at(hc, head, [12, 0, -11 - o * 5]), head, [6, 6.6, 4], WHITE, 1.5, (q) => (o < 0.06 && q[2] > 2 && q[0] > 0 && Math.abs(q[1]) < 6 ? LIP : null)));
  if (o < 0.3 && p.smile > 0.6) for (const s of [1, -1]) out.push(cone(at(hc, head, [17.2, s * 9.4, -8.2 + p.smile]), at(hc, head, [15.4, s * 12.4, -5.6 + p.smile * 1.6]), 0.8, 0.5, [LIP, LIP, LIP, LIP]));
  if (o > 0.06) out.push(ell(at(hc, head, [15.4, 0, -9.4 - o * 1.8]), head, [4.4, 4.9, 0.8 + o * 3.7], [MOUTH, MOUTH, MOUTH, MOUTH]));
  if (o > 0.1 || p.tongue > 0.05) out.push(ell(at(hc, head, [16.2 + p.tongue * 3.4, 0, -10.6 - o * 3 + p.tongue * 2.4]), head, [4.4, 3, 1.5 + p.tongue * 1.6], PINK));
  if (o > 0.25) for (const s of [1, -1]) out.push(cone(at(hc, head, [18.6, s * 3.4, -9]), at(hc, head, [18.8, s * 3.2, -12.4]), 1.1, 0.3, [W0, W0, W0, W0]));
  out.push(ell(at(hc, head, [20.6, 0, -2]), head, [2.5, 3.4, 2.3], PINK, 0));
  for (const s of [1, -1]) for (const [a, l, r] of [[-0.02, 12, 5.8], [-0.4, 14, 6.2], [-0.82, 12, 5.6]]) out.push(cone(at(hc, head, [1, s * 16 * Math.cos(a), 17 * Math.sin(a) - 1]), at(hc, head, [-1, s * (20 + l * (1 + fl * 0.14)) * Math.cos(a), (18 + l) * Math.sin(a) - 2]), r, 0.8, a < -0.3 ? WHITE : FUR, 2));
  // брови
  for (const i of [0, 1]) { const s = i ? -1 : 1, z = 9.8 + (i ? p.brR : p.brL) * 3.4, A = p.brA * 2.6; out.push(cone(at(hc, head, [17.4 - Math.max(0, z - 9) * 0.5, s * 4.6, z - A]), at(hc, head, [14.2 - Math.max(0, z - 9) * 0.55, s * 12.6, z + A + 1.4]), 1.7, 1, FUR2, 0)); }
  for (const y of [-7, 7]) for (const k of [0, 1]) out.push(cone(at(hc, head, [2 - k * 5, y * (1 + k * 0.3), 14]), at(hc, head, [4 - k * 5, y * (1.3 + k * 0.5), 19.6 + fl]), 3.4, 0.6, FUR, 1.5));
  tag('голова');
  // монокль: на шнурке, выпадает от удивления
  if (p.mono < 0.5) { const m = basis(-0.44, 0.04, 0, head), c = at(hc, head, [17.9, -10.6, 0.9]); out.push(...ring(c, m, 8.4, 0.9, 16, GD, 'монокль')); }
  for (const i of [0, 1]) { const m = earM(b, p, i), c = at(hc, head, [-3, i ? -14.6 : 14.6, 11]), g = i ? 'ухоП' : 'ухоЛ'; out.push({ ...shape(c, m, EL + 4, earFn(EL, EW), FUR, (q) => { const k = q[2] / EL, w = EW * Math.pow(Math.max(0, 1 - k), 0.62); return q[0] + (q[1] * q[1]) / 26 - 1 > 0.5 && k > 0.02 && k < 0.84 && Math.abs(q[1]) < w - 2.6 ? PINK : k > 0.8 ? FUR2 : null; }), g }); for (const y of [-2.4, 1.6]) out.push({ ...cone(at(c, m, [1.6, y * (i ? -1 : 1), 1]), at(c, m, [3.6, y * 1.6 * (i ? -1 : 1), 10]), 2, 0.4, WHITE), g }); if (!i) out.push({ ...ell(at(c, m, [1.8, 6.2, 6]), m, [1.5, 1.5, 2], GD), g }); }
  for (let i = h0; i < out.length; i++) out[i] = grow(out[i], hc, HS);
  return out;
}
/** Усы закручены колечками. */
export function whiskers(p: Pose, b: Bones): V3[][] {
  const out: V3[][] = [];
  for (const s of [1, -1]) for (const k of [0, 1]) { const W1: V3[] = [], a0 = 0.1 + k * 0.32 + p.wh * 0.25; let y = 9, z = -5.5 - k * 2.6, a = -a0; for (let j = 0; j < 17; j++) { W1.push(big(b, at(b.hc, b.head, [16 - j * 0.35, s * y, z]))); const c = j < 8 ? 0.035 : 0.42 + k * 0.05; a += c; const st = j < 8 ? 2.5 : 1.75 - (j - 8) * 0.1; y += Math.cos(a) * st; z += Math.sin(a) * st; } out.push(W1); }
  return out;
}
void dir; void h2;

/** Сдвинуть и уменьшить всё тело: piv — точка опоры, off — куда она переехала. */
export function carry(ps: Prim[], piv: V3, k: number, off: V3): Prim[] {
  const mv = (v: V3): V3 => add(v, off);
  return ps.map((p) => { const q = k === 1 ? { ...p } : grow(p, piv, k); q.c = mv(q.c); if (q.t === 1) { q.r = mv(q.r!); q.b = mv(q.b!); } if (q.dec) { const d = q.dec; q.dec = (a, n, w) => d(a, n, add(piv, sub(sub(w, off), piv), 1 / k)); } return q; });
}
