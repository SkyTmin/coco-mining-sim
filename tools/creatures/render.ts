import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  existsSync,
  copyFileSync,
  readFileSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
  renameSync,
} from 'node:fs';
import {
  sizeOf,
  type Creature,
  type Border,
  type Scene,
  type Variant,
  type XY,
} from './types';
import {
  compose,
  overAllowed,
  frameCount,
  hitFrame,
  layerNames,
  blit,
  foregroundObjects,
  ground,
} from './engine';
import { reelChapters, attachMotion, attachPetBehavior, directions, directionVector, lifeCycleCount } from './motion';
import { GifWriter, savePNG } from './render-io';
import { withImpactTiming } from './kit/impact-clock';
import { frameImage } from './frame-kit';
import { Px } from './rig/px';
import { cardPath, readCreatureCard } from './bodies/card-data';
import { importPainting, ownFile, sceneFile } from './paths';
import { hx } from './kit/f11-mobkit';

const tools = dirname(fileURLToPath(import.meta.url));
const root = resolve(tools, '../../assets/creatures');
function safeID(id: string) {
  if (!/^[a-z][a-z0-9_-]*$/.test(id)) throw new Error('Unsupported id ' + id);
  return id;
}
function hasCustomFrame(id: string) {
  return existsSync(join(tools, 'frames', safeID(id) + '.ts'));
}
export function paintingFrameDir(c: Creature, output: string) {
  return hasCustomFrame(c.id)
    ? join(output, 'frame')
    : join(dirname(output), 'frames', c.rarity);
}
export async function loadPainting(id: string) {
  const source: Creature = (await importPainting(ownFile(id, '.ts'))).default;
  const card = /^[a-z][a-z0-9_]*$/.test(id) && existsSync(cardPath(id)) ? readCreatureCard(id) : undefined;
  const c = withImpactTiming(card?.fxRamp ? { ...source, fxRamp: card.fxRamp } : source);
  if (c.id !== id) throw new Error('Creature id mismatch');
  const s: Scene = (await importPainting(sceneFile(id, safeID(c.theme))))
    .default;
  const frame = hasCustomFrame(id) ? id : c.rarity;
  const b: Border = (await import('./frames/' + safeID(frame) + '.ts')).default;
  const lifeFile = ownFile(id, '-life.ts');
  if (existsSync(lifeFile)) {
    const plan = (await importPainting(lifeFile)).default;
    const behaviorFile = ownFile(id, '.behavior.json');
    if (existsSync(behaviorFile)) {
      const behavior = JSON.parse(readFileSync(behaviorFile, 'utf8'));
      return { c: attachPetBehavior(c, plan, behavior), s, b };
    }
    return { c: attachMotion(c, plan), s, b };
  }
  return { c, s, b };
}
// Reframing a long limb can move the local crop but must not move the floor
// in the isolated turntable. Find one feasible pivot for all 16 directions.
function turnPivots(c: Creature, size: number, frames: number) {
  const limits: number[][] = [];
  for (let n = 0; n < frames; n++) {
    const body = c.frame('turn', n / 24, Math.floor(n / 6) % 16, 'normal');
    const [ax, ay] = body.anchor,
      p = body.px;
    let x0 = p.w,
      y0 = p.h,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        if (!p.solid(x, y) && !body.lit?.solid(x, y)) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    limits.push([ax - x0, size - 1 - x1 + ax, ay - y0, size - 1 - y1 + ay]);
  }
  const base = c.frame('idle', 0, 0, 'normal').anchor;
  const clamp = (p: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, p));
  const pivot = (k: number) => {
    const lo = Math.max(...limits.map((r) => r[k])),
      hi = Math.min(...limits.map((r) => r[k + 1]));
    return lo <= hi ? clamp(base[k / 2], lo, hi) : Math.round((lo + hi) / 2);
  };
  const x = pivot(0),
    y = pivot(2);
  return limits.map((r) => [clamp(x, r[0], r[1]), clamp(y, r[2], r[3])] as XY);
}
function writePainting(
  c: Creature,
  s: Scene,
  b: Border,
  name: string,
  variant: Variant,
  scale: number,
  output: string,
) {
  const spec = c.animations[name],
    frames = frameCount(spec.seconds),
    suffix = name + (variant === 'gold' ? '-gold' : '');
  const cycles = name === 'life' ? lifeCycleCount(c) : 1;
  const showcase = cycles > 1 ? new GifWriter(scale, true) : undefined;
  const gif = new GifWriter(scale, true),
    turn =
      name === 'turn' && variant === 'normal'
        ? new GifWriter(scale, true)
        : null;
  const [, , size] = sizeOf(c);
  const pivots = turn ? turnPivots(c, size, frames) : [];
  const dir = join(output, 'frames', suffix),
    movedFrames = new Set<string>(),
    backdropFrames = new Set<string>(),
    lightFrames = new Set<string>(),
    overFrames = new Set<string>();
  const track = [];
  for (let f = 0; f < frames; f++) {
    const t = f / 24,
      r = compose(c, s, b, name, t, 0, variant);
    gif.add(r.picture, f);
    showcase?.add(r.picture, f);
    track.push({
      feet: r.worldFeet,
      ...(r.waterContacts.length ? { waterContacts: r.waterContacts } : {}),
      ...(r.sceneDelay ? { sceneDelay: r.sceneDelay } : {}),
      ...(r.sceneryRays.length ? { sceneryRays: r.sceneryRays } : {}),
      camera: r.camera,
      backgroundFrame: r.backgroundFrame,
      side: r.motion.side,
      headSide: r.motion.headSide,
      pose: r.motion.anim,
      poseTime: r.poseTime,
      lift: r.motion.lift,
      planted: r.body.planted ?? [],
      contacts: r.contact,
    });
    const file = String(f).padStart(3, '0') + '.png';
    for (const layer of [
      'fxu',
      'body',
      'lit',
      'fxo',
    ] as const) {
      savePNG(
        join(output, 'frames', suffix, layer, file),
        r.layers[layer as keyof typeof r.layers],
      );
    }
    if (overAllowed(c, name) || (r.body.over && overAllowed(c, r.motion.anim)) || r.lens) {
      savePNG(join(dir, 'over', file), r.layers.over);
      overFrames.add(file);
    }
    if (r.light?.data.some((v, i) => i % 4 === 3 && v > 0)) {
      savePNG(join(dir, 'light', file), r.light);
      lightFrames.add(file);
    }
    if (r.backdrop) {
      savePNG(join(dir, 'backdrop', file), r.backdrop);
      backdropFrames.add(file);
    }
    if (r.camera.some(Boolean)) {
      savePNG(join(dir, 'bg', file), r.layers.bg);
      movedFrames.add(file);
    }
    if (turn) {
      const p = new Px(size, size);
      p.rect(0, 0, size - 1, size - 1, hx('#1e1c24'));
      const body = r.body;
      const x = Math.round(pivots[f][0] - body.anchor[0]),
        y = Math.round(pivots[f][1] - body.anchor[1]);
      blit(p, body.px, x, y);
      if (body.lit) blit(p, body.lit, x, y);
      turn.add(p, f);
    }
  }
  // Re-rendering a technique can move its contact or shorten its animation.
  // Remove obsolete generated PNGs only after the new frames succeeded.
  for (const layer of readdirSync(dir, { withFileTypes: true })) {
    if (!layer.isDirectory()) continue;
    for (const file of readdirSync(join(dir, layer.name))) {
      if (!/^\d{3,}\.png$/.test(file)) continue;
      if (
        parseInt(file, 10) >= frames ||
        (layer.name === 'bg' && !movedFrames.has(file)) ||
        (layer.name === 'light' && !lightFrames.has(file)) ||
        (layer.name === 'backdrop' && !backdropFrames.has(file)) ||
        (layer.name === 'over' && !overFrames.has(file))
      )
        unlinkSync(join(dir, layer.name, file));
    }
  }
  writeFileSync(join(dir, 'motion.json'), JSON.stringify(track));
  gif.write(join(output, 'gif', 'painting-' + suffix + '.gif'));
  if (showcase) {
    for (let f = frames; f < frames * cycles; f++)
      showcase.add(compose(c, s, b, name, f / 24, 0, variant).picture, f);
    showcase.write(join(output, 'gif', 'paintings.gif'));
  }
  turn?.write(join(output, 'gif', 'turn.gif'));
}
export function writePaintingMaterials(
  c: Creature,
  s: Scene,
  b: Border,
  output: string,
) {
  const [w, h, , thickness] = sizeOf(c);
  const objects = foregroundObjects(s, w, h),
    front = new Px(w + 2 * thickness, h + 2 * thickness);
  for (const obj of objects) {
    const framed = new Px(front.w, front.h);
    blit(framed, obj.pixels, thickness, thickness);
    savePNG(join(output, 'bg', 'front', safeID(obj.id) + '.png'), framed);
    blit(front, framed);
  }
  savePNG(join(output, 'bg', 'front.png'), front);
  writeFileSync(
    join(output, 'bg', 'front-depth.json'),
    JSON.stringify(
      objects.map((x) => ({ id: x.id, depth: x.depth })),
      null,
      2,
    ) + '\n',
  );
  const frameDir = paintingFrameDir(c, output);
  for (let f = 0; f < 72; f++) {
    const t = f / 24,
      file = String(f).padStart(3, '0') + '.png';
    const bg = new Px(w, h);
    s(bg, t);
    const framed = new Px(w + thickness * 2, h + thickness * 2);
    blit(framed, bg, thickness, thickness);
    savePNG(join(output, 'bg', 'loop', file), framed);
    const border = frameImage(b, w, h, thickness, t);
    savePNG(join(frameDir, 'loop', file), border);
    if (f === 0) {
      savePNG(join(output, 'bg', 'base.png'), framed);
      savePNG(join(frameDir, 'base.png'), border);
    }
  }
}
// Also usable independently: --anim idle --scale 1 renders just its two variants.
export async function render(
  id: string,
  name: string | undefined,
  scale: number,
  assetRoot = root,
) {
  const { c, s, b } = await loadPainting(id);
  const output = join(assetRoot, c.id);
  mkdirSync(output, { recursive: true });
  // the painting's behaviour is its own file; the output folder gets a copy for the gallery and the release
  if (c.behavior) copyFileSync(ownFile(id, '.behavior.json'), join(output, 'behavior.json'));
  const names = name ? [name] : Object.keys(c.animations);
  const main = Object.keys(c.animations).find((a) => a.startsWith('tech_'));
  if (
    !name ||
    name === 'idle' ||
    !existsSync(join(output, 'bg', 'base.png')) ||
    !existsSync(join(paintingFrameDir(c, output), 'base.png'))
  )
    writePaintingMaterials(c, s, b, output);
  for (const anim of names) {
    if (!c.animations[anim]) throw new Error('Unknown animation ' + anim);
    writePainting(c, s, b, anim, 'normal', scale, output);
    if (anim === 'life' && c.behavior && lifeCycleCount(c) === 1)
      copyFileSync(join(output, 'gif', 'painting-life.gif'), join(output, 'gif', 'paintings.gif'));
    if (anim === 'idle' || anim === main)
      writePainting(c, s, b, anim, 'gold', scale, output);
  }
  const [w, h, bodySize, thickness] = sizeOf(c),
    idle = c.frame('idle', 0, 0, 'normal');
  const meta = {
    id: c.id,
    rarity: c.rarity,
    theme: c.theme,
    waterRows: s.waterRows,
    frame: hasCustomFrame(c.id) ? 'frame' : undefined,
    fps: 24,
    scale,
    field: [w, h],
    thickness,
    bodySize,
    canvas: [w + 2 * thickness, h + 2 * thickness],
    anchor: idle.anchor,
    eye: idle.eye,
    primitives: idle.primitives,
    feet: (c.portraitOrigin ?? ground(w, h)).map(v => v + thickness),
    points: idle.points,
    motion: c.motion
      ? {
          life: c.behavior ? { behavior: 'behavior.json', seed: c.behavior.seed, seconds: c.behavior.previewSeconds } : c.motion,
          track: 'frames/<anim>/motion.json',
          directions: Object.fromEntries(
            directions.map((d) => {
              const v = directionVector(d, c.motion!.stride);
              const start = c.portraitOrigin ?? ground(w, h);
              return [
                'walk_' + d,
                {
                  velocity: v,
                  pixelsPerSecond: Math.hypot(...v),
                  worldStride: c.motion!.stride,
                  feet: [start[0] - v[0] / 2, start[1] - v[1] / 2],
                },
              ];
            }),
          ),
        }
      : undefined,
    layers: layerNames,
    showreel: c.animations.showreel ? reelChapters(c) : undefined,
    foreground:
      'Use bg/front-depth.json and bg/front/<id>.png sorted by depth. Objects with depth > motion.feet[1] go into bgf; the rest into bgfBack. Apply motion.camera to all field layers.',
    background:
      'use frames/<anim>/bg/NNN.png when present, otherwise use bg/loop/<motion.backgroundFrame>.png',
    animations: Object.fromEntries(
      Object.entries(c.animations).map(([a, v]) => [
        a,
        {
          seconds: v.seconds,
          frames: frameCount(v.seconds),
          loop: v.loop ?? false,
          hit: v.hits?.map(hitFrame) ?? [],
          shake: v.shake ?? 0,
          stop: v.stop ?? 0,
          interrupt: v.interrupt,
          bearings: v.bearings,
        },
      ]),
    ),
  };
  const path = join(output, 'meta.json');
  const part = path + '.' + process.pid + '.part';
  writeFileSync(part, JSON.stringify(meta, null, 2) + '\n');
  renameSync(part, path);
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const get = (k: string) => {
    const i = process.argv.indexOf(k);
    return i < 0 ? undefined : process.argv[i + 1];
  };
  const id = get('--id');
  if (!id)
    throw new Error(
      'Usage: npx tsx render.ts --id ID [--anim NAME] [--scale N]',
    );
  await render(id, get('--anim'), Number(get('--scale') ?? 3));
}
