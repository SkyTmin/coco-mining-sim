// Астрал: белый кот-провидец. Уши-паруса с кисточками, подведённые глаза, камень во лбу, золото, которое его не касается.
import { add, at, basis, clamp, cone, cross, dir, dot, ell, hex, hyp, inv, joint, len, mix, mixV, norm, project, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';

const R = (...h: string[]): Ramp => h.map(hex);
export const FUR = R('#4a5fc4', '#a3b4f2', '#eef0ff', '#ffffff');
const FUR2 = R('#3a4db0', '#7f93e0', '#cfd8ff', '#eef0ff');
export const NIGHT = R('#0a0d38', '#151c5e', '#24339a', '#4666dd');
export const GOLD = R('#7c3a10', '#cf7f16', '#ffc233', '#ffeb9c', '#ffffff');
export const TEAL = R('#0a4f78', '#0e9fb4', '#35efd8', '#d2fff4', '#ffffff');
export const CORAL = R('#8c1f4a', '#e2446a', '#ff8686', '#ffc8b4');
const EAR = R('#7a3a86', '#c56aa8', '#ff9fb4', '#ffd0c8');
export const INK: RGB = hex('#0a0a2c');
const WHITE: RGB = hex('#ffffff'), IR: RGB[] = ['#0b7f9a', '#17c4c4', '#5dffe2'].map(hex), MOUTH: RGB = hex('#5a1038'), CREASE: RGB = hex('#9aa6ea'), LIP: RGB = hex('#3a3f9a'), GL: RGB = hex('#ffc233'), GL2: RGB = hex('#fff2b0');

/** Всё, что меняется в позе. Углы — радианы, кисти — точки мира. */
export interface Pose {
  o: V3; yaw: number; pi: number; ro: number; feet: [V3, V3]; bend: number; lean: number; tw: number;
  hy: number; hp: number; hr: number; hz: number;
  lidL: number; lidR: number; gx: number; gy: number; pup: number; happy: number; angry: number;
  mouth: number; smile: number; tongue: number; puff: number;
  earL: number; earR: number; earB: number; // наклон ушей вбок и назад
  legs: number; // 0 — лотос, 1 — ноги врозь
  fluff: number; // шерсть дыбом
  hands: [V3, V3]; pads: [number, number]; // раскрыта ли ладонь к зрителю
  tail: V3[]; tass: [V3, V3]; torc: M3; tc: V3;
  third: number; // камень во лбу открылся глазом
  cosmos: number; // сквозь шерсть видно небо
  t: number; // секунда круга
  brace: number; elb: [V3, V3] | null; cuff: [number, number]; slip: [V3, V3]; // локти и место браслета на руке, найденные без проходов
}
export interface Bones { hip: M3; chest: M3; head: M3; cc: V3; hc: V3; sh: [V3, V3] }
export function bones(p: Pose): Bones {
  const hip = basis(p.yaw, p.pi, p.ro), chest = basis(p.tw, p.bend, p.lean, hip), cc = at(at(p.o, hip, [0, 0, 5]), chest, [0, 0, 13]);
  const head = basis(p.hy, p.hp, p.hr, chest), hc = at(at(cc, chest, [1, 0, 12]), head, [4, 0, 16 + p.hz]);
  return { hip, chest, head, cc, hc, sh: [1, -1].map((s) => at(cc, chest, [0, s * 9.5, 6])) as [V3, V3] };
}
export const HR: V3 = [18, 22, 17.5];
/** Голова крупнее тела: увеличить формы вокруг её середины. */
const HS = 1.15;
function grow(p: Prim, o: V3, k: number): Prim {
  const w = (v: V3): V3 => add(o, sub(v, o), k), q: Prim = { ...p, c: w(p.c), br: p.br * k, k: p.k * k };
  if (p.t === 1) { q.r = w(p.r!); q.b = w(p.b!); q.ra = p.ra! * k; q.rb = p.rb! * k; } else if (p.t === 0) q.r = [p.r![0] * k, p.r![1] * k, p.r![2] * k]; else { const f = p.fn!; q.fn = (x, y, z) => f(x / k, y / k, z / k) * k; }
  if (p.dec) { const d = p.dec; q.dec = (a, n, v) => d([a[0] / k, a[1] / k, a[2] / k], n, v); }
  return q;
}
const big = (b: Bones, v: V3): V3 => add(b.hc, sub(v, b.hc), HS);

/** Небо внутри шерсти: звёзды стоят на месте, а тело плывёт мимо них, как окно. */
const h2 = (x: number, y: number) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const COS: RGB[] = ['#0c0a3a', '#1d1272', '#43179a', '#8a22a8', '#e0407e'].map(hex);
export function cosmos(p: V3, t: number): RGB {
  const q = project(p), x = Math.floor(q[0]), y = Math.floor(q[1]), a = h2(x, y);
  if (a > 0.985) return a > 0.994 || Math.sin(t * Math.PI + a * 900) > 0 ? WHITE : GL2;
  if (h2(x >> 1, y >> 1) > 0.992) return GL;
  const w = Math.sin(x * 0.045 + y * 0.03) + Math.sin(x * 0.021 - y * 0.06 + 2) + Math.sin(y * 0.05 + Math.sin(x * 0.05) * 1.6);
  const v = (w + 3) / 6 * 4.6 + (((x & 1) * 2 + (y & 1) * 3) % 4) / 4 - 0.5;
  return COS[clamp(Math.floor(v), 0, 4)];
}

function face(p: Pose): Dec {
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2];
    if (x < 0.02) return null;
    const l = hyp(x, y, z) || 1, a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1)), aa = Math.abs(a), sg = a > 0 ? 1 : -1;
    // золотые дуги над бровями и линия от камня к носу
    if (p.cosmos < 0.5) {
      if (e > 0.42 && Math.abs(aa - 0.16 - (e - 0.42) * 0.5) < 0.035 && e < 1.05) return GL;
      if (e > 0.6 && Math.abs(aa - 0.42 - (e - 0.6) * 0.35) < 0.035 && e < 0.98) return GL;
    }
    const lid = sg > 0 ? p.lidL : p.lidR;
    const u = (aa - 0.5) / 0.37, v = (e - 0.02 - u * 0.09) / 0.36;
    if (u < -1.35 || u > 2.3) return null;
    // стрелка к виску
    if (u > 0.8 && Math.abs(v - 0.1 - (u - 0.8) * 0.42) < 0.17 * (2.3 - u) / 1.5) return INK;
    if (Math.abs(v) > 1.4) return null;
    if (p.happy > 0.5) return Math.abs(u) < 1.08 && Math.abs(v - 0.42 + u * u * 0.8) < 0.2 ? INK : null;
    const w = 1 - u * u, top = w > 0 ? Math.pow(w, 0.55) : -1, bot = w > 0 ? -Math.pow(w, 0.8) * 0.82 : 1;
    const cut = mix(1.02, -0.62, clamp(lid)) + u * (p.angry * 0.45 - 0.16) - Math.max(0, p.angry) * 0.18, t2 = Math.min(top, cut);
    if (lid > 0.82) { const c = -0.38 + u * u * 0.4; return Math.abs(u) < 1.1 && Math.abs(v - c) < 0.17 ? INK : null; }
    if (w <= 0) return hyp(u * 0.9, v) < 1.12 && Math.abs(v) < 0.3 ? INK : null;
    if (v > t2 + 0.2 || v < bot - 0.17) return v > t2 && v < top && lid > 0.12 ? (v < t2 + 0.42 ? FUR2 : null) : null;
    if (v > t2 || v < bot) return INK;
    // радужка во весь глаз, щель-зрачок
    const iu = u * sg - p.gx * 0.5, iv = v - p.gy * 0.32 + 0.02, pw = 0.13 + p.pup * 0.5, ph = 0.62 + p.pup * 0.14;
    if (hyp(iu + 0.24 + p.pup * 0.08, (iv - 0.34) * 0.9) < 0.18) return WHITE;
    if (hyp(iu - 0.3 - p.pup * 0.1, (iv + 0.34)) < 0.09) return WHITE;
    if (hyp(iu / pw, iv / ph) < 1) return INK;
    if (v > t2 - 0.24) return IR[0];
    return iv < -0.3 ? IR[2] : IR[1];
  };
}
/** Ухо-парус: треугольная пластина, чуть вогнутая. */
const earFn = (L: number, Wd: number) => (f: number, s: number, u: number): number => {
  const k = clamp(u / L), w = Wd * Math.pow(1 - k, 0.72) + 0.4, dep = 2.1 * (1 - k * 0.55), c = f + (s * s) / 34 - 1;
  return Math.max(Math.abs(s) - w, Math.abs(c) - dep, -u - 4, u - L) * 0.62;
};
const EL = 36, EW = 10.5;
export const crystal = (c: V3, m: M3, r: number, g = 'кристалл'): Prim => ({ ...shape(c, m, r * 1.9, (x, y, z) => (Math.abs(x) + Math.abs(y) + Math.abs(z) * 0.58 - r) * 0.6, TEAL), g });
export function ring(c: V3, m: M3, r: number, w: number, n: number, mat: Ramp, g: string): Prim[] {
  const P = Array.from({ length: n }, (_, i) => at(c, m, [Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r, 0]));
  return P.map((p, i) => ({ ...cone(p, P[(i + 1) % n], w, w, mat), g }));
}
export const tassel = (b: Bones, p: Pose, i: number): V3 => { const m = earM(b, p, i); return big(b, at(at(b.hc, b.head, [-4, i ? -13 : 13, 11]), m, [0.5, 0, EL + 1])); };
function earM(b: Bones, p: Pose, i: number): M3 { const s = i ? -1 : 1, e = i ? p.earR : p.earL; return basis(s * 0.22, 0, 0, basis(0, 0.1 + p.earB, s * -(0.2 + e), b.head)); }
/** Кости руки: плечо, локоть, кисть. */
export const pole = (b: Bones, i: number): V3 => add(add([0, 0, -0.8], b.chest.s, i ? -0.75 : 0.75), b.chest.f, -0.1);
export const elbow = (b: Bones, p: Pose, i: number): V3 => joint(b.sh[i], p.hands[i], 15.5, 15.5, pole(b, i));

