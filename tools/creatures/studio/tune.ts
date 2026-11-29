// ws tune <id> <knob=lo..hi> [<knob=lo..hi> …] [--from knob=v,…] [--anims walk_e,walk_s] [--checks gait,clip,pace]
//         [--goal measure=lo..hi,…] [--tries N]
// The computer turns the knobs instead of the author [owner 29.11: «чтобы работал компьютер в основном… так и лимиты
// экономятся»]. A painting marks a number as tunable with `knob(name, value)` (kit/tune.ts); this command searches the
// ranges for the values the checks like best and prints them in a few lines, for the author to write back.
// The score is what the checks report, as numbers: every gait fault (`ws gait`) with its size, every clipping frame
// with its depth, every joint jerk (`ws pace`); taste goals (`--goal sway=4..8,bob=1.5..3` on the measures `ws gait`
// prints: bob, passing, lift, sway, toward) by how far a measure falls outside its range — the checks only
// forbid faults, goals say what the author wants; and a small pull back to the starting values, so knobs that do not
// matter stay where the author put them. The search is a seeded (1+λ) evolution strategy with a step that grows on
// success and shrinks on failure — derivative-free, like the CMA-ES used to tune creature gaits (Wampler & Popović)
// and robot walks: the checks are not smooth, so no gradients. Same command, same answer.
import { compose, frameCount } from '../engine';
import { loadPainting } from '../render';
import { clearKnobs, setKnobs } from '../kit/tune';
import { resetSprings } from '../kit/spring';
import { captureRig } from './capture';
import { restBaselines, skipped, studioConfig } from './checks';
import { worstClip } from './clip';
import { gaitOf } from './gait';
import { paceOf } from './pace';

type Range = { name: string; lo: number; hi: number; start: number };

/** Seeded generator (mulberry32) and a normal draw. */
function rng(seed: number) {
  let a = seed >>> 0;
  const u = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}

/** Minimise `score` over the box. Exported for tests: any function of the knob values. */
export async function search(ranges: Range[], score: (v: Record<string, number>) => Promise<number> | number, tries = 60, lambda = 6) {
  const normal = rng(1);
  const clamp = (r: Range, v: number) => Math.min(r.hi, Math.max(r.lo, v));
  let best = Object.fromEntries(ranges.map((r) => [r.name, clamp(r, r.start)]));
  let bestScore = await score(best);
  const first = bestScore;
  let sigma = 0.25,
    used = 1;
  while (used < tries && bestScore > 0) {
    let gen: { v: Record<string, number>; s: number } | null = null;
    for (let k = 0; k < lambda && used < tries; k++, used++) {
      const v = Object.fromEntries(ranges.map((r) => [r.name, clamp(r, best[r.name] + sigma * (r.hi - r.lo) * normal())]));
      const s = await score(v);
      if (!gen || s < gen.s) gen = { v, s };
    }
    if (gen && gen.s < bestScore) {
      best = gen.v;
      bestScore = gen.s;
      sigma = Math.min(0.5, sigma * 1.3);
    } else sigma = Math.max(0.01, sigma * 0.6);
  }
  return { best, score: bestScore, first, tries: used };
}

export type Goal = { name: string; lo: number; hi: number };
export function parseGoals(arg: string | undefined): Goal[] {
  return (arg ?? '').split(',').filter(Boolean).map((g) => {
    const m = /^(\w+)=(-?[\d.]+)\.\.(-?[\d.]+)$/.exec(g);
    if (!m) throw new Error('goal must read measure=lo..hi, got ' + g);
    return { name: m[1], lo: Number(m[2]), hi: Number(m[3]) };
  });
}
/** How far the measures fall outside the goals: 0 inside, 2 for each range-width outside (a narrow goal at least 0.5). */
export function goalPenalty(goals: Goal[], measured: Record<string, number>) {
  let sum = 0;
  for (const goal of goals) {
    const v = measured[goal.name];
    if (v === undefined) throw new Error(`no measure ${goal.name}; ws gait prints: ${Object.keys(measured).join(', ')}`);
    const off = v < goal.lo ? goal.lo - v : v > goal.hi ? v - goal.hi : 0;
    sum += (2 * off) / Math.max(0.5, goal.hi - goal.lo);
  }
  return sum;
}

