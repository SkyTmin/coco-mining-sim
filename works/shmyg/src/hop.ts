// Прыжок тушканчика: присел пружиной, толкнулся, задние лапы тянутся следом, потом выносятся вперёд, приземлился и просел.
import { clamp, mix, type V3 } from '../engine/all';
interface One { b: V3; h: number; T: number; pre: number }
const ez = (k: number) => k * k * (3 - 2 * k);
export class Hopper {
  a: V3; off = 0; u = -1; land = false; off0 = false; dirX = 0; private q: One[] = []; private t = 0; private cur: One | null = null; private after = -1;
  constructor(public g: V3, private dip = 7) { this.a = [...g]; }
  get busy(): boolean { return !!this.cur || this.q.length > 0; }
  /** Прыжками до точки b: step — длина одного прыжка. */
  to(b: V3, h = 13, T = 0.36, step = 34, pre = 0.13): void {
    const from = this.q.length ? this.q[this.q.length - 1].b : this.cur ? this.cur.b : this.g, d = Math.hypot(b[0] - from[0], b[1] - from[1]), n = Math.max(1, Math.round(d / step));
    for (let i = 1; i <= n; i++) this.q.push({ b: [mix(from[0], b[0], i / n), mix(from[1], b[1], i / n), mix(from[2], b[2], i / n)], h, T, pre });
  }
  stop(g?: V3): void { this.q = []; this.cur = null; this.u = -1; this.off = 0; this.after = -1; if (g) this.g = [...g]; }
  step(dt: number): void {
    this.land = this.off0 = false;
    if (!this.cur && this.q.length) { this.cur = this.q.shift()!; this.a = [...this.g]; this.t = 0; this.dirX = this.cur.b[0] - this.a[0]; }
    if (this.cur) {
      const c = this.cur; this.t += dt; const base = this.after >= 0 ? -this.dip * 0.8 * (1 - ez(clamp(this.after / 0.2))) : 0; if (this.after >= 0) this.after += dt;
      if (this.t < c.pre) { this.off = mix(base, -this.dip, ez(this.t / c.pre)); return; }
      if (this.u < 0) this.off0 = true; this.after = -1; this.u = clamp((this.t - c.pre) / c.T); const u = this.u;
      this.g = [mix(this.a[0], c.b[0], u), mix(this.a[1], c.b[1], u), mix(this.a[2], c.b[2], u) + 4 * c.h * u * (1 - u)]; this.off = -this.dip * Math.max(0, 1 - u * 5) + 3 * Math.sin(Math.min(1, u * 1.6) * Math.PI);
      if (u >= 1) { this.g = [...c.b]; this.cur = null; this.u = -1; this.land = true; this.after = 0; }
      return;
    }
    if (this.after >= 0) { this.after += dt; const k = clamp(this.after / 0.3); this.off = -this.dip * Math.sin(Math.min(1, k * 1.7 + 0.25) * Math.PI) * (k < 0.44 ? 1 : 0); if (k >= 1) { this.after = -1; this.off = 0; } } else this.off = 0;
  }
}
