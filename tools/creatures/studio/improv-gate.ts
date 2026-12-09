// Pet gate of a painting that improvises its life (`"mode": "improv"`, viewer/improv.mjs) [владелец 08.12: «Никаких
// РАМОК НЕТ… картина может идти 2 секунды, а если надо и час»]. The old pet contract measures a fixed cycle: eight
// walk headings, a ceiling on every clip, each end against `idle`. An improvising hero has none of that; what still
// holds is checked here, from the behavior itself:
// - every clip an act plays starts and ends in the base pose the act declares (stand / sleep, f1 / f2), mirrored
//   clips (`l-…`, the hero faces left) against the mirrored base pose; walk against its start and halt frames, the
//   turn from one facing to the other;
// - a secret keeps two tricks in each form, each a one-shot of at least 5 s that some act actually plays; the birth
//   (`hatch`), sleep and, with two forms, the change of form and back;
// - the pet set without the old ceilings: show (≥ 5 s, holds its last pose 0.7 s) and peek for a secret.
// Older paintings never reach this file (petGate keeps their contract).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compose, frameCount } from '../engine';
import { validateBehavior } from '../viewer/behavior.mjs';
import { maskOverlap } from './pet-gate';
import type { Px } from '../rig/px';
import type { loadPainting } from '../render';

type Painting = Awaited<ReturnType<typeof loadPainting>>;
interface Act {
  clip?: string;
  clips?: Record<string, string>;
  from?: 'stand' | 'sleep';
  to?: 'stand' | 'sleep';
  form?: string;
  formTo?: string;
  reverse?: boolean;
}
export interface ImprovSeam {
  clip: string;
  frame: number;
  against: string;
  iou: number;
}

const mirrored = (name: string) => name.startsWith('l-');
/** The base pose a clip end must meet: standing or asleep, in its form, facing the same way as the clip. */
const baseClip = (base: string, form: string, mirror: boolean) =>
  (mirror ? 'l-' : '') + (base === 'sleep' ? 'sleep' : form === 'f2' ? 'idle-f2' : 'idle');

export function improvSeams(painting: Painting): ImprovSeam[] {
  const { c, s, b } = painting;
  const behavior = c.behavior as any;
  const cache = new Map<string, Px>();
  const body = (name: string, frame: number) => {
    const key = name + '/' + frame;
    let p = cache.get(key);
    if (!p) cache.set(key, (p = compose(c, s, b, name, frame / 24).layers.body));
    return p;
  };
  const seams: ImprovSeam[] = [];
  const seen = new Set<string>();
  const add = (clip: string, frame: number, against: string) => {
    const key = clip + '/' + frame + '/' + against;
    if (seen.has(key) || !c.animations[clip] || !c.animations[against]) return;
    seen.add(key);
    seams.push({ clip, frame, against, iou: maskOverlap(body(against, 0), body(clip, frame)) });
  };
  const last = (clip: string) => frameCount(c.animations[clip].seconds) - 1;
  for (const a of Object.values(behavior.acts ?? {}) as Act[]) {
    const form = a.form ?? 'f1';
    for (const clip of a.clips ? Object.values(a.clips) : [a.clip!]) {
      if (!c.animations[clip]) continue;
      const m = mirrored(clip);
      const start = baseClip(a.from ?? 'stand', form, m), end = baseClip(a.to ?? 'stand', a.formTo ?? form, m);
      const [first, final] = a.reverse ? [last(clip), 0] : [0, last(clip)];
      if (clip.replace(/^l-/, '') !== start.replace(/^l-/, '')) add(clip, first, start);
      if (clip.replace(/^l-/, '') !== end.replace(/^l-/, '')) add(clip, final, end);
    }
  }
  const walk = behavior.walk;
  if (walk?.lateral) {
    for (const form of Object.keys(walk.clip)) {
      for (const m of [false, true]) {
        const w = (m ? 'l-' : '') + walk.clip[form], rest = baseClip('stand', form, m);
        // The studio carries a clip named exactly `walk` along its stride (the gallery's walking reel); its mirror
        // stands in place and has the same ends, so the plain `walk` is measured through `l-walk`.
        if (w !== 'walk' || !c.animations['l-walk']) {
          add(w, walk.start, rest);
          add(w, walk.haltA + 3, rest);
          add(w, walk.haltB + 3, rest);
        }
        const t = (m ? 'l-' : '') + walk.turn[form];
        if (c.animations[t]) {
          add(t, 0, rest);
          add(t, last(t), baseClip('stand', form, !m));
        }
      }
    }
  }
  if (c.animations.hatch) add('hatch', last('hatch'), 'idle');
  if (c.animations.peek) {
    add('peek', 0, 'idle');
    add('peek', last('peek'), 'idle');
  }
  return seams;
}

