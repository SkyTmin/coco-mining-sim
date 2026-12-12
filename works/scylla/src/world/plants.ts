// «Мир»: растения и кораллы на песке (сортируются с героем по глубине) и передний план —
// морской снег и ближние листья травы по краям кадра. Всё медленное: трава качается по
// времени мира волной от основания к кончику (кончик запаздывает — тот же приём, что
// «запаздывающие части» у боссов: те же ключи со сдвигом).

import { dayLight } from './light';
import { Px } from '../engine/px';
import { H, W, toScreen, type Scene } from '../engine/state';
import { TAU, h3, mixc } from './kit';
import { WP } from './pal';
import { contactShadow } from './items';
import type { Drawable } from '../engine/stage';

/** Кустики морской травы (талассия): x, y мира, листьев, высота. */
const TUFTS: [number, number, number, number][] = [
  [26, 196, 6, 26],
  [274, 136, 5, 20],
  [88, 112, 4, 15],
  [236, 226, 5, 24],
];

/** Лист травы: лента от основания вверх, изгиб растёт к кончику, светлая сторона — слева. */
function blade(px: Px, x0: number, y0: number, len: number, lean: number, sway: number, w: number, dark: boolean): void {
  const n = Math.round(len);
  let px0 = x0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const bend = (lean + sway * t) * t * t * len * 0.55;
    const x = x0 + bend;
    const y = y0 - i * (1 - t * 0.12);
    const ww = t > 0.86 ? 1 : w;
    const T = WP.grass;
    for (let k = 0; k < ww; k++) {
      const c = k === 0 ? (dark ? T[1] : T[2]) : dark ? T[0] : T[1];
      px.set(Math.round(x) + k, Math.round(y), c);
    }
    // Кромка-свет на изгибе.
    if (!dark && i % 3 === 0 && Math.abs(Math.round(x) - Math.round(px0)) > 0) px.set(Math.round(x) - 1, Math.round(y), T[3]);
    px0 = x;
  }
}

function tuft(px: Px, S: Scene, i: number): void {
  const [x, y, n, h] = TUFTS[i];
  const [sx, sy] = toScreen(x, y);
  contactShadow(px, sx + 2, sy + 1, 6, 1.6, 0.8);
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * 1.6;
    const len = h * (0.6 + h3(i, k, 3) * 0.5);
    const lean = (h3(i, k, 4) - 0.5) * 0.7 + off * 0.04;
    // Качание по воде: медленная волна, у соседних листьев — со сдвигом.
    const sway = Math.sin(S.wt * 0.55 + k * 0.6 + i) * 0.35 + Math.sin(S.wt * 0.23 + i * 2) * 0.2;
    blade(px, sx + off, sy, len, lean, sway, 2, k % 2 === 1);
  }
}

/** Коралловая голова (мозговик) с бороздами и пучок мягкого коралла на заднем краю поля. */
const CORALS: [number, number, number][] = [
  [16, 104, 0],
  [258, 106, 1],
];

const CORAL_IMG = new Map<number, Px>();
function coralImg(kind: number): Px {
  let p = CORAL_IMG.get(kind);
  if (p) return p;
  p = new Px(30, 22);
  if (kind === 0) {
    // Мозговик: купол, извилины, свет сверху-слева.
    for (let y = 0; y < 22; y++)
      for (let x = 0; x < 30; x++) {
        const u = (x + 0.5 - 15) / 13;
        const v = (y + 0.5 - 15) / 10;
        if (u * u + v * v > 1 || y > 17) continue;
        const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        const l = -u * 0.45 - v * 0.55 + nz * 0.5;
        const groove = Math.sin(x * 1.1 + Math.sin(y * 0.9) * 2.4 + y * 0.6) > 0.7;
        const T = WP.brain;
        const c = l > 0.75 ? T[3] : l > 0.35 ? T[2] : l > -0.05 ? T[1] : T[0];
        p.set(x, y, groove ? (l > 0.35 ? T[1] : T[0]) : c);
      }
  } else {
    // Пальчиковый коралл: куст изогнутых пальцев от общего основания, кончики светлее (полипы).
    const T = WP.soft;
    type Seg = [number, number, number, number, number, number, number];
    const segs: Seg[] = [];
    const finger = (x0: number, y0: number, ang: number, len: number, r0: number, r1: number, seed: number, depth: number): void => {
      let x = x0, y = y0, a = ang;
      const n = 4;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        a += (h3(seed, i, 3) - 0.5) * 0.35 - a * 0.12;
        const x1 = x + Math.sin(a) * len / n, y1 = y - Math.cos(a) * len / n;
        segs.push([x, y, x1, y1, r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, seed]);
        if (depth > 0 && i === 1 && h3(seed, 9, 5) > 0.35)
          finger(x1, y1, a + (h3(seed, 2, 2) > 0.5 ? 0.6 : -0.6), len * 0.45, r0 * 0.8, r1, seed + 31, depth - 1);
        x = x1; y = y1;
      }
    };
    const N = 8;
    for (let k = 0; k < N; k++) {
      const s = (k + 0.5) / N - 0.5;
      finger(15 + s * 8, 19, s * 2.3 + (h3(k, 4, 4) - 0.5) * 0.3, 8 + h3(k, 1, 7) * 8 - Math.abs(s) * 3, 1.5, 1.0, k * 13 + 5, 1);
    }
    for (let y = 0; y < 22; y++)
      for (let x = 0; x < 30; x++) {
        const px0 = x + 0.5, py0 = y + 0.5;
        let best = 1e9, side = 0, along = 0, tipLen = 0, id = -1, other = 1e9;
        for (const [ax, ay, bx, by, ra, rb, sd] of segs) {
          const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((px0 - ax) * dx + (py0 - ay) * dy) / L2));
          const cx = ax + dx * t, cy = ay + dy * t, r = ra + (rb - ra) * t;
          const d = Math.hypot(px0 - cx, py0 - cy) - r;
          if (sd !== id && d < best) other = Math.min(other, best);
          else if (sd !== id) other = Math.min(other, d);
          if (d < best) {
            best = d;
            id = sd;
            // Сторона: проекция на нормаль, свет сверху-слева.
            const L = Math.sqrt(L2);
            side = ((px0 - cx) * -dy + (py0 - cy) * dx) / L / Math.max(r, 0.5);
            along = t;
            tipLen = rb;
          }
        }
        if (best > 0 || y > 19) continue;
        void tipLen;
        const l = -side * 0.6 + (along > 0.8 ? 0.35 : 0) - (y > 16 ? 0.4 : 0);
        const c = l > 0.45 ? T[3] : l > 0.05 ? T[2] : l > -0.45 ? T[1] : T[0];
        // Щель между соседними пальцами — тёмная, чтобы куст не сливался в лапу.
        p.set(x, y, other - best < 0.5 && y < 15 ? T[0] : c);
      }
    // Полипы: светлые точки на кончиках.
    for (const sg of segs) if (h3(Math.round(sg[2] * 7), Math.round(sg[3] * 7), 1) > 0.55) p.set(Math.round(sg[2] - 0.5), Math.round(sg[3] - 0.5), T[3]);
  }
  // Контур — тёмный цветной.
  const o = new Px(30, 22);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 30; x++) {
      if (p.get(x, y)[3]) continue;
      if (p.get(x - 1, y)[3] || p.get(x + 1, y)[3] || p.get(x, y - 1)[3] || p.get(x, y + 1)[3]) o.set(x, y, mixc(WP.brain[0], [8, 24, 30, 255], 0.5));
    }
  p.blit(o, 0, 0);
  CORAL_IMG.set(kind, p);
  return p;
}

