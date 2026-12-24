// «Котёл»: злой краб живёт в чайнике, кипит, но чай наливает всем. Чего он хочет: чтобы допили и ушли. И чтобы пришли завтра.
import { tint } from '../engine/palette';
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import { H, project, W } from '../engine/camera';
import { mapRig, Rig } from '../engine/rig';
import { Actor, type Play } from './actor';
import { crab, cube, teacup, type Out, type Pose } from './crab';
import { octopus, snail, star, urchin } from './folk';
import { add, bay, F3, S, sat, TAU, type RGB, type V3 } from './kit';
import { live, props, ROUND, spot } from './scene';
import { bodiesOf, compose, scenery, thin, type Set, type Show } from './show';
import { INK, T } from './skin';
const SHADE: RGB = [0.42, 0.52, 0.62], SET: Set = { spot, rig: props, ink: INK, shade: SHADE, live }, O: V3 = [4, 0, 19];
type K = Pose | 'sip' | 'mood' | 'blow' | 'pour';
const DEF: Record<K, readonly [number, number, number]> = {
  kroll: [0.12, 8, 0.6], kpitch: [0, 9, 0.6], kx: [0, 10, 0.6], kz: [0, 13, 0.55], duck: [0, 15, 0.8], lid: [0, 16, 0.4], lidr: [0, 15, 0.4], eye: [1, 14, 0.7], eye2: [1, 14, 0.7], lx: [0.3, 24, 0.9], ly: [0, 24, 0.9], shut: [0.34, 22, 0.9], low: [0.13, 20, 0.9], ang: [0.42, 14, 0.8],
  cx: [-24, 7, 0.85], cy: [1, 7, 0.85], cz: [8, 7, 0.85], ct: [0, 9, 0.8], rx: [22, 8, 0.75], ry: [9, 8, 0.75], rz: [16, 8, 0.75], rd: [0.12, 9, 0.7], gap: [0.5, 16, 0.7], heat: [0, 4, 1], fill: [0, 5, 1], sip: [0, 7, 0.8], mood: [0, 14, 1], blow: [0, 9, 0.5], pour: [0, 16, 1],
};
interface Puff { p: V3; v: V3; t: number; l: number; r: number; k: 0 | 1 | 2 }
const UR: V3 = [-35.5, -6.5, 6.4], SN: V3 = [-14, 38, 0], small = (r: Rig, o: V3, k: number) => mapRig(r, (p) => [o[0] + (p[0] - o[0]) * k, o[1] + (p[1] - o[1]) * k, o[2] + (p[2] - o[2]) * k], k);
class Kotel extends Actor<K> implements Show {
  shade = SHADE; onPoke = 'спрятался'; sugar = true; fly: { p: V3; v: V3; a: number } | null = null; puffs: Puff[] = []; q!: Out; wob = 0; jet = 0;
  constructor(seed: number) { super(seed, DEF, ROUND); this.build(thin()); }
  start(a: string) { this.sugar = true; this.fly = null; this.puffs = []; this.jet = this.wob = 0; for (const k in DEF) this.set({ [k]: DEF[k as K][0] } as Partial<Record<K, number>>); super.start(a); }
  acts: Record<string, [number, () => Play]> = { 'ждёт': [1.6, () => this.idle()], 'наливает': [3.4, () => this.serve()], 'кипит': [2, () => this.rage()], 'сахар себе': [2, () => this.toss()], 'пробует сам': [1.8, () => this.taste()], 'спрятался': [1.2, () => this.hidden()] };
  private *blink(): Play { const l = this.s.to.shut; this.go({ shut: 0.96 }); yield 0.13; this.go({ shut: l }); }
  *idle(): Play { this.puff(this.q.spout, 2, 0.8); yield 0.4; this.go({ lx: 0.75, ly: -0.3 }); yield 0.7; yield* this.blink(); this.puff(this.q.spout, 2, 0.9); yield 0.4; this.go({ lx: -0.6, ly: -0.2 }); yield 0.8; this.go({ lx: 0, ly: 0.05, shut: 0.44 }); yield 0.7; this.puff(this.q.gap, 3, 0.9); yield* this.blink(); }
  *serve(): Play {
    this.go({ lx: 0.7, ly: -0.55, shut: 0.38 }); this.puff(this.q.spout, 3, 1); yield 0.4; this.go({ kroll: 0.37, kz: 0.6 }); yield 0.55; this.go({ pour: 1, fill: 1 }); yield 1.5; this.go({ pour: 0 }); yield 0.12; this.go({ kroll: 0.12, kz: 0 }); this.hit('lid', 14); yield 0.45;
    if (this.chance(0.75)) { this.go({ rx: 3, ry: 16, rz: 23, rd: -1.42, ly: -0.3 }); yield 0.95; this.go({ gap: 1.05 }); this.sugar = false; this.fly = { p: [...this.q.pinch], v: [-3, -3.5, 4], a: 0 }; yield 0.5; this.splash([this.p.cx, this.p.cy, this.p.cz + 5]); yield 0.3; this.go({ rx: 22, ry: 9, rz: 16, rd: 0.12 }); yield 0.4; }
    this.go({ cx: -30.2, cy: 13.5, cz: 4.6, mood: 1, lx: 0.85, ly: -0.35 }); yield 0.85; this.go({ sip: 1, ct: 0.6, cz: 6.2 }); yield 0.6; for (let i = 0; i < 3; i++) { this.go({ fill: 0.66 - i * 0.33 }); this.hit('sip', -1.2); yield 0.42; }
    this.go({ sip: 0, ct: 0, cz: 8 }); yield 0.4; this.hearts([-36, 15, 15]); this.go({ ang: 0.1, shut: 0.24, low: 0.28 }); yield 0.9; this.go({ lx: 0, ly: 0.05, ang: 0.6, shut: 0.4, low: 0.1 }); this.hit('kz', 9); yield 0.8; // заметил, что мы видели улыбку
    this.go({ mood: 0, cx: -24, cy: 1, gap: 0.5 }); yield 0.5; this.sugar = true;
  }
  *rage(): Play {
    this.go({ heat: 0.55, ang: 0.62, shut: 0.42, lx: -0.2, ly: 0 }); for (let i = 0; i < 9; i++) { this.hit('lid', 13 + i * 3.4); this.hit('lidr', (i % 2 ? 2.2 : -2.2)); this.puff(this.q.gap, 1 + (i >> 2), 1); yield 0.2; }
    this.go({ heat: 1.1, mood: -1, eye: 1.25, eye2: 1.25, shut: 0.05, ang: 0.9 }); this.jet = 1; this.wob = 1; this.go({ blow: 1, kz: 2.4, rz: 24, rd: 0.4, gap: 1 }); this.sugar = true; yield 1.9; // свисток
    this.jet = 0; this.wob = 0; this.go({ blow: 0, kz: -1.4, heat: 0.2, shut: 0.9, eye: 0.8, eye2: 0.8, ang: 0, rz: 13, gap: 0.5, rd: 0.12 }); this.puff(this.q.gap, 7, 1.5); yield 1.1; this.go({ heat: 0, mood: 0, kz: 0, shut: 0.3, lx: 0.6, ly: -0.2 }); yield 0.6; this.go({ lx: -0.5 }); yield 0.6; this.rest(); yield 0.5;
  }
  *toss(): Play {
    this.go({ lx: -0.8, ly: 0.35, shut: 0.24 }); yield 0.5; this.go({ rz: 12, kz: -0.6 }); yield 0.35; this.go({ rz: 21, gap: 1.1 }); this.hit('rz', 60); yield 0.13; this.sugar = false; this.fly = { p: [...this.q.pinch], v: [-13.6, -6.5, 44], a: 0 }; this.go({ kz: 0.8, ly: 0.9, lx: -0.5, lid: 5.5, lidr: 0.42 }); yield 0.5; this.go({ lx: 0, ly: 0.95 }); yield 0.78;
    this.fly = null; this.go({ lid: 0, lidr: 0, shut: 0.95, kz: -1 }); this.hit('lid', -30); yield 0.2; this.splash(add(this.q.gap, [0, 2, 1])); this.go({ kz: 0, low: 0.4, ang: 0 }); yield 0.7; this.puff(this.q.spout, 2, 1.1); this.go({ shut: 0.4 }); yield 0.9; // хрусть
    this.rest(); this.go({ gap: 1.05 }); yield 0.3; this.go({ rx: 28, ry: 15, rz: 11, rd: 0.9, lx: -0.85, ly: -0.3 }); yield 0.75; this.go({ gap: 0.5 }); this.sugar = true; yield 0.25; this.go({ rx: 22, ry: 9, rz: 16, rd: 0.12 }); yield 0.5;
  }
  *taste(): Play {
    this.go({ lx: 0.85, ly: -0.2 }); yield 0.6; this.go({ lx: -0.85 }); yield 0.6; this.go({ kroll: 0.37, lx: 0.6, ly: -0.5 }); yield 0.5; this.go({ pour: 1, fill: 0.9 }); yield 1.1; this.go({ pour: 0, kroll: 0.02 }); yield 0.3;
    this.go({ cx: -6.2, cy: 15.6, cz: 23.6, lx: 0.4, ly: -0.6 }); yield 0.9; this.go({ ct: -0.62, shut: 0.7, low: 0.25, ang: 0.05, lid: 1.2 }); yield 0.35; this.go({ fill: 0 }); yield 0.9; this.go({ ct: 0, shut: 0.97, low: 0.3, lid: 0, heat: 0.12 }); this.hearts(add(this.q.gap, [0, 2, 10])); this.hit('kz', 5); yield 1.3; // хорошо-то как
    this.go({ shut: 0.06, ang: 0.2, lx: 0, ly: 0.05, low: 0 }); yield 0.7; this.go({ cx: -24, cy: 1, cz: 8, ang: 0.7, shut: 0.44, low: 0.14, kroll: 0.12 }); yield 1;
  }
  *hidden(): Play {
    this.go({ shut: 0, eye: 1.2, eye2: 1.2, ang: 0 }); this.hit('kz', 16); yield 0.22; this.go({ eye: 0, eye2: 0, duck: 1, kroll: 0, mood: -1, cz: 0, cy: 6 }); this.hit('lid', 6); yield 0.35; this.hit('kz', -3); this.sand(); yield 1.5; // обычный чайник, никого нет
    this.go({ mood: 0, eye2: 0.52, lx: 0, ly: 0, shut: 0.3 }); yield 0.7; this.go({ lx: 0.8 }); yield 0.5; this.go({ lx: -0.8 }); yield 0.55; this.go({ eye2: 0 }); yield 0.4; this.rest(); this.hit('kz', 12); yield 0.9;
  }
  private puff(p: V3, n: number, k: number) { for (let i = 0; i < n; i++) { const gp = p === this.q.gap, w = this.rnd() - 0.5; this.puffs.push({ p: add(p, gp ? [w * 5 + Math.sign(w) * 7, -9, 1 + this.rnd()] : [w * 3, 0.5, w * 2]), v: [(this.rnd() - 0.5) * 7, 0, 8 + this.rnd() * 7], t: -this.rnd() * 0.25, l: 1 + this.rnd() * 0.5, r: (1.2 + this.rnd()) * k, k: 0 }); } }
  private splash(p: V3) { for (let i = 0; i < 9; i++) { const a = this.rnd() * TAU; this.puffs.push({ p: [...p], v: [Math.cos(a) * 8, Math.sin(a) * 4, 12 + this.rnd() * 9], t: 0, l: 0.45, r: 0.5, k: 1 }); } }
  private sand() { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; this.puffs.push({ p: [O[0] + Math.cos(a) * 11, 5 + Math.sin(a) * 6, 1], v: [Math.cos(a) * 15, Math.sin(a) * 8, 6 + this.rnd() * 6], t: 0, l: 0.6, r: 1.3, k: 0 }); } }
  private hearts(p: V3) { for (let i = 0; i < 3; i++) this.puffs.push({ p: add(p, [(i - 1) * 3, 0, 0]), v: [(i - 1) * 2, 0, 9], t: -i * 0.22, l: 1.2, r: 1.5, k: 2 }); }
  always(dt: number): void {
    for (const q of this.puffs) { q.t += dt; if (q.t < 0) continue; q.p = add(q.p, q.v, dt); if (q.k === 1) q.v = [q.v[0], q.v[1], q.v[2] - 60 * dt]; else q.v = [q.v[0] * 0.97, q.v[1], q.v[2] * 0.98]; } this.puffs = this.puffs.filter((q) => q.t < q.l);
    if (this.fly) { this.fly.v[2] -= 60 * dt; this.fly.p = add(this.fly.p, this.fly.v, dt); this.fly.a += dt * 11; if (this.fly.p[2] < this.p.cz + 3 && this.fly.v[2] < 0) this.fly = null; }
    if (this.jet && this.n % 2) { const d = this.q.dir; for (let i = 0; i < 3; i++) this.puffs.push({ p: add(this.q.spout, d, 1 + this.rnd() * 2), v: [d[0] * (34 + this.rnd() * 22), d[1] * 20 + 2, d[2] * 34 + 7 + this.rnd() * 8], t: 0, l: 0.7 + this.rnd() * 0.35, r: 1.5 + this.rnd() * 1.6, k: 0 }); this.puff(this.q.gap, 1, 1.3); }
    this.build(thin());
  }
  calm(): boolean { return !this.puffs.length && !this.fly; }
  private pose(): Record<K, number> { if (!this.wob) return this.p; const A = { ...this.p }; A.kroll += 0.014 * Math.sin(this.n * 0.9); A.kx += 0.35 * Math.sin(this.n * 0.75); A.lid += 1.6 + 1.2 * Math.sin(this.n * 2.1); A.lidr += 0.16 * Math.sin(this.n * 1.7); return A; }
  private build(r: Rig, c: Rig = r, f: Rig = r, u?: Rig, w?: Rig): void {
    const A = this.pose(), T0 = this.T; this.q = crab(r, O, A, T0, this.sugar); r.tag = 'чашка'; r.hull('чашка', [A.cx, A.cy, A.cz + 1.5], [A.cx, A.cy, A.cz + 4], 1.5, 2.4); c.skin = 1800; c.tag = 'чашка'; teacup(c, [A.cx, A.cy, A.cz], 1.1, sat(A.fill), T.por, A.ct); if (this.fly) { const a = this.fly.a; cube(c, this.fly.p, [Math.cos(a), 0.3, Math.sin(a)], [-Math.sin(a), 0.1, Math.cos(a)]); }
    const b = Math.max(0, A.blow), m = A.mood > 0.5 ? 1 : A.mood < -0.5 ? -1 : 0; star(f, [-37.5, 13, 0], T0, m, A.sip, b); if (u && w) { const mo = m < 0 ? -1 : 0; urchin(u, UR, T0, mo, b); small(u, UR, 0.82); snail(w, SN, T0, mo, b); small(w, SN, 0.64); octopus(f, [25, 36, -2.6], T0, mo, b); }
  }
  rigs(): Rig[] { const r = new Rig(), c = new Rig(), f = new Rig(), u = new Rig(), w = new Rig(); this.build(r, c, f, u, w); return [r, c, f, u, w]; }
  bodies(): Body[] { const r = thin(), f = thin(), c = thin(); this.build(r, c, f); return bodiesOf([r, f], INK, (t) => (/усы|глаза|дужка|сахар|крышка|тело/.test(t) ? null : t)); }
  marks(): Record<string, V3> { const s = (v: V3): V3 => [v[0] * S, v[1] * S, v[2] * S]; return { чайник: s(this.q.K.o), носик: s(this.q.spout), клешня: s(this.q.wrist), чашка: s([this.p.cx, this.p.cy, this.p.cz]) }; }
  over(px: Px): void {
    if (this.p.pour > 0.1) { const a = this.q.spout, w = this.p.pour, z1 = this.p.cz + 2 + 2.6 * sat(this.p.fill), n = 40; for (let i = 0; i <= n; i++) { const u = i / n, x = a[0] - 1.6 * u, z = a[2] - 1 - (a[2] - 1 - z1) * u * (0.35 + 0.65 * u) / 1, y = a[1] + (this.p.cy - a[1]) * u, c = project([x * S, y * S, z * S]), h = (1.0 + 0.25 * Math.sin(u * 9 - this.T * 40)) * w * c[3] * S * 0.6; for (let k = -Math.ceil(h); k <= h; k++) dot(px, c[0] + k, c[1], c[2] - 3, k < -h * 0.3 ? T.tea[3] : k > h * 0.5 ? T.tea[1] : T.tea[2]); } }
    for (const q of this.puffs) { if (q.t < 0) continue; const c = project([q.p[0] * S, q.p[1] * S, q.p[2] * S]), u = q.t / q.l, k = S * c[3]; if (q.k === 2) { heart(px, c[0], c[1], Math.round(q.r * k * 0.5 * Math.min(1, u * 5)), u); continue; } const R = q.r * k * (q.k ? 1 - u * 0.5 : 0.55 + u * 1.3); for (let y = Math.max(0, Math.floor(c[1] - R)); y <= Math.min(H - 1, c[1] + R); y++) for (let x = Math.max(0, Math.floor(c[0] - R)); x <= Math.min(W - 1, c[0] + R); x++) { const a = (x + 0.5 - c[0]) / R, b = (y + 0.5 - c[1]) / R, d = a * a + b * b; if (d > 1 || (!q.k && u > 0.4 && bay(x, y) < (u - 0.4) * 1.7)) continue; dot(px, x, y, c[2] - 6, q.k ? (a + b < 0 ? T.tea[3] : T.tea[2]) : T.steam[a + b > 0.75 ? 1 : a + b > 0.1 ? 2 : 3], q.k ? 14 : 5); } }
  }
}
const dot = (px: Px, x: number, y: number, z: number, c: RGB, sl = 14) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < H && z < px.z[y * W + x] + sl) px.set(x, y, c); };
function heart(px: Px, X: number, Y: number, r: number, u: number): void { if (r < 1) return; for (let y = -r * 2; y <= r * 2; y++) for (let x = -r * 2; x <= r * 2; x++) { const a = x / (r * 1.25), b = -y / (r * 1.25), v = (a * a + b * b - 1) ** 3 - a * a * b * b * b; if (v > 0 || (u > 0.7 && bay(x + 64, y + 64) < (u - 0.7) * 3.3)) continue; dot(px, X + x, Y + y, 0, a < -0.3 && b > 0.35 ? [255, 236, 220] : a + b < -0.6 ? tint('алый2') : tint('алый3.6')); } }
void F3;
const joined: [string, string][] = [['рукаЛ', 'клешняЛ'], ['рукаП', 'клешняП'], ['клешняЛ', 'чашка'], ['чайник', 'носик'], ...[0, 1, 2, 3, 4, 5].flatMap((i) => [['чайник', 'нога' + i], ['рукаЛ', 'нога' + i], ['рукаП', 'нога' + i], ...[0, 1, 2, 3, 4, 5].map((j) => ['нога' + i, 'нога' + j])] as [string, string][]), ['чайник', 'рукаЛ'], ['чайник', 'рукаП'], ['звезда', 'чашка']];
export default { title: 'Котёл', create: (seed: number) => new Kotel(seed), joined, loop: { sec: ROUND, n: 1, paint: (px: Px, t: number) => scenery(SET, px, t) }, compose: (s: Life, px: Px, m?: Mode, q?: Px[]) => compose(SET, ROUND, s as Kotel, px, m, q) } satisfies Painting;