export function improvPetIssues(painting: Painting): string[] {
  const { c } = painting;
  const behavior = c.behavior as any;
  const issues: string[] = [...validateBehavior(behavior, c.animations)];
  const anims = c.animations;
  const acts: Record<string, Act> = behavior.acts ?? {};
  const played = new Set<string>();
  for (const a of Object.values(acts)) for (const n of a.clips ? Object.values(a.clips) : [a.clip!]) played.add(n);
  const need = (name: string, loop?: boolean) => {
    if (!anims[name]) issues.push('missing ' + name);
    else if (loop !== undefined && !!anims[name].loop !== loop) issues.push(name + (loop ? ' must loop' : ' must be a one-shot'));
  };
  for (const n of ['idle', 'hatch', 'tired', 'sleep_in', 'sleep_out', 'wake_startled']) need(n, n === 'idle');
  need('sleep', true);
  const tricks = behavior.tricks as { f1?: string[]; f2?: string[] } | undefined;
  const secret = c.rarity === 'secret';
  if (secret) {
    if ((tricks?.f1?.length ?? 0) < 2 || (tricks?.f2?.length ?? 0) < 2) issues.push('a secret painting needs two tricks in each form');
    need('show', false);
    need('peek', false);
    if (anims.show && anims.show.seconds < 5) issues.push('show is shorter than 5 s');
  }
  for (const [form, list] of Object.entries(tricks ?? {}))
    for (const name of list ?? []) {
      need(name, false);
      if (anims[name] && secret && anims[name].seconds < 5) issues.push(name + ' is shorter than 5 s');
      if (!played.has(name) && !played.has('l-' + name)) issues.push(name + ' is a trick no act plays');
      const act = Object.values(acts).find(a => (a.clips ? Object.values(a.clips) : [a.clip]).some(n => n?.replace(/^l-/, '') === name));
      if (act && (act.form ?? 'f1') !== form) issues.push(name + ' is listed in ' + form + ' but its act plays in ' + (act.form ?? 'f1'));
    }
  if (tricks?.f2) {
    need('idle-f2', true);
    if (!Object.values(acts).some(a => a.formTo === 'f2')) issues.push('no act changes the form to f2');
    if (!Object.values(acts).some(a => a.formTo === 'f1')) issues.push('no act changes the form back to f1');
  }
  for (const name of Object.keys(anims))
    if (name.startsWith('tech_')) issues.push(name + ' is forbidden in a painting with tricks');
  const path = join(import.meta.dirname, '../../../assets/creatures', c.id, 'meta.json');
  if (existsSync(path)) {
    const exported = JSON.parse(readFileSync(path, 'utf8')).animations;
    for (const [name, clip] of Object.entries(anims)) {
      const entry = exported?.[name];
      if (entry?.frames !== frameCount(clip.seconds)) issues.push('meta.json is stale for ' + name);
    }
  }
  if (!anims.idle) return issues;
  if (anims.show) {
    const { s, b } = painting;
    const end = frameCount(anims.show.seconds) - 1;
    const held = compose(c, s, b, 'show', end / 24).layers.body;
    for (let f = Math.max(0, end - Math.ceil(0.7 * 24) + 1); f < end; f++)
      if (maskOverlap(held, compose(c, s, b, 'show', f / 24).layers.body) < 0.9) {
        issues.push('show must hold its final body pose for 0.7 s (frame ' + f + ')');
        break;
      }
  }
  const seams = improvSeams(painting);
  let minimum = 1;
  for (const seam of seams) {
    minimum = Math.min(minimum, seam.iou);
    if (seam.iou < 0.9) issues.push(seam.clip + ' frame ' + seam.frame + ' vs ' + seam.against + ' IoU ' + seam.iou.toFixed(3) + ' < 0.900');
  }
  console.log('  ' + c.id + ': improvised life, ' + seams.length + ' clip ends against their base poses, lowest IoU ' + minimum.toFixed(3));
  return issues;
}
