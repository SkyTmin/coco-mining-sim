// Жизнь Раската: стоит на пике, показывает трюк, иногда будит бурю и во второй форме делает то, чего в первой не может,
// а потом отдаёт бурю обратно Глазу. Каждое занятие начинается и кончается в одной позе на стыке круга неба.
import { groundAt, H, mapRig, project, rng, solids, W, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { EYE, stormEffects } from './fx';
import { figure, type Pose } from './hero';
import { beats, clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { ACTS, DASH, HOME as SPOT, ORDER, roadPose, type Step } from './ways';
import { CALM, clamp01, ROUND, SHADE, type Sky } from './world';

const SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Размер героя: одна единица скелета в единицах мира. */
const M1 = 2.78 * 1.12, M2 = 2.78, h0 = project([SPOT[0], SPOT[1], 0]), HOME: XY = [h0[0], h0[1]], PPU = h0[3], EYE0 = { ...EYE }, G0 = groundAt(HOME[0], HOME[1])!;
const FLY = new Set(['trick_c-f2']);

export class Raskat implements Life, View {
  T = 0; depth = 0; now = 'выходит'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0]; heaven: Sky = { ...CALM, lights: [] };
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY> } | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); }
  // ——— расписание ———
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(clips[c].seconds * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 60) / R) * R - this.n - used; let a = lead ? Math.round(left * 0.4) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 150) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act]?.() ?? [{ clip: act, n: 0 } as Step]).map((s) => (s.road || s.n ? s : { ...s, n: Math.round((clips[s.clip]?.seconds ?? 2) * 24) })); }
  private go(q: Step[], name: string): void { this.from = this.pose(this.step.clip, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip === 'sleep') { const at = this.step.at, w = this.q.find((s, k) => k > this.i && s.road), q: Step[] = this.plan('wake_startled').map((s) => ({ ...s, at })); if (w) q.push(w); this.fill(q); this.go(q, 'разбудили'); return; } if (this.step.clip !== 'idle') return; const q = [this.rnd() < 0.5 ? this.plan('happy') : this.plan('look')].flat(); this.fill(q); this.go(q, 'касание'); }
  /** Где он сейчас в мире: точка дороги, место рывка или место занятия. */
  private place(t: number): V3 {
    const s = this.step, T = s.road, B: V3 = s.at ? [s.at[0], s.at[1], 0] : [SPOT[0], SPOT[1], 0]; if (T) { const q = Math.max(0, Math.min(T.n, t * 24)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u; return [f(T.x), f(T.y), f(T.z)]; }
    if (s.clip !== 'trick') return B; const p = this.pose(s.clip, t), n = Math.round(p.wx ?? 0); if (!n) return B; const D = DASH[n - 1], k = p.back ?? 0; return [D[0] + (B[0] - D[0]) * k, D[1] + (B[1] - D[1]) * k, D[2] + (B[2] - D[2]) * k];
  }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : f / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.step.n / 24); this.f = 0; this.i++; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = null; if (this.f === 0) this.memo.clear(); this.depth = this.place(this.time())[1];
    const s = this.step, fr = this.f, { P } = this.bare(); this.leap = !!s.road?.air || s.clip === 'wake_startled' || s.clip === 'phase' || (s.clip === 'trick' && fr < 162) || s.clip === 'trick_c-f2' || s.clip === 'show' || s.clip === 'happy' || (s.clip === 'happy-f2' && fr > 4 && fr < 30) || (s.clip === 'trick-f2' && fr > 18 && fr < 164) || (s.clip === 'trick_c' && fr > 84 && fr < 206) || (s.clip === 'trick_b-f2' && fr > 165 && fr < 174) || s.clip === 'calm' || P.hidden;
    // вспышки, свет и Глаз бури — числами, до рисования
    const L: Sky['lights'] = []; this.flash = 0; const mute = new Pen(null as never); mute.mute = true; stormEffects(this.input(mute, mute, mute, L)); this.sky(s, fr, L);
    const hit = (b: number, a: number) => { const g = fr - b; return g >= 0 && g < 6 ? Math.round(a * (1 - g / 6)) * (g % 2 ? -1 : 1) : 0; }, B = beats; this.shift = [0, s.clip === 'trick' ? hit(B.trick.land, 3) : s.clip === 'trick_b' ? hit(B.trick_b.slam, 3) : s.clip === 'trick_c' ? hit(B.trick_c.slam, 3) : s.clip === 'trick_c-f2' ? hit(B['trick_c-f2'].impact, 5) : s.clip === 'show' ? hit(B.show.strike, 4) : 0];
  }
  private sky(s: Step, fr: number, lights: Sky['lights']): void {
    const h = this.heaven, storm = this.pose(s.clip, this.time()).form ?? 0, x = this.cur!.pts.body?.[0] ?? W / 4; let open = CALM.open, rage = 0, rune = CALM.rune, gx = 0, gy = CALM.gy, pup = CALM.pup; const c = s.clip, on = (a: number, b: number) => fr >= a && fr < b;
    if (storm > 0.3) { open = 0.8; rage = 0.6; rune = 0.95; gx = clamp01((x * 2) / W) * 2 - 1; gy = 0.7; pup = 0.25; } if (c === 'look' && on(6, 26)) open = 0.55; if (c === 'trick_b' && on(12, 40)) { open = 0.9; pup = 0.15; } if (c === 'trick_c' && on(196, 236)) { open = 1.1; pup = 0.9; } if (c === 'phase') { open = 1; rage = 1; pup = 0.1; } if (c === 'calm' && on(12, 48)) { open = 1.2; pup = 1; rage = 0; } if (c === 'show' && fr < 60) { open = 1; gy = 0.8; }
    const to = { open, rage, rune, gx, gy, pup }, idle = c === 'idle' && s.n - fr < 24; for (const k of ['open', 'rage', 'rune', 'gx', 'gy', 'pup'] as const) { h[k] += (to[k] - h[k]) * (idle ? 0.35 : 0.14); if (idle && s.n - fr < 8) h[k] = CALM[k]; } h.lights = lights.slice(-6);
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { if (this.step.road && clip === this.step.clip) return roadPose(this.step, t * 24); return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = t * 24 / 7; if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return n === 'pitch' || n === 'roll' || n === 'yaw' ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; }; // после сальто он уже стоит: крутить обратно незачем
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n) && n !== 'twist' && n !== 'ringSpin' && n !== 'spearSpin' && !n.startsWith('goal.f')) o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Куда ставится фигура: рывки — настоящие места на полу, размер — как задумано в трюке. */
  private spot(P: Pose, clip: string, t: number): { pt: (p: V3) => V3; k: number } {
    const m = M1 + (M2 - M1) * P.form, sky = FLY.has(clip) && P.dy < 0, g = groundAt(HOME[0] + P.dx * 1.15, HOME[1] + (sky ? 0 : P.dy * (P.dy < 0 ? 1.15 : 1.3))) ?? [0, 0, 0], z = sky ? -P.dy * 1.05 : 0, k = (m * PPU) / project(g)[3], a = k * P.sx, b = k * P.sy, B = this.place(t), X = B[0] + g[0] - G0[0], Y = B[1] + g[1] - G0[1], Z = B[2] + z;
    return { pt: (p) => [X + p[0] * a, Y + p[1] * a, Z + p[2] * b], k: Math.sqrt(a * b) };
  }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const s = this.step, P = figure(this.sample, s.clip, this.time(), true), at = this.spot(P, s.clip, this.time()), pts = this.flat(P, at.pt); for (const n in P.j) P.j[n] = at.pt(P.j[n]); this.full = null; return (this.cur = { key, P, pts }); }
  /** Полное тело — только когда кадр рисуют или проверяют. */
  private cooked(): Pose { this.bare(); if (this.full) return this.full; const s = this.step, P = figure(this.sample, s.clip, this.time()), at = this.spot(P, s.clip, this.time()); mapRig(P.r, at.pt, at.k); if (P.front) mapRig(P.front, at.pt, at.k); return (this.full = P); }
  private flat(P: Pose, pt: (p: V3) => V3): Record<string, XY> { const o: Record<string, XY> = {}; for (const n in P.j) { const v = pt(P.j[n]), a = project(v), b = project([v[0], v[1], 0]); o[n] = [a[0] / K, a[1] / K]; o[n + 'Ground'] = [b[0] / K, b[1] / K]; } return o; }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) { const P = figure(this.sample, s.clip, t, true); this.memo.set(key, (v = this.flat(P, this.spot(P, s.clip, t).pt))); } return v; }
  private input(backdrop: Pen, under: Pen, above: Pen, lights?: Sky['lights']): FxInput {
    const s = this.step, t = this.time(), len = s.idle ? 3 : s.n / 24, moved = s.at && !s.road && s.clip !== 'trick', B = moved ? this.place(t) : SPOT, pb = project([B[0], B[1], 0]), v = moved ? pb[3] / PPU : 1, tx = moved ? (pb[0] - HOME[0] * v) / K : 0, ty = moved ? (pb[1] - HOME[1] * v) / K : 0, back = (o: Record<string, XY>): Record<string, XY> => { if (!moved) return o; const q: Record<string, XY> = {}; for (const n in o) q[n] = [(o[n][0] - tx) / v, (o[n][1] - ty) / v]; return q; }, pts = back(this.bare().pts);
    // занятие нарисовано для исходного места: перо переезжает за героем, а Глаз бури остаётся на небе
    for (const p of [backdrop, under, above]) p.view = [v, tx, ty]; EYE.x = (EYE0.x - tx) / v; EYE.y = (EYE0.y - ty) / v;
    return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = back(this.points(Math.min(q, len)))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: (x, y, r, k) => { lights?.push({ x: x * v + tx * K, y: y * v + ty * K, r: r * v, k }); }, flash: (k) => { if (lights) this.flash = Math.max(this.flash, Math.min(0.42, k * 0.6)); } };
  }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void { stormEffects(this.input(p.backdrop, p.under, p.above)); }
  scene(): Scene { const P = this.cooked(); return { rig: P.hidden ? null : P.r, front: P.front, form: P.form, white: P.flash, over: P.overAll, ghost: P.ghost && !P.hidden ? this.trace(P.ghost) : null }; }
  /** Тающий след рывка: тот же герой там, откуда он прыгнул, и того размера, каким был там. */
  private trace(g: { a: number; n: number }): Scene['ghost'] { const at = this.step.at ?? SPOT, from = g.n >= 1 ? DASH[Math.round(g.n) - 1] : ([at[0], at[1], 0] as V3), a = project(from), b = project(this.place(this.time())); return { a: g.a, at: [a[0], a[1]], now: [b[0], b[1]], k: a[3] / b[3] }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const st = this.step, P = figure(this.sample, st.clip, this.time(), false, true), at = this.spot(P, st.clip, this.time()); mapRig(P.r, at.pt, at.k); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => { const s = t.slice(-1); if (/^(палец|кисть)[ЛП]$/.test(t)) return 'кисть' + s; return ['тело', 'голова', 'барабан', 'хвост', 'копьё', 'рукаЛ', 'рукаП', 'наручЛ', 'наручП', 'ногаЛ', 'ногаП'].includes(t) ? t : null; }), ink: [5, 6, 22] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap || this.step.clip.startsWith('sleep') ? 99 : Math.max(0, p[2] - 4)] as V3; }); }
  back(): void {}
}
