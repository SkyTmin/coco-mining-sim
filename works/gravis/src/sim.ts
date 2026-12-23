// Жизнь Грависа. Родился из метеорита, живёт на карнизе: красуется, катает камень, спит — а потом становится серьёзным,
// и место вместе с ним. Каждое занятие начинается и кончается в одной позе на стыке круга фона.
import { clamp, mapRig, mixV, Rig, rng, solids, W, H, type V3 } from '../engine/all';
import type { Body, Life } from '../engine/frame';
import './poses';
import { boulder, draw, type Layer } from './fx';
import { chip, drawGravis, drawMoth, drawPebble, gem, plate, type Pose } from './hero';
import { ALL4, clips, feetFor, frameOf, S, tailFor, type GFrame, type Moth } from './poses';
import { showFrame } from './form2';
import { PEBBLES } from './place';
import { look, M } from './skin';
import type { Scene, View } from './stage';
import { ACTS, moved, ORDER, roadFrame, SLABS, slabAt, type Step } from './ways';
import { ROUND, SHADE, spot } from './world';

export { ACTS };
const SMALL = ['look', 'fidget_a', 'fidget_b', 'happy'];
/** Возвращение: хвост сошествия со второго неба на землю, с кадра 108. */
const CALM = 108, SEC: Record<string, number> = { calm: (192 - CALM) / 24 };
const fail = (c: string): number => { throw Error('нет сцены ' + c); };
const secs = (c: string) => SEC[c] ?? clips[c]?.seconds ?? fail(c);
interface Shot { fr: GFrame; hero: Rig; rest: Rig; pts: Record<string, V3>; z: number }
const humOf = (p: Pose) => clamp(Math.max(p.hum ?? 0, (p.glow ?? 0) * 0.7));
const wrap = (n: string) => n === 'ringA' || n === 'ringB' || n === 'collarSpin' || n === 'phaseW';
const TURN = Math.PI * 2;

