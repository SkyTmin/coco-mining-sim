// «Мир»: ночные гости. Пока Сцилла спит за затворкой, дно живёт своим: из-под камней
// вылезают офиуры (змеехвостки) — диск остаётся под камнем, тонкие полосатые лучи
// выползают и шевелятся волной; по песку медленно проходит морская звезда и к рассвету
// уходит обратно. Всё — функция фазы суток и времени мира (детерминированно), появляются
// после заката и прячутся до рассвета. Цвета дневные — ночную синеву кладёт свет (grade).

import type { Px } from '../engine/px';
import type { RGBA } from '../engine/rig';
import { DAY } from '../engine/brain';
import { GUEST_MASK } from './light';
import { W, H, toScreen, type Obj, type Scene } from '../engine/state';
import type { Drawable } from '../engine/stage';
import { clamp01, h3, mixc, smooth, tn } from './kit';

const CYCLE = DAY.day + DAY.dusk + DAY.night + DAY.dawn;
const N0 = DAY.day + DAY.dusk; // начало ночи
const N1 = N0 + DAY.night; // начало рассвета

const OPHI = tn('#6a5a78', '#b8a6c4', '#e4d6e8', '#fff6ec');
// Звезда — тёплая, кирпично-оранжевая (ночь её приглушит, но не утопит в синеве).
const STAR = tn('#5a1c18', '#a43a24', '#d8643a', '#f49a62');
const OUTL: RGBA = [18, 12, 26, 255];

/** Пиксель гостя: рисуем и помечаем — ночь погасит его слабее остального. */
function put(px: Px, x: number, y: number, c: RGBA | readonly number[], a = 1): void {
  px.set(x, y, c, a);
  if (x >= 0 && y >= 0 && x < W && y < H && a >= 1) GUEST_MASK[y * W + x] = 1;
}

/** Насколько гость снаружи: выходит после заката со своей задержкой, прячется до рассвета. */
function outness(p: number, delay: number): number {
  return smooth(clamp01((p - (N0 + 3 + delay)) / 4)) * (1 - smooth(clamp01((p - (N1 - 1 - delay * 0.5)) / 4)));
}

/** Офиура из-под камня: лучи-нити с полосками, кончики светлее, шевелятся волной. */
function ophiura(px: Px, S: Scene, st: Obj, k: number, seed: number): void {
  const dir = Math.PI * 0.5 + (h3(seed, 1, 3) - 0.5) * 1.6; // в сторону зрителя
  const disc = 3.2 * st.size;
  const cx = st.x + Math.cos(dir) * disc;
  const cy = st.y + Math.sin(dir) * disc;
  // Край диска выглядывает из-под камня.
  {
    const [sx, sy] = toScreen(cx, cy, 0.6);
    for (let d = -1; d <= 1; d++) put(px, Math.round(sx) + d, Math.round(sy), d === 0 ? OPHI[2] : OPHI[1]);
  }
  for (let a = 0; a < 5; a++) {
    const base = dir + (a - 2) * 0.72 + (h3(seed, a, 4) - 0.5) * 0.3;
    // Видны 3 луча, задние два — под камнем.
    if (Math.abs(a - 2) > 1 && h3(seed, a, 5) < 0.6) continue;
    const L = (10 + h3(seed, a, 6) * 4) * k;
    const steps = Math.ceil(L * 1.6);
    let x = cx;
    let y = cy;
    let ang = base;
    let px0 = -999;
    let py0 = -999;
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      // Волна по лучу: кончик гуляет больше основания.
      ang = base + Math.sin(S.wt * (1.6 + a * 0.2) + seed + t * 3.2) * 0.95 * t;
      x += (Math.cos(ang) * L) / steps;
      y += (Math.sin(ang) * L) / steps;
      const [sx, sy] = toScreen(x, y, 0.6);
      const ix = Math.round(sx);
      const iy = Math.round(sy);
      if (ix === px0 && iy === py0) continue;
      px0 = ix;
      py0 = iy;
      const band = Math.floor(i / 2) % 2 === 0;
      const c = t > 0.8 ? OPHI[3] : band ? OPHI[2] : OPHI[1];
      px.set(ix, iy + 1, mixc(OUTL, [0, 0, 0, 255], 0.2), 0.6);
      put(px, ix, iy, c);
    }
  }
}

