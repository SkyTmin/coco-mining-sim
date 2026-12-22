// Кадр нового облика, пока нет движения: node <esbuild> kadr.ts --bundle --platform=node --format=esm --outfile=dist/kadr.mjs && node dist/kadr.mjs out.png [чужой]
import { spawnSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
import { H, W, project } from './engine/camera'; import { Px } from './engine/draw'; import { compose, lens } from './engine/frame'; import { add, at, basis, part, type V3 } from './engine/all';
import { Sphinx } from './src/sim'; import { still, sphinx, TAIL0, TAIL1, grab, scaled, w, type Pose } from './src/hero'; import { shard, SHARD } from './src/props'; import { person, WHO, noseOf } from '../ramy/src/folk';
import { hex, mixV } from './engine/all';
const [out, kind = 'жив'] = process.argv.slice(2);
const P: Pose = still(); const G = WHO.painter; const GP: any = { yaw: +(process.env.GYAW ?? 1.15), step: null, up: 0, sad: 1, hands: [7, 9, -13] };
const GX: V3 = [139, 44, 0], KG = 0.95; const n0 = noseOf(G, GP), N: V3 = [GX[0] + n0[0] * KG, GX[1] + n0[1] * KG, n0[2] * KG];
if (kind !== 'камень') {
  P.c = 1; P.cs = 1; P.breath = 1; P.snake = 0.6; P.lean = 16; P.hy = +(process.env.HY ?? 0.62); P.hp = -0.13; P.hr = -0.12; P.lid = [0.32, 0.38]; P.gaze = [-0.95, -0.75]; P.brow = [0.1, 0.95]; P.smile = 1; P.open = 0; P.claw = [0, 0.5];
  P.tail = TAIL1.map((p, i) => [p[0] + [0, -4, -2, 6, 20][i], p[1], p[2] + [0, 0, 0, 6, 6][i]] as V3);
  P.paw[1] = grab((process.env.TIP ?? '119,-26,52').split(',').map(Number) as V3, 1, P.lean); P.wrist[1] = 0.5;
} 
const s: any = new Sphinx(1); s.S = { ...s.S, P, fx: [], dust: 0, items: [] }; s.X = sphinx(P); if (kind === 'чужой') { GP.yaw = 2.6; GP.hands = [8, 9, -6]; GP.bare = true; const q = still(); q.nose = 'чужой'; s.X = sphinx(q); }
const old = s.bodies.bind(s), INK = hex('#120c2c');
s.bodies = () => { const o = old(); o.push({ ink: INK, prims: part('гость', person(G, GP).map((q: any) => { const c: V3 = [0, 0, 0], r = scaled(q, c, KG); return mv(r, GX); })) });
  const base = (process.env.BASE ?? '157,88,0').split(',').map(Number) as V3; SHARD.forEach((q: any, i: number) => {  const ang = q.a + 0.6 + i * 0.35, far = 15 + (i * 7) % 9 + (i > 3 ? 10 : 0); o.push({ ink: hex('#1c0a24'), prims: shard(i, [base[0] + Math.cos(ang) * far * 1.5, base[1] + Math.sin(ang) * far * 0.8, 7], basis(i * 1.3, i & 1 ? 1.1 : -0.9, i * 0.7), { x: 0, y: 0, fear: 0, mad: 0 }).map((q2: any) => scaled(q2, [base[0], base[1], 0], 0.66)) }); }); return o; };
function mv(q: any, d: V3): any { const r = { ...q, c: add(q.c, d) }; if (q.t === 1) { r.r = add(q.r, d); r.b = add(q.b, d); } if (q.dec) { const f = q.dec; r.dec = (a: V3, n: V3, p: V3) => f(q.t === 1 && !q.m ? add(a, d, -1) : a, n, add(p, d, -1)); } return r; }
const px = new Px(); compose(s, px); lens(px, s); const buf = Buffer.from(px.data.buffer.slice(0)); const Z = +(process.env.Z ?? 3);
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', `${process.env.CROP ? 'crop=' + process.env.CROP + ',' : ''}scale=iw*${Z}:ih*${Z}:flags=neighbor`, out], { input: buf }); console.log(r.stderr.toString(), 'нос гостя', project(N), 'лапа', project(s.X.tips[1]));
