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
import { DOOR, H, HORIZ, W, type Scene } from '../engine/state';
import { NIGHT, VISION } from '../palette';
import type { Drawable } from '../engine/stage';
import { clamp01, fbm, h3, sstep, voronoi } from './kit';
import { WP } from './pal';
import { fishNow, fishShade } from './fish';
import { bayer } from './back';
import { REEF_MASK } from './reef';
import { starAt } from './night';

const N = W * H;
const CYCLE = DAY.day + DAY.dusk + DAY.night + DAY.dawn;

// ———————————————————————————— Маска героя и фона ————————————————————————————

const PRE = new Uint8ClampedArray(N * 4);
/** 1 — пиксель героя в этом кадре, 2 — его тень на песке. */
export const HERO_MASK = new Uint8Array(N);
/** Снимок фона (слой 1) этого кадра: где картина совпадает — это открытый фон. */
export const BACK = new Uint8ClampedArray(N * 4);

const BGM = new Uint8Array(N);

/** Пиксели ночных гостей (офиуры, звезда): ночь их гасит слабее — свой цвет читается. */
export const GUEST_MASK = new Uint8Array(N);

/** Снимок после следов на песке (до предметов): следы и вывороченный песок — тоже песок. */
const FLOOR = new Uint8ClampedArray(N * 4);
const FLM = new Uint8Array(N);
/** Первый в props: снимает кадр после следов «Техник», до камней и гостей. */
export function floorSnap(): Drawable {
  return { y: -1e9, draw: (q) => FLOOR.set(q.data) };
}

export function snapBack(px: Px): void {
  BACK.set(px.data);
  GUEST_MASK.fill(0);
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
  /** Ночь 0…1 (свой ход света: сумерки держатся дольше, ночь наступает к концу смены). */
  n: number;
  dusk: number;
  dawn: number;
}

export function dayLight(S: Scene): DayLight {
  const p = (S.T + 4) % CYCLE;
  const d0 = DAY.day;
  const d1 = d0 + DAY.dusk;
  const n1 = d1 + DAY.night;
  // Закат: тёплый свет нарастает ещё днём (последние 10 с), держится и гаснет, когда приходит ночь.
  const dusk = sstep(d0 - 10, d0 + 2, p) * (1 - sstep(d1 - 2, d1 + 5, p));
  // Ночь: синева приходит после заката и уходит в первую половину рассвета.
  const n = p < n1 ? sstep(d1 - 2, d1 + 6, p) : 1 - sstep(n1 + 1, CYCLE - 3, p);
  // Рассвет: розово-золотой, заходит и в первые секунды нового дня (не в самом начале жизни).
  const q = p < 8 && S.T > 50 ? p + CYCLE : p;
  const dawn = sstep(n1 - 1, n1 + 6, q) * (1 - sstep(CYCLE - 1, CYCLE + 8, q));
  return { n, dusk, dawn };
}

// Яркость кадра и её размытие (5×5): разница — «рельеф» (гребни ряби, верхние грани камней
// светлее соседей, щели и тени темнее). Ночью на рельеф ложится лунный блик.
const LUM = new Float32Array(N);
const HPF = new Float32Array(N);
/** Рельеф открытого фона (без предметов): у песка блик не обводит камни ореолом. */
const HPB = new Float32Array(N);
const SAT = new Float64Array((W + 1) * (H + 1));
function relief(d: Uint8ClampedArray, out: Float32Array): void {
  for (let i = 0, j = 0; i < N; i++, j += 4) LUM[i] = (0.3 * d[j] + 0.59 * d[j + 1] + 0.11 * d[j + 2]) / 255;
  const W1 = W + 1;
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += LUM[y * W + x];
      SAT[(y + 1) * W1 + x + 1] = SAT[y * W1 + x + 1] + row;
    }
  }
  const R = 2;
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R);
    const y1 = Math.min(H, y + R + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - R);
      const x1 = Math.min(W, x + R + 1);
      const s = SAT[y1 * W1 + x1] - SAT[y0 * W1 + x1] - SAT[y1 * W1 + x0] + SAT[y0 * W1 + x0];
      out[y * W + x] = LUM[y * W + x] - s / ((y1 - y0) * (x1 - x0));
    }
  }
}

