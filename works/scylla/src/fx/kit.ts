// «Техники» — общий набор: палитра отклика, шум, полёт в воде, клубы мути, осколки, кольца,
// линза (сдвиг пикселей уже нарисованной картины). Приёмы — по эталону боссов 12–14
// (coco-instruments f14-boss-fx.ts: puffImg, chipImg, fly/drag, ring; f12-boss-fx.ts: spray,
// shards): частица не копит состояние по кадрам — её место считается формулой от зерна и
// возраста, поэтому стоп-кадр, лист и живая картина рисуют одно и то же.

import { Px, mix, rgb, type RGBA } from '../engine/px';
import { CAM_SE, H, W } from '../engine/state';
import { hash } from '../engine/track';
import { SEA } from '../palette';

export const CE = Math.sqrt(1 - CAM_SE * CAM_SE);
export const TAU = Math.PI * 2;
export const k01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const eOut = (u: number) => 1 - (1 - u) * (1 - u);
export const eOut3 = (u: number) => 1 - (1 - u) ** 3;
export const eIn = (u: number) => u * u;

/** Шум 0…1 по номеру частицы i, каналу c и зерну события s (только hash из track.ts). */
export const hz = (s: number, i: number, c: number) => hash(i * 7.31 + c * 1013.7, s);

// ---- Палитра отклика (свои цвета роли: 4 ступени, тень — сдвиг к фиолетовому) ----------

/** Муть песка в воде: светлее дна, в тени — сизо-фиолетовая, а не серая. */
export const MURK: [RGBA, RGBA, RGBA, RGBA] = [rgb('#6f6a94'), rgb('#a89a9c'), rgb('#d9c8a6'), rgb('#f6ead0')];
/** Зёрна песка в полёте (крупнее и плотнее мути). */
export const GRAIN: [RGBA, RGBA, RGBA, RGBA] = [SEA.sand[0], SEA.sand[1], SEA.sand[2], SEA.sand[3]];
/** Воздух/пар в воде: кромка пузыря серебрится (полное внутреннее отражение). */
export const BUB = {
  rim: rgb('#e6fbff'),
  rimDim: rgb('#9fdde4'),
  shade: rgb('#0f4a5c'),
  hi: rgb('#ffffff'),
};
/** Свет схлопывания: тёплая белизна (слабая, ≤ 32 %). */
export const FLASH: RGBA = rgb('#fff1d6');
/** Мякоть добычи в крошках. */
export const FLESH: [RGBA, RGBA, RGBA, RGBA] = [rgb('#7a3a4a'), rgb('#c4707a'), rgb('#f0aeaa'), rgb('#ffe0d4')];
/** Осколки раковин по виду добычи. */
export const SHARD: Record<string, [RGBA, RGBA, RGBA, RGBA]> = {
  snail: [rgb('#3e2238'), rgb('#8e5a5c'), rgb('#dba27a'), rgb('#fff0d8')],
  clam: [SEA.shell[0], SEA.shell[1], SEA.shell[2], SEA.shell[3]],
  crab: [rgb('#4a2a3a'), rgb('#9a4a4a'), rgb('#e08a6a'), rgb('#ffd0b0')],
};
export const shardPal = (kind?: string) => SHARD[kind ?? 'snail'] ?? SHARD.snail;

/** Прозрачность ступенями (без мыла): 0, ⅓, ⅔, 1. */
export const stepA = (a: number) => (a < 0.17 ? 0 : a < 0.5 ? 0.34 : a < 0.83 ? 0.67 : 1);

/** Порядковый дизеринг 4×4: порог пикселя. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

/** Пиксель «дизерингом»: ставится целиком, если доля a выше порога клетки. */
export function ditherSet(px: Px, x: number, y: number, c: RGBA, a: number): void {
  x = Math.floor(x);
  y = Math.floor(y);
  if (a >= 1 || a > bayer(x, y)) px.set(x, y, c);
}

// ---- Полёт в воде -----------------------------------------------------------------------

