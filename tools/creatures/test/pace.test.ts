import test from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../studio/pace';
import { keyframer, keyframerConflicts } from '../kit/pet-moves';

type XY = [number, number];
const track = (n: number, at: (i: number) => Record<string, XY>) => Array.from({ length: n }, (_, i) => at(i));

test('pace: an even sway has no jerk and no hold', () => {
  const r = paceOf(track(72, (i) => ({ paw: [10 + 3 * Math.sin(i / 6), 20] })));
  assert.equal(r.jerks.length, 0);
  assert.equal(r.holds.length, 0);
  assert.equal(r.line.length, 3);
});

test('pace: a paw that reverses in one frame is named with its frame', () => {
  const r = paceOf(track(48, (i) => ({ paw: [i < 30 ? i : 60 - i, 20], head: [5, 5 + 0.3 * Math.sin(i)] })));
  assert.ok(r.jerks.length > 0);
  assert.equal(r.jerks[0].joint, 'paw');
  assert.ok(r.jerks[0].frame >= 30 && r.jerks[0].frame <= 31);
});

test('pace: a frozen stretch is reported as a hold, a contact frame is not a jerk', () => {
  const r = paceOf(track(72, (i) => ({ paw: [i < 24 || i >= 48 ? i : 24, 20] })), { hold: 12 });
  assert.deepEqual(r.holds, [[24, 47]]);
  const hit = paceOf(track(48, (i) => ({ paw: [i < 30 ? i : 60 - i, 20] })), { hits: [30] });
  assert.equal(hit.jerks.length, 0);
});

test('keyframer: two track keys on one frame are an instant cut in strict mode', () => {
  const tracks = { trick: [[0, {}], [10, { yaw: 1 }], [10, { yaw: -1 }], [20, {}]] as [number, Record<string, number>][] };
  assert.match(keyframerConflicts({ tracks }).join(), /both at frame 10/);
  assert.throws(() => keyframer({ tracks, strict: true }), /instant cut/);
  assert.doesNotThrow(() => keyframer({ tracks }));
});
