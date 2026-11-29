// Is every cut hidden? A clip with `cuts` (kit/cut.ts) jumps in its story between two shown frames; the jump must sit
// behind its curtain. On the last frame before the jump and the first after it, this counts the figure's pixels (the
// body layer) and how many of them lie under opaque curtain (effects over the body, or the scene's foreground). Under
// 90% the jump shows: the figure blinks from one place to another.
import { compose } from '../engine';
import { loadPainting } from '../render';
import { cutShownFrames } from '../kit/cut';
import type { Px } from '../rig/px';

export const HIDDEN = 0.9;

/** The share of the body's pixels lying under opaque pixels of the covering layers. */
export function covered(body: Px, covers: Px[]) {
  let all = 0,
    under = 0;
  for (let i = 3; i < body.data.length; i += 4) {
    if (body.data[i] === 0) continue;
    all++;
    if (covers.some((c) => c.data[i] >= 200)) under++;
  }
  return all ? under / all : 1;
}

export async function cutsOf(id: string) {
  const p = await loadPainting(id);
  const rows: { anim: string; frame: number; before: number; after: number; ok: boolean }[] = [];
  for (const [anim, spec] of Object.entries(p.c.animations)) {
    if (!spec.cuts?.length) continue;
    for (const s of cutShownFrames(spec.cuts)) {
      const at = (f: number) => {
        const r = compose(p.c, p.s, p.b, anim, f / 24);
        return covered(r.layers.body, [r.layers.fxo, r.layers.bgf, r.layers.over]);
      };
      const before = at(s - 1),
        after = at(s);
      rows.push({ anim, frame: s, before, after, ok: before >= HIDDEN && after >= HIDDEN });
    }
  }
  return rows;
}

export const cutLine = (id: string, r: Awaited<ReturnType<typeof cutsOf>>[number]) =>
  `${r.ok ? '✓' : '✗'} ${id} ${r.anim} cut at frame ${r.frame}: the curtain hides ${Math.round(100 * r.before)}% of the figure before` +
  ` and ${Math.round(100 * r.after)}% after` + (r.ok ? '' : ` (needs ${100 * HIDDEN}%: the jump shows)`);
