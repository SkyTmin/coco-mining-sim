// «Надвое»: чем картина отвечает инструменту. Жизнь — sim.ts, тело — hero.ts, поле и вещи — world.ts, кадр — stage.ts.
import type { Px } from '../engine/draw';
import type { Body, Life, Mode, Painting } from '../engine/frame';
import type { RGB, V3 } from '../engine/math';
import { bladePts, bones, DK, heroPrims, INK } from './hero';
import { Sim } from './sim';
import { compose, scenery } from './stage';
import { ROUND, thingPrims } from './world';

class Scene implements Life {
  s: Sim; shade: RGB = [0.55, 0.5, 0.68];
  constructor(seed: number) { this.s = new Sim(seed); }
  get T(): number { return this.s.T; }
  set T(v: number) { this.s.T = v; }
  get now(): string { return this.s.act.name; }
  get log(): string[] { return this.s.log; }
  get home(): boolean { return this.s.home; }
  get leap(): boolean { return !!this.s.dash; }
  get flash(): number { return this.s.flash; }
  get shift(): [number, number] { const { T, shake: k } = this.s; return k > 0.5 ? [Math.round(Math.sin(T * 71) * k), Math.round(Math.cos(T * 57) * k)] : [0, 0]; }
  tick(): void { this.s.tick(); }
  start(act: string): void { this.s.reset(); this.s.start(act); }
  poke(p: V3): void { this.s.poke(p); }
  bodies(): Body[] { const s = this.s; return [{ ink: INK, prims: heroPrims(s.pose, bones(s.pose, s.other ? DK : 1), s.other, s.T) }, ...s.things.map((t) => ({ ink: INK, prims: thingPrims(t).map((p) => ({ ...p, g: t.k as string })) }))]; }
  marks(): Record<string, V3> { const s = this.s; return { голова: s.b.hc, 'кисть л': s.pose.hands[0], 'кисть п': s.pose.hands[1] }; }
  feet(): V3[] { return this.s.feet; }
  /** Остриё, вошедшее в устье, — не проход насквозь: у самого устья клинок не меряем. */
  lines(): Record<string, V3[]> { const s = this.s, m = s.sheath.p; return s.sw.mode === 'sheath' ? {} : { клинок: bladePts(s.pose).filter((v) => s.sw.mode === 'out' || Math.hypot(v[0] - m[0], v[1] - m[1], v[2] - m[2]) > 6) }; }
  back(): void {}
}
export default {
  title: 'Надвое',
  create: (seed) => new Scene(seed),
  joined: [['head','melon'],['rock','земля'],['melon','земля'],['lamp','земля'],['hilt', 'arm1'],['hilt', 'arm0'],['hilt', 'hand1'],['hilt', 'hand0'],['hilt', 'клинок'],['hilt', 'sheath'],['hilt', 'slv1'],['hilt', 'slv0'],['rope', 'lock'],['rope', 'bow'],['rope', 'body'],['rope', 'hair'],['hair', 'lock'],['head', 'hair'],['head', 'lock'],['leg', 'foot'],['arm0', 'slv0'],['arm1', 'slv1'],['bow', 'lock'],['bow', 'body'],['body', 'leg'],['body', 'arm0'],['body', 'arm1'],['body', 'slv0'],['body', 'slv1'],['body', 'head'],['head', 'horn'],['hair', 'horn'],['lock', 'horn'],['hand0', 'arm0'],['hand1', 'arm1'],['hand0', 'slv0'],['hand1', 'slv1'],['body', 'lock'],['body', 'hair'],['клинок', 'hand1'],['клинок', 'hand0'],['клинок', 'arm1'],['bow', 'hair'],['sheath', 'body'],['sheath', 'bow'],['hand0', 'sheath'],['leg', 'leg'], ['body', 'low'], ['low', 'low']],
  loop: { sec: ROUND, n: 3, paint: scenery },
  compose: (S: Life, px: Px, mode: Mode = 'full', parts: Px[] = []) => compose((S as Scene).s, px, mode, parts),
} satisfies Painting;
