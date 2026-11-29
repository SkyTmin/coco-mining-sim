// ws gait <id> — the five faults that make a biped's walk look silly, measured on every frame of walk_e (profile) and
// walk_s (front) [owner 29.11, Kairos: «ходит нелепо… с ходьбой самые большие проблемы, особенно у двуногих»].
// Each one was found by eye on Kairos first; this command finds them by numbers on any creature with two feet:
//   1. bob   — the hips are lowest just after a foot lands (the leg takes the weight, «down») and highest when the free
//              foot passes the standing one («passing»). Inverted, the walk hops on springs.
//   2. kick  — after lift-off the swinging foot goes forward; a foot that first goes further back (heel to the bottom)
//              reads as a kick.
//   3. crouch — at passing the standing leg is nearly straight: the head is about as high above the ground as standing.
//   4. waddle — seen from the front, a short-legged heavy body shifts over the standing foot, not away from it.
//   5. third leg — in profile anything hanging behind below the hips (tail, pendulum, cape tip) reads as a leg.
// Findings are warnings, not errors: a sneak, a limp or a crouching hunter may break a rule on purpose. The numbers
// say what moves where; the author decides. Phase numbers are frames of the 24-frame cycle.
import { loadPainting } from '../render';
import { compose, frameCount } from '../engine';

type XY = [number, number];
type Track = Record<string, XY>[];

const STILL = 0.3; // px a frame: a foot that moves less is standing
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export interface GaitFinding {
  fault: 'bob' | 'kick' | 'crouch' | 'waddle' | 'third-leg' | 'trot' | 'pace' | 'floats' | 'limp' | 'skate';
  note: string;
  /** How bad, in the fault's own unit (frames off, % short, px), for a tuner to minimise (`ws tune`). */
  amount: number;
}

/** The two feet of a biped, or null for anything with more (or other) feet. */
export function bipedFeet(names: string[]): [string, string] | null {
  const feet = names.filter((k) => /^foot/i.test(k) && !k.endsWith('Ground'));
  const quad = names.some((k) => /^(footH|footF|hind|fore)|foot[LR]\d/.test(k));
  return !quad && feet.includes('footL') && feet.includes('footR') ? ['footL', 'footR'] : null;
}

/** Hip height: the hip sockets when the rig names them, else `hips`, else the head (it rides on the hips). */
function hipOf(t: Record<string, XY>): { y: number; x: number; from: string } | null {
  if (t.hipL && t.hipR) return { x: (t.hipL[0] + t.hipR[0]) / 2, y: (t.hipL[1] + t.hipR[1]) / 2, from: 'hips' };
  if (t.hips) return { x: t.hips[0], y: t.hips[1], from: 'hips' };
  if (t.head) return { x: t.head[0], y: t.head[1], from: 'head' };
  return null;
}

/** How far the figure moves on the picture over one cycle: a walk loop jumps back by this from its last frame to its
 * first, which is no motion of the foot. Measured on a body point (hips or head) over the cycle. */
export function cycleShift(track: Track, body: string): XY {
  // least-squares drift per frame × frames: the bob and the sway average out, the walk's travel stays
  const n = track.length;
  if (!track.every((t) => t[body])) return [0, 0];
  const fm = (n - 1) / 2;
  let den = 0,
    sx = 0,
    sy = 0;
  const mx = mean(track.map((t) => t[body][0])),
    my = mean(track.map((t) => t[body][1]));
  track.forEach((t, f) => {
    den += (f - fm) ** 2;
    sx += (f - fm) * (t[body][0] - mx);
    sy += (f - fm) * (t[body][1] - my);
  });
  const rough: XY = [(sx / den) * n, (sy / den) * n];
  // The bob and sway bias that estimate by a pixel or so. A foot that stands on both sides of the loop's seam gives
  // the exact jump: take the foot that is still just before the seam (or, failing that, just after it).
  const still = (foot: string, i: number) => {
    const a = track[i][foot],
      z = track[i + 1][foot];
    return !!a && !!z && Math.hypot(z[0] - a[0], z[1] - a[1]) < STILL;
  };
  for (const side of [n - 2, 0])
    for (const foot of ['footL', 'footR']) {
      if (!still(foot, side)) continue;
      const a = track[n - 1][foot],
        z = track[0][foot];
      const jump: XY = [a[0] - z[0], a[1] - z[1]];
      if (Math.hypot(jump[0] - rough[0], jump[1] - rough[1]) < 2 + 0.3 * Math.hypot(rough[0], rough[1])) return jump;
    }
  return rough;
}

