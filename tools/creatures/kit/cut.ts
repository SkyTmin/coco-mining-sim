// A cut inside a clip, as films are cut [owner 29.11: «можно было делать просто новый кадр где он уже сидит возле
// дерева… это меняет подход»]: the clip skips a stretch of its story (the walk to the tree) and goes on from where
// that stretch ends. The camera of a painting never moves, so a bare jump reads as a glitch; it is hidden by a curtain
// that covers the whole picture at the moment of the jump — a gust of leaves, as film hides cuts behind something
// passing the lens (Hitchcock's «Rope»). The story keeps its own frame numbers: the poses and the world are written for
// the whole story, a clip declares `cuts: [{ at: 324, to: 404 }]` in story frames and its `seconds` is the length as
// shown (story minus the cuts). The engine turns a shown frame into a story frame before anything is drawn
// (`storyTime`); the painting draws the curtain from the story frame alone (`cutPhase`). `ws gate` checks that the
// curtain hides the jump.
import type { Pen } from '../fx/pen';
import { hash } from './f11-mobkit';

export interface Cut {
  /** The first story frame that is not shown. */
  at: number;
  /** The story frame shown right after the cut. */
  to: number;
}

const sorted = (cuts: readonly Cut[]) => [...cuts].sort((a, b) => a.at - b.at);

/** The story frame of a shown frame (fractions pass through). */
export function storyFrame(cuts: readonly Cut[], shown: number): number {
  let f = shown;
  for (const c of sorted(cuts)) if (f >= c.at) f += c.to - c.at;
  return f;
}
export const storyTime = (cuts: readonly Cut[], t: number, fps = 24) => storyFrame(cuts, t * fps) / fps;
/** Story frames removed by the cuts: the clip's shown length is the story's minus this. */
export const cutFrames = (cuts: readonly Cut[]) => cuts.reduce((s, c) => s + c.to - c.at, 0);
/** The shown frame of each cut: the first frame after the jump. */
export function cutShownFrames(cuts: readonly Cut[]): number[] {
  let removed = 0;
  return sorted(cuts).map((c) => {
    const at = c.at - removed;
    removed += c.to - c.at;
    return at;
  });
}

/** Where a story frame stands to a cut: −1 … 0 for the `half` frames before it (0 is the last frame shown before the
 * jump), 0 … +1 for the `half` frames after it (0 is the first after the jump); null away from every cut. */
export function cutPhase(cuts: readonly Cut[], story: number, half = 8): number | null {
  for (const c of cuts) {
    if (story < c.at && story >= c.at - half) return -(c.at - 1 - story) / half;
    if (story >= c.to && story < c.to + half) return (story - c.to) / half;
  }
  return null;
}

/** A gust of leaves blowing across the picture from the upper left: its slanted front sweeps in over the frames before
 * the cut, it covers everything on the two frames around the jump, and its tail blows out to the right after. `k` from
 * cutPhase. `colors`: dark edge first, then the blade colours (the last one is used sparingly, for a few gold leaves).
 * The middle of the gust is dense, its edges loose; one leaf in eight is big and near the eye. Every leaf is placed by
 * `seed`, so the curtain is the same on every render. */
