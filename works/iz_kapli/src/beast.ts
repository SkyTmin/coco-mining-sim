// Одно существо на всю историю. У каждого вида одни и те же кости, только разной длины, поэтому рыба по-настоящему перетекает в ящера, а ящер в человека.
import { add, basis, cone, cross, ell, hyp, inv, len, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type V3 } from '../engine/all';
import { APE, BLACK, BLUE, COAL, CREAM, flake, FUR, GREEN, INK, ORANGE, PINK, R, RED, SKIN, TEAL, YEL } from './paint';
type N3 = [number, number, number];
export interface Limb { x: number; z: number; y: number; a: number; b: number; heel: number; foot: number; r: N3; }
export interface Species {
  spine: N3[]; // семь позвонков от кончика хвоста до шеи: вперёд, вверх, толщина
  head: [number, number]; hr: N3; snout: N3; jaw: [number, number]; eye: [number, number, number, number];
  hind: Limb; fore: Limb; up: number; wave: number; step: number; lift: number; bob: number; look: number; // up — стоит на двух ногах, wave — извив, step — длина шага
}
const L = (x: number, z: number, y: number, a: number, b: number, heel: number, foot: number, r: N3): Limb => ({ x, z, y, a, b, heel, foot, r });
export const S: Record<string, Species> = {
  червь: { spine: [[-56, 70, 2.5], [-39, 70, 6], [-22, 71, 8], [-5, 71, 9], [11, 71, 9.5], [26, 71, 9.5], [38, 71, 9]], head: [48, 72], hr: [10, 9, 9.5], snout: [3, 6, 0], jaw: [3, 4], eye: [4, 7, 3, 2.6], hind: L(-20, 66, 5, 2, 2, 0, 2, [2, 1.5, 1.5]), fore: L(20, 66, 5, 2, 2, 0, 2, [2, 1.5, 1.5]), up: 0, wave: 8, step: 30, lift: 0, bob: 0, look: 0.25 },
  рыба: { spine: [[-62, 72, 3], [-47, 72, 5], [-30, 73, 11], [-11, 74, 18], [9, 74, 21], [26, 74, 20], [38, 74, 17]], head: [48, 74], hr: [17, 12, 15], snout: [9, 7, -2], jaw: [8, 5], eye: [5, 10, 4, 5.4], hind: L(-14, 60, 6, 4, 4, 0, 3, [3, 2, 2]), fore: L(22, 62, 13, 7, 7, 0, 6, [4, 3, 2.4]), up: 0, wave: 6, step: 40, lift: 0, bob: 0, look: 0.3 },
  ходун: { spine: [[-92, 13, 2.5], [-68, 15, 5], [-44, 18, 9], [-18, 21, 14], [4, 22, 16], [25, 22, 15], [42, 24, 12]], head: [58, 27], hr: [16, 13, 9], snout: [15, 8, -1], jaw: [15, 5], eye: [0, 7, 8, 4.4], hind: L(-20, 18, 12, 11, 10, 2, 8, [5.5, 4, 3]), fore: L(26, 18, 13, 12, 11, 2, 9, [6, 4.5, 3.4]), up: 0, wave: 7, step: 26, lift: 7, bob: 1.5, look: 0.3 },
  рекс: { spine: [[-104, 92, 2.5], [-76, 88, 7], [-46, 86, 14], [-14, 85, 23], [10, 88, 25], [33, 96, 19], [48, 110, 14]], head: [62, 124], hr: [19, 13, 14], snout: [23, 9.5, -3], jaw: [22, 6], eye: [2, 10, 7, 5.6], hind: L(-8, 82, 15, 36, 36, 22, 17, [15, 8, 5]), fore: L(36, 86, 14, 11, 10, 0, 5, [4.5, 3, 2.4]), up: 0.55, wave: 5, step: 52, lift: 15, bob: 3, look: 0.4 },
  мышь: { spine: [[-84, 22, 1.4], [-64, 14, 1.8], [-44, 16, 3], [-20, 24, 17], [2, 27, 20], [20, 27, 17], [30, 30, 13]], head: [43, 36], hr: [16, 13, 13], snout: [15, 5.5, -3], jaw: [9, 3], eye: [4, 9.5, 4, 4.6], hind: L(-16, 17, 13, 11, 11, 5, 11, [8, 4, 2.6]), fore: L(24, 18, 9, 9, 9, 2, 6, [4, 3, 2.2]), up: 0, wave: 2, step: 24, lift: 6, bob: 1.6, look: 0.35 },
  обезьяна: { spine: [[-32, 46, 5], [-31, 47, 8], [-29, 48, 13], [-23, 51, 20], [-3, 60, 21], [16, 73, 22], [26, 86, 14]], head: [36, 97], hr: [15, 14, 15.5], snout: [8, 9, -5], jaw: [8, 7], eye: [10, 6, 3.5, 3.4], hind: L(-20, 46, 13, 23, 23, 3, 15, [11, 7, 5]), fore: L(17, 76, 21, 34, 34, 3, 9, [9, 7, 6]), up: 0, wave: 0, step: 34, lift: 8, bob: 2, look: 0.45 },
  человек: { spine: [[-1, 66, 9], [-1, 67, 10], [0, 68, 12], [0, 70, 15], [1, 86, 15], [2, 102, 16], [4, 118, 7]], head: [8, 137], hr: [17, 16, 18], snout: [5, 4.2, -3], jaw: [4, 6], eye: [13, 7, 1, 4.3], hind: L(0, 66, 8.5, 31, 30.5, 3, 16, [10, 7.5, 5.5]), fore: L(2, 106, 18, 24, 23, 0, 4, [7, 5.8, 4.6]), up: 1, wave: 0, step: 40, lift: 9, bob: 2, look: 0.5 },
  // если метеорит промахнулся: ящер распрямился и тоже дошёл до мольберта
  ящер: { spine: [[-76, 58, 2.5], [-54, 56, 6], [-32, 60, 11], [-8, 70, 18], [2, 88, 19], [8, 106, 17], [12, 122, 11]], head: [19, 136], hr: [17, 13, 14], snout: [18, 9, -3], jaw: [17, 6], eye: [2, 10, 6, 5], hind: L(-4, 68, 12, 31, 31, 14, 17, [12, 7, 5]), fore: L(8, 106, 17, 22, 21, 0, 4, [6, 5, 4]), up: 1, wave: 3, step: 40, lift: 10, bob: 2, look: 0.45 },
};
const mixN = <T extends number[]>(a: T, b: T, t: number) => a.map((v, i) => mix(v, b[i], t)) as T;
const mixL = (a: Limb, b: Limb, t: number): Limb => ({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), y: mix(a.y, b.y, t), a: mix(a.a, b.a, t), b: mix(a.b, b.b, t), heel: mix(a.heel, b.heel, t), foot: mix(a.foot, b.foot, t), r: mixN(a.r, b.r, t) });
export const morph = (a: Species, b: Species, t: number): Species => t <= 0 ? a : t >= 1 ? b : { spine: a.spine.map((v, i) => mixN(v, b.spine[i], t)), head: mixN(a.head, b.head, t), hr: mixN(a.hr, b.hr, t), snout: mixN(a.snout, b.snout, t), jaw: mixN(a.jaw, b.jaw, t), eye: mixN(a.eye, b.eye, t), hind: mixL(a.hind, b.hind, t), fore: mixL(a.fore, b.fore, t), up: mix(a.up, b.up, t), wave: mix(a.wave, b.wave, t), step: mix(a.step, b.step, t), lift: mix(a.lift, b.lift, t), bob: mix(a.bob, b.bob, t), look: mix(a.look, b.look, t) };

