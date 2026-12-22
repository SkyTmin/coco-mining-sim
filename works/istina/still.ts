// Одна картинка статуи для галереи: крадётся с протянутой лапой. still.mjs <куда.png>
import { spawnSync } from 'node:child_process';
import { H, W } from '@art/engine/camera'; import { Px } from '@art/engine/draw'; import { compose } from '@art/engine/frame'; import { Sphinx } from '@art/src/sim';
const px = new Px(), s = new Sphinx(1); s.hall = true; s.start('нос'); while (s.t < 10.8) s.tick(); compose(s, px);
let [a, b, c, d] = [W, H, 0, 0]; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, j = i * 4, g = !px.obj[i] && (px.data[j] === 200 || (Math.abs(px.data[j] - 200 * s.shade[0]) < 2 && Math.abs(px.data[j + 1] - 200 * s.shade[1]) < 2)); px.data[j + 3] = g ? 0 : 255; if (!g) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } }
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', `crop=${c - a + 1}:${d - b + 1}:${a}:${b}`, '-frames:v', '1', process.argv[2]], { input: Buffer.from(px.data) });
