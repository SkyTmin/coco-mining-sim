import { add, cone, hex, part, project, sub, type Prim, type Px, type RGB, type V3 } from '../engine/all';
import type { Body, Life, Painting } from '../engine/frame';
import { bones, LAMP } from './bones';
import { dusk, fall, star } from './dusk';
import { earth } from './earth';
import { kin, moved } from './kin';
import * as folk from './kinfolk';
import { girl, lamp } from './girl';
import { lit } from './lit';
import { era, fire, type Era } from './land';
import { cell1, cell2, cell3 } from './micro';
import { mouse, peek } from './mouse';
import { INK, R } from './paint';
import { dig } from './pit';
import { reach, rex } from './rex';
import { sea, skin } from './sea';
/** Все стадии по порядку. Проба номер k лежит на секунде k·10. */
export const STAGES = ['клетка', 'клетка с ядром', 'стайка клеток', 'червячок', 'первая хорда', 'рыба с челюстями', 'рыба с крепкими плавниками', 'первый с лапами', 'первая ящерка', 'почти зверь', 'зверёк и рекс', 'звезда рядом', 'после удара', 'лазун', 'человекообразная обезьяна', 'встал на ноги', 'человек с огнём', 'мы', 'раскоп'] as const;
type Folk = Exclude<keyof typeof folk, 'HAIR'>; const G0 = 71; // насколько выше ходят после удара
const FOLK: Record<number, [Folk, V3, Era | null]> = { 3: ['worm', [0, 0, 0], null], 4: ['lancet', [0, 0, 0], null], 5: ['jaws', [0, 0, 0], null], 6: ['lobe', [-4, 0, 0], null], 7: ['tetra', [4, 0, 0], 'swamp'], 8: ['liz', [0, 0, 11], 'coal'], 9: ['cyno', [6, 0, 0], 'perm'], 13: ['lemur', [4, 0, G0 + 6], 'jungle'], 14: ['ape', [0, 0, G0], 'grove'], 15: ['austr', [-4, 0, G0], 'savanna'], 16: ['erect', [-4, 0, G0], 'night'], 17: ['sapi', [-10, 0, G0], 'cave'] };
class Still implements Life {
  T = 0; now = 'проба'; log = []; shade: RGB = [0.55, 0.5, 0.7];
  tick(): void { this.T += 1 / 24; this.shade = this.k === 10 || (this.k > 6 && this.k < 10) ? [0.55, 0.5, 0.7] : [1, 1, 1]; }
  get k() { return Math.min(18, Math.floor(this.T / 10)); }
  /** Рекс под землёй: та же поза, z — насколько глубоко. */
  old(z: number) { const P = reach(); P.o = [P.o[0], P.o[1], z]; const r = rex(P), [, e, h] = r.j.arms[0]; return { P, r, claw: add(h, sub(h, e), 0.78) }; }
  bodies(): Body[] {
    const k = this.k, star3 = { p: [88, 30, 210] as V3, r: 170, mint: 0.3 }; LAMP.on = 0;
    if (k < 3) return [];
    if (k === 10) return [{ ink: INK, prims: rex(reach()).prims }, { ink: INK, prims: mouse(peek([52, 82, -45])).prims }];
    if (k === 11) { const P = reach(); Object.assign(P, { hp: 0.36, jaw: 0.4, lid: 0, lean: 1.4, crest: 1.4, toe: [1, 1.2], reach: [[88, 14, 134], [84, -26, 144]] }); return [{ ink: INK, prims: lit(rex(P).prims, { p: [96, 40, 186], r: 260, mint: 0.42 }) }, { ink: INK, prims: lit(mouse(peek([52, 82, -45])).prims, { p: [100, 120, 40], r: 120, mint: 0.35 }) }]; }
    if (k === 18) { const { P, r, claw } = this.old(-66); LAMP.p = add(claw, [0, 4, -18]); LAMP.on = 1; return [{ ink: hex('#24103c'), prims: bones(r.j, P) }, { ink: INK, prims: lamp(claw, 0.06) }, { ink: INK, prims: lit(girl({ o: [101, 6, 26], yaw: 2.45, bend: 0.12, hy: -0.4, hp: 0.12, hr: 0.1, lid: 0.05, gaze: [0.1, 0.1], smile: 1, hand: [add(claw, [9, 5, -4]), [84, 26, 49]], knee: 1, t: 0 }).prims, { p: add(claw, [4, 40, -8]), r: 120, mint: 0.12 }) }]; }
    const out: Body[] = []; if (k > 11) { const { P, r } = this.old(-188); out.push({ ink: hex('#24103c'), prims: bones(r.j, P) }); }
    if (k === 12) { const m = peek([-26, 0, G0]); m.k = 2.1; m.yaw = 0.95; m.hp = 0.3; m.hr = -0.2; m.paw = [[17, 11, 12], [15, -15, 26]]; m.tail = [[-32, 10, 9], [-30, 9, 3], [-20, 6, 2], [-8, 1, 4]]; out.push({ ink: INK, prims: lit(mouse(m).prims, star3) }); return out; }
    const [f, d] = FOLK[k], w = kin(moved(folk[f](), d)); out.push({ ink: INK, prims: lit(w.prims, k === 16 ? { p: [88, 40, 96], r: 130, mint: 0 } : star3) });
    if (k === 16) out.push({ ink: INK, prims: torch(w.hands[0]) });
    return out;
  }
  front(px: Px): void { const k = this.k; if (k === 18) { const q = project(add(this.old(-66).claw, [0, 0, -18.7])); star(px, q[0], q[1], 0.55, this.T); } if (k === 6) skin(px, this.T, project([44, -14, 164])[0]); else if (k < 6) skin(px, this.T, -99); if (k === 16) { const q = project(add(kin(moved(folk.erect(), FOLK[16][1])).hands[0], [9, 0, 24])); fire(px, q[0], q[1] + 4, 0.42, this.T); } }
  marks(): Record<string, V3> { return {}; }
  back(px: Px): void { const k = this.k, t = this.T; if (k < 7) { sea(px, t, [0, 1, 1, 2, 3, 4, 5][k]); if (k < 3) [cell1, cell2, cell3][k](px, t); } else if (k === 10) { dusk(px, t); earth(px); } else if (k === 11) { fall(px, t); earth(px); } else if (k === 12) era(px, 'ash', t); else if (k === 18) { const q = project(add(this.old(-66).claw, [0, 0, -18])); dig(px, q[0], q[1], t); } else era(px, FOLK[k][2]!, t); }
}
/** Факел в кулаке. */
const torch = (h: V3): Prim[] => part('факел', [cone(add(h, [-4, 4, -20]), add(h, [8, 0, 20]), 2.4, 3, R('#3c1840', '#743444', '#b4644c', '#ec9c5c'), 0), cone(add(h, [7, 0, 16]), add(h, [9, 0, 25]), 4.6, 5.4, R('#54183c', '#a03c34', '#e87838', '#ffc850'), 0)]);
export default { title: 'Дотянулся', create: () => new Still(), joined: [] } satisfies Painting;
