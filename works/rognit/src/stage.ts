// Сборка кадра.
import { heroPrims, INK } from './hero';
import { add, CAM, draw, hex, len, outlines, project, Px, shadows, sub, W, H, type RGB } from './sdf';
import type { Sim } from './sim';
import { Back, bellPrims, itemPrim, paintFx, rng } from './world';

let back: Back | null = null;
const LINE: RGB[] = ['#fff6c4', '#ffd84a', '#66f0ff', '#2fa8ff'].map(hex);
export function compose(S: Sim, px: Px): void {
  back ??= new Back(rng(11));
  back.paint(px, S.T, S.swing, false, S.storm * 0.86);
  S.field.paint(px, S.storm, S.x, S.y);
  const hero = heroPrims(S.pose, S.b);
  const bell = bellPrims(S.bell.p, S.bell.tilt, S.bell.yaw);
  const its = S.items.map(itemPrim);
  px.z.fill(1e9);
  px.obj.fill(0);
  shadows(px, [...hero, ...bell, ...its], S.storm > 0.3 ? [0.6, 0.55, 0.72] : [0.8, 0.56, 0.6]);
  const glow = S.storm > 0.05 ? { c: add(S.b.horn, [0, 0, 26]), col: hex('#aef4ff'), k: S.storm } : undefined;
  draw(px, bell, 2, INK, bell, glow);
  its.forEach((p, i) => draw(px, [p], 3 + i, INK, [], glow));
  draw(px, hero, 1, INK, hero, glow);
  outlines(px);
  if (S.storm > 0.05) lines(S, px);
  if (S.dizzy > 0)
    for (let i = 0; i < 4; i++) {
      const a = S.T * 5 + i * 1.571;
      const p = add(S.b.hc, [Math.cos(a) * 25, Math.sin(a) * 25, 30]);
      if (Math.sin(a) < -0.2) continue;
      paintFx(px, [{ k: 'note', p, v: [0, 0, 0], t: 0, life: 1, s: 1 }]);
    }
  paintFx(px, S.fx);
}
/** Силовые линии: светящиеся дуги от полюса к полюсу, по ним бегут сгустки; за телом прячутся. */
function lines(S: Sim, px: Px): void {
  const N = 8;
  for (let j = 0; j < N * 2; j++) {
    const big = j >= N;
    const phi = ((j % N) / N) * Math.PI * 2 + S.T * (big ? 0.35 : -0.5);
    const R = (big ? 104 : 56) * (0.2 + 0.8 * S.storm);
    const n = big ? 230 : 140;
    let lx = -9, ly = -9;
    for (let i = 0; i < n; i++) {
      const u = (i / n) * 0.86;
      const p = S.lineAt(phi, R, u);
      const q = project(p);
      const x = Math.floor(q[0]), y = Math.floor(q[1]);
      if ((x === lx && y === ly) || x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
      lx = x; ly = y;
      if (px.z[y * W + x] < len(sub(p, CAM))) continue;
      const f = (((u * (big ? 4 : 3) - S.T * 1.1 + j * 0.37) % 1) + 1) % 1;
      const col = u < 0.43 ? LINE[1] : LINE[2];
      if (f < 0.3) {
        px.set(x, y, f > 0.2 ? LINE[0] : col);
        if (f > 0.1) { px.blend(x + 1, y, col, 0.75 * S.storm); px.blend(x, y + 1, col, 0.75 * S.storm); }
      } else px.blend(x, y, col, 0.5 * S.storm);
    }
  }
}
