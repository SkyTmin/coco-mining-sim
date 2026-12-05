// «Карниз на закате» — трон Грависа. Плоский карниз песчаника высоко над каньоном. Солнце садится слева за дальние
// столовые горы, небо идёт от тёплого персика у горизонта к индиго вверху. На карнизе: тёплый плоский камень, на
// котором он спит (под домашней точкой), лужица в выемке слева, пучок сухой травы справа, галька. Правый край
// карниза обрывается в каньон: туда он спихивает свой камень. Сцена нарочно приглушена и темнее героя, лаймового
// цвета в ней нет — он только у силы Грависа. Живёт тихо: трава качается на ветру, по луже бежит блик, в косом свете
// плавают пылинки. Петля 3 с.
import { hash, hx, mixc, TAU } from '../../tools/creatures/kit/f11-mobkit';
import type { RGBA } from '../../tools/creatures/rig/f15-rig';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

export const W = 256,
  H = 208;
type Ramp = RGBA[];
export interface LedgePalette {
  name: string;
  sky: Ramp; // сверху вниз, к горизонту
  sun: Ramp; // гало → диск
  far: Ramp; // дальние горы, тёмное → светлое
  mid: Ramp;
  rock: Ramp; // песчаник карниза, тень → свет
  slab: Ramp; // тёплый камень
  crack: RGBA;
  sand: Ramp;
  haze: Ramp; // пропасть за краем
  water: Ramp;
  grass: Ramp;
  pebble: Ramp;
  dust: RGBA;
}
const ramp = (...c: string[]) => c.map((h) => hx(h));
export const PALETTES: Record<string, LedgePalette> = {
  sunset: {
    name: 'Закат',
    sky: ramp('#1c1733', '#2a1f45', '#3e2852', '#5c3359', '#83425f', '#a95a63', '#c97a6a', '#dd9a76'),
    sun: ramp('#e3a679', '#eebf8c', '#f6dba8', '#fff0cc'),
    far: ramp('#3a2643', '#4a2e4c', '#5d3953', '#744658'),
    mid: ramp('#2c1d33', '#38243c', '#472c44', '#5a364b'),
    rock: ramp('#3b2530', '#55343a', '#714640', '#8c5a49', '#a87054', '#bf8762', '#d29f78'),
    slab: ramp('#5a3a3c', '#7a5048', '#9a6852', '#b58060', '#cc9a74', '#dfb48c'),
    crack: hx('#2a1a24'),
    sand: ramp('#8d5d4a', '#a8735a', '#c28f6e'),
    haze: ramp('#2a1d38', '#3a2846', '#4c3352', '#62405c'),
    water: ramp('#2b2346', '#463263', '#7a4e72', '#c88a86', '#f3c9a0'),
    grass: ramp('#4a3424', '#6e5230', '#957040', '#b99458', '#d6b878'),
    pebble: ramp('#3e2b30', '#5e4446', '#80605a', '#a58070', '#c4a08a'),
    dust: hx('#f2c79a'),
  },
  moon: {
    name: 'Лунная ночь',
    sky: ramp('#070b1c', '#0b1228', '#101a35', '#162342', '#1d2d50', '#273a5e', '#33496b', '#425977'),
    sun: ramp('#5a6f96', '#8399be', '#c3d2ea', '#f2f6ff'),
    far: ramp('#121a32', '#18223d', '#1f2b48', '#283655'),
    mid: ramp('#0d1428', '#121a31', '#18213b', '#1f2946'),
    rock: ramp('#161a2a', '#1f2538', '#2a3247', '#364057', '#445068', '#55627b', '#6a7890'),
    slab: ramp('#232a3e', '#2f384f', '#3d4862', '#4d5a75', '#5f6d88', '#75839c'),
    crack: hx('#0b0e1a'),
    sand: ramp('#364057', '#445068', '#55627b'),
    haze: ramp('#0a1024', '#10182f', '#16203a', '#1d2946'),
    water: ramp('#0b1128', '#16213e', '#2a3a5e', '#5b739a', '#c3d2ea'),
    grass: ramp('#20242c', '#30363e', '#444c54', '#5b646a', '#747e82'),
    pebble: ramp('#181c2a', '#262c3d', '#363e52', '#4b5469', '#626c82'),
    dust: hx('#c3d2ea'),
  },
  dawn: {
    name: 'Золотой рассвет',
    sky: ramp('#2e3550', '#3e4763', '#556078', '#73798a', '#998f8e', '#c0a289', '#ddb581', '#efca86'),
    sun: ramp('#f0c27e', '#f6d695', '#fbeab8', '#fffbe6'),
    far: ramp('#5b5466', '#6a6170', '#7c7079', '#8f8083'),
    mid: ramp('#47414f', '#544c5a', '#625865', '#726571'),
    rock: ramp('#4a3a32', '#634c3c', '#7e6146', '#977550', '#ad8a5c', '#c2a06c', '#d6b882'),
    slab: ramp('#6a543f', '#86694c', '#a07f5a', '#b69468', '#caa97a', '#dcc090'),
    crack: hx('#33271f'),
    sand: ramp('#9c7a55', '#b48f63', '#cba776'),
    haze: ramp('#4b4558', '#5a5266', '#6b6174', '#7d7183'),
    water: ramp('#4a4a66', '#67678a', '#9a8f9c', '#d8bd95', '#fbeab8'),
    grass: ramp('#5a4628', '#7c6234', '#9e7f44', '#be9c58', '#d9bb74'),
    pebble: ramp('#4a3c34', '#66544a', '#86705e', '#a68c74', '#c2a88c'),
    dust: hx('#fbeab8'),
  },
};
let active = PALETTES.sunset;
export const palette = () => active;
export function usePalette(key: keyof typeof PALETTES) {
  active = PALETTES[key];
}