/** Морская звезда: пять толстых лучей, бугорки, кончики лучей приподняты и шевелятся. */
function seaStar(px: Px, S: Scene, x: number, y: number, yaw: number): void {
  const [cx, cy] = toScreen(x, y, 0.8);
  const R = 7;
  for (let yy = -6; yy <= 6; yy++)
    for (let xx = -9; xx <= 9; xx++) {
      // Плоская звезда на песке: по высоте сжата (камера сверху-спереди).
      const u = xx + 0.5;
      const v = (yy + 0.5) / 0.62;
      const r = Math.hypot(u, v);
      const th = Math.atan2(v, u) - yaw;
      const arm = Math.abs(Math.cos(2.5 * th));
      const ai = Math.round(((th / (Math.PI * 2)) * 5 + 50) % 5);
      const curl = 1 + Math.sin(S.wt * 0.9 + ai * 1.7) * 0.08;
      const edge = R * curl * (0.4 + 0.6 * arm ** 1.7);
      if (r > edge + 0.6) continue;
      const X = Math.round(cx + xx);
      const Y = Math.round(cy + yy);
      if (r > edge - 0.4) {
        put(px, X, Y, OUTL);
        continue;
      }
      // Свет сверху-слева, середина выпуклая; по лучам — бугорки.
      const l = -u * 0.05 - v * 0.07 + (1 - r / R) * 0.6;
      let c = l > 0.45 ? STAR[3] : l > 0.15 ? STAR[2] : STAR[1];
      if (h3(X * 3 + Math.round(x), Y * 5, 9) < 0.12) c = STAR[0];
      if (r < 1.3) c = STAR[3];
      put(px, X, Y, c);
    }
  // Тень под краем.
  for (let xx = -6; xx <= 6; xx++) px.mul(Math.round(cx + xx), Math.round(cy + 4), 0.86, 0.84, 0.9);
}

export function nightProps(S: Scene): Drawable[] {
  const p = (S.T + 4) % CYCLE;
  if (p < N0 || p > CYCLE - 2) return [];
  const out: Drawable[] = [];
  // Офиуры: под двумя камнями россыпи и под одним камнем вала.
  const hosts: [Obj | undefined, number][] = [
    [S.world.stones[1], 0],
    [S.world.stones[4], 2.5],
    [S.world.rim[2], 5],
  ];
  hosts.forEach(([st, delay], i) => {
    if (!st) return;
    const k = outness(p, delay);
    if (k < 0.02) return;
    out.push({ y: st.y - 0.05, draw: (q) => ophiura(q, S, st, k, st.id * 13 + i) });
  });
  // Морская звезда: выползает слева, доходит до середины россыпи и к рассвету уходит обратно.
  const st = starAt(p);
  if (st) out.push({ y: st.y, draw: (q) => seaStar(q, S, st.x, st.y, st.yaw + Math.sin(S.wt * 0.2) * 0.1) });
  return out;
}

/** Где морская звезда в фазе суток p (null — её нет): путь туда и обратно. */
export function starAt(p: number): { x: number; y: number; yaw: number } | null {
  if (p < N0 || p > CYCLE - 2) return null;
  const go = clamp01((p - (N0 + 2)) / 24);
  const back = clamp01((p - (N1 - 8)) / 20);
  if (go <= 0 || back >= 1) return null;
  const s = smooth(go) * (1 - smooth(back));
  return { x: -14 + s * 82, y: 204 - Math.sin(s * Math.PI) * 8, yaw: back > 0 ? Math.PI + 0.3 : 0.2 };
}