/** Цвет воды по высоте (0 — поверхность, 1 — у горизонта) из четырёх тонов «сверху вниз». */
function skyAt(T: readonly (readonly number[])[], t: number): [number, number, number] {
  // Тона лежат от тёмного (низ) к светлому (поверхность).
  const f = clamp01(1 - t) * 3;
  const i = Math.min(2, Math.floor(f));
  const k = f - i;
  const a = T[i];
  const b = T[i + 1];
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
  const lit = D.dusk > 0.01 || D.dawn > 0.01 || D.n > 0.01;
  if (vw || lit) for (let i = 0, j = 0; i < N; i++, j += 4) BGM[i] = BACK[j] === d[j] && BACK[j + 1] === d[j + 1] && BACK[j + 2] === d[j + 2] ? 1 : 0;
  if (vw) for (let i = 0, j = 0; i < N; i++, j += 4) FLM[i] = !BGM[i] && FLOOR[j] === d[j] && FLOOR[j + 1] === d[j + 1] && FLOOR[j + 2] === d[j + 2] ? 1 : 0;
  if (lit || vw) relief(BACK, HPB);
  if (lit) relief(d, HPF);
  // Тёплая смена: закат или рассвет (на рассвете ещё есть остаток ночи — он ложится поверх).
  const warm =
    D.dusk >= D.dawn
      ? { k: D.dusk, sky: WP.duskSky, lit: WP.duskLit, sh: WP.duskShade, glow: WP.duskSky[3] }
      : { k: D.dawn, sky: WP.dawnSky, lit: WP.dawnLit, sh: WP.dawnShade, glow: WP.dawnSky[3] };
  for (let y = 0; y < H; y++) {
    const floor = y >= HORIZ - 1;
    const wy = (y - HORIZ) * 2;
    const far = clamp01(1 - (y - HORIZ) / (H - HORIZ));
    const ty = clamp01(y / HORIZ);
    const sky = warm.k > 0.01 ? skyAt(warm.sky, ty) : null;
    const dark = warm.k > 0.01 ? skyAt(warm.sky, Math.min(1, ty + 0.45)) : null;
    const farTone = warm.k > 0.01 ? skyAt(warm.sky, 0.74) : null;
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
        // Полутень — через пиксель (Байер), чтобы край был мягким, но ступенчатым.
        if (shade === 1 && bayer(x, y) < 0.5) shade = 0;
        if (shade) {
          // Песок в тени холодеет: красное гаснет сильнее синего.
          const k = shade === 3 ? 1 : shade === 2 ? 0.72 : 0.42;
          r *= 1 - 0.52 * k;
          g *= 1 - 0.42 * k;
          b *= 1 - 0.2 * k;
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
      if (!lit) {
        d[j] = r;
        d[j + 1] = g;
        d[j + 2] = b;
        continue;
      }
      const L = LUM[i];
      const hp = BGM[i] ? HPB[i] : HPF[i];
      // Риф ниже линии горизонта — тоже «вода» (его основания стоят на дальнем песке): без шва.
      const water = (y < HORIZ || (BGM[i] === 1 && REEF_MASK[i] > 0)) && !hero;
      const r0 = r;
      const g0 = g;
      const b0 = b;
      if (warm.k > 0.01 && sky && dark && farTone) {
        let tr: number;
        let tg: number;
        let tb: number;
        if (water) {
          // Вода окрашена светом сверху: у поверхности горит, ниже — малина и слива.
          // Тёмное (риф, стая) уходит в тон глубже; лучи и блики — ярче.
          const br = Math.min(1.5, Math.max(0.35, (L / 0.42) ** 0.9));
          const dk = sstep(0.42, 0.18, L);
          tr = (sky[0] + (dark[0] - sky[0]) * dk) * br;
          tg = (sky[1] + (dark[1] - sky[1]) * dk) * br;
          tb = (sky[2] + (dark[2] - sky[2]) * dk) * br;
        } else {
          // Песок и предметы: тёплый отсвет на освещённом, фиолет — в тенях и щелях.
          const s = clamp01(-hp * 8 + (0.42 - L) * 2) * 0.85;
          const m0 = warm.lit;
          const m1 = warm.sh;
          tr = r0 * (m0[0] + (m1[0] - m0[0]) * s);
          tg = g0 * (m0[1] + (m1[1] - m0[1]) * s);
          tb = b0 * (m0[2] + (m1[2] - m0[2]) * s);
          // Низкое солнце цепляет гребни ряби и верхние грани — тёплым бликом.
          if (hp > 0.03 && !hero) {
            const a = hp > 0.06 ? 0.32 : 0.16;
            tr += (warm.glow[0] - tr) * a;
            tg += (warm.glow[1] - tg) * a;
            tb += (warm.glow[2] - tb) * a;
          }
          // Дальний песок у горизонта подхватывает цвет воды.
          const fa = far ** 2.2 * 0.6;
          tr += (farTone[0] * 0.85 - tr) * fa;
          tg += (farTone[1] * 0.85 - tg) * fa;
          tb += (farTone[2] * 0.85 - tb) * fa;
        }
        const k = warm.k * (hero ? 0.4 : 1);
        r += (tr - r) * k;
        g += (tg - g) * k;
        b += (tb - b) * k;
      }
      if (D.n > 0.01) {
        let tr: number;
        let tg: number;
        let tb: number;
        if (water) {
          // Вода: тёмно-синяя у поверхности, почти чёрная внизу; на самом верху — лунная рябь.
          const fv = 1 - 0.6 * ty ** 1.3;
          const m = WP.nightWater;
          tr = r0 * m[0] * fv;
          tg = g0 * m[1] * fv;
          tb = b0 * m[2] * fv;
          if (y < 10) {
            const w = Math.sin(x * 0.21 + Math.sin(x * 0.05 + S.wt * 0.4) * 3 + y * 1.3 + S.wt * 0.7);
            const a = w > 0.82 - (10 - y) * 0.012 ? 0.22 * (1 - y / 10) : 0;
            tr += (WP.moon[0] - tr) * a;
            tg += (WP.moon[1] - tg) * a;
            tb += (WP.moon[2] - tb) * a;
          }
        } else {
          const m = hero ? WP.nightHero : WP.nightSand;
          // Рельеф усилен (ночью свет только сверху), дальний песок темнее.
          // Глубина ночи: даль подсвечена луной сквозь толщу, ближе к зрителю — темнее;
          // вал у норы чуть светлее — дом читается.
          const ddx = x + 0.5 - DOOR.x;
          const ddy = (y + 0.5 - (HORIZ + DOOR.y * 0.5)) * 2;
          const home = Math.max(0, 1 - Math.hypot(ddx, ddy) / (DOOR.r * 2.6));
          // Лунные пятна: свет пробивается сквозь рябь поверхности не везде — светлые лужи
          // медленно плывут по дну, между ними песок уходит в темноту.
          // Форма пятна — шум со сдвигом по другому шуму: округлые неровные края без
          // прямых участков; переход — ступенями Байера, а не ровной полосой.
          const wx0 = x + t * 2.4 + (fbm(x * 0.9, wy - t, 34, 73) - 0.5) * 30;
          const wy0 = wy - t * 1.4 + (fbm(x + t, wy * 0.9, 34, 74) - 0.5) * 30;
          const pm = fbm(wx0, wy0, 52, 71);
          let pool = hero ? 0.5 : sstep(0.46, 0.63, pm);
          if (!hero) {
            const q = pool * 3;
            const b0 = Math.floor(q);
            pool = (b0 + (bayer(x, y) < q - b0 ? 1 : 0)) / 3;
          }
          const c =
            Math.max(0.45, 1 + hp * 2.6) *
            (0.5 + 0.5 * far ** 0.7) *
            (0.78 + 0.42 * pool) *
            (1 + home * 0.35) *
            (hero ? 1.15 : 1);
          tr = r0 * m[0] * c;
          tg = g0 * m[1] * c;
          tb = b0 * m[2] * c;
          // Тени и щели — густое индиго.
          const s = clamp01(-hp * 8 + (0.4 - L) * 1.5);
          tr *= 1 + (WP.indigo[0] - 1) * s;
          tg *= 1 + (WP.indigo[1] - 1) * s;
          // Лунная каустика — тонкие извилистые нити только внутри пятен: края ячеек,
          // изогнутые сдвигом по шуму, медленно текут; холоднее и реже, чем днём.
          if (floor && !hero && !GUEST_MASK[i] && pool > 0.5) {
            const qx = x + t * 1.1 + (fbm(x, wy + t * 1.5, 26, 81) - 0.5) * 26;
            const qy = wy - t * 0.7 + (fbm(x + t * 1.5, wy, 26, 82) - 0.5) * 26;
            const v = voronoi(qx, qy, 44, 19);
            const e = v.d2 - v.d1;
            if (e < 0.075) {
              const a = (e < 0.04 && pool > 0.9 ? 0.3 : 0.15) * (1 - far * 0.5);
              tr += (WP.moon[0] - tr) * a;
              tg += (WP.moon[1] - tg) * a;
              tb += (WP.moon[2] - tb) * a;
            }
          }
          // Лунный блик на гребнях ряби и верхних гранях камней — двумя ступенями; в пятнах ярче.
          if (hp > 0.035) {
            const a = (hp > 0.07 ? 0.5 : 0.26) * (hero ? 0.6 : 0.35 + 0.65 * pool) * (1 - far * 0.5);
            tr += (WP.moon[0] - tr) * a;
            tg += (WP.moon[1] - tg) * a;
            tb += (WP.moon[2] - tb) * a;
          }
        }
        const k = D.n * (hero ? 0.85 : GUEST_MASK[i] ? 0.5 : 1);
        r += (tr - r) * k;
        g += (tg - g) * k;
        b += (tb - b) * k;
      }
      d[j] = r;
      d[j + 1] = g;
      d[j + 2] = b;
    }
  }
  if (S.vision > 0) visionGrade(px, S);
  trackMotion(S);
  if (D.n > 0.08) plankton(px, S, D.n);
}

