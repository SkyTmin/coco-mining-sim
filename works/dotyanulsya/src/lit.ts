// Второй источник света: звезда или фонарь. Всё, что к нему повёрнуто, светлеет, рядом с ним отливает мятой.
import { hex, len, mix, sub, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { MINT } from './paint';
export interface Glow { p: V3; r: number; mint: number } // где, как далеко достаёт, сколько мяты в цвете
const memo = new Map<Ramp, Map<number, Ramp>>();
const TOP = [hex('#1c6c94'), MINT[1], MINT[2], MINT[3], MINT[4]];
/** Рампа на ступень светлее и с долей мяты. */
function up(r: Ramp, m: number, k: number): Ramp {
  let a = memo.get(r); if (!a) memo.set(r, (a = new Map())); const key = k * 100 + Math.round(m * 50); let q = a.get(key);
  if (!q) { q = r.map((_, i) => { const c = r[Math.min(r.length - 1, i + k)], t = TOP[Math.min(4, i + k)]; return c.map((v, j) => Math.round(mix(v, t[j], m))) as unknown as RGB; }); a.set(key, q); }
  return q;
}
export function lit(ps: Prim[], g: Glow): Prim[] {
  return ps.map((p) => { if (p.flat) return p; const d = p.dec; return { ...p, dec: (q, n, w) => {
    const c = d ? d(q, n, w) : null; if (c && typeof c[0] === 'number') return c; const ramp = (c as Ramp) ?? p.mat, v = sub(g.p, w), l = len(v), k = ((n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / l + 0.2) * 1.6 - l / g.r;
    return k > 0.75 ? up(ramp, g.mint, 2) : k > 0.2 ? up(ramp, g.mint * 0.6, 1) : c; } }; });
}
