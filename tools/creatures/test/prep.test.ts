import test from 'node:test';
import assert from 'node:assert/strict';
import { prepOf } from '../studio/prep';

// 30 frames: feet on the ground, a launch at 10, in the air to 18, then down (lift in px above the ground; body y down)
const lift = Array.from({ length: 30 }, (_, f) => (f > 10 && f < 18 ? 4 * Math.sin((Math.PI * (f - 10)) / 8) : 0));

test('prep: a jump that sinks before and after reads right', () => {
  const body = lift.map((l, f) => 60 - 2 * l + (f >= 6 && f <= 10 ? 1.5 : 0) + (f >= 18 && f <= 21 ? 1.2 : 0));
  const r = prepOf('happy', lift, body);
  assert.equal(r.jumps.length, 1);
  assert.deepEqual(r.findings, []);
});

test('prep: a jump straight up and a landing without give are both named', () => {
  const body = lift.map((l) => 60 - 2 * l);
  const r = prepOf('happy', lift, body);
  assert.deepEqual(r.findings.map((f) => f.fault), ['no-anticipation', 'no-give']);
});

test('prep: a slow rise is a float, not a jump', () => {
  const slow = Array.from({ length: 40 }, (_, f) => Math.min(6, Math.max(0, (f - 5) * 0.3)));
  assert.equal(prepOf('hover', slow, slow.map((l) => 60 - l)).jumps.length, 0);
});
