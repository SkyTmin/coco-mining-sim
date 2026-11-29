import test from 'node:test';
import assert from 'node:assert/strict';
import { quadGait } from '../studio/gait';
import { quadFoot, type QuadLeg } from '../kit/quad-gait';

// A synthetic walk in profile: the body travels 1 px a frame, each foot follows quadFoot in world space.
function walk(lag: number, duty = 0.75, n = 24, stride = 12) {
  const legs: QuadLeg[] = ['hindL', 'foreL', 'hindR', 'foreR'];
  return Array.from({ length: n }, (_, i) => {
    const x = i * (stride / (n * duty)); // body speed that keeps a standing foot still
    const pts: Record<string, [number, number]> = { body: [x, 30] };
    for (const l of legs) {
      const f = quadFoot(i / n, l, stride, duty, lag);
      pts[l] = [Math.round((x + (l.startsWith('fore') ? 10 : -10) + f.forward) * 1000) / 1000, 60 - 4 * f.lift];
    }
    return pts;
  });
}

test('quad gait: the kit walk reads as a lateral-sequence walk with three feet down', () => {
  const r = quadGait(walk(0.25));
  assert.deepEqual(r.findings, []);
  assert.ok(Math.abs(r.measures.lag - 25) < 3, String(r.measures.lag));
  assert.ok(r.measures.support >= 2);
  assert.ok(r.measures.duty > 70);
});

test('quad gait: diagonal pairs together are a trot, same-side pairs a pace', () => {
  assert.ok(quadGait(walk(0.5)).findings.some((f) => f.fault === 'trot'));
  assert.ok(quadGait(walk(0.02)).findings.some((f) => f.fault === 'pace'));
});
