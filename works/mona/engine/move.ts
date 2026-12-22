// Физика движения. Здесь нет ни одного готового движения: только то, что делает своё движение живым.
import { add, hyp, len, mix, mixV, sub, type V3 } from './math';

/** Пружины: ставишь цель, тело доезжает само с перелётом. Описание: [покой, скорость, вязкость]; вязкость 0.5 — качается, 1 — без перелёта. */
export class Springs<K extends string> {
  to = {} as Record<K, number>; now = {} as Record<K, number>; v = {} as Record<K, number>;
  private keys: K[];
  constructor(private def: Record<K, readonly [number, number, number]>) {
    this.keys = Object.keys(def) as K[];
    for (const k of this.keys) { this.to[k] = this.now[k] = def[k][0]; this.v[k] = 0; }
  }
  /** Вернуть цели к покою. */
  rest(): void { for (const k of this.keys) this.to[k] = this.def[k][0]; }
  /** Толкнуть: мгновенная скорость, дальше гасит пружина. */
  hit(k: K, v: number): void { this.v[k] += v; }
  step(dt: number): void {
    const h = dt / 2;
    for (const k of this.keys) { const [, f, z] = this.def[k]; for (let i = 0; i < 2; i++) { this.v[k] += ((this.to[k] - this.now[k]) * f * f - this.v[k] * 2 * z * f) * h; this.now[k] += this.v[k] * h; } }
  }
}

/** Верёвка: волосы, хвост, ткань, провод. root — где держится; pull — ветер и прочие силы; out — вытолкнуть точку из тела (см. press в solid.ts). */
export class Rope {
  p: V3[]; private o: V3[];
  constructor(root: V3, n: number, private link: number, private damp = 0.97) {
    this.p = Array.from({ length: n }, (_, i): V3 => [root[0], root[1], root[2] - i * link]); this.o = this.p.map((v) => [...v] as V3);
  }
  step(dt: number, root: V3, pull: (i: number) => V3, out?: (p: V3, i: number) => V3): void {
    if (dt <= 0) return;
    const N = 3, h = dt / N, from = this.p[0], { p, o, link } = this;
    for (let s = 1; s <= N; s++) {
      for (let i = 1; i < p.length; i++) {
        const q = p[i], v = sub(q, o[i]), a = pull(i);
        o[i] = q;
        p[i] = [q[0] + v[0] * this.damp + a[0] * h * h, q[1] + v[1] * this.damp + a[1] * h * h, q[2] + v[2] * this.damp + (a[2] - 300) * h * h];
      }
      p[0] = mixV(from, root, s / N);
      for (let k = 0; k < 4; k++) for (let i = 1; i < p.length; i++) {
        const d = sub(p[i], p[i - 1]), l = len(d) || 1, e = (l - link) / l;
        if (i === 1) p[i] = add(p[i], d, -e); else { p[i - 1] = add(p[i - 1], d, e * 0.35); p[i] = add(p[i], d, -e * 0.65); }
      }
      if (out) for (let i = 1; i < p.length; i++) p[i] = out(p[i], i);
    }
  }
  /** Перенести вместе с героем, если он переместился прыжком. */
  shift(d: V3): void { this.p = this.p.map((v) => add(v, d)); this.o = this.o.map((v) => add(v, d)); }
}

/** Ступни: стоят прибитыми, пока тело не уедет от них; тогда ступня переступает. Группы шагают по очереди. */
export class Feet {
  f: { p: V3; from: V3; t: number; g: number }[];
  /** g — номер группы для каждой ноги; stride — на сколько тело уезжает до шага; time — длительность шага, с; lift — высота. */
  constructor(home: V3[], groups: number[], public stride: number, public time: number, public lift: number) {
    this.f = home.map((p, i) => ({ p: [...p] as V3, from: [...p] as V3, t: -1, g: groups[i] }));
  }
  /** home — где ступням удобно сейчас, v — скорость тела; возвращает номера ступней, коснувшихся земли. */
  step(dt: number, home: V3[], v: V3): number[] {
    const down: number[] = [], air = this.f.find((q) => q.t >= 0)?.g;
    let go = -1, far = this.stride;
    if (air === undefined) this.f.forEach((q, i) => { const d = hyp(home[i][0] - q.p[0], home[i][1] - q.p[1]); if (d > far) { far = d; go = q.g; } });
    this.f.forEach((q, i) => {
      if (go >= 0 && q.g === go) { q.t = 0; q.from = q.p; }
      if (q.t < 0) return;
      q.t += dt / this.time;
      const k = Math.min(1, q.t), left = (1 - k) * this.time + this.stride / (2 * (len(v) || 1e9)), e = k * k * (3 - 2 * k);
      const to = add(home[i], v, Math.min(left, 0.6));
      q.p = [mix(q.from[0], to[0], e), mix(q.from[1], to[1], e), mix(q.from[2], home[i][2], e) + Math.sin(Math.PI * k) * this.lift];
      if (k >= 1) { q.t = -1; q.p[2] = home[i][2]; down.push(i); }
    });
    return down;
  }
}
