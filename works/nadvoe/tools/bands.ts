// Проверка: кадр, собранный из полос трёх помощников, совпадает с кадром одного потока. Заодно — время кадра по жизни.
import { BAND, Px } from '../src/sdf';
import { Sim } from '../src/sim';
import { compose } from '../src/stage';
const S = new Sim(2), a = new Px(), b = new Px(), ps = [new Px(), new Px(), new Px()];
let bad = 0, n = 0; const ms: number[] = [], w: number[] = [];
while (S.T < 100) {
  for (let i = 0; i < 11; i++) S.tick();
  let t = performance.now(); compose(S, a); ms.push(performance.now() - t);
  ps.forEach((p, k) => { BAND.n = 3; BAND.k = k; t = performance.now(); compose(S, p, 'draw'); w.push(performance.now() - t); }); BAND.n = 1; BAND.k = 0;
  compose(S, b, 'merge', ps); n++;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) { bad++; break; }
}
const q = (m: number[], p: number) => m.sort((x, y) => x - y)[Math.floor(m.length * p)].toFixed(0);
console.log(`кадров ${n}, расхождений ${bad}; один поток: половина до ${q(ms, 0.5)} мс, 95% до ${q(ms, 0.95)}; помощник: ${q(w, 0.5)} / ${q(w, 0.95)}`);
