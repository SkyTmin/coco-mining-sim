// Долгая жизнь: рывки (скачок головы и копыт за кадр), выход за край, NaN, частота сценок.
import { project, W } from '../src/sdf';
import { Sim } from '../src/sim';
const [sec, seed] = process.argv.slice(2).map(Number);
const s = new Sim(seed);
let ph: number[] | null = null, mj = [0, '', 0] as [number, string, number], slip = 0, slipA = '', reach = 0, off = 0, n = 0;
let pf = s.feet.map((f) => [...f.p]);
while (s.T < sec) {
  s.tick();
  const h = s.b.hc;
  if (h.some(Number.isNaN)) throw new Error('NaN ' + s.T + ' ' + s.act.name);
  if (ph) { const d = Math.hypot(h[0] - ph[0], h[1] - ph[1], h[2] - ph[2]); if (d > mj[0]) mj = [d, s.act.name, s.T]; }
  ph = [...h];
  if (s.act.name !== 'пришёл') s.feet.forEach((f, i) => { const d = Math.hypot(f.p[0] - pf[i][0], f.p[1] - pf[i][1]), r = Math.hypot(f.p[0] - s.x, f.p[1] - s.y); if (d > slip) { slip = d; slipA = s.act.name + ' @' + s.T.toFixed(1); } reach = Math.max(reach, r); });
  pf = s.feet.map((f) => [...f.p]);
  const q = project(h); n++;
  if (s.act.name !== 'пришёл' && (q[0] < 14 || q[0] > W - 14)) off++;
}
const c: Record<string, number> = {};
s.log.forEach((l) => { const k = l.replace(/^[\d.]+ /, ''); c[k] = (c[k] ?? 0) + 1; });
console.log(`семя ${seed}: голова макс ${mj[0].toFixed(1)}/кадр (${mj[1]} @${mj[2].toFixed(1)}); копыто макс ${slip.toFixed(1)}/кадр (${slipA}), дальше всего от тела ${reach.toFixed(0)}; у края ${((100 * off) / n).toFixed(1)}%; гиря ${s.bell.p.map((x) => x.toFixed(0))}; железок ${s.items.length}`, JSON.stringify(c));
