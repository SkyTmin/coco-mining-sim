// Тень большой рыбы (сама рыба над нами, вне кадра). Общая геометрия: её рисует свет
// (`grade`), а моллюск по ней вздрагивает — живые тридакны и правда смыкаются, когда на
// них падает тень.

import type { Scene } from '../engine/state';
import { clamp01 } from './kit';

export interface FishNow {
  /** Центр тени на песке (мир) и курс. */
  x: number;
  y: number;
  dir: 1 | -1;
  L: number;
  Wd: number;
  /** Мах хвоста −1…1. */
  wag: number;
}

export function fishNow(S: Scene): FishNow | null {
  const f = S.world.fish;
  if (!f) return null;
  const k = clamp01((S.T - f.T0) / f.dur);
  const L = 88 * f.size;
  const span = 288 + L * 2.4;
  const x = f.dir > 0 ? -L * 1.2 + k * span : 288 + L * 1.2 - k * span;
  // Рыба плывёт волной: тень чуть гуляет поперёк хода.
  const y = f.y + Math.sin(S.wt * 0.9 + f.T0) * 4;
  return { x, y, dir: f.dir, L, Wd: 22 * f.size, wag: Math.sin(S.wt * 3.1 + f.T0) };
}

/**
 * Тень рыбы сверху (вид со спины): веретено тела, широко разведённые грудные плавники,
 * брюшные поменьше, хвостовой стебель и раздвоенный хвост — хвост и задняя треть виляют.
 * Тень от рыбы высоко над дном мягкая: край ступенями — 3 ядро, 2 середина, 1 полутень,
 * 0 — вне тени. wx, wy — точка песка (мир).
 */
export function fishShade(F: FishNow, wx: number, wy: number): number {
  const a = (wx - F.x) * F.dir; // вперёд по ходу
  const b = wy - F.y;
  const L = F.L;
  const half = L / 2;
  if (a > half + 6 || a < -half - L * 0.4 || Math.abs(b) > F.Wd * 3.2) return 0;
  // Изгиб к хвосту: задняя половина виляет.
  const rear = a < half * 0.2 ? ((half * 0.2 - a) / (half * 1.2)) ** 2 : 0;
  const bc = F.wag * rear * F.Wd * 1.1;
  const bb = Math.abs(b - bc);
  let n = 9;
  if (a > -half) {
    // Тело: веретено, голова тупее хвоста.
    const t = (a - half * 0.2) / (a > half * 0.2 ? half * 0.82 : half * 1.2);
    const w = F.Wd * Math.sqrt(Math.max(0, 1 - t * t));
    if (w > 0.1) n = bb / w;
    // Грудные плавники: треугольники назад-вбок от плеча.
    const pa = half * 0.28 - a;
    if (pa > 0 && pa < L * 0.22) {
      const k = pa / (L * 0.22);
      const out = F.Wd * (0.8 + 1.5 * Math.sin(k * Math.PI * 0.85));
      if (bb < out) n = Math.min(n, 0.55 + (bb / out) * 0.45 + k * 0.15);
    }
    // Брюшные плавники — поменьше, ближе к хвосту.
    const va = -a - half * 0.05;
    if (va > 0 && va < L * 0.12) {
      const out = F.Wd * (0.7 + 0.7 * Math.sin((va / (L * 0.12)) * Math.PI));
      if (bb < out) n = Math.min(n, 0.7 + (bb / out) * 0.4);
    }
  } else {
    // Хвостовой стебель и раздвоенный хвост.
    const u = (-half - a) / (L * 0.38);
    const stalk = F.Wd * 0.25;
    const lobe = F.Wd * (0.3 + u * 2.0);
    const fork = u > 0.45 ? F.Wd * (u - 0.45) * 2.2 : 0;
    if (u < 0.25 && bb < stalk * 1.3) n = bb / (stalk * 1.6);
    else if (bb < lobe && bb > fork) n = 0.6 + 0.45 * Math.min(1, (lobe - bb) < 2 ? 1 : 0.3);
  }
  return n < 0.62 ? 3 : n < 0.88 ? 2 : n < 1.25 ? 1 : 0;
}