export function leafCurtain(pen: Pen, k: number, w: number, h: number, colors: string[], seed = 1) {
  const SLANT = 0.45, // the front leans: the wind comes from the upper left
    EDGE = 34; // px of loose leaves at each edge of the gust
  const span = w + SLANT * h + 2 * EDGE;
  // band in "wind" coordinates q = x + SLANT * (y − h/2): front and tail sweep across [-EDGE, span − EDGE]
  const front = k <= 0 ? -EDGE - SLANT * h / 2 + (k + 1) * span : Infinity;
  const tail = k <= 0 ? -Infinity : -EDGE - SLANT * h / 2 + k * span;
  const lo = Math.max(tail, -EDGE - SLANT * h),
    hi = Math.min(front, w + EDGE + SLANT * h);
  if (hi <= lo) return;
  const [edge, ...blades] = colors;
  const gold = blades.length > 2 ? blades.pop()! : null;
  const count = Math.round(((hi - lo) * (h + 16)) / 4.5);
  const leaves: { x: number; y: number; a: number; L: number; c: string }[] = [];
  for (let i = 0; i < count; i++) {
    const q = lo + hash(seed, i, 1) * (hi - lo),
      y = hash(seed, i, 2) * (h + 16) - 8;
    // loose at the edges of the gust: the nearer an edge, the fewer leaves survive
    const inside = Math.min(1, (front - q) / EDGE, (q - tail) / EDGE);
    if (inside < hash(seed, i, 4) ** 0.6) continue;
    const x = q - SLANT * (y - h / 2) + 4 * Math.sin(i * 1.3 + k * 9),
      big = hash(seed, i, 7) < 0.12;
    leaves.push({
      x,
      y: y + 6 * k * (hash(seed, i, 3) - 0.3),
      a: hash(seed, i, 5) * Math.PI + k * 5 * (hash(seed, i, 6) - 0.5),
      L: big ? 4 + 2.5 * hash(seed, i, 8) : 1.6 + 2 * hash(seed, i, 8),
      c: gold && hash(seed, i, 9) < 0.08 ? gold : blades[Math.floor(hash(seed, i, 10) * blades.length)],
    });
  }
  leaves.sort((a, b) => a.L - b.L); // small and far first, big and near on top
  for (const { x, y, a, L, c } of leaves) {
    const dx = Math.cos(a),
      dy = Math.sin(a) * 0.7;
    pen.col(edge);
    for (let s = -L - 0.5; s <= L + 0.5; s += 0.5) pen.dot(x + dx * s, y + dy * s + 1);
    pen.col(c);
    const r0 = L > 3.5 ? 2.2 : 1.4;
    for (let s = -L; s <= L; s += 0.5) {
      const r = Math.round((1 - (s / L) ** 2) * r0);
      for (let j = -r; j <= r; j++) pen.dot(x + dx * s - dy * j, y + dy * s + dx * j * 0.7);
    }
    if (L > 3.5) {
      pen.col(edge); // the midrib of a near leaf
      for (let s = -L * 0.7; s <= L * 0.7; s += 1) pen.dot(x + dx * s, y + dy * s);
    }
  }
}

// ——— One leaf into the lens [owner 29.11: «один лист издалека приближается к камере… и полностью закрывает камеру…
// пролетает справа налево, куда дует ветер»]. The wind tears a leaf off; it tumbles with the wind, then turns towards the
// eye and grows until it fills the picture on the last frame before the jump; after the jump the wind carries it out of
// the picture, and the new shot shows behind it.

export interface LeafFlight {
  /** Field point it is torn off at (a branch tip), and the story frame. */
  from: [number, number];
  tear: number;
  /** The cut it hides: the leaf fills the picture on story frame at − 1 and leaves over the frames from `to`. */
  cut: Cut;
  /** −1 the wind blows to the left, +1 to the right. */
  wind: -1 | 1;
  /** Frames of the approach to the eye (default 34) and of the exit after the jump (default 8). */
  approach?: number;
  exit?: number;
}

/** Where the leaf is at a story frame: centre, half-length `L` (px), angle `a` and `flat` (1 the blade faces the eye,
 * small when it turns edge-on as it tumbles); null when it is not in the picture.
 * Two acts [owner 29.11: «он не должен лететь прямо на экран сразу»]: first it plays in the wind across the picture,
 * big enough to follow, tumbling; only then it comes at the eye, swaying, slowly at first — it grows fast only in the
 * last moments, when it is already near. */
