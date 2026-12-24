// Посмотреть картину: still <сек> <семя> <png> | sheet <сек|занятие> <семя> <png> <шаг> <сколько> | life <сек> <семя> <mp4> <с какой> | log <сек> <семя>
import { spawn, spawnSync } from 'node:child_process';
import { H, W } from '@art/engine/camera';
import { Px } from '@art/engine/draw';
import { compose as usual, lens, type Life, type Painting } from '@art/engine/frame';
import painting from '@art/src/painting';
import { measure } from './color';

const art: Painting = painting, make = art.compose ?? usual, compose = (l: Life, p: Px) => { make(l, p); lens(p, l); }, [cmd, ...a] = process.argv.slice(2), px = new Px(), s = art.create(+a[1]);
const raw = (w: number, h: number) => ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`];
const until = (t: number) => { while (s.T < t) s.tick(); };
const png = (w: number, h: number, k: number, out: string, input: Buffer) => { const r = spawnSync('ffmpeg', [...raw(w, h), '-i', '-', '-vf', `scale=${w * k}:${h * k}:flags=neighbor`, out], { input }); if (r.status) throw new Error('ffmpeg: ' + r.stderr); };
if (cmd === 'log') { until(+a[0]); console.log(s.log.join(' | ')); }
else if (cmd === 'still') { until(+a[0]); s.tick(); compose(s, px); png(W, H, 3, a[2], Buffer.from(px.data)); console.log(s.now, a[2]); console.log(measure(px.data).text); }
else if (cmd === 'sheet') {
  if (Number.isNaN(+a[0])) { until(3); if (!s.start) throw new Error('у картины нет start(): листом можно смотреть только с секунды'); s.start(a[0]); } else until(+a[0]);
  const step = +a[3], n = +a[4], cols = Math.min(5, n), rows = Math.ceil(n / cols), out = Buffer.alloc(cols * W * rows * H * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < step; k++) s.tick();
    compose(s, px);
    for (let y = 0; y < H; y++) Buffer.from(px.data.buffer, y * W * 4, W * 4).copy(out, ((Math.floor(i / cols) * H + y) * cols * W + (i % cols) * W) * 4);
  }
  png(cols * W, rows * H, 1, a[2], out); console.log(s.now, a[2]);
} else if (cmd === 'life') {
  until(+a[3]);
  const ff = spawn('ffmpeg', [...raw(W, H), '-r', '24', '-i', '-', '-vf', `scale=${W * 3}:${H * 3}:flags=neighbor`, '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', a[2]], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < +a[0] * 24; i++) { s.tick(); compose(s, px); if (!ff.stdin.write(Buffer.from(px.data))) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(s.log.join(' | '), a[2]);
}