function parseRange(arg: string, from: Record<string, number>): Range {
  const m = /^([\w.-]+)=(-?[\d.]+)\.\.(-?[\d.]+)$/.exec(arg);
  if (!m) throw new Error('knob range must read name=lo..hi, got ' + arg);
  const lo = Number(m[2]),
    hi = Number(m[3]);
  return { name: m[1], lo, hi, start: from[m[1]] ?? (lo + hi) / 2 };
}

export async function tuneCommand(args: string[]) {
  const opt = (n: string) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const valued = new Set(['--from', '--anims', '--checks', '--tries', '--goal']);
  const positional = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
  const [id, ...knobArgs] = positional;
  if (!id || !knobArgs.length)
    throw new Error('usage: ws tune <id> <knob=lo..hi> … [--from knob=v,…] [--anims walk_e,walk_s] [--checks gait,clip,pace] [--goal sway=4..8] [--tries 60]');
  const from = Object.fromEntries((opt('--from') ?? '').split(',').filter(Boolean).map((kv) => {
    const [k, v] = kv.split('=');
    return [k, Number(v)];
  }));
  const ranges = knobArgs.map((a) => parseRange(a, from));
  const checks = new Set((opt('--checks') ?? 'gait,clip,pace').split(','));
  const painting = await loadPainting(id);
  const anims = (opt('--anims') ?? 'walk_e,walk_s').split(',').filter((a) => painting.c.animations[a]);
  const cfg = studioConfig(id);
  const tries = Number(opt('--tries') ?? 60);
  const goals = parseGoals(opt('--goal'));
  const parts = { gait: 0, clip: 0, pace: 0, goal: 0 };
  let measured: Record<string, number> = {};

  const evaluate = async (v: Record<string, number>) => {
    setKnobs(v);
    resetSprings();
    parts.gait = parts.clip = parts.pace = parts.goal = 0;
    if (checks.has('gait') || goals.length) {
      const g = await gaitOf(id);
      measured = g.measures;
      if (checks.has('gait')) for (const f of g.findings) parts.gait += 1 + f.amount;
      parts.goal = goalPenalty(goals, measured);
    }
    for (const anim of anims) {
      const n = frameCount(painting.c.animations[anim].seconds);
      const bases = checks.has('clip') ? restBaselines(painting, anim, !!cfg.clipSurface) : [];
      const tracks: Record<string, [number, number]>[] = [];
      for (let f = 0; f < n; f++) {
        const run = () => compose(painting.c, painting.s, painting.b, anim, f / 24);
        const { result: fr, rig } = checks.has('clip') && f % 2 === 0 ? captureRig(run) : { result: run(), rig: null };
        if (rig && !skipped(cfg, 'clip', anim, f)) {
          const w = worstClip(rig, bases, cfg.clipAllow, !!cfg.clipSurface);
          if (w) parts.clip += 1 + (1 - w.depth);
        }
        const pts: Record<string, [number, number]> = {};
        for (const [k, p] of Object.entries(fr.points ?? {})) pts[k] = [p[0], p[1]];
        tracks.push(pts);
      }
      if (checks.has('pace')) parts.pace += paceOf(tracks).jerks.length;
    }
    const pull = ranges.reduce((s, r) => s + ((v[r.name] - r.start) / (r.hi - r.lo)) ** 2, 0) * 0.05;
    return parts.gait + parts.clip + parts.pace + parts.goal + pull;
  };

  const t0 = Date.now();
  const r = await search(ranges, evaluate, tries);
  await evaluate(r.best);
  const left = checks.has('gait') ? (await gaitOf(id)).findings : [];
  clearKnobs();
  const fmt = (x: number) => (Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''));
  console.log(`${id} tune: ${r.tries} tries in ${((Date.now() - t0) / 1000).toFixed(0)} s; score ${r.first.toFixed(2)} → ${r.score.toFixed(2)}` +
    ` (gait ${parts.gait.toFixed(1)}, clip ${parts.clip.toFixed(1)}, jerks ${parts.pace}${goals.length ? `, goals ${parts.goal.toFixed(2)}` : ''})`);
  if (goals.length) console.log('goals: ' + goals.map((g) => `${g.name} ${measured[g.name]?.toFixed(1)} in ${g.lo}..${g.hi}`).join(', '));
  console.log('best: ' + ranges.map((x) => `${x.name}=${fmt(r.best[x.name])}` + (Math.abs(r.best[x.name] - x.start) > 1e-9 ? ` (was ${fmt(x.start)})` : '')).join('  '));
  for (const f of left) console.log(`  still: ${f.fault}: ${f.note}`);
}
