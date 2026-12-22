// Сфинкс: львиное тело, лицо фараона, повадки кота. Камень и краска — одно тело: краска расходится от головы чешуйками, матовая, со сколами.
import { add, at, basis, clamp, cone, cross, dir, dot, ell, hex, hyp, inv, joint, len, mix, mixV, norm, part, shape, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { BLACK, CARROT, cells, CHIP, CREAM, FACE, FUR, FURD, GOLD, GREEN, h2, INK, LAPIS, MARB, n1, PINK, RED, SAND, SANDD, TEAL } from './paint';
export type Nose = 'нет' | 'чужой' | 'клоун' | 'морковь';
export const TOP = 46, YAW = 0.52; // высота постамента, поворот всей статуи
export const B = basis(YAW), O: V3 = [0, 0, TOP];
/** Место на статуе (вперёд, вбок к зрителю, вверх от постамента) → мир, и обратно. */
export const w = (v: V3): V3 => at(O, B, v), back = (p: V3): V3 => inv(B, sub(p, O));
export const REST: [V3, V3] = [[84, 24, 11], [84, -24, 11]];
export interface Pose {
  c: number; cs: number; // насколько ожил цвет у Сфинкса и отдельно у кобры
  h: V3; hy: number; hp: number; hr: number; // сдвиг головы, поворот, кивок, наклон
  lid: [number, number]; gaze: [number, number]; brow: [number, number]; smile: number; open: number; tongue: number; puff: number;
  nose: Nose; squash: number; wig: number;
  paw: [V3, V3]; claw: [number, number]; wrist: [number, number]; tail: V3[]; snake: number; bite: number; gulp: number; lean: number; breath: number;
}
export const TAIL0: V3[] = [[-84, 4, 14], [-98, 26, 9], [-78, 46, 8], [-48, 53, 8], [-24, 52, 9]], TAIL1: V3[] = [[-84, 4, 14], [-106, 10, 21], [-116, 12, 46], [-104, 10, 70], [-112, 8, 94]];
/** Исходная поза: камень косится на зал и чуть ухмыляется. */
export const still = (): Pose => ({ c: 0, cs: 0, h: [0, 0, 0], hy: 0.8, hp: -0.02, hr: 0.05, lid: [0.36, 0.36], gaze: [-0.62, -0.05], brow: [0.05, 0.85], smile: 0.75, open: 0, tongue: 0, puff: 0, nose: 'нет', squash: 0, wig: 0, paw: [[...REST[0]], [...REST[1]]], claw: [0, 0], wrist: [0, 0], tail: TAIL0.map((v) => [...v] as V3), snake: 0, bite: 0, gulp: -1, lean: 0, breath: 0 });

// ——— камень ———
const layer = (p: V3): boolean => { const v = p[2] + Math.sin(p[0] * 0.05 + p[1] * 0.04) * 2.6, k = ((v % 15) + 15) % 15; return k < 0.6 + n1(p[0] * 0.09 + p[1] * 0.05, Math.floor(v / 15)) * 2.6; };
const pit = (p: V3) => h2(Math.floor(p[0] / 2.4), Math.floor((p[2] + p[1] * 0.6) / 2.4), 3) > 0.965;
const one = (r: Ramp | RGB): r is RGB => typeof r[0] === 'number';
const memo = new Map<Ramp, Ramp>(), pale = new Map<Ramp, Ramp>();
/** Краска по камню не блестит: самая светлая ступень убрана. */
const matt = (r: Ramp): Ramp => { let m = memo.get(r); if (!m) memo.set(r, (m = [r[0], r[1], r[2], mixV(r[2], r[3], 0.6).map(Math.round) as V3, r[3]].slice(0, 4).concat([mixV(r[2], r[3], 0.6).map(Math.round) as V3]))); return m; };
/** Остаток старой краски на камне. */
const faded = (r: Ramp): Ramp => { let m = pale.get(r); if (!m) pale.set(r, (m = [0, 1, 2, 2, 2].map((k, i) => mixV(SAND[Math.min(3, i)], r[k], 0.5).map(Math.round) as V3))); return m; };
const HOLE = ['#6c2c44', '#a05c50', '#c8885c'].map(hex);

/** Куда смотрит локоть: обычно вниз и наружу, а если лапа тянется через край постамента — вверх. */
const pole = (p: V3, e: number): V3 => { const k = clamp((Math.abs(p[1]) - 42) / 16) * clamp((62 - p[2]) / 20), q = k * k * (3 - 2 * k); return norm([mix(0.05, -0.1, q), e * mix(0.8, 0.6, q), mix(-0.7, 0.9, q)]); };
/** Вся передняя лапа по позе: плечо, локоть, запястье, оси кисти, кончики пальцев — в мире. wrist — насколько кисть свисает вниз. */
export function paw(P: Pose, i: number): { sh: V3; el: V3; end: V3; m: M3; tip: V3 } {
  const e = i ? -1 : 1, sh = w([26 + P.lean, e * 21, 36]), end = w(P.paw[i]), k = clamp(len(sub(P.paw[i], REST[i])) / 30), el = mixV(w([34 + P.lean * 0.5, e * 28, 13]), joint(sh, end, 46, 46, dir(B, pole(P.paw[i], e))), k * k * (3 - 2 * k)), f0 = norm(sub(end, el)), a = P.wrist[i], fw = a ? norm(mixV(f0, norm(add(dir(B, [0.1, e * 0.18, -1]), f0, 0.12)), a)) : f0;
  const s0 = norm(cross([0, 0, 1], mixV(f0, dir(B, [0.6, e, 0]), a * 0.7))), u = norm(cross(fw, s0)), m: M3 = { f: fw, s: norm(cross(u, fw)), u }; return { sh, el, end, m, tip: at(end, m, [30, 0, -2]) };
}
export interface Built { prims: Prim[]; head: V3; hm: M3; paws: V3[]; tips: V3[]; pm: M3[]; noseAt: V3; mouth: V3; cobra: V3 }
export function sphinx(P: Pose): Built {
  const out: Prim[] = [], W3 = (f: number, s: number, u: number): V3 => w([f, s, u]), cx = P.lean, br = Math.sin(P.breath) * 0.7 * Math.min(1, P.c * 2);
  const hc = add(W3(42 + cx, 0, 106 + br), dir(B, P.h)), hm = basis(P.hy, P.hp, P.hr, B);
  /** Сколы и слои прибиты к своей части тела: у головы, у каждой лапы и у груди свои оси. */
  const onHead = (p: V3): V3 => { const v = inv(hm, sub(p, hc)); return [v[0] + 42, v[1], v[2] + 106]; }, onBody = (p: V3): V3 => { const l = back(p); return [l[0] - cx * clamp((l[0] + 40) / 60), l[1], l[2]]; }, onPaw = (i: number) => (p: V3): V3 => add(sub(back(p), P.paw[i]), REST[i]), onTail = (p: V3): V3 => { const l = back(p); return [l[0] - P.tail[4][0], l[1], l[2] - P.tail[4][2]]; };
  /** Краска или камень в этой точке. wear — насколько здесь облезло. */
  const skin = (live: (q: V3, n: V3, p: V3) => Ramp | RGB, o: { crack?: boolean; brick?: boolean; wear?: number; c?: number; loc?: (p: V3) => V3 } = {}): Dec => (q, n, p) => {
    const l = (o.loc ?? onHead)(p), c = o.c ?? P.c; if (o.crack && Math.abs(l[0] + 22 + Math.sin(l[2] * 0.22) * 4 + l[2] * 0.25 + (n1(l[2] * 0.4, 3) - 0.5) * 5) < 0.9) return SAND[0];
    const [e, id] = cells(l[0] + l[1] * 0.5, l[2] + l[1] * 0.35, 11, 4);
    if (c > 0 && c >= clamp((len(sub(p, hc)) - 20) / 190) * 0.68 + id * 0.26 + 0.04) { const chip = cells(l[0] - l[1] * 0.4, l[2] * 1.1 + l[1] * 0.3, 8.5, 21); if (!(chip[1] > 1 - (o.wear ?? 0.03) && chip[0] > 1.1)) { const r = live(q, n, p); return one(r) ? r : matt(r); } return SAND; }
    if (c <= 0 && (o.wear ?? 0.03) > 0) { const old = cells(l[0] + l[1] * 0.3, l[2] - l[1] * 0.2, 15, 33); if (old[1] < 0.17 && old[0] > 1.6 && ((Math.floor(p[0]) + Math.floor(p[2])) & 3) !== 0) { const r = live(q, n, p); if (!one(r)) return faded(r); } }
    if (o.brick) { const row = Math.floor(l[2] / 5.2), x = l[0] + (row & 1) * 6.5 + row * 0.7; if (l[0] > 46 && (((l[2] % 5.2) + 5.2) % 5.2 < 0.95 || ((x % 13) + 13) % 13 < 0.95)) return SAND[1]; }
    void e; return pit(l) ? SAND[1] : layer(l) ? SANDD : SAND;
  };
  const fur = skin((_q, n, p) => { const l = back(p); return n[2] < -0.45 ? CREAM : Math.sin(l[0] * 0.17 + Math.sin(l[2] * 0.12) * 0.8) > 0.8 && l[2] > 22 && l[0] < 8 ? FURD : FUR; }, { crack: true, wear: 0.035, loc: onBody }), coat = skin(() => FUR, { wear: 0.025, loc: onBody }), feet = [0, 1].map((i) => skin(() => FUR, { wear: 0.025, brick: true, loc: onPaw(i) })), rope = skin(() => FUR, { wear: 0, loc: onTail });
  // ——— тело ———
  const chest = W3(28 + cx, 0, 40 + br);
  out.push(...part('тело', [cone(W3(-56, 0, 32), chest, 28, 27, FUR, 8, fur), ell(W3(-64, 0, 32), B, [28, 28, 30], FUR, 8, fur), ell(chest, basis(0, 0.2, 0, B), [25, 29, 35], FUR, 8, fur), cone(W3(30 + cx, 0, 60 + br), add(W3(36 + cx, 0, 84 + br), dir(B, P.h), 0.8), 19, 17, FUR, 8, fur)]));
  for (const e of [1, -1]) out.push(...part('бедро', [ell(W3(-56, e * 24, 27), basis(0, 0.35, 0, B), [31, 17, 27], FUR, 4, fur), cone(W3(-44, e * 36, 9), W3(-16, e * 38, 9), 9.5, 9, FUR, 4, coat), ...[-1, 0, 1].map((k) => ell(W3(-8, e * 38 + k * 6, 7), B, [7, 4.4, 6.6], FUR, 1.5, coat))]));
  // ——— передние лапы: лежат вытянутые или тянутся куда надо ———
  const paws: V3[] = [], tips: V3[] = [], pm: M3[] = [];
  [1, -1].forEach((e, i) => {
    const { sh, el, end, m, tip } = paw(P, i); paws[i] = end; pm[i] = m; tips[i] = tip;
    out.push(...part('плечо' + i, [cone(sh, el, 17, 13, FUR, 5, fur)]), ...part('лапа' + i, [cone(el, end, 12.5, 11, FUR, 3, feet[i]), ell(at(end, m, [5, 0, 0]), m, [15, 14, 11], FUR, 3, feet[i]), ...[-1.5, -0.5, 0.5, 1.5].map((q) => ell(at(end, m, [16 + P.claw[i] * 2, q * (6.6 + P.claw[i] * 0.8), -1]), m, [7.4, 4.3, 7], FUR, 1.2, feet[i]))]));
    if (P.claw[i] > 0.05) out.push(...part('когти' + i, [-1.5, -0.5, 0.5, 1.5].flatMap((q) => { const a = at(end, m, [21, q * 7.2, 1.5]), L = P.claw[i], b = at(a, m, [7 * L, -q * 0.7 * L, 1.4]), c = at(b, m, [5.5 * L, -q * 1.2 * L, -5 * L]); return [cone(a, b, 2.1, 1.7, CREAM), cone(b, c, 1.7, 0.6, CREAM)]; })));
  });
  // ——— хвост ———
  { const kt = P.tail.map(w), tl: V3[] = []; for (let i = 0; i < kt.length - 1; i++) { const a = kt[Math.max(0, i - 1)], b = kt[i], c = kt[i + 1], d = kt[Math.min(kt.length - 1, i + 2)]; for (let j = 0; j < 4; j++) { const t = j / 4; tl.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as V3); } } tl.push(kt[kt.length - 1]);
    for (let i = 0; i < tl.length - 1; i++) out.push(...part('хвост', [cone(tl[i], tl[i + 1], 6.4 - i * 0.14, 6.3 - i * 0.14, FUR, 0, rope)])); const a = tl[tl.length - 1], d = norm(sub(a, tl[tl.length - 2])), tuft = skin(() => FURD, { wear: 0, loc: onTail }); out.push(...part('хвост', [cone(add(a, d, 3), add(a, d, 9), 8.4, 6, FURD, 3, tuft), cone(add(a, d, 9), add(a, d, 20), 6, 1.5, FURD, 3, tuft)])); }
  // ——— голова: строится в своём размере, потом увеличивается в K раз ———
  const h = (f: number, s: number, u: number): V3 => at(hc, hm, [f, s, u]), hd = out.length, CUT = norm([1, 0, -0.5] as V3);
  const stripe = skin((_q, _n, p) => { const l = inv(hm, sub(p, hc)); if (l[0] * CUT[0] + (l[2] - 9) * CUT[2] > 3.6 - CUT[0] * 4 && l[2] > 6) return GOLD; const v = l[2] + Math.abs(l[1]) * 0.42 + (l[0] < -4 ? l[0] * 0.3 : 0); return ((v % 9) + 9) % 9 < 4.4 ? GOLD : LAPIS; }, { wear: 0.09 });
  out.push(...part('платок', [
    { ...ell(h(-4, 0, 9), hm, [33, 35, 31], LAPIS, 0, stripe), cuts: [{ n: CUT, d: 9 }] },
    // крылья платка; у ближнего нижнего угла давно отбит кусок
    { ...shape(h(-9, 0, -10), hm, 66, (f, s, u) => { const k = clamp((30 - u) / 58), W = mix(29, 50, k ** 0.85); return (Math.max(Math.abs(s) - W, Math.abs(f + k * 3 + (s * s) / 210) - 7, u - 24, -30 - u, 13 - hyp(s - 52, u + 31) + Math.sin(u * 0.9 + s * 0.6) * 1.6) - 3) * 0.7; }, LAPIS, (q, n, p) => (hyp(q[1] - 52, q[2] + 31) < 13.5 ? SANDD : stripe(q, n, p))), noShadow: true }]));
  // лицо
  const sm = P.smile, op = P.open;
  const mouth = (q: V3): Ramp | RGB | null => { const [f, s, u] = q; if (f < 4) return null; const a = Math.abs(s), W = 13.5 + sm * 4 - Math.max(0, op - 0.6) * 5, z = u + 19 - (sm * s * s) / 26; if (a > W) return null; const k = Math.sqrt(1 - (a / W) ** 2), lo = -op * 11 * k; if (z < 0.9 && z > lo - 0.9) { if (op > 0.12 && z < -0.4 && z > lo + 0.4) { if (z > -3.2 * k - 0.4) return Math.abs(((s + 40) % 5) - 2.5) > 2.1 ? CREAM[1] : CREAM[2]; if (Math.abs(a - 8) < 2.4 - (-3.2 * k - z) * 0.42 && z > -8.5) return CREAM[2]; return z < lo + 4 * k ? RED[2] : INK; } return INK; } return Math.abs(z - (z > 0 ? 2.2 : lo - 2.4)) < 1.8 * k ? RED : null; };
  const face = skin((q) => { const [f, s, u] = q; if (f > 6 && hyp((Math.abs(s) - 19) / (7 + P.puff * 2), (u + 12) / (5 + P.puff * 2)) < 1) return RED[2]; return mouth(q) ?? FACE; }, { wear: 0.05 });
  const rough: Dec = (q, n, p) => {
    const [f, s, u] = q;
    if (f > 10 && u > -12 && u < 2.6) { // скол на месте носа: мелкая каменная вмятина с бороздками от долота
      const W = 3 + (2.6 - u) * 0.3 + (h2(Math.floor(u / 2.2), s > 0 ? 1 : 2, 7) - 0.5) * 1.4, z = Math.min(W - Math.abs(s), u + 11.4 - Math.abs(s) * 0.3, 2.6 - u);
      if (z > 0) { if (u > 1.1) return HOLE[0]; if (Math.abs(s - 1.2 - u * 0.12) < 0.6 && u < 0) return HOLE[0]; return u > -4 ? HOLE[1] : HOLE[2]; }
    }
    if (P.c <= 0.08) { const m = mouth(q); if (m) return m === INK ? SAND[0] : one(m) ? SANDD : SAND[1]; } return face(q, n, p);
  };
  out.push(...part('голова', [ell(hc, hm, [29, 28, 33], FACE, 0, rough), ell(h(5, 0, -17), hm, [22, 23, 17 + op * 2.5], FACE, 7, (q, n, p) => rough([q[0] + 5, q[1], q[2] - 17], n, p)), ...[1, -1].map((e) => ell(h(5, e * 30, -2), basis(e * 0.7, 0, 0, hm), [4.5, 6.5, 10.5], FACE, 1.5, skin((q) => (hyp(q[1], q[2]) < 3.6 && q[0] > 0 ? FACE[0] : FACE))))]));
  if (P.tongue > 0.05) { const a = h(24.5, 0, -21.5), b = h(27 + P.tongue * 6, 0, -25 - P.tongue * 3); out.push(...part('язык', [cone(a, b, 4.4, 5, PINK, 1, (q) => (q[2] > 99 ? RED : null))])); }
  // глаза: миндаль с чёрной стрелкой, зрачок щёлкой, как у кота
  [1, -1].forEach((e, i) => {
    const c = h(23.4, e * 12.6, 5), em = basis(e * 0.38, 0.05, e * -0.12, hm), live = P.c > 0.12 + i * 0.03, lid = P.lid[i];
    out.push(...part('глаз', [ell(c, em, [6, 10.6, 9.4], CREAM, 0, (q) => {
      const y = q[1], z = q[2], al = Math.abs(z + (y * e < 0 ? 1.2 : -0.6) * Math.abs(y) / 10.6) / (9.6 * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.min(0.999, Math.abs(y) / 11), 1.7)))), rim = al > 0.84, top = 9.6 - lid * 17 - Math.abs(y) * 0.2, bot = -9.6 + P.puff * 6;
      if (al > 1.02) return live ? (al < 1.12 ? INK : matt(FACE)) : SAND;
      if (z > top || z < bot) return (z > top ? z < top + 1.8 : z > bot - 1.6) || (live && rim) ? (live ? INK : SAND[0]) : live ? matt(z > top ? LAPIS : FACE) : SAND;
      if (rim) return live ? INK : SAND[0];
      const gx = P.gaze[0] * 4.4 + (P.gaze[1] < -1 ? e * (P.gaze[1] + 1) * 7 : 0), gy = y - gx, gz = z - Math.max(-1, P.gaze[1]) * 3.4, g = hyp(gy, gz); // взгляд ниже −1 — глаза съезжаются к носу
      if (!live) return g < 2.6 ? SAND[0] : g < 6 ? SANDD : SAND;
      if (g < 6.8) { if (hyp(gy + 2.2, gz - 2.8) < 1.6) return CREAM[4]; return Math.abs(gy) < 2.1 * Math.sqrt(Math.max(0, 1 - (gz / 6) ** 2)) ? INK : g > 5.7 ? GREEN[0] : gz < -1.5 ? GREEN[3] : GREEN[2]; }
      return CREAM[2];
    }), cone(at(c, em, [-1.5, e * 8.6, -1]), at(c, em, [-6.5, e * 15, 1.5]), 2.3, 0.8, BLACK, 0, skin(() => BLACK, { wear: 0 }))]));
    const b = P.brow[i], z = 17.5 + b * 4.5, bl = skin(() => BLACK, { wear: 0 }); out.push(...part('бровь', [cone(h(25.5 - Math.abs(b), e * 5, z - 1.6 - (b < 0 ? -b * 2.4 : 0)), h(21, e * 14, z + 1.8), 2.4, 2.6, BLACK, 0, bl), cone(h(21, e * 14, z + 1.8), h(13.5, e * 22.5, z - 2.5), 2.6, 1.2, BLACK, 0, bl)]));
  });
  if (P.nose !== 'нет') out.push(...part('нос', nose(P.nose, h(30, P.wig * 2, -5.5), basis(P.wig * 0.3, 0, P.wig * 0.4, hm), P.squash)));
  // ——— кобра на лбу, живёт своей жизнью: шея гнётся от лба к цели ———
  let cob: V3;
  { const a0: V3 = [26, 0, 27], cs = Math.max(P.cs, P.c), n = 7, sw = Math.sin(P.snake) * cs, up = (t: number): V3 => [26 + Math.sin(t * 3.7) * 7, sw * 2.6 * t, 27 + t * 19], dn = (t: number): V3 => { const p1: V3 = [58, 0, 46], p2: V3 = [46, 0, -2], u = 1 - t; return [0, 1, 2].map((k) => u * u * a0[k] + 2 * u * t * p1[k] + t * t * p2[k]) as V3; };
    const pt = (t: number): V3 => h(...mixV(up(t), dn(t), P.bite)), col = (i: number) => skin(() => (i % 2 ? TEAL : GOLD), { wear: 0, c: cs }), tl = skin(() => TEAL, { wear: 0, c: cs }); let a = h(...a0);
    for (let i = 1; i <= n; i++) { const b = pt(i / n), g = P.gulp >= 0 ? Math.max(0, 1 - Math.abs(1 - i / n - P.gulp) * 4) * 3.4 : 0; out.push(...part('кобра', [cone(a, b, 3.3 + g * 0.5, 3.2 + g, TEAL, 1, col(i))])); a = b; }
    const d = norm(sub(a, pt(0.86))), hx = mix(0, 1, P.bite), m: M3 = P.bite < 0.05 ? hm : { f: norm(mixV(hm.f, d, hx)), s: hm.s, u: norm(cross(norm(mixV(hm.f, d, hx)), hm.s)) }; if (dot(m.u, hm.u) < 0 && P.bite < 0.5) m.u = [-m.u[0], -m.u[1], -m.u[2]];
    cob = at(a, m, [6, 0, 1]);
    out.push(...part('кобра', [ell(add(a, m.u, -4), m, [2.6, 7.4, 7.6], TEAL, 2, skin((q) => (hyp(q[1], q[2]) < 4 && q[0] > 0 ? GOLD : TEAL), { wear: 0, c: cs })), ell(at(a, m, [2.4, 0, 3]), m, [5.8, 4.6, 4.2], TEAL, 1, (q, nn, p) => (cs > 0.5 && q[0] > 0.6 && hyp(Math.abs(q[1]) - 2.6, q[2] - 1.2) < 1.3 ? INK : tl(q, nn, p)))])); }
  const K = 1.2, sc = (v: V3): V3 => add(hc, sub(v, hc), K);
  for (let i = hd; i < out.length; i++) out[i] = scaled(out[i], hc, K);
  for (const e of [1, -1]) { // концы платка лежат на груди плоскими лентами
    const pw = P.paw[e > 0 ? 0 : 1], up = clamp((pw[2] - 58) / 22) * clamp((pw[0] - 50) / 25), a = sc(h(6, e * 22, -14)), b = mixV(add(W3(54 + cx, e * 17, 36 + br), dir(B, P.h), 0.2), W3(70 + cx, e * 4, 58), up) /* рука приподняла ленту */, u = norm(sub(a, b)), L = len(sub(a, b)) / 2, s0 = norm(cross(u, B.f)), m: M3 = { f: norm(cross(s0, u)), s: s0, u }; out.push(...part('лента', [shape(mixV(a, b, 0.5), m, L + 14, (f, s, z) => (hyp(Math.max(Math.abs(f) - 2, 0), Math.max(Math.abs(s) - 9 - z * 0.06, 0), Math.max(Math.abs(z) - L, 0)) - 2.6) * 0.9, LAPIS, skin((q) => (q[2] < -L + 2 ? GOLD : ((q[2] % 9) + 9) % 9 < 4.4 ? GOLD : LAPIS), { wear: 0.09 }))]));
  }
  return { prims: out, head: hc, hm, paws, tips, pm, noseAt: sc(h(30, 0, -5.5)), mouth: sc(h(30, 0, -22)), cobra: sc(cob) };
}
/** Увеличить готовую форму вокруг точки вместе с раскраской. */
export function scaled(o: Prim, hc: V3, K: number): Prim {
  const sc = (v: V3): V3 => add(hc, sub(v, hc), K), un = (v: V3): V3 => add(hc, sub(v, hc), 1 / K), q: Prim = { ...o, c: sc(o.c), br: o.br * K, k: o.k * K };
  if (o.t === 1) { q.r = sc(o.r!); q.b = sc(o.b!); q.ra = o.ra! * K; q.rb = o.rb! * K; } else if (o.t === 0) q.r = [o.r![0] * K, o.r![1] * K, o.r![2] * K]; else { const g = o.fn!; q.fn = (x, y, z) => g(x / K, y / K, z / K) * K; }
  if (o.cuts) q.cuts = o.cuts.map((c) => ({ n: c.n, d: c.d * K })); if (o.dec) { const d = o.dec; q.dec = (a, n, p) => d([a[0] / K, a[1] / K, a[2] / K], n, un(p)); } return q;
}
/** Чужие носы: на лице, в лапе, в ящике — один и тот же предмет. sq — сплющен. */
export function nose(k: Nose, c: V3, m: M3, sq = 0): Prim[] {
  const f = 1 - sq * 0.45, g = 1 + sq * 0.3;
  if (k === 'чужой') return [ell(at(c, m, [2, 0, 0]), m, [8.6 * f, 8 * g, 7.4 * g], NOSE, 0, (q) => (q[2] < -2.6 && hyp(Math.abs(q[1]) - 3.4, q[0] - 1.5) < 2 ? NOSE[0] : null)), ell(at(c, m, [-2, 0, 6.5]), m, [4.6, 4.4, 7], NOSE, 4)];
  if (k === 'клоун') return [ell(at(c, m, [4 * f, 0, 0]), m, [10 * f, 10 * g, 10 * g], RED)];
  if (k === 'морковь') return [cone(at(c, m, [-2, 0, 0]), at(c, m, [30, 0, -3]), 6.8, 1.4, CARROT, 0, (_q, _n, p) => { const l = inv(m, sub(p, c)); return Math.abs((((l[0] % 6) + 6) % 6) - 3) < 0.5 && l[1] > -2 ? CARROT[0] : null; }), ...[-1, 0, 1].map((e) => cone(at(c, m, [-7, 0, 0]), at(c, m, [-13, e * 5, 3]), 2, 1.2, GREEN))];
  return [];
}
/** Свой набор красок: по нему в зале нос перекрашивается под кожу гостя. */
export const NOSE: Ramp = ['#a04b49', '#e08b6b', '#ffbe91', '#ffe3bd', '#fff1df'].map(hex);
/** Постамент: мрамор со знаками; под знаком носа — ящик. open — насколько выдвинут. */
export function plinth(open: number): Prim[] {
  const box = (a: number, b: number, c: number) => (f: number, s: number, u: number) => hyp(Math.max(Math.abs(f) - a, 0), Math.max(Math.abs(s) - b, 0), Math.max(Math.abs(u) - c, 0)) + Math.min(0, Math.max(Math.abs(f) - a, Math.abs(s) - b, Math.abs(u) - c)) - 1.5;
  const sign = (g: number, x: number, z: number): boolean => g === 0 ? (Math.abs(x + z * 0.3) < 1.2 && z > -5 && z < 8) || (hyp((x - 1) / 6, (z + 5) / 3.4) < 1 && hyp((x - 1) / 4, (z + 5) / 1.8) > 1) : g === 1 ? (hyp(x / 8, z / 4.5) < 1 && hyp(x / 6, z / 2.8) > 1) || hyp(x, z) < 1.9 : g === 2 ? Math.abs(z - Math.abs((((x + 40) % 7) - 3.5)) + 1) < 1.1 || Math.abs(z - Math.abs((((x + 40) % 7) - 3.5)) - 5) < 1.1 : hyp(x + 2, z + 2) < 4 || (Math.abs(x - 3 - z * 0.4) < 1.1 && Math.abs(z) < 7) || Math.abs(z + 6.5) < 1;
  const glyph: Dec = (q, n) => { if (Math.abs(inv(B, n)[1]) < 0.6) return null; const k = Math.floor((q[0] + 100) / 25), x = q[0] + 100 - k * 25 - 12.5, z = q[2]; if (Math.abs(z) > 10.5 && Math.abs(z) < 12) return GOLD; if (Math.abs(z) > 9 || Math.abs(x) > 9 || k === 5) return null; return sign([0, 1, 2, 1, 2, 3, 0, 2][k] ?? 0, x, z) ? GOLD : null; };
  const s = 50.6 + open * DRAW, inner = (f: number, y: number, u: number) => Math.max(Math.max(Math.abs(f) - 13, Math.abs(y) - 16, Math.abs(u) - 8.6), -Math.max(Math.abs(f) - 11, Math.abs(y) - 14, -6.4 - u));
  return [...part('постамент', [shape(at([0, 0, 0], B, [8, 0, 24]), B, 130, box(100, 47, 14), MARB, glyph), shape(at([0, 0, 0], B, [8, 0, 41]), B, 132, box(107, 53, 3), MARB), shape(at([0, 0, 0], B, [8, 0, 6]), B, 132, box(107, 53, 4), MARB)]),
    ...part('ящик', [shape(at([0, 0, 0], B, [45.5, s - 17, 24]), B, 26, inner, MARB, (q, n) => (n[2] < 0.7 && inv(B, n)[1] > 0.6 && q[1] > 12 ? (Math.abs(q[0]) > 11.6 || Math.abs(q[2]) > 7.4 ? MARB[0] : sign(3, q[0] - 1, q[2]) ? GOLD : null) : q[2] < 7 && Math.abs(q[0]) < 11.5 && Math.abs(q[1]) < 14.5 ? MARB[0] : null))])];
}
export const DRAW = 26;
/** Где в ящике лежит нос (0 — ближе к краю). */
export const slot = (open: number, i: number): V3 => [45.5 + (i ? 4 : -4), 50.6 + open * DRAW - 15 - i * 3, 24 + 4 - TOP];
/** Куда поставить лапу, чтобы кончики пальцев оказались в точке (всё в осях статуи). */
export function grab(tip: V3, i: number, lean: number, far = 30): V3 {
  const e = i ? -1 : 1, sh: V3 = [26 + lean, e * 21, 36], t: V3 = tip; let end = t;
  for (let n = 0; n < 8; n++) { const el = joint(sh, t, 46, 46 + far, pole(end, e)); end = add(el, norm(sub(t, el)), 46); } return end;
}
/** Где кончик его лица (место носа) при такой позе, в мире. */
export const faceAt = (P: Pose): V3 => at(add(w([42 + P.lean, 0, 106 + Math.sin(P.breath) * 0.7 * Math.min(1, P.c * 2)]), dir(B, P.h)), basis(P.hy, P.hp, P.hr, B), [36, 0, -6.6]);
