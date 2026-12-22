// Проверка одной жизни: check <семя> <сек> <потолок времени, с> [занятие]. С занятием — только оно, и с номерами кадров.
// Ищет поломки, про красоту не знает ничего.
import { project, W, H } from '@art/engine/camera';
import { BAND, Px } from '@art/engine/draw';
import { compose as usual, type Life, type Painting } from '@art/engine/frame';
import { add, dot, len, mixV, norm, sub, type V3 } from '@art/engine/math';
import { sd, type Prim } from '@art/engine/shapes';
import painting from '@art/src/painting';

const art: Painting = painting, compose = art.compose ?? usual, [seed, sec, cap] = process.argv.slice(2, 5).map(Number), only = process.argv[5], t0 = performance.now();
const DEEP = 3; // пикселей экрана: мельче глаз не видит, это касание
const bad: string[] = [], note: string[] = [];
const s = art.create(seed);

// ——— 1. Помощники в браузере рисуют то же, что один поток; каждый живёт отдельно, поэтому ловится и чужая случайность ———
if (!only) {
  const one = art.create(seed), team = [0, 1, 2].map(() => art.create(seed)), a = new Px(), b = new Px(), ps = team.map(() => new Px()), ms: number[] = [];
  let diff = 0, n = 0, where = '';
  const go = (l: Life) => { for (let i = 0; i < 23; i++) l.tick(); };
  while (n < 40 && performance.now() - t0 < cap * 400) {
    [one, ...team].forEach(go);
    const t = performance.now(); compose(one, a); ms.push(performance.now() - t);
    team.forEach((l, k) => { BAND.n = 3; BAND.k = k; compose(l, ps[k], 'draw'); }); BAND.n = 1; BAND.k = 0;
    compose(one, b, 'merge', ps); n++;
    if (a.data.some((v, i) => v !== b.data[i])) { diff++; where ||= `${one.now} @${one.T.toFixed(1)}`; }
  }
  if (diff) bad.push(`кадр помощников не совпал с обычным: ${diff} из ${n} (${where}). Обычная причина — Math.random или часы вместо rng(семя)`);
  ms.sort((x, y) => x - y); note.push(`кадр ${ms[n >> 1].toFixed(0)} мс`);
}

