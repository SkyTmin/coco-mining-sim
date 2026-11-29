import assert from 'node:assert/strict';
import test from 'node:test';
import { compose } from '../engine';
import { loadPainting } from '../render';
import { boneFindings, boneLengths, type FrameSample } from '../studio/checks';

test('bone length: a limb that grows past 1 px of its rest length is an error; within 1 px is not', async () => {
  const p = await loadPainting('kairos');
  const bones: [string, string][] = [['shoulderL', 'elbowL'], ['elbowL', 'wristL']];
  const rest = boneLengths(compose(p.c, p.s, p.b, 'idle', 0).body.joints, bones);
  assert.ok(rest.every((l) => l > 5), 'kairos exposes the arm joints');
  const sample = (n: number, grow: number): FrameSample =>
    ({ n, mask: null, clip: null, thin: false, gone: null, contrast: null, hidden: null, bones: [rest[0], rest[1] + grow] }) as FrameSample;
  assert.equal(boneFindings(p, 'trick', [sample(0, 0), sample(1, 0.8)], { bones }).length, 0);
  const found = boneFindings(p, 'trick', [sample(0, 0), sample(1, 2.5), sample(2, 3)], { bones });
  assert.equal(found.length, 1);
  assert.equal(found[0].level, 'error');
  assert.deepEqual(found[0].frames, [1, 2]);
  assert.match(found[0].note, /elbowL–wristL/);
  assert.equal(boneFindings(p, 'trick', [sample(0, 0)], { bones: [['shoulderL', 'nope']] })[0].level, 'error');
});
