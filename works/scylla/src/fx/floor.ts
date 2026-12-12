// «Техники» — слой пола (2): следы на песке. Память следов — свои буферы размера холста:
// рельеф «быстрый» (следы ног, борозда хвоста, царапины завихрения — заглаживаются за
// минуту-две), рельеф «медленный» (лунки, воронка, отпечаток камня — минуты), «свежий песок»
// (выброшенный из норы — светлое пятно, выцветает дольше всего). След впечатывается один раз —
// в кадр события (или в миг, когда до песка долетело то, что его оставляет), потом вода
// медленно заглаживает: множитель по настоящему времени. Песок не сереет: тень — сдвиг к
// фиолетовому, свет — к сливочному, ступенями (без мыла). Эталон: markStomp/markLane
// f12-boss-fx.ts (следы на полу), drawGroove f14-boss-fx.ts 1707 (жёлоб с кромкой снизу-справа).

import type { Px, RGBA } from '../engine/px';
import { CAM_SE, DOOR, H, W, type Scene, toScreen } from '../engine/state';
import { SEA } from '../palette';
import { CE, TAU, bayer, chipImg, eOut, hz, k01 } from './kit';
import { M, type Rec, whenReset } from './memo';

const N = W * H;
/** Быстрый рельеф (следы), медленный (лунки), свежий песок. */
const fast = new Float32Array(N);
const slow = new Float32Array(N);
const fresh = new Float32Array(N);
/** Окно, где что-то есть (чтобы не обходить весь холст). */
const bb = { x0: W, y0: H, x1: -1, y1: -1 };
const TAU_FAST = 55;
const TAU_SLOW = 170;
const TAU_FRESH = 260;
let lastDecay = 0;

interface Lying {
  x: number;
  y: number;
  sz: number;
  f: number;
  pal: [RGBA, RGBA, RGBA, RGBA];
  /** Когда лёг (T) и через сколько секунд его затянет песком. */
  T0: number;
  bury: number;
}
const lying: Lying[] = [];
/** Отложенные отпечатки: случатся, когда время мира дойдёт до wt. */
const pending: { wt: number; run: () => void }[] = [];

/** Шаги ног: счётчики касаний по каждой ноге. */
const feet = new Map<number, number>();
let tailLast: [number, number] | null = null;

whenReset(() => {
  fast.fill(0);
  slow.fill(0);
  fresh.fill(0);
  bb.x0 = W;
  bb.y0 = H;
  bb.x1 = -1;
  bb.y1 = -1;
  lying.length = 0;
  pending.length = 0;
  feet.clear();
  tailLast = null;
  lastDecay = 0;
});

// ---- Впечатать -----------------------------------------------------------------------

function touch(x: number, y: number): void {
  if (x < bb.x0) bb.x0 = x;
  if (y < bb.y0) bb.y0 = y;
  if (x > bb.x1) bb.x1 = x;
  if (y > bb.y1) bb.y1 = y;
}

/** Добавить в буфер (пиксель холста), с пределом. */
export function addAt(buf: Float32Array, x: number, y: number, v: number): void {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  buf[i] = Math.max(-1.3, Math.min(1.3, buf[i] + v));
  touch(x, y);
}

/** Свежий песок (выброшен из норы) — в пиксель холста. */
export const addFresh = (x: number, y: number, v: number) => addAt(fresh, x, y, v);
/** Медленный рельеф (горка, лунка) — в пиксель холста. */
export const addSlow = (x: number, y: number, v: number) => addAt(slow, x, y, v);

/**
 * Лунка на песке: центр (экран), радиус по песку r, глубина. Внутренний склон сверху-слева в
 * тени (смотрит от света), снизу-справа освещён; вокруг — валик выдавленного песка: светлый
 * сверху-слева, с тенью снизу-справа.
 */
