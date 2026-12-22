import { add, at, basis, hyp, project, type M3, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { part, cone, ell } from '../engine/shapes';
import { A, body, box, eye, INK, limbs, type Hand, type Pose } from './hero';
import { LOOK } from './look';
import { BLACK, BLUE, CREAM, GREEN, PINK, R, RED, YEL } from './paint';
import { field, night } from './world';
const FWD = Math.PI / 2, T0 = LOOK.tilt;
/** Точка на луче взгляда: d — ближе к зрителю от точки, куда смотрит камера. */
const axis = (d: number): V3 => [0, d * Math.cos(T0), LOOK.target[2] + d * Math.sin(T0)];
export const HANG = (): Pose => ({ c: axis(118), m: basis(FWD, T0), size: [A, A, A], eyes: [eye(), eye()], brow: [[0, 0], [0, 0]], mouth: { w: 40, open: 0, bend: 0, x: 0, tooth: 0 }, hands: null, feet: null, toe: [0, 0], glow: 0, color: 0, face: 0 });
/** Кисть относительно тела: место в осях тела и поворот поверх них. */
const by = (P: Pose, v: V3, yaw: number, pitch: number, roll: number, curl: number[], spread = 0.1): Hand => ({ p: at(P.c, P.m, v), m: basis(yaw, pitch, roll, P.m), curl, spread });
export class Kvadrat implements Life {
  T = 0; now = 'поза'; log = ['0.0 поза']; shade: RGB = [0.76, 0.68, 0.84]; P: Pose = HANG(); shot = 0; extra: Prim[] = []; dark = false;
  constructor(seed: number) { this.shot = seed; if (seed === 1) this.shade = [1, 1, 1]; if (seed === 2) this.proud(); if (seed === 3) this.burst(); if (seed === 4) this.sun(); if (seed === 5) this.kid(); }
  planes(): void {
    const p = (c: V3, roll: number, h: V3, m: typeof RED, yaw = 0.2): Prim => ({ ...box(c, basis(FWD + yaw, 0.1, roll), h, 1.2, m), noShadow: true });
    this.extra.push(...part('плоскости', [p([-58, -96, 172], 0.42, [3, 40, 25], YEL), p([60, -92, 196], 0.42, [3, 46, 5], RED), p([70, -88, 181], 0.42, [3, 30, 3], BLACK), p([-126, -90, 52], -0.5, [3, 11, 11], BLUE), p([-120, -80, 128], 0.42, [3, 5, 20], GREEN), p([-116, -84, 196], 0.42, [3, 9, 3.4], PINK)]));
  }
  proud(): void {
    this.planes(); const m = basis(FWD - 0.4, 0.06, 0.05), P = this.P = { ...HANG(), c: [-6, 0, 92] as V3, m, face: 1, glow: 0.04 };
    P.eyes = [eye({ open: 0.6, tilt: 0.1, x: -0.55, y: -0.25 }), eye({ open: 0.72, tilt: 0.02, x: -0.55, y: -0.25 })]; P.brow = [[-5, 0.14], [6, -0.16]]; P.mouth = { w: 30, open: 0, bend: 0.9, x: -6, tooth: 0 };
    P.hands = [by(P, [14, A + 9, -24], -1.45, -0.5, 0, [0.35, 0.4, 0.45, 0.2]), by(P, [48, -A - 27, 14], 0.35, 0.1, -0.16, [0.05, 0.95, 1, 0.85])]; P.feet = [[-34, 6, 0], [20, -2, 0]];
  }
  burst(): void {
    const m = basis(FWD - 0.3, 0.12, -0.08), P = this.P = { ...HANG(), c: [0, -10, 100] as V3, m, face: 1, color: 1 };
    P.eyes = [eye({ open: 1.1, x: -0.2, y: 0.1, pup: 0.62 }), eye({ open: 1.1, x: -0.2, y: 0.1, pup: 0.62 })]; P.brow = [[10, -0.2], [12, -0.2]]; P.mouth = { w: 26, open: 0.75, bend: -0.2, x: 0, tooth: 0 };
    P.hands = [by(P, [40, A + 26, 20], 0.2, 0.1, 0.5, [0, 0, 0, 0], 0.32), by(P, [34, -A - 28, 14], -0.2, 0.1, -0.5, [0, 0, 0, 0], 0.32)]; P.feet = [[-30, 2, 0], [28, 0, 0]];
    const sh = [[-104, 20, 186, 15], [-62, 40, 190, 9], [-20, 20, 198, 16], [40, 40, 186, 11], [92, 10, 190, 16], [110, 30, 140, 10], [106, 40, 78, 13], [-112, 30, 84, 11], [-92, 70, 40, 13], [66, 80, 34, 11], [-30, 90, 24, 8], [8, 10, 174, 7], [-116, 20, 138, 8], [70, 10, 172, 7], [104, 60, 44, 7], [-72, 90, 18, 6], [30, 100, 18, 7]];
    this.extra.push(...part('осколки', sh.map(([x, y, z, r], i) => { const n = 3 + (i % 3), a = i * 1.9; const q = box([x, y, z], basis(a, i * 0.8, i * 1.3), [2.2, r, r], 0.6, BLACK, (v) => (v[0] < -1 ? [PINK, YEL, BLUE, GREEN, RED][i % 5] : null)); q.cuts = Array.from({ length: n }, (_, k) => { const w = (k / n) * 6.283 + i; return { n: [0, Math.cos(w), Math.sin(w)] as V3, d: r * (0.45 + 0.3 * Math.abs(Math.sin(i * 3 + k * 5))) }; }); return q; })));
  }
  sun(): void {
    this.dark = true; this.shade = [1, 1, 1]; const m = basis(FWD - 0.22, 0.05, 0), P = this.P = { ...HANG(), c: [0, 0, 96] as V3, m, face: 1, glow: 1, size: [A + 4, A + 7, A - 1] as V3 };
    P.eyes = [eye({ open: 1.1, x: 0.1, y: 0.35, pup: 0.7 }), eye({ open: 1.1, x: -0.4, y: 0.35, pup: 0.7 })]; P.brow = [[9, -0.25], [9, -0.25]]; P.mouth = { w: 26, open: 0.05, bend: -0.4, x: 0, tooth: 0 };
    P.hands = [by(P, [A + 24, 19, -30], 3.14, 0, -1.32, [0.1, 0.1, 0.1, 1]), by(P, [A + 13, -19, -33], 3.14, 0, 1.32, [0.1, 0.1, 0.1, 1])]; P.feet = [[-26, 6, 0], [26, 2, 0]];
  }
  kid(): void {
    const m = basis(FWD - 0.5, -0.08, 0.06), P = this.P = { ...HANG(), c: [-46, -30, 94] as V3, m, face: 1, glow: 0.04 };
    P.eyes = [eye({ open: 0.8, tilt: 0.16, x: -0.6, y: -0.85 }), eye({ open: 1, tilt: 0.05, x: -0.6, y: -0.85 })]; P.brow = [[-3, 0.2], [9, -0.12]]; P.mouth = { w: 24, open: 0, bend: -0.8, x: -8, tooth: 0 };
    P.hands = [by(P, [14, A + 9, -24], -1.45, -0.5, 0, [0.35, 0.4, 0.45, 0.2]), by(P, [40, -A - 22, 6], 0.3, -0.2, -0.3, [0.8, 0.8, 0.8, 0.5])]; P.feet = [[-70, -20, 0], [-16, -30, 0]];
    const c: V3 = [70, 34, 47], k = basis(FWD + 0.16, 0, 0.09), W0 = 25, M: M3 = k, wob = (v: number, s: number) => Math.sin(v * 0.19 + s) * 1.6 + Math.sin(v * 0.43 + s * 2) * 0.9;
    const scr = box(c, M, [1.6, W0 + 3, W0 + 3], 0.8, KID, (q) => { const [, s, u] = q, a = Math.max(Math.abs(s + wob(u, 1)), Math.abs(u + wob(s, 3) + s * 0.09)); if (a > W0 - 2.6) return KID; for (const e of [-1, 1]) { const r = hyp(s - e * 9.5, u - 6 - e * 1.4); if (r < 7.6) return r < 3 ? KID : r > 6.4 ? KID : CREAM; } if (Math.abs(s) < 12 && Math.abs(u + 10 - s * s * 0.055) < 1.7) return RED; return Math.sin((s + u * 0.8 + wob(u, 5)) * 1.15) > 0.72 ? CREAM : KID; });
    const o = (v: V3) => at(c, M, v), st = (a: V3, b: V3) => cone(o(a), o(b), 1.3, 1.3, KID);
    this.extra.push(...part('малыш', [scr, st([0, 9, -26], [0, 11, -43]), st([0, 11, -43], [2, 17, -45]), st([0, -9, -26], [0, -10, -43]), st([0, -10, -43], [2, -16, -45]), st([0, 27, 0], [2, 42, 15]), st([0, -27, 0], [2, -42, 16]), ...[-0.6, 0, 0.6].flatMap((a) => [1, -1].map((e) => st([2, e * 42, 15.5], [2, e * (42 + Math.cos(a + 0.7) * 6), 15.5 + Math.sin(a + 0.7) * 6])))]));
  }
  tick(): void { this.T += 1 / 24; }
  bodies(): Body[] { return [{ ink: INK, prims: [...body(this.P), ...limbs(this.P)] }, { ink: INK, prims: this.extra }]; }
  marks(): Record<string, V3> { return { куб: this.P.c }; }
  back(px: Px): void { if (this.dark) { const [x, y] = project(this.P.c); night(px, x, y, this.T); } else field(px); }
}
const KID = R('#20143a', '#2a1c50', '#342466', '#40307c');
void add; void ell;
