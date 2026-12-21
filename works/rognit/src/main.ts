// Картина в браузере. ?seed=7 — другая жизнь; касание — сверху падает железка.
import { groundAt, H, Px, W } from './sdf';
import { Sim } from './sim';
import { compose } from './stage';

const q = new URLSearchParams(location.search);
const S = new Sim(Number(q.get('seed') ?? Math.floor(Math.random() * 1e6)));
const cv = document.getElementById('art') as HTMLCanvasElement;
cv.width = W;
cv.height = H;
const g = cv.getContext('2d')!;
const px = new Px();
const img = g.createImageData(W, H);
let acc = 0;
let last = performance.now();
function frame(now: number) {
  acc += Math.min(0.2, (now - last) / 1000);
  last = now;
  let n = 0;
  while (acc >= 1 / 24) { S.tick(); acc -= 1 / 24; n++; }
  if (n) {
    compose(S, px);
    img.data.set(px.data); g.putImageData(img, 0, 0); }
  requestAnimationFrame(frame);
}
cv.addEventListener('pointerdown', (e) => {
  const r = cv.getBoundingClientRect();
  const p = groundAt(((e.clientX - r.left) / r.width) * W, Math.max(84, ((e.clientY - r.top) / r.height) * H));
  if (p) S.poke(p);
});
requestAnimationFrame(frame);
