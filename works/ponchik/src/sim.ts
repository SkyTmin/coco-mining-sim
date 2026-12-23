// Жизнь Пончика и Шустрика. Панда хочет перекусить, обезьянка его дразнит. Утром это возня из-за пирожка, а к вечеру
// панда закипает, ныряет в буфет и выходит рыцарем из кастрюль. Каждое занятие начинается и кончается в одной позе.
import { add, clamp, mapRig, Rig, rng, solids, type V3 } from '../engine/all';
import { CAM, project } from '../engine/camera';
import type { Body, Life } from '../engine/frame';
import { norm, sub, dot } from '../engine/math';
import type { JointPose } from '../engine/old';
import { F3 } from '../engine/rig';
import { draw, type Layer } from './fx';
import { egg, monkey, shells } from './monkey';
import { panda, type Pts } from './panda';
import { clips, gesture, SWITCHES } from './poses';
import { props, type Now } from './props';
import './ways';
import { step, TAU } from './shape';
import type { Scene, View } from './stage';
import { type Place, ROUND, S, SHADE } from './world';

/** Занятия: какие сцены идут подряд. */
export const ACTS: Record<string, string[]> = { пирожок: ['trick'], бамбук: ['trick_b'], мёд: ['trick_c'], сад: ['сад'], дозор: ['phase', 'idle-f2', 'дозор-f2', 'happy-f2', 'stow', 'calm'], сон: ['tired', 'sleep_in', 'sleep', 'sleep', 'sleep_out'], поединок: ['phase', 'idle-f2', 'trick-f2', 'happy-f2', 'stow', 'calm'], таран: ['phase', 'idle-f2', 'trick_b-f2', 'happy-f2', 'stow', 'calm'], сковорода: ['phase', 'idle-f2', 'trick_c-f2', 'happy-f2', 'stow', 'calm'] };
const ORDER = [['пирожок', 'поединок'], ['сад', 'дозор'], ['бамбук', 'таран'], ['мёд', 'сковорода'], ['сон']], SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Рыцарь падает с чердака: сцена show с 12-го кадра, без круглой шторки. */
const CALM = 12, SEC: Record<string, number> = { calm: (168 - CALM) / 24 }, YAW = 1, ANG = new Set(['yaw', 'mYaw', 'twist', 'mTwist', 'pitch', 'mPitch', 'roll', 'mRoll']);
const secs = (c: string): number => { const s = SEC[c] ?? clips[c]?.seconds; if (!s) throw Error('нет сцены ' + c); return s; };
interface Step { clip: string; n: number; idle?: number }
interface Bones { P: Pts; planted: string[] }
interface Shot { A: JointPose; bear: Rig; imp: Rig; things: Rig; door: Rig; P: Pts }