/** Раскраска вида: место на теле в его осях, нормаль, часть. */
type Coat = (q: V3, n: V3, g: string) => Ramp;
const s = Math.sin, belly = (n: V3, k = -0.35) => n[2] < k;
export const COAT: Record<string, Coat> = {
  червь: (q, n) => (s(q[0] * 0.62) > 0.72 ? RED : belly(n) ? CREAM : PINK),
  рыба: (q, n, g) => g === 'хвост' || g === 'лапа' ? (s(q[2] * 0.9 + q[0] * 0.5) > 0.5 ? YEL : BLUE) : g === 'тело' && s(q[0] * 0.21 + 0.6) > 0.72 ? CREAM : belly(n, -0.5) ? YEL : ORANGE,
  ходун: (q, n) => belly(n) ? YEL : hyp(((q[0] + 200) % 17) - 8, ((q[1] * 1.3 + q[2] + 200) % 15) - 7) < 3.6 ? YEL : TEAL,
  рекс: (q, n, g) => g === 'челюсть' || (g !== 'лапа' && belly(n, -0.3)) ? YEL : g !== 'морда' && n[2] > -0.1 && s(q[0] * 0.3 + q[2] * 0.05) > 0.52 ? RED : GREEN,
  клетки: (q, n) => (n[2] < -0.3 ? TEAL : s(q[0] * 0.55) > 0.75 ? BLUE : GREEN),
  чёрный: () => NIGHT,
  мышь: (q, n, g) => g === 'хвост' || g === 'лапа' ? PINK : belly(n, -0.2) ? CREAM : FUR,
  обезьяна: (q, _n, g) => g === 'морда' || g === 'челюсть' || g === 'кисть' || (g === 'лицо') ? SKIN : g === 'тело' && q[0] > 10 && q[2] < 78 && q[0] - q[2] * 0.3 > 4 ? SKIN : APE,
  ящер: (q, n, g) => COAT.рекс(q, n, g),
  // наряды: дикарь, древний, рыцарь, художник
  дикарь: (q, _n, g) => g === 'тело' && q[2] < 112 - q[1] * 1.4 ? (hyp(((q[0] + 100) % 13) - 6, ((q[2] + q[1]) % 12) - 6) < 3 ? OCHRE : FURY) : SKIN,
  древний: (q, _n, g) => g === 'тело' ? (Math.abs(q[2] - 72) < 3 ? YEL : q[2] > 108 ? BLUE : CREAM) : SKIN,
  рыцарь: (q, _n, g) => g === 'лицо' || g === 'морда' || g === 'челюсть' ? SKIN : g === 'тело' ? (q[2] < 74 ? RED : Math.abs(q[2] - 80) < 2 ? YEL : STEEL) : STEEL,
  художник: (q, _n, g) => g === 'тело' ? (q[2] > 111 ? CREAM : q[2] < 74 ? COALY : hyp(((q[0] * 1.2 + q[1] * 0.8 + 90) % 19) - 9, ((q[2] + 3) % 17) - 8) < 2.7 ? [RED, YEL, GREEN][Math.floor(Math.abs(q[2]) / 17) % 3] : SMOCK) : g === 'плечо' || g === 'рука' ? SMOCK : g === 'бедро' || g === 'голень' ? COALY : g === 'лапа' ? SHOE : SKIN,
};
const NIGHT = R('#07050c', '#0b0812', '#120e1e', '#1c1630', '#322850');
const FURY = R('#9c3a20', '#d86a20', '#f89c34', '#ffd070', '#fff0c0'), OCHRE = R('#3a1430', '#5c2030', '#7c3030', '#9c4838', '#c08060'), STEEL = R('#30386c', '#5c6ca4', '#98acd4', '#d8e8fc', '#ffffff'), SMOCK = R('#1c2474', '#2c48b4', '#4478e4', '#80b4fc', '#dcf0ff'), COALY = R('#1c1636', '#30264c', '#483a68', '#64548c', '#8c7cb4'), SHOE = R('#40142c', '#702434', '#a03c3c', '#d06c54', '#ffb890');

