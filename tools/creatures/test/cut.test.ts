import test from 'node:test';
import assert from 'node:assert/strict';
import { cutFrames, cutPhase, cutShownFrames, storyFrame, storyTime } from '../kit/cut';
import { covered } from '../studio/cuts';
import { Px } from '../rig/px';

const cuts = [{ at: 324, to: 420 }, { at: 900, to: 960 }];

test('cut: shown frames map to story frames, skipping each cut', () => {
  assert.equal(storyFrame(cuts, 0), 0);
  assert.equal(storyFrame(cuts, 323), 323);
  assert.equal(storyFrame(cuts, 324), 420); // the first frame after the jump
  assert.equal(storyFrame(cuts, 803), 899);
  assert.equal(storyFrame(cuts, 804), 960);
  assert.equal(storyTime(cuts, 324 / 24), 420 / 24);
  assert.equal(cutFrames(cuts), 156);
  assert.deepEqual(cutShownFrames(cuts), [324, 804]);
});

test('cut: the curtain phase runs −1 → 0 before the jump and 0 → 1 after, from the story frame alone', () => {
  assert.equal(cutPhase(cuts, 323), -0);
  assert.equal(cutPhase(cuts, 316), -7 / 8);
  assert.equal(cutPhase(cuts, 315), null);
  assert.equal(cutPhase(cuts, 420), 0);
  assert.equal(cutPhase(cuts, 427), 7 / 8);
  assert.equal(cutPhase(cuts, 428), null);
  assert.equal(cutPhase(cuts, 500), null);
});

test('cut: coverage counts the figure pixels under opaque curtain', () => {
  const body = new Px(4, 1),
    cover = new Px(4, 1);
  for (let x = 0; x < 4; x++) body.data[x * 4 + 3] = 255;
  cover.data[3] = 255;
  cover.data[7] = 255;
  cover.data[11] = 100; // see-through: not cover
  assert.equal(covered(body, [cover]), 0.5);
  assert.equal(covered(new Px(2, 1), [cover]), 1); // no figure: nothing to hide
});

test('cut: the leaf flies with the wind, fills the picture on the last frame before the jump, then leaves', async () => {
  const { leafFlightAt } = await import('../kit/cut');
  const fl = { from: [176, 34] as [number, number], tear: 266, cut: { at: 340, to: 420 }, wind: -1 as const };
  assert.equal(leafFlightAt(fl, 265, 208, 160), null);
  const early = leafFlightAt(fl, 280, 208, 160)!;
  assert.ok(early.x < 176 && early.L < 6, 'small, blown to the left');
  const full = leafFlightAt(fl, 339, 208, 160)!;
  assert.ok(full.L * 0.42 >= Math.hypot(208, 160) / 2, 'its half-width reaches every corner');
  assert.equal(leafFlightAt(fl, 360, 208, 160), null, 'not drawn in the skipped story');
  assert.ok(leafFlightAt(fl, 427, 208, 160)!.x < 104 - 208, 'gone to the left by the end of the exit');
  assert.equal(leafFlightAt(fl, 428, 208, 160), null);
});

test('cut: the swept leaf comes in at the windward edge, fills the picture at the jump, leaves at the other edge', async () => {
  const { leafSweepAt } = await import('../kit/cut');
  const sw = { cut: { at: 340, to: 420 }, wind: -1 as const };
  assert.equal(leafSweepAt(sw, 324, 208, 160), null);
  const first = leafSweepAt(sw, 325, 208, 160)!;
  assert.ok(first.x - first.L >= 200, 'only its tip at the right edge');
  const full = leafSweepAt(sw, 339, 208, 160)!;
  assert.equal(full.x, 104);
  assert.ok(full.L * 0.42 >= Math.hypot(208, 160) / 2);
  const last = leafSweepAt(sw, 431, 208, 160)!;
  assert.ok(last.x + last.L < 0, 'gone past the left edge');
  assert.equal(leafSweepAt(sw, 432, 208, 160), null);
});

test('cut: the swinging leaf starts small and behind, goes side to side, nearer each swing, and fills the picture', async () => {
  const { leafSwingsAt } = await import('../kit/cut');
  const sw = { cut: { at: 392, to: 420 }, start: 266, wind: -1 as const };
  const at = (f: number) => leafSwingsAt(sw, f, 208, 160)!;
  assert.equal(leafSwingsAt(sw, 260, 208, 160), null);
  const first = at(270);
  assert.ok(first.L < 4 && first.behind, 'small and far, behind the figure');
  const sizes = [330, 345, 358, 370, 383].map((f) => at(f).L);
  assert.ok(sizes.every((s, i) => i === 0 || s > sizes[i - 1]), 'bigger every swing');
  const xs = [323, 330, 338].map((f) => at(f).x);
  assert.ok((xs[1] - xs[0]) * (xs[2] - xs[1]) !== 0, 'it moves sideways');
  assert.ok(at(391).L * 0.42 * at(391).flat >= Math.hypot(208, 160) / 2, 'the picture is covered before the jump');
  assert.equal(leafSwingsAt(sw, 400, 208, 160), null);
  const stuck = at(425);
  assert.ok(Math.abs(stuck.x - 104) <= 1 && stuck.flat === 1, 'stuck on the lens after the jump');
  const falling = [432, 445, 458].map((f) => at(f).y);
  assert.ok(falling[0] < falling[1] && falling[1] < falling[2], 'then it falls down');
  assert.equal(leafSwingsAt(sw, 464, 208, 160), null, 'gone after 8 + 36 frames');
  assert.deepEqual([at(386).x, at(425).x], [104, 104], 'still on the glass, no trembling');
});
