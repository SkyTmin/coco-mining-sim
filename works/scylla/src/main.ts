// Картина в браузере: мозг идёт ровно по 1/24 с, кадр собирается заново при каждом шаге.
// ?seed=7 — семя жизни; ?speed=2 — быстрее (для проверки); касание — зритель тронул картину.

import { Brain } from './engine/brain';
import { Px } from './engine/px';
import { compose } from './engine/stage';
import { H, W } from './engine/state';
import { FPS } from './engine/track';

const q = new URLSearchParams(location.search);
const seed = Number(q.get('seed') ?? Math.floor(Math.random() * 1e6));
const speed = Number(q.get('speed') ?? 1);
const brain = new Brain(seed);
const cv = document.getElementById('art') as HTMLCanvasElement;
cv.width = W;
cv.height = H;
const g = cv.getContext('2d')!;
const px = new Px(W, H);
const img = g.createImageData(W, H);
let acc = 0;
let last = performance.now();
function frame(now: number) {
  acc += Math.min(0.25, (now - last) / 1000) * speed;
  last = now;
  let stepped = false;
  while (acc >= 1 / FPS) {
    brain.tick(1 / FPS);
    acc -= 1 / FPS;
    stepped = true;
  }
  if (stepped) {
    compose(brain.S, px);
    img.data.set(px.data);
    g.putImageData(img, 0, 0);
  }
  requestAnimationFrame(frame);
}
cv.addEventListener('pointerdown', () => brain.poke());
requestAnimationFrame(frame);
(window as unknown as { scylla: Brain }).scylla = brain;
