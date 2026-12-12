// «Мир», слой 6: свет и цвет всей картины. Каустика днём (сетка света от волн — две
// текстуры Вороного, текут навстречу, свет ступенями), тень большой рыбы, сумерки
// (тёплый свет сверху, тени фиолетовые), ночь (синева по яркости — силуэты читаются) и
// планктон, рассвет (розовый), облик «его глазами» — волной от героя.
//
// Маска героя: два «часовых» среди предметов слоя 3 стоят вплотную до и после героя
// (сортировка по глубине устойчива), снимок до и после даёт пиксели героя — его не
// перекрашивает облик «его глазами» (его свет — у Тела), а ночью он темнеет меньше
// остального и остаётся читаемым силуэтом.

import { Px } from '../engine/px';
import { DAY } from '../engine/brain';
import { H, HORIZ, W, type Scene } from '../engine/state';
import { NIGHT, VISION } from '../palette';
import type { Drawable } from '../engine/stage';
import { clamp01, fbm, h3, sstep, voronoi } from './kit';
import { WP } from './pal';
import { fishNow, fishShade } from './fish';
import { bayer } from './back';

const N = W * H;
const CYCLE = DAY.day + DAY.dusk + DAY.night + DAY.dawn;

// ———————————————————————————— Маска героя и фона ————————————————————————————

const PRE = new Uint8ClampedArray(N * 4);
/** 1 — пиксель героя в этом кадре, 2 — его тень на песке. */
export const HERO_MASK = new Uint8Array(N);
/** Снимок фона (слой 1) этого кадра: где картина совпадает — это открытый фон. */
export const BACK = new Uint8ClampedArray(N * 4);

const BGM = new Uint8Array(N);

export function snapBack(px: Px): void {
  BACK.set(px.data);
}

/** Часовые вокруг героя (добавляются последними в props: перед героем и сразу после). */
export function heroSentinels(S: Scene): Drawable[] {
  return [
    { y: S.hero.y, draw: (px) => PRE.set(px.data) },
    {
      y: S.hero.y + 1e-6,
      draw: (px) => {
        const d = px.data;
        HERO_MASK.fill(0);
        for (let i = 0, j = 0; i < N; i++, j += 4) {
          const r0 = PRE[j];
          const g0 = PRE[j + 1];
          const b0 = PRE[j + 2];
          const r1 = d[j];
          const g1 = d[j + 1];
          const b1 = d[j + 2];
          if (r0 === r1 && g0 === g1 && b0 === b1) continue;
          // Тень героя (умножение со сдвигом к синему) — не герой.
          if (r1 <= r0 && g1 <= g0 && b1 <= b0 && r0 > 8 && b0 > 8) {
            const kr = 1 - r1 / r0;
            const kb = 1 - b1 / b0;
            if (kr > 0.05 && kb > 0.02 && kr < 0.45 && Math.abs(kr / kb - 5 / 3) < 0.6) {
              HERO_MASK[i] = 2;
              continue;
            }
          }
          HERO_MASK[i] = 1;
        }
      },
    },
  ];
}

// ———————————————————————————— Текстуры ————————————————————————————

/** Каустика: бесшовная текстура 128×128 «рёбер» Вороного (1 — на ребре). */
let CT: Float32Array | null = null;
function caustTex(): Float32Array {
  if (CT) return CT;
  CT = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const v = voronoi(x, y, 32, 17, 4);
      CT[y * 128 + x] = clamp01(1 - (v.d2 - v.d1) / 0.22);
    }
  return CT;
}

/** Скрытый узор песка (видно только «его глазами»): 0 — нет, 1–3 — пятна, полосы, крапины. */
let HP: Uint8Array | null = null;
function hiddenTex(): Uint8Array {
  if (HP) return HP;
  HP = new Uint8Array(N);
  for (let y = HORIZ; y < H; y++)
    for (let x = 0; x < W; x++) {
      const wy = (y - HORIZ) * 2;
      // Редкие пятна (у части — светлая кайма), длинные плавные струи и крапины.
      const v = voronoi(x, wy, 26, 5);
      let k = 0;
      if (v.id < 0.2 && v.d1 < 0.3) k = v.d1 > 0.22 ? 3 : 1;
      else if (Math.abs(Math.sin(x * 0.045 + wy * 0.012 + fbm(x, wy, 40, 9) * 5)) < 0.05) k = 2;
      else if (h3(x, y, 99) < 0.012) k = 3;
      HP[y * W + x] = k;
    }
  return HP;
}