export interface WaterFly {
  /** Пройдено по песку, пикс. */
  d: number;
  /** Высота над песком, пикс мира. */
  z: number;
  /** Лежит на песке. */
  down: boolean;
  /** Когда лёг (возраст), иначе −1. */
  tl: number;
}

/**
 * Полёт частицы в воде: вязкое сопротивление k (1/с), тонет с ускорением g (пикс/с²) до
 * скорости g/k. Путь гаснет, подъём гаснет, дальше — медленное оседание. Всё — от возраста.
 */
export function waterFly(t: number, v: number, vz: number, z0: number, k: number, g: number): WaterFly {
  const pos = (tt: number) => {
    const e = 1 - Math.exp(-k * tt);
    return { d: (v / k) * e, z: z0 + ((vz + g / k) / k) * e - (g / k) * tt };
  };
  const p = pos(t);
  if (p.z > 0) return { d: p.d, z: p.z, down: false, tl: -1 };
  // Когда коснулся песка: делением отрезка (z монотонно падает после вершины).
  let lo = 0;
  let hi = t;
  const top = Math.max(0, Math.log((vz + g / k) / (g / k)) / k);
  if (pos(top).z > 0) lo = top;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (pos(m).z > 0) lo = m;
    else hi = m;
  }
  return { d: pos(hi).d, z: 0, down: true, tl: hi };
}

// ---- Клубы мути -------------------------------------------------------------------------

const puffCache = new Map<number, Px>();

/**
 * Клуб мути радиуса r (1…14), вариант v: три доли — край рваный, не циркульный; тень снизу,
 * основа, свет сверху-слева (эталон: puffImg f14-boss-fx.ts 867).
 */
export function puffImg(r: number, v: number, pal = MURK): Px {
  const R = Math.max(1, Math.min(14, Math.round(r)));
  const key = R * 8 + (v & 7) + (pal === MURK ? 0 : 1000);
  let p = puffCache.get(key);
  if (p) return p;
  const s = 2 * R + 5;
  p = new Px(s, s);
  const c = R + 2.5;
  const rot = (v & 7) * 0.785 + 0.4;
  const lobes: [number, number, number][] = [
    [0, 0, R],
    [Math.cos(rot) * R * 0.5, Math.sin(rot) * R * 0.32, R * 0.62],
    [Math.cos(rot + 2.4) * R * 0.52, Math.sin(rot + 2.4) * R * 0.3, R * 0.56],
  ];
  if (R === 2) {
    // Маленький клуб — приплюснутый комок 5×3 (круг радиуса 2 растрируется «ромбом-искрой»).
    p = new Px(5, 4);
    for (const [x, y, t] of [[1, 0, 3], [2, 0, 3], [3, 0, 2], [0, 1, 3], [1, 1, 3], [2, 1, 2], [3, 1, 2], [4, 1, 2], [1, 2, 1], [2, 2, 1], [3, 2, 1]] as const)
      p.set(x, y + 1, pal[t]);
    puffCache.set(key, p);
    return p;
  }
  if (R <= 1) {
    // Крошечный клуб — комок 2×2: свет сверху-слева, тень снизу (не «плюсик»-искра).
    p = new Px(4, 4);
    p.set(1, 1, pal[3]);
    p.set(2, 1, pal[2]);
    p.set(1, 2, pal[2]);
    p.set(2, 2, pal[1]);
    puffCache.set(key, p);
    return p;
  }
  // Клуб-«цветная капуста»: тело внизу приплюснуто, сверху — бугры; каждый бугор освещён
  // сверху-слева сам (свет на каждой шапке), низ клуба в тени, край — дизеринг (бугристый).
  const nb = 4 + (v % 3);
  const parts: [number, number, number][] = [[0, R * 0.18, R * 0.86]];
  for (let j = 0; j < nb; j++) {
    const an = -Math.PI + ((j + 0.5) / nb) * Math.PI + (hash(j * 3.1 + v * 7.7, R) - 0.5) * 0.5;
    const rr = R * (0.38 + 0.2 * hash(j * 5.3 + v, R + 1));
    parts.push([Math.cos(an) * R * 0.52, Math.sin(an) * R * 0.5 + R * 0.05, rr]);
  }
  void lobes;
  // Спереди — нижние: порядок «назад → вперёд» по высоте центра, тело клуба — самое переднее.
  const order = parts.map((q, i) => [q[1], i] as const).sort((A, B) => A[0] - B[0]).map((q) => q[1]);
  order.splice(order.indexOf(0), 1);
  order.push(0);
  const own = (x: number, y: number) => {
    let o = -1;
    for (const i of order) {
      const [ox, oy, rr] = parts[i];
      if ((x + 0.5 - c - ox) ** 2 + ((y + 0.5 - c - oy) * 1.15) ** 2 <= rr * rr) o = i;
    }
    return o;
  };
  const ow = new Int8Array(s * s).fill(-1);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) ow[y * s + x] = own(x, y);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= s || y >= s ? -1 : ow[y * s + x]);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const o = at(x, y);
      if (o < 0) continue;
      const [ox, oy, rr] = parts[o];
      const l = ((x + 0.5 - c - ox) * -0.6 + (y + 0.5 - c - oy) * -0.8) / rr;
      const g = ((x + 0.5 - c) * -0.5 + (y + 0.5 - c) * -0.86) / R;
      let t = l > 0.42 ? 3 : l > -0.3 ? 2 : 1;
      if (g < -0.55 || at(x, y + 2) < 0) t = Math.min(t, 1);
      // Складка: над пикселем другой, передний бугор — тень под его краем.
      const up = at(x, y - 1);
      if (up >= 0 && up !== o && order.indexOf(up) > order.indexOf(o)) t = Math.min(t, 1);
      const edge = at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0 || at(x, y + 1) < 0;
      const col = pal[t];
      p.set(x, y, [col[0], col[1], col[2], edge && R >= 4 ? 128 : 255]);
    }
  puffCache.set(key, p);
  return p;
}