export function dent(buf: Float32Array, cx: number, cy: number, r: number, depth: number, lip = 0.8, seed = 0): void {
  const ry = r * CAM_SE;
  const R = r * 1.6;
  for (let y = Math.floor(cy - R * CAM_SE - 1); y <= cy + R * CAM_SE + 1; y++)
    for (let x = Math.floor(cx - R - 1); x <= cx + R + 1; x++) {
      const u = (x + 0.5 - cx) / r;
      const v = (y + 0.5 - cy) / ry;
      // Край рваный: радиус гуляет по углу (зерно места).
      const ang = Math.atan2(v, u);
      const jag = 1 + 0.12 * Math.sin(ang * 3 + seed * 5.1) + 0.08 * Math.sin(ang * 5 + seed * 2.3);
      const d = Math.sqrt(u * u + v * v) / jag;
      if (d > 1.6) continue;
      const dl = (u * 0.6 + v * 0.8) / Math.max(0.3, d);
      if (d <= 1) {
        // Дно темнее у дальней (верхней) стенки — её не видит свет.
        addAt(buf, x, y, -depth * (0.55 + 0.45 * (1 - d)) * (1 - 0.45 * dl));
      } else {
        const k = 1 - (d - 1) / 0.6;
        addAt(buf, x, y, depth * lip * k * (dl < 0 ? 0.9 : dl > 0.5 ? -0.6 : 0.3));
      }
    }
}

/** Линия следа: жёлоб с кромкой снизу-справа (эталон drawGroove). */
function groove(buf: Float32Array, x0: number, y0: number, x1: number, y1: number, v: number): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = y0 + ((y1 - y0) * i) / n;
    addAt(buf, x, y, -v / (1 + 0.15 * n));
    addAt(buf, x + 1, y + 1, (v * 0.45) / (1 + 0.15 * n));
  }
}

/** Пятно свежего песка (комок упал): ядро плюс зерно. */
function freshBlob(cx: number, cy: number, r: number, v: number, seed: number): void {
  for (let y = Math.floor(cy - r * CAM_SE - 1); y <= cy + r * CAM_SE + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const u = (x + 0.5 - cx) / r;
      const w = (y + 0.5 - cy) / (r * CAM_SE);
      const d = u * u + w * w;
      if (d > 1) continue;
      const g = hz(seed, x * 31 + y, 3);
      addAt(fresh, x, y, v * (1 - d * 0.6) * (0.6 + 0.6 * g));
    }
}

/** Трещинка-ломаная по песку (корка песка лопнула): от точки по углу, длина L. */
function sandCrack(cx: number, cy: number, a: number, L: number, v: number, seed: number): void {
  let x = cx;
  let y = cy;
  let ang = a;
  for (let s = 0; s < L; s++) {
    ang += (hz(seed, s, 7) - 0.5) * 0.9;
    ang = ang * 0.7 + a * 0.3;
    x += Math.cos(ang);
    y += Math.sin(ang) * CAM_SE;
    addAt(slow, x, y, -v * (1 - (s / L) * 0.5));
    if (s < L * 0.6) addAt(slow, x + 1, y + 1, v * 0.35);
  }
}

// ---- Отпечатки по событиям -----------------------------------------------------------

/** Отложить отпечаток до мига, когда время мира дойдёт до wt. */
export const later = (wt: number, run: () => void) => pending.push({ wt, run });

/** Осколок или крошка легла на песок (рисуется до тех пор, пока не затянет). */
export const lay = (l: Lying) => {
  lying.push(l);
  if (lying.length > 160) lying.splice(0, lying.length - 160);
};