// ---------------------------------------------------------------- места, общие с героем
/** Домашняя точка: середина передних и задних лап героя на тёплом камне. */
export const HOME: [number, number] = [128, 172];
/** Задний край карниза (дальше — пропасть и дальние горы). */
export const backEdge = (x: number) => 112 + 3 * Math.sin(x * 0.045 + 0.8) + 2 * Math.sin(x * 0.13);
/** Правый край карниза — губа обрыва: x на строке y. */
export const lipX = (y: number) => 238 - (y - 112) * 0.12 + 1.5 * Math.sin(y * 0.21);
/** Лужица в выемке скалы. */
export const PUDDLE = { x: 58, y: 186, rx: 15, ry: 4.5 };
/** Пучок сухой травы. */
export const TUFT = { x: 206, y: 140 };
/** Тёплый плоский камень под домашней точкой. */
export const SLAB = { x: 120, y: 167, rx: 56, ry: 17 };
/** Галька на карнизе (то, что всплывает в «Невесомости»): x, y, радиус. Около дома — в пределах досягаемости силы. */
export const PEBBLES: [number, number, number][] = [
  [72, 160, 2.4],
  [86, 192, 1.8],
  [168, 192, 2.2],
  [184, 162, 1.6],
  [98, 150, 1.5],
  [196, 182, 2],
  [40, 168, 1.6],
  [150, 146, 1.4],
];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x: number, y: number) => BAYER[((y & 3) << 2) + (x & 3)] / 16;
/** Тон из лестницы с дизерингом между соседними ступенями. */
const step = (R: Ramp, v: number, x: number, y: number) => {
  const s = clamp(v, 0, 1) * (R.length - 1),
    i = Math.floor(s),
    f = s - i;
  return R[Math.min(R.length - 1, i + (dither(x, y) < f ? 1 : 0))];
};

