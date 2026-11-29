// Ночная прачечная-автомат, около трёх ночи. У задней стены ряд стиральных машин; второе место в ряду пустое:
// оттуда торчат шланг и розетка, на полу светлый прямоугольник без пыли, от него к герою тянутся царапины по
// линолеуму — средняя машина сама «ушла» вперёд на отжиме. Сверху мигает лампа дневного света, в окне ночная улица
// и неоновая вывеска «24», на стене часы (3:12) и табличка. Палитра выбирается целиком (PALETTES), картина
// держится на контрасте: комната одного тепла, море в барабане героя — противоположного.
import { hash, hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

type Ramp = RGBA[];
export interface LaundryPalette {
  name: string;
  night: Ramp; // окно: улица, тёмное → светлое
  wall: Ramp; // верх стены, штукатурка
  tile: Ramp; // плитка низа стены
  grout: RGBA;
  floor: Ramp; // линолеум, две клетки по два тона
  tube: RGBA; // свет лампы
  neon: RGBA; // вывеска в окне
  machine: Ramp; // эмаль машин, 5 тонов
  chrome: Ramp; // кольцо люка, 4 тона
  glass: Ramp; // тёмное стекло пустых машин
  sea: Ramp; // вода в барабане героя, 5 тонов
  foam: RGBA;
  sky: Ramp; // небо над морем внутри барабана
  hull: Ramp; // корпус кораблика
  sail: RGBA;
  lantern: RGBA;
  led: RGBA; // табло
  plastic: Ramp; // корзина, стул
  ink: RGBA; // цветная обводка вместо чёрной
}
const R = (...c: string[]) => c.map((h) => hx(h));

export const PALETTES: Record<string, LaundryPalette> = {
  // A. Зелёный свет ламп и кобальтовое море: комната болезненно-мятная, море — единственный глубокий синий.
  neonCobalt: {
    name: 'Неон и кобальт',
    night: R('#0b1024', '#16224a', '#2b3f78', '#6a7fb8'),
    wall: R('#1c3430', '#28463e', '#36594c', '#4d7560'),
    tile: R('#1f4a45', '#2e6a5c', '#4a8f74', '#7cbb92', '#b9e3b5'),
    grout: hx('#163330'),
    floor: R('#2a2a3a', '#3b3d52', '#b9b89a', '#dcd8b4'),
    tube: hx('#e9fff0'),
    neon: hx('#ff4f8b'),
    machine: R('#3d5650', '#6f8f80', '#a9c4ad', '#d6e8cf', '#f6fbe9'),
    chrome: R('#2d3e46', '#5f7a80', '#a7c2bf', '#eefaf2'),
    glass: R('#0f1a22', '#1d3038', '#33525a'),
    sea: R('#0a1450', '#13238a', '#1f3fc4', '#3b78e6', '#7fc0ff'),
    foam: hx('#eaf6ff'),
    sky: R('#0d1238', '#1c2a66', '#3a4f94'),
    hull: R('#5a1424', '#9a2232', '#d4423a'),
    sail: hx('#fff3d6'),
    lantern: hx('#ffc23d'),
    led: hx('#ff6a2a'),
    plastic: R('#5c2448', '#8e3a62', '#c25a7e'),
    ink: hx('#0e2228'),
  },
  // B. «Девятый вал»: холодная ночная комната, а в барабане тёплое светящееся море, как у Айвазовского.
  ninthWave: {
    name: 'Девятый вал',
    night: R('#080a1c', '#121a3c', '#22306a', '#4a5c9e'),
    wall: R('#1b1a3a', '#25264e', '#323766', '#46508a'),
    tile: R('#233a6a', '#2f5590', '#4778b4', '#76a6d6', '#b8d8f0'),
    grout: hx('#1a2448'),
    floor: R('#1d1e3a', '#2c2e54', '#6c7aa6', '#97a6cc'),
    tube: hx('#dff0ff'),
    neon: hx('#ff8a3d'),
    machine: R('#3a3d6e', '#6670a6', '#a4acd6', '#d6dcf4', '#f8faff'),
    chrome: R('#2a2c52', '#5e6496', '#a8b0dc', '#f2f4ff'),
    glass: R('#0c0e24', '#1a1e40', '#2e3664'),
    sea: R('#173a2a', '#2f6a3e', '#5f9a48', '#b8c860', '#f4e89a'),
    foam: hx('#fff8de'),
    sky: R('#6a3a1e', '#b86a2a', '#f2b14a'),
    hull: R('#1a1020', '#3a2430', '#5e3a3a'),
    sail: hx('#ffe9c0'),
    lantern: hx('#fff2a8'),
    led: hx('#ff7b3a'),
    plastic: R('#2a4a6a', '#3e6a8e', '#62a0c4'),
    ink: hx('#10112a'),
  },
  // C. Натрий: улица светит оранжевым фонарём, комната тёплая и бурая, море — холодная бирюза с луной.
  sodium: {
    name: 'Натриевый фонарь',
    night: R('#1a0e1e', '#3a1a2a', '#7a3a2a', '#e08a3a'),
    wall: R('#3a1e26', '#4e2a2e', '#6a3a34', '#8a5040'),
    tile: R('#6a3424', '#9a5430', '#c8803e', '#e8b05a', '#fbe0a0'),
    grout: hx('#4a2420'),
    floor: R('#2e1a22', '#45262c', '#c89a6a', '#e8c28c'),
    tube: hx('#fff0d0'),
    neon: hx('#3ae0d0'),
    machine: R('#5a3036', '#9a6458', '#d4a284', '#f2d2b0', '#fff4e0'),
    chrome: R('#4a2a2a', '#8a5e50', '#d8b090', '#fff6e4'),
    glass: R('#1a0e14', '#2e1a20', '#4a2c30'),
    sea: R('#041e26', '#06384a', '#0a5e6e', '#21958e', '#7ee0c8'),
    foam: hx('#e4fff4'),
    sky: R('#061018', '#0e2230', '#1e3a4a'),
    hull: R('#e8d8b0', '#f4e8c8', '#fffaf0'),
    sail: hx('#f8f0e0'),
    lantern: hx('#ffe36a'),
    led: hx('#3affd8'),
    plastic: R('#1e5a56', '#2a7a72', '#44a89a'),
    ink: hx('#2a0e16'),
  },
};
let active: LaundryPalette = PALETTES.neonCobalt;
export const palette = () => active;
export function usePalette(key: keyof typeof PALETTES) {
  active = PALETTES[key];
}

/** Где стоят ноги героя (поле 160×128). */
export const HOME_Y = 112;
/** Линия, где пол встречает стену, и где стоит задний ряд машин. */
export const BACK = 86;
const ROW = [-8, 32, 72, 120]; // левые края мест в ряду, ширина 36
export const EMPTY_SLOT = 3; // место, откуда ушёл герой (справа, видно за его плечом)

const flicker = (t: number) => {
  // Лампа дневного света: два коротких провала за три секунды, как у дросселя на исходе.
  const u = t % 3;
  return (u > 1.1 && u < 1.16) || (u > 1.22 && u < 1.25) ? 0.35 : 1;
};

function wall(p: Px, P: LaundryPalette, t: number) {
  const k = flicker(t);
  for (let y = 0; y < BACK; y++)
    for (let x = 0; x < 160; x++) {
      // Верх — штукатурка, свет лампы сверху по центру, к краям темнее.
      const dx = (x - 80) / 80, dy = y / BACK;
      const glow = Math.max(0, 1 - dx * dx * 0.9 - dy * 0.55) * k;
      const base = y < 40 ? P.wall : P.tile;
      const i = Math.min(base.length - 1, Math.max(0, Math.floor(glow * (base.length - 0.6) + (hash(x * 7 + y * 13) % 100) / 400)));
      p.set(x, y, base[i]);
    }
  // Плитка: шов каждые 6×5 px, ряды со смещением.
  for (let y = 40; y < BACK; y++)
    for (let x = 0; x < 160; x++) {
      const row = Math.floor((y - 40) / 5), off = row % 2 ? 3 : 0;
      if ((y - 40) % 5 === 0 || (x + off) % 6 === 0) p.set(x, y, P.grout);
    }
  // Бордюр между штукатуркой и плиткой.
  p.rect(0, 39, 159, 40, P.tile[0]);
  p.line(0, 38, 159, 38, P.wall[3]);
  // Лампа дневного света под потолком.
  p.rect(44, 1, 116, 3, P.chrome[1]);
  p.rect(46, 2, 114, 2, k > 0.5 ? P.tube : P.chrome[2]);
  if (k > 0.5) for (let x = 40; x <= 120; x += 1) p.set(x, 4, mixc(P.wall[3], P.tube, 0.35));
}

function windowStreet(p: Px, P: LaundryPalette, t: number) {
  const x0 = 8, y0 = 7, x1 = 40, y1 = 33;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) p.set(x, y, P.night[Math.min(3, Math.floor(((y - y0) / (y1 - y0)) * 2.2))]);
  // Дом напротив: тёмный силуэт с двумя окнами, одно гаснет и загорается в цикле.
  p.rect(x0, y0 + 9, x0 + 13, y1, P.night[0]);
  p.rect(x0 + 3, y0 + 13, x0 + 5, y0 + 15, P.lantern);
  if ((t % 3) < 2.2) p.rect(x0 + 8, y0 + 19, x0 + 10, y0 + 21, mixc(P.lantern, P.night[2], 0.4));
  // Фонарь улицы.
  p.line(x0 + 25, y0 + 6, x0 + 25, y1, P.night[1]);
  p.ell(x0 + 25, y0 + 6, 3, 2, mixc(P.night[3], P.tube, 0.5));
  // Неон «24» в окне.
  const n = (t % 3) > 2.6 ? mixc(P.neon, P.night[1], 0.5) : P.neon;
  const glyph4 = ['1.1', '1.1', '111', '..1', '..1'];
  const glyph2 = ['111', '..1', '111', '1..', '111'];
  [glyph2, glyph4].forEach((g, gi) =>
    g.forEach((row, ry) => [...row].forEach((c, rx) => c === '1' && p.set(x0 + 12 + gi * 5 + rx, y0 + 2 + ry, n))),
  );
  // Рама и подоконник.
  p.rect(x0 - 1, y0 - 1, x1 + 1, y0 - 1, P.chrome[1]);
  p.rect(x0 - 1, y1 + 1, x1 + 1, y1 + 2, P.chrome[2]);
  p.line(x0 - 1, y0, x0 - 1, y1, P.chrome[1]);
  p.line(x1 + 1, y0, x1 + 1, y1, P.chrome[0]);
  p.line((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, P.chrome[0]);
  // Отсвет неона на подоконник.
  for (let x = x0 + 10; x < x0 + 22; x++) p.set(x, y1 + 1, mixc(P.chrome[2], P.neon, 0.4));
}

function clockAndSign(p: Px, P: LaundryPalette) {
  // Часы 3:12.
  p.ell(134, 16, 7, 7, P.chrome[1]);
  p.ell(134, 16, 6, 6, P.machine[4]);
  p.line(134, 16, 134, 11, P.ink);
  p.line(134, 16, 137, 17, P.ink);
  for (let a = 0; a < 12; a++) p.set(134 + Math.round(5 * Math.sin((a * Math.PI) / 6)), 16 - Math.round(5 * Math.cos((a * Math.PI) / 6)), P.machine[1]);
  // Табличка «не перегружайте барабан»: полоски-строчки.
  p.rect(98, 10, 120, 24, P.machine[3]);
  p.rect(98, 10, 120, 12, P.led);
  for (let y = 15; y <= 22; y += 2) p.line(101, y, 101 + 10 + ((y * 7) % 7), y, P.machine[1]);
  p.line(98, 25, 120, 25, P.wall[0]);
}

function floor(p: Px, P: LaundryPalette) {
  for (let y = BACK; y < 128; y++) {
    const d = (y - BACK) / (128 - BACK);
    const w = 3 + d * 9; // клетка шире к зрителю
    for (let x = 0; x < 160; x++) {
      const fx = (x - 80) / (0.55 + d * 0.9);
      const cx = Math.floor(fx / w + 100), cy = Math.floor(Math.pow(d, 0.8) * 6);
      const dark = (cx + cy) % 2 === 0;
      // Вдали клетки сливаются (меньше ряби): светлая клетка темнеет к стене.
      const far = Math.max(0, 1 - d * 2.2);
      const light = mixc(mixc(P.floor[2], P.floor[3], d), P.floor[1], far * 0.75);
      p.set(x, y, dark ? P.floor[d < 0.2 ? 0 : 1] : light);
    }
  }
  p.line(0, BACK, 159, BACK, P.ink);
}

/** Машина заднего ряда: стоит у стены, люк тёмный, бельё в нём не крутится (никто не стирает в 3 ночи). */
function rowMachine(p: Px, P: LaundryPalette, x: number) {
  const w = 36, top = BACK - 50, M = P.machine;
  p.rect(x, top, x + w, BACK - 1, M[2]);
  p.rect(x + 1, top + 1, x + w - 1, top + 9, M[3]);
  p.line(x, top + 10, x + w, top + 10, M[1]);
  p.line(x + w, top, x + w, BACK - 1, M[1]);
  p.line(x, top, x + w, top, M[4]);
  p.rect(x + 3, top + 3, x + 10, top + 6, M[1]); // дозатор
  p.ell(x + w - 6, top + 5, 2.2, 2.2, P.chrome[1]); // ручка программ
  const cx = x + w / 2, cy = top + 29;
  p.ell(cx, cy, 13, 13, P.chrome[1]);
  p.ell(cx, cy, 12, 12, P.chrome[2]);
  p.ell(cx, cy, 10, 10, P.glass[1]);
  p.ell(cx - 2, cy - 2, 7, 7, P.glass[0]);
  p.line(cx - 6, cy - 6, cx - 3, cy - 8, P.glass[2]); // блик
  p.rect(x + 2, BACK - 2, x + 5, BACK - 1, P.ink);
  p.rect(x + w - 5, BACK - 2, x + w - 2, BACK - 1, P.ink);
}

function emptySlot(p: Px, P: LaundryPalette, x: number) {
  const w = 36;
  // Чистый от пыли прямоугольник на полу и тёмный след на стене, где стояла машина.
  for (let y = BACK - 48; y < BACK; y++) for (let xx = x + 1; xx < x + w; xx++) p.set(xx, y, mixc(p.get(xx, y), P.ink, 0.18));
  p.rect(x + 1, BACK + 1, x + w - 1, BACK + 3, mixc(P.floor[3], P.tube, 0.3));
  // Шланг из стены, провисший до пола, и розетка.
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    p.set(x + 20 + u * 8, BACK - 22 + u * 20 - Math.sin(u * Math.PI) * -6, P.plastic[0]);
  }
  p.rect(x + 8, BACK - 26, x + 12, BACK - 22, P.machine[4]);
  p.set(x + 9, BACK - 24, P.ink);
  p.set(x + 11, BACK - 24, P.ink);
}

