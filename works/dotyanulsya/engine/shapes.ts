import { clamp, dot, hyp, inv, len, mix, mixV, sub, type M3, type RGB, type V3 } from './math';

// ——— Формы ———
export type Ramp = RGB[]; // от тени к свету, 4 ступени; [4] — блик
/** Раскраска: по месту на форме вернуть другую рампу или готовый цвет. */
export type Dec = (q: V3, n: V3, p: V3) => Ramp | RGB | null;
/** Рельеф: раскраска кладёт сюда, насколько точка светлее или темнее от чешуйки, шерстинки, морщины. */
export const REL = { v: 0 };
export interface Prim {
  t: 0 | 1 | 3; // эллипсоид, конус со скруглёнными концами, своя формула
  c: V3;
  br: number;
  k: number;
  mat: Ramp;
  dec?: Dec;
  m?: M3;
  r?: V3; // эллипсоид: радиусы; конус: начало
  b?: V3;
  ra?: number;
  rb?: number;
  fn?: (x: number, y: number, z: number) => number;
  noShadow?: boolean;
  flat?: boolean; // светится: без теней, самая светлая ступень по нормали
  g?: string; // часть: проверка по ним ищет, что сквозь что прошло
  cuts?: { n: V3; d: number }[]; // разрезы: остаётся сторона, где n·q < d (в осях формы)
}
export const ell = (c: V3, m: M3, r: V3, mat: Ramp, k = 0, dec?: Dec): Prim => ({ t: 0, c, m, r, br: Math.max(r[0], r[1], r[2]), k, mat, dec });
export function cone(a: V3, b: V3, ra: number, rb: number, mat: Ramp, k = 0, dec?: Dec): Prim {
  const c = mixV(a, b, 0.5);
  return { t: 1, c, r: a, b, ra, rb, br: len(sub(b, a)) / 2 + Math.max(ra, rb), k, mat, dec };
}
export const shape = (c: V3, m: M3, br: number, fn: Prim['fn'], mat: Ramp, dec?: Dec): Prim => ({ t: 3, c, m, br, k: 0, mat, fn, dec });

export function sd(p: Prim, x: number, y: number, z: number): number {
  let v = sd0(p, x, y, z);
  if (p.cuts && p.m) {
    const q = inv(p.m, [x - p.c[0], y - p.c[1], z - p.c[2]]);
    for (const c of p.cuts) v = Math.max(v, dot(q, c.n) - c.d);
  }
  return v;
}
function sd0(p: Prim, x: number, y: number, z: number): number {
  if (p.t === 1) {
    const a = p.r!, b = p.b!;
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
    return hyp(px - bx * h, py - by * h, pz - bz * h) - mix(p.ra!, p.rb!, h);
  }
  const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  const m = p.m!;
  const f = dx * m.f[0] + dy * m.f[1] + dz * m.f[2];
  const s = dx * m.s[0] + dy * m.s[1] + dz * m.s[2];
  const u = dx * m.u[0] + dy * m.u[1] + dz * m.u[2];
  if (p.t === 0) {
    const r = p.r!;
    const a = f / r[0], b = s / r[1], c = u / r[2];
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = a / r[0], b2 = b / r[1], c2 = c / r[2];
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  }
  return p.fn!(f, s, u);
}

/** Подписать формы одной частью: part('кисть', [ell(…), cone(…)]). */
export function part(g: string, ps: Prim[]): Prim[] { for (const p of ps) p.g = g; return ps; }
