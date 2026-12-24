// node dist/render.mjs <имя> <кадров> <папка> [к, n] — рама кадрами PNG + проём (mask.png) + размеры
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { draw, H, outlines, Px, ShadowMap, W, type Prim, type RGB } from '../engine/all';
import * as stirka from './stirka'; import * as smalta from './smalta'; import * as ten from './ten'; import * as astral from './astral'; import * as baran from './baran'; import * as gravis from './gravis'; import * as klepa from './klepa'; import * as klubok from './klubok'; import * as kotel from './kotel'; import * as marshal from './marshal'; import * as murlen from './murlen'; import * as pluh from './pluh'; import * as prishchur from './prishchur'; import * as fyu from './fyu'; import * as polus from './polus'; import * as strazh from './strazh'; import * as bulk from './bulk'; import * as skolzik from './skolzik'; import * as plush from './plush'; import * as ponchik from './ponchik'; import * as raskat from './raskat'; import * as shmyg from './shmyg'; import * as zenit from './zenit'; import * as dotyanulsya from './dotyanulsya'; import * as kvadrat from './kvadrat'; import * as mona from './mona'; import * as nadvoe from './nadvoe'; import * as rognit from './rognit';
const ALL: Record<string, { prims(t: number): Prim[]; ink: RGB; opening: { w: number; h: number }; hole?: [number, number, number] }> = { stirka, smalta, ten, astral, baran, dotyanulsya, gravis, klepa, klubok, kotel, kvadrat, marshal, mona, murlen, nadvoe, pluh, prishchur, fyu, plush, skolzik, bulk, polus, strazh, ponchik, raskat, rognit, shmyg, zenit };
const [id, n0, dir, k0 = '0', m0 = '1'] = process.argv.slice(2), F = ALL[id], N = +n0, sm = new ShadowMap(); mkdirSync(dir, { recursive: true });
const png = (d: Uint8ClampedArray, f: string) => { const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', f], { input: Buffer.from(d.buffer) }); if (r.status) throw new Error(String(r.stderr)); };
export function frame(t: number): Px {
  const px = new Px(); px.z.fill(1e9); const p = F.prims(t); sm.build(p); draw(px, p, 1, F.ink, sm); outlines(px, 3);
  const set = (x: number, z: number, c: RGB) => { const X = Math.round(W / 2 + x), Y = Math.round(H / 2 - z), i = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && px.z[i] > 1e8) px.set(X, Y, c); };
  if (id === 'rognit') rognit.filings(set, t);
  if (id === 'nadvoe') { const g = nadvoe.glint(t); if (g.r) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const X = Math.round(W / 2 + g.p[0] + 5) + x, Y = Math.round(H / 2 - g.p[2] - 2) + y, i = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || px.z[i] > 1e8) continue; if (Math.abs(x) + Math.abs(y) < 3 || (x === 0 && Math.abs(y) < 9) || (y === 0 && Math.abs(x) < 9)) px.set(X, Y, [255, 255, 255]); } }
  return px;
}
for (let i = +k0; i < N; i += +m0) png(frame(i / N).data, `${dir}/${String(i).padStart(3, '0')}.png`);
if (+k0 === 0) {
  // проём: пустота, до которой дотянулась заливка из середины; под кромку заходим на 4 точки
  const px = frame(0), on = new Uint8Array(W * H), q = F.hole ? [] : [((H / 2) | 0) * W + W / 2]; if (q.length) on[q[0]] = 1; let edge = false;
  if (F.hole) for (let y = F.hole[1]; y < F.hole[2]; y++) for (let x = -F.hole[0] / 2; x < F.hole[0] / 2; x++) on[(H / 2 + y) * W + W / 2 + x] = 1;
  while (q.length) { const i = q.pop()!, x = i % W, y = (i / W) | 0; if (!x || !y || x === W - 1 || y === H - 1) { edge = true; continue; } for (const j of [i - 1, i + 1, i - W, i + W]) if (!on[j] && px.z[j] > 1e8) { on[j] = 1; q.push(j); } }
  if (edge) console.log('проём дырявый: заливка вытекла наружу');
  let x0 = W, x1 = 0, y0 = H, y1 = 0, a0 = W, a1 = 0, b0 = H, b1 = 0; const M = new Uint8ClampedArray(W * H * 4), o = F.opening;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (on[i]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (px.data[i * 4 + 3]) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); } let near = false; for (let v = -4; v <= 4 && !near; v++) for (let u = -4; u <= 4; u++) if (on[i + v * W + u]) { near = true; break; } if (near) M.fill(255, i * 4, i * 4 + 4); }
  png(M, `${dir}/mask.png`);
  const j = { w: W, h: H, frame: [a0, b0, a1 - a0 + 1, b1 - b0 + 1], hole: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], art: [W / 2 - o.w / 2, H / 2 - o.h / 2, o.w, o.h] }; writeFileSync(`${dir}/size.json`, JSON.stringify(j)); console.log(id, JSON.stringify(j));
}