// ———————————————————————————— Сутки ————————————————————————————

export interface DayLight {
  /** Ночь 0…1. */
  n: number;
  /** Закатный тёплый свет 0…1, рассветный розовый 0…1. */
  dusk: number;
  dawn: number;
}
export function dayLight(S: Scene): DayLight {
  const p = (S.T + 4) % CYCLE;
  const n = 1 - S.day;
  let dusk = 0;
  let dawn = 0;
  // Закат: тёплый свет нарастает ещё днём, держится почти всю смену и гаснет к ночи.
  const kd = (p - DAY.day) / DAY.dusk;
  if (kd > -0.6 && kd < 1.25) dusk = sstep(-0.6, 0.15, kd) * (1 - sstep(0.55, 1.25, kd) * 0.85);
  if (p >= CYCLE - DAY.dawn) dawn = Math.min(1, 1.25 * Math.sin(Math.PI * ((p - (CYCLE - DAY.dawn)) / DAY.dawn) * 0.8 + 0.3));
  if (p < 10) dawn = Math.max(dawn, 0.3 * (1 - p / 10)) * (S.T > 50 ? 1 : 0);
  return { n, dusk, dawn };
}

/** Ночная синева по яркости: тёмное — почти чёрно-синее, светлое — лунно-голубое. */
const NR = [
  [4, 8, 24],
  [10, 22, 52],
  [26, 54, 96],
  [70, 110, 150],
];
function nightOf(L: number): [number, number, number] {
  const f = clamp01(L * 1.15) * 3;
  const i = Math.min(2, Math.floor(f));
  const k = f - i;
  const a = NR[i];
  const b = NR[i + 1];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// ———————————————————————————— Облик «его глазами» ————————————————————————————

/** Центр волны облика (экран) и её радиус. */
export function visionWave(S: Scene): { x: number; y: number; R: number } {
  const c = S.pts?.center;
  const x = c ? c.x : S.hero.x;
  const y = c ? c.y : HORIZ + S.hero.y * 0.5;
  // Волна идёт ровно, с мягким разгоном: от героя до дальнего угла кадра.
  const v = S.vision;
  const R = v <= 0 ? -1 : v >= 1 ? 1e4 : (v * v * (3 - 2 * v)) * 360;
  return { x, y, R };
}
export function visAt(S: Scene, sx: number, sy: number): boolean {
  const w = visionWave(S);
  return w.R > 0 && Math.hypot(sx - w.x, sy - w.y) < w.R;
}

// ———————————————————————————— grade ————————————————————————————

export function grade(px: Px, S: Scene): void {
  const d = px.data;
  const D = dayLight(S);
  const ct = caustTex();
  const fish = fishNow(S);
  const t = S.wt;
  // Каустика: две сетки текут навстречу медленно.
  const cK = S.day * (1 - D.dusk * 0.7) * (1 - D.dawn * 0.5);
  const o1x = Math.floor(t * 2.3);
  const o1y = Math.floor(t * 1.6);
  const o2x = Math.floor(-t * 1.7) + 61;
  const o2y = Math.floor(t * 2.1) + 37;
  // Открытый фон (до света): облик «его глазами» перекрашивает его по-своему.
  const vw = S.vision > 0 ? visionWave(S) : null;
  if (vw) for (let i = 0, j = 0; i < N; i++, j += 4) BGM[i] = BACK[j] === d[j] && BACK[j + 1] === d[j + 1] && BACK[j + 2] === d[j + 2] ? 1 : 0;
  const warm = D.dusk > 0.01 ? { c: WP.dusk, s: WP.duskShade, k: D.dusk } : D.dawn > 0.01 ? { c: WP.dawn, s: WP.dawnShade, k: D.dawn } : null;
  for (let y = 0; y < H; y++) {
    const floor = y >= HORIZ - 1;
    const wy = (y - HORIZ) * 2;
    const far = clamp01(1 - (y - HORIZ) / (H - HORIZ));
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const j = i * 4;
      let r = d[j];
      let g = d[j + 1];
      let b = d[j + 2];
      const hero = HERO_MASK[i] === 1 ? 1 : 0;
      let shade = 0;
      if (floor && fish) {
        shade = fishShade(fish, x, wy);
        if (shade) {
          const k = shade === 2 ? 1 : 0.55;
          r *= 1 - 0.5 * k;
          g *= 1 - 0.42 * k;
          b *= 1 - 0.22 * k;
        }
      }
      const inVis = vw ? Math.hypot(x + 0.5 - vw.x, y + 0.5 - vw.y) < vw.R + 1 : false;
      if (floor && cK > 0.02 && !shade && !inVis) {
        const v = ct[((wy + o1y) & 127) * 128 + ((x + o1x) & 127)] + ct[((wy + o2y) & 127) * 128 + ((x + o2x) & 127)];
        const step = v > 1.25 ? 2 : v > 0.82 ? 1 : 0;
        if (step) {
          const a = (step === 2 ? 0.2 : 0.09) * cK * (1 - far * 0.7) * (hero ? 0.6 : 1);
          r += (WP.caustic[0] - r) * a;
          g += (WP.caustic[1] - g) * a;
          b += (WP.caustic[2] - b) * a;
        }
      }
      if (D.n > 0.001) {
        const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
        const [nr, ng, nb] = nightOf(L * (hero ? 1.25 : 1));
        // В сумерки ночь наступает не сразу: сначала тёплый свет, синева — к концу.
        const nn = D.dusk > 0.01 || D.dawn > 0.01 ? D.n ** 2.6 : D.n;
        const k = nn * (hero ? 0.78 : 0.92);
        r += (nr - r) * k;
        g += (ng - g) * k;
        b += (nb - b) * k;
      }
      if (warm) {
        // Тёплый свет на светлое, фиолет — в тени; сверху (вода) теплее.
        const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
        const top = y < HORIZ ? 1 - y / HORIZ : 0;
        const kh = warm.k * (0.42 * L + top * top * 0.5) * (hero ? 0.55 : 1);
        const ks = warm.k * 0.4 * (1 - L);
        r += (warm.c[0] - r) * kh + (warm.s[0] - r) * ks;
        g += (warm.c[1] - g) * kh + (warm.s[1] - g) * ks;
        b += (warm.c[2] - b) * kh + (warm.s[2] - b) * ks;
      }
      d[j] = r;
      d[j + 1] = g;
      d[j + 2] = b;
    }
  }
  if (S.vision > 0) visionGrade(px, S);
  if (D.n > 0.15) plankton(px, S, D.n);
}

