// Море в барабане. Рисуется прямо в спрайт машины, на место ключевого цвета стекла, в координатах люка (X вправо,
// Y вверх, радиус стекла = 1) — поэтому качается и поворачивается вместе с корпусом.
//  • Стирка: вода в нижней половине, барабан тянет её то в одну, то в другую сторону (наклон поверхности).
//  • Отжим (spin → 1): вода разлетается к стенкам кольцом, в середине «глаз бури» с тёплым светом, кораблик бежит
//    по внутренней стороне кольца — вверх ногами наверху.
//  • Свет как у Айвазовского: гребень прозрачный и светится, в глубине темнее; полосы цвета бегут по кругу
//    (цветовой цикл, как у Марка Феррари) — вода «течёт», хотя рисунок один.
//  • За водой виден барабан в дырочку; на отжиме дырочки сливаются в кольца.
import { hash, mixc, TAU, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import { palette } from './night_laundromat';

export interface SeaState {
  t: number; anim: string;
  drum: number; // угол барабана, рад (дырочки)
  drag: number; // −1…1: куда барабан тянет воду (наклон поверхности)
  whirl: number; // угол кораблика на кольце при отжиме
  spin: number; // 0…1 — отжим, вода кольцом
  level: number; // 0 — пусто, 1 — обычный уровень
  storm: number; // 0…1 — высота волн
  dark: number; // 0…1 — машина выключена, ночь в люке
  lantern: number; // 0…1 — фонарь на корме
  beam: number; // −1…1 — куда светит фонарь (луч виден при beamOn)
  beamOn?: number;
  sock: number; // 0…1 — носок-кит проплывает слева направо (0 и 1 — за краем)
  coin: number; // 0…1 — монетка тонет
  splash: number; // 0…1 — волна бьёт в стекло
  ship: number; // добавочный крен кораблика
}

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

// Кораблик 13×11: f флажок, m мачта, w парус, W тень паруса, h борт, H корпус, l фонарь. Ватерлиния — строка 9.
const SHIP = [
  '......f......',
  '......mf.....',
  '.....wm......',
  '....wwmW.....',
  '...wwwmWW....',
  '..wwwwmWWW...',
  '.wwwwwmWWWW..',
  '......m......',
  'lhhhhhhhhhhh.',
  '.HHHHHHHHHH..',
  '..HHHHHHHH...',
];
const SHIP_W = 13, SHIP_ROW = 9, SHIP_COL = 6;

/** Поверхность воды при стирке (Y от центра люка, вверх +). */
function surface(X: number, s: SeaState) {
  const tilt = 0.4 * s.drag;
  const amp = 0.035 + 0.13 * s.storm + 0.1 * s.splash;
  const base = -1.05 + 1.0 * s.level;
  return base + tilt * X + amp * Math.sin(3.8 * X + s.t * 5.5) + 0.25 * amp * Math.sin(8.5 * X - s.t * 8.5)
    + 0.22 * s.splash * Math.exp(-((X - 0.35) ** 2) / 0.05);
}

/** Насколько точка «в воде» (> 0 — вода, около 0 — поверхность). */
function wetness(X: number, Y: number, s: SeaState) {
  const v = smooth((s.spin - 0.3) / 0.5);
  const calm = surface(X, s) - Y;
  if (v <= 0) return calm;
  const r = Math.hypot(X, Y), th = Math.atan2(Y, X);
  const r0 = mix(1.25, 0.6, v) + 0.045 * Math.sin(6 * th + s.t * 22 * s.spin) * v;
  return mix(calm, r - r0, v);
}

/** Где кораблик и как он повёрнут (в единицах люка). */
function shipPose(s: SeaState): [number, number, number] {
  const v = smooth((s.spin - 0.3) / 0.5);
  const Xc = 0.04 + 0.1 * Math.sin(s.t * 0.9);
  const Yc = surface(Xc, s);
  const slope = (surface(Xc + 0.05, s) - surface(Xc - 0.05, s)) / 0.1;
  const calmRoll = Math.atan(slope) * 0.85 + s.ship;
  if (v <= 0) return [Xc, Yc, calmRoll];
  // на кольце: угол бежит вместе с барабаном, «верх» кораблика смотрит в центр
  const psi = -Math.PI / 2 + s.whirl;
  const r0 = mix(1.25, 0.6, v);
  const Xr = Math.cos(psi) * r0, Yr = Math.sin(psi) * r0;
  return [mix(Xc, Xr, v), mix(Yc, Yr, v), mix(calmRoll, psi + Math.PI / 2, v)];
}

export function drawSea(
  px: Px,
  toLocal: (x: number, y: number) => [number, number],
  isGlass: (x: number, y: number) => boolean,
  s: SeaState,
  radiusPx: number,
) {
  const P = palette();
  const [sx, sy, sr] = shipPose(s);
  const cr = Math.cos(-sr), sn = Math.sin(-sr);
  const lanternAt: [number, number] = [sx + ((0 - SHIP_COL) * cr + (SHIP_ROW - 8) * sn * 0) / radiusPx, sy + (SHIP_ROW - 8 + 0.5) / radiusPx];
  const v = smooth((s.spin - 0.3) / 0.5);
  const night = clamp(s.dark);
  const glow = (c: RGBA, X: number, Y: number) => {
    let out = night > 0 ? mixc(c, P.glass[0], 0.78 * night) : c;
    if (s.lantern > 0) {
      const d = Math.hypot(X - lanternAt[0], Y - lanternAt[1]);
      out = mixc(out, P.lantern, clamp(s.lantern * (0.55 - d) * (0.6 + 0.9 * night)));
    }
    if ((s.beamOn ?? 0) > 0) {
      const ang = Math.atan2(Y - lanternAt[1], X - lanternAt[0]);
      const want = Math.PI - 0.35 + 0.8 * s.beam; // светит влево-вверх и гуляет
      const off = Math.abs(((ang - want + Math.PI) % TAU + TAU) % TAU - Math.PI);
      if (off < 0.16) out = mixc(out, P.lantern, 0.45 * (s.beamOn ?? 0) * (1 - off / 0.16));
    }
    return out;
  };
  for (let y = 0; y < px.h; y++)
    for (let x = 0; x < px.w; x++) {
      if (!isGlass(x, y)) continue;
      const [a, Y] = toLocal(x, y);
      const X = -a; // ось s люка смотрит влево по экрану — переворачиваем, чтобы X шёл вправо
      const r = Math.hypot(X, Y);
      let c: RGBA;
      const w = wetness(X, Y, s);
      if (w > 0) {
        // глубина от поверхности: у гребня светло (свет сквозь волну), ниже темнее
        const th = Math.atan2(Y, X);
        const depth = w * (1.6 + 0.8 * v);
        let idx = 4 - Math.floor(depth * 5.5);
        const band = Math.floor(th * 2.5 + s.t * (3 + 9 * s.spin) + depth * 6) % 4;
        if (band === 0) idx -= 1;
        if (band === 2 && depth > 0.25) idx += 1;
        c = P.sea[Math.max(0, Math.min(4, idx))];
        if (w < 0.05 + 0.04 * s.storm) c = P.foam;
        else if (w < 0.1 + 0.05 * s.storm && (x + y + Math.floor(s.t * 10)) % 3 === 0) c = mixc(P.foam, P.sea[3], 0.45);
      } else {
        // воздух в барабане: тёплый свет сверху, за ним стенка в дырочку
        const u = clamp((Y + 1) / 2);
        c = P.sky[Math.min(2, Math.floor(u * 2.99))];
        const th = Math.atan2(Y, X) - s.drum;
        if (v < 0.5) {
          const ringI = Math.round(r * 4.2), seg = Math.round(((th / TAU) * (10 + ringI * 4)) % (10 + ringI * 4));
          const hx0 = Math.cos(th) * r * 4.2, hole = Math.abs(r * 4.2 - ringI) < 0.22 && Math.abs(((th / TAU) * (10 + ringI * 4)) - Math.round((th / TAU) * (10 + ringI * 4))) < 0.12;
          void seg; void hx0;
          if (hole && ringI > 0) c = mixc(c, P.sky[0], 0.6);
        } else if (Math.abs(r * 4.2 - Math.round(r * 4.2)) < 0.12) c = mixc(c, P.sky[0], 0.35 * v);
        // брызги над волной
        if (s.storm > 0.3 && w > -0.12 && hash(x * 31 + y * 17 + Math.floor(s.t * 12) * 7) % 7 === 0) c = P.foam;
      }
      // носок-кит
      if (s.sock > 0 && s.sock < 1) {
        const ang = -Math.PI / 2 + s.whirl + Math.PI, rr = mix(1.25, 0.6, v) + 0.12;
        const kx = mix(mix(-1.35, 1.35, s.sock), Math.cos(ang) * rr, v), ky = mix(-0.5 + 0.06 * Math.sin(s.t * 4), Math.sin(ang) * rr, v);
        const ex = (X - kx) / 0.3, ey = (Y - ky) / 0.11;
        if (ex * ex + ey * ey < 1) c = (Math.floor((X - kx) * 18) % 2 === 0) ? P.sail : mixc(P.led, P.hull[0], 0.2);
        // пятка-хвост вверх
        if (Math.abs(X - kx + 0.27) < 0.06 && Y - ky > 0 && Y - ky < 0.22) c = mixc(P.led, P.hull[0], 0.2);
      }
      // монетка
      if (s.coin > 0 && s.coin < 1) {
        const top = surface(0.28, s);
        const cxp = 0.28 + 0.07 * Math.sin(s.coin * 14), cyp = mix(top, -0.82, s.coin);
        const tw = Math.abs(Math.cos(s.coin * 18));
        const ex = (X - cxp) / (0.07 * (0.3 + 0.7 * tw)), ey = (Y - cyp) / 0.07;
        if (ex * ex + ey * ey < 1) c = tw > 0.85 && ey > 0 ? P.foam : P.lantern;
      }
      // кораблик
      const lx = (X - sx) * radiusPx, ly = (Y - sy) * radiusPx;
      const qx = Math.round(lx * cr - ly * sn) + SHIP_COL, qy = SHIP_ROW - Math.round(lx * sn + ly * cr);
      if (qy >= 0 && qy < SHIP.length && qx >= 0 && qx < SHIP_W) {
        const ch = SHIP[qy][qx];
        const below = w > 0.02 && qy >= SHIP_ROW; // под водой корпус темнее
        const col: Record<string, RGBA> = {
          f: P.led, m: P.ink, w: P.sail, W: mixc(P.sail, P.sky[1], 0.35),
          h: P.hull[2], H: below ? mixc(P.hull[0], P.sea[0], 0.5) : P.hull[1],
          l: s.lantern > 0.3 ? P.lantern : P.hull[2],
        };
        if (ch !== '.') c = col[ch];
      }
      c = glow(c, X, Y);
      // блик на стекле: косая полоса и отражение лампы
      const streak = -X * 0.68 + Y * 0.73;
      if (r < 0.92 && Math.abs(streak - 0.58) < 0.045) c = mixc(c, P.foam, 0.55);
      else if (r < 0.9 && Math.abs(streak - 0.7) < 0.025) c = mixc(c, P.foam, 0.3);
      if (r > 0.93) c = mixc(c, P.glass[0], 0.5); // край стекла в тени кольца
      px.set(x, y, c);
    }
}

// Цифры табло 3×3 (как семисегментный индикатор в маленьком размере).
const GLYPH: Record<string, string[]> = {
  '0': ['111', '1.1', '111'], '1': ['1', '1', '1'], '4': ['1.1', '111', '..1'], ':': ['.', '1', '.'],
  '°': ['1', '.', '.'], ' ': ['.', '.', '.'],
};
/** Табло: тёмный экран от a[0]−2 до b[0] (15 px), цифры 3×3 по центру экрана, не вылезают за края. */
export function drawDisplay(px: Px, a: [number, number] | undefined, b: [number, number] | undefined, text: string, t: number) {
  if (!a || !b || !text) return;
  const P = palette();
  if (text === '0:00' && Math.floor(t * 3) % 2) return; // мигает
  const glyphs = [...text].map((ch) => GLYPH[ch] ?? GLYPH[' ']);
  const width = glyphs.reduce((w, g) => w + g[0].length + 1, -1);
  const left = Math.round(a[0]) - 2, right = Math.round(b[0]);
  let x = left + Math.max(1, Math.floor((right - left + 1 - width) / 2));
  const y = Math.round(Math.min(a[1], b[1]));
  for (const g of glyphs) {
    g.forEach((row, ry) => [...row].forEach((c, rx) => c === '1' && x + rx < right && px.set(x + rx, y + ry, P.led)));
    x += g[0].length + 1;
  }
}