export class Gravis implements Life, View {
  T = 0; now = 'рождается'; log: string[] = []; shade = SHADE; flash = 0; home = false; leap = false; shift: [number, number] = [0, 0];
  private n = 0; private q: Step[]; private i = 0; private f = 0; private from: GFrame | null = null; private rnd: () => number; private bag: string[] = []; private cur: { key: string; fr: GFrame; pts: Record<string, V3> } | null = null; private full: Shot | null = null;
  constructor(seed: number) { this.rnd = rng(seed); this.q = [{ clip: 'hatch', n: clips.hatch.seconds * 24 }]; this.fill(this.q); }
  private rest(n: number): Step { return { clip: 'idle', n, idle: Math.max(1, Math.round(n / 72)) }; }
  private small(): Step { const c = SMALL[Math.floor(this.rnd() * SMALL.length)]; return { clip: c, n: Math.round(secs(c) * 24) }; }
  /** Дополнить покоем до стыка круга неба: там он снова в исходной позе. */
  private fill(q: Step[], lead = false): void {
    const R = ROUND * 24, used = q.reduce((a, s) => a + s.n, 0), left = Math.ceil((this.n + used + 60) / R) * R - this.n - used + (this.rnd() < 0.35 ? R : 0); let a = lead ? Math.round(Math.min(left * 0.4, 72)) : 0, b = left - a; if (a < 30) { b += a; a = 0; }
    if (a) q.unshift(this.rest(a)); if (b >= 150) { const s = this.small(), h = Math.round((b - s.n) / 2); q.push(this.rest(h), s, this.rest(b - s.n - h)); } else q.push(this.rest(b));
  }
  private plan(act: string): Step[] { return (ACTS[act]?.() ?? [{ clip: act, n: 0 } as Step]).map((s) => (s.road ? s : { ...s, n: Math.round(secs(s.clip) * 24) })); }
  private go(q: Step[], name: string): void { this.from = this.shot(this.step, this.time()); this.q = q; this.i = 0; this.f = 0; this.now = name; this.log.push(`${this.T.toFixed(0)}:${name}`); this.cur = this.full = null; }
  start(act: string): void { const q = this.plan(act); this.fill(q); this.go(q, act); }
  poke(): void { if (this.step.clip !== 'idle') return; const q = this.plan(this.rnd() < 0.5 ? 'happy' : 'look'); this.fill(q); this.go(q, 'касание'); }
  private get step(): Step { return this.q[this.i]; }
  private time(f = this.f, s = this.step): number { return s.idle ? ((f / s.n) * s.idle * 3) % 3 : f / 24; }
  tick(): void {
    this.n++; this.T = this.n / 24; this.f++;
    if (this.f >= this.step.n) { const s = this.step; this.from = this.shot(s, s.idle ? 0 : (s.n - 0.001) / 24); this.f = 0; this.i++; }
    if (this.i >= this.q.length) { if (!this.bag.length) { const o = [...ORDER]; for (let k = o.length - 1; k > 0; k--) { const j = Math.floor(this.rnd() * (k + 1)); [o[k], o[j]] = [o[j], o[k]]; } this.bag = o.flat(); } const a = this.bag.shift()!, q = this.plan(a); this.fill(q, true); this.q = q; this.i = 0; this.now = a; this.log.push(`${this.T.toFixed(0)}:${a}`); }
    this.home = this.n % (ROUND * 24) === 0 && this.step.clip === 'idle' && this.f === 0; this.cur = this.full = null; const { fr } = this.bare(), c = this.step.clip, f = this.f; this.leap = !fr.planted.length;
    this.flash = c === 'phase' && f >= 51 && f < 55 ? 0.08 : c === 'trick_b-f2' && f >= 78 && f < 82 ? 0.1 - (f - 78) * 0.025 : c === 'hatch' && f >= 47 && f < 51 ? 0.12 - (f - 47) * 0.03 : 0;
  }
  // ——— поза ———
  private raw(s: Step, t: number): GFrame { if (s.road) return roadFrame(s, t * 24); const fr = this.book(s, t); return s.at ? moved(fr, s.at) : fr; }
  private book(s: Step, t: number): GFrame { return s.clip === 'calm' ? showFrame(t + CALM / 24, CALM / 24) : frameOf(s.clip, s.clip === 'idle' ? t % 3 : t, 0, secs(s.clip)); }
  /** Кадр сцены; первые семь вытекают из последнего кадра прежней. */
  private shot(s: Step, t: number): GFrame {
    const fr = this.raw(s, t), k = (t * 24) / 7; if (!this.from || k >= 1 || s !== this.step || (s.idle && this.f > 7)) return fr; const e = 1 - k * k * (3 - 2 * k), A = this.from, p: Pose = { ...fr.pose };
    for (const n of new Set([...Object.keys(p), ...Object.keys(A.pose)])) { if (/^(pl|c|fly|flyR|flyU)\d$/.test(n)) continue; const b = p[n] ?? (n === 'ringFill' || n === 'plumbIn' ? 1 : 0); let a = A.pose[n] ?? (n === 'ringFill' || n === 'plumbIn' ? 1 : 0); if (wrap(n)) a -= Math.round(a - b); if (n === 'turn' || n === 'pitch' || n === 'roll' || n === 'tailPh') a -= Math.round((a - b) / TURN) * TURN; p[n] = b + (a - b) * e; }
    const m = fr.moth, w = A.moth, pb = fr.pebble, pa = A.pebble; return { ...fr, pose: p, feet: feetFor(p), tail: tailFor(p), moth: m && w ? { ...m, at: mixV(m.at, w.at, e), head: m.head + (w.head - m.head - Math.round((w.head - m.head) / 6.2832) * 6.2832) * e, bank: (m.bank ?? 0) + ((w.bank ?? 0) - (m.bank ?? 0)) * e } : m, pebble: pb && pa ? { ...pb, at: mixV(pb.at, pa.at, e), spin: pb.spin + (pa.spin - pb.spin) * e } : pb };
  }
  /** Кадр и точки тела без рисования: для шага жизни и проверки. */
  private bare() { const key = `${this.i}|${this.f}`; if (this.cur?.key === key) return this.cur; const fr = this.shot(this.step, this.time()), r = new Rig(); r.dry = true; const pts = drawGravis(r, fr.pose, fr.yaw, fr.feet, fr.tail); return (this.cur = { key, fr, pts }); }
  private build(thin = false): Shot {
    const { fr } = this.bare(); look(clamp(fr.pose.form ?? 0), humOf(fr.pose), this.T % ROUND); const hero = new Rig(), rest = new Rig(); hero.thin = rest.thin = thin; const pts = drawGravis(hero, fr.pose, fr.yaw, fr.feet, fr.tail), z = 1 + (fr.pose.zoom ?? 0), big = (p: V3): V3 => [p[0] * z, p[1] * z, p[2] * z]; if (fr.hide) { hero.prims = []; hero.hulls = []; }
    const stick = <T extends { at: V3; stick?: { socket: string; k: number; off?: V3 } }>(q: T): V3 => { const s = q.stick, a = s && pts[s.socket]; if (!s?.k || !a) return q.at; const g = big(a), o = s.off ?? [0, 0, 0]; return mixV(q.at, [g[0] + o[0], g[1] + o[1], g[2] + o[2]], clamp(s.k)); };
    if (fr.pebble) drawPebble(rest, stick(fr.pebble), fr.pebble.spin); if (fr.moth) { const m: Moth = fr.moth; drawMoth(rest, stick(m), m.head, m.flap, m.rest, m.bank); }
    (fr.stones ?? []).forEach((s, i) => (s.r > 1.2 && this.step.clip === 'trick_b' ? drawPebble(rest, s.at, s.spin, s.r) : chip(rest, s.at, s.spin, Math.max(0.7, s.r * 1.25), i)));
    this.litter(rest, fr); fr.props?.(rest, pts); return { fr, hero, rest, pts, z };
  }
  /** Галька на карнизе: лежит, подпрыгивает от чиха, всплывает и висит. Капли из лужи, валун. */
  private litter(r: Rig, fr: GFrame): void {
    SLABS.forEach((s, k) => { const h = slabAt(this.step.tag, this.f, k); if (h === null) return; const c: V3 = [s.at[0] / S, s.at[1] / S, (s.at[2] + h) / S], n = 'плита' + k; r.tag = n; plate(r, F3.yaw(s.turn, [c[0], c[1], c[2] - 7.6]), s.L, s.W, 7, M.rock[1], 30 + k, 0.8); plate(r, F3.yaw(s.turn + 0.7, [c[0] + 2, c[1], c[2] - 13]), s.L * 0.74, s.W * 0.76, 7, M.rock[0], 40 + k); gem(r, [c[0] - 3, c[1], c[2] - 23], [0.1, 0.2, 1], s.L * 0.42, M.rock[0], k); for (let j = 0; j < 5; j++) { const a = j * 1.3 + k, w = 1 + 0.12 * Math.sin(this.n * 0.05 + j); gem(r, [c[0] + Math.cos(a) * s.L * 1.15 * w, c[1] + Math.sin(a) * s.W * 1.2, c[2] - 12 - j * 4 + 2 * Math.sin(this.n * 0.06 + j * 2)], [Math.sin(j), 1, 0.7], 2.2 + (j % 3), M.rock[j % 2 ? 1 : 0], j); } r.tag = undefined; });
    const up = new Map((fr.world?.stones ?? []).map((s) => [s[0] + '|' + s[1], s[3]])); PEBBLES.forEach(([x, y, R], i) => { const p = spot(x, y), h = (up.get(x + '|' + y) ?? 0) / S; r.tag = 'россыпь'; gem(r, [p[0] / S, p[1] / S, R * 0.62 + h], [Math.sin(i * 2 + h * 0.12), Math.cos(i * 3 + h * 0.1), 1.6], R * 1.15, M.rock[[1, 0, 3, 1, 2][i % 5]], i + h * 0.08); });
    for (const d of fr.fx?.drops ?? []) { const p = spot(d.at[0], d.at[1]), w = Math.sin(this.f * 0.7 + d.i) * 0.14; r.tag = 'капля'; r.prims.push({ k: 0, t: 'капля', c: [p[0] / S, p[1] / S, d.h * 0.95], a: [[1.5 + (d.i % 3) * 0.45 + w, 0, 0], [0, 1.5 + (d.i % 3) * 0.45, 0], [0, 0, 1.6 + (d.i % 3) * 0.45 - w]], m: M.water }); }
    const m = fr.fx?.meteor, b = m && boulder(m.f, m.lift); if (b) { r.tag = 'валун'; const lift = b.grip; for (let k = 0; k < 6; k++) { const a = k * 1.05; plate(r, faceOut(b.at, [Math.cos(a), Math.sin(a), k % 2 ? 0.5 : -0.3], 3.6), 4.6, 4.2, 1.8, M.rock[4], 80 + k, lift > 0.5 ? 1.2 : 0); } plate(r, faceOut(b.at, [0.1, 0.1, 1], 3.6), 4.6, 4.4, 1.8, M.rock[4], 90, lift > 0.5 ? 1.2 : 0); }
    r.tag = undefined;
  }
  private world(q: Shot): Shot { const a = S * q.z; mapRig(q.hero, (p) => [p[0] * a, p[1] * a, p[2] * a], a); mapRig(q.rest, (p) => [p[0] * S, p[1] * S, p[2] * S], S); return q; }
  private cooked(): Shot { this.bare(); return (this.full ??= this.world(this.build())); }
  effects(px: import('../engine/all').Px, l: Layer): void { const { fr } = this.bare(); draw(px, l, fr, clamp(fr.pose.form ?? 0)); }
  scene(): Scene { const q = this.cooked(), p = q.fr.pose; return { rigs: [q.hero, q.rest], form: clamp(p.form ?? 0), hum: humOf(p) }; }
  // ——— для проверки ———
  /** Уровень камня под лапами: к стеклу он спускается на ступень ниже, за раму. */
  get low(): number { const p = this.bare().fr.pose; return Math.min(0, p.z ?? 0) * S * (1 + (p.zoom ?? 0)); }
  bodies(): Body[] { this.bare(); const q = this.world(this.build(true)); return [{ prims: solids(q.hero, (t) => (t.startsWith('лапа') ? 'нога' + t.slice(4) : ['тело', 'голова', 'шея', 'хвост', 'отвес'].includes(t) || t.startsWith('нога') ? t : null)), ink: [9, 4, 22] }]; }
  private far(n: string): V3 { const { fr, pts } = this.bare(), a = S * (1 + (fr.pose.zoom ?? 0)), p = pts[n] ?? [0, 0, 0]; return [p[0] * a, p[1] * a, p[2] * a]; }
  marks(): Record<string, V3> { const o: Record<string, V3> = {}; for (const n of ['head', 'chest', 'rump', 'paw_fl', 'paw_fr', 'tailTip']) o[n] = this.far(n); return o; }
  feet(): V3[] { const { fr } = this.bare(); return ALL4.map((n) => { const p = this.far(n); return [p[0], p[1], fr.planted.includes(n) ? Math.max(0, p[2] - 1.4 * S - this.low) : 99] as V3; }); }
  back(): void {}
}
import { cross, norm } from '../engine/math';
import { F3 } from '../engine/rig';
const faceOut = (c: V3, n: V3, d: number): F3 => { const u = norm(n), f = norm(cross(Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], u)); return new F3([c[0] + u[0] * d, c[1] + u[1] * d, c[2] + u[2] * d], f, cross(u, f), u); };
void W; void H;
