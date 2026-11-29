// Follow-through for tails, ears, pendulums, capes and antennae: a part that lags behind what drives it, overshoots
// and settles, instead of a hand-written sine for every one [Ф5, 29.11: the computer, not the author, does the work].
// The second-order system of the procedural-animation write-ups (Godot/Roblox/VRChat implementations of t3ssel8r's
// «Giving personality to procedural animations»): three knobs instead of formulas —
//   f — frequency, how fast it answers (Hz): 1–2 heavy tail, 3–5 ear, 6+ antenna tip;
//   z — damping: < 1 overshoots and wobbles, 1 settles without overshoot, > 1 sluggish;
//   r — response: 0 eases in late, 1 follows at once, > 1 anticipates (moves first), < 0 swings the other way first.
// Paintings are drawn frame by frame from time t with no memory, so the spring runs over the whole clip at once and
// is cached: `follow(key, seconds, loop, driver, t)` samples the driver at every frame (4 steps a frame), filters the
// track and returns the value at t. A loop is run round until it closes, so the first frame continues the last.
const FPS = 24,
  SUB = 4;

export interface SpringKnobs {
  f: number;
  z: number;
  r: number;
}

/** Filter a track of vectors sampled at a fixed step `dt`. `loop`: pre-roll the cycle until it closes. */
export function springTrack(xs: number[][], dt: number, { f, z, r }: SpringKnobs, loop = false): number[][] {
  if (!xs.length) return [];
  const k1 = z / (Math.PI * f),
    k2 = 1 / (2 * Math.PI * f) ** 2,
    k3 = (r * z) / (2 * Math.PI * f);
  // keep the explicit step stable however stiff the spring (same guard as the reference implementations)
  const k2s = Math.max(k2, (dt * dt) / 2 + (dt * k1) / 2, dt * k1);
  const dims = xs[0].length;
  let y = [...xs[0]],
    yd = new Array(dims).fill(0);
  const n = xs.length;
  const pass = () => {
    const out: number[][] = [];
    for (let i = 0; i < n; i++) {
      const x = xs[i],
        xp = xs[(i - 1 + n) % n];
      const wrap = i === 0 && !loop;
      for (let d = 0; d < dims; d++) {
        const xd = wrap ? 0 : (x[d] - xp[d]) / dt;
        y[d] += dt * yd[d];
        yd[d] += (dt * (x[d] + k3 * xd - y[d] - k1 * yd[d])) / k2s;
      }
      out.push([...y]);
    }
    return out;
  };
  if (!loop) return pass();
  // run the loop round until the end meets the start (a damped spring forgets its start in a few cycles)
  let last = pass();
  for (let k = 0; k < 12; k++) {
    const next = pass();
    const gap = Math.max(...next.map((v, i) => Math.max(...v.map((c, d) => Math.abs(c - last[i][d])))));
    last = next;
    if (gap < 1e-6) break;
  }
  return last;
}

const cache = new Map<string, { n: number; track: number[][] }>();

/** The spring's value at time t of a clip `seconds` long: the driver is any pure function of time. `key` names this
 * spring in this clip (e.g. `kairos:tail:walk`) — one cache entry per key. */
export function follow(key: string, seconds: number, loop: boolean, knobs: SpringKnobs, driver: (t: number) => number[], t: number): number[] {
  const n = Math.max(1, Math.round(seconds * FPS)) * SUB;
  key = `${key}|${knobs.f},${knobs.z},${knobs.r}|${loop}`;
  let hit = cache.get(key);
  if (!hit || hit.n !== n) {
    const dt = seconds / n;
    const xs = Array.from({ length: n }, (_, i) => driver(i * dt));
    hit = { n, track: springTrack(xs, dt, knobs, loop) };
    cache.set(key, hit);
  }
  const u = ((t / seconds) * n) % n;
  const i = Math.floor(u),
    w = u - i;
  const a = hit.track[Math.min(n - 1, i)],
    b = hit.track[loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
  return a.map((v, d) => v + (b[d] - v) * w);
}

/** Forget cached tracks (tests, or a tuner that changes knobs under the same key). */
export const resetSprings = () => cache.clear();