/** Царапины по линолеуму: от пустого места к герою — так она шла. */
function scuffs(p: Px, P: LaundryPalette) {
  const sx = ROW[EMPTY_SLOT] + 18;
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const x = sx + u * (84 - sx), y = BACK + 3 + u * (HOME_Y - BACK - 6);
    for (const side of [-12, 12]) if (hash(i * 31 + side) % 3) p.set(x + side * (0.8 + u * 0.4), y, mixc(P.floor[1], P.ink, 0.5));
  }
}

function basket(p: Px, P: LaundryPalette) {
  // Пластиковая корзина у левого края с вещами.
  const x = 6, y = 104, C = P.plastic;
  for (let yy = y; yy < 124; yy++) {
    const inset = Math.round((yy - y) * 0.15);
    for (let xx = x + inset; xx < x + 30 - inset; xx++) p.set(xx, yy, (xx + yy) % 4 === 0 ? C[0] : C[(yy - y) % 5 === 0 ? 2 : 1]);
  }
  p.ell(x + 10, y - 1, 7, 4, P.machine[3]);
  p.ell(x + 19, y - 2, 6, 3, P.sea[2]);
  p.ell(x + 24, y, 4, 2, P.led);
  p.line(x, y, x + 30, y, C[2]);
}

function paintAll(p: Px, t: number, P: LaundryPalette = active) {
  wall(p, P, t);
  windowStreet(p, P, t);
  clockAndSign(p, P);
  floor(p, P);
  ROW.forEach((x, i) => (i === EMPTY_SLOT ? emptySlot(p, P, x) : rowMachine(p, P, x)));
  scuffs(p, P);
  basket(p, P);
}

export const paintWith = paintAll;
const paint: Scene = (p, t) => paintAll(p, t);
export default paint;