function visionGrade(px: Px, S: Scene): void {
  const d = px.data;
  const hp = hiddenTex();
  const w = visionWave(S);
  const th = S.wt * 0.05;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const pol = VISION.pol;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dd = Math.hypot(x + 0.5 - w.x, y + 0.5 - w.y);
      if (dd > w.R + 1) continue;
      const j = i * 4;
      if (dd > w.R - 1) {
        // Фронт волны: тонкая ступенчатая кромка, перемежаются два цвета поляризации.
        if (HERO_MASK[i] === 1) continue;
        const c = pol[(Math.floor(Math.atan2(y - w.y, x - w.x) * 9) & 1) + 0];
        d[j] += (c[0] - d[j]) * 0.3;
        d[j + 1] += (c[1] - d[j + 1]) * 0.3;
        d[j + 2] += (c[2] - d[j + 2]) * 0.3;
        continue;
      }
      if (HERO_MASK[i] === 1) continue;
      const r = d[j];
      const g = d[j + 1];
      const b = d[j + 2];
      const L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      const bg = BGM[i] === 1 || HERO_MASK[i] === 2;
      let nr: number;
      let ng: number;
      let nb: number;
      if (y < HORIZ || (bg && y < HORIZ + 3)) {
        // Вода в ультрафиолете + ровные полосы интерференции, медленно поворачиваются.
        nr = VISION.water[0] + L * 95;
        ng = VISION.water[1] + L * 60;
        nb = VISION.water[2] + L * 150;
        const s = Math.sin((x * cs + y * sn) * 0.11 + S.wt * 0.25);
        const band = Math.floor((s + 1) * 2 + bayer(x, y) * 0.25) & 3;
        const c = pol[band];
        nr += (c[0] - nr) * 0.1;
        ng += (c[1] - ng) * 0.1;
        nb += (c[2] - nb) * 0.1;
      } else if (bg) {
        // Песок: проступает скрытый узор.
        nr = VISION.sand[0] * 0.7 + L * 70;
        ng = VISION.sand[1] * 0.7 + L * 45;
        nb = VISION.sand[2] * 0.7 + L * 95;
        const k = hp[i];
        if (k) {
          const c = k === 1 ? pol[1] : k === 2 ? pol[2] : [210, 190, 255];
          const a = k === 1 ? 0.26 : k === 2 ? 0.18 : 0.3;
          nr += (c[0] - nr) * a;
          ng += (c[1] - ng) * a;
          nb += (c[2] - nb) * a;
        }
      } else {
        // Предметы и гости: та же яркость, ультрафиолетовый сдвиг (скрытые полосы
        // они рисуют сами).
        nr = VISION.water[0] + L * 165;
        ng = VISION.water[1] + L * 125;
        nb = VISION.water[2] + L * 190;
      }
      d[j] = nr;
      d[j + 1] = ng;
      d[j + 2] = nb;
    }
}