function stampEvent(S: Scene, r: Rec): void {
  const e = r.e;
  const p = e.power ?? 0.5;
  const { gx, gy, seed } = r;
  switch (e.type) {
    case 'hit':
      // Лунка и кольцо выдавленного песка у цели: сила — размер.
      if (p >= 0.5) dent(slow, gx, gy + 1, 3 + 3.5 * p, 0.45 + 0.45 * p, 0.9, seed);
      else dent(fast, gx, gy + 1, 2.5, 0.35, 0.6, seed);
      break;
    case 'collapse':
      // Удар волны по дну: песок у цели сдуло — лунка шире и мельче.
      dent(slow, gx, gy + 1, 6 + 6 * p, 0.25, 0.5, seed + 1);
      break;
    case 'land':
      dent(slow, gx, gy, e.kind === 'stone' ? 4 : 3, e.kind === 'stone' ? 0.55 : 0.35, 0.8, seed);
      break;
    case 'stoneLift': {
      // Где лежал камень — гнездо: отпечаток по форме, темнее у верхней кромки.
      const tx = r.tx ?? e.x;
      const ty = r.ty ?? e.y;
      const [x, y] = toScreen(tx, ty);
      dent(slow, x, y - 1, 4.5, 0.7, 0.35, seed);
      break;
    }
    case 'stoneDrop': {
      dent(slow, gx, gy, 5, 0.3, 1.0, seed);
      break;
    }
    case 'thud': {
      // Пробку снизу толкнули — корка песка вокруг входа вспучилась и лопнула: дуги вокруг
      // входа (кольцевой разлом, как у вспученного грунта) и пара коротких поперечных.
      // Второй удар — длиннее и дальше.
      const [dx, dy] = toScreen(DOOR.x, DOOR.y);
      const n = p >= 0.55 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const R = DOOR.r + 2.5 + p * 4 + hz(seed, i, 3) * 2;
        const a0 = hz(seed, i, 1) * TAU;
        const span = 0.5 + 0.9 * p * (0.6 + 0.6 * hz(seed, i, 2));
        const steps = Math.ceil(span * R);
        for (let s = 0; s <= steps; s++) {
          const a = a0 + (span * s) / steps;
          const rr = R + Math.sin(s * 0.9 + seed) * 0.6;
          const x = dx + Math.cos(a) * rr;
          const y = dy + Math.sin(a) * rr * CAM_SE;
          addAt(slow, x, y, -0.6);
          addAt(slow, x + 1, y + 1, 0.3);
        }
        if (hz(seed, i, 4) < 0.7) {
          const a = a0 + span * hz(seed, i, 5);
          sandCrack(dx + Math.cos(a) * (DOOR.r + 1), dy + Math.sin(a) * (DOOR.r + 1) * CAM_SE, a, 2 + 4 * p, 0.5, seed + i);
        }
      }
      break;
    }
    case 'doorBurst': {
      // Воронка: внутрь — круче и темнее, вокруг — вал вывернутого песка, по валу — свежий
      // песок из глубины (светлый) кольцом наружу.
      const [dx, dy] = toScreen(DOOR.x, DOOR.y);
      // окно — по самому кольцу (до 2,4·r с волной), иначе его режет прямоугольник
      const RX = Math.ceil(DOOR.r * 2.7);
      const RY = Math.ceil(DOOR.r * 2.7 * CAM_SE);
      for (let y = Math.floor(dy - RY); y <= dy + RY; y++)
        for (let x = Math.floor(dx - RX); x <= dx + RX; x++) {
          const u = (x + 0.5 - dx) / DOOR.r;
          const v = (y + 0.5 - dy) / (DOOR.r * CAM_SE);
          const a = Math.atan2(v, u);
          const d = Math.sqrt(u * u + v * v) / (1 + 0.1 * Math.sin(a * 4 + seed));
          if (d < 0.92 || d > 2.4) continue;
          const dl = (u * 0.6 + v * 0.8) / d;
          if (d < 1.35) addAt(slow, x, y, -0.8 * (1.35 - d) * 2.4 * (1 - 0.4 * dl));
          else {
            const k = 1 - (d - 1.35) / 1.05;
            addAt(slow, x, y, 0.9 * k * (dl < 0 ? 1 : dl > 0.55 ? -0.7 : 0.35));
            if (hz(seed, x * 7 + y * 131, 4) < 0.35 + 0.6 * k) addAt(fresh, x, y, 0.45 + 0.6 * k);
          }
        }
      break;
    }
    case 'sandPuff':
      if (r.act === 'hide' && p >= 0.9) {
        // Рывок хвоста: вода закрутилась у входа и процарапала песок дугами.
        const [dx, dy] = toScreen(DOOR.x, DOOR.y);
        for (let k = 0; k < 2; k++) {
          const R = DOOR.r + 3 + k * 5;
          const a0 = hz(seed, k, 1) * TAU;
          const span = 0.7 + 0.6 * hz(seed, k, 2);
          let lx = dx + Math.cos(a0) * R;
          let ly = dy + Math.sin(a0) * R * CAM_SE;
          for (let s = 1; s <= 12; s++) {
            const a = a0 + (span * s) / 12;
            const rr = R + s * 0.4;
            const x = dx + Math.cos(a) * rr;
            const y = dy + Math.sin(a) * rr * CAM_SE;
            groove(fast, lx, ly, x, y, 0.5);
            lx = x;
            ly = y;
          }
        }
      }
      break;
  }
}

