// Вечер Мурлена: стоит в круге света с палочкой, показывает номер, а когда выходит луна — оборачивается ночным двойником:
// парит в кольце карт или исчезает в плаще и вылезает из цилиндра. Потом хлопок гасит ночь, и цилиндр падает на уши.
// Каждый номер начинается и кончается в одной позе на стыке круга огней.
import { F3, H, mapRig, project, Rig, rng, solids, W, type RGB, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { landing, magic } from './fx';
import { DOORWAY, figure, flyCard, gateOf, portal, YAW, type Pose } from './hero';
import { beats, clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { ACTS, BAR, barAt, BODY, FAR, H as SPOT, HOMESCALE, ORDER, roadPose, type P2, type Step } from './ways';
import { HOME, ROUND, SHADE } from './world';

export { ACTS };
const SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Размер героя: одна единица скелета в единицах мира. */
const M1 = BODY, M2 = 1.34, SEAT = 35;

export class Murlen implements Life, View {
  T = 0; now = 'выходит'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0];
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY> } | null = null; /** Глубина мира, на которой он сейчас. */ depth = 0;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); }
  // ——— расписание ———
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(clips[c].seconds * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 60) / R) * R - this.n - used + (this.rnd() < 0.35 ? R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 72)) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 150) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act]?.() ?? [{ clip: act, n: 0 } as Step]).map((s) => (s.road || s.n ? s : { ...s, n: Math.round((clips[s.clip]?.seconds ?? 2) * 24) - (s.skip ?? 0) })); }
  /** Где он сейчас в мире. */
  private place(t: number): V3 { const s = this.step, T = s.road; if (T) { const q = Math.max(0, Math.min(T.n, t * 24)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u; return [f(T.x), f(T.y), f(T.z)]; } const a = s.at ?? SPOT; return [a[0], a[1], 0]; }
  private go(q: Step[], name: string): void { this.from = this.pose(this.step.clip, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip !== 'idle') return; const q = [this.rnd() < 0.5 ? this.plan('happy') : this.plan('look')].flat(); this.fill(q); this.go(q, 'касание'); }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : ((s.skip ?? 0) + f) / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.time(this.step.n)); this.f = 0; this.i++; const s = this.q[this.i]; if (s?.skip && s.tag !== 'там') this.from = null; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = null; if (this.f === 0) this.memo.clear();
    const s = this.step, fr = (s.skip ?? 0) + this.f, { P } = this.bare(), on = (a: number, b: number) => fr >= a && fr < b;
    this.depth = this.place(this.time())[1] + P.dy * M1; this.leap = !!s.road?.air || ['show', 'happy', 'happy-f2', 'phase', 'trick_b-f2'].includes(s.clip) || (s.clip === 'trick' && (on(2, 24) || on(150, 174))) || (s.clip === 'trick_b' && on(74, 134)) || (s.clip === 'trick-f2' && (on(6, 34) || on(94, 122))) || P.hidden; this.flash = P.flash * 0.12;
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { if (this.step.road && clip === this.step.clip) return roadPose(this.step, t * 24); return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = (t * 24 - (this.step.skip ?? 0)) / 7; if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return ['pitch', 'roll', 'twist', 'hatSpin', 'shaftPitch', 'yaw'].includes(n) ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; }; // полный оборот уже сделан: крутить обратно незачем
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n) && !n.startsWith('ring') && !(this.step.road && (n.startsWith('goal.f') || n.startsWith('aim_')))) o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Где стоит герой: сдвиг и размер — в единицах скелета (прыжок сквозь карту, выход из цилиндра). */
  private spot(P: Pose): { pt: (p: V3) => V3; k: number } { const m = M1 + (M2 - M1) * P.form, q = m * P.k, B = this.place(this.at), x = B[0] + P.dx * m, y = B[1] + P.dy * m, z = B[2] + P.dz * m; return { pt: (p) => [x + p[0] * q, y + p[1] * q, z + p[2] * q], k: q }; }
  /** Вещи фокуса живут на сцене и за героем не ездят. */
  private still(P: Pose): { pt: (p: V3) => V3; k: number } { const m = M1 + (M2 - M1) * P.form; const B = this.place(this.at); return { pt: (p) => [B[0] + p[0] * m, B[1] + p[1] * m, B[2] + p[2] * m], k: m }; }
  private body(P: Pose): Pose { const at = this.spot(P), st = this.still(P); mapRig(P.r, at.pt, at.k); if (P.clip !== null) P.r.clipZ = P.clip * st.k; if (P.gate) { const B = this.place(this.at); P.r.gone = gateOf(st.k, B[0], B[1], 0, P.gate > 1); }; mapRig(P.still, st.pt, st.k); return P; }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; this.at = this.time(); const s = this.step, P = figure(this.sample, s.clip, this.time(), true), pts = this.flat(P); this.world(P); this.full = null; return (this.cur = { key, P, pts }); }
  private at = 0;
  private world(P: Pose): void { const a = this.spot(P).pt, b = this.still(P).pt; for (const n in P.j) P.j[n] = (LOOSE.has(n) || (P.j.freeHat && n.startsWith('hat')) ? b : a)(P.j[n]); }
  private flat(P: Pose): Record<string, XY> { const o: Record<string, XY> = {}, a = this.spot(P).pt, b = this.still(P).pt; for (const n in P.j) { const q = project((LOOSE.has(n) || (P.j.freeHat && n.startsWith('hat')) ? b : a)(P.j[n])); o[n] = [q[0] / K, q[1] / K]; } return o; }
  /** Полное тело — только когда кадр рисуют или проверяют. */
  private cooked(): Pose { this.bare(); return (this.full ??= this.body(figure(this.sample, this.step.clip, this.time()))); }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) { const was = this.at; this.at = t; this.memo.set(key, (v = this.flat(figure(this.sample, s.clip, t, true)))); this.at = was; } return v; }
  private input(backdrop: Pen, under: Pen, above: Pen): FxInput {
    const s = this.step, t = this.time(), len = s.idle ? 3 : ((s.skip ?? 0) + s.n) / 24, B = this.place(t), pb = project(B), v = pb[3] / HOMESCALE, moved = Math.abs(v - 1) > 1e-4 || Math.abs(pb[0] - HOME[0]) > 0.01 || Math.abs(pb[1] - HOME[1]) > 0.01, tx = moved ? (pb[0] - HOME[0] * v) / K : 0, ty = moved ? (pb[1] - HOME[1] * v) / K : 0;
    const back = (o: Record<string, XY>): Record<string, XY> => { if (!moved) return o; const q: Record<string, XY> = {}; for (const n in o) q[n] = [(o[n][0] - tx) / v, (o[n][1] - ty) / v]; return q; }, pts = back(this.bare().pts);
    if (moved) for (const p of [backdrop, under, above]) p.view = [v, tx, ty]; // искры и дым нарисованы для исходного места: перо переезжает за героем и мельчает вместе с ним
    return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = back(this.points(Math.min(q, len)))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: () => {}, flash: () => {} };
  }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void {
    const s = this.step, T = s.road; magic(this.input(p.backdrop, p.under, p.above), this.T % ROUND, s.tag);
    const dust = (B: V3, age: number, size = 5, blue = false) => { const g = project(B), z = g[3] / HOMESCALE; for (const q of [-1, 1]) for (const e of [p.under]) landing(e, [g[0] / K + q * 13 * z, g[1] / K], age, size * z, blue); };
    if (T && s.clip === 'road-hop') for (let k = Math.max(1, this.f - 10); k <= this.f; k++) if (T.g[k - 1] === 1 && T.g[k] !== 1 && T.z[k] < 1) dust([T.x[k], T.y[k], 0], this.f - k, s.tag === 'цилиндр' ? 3.4 : 5, s.tag === 'цилиндр');
    if (s.tag === 'две двери') { const b = beats.trick_b, a = this.f - b.cardLand - 18; if (a >= 0) dust(this.farDoor(), a, 5); }
    if (s.tag === 'обратно') { const a = this.f + (s.skip ?? 0) - 126; if (a >= 0) dust(this.farDoor(), a, 6); }
  }
  private farDoor(): V3 { return [FAR[0] + DOORWAY.x * M1, FAR[1] + DOORWAY.y * M1, 0]; }
  /** Вещи, которые живут не там, где он: вторая дверь у занавеса, летящая к ней карта, трапеция. */
  private more(): Rig[] {
    const s = this.step, fr = (s.skip ?? 0) + this.f, out: Rig[] = [], b = beats.trick_b, at = (B: P2) => (p: V3): V3 => [B[0] + p[0] * M1, B[1] + p[1] * M1, p[2] * M1], ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
    if (s.tag === 'две двери' && fr >= b.throwUp + 6) { const r = new Rig(), k = (fr - b.throwUp - 6) / 24; if (k < 1) { const A: V3 = [SPOT[0] + 26, SPOT[1] - 24, 100], D = this.farDoor(), q: V3 = [A[0] + (D[0] - A[0]) * k, A[1] + (D[1] - A[1]) * k, A[2] + (8 - A[2]) * k + 60 * 4 * k * (1 - k) * 0.5]; flyCard(r, q, k, 11 * M1); } else { portal(r, 11 + (DOORWAY.h - 11) * ease((fr - b.throwUp - 30) / 14), 0, false); mapRig(r, at(FAR), M1); } out.push(r); }
    if (s.tag === 'обратно' && fr < 138) { const r = new Rig(), k = ease((fr - 126) / 10); if (k < 1) { portal(r, DOORWAY.h * (1 - k) + 2 * k, k * 4, false); mapRig(r, at(FAR), M1); out.push(r); } }
    if (s.tag === 'там') { const r = new Rig(); portal(r, DOORWAY.h, 0, true); mapRig(r, at(SPOT), M1); out.push(r); }
    const q = barAt(s.tag, this.f, s.n); if (q) { const r = new Rig(), y = q[0], z = BAR.z + (y - BAR.y) ** 2 / (2 * BAR.rope) + q[1], top = (x: number, h: number): V3 => [x, y + ((BAR.y - y) * h) / BAR.rope, z + h]; r.tag = 'трапеция'; r.cap([-BAR.half - 5, y, z], [BAR.half + 5, y, z], 1.7, 1.7, WOOD); for (const e of [-1, 1]) { const x = e * BAR.half; r.cap([x + e * 2.6, y, z], [x + e * 6, y, z], 2.3, 2.3, BRASS); for (let h = 0; h < 300; h += 12) r.cap(top(x, h), top(x, h + 12), 0.85, 0.85, (h / 12) & 1 ? ROPE : ROPE2); r.cap(top(x, 1.5), top(x, 6), 1.5, 1.5, BRASS); } out.push(r); }
    return out;
  }
  scene(): Scene { const P = this.cooked(); return { rig: P.hidden ? null : P.r, still: P.still, form: P.form, more: this.more() }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const P = this.body(figure(this.sample, this.step.clip, this.time(), false, true)); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => { const s = t.slice(-1); if (/^(палец|кисть)[ЛП]$/.test(t)) return 'кисть' + s; return ['тело', 'голова', 'хвост', 'цилиндр', 'палочка', 'рукаЛ', 'рукаП', 'ногаЛ', 'ногаП'].includes(t) ? t : null; }), ink: [16, 8, 30] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap ? 99 : Math.max(0, p[2])] as V3; }); }
  back(): void {}
}
const tone = (...h: number[][]) => ({ T: h as RGB[] }), WOOD = tone([74, 22, 38], [125, 47, 34], [176, 90, 38], [217, 138, 56], [245, 185, 92]), BRASS = tone([122, 50, 8], [201, 118, 26], [255, 185, 46], [255, 229, 138], [255, 255, 255]), ROPE = tone([122, 47, 58], [184, 96, 74], [232, 168, 104], [255, 220, 156], [255, 243, 207]), ROPE2 = tone([61, 5, 34], [110, 10, 44], [168, 20, 50], [220, 47, 60], [255, 106, 85]);
/** Точки вещей, которые стоят на сцене сами. */
const LOOSE = new Set(['door', 'doorAt', 'freeHat', 'floor']);
