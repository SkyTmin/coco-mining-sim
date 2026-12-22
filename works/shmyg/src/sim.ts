// Жизнь Шмыга: сидит на вязаном лугу с зонтом на плече, показывает трюк, а иногда засыпает наяву и во второй форме
// делает то, чего днём не может: считает барашков, летает на зонте. Потом зевает и прячет сон обратно в мешочек.
// Каждое занятие начинается и кончается в одной позе на стыке круга долины.
import { groundAt, H, mapRig, project, rng, solids, W, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { sneakEffects } from './fx';
import { figure, type Pose } from './hero';
import { beats, clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { ROUND, SHADE, SLEEP, type MoonFace } from './world';

/** Занятие: какие сцены идут подряд. */
export const ACTS: Record<string, string[]> = { невидимка: ['trick'], песок: ['trick_b'], барашки: ['phase', 'idle-f2', 'trick-f2', 'idle-f2', 'calm'], полёт: ['phase', 'idle-f2', 'trick_b-f2', 'happy-f2', 'calm'] };
const ORDER = [['невидимка', 'барашки'], ['песок', 'полёт']], SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Размер героя: одна единица скелета в единицах мира. */
const M1 = 2.0, M2 = 1.76, HOME: XY = [196, 246], PPU = project(groundAt(HOME[0], HOME[1])!)[3], STEP = 1.5;
interface Step { clip: string; n: number; idle?: number }

export class Shmyg implements Life, View {
  T = 0; now = 'выходит'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0]; face: MoonFace = { ...SLEEP };
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY> } | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); }
  // ——— расписание ———
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(clips[c].seconds * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 84) / R) * R - this.n - used + (this.rnd() < 0.6 ? 2 * R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 72)) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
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
    const s = this.step, fr = this.f, { P } = this.bare(); this.leap = (s.clip === 'trick' && fr > 60) || (s.clip === 'trick_b' && fr > 100) || s.clip === 'show' || s.clip === 'happy' || s.clip === 'happy-f2' || s.clip === 'phase' || (s.clip === 'trick-f2' && fr > 180) || s.clip === 'trick_b-f2' || (s.clip === 'calm' && fr > 38) || P.hidden;
    this.flash = P.flash * 0.35; const hit = (b: number, a: number) => { const g = fr - b; return g >= 0 && g < 6 ? Math.round(a * (1 - g / 6)) * (g % 2 ? -1 : 1) : 0; }; this.shift = [0, s.clip === 'trick' ? hit(beats.trick.boo, 4) : 0]; this.moon(s, fr);
  }
  /** Луна-ночник спит; когда он уходит в сон — просыпается и глядит на него. */
  private moon(s: Step, fr: number): void {
    const m = this.face, form = this.pose(s.clip, this.time()).form ?? 0, x = this.cur!.pts.body?.[0] ?? W / 4; let l = 0, r = 0, mouth = 0, look = 0; if (form > 0.4) { l = r = 0.9; look = Math.max(-1, Math.min(1, (x * 2 - 74) / 120)); } const on = (a: number, b: number) => fr >= a && fr < b;
    if (s.clip === 'trick' && on(104, 200)) { r = 0.8; look = 0.6; } if (s.clip === 'trick' && on(200, 222)) { l = r = 1; mouth = 0.8; look = 1; } if (s.clip === 'trick_b-f2' && on(80, 112)) { l = r = 1; mouth = 0.5; } if (s.clip === 'calm') { mouth = on(2, 20) ? 0.9 : 0; if (fr > 40) l = r = 0; } if (s.clip === 'show' && fr < 90) { r = 0.8; look = 1; }
    const to = { l, r, mouth, look }, idle = s.clip === 'idle'; for (const k of ['l', 'r', 'mouth', 'look'] as const) { m[k] += (to[k] - m[k]) * 0.28; if (idle && s.n - fr < 8) m[k] = 0; }
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = t * 24 / 7; if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return n === 'pitch' || n === 'roll' || n === 'yaw' ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; }; // после сальто он уже стоит: крутить обратно незачем
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n) && n !== 'twist' && n !== 'umbSpin') o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Куда ставится фигура: рывки — настоящие места на полу, размер — как задумано в трюке. */
  private spot(P: Pose, clip: string): { pt: (p: V3) => V3; k: number } {
    const m = M1 + (M2 - M1) * P.form, sky = !P.shadow && P.dy < 0, g = groundAt(HOME[0] + P.dx * STEP, HOME[1] + (sky ? 0 : P.dy * (P.dy < 0 ? 1.9 : 1.35))) ?? [0, 0, 0], z = sky ? (-P.dy * (clip === 'trick_b-f2' ? 1.14 : 1.32)) / project(g)[3] : 0, k = (m * PPU) / project(g)[3], a = k * P.sx, b = k * P.sy;
    return { pt: (p) => [g[0] + p[0] * a, g[1] + p[1] * a, z + p[2] * b], k: Math.sqrt(a * b) };
  }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const s = this.step, P = figure(this.sample, s.clip, this.time(), true), at = this.spot(P, s.clip), pts = this.flat(P, at.pt); for (const n in P.j) P.j[n] = at.pt(P.j[n]); this.full = null; return (this.cur = { key, P, pts }); }
  /** Полное тело — только когда кадр рисуют или проверяют. */
  private cooked(): Pose { this.bare(); if (this.full) return this.full; const s = this.step, P = figure(this.sample, s.clip, this.time(), false, false, beats['trick-f2']), at = this.spot(P, s.clip); mapRig(P.r, at.pt, at.k); if (P.front) mapRig(P.front, at.pt, at.k); if (P.still) mapRig(P.still, this.still(P.hidden ? M1 : M2), P.hidden ? M1 : M2); return (this.full = P); }
  /** Забор стоит на лугу, куда бы Шмыг ни прыгнул. */
  private still(m = M2): (p: V3) => V3 { const g = groundAt(HOME[0], HOME[1])!; return (p) => [g[0] + p[0] * m, g[1] + p[1] * m, p[2] * m]; }
  private flat(P: Pose, pt: (p: V3) => V3): Record<string, XY> { const o: Record<string, XY> = {}, st = this.still(); for (const n in P.j) { const v = (n.startsWith('fence') ? st : pt)(P.j[n]), a = project(v), b = project([v[0], v[1], 0]); o[n] = [a[0] / K, a[1] / K]; o[n + 'Ground'] = [b[0] / K, b[1] / K]; } return o; }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) { const P = figure(this.sample, s.clip, t, true); this.memo.set(key, (v = this.flat(P, this.spot(P, s.clip).pt))); } return v; }
  private input(backdrop: Pen, under: Pen, above: Pen): FxInput {
    const s = this.step, t = this.time(), { pts } = this.bare(), len = s.idle ? 3 : s.n / 24;
    return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = this.points(Math.min(q, len))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: () => {}, flash: () => {} };
  }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void { sneakEffects(this.input(p.backdrop, p.under, p.above)); }
  scene(): Scene { const P = this.cooked(), at = this.spot(P, this.step.clip).pt([0, 0, 0]); return { rig: P.hidden ? null : P.r, front: P.front, still: P.still, form: P.form, over: P.overAll, shadow: P.shadow, lids: P.lids, zzz: P.zzz, behind: this.step.clip === 'trick-f2' && this.f >= beats['trick-f2'].selfOver - 6 && this.f < beats['trick-f2'].hopLand - 4, y: at[1] }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const st = this.step, P = figure(this.sample, st.clip, this.time(), false, true), at = this.spot(P, st.clip); mapRig(P.r, at.pt, at.k); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => { const s = t.slice(-1); if (/^(палец|кисть)[ЛП]$/.test(t)) return 'кисть' + s; return ['тело', 'голова', 'хвост', 'зонт', 'рукоять', 'мешочек', 'рукаЛ', 'рукаП', 'ногаЛ', 'ногаП'].includes(t) ? t : null; }), ink: [18, 10, 40] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap ? 99 : Math.max(0, p[2] - 3)] as V3; }); }
  back(): void {}
}
