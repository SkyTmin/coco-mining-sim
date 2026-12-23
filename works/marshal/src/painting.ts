// «Маршал»: он велел идти вперёд. Морж спит. Войско село ждать.
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { project, W } from '../engine/camera';
import { Rig } from '../engine/rig';
import { build, F3, S, type RGB, type V3 } from './kit';
import { penguin } from './penguin';
import { army, frost, spot } from './scene';
import { INK } from './skin';
import { carpet, walrus } from './walrus';
class Marshal implements Life {
  T = 0; now = 'командует'; log = ['0.0 командует']; shade: RGB = [0.62, 0.5, 0.86];
  tick(): void { this.T += 1 / 24; }
  bodies(): Body[] { return []; }
  marks(): Record<string, V3> { return { герой: [0, 0, 60] }; }
  back(): void {}
  still(px: Px): void {
    const w = new Rig(), p = new Rig(); w.face = [0, 1, 0]; const q = walrus(w); carpet(w, q.back);
    const a = q.back(0.4, 1.3, 0.5).p, b = q.back(0.6, 1.3, 0.5).p, o: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + 1.6]; penguin(p, F3.yaw(Math.PI / 2 + 0.42, o), [a, b], [q.tusk, q.back(0.65, 0.45, 0.6).p]);
    build(px, spot, [w, p], { ink: INK, shade: this.shade }); const set = (x: number, y: number, c: RGB) => px.set(x, y, c), on = (x: number, y: number) => px.obj[y * W + x] > 0;
    army((x, y, c) => { if (!on(x, y)) set(x, y, c); }); bubble(px, q.nostril, 3.3); frost(set, on);
  }
}
/** Пузырь из носа: тонкая плёнка, сквозь неё всё видно. */
function bubble(px: Px, n: V3, R: number): void {
  const c = project([(n[0] - 3.4) * S, (n[1] + 1) * S, (n[2] + 1.6) * S]), r = R * S * c[3]; for (let y = Math.floor(c[1] - r); y <= c[1] + r; y++) for (let x = Math.floor(c[0] - r); x <= c[0] + r; x++) { const u = (x + 0.5 - c[0]) / r, v = (y + 0.5 - c[1]) / r, d = Math.hypot(u, v), i = (y * W + x) * 4; if (d > 1) continue; const g = Math.hypot(u + 0.42, v + 0.42), col: RGB | null = d > 0.9 ? [214, 240, 255] : g < 0.17 ? [255, 255, 255] : d > 0.78 && u + v > 0.5 ? [255, 176, 214] : null; if (col) px.set(x, y, col); else for (let k = 0; k < 3; k++) px.data[i + k] = px.data[i + k] * 0.68 + [168, 214, 255][k] * 0.32; }
}
export default { title: 'Маршал', create: () => new Marshal(), joined: [], compose: (s: Life, px: Px, _m?: Mode) => (s as Marshal).still(px) } satisfies Painting;