// ——— 2. Что сквозь что проходит ———
const RING: V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.58, 0.58, 0.58], [-0.58, 0.58, 0.58], [0.58, -0.58, 0.58], [-0.58, -0.58, 0.58], [0.58, 0.58, -0.58], [-0.58, 0.58, -0.58], [0.58, -0.58, -0.58], [-0.58, -0.58, -0.58]];
/** Точки внутри формы: по оси и чуть под поверхностью (на 4 единицы, у тонкой — на полпути). Касание боками — не проход. */
const under = (r: number) => r - Math.min(r / 2, 4);
function inside(p: Prim): V3[] {
  const out: V3[] = [];
  if (p.t === 1) {
    const a = p.r!, b = p.b!, n = norm(sub(b, a)), u = norm(Math.abs(n[2]) < 0.9 ? [n[1], -n[0], 0] : [0, n[2], -n[1]]), v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    for (let i = 0; i <= 4; i++) { const c = mixV(a, b, i / 4), r = under(p.ra! + (p.rb! - p.ra!) * (i / 4)); out.push(c); if (r > 2) out.push(add(c, u, r), add(c, u, -r), add(c, v, r), add(c, v, -r)); }
    return out;
  }
  if (sd(p, p.c[0], p.c[1], p.c[2]) > -0.3) return out;
  out.push(p.c);
  for (const d of RING) { let t = 0; for (let i = 0; i < 12; i++) { const q = -sd(p, p.c[0] + d[0] * t, p.c[1] + d[1] * t, p.c[2] + d[2] * t); if (q < 0.3) break; t += q; } out.push(add(p.c, d, under(t))); }
  return out;
}
/** Самая нижняя точка формы. */
const low = (p: Prim): number => p.t === 1 ? Math.min(p.r![2] - p.ra!, p.b![2] - p.rb!) : p.t === 0 && !p.cuts?.length ? p.c[2] - Math.hypot(p.m!.f[2] * p.r![0], p.m!.s[2] * p.r![1], p.m!.u[2] * p.r![2]) : Math.min(p.c[2], ...inside(p).map((v) => v[2] - 2));
interface Part { ps: Prim[]; pts: V3[]; c: V3; r: number }
const ok = new Set(art.joined.flatMap(([a, b]) => [a + '|' + b, b + '|' + a])), seen = new Set<string>();
type Hit = { n: number; m: number; at: string; fr: number[] };
const clip: Record<string, Hit> = {}, jerk: Record<string, Hit> = {}, jump: Record<string, Hit> = {}, slip: Record<string, Hit> = {};
const hit = (R: Record<string, Hit>, k: string, m: number) => { const h = (R[k] ??= { n: 0, m: 0, at: '', fr: [] }); h.n++; h.fr.push(frames); if (m > h.m) { h.m = m; h.at = `${s.now} @${s.T.toFixed(1)}`; } };
const depth = (A: Part, B: Part): number => {
  if (len(sub(A.c, B.c)) > A.r + B.r) return 0;
  let d = 0;
  for (const v of A.pts) for (const p of B.ps) if (Math.abs(p.c[0] - v[0]) < p.br && Math.abs(p.c[1] - v[1]) < p.br && Math.abs(p.c[2] - v[2]) < p.br) d = Math.max(d, -sd(p, v[0], v[1], v[2]));
  return d * Math.max(0, project(A.c)[3]);
};
let frames = 0, looked = 0, dirty = 0, away = 0, leaps = 0;
let homes = 0; const past: Record<string, V3[]> = {}; let feet: V3[] | null = null; const acts = new Set<string>();
if (only) { if (!s.start) throw new Error('у этой картины нет start(): занятие по одному не проверить'); while (s.T < 8) s.tick(); s.start(only); }
const from = s.T, runs = (a: number[]) => { const o: string[] = []; for (let i = 0; i < a.length; i++) { const b = a[i]; while (i + 1 < a.length && a[i + 1] - a[i] <= 2) i++; o.push(b === a[i] ? `${b}` : `${b}–${a[i]}`); } return o.slice(0, 9).join(' '); };
while (s.T - (only ? from : 0) < sec && performance.now() - t0 < cap * 1000) {
  s.tick(); frames++; if (s.home) homes++; acts.add(s.now);
  // дрожь, рывки, пропажа
  let out = true;
  for (const [k, v] of Object.entries(s.marks())) {
    if (v.some((x) => !Number.isFinite(x))) { bad.push(`точка «${k}» улетела в никуда: ${s.now} @${s.T.toFixed(1)}`); s.T = 1e9; break; }
    const q = project(v); if (q[0] > 0 && q[0] < W && q[1] > 0 && q[1] < H && q[2] > 0) out = false;
    const h = (past[k] ??= []); h.push([...v]); if (h.length > 4) h.shift(); if (h.length < 4) continue;
    const d = [1, 2, 3].map((i) => sub(h[i], h[i - 1]));
    const e = Math.min(...d.map(len)); if (e > 0.9 && !s.leap && dot(d[0], d[1]) < 0 && dot(d[1], d[2]) < 0) hit(jerk, k, e);
    if (len(d[2]) > 28 && len(sub(d[2], d[1])) > 24) { // быстрый взмах разгоняется, скачок — нет
      if (s.leap) leaps++; else hit(jump, k, len(d[2])); }
  }
  if (out) away++;
  const f = s.feet?.(); if (f && feet) f.forEach((p, i) => { const w = feet![i]; if (p[2] < 0.6 && w[2] < 0.6) { const d = Math.hypot(p[0] - w[0], p[1] - w[1]); if (d > 0.8) hit(slip, `ступня ${i + 1}`, d); } }); feet = f?.map((p) => [...p] as V3) ?? null;
  if (frames % 2) continue;
  looked++;
  const G = new Map<string, Prim[]>();
  s.bodies().forEach((b) => b.prims.forEach((p) => { const g = p.g ?? 'без имени'; seen.add(g); (G.get(g) ?? G.set(g, []).get(g)!).push(p); }));
  const L = [...G].map(([g, ps]): [string, Part] => { let c: V3 = [0, 0, 0]; for (const p of ps) c = add(c, p.c, 1 / ps.length); return [g, { ps, pts: ps.flatMap(inside), c, r: Math.max(...ps.map((p) => len(sub(p.c, c)) + p.br)) }]; });
  for (const [g, pts] of Object.entries(s.lines?.() ?? {})) { if (!pts.length) continue; seen.add(g); const c = mixV(pts[0], pts[pts.length - 1], 0.5); L.push([g, { ps: [], pts, c, r: Math.max(...pts.map((v) => len(sub(v, c)))) }]); }
  let any = false;
  for (let i = 0; i < L.length; i++) {
    const [a, A] = L[i], z = (((s as { low?: number }).low ?? 0) - Math.min(...(A.ps.length ? A.ps.map(low) : A.pts.map((v) => v[2])))) * Math.max(0, project(A.c)[3]); if (z > DEEP && !ok.has(a + '|земля')) { any = true; hit(clip, a + ' → земля', z); }
    for (let j = i + 1; j < L.length; j++) { const [b, B] = L[j]; if (ok.has(a + '|' + b)) continue; const d = Math.max(depth(A, B), depth(B, A)); if (d > DEEP) { any = true; hit(clip, `${a} ↔ ${b}`, d); } }
  }
  if (any) dirty++;
}
const pc = (n: number, of: number) => ((100 * n) / (of || 1)).toFixed(1) + '%';
const list = (R: Record<string, Hit>, of: number) => Object.entries(R).sort((a, b) => b[1].n * b[1].m - a[1].n * a[1].m).slice(0, 8).map(([k, h]) => `      ${k}: ${pc(h.n, of)} кадров, до ${h.m.toFixed(h.m < 1 ? 1 : 0)} ${only ? 'кадры ' + runs(h.fr) : `(${h.at})`}`).join('\n');
if (seen.has('без имени')) bad.push('есть формы без имени: подпиши их part(…), иначе проход сквозь них не виден');
for (const [a, b] of art.joined) for (const x of [a, b]) if (x !== 'земля' && s.T >= sec && s.T < 1e8 && !seen.has(x)) note.push(`в joined есть «${x}», а такой части в этой жизни не было`);
if (dirty > looked * 0.05) bad.push(`проходит насквозь: ${pc(dirty, looked)} кадров (потолок 5%)\n${list(clip, looked)}`); else if (dirty) note.push(`насквозь ${pc(dirty, looked)}\n${list(clip, looked)}`);
const jn = Object.values(jerk).reduce((a, h) => a + h.n, 0); if (jn > frames * 0.005) bad.push(`дрожь: ${pc(jn, frames)}\n${list(jerk, frames)}`);
if (Object.keys(jump).length) bad.push(`рывок: точка перескочила с места на место\n${list(jump, frames)}`);
const sn = Object.values(slip).reduce((a, h) => a + h.n, 0); if (sn > frames * 0.01) bad.push(`ступни едут по земле\n${list(slip, frames)}`);
if (away > frames * 0.3) bad.push(`героя не видно ${pc(away, frames)} времени`);
note.push(`занятий ${acts.size}`); if (s.home === undefined) note.push('нет home — в Roblox уйдёт один кусок по кругу'); else if (homes < s.T / 60) bad.push(`в исходную позу (home) вставал ${homes} раз за ${s.T.toFixed(0)} с: для Roblox нужно хотя бы раз в минуту`); if (leaps) note.push(`нарочных бросков ${leaps}`);
if (s.T < sec) note.push(`прожито ${s.T.toFixed(0)} с из ${sec}: не хватило времени`);
console.log(`${bad.length ? '✗' : '✓'} ${only ?? `семя ${seed}`}: ${note.join('; ')}${bad.map((b) => '\n   ✗ ' + b).join('')}`);
process.exitCode = bad.length ? 1 : 0;
