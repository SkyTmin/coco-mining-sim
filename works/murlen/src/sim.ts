// Вечер Мурлена: стоит в круге света с палочкой, показывает номер, а когда выходит луна — оборачивается ночным двойником:
// парит в кольце карт или исчезает в плаще и вылезает из цилиндра. Потом хлопок гасит ночь, и цилиндр падает на уши.
// Каждый номер начинается и кончается в одной позе на стыке круга огней.
import { groundAt, H, mapRig, project, rng, solids, W, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { magic } from './fx';
import { figure, gateOf, type Pose } from './hero';
import { clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { ROUND, SHADE } from './world';

/** Номер программы: какие сцены идут подряд. */
export const ACTS: Record<string, string[]> = { голуби: ['trick'], дверь: ['trick_b'], левитация: ['phase', 'idle-f2', 'trick-f2', 'happy-f2', 'idle-f2', 'calm'], исчезновение: ['phase', 'idle-f2', 'trick_b-f2', 'happy-f2', 'calm'] };
const ORDER = [['голуби', 'левитация'], ['дверь', 'исчезновение']], SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Размер героя: одна единица скелета в единицах мира. */
const M1 = 1.46, M2 = 1.34, HOME: XY = [142, 316], G0 = groundAt(HOME[0], HOME[1])!;
interface Step { clip: string; n: number; idle?: number }

export class Murlen implements Life, View {
  T = 0; now = 'выходит'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0];
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY> } | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); }
  // ——— расписание ———
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(clips[c].seconds * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 60) / R) * R - this.n - used + (this.rnd() < 0.35 ? R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 72)) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 150) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act] ?? [act]).map((c) => ({ clip: c, n: Math.round((clips[c]?.seconds ?? 2) * 24) })); }
  private go(q: Step[], name: string): void { this.from = this.pose(this.step.clip, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip !== 'idle') return; const q = [this.rnd() < 0.5 ? this.plan('happy') : this.plan('look')].flat(); this.fill(q); this.go(q, 'касание'); }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : f / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.step.n / 24); this.f = 0; this.i++; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = null; if (this.f === 0) this.memo.clear();
    const s = this.step, fr = this.f, { P } = this.bare(), on = (a: number, b: number) => fr >= a && fr < b;
    this.leap = ['show', 'happy', 'happy-f2', 'phase', 'trick_b-f2'].includes(s.clip) || (s.clip === 'trick' && (on(2, 24) || on(110, 134))) || (s.clip === 'trick_b' && on(74, 134)) || (s.clip === 'trick-f2' && (on(6, 34) || on(94, 122))) || P.hidden; this.flash = P.flash * 0.12;
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = t * 24 / 7; if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return ['pitch', 'roll', 'twist', 'hatSpin', 'shaftPitch'].includes(n) ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; }; // полный оборот уже сделан: крутить обратно незачем
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n)) o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Где стоит герой: сдвиг и размер — в единицах скелета (прыжок сквозь карту, выход из цилиндра). */
  private spot(P: Pose): { pt: (p: V3) => V3; k: number } { const m = M1 + (M2 - M1) * P.form, q = m * P.k, x = G0[0] + P.dx * m, y = G0[1] + P.dy * m, z = P.dz * m; return { pt: (p) => [x + p[0] * q, y + p[1] * q, z + p[2] * q], k: q }; }
  /** Вещи фокуса живут на сцене и за героем не ездят. */
  private still(P: Pose): { pt: (p: V3) => V3; k: number } { const m = M1 + (M2 - M1) * P.form; return { pt: (p) => [G0[0] + p[0] * m, G0[1] + p[1] * m, p[2] * m], k: m }; }
  private body(P: Pose): Pose { const at = this.spot(P), st = this.still(P); mapRig(P.r, at.pt, at.k); if (P.clip !== null) P.r.clipZ = P.clip * st.k; if (P.gate) P.r.gone = gateOf(st.k, G0[0], G0[1], 0, P.gate > 1); mapRig(P.still, st.pt, st.k); return P; }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const s = this.step, P = figure(this.sample, s.clip, this.time(), true), pts = this.flat(P); this.world(P); this.full = null; return (this.cur = { key, P, pts }); }
  private world(P: Pose): void { const a = this.spot(P).pt, b = this.still(P).pt; for (const n in P.j) P.j[n] = (LOOSE.has(n) || (P.j.freeHat && n.startsWith('hat')) ? b : a)(P.j[n]); }
  private flat(P: Pose): Record<string, XY> { const o: Record<string, XY> = {}, a = this.spot(P).pt, b = this.still(P).pt; for (const n in P.j) { const q = project((LOOSE.has(n) || (P.j.freeHat && n.startsWith('hat')) ? b : a)(P.j[n])); o[n] = [q[0] / K, q[1] / K]; } return o; }
  /** Полное тело — только когда кадр рисуют или проверяют. */
  private cooked(): Pose { this.bare(); return (this.full ??= this.body(figure(this.sample, this.step.clip, this.time()))); }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) this.memo.set(key, (v = this.flat(figure(this.sample, s.clip, t, true)))); return v; }
  private input(backdrop: Pen, under: Pen, above: Pen): FxInput { const s = this.step, t = this.time(), { pts } = this.bare(), len = s.idle ? 3 : s.n / 24; return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = this.points(Math.min(q, len))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: () => {}, flash: () => {} }; }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void { magic(this.input(p.backdrop, p.under, p.above)); }
  scene(): Scene { const P = this.cooked(); return { rig: P.hidden ? null : P.r, still: P.still, form: P.form }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const P = this.body(figure(this.sample, this.step.clip, this.time(), false, true)); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => { const s = t.slice(-1); if (/^(палец|кисть)[ЛП]$/.test(t)) return 'кисть' + s; return ['тело', 'голова', 'хвост', 'цилиндр', 'палочка', 'рукаЛ', 'рукаП', 'ногаЛ', 'ногаП'].includes(t) ? t : null; }), ink: [16, 8, 30] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap ? 99 : Math.max(0, p[2])] as V3; }); }
  back(): void {}
}
/** Точки вещей, которые стоят на сцене сами. */
const LOOSE = new Set(['door', 'doorAt', 'freeHat', 'floor']);