/**
 * Наложить клуб с прозрачностью ступенями: ⅓, ⅔ или целиком (без мыла — три уровня, как
 * разрешает правило; дизеринг на мути читался решёткой).
 */
export function blitPuff(px: Px, im: Px, x: number, y: number, a: number): void {
  const al = stepA(a);
  if (al <= 0) return;
  x = Math.round(x);
  y = Math.round(y);
  const d = im.data;
  for (let j = 0; j < im.h; j++)
    for (let i = 0; i < im.w; i++) {
      const q = (j * im.w + i) * 4;
      if (!d[q + 3]) continue;
      // Край клуба — через клетку (бугристый, не циркульный).
      if (d[q + 3] < 255 && bayer(x + i, y + j) >= 0.5) continue;
      px.set(x + i, y + j, [d[q], d[q + 1], d[q + 2], 255], al);
    }
}

/**
 * Муть клубами (эталон: dust f14-boss-fx.ts 1042): n клубов из точки (экран) в сторону `ang`
 * по песку ± spread, путь с сопротивлением, растут r0 → r1, поднимаются на `rise`, тают за
 * `life`, течение сносит на `cur` пикс/с. Пыль раздувается, садится и тает — не висит камнем.
 */
export function murk(
  px: Px,
  seed: number,
  age: number,
  x: number,
  y: number,
  o: {
    n: number;
    ang?: number;
    spread?: number;
    v: [number, number];
    r: [number, number];
    rise: number;
    life: number;
    a?: number;
    cur?: number;
    delay?: number;
    pal?: typeof MURK;
    /** За сколько секунд клуб поднимается (по умолчанию — за всю жизнь). */
    riseT?: number;
    /** Какую долю подъёма клуб теряет, оседая к концу жизни. */
    sink?: number;
    /** Нижняя доля подъёма (0,6 — все клубы почти на одной высоте; 0,15 — столбом). */
    rf?: number;
  },
): void {
  for (let i = 0; i < o.n; i++) {
    const h1 = hz(seed, i, 21);
    const h2 = hz(seed, i, 22);
    const h3 = hz(seed, i, 23);
    const t = age - (o.delay ?? 0) * hz(seed, i, 24);
    if (t < 0) continue;
    const L = o.life * (0.75 + 0.4 * h3);
    if (t >= L) continue;
    const k = t / L;
    const th = o.spread === undefined ? h1 * TAU : (o.ang ?? 0) + (h1 - 0.5) * 2 * o.spread;
    const v = o.v[0] + (o.v[1] - o.v[0]) * h2;
    const d = (v / 3.2) * (1 - Math.exp(-3.2 * t));
    const grow = eOut(k01(t / (L * 0.45)));
    const settle = 1 - 0.4 * k01((k - 0.55) / 0.45);
    const r = (o.r[0] + (o.r[1] - o.r[0]) * (0.5 + 0.6 * hz(seed, i, 25)) * grow) * settle;
    // Подъём — за riseT (рывок вверх), потом клуб тяжелеет и опускается.
    const rf = o.rf ?? 0.6;
    const z = o.rise * (rf + (1 - rf) * h2) * eOut(k01(t / (o.riseT ?? L))) - o.rise * (o.sink ?? 0.35) * k01((k - 0.5) / 0.5);
    const im = puffImg(r, i, o.pal);
    const a = (o.a ?? 0.8) * (k < 0.15 ? 1 : 1 - Math.pow((k - 0.15) / 0.85, 0.9));
    const cx = x + Math.cos(th) * d + (o.cur ?? 0) * t;
    const cy = y + Math.sin(th) * d * CAM_SE - z * CE;
    blitPuff(px, im, cx - im.w / 2, cy - im.h / 2, a);
  }
}