// ---------------------------------------------------------------- поверхность карниза (без живых мелочей)
/** Высота пласта песчаника: полосы-страты по диагонали, мелкие выбоины. */
function rockTone(x: number, y: number, P: LedgePalette) {
  const depth = (y - 112) / 96; // 0 у заднего края, 1 внизу
  // свет от солнца слева: ближе к левому краю чуть светлее, к пропасти справа темнее
  let v = 0.42 + depth * 0.34 - (x / W) * 0.12;
  // страты: длинные пологие полосы
  const strata = Math.sin(y * 0.55 + x * 0.06 + Math.sin(x * 0.03) * 2.2);
  v += strata > 0.82 ? 0.08 : strata < -0.9 ? -0.07 : 0;
  // мелкая зернистость песчаника
  v += (hash(x, y, 3) - 0.5) * 0.07;
  return step(P.rock, v, x, y);
}
/** Тёплый камень — неровная плита: край гуляет, левый бок сколот. */
const inSlab = (x: number, y: number) => {
  const a = Math.atan2((y - SLAB.y) / SLAB.ry, (x - SLAB.x) / SLAB.rx);
  const wob = 1 + 0.07 * Math.sin(a * 3 + 0.7) + 0.05 * Math.sin(a * 7 + 2.1) + 0.035 * Math.sin(a * 13);
  return (((x - SLAB.x) / SLAB.rx) ** 2 + ((y - SLAB.y) / SLAB.ry) ** 2) / (wob * wob);
};
const inPuddle = (x: number, y: number) => ((x - PUDDLE.x) / PUDDLE.rx) ** 2 + ((y - PUDDLE.y) / PUDDLE.ry) ** 2;

/** Цвет карниза в точке без живых мелочей (трава, блики, пыль): им герой «стирает» сдвинутую гальку. */
export function groundAt(x: number, y: number, P = active): RGBA {
  x = Math.round(x);
  y = Math.round(y);
  const d = inSlab(x, y);
  if (d <= 1) {
    // верх плиты: светлее к солнцу (влево) и к дальнему краю, зерно, одна старая трещина
    let v = 0.66 - ((y - SLAB.y + SLAB.ry) / (SLAB.ry * 2)) * 0.16 - ((x - SLAB.x) / SLAB.rx) * 0.08 + (hash(x, y, 5) - 0.5) * 0.08;
    if (d > 0.86 && y < SLAB.y) v += 0.1; // дальняя кромка ловит свет
    const crack = Math.abs(y - SLAB.y - 0.18 * (x - SLAB.x) - 3 * Math.sin(x * 0.2)) < 0.6 && x > SLAB.x - 34 && x < SLAB.x - 8;
    if (crack) return step(P.slab, v - 0.3, x, y);
    return step(P.slab, v, x, y);
  }
  // ближний бок плиты: полоса толщиной 3 px, темнее, с вертикальными сколами
  if (y > SLAB.y && inSlab(x, y - 3) <= 1) {
    const chip = hash(Math.floor(x / 3), 0, 61) > 0.7 ? 0.06 : 0;
    return step(P.slab, 0.16 + (x < SLAB.x ? 0.06 : 0) - chip - (inSlab(x, y - 1) <= 1 ? 0 : 0.04), x, y);
  }
  // падающая тень плиты вправо-вниз (солнце слева)
  if (y > SLAB.y - 4 && inSlab(x - 3, y - 4) <= 1) return step(P.rock, 0.12 + (hash(x, y, 9) - 0.5) * 0.06, x, y);
  return rockTone(x, y, P);
}

