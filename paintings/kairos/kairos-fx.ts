// The world of «Миг назад». Everything Кайрос's magic moves is drawn here, from one function of WORLD time τ:
// the nest, the eggs, the leaves the gust tears off, the wind. The trick maps painting frames to world time: forward
// until the snap, backwards (eased) while the sand pours, forward again from the moment he turned back to. Because
// the same function draws both directions, the rewind is the exact past played backwards — nothing is invented.
// After he presses the nest into the fork, the second gust finds it held.
import { hash, hx, TAU } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import { FORK, HOME_FLOOR, seasonStill, skyStill, SUN, TREE_FLOOR } from './kairos_orchard';
import type { FxInput } from '../../tools/creatures/types';
import { beats } from './kairos-poses';
import { designFx, type DesignFx } from './kairos-space';
import { leafSweepAt, nearLeaf } from '../../tools/creatures/kit/cut';
import { clips } from './kairos-poses';

const T = beats.trick;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (u: number) => {
  const k = clamp(u);
  return k * k * (3 - 2 * k);
};
const ease = (a: number, b: number, n: number) => smooth((n - a) / (b - a));

/** World time at a painting frame of the trick. */
export function worldTime(n: number) {
  if (n < T.snap) return n;
  if (n < T.rewindEnd) {
    const u = (n - T.snap) / (T.rewindEnd - T.snap);
    // Slow to start, fast in the middle, slow to stop: the conductor winds it up and lets it settle.
    return T.snap - (T.snap - T.worldFrom) * smooth(u);
  }
  return T.worldFrom + (n - T.rewindEnd);
}
/** 0..1 strength of the gust at world time τ (both gusts are the same wind in world time). */
function gustAt(tau: number) {
  return ease(T.gust, T.gust + 6, tau) * (1 - ease(T.gust + 22, T.gust + 34, tau));
}

// ---- sprites
const nestCache = new Map<string, ReturnType<Px['canvas']>>();
function nestSprite(tilt: number, eggs: number, chick: number) {
  const key = Math.round(tilt * 20) + ':' + eggs + ':' + Math.round(chick * 8);
  const hit = nestCache.get(key);
  if (hit) return hit;
  // Drawn at 1.4× the first draft so the nest and the eggs read at the painting's own size.
  const p = new Px(42, 32),
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  const at = (x: number, y: number): [number, number] => [21 + x * c - y * s, 19 + x * s + y * c];
  const set = (x: number, y: number, col: string) => p.set(...at(x, y), hx(col));
  const fill = (cx: number, cy: number, rx: number, ry: number, col: (x: number, y: number) => string) => {
    for (let y = Math.floor(-ry - 1); y <= ry + 1; y++)
      for (let x = Math.floor(-rx - 1); x <= rx + 1; x++)
        if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) set(cx + x, cy + y, col(x / rx, y / ry));
  };
  if (eggs) {
    for (const [ex, ey, k] of [[-5, -2.2, 0], [0.5, -3.4, 1], [5.4, -2.0, 2]] as const) {
      if (k === 1 && chick > 0) continue;
      fill(ex, ey, 3.1, 4.0, (u, v) => (u < -0.1 && v < -0.1 ? '#fbf8ee' : v > 0.35 || u > 0.55 ? '#c9cdbf' : '#e9ebdf'));
      set(ex + 1, ey - 1, '#7f9aa2');
      set(ex - 1, ey + 1, '#7f9aa2');
      set(ex + 1, ey + 2, '#7f9aa2');
    }
    if (chick > 0) {
      const up = 4 * chick;
      fill(0.5, -3.6 - up, 3.3, 3.5, (u, v) => (u < -0.1 && v < -0.2 ? '#fff2a0' : v > 0.4 ? '#d8a838' : '#f0c850'));
      set(1.8, -4.4 - up, '#1d1d24');
      set(2.0, -4.4 - up, '#1d1d24');
      for (const x of [3.4, 4.4, 5.2]) set(x, -3.4 - up, '#e8743a');
      set(4.4, -2.8 - up, '#c85a2a');
      for (let x = -3; x <= 3; x++) set(-0.5 + x, -8.4 - up - (Math.abs(x) < 2 ? 1 : 0), '#e9ebdf');
      fill(0.5, -0.4, 3.1, 1.6, () => '#d9dccd');
    }
  }
  // The bowl: woven twigs, dark inside, lit rim strands on top.
  fill(0, 1.6, 15.5, 6.4, (u, v) => {
    const strand = Math.sin(u * 19 + v * 13) > 0.35;
    return v < -0.25 ? (strand ? '#a8875a' : '#7d5f3e') : strand ? '#6b4e33' : v > 0.45 ? '#3a2a1c' : '#54402c';
  });
  for (let x = -14; x <= 14; x += 2) set(x, -2.6 + (x % 4 === 0 ? 0 : 1), '#c9a873');
  for (const [x, y, u, v] of [[-16, 1, -19, -2], [15, 0, 19, -3], [-12, 6, -16, 8], [11, 6, 16, 7]] as const) {
    for (let i = 0; i <= 5; i++) set(x + ((u - x) * i) / 5, y + ((v - y) * i) / 5, '#5c4430');
  }
  const out = p.canvas();
  nestCache.set(key, out);
  return out;
}
function eggSprite(broken: number, spin: number) {
  const p = new Px(11, 11);
  const c = Math.cos(spin),
    s = Math.sin(spin);
  for (let y = -5; y <= 5; y++)
    for (let x = -5; x <= 5; x++) {
      const X = x * c + y * s,
        Y = -x * s + y * c;
      if ((X / 3.1) ** 2 + (Y / 4.0) ** 2 > 1) continue;
      // A broken egg is two shell halves with a jagged crack between them, the yolk spilled.
      if (broken > 0.5 && Math.abs(Y + 0.3 * Math.sin(X * 3)) < 0.8) {
        p.set(5 + x, 5 + y, hx('#f2b638'));
        continue;
      }
      p.set(5 + x, 5 + y, hx(X < 0 && Y < 0 ? '#fbf8ee' : Y > 0 ? '#c9cdbf' : '#e9ebdf'));
    }
  if (broken > 0.5) {
    p.set(5 - 2, 5 + 1, hx('#7f6a40'));
    p.set(5 + 2, 5 - 1, hx('#7f6a40'));
  }
  return p.canvas();
}
function leaf(f: FxInput, x: number, y: number, a: number, k: number, big = 1, gold = false) {
  // A small apple leaf: a lit blade, a dark edge and a stem, turning as it flutters.
  const pen = f.backdrop;
  const dx = Math.cos(a),
    dy = Math.sin(a) * 0.6;
  const L = 2.6 * big;
  pen.col(gold ? '#7a4a18' : '#2c4a30');
  for (let i = -L - 0.5; i <= L + 0.5; i += 0.5) pen.dot(x + dx * i, y + dy * i + 1);
  pen.col(gold ? '#f0b440' : k > 0.6 ? '#7ea04a' : k > 0.3 ? '#a4bc5e' : '#d8b848');
  for (let i = -L; i <= L; i += 0.5) {
    const w = Math.round((1 - (i / L) ** 2) * 1.4 * big);
    for (let j = -w; j <= w - 1; j++) pen.dot(x + dx * i - dy * j, y + dy * i + dx * j * 0.6);
  }
  pen.col('#d8d07a');
  pen.dot(x - dx * L * 0.4, y - dy * L * 0.4 - 1);
  pen.col('#5a4430');
  pen.dot(x + dx * (L + 1), y + dy * (L + 1));
}
// ---- the nest's path in world time (before he steps in)
const SLIDE_TO = FORK[0] - 9,
  FALL_X = FORK[0] - 16;