/** Standing frames of one foot over a looping cycle: the foot moves less than STILL to the next frame. */
export function stanceOf(track: Track, foot: string, shift: XY = [0, 0]): boolean[] {
  const n = track.length;
  return track.map((t, i) => {
    const a = t[foot],
      b = track[(i + 1) % n][foot];
    const wrapX = i === n - 1 ? shift[0] : 0,
      wrapY = i === n - 1 ? shift[1] : 0;
    return !!a && !!b && Math.hypot(b[0] + wrapX - a[0], b[1] + wrapY - a[1]) < STILL;
  });
}

/** Runs of standing frames as [first, length], cyclic; the first frame of a run is the contact. */
function runs(flags: boolean[]): [number, number][] {
  const n = flags.length;
  if (flags.every(Boolean) || !flags.some(Boolean)) return [];
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (!flags[i] || flags[(i - 1 + n) % n]) continue;
    let len = 0;
    while (flags[(i + len) % n] && len < n) len++;
    out.push([i, len]);
  }
  return out;
}

/** Profile cycle → bob, kick, crouch and third-leg findings. `standHeight`: head above ground in idle. */
export function profileGait(track: Track, standHeight?: number) {
  const n = track.length;
  const names = Object.keys(track[0] ?? {});
  const feet = bipedFeet(names);
  const findings: GaitFinding[] = [];
  const lines: string[] = [];
  if (!feet || n < 8) return { findings, lines: ['not a biped walk (no footL/footR pair)'] };
  const hips = track.map(hipOf);
  if (hips.some((h) => !h)) return { findings, lines: ['no hips or head to measure'] };
  const hy = hips.map((h) => h!.y),
    hx = hips.map((h) => h!.x);
  const travel = Math.sign(hx[n - 1] - hx[0] || 1);
  const span = Math.max(...hy) - Math.min(...hy);
  lines.push(`bob measured on the ${hips[0]!.from}: ${span.toFixed(1)} px top to bottom`);
  // numbers for taste goals (`ws tune --goal bob=1.5..3,lift=2..4`): bob px, lowest passing height %, highest swing px
  const measures: Record<string, number> = { bob: span, passing: Infinity, lift: 0 };
  const shift = cycleShift(track, track[0].hipL ? 'hipL' : track[0].hips ? 'hips' : 'head');
  for (const foot of feet) {
    const st = stanceOf(track, foot, shift);
    for (const [c, len] of runs(st)) {
      if (len < 4) continue;
      const at = (k: number) => (c + k) % n;
      // bob: where in this stance are the hips lowest (largest y) and highest
      let low = 0,
        high = 0;
      for (let k = 0; k < len; k++) {
        if (hy[at(k)] > hy[at(low)]) low = k;
        if (hy[at(k)] < hy[at(high)]) high = k;
      }
      const lowAt = low / len,
        highAt = high / len;
      lines.push(`${foot} stands ${c}–${at(len - 1)}: hips lowest ${low} frames after contact, highest ${high} (stance ${len})`);
      if (span >= 0.6 && (highAt < 0.2 || (lowAt > 0.35 && lowAt < 0.7)))
        findings.push({
          fault: 'bob',
          amount: Math.abs(low - Math.round(len * 0.1)) + Math.abs(high - Math.round(len / 2)),
          note: `${foot} lands at ${c}: hips are highest ${high} and lowest ${low} frames later — inverted; lowest belongs just after contact (≤ ${Math.ceil(len * 0.25)}), highest near ${Math.round(len / 2)} (passing)`,
        });
      // crouch: head above ground at mid-stance against standing
      const mid = at(Math.round(len / 2));
      const ground = track[mid].floorMid?.[1] ?? track[c][foot][1];
      const head = track[mid].head;
      if (head && standHeight) {
        const ratio = (ground - head[1]) / standHeight;
        measures.passing = Math.min(measures.passing, ratio * 100);
        lines.push(`  at passing (${mid}) the head is ${(ratio * 100).toFixed(0)}% of its standing height`);
        if (ratio < 0.92)
          findings.push({ fault: 'crouch', amount: (0.92 - ratio) * 100, note: `passing at ${mid}: head ${(ratio * 100).toFixed(0)}% of standing height — the whole walk is a half squat; straighten the standing leg (≥ 92%)` });
      }
    }
    // kick: the swinging heel (or foot) relative to the hips, along travel, after lift-off
    const heel = foot.replace('foot', 'heel');
    const probe = names.includes(heel) ? heel : foot;
    for (const [c, len] of runs(st.map((s) => !s))) {
      if (len < 3) continue;
      const rel = (k: number) => {
        const f = (c + k) % n;
        return (track[f][probe][0] - hx[f]) * travel;
      };
      for (let k = 0; k < len; k++) {
        const f = (c + k) % n;
        measures.lift = Math.max(measures.lift, track[c][foot][1] - track[f][foot][1]);
      }
      let back = 0,
        when = 0;
      for (let k = 1; k < len; k++)
        if (rel(0) - rel(k) > back) {
          back = rel(0) - rel(k);
          when = k;
        }
      // ...or, early in the swing, it pulls up toward the hips more than it moves forward (heel to the bottom)
      const up = (k: number) => track[c][probe][1] - hy[c] - (track[(c + k) % n][probe][1] - hy[(c + k) % n]);
      let pull = 0,
        pullAt = 0;
      // (only with a heel socket: a foot point without one rises with an ordinary swing)
      for (let k = 1; probe !== foot && k <= Math.ceil(len / 3); k++) {
        const fwd = Math.max(0.1, rel(k) - rel(0));
        if (up(k) > 1.2 && up(k) > 1.5 * fwd && up(k) > pull) {
          pull = up(k);
          pullAt = k;
        }
      }
      if (back > 1.5)
        findings.push({ fault: 'kick', amount: back, note: `${probe} after lift-off at ${c} goes ${back.toFixed(1)} px further back (frame ${(c + when) % n}) before swinging forward — a kick; let it hang toes-down and travel forward` });
      else if (pull)
        findings.push({ fault: 'kick', amount: pull, note: `${probe} after lift-off at ${c} rises ${pull.toFixed(1)} px toward the hips by frame ${(c + pullAt) % n} while hardly moving forward — the heel kicks up to the bottom; let the foot hang toes-down and swing forward` });
    }
  }
  // third leg: the lowest point of a tail or hanging prop, behind the hips, below hip height
  const hang = names.filter((k) => /tail|pendulum|cape|tassel/i.test(k) && !k.endsWith('Ground'));
  for (const k of hang) {
    let worst = -Infinity,
      wf = 0;
    for (let f = 0; f < n; f++) {
      const p = track[f][k];
      if (!p) continue;
      const behind = (hx[f] - p[0]) * travel > 2;
      const below = p[1] - hy[f];
      // a tail lying along the ground reads as a tail; a thing hanging clear of it, at leg height, reads as a leg
      const ground = Math.max(track[f].footL[1], track[f].footR[1]);
      const clear = ground - p[1] > 0.15 * (standHeight ?? ground - (track[f].head?.[1] ?? ground));
      if (behind && clear && below > worst) {
        worst = below;
        wf = f;
      }
    }
    const limit = hips[0]!.from === 'hips' ? 0 : 0.6 * (standHeight ?? 0);
    if (worst > limit && worst > -Infinity)
      findings.push({ fault: 'third-leg', amount: worst - limit, note: `${k} hangs behind ${worst.toFixed(1)} px below the ${hips[0]!.from === 'hips' ? 'hips' : 'head (60% of height)'} at frame ${wf} — in profile it reads as a third leg; raise it while walking or turn a flat part to face the viewer` });
  }
  if (!Number.isFinite(measures.passing)) delete measures.passing;
  return { findings, lines, measures };
}

