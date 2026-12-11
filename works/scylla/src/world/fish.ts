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
  const L = 74 * f.size;
  const span = 288 + L * 2.4;
  const x = f.dir > 0 ? -L * 1.2 + k * span : 288 + L * 1.2 - k * span;
  // Рыба плывёт волной: тень чуть гуляет поперёк хода.
  const y = f.y + Math.sin(S.wt * 0.9 + f.T0) * 4;
  return { x, y, dir: f.dir, L, Wd: 11 * f.size, wag: Math.sin(S.wt * 3.1 + f.T0) };
}

/** 0 — вне тени, 1 — край (полутень), 2 — ядро. wx, wy — точка песка (мир). */
export function fishShade(F: FishNow, wx: number, wy: number): number {
  const a = (wx - F.x) * F.dir; // вперёд по ходу
  const b = wy - F.y;
  const L = F.L;
  const half = L / 2;
  if (a > half + 2 || a < -half - L * 0.32 || Math.abs(b) > F.Wd * 2.4) return 0;
  // Изгиб тела к хвосту: задняя половина виляет.
  const rear = a < 0 ? (-a / half) ** 2 : 0;
  const bc = F.wag * rear * F.Wd * 0.9;
  const bb = Math.abs(b - bc);
  let n = 9;
  if (a > -half) {
    // Тело: веретено, голова тупее хвоста.
    const t = (a - half * 0.15) / (a > half * 0.15 ? half * 0.88 : half * 1.18);
    const w = F.Wd * Math.sqrt(Math.max(0, 1 - t * t));
    if (w > 0.1) n = bb / w;
    // Грудные плавники.
    const pa = a - half * 0.12;
    if (pa < 0 && pa > -L * 0.16) {
      const fw = F.Wd * (1 + (1.4 * -pa) / (L * 0.16));
      const reach = (bb - F.Wd * 0.6) / (fw - F.Wd * 0.6);
      if (bb < fw && reach < 1 + pa / (L * 0.16)) n = Math.min(n, 0.85);
    }
    // Спинной плавник даёт тень по оси.
  } else {
    // Хвостовой стебель и раздвоенный хвост.
    const u = (-half - a) / (L * 0.3);
    const stalk = F.Wd * 0.22;
    const lobe = F.Wd * (0.3 + u * 1.5);
    const fork = u > 0.55 ? F.Wd * (u - 0.55) * 1.6 : 0;
    if (bb < lobe && bb > fork) n = bb < stalk ? 0.5 : 0.9;
  }
  return n < 0.72 ? 2 : n < 1 ? 1 : 0;
}