export function leafFlightAt(fl: LeafFlight, story: number, w: number, h: number) {
  const app = fl.approach ?? 34,
    exit = fl.exit ?? 8;
  const cover = fl.cut.at - 1,
    near = cover - app;
  const coverL = (1.05 * Math.hypot(w, h)) / 2 / 0.42; // half-width at the middle reaches every corner
  const drift = (f: number) => {
    const s = f - fl.tear;
    return {
      x: fl.from[0] + fl.wind * (2 * s + 5 * Math.sin(s * 0.19)),
      // the wind lifts it a little: against the sky, above the figure, it can be followed
      y: fl.from[1] - 0.3 * s + 6 * Math.sin(s * 0.15),
      L: 5.2,
      a: s * 0.24 + 1.3 * Math.sin(s * 0.11),
      flat: 0.35 + 0.65 * Math.abs(Math.cos(s * 0.27)),
    };
  };
  if (story >= fl.tear && story <= cover) {
    if (story < near) return drift(story);
    const d = drift(near),
      u = (story - near) / app; // 0 … 1: towards the eye
    const g = smooth01(u); // it eases over to the middle of the picture, swaying on the way
    const sway = (1 - u) * 22 * Math.sin(u * 7.5);
    return {
      x: d.x + (w / 2 - d.x) * g + fl.wind * sway,
      y: d.y + (h / 2 - d.y) * g + 6 * (1 - u) * Math.sin(u * 11),
      L: d.L * (coverL / d.L) ** (u ** 2.4), // ×2 by halfway, ×10 at four fifths, the picture at the end
      a: d.a + 1.1 * g + 0.5 * (1 - u) * Math.sin(u * 9),
      flat: d.flat + (1 - d.flat) * Math.min(1, u * 1.6) + 0.25 * (1 - u) * Math.sin(u * 13) * (u < 0.6 ? 1 : 0),
    };
  }
  if (story >= fl.cut.to && story < fl.cut.to + exit) {
    const u = (story - fl.cut.to + 1) / exit;
    return { x: w / 2 + fl.wind * (w * 1.5) * u ** 1.4, y: h / 2 + 10 * u, L: coverL * (1 + 0.3 * u), a: 1.6 + 0.5 * u, flat: 1 };
  }
  return null;
}
const smooth01 = (u: number) => u * u * (3 - 2 * u);

/** A leaf of any size, filled pixel by pixel inside the picture: a pointed blade widest near the stem, the dark edge,
 * a lit and a shaded half, the midrib and the side veins. Big enough, it is a curtain. `colors`: edge, shade, blade,
 * light, vein. `flat` narrows the blade as it turns edge-on (tumbling). */
export function nearLeaf(pen: Pen, x: number, y: number, L: number, a: number, colors: string[], w: number, h: number, flat = 1) {
  const [edge, shade, blade, light, vein] = colors;
  const ca = Math.cos(a),
    sa = Math.sin(a);
  const hwMax = 0.42 * L * Math.max(0.15, Math.min(1, flat)); // `flat` < 1: turned partly edge-on
  const R = Math.ceil(L + 1);
  const x0 = Math.max(0, Math.floor(x - R)),
    x1 = Math.min(w - 1, Math.ceil(x + R)),
    y0 = Math.max(0, Math.floor(y - R)),
    y1 = Math.min(h - 1, Math.ceil(y + R));
  const rim = Math.max(0.8, 0.018 * L),
    rib = Math.max(0.5, 0.022 * L),
    gap = Math.max(3, 0.2 * L),
    thin = Math.max(0.5, 0.012 * L);
  const runs = new Map<string, number[]>();
  const put = (c: string, px: number, py: number) => {
    let r = runs.get(c);
    if (!r) runs.set(c, (r = []));
    r.push(px, py);
  };
  for (let py = y0; py <= y1; py++)
    for (let px = x0; px <= x1; px++) {
      const dx = px + 0.5 - x,
        dy = py + 0.5 - y;
      const u = dx * ca + dy * sa, // along, + towards the tip
        v = -dx * sa + dy * ca;
      if (u < -L - 0.6 * rib * 4 || u > L) continue;
      if (u < -L) {
        if (Math.abs(v) < rib * 1.2) put(edge, px, py); // the stem
        continue;
      }
      const t = (u + L) / (2 * L);
      const hw = hwMax * Math.sin(Math.PI * t ** 0.8) ** 0.85;
      const av = Math.abs(v);
      if (av > hw) continue;
      if (av > hw - rim) put(edge, px, py);
      else if (av < rib) put(vein, px, py);
      else if (L > 6 && Math.abs(((u - L * 0.1 + av * 0.9) / gap) % 1) * gap < thin && av < hw - 2 * rim) put(vein, px, py);
      else put(v < 0 ? (av < hw * 0.55 ? light : blade) : av > hw * 0.7 ? shade : blade, px, py);
    }
  for (const [c, pts] of runs) {
    pen.col(c);
    for (let i = 0; i < pts.length; i += 2) pen.dot(pts[i], pts[i + 1]);
  }
}