/** Front cycle → waddle direction: does the head shift toward the standing foot? */
export function frontGait(track: Track) {
  const n = track.length;
  const feet = bipedFeet(Object.keys(track[0] ?? {}));
  const findings: GaitFinding[] = [];
  if (!feet || !track.every((t) => t.head)) return { findings, lines: ['not a biped walk'] };
  const [L, R] = feet;
  const shift = cycleShift(track, 'head');
  const sl = stanceOf(track, L, shift),
    sr = stanceOf(track, R, shift);
  const headX = track.map((t) => t.head[0]);
  const m = mean(headX);
  const amp = Math.max(...headX) - Math.min(...headX);
  let sum = 0,
    count = 0;
  for (let f = 0; f < n; f++) {
    if (sl[f] === sr[f]) continue; // both or neither standing
    const stand = sl[f] ? L : R;
    const mid = (track[f][L][0] + track[f][R][0]) / 2;
    const side = Math.sign(track[f][stand][0] - mid);
    sum += (headX[f] - m) * side;
    count++;
  }
  const lean = count ? sum / count : 0;
  const lines = [`head sways ${amp.toFixed(1)} px side to side; ${lean >= 0 ? 'toward' : 'away from'} the standing foot by ${Math.abs(lean).toFixed(2)} px on average`];
  if (amp >= 1 && lean < -0.2)
    findings.push({ fault: 'waddle', amount: -lean, note: `the head sways away from the standing foot (${lean.toFixed(2)} px) — the body must roll over the foot that carries it; keep the head level against the roll` });
  return { findings, lines, measures: { sway: amp, toward: lean } };
}