// ---- Осколки ---------------------------------------------------------------------------

const chipCache = new Map<string, Px>();

/**
 * Осколок размера 1…4 и поворота f (0…7): острый клин, а не галька (круглая крошка с
 * контуром читалась бусинами — эталон chipImg f14 987); свет сверху-слева, контур только
 * у крупных.
 */
export function chipImg(sz: number, f: number, pal: [RGBA, RGBA, RGBA, RGBA]): Px {
  const key = sz * 100 + (f & 7) + ':' + pal[2].join(',');
  let p = chipCache.get(key);
  if (p) return p;
  const s = sz * 2 + 3;
  p = new Px(s, s);
  const c = s / 2;
  if (sz <= 1) {
    const a = f & 3;
    p.set(2, 2, pal[3]);
    p.set(a & 1 ? 3 : 2, a & 2 ? 3 : 1, pal[1]);
    chipCache.set(key, p);
    return p;
  }
  const rx = 0.6 + 0.75 * sz;
  const ry = 0.35 + 0.32 * sz;
  const a = (f & 7) * (Math.PI / 4) + 0.3;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const u = (dx * ca + dy * sa) / rx;
      const w = (-dx * sa + dy * ca) / ry;
      if (Math.abs(u) > 1 || Math.abs(w) > (1 - u) * 0.6 + 0.1) continue;
      const l = -dx * 0.6 - dy * 0.8 + (w < 0 ? 0.5 : -0.4);
      p.set(x, y, l > 0.7 ? pal[3] : l > -0.1 ? pal[2] : l > -0.9 ? pal[1] : pal[0]);
    }
  if (sz >= 2) {
    // Контур тёмной ступенью своей же раковины (не чёрный): кусок отделён от песка. У средних —
    // только снизу-справа (свет сверху-слева), у крупных — кругом.
    const q = p.clone();
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        if (q.get(x, y)[3]) continue;
        // Пустой пиксель справа/снизу от куска — нижне-правый край; слева/сверху — верхне-левый.
        const rb = q.get(x - 1, y)[3] || q.get(x, y - 1)[3];
        const lt = q.get(x + 1, y)[3] || q.get(x, y + 1)[3];
        if (rb || (lt && sz >= 3)) p.set(x, y, pal[0], rb ? 1 : 0.67);
      }
  }
  chipCache.set(key, p);
  return p;
}