// ---------------------------------------------------------------- дальний план
function skyAndSun(p: Px, P: LedgePalette, t: number) {
  const SUN = { x: 52, y: 70, r: 14 };
  for (let y = 0; y < 118; y++)
    for (let x = 0; x < W; x++) {
      // небо светлее у солнца
      const near = Math.max(0, 1 - Math.hypot(x - SUN.x, (y - SUN.y) * 1.6) / 150);
      const v = (y / 96) * 0.82 + near * 0.28;
      p.set(x, y, step(P.sky, v, x, y));
    }
  // гало солнца и диск, наполовину за горами
  for (let y = SUN.y - 40; y < SUN.y + 20; y++)
    for (let x = SUN.x - 50; x < SUN.x + 50; x++) {
      if (x < 0 || y < 0) continue;
      const d = Math.hypot(x - SUN.x, y - SUN.y);
      if (d <= SUN.r) p.set(x, y, step(P.sun, 0.55 + 0.45 * (1 - d / SUN.r) + (y < SUN.y - 6 ? 0.1 : 0), x, y));
      else if (d < SUN.r + 22) {
        const k = (1 - (d - SUN.r) / 22) ** 2 * 0.5;
        if (dither(x, y) < k * 1.4) p.set(x, y, mixc(p.get(x, y), P.sun[0], 0.45));
      }
    }
  // перистые облака полосами, подсвеченные снизу
  for (let k = 0; k < 7; k++) {
    const cy = 18 + k * 9 + hash(k, 1) * 5,
      cx = hash(k, 2) * W,
      len = 30 + hash(k, 3) * 50,
      drift = ((t / 3) * 4 * (k % 2 ? 1 : -1)) % W;
    for (let x = -len; x < len; x++) {
      const xx = Math.round(cx + x + drift + W) % W,
        th = 1 + Math.round((1 - Math.abs(x / len)) * 1.6);
      for (let j = 0; j < th; j++) {
        const yy = Math.round(cy + j + Math.sin((cx + x) * 0.05) * 1.5);
        if (yy < 0 || yy >= 100 || dither(xx, yy) > 0.7) continue;
        const under = j === th - 1;
        p.set(xx, yy, mixc(p.get(xx, yy), under ? P.sun[1] : P.sky[Math.min(P.sky.length - 1, 3 + (k >> 1))], under ? 0.4 : 0.35));
      }
    }
  }
}
/** Столовые горы и останцы: [левая стена, правая стена, верх]. Солнце садится в щель между первыми двумя дальними. */
type Butte = [number, number, number];
const FAR: Butte[] = [
  [-12, 34, 66],
  [64, 74, 54],
  [96, 166, 63],
  [184, 208, 69],
  [222, 270, 59],
];
const MID: Butte[] = [
  [-24, 16, 86],
  [62, 112, 82],
  [148, 158, 76],
  [204, 270, 85],
];
/**
 * Пиксель гряды: какой останец его покрывает и в каком месте. Стены не отвесные: под шапкой из твёрдого пласта
 * (она чуть нависает) склон расходится книзу, у подножия — осыпь. Узкие останцы — «трубы», расходятся сильнее.
 */
function butteAt(B: Butte[], x: number, y: number, base: number, talus: number, spread: number): number {
  let best = -1;
  B.forEach(([x0, x1, y0], i) => {
    const narrow = x1 - x0 < 20 ? 0.24 : 0.1;
    const dy = y - y0;
    const notch = hash(Math.floor((x + i * 7) / 4), i, 51) > 0.74 ? 1 : 0;
    if (dy < notch) return;
    const cap = dy < 3 ? 0.8 : 0; // нависающая шапка
    const l = x0 - cap - Math.max(0, dy - 3) * narrow,
      r = x1 + cap + Math.max(0, dy - 3) * narrow;
    let inside = x >= l && x <= r;
    if (!inside && y > base - talus) {
      const d = x < l ? l - x : x - r;
      inside = d < spread && y >= base - talus * (1 - d / spread) ** 1.5;
    }
    if (inside) best = i;
  });
  return best;
}
/** Тон гряды: освещённая кромка шапки, солнечная (левая) стена светлее, горизонтальные пласты, осыпь в крапинку. */
function rangeTone(B: Butte[], i: number, x: number, y: number, R: Ramp, base: number, talus: number) {
  const [x0, x1, y0] = B[i];
  const dy = y - y0;
  if (dy <= 1) return R[3];
  if (dy === 2 || dy === 3) return R[dy === 3 ? 0 : 1]; // тень под шапкой
  const narrow = x1 - x0 < 20 ? 0.24 : 0.1;
  const l = x0 - (dy - 3) * narrow,
    r = x1 + (dy - 3) * narrow;
  const u = (x - l) / Math.max(1, r - l);
  let v = u < 0.16 ? 2 : u > 0.82 ? 0 : 1;
  if (y > base - talus) return hash(x, y, 41) > 0.7 ? R[2] : R[Math.max(0, v - 1)];
  if ((y + i) % 6 === 0 && hash(Math.floor(x / 5), y, 43) > 0.3) v = Math.max(0, v - 1);
  if (v === 1 && hash(Math.floor(x / 3), Math.floor(y / 9), 47) > 0.86) v = 0; // вертикальные промоины
  return R[v];
}
function mesas(p: Px, P: LedgePalette) {
  for (let y = 40; y < 118; y++)
    for (let x = 0; x < W; x++) {
      const m = butteAt(MID, x, y, 112, 16, 22);
      if (m >= 0) {
        p.set(x, y, rangeTone(MID, m, x, y, P.mid, 112, 16));
        continue;
      }
      const f = butteAt(FAR, x, y, 100, 12, 18);
      if (f >= 0) p.set(x, y, mixc(rangeTone(FAR, f, x, y, P.far, 100, 12), P.sky[6], 0.22 * (1 - (y - FAR[f][2]) / 50)));
    }
  // дымка в глубине каньона между грядами
  for (let y = 96; y < 118; y++)
    for (let x = 0; x < W; x++)
      if (dither(x, y) < (y - 96) / 30) p.set(x, y, mixc(p.get(x, y), P.haze[3], 0.35));
}

