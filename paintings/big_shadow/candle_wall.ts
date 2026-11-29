// «Тень больше хозяина»: ночной стол у стены. Стена — слои бумаги вокруг пятна света от свечи (манера Лотте
// Райнигер: вырезанные силуэты на подсвеченном фоне), волнистая рваная кромка каждого слоя. На столе спичечный
// коробок и горелая спичка, у катушки ниток хвостик нитки. Свеча, катушка, птичка и тень — герой (big_shadow-skin.ts):
// всё, что зависит от пламени, рисуется там, в одном ритме с ним. Здесь только то, что стоит.
// Палитра выбирается целиком (PALETTES): основная «Киноварь и охра», облики «Синий вираж» и «Ваянг».
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

export interface CandlePalette {
  name: string;
  wall: RGBA[]; // 6 слоёв бумаги: от пятна света к тёмным углам
  shadow: RGBA; // ядро тени
  pen: RGBA; // полутень
  hole?: RGBA; // прорези тени светятся этим цветом (ваянг); без него в прорезях просто стена
  table: RGBA[]; // верх, кромка, бок
  wax: RGBA[]; // свет, середина, тень
  flame: RGBA[]; // сердцевина, тело, край
  bird: RGBA[]; // бумага птички: свет, тон, сгиб
  stick: RGBA[];
  spool: RGBA[]; // жестяная крышка под свечой
  thread: RGBA;
  box: RGBA[];
  ink: RGBA;
}
const pal = (o: Record<string, string | string[]> & { name: string }): CandlePalette => {
  const out: Record<string, unknown> = { name: o.name };
  for (const [k, v] of Object.entries(o)) if (k !== 'name') out[k] = Array.isArray(v) ? v.map((c) => hx(c)) : hx(v as string);
  return out as unknown as CandlePalette;
};
export const PALETTES = {
  ochre: pal({ name: 'Киноварь и охра', wall: ['#ffe7a8', '#f6bd6a', '#de8f47', '#ad5d34', '#6f3427', '#3b1b1f'],
    shadow: '#2b0f16', pen: '#5c2321', table: ['#7a3d24', '#55291c', '#2e1412'], wax: ['#fff3d8', '#ecd0a0', '#b88a5e'],
    flame: ['#fffbea', '#ffd54d', '#ff7b1c'], bird: ['#ff5a3a', '#c7302a', '#7d1b1e'], stick: ['#d6a05f', '#8c5832'],
    spool: ['#4f86a3', '#2f5470'], thread: '#ff5a3a', ink: '#160709', box: ['#3d6b4f', '#24402f'] }),
  blueTint: pal({ name: 'Синий вираж', wall: ['#ffe9b6', '#a9cdff', '#6f99e6', '#4664bf', '#2a3a8c', '#141c52'],
    shadow: '#080b2a', pen: '#18205a', table: ['#3a2c66', '#251c47', '#120d26'], wax: ['#f7efdb', '#d8c8a4', '#9b8a6b'],
    flame: ['#fffbe0', '#ffc53b', '#ff8a2a'], bird: ['#f6f2e4', '#c9c2ac', '#8b8574'], stick: ['#e0b26b', '#9a6a3a'],
    spool: ['#ff6f61', '#b8443f'], thread: '#ffc53b', ink: '#05061a', box: ['#ffc53b', '#b5791f'] }),
  wayang: pal({ name: 'Ваянг', wall: ['#ffe9a3', '#efbd4c', '#bd8930', '#2e7a72', '#1b5157', '#0e2e34'],
    shadow: '#091a1d', pen: '#153338', hole: '#ffcf4a', table: ['#5a2236', '#3b1524', '#1d0a12'], wax: ['#fff1cf', '#e8c98d', '#b0864e'],
    flame: ['#fffbe6', '#ffd24a', '#ff6a2a'], bird: ['#ffcf4a', '#e0452f', '#7d1f2e'], stick: ['#d9a45b', '#8f5a31'],
    spool: ['#2fb3a3', '#1a6f69'], thread: '#ff4f8b', ink: '#07100f', box: ['#e0452f', '#8e2624'] }),
};
let active: CandlePalette = PALETTES.ochre;
export const palette = () => active;
export function usePalette(key: keyof typeof PALETTES) {
  active = PALETTES[key];
}

