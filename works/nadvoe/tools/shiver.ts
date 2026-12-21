// Дрожь: точка мечется туда-сюда между кадрами (в осях тела). Считает локти, кисти, острие и конец ножен.
import { basis, inv, len, sub, type V3 } from '../src/sdf';
import { Sim } from '../src/sim';
const [sec, seed] = process.argv.slice(2).map(Number), s = new Sim(seed);
const H: Record<string, V3[]> = {}, R: Record<string, { n: number; m: number; at: string; j: number; ja: string }> = {}; let n = 0;
while (s.T < sec) {
  s.tick(); if (s.stop) continue; n++;
  const P = s.pose, m = basis(P.yaw), L = (v: V3) => inv(m, sub(v, P.o));
  const q: Record<string, V3> = { 'локоть лев': L(P.elb![0]), 'локоть прав': L(P.elb![1]), 'кисть лев': L(P.hands[0]), 'кисть прав': L(P.hands[1]), 'клинок': inv(m, P.blade).map((v) => v * 60) as V3, 'ножны': inv(m, P.sheath.d).map((v) => v * 60) as V3, 'рукав лев': L(P.slv[0]), 'рукав прав': L(P.slv[1]) };
  for (const [k, v] of Object.entries(q)) {
    const h = (H[k] ??= []); h.push(v); if (h.length > 4) h.shift(); const r = (R[k] ??= { n: 0, m: 0, at: '', j: 0, ja: '' });
    if (h.length === 4) {
      const d = [1, 2, 3].map((i) => sub(h[i], h[i - 1])), a = d[0][0] * d[1][0] + d[0][1] * d[1][1] + d[0][2] * d[1][2], b = d[1][0] * d[2][0] + d[1][1] * d[2][1] + d[1][2] * d[2][2], e = Math.min(len(d[0]), len(d[1]), len(d[2]));
      if (a < 0 && b < 0 && e > 0.9) { r.n++; if (e > r.m) { r.m = e; r.at = s.act.name + ' @' + s.T.toFixed(1); } }
      const j = len(d[2]); if (process.argv[4] === k && j > 25) console.log(s.T.toFixed(2), s.act.name, s.sw.mode, j.toFixed(0), h[3].map((v) => v.toFixed(0)).join()); if (j > r.j) { r.j = j; r.ja = s.act.name + ' @' + s.T.toFixed(1); }
    }
  }
}
console.log(`семя ${seed}:`, Object.entries(R).map(([k, r]) => `${k} дрожь ${((100 * r.n) / n).toFixed(2)}% до ${r.m.toFixed(1)} (${r.at}), скачок ${r.j.toFixed(0)} (${r.ja})`).join('\n  '));
