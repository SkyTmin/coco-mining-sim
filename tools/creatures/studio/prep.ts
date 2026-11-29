// ws prep <id> — anticipation and give: a jump starts with a dip (the body sinks before it leaves the ground) and a
// landing ends with one (the legs take the weight, the body sinks and comes back up). Without them a jump reads as a
// lift going up and down (the classic principles of animation: anticipation, squash, follow-through). A jump is a
// stretch of frames with every foot off the ground by more than RISE px (standing up or looking up is not one); the
// body (hips, body, else head) should sink DIP px below its height at take-off in the frames before, and below its
// height at the landing in the frames after. A startle jumps without gathering by its nature and is not looked at.
// Warnings, not errors: a float or a magic lift rises without a dip on purpose.
import { compose, frameCount } from '../engine';
import { loadPainting } from '../render';

export const RISE = 2.5,
  DIP = 0.6,
  LOOK = 8, // frames looked at before take-off and after the landing
  LAUNCH = 0.6; // px a frame the feet leave the ground at, at least, for a jump

export interface PrepFinding {
  anim: string;
  frame: number;
  fault: 'no-anticipation' | 'no-give';
  note: string;
}

/** Jumps from the lowest foot's lift (px above its rest, per frame) and the body's height (y down): [take-off,
 * landing] frames, and what is missing around them. */
export function prepOf(anim: string, lift: number[], body: number[]) {
  const findings: PrepFinding[] = [];
  const jumps: [number, number][] = [];
  for (let i = 1; i < lift.length; i++) {
    if (lift[i] > RISE && lift[i - 1] <= RISE) {
      let e = i;
      while (e < lift.length && lift[e] > 0.3) e++; // the landing: every foot back on the ground
      let s = i;
      while (s > 0 && lift[s - 1] > 0.3) s--; // the last frame with a foot still on the ground
      // a launch, not a float: the feet leave fast (a slow rise is a rear-up or a hover); one that starts in the air
      // at the first frames cannot be judged
      const speed = Math.max(...[1, 2, 3].map((k) => (lift[Math.min(lift.length - 1, s + k)] - lift[s]) / k));
      if (s >= 2 && speed >= LAUNCH) jumps.push([s, e]);
      i = e;
    }
  }
  for (const [s, e] of jumps) {
    const atLand = body[Math.min(body.length - 1, e + LOOK - 1)];
    // the dip: how far it sinks below its highest point before the push (a second hop starts while the first one's
    // give is still coming back up, so the frame LOOK before is no fair zero)
    const before = body.slice(Math.max(0, s - LOOK), s + 1);
    let high = Infinity, dip = 0;
    for (const y of before) { high = Math.min(high, y); dip = Math.max(dip, y - high); }
    const after = body.slice(e, Math.min(body.length, e + LOOK));
    // below the touch-down height or below where it settles, whichever is higher: a deep, slow absorb (the body still
    // sinking 8 frames after the touch, as in the leap template) is a give too [29.11, tech_leap read as none]
    const floor = Math.min(body[e], atLand);
    const give = after.length ? Math.max(...after.map((y) => y - floor)) : 0;
    if (dip < DIP)
      findings.push({ anim, frame: s, fault: 'no-anticipation',
        note: `${anim}: the jump at frame ${s} leaves without sinking first (${dip.toFixed(1)} px down in the ${LOOK} frames before; a dip of ≥ ${DIP} px reads as gathering)` });
    if (e < lift.length - 1 && give < DIP)
      findings.push({ anim, frame: e, fault: 'no-give',
        note: `${anim}: the landing at frame ${e} does not give (${give.toFixed(1)} px down after it; let the body sink ≥ ${DIP} px and come back)` });
  }
  return { jumps, findings };
}

const SKIP = /^(walk|turn|idle|sleep$|look$)|startled/;
const FEET = /^(foot|hind|fore)[LR]$/;

export async function prepCheck(id: string) {
  const p = await loadPainting(id);
  const findings: PrepFinding[] = [];
  let jumps = 0;
  for (const [anim, spec] of Object.entries(p.c.animations)) {
    if (SKIP.test(anim) || spec.loop) continue;
    const n = frameCount(spec.seconds);
    if (n > 24 * 20) continue; // long story clips are not jumps
    const feetY: number[][] = [],
      body: number[] = [];
    for (let f = 0; f < n; f++) {
      const pts = compose(p.c, p.s, p.b, anim, f / 24).points ?? {};
      const at = pts.hips ?? pts.body ?? pts.head;
      const feet = Object.keys(pts).filter((k) => FEET.test(k));
      if (!at || !feet.length) break;
      feetY.push(feet.map((k) => pts[k][1]));
      body.push(at[1]);
    }
    if (body.length < n) continue;
    // each foot's rest is its lowest point in the clip (the ground); a jump lifts the lowest foot too
    const ground = feetY[0].map((_, i) => Math.max(...feetY.map((row) => row[i])));
    const lift = feetY.map((row) => Math.min(...row.map((y, i) => ground[i] - y)));
    const r = prepOf(anim, lift, body);
    jumps += r.jumps.length;
    findings.push(...r.findings);
  }
  return { jumps, findings };
}

export async function prepCommand(args: string[]) {
  const [id] = args;
  if (!id) throw new Error('usage: ws prep <id>');
  const { jumps, findings } = await prepCheck(id);
  if (!findings.length) console.log(`✓ ${id} prep: ${jumps} jumps, each gathers before and gives after`);
  else console.log(`· ${id} prep: ${jumps} jumps, ${findings.length} without a dip`);
  for (const f of findings) console.log('  · ' + f.note);
}
