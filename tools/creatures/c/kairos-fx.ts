// The world of «Миг назад». Everything Кайрос's magic moves is drawn here, from one function of WORLD time τ:
// the nest, the eggs, the leaves the gust tears off, the wind. The trick maps painting frames to world time: forward
// until the snap, backwards (eased) while the sand pours, forward again from the moment he turned back to. Because
// the same function draws both directions, the rewind is the exact past played backwards — nothing is invented.
// After he presses the nest into the fork, the second gust finds it held.
import { hash, hx, TAU } from '../kit/f11-mobkit';
import { Px } from '../rig/px';
import { FORK, HOME_FLOOR, seasonStill, TREE_FLOOR } from '../scenes/kairos_orchard';
import type { FxInput } from '../types';
import { beats } from './kairos-poses';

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
  const gold = ease(T.autumn, T.autumn + 36, n) * (1 - ease(T.spring, T.spring + 26, n));
  const snow = ease(T.winter, T.winter + 26, n) * (1 - ease(T.spring, T.spring + 30, n));
  const bloom = ease(T.spring + 10, T.spring + 40, n) * (1 - ease(T.summer + 14, T.summer + 44, n));
  return { gold, snow, bloom };
}
const canvases = new Map<Px, ReturnType<Px['canvas']>>();
function drawSeasonStill(f: FxInput, n: number) {
  if (n < T.autumn || n > T.summer + 46) return;
  const still = seasonStill(f.w, f.h, seasonAt(n));
  let c = canvases.get(still);
  if (!c) canvases.set(still, (c = still.canvas()));
  f.backdrop.col('#ffffff');
  f.backdrop.img(c, 0, 0);
}
/** Autumn: gold leaves let go of the crown one after another and drift down, some over him. */
const AUTUMN = Array.from({ length: 26 }, (_, i) => ({
  start: T.autumn + 6 + hash(i, 201) * 70,
  x0: 150 + hash(i, 202) * 110,
  y0: 18 + hash(i, 203) * 70,
  k: hash(i, 204),
}));
function drawAutumnLeaves(f: FxInput, n: number) {
  for (const L of AUTUMN) {
    const age = n - L.start;
    // Fallen leaves lie on the grass until the snow covers them.
    if (age < 0 || n > T.winter + 16) continue;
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
  const k = ease(T.winter + 10, T.winter + 50, n) * (1 - ease(T.spring, T.spring + 18, n));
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
const PETALS = Array.from({ length: 22 }, (_, i) => ({
  start: T.spring + 12 + hash(i, 221) * 46,
  x0: 165 + hash(i, 222) * 80,
  y0: 20 + hash(i, 223) * 50,
}));
function drawPetals(f: FxInput, n: number) {
  const chest = f.points.chest as [number, number] | undefined;
  if (!chest) return;
  for (const P of PETALS) {
    const u = (n - P.start) / 26;
    if (u < 0 || u > 1) continue;
    const e = smooth(u);
    const x = P.x0 + (chest[0] - P.x0) * e + 4 * Math.sin(u * 7),
      y = P.y0 + (chest[1] - P.y0) * e;
    const sand = u > 0.7;
    f.backdrop.col(sand ? '#f4dfbc' : hash(P.start, 3) > 0.5 ? '#f6c8d4' : '#fff2f6');
    f.above.col(sand ? '#ffe7a8' : '#f6c8d4', 0.95);
    const pen = u > 0.55 ? f.above : f.backdrop;
    pen.dot(x, y);
    pen.dot(x + 1, y);
    if (!sand) pen.dot(x, y + 1);
    if (sand) {
      f.light.col('#ffe7a8', 0.5 * (1 - u) * 3);
      f.light.dot(x, y - 1);
    }
  }
}
/** Autumn–winter: the sand that runs out of him makes a small heap at his feet; in spring it sinks into the roots. */
function drawHeap(f: FxInput, n: number) {
  const k = ease(T.autumn, T.winter + 40, n) * (1 - ease(T.spring - 6, T.spring + 24, n));
  if (k < 0.04) return;
  const seat = f.points.seat as [number, number] | undefined;
  if (!seat) return;
  const x = seat[0],
    y = seat[1] + 1;
  const w = 3 + 7 * k,
    hgt = 1 + 3 * k;
  for (let i = -w; i <= w; i++) {
    const top = hgt * (1 - (i / (w + 0.5)) ** 2);
    for (let j = 0; j <= top; j++) {
      f.under.col(j >= top - 1 ? '#f4dfbc' : '#dcbc94');
      f.under.dot(x + i, y - j);
    }
  }
}
/** The bird: a chick at the hatch, a fledgling by winter, grown by summer; then it circles once and flies away. */
function drawBird(f: FxInput, x: number, y: number, g: number, wing: number, flying: boolean) {
  const pen = flying ? f.above : f.backdrop;
  const fluff = 1 - g;
  const rx = 2 + 2.6 * g,
    ry = 1.8 + 1.6 * g;
  const back = fluff > 0.5 ? '#c8b46a' : '#3c5a78',
    belly = fluff > 0.5 ? '#f0dc8a' : '#f2e8d0';
  pen.col(back);
  for (let i = -rx; i <= rx; i++) for (let j = -ry; j <= ry; j++) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1) pen.dot(x + i, y + j);
  pen.col(belly);
  for (let i = -rx * 0.6; i <= rx * 0.6; i++) pen.dot(x + i, y + ry * 0.5);
  // head
  const hx0 = x - rx * 0.8,
    hy0 = y - ry - 0.5;
  pen.col(back);
  for (let i = -1.5; i <= 1.5; i++) for (let j = -1.5; j <= 1.2; j++) pen.dot(hx0 + i, hy0 + j);
  pen.col('#101418');
  pen.dot(hx0 - 0.5, hy0 - 0.5);
  pen.col('#e8902c');
  pen.dot(hx0 - 2.5, hy0);
  // wing (or a fluffy stub on the chick)
  pen.col(fluff > 0.5 ? '#a8944e' : '#22384e');
  const span = 1 + 4 * g;
  for (let i = 0; i <= span; i++) pen.dot(x + 1 + i * 0.7, y - 1 - wing * i * 0.8);
  if (g > 0.6 && !flying) {
    // tail
    pen.col('#22384e');
    pen.dot(x + rx + 1, y - 1);
    pen.dot(x + rx + 2, y - 1);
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
function drawYear(f: FxInput, n: number) {
  const { snow } = seasonAt(n);
  drawAutumnLeaves(f, n);
  drawSnow(f, n, snow);
  drawPetals(f, n);
  drawHeap(f, n);
  drawSnowOnHim(f, n);
}
function nestAtRest(f: FxInput, chick = 0) {
  f.backdrop.col('#ffffff');
  f.backdrop.img(nestSprite(0, 1, chick), FORK[0] - 21, FORK[1] - 19);
}
export function kairosEffects(f: FxInput) {
  const n = Math.round(f.t * 24);
  if (f.anim === 'trick') {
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
      if (n < T.winter + 16) drawLeaves(f, tau, T.gust);
      const g = gustAt(tau);
      const chick = ease(T.chick, T.chick + 8, n);
      f.backdrop.col('#ffffff');
      if (n < T.autumn) f.backdrop.img(nestSprite(0.12 * Math.sin(n * 0.9) * g, 1, chick), FORK[0] - 21, FORK[1] - 19 + (n < T.calm ? 1 : 0));
      else {
        f.backdrop.img(nestSprite(0, 0, 0), FORK[0] - 21, FORK[1] - 19);
        // The chick grows through the year; in summer it hops up, flaps and goes.
        const grow = 0.15 + 0.85 * ease(T.autumn, T.summer, n);
        const [bx, by] = BIRD_PATH[0];
        if (n < T.fly) {
          const hop = n > T.fly - 14 ? Math.abs(Math.sin((n - T.fly) * 0.7)) * 2 : 0;
          const flap = n > T.fly - 10 ? Math.sin(n * 1.6) : 0;
          drawBird(f, bx, by + 6 - 6 * grow - hop, grow, flap, false);
        } else if (n < T.fly + 44) {
          const [x, y] = birdPathAt((n - T.fly) / 44);
          drawBird(f, x, y, 1, Math.sin(n * 1.3), true);
        }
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
    drawRewind(f, n);
    drawTick(f, n, T.snap, 1);
    drawTick(f, n, T.rewindEnd, 0.6);
    drawTick(f, n, T.summer, 0.8);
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
