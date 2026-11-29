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

test('prep: a deep slow absorb after the touch-down is a give', () => {
  // touches at 18 at height 60, then sinks 8 px over 6 frames and comes back slowly after the looked-at frames
  const body = lift.map((l, f) => 60 - 2 * l + (f >= 6 && f <= 10 ? 1.5 : 0) + (f >= 18 ? 8 * Math.min(1, (f - 18) / 6) : 0));
  assert.deepEqual(prepOf('tech_leap', lift, body).findings, []);
});

test('prep: hops() from the pet kit always gather and give', async () => {
  const { hops } = await import('../kit/pet-moves');
  const { jump, crouch } = hops([{ at: 10, air: 8, height: 6 }, { at: 30, air: 7, height: 4 }]);
  const val = (lane: [number, number][], f: number) => lane.find(([k]) => k === f)?.[1] ?? 0;
  const n = 50, lift = Array.from({ length: n }, (_, f) => val(jump, f));
  const body = lift.map((l, f) => 60 - l + val(crouch, f));
  const r = prepOf('happy', lift, body);
  assert.equal(r.jumps.length, 2);
  assert.deepEqual(r.findings, []);
});

test('keyframer: a channel left out of a key blends from its rest value', async () => {
  const { keyframer } = await import('../kit/pet-moves');
  const at = keyframer({ tracks: { a: [[0, { pawUp: 0.3 }], [10, { up: 0.7 }]] }, rest: { up: 1 } });
  assert.ok(Math.abs((at('a', 1 / 24).up ?? 0) - 1) < 0.05); // was ≈ 0.02 without rest
  assert.ok(Math.abs((at('a', 10 / 24).up ?? 0) - 0.7) < 1e-9);
});