function nestFree(tau: number) {
  if (tau < T.gust) return { x: FORK[0], y: FORK[1], tilt: 0, onGround: false };
  if (tau < T.slip) {
    const u = ease(T.gust + 4, T.slip, tau);
    const sway = Math.sin(tau * 1.7) * 0.06 * gustAt(tau);
    return { x: FORK[0] + (SLIDE_TO - FORK[0]) * u, y: FORK[1] - 0.6 * u, tilt: -0.18 * u + sway, onGround: false };
  }
  if (tau < T.land) {
    const u = (tau - T.slip) / (T.land - T.slip);
    return { x: SLIDE_TO + (FALL_X - SLIDE_TO) * u, y: FORK[1] + (TREE_FLOOR - 4 - FORK[1]) * u * u, tilt: -0.18 - 1.9 * u, onGround: false };
  }
  // Lies tipped on its side in the grass.
  const bounce = Math.max(0, Math.sin((tau - T.land) * 0.6) * Math.exp(-(tau - T.land) * 0.25)) * 3;
  return { x: FALL_X - 2, y: TREE_FLOOR - 4 - bounce, tilt: -2.1, onGround: true };
}
// Where each egg goes when the nest hits the ground.
const EGGS = [
  { dx: -12, dy: 4, spin: 1.2 },
  { dx: 7, dy: 7, spin: -0.8 },
  { dx: -3, dy: 9, spin: 2.4 },
];
function drawEggsOut(f: FxInput, tau: number, base: { x: number; y: number }) {
  const u = clamp((tau - T.land) / 10);
  EGGS.forEach((e, i) => {
    const x = base.x + e.dx * smooth(u),
      y = base.y - 2 + e.dy * smooth(u) - 6 * Math.sin(Math.PI * u);
    f.backdrop.col('#ffffff');
    f.backdrop.img(eggSprite(u > 0.3 ? 1 : 0, e.spin * u + i), x - 5, y - 5);
  });
  // Yolk splash and shell bits the instant they crack.
  if (u > 0.3 && u < 0.9) {
    f.backdrop.col('#f2b638', 0.8);
    for (let i = 0; i < 6; i++) f.backdrop.dot(base.x + (hash(i, 7) - 0.5) * 22, base.y + 4 + hash(i, 8) * 5);
  }
}
// ---- leaves torn off by a gust; each has its own launch point on the branch tufts and a seeded drift.
const LEAVES = Array.from({ length: 16 }, (_, i) => ({
  x0: 146 + hash(i, 21) * 54,
  y0: 66 + hash(i, 22) * 26,
  start: T.gust + 2 + hash(i, 23) * 16,
  drift: 40 + hash(i, 24) * 70,
  fall: 0.5 + hash(i, 25) * 0.6,
  k: hash(i, 26),
}));
function drawLeaves(f: FxInput, tau: number, gustStart: number) {
  for (const L of LEAVES) {
    const age = tau - (L.start - T.gust + gustStart);
    if (age <= 0) continue;
    const u = Math.min(age, 60);
    const x = L.x0 - L.drift * (1 - Math.exp(-u / 22)) + 3 * Math.sin(u * 0.3 + L.k * 6);
    const ground = (x > 140 ? TREE_FLOOR : HOME_FLOOR) - 2 - L.k * 8;
    const y = Math.min(ground, L.y0 + L.fall * u * 1.4 + 2 * Math.cos(u * 0.4));
    leaf(f, x, y, u * 0.4 + L.k * TAU, L.k);
  }
}
function drawWind(f: FxInput, tau: number) {
  const g = gustAt(tau);
  if (g < 0.02) return;
  // Bold enough to read at ×1: fourteen streaks, each ending in a small curl, brighter in the middle of the gust.
  for (let i = 0; i < 14; i++) {
    const y = 56 + hash(i, 31) * 118,
      speed = 7 + hash(i, 32) * 4;
    const x = 270 - ((tau * speed + hash(i, 33) * 300) % 320);
    const len = 12 + hash(i, 34) * 22;
    f.backdrop.col('#fbf8ee', 0.7 * g);
    f.backdrop.line(x, y, x + len, y - 1);
    f.backdrop.col('#fbf8ee', 0.45 * g);
    f.backdrop.line(x + len * 0.3, y + 1, x + len * 0.9, y);
    // the curl at the head of the streak
    f.backdrop.col('#ffffff', 0.6 * g);
    f.backdrop.dot(x - 1, y - 2);
    f.backdrop.dot(x - 2, y - 1);
    f.backdrop.dot(x - 1, y);
  }
}
// ---- the rewind look: a teal world, a great dial in the sky turning anticlockwise, sand motes rising.
function drawRewind(f: FxInput, n: number) {
  const k = ease(T.snap - 2, T.snap + 6, n) * (1 - ease(T.rewindEnd - 4, T.rewindEnd + 2, n));
  if (k <= 0.01) return;
  f.backdrop.col('#0c4048', 0.42 * k);
  f.backdrop.rect(0, 0, f.w, f.h);
  const cx = 128,
    cy = 44,
    R = 40;
  const spin = -(n - T.snap) * 0.16;
  f.backdrop.col('#8cf4ee', 0.75 * k);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    f.backdrop.dot(cx + R * Math.cos(a), cy + R * 0.8 * Math.sin(a));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + spin * 0.2;
    const r0 = i % 3 ? R - 4 : R - 7;
    f.backdrop.line(cx + r0 * Math.cos(a), cy + r0 * 0.8 * Math.sin(a), cx + (R - 1) * Math.cos(a), cy + (R - 1) * 0.8 * Math.sin(a));
  }
  f.backdrop.col('#e8fffc', 0.9 * k);
  for (const [len, sp] of [[R - 10, spin], [R - 18, spin / 12]] as const) {
    const a = sp - Math.PI / 2;
    f.backdrop.line(cx, cy, cx + len * Math.cos(a), cy + len * 0.8 * Math.sin(a));
    f.backdrop.line(cx + 1, cy, cx + 1 + len * Math.cos(a), cy + len * 0.8 * Math.sin(a));
  }
  f.light.col('#2ec4c4', 0.25 * k);
  f.light.dot(cx - 1, cy - 1, 3, 3);
  // Motes of sand drift UP — the falling grains of the world, played backwards.
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 41) * f.w,
      life = (n * (0.6 + hash(i, 42)) + hash(i, 43) * 200) % 200;
    const y = f.h - life;
    f.light.col(i % 3 ? '#8cf4ee' : '#fff0c0', 0.5 * k);
    f.light.dot(x + 2 * Math.sin(n * 0.1 + i), y);
  }
}
// ---- the instant of the tick: a ring of light out of his chest.
function drawTick(f: FxInput, n: number, at: number, strength: number) {
  const age = n - at;
  if (age < 0 || age > 14) return;
  const c = f.points.waist ?? f.feet;
  const r = 4 + age * 6,
    a = (1 - age / 14) * strength;
  f.light.col('#e8fffc', 0.7 * a);
  for (let i = 0; i < 48; i++) {
    const q = (i / 48) * TAU;
    f.light.dot(c[0] + r * Math.cos(q), c[1] + r * 0.7 * Math.sin(q));
  }
}