/** Ночной планктон: редкие голубые искры в воде; сильнее — там, где его потревожили. */
function plankton(px: Px, S: Scene, n: number): void {
  const k = clamp01((n - 0.15) / 0.5);
  const c = NIGHT.plankton;
  const spark = (x: number, y: number, a: number) => {
    if (a <= 0.05) return;
    px.add(x, y, c, a * 0.75);
    if (a > 0.6) {
      px.add(x - 1, y, c, a * 0.22);
      px.add(x + 1, y, c, a * 0.22);
      px.add(x, y - 1, c, a * 0.22);
      px.add(x, y + 1, c, a * 0.22);
    }
  };
  for (let i = 0; i < 44; i++) {
    const f = 0.35 + h3(i, 1, 21) * 0.5;
    const blink = Math.max(0, Math.sin(S.wt * f + h3(i, 2, 21) * 40)) ** 10;
    if (blink < 0.05) continue;
    const x = ((h3(i, 3, 21) * W + S.wt * (0.8 + h3(i, 5, 21))) % W + W) % W;
    const y = h3(i, 4, 21) * (H - 10) + Math.sin(S.wt * 0.2 + i) * 4;
    spark(x, y, blink * k);
  }
  // Потревоженный планктон: удары изнутри, вылет затворки, облачка песка.
  for (const e of S.events) {
    if (e.type !== 'thud' && e.type !== 'doorBurst' && e.type !== 'sandPuff' && e.type !== 'sealStone') continue;
    const age = S.wt - e.wt;
    if (age < 0 || age > 2.6) continue;
    const cx = e.sx ?? e.x;
    const cy = e.sy ?? HORIZ + e.y * 0.5;
    const m = e.type === 'doorBurst' ? 22 : 9;
    for (let q = 0; q < m; q++) {
      const a = h3(q, Math.floor(e.T * 24), 3) * Math.PI * 2;
      const rr = (4 + h3(q, 7, Math.floor(e.T * 24)) * (e.type === 'doorBurst' ? 34 : 16)) * (0.5 + age * 0.4);
      const fade = (1 - age / 2.6) * (0.5 + 0.5 * Math.sin(age * 9 + q));
      spark(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6 - age * 6, fade * k);
    }
  }
}
