// Сводка жизни без картинки: node dist/stats.mjs <секунд> <семя>
import { Brain } from '../src/engine/brain';
import { FPS } from '../src/engine/track';
const secs = +(process.argv[2] ?? 600);
const seed = +(process.argv[3] ?? 1);
const b = new Brain(seed);
const S = b.S;
const count: Record<string, number> = {};
const log: string[] = [];
let prev = '';
let prevN = -1;
let maxJerk = 0;
let jerkAt = '';
let py = S.hero.yaw;
let crabsNight = 0;
const seen = new Set<number>();
const time: Record<string, number> = {};
const home = new Set(['emerge', 'enter', 'hide', 'peek', 'doorLook', 'doorIdle', 'dig', 'sink', 'seal', 'sleep', 'bust', 'place', 'pick']);
const onRocks: Record<string, number> = {};
for (let i = 0; i < secs * FPS; i++) {
  b.tick(1 / FPS);
  const d = Math.abs(Math.atan2(Math.sin(S.hero.yaw - py), Math.cos(S.hero.yaw - py))) * 180 / Math.PI;
  if (d > maxJerk) { maxJerk = d; jerkAt = `${S.T.toFixed(1)}с ${S.act.name}`; }
  py = S.hero.yaw;
  time[S.act.name] = (time[S.act.name] ?? 0) + 1 / FPS;
  if (S.hero.base === 'out' && !home.has(S.act.name) && b.bodyClear(S.hero.x, S.hero.y, S.hero.yaw) < -8) { onRocks[S.act.name] = (onRocks[S.act.name] ?? 0) + 1 / FPS; if (process.env.ROCKS && i % 24 === 0) console.log('rock', S.T.toFixed(0), S.act.name, S.hero.x.toFixed(0), S.hero.y.toFixed(0), S.hero.yaw.toFixed(2), b.bodyClear(S.hero.x, S.hero.y, S.hero.yaw).toFixed(0), prev); }
  if (S.act.n !== prevN) {
    prevN = S.act.n;
    count[S.act.name] = (count[S.act.name] ?? 0) + 1;
    if (S.act.name === prev) log.push(`повтор ${prev} @${S.T.toFixed(1)}`);
    prev = S.act.name;
    if (['slowmo', 'hide', 'vision', 'freeze', 'seal', 'bust'].includes(S.act.name)) log.push(`${S.act.name} @${S.T.toFixed(0)}`);
  }
  for (const p of S.world.prey) if (p.kind === 'crab' && S.day < 0.15 && !seen.has(p.id)) { seen.add(p.id); crabsNight++; }
}
const tot = Object.values(count).reduce((a, b) => a + b, 0);
console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(' '));
console.log(`всего ${tot}; поворотов ${(100 * (count.turn ?? 0) / tot).toFixed(0)}%; макс. рывок ${maxJerk.toFixed(1)}° (${jerkAt}); ночных раков ${crabsNight}`);
console.log(`время в поворотах ${(100 * (time.turn ?? 0) / secs).toFixed(0)}%`);
console.log('на камнях/норе, с: ' + Object.entries(onRocks).map(([k, v]) => `${k}:${v.toFixed(1)}`).join(' '));
console.log(log.join(' | '));