// ---- Кольца и дуги ----------------------------------------------------------------------

/**
 * Кольцо-эллипс пикселями (без сглаживания): центр, радиус, сжатие по y, цвет, доля, фильтр
 * по углу и номеру точки (пунктир, дуга).
 */
export function ring(
  px: Px,
  cx: number,
  cy: number,
  r: number,
  sq: number,
  c: RGBA,
  a: number,
  keep?: (ang: number, i: number) => boolean,
  add = false,
): void {
  if (r < 0.5 || a <= 0) return;
  const n = Math.max(8, Math.ceil(TAU * r * 1.3));
  let lx = -9999;
  let ly = -9999;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU;
    const x = Math.floor(cx + Math.cos(ang) * r);
    const y = Math.floor(cy + Math.sin(ang) * r * sq);
    if (x === lx && y === ly) continue;
    lx = x;
    ly = y;
    if (keep && !keep(ang, i)) continue;
    if (add) px.add(x, y, c, a);
    else px.set(x, y, c, a);
  }
}

// ---- Линза: сдвиг пикселей уже нарисованной картины -------------------------------------

let lensBuf = new Uint8ClampedArray(0);

/** Снять копию прямоугольника кадра (чтобы читать «до», а писать «после»). */
export function grab(px: Px, x0: number, y0: number, x1: number, y1: number): { d: Uint8ClampedArray; x0: number; y0: number; w: number; h: number } {
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(W - 1, Math.ceil(x1));
  y1 = Math.min(H - 1, Math.ceil(y1));
  const w = Math.max(0, x1 - x0 + 1);
  const h = Math.max(0, y1 - y0 + 1);
  if (lensBuf.length < w * h * 4) lensBuf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const s = ((y0 + y) * px.w + x0) * 4;
    lensBuf.set(px.data.subarray(s, s + w * 4), y * w * 4);
  }
  return { d: lensBuf, x0, y0, w, h };
}

/** Прочитать пиксель копии (вне копии — ближайший край). */
export function sample(g: ReturnType<typeof grab>, x: number, y: number): [number, number, number] {
  let i = Math.floor(x) - g.x0;
  let j = Math.floor(y) - g.y0;
  if (i < 0) i = 0;
  else if (i >= g.w) i = g.w - 1;
  if (j < 0) j = 0;
  else if (j >= g.h) j = g.h - 1;
  const q = (j * g.w + i) * 4;
  return [g.d[q], g.d[q + 1], g.d[q + 2]];
}

export const put = (px: Px, x: number, y: number, c: readonly number[]) => {
  if (x < 0 || y < 0 || x >= px.w || y >= px.h) return;
  const j = (y * px.w + x) * 4;
  px.data[j] = c[0];
  px.data[j + 1] = c[1];
  px.data[j + 2] = c[2];
  px.data[j + 3] = 255;
};

export { mix };

/** Пузырёк воздуха: 1 px — точка кромки; 2 — комок с тенью; 3 — полое колечко (сквозь видно). */
export function bead(px: Px, x: number, y: number, sz: number, a: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (sz <= 1) {
    px.set(x, y, BUB.rim, a);
    return;
  }
  if (sz === 2) {
    px.set(x, y, BUB.hi, a);
    px.set(x + 1, y, BUB.rim, a);
    px.set(x, y + 1, BUB.rimDim, a);
    px.set(x + 1, y + 1, BUB.shade, 0.67 * a);
    return;
  }
  px.set(x, y - 1, BUB.rim, a);
  px.set(x - 1, y, BUB.rim, a);
  px.set(x - 1, y - 1, BUB.hi, 0.67 * a);
  px.set(x + 1, y, BUB.rimDim, a);
  px.set(x, y + 1, BUB.rimDim, a);
  px.set(x + 1, y + 1, BUB.shade, 0.67 * a);
}
