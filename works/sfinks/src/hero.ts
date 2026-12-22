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
const LIP = ['#4c1430', '#84243c', '#b83c44', '#dc6458', '#f09078'].map(hex) as Ramp;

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
  const skin = (live: (q: V3, n: V3, p: V3) => Ramp | RGB, o: { crack?: boolean; brick?: boolean; wear?: number; c?: number; loc?: (p: V3) => V3; carve?: boolean } = {}): Dec => (q, n, p) => {
    const l = (o.loc ?? onHead)(p), c = o.c ?? P.c; if (o.crack && Math.abs(l[0] + 22 + Math.sin(l[2] * 0.22) * 4 + l[2] * 0.25 + (n1(l[2] * 0.4, 3) - 0.5) * 5) < 0.9) return SAND[0];
    const [e, id] = cells(l[0] + l[1] * 0.5, l[2] + l[1] * 0.35, 11, 4);
    if (c > 0 && c >= clamp((len(sub(p, hc)) - 20) / 190) * 0.68 + id * 0.26 + 0.04) { const chip = cells(l[0] - l[1] * 0.4, l[2] * 1.1 + l[1] * 0.3, 8.5, 21); if (!(chip[1] > 1 - (o.wear ?? 0.03) && chip[0] > 1.1)) { const r = live(q, n, p); return one(r) ? r : matt(r); } return chip[0] < 2.1 ? SAND[1] : SAND; }
    if (c <= 0 && (o.wear ?? 0.03) > 0) { const old = cells(l[0] + l[1] * 0.3, l[2] - l[1] * 0.2, 15, 33); if (old[1] < 0.17 && old[0] > 1.6 && ((Math.floor(p[0]) + Math.floor(p[2])) & 3) !== 0) { const r = live(q, n, p); if (!one(r)) return faded(r); } }
    if (o.carve) { const r = live(q, n, p); if (one(r)) return SAND[1]; if (r === FUR) return layer(l) ? SANDD : SAND; const old = cells(l[0], l[2], 9, 41); return old[1] < 0.3 && old[0] > 1 ? faded(r) : r === GOLD || r === CREAM ? SAND : SANDD; }
    if (o.brick) { const row = Math.floor(l[2] / 5.2), x = l[0] + (row & 1) * 6.5 + row * 0.7; if (l[0] > 46 && (((l[2] % 5.2) + 5.2) % 5.2 < 0.95 || ((x % 13) + 13) % 13 < 0.95)) return SAND[1]; }
    void e; return pit(l) ? SAND[1] : layer(l) ? SANDD : SAND;
  };
  /** Шерсть: короткие тёмные штрихи по направлению роста, рёбра, светлое брюхо. */
  const hair = (l: V3): boolean => { const a = l[0] + l[2] * 0.35, row = Math.floor(l[2] / 3.4), x = a + (row & 1) * 5.5 + h2(row, 1, 5) * 4, c = Math.floor(x / 11); return ((x % 11) + 11) % 11 < 4.6 && h2(c, row, 8) > 0.62 && Math.abs(((l[2] + x * 0.1) % 3.4 + 3.4) % 3.4 - 1.7) < 0.62; };
  const fur = skin((_q, n, p) => { const l = onBody(p), rib = l[0] > -34 && l[0] < 2 && l[2] > 20 && l[2] < 37 - Math.abs(l[0] + 16) * 0.35 && Math.abs((((l[0] + (l[2] - 30) ** 2 * 0.012) % 11) + 11) % 11 - 5.5) < 0.75; return n[2] < -0.4 ? CREAM : rib || hair(l) ? FURD : FUR; }, { crack: true, wear: 0.03, loc: onBody }), coat = skin((_q, _n, p) => (hair(onBody(p)) ? FURD : FUR), { wear: 0.025, loc: onBody }), feet = [0, 1].map((i) => skin((_q, _n, p) => (hair(onPaw(i)(p)) ? FURD : FUR), { wear: 0.02, brick: true, loc: onPaw(i) })), rope = skin(() => FUR, { wear: 0, loc: onTail }), dark = skin(() => FURD, { wear: 0, loc: onBody });
  /** Клок шерсти: несколько острых прядей веером из точки. */
  const tuft = (a: V3, d: V3, side: V3, n: number, L: number, r: number, dec: Dec): Prim[] => Array.from({ length: n }, (_, i) => { const k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, q = norm(add(d, side, k * 0.75)); return cone(add(a, side, k * r * 1.1), add(a, q, L * (1 - Math.abs(k) * 0.3)), r, 0.5, FURD, 1.5, dec); });
  // ——— тело: таз, поджарый бок, грудная клетка, мышца плеча ———
  const chest = W3(26 + cx, 0, 40 + br), waist = W3(-20 + cx * 0.4, 0, 35);
  out.push(...part('тело', [ell(W3(-62, 0, 33), B, [27, 26, 29], FUR, 8, fur), cone(W3(-56, 0, 34), waist, 25, 21.5, FUR, 9, fur), cone(waist, chest, 21.5, 26, FUR, 9, fur), ell(chest, basis(0, 0.2, 0, B), [25, 28, 34], FUR, 8, fur), cone(W3(30 + cx, 0, 60 + br), add(W3(36 + cx, 0, 84 + br), dir(B, P.h), 0.8), 19, 16, FUR, 8, fur)]));
  for (const e of [1, -1]) {
    out.push(...part('бедро', [ell(W3(-56, e * 23, 29), basis(0, 0.4, 0, B), [30, 16, 25], FUR, 4, fur), ell(W3(-40, e * 31, 17), basis(0, -0.5, 0, B), [15, 9, 13], FUR, 5, coat), cone(W3(-46, e * 37, 9), W3(-18, e * 39, 8), 8.6, 7.6, FUR, 4, coat), ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => [ell(W3(-9 - Math.abs(k), e * 39 + k * 5.2, 7.4), B, [6.4, 3.1, 5.6], FUR, 0.8, coat), ell(W3(-4.4 - Math.abs(k), e * 39 + k * 5.4, 5), B, [4.4, 2.8, 4.2], FUR, 0.8, coat), cone(W3(-1.5 - Math.abs(k), e * 39 + k * 5.5, 4), W3(2.6 - Math.abs(k), e * 39 + k * 5.6, 2.4), 1.7, 0.6, GOLD, 0, skin(() => GOLD, { wear: 0, loc: onBody }))]), ...tuft(W3(-76, e * 26, 12), dir(B, [-0.9, e * 0.2, -0.1]), dir(B, [0, 0, 1]), 3, 12, 3.4, dark)]));
    for (const u of [47, 38, 29]) out.push(...part('скоба', [cone(W3(-31 - (u - 38) * 0.25, e * (u > 44 ? 20 : 22.4), u), W3(-21 - (u - 38) * 0.25, e * (u > 44 ? 19.6 : 22), u + 1), 1.5, 1.5, GOLD, 0, skin(() => GOLD, { wear: 0, loc: onBody }))]));
  }
  // накидка из перьев на спине: ряды лежат от плеч к хвосту
  const feather = skin((_q, _n, p) => { const l = onBody(p); if (l[2] < 45.4) return GOLD; if (l[2] < 46.6) return INK; const th = Math.atan2(l[1], l[2] - 36) * 24, row = Math.floor((22 - l[0]) / 8), x = (22 - l[0]) - row * 8, y = (((th + (row & 1) * 4) % 8) + 8) % 8 - 4, edge = 3.2 + Math.sqrt(Math.max(0, 1 - (y / 4.05) ** 2)) * 4.6, up = x > edge, R0 = up ? row + 1 : row, y1 = up ? (((th + (R0 & 1) * 4) % 8) + 8) % 8 - 4 : y; if (Math.abs(x - edge) < 0.75) return INK; if (Math.abs(y1) < 0.5 && !(up ? x < edge + 0.8 : x > edge - 2.4)) return GOLD; return [LAPIS, TEAL, RED, TEAL][((R0 % 4) + 4) % 4]; }, { wear: 0.03, loc: onBody, carve: true });
  { const c1 = cone(W3(-34 + cx * 0.3, 0, 36), W3(24 + cx, 0, 42 + br), 25, 29.4, LAPIS, 0, feather); out.push(...part('накидка', [{ ...c1, m: B, cuts: [{ n: [0, 0, -1], d: c1.c[2] - TOP - 43 }, { n: [-1, 0, 0], d: 40 }] }])); }
  // ——— передние лапы: лежат вытянутые или тянутся куда надо ———
  const paws: V3[] = [], tips: V3[] = [], pm: M3[] = [];
  [1, -1].forEach((e, i) => {
    const { sh, el, end, m, tip } = paw(P, i); paws[i] = end; pm[i] = m; tips[i] = tip;
    const fd = m.f, bone = norm(sub(end, el)), up = norm(sub(el, sh)), L = P.claw[i], g = skin(() => GOLD, { wear: 0, loc: onPaw(i) }), side = norm(cross(bone, [0, 0, 1]));
    /** Золотой обод с камнями: ось вдоль кости. */
    const band = (c: V3, ax: V3, r: number, wd: number, name: string) => { const s0 = norm(cross(ax, Math.abs(ax[2]) > 0.8 ? B.f : [0, 0, 1])), bm: M3 = { f: ax, s: s0, u: norm(cross(ax, s0)) }; out.push(...part(name, [{ ...shape(c, bm, r + 3, (f, s, u) => { const d = hyp(s, u) - r, a = Math.abs(f) - wd; return (Math.max(d, a) + Math.max(0, 1 - Math.abs(Math.abs(f) - wd + 1)) * -0.8) * 0.9; }, GOLD, skin((q) => { const a = Math.atan2(q[2], q[1]) * r, x = ((a % 9) + 9) % 9 - 4.5; if (Math.abs(q[0]) > wd - 1.7) return GOLD; if (Math.abs(q[0]) > wd - 2.6 || Math.abs(x) > 3.7) return INK; return Math.floor(a / 9) & 1 ? LAPIS : RED; }, { wear: 0, loc: onPaw(i), carve: true })) }])); };
    out.push(...part('плечо' + i, [ell(add(sh, dir(B, [-3, e * 2, -2])), basis(0, 0.35, 0, B), [17, 12, 21], FUR, 5, fur), cone(sh, el, 15, 11.5, FUR, 5, coat), ...tuft(add(el, up, 2), norm(add(dir(B, [-0.9, e * 0.25, -0.15]), bone, -0.4)), dir(B, [0, 0.3, 1]), 4, 15, 3.8, dark)]));
    out.push(...part('лапа' + i, [cone(el, end, 11, 8.6, FUR, 3, feet[i]), ell(at(end, m, [4, 0, 0.5]), m, [12.5, 11.5, 9], FUR, 3, feet[i]), ...[-1.5, -0.5, 0.5, 1.5].flatMap((q) => { const o = q * (5.6 + L * 1), b = 1.6 - Math.abs(q); return [ell(at(end, m, [13 + b * 1.4 + L, o, 1.6]), m, [7, 3.3, 5.8], FUR, 0.8, feet[i]), ell(at(end, m, [19 + b * 1.4 + L * 2, o * 1.04, -1.6]), m, [5.2, 3.1, 4.6], FUR, 0.8, feet[i])]; })]));
    band(add(end, bone, -8), bone, 11.2, 5.2, 'браслет' + i); band(mixV(sh, el, 0.62), up, 14.6, 4, 'браслет' + i);
    out.push(...part('когти' + i, [-1.5, -0.5, 0.5, 1.5].flatMap((q) => { const o = q * 6.1, b = 1.6 - Math.abs(q), a = at(end, m, [22 + b * 1.4 + L, o, -1.2]), c0 = at(a, m, [3.4 + 6 * L, -q * 0.6 * L, -1.2 + 2.4 * L]), c1 = at(c0, m, [1.4 + 5 * L, -q * L, -1.4 - 4.6 * L]); return [cone(a, c0, 1.9, 1.6, GOLD, 0, g), cone(c0, c1, 1.6, 0.5, GOLD, 0, g)]; }))); void fd; void side;
  });
  // ——— хвост ———
  { const kt = P.tail.map(w), tl: V3[] = []; for (let i = 0; i < kt.length - 1; i++) { const a = kt[Math.max(0, i - 1)], b = kt[i], c = kt[i + 1], d = kt[Math.min(kt.length - 1, i + 2)]; for (let j = 0; j < 4; j++) { const t = j / 4; tl.push([0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as V3); } } tl.push(kt[kt.length - 1]);
    for (let i = 0; i < tl.length - 1; i++) out.push(...part('хвост', [cone(tl[i], tl[i + 1], 6.4 - i * 0.14, 6.3 - i * 0.14, FUR, 0, rope)])); const a = tl[tl.length - 1], d = norm(sub(a, tl[tl.length - 2])), brush = skin(() => FURD, { wear: 0, loc: onTail }), s1 = norm(cross(d, [0.3, 1, 0.2])), s2 = norm(cross(d, s1)); out.push(...part('хвост', [cone(add(a, d, 4), add(a, d, 10), 6.4, 5.6, FURD, 2, brush), cone(add(a, d, 8), add(a, d, 29), 5, 0.6, FURD, 1.5, brush), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => cone(add(a, d, 6), add(add(add(a, d, 21), s1, x * 6), s2, y * 6), 4.4, 0.6, FURD, 1.6, brush)), cone(add(a, d, -1), add(a, d, 2.5), 6, 6, GOLD, 0, skin(() => GOLD, { wear: 0, loc: onTail }))])); }
  // ——— голова: строится в своём размере, потом увеличивается в K раз ———
  const h = (f: number, s: number, u: number): V3 => at(hc, hm, [f, s, u]), hd = out.length, CUT = norm([1, 0, -0.5] as V3);
  const stripe = skin((_q, _n, p) => { const l = inv(hm, sub(p, hc)); const bn = l[0] * CUT[0] + (l[2] - 9) * CUT[2] - 3.6 + CUT[0] * 4; if (bn > 0 && l[2] > 6) { const a = Math.atan2(l[1], l[2] + 4) * 34, x = ((a % 7) + 7) % 7 - 3.5; return bn < 0.9 ? INK : bn > 2 && bn < 5.4 && Math.abs(x) < 2.3 ? (Math.floor(a / 7) & 1 ? RED : TEAL) : GOLD; } const dome = clamp((l[2] - 6) / 16), v = l[2] + Math.abs(l[1]) * 0.42 + (l[0] < -4 ? l[0] * 0.3 : 0) * (1 - dome) - l[0] * 0.8 * dome; const st = ((v % 9) + 9) % 9; return st < 0.8 ? INK : st < 4.6 ? GOLD : LAPIS; }, { wear: 0.05, carve: true });
  out.push(...part('платок', [
    { ...ell(h(-4, 0, 9), hm, [33, 35, 31], LAPIS, 0, stripe), cuts: [{ n: CUT, d: 9 }] },
    // крылья платка
    { ...shape(h(-9, 0, -10), hm, 66, (f, s, u) => { const k = clamp((30 - u) / 58), W = mix(29, 50, k ** 0.85); return (Math.max(Math.abs(s) - W, Math.abs(f + k * 3 + (s * s) / 210) - 7, u - 24, -30 - u) - 3 - Math.max(0, Math.sin(((u + Math.abs(s) * 0.42 - 0.6) / 9) * Math.PI * 2)) * 0.9) * 0.66; }, LAPIS, stripe), noShadow: true }]));
  // лицо
  const sm = P.smile, op = P.open;
  const mouth = (q: V3): Ramp | RGB | null => { const [f, s, u] = q; if (f < 4) return null; const a = Math.abs(s), W = 13.5 + sm * 4 - Math.max(0, op - 0.6) * 5, z = u + 19 - (sm * s * s) / 26; if (a > W) return null; const k = Math.sqrt(1 - (a / W) ** 2), lo = -op * 11 * k; if (z < 0.9 && z > lo - 0.9) { if (op > 0.12 && z < -0.4 && z > lo + 0.4) { if (z > -3.2 * k - 0.4) return Math.abs(((s + 40) % 5) - 2.5) > 2.1 ? CREAM[1] : CREAM[2]; if (Math.abs(a - 8) < 2.4 - (-3.2 * k - z) * 0.42 && z > -8.5) return CREAM[2]; return z < lo + 4 * k ? RED[2] : INK; } return INK; } const cup = z > 0 ? 2.9 * k * (1 - 0.35 * Math.exp(-((s / 2.2) ** 2))) : 0; return z > 0 ? (z < cup ? LIP : z < cup + 0.8 ? FACE[1] : null) : z > lo - 0.9 - 3.6 * k ? (z > lo - 2.6 * k && a < 6 ? LIP[3] : LIP) : z > lo - 1.8 - 3.6 * k ? FACE[1] : null; };
  const brown = (q: V3): Ramp | RGB => {
    const [f, s, u] = q, a = Math.abs(s); if (P.puff > 0.05 && f > 6 && hyp((a - 17) / 7, (u + 11) / 5) < P.puff) return RED[2];
    const m0 = mouth(q); if (m0) return m0;
    if (f > 0 && Math.abs(f - 6.5 - (u + 34) * 0.06) < 1.5 && u < -3) return Math.abs(f - 6.5 - (u + 34) * 0.06) > 0.9 ? INK : GOLD; // ремешок бороды вдоль челюсти
    return FACE;
  };
  const face = skin(brown, { wear: 0.03, carve: true });
  /** Место носа: отбит вместе с краской, остался светлый песчаник в форме носа, борозды от долота и две дырки. */
  const rough: Dec = (q, n, p) => {
    const [f, s, u] = q, a = Math.abs(s); if (f > 8 && u < 5 && u > -14.5) {
      const W = (u > -7 ? 2.9 + (5 - u) * 0.36 : 7.2 - Math.max(0, -10 - u) ** 2 * 0.22) + (h2(Math.floor(u / 1.9), s > 0 ? 1 : 2, 7) - 0.5) * 1.3, d = Math.min(W - a, (u + 14) * 0.9, 5 - u);
      if (d > 0) { if (d < 0.8) return u > 1 || s < 0 ? SAND[0] : SAND[1]; if (hyp((a - 3.2) / 1.7, (u + 11) / 1.5) < 1) return INK; const g = u + s * 0.75, k = ((g % 4.6) + 4.6) % 4.6; return k < 0.9 ? SAND[1] : k < 1.9 ? CHIP[3] : SAND[3]; }
    }
    return face(q, n, p);
  };
  out.push(...part('голова', [ell(hc, hm, [28.5, 27.5, 33], FACE, 0, rough), ell(h(6, 0, -18), hm, [20.5, 20, 16.5 + op * 2.5], FACE, 7, (q, n, p) => rough([q[0] + 6, q[1], q[2] - 18], n, p)), ...[1, -1].flatMap((e) => [ell(h(15, e * 14.5, -8.5), hm, [9.5, 8, 6.5], FACE, 5, (q, n, p) => rough([q[0] + 15, q[1] + e * 14.5, q[2] - 8.5], n, p)), ell(h(4, e * 29.5, -1), basis(e * 0.7, 0, 0, hm), [4.5, 7, 11], FACE, 1.5, skin((q) => { const g = hyp(q[1] / 7, q[2] / 11); return q[0] > 0 && g < 0.62 ? (g > 0.44 ? FACE[0] : FACE[1]) : FACE; }))])]));
  for (const e of [1, -1]) out.push(...part('серьга', [ell(h(7.5, e * 32.5, -15.5), basis(e * 0.5, 0, 0, hm), [1.8, 4.6, 4.6], GOLD, 0, skin((q) => { const g = hyp(q[1], q[2]); return g < 2 ? RED : g < 2.8 ? INK : GOLD; }, { wear: 0, carve: true })), ell(h(7.5, e * 32.5, -23), hm, [2, 2, 3.8], TEAL, 0, skin(() => TEAL, { wear: 0 }))]));
  // накладная борода фараона: косичка с золотым кончиком, загнута вперёд
  { const pt = [[17, 0, -33], [20.5, 0, -41], [22.5, 0, -50], [25, 0, -58], [30, 0, -63]] as V3[], sw = Math.sin(P.breath * 0.7) * P.c * 0.8, bd = skin((_q, _n, p) => { const l = inv(hm, sub(p, hc)), z = -l[2] - l[0] * 0.3 + Math.abs(l[1]) * 0.9, k = ((z % 5.4) + 5.4) % 5.4; return k < 1 ? INK : k < 2.2 ? GOLD : LAPIS; }, { wear: 0, carve: true }); for (let i = 0; i < 4; i++) out.push(...part('борода', [cone(h(...add(pt[i], [0, sw * i * 0.4, 0])), h(...add(pt[i + 1], [0, sw * (i + 1) * 0.4, 0])), 5.8 - i * 0.55, 5.3 - i * 0.55, LAPIS, 1, i === 3 ? skin(() => GOLD, { wear: 0 }) : bd)])); }
  if (P.tongue > 0.05) { const a = h(24.5, 0, -21.5), b = h(27 + P.tongue * 6, 0, -25 - P.tongue * 3); out.push(...part('язык', [cone(a, b, 4.4, 5, PINK, 1, (q) => (q[2] > 99 ? RED : null))])); }
  // глаза: миндаль с чёрной стрелкой, зрачок щёлкой, как у кота
  [1, -1].forEach((e, i) => {
    const c = h(22.6, e * 12.4, 5), em = basis(e * 0.47, 0.05, e * -0.12, hm), live = P.c > 0.12 + i * 0.03, lid = P.lid[i];
    out.push(...part('глаз', [ell(c, em, [4.4, 10.6, 9.4], CREAM, 0, (q) => {
      const y = q[1], z = q[2], al = Math.abs(z + (y * e < 0 ? 1.2 : -0.6) * Math.abs(y) / 10.6) / (9.6 * Math.sqrt(Math.max(0.001, 1 - Math.pow(Math.min(0.999, Math.abs(y) / 11), 1.7)))), rim = al > 0.84, top = 9.6 - lid * 17 - Math.abs(y) * 0.2, bot = -9.6 + P.puff * 6;
      if (al > 1.02) return live ? (al < 1.12 ? INK : matt(FACE)) : SAND;
      if (z > top || z < bot) return (z > top ? z < top + 1.8 : z > bot - 1.6) || (live && rim) ? (live ? INK : SAND[0]) : live ? matt(z > top ? LAPIS : FACE) : SAND;
      if (rim) return live ? INK : SAND[0];
      const gx = P.gaze[0] * 4.4 + (P.gaze[1] < -1 ? e * (P.gaze[1] + 1) * 7 : 0), gy = y - gx, gz = z - Math.max(-1, P.gaze[1]) * 3.4, g = hyp(gy, gz); // взгляд ниже −1 — глаза съезжаются к носу
      if (!live) return g < 2.6 ? SAND[0] : g < 6 ? SANDD : SAND;
      if (g < 6.8) { if (hyp(gy + 2.2, gz - 2.8) < 1.6) return CREAM[4]; return Math.abs(gy) < 1.9 * Math.sqrt(Math.max(0, 1 - (gz / 6.2) ** 2)) ? INK : g > 5.8 ? INK : g > 4.8 ? GREEN[0] : gz < -2.4 ? GOLD[3] : gz < 0.4 ? GREEN[3] : gz > 3 ? GREEN[1] : GREEN[2]; }
      return z > top - 2.6 ? CREAM[1] : CREAM[2];
    }), cone(at(c, em, [-1.5, e * 8.8, 0]), at(c, em, [-6, e * 17, 2]), 2.2, 1.1, BLACK, 0, skin(() => BLACK, { wear: 0 }))]));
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
    out.push(...part('кобра', [ell(add(a, m.u, -4.5), m, [2.8, 9.6, 10.4], TEAL, 2, skin((q) => { const g = hyp(q[1] / 9.6, q[2] / 10.4); return q[0] > 0 ? (Math.abs(q[1]) < 3.4 ? (((q[2] % 3) + 3) % 3 < 0.9 ? INK : GOLD) : g > 0.78 ? GOLD : hyp(Math.abs(q[1]) - 6, q[2] - 1.5) < 1.7 ? RED : TEAL) : TEAL; }, { wear: 0, c: cs, carve: true })), ...(cs > 0.5 ? [cone(at(a, m, [7.5, 0, 1.6]), at(a, m, [12.5, 1.6, 0.6]), 0.7, 0.4, RED), cone(at(a, m, [7.5, 0, 1.6]), at(a, m, [12.5, -1.6, 0.6]), 0.7, 0.4, RED)] : []), ell(at(a, m, [2.6, 0, 3.6]), m, [6.8, 5.2, 4.6], TEAL, 1, (q, nn, p) => (cs > 0.5 && q[0] > 0.6 && hyp(Math.abs(q[1]) - 3, q[2] - 1.4) < 1.6 ? (hyp(Math.abs(q[1]) - 3, q[2] - 1.4) < 0.8 ? INK : GOLD[2]) : tl(q, nn, p)))])); }
  const K = 1.2, sc = (v: V3): V3 => add(hc, sub(v, hc), K);
  for (let i = hd; i < out.length; i++) out[i] = scaled(out[i], hc, K);
  for (const e of [1, -1]) { // концы платка лежат на груди плоскими лентами
    const pw = P.paw[e > 0 ? 0 : 1], up = clamp((pw[2] - 58) / 22) * clamp((pw[0] - 50) / 25), a = sc(h(6, e * 22, -14)), b = mixV(add(W3(52 + cx, e * 19, 50 + br), dir(B, P.h), 0.3), W3(66 + cx, e * 8, 64), up) /* рука приподняла ленту */, u = norm(sub(a, b)), L = len(sub(a, b)) / 2, s0 = norm(cross(u, B.f)), f0 = norm(cross(s0, u)), f1 = norm(add(f0, s0, e * 0.55)), m: M3 = { f: f1, s: norm(cross(u, f1)), u }; out.push(...part('лента', [shape(mixV(a, b, 0.5), m, L + 14, (f, s, z) => (hyp(Math.max(Math.abs(f) - 0.8, 0), Math.max(Math.abs(s) - 7.5 - z * 0.06, 0), Math.max(Math.abs(z) - L, 0)) - 1.8) * 0.9, LAPIS, skin((q) => { const z = q[2] + L, k = ((q[2] % 9) + 9) % 9; if (z < 5) return z > 3.8 ? INK : ((q[1] % 3.4) + 3.4) % 3.4 < 0.9 ? INK : GOLD; return k < 0.8 ? INK : k < 4.6 ? GOLD : LAPIS; }, { wear: 0.04, carve: true }))]));
  }
  // широкое ожерелье из бус: кольца вокруг шеи, по краю капли; спереди скарабей
  { const NK = W3(33 + cx, 0, 76 + br), bead = skin((_q, _n, p) => { const l = sub(back(p), [33 + cx, 0, 76 + br]), d = hyp(l[0] * 0.95, l[1] * 0.92, l[2] * 0.8), a = Math.atan2(l[1], l[0]), i = Math.floor((d - 17) / 4.3), x = d - 17 - i * 4.3, N = [0, 30, 0, 38, 0, 34][i] ?? 0; if (x < 0.8) return INK; if (!N) return GOLD; const t = ((a / (Math.PI * 2)) * N * 1.6 + 99) % 1; if (t < 0.16) return INK; const c = Math.floor((a / (Math.PI * 2)) * N * 1.6 + 99); return i === 1 ? (c & 1 ? LAPIS : RED) : i === 3 ? (c % 3 ? TEAL : CREAM) : c & 1 ? RED : LAPIS; }, { wear: 0.02, loc: onBody, carve: true });
    const el0 = ell(chest, basis(0, 0.2, 0, B), [27.6, 30.8, 36.4], GOLD, 0, bead); void NK; out.push(...part('ожерелье', [{ ...el0, cuts: [{ n: norm([-0.62, 0, -0.78]), d: -10 }] }]));
    const sm0 = basis(0, -0.12, 0, B), sc0 = W3(55.5 + cx, 0, 40 + br); out.push(...part('ожерелье', [ell(sc0, sm0, [3.4, 6, 7.4], LAPIS, 0, skin((q) => (Math.abs(q[1]) < 0.6 && q[2] < 2 ? INK : Math.abs(q[2] - 2.4) < 0.7 ? INK : q[2] > 2.4 ? TEAL : LAPIS), { wear: 0, loc: onBody, carve: true })), ell(at(sc0, sm0, [0, 0, 10]), sm0, [2.4, 4, 4], RED, 0, skin((q) => (hyp(q[1], q[2]) > 2.9 ? GOLD : RED), { wear: 0, loc: onBody, carve: true })), ...[1, -1].flatMap((e) => [0, 1, 2].map((k) => cone(at(sc0, sm0, [-0.5, e * 5, 1 - k * 3]), at(sc0, sm0, [-2.5, e * (15 - k * 2.5), 8 - k * 5]), 1.9, 1.2, [GOLD, TEAL, GOLD][k], 0, skin(() => [GOLD, TEAL, GOLD][k], { wear: 0, loc: onBody, carve: true }))))])); }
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
/** Его история, вырезанная на постаменте: был нос — пришли с долотом — улетел в Нил — горюет — крадёт чужие — ни один не подошёл. */
const TALE = [
  ['.......####..........', '......######.........', '.....########........', '.....##.#####........', '.....########rr......', '.....########rrr.....', '....#########rr......', '....##.#####.........', '...###..####.........', '..##############.....', '.################....', '.################....', '.###.########.#####..', '.###...........#####.'],
  ['..............bbb....', '..####.......bbbbb...', '.######......b.bbb...', '.##.###......bbbb....', '.######.....##b......', '.######....##.bb.....', '.######r..##..bbbb...', '.######rr##...b.bb...', '.######r......bbb....', '.##.##........bbb....', '.######.......b.b....', '..####........b.b....', '.######......bb.bb...'],
  ['......##......#......', '.....##......#.......', '.......rr..#.........', '.#....rrr............', '..#..rrrr...###......', '....rrrrrr...........', '...rrrrrrr...........', '...rr.rr.r...#.......', '....rrrrr.....#......', '.#.............#.....', '#....#...............', 'bb...b..bb..bb..bb...', '..bbb.bb..bb..bb..bbb', 'bb..bb..bb..bb..bb...'],
  ['.....#########.......', '....###########......', '...#############.....', '...##..#####..##.....', '..###.b#####b.###....', '..####b#####b####....', '..####b#...#b####....', '..##.#b##.##b#.##....', '..##..#######..##....', '..##..##...##..##....', '..##..#.###.#..##....', '..##...#####...##....', '..##....###....##....'],
  ['.............bbb.....', '............bbbbb....', '.#####......b.bbb....', '########.rrrrbbbb....', '#########rrrrbbbb....', '########.....bbb.....', '.#####......bbbbb....', '...........bbbbbbb...', '...........b.bbb.b...', '.............bbb.....', '.............b.b.....', '.............b.b.....', '............bb.bb....'],
  ['...r.....r.....r.....', '..rr....rr....rr.....', '.rrr...rrr...rrr.....', 'rrrr..rrrr..rrrr.....', 'rr.r..rr.r..rr.r.....', '.....................', '#...#.#...#.#...#....', '.#.#...#.#...#.#.....', '..#.....#.....#......', '.#.#...#.#...#.#.....', '#...#.#...#.#...#....'],
];
/** Постамент: карниз из лепестков, рельеф с историей, на торце крылатый нос, у подножия намело песка. */
export function plinth(open: number): Prim[] {
  void open; const box = (a: number, b: number, c: number, r = 1.5) => (f: number, s: number, u: number) => hyp(Math.max(Math.abs(f) - a, 0), Math.max(Math.abs(s) - b, 0), Math.max(Math.abs(u) - c, 0)) + Math.min(0, Math.max(Math.abs(f) - a, Math.abs(s) - b, Math.abs(u) - c)) - r;
  const chipd = (d: number, f: number, s: number, u: number): number => Math.max(d, ...[[104, 56, 4, 9], [-60, 58, 5, 6], [30, 58, -3, 5], [111, -20, 4, 6]].map(([a, b, c, r]) => r - hyp(f - a, s - b, u - c) + Math.sin(f * 0.9 + u * 1.3) * 0.8)), broken = (f: number, s: number, u: number) => [[104, 56, 4, 9], [-60, 58, 5, 6], [30, 58, -3, 5], [111, -20, 4, 6]].some(([a, b, c, r]) => hyp(f - a, s - b, u - c) < r + 1.3);
  const tale: Dec = (q, n) => {
    const N = inv(B, n), z = q[2];
    if (Math.abs(N[2]) > 0.6) return null; if (Math.abs(z) > 12.2) return Math.abs(z) < 13.2 ? INK : GOLD;
    if (N[1] > 0.6) { const k = Math.floor((q[0] + 99) / 33), x = q[0] + 99 - k * 33; if (k < 0 || k > 5) return null; if (x < 1.6 || x > 31.4) return MARB[1]; const T = TALE[k], i = Math.floor((x - 16.5) / 1.42 + 10.5), g = T.length, j = Math.floor(g / 2 - z / 1.42), ch = T[j]?.[i] ?? '.', un = T[j - 1]?.[i] ?? '.'; return ch === '#' ? GOLD : ch === 'r' ? RED : ch === 'b' ? LAPIS : un !== '.' ? MARB[0] : [MARB[1], MARB[1], MARB[1], MARB[2], MARB[2]].map((c, m) => (m < 2 ? MARB[0] : c)) as Ramp; }
    if (N[0] > 0.6) { const y = q[1], a = Math.abs(y), t = z + 9.5; if (t > 0 && t < 19) { const hw = t < 6 ? 7.4 - (t - 3) ** 2 * 0.28 : Math.max(2.6, 5.2 - (t - 6) * 0.3); if (a < hw) return t > 1 && t < 4 && Math.abs(a - 3.6) < 1.3 ? INK : RED; if (a < hw + 1.2) return INK; } if (a > 8 && a < 42) { const v = z - 7 - (a - 8) * 0.05, row = Math.floor(-v / 5), L = 42 - row * 9; if (row >= 0 && row < 3 && a < L) return -v % 5 < 1 || (a + row * 2) % 6 < 1 ? INK : [GOLD, TEAL, LAPIS][row]; } }
    return null;
  };
  const petal: Dec = (q, n) => { const N = inv(B, n); if (broken(q[0], q[1], q[2])) return SAND; if (Math.abs(N[2]) > 0.6) return null; const x = Math.abs(N[1]) > 0.6 ? q[0] : q[1], k = Math.floor(x / 6), t = x - k * 6; return q[2] > 3 ? GOLD : t < 0.9 ? INK : [LAPIS, GOLD, RED, GOLD][((k % 4) + 4) % 4]; };
  return [...part('постамент', [shape(at([0, 0, 0], B, [8, 0, 23]), B, 130, box(100, 47, 13.4), MARB, tale), shape(at([0, 0, 0], B, [8, 0, 40.6]), B, 134, (f, s, u) => chipd(box(103.5 + Math.max(0, u + 4) * 0.55, 50 + Math.max(0, u + 4) * 0.5, 3.6)(f, s, u), f, s, u) * 0.8, MARB, petal), shape(at([0, 0, 0], B, [8, 0, 6.4]), B, 134, box(105, 52, 2), MARB), shape(at([0, 0, 0], B, [8, 0, 1.6]), B, 138, box(110, 57, 1.2), MARB)])];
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
