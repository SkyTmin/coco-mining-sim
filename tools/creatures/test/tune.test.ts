import test from 'node:test';
import assert from 'node:assert/strict';
import { goalPenalty, parseGoals, search } from '../studio/tune';
import { clearKnobs, knob, setKnobs } from '../kit/tune';

test('tune: knobs read their default unless the tuner sets them', () => {
  assert.equal(knob('demo.a', 0.75), 0.75);
  setKnobs({ 'demo.a': 1.2 });
  assert.equal(knob('demo.a', 0.75), 1.2);
  clearKnobs();
  assert.equal(knob('demo.a', 0.75), 0.75);
});

test('tune: the search finds a box-shaped good region from a bad start, deterministically', async () => {
  // a check-like score: zero inside the good region, the size of the fault outside it
  const score = (v: Record<string, number>) => Math.max(0, 0.6 - v.bob) * 10 + Math.max(0, Math.abs(v.roll - 0.07) - 0.02) * 50;
  const ranges = [{ name: 'bob', lo: 0, hi: 2, start: 0.1 }, { name: 'roll', lo: -0.2, hi: 0.2, start: -0.1 }];
  const a = await search(ranges, score, 120);
  const b = await search(ranges, score, 120);
  assert.ok(a.first > 5 && a.score < 0.01, `${a.first} → ${a.score}`);
  assert.deepEqual(a.best, b.best);
});

test('tune: a clean start costs one try', async () => {
  let calls = 0;
  const r = await search([{ name: 'x', lo: 0, hi: 1, start: 0.5 }], () => (calls++, 0), 50);
  assert.equal(r.tries, 1);
  assert.equal(calls, 1);
});

test('tune: taste goals cost nothing inside the range and grow with the distance outside', () => {
  const goals = parseGoals('sway=4..8,bob=1.5..3');
  assert.deepEqual(goals[0], { name: 'sway', lo: 4, hi: 8 });
  assert.equal(goalPenalty(goals, { sway: 6, bob: 2 }), 0);
  assert.equal(goalPenalty(goals, { sway: 10, bob: 2 }), 1); // 2 px over a 4 px range
  assert.ok(goalPenalty(goals, { sway: 6, bob: 0 }) > goalPenalty(goals, { sway: 6, bob: 1 }));
  assert.throws(() => goalPenalty(goals, { sway: 6 }), /no measure bob/);
  assert.throws(() => parseGoals('sway>4'), /measure=lo\.\.hi/);
});
