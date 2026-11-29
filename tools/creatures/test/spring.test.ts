import test from 'node:test';
import assert from 'node:assert/strict';
import { follow, resetSprings, springTrack } from '../kit/spring';

const dt = 1 / 96;
const step = (n: number) => Array.from({ length: n }, (_, i) => [i < 10 ? 0 : 1]);
const max = (t: number[][]) => Math.max(...t.map((v) => v[0]));

test('spring: under-damped overshoots and settles, critically damped does not overshoot', () => {
  const wobbly = springTrack(step(600), dt, { f: 2, z: 0.4, r: 0 });
  const calm = springTrack(step(600), dt, { f: 2, z: 1, r: 0 });
  assert.ok(max(wobbly) > 1.2, 'overshoot ' + max(wobbly));
  assert.ok(max(calm) <= 1.0001, 'no overshoot ' + max(calm));
  assert.ok(Math.abs(wobbly[599][0] - 1) < 0.01 && Math.abs(calm[599][0] - 1) < 0.01);
});

test('spring: negative response swings the other way first (anticipation)', () => {
  const t = springTrack(step(200), dt, { f: 2, z: 0.7, r: -1 });
  assert.ok(Math.min(...t.slice(10, 40).map((v) => v[0])) < -0.05);
});

test('spring: a follower lags its driver and a loop closes on itself', () => {
  const n = 96,
    xs = Array.from({ length: n }, (_, i) => [Math.sin((2 * Math.PI * i) / n)]);
  const ys = springTrack(xs, 1 / n, { f: 1.5, z: 0.6, r: 0 }, true);
  const peak = (a: number[][]) => a.reduce((b, v, i) => (v[0] > a[b][0] ? i : b), 0);
  assert.ok(peak(ys) > peak(xs), `peak ${peak(ys)} after ${peak(xs)}`);
  // the seam: the step from the last frame to the first is like any other step
  const steps = ys.map((v, i) => Math.abs(ys[(i + 1) % n][0] - v[0]));
  assert.ok(steps[n - 1] < 1.5 * Math.max(...steps.slice(0, n - 1)));
});

test('spring: follow is a pure function of time per key and knobs', () => {
  resetSprings();
  const drive = (t: number) => [Math.sin(2 * Math.PI * t), 0];
  const a = follow('demo:tail', 1, true, { f: 2, z: 0.5, r: 0 }, drive, 0.3);
  const b = follow('demo:tail', 1, true, { f: 2, z: 0.5, r: 0 }, drive, 0.3);
  const c = follow('demo:tail', 1, true, { f: 4, z: 0.5, r: 0 }, drive, 0.3);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});