export function plantProps(S: Scene): Drawable[] {
  const out: Drawable[] = [];
  TUFTS.forEach((t, i) => out.push({ y: t[1], draw: (px) => tuft(px, S, i) }));
  for (const [x, y, k] of CORALS)
    out.push({
      y,
      draw: (px) => {
        const [sx, sy] = toScreen(x, y);
        // В закат тень длинная, тянется вправо.
        const long = dayLight(S).dusk;
        contactShadow(px, sx + 3 + long * 18, sy + 1, 13 + long * 16, 2.5, 0.9 * (1 + long * 0.5));
        px.blit(coralImg(k), sx - 15, sy - 18);
      },
    });
  return out;
}

// ———————————————————————————— Передний план ————————————————————————————

/** Морской снег: редкие хлопья взвеси, медленно опускаются и плывут по течению. Ближние — крупнее. */
export function marineSnow(px: Px, S: Scene, vis: number): void {
  const n = 46;
  for (let i = 0; i < n; i++) {
    const near = i < 7;
    const sp = near ? 3.2 : 1.4 + h3(i, 0, 1) * 1.2;
    const x0 = h3(i, 1, 1) * (W + 40);
    const y0 = h3(i, 2, 1) * (H + 20);
    const t = S.wt;
    const x = (((x0 + t * sp * 1.1 + Math.sin(t * 0.4 + i) * 3) % (W + 40)) + W + 40) % (W + 40) - 20;
    const y = (((y0 + t * sp * 0.7) % (H + 20)) + H + 20) % (H + 20) - 10;
    const c = vis > 0.5 ? [200, 170, 255, 255] : near ? [214, 236, 226, 255] : [190, 222, 214, 255];
    const a = near ? 0.55 : 0.3 + h3(i, 3, 1) * 0.25;
    px.set(x, y, c, a);
    if (near) {
      px.set(x + 1, y, c, a * 0.7);
      px.set(x, y + 1, c, a * 0.5);
    }
  }
}

/** Ближние листья травы по нижним углам кадра (не заходят на поле героя). */
export function frontLeaves(px: Px, S: Scene): void {
  const groups: [number, number, number][] = [
    [-4, 1, 0],
    [6, -1, 1],
    [292, -1, 2],
    [282, 1, 3],
  ];
  for (const [x, lean, i] of groups) {
    for (let k = 0; k < 3; k++) {
      const len = 30 + h3(i, k, 9) * 16;
      const sway = Math.sin(S.wt * 0.45 + k * 0.7 + i * 1.3) * 0.3;
      const xx = x + k * 3 * lean;
      // Широкий тёмный лист — ближе к нам, в тени, без деталей (не спорит с героем).
      const n = Math.round(len);
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const bx = xx + (lean * 0.5 + sway * t) * t * t * len * 0.6;
        const y = H + 2 - j;
        const w = t > 0.9 ? 1 : 3;
        for (let q = 0; q < w; q++) px.set(Math.round(bx) + q, y, q === 0 && lean < 0 ? WP.grass[1] : WP.grass[0]);
      }
    }
  }
  void TAU;
}