// ——— Four legs ———
// A four-legged walk read the way biologists read it (Hildebrand's gait diagram): two numbers for the whole cycle.
//   duty — the share of the cycle each foot stands. Over 50% is a walk (some foot always carries), under is a run.
//   lag  — how far behind its hind foot the forefoot of the same side lands, as a share of the cycle. A real walk of a
//          horse, dog, cat or deer lands hind–fore–hind–fore on one side, a quarter apart (lag about 25%, «lateral
//          sequence»); primates walk diagonal-sequence (about 50–75%). Near 50% the diagonal pairs land together:
//          that is a trot, not a walk; near 0 the same-side pair land together: a pace (camel, robot).
// Faults: a trot or a pace in a clip named walk; frames where fewer than two feet carry (a walk floats); left and right
// not half a cycle apart (a limp); a foot that never stands still (it skates over the ground).
export const QUAD_FEET = ['hindL', 'foreL', 'hindR', 'foreR'] as const;
export const isQuad = (names: string[]) => QUAD_FEET.every((f) => names.includes(f));

export interface QuadFinding {
  fault: 'trot' | 'pace' | 'floats' | 'limp' | 'skate';
  note: string;
  amount: number;
}

/** The travel over one cycle read off the standing feet: across the loop's seam (last frame → first) a standing foot
 * moves by exactly the travel, and at least two of the four agree. A body point bobs and rolls, and its least-squares
 * drift is off by a fraction of a pixel — enough to break every stance at the seam [29.11, the squirrel's walk]. */
