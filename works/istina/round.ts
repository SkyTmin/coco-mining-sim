// round <семя> <доля> <из скольких> <куда.mp4> <crf>: картина без исходной позы, зато с кругом. Пишем ровно один круг, от первой сценки до первой сценки.
// Доли считают разные процессы, build.sh потом склеивает их без пережатия.
import { H, W } from '@art/engine/camera'; import { Px } from '@art/engine/draw'; import { compose as usual, lens } from '@art/engine/frame'; import art from '@art/src/painting'; import { spawn } from 'node:child_process';
const [seed, k, K, out, crf] = process.argv.slice(2), probe: any = art.create(+seed); let n = 1, was = probe.now, L = 0; const first = probe.now;
while (!L) { probe.tick(); n++; if (probe.now !== was && probe.now === first) L = n - 1; was = probe.now; }
const from = Math.round((L * +k) / +K), to = Math.round((L * (+k + 1)) / +K), s: any = art.create(+seed), px = new Px(); for (let i = 0; i < from; i++) s.tick();
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', '24', '-i', '-', '-vf', `scale=${W * 2}:${H * 2}:flags=neighbor`, '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', crf ?? '30', '-threads', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = from; i < to; i++) { ((art as any).compose ?? usual)(s, px); lens(px, s); if (!ff.stdin.write(Buffer.from(px.data))) await new Promise((r) => ff.stdin.once('drain', r)); s.tick(); }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(`${out}: ${((to - from) / 24).toFixed(0)} с из ${(L / 24).toFixed(0)}`);