export const W = 160, H = 128;
/** Дальний край стола (низ стены) и передний край. */
export const TABLE = 96, FRONT = 114;
/** Пламя в покое (центр капли), птичка, во сколько раз тень больше. Тень = пламя + (точка − пламя)·K. */
export const FLAME0: [number, number] = [72, 95], BIRD: [number, number] = [80, 70], K_SHADOW = 2.2;
/** Где герой стоит в поле: его рисунок во всё поле, якорь — эта точка. */
export const HOME: [number, number] = [80, 112];

/** Цвет стены в точке (без теней): нужен герою, чтобы полутень и прорези ложились на настоящий слой бумаги. */
export function wallAt(x: number, y: number, P: CandlePalette = active): RGBA {
  const cx = FLAME0[0] + 4, cy = 79.5, n = P.wall.length;
  const ex = (x - cx) / 96.8, ey = (y - cy) / 88, a = Math.atan2(ey, ex);
  const r = Math.hypot(ex, ey) + Math.sin(a * 7 + 1) * 0.02 + Math.sin(a * 13) * 0.01;
  const v = Math.max(0, r) * (n - 0.01) / 1.05;
  let k = Math.floor(v);
  if (v - k > 0.9 && (x + y) % 2 === 0) k++;
  return P.wall[Math.min(n - 1, k)];
}

/** Стена: слои бумаги вокруг пятна света над свечой; край слоя — плавная волна, на кромке растр в 1 px. */
function wall(p: Px, P: CandlePalette) {
  for (let y = 0; y < TABLE; y++) for (let x = 0; x < W; x++) p.set(x, y, wallAt(x, y, P));
  // Гвоздик и старая дырка от кнопки — мелочь для тех, кто смотрит дольше.
  p.set(22, 30, P.wall[5]); p.set(23, 30, P.pen); p.set(22, 31, P.pen);
  p.set(141, 18, P.pen);
}

/** Стол: дальняя кромка в свете, верх с волокнами и тёплым кругом у свечи, передняя кромка и тёмный бок. */
function table(p: Px, P: CandlePalette) {
  const T = P.table;
  for (let y = TABLE; y < H; y++)
    for (let x = 0; x < W; x++) {
      let c = y < FRONT ? T[0] : y < FRONT + 2 ? T[1] : T[2];
      if (y < FRONT) {
        const d = Math.hypot((x - FLAME0[0]) / 2.4, y - 109);
        c = d < 9.5 ? mixc(T[0], P.wall[1], 0.5) : d < 16 ? mixc(T[0], P.wall[2], 0.25) : d < 24 ? mixc(T[0], P.wall[3], 0.12) : T[0];
        if ((x * 7 + y * 3) % 23 === 0) c = mixc(c, T[1], 0.7); // волокна
        if (y > 104 && (x * 5 + y * 11) % 37 === 0) c = mixc(c, T[2], 0.5); // щербинки ближе к краю
      }
      if (y === TABLE) c = mixc(T[0], P.wall[1], 0.6);
      if (y === FRONT) c = mixc(T[1], P.wall[2], 0.35);
      p.set(x, y, c);
    }
  // Тень катушки на столе — назад от свечи, к стене.
  for (let y = 97; y <= 99; y++) p.rect(84 - (y - 97), y, 90 + (y - 97) * 3, y, mixc(T[0], T[2], 0.45));
  // Спичечный коробок (этикетка, тёмная тёрка сбоку) и горелая спичка.
  p.rect(18, 106, 34, 111, P.box[0]); p.rect(18, 110, 34, 111, P.box[1]); p.rect(20, 107, 26, 109, P.wall[0]);
  p.rect(21, 108, 22, 108, P.box[1]); p.line(34, 106, 34, 111, mixc(P.box[1], P.ink, 0.5));
  p.line(36, 110, 44, 108, P.stick[1]); p.set(44, 108, P.ink); p.set(45, 108, P.ink); p.set(43, 108, mixc(P.stick[1], P.ink, 0.5));
  // Хвостик нитки от катушки по столу.
  p.line(85, 93, 90, 99, P.thread); p.line(90, 99, 100, 101, P.thread); p.line(100, 101, 104, 100, P.thread);
}

function paintAll(p: Px, _t: number, P = active) {
  wall(p, P);
  table(p, P);
}
export const paintWith = paintAll;
const paint: Scene = (p, t) => paintAll(p, t);
export default paint;
