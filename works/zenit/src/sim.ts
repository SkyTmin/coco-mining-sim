// Жизнь Зенита: он хозяин солнечных часов на вершине. Трюки — с солнцем: пьёт свет крыльями, улетает к зениту, зажигает
// часы зеркалами. Иногда закрывает солнце луной и становится Затмением, а потом отпускает её.
import { groundAt, H, mapRig, project, rng, solids, W, type Rig, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import { K, Pen, type FxInput, type XY } from '../engine/pen';
import type { JointPose } from '../engine/old';
import { drakeEffects } from './fx';
import { figure, type Pose } from './hero';
import { beats, clips, gesture, SWITCHES } from './poses';
import type { Scene, View } from './stage';
import { DIAL, GNOMON, HOME as SPOT, SUN } from './spots';
import { ACTS, roadPose, type Step } from './ways';
import { CALM, clamp01, ROUND, SHADE, type Sky } from './world';

const ORDER = [['обход', 'вихрь'], ['облёт', 'сон'], ['луч', 'стекло', 'тень'], ['зеркала', 'обход'], ['зенит', 'звездопад'], ['подглядывает', 'стекло']], SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
const FAR = (d: number) => d * K * (1 + 0.9 * Math.min(2, Math.abs(d) / 300) ** 3), h0 = project([SPOT[0], SPOT[1], 0]), HOME: XY = [h0[0], h0[1]], PPU = h0[3], M1 = 3.6 / PPU, M2 = M1 * 1.12;
const SUN0 = { ...SUN }, DIAL0 = { ...DIAL }, GNOMON0 = { ...GNOMON };
const G0 = groundAt(HOME[0], HOME[1])!;
const p01 = (t: number, a: number, b: number) => clamp01((t - a) / (b - a)), ease = (x: number) => x * x * (3 - 2 * x);

/** Сквозь камень ничего не уходит: что опустилось ниже пола, ложится на него. */
function settle(r: Rig): void {
  const up = (p: number[], m: number) => { if (p[2] < m) p[2] = m + (p[2] - m) * 0.06; };
  for (const p of r.prims) {
    if (p.k === 0) up(p.c as unknown as number[], 1.2);
    else if (p.k === 1) { up(p.a as unknown as number[], p.r0 * 0.8); up(p.b as unknown as number[], p.r1 * 0.8); }
    else if (p.k === 2) for (const q of p.pts as unknown as number[][]) up(q, 0.4);
    else if (p.k === 3) up(p.p as unknown as number[], 0.4);
    else { up(p.a as unknown as number[], 0.4); up(p.b as unknown as number[], 0.4); }
  }
  for (const h of r.hulls) { up(h.a as unknown as number[], h.r0 * 0.8); up(h.b as unknown as number[], h.r1 * 0.8); }
}
export class Zenit implements Life, View {
  T = 0; depth = 0; now = 'восход'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; low = 0; shift: [number, number] = [0, 0]; heaven: Sky = { ...CALM, lights: [] };
  private n = 0; private q: Step[] = []; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private memo = new Map<string, Record<string, XY>>(); private full: Pose | null = null; private cur: { key: string; P: Pose; pts: Record<string, XY> } | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'show', n: clips.show.seconds * 24 }]; this.fill(this.q); this.skies(); }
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
  poke(): void { if (this.step.clip === 'sleep') { const at = this.step.at, q: Step[] = this.plan('вздрогнул').map((s) => ({ ...s, at })), w = this.q.find((s, k) => k > this.i && s.road); if (w) q.push(w); this.fill(q); this.go(q, 'разбудили'); return; } if (this.step.clip !== 'idle') return; const q = this.plan(this.rnd() < 0.5 ? 'happy' : 'look'); this.fill(q); this.go(q, 'касание'); }
  /** Где он сейчас в мире: место занятия или точка дороги. */
  private place(t: number): V3 { const s = this.step, T = s.road; if (!T) return s.at ? [s.at[0], s.at[1], 0] : [SPOT[0], SPOT[1], 0]; const q = Math.max(0, Math.min(T.n, t * 24)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u; return [f(T.x), f(T.y), f(T.z)]; }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : (f * (s.rate ?? 1) + (s.skip ?? 0)) / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { this.from = this.pose(this.step.clip, this.step.idle ? 0 : this.time(this.step.n)); this.f = 0; this.i++; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = null; if (this.f === 0) this.memo.clear(); this.depth = this.place(this.time())[1]; this.skies();
  }
  /** Свет, вспышки, удары и луна — числами, до рисования. */
  private skies(): void {
    const s = this.step, c = s.clip, fr = this.f * (s.rate ?? 1) + (s.skip ?? 0), B = beats, { P } = this.bare(), g = this.pose(c, this.time()), L: Sky['lights'] = []; this.flash = 0; const mute = () => { const p = new Pen(null as never); p.mute = true; return p; }; drakeEffects(this.input(mute(), mute(), mute(), L));
    // нырок в лужу ночи: под ним не камень, а дыра в полу
    this.low = c === 'trick_b-f2' && fr >= B['trick_b-f2'].dive - 2 && fr <= B['trick_b-f2'].burst + 40 ? -9999 : 0;
    this.leap = P.hidden || !!s.road?.air || c === 'peek' || Math.abs(g.dx ?? 0) + Math.abs(g.dy ?? 0) > 1 || (g.jump ?? 0) > 0.5 || (g.hover ?? 0) > 0.5 || c === 'show' || c === 'happy' || c === 'wake_startled' || c === 'calm' || /-f2$/.test(c) || !!g.pitch;
    const h = this.heaven; h.lights = L.slice(-6); h.out = false; if (c === 'phase') { h.moon = p01(fr, B.phase.moon[0], B.phase.moon[1]); h.dark = p01(fr, B.phase.shadow[0], B.phase.shadow[1]); } else if (c === 'calm') { h.moon = 1 + p01(fr, B.calm.moon[0], B.calm.moon[1]); h.dark = 1 - p01(fr, B.calm.light[0], B.calm.light[1]); h.out = true; if (h.moon >= 2) h.moon = 0; } else if (/-f2$/.test(c)) { h.moon = 1; h.dark = 1; } else { h.moon = 0; h.dark = 0; }
    const hit = (b: number, a: number) => { const q = fr - b; return q >= 0 && q < 6 ? Math.round(a * (1 - q / 6)) * (q % 2 ? -1 : 1) : 0; }; this.shift = [0, c === 'show' ? hit(B.show.land, 3) : c === 'trick' ? hit(B.trick.blaze, 2) : c === 'trick_b' ? hit(B.trick_b.land, 3) : c === 'trick_c' ? hit(B.trick_c.strike, 2) : c === 'trick_b-f2' ? hit(B['trick_b-f2'].burst, 4) : c === 'trick_c-f2' ? hit(B['trick_c-f2'].smash, 3) : 0];
  }
  // ——— поза ———
  /** Поза сцены; первые кадры новой сцены вытекают из последней позы прежней. */
  private pose(clip: string, t: number): JointPose { if (this.step.road && clip === this.step.clip) return roadPose(this.step, t * 24); return gesture(clip, clip === 'idle' ? t % 3 : t); }
  private sample = (clip: string, t: number): JointPose => {
    const p = this.pose(clip, t), k = (t * 24) / 7; if (!this.from || k >= 1 || (this.step.idle && this.f > 7) || clip !== this.step.clip) return p; const e = 1 - k * k * (3 - 2 * k), o: JointPose = { ...p }, TAU = Math.PI * 2, was = (n: string) => { const f = this.from![n] ?? 0; return n === 'pitch' || n === 'roll' || n === 'yaw' || n === 'twist' ? f - Math.round((f - (p[n] ?? 0)) / TAU) * TAU : f; };
    for (const n of new Set([...Object.keys(p), ...Object.keys(this.from)])) if (!SWITCHES.has(n) && n !== 'gaitT' && !n.startsWith('goal.f')) o[n] = (p[n] ?? 0) * (1 - e) + was(n) * e; return o;
  };
  /** Куда ставится фигура. Вниз по экрану — ближе к нам по полу, вверх — подъём в воздух. */
  private spot(P: Pose, t: number): { pt: (p: V3) => V3; k: number } {
    const m = M1 + (M2 - M1) * P.form, g = groundAt(HOME[0] + FAR(P.dx), Math.min(H + 60, HOME[1] + Math.max(0, FAR(P.dy)))) ?? [0, 0, 0], k = (m * PPU) / project(g)[3], z = Math.max(0, -FAR(P.dy)) / project(g)[3] / 0.971, a = k * P.sx, b = k * P.sy, B = this.place(t), X = B[0] + g[0] - G0[0], Y = B[1] + g[1] - G0[1], Z = z + B[2];
    return { pt: (p) => [X + p[0] * a, Y + p[1] * a, Z + p[2] * b], k: Math.sqrt(a * b) };
  }
  /** Суставы этого кадра — без тела, дёшево: для шага жизни, эффектов и проверки. */
  private bare() { const key = `${this.i}|${this.f}|${this.now}`; if (this.cur?.key === key) return this.cur; const s = this.step, P = figure(this.sample, s.clip, this.time(), true), at = this.spot(P, this.time()), pts = this.flat(P, at.pt); for (const n in P.j) P.j[n] = at.pt(P.j[n]); this.full = null; return (this.cur = { key, P, pts }); }
  private cooked(): Pose { this.bare(); if (this.full) return this.full; const s = this.step, P = figure(this.sample, s.clip, this.time()), at = this.spot(P, this.time()); mapRig(P.r, at.pt, at.k); if (!this.low) settle(P.r); return (this.full = P); }
  private flat(P: Pose, pt: (p: V3) => V3): Record<string, XY> { const o: Record<string, XY> = {}, up = P.dy < 0 ? FAR(P.dy) / K : 0; for (const n in P.j) { const v = pt(P.j[n]), a = project(v), b = project([v[0], v[1], 0]); o[n] = [a[0] / K, a[1] / K]; o[n + 'Ground'] = [b[0] / K, b[1] / K + (P.hidden ? up : 0)]; } return o; }
  private points(t: number): Record<string, XY> { const s = this.step, key = s.clip + Math.round(t * 240); let v = this.memo.get(key); if (!v) { const P = figure(this.sample, s.clip, t, true); this.memo.set(key, (v = this.flat(P, this.spot(P, t).pt))); } return v; }
  private input(backdrop: Pen, under: Pen, above: Pen, lights?: Sky['lights']): FxInput {
    const s = this.step, t = this.time(), len = s.idle ? 3 : this.time(s.n), B = this.place(t), pb = project([B[0], B[1], 0]), v = pb[3] / PPU, tx = (pb[0] - HOME[0] * v) / K, ty = (pb[1] - HOME[1] * v) / K, back = (o: Record<string, XY>): Record<string, XY> => { if (v === 1 && !tx && !ty) return o; const q: Record<string, XY> = {}; for (const n in o) q[n] = [(o[n][0] - tx) / v, (o[n][1] - ty) / v]; return q; }, pts = back(this.bare().pts);
    // занятие нарисовано для исходного места: сдвигаем и перо, и солнце с циферблатом, чтобы луч шёл от настоящего солнца
    for (const p of [backdrop, under, above]) p.view = [v, tx, ty]; const ax = (x: number) => (x - tx) / v, ay = (y: number) => (y - ty) / v; Object.assign(SUN, { x: ax(SUN0.x), y: ay(SUN0.y), r: SUN0.r / v }); Object.assign(DIAL, { cx: ax(DIAL0.cx), cy: ay(DIAL0.cy), rx: DIAL0.rx / v, ry: DIAL0.ry / v }); Object.assign(GNOMON, { x0: ax(GNOMON0.x0), x1: ax(GNOMON0.x1), foot: ay(GNOMON0.foot), apex: [ax(GNOMON0.apex[0]), ay(GNOMON0.apex[1])] });
    return { backdrop, under, above, lens: above, light: above, anim: s.clip, t, duration: len, w: W / K, h: H / K, feet: [HOME[0] / K, HOME[1] / K], points: pts, pointAt: (q, n) => { const p = back(this.points(Math.min(q, len)))[n]; if (!p) throw Error('нет точки ' + n); return p; }, light0: (x, y, r, k) => { lights?.push({ x: (x * v + tx) * K, y: (y * v + ty) * K, r: r * v * K, k }); }, flash: (k) => { if (lights) this.flash = Math.max(this.flash, Math.min(0.42, k * (s.clip.endsWith('-f2') ? 0.4 : 1))); } };
  }
  effects(p: { backdrop: Pen; under: Pen; above: Pen }): void { drakeEffects(this.input(p.backdrop, p.under, p.above)); }
  scene(): Scene { const P = this.cooked(); return { rig: P.hidden ? null : P.r, form: P.form, heat: P.heat, t: this.T, white: P.flash, over: P.overAll, shadow: P.shadow }; }
  // ——— для проверки ———
  bodies(): Body[] { this.bare(); const st = this.step, P = figure(this.sample, st.clip, this.time(), false, true), at = this.spot(P, this.time()); mapRig(P.r, at.pt, at.k); if (!this.low) settle(P.r); if (P.hidden) return []; return [{ prims: solids(P.r, (t) => ['тело', 'шея', 'голова', 'хвост', 'рукаЛ', 'рукаП', 'кистьЛ', 'кистьП', 'ногаЛ', 'ногаП', 'стопаЛ', 'стопаП', 'крылоЛ', 'крылоП'].includes(t) ? t : null), ink: [5, 6, 22] }]; }
  marks(): Record<string, V3> { const { P } = this.bare(), o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'tailTip']) o[n] = P.j[n] ?? P.j.body; return o; }
  feet(): V3[] { const c = this.step.clip; const { P } = this.bare(); return ['footL', 'footR'].map((n) => { const p = P.j[n] ?? P.j.floor; return [p[0], p[1], this.leap || c === 'sleep_in' || c === 'sleep_out' ? 99 : Math.max(0, p[2] - 2.6)] as V3; }); }
  back(): void {}
}
void ease;
