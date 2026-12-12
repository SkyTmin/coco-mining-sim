// «Мир»: риф на горизонте — не ровная гряда, а отдельные силуэты кораллов и губок,
// стоящие на песке и уходящие в дымку воды. Три плана: дальний (густо, мелко, почти
// растворён), средний (реже, крупнее), ближний (группы по краям кадра — рамка сцены,
// середина открыта). Формы: ветвистые акропоры, столовые кораллы на ножке, шары-массивы
// с бороздами, трубчатые губки с тёмным устьем, губки-вазы. Свет сверху-слева, основание
// каждой фигуры тонет в песке (смешивается с тем, что уже нарисовано под ней).

import type { Px } from '../engine/px';
import type { RGBA, Tones } from '../engine/rig';
import { H, HORIZ, W } from '../engine/state';
import { clamp01, h3, mixc, sstep } from './kit';
import { WP } from './pal';

/** Примитив силуэта: где он покрывает точку — возвращает освещённость (−1…1), иначе null. */
type Prim = (x: number, y: number) => number | null;

const ell =
  (cx: number, cy: number, rx: number, ry: number, cut = 1e9): Prim =>
  (x, y) => {
    if (y > cut) return null;
    const u = (x - cx) / rx;
    const v = (y - cy) / ry;
    const d = u * u + v * v;
    if (d > 1) return null;
    const nz = Math.sqrt(1 - d);
    return -0.6 * u - 0.5 * v + 0.45 * nz - 0.25;
  };

const cap =
  (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): Prim =>
  (x, y) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L2 = dx * dx + dy * dy || 1;
    const t = clamp01(((x - x0) * dx + (y - y0) * dy) / L2);
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;
    const r = r0 + (r1 - r0) * t;
    const ex = x - cx;
    const ey = y - cy;
    if (ex * ex + ey * ey > r * r) return null;
    return (-0.7 * ex - 0.45 * ey) / Math.max(0.6, r) + (t > 0.85 ? 0.25 : 0);
  };

/** Губка-ваза: расширяется кверху, сверху — тёмное устье. */
const vase =
  (cx: number, base: number, h: number, r0: number, r1: number): Prim =>
  (x, y) => {
    const t = (base - y) / h;
    if (t < 0 || t > 1) return null;
    // Бочонок: быстро раздаётся от основания, у верха чуть сужается к губе.
    const w = r0 + (r1 - r0) * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) - (t > 0.85 ? (t - 0.85) * r1 * 0.6 : 0);
    const q = (x - cx) / w;
    if (Math.abs(q) > 1) return null;
    // Устье: эллипс на верхнем срезе.
    const ov = (y - (base - h)) / Math.max(1, w * 0.32);
    if (ov < 1 && Math.abs(q) < 0.78 && (q / 0.78) ** 2 + ov * ov < 1) return -2;
    return -0.75 * q + (t > 0.9 ? 0.35 : 0) - 0.05;
  };

interface Shape {
  prims: Prim[];
  T: Tones;
  base: number;
  x0: number;
  x1: number;
  y0: number;
  /** Борозды мозговика на шаре. */
  brain?: boolean;
}

function ball(x: number, base: number, h: number, s: number): Shape {
  const rx = h * (0.75 + h3(s, 1, 3) * 0.35);
  return { prims: [ell(x, base - h * 0.42, rx, h * 0.62, base + 0.5)], T: WP.reefNear, base, x0: x - rx, x1: x + rx, y0: base - h * 1.05, brain: h > 9 };
}

function table(x: number, base: number, h: number, s: number): Shape {
  const rx = h * (1.1 + h3(s, 1, 4) * 0.5);
  const py = base - h * 0.42;
  const prims: Prim[] = [cap(x, base, x + (h3(s, 2, 4) - 0.5) * 2, py, h * 0.13 + 0.6, h * 0.09 + 0.5)];
  // Тень под столом — темнее (свет сверху), сам стол — тонкая плита, верх светлый.
  prims.push((xx, yy) => {
    const u = (xx - x) / rx;
    const v = (yy - py + u * h * 0.08) / (h * 0.12 + 0.6);
    if (u * u + v * v > 1) return null;
    return v < -0.2 ? 0.45 - u * 0.3 : -0.9;
  });
  // Второй ярус у крупных.
  if (h > 12) {
    const rx2 = rx * 0.6;
    const py2 = py - h * 0.22;
    prims.push(cap(x, py, x + 1, py2, 0.8, 0.6));
    prims.push((xx, yy) => {
      const u = (xx - x - 1) / rx2;
      const v = (yy - py2) / (h * 0.13 + 0.5);
      if (u * u + v * v > 1) return null;
      return v < -0.2 ? 0.5 - u * 0.3 : -0.8;
    });
  }
  return { prims, T: WP.reefSage, base, x0: x - rx, x1: x + rx, y0: base - h * 1.1 };
}