// ---- Ноги и хвост --------------------------------------------------------------------

/** Ходильные ноги: вперёд от точки ног, вбок (мировые пиксели), фаза касания. */
const FEET: [number, number, number][] = [
  [9, -10, 0],
  [3, -11, 0.33],
  [-3, -10, 0.66],
  [9, 10, 0.5],
  [3, 11, 0.83],
  [-3, 10, 0.16],
];

function walkMarks(S: Scene): void {
  const h = S.hero;
  const on = h.sink < 0.15;
  const name = S.act.name;
  if (on) {
    const stride = 0.7 * 24;
    const path = h.walked + h.turned * 11;
    const c = Math.cos(h.yaw);
    const s = Math.sin(h.yaw);
    const deep = name === 'stalk' ? 0.55 : 0.42;
    FEET.forEach(([f, side, ph], j) => {
      const n = Math.floor(path / stride - ph);
      const was = feet.get(j);
      feet.set(j, n);
      if (was === undefined || n === was) return;
      const [x, y] = toScreen(h.x + c * f - s * side, h.y + s * f + c * side);
      // Касание: короткая чёрточка поперёк хода (кончик ноги вонзился) и песок снизу.
      const ox = Math.round(-s * 1.2);
      addAt(fast, x, y, -deep);
      addAt(fast, x + ox, y, -deep * 0.7);
      addAt(fast, x + 1, y + 1, deep * 0.5);
    });
  } else feet.clear();
  // Хвост тянет борозду, если веер у самого песка.
  const t = S.pts.tail;
  const tl: [number, number] | null =
    on && t && t.z <= 4.5 && (name === 'walk' || name === 'stalk' || name === 'turn' || name === 'enter')
      ? [t.x, t.y + t.z * CE]
      : null;
  if (tl && tailLast && Math.hypot(tl[0] - tailLast[0], tl[1] - tailLast[1]) < 6) {
    const v = name === 'stalk' ? 0.42 : name === 'enter' ? 0.55 : 0.24;
    groove(fast, tailLast[0], tailLast[1], tl[0], tl[1], v);
  }
  tailLast = tl;
}

// ---- Слой пола -----------------------------------------------------------------------

/** Тени ступенями: множители (к фиолетовому), свет — к сливочному. */
const SHADE: [number, number, number][] = [
  [0.9, 0.86, 0.97],
  [0.8, 0.74, 0.93],
  [0.72, 0.65, 0.88],
];
const LIGHT = SEA.sand[3];
const LIGHT_K = [0.2, 0.38, 0.55];
const FRESH_C: RGBA = [255, 248, 226, 255];
const FRESH_K = [0.24, 0.42, 0.58];

function decay(S: Scene): void {
  const dt = S.T - lastDecay;
  if (dt < 0.25 && lastDecay > 0) return;
  lastDecay = S.T;
  if (bb.x1 < 0) return;
  const kf = Math.exp(-dt / TAU_FAST);
  const ks = Math.exp(-dt / TAU_SLOW);
  const kr = Math.exp(-dt / TAU_FRESH);
  for (let y = bb.y0; y <= bb.y1; y++)
    for (let x = bb.x0, i = y * W + bb.x0; x <= bb.x1; x++, i++) {
      if (fast[i]) fast[i] = Math.abs(fast[i]) < 0.02 ? 0 : fast[i] * kf;
      if (slow[i]) slow[i] = Math.abs(slow[i]) < 0.02 ? 0 : slow[i] * ks;
      if (fresh[i]) fresh[i] = fresh[i] < 0.02 ? 0 : fresh[i] * kr;
    }
}