export function feetShift(track: Track): XY | undefined {
  const n = track.length;
  const d = QUAD_FEET.map((f) => track[n - 1][f] && track[0][f] ? [track[n - 1][f][0] - track[0][f][0], track[n - 1][f][1] - track[0][f][1]] : undefined)
    .filter((v): v is number[] => !!v);
  let best: number[] | undefined, agree = 0;
  for (const a of d) {
    const k = d.filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5).length;
    if (k > agree) { agree = k; best = a; }
  }
  // stanceOf adds the shift to the first frame across the seam: a foot standing over it has last = first + shift
  return best && agree >= 2 ? [best[0], best[1]] : undefined;
}

export function quadGait(track: Track) {
  const n = track.length;
  const findings: QuadFinding[] = [];
  const body = ['body', 'head', 'neck'].find((k) => track.every((t) => t[k]));
  const shift = feetShift(track) ?? (body ? cycleShift(track, body) : ([0, 0] as XY));
  const stance = Object.fromEntries(QUAD_FEET.map((f) => [f, stanceOf(track, f, shift)])) as Record<string, boolean[]>;
  const contact: Record<string, number> = {};
  for (const f of QUAD_FEET) {
    const r = runs(stance[f]).sort((a, b) => b[1] - a[1])[0];
    if (!r) findings.push({ fault: 'skate', note: `${f} never stands still: it slides over the ground the whole cycle`, amount: 1 });
    else contact[f] = r[0];
  }
  const duty = mean(QUAD_FEET.map((f) => stance[f].filter(Boolean).length / n));
  const down = Array.from({ length: n }, (_, i) => QUAD_FEET.filter((f) => stance[f][i]).length);
  const support = Math.min(...down);
  const wrap = (x: number) => ((x % n) + n) % n;
  const lines: string[] = [];
  const measures: Record<string, number> = { duty: 100 * duty, support };
  if (Object.keys(contact).length === 4) {
    const lagL = wrap(contact.foreL - contact.hindL) / n,
      lagR = wrap(contact.foreR - contact.hindR) / n;
    const lag = (lagL + lagR) / 2;
    const half = wrap(contact.hindR - contact.hindL) / n;
    measures.lag = 100 * lag;
    lines.push(`duty ${(100 * duty).toFixed(0)}%, lag ${(100 * lag).toFixed(0)}% (left ${(100 * lagL).toFixed(0)}, right ${(100 * lagR).toFixed(0)}),` +
      ` fewest feet down ${support}, hind feet ${(100 * half).toFixed(0)}% apart` +
      `; contacts ${QUAD_FEET.map((f) => `${f} ${contact[f]}`).join(', ')}`);
    if (lag > 0.4 && lag < 0.6)
      findings.push({ fault: 'trot', amount: (0.1 - Math.abs(lag - 0.5)) * 10,
        note: `a trot, not a walk: diagonal feet land together (lag ${(100 * lag).toFixed(0)}%); a walk lands hind, fore, hind, fore a quarter apart (lag 20–30%)` });
    if (lag < 0.1 || lag > 0.9)
      findings.push({ fault: 'pace', amount: 0.1 - Math.min(lag, 1 - lag),
        note: `a pace: the hind and fore foot of one side land together (lag ${(100 * lag).toFixed(0)}%) — camel or wind-up toy` });
    if (Math.abs(half - 0.5) > 0.08)
      findings.push({ fault: 'limp', amount: Math.abs(half - 0.5),
        note: `left and right are ${(100 * half).toFixed(0)}% of the cycle apart, not 50%: it limps` });
  } else lines.push(`duty ${(100 * duty).toFixed(0)}%, fewest feet down ${support}`);
  if (duty > 0.5 && support < 2) {
    const floating = down.map((d, i) => [d, i]).filter(([d]) => d < 2).map(([, i]) => i);
    findings.push({ fault: 'floats', amount: floating.length,
      note: `${floating.length} frames carried by fewer than two feet (frames ${floating.slice(0, 6).join(', ')}): a walk keeps two or three down` });
  }
  return { lines, findings, measures };
}