function branching(x: number, base: number, h: number, s: number): Shape {
  const prims: Prim[] = [];
  let xmin = x;
  let xmax = x;
  const grow = (x0: number, y0: number, a: number, len: number, r: number, depth: number, sd: number) => {
    const x1 = x0 + Math.sin(a) * len;
    const y1 = y0 - Math.cos(a) * len;
    prims.push(cap(x0, y0, x1, y1, r, r * 0.8));
    xmin = Math.min(xmin, x1 - r);
    xmax = Math.max(xmax, x1 + r);
    if (depth <= 0) return;
    const k = 2 + (h3(sd, 1, 9) > 0.6 ? 1 : 0);
    for (let i = 0; i < k; i++) {
      const da = (i - (k - 1) / 2) * 0.7 + (h3(sd, i + 2, 9) - 0.5) * 0.3;
      grow(x1, y1, a * 0.6 + da, len * (0.55 + h3(sd, i, 10) * 0.2), r * 0.75, depth - 1, sd * 3 + i + 1);
    }
  };
  const n = 3 + Math.floor(h3(s, 1, 5) * 2);
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 0.5 + (h3(s, i, 6) - 0.5) * 0.3;
    grow(x + (i - (n - 1) / 2) * h * 0.08, base, a, h * 0.42, Math.max(0.7, h * 0.07), h > 10 ? 2 : 1, s * 7 + i);
  }
  return { prims, T: h3(s, 3, 5) < 0.5 ? WP.reefSage : WP.reefMid, base, x0: xmin - 1, x1: xmax + 1, y0: base - h * 1.4 };
}

function tubes(x: number, base: number, h: number, s: number): Shape {
  const prims: Prim[] = [];
  const n = 2 + Math.floor(h3(s, 1, 7) * 3);
  const r = Math.max(0.9, h * 0.11);
  for (let i = 0; i < n; i++) {
    const tx = x + (i - (n - 1) / 2) * r * 2.1;
    const th = h * (0.55 + h3(s, i, 8) * 0.45);
    const lean = (i - (n - 1) / 2) * 0.12;
    const topX = tx + lean * th;
    const topY = base - th;
    prims.push(cap(tx, base, topX, topY, r, r * 1.05));
    // Устье трубки — тёмный овал наверху.
    prims.push((xx, yy) => {
      const u = (xx - topX) / (r * 0.75);
      const v = (yy - topY) / (r * 0.38 + 0.3);
      return u * u + v * v <= 1 ? -2 : null;
    });
  }
  return { prims, T: WP.sponge, base, x0: x - n * r * 1.2 - h * 0.15, x1: x + n * r * 1.2 + h * 0.15, y0: base - h * 1.1 };
}

function vaseSponge(x: number, base: number, h: number, s: number): Shape {
  const hh = h * 0.75;
  const r1 = hh * (0.38 + h3(s, 1, 9) * 0.12);
  return { prims: [vase(x, base, hh, Math.max(0.9, hh * 0.24), r1)], T: WP.sponge, base, x0: x - r1 - 1, x1: x + r1 + 1, y0: base - h - 1 };
}

/** Где на фоне риф (1 — дальний, 2 — средний, 3 — ближний план): облик «его глазами» светит им по-своему. */
export const REEF_MASK = new Uint8Array(W * H);

const MAKERS = [ball, table, branching, tubes, vaseSponge];