// ---------------------------------------------------------------- карниз
function ledge(p: Px, P: LedgePalette) {
  for (let y = 100; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (y < backEdge(x)) continue;
      if (x > lipX(y)) continue;
      p.set(x, y, groundAt(x, y, P));
    }
  // задний край: светлая кромка и тёмная тень под ней
  for (let x = 0; x < W; x++) {
    const e = Math.ceil(backEdge(x));
    if (x <= lipX(e)) {
      p.set(x, e, P.rock[6]);
      p.set(x, e + 1, P.rock[5]);
    }
  }
  // пропасть справа: стена обрыва уходит вниз в дымку
  for (let y = 100; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lip = lipX(y);
      if (x <= lip || y < backEdge(Math.min(x, 255)) - 14) continue;
      const below = x - lip;
      const v = 0.75 - Math.min(1, below / 18) * 0.6 + (y / H) * 0.15;
      let c = step(P.haze, v, x, y);
      // сама стена у губы: вертикальные трещины в слоях
      if (below < 6) c = step(P.rock, 0.18 + (hash(Math.floor(x / 2), Math.floor(y / 5), 7) - 0.5) * 0.14 - below * 0.03, x, y);
      p.set(x, y, c);
    }
  for (let y = 112; y < H; y++) {
    const x = Math.round(lipX(y));
    p.set(x, y, P.rock[6]);
    p.set(x - 1, y, P.rock[5]);
  }
  // трещины по карнизу: длинные ломаные
  for (let k = 0; k < 9; k++) {
    let x = 10 + hash(k, 21) * 220,
      y = 124 + hash(k, 22) * 80;
    const dx = hash(k, 23) - 0.5,
      len = 8 + hash(k, 24) * 22;
    for (let i = 0; i < len; i++) {
      x += dx * 1.4 + (hash(k, i) - 0.5) * 0.9;
      y += 0.35 + (hash(i, k) - 0.5) * 0.5;
      const xi = Math.round(x),
        yi = Math.round(y);
      if (yi >= H || xi < 0 || xi > lipX(yi) - 2 || inSlab(xi, yi) < 1.2) continue;
      p.set(xi, yi, P.crack);
      p.set(xi, yi - 1, mixc(p.get(xi, yi - 1), P.rock[6], 0.3));
    }
  }
  // песок наметён у камня и в выемках: светлые зёрна
  for (let k = 0; k < 520; k++) {
    const x = Math.floor(hash(k, 31) * W),
      y = Math.floor(118 + hash(k, 32) * 90);
    if (y >= H || x > lipX(y) - 2 || inSlab(x, y) < 1.15 || inPuddle(x, y) < 1.4) continue;
    p.set(x, y, P.sand[Math.floor(hash(k, 33) * 3)]);
  }
}
function puddle(p: Px, P: LedgePalette, t: number) {
  const { x: cx, y: cy, rx, ry } = PUDDLE;
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
    for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const d = inPuddle(x, y);
      if (d > 1.25) continue;
      if (d > 1) {
        p.set(x, y, y < cy ? P.rock[1] : P.rock[5]); // мокрый тёмный край сверху, светлая кромка снизу
        continue;
      }
      // в воде отражается небо: сверху (дальний край) темнее
      const v = 0.25 + ((y - cy + ry) / (2 * ry)) * 0.5;
      p.set(x, y, step(P.water, v, x, y));
    }
  // блик солнца бежит по ряби
  const b = (t / 3) * TAU;
  for (let k = 0; k < 3; k++) {
    const x = Math.round(cx - 8 + k * 5 + Math.sin(b + k * 2.1) * 2),
      y = Math.round(cy - 1 + (k % 2));
    if (inPuddle(x, y) < 0.8) {
      p.set(x, y, P.water[4]);
      if (Math.sin(b * 2 + k) > 0) p.set(x + 1, y, P.water[3]);
    }
  }
}
/** Камешек карниза с тенью вправо-вниз. `set` — куда ставить пиксель (сцена или слой героя со сдвигом рамы). */
export function paintPebble(set: (x: number, y: number, c: RGBA) => void, cx: number, cy: number, r: number, P = active, shadow = true) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 2; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.25);
      if (shadow && y > cy && Math.hypot(x - cx - 0.8, (y - cy - 1.2) * 1.5) <= r + 0.4 && d > r) set(x, y, P.rock[0]); // тень
      if (d > r) continue;
      const l = -(x - cx) * 0.5 - (y - cy) * 0.8;
      set(x, y, P.pebble[clamp(Math.round(2 + l * 0.9), 0, 4)]);
    }
}
function pebbles(p: Px, P: LedgePalette) {
  for (const [cx, cy, r] of PEBBLES) paintPebble((x, y, c) => p.set(x, y, c), cx, cy, r, P);
}
function tuft(p: Px, P: LedgePalette, t: number) {
  const { x: bx, y: by } = TUFT;
  const gust = Math.sin((t / 3) * TAU) * 0.6 + Math.sin((t / 3) * TAU * 2 + 1) * 0.25;
  for (let k = 0; k < 13; k++) {
    // травинка гнётся, а не растягивается: идём по ней шагами в 1 px, угол от вертикали растёт к кончику
    const rest = (k - 6) * 0.1,
      sway = gust * (0.22 + hash(k, 41) * 0.2),
      len = 9 + hash(k, 42) * 7;
    let x = bx + (k - 6) * 0.6,
      y = by;
    for (let i = 0; i <= len; i++) {
      const u = i / len,
        a = clamp(rest + sway * u * 1.6, -0.9, 0.9);
      p.set(Math.round(x), Math.round(y), P.grass[clamp(Math.floor(u * 4 + (k % 3 === 0 ? 1 : 0)), 0, 4)]);
      x += Math.sin(a);
      y -= Math.cos(a);
    }
  }
  for (let x = bx - 5; x <= bx + 5; x++) p.set(x, by + 1, P.rock[1]);
}
function motes(p: Px, P: LedgePalette, t: number) {
  // пылинки в косом свете: целое число кругов за петлю
  for (let k = 0; k < 9; k++) {
    const a = (t / 3) * TAU + k * 0.7,
      x = Math.round(30 + hash(k, 51) * 200 + Math.sin(a) * 6),
      y = Math.round(40 + hash(k, 52) * 70 + Math.cos(a * (k % 2 ? 1 : 2)) * 3);
    if (Math.sin(a * 2 + k) > -0.2) p.set(x, y, mixc(p.get(x, y), P.dust, 0.55));
  }
}

function paintAll(p: Px, t: number, P = active) {
  skyAndSun(p, P, t);
  mesas(p, P);
  ledge(p, P);
  puddle(p, P, t);
  pebbles(p, P);
  tuft(p, P, t);
  motes(p, P, t);
}
export const paintWith = paintAll;
const paint: Scene = (p, t) => paintAll(p, t);
export default paint;