// ——— A leaf blown past the lens [owner 29.11: «без того что он прямо летит на камеру»]: no flight at the eye. One
// leaf already right at the lens is carried across the picture by the wind: its tip comes in at one edge, the whole
// blade fills the picture on the last frame before the jump, and after it the stem end goes out at the other edge.
export interface LeafSweep {
  cut: Cut;
  /** −1 the wind blows to the left (the leaf comes in at the right edge), +1 to the right. */
  wind: -1 | 1;
  /** Frames from the first tip at the edge to the full cover (default 14), and to the stem leaving (default 12). */
  enter?: number;
  exit?: number;
}

/** Where the sweeping leaf is at a story frame: centre, half-length, angle, flat; null when it is not in the picture. */
export function leafSweepAt(sw: LeafSweep, story: number, w: number, h: number) {
  const enter = sw.enter ?? 14,
    exit = sw.exit ?? 12;
  const L = (1.05 * Math.hypot(w, h)) / 2 / 0.42; // half-width at the middle reaches every corner
  const cover = sw.cut.at - 1;
  // the tip leads with the wind; the centre runs from just outside one edge, through the middle, to past the other
  const start = w / 2 - sw.wind * (w / 2 + L),
    end = w / 2 + sw.wind * (w / 2 + L + 8);
  let x: number, u: number;
  if (story >= cover - enter && story <= cover) {
    u = (story - (cover - enter)) / enter; // 0 … 1
    x = start + (w / 2 - start) * u; // an even rush: the wind does not stop over the middle
  } else if (story >= sw.cut.to && story < sw.cut.to + exit) {
    u = (story - sw.cut.to + 1) / exit;
    x = w / 2 + (end - w / 2) * u; // and on, at the same speed
    u = 1 + u;
  } else return null;
  return {
    x,
    y: h / 2 + 5 * Math.sin(u * 3.1), // lifted and dropped by the gust
    L,
    a: (sw.wind < 0 ? Math.PI : 0) - sw.wind * 0.12 * Math.sin(u * 2.4), // tip forward, rocking a little
    flat: 1,
  };
}

// ——— A leaf that swings closer each time [owner 29.11: «просто маленький лист летает туда сюда на фоне, каждым разом
// приближается к камере, и разом закрывает камеру»; «медленнее… пусть будет эффект что лист прикрепился к камере и
// потом падает вниз»]. A small leaf far behind swings across the picture like a falling leaf — side to side, slow at
// the turns, dipping in the middle, flipping edge-on as it turns — and every swing it is nearer: bigger, lower, more of
// the picture. The last swing ends on the lens: the leaf sticks there, filling the picture, trembling a little; the
// jump happens behind it; then it slides off and falls down out of the picture, and the new shot shows from the top.
export interface LeafSwings {
  cut: Cut;
  /** Story frame of the first swing (the swings are timed back from the cover; this is the earliest they may start). */
  start: number;
  /** Half-length of the leaf at the start of each swing, far to near; the last swing grows to fill the picture. */
  sizes?: number[];
  /** Frames of each swing. */
  frames?: number[];
  /** Direction of the last swing (the wind): −1 to the left. Swings alternate before it. */
  wind: -1 | 1;
  /** Half-lengths under this are drawn behind the figure (far); above it at the lens. */
  far?: number;
  /** Frames stuck on the lens before the jump and after it, then frames of the fall. */
  stickBefore?: number;
  stickAfter?: number;
  fall?: number;
}