function paintMarks(px: Px): void {
  if (bb.x1 < 0) return;
  const d = px.data;
  for (let y = Math.max(0, bb.y0); y <= Math.min(H - 1, bb.y1); y++)
    for (let x = Math.max(0, bb.x0), i = y * W + x; x <= Math.min(W - 1, bb.x1); x++, i++) {
      const r = fast[i] + slow[i];
      const f = fresh[i];
      if (r > -0.14 && r < 0.14 && f < 0.14) continue;
      const j = i * 4;
      const th = bayer(x, y);
      if (f >= 0.14) {
        const L = f >= 0.7 ? 2 : f >= 0.36 ? 1 : 0;
        if (L > 0 || th < 0.5) {
          const k = FRESH_K[L];
          d[j] += (FRESH_C[0] - d[j]) * k;
          d[j + 1] += (FRESH_C[1] - d[j + 1]) * k;
          d[j + 2] += (FRESH_C[2] - d[j + 2]) * k;
        }
      }
      if (r <= -0.14) {
        const L = r <= -0.72 ? 2 : r <= -0.4 ? 1 : 0;
        // Самая слабая ступень — через пиксель (2×2), чтобы след таял зерном, а не пятном.
        if (L === 0 && th >= 0.5) continue;
        const m = SHADE[L];
        d[j] *= m[0];
        d[j + 1] *= m[1];
        d[j + 2] *= m[2];
      } else if (r >= 0.14) {
        const L = r >= 0.72 ? 2 : r >= 0.4 ? 1 : 0;
        if (L === 0 && th >= 0.5) continue;
        const k = LIGHT_K[L];
        d[j] += (LIGHT[0] - d[j]) * k;
        d[j + 1] += (LIGHT[1] - d[j + 1]) * k;
        d[j + 2] += (LIGHT[2] - d[j + 2]) * k;
      }
    }
}

function paintLying(px: Px, S: Scene): void {
  for (const l of lying) {
    const age = S.T - l.T0;
    if (age < 0 || age > l.bury) continue;
    const k = age / l.bury;
    // Затягивает песком: сперва крупный осколок мельчает (виден краешек), потом пропадает.
    const sz = k > 0.7 ? Math.max(1, l.sz - 2) : k > 0.45 ? Math.max(1, l.sz - 1) : l.sz;
    const im = chipImg(sz, l.f, l.pal);
    // Тень под осколком — сдвиг песка к фиолетовому.
    px.mul(l.x - 1, l.y + 1, 0.82, 0.76, 0.92);
    px.mul(l.x, l.y + 1, 0.82, 0.76, 0.92);
    px.blit(im, l.x - Math.floor(im.w / 2), l.y - Math.floor(im.h / 2) - 1);
  }
  for (let i = lying.length - 1; i >= 0; i--) if (S.T - lying[i].T0 > lying[i].bury) lying.splice(i, 1);
}