function trackOf(painting: Awaited<ReturnType<typeof loadPainting>>, anim: string): Track {
  const { c, s, b } = painting;
  const count = frameCount(c.animations[anim].seconds);
  const out: Track = [];
  for (let f = 0; f < count; f++) {
    const fr = compose(c, s, b, anim, f / 24);
    const pts: Record<string, XY> = {};
    for (const [k, p] of Object.entries(fr.points ?? {})) if (!k.endsWith('Ground')) pts[k] = [p[0], p[1]];
    // the floor under the middle of the feet: a figure turned partly to the viewer has its far foot higher on the
    // picture than the near one, so heights are measured from between them, not from one foot [29.11]
    const g = fr.points ?? {};
    if (g.footLGround && g.footRGround) pts.floorMid = [(g.footLGround[0] + g.footRGround[0]) / 2, (g.footLGround[1] + g.footRGround[1]) / 2];
    out.push(pts);
  }
  return out;
}

/** Both views → findings. Exported for the gate. */
export async function gaitOf(id: string) {
  const painting = await loadPainting(id);
  const { c, s, b } = painting;
  const lines: string[] = [];
  const findings: GaitFinding[] = [];
  const measures: Record<string, number> = {};
  let standHeight: number | undefined;
  if (c.animations.idle) {
    const rest = compose(c, s, b, 'idle', 0).points ?? {};
    if (rest.head && rest.footLGround && rest.footRGround) standHeight = (rest.footLGround[1] + rest.footRGround[1]) / 2 - rest.head[1];
    else if (rest.head && rest.footL && rest.footR) standHeight = Math.max(rest.footL[1], rest.footR[1]) - rest.head[1];
  }
  const names = Object.keys(c.animations.walk_e ? compose(c, s, b, 'walk_e', 0).points ?? {} : {});
  if (c.animations.walk_e && isQuad(names)) {
    const r = quadGait(trackOf(painting, 'walk_e'));
    return { biped: false, quad: true, lines: r.lines.map((l) => 'walk_e ' + l), findings: r.findings, measures: r.measures };
  }
  if (c.animations.walk_e) {
    const r = profileGait(trackOf(painting, 'walk_e'), standHeight);
    lines.push(...r.lines.map((l) => 'walk_e ' + l));
    findings.push(...r.findings);
    Object.assign(measures, 'measures' in r ? r.measures : {});
  }
  if (c.animations.walk_s) {
    const r = frontGait(trackOf(painting, 'walk_s'));
    lines.push(...r.lines.map((l) => 'walk_s ' + l));
    findings.push(...r.findings);
    Object.assign(measures, 'measures' in r ? r.measures : {});
  }
  const biped = !lines.some((l) => l.includes('not a biped'));
  return { biped, quad: false, lines, findings, measures };
}

export async function gaitCommand(args: string[]) {
  const [id] = args;
  if (!id) throw new Error('usage: ws gait <id>');
  const { biped, quad, lines, findings, measures } = await gaitOf(id);
  for (const l of lines) console.log(l);
  if (quad) {
    console.log('measures: ' + Object.entries(measures).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ') + '  (goals for ws tune --goal)');
    if (!findings.length) console.log(`✓ ${id} gait: a four-legged walk — footfall order, support, no limp, no skating`);
    for (const f of findings) console.log(`! ${f.fault}: ${f.note}`);
    return;
  }
  if (!biped) return;
  console.log('measures: ' + Object.entries(measures).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + '  (goals for ws tune --goal)');
  if (!findings.length) console.log(`✓ ${id} gait: bob, kick, crouch, waddle and third leg read right`);
  for (const f of findings) console.log(`! ${f.fault}: ${f.note}`);
}
