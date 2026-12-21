// Лист внешности.
import { spawnSync } from 'node:child_process';
import { DK, bones, heroPrims, INK, INK2, paintBlade, type Pose } from '../src/hero';
import { add, at, basis, draw, norm, outlines, Px, ShadowMap, shadows, W, H, hex, type V3 } from '../src/sdf';
export const rest = (yaw: number, o: Partial<Pose> = {}): Pose => {
  const p: Pose = { o: [0, 0, 30], yaw, pit: 0, rol: 0, tw: 0, bend: 0, lean: 0, hy: 0, hp: 0, hr: 0, sq: 0, hands: [[0, 0, 0], [0, 0, 0]], feet: [[0, 0, 0], [0, 0, 0]], fy: [yaw + 0.35, yaw - 0.35], mane: [], rope: [], slv: [[0, 0, 0], [0, 0, 0]], hilt: [0, 0, 0], blade: [1, 0, 0], out: 1, sheath: { p: [0, 0, 0], d: [1, 0, 0] }, lid: 0.1, brow: 0.7, gx: 0, gy: 0, cross: 0, pup: 1, mouth: 0, grin: 0.4, happy: 0, puff: 0, knee: 0, shine: -1, ...o };
  const hip = basis(yaw), b = bones(p);
  p.feet = [at([0, 0, 0], hip, [2, 15, 0]), at([0, 0, 0], hip, [-3, -15, 0])];
  p.hands = [at(b.cc, b.chest, [15, 24, -10]), at(b.cc, b.chest, [10, -30, 2])];
  p.slv = [add(p.hands[0], [0, 0, -17], 1), add(p.hands[1], [0, 0, -17], 1)];
  p.slv = p.slv.map((s, i) => add(s, b.chest.f, -7)) as [V3, V3];
  const h = b.hc, m = b.head;
  p.mane = [-1, -0.5, 0, 0.5, 1].map((s) => Array.from({ length: 7 }, (_, i) => at(h, m, [-10 - i * 4.2 + (i > 3 ? (3 - i) * 2 : 0), s * (12 + i * 2.6), 6 - i * 11 + (i > 4 ? (i - 4) * 4 : 0)])));
  p.mane.push(...[1, -1].map((s) => Array.from({ length: 5 }, (_, i) => at(h, m, [5 - i * 0.4, s * (15.5 + i * 0.8), 9 - i * 8.6]))));
  p.rope = [1, -1].map((s) => Array.from({ length: 4 }, (_, i) => at(b.cc, b.chest, [-15 - i, s * (3 + i * 2), -3 - i * 8])));
  p.hilt = p.hands[1]; p.blade = norm(add(add([0, 0, 0.75], b.chest.s, -0.75), b.chest.f, 0.1));
  p.sheath = { p: at(p.o, hip, [6, 13, 8]), d: norm(at([0, 0, 0], hip, [-0.86, 0.35, -0.3])) };
  return p;
};
if (process.argv[1].includes('look')) sheet();
function sheet() {
const S = 2, cw = 230, ch = 212;
const V: [number, boolean, Partial<Pose>][] = [
  [1.4, false, {}], [0.7, false, { grin: 0.6, mouth: 0.8 }], [-0.4, false, {}], [-1.5, false, {}], [2.6, false, { brow: -0.6, mouth: 0.4, grin: 0 }],
  [1.4, true, {}], [0.7, true, { mouth: 0.9 }], [1.57, false, { cross: 1, brow: 1, mouth: 0.05, grin: -0.8 }], [1.3, false, { happy: 1, mouth: 0.7, grin: 1 }], [1.7, false, { lid: 1, brow: 0, grin: 0.2 }],
];
const cols = 5, rows = 2;
const out = Buffer.alloc(cols * cw * rows * ch * 4);
V.forEach(([yaw, dem, v], n) => {
  const px = new Px();
  const bg = dem ? hex('#ff7a2c') : hex('#b9a6e6');
  for (let i = 0; i < W * H; i++) { px.data.set([...bg, 255], i * 4); px.z[i] = 1e9; }
  const p = rest(yaw, v);
  const pr = heroPrims(p, bones(p, dem ? DK : 1), dem, 1.3);
  const t0 = performance.now();
  const sm = new ShadowMap(); sm.build(pr);
  shadows(px, sm, [0.6, 0.5, 0.7], new Uint8Array(W * H));
  draw(px, pr, 1, dem ? INK2 : INK, sm);
  outlines(px);
  paintBlade(px, p, dem, null, 0, 0);
  console.log('мс', (performance.now() - t0).toFixed(0), pr.length);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const s = ((y + 8) * W + x + 45) * 4, d = (((n / cols) | 0) * ch + y) * cols * cw * 4 + ((n % cols) * cw + x) * 4;
    for (let k = 0; k < 4; k++) out[d + k] = px.data[s + k];
  }
});
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cols * cw}x${rows * ch}`, '-i', '-', '-vf', `scale=iw*${S}:ih*${S}:flags=neighbor`, process.argv[2] ?? 'out/look.png'], { input: out });
}