// Облик «его глазами»: у рака-богомола 12–16 цветовых каналов, ультрафиолет и круговая
// поляризация. Не фильтр поверх кадра, а другой мир: вода — ультрамарин с полосами
// поляризации, риф светится флуоресценцией (кораллы под синим светом правда светятся
// зелёным), песок — сиреневый с проступающими узорами, предметы — «морское стекло» со
// своими скрытыми полосами. Планы и горизонт держатся: у каждого свой ряд тонов.
const VR = {
  water: ['#0a1040', '#13286c', '#1c4894', '#2a74b4', '#4aa8cc'].map(hxv),
  reef: ['#120a2e', '#22164c', '#33246a', '#48388a'].map(hxv),
  fluo: ['#2ec89a', '#7cf07a', '#c8ff8a'].map(hxv),
  sand: ['#1e1238', '#342558', '#4e3c78', '#6c5894', '#9580b0'].map(hxv),
  obj: ['#0e1626', '#243a4c', '#46687a', '#7ca2a6', '#c6e6dc'].map(hxv),
  objWarm: ['#1a0e2a', '#3c1c52', '#74388a', '#bc66c0', '#ffc4f2'].map(hxv),
  objGreen: ['#0c2224', '#145040', '#2a9a6a', '#6ae08a', '#d0ffb0'].map(hxv),
  spot: hxv('#8ef0ff'),
  spotRim: hxv('#ff6ad2'),
  line: hxv('#d6ff6a'),
  speck: hxv('#ffb0f0'),
};
function hxv(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Ряд тонов по t 0…1 — ступенями, на стыке узкая полоса Байера. */
function rampV(T: [number, number, number][], t: number, x: number, y: number): [number, number, number] {
  const f = clamp01(t) * (T.length - 1);
  let i = Math.floor(f);
  const k = f - i;
  if (k > 0.62 || (k > 0.38 && bayer(x, y) < (k - 0.38) / 0.24)) i++;
  return T[Math.min(T.length - 1, i)];
}

const LB = (i: number) => (0.3 * BACK[i * 4] + 0.59 * BACK[i * 4 + 1] + 0.11 * BACK[i * 4 + 2]) / 255;

function visionGrade(px: Px, S: Scene): void {
  const d = px.data;
  const hp = hiddenTex();
  const w = visionWave(S);
  const th = S.wt * 0.06;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const pol = VISION.pol;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dd = Math.hypot(x + 0.5 - w.x, y + 0.5 - w.y);
      if (dd > w.R + 1) continue;
      const j = i * 4;
      if (HERO_MASK[i] === 1) continue;
      if (dd > w.R - 1.5) {
        // Фронт волны: тонкая кромка, чередуются цвета поляризации.
        const c = pol[Math.floor(Math.atan2(y - w.y, x - w.x) * 9) & 3];
        d[j] += (c[0] - d[j]) * 0.45;
        d[j + 1] += (c[1] - d[j + 1]) * 0.45;
        d[j + 2] += (c[2] - d[j + 2]) * 0.45;
        continue;
      }
      const r = d[j];
      const g = d[j + 1];
      const b = d[j + 2];
      let L = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      // Следы на песке (вывороченный песок, борозды) — это песок, а не предмет: его глазами
      // они видны слабо, иначе светлый песок вокруг норы загорается кольцом.
      const mark = FLM[i] === 1 && HERO_MASK[i] !== 1;
      if (mark) L = LB(i) + (L - LB(i)) * 0.3;
      const bg = BGM[i] === 1 || HERO_MASK[i] === 2 || mark;
      const reef = bg ? REEF_MASK[i] : 0;
      let c: [number, number, number];
      if (reef) {
        // Риф: тёмный силуэт, освещённые грани и кромки флуоресцируют (дальше — слабее).
        const t = clamp01((L - 0.18) / 0.32);
        c = rampV(VR.reef, t * 0.9, x, y);
        const relief = HPB[i];
        const glow = relief > 0.035 && t > 0.3 ? (t > 0.6 ? 2 : 1) : 0;
        if (glow) {
          const f = VR.fluo[Math.min(2, glow - 1 + (reef === 3 ? 1 : 0))];
          const a = (reef === 1 ? 0.22 : reef === 2 ? 0.4 : 0.6) * (glow === 2 ? 1 : 0.65);
          c = [c[0] + (f[0] - c[0]) * a, c[1] + (f[1] - c[1]) * a, c[2] + (f[2] - c[2]) * a];
        }
        // Дымка: дальний план тонет в ультрамарине воды.
        const wv = rampV(VR.water, 0.35, x, y);
        const hz = reef === 1 ? 0.45 : reef === 2 ? 0.2 : 0;
        c = [c[0] + (wv[0] - c[0]) * hz, c[1] + (wv[1] - c[1]) * hz, c[2] + (wv[2] - c[2]) * hz];
      } else if (bg && y < HORIZ) {
        // Вода: ультрамарин по светлоте (лучи — светлее), полосы поляризации медленно поворачиваются.
        c = rampV(VR.water, (L - 0.2) / 0.45, x, y);
        const s = Math.sin((x * cs + y * sn) * 0.075 + S.wt * 0.18);
        const band = Math.floor((s + 1) * 2 + (bayer(x, y) - 0.5) * 0.3);
        const pc = pol[band & 3];
        const a = 0.16 + 0.08 * (1 - y / HORIZ);
        c = [c[0] + (pc[0] - c[0]) * a, c[1] + (pc[1] - c[1]) * a, c[2] + (pc[2] - c[2]) * a];
      } else if (bg) {
        // Песок: сиреневый, рябь сохраняется; даль уходит в воду; проступают скрытые узоры.
        const far = clamp01(1 - (y - HORIZ) / (H - HORIZ));
        c = rampV(VR.sand, (L - 0.42) / 0.45, x, y);
        const k = hp[i];
        if (k) {
          const pc = k === 1 ? VR.spot : k === 2 ? VR.line : VR.speck;
          const a = (k === 1 ? 0.5 : k === 2 ? 0.42 : 0.55) * (1 - far * 0.6);
          c = [c[0] + (pc[0] - c[0]) * a, c[1] + (pc[1] - c[1]) * a, c[2] + (pc[2] - c[2]) * a];
        }
        const hz = far ** 3 * 0.85;
        const wv = rampV(VR.water, 0.3, x, y);
        c = [c[0] + (wv[0] - c[0]) * hz, c[1] + (wv[1] - c[1]) * hz, c[2] + (wv[2] - c[2]) * hz];
      } else {
        // Предметы и гости: «морское стекло» по светлоте; свои скрытые полосы они рисуют сами
        // (светлое в них становится светящимся).
        // Оттенок исходного цвета выбирает ряд: холодное — стекло, сливовое — пурпур,
        // зелёное (водоросли, пропластки) — флуоресцентная зелень.
        const T = r > b + 10 ? VR.objWarm : g > r + 8 && g > b ? VR.objGreen : VR.obj;
        c = rampV(T, (L - 0.12) / 0.78, x, y);
      }
      d[j] = c[0];
      d[j + 1] = c[1];
      d[j + 2] = c[2];
    }
}

