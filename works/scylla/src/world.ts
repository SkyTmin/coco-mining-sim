// «МИР» — сцена: вода, песок, нора, камни, куча раковин, гости (улитка, рак-отшельник, моллюск),
// рыбья тень, сутки, облик «его глазами». ЗАГОТОВКА сводящего — роль «Мир» переписывает файл
// целиком (договор — в docs/brief-world.md). Подписи экспортов менять нельзя.

import type { Drawable } from './engine/stage';
import { Px, mix } from './engine/px';
import { F3, Rig } from './engine/rig';
import { DOOR, H, HORIZ, W, type Scene, toScreen } from './engine/state';
import { NIGHT, SEA, VISION } from './palette';

export function paintBack(px: Px, S: Scene): void {
  for (let y = 0; y < H; y++) {
    const k = y / HORIZ;
    const c = y < HORIZ ? mix(SEA.waterTop, SEA.waterDeep, Math.min(1, k)) : SEA.sand[2];
    for (let x = 0; x < W; x++) px.set(x, y, c);
  }
  const [dx, dy] = toScreen(DOOR.x, DOOR.y);
  px.ellipse(dx, dy, DOOR.r, DOOR.r * 0.5, [20, 14, 30, 255]);
  void S;
}

export function props(S: Scene): Drawable[] {
  const out: Drawable[] = [];
  const W_ = S.world;
  for (const o of [...W_.rim, ...W_.stones, ...W_.seal, ...W_.midden, ...W_.flying]) {
    out.push({
      y: o.y,
      draw: (px) => {
        let x = o.x;
        let y = o.y;
        let z = 0;
        if (o.fly) {
          const k = Math.min(1, Math.max(0, (S.T - o.fly.T0) / (o.fly.T1 - o.fly.T0)));
          x = o.fly.x0 + (o.fly.x1 - o.fly.x0) * k;
          y = o.fly.y0 + (o.fly.y1 - o.fly.y0) * k;
          z = Math.sin(Math.PI * k) * o.fly.h;
        }
        const [sx, sy] = toScreen(x, y, z);
        const T = o.kind === 'stone' ? SEA.stone : SEA.shell;
        px.ellipse(sx, sy - 2, 4 * o.size, 2.5 * o.size, T[2]);
      },
    });
  }
  for (const p of W_.prey) {
    out.push({
      y: p.y,
      draw: (px) => {
        const [sx, sy] = toScreen(p.x, p.y);
        const c = p.kind === 'snail' ? SEA.shell[2] : p.kind === 'crab' ? SEA.rubble[2] : SEA.stone[3];
        px.ellipse(sx, sy - 3, 5, 3.5, c);
      },
    });
  }
  return out;
}

export function paintFront(px: Px, S: Scene): void {
  void px;
  void S;
}

export function grade(px: Px, S: Scene): void {
  const n = 1 - S.day;
  const v = S.vision;
  if (n <= 0 && v <= 0) return;
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];
    if (n > 0) {
      r = r + (NIGHT.water[0] * 1.4 - r) * n * 0.8;
      g = g + (NIGHT.water[1] * 1.4 - g) * n * 0.8;
      b = b + (NIGHT.water[2] * 1.4 - b) * n * 0.8;
    }
    if (v > 0) {
      const l = (r + g + b) / 3;
      r = r + (VISION.water[0] + l * 0.7 - r) * v;
      g = g + (VISION.water[1] + l * 0.3 - g) * v;
      b = b + (VISION.water[2] + l * 0.9 - b) * v;
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
}

/**
 * Предмет в лапах героя — его рисует «Тело» в своём риге этим кодом «Мира», чтобы камень и
 * раковина выглядели так же, как на песке. F — рамка ногочелюстей (вперёд, вбок, вверх).
 */
export function objPrims(rig: Rig, kind: string, look: number, crack: number, F: F3): void {
  void look;
  void crack;
  const T = kind === 'stone' ? SEA.stone : SEA.shell;
  rig.ell(F, [0, 0, 0], [3.5, 3, 2.5], { T });
}