export interface Pose {
  sp: Species; coat: [string, string, number]; x: number; z: number; yaw: number; ph: number; go: number; // go — насколько он идёт
  jaw: number; nod: number; turn: number; lid: number; look: [number, number]; grow: number; // turn — голова к нам, nod — вверх
  hand?: V3 | null; hand2?: V3 | null; hk?: [number, number]; tip?: V3; gear: [string, number][]; swim: number; tail: number; crouch: number;
}
const seg = (a: V3, b: V3, k: number) => mixV(a, b, k);
/** Колено или локоть: точка на расстоянии a от начала и b от конца, выгиб к side. */
function bend(p: V3, q: V3, a: number, b: number, side: V3): V3 { const d = sub(q, p), l = Math.min(len(d), a + b - 0.1) || 1, n = norm(d), c = Math.max(-a, Math.min(a, (a * a - b * b + l * l) / (2 * l))), o = add(side, n, -(side[0] * n[0] + side[1] * n[1] + side[2] * n[2])); return add(add(p, n, c), norm(o), Math.sqrt(Math.max(0, a * a - c * c))); }
export interface Built { feet: V3[]; prims: Prim[]; head: V3; hm: M3; hands: V3[]; mouth: V3; eyes: V3[] }
export function beast(P: Pose): Built {
  const { sp } = P, G = P.grow, B = basis(P.yaw), O: V3 = [P.x, 0, P.z], out: Prim[] = [];
  const bob = Math.cos(P.ph * 4 * Math.PI) * sp.bob * P.go - P.crouch;
  /** Точка тела → мир. На земле рост идёт от подошв. */
  const w = (x: number, y: number, z: number): V3 => add(O, add(add(add([0, 0, 0], B.f, x * G), B.s, y * G), B.u, z * G));
  const loc = (p: V3): V3 => { const q = inv(B, sub(p, O)); return [q[0] / G, q[1] / G, q[2] / G]; };
  const [ca, cb, ct] = P.coat, dec = (g: string): Dec => (_q, n, p) => { const q = loc(p), m = inv(B, n); return COAT[ct > 0 && flake(q[0] + q[1] * 0.4, q[2] + q[1] * 0.3) < ct ? cb : ca](q, m, g); };
  // позвоночник: в воде бьёт волной от хвоста, на суше хвост отмахивает шагам
  const sw = P.swim, pts = sp.spine.map(([x, z], i): V3 => { const k = (6 - i) / 6, a = sp.wave * (sw ? 0.25 + k * k * 1.5 : k * k * 1.4), y = a * Math.sin(P.ph * 2 * Math.PI - (sw ? k * 3.6 : k * 1.4)); return w(x, y, z + bob * (1 - k * 0.6) + (1 - sw) * P.tail * k * k * 10); });
  const rr = sp.spine.map((v) => v[2] * G);
  for (let i = 0; i < 6; i++) out.push(...part(i < 2 ? 'хвост' : 'тело', [cone(pts[i], pts[i + 1], rr[i], rr[i + 1], FUR, 5 * G, dec(i < 2 ? 'хвост' : 'тело'))]));
  // голова
  const hy = (sw ? Math.sin(P.ph * 2 * Math.PI + 0.6) * -0.1 : 0) + sp.look * 0.4 + P.turn, hm = basis(hy, P.nod, 0, B), hc0 = w(sp.head[0], 0, sp.head[1] + bob), hc = add(hc0, hm.u, P.nod * 6 * G), at2 = (x: number, y: number, z: number): V3 => add(add(add(hc, hm.f, x * G), hm.s, y * G), hm.u, z * G);
  out.push(...part('тело', [cone(pts[6], add(hc, hm.f, -3 * G), rr[6], Math.min(rr[6], sp.hr[2] * G * 0.8), FUR, 5 * G, dec('тело'))]));
  const lz = (g: string): Dec => (_q, n, p) => { const q = inv(hm, sub(p, hc)); if (g === 'голова' && q[0] / G > sp.hr[0] * 0.42 && Math.abs(q[2] / G + 1) < sp.hr[2] * 0.72) return dec('лицо')(_q, n, p); return dec(g)(_q, n, p); };
  const sn = sp.snout, ja = P.jaw * 0.75;
  const head = [ell(hc, hm, [sp.hr[0] * G, sp.hr[1] * G, sp.hr[2] * G], FUR, 4 * G, lz('голова')), cone(at2(sp.hr[0] * 0.45, 0, sn[2]), at2(sp.hr[0] * 0.8 + sn[0], 0, sn[2] - 1), sp.hr[1] * 0.72 * G, sn[1] * G, FUR, 5 * G, dec('морда'))];
  const jx = Math.cos(ja), jz = -Math.sin(ja), j0 = at2(sp.hr[0] * 0.15, 0, -sp.hr[2] * 0.5), j1 = add(add(j0, hm.f, (sp.hr[0] * 0.55 + sp.jaw[0]) * jx * G), hm.u, ((sp.hr[0] * 0.55 + sp.jaw[0]) * jz - 1.5) * G);
  head.push(cone(j0, j1, sp.jaw[1] * 1.15 * G, sp.jaw[1] * G * 0.85, FUR, 1.5 * G, dec('челюсть')));
  out.push(...part('голова', head));
  const mouth = mixV(j1, at2(sp.hr[0] * 0.8 + sn[0], 0, sn[2] - sn[1] * 0.6), 0.5);
  if (P.jaw > 0.12) out.push(...part('голова', [cone(at2(sp.hr[0] * 0.3, 0, -sp.hr[2] * 0.35), mixV(j1, mouth, 0.75), sp.hr[1] * 0.5 * G, sn[1] * 0.6 * G, MAW, 0)]));
  const [ex, ey, ez, er] = sp.eye, eyes: V3[] = [];
  if (er > 0.5) for (const e of [1, -1]) {
    const c = at2(ex, e * ey, ez), em = basis(e * (sp.up > 0.8 && sn[0] < 9 ? 0.35 : 0.85), 0, 0, hm), rad = er * G; eyes.push(c);
    const ed: Dec = (q) => { const u = q[1] / rad - P.look[0] * 0.35, v = q[2] / rad - P.look[1] * 0.4; if (q[2] / rad > 1.05 - P.lid * 2.1) return dec('веко')(q, em.f, c); if (hyp(u + 0.22, v - 0.24) < 0.24) return CREAM; return hyp(u, v) < 0.62 ? PUP : CREAM; };
    out.push(...part('глаз', [ell(c, em, [rad * 0.75, rad, rad], CREAM, 0, ed)]));
  }
  // лапы: задние несут, передние у двуногих свободны
  const hands: V3[] = [], feet: V3[] = []; const wk = P.go;
  const limb = (l: Limb, i: number, fore: boolean) => {
    const e = i ? -1 : 1, near = fore ? 0.5 : 0, ph = ((P.ph + (i ? 0.5 : 0) + near * (sp.up > 0.4 ? 1 : 0.55)) % 1 + 1) % 1, root = w(l.x, e * l.y, l.z + bob), r = l.r;
    const stance = ph < 0.62, k = stance ? ph / 0.62 : (ph - 0.62) / 0.38, ek = k * k * (3 - 2 * k), fx = (stance ? 0.5 - k : -0.5 + ek) * sp.step * wk, fz = stance ? 0 : Math.sin(Math.PI * k) * sp.lift * wk;
    let foot = w(l.x + fx + (fore ? 2 : 0), e * l.y * (fore ? 1.1 : 0.95), Math.max(r[2], 1) + fz);
    if (sw > 0) foot = seg(foot, w(l.x - (l.a + l.b) * 0.55, e * (l.y + (l.a + l.b) * 0.55), l.z - (l.a + l.b) * (0.5 + 0.35 * Math.sin(P.ph * 2 * Math.PI + (fore ? 1 : 0)))), sw);
    if (fore && sp.up > 0) { const sz = Math.sin((P.ph + (i ? 0.5 : 0) + 0.5) * 2 * Math.PI) * wk, tiny = sp.up < 0.8, h: V3 = tiny ? w(l.x + l.a * 0.8, e * l.y * 0.8, l.z - l.a * 1.1 + sz * 2 + bob) : w(l.x + 5 + sz * 14, e * (l.y + 4), l.z - (l.a + l.b) * 0.93 + Math.abs(sz) * 3 + bob); foot = seg(foot, h, Math.min(1, sp.up * 1.8)); }
    if (!fore) feet[i] = foot; const free = fore ? (i ? P.hand2 : P.hand) : null; if (free) foot = seg(foot, free, P.hk?.[i] ?? 1);
    const roll = !fore && !stance ? Math.sin(Math.PI * k) * 0.5 : 0, heel = l.heel * G, an = fore ? foot : add(add(foot, B.f, -heel * (0.35 + roll * 0.6)), B.u, heel * (1 + roll * 0.4)), side: V3 = fore ? add(add([0, 0, 0], B.f, sp.up > 0.8 ? -0.7 : -1), add([0, 0, sp.up > 0.8 ? -0.7 : 0.1], B.s, e * 0.5), 1) : add([0, 0, 0.15], B.f, 1), kn = bend(root, an, l.a * G, l.b * G, side), g = fore ? ['плечо', 'рука'] : ['бедро', 'голень'];
    const reach = len(sub(an, root)), L2 = (l.a + l.b) * G - 0.1, end = reach > L2 ? add(root, norm(sub(an, root)), L2) : an;
    out.push(...part(g[0] + i, [cone(root, kn, r[0] * G, r[1] * G, FUR, 4 * G, dec(g[0]))]), ...part(g[1] + i, [cone(kn, end, r[1] * G, r[2] * G, FUR, 1.5 * G, dec(g[1]))]));
    if (!fore) { if (heel > 6 * G) out.push(...part(g[1] + i, [cone(end, foot, r[2] * G, r[2] * 0.85 * G, FUR, 1 * G, dec(g[1]))])); out.push(...part('лапа' + i, [cone(add(heel > 6 * G ? foot : add(end, B.u, -heel - 0.5), B.f, heel > 6 * G ? 0 : -2 * G), add(add(foot, B.f, l.foot * G), B.u, -0.5 * G - fz * roll * 0.4), r[2] * 0.95 * G, r[2] * 0.75 * G, FUR, 1.5 * G, dec('лапа'))])); }
    else { const d = norm(sub(end, kn)), tip = add(end, sp.up > 0.8 ? norm(add(d, B.f, 0.3)) : add([0, 0, -0.1], B.f, 1), l.foot * G); out.push(...part('лапа' + i, [cone(end, tip, r[2] * 1.1 * G, r[2] * 0.85 * G, FUR, 1 * G, dec(sp.up > 0.8 || sp.step === 34 ? 'кисть' : 'лапа'))])); hands[i] = tip; }
  };
  for (const i of [0, 1]) { limb(sp.hind, i, false); limb(sp.fore, i, true); }
  // то, что отрастает: плавники, зубы, уши, шапки
  for (const [name, k] of P.gear) if (k > 0.02) out.push(...GEAR[name]({ k, G, w, at: at2, hm, B, sp, pts, rr, P, bob, hands, dec, jaw: [j0, j1] }));
  return { feet, prims: out, head: hc, hm, hands, mouth, eyes };
}
const MAW = R('#3c0c2c', '#6c1434', '#9c2038', '#c43c44'), PUP = R('#0b0812', '#0b0812', '#140e20', '#241a34');
interface Ctx { k: number; G: number; w: (x: number, y: number, z: number) => V3; at: (x: number, y: number, z: number) => V3; hm: M3; B: M3; sp: Species; pts: V3[]; rr: number[]; P: Pose; bob: number; hands: V3[]; dec: (g: string) => Dec; jaw: [V3, V3] }
/** Плоский лист: плавник, ухо, поле шляпы. */
const leaf = (c: V3, m: M3, r: V3, mat: Ramp, k = 0, dec?: Dec) => ell(c, m, r, mat, k, dec);
const tri = (a: V3, b: V3, r: number, mat: Ramp) => cone(a, b, r, 0.4, mat, 0);
const GEAR: Record<string, (c: Ctx) => Prim[]> = {
  плавники: ({ k, G, pts, B, P, w, sp }) => {
    const sw = Math.sin(P.ph * 2 * Math.PI - 4.4) * 0.6, t = basis(sw, 0, 0, B), fin: Dec = (q) => (Math.abs(((q[0] * 0.5 + q[2] + 60) % 5) - 2.5) < 0.9 ? YEL : BLUE), o: Prim[] = [];
    for (const e of [1, -1]) { const m = basis(0, 0, 0, t), f = norm(add(add([0, 0, 0], m.f, -0.75), m.u, e * 0.8)), c = add(pts[0], f, 12 * k * G); o.push(leaf(c, { f, s: m.s, u: cross(f, m.s) }, [16 * k * G, 2 * G, 7 * k * G], BLUE, 2, fin)); }
    const top = w(2, 0, sp.spine[4][1] + sp.spine[4][2] + 5 * k); o.push(leaf(top, basis(0, -0.5, 0, B), [17 * k * G, 1.8 * G, 11 * k * G], BLUE, 2, fin)); return part('плавник', o);
  },
  зубы: ({ k, G, at, sp, jaw }) => { const o: Prim[] = [], a = sp.hr[0], n = sp.snout; for (let i = 0; i < 5; i++) for (const e of [1, -1]) { const x = a * 0.75 + (i / 4) * n[0], y = e * mix(sp.hr[1] * 0.66, n[1] * 0.72, i / 4); o.push(tri(at(x, y, n[2] - n[1] * 0.55), at(x + 0.5, y, n[2] - n[1] * 0.55 - 6 * k), 1.7 * k * G, CREAM)); if (i < 4) { const p = mixV(jaw[0], jaw[1], 0.5 + i * 0.15), u = at(0, 1, 0), v = at(0, 0, 0), z = at(0, 0, 1), q = add(p, sub(u, v), e * sp.jaw[1] * 0.7); o.push(tri(add(q, sub(z, v), 3), add(q, sub(z, v), 3 + 4 * k), 1.4 * k * G, CREAM)); } } return part('зубы', o); },
  гребень: ({ k, G, sp, w, bob, at }) => { const o: Prim[] = [], sk = sp.spine; for (let i = 0; i < 11; i++) { const t = 0.7 + (i / 10) * 5.1, a = Math.floor(t), f = t - a, x = mix(sk[a][0], sk[a + 1][0], f), z = mix(sk[a][1], sk[a + 1][1], f), r = mix(sk[a][2], sk[a + 1][2], f), dx = sk[a + 1][0] - sk[a][0], dz = sk[a + 1][1] - sk[a][1], l = hyp(dx, dz) || 1, nx = -dz / l, nz = dx / l, h = (5 + 4 * Math.sin((i / 10) * 3.1)) * k; o.push(tri(w(x + nx * (r - 1), 0, z + nz * (r - 1) + bob), w(x + nx * (r + h) - 2, 0, z + nz * (r + h) + bob), 3.4 * k * G, RED)); } for (const e of [1, -1]) o.push(tri(at(sp.eye[0] + 1, e * 8, sp.hr[2] * 0.8), at(sp.eye[0] - 3, e * 9, sp.hr[2] * 0.8 + 6 * k), 3 * k * G, RED)); return part('гребень', o); },
  уши: ({ k, G, at, hm }) => part('уши', [1, -1].flatMap((e) => { const m = basis(e * 0.5, 0.1, e * -0.25, hm); return [leaf(at(-4, e * 11, 13), m, [2.6 * G, 9.5 * k * G, 11 * k * G], FUR, 1.5, (q) => (q[0] > 0.4 && hyp(q[1], q[2]) < 7.5 * k * G ? PINK : null))]; })),
  усы: ({ k, G, at, sp }) => { const x = sp.hr[0] * 0.8 + sp.snout[0]; return part('усы', [...[1, -1].flatMap((e) => [0.35, 0, -0.35].map((a) => cone(at(x - 3, e * 4, -3), at(x - 5, e * (4 + 15 * k), -3 + a * 15), 0.55, 0.45, CREAM))), ell(at(x + sp.snout[1] * 0.8, 0, -2.5), basis(0), [2.6 * k * G, 3 * k * G, 2.6 * k * G], RED)]); },
  ушки: ({ k, G, at, hm }) => part('уши', [1, -1].map((e) => leaf(at(0, e * 14, 0), basis(e * 0.9, 0, 0, hm), [2 * G, 4.5 * k * G, 5.5 * k * G], SKIN, 1))),
  // волосы и шапки
  лохмы: ({ k, G, at }) => part('волосы', [ell(at(-3, 0, 5), basis(0), [18.5 * k * G, 18.5 * k * G, 17.5 * k * G], HAIR, 3), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = -0.6 + i * 0.52; return cone(at(-2 - Math.sin(a) * 8, Math.cos(a * 1.9) * 11, 13), at(-5 - Math.sin(a) * 19, Math.cos(a * 1.9) * 21, 15 + Math.cos(a) * 12 * k), 6.5 * k * G, 1.2 * G, HAIR, 3); })].map((p) => ((p.cuts = p.t === 0 ? [{ n: norm([1, 0, -0.55]), d: 5.5 * G }] : undefined), p))),
  борода: ({ k, G, at }) => part('волосы', [ell(at(10, 0, -16), basis(0), [8 * k * G, 11 * k * G, 11 * k * G], HAIR, 3)]),
  венок: ({ k, G, at }) => part('шапка', [ell(at(-3, 0, 6), basis(0), [17.5 * k * G, 17.5 * k * G, 15 * k * G], HAIR, 2), ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283; return ell(at(Math.cos(a) * 17 - 1, Math.sin(a) * 17, 10 + (i % 2) * 2), basis(a + 0.8, 0.5), [5 * k * G, 2 * G, 2.6 * k * G], GREEN); })].map((p, i) => (i || (p.cuts = [{ n: norm([1, 0, -0.45]), d: 6 * G }]), p))),
  шлем: ({ k, G, at, hm }) => part('шапка', [ell(at(-1, 0, 3), hm, [20.5 * k * G, 19.5 * k * G, 20.5 * k * G], STEEL, 0, (q) => (Math.abs(q[1]) < 1.6 && q[2] > 0 ? YEL : null)), cone(at(-3, 0, 22), at(-10, 0, 32 * k), 3.5 * k, 5 * k, RED, 2), cone(at(-10, 0, 32 * k), at(-25, 0, 26 * k), 5 * k, 1.5, RED, 3)].map((p, i) => (i || (p.cuts = [{ n: norm([1, 0, -0.75]), d: 8 * G }]), p))),
  берет: ({ k, G, at, hm, sp }) => { const z = sp.hr[2]; return part('шапка', [ell(at(-3, -2, z * 0.86), basis(0, 0.12, -0.22, hm), [20 * k * G, 20 * k * G, 7 * k * G], RED, 0), cone(at(-5, -4, z * 0.86 + 6), at(-6, -5, z * 0.86 + 10 * k), 1.6 * G, 1.2 * G, RED, 1)]); },
  виски: ({ k, G, at }) => part('волосы', [ell(at(-4, 0, 2), basis(0), [17.3 * k * G, 17 * k * G, 16 * k * G], HAIR, 0)].map((p) => ((p.cuts = [{ n: [1, 0, 0], d: 5 * G }]), p))),
  усики: ({ k, G, at, sp }) => { const x = sp.hr[0] * 0.8 + sp.snout[0] - 0.5; return part('волосы', [1, -1].flatMap((e) => [cone(at(x, e * 1, sp.snout[2] - 4), at(x - 2, e * 8 * k, sp.snout[2] - 5), 1.9 * G, 1.4 * G, HAIR, 1), cone(at(x - 2, e * 8 * k, sp.snout[2] - 5), at(x - 3, e * 11 * k, sp.snout[2] - 1.5), 1.4 * G, 0.7, HAIR, 1)])); },
  шкура: ({ k, G, w, bob, dec }) => part('тело', [cone(w(0, 0, 74 + bob), w(1, 0, 52 + bob), 14 * k * G, 16.5 * k * G, OCHRE, 3, dec('тело'))]),
  подол: ({ k, G, w, bob, dec }) => part('тело', [cone(w(0, 0, 74 + bob), w(1, 0, 44 + bob), 14 * k * G, 17 * k * G, CREAM, 3, dec('тело'))]),
  факел: ({ k, hands, P }) => { const a = hands[0], f = Math.sin(P.ph * 31) * 1.5; return part('вещь', [cone(add(a, [0, 0, -13 * k]), add(a, [1, 0, 25 * k]), 2.2, 3, OCHRE), ell(add(a, [1, 0, 33 * k]), basis(0), [6.5 * k, 6.5 * k, 10 * k], ORANGE, 0), cone(add(a, [1, 0, 34 * k]), add(a, [f - 3, 0, 49 * k + f]), 5 * k, 0.8, YEL, 5)].map((p, i) => (i && ((p.flat = true), (p.noShadow = true)), p))); },
  меч: ({ k, hands, B }) => { const a = hands[0], u = norm(add(add([0, 0, 1], B.f, 0.25), B.s, 0.1)); return part('вещь', [cone(add(a, u, -8 * k), add(a, u, 8 * k), 2, 2, OCHRE), cone(add(add(a, u, 8 * k), B.f, -9 * k), add(add(a, u, 8 * k), B.f, 9 * k), 2.2, 2.2, YEL), cone(add(a, u, 9 * k), add(a, u, 58 * k), 3, 1.2, STEEL)]); },
  кисть: ({ k, hands, P }) => { const a = hands[1], t = P.tip ?? add(a, [10, 0, 22]), u = norm(sub(t, a)); return part('вещь', [cone(add(a, u, -9 * k), add(a, u, 17 * k), 1.5, 1.7, YEL), cone(add(a, u, 17 * k), add(a, u, 21 * k), 2.4, 2.4, STEEL), cone(add(a, u, 21 * k), add(a, u, 27 * k), 2.8, 1, COAL, 0)]); },
  палитра: ({ k, hands, B }) => { const a = hands[0], m = basis(0.5, 0.35, 0.3, B); return part('вещь', [ell(add(a, B.f, 6), m, [13 * k, 10 * k, 1.8], FUR, 0, (q) => { for (let i = 0; i < 5; i++) if (hyp(q[0] - Math.cos(i * 1.1) * 8, q[1] - Math.sin(i * 1.1) * 6) < 2.8) return [RED, YEL, CREAM, BLUE, GREEN][i]; return null; })]); },
  шарф: ({ k, G, pts, B }) => part('шарф', [ell(add(pts[6], B.u, -5 * G), B, [10 * k * G, 10 * k * G, 4.5 * k * G], RED, 2), cone(add(add(pts[6], B.f, 7 * G), B.u, -6 * G), add(add(pts[6], B.f, 13 * G), B.u, -25 * k * G), 4 * k * G, 5 * k * G, RED, 2)]),
};
const HAIR = R('#2c1028', '#54202c', '#8c3c30', '#c06c40', '#f0b070');
void BLACK; void INK; void shape;
