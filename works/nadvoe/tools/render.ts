//  life <сек> <семя> <out.mp4> [масштаб] | sheet <семя> <сценка> <out.png> [шаг кадров] [сколько] | log <сек> <семя> | perf
import { spawn, spawnSync } from 'node:child_process';
import { H, Px, W } from '../src/sdf';
import { Sim } from '../src/sim';
import { compose } from '../src/stage';
const [cmd, ...a] = process.argv.slice(2);
const px = new Px();
const ACT: Record<string, string> = { 'гуляет': 'stroll', 'миэ': 'mie', 'грива': 'whirl', 'скачки': 'roppo', 'ката': 'kata', 'арбуз': 'melon', 'глыба': 'rock', 'фонарь': 'lamp', 'дарума': 'daruma', 'дремлет': 'rest', 'луна': 'moonCut', 'разрез': 'riftCut' };
if (cmd === 'log') {
  const s = new Sim(+a[1]);
  while (s.T < +a[0]) s.tick();
  console.log(s.log.join(' | '));
} else if (cmd === 'perf') {
  const s = new Sim(3); let t = 0, n = 0;
  for (let i = 0; i < 300; i++) { s.tick(); const t0 = performance.now(); compose(s, px); if (i > 60) { t += performance.now() - t0; n++; } }
  console.log('мс на кадр', (t / n).toFixed(1));
} else if (cmd === 'life') {
  const k = +(a[3] ?? 3), s = new Sim(+a[1]), from = +(a[4] ?? 0);
  while (s.T < from) s.tick();
  
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '24', '-i', '-', '-vf', `scale=${W * k}:${H * k}:flags=neighbor`, '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a[2]], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < +a[0] * 24; i++) {
    s.tick(); compose(s, px);
    if (!ff.stdin.write(Buffer.from(px.data))) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(s.log.join(' | '));
} else if (cmd === 'still') {
  const s = new Sim(+a[1]);
  while (s.T < +a[0]) s.tick();
  compose(s, px);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', `scale=${W * 3}:${H * 3}:flags=neighbor`, a[2]], { input: Buffer.from(px.data) });
} else if (cmd === 'sheet') {
  // лист кадров одной сценки, запущенной сразу
  const s = new Sim(+a[0]);
  while (s.T < 6) s.tick();
  for (let i = 0; i < +(a[5] ?? 0); i++) s.tick();
  const name = (ACT[a[1]] ?? a[1]) as 'mie';
  s.reset(); s.x = 0; s.y = -10; s.yaw = 1.5; s.sw.mode = 'sheath'; s.sw.out = 0;
  s.start(name, s[name]());
  for (let i = 0; i < +(a[6] ?? 0); i++) s.tick();
  const step = +(a[3] ?? 6), cnt = +(a[4] ?? 24), cols = 5, rows = Math.ceil(cnt / cols);
  const out = Buffer.alloc(cols * W * rows * H * 4);
  for (let n = 0; n < cnt; n++) {
    for (let i = 0; i < step; i++) s.tick();
    compose(s, px);
    for (let y = 0; y < H; y++) Buffer.from(px.data.buffer, y * W * 4, W * 4).copy(out, ((Math.floor(n / cols) * H + y) * cols * W + (n % cols) * W) * 4);
  }
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cols * W}x${rows * H}`, '-i', '-', a[2]], { input: out });
  console.log(s.log.at(-1), 'сейчас', s.act.name, s.T.toFixed(1));
}
