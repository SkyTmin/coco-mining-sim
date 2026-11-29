// ws pace <id> <anim> [--from a] [--to b] [--hold N] — the rhythm of a clip read from every frame, not a sample.
// A sampled sheet (9–18 frames) misses timing faults: an extra held frame, a paw that reverses in one frame, a
// stretch where nothing moves (Б23 agent-eyes: two of three planted faults passed a phase sheet). The silhouette
// jump of `ws check` misses them too when the silhouette hardly changes. This command follows every joint socket of
// the rig on every frame and prints, compactly:
//   - a pace line, one character a second (▁ still … █ busy), so a 45-second story can be read at a glance;
//   - holds: runs of at least --hold frames (default 12, half a second) where no joint moves more than 0.15 px a frame;
//   - jerks: frames where one joint's velocity changes abruptly (more than 4× its own median change and 1.5 px),
//     with the joint, so the frame to open with `ws sheet --frames … --body` is named.
// Holds and jerks are observations, not errors: a doze may hold on purpose, a heel strike stops a foot dead. The
// author decides; the numbers say where to look.
import { cutShownFrames } from '../kit/cut';
import { loadPainting } from '../render';
import { compose, frameCount, hitFrame } from '../engine';

type XY = [number, number];
const BARS = '▁▂▃▄▅▆▇█';

function option(args: string[], name: string) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[s.length >> 1];
};

export interface PaceReport {
  frames: number;
  /** Largest joint speed per frame, px per frame (frame 0 is 0). */
  motion: number[];
  holds: [number, number][];
  jerks: { frame: number; joint: string; change: number }[];
  line: string;
}

/** Joint tracks → report. Exported for tests. */
export function paceOf(tracks: Record<string, XY>[], opts: { hold?: number; still?: number; hits?: number[] } = {}): PaceReport {
  const hold = opts.hold ?? 12,
    still = opts.still ?? 0.15,
    hits = opts.hits ?? [];
  const n = tracks.length;
  const names = [...new Set(tracks.flatMap((t) => Object.keys(t)))].filter((k) => !k.endsWith('Ground'));
  const motion = new Array(n).fill(0);
  const vel: Record<string, (XY | null)[]> = {};
  for (const k of names) {
    vel[k] = [null];
    for (let i = 1; i < n; i++) {
      const a = tracks[i - 1][k],
        b = tracks[i][k];
      const v: XY | null = a && b ? [b[0] - a[0], b[1] - a[1]] : null;
      vel[k].push(v);
      if (v) motion[i] = Math.max(motion[i], Math.hypot(v[0], v[1]));
    }
  }
  // holds
  const holds: [number, number][] = [];
  let start = -1;
  for (let i = 1; i <= n; i++) {
    const quiet = i < n && motion[i] <= still;
    if (quiet && start < 0) start = i;
    if (!quiet && start >= 0) {
      if (i - start >= hold) holds.push([start - 1, i - 1]);
      start = -1;
    }
  }
  // jerks: change of velocity per joint against that joint's own typical change
  const near = (f: number) => hits.some((h) => f >= h - 2 && f <= h + 2);
  const jerks: PaceReport['jerks'] = [];
  for (const k of names) {
    const change: number[] = new Array(n).fill(0);
    const moving: number[] = [];
    for (let i = 2; i < n; i++) {
      const a = vel[k][i - 1],
        b = vel[k][i];
      if (!a || !b) continue;
      change[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // typical change while the joint moves (an even stroke counts as zero change)
      if (Math.hypot(a[0], a[1]) > 0.05 || Math.hypot(b[0], b[1]) > 0.05) moving.push(change[i]);
    }
    const typical = median(moving);
    const limit = Math.max(1.5, 4 * typical);
    for (let i = 2; i < n; i++)
      if (change[i] > limit && !near(i)) jerks.push({ frame: i, joint: k, change: change[i] });
  }
  // one jerk per frame (the strongest joint), strongest first
  const byFrame = new Map<number, PaceReport['jerks'][number]>();
  for (const j of jerks) if (!byFrame.has(j.frame) || byFrame.get(j.frame)!.change < j.change) byFrame.set(j.frame, j);
  const merged = [...byFrame.values()].sort((a, b) => b.change - a.change);
  // pace line: mean motion per second, scaled to the clip's own busiest second
  const seconds: number[] = [];
  for (let s = 0; s * 24 < n; s++) {
    const part = motion.slice(Math.max(1, s * 24), Math.min(n, s * 24 + 24));
    seconds.push(part.length ? part.reduce((a, b) => a + b, 0) / part.length : 0);
  }
  const top = Math.max(...seconds, 1e-9);
  const line = seconds.map((v) => (v <= still ? ' ' : BARS[Math.min(7, Math.floor((v / top) * 7.999))])).join('');
  return { frames: n, motion, holds, jerks: merged, line };
}

export async function paceCommand(args: string[]) {
  const [id, anim] = args;
  if (!id || !anim) throw new Error('usage: ws pace <id> <anim> [--from a] [--to b] [--hold N]');
  const { c, s, b } = await loadPainting(id);
  const spec = c.animations[anim];
  if (!spec) throw new Error(`${id} has no animation ${anim}`);
  const count = frameCount(spec.seconds);
  const from = Math.max(0, Number(option(args, '--from') ?? 0)),
    to = Math.min(count - 1, Number(option(args, '--to') ?? count - 1));
  const tracks: Record<string, XY>[] = [];
  for (let f = from; f <= to; f++) {
    const fr = compose(c, s, b, anim, f / 24);
    const pts: Record<string, XY> = {};
    for (const [k, p] of Object.entries(fr.points ?? {})) pts[k] = [p[0], p[1]];
    tracks.push(pts);
  }
  // a film cut (kit/cut.ts) is a new shot, not a jerk: it is skipped like a strike
  const hits = [...(spec.hits ?? []).map((h) => hitFrame(h) - from), ...cutShownFrames(spec.cuts ?? []).map((f) => f - from)];
  const r = paceOf(tracks, { hold: Number(option(args, '--hold') ?? 12), hits });
  const fmt = (f: number) => `${f + from} (${((f + from) / 24).toFixed(1)} s)`;
  console.log(`${id} ${anim}: frames ${from}–${to}, ${Object.keys(tracks[0] ?? {}).filter((k) => !k.endsWith('Ground')).length} joints, ` +
    `busiest frame ${Math.max(...r.motion).toFixed(1)} px`);
  console.log(`pace, a character a second from ${(from / 24).toFixed(0)} s: |${r.line}|`);
  if (r.holds.length)
    console.log('holds: ' + r.holds.map(([a, z]) => `${a + from}–${z + from} (${((z - a + 1) / 24).toFixed(1)} s)`).join(', '));
  else console.log('holds: none');
  const shown = r.jerks.slice(0, 8);
  if (shown.length) {
    console.log(`jerks (${r.jerks.length}, strongest first): ` + shown.map((j) => `${fmt(j.frame)} ${j.joint} ${j.change.toFixed(1)} px`).join('; '));
    const f = shown[0].frame + from;
    console.log(`look: npm run -s ws -- sheet ${id} ${anim} --frames ${Math.max(0, f - 2)},${f - 1},${f},${f + 1} --body`);
  } else console.log('jerks: none');
}