// ---- the year on his sand
function seasonAt(n: number) {
  const gold = ease(T.autumn, T.autumn + 60, n) * (1 - ease(T.spring, T.spring + 40, n));
  const snow = ease(T.winter, T.winter + 40, n) * (1 - ease(T.spring, T.spring + 50, n));
  const bloom = ease(T.spring + 20, T.spring + 70, n) * (1 - ease(T.stand, T.stand + 60, n));
  return { gold, snow, bloom };
}
const canvases = new Map<Px, ReturnType<Px['canvas']>>();
const canvasOf = (p: Px) => {
  let c = canvases.get(p);
  if (!c) canvases.set(p, (c = p.canvas()));
  return c;
};
/** About a second a day: the sun crosses the sky, then the moon among the stars. A whole number of days between the
 * tap and the waking, starting and ending with the sun where the still paints it, so the flicker has no seam. */
const DAYS = 19,
  DAY = (T.wake - T.tap) / DAYS,
  TH0 = 1.0,
  P0 = (TH0 / Math.PI) * 0.62;
const dayPhase = (n: number) => ((((n - T.tap) / DAY + P0) % 1) + 1) % 1;
const STARS = Array.from({ length: 34 }, (_, i) => [hash(i, 231) * 256, hash(i, 232) * 58, hash(i, 233)] as const);
function drawSeasonStill(f: DesignFx, n: number) {
  if (n < T.tap || n > T.stand + 62) return;
  // How strongly the days flicker: in after the tap starts the sand, out as he wakes (back to the painted afternoon).
  const k = ease(T.tap, T.tap + 24, n) * (1 - ease(T.wake - 30, T.wake, n));
  const { snow } = seasonAt(n);
  const pen = f.backdrop;
  // full-field layers go straight to the field pen (they are already at the field size)
  f.raw.backdrop.col('#ffffff');
  f.raw.backdrop.img(canvasOf(skyStill()), 0, 0);
  // the sun of the still, fading out while the days run
  const p = dayPhase(n);
  const isDay = p < 0.62;
  const th = isDay ? (p / 0.62) * Math.PI : ((p - 0.62) / 0.38) * Math.PI;
  const night = k * (isDay ? clamp(1 - Math.sin(th) * 3) : clamp(Math.sin(th) * 3));
  const low = k * (isDay ? clamp(1 - Math.sin(th) * 2.2) : 0);
  // the arc passes through the painted sun at angle TH0
  const RX = (128 - SUN[0]) / Math.cos(TH0),
    RY = (68 - SUN[1]) / Math.sin(TH0);
  const arcAt = (t: number): [number, number] => [128 - RX * Math.cos(t), 68 - RY * Math.sin(t)];
  if (k < 0.999) {
    pen.col('#fbefc6', 1 - k);
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y <= 81) pen.dot(SUN[0] + x, SUN[1] + y);
    pen.col('#fff8de', 1 - k);
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49) pen.dot(SUN[0] + x, SUN[1] + y);
  }
  // dawn and dusk: the horizon glows orange while the sun is low
  if (low > 0.02) {
    pen.col('#f0a060', 0.45 * low);
    pen.rect(0, 30, f.w, 36);
  }
  // night: a deep blue sky, stars, the moon on the same arc
  if (night > 0.02) {
    pen.col('#16223c', 0.8 * night);
    pen.rect(0, 0, f.w, 66);
    for (const [x, y, b] of STARS) {
      pen.col('#fff6d8', night * (0.5 + 0.5 * b));
      pen.dot(x, y);
    }
  }
  if (snow > 0.02) {
    pen.col('#c3cfd2', 0.45 * snow * (1 - night));
    pen.rect(0, 0, f.w, 66);
  }
  if (k > 0.02) {
    const [x, y] = arcAt(th);
    // a faint trail behind the running light shows that it runs
    for (let i = 1; i <= 6; i++) {
      const [tx, ty] = arcAt(th - i * 0.09);
      pen.col(isDay ? '#fff3c4' : '#dfe8f0', 0.12 * k * (1 - i / 7));
      for (let d = -2; d <= 2; d++) pen.dot(tx + d, ty);
    }
    if (isDay) {
      pen.col('#fbefc6', k);
      // the same disc as the painted sun (radius 9, bright core 7)
      for (let yy = -9; yy <= 9; yy++) for (let xx = -9; xx <= 9; xx++) if (xx * xx + yy * yy <= 81) pen.dot(x + xx, y + yy);
      pen.col('#fff8de', k);
      for (let yy = -7; yy <= 7; yy++) for (let xx = -7; xx <= 7; xx++) if (xx * xx + yy * yy <= 49) pen.dot(x + xx, y + yy);
    } else {
      pen.col('#eef2e8', k);
      for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) if (xx * xx + yy * yy <= 25 && (xx - 2) ** 2 + (yy + 1) ** 2 > 14) pen.dot(x + xx, y + yy);
    }
  }
  f.raw.backdrop.col('#ffffff');
  f.raw.backdrop.img(canvasOf(seasonStill(seasonAt(n))), 0, 0);
}
/** The whole orchard (nest and birds too, drawn after) dims at night. */
function drawNight(f: FxInput, n: number) {
  if (n < T.tap || n > T.wake) return;
  const k = ease(T.tap, T.tap + 24, n) * (1 - ease(T.wake - 30, T.wake, n));
  const p = dayPhase(n);
  if (p < 0.62) {
    const th = (p / 0.62) * Math.PI;
    const night = k * clamp(1 - Math.sin(th) * 3);
    if (night > 0.02) {
      f.backdrop.col('#101a30', 0.34 * night);
      f.backdrop.rect(0, 0, f.w, f.h);
    }
    return;
  }
  const night = k * clamp(Math.sin(((p - 0.62) / 0.38) * Math.PI) * 3);
  if (night > 0.02) {
    f.backdrop.col('#101a30', 0.34 * night);
    f.backdrop.rect(0, 0, f.w, f.h);
  }
}
/** Autumn: gold leaves let go of the crown one after another and drift down, some over him. */
const AUTUMN = Array.from({ length: 40 }, (_, i) => ({
  start: T.autumn + 8 + hash(i, 201) * 86,
  x0: 150 + hash(i, 202) * 110,
  y0: 18 + hash(i, 203) * 70,
  k: hash(i, 204),
}));
function drawAutumnLeaves(f: FxInput, n: number) {
  for (const L of AUTUMN) {
    const age = n - L.start;
    // Fallen leaves lie on the grass until the snow covers them.
    if (age < 0 || n > T.winter + 26) continue;
    const a = Math.min(age, 70);
    const y = Math.min(TREE_FLOOR + 4 + L.k * 10, L.y0 + a * (1.3 + L.k * 0.6));
    const x = L.x0 - a * 0.35 + 5 * Math.sin(a * 0.18 + L.k * 6);
    leaf(f, x, y, age > 70 ? L.k * 3 : a * 0.22 + L.k * 3, L.k, 1, true);
  }
}
/** Winter: snow falls in two depths; it settles on him (drawn over the figure). */
function drawSnow(f: FxInput, n: number, snow: number) {
  if (snow < 0.02) return;
  for (let i = 0; i < 70; i++) {
    const near = i % 3 === 0;
    const speed = near ? 1.1 : 0.6;
    const y = (hash(i, 211) * f.h + n * speed) % f.h;
    const x = (hash(i, 212) * f.w + 6 * Math.sin(n * 0.05 + i)) % f.w;
    const pen = near ? f.above : f.backdrop;
    pen.col('#ffffff', (near ? 0.9 : 0.6) * snow);
    pen.dot(x, y);
    if (near) pen.dot(x + 1, y);
  }
}
function drawSnowOnHim(f: FxInput, n: number) {
  const k = ease(T.winter + 16, T.winter + 80, n) * (1 - ease(T.spring, T.spring + 30, n));
  if (k < 0.05) return;
  const P = f.points;
  const cap = (c: [number, number] | undefined, rx: number, ry: number) => {
    if (!c) return;
    f.above.col('#f4f8fa', 0.95 * k);
    const w = Math.round(rx * k);
    for (let i = -w; i <= w; i++) {
      const top = Math.round(ry * Math.sqrt(Math.max(0, 1 - (i / (rx + 0.5)) ** 2)));
      f.above.dot(c[0] + i, c[1] - top);
      if (k > 0.5) f.above.dot(c[0] + i, c[1] - top + 1);
    }
  };
  const head = P.head as [number, number] | undefined;
  cap(head ? [head[0], head[1] + 2] : undefined, 9, 12);
  cap(P.earL as [number, number] | undefined, 2, 2);
  cap(P.earR as [number, number] | undefined, 2, 2);
  cap(P.gear as [number, number] | undefined, 12, 18);
}
/** Spring: blossom petals fall onto his glass and turn into sand as they reach it. */
const PETALS = Array.from({ length: 36 }, (_, i) => ({
  start: T.spring + 24 + hash(i, 221) * 110,
  x0: 160 + hash(i, 222) * 90,
  y0: 18 + hash(i, 223) * 56,
  pink: hash(i, 224) > 0.45,
}));
function petal(pen: FxInput['above'], x: number, y: number, pink: boolean, spin: number) {
  // A five-pixel blossom: four petals round a yellow eye, turning as it falls.
  const a = Math.round(spin) % 2;
  pen.col(pink ? '#f4b8c8' : '#fff0f4');
  if (a) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pen.dot(x + dx, y + dy);
  else for (const [dx, dy] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) pen.dot(x + dx, y + dy);
  pen.col('#f2d46a');
  pen.dot(x, y);
}
function drawPetals(f: FxInput, n: number) {
  for (const P of PETALS) {
    const u = (n - P.start) / 60;
    if (u < 0 || u > 1.6) continue;
    const e = Math.min(1, u);
    const x = P.x0 - 40 * e + 7 * Math.sin(u * 6 + P.x0),
      y = P.y0 + (TREE_FLOOR + 4 + (P.x0 % 9) - P.y0) * e;
    // falling in front of him in the second half, then lying on the grass a moment before fading into it
    if (u <= 1 || hash(P.start, 5) > (u - 1) / 0.6) petal(u > 0.5 && u <= 1 ? f.above : f.backdrop, x, y, P.pink, u <= 1 ? u * 9 : 0);
  }
}
/** The bird: a chick at the hatch, a fledgling by winter, grown by summer; then it circles once and flies away.
 * `m` scales the whole bird; in flight the wings are drawn as a beating V so it reads at ×1. */
