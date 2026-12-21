// Числа физики: ступни не едут и не отстают, верёвка не растягивается, пружина приходит к цели.
import { Feet, Rope, Springs } from '@art/engine/move';
import { basis, dir, len, sub, type V3 } from '@art/engine/math';
const bad: string[] = [], want = (ok: boolean, t: string) => { if (!ok) bad.push(t); };
for (const [v, n] of [[20, 2], [60, 2], [60, 4], [110, 4]]) {
  const home: V3[] = n === 2 ? [[0, 8, 0], [0, -8, 0]] : [[20, 9, 0], [20, -9, 0], [-20, 9, 0], [-20, -9, 0]], f = new Feet(home, n === 2 ? [0, 1] : [0, 1, 1, 0], 10, Math.min(0.28, 12 / v), 6);
  let yaw = 0, o: V3 = [0, 0, 0], far = 0, slide = 0, steps = 0, both = 0;
  for (let i = 0; i < 24 * 20; i++) {
    yaw += 0.02; const m = basis(yaw), vel: V3 = [m.f[0] * v, m.f[1] * v, 0]; o = [o[0] + vel[0] / 24, o[1] + vel[1] / 24, 0];
    const h = home.map((p) => { const q = dir(m, p); return [o[0] + q[0], o[1] + q[1], 0] as V3; }), was = f.f.map((q) => ({ p: q.p, t: q.t }));
    steps += f.step(1 / 24, h, vel).length; if (f.f.every((q) => q.t >= 0)) both++;
    f.f.forEach((q, k) => { far = Math.max(far, len(sub(q.p, h[k]))); if (was[k].t < 0 && q.t < 0) slide = Math.max(slide, len(sub(q.p, was[k].p))); });
  }
  want(slide === 0, `ступня едет ${slide}`); want(both === 0, 'все ноги в воздухе'); want(far < 30 + v * 0.15, `ступня отстала на ${far.toFixed(0)} при ${v}`); want(steps > 20, `шагов мало: ${steps}`);
  console.log(`  скорость ${v}, ног ${n}: шагов ${steps} за 20 с, дальше всего от тела ${far.toFixed(0)}`);
}
{ const r = new Rope([0, 0, 90], 8, 8); let worst = 0; for (let i = 0; i < 480; i++) { r.step(1 / 24, [Math.sin(i * 0.2) * 40, 0, 90], (k) => [Math.sin(i * 0.05 + k) * 120, 0, 0]); for (let k = 1; k < 8; k++) worst = Math.max(worst, Math.abs(len(sub(r.p[k], r.p[k - 1])) - 8) / 8); } want(worst < 0.25, `верёвка тянется на ${(worst * 100).toFixed(0)}%`); console.log(`  верёвка: звено меняет длину не больше чем на ${(worst * 100).toFixed(0)}%`); }
{ const s = new Springs({ a: [0, 10, 0.6] }); s.to.a = 1; let top = 0; for (let i = 0; i < 72; i++) { s.step(1 / 24); top = Math.max(top, s.now.a); } want(Math.abs(s.now.a - 1) < 0.01 && top > 1.03 && top < 1.3, `пружина: ${s.now.a}, перелёт ${top}`); s.rest(); for (let i = 0; i < 72; i++) s.step(1 / 24); want(Math.abs(s.now.a) < 0.01, 'пружина не вернулась'); }
if (bad.length) { console.error(bad.join('\n')); process.exitCode = 1; }
