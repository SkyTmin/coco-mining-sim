import { add, hex, project, sub, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life, Painting } from '../engine/frame';
import { bones, LAMP } from './bones';
import { dusk, fall, star } from './dusk';
import { earth } from './earth';
import { fin, rise } from './fin';
import { girl, lamp } from './girl';
import { lit } from './lit';
import { mouse, peek } from './mouse';
import { INK } from './paint';
import { dig } from './pit';
import { reach, rex } from './rex';
import { sea, skin } from './sea';
/** Пробы: 0 вечер, 1 звезда близко, 2 раскоп, 3 море. Номер — десятки секунд. */
class Still implements Life {
  T = 0; now = 'проба'; log = []; shade: RGB = [0.55, 0.5, 0.7];
  tick(): void { this.T += 1 / 24; this.shade = this.k === 0 ? [0.55, 0.5, 0.7] : [1, 1, 1]; }
  get k() { return Math.floor(this.T / 10); }
  /** Конец: тот же рекс той же позой, только опущен на 45 — столько над ним наросло. */
  end() { const P = reach(); P.o = [P.o[0], P.o[1], -45]; const r = rex(P), [, e, h] = r.j.arms[0]; return { P, r, claw: add(h, sub(h, e), 0.78) }; }
  bodies(): Body[] {
    if (this.k === 0) return [{ ink: INK, prims: rex(reach()).prims }, { ink: INK, prims: mouse(peek([52, 82, -45])).prims }];
    if (this.k === 1) { const P = reach(); Object.assign(P, { hp: 0.36, jaw: 0.4, lid: 0, lean: 1.4, crest: 1.4, toe: [1, 1.2], reach: [[88, 14, 134], [84, -26, 144]] }); const m = peek([52, 82, -45]); m.lid = 0; return [{ ink: INK, prims: lit(rex(P).prims, { p: [96, 40, 186], r: 260, mint: 0.42 }) }, { ink: INK, prims: lit(mouse(m).prims, { p: [100, 120, 40], r: 120, mint: 0.35 }) }]; }
    if (this.k === 3) return [{ ink: INK, prims: lit(fin(rise()).prims, { p: [88, 30, 210], r: 150, mint: 0.35 }) }];
    const { P, r, claw } = this.end(); LAMP.p = add(claw, [0, 4, -18]); LAMP.on = 1;
    return [{ ink: hex('#24103c'), prims: bones(r.j, P) }, { ink: INK, prims: lamp(claw, 0.06) }, { ink: INK, prims: lit(girl({ o: [101, 6, 47], yaw: 2.45, bend: 0.12, hy: -0.4, hp: 0.12, hr: 0.1, lid: 0.05, gaze: [0.1, 0.1], smile: 1, hand: [add(claw, [9, 5, -4]), [84, 26, 70]], knee: 1, t: 0 }).prims, { p: add(claw, [4, 40, -8]), r: 120, mint: 0.12 }) }];
  }
  front(px: Px): void { if (this.k === 2) { const q = project(add(this.end().claw, [0, 0, -18.7])); star(px, q[0], q[1], 0.55, this.T); } if (this.k === 3) skin(px, this.T, project([60, 14, 164])[0]); }
  marks(): Record<string, V3> { return {}; }
  back(px: Px): void { if (this.k === 0) { dusk(px, this.T); earth(px); } else if (this.k === 1) { fall(px, this.T); earth(px); } else if (this.k === 3) sea(px, this.T); else { const q = project(add(this.end().claw, [0, 0, -18])); dig(px, q[0], q[1], this.T); } }
}
export default { title: 'Дотянулся', create: () => new Still(), joined: [] } satisfies Painting;