function drawBird(f: FxInput, x: number, y: number, g: number, wing: number, flying: boolean, m = 1, faceRight = false) {
  const pen = flying ? f.above : f.backdrop;
  const fluff = 1 - g;
  const d = faceRight ? -1 : 1;
  const rx = (2 + 2.6 * g) * m,
    ry = (1.8 + 1.6 * g) * m;
  const back = fluff > 0.5 ? '#c8b46a' : '#3c5a78',
    belly = fluff > 0.5 ? '#f0dc8a' : '#f2e8d0',
    dark = fluff > 0.5 ? '#a8944e' : '#22384e';
  if (flying) {
    // Wings: two long blades from the shoulders, beating between high (a V) and level, never hanging down like legs.
    pen.col(dark);
    const span = 8 * m;
    const beat = 0.25 + 0.75 * (0.5 + 0.5 * wing);
    for (const side of [-1, 1])
      for (let i = 0; i <= span; i += 0.5) {
        const bend = i / span;
        pen.dot(x + side * i, y - 1 - beat * i * 0.75 + bend * bend * 2 * (1 - beat), 1, i < span * 0.5 ? 2 : 1);
      }
  }
  pen.col(back);
  const brx = flying ? rx * 0.9 : rx,
    bry = flying ? ry * 0.7 : ry;
  for (let i = -brx; i <= brx; i++) for (let j = -bry; j <= bry; j++) if ((i / brx) ** 2 + (j / bry) ** 2 <= 1) pen.dot(x + i, y + j);
  pen.col(belly);
  for (let i = -rx * 0.6; i <= rx * 0.6; i++) pen.dot(x + i, y + ry * 0.5);
  // head, eye, beak
  const hx0 = x - d * rx * 0.8,
    hy0 = y - ry - 0.5 * m;
  const hr = 1.5 * m;
  pen.col(back);
  for (let i = -hr; i <= hr; i++) for (let j = -hr; j <= hr * 0.8; j++) pen.dot(hx0 + i, hy0 + j);
  pen.col('#101418');
  pen.dot(hx0 - d * 0.5 * m, hy0 - 0.5 * m);
  pen.col('#e8902c');
  pen.dot(hx0 - d * (hr + 1), hy0);
  if (m > 1.2) pen.dot(hx0 - d * (hr + 2), hy0);
  if (!flying) {
    // folded wing (or a fluffy stub on the chick) and the tail
    pen.col(dark);
    const span = (1 + 4 * g) * m;
    for (let i = 0; i <= span; i++) pen.dot(x + d * (1 + i * 0.7), y - 1 - wing * i * 0.8);
    if (g > 0.6) {
      pen.dot(x + d * (rx + 1), y - 1);
      pen.dot(x + d * (rx + 2), y - 1);
    }
  } else {
    pen.col(dark);
    for (let i = 1; i <= 3 * m; i++) pen.dot(x + d * (rx + i), y + (i % 2 ? 0 : 1) - 0.5 * i * 0.3);
  }
}
const BIRD_PATH: [number, number][] = [[FORK[0] + 2, FORK[1] - 12], [196, 70], [214, 40], [170, 26], [120, 34], [70, 22], [10, 8], [-30, -4]];
function birdPathAt(u: number): [number, number] {
  const s = clamp(u) * (BIRD_PATH.length - 1);
  const i = Math.min(BIRD_PATH.length - 2, Math.floor(s)),
    k = smooth(s - i);
  const a = BIRD_PATH[i],
    b = BIRD_PATH[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
const NEST_SEATS: [number, number][] = [[FORK[0] - 8, FORK[1] - 9], [FORK[0], FORK[1] - 10], [FORK[0] + 8, FORK[1] - 9]];
const OFF_LEFT: [number, number] = [-30, 26];
/** A flight from a to b along a gentle arc (up in the middle), u 0..1. */
function arc(a: [number, number], b: [number, number], u: number, lift = 26): [number, number] {
  const e = smooth(u);
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - lift * Math.sin(Math.PI * u)];
}
/** Summer feeding: the mother comes in from the left, the chicks open their beaks, she goes for more. */
const VISITS = [0, 40, 80].map((d) => T.summer + 4 + d);
function motherAt(n: number): { x: number; y: number; perched: boolean } | null {
  const rim: [number, number] = [FORK[0] + 15, FORK[1] - 10];
  for (const v of VISITS) {
    if (n >= v && n < v + 14) {
      const [x, y] = arc(OFF_LEFT, rim, (n - v) / 14, 18);
      return { x, y, perched: false };
    }
    if (n >= v + 14 && n < v + 24) return { x: rim[0], y: rim[1], perched: true };
    if (n >= v + 24 && n < v + 38) {
      const [x, y] = arc(rim, [OFF_LEFT[0], OFF_LEFT[1] - 10], (n - v - 24) / 14, 22);
      return { x, y, perched: false };
    }
  }
  return null;
}
/** The nest from summer to the end: chicks, the feeding, the flight south, the empty winter nest, the pair. */
function drawFamily(f: FxInput, n: number) {
  const eggs = n >= T.up;
  f.backdrop.col('#ffffff');
  f.backdrop.img(nestSprite(0, eggs ? 1 : 0, 0), FORK[0] - 21, FORK[1] - 19);
  // the brood: three chicks growing through summer and early autumn
  const grow = 0.12 + 0.68 * ease(T.summer, T.leave, n);
  if (n < T.leave) {
    const mum = motherAt(n);
    const begging = !!mum && (mum.perched || mum.x > FORK[0] - 60);
    NEST_SEATS.forEach(([x, y], i) => {
      const up = begging ? 1 + Math.abs(Math.sin(n * 0.9 + i)) * 1.5 : 0;
      drawBird(f, x, y + 3 - 3 * grow - up, grow, 0, false, 1.2 + 0.4 * grow, i === 2);
      if (begging) {
        f.backdrop.col('#f0a040');
        f.backdrop.dot(x - (i === 2 ? -1 : 1) * 2, y - 3 - up);
      }
    });
    if (mum) drawBird(f, mum.x, mum.y, 1, mum.perched ? 0 : Math.sin(n * 1.2), !mum.perched, 1.5, mum.perched);
    // autumn, just before they go: the mother waits on the rim
    if (n >= T.leave - 30) drawBird(f, FORK[0] + 15, FORK[1] - 10, 1, n > T.leave - 8 ? Math.sin(n * 1.5) : 0, false, 1.5, true);
  } else if (n < T.leave + 70) {
    // the flight south: the mother first, the young behind her, a circle over the tree and away to the left
    for (let k = 0; k < 4; k++) {
      const u = (n - T.leave - k * 7) / 56;
      if (u < 0) {
        const [x, y] = k ? NEST_SEATS[k - 1] : [FORK[0] + 15, FORK[1] - 10];
        drawBird(f, x, y - (k ? 3 : 0), k ? grow : 1, Math.sin(n * 1.4 + k), false, k ? 1.17 : 1.5, true);
        continue;
      }
      if (u > 1) continue;
      const [x, y] = birdPathAt(u);
      drawBird(f, x + k * 3, y + k * 2, k ? 0.85 : 1, Math.sin(n * 1.2 + k * 1.7), true, k ? 1.3 : 1.6);
    }
  }
  // spring: the grown chick comes back with a mate
  if (n >= T.back && n < T.sitEggs + 30) {
    for (let k = 0; k < 2; k++) {
      const seat: [number, number] = k ? [FORK[0] + 16, FORK[1] - 10] : [FORK[0], FORK[1] - 11];
      const u = (n - T.back - k * 6) / (T.sitEggs - T.back);
      if (u < 0) continue;
      if (u < 1) {
        const [x, y] = arc(OFF_LEFT, seat, u, 30);
        drawBird(f, x, y, 1, Math.sin(n * 1.1 + k), true, 1.6, true);
      } else if (k === 0) drawBird(f, seat[0], seat[1] + 3, 1, 0, false, 1.4, false);
      else {
        // the mate stays a moment on the branch, then goes
        const w = (n - T.sitEggs - 14) / 18;
        if (w < 0) drawBird(f, seat[0], seat[1], 1, 0, false, 1.4, true);
        else if (w < 1) {
          const [x, y] = arc(seat, [300, 10], w, 10);
          drawBird(f, x, y, 1, Math.sin(n * 1.2), true, 1.6, true);
        }
      }
    }
  }
  // she sits on the eggs, gets up and goes, comes back and sits again; at the very end she leaves them
  const sitSpot: [number, number] = [FORK[0], FORK[1] - 8];
  if (n >= T.sitEggs + 30 && n < T.up) drawBird(f, sitSpot[0], sitSpot[1], 1, 0, false, 1.4, false);
  else if (n >= T.up && n < T.up + 20) {
    const [x, y] = arc(sitSpot, [300, 40], (n - T.up) / 20, 16);
    drawBird(f, x, y, 1, Math.sin(n * 1.2), true, 1.6, true);
  } else if (n >= T.again && n < T.again + 18) {
    const [x, y] = arc([300, 40], sitSpot, (n - T.again) / 18, 16);
    drawBird(f, x, y, 1, Math.sin(n * 1.2), true, 1.6, false);
  } else if (n >= T.again + 18 && n < T.away) drawBird(f, sitSpot[0], sitSpot[1], 1, 0, false, 1.4, false);
  else if (n >= T.away && n < T.away + 24) {
    const [x, y] = arc(sitSpot, [300, 20], (n - T.away) / 24, 18);
    drawBird(f, x, y, 1, Math.sin(n * 1.2), true, 1.6, true);
  }
}
function drawYear(f: FxInput, n: number) {
  const { snow } = seasonAt(n);
  drawAutumnLeaves(f, n);
  drawSnow(f, n, snow);
  drawPetals(f, n);
  drawSnowOnHim(f, n);
}
function nestAtRest(f: FxInput, chick = 0) {
  f.backdrop.col('#ffffff');
  f.backdrop.img(nestSprite(0, 1, chick), FORK[0] - 21, FORK[1] - 19);
}
/** Effects of Кайрос: drawn in the design field and mapped onto the epic field (c/kairos-space.ts). */
export function kairosEffects(field: FxInput) {
  effects(designFx(field));
}
function effects(f: DesignFx) {
  const n = Math.round(f.t * 24);
  if (f.anim === 'trick') {
    // the gust of leaves that hides the cut, over everything (field coordinates)
    // The owner's idea (29.11): a gust blows one leaf across the lens, right to left with the wind, and it hides the
    // cut; not a leaf flying at the eye («без того что он прямо летит на камеру»). The wind streaks blow with it.
    const cut = clips.trick.cuts?.[0];
    if (cut) {
      const blow = n >= cut.at - 30 && n < cut.at ? n - (cut.at - 30) : n >= cut.to && n < cut.to + 18 ? 30 + n - cut.to : -1;
      if (blow >= 0) drawWind(f, T.gust + 8 + blow * 0.55); // the gust's own world time: strong while the leaf passes, easing after
      const leaf = leafSweepAt({ cut, wind: -1 }, n, f.raw.w, f.raw.h);
      if (leaf) nearLeaf(f.raw.lens, leaf.x, leaf.y, leaf.L, leaf.a, ['#2c4a30', '#5f8a3c', '#8fb24e', '#bcd06a', '#dfe39a'], f.raw.w, f.raw.h, leaf.flat);
    }
    drawSeasonStill(f, n);
    const tau = worldTime(n);
    const held = n >= T.press;
    // The wind blows in world time, so in the rewind it blows backwards; the second gust is the same wind.
    drawWind(f, tau);
    if (!held) {
      drawLeaves(f, tau, T.gust);
      const s = nestFree(tau);
      f.backdrop.col('#ffffff');
      f.backdrop.img(nestSprite(s.tilt, s.onGround ? 0 : 1, 0), s.x - 21, s.y - 19);
      if (s.onGround) drawEggsOut(f, tau, s);
      // Whatever time carries back glows turquoise and leaves a short trail behind it, so the return reads at ×1.
      const back = ease(T.snap + 2, T.snap + 8, n) * (1 - ease(T.rewindEnd - 6, T.rewindEnd, n));
      const moved = Math.hypot(s.x - FORK[0], s.y - FORK[1]) > 1.5;
      if (back > 0.02 && moved) {
        for (let k = 1; k <= 5; k++) {
          const q = nestFree(worldTime(n - 2 * k));
          f.light.col('#8cf4ee', 0.5 * back * (1 - k / 6));
          for (let i = 0; i < 5; i++) f.light.dot(q.x - 8 + i * 4, q.y - 2 + ((i * 3) % 4));
        }
        f.light.col('#b8fff8', 0.55 * back);
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * TAU + n * 0.2;
          f.light.dot(s.x + 22 * Math.cos(a), s.y - 4 + 14 * Math.sin(a));
        }
      }
    } else {
      // Pressed into the fork: the second gust only rocks it a little; the leaves still go (until snow covers them).
      if (n < T.winter + 26) drawLeaves(f, tau, T.gust);
      const g = gustAt(tau);
      const chick = ease(T.chick, T.chick + 8, n);
      f.backdrop.col('#ffffff');
      if (n < T.summer) f.backdrop.img(nestSprite(0.12 * Math.sin(n * 0.9) * g, 1, chick), FORK[0] - 21, FORK[1] - 19 + (n < T.calm ? 1 : 0));
      else {
        drawFamily(f, n);
      }
      if (n >= T.chick && n < T.chick + 14) {
        f.light.col('#fff2a0', 0.6 * (1 - (n - T.chick) / 14));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU,
            r = 4 + (n - T.chick);
          f.light.dot(FORK[0] + r * Math.cos(a), FORK[1] - 6 + r * 0.7 * Math.sin(a));
        }
      }
    }
    drawNight(f, n);
    drawRewind(f, n);
    drawTick(f, n, T.snap, 1);
    drawTick(f, n, T.rewindEnd, 0.6);
    drawTick(f, n, T.turn + 20, 0.8);
    drawTick(f, n, T.wake, 0.6);
    drawYear(f, n);
    return;
  }
  nestAtRest(f);
  if (f.anim === 'fidget_a') {
    // One leaf falls from the tip of the branch to his feet; one grain drops; the leaf jumps back up.
    const b = beats.fidget_a;
    const x0 = 138,
      y0 = 90,
      x1 = 112,
      y1 = HOME_FLOOR - 1;
    let u = 0;
    if (n < b.leafFall) u = 0;
    else if (n < b.grain) u = (n - b.leafFall) / (b.grain - b.leafFall - 4);
    else if (n < b.leafBack) u = 1;
    else u = 1 - (n - b.leafBack) / (b.leafHome - b.leafBack);
    u = clamp(u);
    if (n >= b.leafFall && n < b.leafHome) {
      const x = x0 + (x1 - x0) * u + 4 * Math.sin(u * 9),
        y = y0 + (y1 - y0) * u;
      leaf(f, x, y, u * 7, 0.7, 2, true);
      if (n >= b.leafBack) {
        // Going back, it leaves a turquoise trail: the one grain of time it is riding.
        for (let i = 1; i <= 6; i++) {
          const w = clamp(u + i * 0.035),
            tx = x0 + (x1 - x0) * w + 4 * Math.sin(w * 9),
            ty = y0 + (y1 - y0) * w;
          f.light.col('#8cf4ee', 0.55 * (1 - i / 7));
          f.light.dot(tx, ty, 2, 2);
        }
      }
    }
    if (n >= b.grain - 2 && n < b.leafBack + 6) {
      // One grain drops through the waist: a star of light at the brass ring.
      const c = f.points.waist ?? f.feet;
      const age = n - b.grain + 2,
        a = 1 - age / 10;
      f.light.col('#fff0c0', 0.9 * a);
      f.light.dot(c[0] - 1, c[1] - 1, 3, 3);
      f.light.col('#8cf4ee', 0.6 * a);
      for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) f.light.dot(c[0] + dx * (1 + age * 0.2), c[1] + dy * (1 + age * 0.2));
    }
  }
}
