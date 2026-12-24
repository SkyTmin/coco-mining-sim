// Жизнь героя: пружины держат позу, занятия — генераторы («сделай так, подожди 0.4 с»). Каждый круг фона, если занятие
// кончилось и всё улеглось, он ровно в исходной позе: тут режется запись для Roblox.
import type { Body, Life } from '../engine/frame';
import { rng, Springs, type RGB, type V3 } from '../engine/all';
export type Play = Generator<number, void, void>;
export abstract class Actor<K extends string> implements Life {
  T = 0; n = 0; now = 'стоит'; log: string[] = ['0.0 стоит']; home = true; abstract shade: RGB; s: Springs<K>; rnd: () => number; next: string | null = null;
  abstract acts: Record<string, [number, () => Play]>; private g: Play | null = null; private w = 0; private past: string[] = [];
  constructor(seed: number, private def: Record<K, readonly [number, number, number]>, public round = 4) { this.s = new Springs(def); this.rnd = rng(seed); }
  get p() { return this.s.now; }
  go(k: Partial<Record<K, number>>) { Object.assign(this.s.to, k); }
  set(k: Partial<Record<K, number>>) { Object.assign(this.s.to, k); Object.assign(this.s.now, k); for (const i in k) this.s.v[i as K] = 0; }
  hit(k: K, v: number) { this.s.hit(k, v); }
  rest(...k: K[]) { if (!k.length) this.s.rest(); else for (const i of k) this.s.to[i] = this.def[i][0]; }
  chance(p: number) { return this.rnd() < p; }
  start(a: string) { this.begin(a); }
  poke(_p: V3) { if (this.now === 'стоит') this.next = this.onPoke; }
  onPoke = '';
  private begin(a: string) { this.now = a; this.log.push(`${this.T.toFixed(1)} ${a}`); this.g = this.acts[a][1](); this.w = 0; this.home = false; this.past.push(a); if (this.past.length > 2) this.past.shift(); }
  private choose() { if (this.next) { const a = this.next; this.next = null; return a; } const L = Object.entries(this.acts).filter(([k]) => !this.past.includes(k) || k === 'стоит'), sum = L.reduce((a, [, v]) => a + v[0], 0); let x = this.rnd() * sum; for (const [k, v] of L) if ((x -= v[0]) < 0) return k; return L[0][0]; }
  /** Каждый такт: то, что живёт само (снаряды, капли). */
  always(_dt: number): void {}
  /** Всё улеглось кроме пружин? */
  calm(): boolean { return true; }
  tick(): void {
    this.n++; this.T = this.n / 24; const dt = 1 / 24; if (this.home) this.begin(this.choose()); this.home = false; this.s.step(dt); this.always(dt);
    if (this.g) { if (this.w > 0) this.w--; else { const r = this.g.next(); if (r.done) { this.g = null; this.s.rest(); } else this.w = Math.max(0, Math.round(r.value * 24) - 1); } }
    else if (this.n % Math.round(this.round * 24) === 0 && this.calm()) { let m = 0; for (const k in this.def) m = Math.max(m, Math.abs(this.s.now[k] - this.def[k][0]) + Math.abs(this.s.v[k]) * 0.1); if (m < 0.06) { for (const k in this.def) { this.s.now[k] = this.def[k][0]; this.s.v[k] = 0; } this.home = true; } }
  }
  abstract bodies(): Body[]; abstract marks(): Record<string, V3>; back(): void {}
}