export function heroPrims(p: Pose, b = bones(p)): Prim[] {
  const out: Prim[] = [], { hip, chest, head, cc, hc } = b, fl = p.fluff; let n0 = 0;
  const tag = (g: string) => { while (n0 < out.length) out[n0++].g ??= g; };
  const soft: Dec = (q) => (Math.sin(q[1] * 0.9 + q[2] * 0.35) > 0.86 && q[2] < 2 ? FUR2 : null);
  // туловище: узкое, с пышной манишкой
  out.push(ell(at(p.o, hip, [0, 0, 1]), hip, [11.5 + fl, 14 + fl, 9.5 + fl], FUR, 0, soft));
  out.push(ell(cc, chest, [9.5 + fl, 11 + fl, 12.5 + fl], FUR, 5, soft));
  for (const [y, z, l] of [[0, 4, 15], [4.5, 5, 12], [-4.5, 5, 12]]) out.push(cone(at(cc, chest, [7, y, z + 2]), at(cc, chest, [12.5 + fl, y * 0.75, z - l]), 4.6, 0.8, FUR, 1.5));
  tag('тело');
  // ноги
  for (const i of [0, 1]) {
    const s = i ? -1 : 1, L = p.legs, h = at(p.o, hip, [2, s * 8, -2]);
    const an = at(p.o, hip, mixV([20, s * -7, i ? -3 : -8], p.feet[i], L)), free = joint(h, an, 19, 18, add(add(dir(hip, [1, 0, 0.35]), hip.s, s * 0.7), hip.u, 0.2)), kn = mixV(at(p.o, hip, [13, s * 23, -4]), free, L);
    const cuff: Dec = (_q, _n, w) => { const d = sub(an, kn), k = dot(sub(w, kn), d) / dot(d, d); return k < 0.18 ? FUR : k < 0.27 ? GOLD : null; };
    out.push(cone(h, kn, 8, 7, FUR, 3)); out.push(cone(kn, an, 6.4, 5, NIGHT, 0, cuff));
    const fd = norm(add(add(norm(sub(an, kn)), hip.f, 0.35), [0, 0, 1], 0.55)), toe = add(an, fd, 7.5);
    out.push(cone(an, toe, 5, 5, NIGHT, 2));
    { const sd = norm(cross(fd, hip.f)), f = add(toe, hip.f, 3.4); out.push({ ...ell(add(f, fd, -1.6), hip, [1.9, 2.6, 2.2], CORAL), g: 'нога' }); for (const y of [-3.3, 0, 3.3]) out.push({ ...ell(add(add(f, sd, y), fd, 3.4 - Math.abs(y) * 0.3), hip, [2, 1.4, 1.4], CORAL), g: 'нога' }, { ...ell(add(add(toe, sd, y * 1.05), fd, 4.2 - Math.abs(y) * 0.3), hip, [2.6, 2.1, 2.1], NIGHT, 0.8), g: 'нога' }); }
    tag('нога');
  }
  // хвост со звездой-кристаллом
  const T = p.tail, tn = T.length;
  for (let i = 0; i + 1 < tn; i++) { const k = i / (tn - 1), r = (4 + Math.sin(k * 3) * 1.8) * (1 + fl * 0.18); out.push(cone(T[i], T[i + 1], r, (4 + Math.sin(((i + 1) / (tn - 1)) * 3) * 1.8) * (1 + fl * 0.18), k > 0.62 ? NIGHT : FUR, 2)); }
  tag('хвост');
  { const d = norm(sub(T[tn - 1], T[tn - 2])), s = norm(cross(d, [0.3, 1, 0.1])); out.push(crystal(add(T[tn - 1], d, 10), { f: s, s: cross(d, s), u: d }, 5.4, 'хвост')); out.push({ ...cone(add(T[tn - 1], d, 1), add(T[tn - 1], d, 4), 5.2, 5, GOLD), g: 'хвост' }); }
  // руки: белое плечо, ночная перчатка, браслеты висят в воздухе
  for (const i of [0, 1]) {
    const el = p.elb?.[i] ?? elbow(b, p, i), h = p.hands[i], g = i ? 'П' : 'Л', d = norm(sub(h, el));
    out.push({ ...cone(b.sh[i], el, 5.6 + fl * 0.5, 4.8 + fl * 0.5, FUR, 2), g: 'плечо' + g });
    out.push({ ...cone(mixV(el, h, 0.08), mixV(el, h, 0.8), 4.7, 4, NIGHT, 2), g: 'рука' + g });
    const s = norm(cross(d, [0.2, 0.3, 1])), m: M3 = { f: s, s: cross(d, s), u: d };
    out.push(...ring(add(add(mixV(el, h, p.cuff[i]), d, p.brace), p.slip[i]), m, 6.9 - len(p.slip[i]) * 0.3, 0.95, 9, GOLD, 'браслет' + g));
    // ладонь: пальцы вперёд, подушечки видно, когда она раскрыта
    const pm: M3 = { f: d, s, u: m.s }, o = p.pads[i];
    out.push({ ...ell(h, pm, [5.4, 5, 4.4], NIGHT, 1), g: 'лапа' + g });
    for (const y of [-3.4, 0, 3.4]) out.push({ ...ell(at(h, pm, [4.8 + o * 1.4, y * (1 + o * 0.25), 0]), pm, [2.6 + o, 2, 2.4], NIGHT, 0.6), g: 'лапа' + g });
    if (o > 0.2) { const f = norm(sub([0, 600, 60], h)); out.push({ ...ell(add(add(h, f, 3.3), d, -0.4), basis(Math.atan2(f[1], f[0])), [1.9, 2.7, 2.2], CORAL), g: 'лапа' + g }); for (const y of [-3.4, 0, 3.4]) out.push({ ...ell(add(at(h, pm, [6 + o * 1.4, y * 1.2, 0]), f, 1.7), pm, [1.5, 1.2, 1.2], CORAL), g: 'лапа' + g }); }
  }
  // торквес парит вокруг шеи
  out.push(...ring(p.tc, p.torc, 13.6, 1.5, 14, GOLD, 'торквес'));
  { const c = at(p.tc, p.torc, [14.6, 0, 0]); out.push({ ...ell(c, p.torc, [2, 3.6, 3.6], GOLD), g: 'торквес' }, { ...ell(add(c, p.torc.f, 1.5), p.torc, [1.8, 2.4, 2.4], TEAL), g: 'торквес' }); }
  // голова
  const h0 = out.length;
  const fc = face(p);
  out.push(ell(hc, head, [HR[0] + fl * 0.6, HR[1] + fl * 0.8, HR[2] + fl * 0.6], FUR, 0, fc));
  const mz: Dec = (q) => (q[0] > 2.4 && hyp(q[1], q[2] - 0.6) < 4 && ((q[2] - 0.2) * 2 + q[1] * 3 + 20) % 3.2 < 0.7 && Math.abs(q[1]) > 0.6 ? CREASE : null);
  const o = p.mouth;
  for (const s of [1, -1]) out.push(ell(at(hc, head, [14.2, s * 4.6, -5.6 + p.smile * 0.5]), head, [6.4, 6.2 + p.puff * 2.4, 5 + p.puff], FUR, 1.2, mz));
  out.push(ell(at(hc, head, [11.5, 0, -10.2 - o * 4.6]), head, [6, 6.4, 3.8], FUR, 1.5, (q) => (p.mouth < 0.06 && q[2] > 2.1 && q[0] > 0 && Math.abs(q[1]) < 5.4 ? LIP : null)));
  if (o > 0.06) out.push(ell(at(hc, head, [14.6, 0, -8.6 - o * 1.6]), head, [4.4, 4.6, 0.8 + o * 3.4], [MOUTH, MOUTH, MOUTH, MOUTH]));
  if (o > 0.06 || p.tongue > 0.05) out.push(ell(at(hc, head, [15.5 + p.tongue * 3.4, 0, -9.6 - o * 2.8 + p.tongue * 2.4]), head, [4.4, 2.8, 1.5 + p.tongue * 1.6], CORAL));
  if (o > 0.3) for (const s of [1, -1]) out.push(cone(at(hc, head, [18, s * 3.2, -8.4]), at(hc, head, [18.2, s * 3, -11.4]), 1, 0.3, [WHITE, WHITE, WHITE, WHITE]));
  out.push(ell(at(hc, head, [19.8, 0, -1.8]), head, [2.4, 3.1, 2.1], CORAL, 0));
  // бакенбарды
  for (const s of [1, -1]) for (const [a, l, r] of [[-0.05, 15, 5.4], [-0.42, 16, 5.6], [-0.85, 13, 5]]) out.push(cone(at(hc, head, [1, s * 16 * Math.cos(a), 17 * Math.sin(a) - 1]), at(hc, head, [-2, s * (19 + l * (1 + fl * 0.12)) * Math.cos(a), (18 + l) * Math.sin(a) - 3]), r, 0.8, FUR, 2));
  for (const y of [-3.5, 0, 3.5]) out.push(cone(at(hc, head, [5, y, 14]), at(hc, head, [7, y * 2.2, 22 + fl - Math.abs(y)]), 3.4, 0.6, FUR, 1.5));
  tag('голова');
  // третий глаз
  { const c = at(hc, head, [15.4, 0, 9.6]), m = basis(0, 0.5, 0, head), op = p.third;
    out.push(ell(c, m, [2.6, 3.8 + op * 1.6, 4.8 + op * 0.8], GOLD));
    out.push(ell(at(c, m, [1.5, 0, 0]), m, [2.2, 2.6 + op * 1.5, 3.5 + op * 0.7], TEAL, 0, op > 0.3 ? (q) => (Math.abs(q[1]) < 0.7 + op * 0.3 && Math.abs(q[2]) < 2.6 ? INK : WHITE) : undefined)); }
  tag('камень');
  for (const i of [0, 1]) {
    const m = earM(b, p, i), c = at(hc, head, [-4, i ? -13 : 13, 11]), g = i ? 'ухоП' : 'ухоЛ';
    out.push({ ...shape(at(c, m, [0, 0, EL * 0]), m, EL + 4, earFn(EL, EW), NIGHT, (q) => { const k = q[2] / EL, w = EW * Math.pow(Math.max(0, 1 - k), 0.72); return q[0] + (q[1] * q[1]) / 34 - 1 > 0.5 && k > 0.02 && k < 0.82 && Math.abs(q[1]) < w - 2.6 ? (Math.abs(q[1] + (k * 30) % 5 - 2.5) < 0.6 && k < 0.6 ? FUR : EAR) : null; }), g });
    const tip = at(c, m, [0.5, 0, EL - 1.5]), e = add(b.hc, sub(p.tass[i], b.hc), 1 / HS), mid = add(mixV(tip, e, 0.45), [0, 0, 2.4]);
    out.push({ ...cone(tip, mid, 1.7, 1.2, NIGHT), g }, { ...cone(mid, e, 1.2, 1.9, NIGHT), g }, { ...cone(e, add(e, norm(sub(e, mid)), 3.4), 1.9, 0.4, NIGHT), g });
    out.push({ ...ell(at(c, m, [0.6, 0, EL * 0.74]), basis(0, 0, 0, m), [2.6, 3.8, 1.1], GOLD), g });
  }
  for (let i = h0; i < out.length; i++) out[i] = grow(out[i], hc, HS);
  if (p.cosmos > 0.02) { // шерсть становится небом: граница бежит снизу вверх
    const lim = mix(p.o[2] - 24, p.o[2] + 118, p.cosmos), set = new Set<Ramp>([FUR, NIGHT, FUR2, EAR]);
    for (const q of out) if (set.has(q.mat)) { const d0 = q.dec, isFace = q === out[h0]; q.dec = (a, n, w) => { const z = w[2] + Math.sin(w[0] * 0.35 + w[1] * 0.2) * 3; if (z > lim) return d0 ? d0(a, n, w) : null; if (z > lim - 2.5) return WHITE; if (isFace) { const r = d0!(a, n, w); if (r && typeof r[0] === 'number') return (r as RGB) === INK ? GL2 : (r as RGB) === WHITE ? INK : r; } const l = -(n[1] * 0.97 + n[2] * 0.12); return l > -0.32 ? GL : l > -0.45 ? COS[4] : cosmos(w, p.t); }; }
  }
  return out;
}
/** Усы: по три с каждой стороны, рисуются линиями. */
export function whiskers(p: Pose, b: Bones): V3[][] {
  const out: V3[][] = [];
  for (const s of [1, -1]) for (const k of [-1, 0, 1]) { const a = at(b.hc, b.head, [16, s * 8.5, -5 + k * 1.8]), d = at(b.hc, b.head, [12 - Math.abs(k), s * (31 + p.puff * 3), -5 + k * 5 + p.smile * 2 - p.mouth * 2]); out.push([a, add(mixV(a, d, 0.55), [0, 0, 1.6]), d].map((v) => big(b, v as V3))); }
  return out;
}
void inv; void dir; void len;
