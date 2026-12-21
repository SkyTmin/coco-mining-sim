// Что сквозь что проходит. Меряет по тем же формам, что рисуются: глубина, на которую точка ушла внутрь чужой формы.
//  clip <сек> <семя> [порог] [подробно: пара]
import { bladePts, bones, DK, heroPrims, joint } from '../src/hero';
import { len, mixV, sd, sub, type Prim, type V3 } from '../src/sdf';
import { Sim } from '../src/sim';
import { thingPrims } from '../src/world';
const [sec, seed, lim0, want] = process.argv.slice(2);
const lim = +(lim0 ?? 1.5), s = new Sim(+seed);
const R: Record<string, { n: number; m: number; at: string; T: number }> = {}, N: Record<string, number> = {};
let all = 0, bad = 0; const long: Record<string, number> = {};
const depth = (ps: Prim[], v: V3) => { let d = 0; for (const p of ps) { if (Math.abs(p.c[0] - v[0]) > p.br || Math.abs(p.c[1] - v[1]) > p.br || Math.abs(p.c[2] - v[2]) > p.br) continue; d = Math.max(d, -sd(p, v[0], v[1], v[2])); } return d; };
const seg = (a: V3, b: V3, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => mixV(a, b, i / n));
let cur = new Set<string>();
const note = (k: string, d: number) => { if (d <= lim) return; cur.add(k); const r = (R[k] ??= { n: 0, m: 0, at: '', T: 0 }); r.n++; if (d > r.m) { r.m = d; r.at = s.act.name; r.T = s.T; } if (want === k) console.log(s.T.toFixed(2), s.act.name, d.toFixed(1)); };
while (s.T < +sec) {
  s.tick(); if (s.stop) continue; all++; cur = new Set(); N[s.act.name] = (N[s.act.name] ?? 0) + 1;
  const P = s.pose, th = s.things.map((t) => ({ k: t.k as string, ps: thingPrims(t), hand: t.ps.some((q) => q.hand >= 0), held: t.ps.some((q) => q.held) }));
  for (const dem of s.rift.on && s.rift.d1 > s.rift.d0 ? (s.rift.d0 < -400 ? [true] : [false, true]) : [false]) {
    const k = dem ? DK : 1, b = bones(P, k), pr = heroPrims(P, b, dem, s.T), G: Record<string, Prim[]> = {}, D = dem ? '*' : '';
    for (const p of pr) (G[p.g!] ??= []).push(p);
    const free = s.sw.mode === 'out';
    if (P.out > 0.05) {
      const bl = bladePts(P).flatMap((v, i, a) => (i ? seg(a[i - 1], v, 2).slice(1) : [v]));
      for (const g of ['body', 'bow', 'leg', 'foot', 'head', 'horn', 'hair', 'lock', 'sheath', 'slv0', 'slv1', ...(s.grip || s.sw.mode === 'noto' ? [] : ['arm0', 'hand0']), 'arm1', 'low']) if (G[g] && (free || g !== 'sheath')) note(D + 'клинок→' + g, Math.max(...bl.map((v) => depth(G[g], v))));
      note(D + 'клинок→земля', Math.max(...bl.map((v) => -v[2])));
      for (const t of th) if (!t.held && !t.hand) note(D + 'клинок→' + t.k, Math.max(...bl.map((v) => depth(t.ps, v))));
    }
    const sh = G.sheath.flatMap((p, i) => seg(p.r!, p.b!, 3).slice(i ? 1 : 2));
    for (const g of ['body', 'bow', 'leg', 'foot', 'arm0', 'arm1', 'lock', 'low']) if (G[g]) note(D + 'ножны→' + g, Math.max(...sh.map((v) => depth(G[g], v))));
    note(D + 'ножны→земля', Math.max(...sh.map((v) => -v[2])));
    for (const t of th) note(D + 'ножны→' + t.k, Math.max(...sh.map((v) => depth(t.ps, v))));
    for (let i = 0; i < 2; i++) {
      const h = P.hands[i], fore = G['arm' + i].slice(0, 2), ax = [...seg(fore[1].r!, h, 4), ...seg(mixV(fore[0].r!, fore[0].b!, 0.6), fore[0].b!, 2)];
      for (const g of ['body', 'leg', 'head', 'hair', 'bow']) note(D + `рука${i}→` + g, Math.max(...ax.map((v) => depth(G[g], v))));
      note(D + `рука${i}→рука${1 - i}`, s.grip || s.sw.mode === 'noto' ? 0 : Math.max(...ax.map((v) => depth(G['arm' + (1 - i)], v))));
      for (const t of th) if (!t.hand) note(D + `рука${i}→` + t.k, Math.max(...ax.map((v) => depth(t.ps, v))));
      note(D + `рука${i} оторвана`, len(sub(h, b.sh[i])) - 34 * k);
const bag = G['slv' + i]?.at(-1);
      if (bag) { const m = bag.m!, hg = Math.sqrt(Math.max(1, bag.br ** 2 - 185)) - 3, sm: V3[] = []; for (const a of [-9, 0, 9]) for (const c of [-1, -0.5, 0, 0.5]) sm.push([0, 1, 2].map((q) => bag.c[q] + m.f[q] * a + m.u[q] * hg * c) as V3); for (const g of ['body', 'leg', 'head', 'sheath']) note(`рукав${i}→` + g, Math.max(...sm.map((v) => depth(G[g], v)))); }
    }
    for (const t of th) if (!t.hand) for (const g of ['leg', 'body', 'head']) note(D + g + '→' + t.k, Math.max(...G[g].flatMap((p) => (p.r && p.b ? seg(p.r, p.b, 3) : [p.c])).map((v) => depth(t.ps, v))));
  }
  if (cur.size) { bad++; long[s.act.name] = (long[s.act.name] ?? 0) + 1; }
}
void joint;
console.log(`семя ${seed}: кадров ${all}, с проходом насквозь ${((100 * bad) / all).toFixed(1)}%`);
for (const [k, r] of Object.entries(R).sort((a, b) => b[1].n * b[1].m - a[1].n * a[1].m).slice(0, 60)) console.log(`${k.padEnd(22)} ${((100 * r.n) / all).toFixed(1).padStart(5)}%  до ${r.m.toFixed(1)}  (${r.at} @${r.T.toFixed(1)})`);
console.log('по сценкам, % кадров:', Object.entries(N).map(([k, n]) => `${k} ${((100 * (long[k] ?? 0)) / n).toFixed(0)}`).join(', '));