/** Ночной планктон: редкие голубые искры в воде; сильнее — там, где его потревожили. */
/** След движения ночью: где шевелился герой (точки тела), отсюда планктон вспыхивает. */
const TRAIL: { wt: number; x: number; y: number; s: number }[] = [];
let trailWt = -1;
function trackMotion(S: Scene): void {
  if (S.wt < trailWt) TRAIL.length = 0;
  if (S.wt === trailWt) return;
  trailWt = S.wt;
  const P = S.pts;
  if (!P) return;
  for (const name of ['clubL', 'clubR', 'telson', 'tail', 'head'] as const) {
    const p = P[name];
    if (!p) continue;
    // Сравниваем с последней записью этой точки: вспыхивает, только если она сдвинулась.
    let last: { x: number; y: number } | null = null;
    for (let k = TRAIL.length - 1; k >= 0 && k >= TRAIL.length - 40; k--)
      if (TRAIL[k].s === name.length) {
        last = TRAIL[k];
        break;
      }
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1.2) continue;
    TRAIL.push({ wt: S.wt, x: p.x, y: p.y, s: name.length });
  }
  while (TRAIL.length && S.wt - TRAIL[0].wt > 3.2) TRAIL.shift();
}

const SPK = new Uint8Array(W * H);
function plankton(px: Px, S: Scene, n: number): void {
  const k = clamp01((n - 0.08) / 0.45);
  const c = NIGHT.plankton;
  // Каждая искра — отдельная точка в 1 пикс, не ярче 0,6; на занятый пиксель (и вплотную
  // к нему) вторая не ложится — облако остаётся россыпью, а не комом. Крест — только у
  // редких крупных (по хешу места).
  SPK.fill(0);
  const spark = (x: number, y: number, a: number, cap = 0.6) => {
    if (a <= 0.05) return;
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || iy < 1 || ix >= W - 1 || iy >= H - 1) return;
    const i = iy * W + ix;
    if (SPK[i] || SPK[i - 1] || SPK[i + 1] || SPK[i - W] || SPK[i + W]) return;
    SPK[i] = 1;
    const v = Math.min(cap, a * 0.6);
    px.add(ix, iy, c, v);
    if (v > 0.45 && h3(ix, iy, 88) < 0.12) {
      const g = v * 0.3;
      px.add(ix - 1, iy, c, g);
      px.add(ix + 1, iy, c, g);
      px.add(ix, iy - 1, c, g);
      px.add(ix, iy + 1, c, g);
    }
  };
  // Ровный фон: искры вспыхивают быстро и гаснут медленно (около двух секунд), не все циклы.
  for (let i = 0; i < 170; i++) {
    const per = 3 + h3(i, 1, 21) * 5;
    const ph = S.wt / per + h3(i, 2, 21) * 7;
    const cyc = Math.floor(ph);
    if (h3(i, cyc, 22) > 0.6) continue;
    const f = ph - cyc;
    const a = f < 0.03 ? f / 0.03 : (1 - (f - 0.03) / 0.5) ** 2 * (f < 0.53 ? 1 : 0);
    if (a < 0.05) continue;
    const x = ((h3(i, 3 + cyc, 21) * W + S.wt * (0.8 + h3(i, 5, 21))) % W + W) % W;
    const y = h3(i, 4 + cyc, 21) * (H - 10) + Math.sin(S.wt * 0.2 + i) * 4;
    spark(x, y, a * k * (0.7 + 0.5 * h3(i, 6, 21)));
  }
  // Потревоженный планктон: удары изнутри, вылет затворки, облачка песка — облако искр
  // расходится, всплывает и медленно гаснет; каждая искра мерцает по-своему.
  for (const e of S.events) {
    if (e.type !== 'thud' && e.type !== 'doorBurst' && e.type !== 'sandPuff' && e.type !== 'sealStone' && e.type !== 'sandThrow' && e.type !== 'land' && e.type !== 'stoneDrop') continue;
    const age = S.wt - e.wt;
    const life = 3.6;
    if (age < 0 || age > life) continue;
    const cx = e.sx ?? e.x;
    const cy = e.sy ?? HORIZ + e.y * 0.5;
    const big = e.type === 'doorBurst';
    const m = big ? 18 : 6;
    const seed = Math.floor(e.T * 24);
    for (let q = 0; q < m; q++) {
      const a = h3(q, seed, 3) * Math.PI * 2;
      const sp = 0.4 + h3(q, 7, seed);
      const rr = (5 + sp * (big ? 30 : 16)) * (1 - Math.exp(-age * 1.6));
      const fade = (1 - age / life) ** 1.5 * (0.65 + 0.35 * Math.sin(age * (5 + sp * 4) + q));
      spark(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.55 - age * (3 + sp * 3), fade * k);
    }
  }
  // У входа норы планктона гуще: вода здесь всё время в движении.
  const [dx, dy] = [DOOR.x, HORIZ + DOOR.y * 0.5];
  for (let i = 0; i < 26; i++) {
    const per = 2.2 + h3(i, 1, 23) * 3;
    const ph = S.wt / per + h3(i, 2, 23) * 5;
    const cyc = Math.floor(ph);
    if (h3(i, cyc, 24) > 0.7) continue;
    const f = ph - cyc;
    const a = f < 0.04 ? f / 0.04 : (1 - (f - 0.04) / 0.6) ** 2 * (f < 0.64 ? 1 : 0);
    const ang = h3(i, cyc, 25) * Math.PI * 2;
    const rr = DOOR.r * (0.8 + h3(i, cyc, 26) * 1.6);
    spark(dx + Math.cos(ang) * rr, dy + Math.sin(ang) * rr * 0.5 - f * 5, a * k * 0.7);
  }
  // Он дышит за затворкой: из щелей между камнями толчками выходит ток воды — цепочка
  // искр поднимается и гаснет. Ритм — вдох-выдох жабр, около трёх секунд.
  if (S.world.seal.length > 0) {
    const per = 3.1;
    const cyc = Math.floor(S.wt / per);
    for (let c = cyc - 1; c <= cyc; c++) {
      const t0 = c * per;
      for (let g = 0; g < 3; g++) {
        const ga = (g / 3) * Math.PI * 2 + h3(c, g, 27) * 1.2;
        const gx = dx + Math.cos(ga) * DOOR.r * 0.55;
        const gy = dy + Math.sin(ga) * DOOR.r * 0.27;
        for (let q = 0; q < 4; q++) {
          const age = S.wt - t0 - q * 0.22 - g * 0.3;
          if (age < 0 || age > 2.4) continue;
          const fade = (1 - age / 2.4) ** 2 * (0.75 + 0.25 * Math.sin(age * 9 + q));
          spark(gx + Math.sin(age * 2 + q + g) * 2 + age * 2, gy - age * 9 - q * 1.5, fade * k * 0.85);
        }
      }
    }
  }
  // Биолюминесценция под ползущими: где краб ставит ноги и где звезда тянет лучи по
  // песку, планктон вспыхивает голубыми точками и гаснет примерно за секунду.
  // Точки привязаны к месту на дне (шаг по пути), поэтому след остаётся позади.
  for (const pr of S.world.prey) {
    if (pr.kind === 'clam' || (pr.mode !== 'flee' && pr.mode !== 'crawl') || pr.speed <= 0) continue;
    const ddx = pr.x - pr.tx;
    const ddy = pr.y - pr.ty;
    const rest = Math.hypot(ddx, ddy);
    if (rest < 0.5) continue;
    const ux = ddx / rest;
    const uy = ddy / rest;
    // След начинается от хвоста (у улитки тело длинное), живёт около секунды.
    const off = pr.kind === 'crab' ? 3 : 10;
    const life = pr.kind === 'crab' ? 1.1 : 1.5;
    const step = 1;
    const k0 = Math.ceil((rest + off) / step);
    for (let j = 0; j < 14; j++) {
      const sk = (k0 + j) * step;
      const age = (sk - rest - off) / pr.speed;
      if (age > life) break;
      const side = (k0 + j) % 2 === 0 ? 1 : -1;
      const sw = pr.kind === 'crab' ? 2.6 : 1.1;
      const bx = pr.tx + ux * sk - uy * side * sw;
      const by = pr.ty + uy * sk + ux * side * sw;
      const fade = (1 - age / life) ** 0.7 * (0.8 + 0.2 * Math.sin(age * 11 + j));
      spark(bx, HORIZ + by * 0.5 + 1, fade * k * 1.6, 0.85);
      if (h3(k0 + j, pr.id, 41) < 0.7) spark(bx + (h3(k0 + j, 3, 41) - 0.5) * 4, HORIZ + by * 0.5 + (h3(k0 + j, 4, 41) - 0.5) * 2, fade * k * 1.2, 0.75);
    }
  }
  {
    const p = (S.T + 4) % CYCLE;
    const st = starAt(p);
    const was = starAt(p - 0.6);
    if (st && was && Math.hypot(st.x - was.x, st.y - was.y) > 0.15) {
      const sx = st.x;
      const sy = HORIZ + st.y * 0.5 - 0.7;
      // Кончики лучей переступают по очереди: у того, что опустился, — вспышка.
      for (let a = 0; a < 5; a++) {
        const per = 1.3;
        const ph = S.wt / per + a * 0.37;
        const f = ph - Math.floor(ph);
        if (f > 0.85) continue;
        const fade = (1 - f / 0.85) ** 1.5;
        const ang = st.yaw + a * 0.4 * Math.PI;
        const rr = 8.2 + f * 1.5;
        spark(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr * 0.62, fade * k * 1.6, 0.85);
      }
      // Позади — полоса гаснущих точек по пройденному пути.
      const dx = st.x - was.x;
      const dy = st.y - was.y;
      const dl = Math.hypot(dx, dy);
      for (let j = 0; j < 6; j++) {
        const back = 8 + j * 1.6;
        const age = j / 5;
        const fade = (1 - age) ** 1.4 * (0.7 + 0.3 * Math.sin(S.wt * 5 + j * 2));
        const off = (h3(j, Math.floor(p * 2), 42) - 0.5) * 6;
        spark(sx - (dx / dl) * back + (dy / dl) * off, sy - (dy / dl) * back * 0.5 + 2, fade * k * 1.4, 0.8);
      }
    }
  }
  // Где прошёл герой — вспышки вдоль следа, гаснут за три секунды.
  for (let t = 0; t < TRAIL.length; t++) {
    const p = TRAIL[t];
    const age = S.wt - p.wt;
    const sd = Math.floor(p.wt * 24) * 7 + p.s;
    for (let q = 0; q < 1; q++) {
      if (h3(sd, q, 30) < 0.4) continue;
      const ox = (h3(sd, q, 31) - 0.5) * 9;
      const oy = (h3(sd, q, 32) - 0.5) * 4 - age * 2;
      const fade = (1 - age / 3.2) ** 2 * (0.7 + 0.3 * Math.sin(age * 7 + q * 2));
      spark(p.x + ox, p.y + oy, fade * k);
    }
  }
}