/** Раскладка плана: шаг, высоты, глубина основания, тип — по хешу. */
function plane(seed: number, step: number, hMin: number, hMax: number, b0: number, b1: number, keep: (x: number) => number, weights: number[]): Shape[] {
  const out: Shape[] = [];
  let x = -6 + h3(seed, 0, 1) * step;
  let i = 0;
  while (x < W + 6) {
    const env = keep(x);
    if (env > 0.05) {
      const h = (hMin + (hMax - hMin) * h3(seed, i, 2)) * env;
      const base = b0 + (b1 - b0) * h3(seed, i, 3);
      let r = h3(seed, i, 4) * weights.reduce((a, b) => a + b, 0);
      let m = 0;
      while (r > weights[m]) {
        r -= weights[m];
        m++;
      }
      if (h > 2.5) out.push(MAKERS[m](x, base, h, seed * 131 + i));
    }
    x += step * (0.6 + h3(seed, i, 5) * 0.8);
    i++;
  }
  return out.sort((a, b) => a.base - b.base);
}

function tone(T: Tones, l: number): RGBA {
  return l > 0.38 ? T[3] : l > 0.02 ? T[2] : l > -0.42 ? T[1] : T[0];
}

function drawShape(p: Px, S: Shape, haze: number, outline: boolean, plane: number): void {
  const xa = Math.max(0, Math.floor(S.x0));
  const xb = Math.min(W - 1, Math.ceil(S.x1));
  const ya = Math.max(0, Math.floor(S.y0));
  const yb = Math.ceil(S.base + 1);
  const hit = (x: number, y: number): number | null => {
    let l: number | null = null;
    for (const pr of S.prims) {
      const v = pr(x + 0.5, y + 0.5);
      if (v !== null) l = v;
    }
    return l;
  };
  for (let y = ya; y <= yb; y++)
    for (let x = xa; x <= xb; x++) {
      const l = hit(x, y);
      if (l === null) continue;
      let c: RGBA;
      if (l <= -1.5) c = mixc(S.T[0], [6, 14, 26, 255], 0.4);
      else {
        let ll = l;
        if (S.brain) {
          const m = Math.sin(x * 0.9 + Math.sin(y * 1.1 + x * 0.2) * 2.2) * Math.sin(y * 1.3 + Math.sin(x * 0.5) * 1.4);
          if (m > 0.5) ll -= 0.45;
        }
        c = tone(S.T, ll);
      }
      if (outline && (hit(x - 1, y) === null || hit(x + 1, y) === null || hit(x, y - 1) === null)) c = mixc(S.T[0], [8, 20, 34, 255], 0.3);
      // Дымка плана; основание тонет в песке — смешивается с тем, что под ним.
      c = mixc(c, WP.haze, haze);
      const sink = sstep(S.base - 3.5, S.base + 0.5, y);
      if (sink > 0) c = mixc(c, p.get(x, y), sink * 0.75);
      p.set(x, y, c);
      if (sink < 0.6) REEF_MASK[y * W + x] = plane;
    }
}

export function paintReef(p: Px): void {
  const all = (_x: number) => 1;
  // Середина кадра ниже и реже: там нора и герой, взгляд идёт вглубь.
  const mid = (x: number) => 0.55 + 0.45 * Math.min(1, Math.abs(x - 150) / 90);
  const edges = (x: number) => Math.max(clamp01(1 - x / 78), clamp01((x - 214) / 74));
  // Самый дальний план — плотная гряда мелких массивов, почти растворена в воде.
  const back = plane(1, 4, 3, 9, HORIZ - 3, HORIZ, all, [5, 1, 3, 0, 0]);
  const far = plane(3, 8, 4, 13, HORIZ - 2, HORIZ + 2, all, [4, 0.7, 3, 1, 0]);
  const midP = plane(7, 15, 8, 20, HORIZ + 1, HORIZ + 6, mid, [3, 0.8, 3, 2, 0.4]);
  const near = plane(11, 14, 18, 36, HORIZ + 7, HORIZ + 17, (x) => (edges(x) > 0.05 ? 0.55 + 0.45 * edges(x) : 0), [3, 0.7, 3, 2, 0.6]);
  for (const s of back) drawShape(p, s, 0.8, false, 1);
  for (const s of far) drawShape(p, s, 0.64 + (HORIZ + 2 - s.base) * 0.02, false, 1);
  for (const s of midP) drawShape(p, s, 0.42, false, 2);
  for (const s of near) drawShape(p, s, 0.16, true, 3);
}
