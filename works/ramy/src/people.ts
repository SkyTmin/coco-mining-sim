// Листы гостей. node dist/people.mjs <папка> — по листу на каждого: 8 шагов в профиль, спина, лицом: спокоен, табличка вверх, расстроен.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { draw, H, hex, outlines, Px, ShadowMap, W } from '../engine/all';
import { person, WHO, type Pose } from './folk';
const CW = 112, CH = 176, dir0 = process.argv[2]; mkdirSync(dir0, { recursive: true });
const INK = hex('#120c2c'), SHOT: Pose[] = [...Array.from({ length: 8 }, (_, i): Pose => ({ yaw: 0.25, step: i / 8, up: 0, sad: 0 })), { yaw: -Math.PI / 2 - 0.2, step: null, up: 0, sad: 0 }, { yaw: Math.PI / 2 - 0.15, step: null, up: 0, sad: 0 }, { yaw: Math.PI / 2 - 0.1, step: null, up: 1, sad: 0 }, { yaw: Math.PI / 2 - 0.25, step: null, up: 0, sad: 1 }];
for (const [name, w] of Object.entries(WHO)) {
  const sheet = Buffer.alloc(CW * SHOT.length * CH * 4), sm = new ShadowMap();
  SHOT.forEach((p, n) => { const px = new Px(); px.z.fill(1e9); const ps = person(w, p); sm.build(ps); draw(px, ps, 1, INK, sm); outlines(px, 3); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const X = W / 2 - CW / 2 + x, Y = H / 2 - CH + 3 + y, i = (Y * W + X) * 4; for (let c = 0; c < 4; c++) sheet[(y * CW * SHOT.length + n * CW + x) * 4 + c] = px.data[i + c]; } });
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${CW * SHOT.length}x${CH}`, '-i', '-', `${dir0}/${name}.png`], { input: sheet });
}