export class Ponchik implements Life, View {
  T = 0; now = 'рождается'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0];
  private n = 0; private q: Step[]; private i = 0; private f = 0; private from: JointPose | null = null; private rnd: () => number; private bag: string[] = []; private cur: { key: string; A: JointPose; b: Bones } | null = null; private full: Shot | null = null; private memo = new Map<string, Bones>(); private was: JointPose | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'hatch', n: clips.hatch.seconds * 24 }]; this.fill(this.q); }
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(secs(c) * 24) }; }
  /** Дополнить покоем до стыка круга кухни: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 48) / R) * R - this.n - used + (this.rnd() < 0.3 ? R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 60)) : 0, b = left - a; if (a < 24) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 140) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act] ?? [act]).map((c) => ({ clip: c, n: Math.round(secs(c) * 24) })); }
  private go(q: Step[], name: string): void { this.from = this.pose(this.step, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); this.cur = this.full = null; this.memo.clear(); }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip !== 'idle') return; const q = this.plan(this.rnd() < 0.5 ? 'happy' : 'fidget_a'); this.fill(q); this.go(q, 'касание'); }
  /** Где сейчас земля под Пончиком: в саду за окном она ниже пола. */
  get low(): number { return (this.bare().A.Z ?? 0) * S; }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : f / 24; }
  tick(): void {
    this.was = this.bare().A; this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { const s = this.step; this.from = this.pose(s, s.idle ? 0 : (s.n - 0.001) / 24); this.f = 0; this.i++; this.memo.clear(); }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = this.full = null; const A = this.bare().A, B = this.was, far = (k: string, m: number) => Math.abs((A[k] ?? 0) - (B[k] ?? 0)) > m;
    this.leap = far('X', 9) || far('mX', 9) || far('hidden', 0.5) || far('mHidden', 0.5) || far('egg', 0.5) || far('mEgg', 0.5) || (A.lift ?? 0) > 40 || (A.hidden ?? 0) > 0.5 || (A.sx ?? 0) > 0.05 || (A.clipZ ?? 0) > 0.01 || far('clipZ', 0.01) || far('jar', 0.5) || far('mZ', 3.4) || far('mOn', 0.2) || far('twist', 0.35) || far('pitch', 0.5);
  }
  // ——— поза ———
  private raw(s: Step, t: number): JointPose { return s.clip === 'calm' ? gesture('show', t + CALM / 24) : gesture(s.clip, t); }
  /** Поза сцены; первые семь кадров вытекают из последней позы прежней. */
  private pose(s: Step, t: number): JointPose {
    const A = this.raw(s, t), k = (t * 24) / 7, F = this.from; if (!F || k >= 1 || s !== this.step || (s.idle && this.f > 7)) return A; const e = 1 - k * k * (3 - 2 * k), p: JointPose = { ...A };
    for (const n of new Set([...Object.keys(A), ...Object.keys(F)])) { if (SWITCHES.has(n) || n === 'gaitT' || n === 'turnT' || n === 'mGait') continue; const b = A[n] ?? 0; let a = F[n] ?? 0; if (ANG.has(n)) a -= Math.round((a - b) / TAU) * TAU; p[n] = b + (a - b) * e; } return p;
  }
  private breath(t: number): number { const c = clips[this.step.clip]; return c?.loop ? Math.sin((t * TAU) / c.seconds) : 0; }
  /** Оба героя по позе. */
  private heroes(A: JointPose, bear: Rig, imp: Rig, t: number, ghost = false): Bones {
    const g = (k: string) => A[k] ?? 0, planted: string[] = [], P: Pts = {}, F = F3.yaw(YAW + g('yaw'), [g('X'), g('Y'), 0]), FT = g('twist') ? F.turn(g('twist')) : F, cx = { t: this.T % ROUND, spin: ((this.T % ROUND) / ROUND) * TAU * 4, breath: this.breath(t), planted }; let Hd: F3 | null = null;
    if (g('egg') > 0.5) P.egg = egg(bear, YAW, g('X'), g('Y'), [8.6, 8.6, 10.8], g('eggRock'), g('eggRoll'), g('eggCrack'), false); else if (g('hidden') < 0.5 || ghost) Hd = panda(bear, F, FT, A, P, cx).Hd;
    if (g('mEgg') > 0.5) P.mEgg = egg(imp, YAW, g('mX'), g('mY'), [3.3, 3.3, 4.3], g('mEggRock'), 0, g('mEggCrack'), true); else if (g('mHidden') < 0.5 || ghost) { const S0 = imp.skin; imp.skin = 9000; monkey(imp, YAW, A, P, Hd, cx); void S0; }
    shells(bear, YAW, A, P, Hd); return { P, planted };
  }
  /** Поза и точки тел без рисования: для шага жизни и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const t = this.time(), A = this.pose(this.step, t), r = new Rig(); r.dry = true; return (this.cur = { key, A, b: this.heroes(A, r, r, t) }); }
  /** Точка героя в другом кадре этой же сцены: откуда вещь вылетела и куда прилетит. */
  private at(f: number, n: string): V3 {
    const c = this.step.clip, off = c === 'calm' ? CALM : 0, key = c + f; let b = this.memo.get(key); if (!b) { const A = gesture(c === 'calm' ? 'show' : c, clamp(f / 24, 0, secs(c) + off / 24)), r = new Rig(); r.dry = true; b = this.heroes(A, r, r, 0, true); this.glass(A, b.P); this.memo.set(key, b); } return b.P[n] ?? b.P.body ?? [0, 0, 0];
  }
  /** Прилип к стеклу: растёт к зрителю и плющится вдоль взгляда. Считается в единицах книги поз. */
  private squash(A: JointPose): ((p: V3) => V3) | null {
    const k = A.sx ?? 0; if (k < 0.005) return null; const c: V3 = [A.X ?? 0, A.Y ?? 0, 13], v = norm(sub(c.map((q) => q * S) as V3, CAM)), z = 1 + k * 1.02, fl = 1 - 0.55 * step(0.2, 1.4, k), dn = -((A.dy ?? 0) * 1.05) / (S * 2.1); return (p) => { const d = sub(p, c), w = dot(d, v), q = add(d, v, w * (fl - 1)); return [c[0] + q[0] * z, c[1] + q[1] * z, c[2] + q[2] * z + dn]; };
  }
  private glass(A: JointPose, P: Pts): void { const g = this.squash(A); if (g) for (const n of ['helmet', 'head', 'body']) if (P[n]) P['g' + n[0].toUpperCase() + n.slice(1)] = g(P[n]); if (!g && P.helmet) P.gHelmet = P.helmet; }
  private get when(): Now { const { A, b } = this.bare(), s = this.step; return { clip: s.clip, f: this.time() * 24 + (s.clip === 'calm' ? CALM : 0), T: this.T, A, j: b.P, at: (f, n) => this.at(f, n) }; }
  /** Вечер: наступает, пока гремит буфет, кончается, пока рыцарь лезет на чердак. */
  get evening(): number { const c = this.step.clip, f = this.f; return c === 'phase' ? step(38, 70, f) : c.endsWith('-f2') ? 1 : c === 'stow' ? 1 - step(58, 106, f) : 0; }
  private build(thin = false, things = true): Shot {
    const { A } = this.bare(), mk = () => { const r = new Rig(); r.thin = thin; return r; }, bear = mk(), imp = mk(), th = mk(), door = mk(), { P } = this.heroes(A, bear, imp, this.time()); th.skin = 12000; door.skin = 14000; if (things) props(th, door, this.when, this.evening); return { A, bear, imp, things: th, door, P };
  }
  private world(q: Shot): Shot {
    const vib = (q.A.vib ?? 0) > 0.05 ? (this.n % 2 ? 1 : -1) * (0.12 + 0.22 * (q.A.vib ?? 0)) : 0, g = this.squash(q.A); if (g) mapRig(q.bear, g, 1 + (q.A.sx ?? 0)); if ((q.A.clipZ ?? 0) > 0.01) q.bear.clipZ = q.A.clipZ; const low = q.A.Z ?? 0; mapRig(q.bear, (p) => [(p[0] + vib) * S, p[1] * S, (p[2] + low) * S], S); for (const r of [q.imp, q.things, q.door]) mapRig(r, (p) => [p[0] * S, p[1] * S, p[2] * S], S); return q;
  }
  private cooked(): Shot { this.bare(); return (this.full ??= this.world(this.build())); }
  effects(px: import('../engine/all').Px, l: Layer, pl: Place, k: number): void { draw(px, l, this.when, k, pl); }
  scene(): Scene { const q = this.cooked(), stuck = (q.A.sx ?? 0) > 0.3; return { rigs: stuck ? [q.imp, q.things] : [q.bear, q.imp, q.things], front: q.door.prims.length ? [q.door] : [], glass: stuck ? [q.bear] : [], k: this.evening }; }
  // ——— для проверки ———
  bodies(): Body[] {
    const q = this.world(this.build(true, false)), name = (t: string): string | null => (/^(тело|голова|хвост|рука[ЛП]|нога[ЛП]|шлем|панцирь|щит|ложка|сковорода|бамбук|горшок|мТело|мГолова|мХвост|мРука[ЛП]|мНога[ЛП]|мПалка|мКрышка)$/.test(t) ? t : null); return [{ prims: [...((q.A.sx ?? 0) > 0.05 || (q.A.clipZ ?? 0) > 0.01 ? [] : solids(q.bear, name)), ...solids(q.imp, name)], ink: [18, 8, 30] }];
  }
  private far(n: string): V3 { const p = this.bare().b.P[n] ?? this.bare().b.P.egg ?? [0, 0, 0]; return [p[0] * S, p[1] * S, p[2] * S]; }
  marks(): Record<string, V3> { const o: Record<string, V3> = {}; for (const n of ['head', 'body', 'handL', 'handR', 'mHead', 'mBody']) o[n] = this.far(n); return o; }
  feet(): V3[] { const { b } = this.bare(); return ['footL', 'footR'].map((n) => { const p = this.far(n); return [p[0], p[1], b.planted.includes(n) ? Math.max(0, p[2] - 1.0 * S) : 99] as V3; }); }
  back(): void {}
}
void project;