/** Frames after the jump until the leaf is gone (stuck, then falling): the new shot is fully open from here. */
export const leafSwingsGone = (sw: LeafSwings) => (sw.stickAfter ?? 8) + (sw.fall ?? 18);

export function leafSwingsAt(sw: LeafSwings, story: number, w: number, h: number) {
  const sizes = sw.sizes ?? [3, 4.5, 7, 12, 22, 45];
  const frames = sw.frames ?? [24, 22, 20, 19, 18, 16];
  const coverL = (1.05 * Math.hypot(w, h)) / 2 / 0.42;
  const before = sw.stickBefore ?? 6,
    after = sw.stickAfter ?? 8,
    fall = sw.fall ?? 18;
  const stuckFrom = sw.cut.at - 1 - before; // the frame the leaf lands on the lens
  const n = frames.length;
  const total = frames.reduce((a, b) => a + b, 0);
  const begin = Math.max(sw.start, stuckFrom - total);
  const far = sw.far ?? 9;
  const flatOn = (a: number) => ({ L: coverL, a, flat: 1, behind: false });
  const restA = sw.wind < 0 ? Math.PI - 0.12 : 0.12;
  // stuck: pressed on the glass, trembling by a pixel in the wind
  const tremble = (f: number) => [Math.round(Math.sin(f * 2.3)), Math.round(Math.sin(f * 1.7 + 1) * 0.8)];
  if (story >= stuckFrom && story < sw.cut.at) {
    const [tx, ty] = tremble(story);
    return { x: w / 2 + tx, y: h / 2 + ty, ...flatOn(restA) };
  }
  if (story >= sw.cut.to && story < sw.cut.to + after) {
    const [tx, ty] = tremble(story);
    return { x: w / 2 + tx, y: h / 2 + ty, ...flatOn(restA) };
  }
  if (story >= sw.cut.to + after && story < sw.cut.to + after + fall) {
    // it lets go: slides down slowly at first, then falls, turning a little
    const u = (story - sw.cut.to - after + 1) / fall;
    return { x: w / 2 + sw.wind * 10 * u * u, y: h / 2 + (h / 2 + coverL * 0.45 + 8) * u ** 2.2, ...flatOn(restA + 0.35 * u * u) };
  }
  if (story < begin || story >= stuckFrom) return null;
  let f = story - begin,
    k = 0;
  while (k < n - 1 && f >= frames[k]) f -= frames[k++];
  const u = Math.min(1, f / frames[k]); // 0 … 1 through swing k
  const dir = (n - 1 - k) % 2 === 0 ? sw.wind : -sw.wind; // alternate, the last one with the wind
  const L0 = sizes[k],
    L1 = k < n - 1 ? sizes[k + 1] : coverL;
  const last = k === n - 1;
  // size: geometric between the swings; the last one comes at the lens and grows to the full picture
  const L = L0 * (L1 / L0) ** (last ? u ** 1.8 : u);
  const depth = k / (n - 1); // 0 far … 1 near
  const half = w * 0.3 * (1 - 0.35 * depth);
  const cx = w * 0.5 + (1 - depth) * w * 0.08,
    cy = h * (0.26 + 0.24 * depth);
  const e = u * u * (3 - 2 * u); // slow at the turns, fast through the middle
  let x = cx + dir * half * (2 * e - 1),
    y = cy + (5 + 10 * depth) * Math.sin(Math.PI * u) - 4 * (1 - depth);
  if (last) {
    // the last swing comes in from its side and lands flat on the middle of the lens
    x = cx + dir * half * (e - 1);
    x += (w / 2 - x) * u ** 2;
    y += (h / 2 - y) * u ** 2;
  }
  // tilted down along the way it goes, flipping edge-on at the turns
  let a = (dir < 0 ? Math.PI : 0) - dir * 0.5 * Math.cos(Math.PI * u) + 0.3 * k;
  if (last) a += (restA - a) * u ** 2;
  const flat = last ? 0.55 + 0.45 * u : 0.3 + 0.7 * Math.sin(Math.PI * u);
  return { x, y, L, a, flat, behind: L < far };
}
