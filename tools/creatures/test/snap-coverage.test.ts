import assert from 'node:assert/strict';
import test from 'node:test';
import { hashCreature, snapOne } from '../studio/snap';

test('snap: an unknown clip name is an error, not an empty identical check', async () => {
  await assert.rejects(() => hashCreature('kairos', ['no_such_clip'], 1, true), /has no animation no_such_clip/);
  const logs: string[] = [];
  const log = console.log;
  console.log = (...a: unknown[]) => void logs.push(a.join(' '));
  try {
    assert.equal(await snapOne('kairos', true, ['no_such_clip']), 1);
    assert.equal(await snapOne('kairos', false, ['idle', 'no_such_clip']), 1);
  } finally {
    console.log = log;
  }
  assert.ok(logs.every((l) => l.startsWith('✗')), logs.join('\n'));
});