/** Мгновенное на песке (не в памяти): кольцо волны схлопывания, осыпь в лунку, песок в щели. */
function paintFloorNow(px: Px, S: Scene): void {
  for (const r of M.recs) {
    const e = r.e;
    const age = S.wt - e.wt;
    if (age < 0) continue;
    if (e.type === 'collapse') {
      // Волна давления бежит по дну тёмным кольцом (эллипс — круг, лёгший на песок).
      const p = e.power ?? 0.6;
      const R = 18 + 105 * p * p;
      const rr = R * (1 - Math.exp(-age / 0.045));
      const a = 1 - k01(rr / R);
      if (a <= 0.05 || rr < 2) continue;
      const lvl = a > 0.55 ? 1 : 0;
      ringMul(px, r.gx, r.gy, rr, SHADE[lvl + 1], a > 0.3);
      ringMul(px, r.gx, r.gy, rr - 1, SHADE[lvl], a > 0.6);
    } else if (e.type === 'hit' && (e.power ?? 0.5) >= 0.5 && age < 0.6) {
      // Осыпь: с валика лунки скатываются зёрна (свет сверху — светлые, ниже — тень).
      const p = e.power ?? 0.5;
      const rad = 3 + 3.5 * p;
      for (let i = 0; i < 7; i++) {
        const t = age - 0.05 * hz(r.seed, i, 1);
        if (t < 0) continue;
        const k = eOut(k01(t / 0.45));
        const a = hz(r.seed, i, 2) * TAU;
        const d0 = rad * (1.25 + 0.3 * hz(r.seed, i, 3));
        const d = d0 * (1 - k * 0.7);
        const x = r.gx + Math.cos(a) * d;
        const y = r.gy + 1 + Math.sin(a) * d * CAM_SE;
        px.set(x, y, i & 1 ? SEA.sand[3] : SEA.sand[1]);
      }
    } else if (e.type === 'sealStone' && age < 1.4) {
      // Камень лёг во вход: в кадр касания из-под него прыскают зёрна, потом по обе его
      // стороны песок с края входа ссыпается струйками в щели (зёрна катятся вниз, во тьму).
      const [sx, sy] = toScreen(r.tx ?? DOOR.x, r.ty ?? DOOR.y);
      const sr = r.cx ?? 4.5;
      if (age < 0.25) {
        for (let i = 0; i < 4; i++) {
          const k = age / 0.25;
          const side = i & 1 ? 1 : -1;
          const x = sx + side * (sr + 1 + k * (2 + 2 * hz(r.seed, i, 4)));
          const y = sy + 1 - Math.sin(Math.PI * k) * (1.5 + hz(r.seed, i, 5)) + (i >> 1);
          px.set(x, y, SEA.sand[3]);
        }
      }
      for (let side = -1; side <= 1; side += 2) {
        const gx = sx + side * (sr + 0.5);
        for (let j = 0; j < 9; j++) {
          const t = age - 0.08 - j * 0.11 - 0.05 * hz(r.seed, j + side * 17, 1);
          if (t < 0 || t > 0.32) continue;
          const k = t / 0.32;
          const x = gx + side * 0.6 * hz(r.seed, j, 2);
          const y = sy - 3 + k * k * 6;
          px.set(x, y, k < 0.5 ? SEA.sand[3] : SEA.sand[2]);
          px.set(x, y + 1, SEA.sand[0], 0.67);
        }
      }
    }
  }
}

function ringMul(px: Px, cx: number, cy: number, r: number, m: [number, number, number], solid: boolean): void {
  const n = Math.ceil(TAU * r * 1.2);
  let lx = -1e9;
  let ly = -1e9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.floor(cx + Math.cos(a) * r);
    const y = Math.floor(cy + Math.sin(a) * r * CAM_SE);
    if (x === lx && y === ly) continue;
    lx = x;
    ly = y;
    if (!solid && bayer(x, y) >= 0.5) continue;
    px.mul(x, y, m[0], m[1], m[2]);
  }
}

export function floorLayer(px: Px, S: Scene): void {
  for (const r of M.fresh) {
    if (r.e.type === 'stoneLift') {
      r.tx = S.act.data.tx;
      r.ty = S.act.data.ty;
    }
    if (r.e.type === 'sealStone') {
      // Какой камень встал: последний в затворке (мозг кладёт его в этом же кадре).
      const st = S.world.seal[S.world.seal.length - 1];
      if (st) {
        r.tx = st.x;
        r.ty = st.y;
        r.cx = 4.5 * (st.size || 1);
      }
    }
    stampEvent(S, r);
  }
  for (let i = pending.length - 1; i >= 0; i--)
    if (S.wt >= pending[i].wt) {
      pending[i].run();
      pending.splice(i, 1);
    }
  walkMarks(S);
  decay(S);
  paintMarks(px);
  paintLying(px, S);
  paintFloorNow(px, S);
}
