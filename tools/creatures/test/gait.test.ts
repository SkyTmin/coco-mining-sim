import test from 'node:test';
import assert from 'node:assert/strict';
import { frontGait, profileGait, stanceOf } from '../studio/gait';
import { bipedBob, bipedFoot, bipedWeight } from '../kit/biped-gait';

type XY = [number, number];
const N = 24,
  STRIDE = 26;

/** A synthetic profile walk to +x: ground at y 100, hips ~70, head 30 above them. */
function profile(o: { invert?: boolean; kick?: boolean; crouch?: number; lowTail?: boolean } = {}) {
  return Array.from({ length: N }, (_, i) => {
    const phase = i / N;
    const body = STRIDE * phase;
    const hy = 70 + (o.crouch ?? 0) - (o.invert ? -1.5 : 1.5) * bipedBob(phase);
    const pts: Record<string, XY> = { hipL: [body, hy], hipR: [body, hy], head: [body, hy - 30] };
    for (const [name, offset] of [['L', 0], ['R', 0.5]] as const) {
      const f = bipedFoot(phase, offset, STRIDE);
      const x = body + f.forward,
        y = 100 - 6 * f.lift;
      pts['foot' + name] = [x, y];
      // the heel (ankle) stays nearly level while the foot hangs; a kick pulls it up behind early in the swing
      const pull = o.kick && !f.planted ? 6 * Math.sin(Math.PI * Math.min(1, (f.hang || 0) * 1.2)) : 0;
      pts['heel' + name] = [x - 2, 96 - 1.5 * f.lift - pull];
    }
    pts.tail = [body - 8, o.lowTail ? hy + 12 : hy - 6];
    return pts;
  });
}
const faults = (r: { findings: { fault: string }[] }) => r.findings.map((f) => f.fault).sort();

test('biped-gait: hips are lowest just after a landing and highest at passing', () => {
  const ys = Array.from({ length: N }, (_, i) => bipedBob(i / N));
  const low = ys.indexOf(Math.min(...ys)) % 12,
    high = ys.indexOf(Math.max(...ys)) % 12;
  assert.ok(low <= 2, `lowest at ${low}`);
  assert.ok(high >= 5 && high <= 8, `highest at ${high}`);
  assert.equal(Math.sign(bipedWeight(0.25)), -1); // the left foot stands at phase 0.25
  assert.ok(bipedFoot(0.25, 0, STRIDE).planted && !bipedFoot(0.25, 0.5, STRIDE).planted);
});

test('gait: a right walk passes, and the stance of a planted foot is found', () => {
  const t = profile();
  assert.deepEqual(faults(profileGait(t, 60)), []);
  const st = stanceOf(t, 'footL');
  assert.ok(st.slice(1, 11).every(Boolean));
});

test('gait: inverted bob, kick, crouch and a hanging tail are each named', () => {
  assert.ok(faults(profileGait(profile({ invert: true }), 60)).includes('bob'));
  assert.ok(faults(profileGait(profile({ kick: true }), 60)).includes('kick'));
  assert.ok(faults(profileGait(profile({ crouch: 8 }), 60)).includes('crouch'));
  assert.deepEqual(faults(profileGait(profile({ lowTail: true }), 60)), ['third-leg']);
});

test('gait: from the front the head must sway toward the standing foot', () => {
  const front = (sign: number) =>
    Array.from({ length: N }, (_, i) => {
      const phase = i / N;
      const pts: Record<string, XY> = { head: [50 + sign * 2 * bipedWeight(phase), 40] };
      for (const [name, offset, x] of [['L', 0, 44], ['R', 0.5, 56]] as const) {
        const f = bipedFoot(phase, offset, STRIDE);
        pts['foot' + name] = [x, 100 + 0.5 * (STRIDE * phase + f.forward) - 4 * f.lift];
      }
      return pts;
    });
  assert.deepEqual(faults(frontGait(front(1))), []);
  assert.deepEqual(faults(frontGait(front(-1))), ['waddle']);
});
