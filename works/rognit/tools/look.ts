// Лист внешности: поза покоя с 8 сторон и выражения лица.
import { spawnSync } from 'node:child_process';
import { bones, heroPrims, INK, type Pose } from '../src/hero';
import { at, draw, outlines, Px, shadows, W, H, type V3 } from '../src/sdf';
export const rest = (yaw: number): Pose => {
  const p: Pose = { o: [0, 0, 0], bodyH: 25, yaw, pitch: 0, roll: 0, sq: 0, hYaw: 0, hPitch: 0, hRoll: 0, hFwd: 0, hUp: 0, earL: -0.1, earR: -0.1, feet: [], tail: [], lid: 0.12, low: 0, brow: 0, gx: 0, gy: 0, pup: 1, mouth: 0, smile: 0.6, eyes: 0, spin: 0, charge: 0 };
  const b = bones(p);
  p.feet = ([[12, 9, 0], [12, -9, 0], [-14, 9, 0], [-14, -9, 0]] as V3[]).map((v) => at([0, 0, 0], b.body, v));
  p.tail = [0, 1, 2, 3, 4].map((i) => at(b.bc, b.body, [-21 - i * 4, 0, 7 - i * i * 0.9 + i * 2]));
  return p;
};
const S = 3, cw = 130, ch = 130;
const V: Partial<Pose>[] = [
  { yaw: 1.57 }, { yaw: 0.9 }, { yaw: 0.2 }, { yaw: -0.7 }, { yaw: -1.57 }, { yaw: 2.4 },
  { yaw: 1.1, eyes: 1, mouth: 0.9, smile: 1, earL: 0.4, earR: 0.4 }, { yaw: 1.1, brow: 1, lid: 0.3, smile: -0.7 }, { yaw: 1.1, brow: -1, pup: 0.6, mouth: 0.4, smile: -0.4 }, { yaw: 1.3, eyes: 2, mouth: 0.4, smile: -0.2 }, { yaw: 1.1, lid: 1, smile: 0.3 }, { yaw: 2, charge: 1, gx: 0.6, gy: 0.8, hPitch: 0.3 },
];
const cols = 6, rows = 2;
const out = Buffer.alloc(cols * cw * rows * ch * 4);
V.forEach((v, n) => {
  const px = new Px();
  for (let i = 0; i < W * H; i++) { px.data.set([255, 201, 64, 255], i * 4); px.z[i] = 1e9; }
  const p = { ...rest(v.yaw!), ...v };
  const pr = heroPrims(p, bones(p));
  const t0 = performance.now();
  shadows(px, pr, [0.86, 0.62, 0.62]);
  draw(px, pr, 1, INK, pr);
  outlines(px);
  if (n < 2) console.log('мс', (performance.now() - t0).toFixed(0));
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const s = ((y + 38) * W + x + 95) * 4, d = (((n / cols) | 0) * ch + y) * cols * cw * 4 + ((n % cols) * cw + x) * 4;
    for (let k = 0; k < 4; k++) out[d + k] = px.data[s + k];
  }
});
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cols * cw}x${rows * ch}`, '-i', '-', '-vf', `scale=iw*${S}:ih*${S}:flags=neighbor`, process.argv[2] ?? 'out/look.png'], { input: out });
