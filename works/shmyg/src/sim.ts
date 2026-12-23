// Жизнь Шмыга: сидит на вязаном лугу с зонтом на плече, показывает трюк, а иногда засыпает наяву и во второй форме
// делает то, чего днём не может: считает барашков, летает на зонте. Потом зевает и прячет сон обратно в мешочек.
// Каждое занятие начинается и кончается в одной позе на стыке круга долины.
import { groundAt, H, mapRig, project, rng, solids, W, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, star, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { dustCloud, sandPuff, sneakEffects } from './fx';
import { figure, type Pose } from './hero';
import { beats, clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { ACTS, dipAt, HOME as SPOT, HOMESCALE, lens, ORDER, roadPose, SPOT as HOME, STEAL, WHALE, type Step } from './ways';
import { CALM, LUNA, ROUND, SHADE, SLEEP, STARLET, type MoonFace, type Toy } from './world';

const SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Размер героя: одна единица скелета в единицах мира. */
const M1 = 2.0, M2 = 1.76, PPU = HOMESCALE, STEP = 1.5, FLIGHT = 'trick_b-f2';
export class Shmyg implements Life, View {
  T = 0; depth = 0; toy: Toy = { ...CALM }; now = 'выходит'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0]; face: MoonFace = { ...SLEEP };
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY>; at: V3 } | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); }
  // ——— расписание ———
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(clips[c].seconds * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 84) / R) * R - this.n - used + (this.rnd() < 0.6 ? 2 * R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 72)) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 150) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act]?.() ?? [{ clip: act, n: 0 } as Step]).map((s) => (s.road || s.n ? s : { ...s, n: Math.round((clips[s.clip]?.seconds ?? 2) * 24) })); }
  /** Где он сейчас в мире. Пока его не видно, он переходит: из глубины к дому. */
  private place(t: number): V3 {
    const s = this.step, T = s.road; if (T) { const q = Math.max(0, Math.min(T.n, t * 24)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u; return [f(T.x), f(T.y), f(T.z)]; }
    if (!s.at || (s.tag === 'следы' && t * 24 >= 143) || (s.tag === 'веки' && t * 24 >= 104)) return [SPOT[0], SPOT[1], 0]; return [s.at[0], s.at[1], 0];
  }
  private go(q: Step[], name: string): void { this.from = this.pose(this.step.clip, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip !== 'idle') return; const q = [this.rnd() < 0.5 ? this.plan('happy') : this.plan('look')].flat(); this.fill(q); this.go(q, 'касание'); }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : ((s.skip ?? 0) + f) / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.time(this.step.n)); this.f = 0; this.i++; if (this.q[this.i]?.tag === 'кит засыпает') this.from = null; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = null; if (this.f === 0) this.memo.clear();
    const s = this.step, fr = (s.skip ?? 0) + this.f, { P } = this.bare(); this.depth = this.bare().at[1]; this.leap = !!s.road?.air || (s.clip === 'trick' && fr > 60) || (s.clip === 'trick_b' && fr > 100) || s.clip === 'show' || s.clip === 'happy' || s.clip === 'happy-f2' || s.clip === 'phase' || (s.clip === 'trick-f2' && fr > 180) || s.clip === FLIGHT || (s.clip === 'calm' && fr > 38) || P.hidden;
    this.flash = P.flash * 0.35; const hit = (b: number, a: number) => { const g = fr - b; return g >= 0 && g < 6 ? Math.round(a * (1 - g / 6)) * (g % 2 ? -1 : 1) : 0; }; this.shift = [0, s.clip === 'trick' ? hit(beats.trick.boo, 4) : 0]; this.moon(s, fr); this.world(s, this.f);
  }
  /** Луна-ночник спит; когда он уходит в сон — просыпается и глядит на него. */
  private moon(s: Step, fr: number): void {
    const m = this.face, form = this.pose(s.clip, this.time()).form ?? 0, x = this.cur!.pts.body?.[0] ?? W / 4, eye = () => Math.max(-1, Math.min(1, (x * 2 - LUNA.x) / 120)); let l = 0, r = 0, mouth = 0, look = 0; if (form > 0.4) { l = r = 0.9; look = eye(); } const on = (a: number, b: number) => fr >= a && fr < b;
    if (s.clip === 'trick' && on(104, 200)) { r = 0.8; look = 0.6; } if (s.clip === 'trick' && on(200, 222)) { l = r = 1; mouth = 0.8; look = 1; } if (s.clip === FLIGHT && fr > 126 && on(144, 176)) { l = r = 1; mouth = 0.5; } if (s.clip === 'calm') { mouth = on(2, 20) ? 0.9 : 0; if (fr > 40) l = r = 0; } if (s.clip === 'show' && !s.tag && fr < 90) { r = 0.8; look = 1; }
    if (s.tag === 'к месяцу') { l = r = 1; look = eye(); mouth = fr > s.n - 50 ? 0.5 : 0; } if (s.tag === 'месяц') { l = r = on(30, 60) ? 0 : 1; look = 1; mouth = on(0, 12) || on(28, 62) ? 0.35 : 0; } if (s.tag === 'с месяца') { l = r = 1; look = 0.8; } if (s.tag === 'кража' && fr > STEAL.hook) { r = 0.8; look = 1; } if (s.tag === 'несёт') { r = 0.8; look = eye(); } if (s.tag === 'кит' && fr > WHALE.wake) { l = r = 1; look = 1; mouth = fr > WHALE.blow ? 0.8 : 0; }
    const to = { l, r, mouth, look }, idle = s.clip === 'idle'; for (const k of ['l', 'r', 'mouth', 'look'] as const) { m[k] += (to[k] - m[k]) * 0.28; if (idle && s.n - fr < 8) m[k] = 0; }
  }
  /** Мир отвечает: спина кита гнётся, нитка со звездой тянется и лопается, месяц качается, когда на него сели. */
  private world(s: Step, fr: number): void {
    const w = this.toy, pts = this.cur!.pts, on = s.tag === 'кит', wake = on && fr > WHALE.wake ? 1 : s.tag === 'кит засыпает' && fr < 96 ? (fr > 70 ? 0.4 : 0.9) : 0; w.sink = on ? dipAt(fr) : s.tag === 'кит спит' && fr > s.n - 9 ? 5 * Math.exp(-(fr - s.n + 9) * 0.3) : 0; w.eye += (wake * (on && fr > 70 && fr < 78 ? 0.15 : 1) - w.eye) * 0.3; if (w.eye < 0.02) w.eye = 0;
    const b = pts.body; w.look = on && b ? [0.9, fr > WHALE.blow ? -1 : -0.8] : [0.4, Math.min(1, fr / 80)]; w.spout = on && fr >= WHALE.blow ? fr - WHALE.blow : s.tag === 'кит засыпает' && fr < 40 ? fr + WHALE.n - WHALE.blow : -1;
if (s.tag === 'кража' && fr < STEAL.snap && pts.umbHook) { const k = Math.max(0, Math.min(1, (fr - STEAL.hook) / 4)), a = (this.T % ROUND) / ROUND * Math.PI * 2, x = STARLET.x + Math.sin(a + 3.4) * 2.4, y = STARLET.l + STARLET.r; w.hook = [x + (pts.umbHook[0] * K - x) * k, y + (pts.umbHook[1] * K + 7 - y) * k]; w.star = 0; w.recoil = 0; } else { if (w.hook) w.recoil = 0; w.hook = null; w.recoil = Math.min(99, w.recoil + 1); }
    if (s.tag === 'вешает' || s.clip === 'idle') w.star = Math.min(1, w.star + (s.clip === 'idle' && s.n - fr < 30 ? 0.06 : 0.022));
    const t = s.tag === 'месяц' ? fr : s.tag === 'с месяца' ? fr + 0.001 : -1, A = s.tag === 'месяц' ? 6 : 8; if (t >= 0) { const e = A * Math.exp(-t * 0.06); w.swing = [e * 0.5 * Math.sin(t * 0.32) * (s.tag === 'месяц' ? 1 : -1), e * Math.abs(Math.cos(t * 0.24)) * (s.tag === 'месяц' ? 1 : 0.5)]; } else w.swing = [0, 0];
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { if (this.step.road && clip === this.step.clip) return roadPose(this.step, t * 24); return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = (t * 24 - (this.step.skip ?? 0)) / 7; if (!this.from || k >= 1 || this.step.idle && this.f > 7 || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return n === 'pitch' || n === 'roll' || n === 'yaw' ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; }; // после сальто он уже стоит: крутить обратно незачем
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n) && n !== 'twist' && n !== 'umbSpin' && !n.startsWith('goal.f') && !n.startsWith('aim_')) o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Куда ставится фигура. Рывки трюка — настоящие места на лугу; полёт — настоящая даль: меньше значит дальше. */
  private spot(P: Pose, clip: string, t: number): { pt: (p: V3) => V3; k: number; at: V3 } {
    const m = M1 + (M2 - M1) * P.form, B = this.place(t); if (this.step.road) { const a = m * P.sx, b = m * P.sy; return { pt: (p) => [B[0] + p[0] * a, B[1] + p[1] * a, B[2] + p[2] * b], k: Math.sqrt(a * b), at: B }; }
    if (clip === FLIGHT) { const q = Math.sqrt(P.sx * P.sy), A = P.dy || q > 1.1 ? lens(P.dx, P.dy, Math.abs(q - 1) < 0.12 ? 1 : q) : B, w = Math.abs(q - 1) < 0.12 ? 1 : q, a = m * P.sx / w, b = m * P.sy / w; return { pt: (p) => [A[0] + p[0] * a, A[1] + p[1] * a, A[2] + p[2] * b], k: Math.sqrt(a * b), at: A }; }
    const sky = !P.shadow && P.dy < 0, g = groundAt(HOME[0] + P.dx * STEP, HOME[1] + (sky ? 0 : P.dy * (P.dy < 0 ? 1.9 : 1.35))) ?? [SPOT[0], SPOT[1], 0], z = sky ? (-P.dy * 1.32) / project(g)[3] : 0, k = (m * PPU) / project(g)[3], a = k * P.sx, b = k * P.sy, X = B[0] + g[0] - SPOT[0], Y = B[1] + g[1] - SPOT[1];
    return { pt: (p) => [X + p[0] * a, Y + p[1] * a, z + p[2] * b], k: Math.sqrt(a * b), at: [X, Y, z] };
  }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const s = this.step, P = figure(this.sample, s.clip, this.time(), true), at = this.spot(P, s.clip, this.time()), pts = this.flat(P, at.pt); for (const n in P.j) P.j[n] = at.pt(P.j[n]); this.full = null; return (this.cur = { key, P, pts, at: at.at }); }
  /** Полное тело — только когда кадр рисуют или проверяют. */
  private cooked(): Pose { this.bare(); if (this.full) return this.full; const s = this.step, P = figure(this.sample, s.clip, this.time(), false, false, beats['trick-f2']), at = this.spot(P, s.clip, this.time()); mapRig(P.r, at.pt, at.k); if (P.front) mapRig(P.front, at.pt, at.k); if (P.still) mapRig(P.still, this.still(P.hidden ? M1 : M2), P.hidden ? M1 : M2); return (this.full = P); }
  /** Забор стоит на лугу, куда бы Шмыг ни прыгнул. */
  private still(m = M2): (p: V3) => V3 { const g = this.place(this.time()); return (p) => [g[0] + p[0] * m, g[1] + p[1] * m, p[2] * m]; }
  private flat(P: Pose, pt: (p: V3) => V3): Record<string, XY> { const o: Record<string, XY> = {}, st = this.still(); for (const n in P.j) { const v = (n.startsWith('fence') ? st : pt)(P.j[n]), a = project(v), b = project([v[0], v[1], 0]); o[n] = [a[0] / K, a[1] / K]; o[n + 'Ground'] = [b[0] / K, b[1] / K]; } return o; }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) { const P = figure(this.sample, s.clip, t, true); this.memo.set(key, (v = this.flat(P, this.spot(P, s.clip, t).pt))); } return v; }
  private input(backdrop: Pen, under: Pen, above: Pen): FxInput {
    const s = this.step, t = this.time(), len = s.idle ? 3 : s.n / 24 + (s.skip ?? 0) / 24, B = this.place(t), moved = !s.road && (B[0] !== SPOT[0] || B[1] !== SPOT[1]), pb = project([B[0], B[1], 0]), v = moved ? pb[3] / PPU : 1, tx = moved ? (pb[0] - HOME[0] * v) / K : 0, ty = moved ? (pb[1] - HOME[1] * v) / K : 0, back = (o: Record<string, XY>): Record<string, XY> => { if (!moved) return o; const q: Record<string, XY> = {}; for (const n in o) q[n] = [(o[n][0] - tx) / v, (o[n][1] - ty) / v]; return q; }, pts = back(this.bare().pts);
    for (const p of [backdrop, under, above]) p.view = [v, tx, ty]; // занятие нарисовано для исходного места: перо переезжает за героем
    return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = back(this.points(Math.min(q, len)))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: () => {}, flash: () => {} };
  }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void {
    sneakEffects(this.input(p.backdrop, p.under, p.above)); const s = this.step, T = s.road; if (!T) return;
    // пыль там, где он приземлился: чем дальше, тем мельче
    if (s.clip.startsWith('road-hop')) for (let k = Math.max(1, this.f - 13); k <= this.f; k++) if (T.g[k - 1] === 1 && T.g[k] !== 1) { const g = project([T.x[k], T.y[k], T.z[k]]), z = g[3] / PPU; if (T.z[k] < 1) dustCloud(p.under, [g[0] / K, g[1] / K], this.f - k, 12, 6, 11 * z, k, z); }
    if (this.toy.hook) { const P = p.above, [X, Y] = this.toy.hook, x = X / K, y = Y / K, r = STARLET.r / K; P.col('#f59aa0', 1); P.line(STARLET.x / K, 0, x, y - r); for (const [c, d, q] of [['#6a2c50', 0.8, 0], ['#f2b23c', 0, 0], ['#ffdc6e', -0.5, -0.25], ['#fff4b8', -1.9, -0.4]] as const) { P.col(c, 1); star(P, x + q, y + q, r + d + 0.35, 5, -Math.PI / 2); } }
    if (s.tag === 'кража') { const g = project([T.x[0], T.y[0], 60]); if (this.f >= STEAL.snap) sandPuff(p.above, [g[0] / K, g[1] / K], this.f - STEAL.snap, 14, 7, 12, 5); }
  }
  scene(): Scene { const P = this.cooked(), at = this.cur!.at; return { rig: P.hidden ? null : P.r, front: P.front, still: P.still, form: P.form, over: P.overAll, shadow: P.shadow, lids: P.lids, zzz: P.zzz, behind: this.step.clip === 'trick-f2' && this.f >= beats['trick-f2'].selfOver - 6 && this.f < beats['trick-f2'].hopLand - 4, y: at[1] }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const st = this.step, P = figure(this.sample, st.clip, this.time(), false, true), at = this.spot(P, st.clip, this.time()); mapRig(P.r, at.pt, at.k); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => { const s = t.slice(-1); if (/^(палец|кисть)[ЛП]$/.test(t)) return 'кисть' + s; return ['тело', 'голова', 'хвост', 'зонт', 'рукоять', 'мешочек', 'рукаЛ', 'рукаП', 'ногаЛ', 'ногаП'].includes(t) ? t : null; }), ink: [18, 10, 40] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap ? 99 : Math.max(0, p[2] - 3)] as V3; }); }
  back(): void {}
}
