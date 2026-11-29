import { storyTime } from './kit/cut';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { Px } from './rig/px';
import { placement } from './motion';
import { impactClock, displayFrame, timedAnimation, stepPose } from './kit/impact-clock';
import { paintWater } from './viewer/water.mjs';
import { paintSceneryRays } from './viewer/scenery.mjs';
import { Pen } from './fx/pen';
import { defaultPalette } from './fx/palette';
import { emptyTechniqueTrace } from './technique-fx';
import { frameImage } from './frame-kit';
import { withPointsOnly } from './rig/figure';
import { rigStats, fxJournal } from './rig/stats';
import {
  sizeOf,
  type Creature,
  type FxInput,
  type Scene,
  type SceneryRay,
  type Border,
  type BodyFrame,
  type Variant,
  type XY,
  type WaterContact,
} from './types';

const fps = 24;
export const frameCount = (seconds: number) =>
  Math.max(1, Math.round(seconds * fps));
export const hitFrame = (seconds: number) => Math.round(seconds * fps);
export const ground = (w: number, h: number): XY => [
  Math.round(w * 0.48),
  Math.round(h * 0.77),
];
export const layerNames = [
  'bg',
  'bgfBack',
  'fxu',
  'body',
  'lit',
  'fxo',
  'light',
  'bgf',
  'frame',
  'over',
] as const;
export type Layers = Record<(typeof layerNames)[number], Px>;
const caches = new WeakMap<object, Map<string, Px>>();
function cached(owner: object, key: string, paint: () => Px) {
  let m = caches.get(owner);
  if (!m) caches.set(owner, (m = new Map()));
  let p = m.get(key);
  if (!p) {
    if (m.size >= 144) m.clear();
    p = paint();
    m.set(key, p);
  }
  return p;
}
export function blit(
  dst: Px,
  src: Px,
  ox = 0,
  oy = 0,
  clip?: [number, number, number, number],
) {
  const x0 = Math.max(0, -ox, (clip?.[0] ?? 0) - ox),
    y0 = Math.max(0, -oy, (clip?.[1] ?? 0) - oy);
  const x1 = Math.min(src.w, dst.w - ox, (clip?.[2] ?? dst.w) - ox),
    y1 = Math.min(src.h, dst.h - oy, (clip?.[3] ?? dst.h) - oy);
  const src32 = new Uint32Array(src.data.buffer),
    dst32 = new Uint32Array(dst.data.buffer);
  for (let y = y0; y < y1; y++) {
    let i = y * src.w + x0,
      j = (y + oy) * dst.w + ox + x0;
    for (let x = x0; x < x1; x++, i++, j++) {
      const a = src.data[4 * i + 3];
      if (a === 255 || (a && !dst.data[4 * j + 3])) dst32[j] = src32[i];
      else if (a) dst.set(x + ox, y + oy, src.get(x, y));
    }
  }
}
/** Porter-Duff plus in premultiplied RGB, with straight RGBA storage on either side. */
export function addLight(dst: Px, light: Px) {
  for (let i = 0; i < light.data.length; i += 4) {
    const sa = light.data[i + 3];
    if (!sa) continue;
    const da = dst.data[i + 3], a = Math.min(255, da + sa);
    for (let ch = i; ch < i + 3; ch++)
      dst.data[ch] = Math.min(255, Math.round((dst.data[ch] * da + light.data[ch] * sa) / a));
    dst.data[i + 3] = a;
  }
}
export function stack(layers: Layers, hasLight = true) {
  const p = new Px(layers.bg.w, layers.bg.h);
  for (const key of layerNames) {
    if (key === 'light') {
      if (hasLight && layers.light) addLight(p, layers.light);
    } else blit(p, layers[key]);
  }
  return p;
}
export function screenPoint(fr: BodyFrame, p: XY, feet: XY): XY {
  const x = (p[0] - fr.anchor[0]) * (fr.sx ?? 1),
    y = (p[1] - fr.anchor[1]) * (fr.sy ?? 1);
  const a = fr.rot ?? 0;
  return [
    feet[0] + (fr.dx ?? 0) + x * Math.cos(a) - y * Math.sin(a),
    feet[1] + (fr.dy ?? 0) + x * Math.sin(a) + y * Math.cos(a),
  ];
}
// Inverse-map each destination pixel once; forward mapping leaves holes in a rotated arm.
export function sprite(
  dst: Px,
  p: Px,
  fr: BodyFrame,
  feet: XY,
  clip: [number, number, number, number],
  alpha = 1,
) {
  const sx = fr.sx ?? 1,
    sy = fr.sy ?? 1,
    a = fr.rot ?? 0;
  if (!sx || !sy) return;
  if (sx === 1 && sy === 1 && a === 0 && alpha === 1) {
    const [x, y] = screenPoint(fr, [0, 0], feet);
    blit(dst, p, Math.round(x), Math.round(y), clip);
    return;
  }
  const corners = (
    [
      [0, 0],
      [p.w, 0],
      [0, p.h],
      [p.w, p.h],
    ] as XY[]
  ).map((v) => screenPoint(fr, v, feet));
  const xs = corners.map((v) => v[0]),
    ys = corners.map((v) => v[1]);
  const cos = Math.cos(a),
    sin = Math.sin(a);
  for (
    let y = Math.max(clip[1], Math.floor(Math.min(...ys)));
    y < Math.min(clip[3], Math.ceil(Math.max(...ys)));
    y++
  )
    for (
      let x = Math.max(clip[0], Math.floor(Math.min(...xs)));
      x < Math.min(clip[2], Math.ceil(Math.max(...xs)));
      x++
    ) {
      const u = x + 0.5 - feet[0] - (fr.dx ?? 0),
        v = y + 0.5 - feet[1] - (fr.dy ?? 0);
      const ix = Math.floor(fr.anchor[0] + (u * cos + v * sin) / sx),
        iy = Math.floor(fr.anchor[1] + (v * cos - u * sin) / sy);
      if (!p.solid(ix, iy)) continue;
      const col = p.get(ix, iy);
      col[3] = Math.round(col[3] * alpha);
      dst.set(x, y, col);
    }
}
function asPx(canvas: Canvas) {
  const p = new Px(canvas.width, canvas.height);
  p.data.set(canvas.getContext('2d').getImageData(0, 0, p.w, p.h).data);
  return p;
}
const fxCanvases = new Map<string, [Canvas, Canvas]>();
function getFxCanvases(w: number, h: number): [Canvas, Canvas] {
  const key = w + 'x' + h;
  let pair = fxCanvases.get(key);
  if (!pair) {
    pair = [createCanvas(w, h), createCanvas(w, h)];
    fxCanvases.set(key, pair);
  }
  for (const canvas of pair) {
    const g = canvas.getContext('2d');
    g.reset();
  }
  return pair;
}
const fieldCanvases = new Map<string, Canvas>();
function fieldCanvas(w: number, h: number, kind: string) {
  const key = kind + w + 'x' + h;
  let canvas = fieldCanvases.get(key);
  if (!canvas) {
    canvas = createCanvas(w, h);
    fieldCanvases.set(key, canvas);
  }
  canvas.getContext('2d').reset();
  return canvas;
}
export function compositeSceneryRays(
  target: Px, rays: SceneryRay[], w: number, h: number, pad: number, dx: number, dy: number,
) {
  if (!rays.length) return;
  const canvas = fieldCanvas(w, h, 'rays');
  paintSceneryRays(canvas.getContext('2d'), rays);
  blit(target, asPx(canvas), pad + dx, pad + dy, [pad, pad, pad + w, pad + h]);
}
// Source layers are field-sized. Keep the soft contact and the golden reflection
// off the outside rail even when a creature departs the painting.
function clipFloor(p: Px, b: number, w: number, h: number) {
  const stride = p.w * 4;
  p.data.fill(0, 0, b * stride);
  p.data.fill(0, (b + h) * stride);
  for (let y = b; y < b + h; y++) {
    p.data.fill(0, y * stride, y * stride + b * 4);
    p.data.fill(0, y * stride + (b + w) * 4, (y + 1) * stride);
  }
}
export function foregroundObjects(scene: Scene, w: number, h: number) {
  return (scene.front ?? [])
    .map((prop) => ({
      id: prop.id,
      depth: prop.depth,
      pixels: cached(prop, w + '-' + h, () => {
        const pixels = new Px(w, h);
        prop.paint(pixels);
        return pixels;
      }),
    }))
    .sort((a, b) => a.depth - b.depth);
}
export function splitForeground(
  objects: ReturnType<typeof foregroundObjects>,
  layers: Pick<Layers, 'bgf' | 'bgfBack'>,
  footY: number,
  b: number,
  dx: number,
  dy: number,
) {
  const w = layers.bgf.w - 2 * b,
    h = layers.bgf.h - 2 * b;
  for (const obj of objects)
    blit(
      obj.depth > footY ? layers.bgf : layers.bgfBack,
      obj.pixels,
      b + dx,
      b + dy,
      [b, b, b + w, b + h],
    );
}
export function loopSample(t: number, anim: string, seconds: number) {
  const u = (anim === 'life' || anim === 'showreel') ? (t * 3 * Math.round(seconds / 3)) / seconds : t;
  return ((Math.round(u * fps) % 72) + 72) % 72;
}
/** Clips whose body may reach over the painting frame: show, peek and the ones a creature lists in `overClips`. */
export function overAllowed(c: Creature, anim: string) {
  return anim === 'peek' || anim === 'show' || !!c.overClips?.includes(anim);
}
const PROBES = new Set(['then', 'toJSON', 'constructor', 'length', 'inspect']);
function journaled(points: Record<string, XY>, frame: number): Record<string, XY> {
  return new Proxy(points, {
    get(target, key) {
      if (typeof key === 'string' && !(key in target) && !PROBES.has(key))
        fxJournal.socket?.({ frame, when: frame / fps, name: key, ok: false });
      return Reflect.get(target, key);
    },
  });
}
export function compose(
  c: Creature,
  scene: Scene,
  border: Border,
  anim: string,
  t: number,
  side = 0,
  variant: Variant = 'normal',
) {
  rigStats.compose++;
  // A clip with cuts shows its story with stretches left out: every part below draws the story frame (kit/cut.ts).
  const cuts = c.animations[anim]?.cuts;
  if (cuts?.length) t = storyTime(cuts, t);
  const requested = anim,
    clock = t,
    outer = c.animations[anim];
  if (!outer) throw new Error('Unknown animation ' + c.id + '/' + anim);
  const [w, h, , b] = sizeOf(c),
    W = w + b * 2,
    H = h + b * 2;
  const route = placement(c, requested, t, side, ground(w, h));
  anim = route.anim;
  const spec = timedAnimation(c.animations[anim] ?? outer);
  const localDuration = spec.authoredSeconds ?? spec.seconds;
  const timing = spec.contacts?.length ? impactClock(route.t, spec.contacts) : undefined;
  const worldScale = requested === 'life' && c.motion && !c.behavior ? route.duration / spec.seconds : 1;
  const sceneDelay = (timing?.delay ?? 0) * worldScale;
  const sceneClock = clock - sceneDelay / fps;
  // Re-evaluate floor trajectory, head direction, gait and lift at the same held instant.
  const at = sceneDelay ? placement(c, requested, sceneClock, side, ground(w, h)) : route;
  t = timing?.time ?? at.t;
  const feet = at.feet, loopFrame = loopSample(sceneClock, requested, outer.seconds);

  const bg = cached(scene, w + '-' + h + '-' + loopFrame, () => {
    const p = new Px(w, h);
    scene(p, loopFrame / fps);
    return p;
  });
  const frame = cached(border, w + '-' + h + '-' + loopFrame, () =>
    frameImage(border, w, h, b, loopFrame / fps),
  );
  const n = Math.round(t * fps);
  const hits = spec.authoredHits ?? spec.hits ?? [];
  const beat =
    requested === 'life' && c.behavior && anim.startsWith('tech_')
      ? { anim, seconds: spec.seconds }
      : requested === 'life' && c.motion ? c.motion.beats[at.beat] : undefined;
  const actionBeat =
    beat && beat.anim === anim && anim.startsWith('tech_') ? beat : undefined;
  const timeToWorld = (local: number) =>
    actionBeat ? at.start + (local * actionBeat.seconds) / spec.seconds : local;
  const contactFrames = hits.map((h) => hitFrame(timing ? h : timeToWorld(h)));
  const onTimeline = actionBeat && !timing
    ? hitFrame(((clock % outer.seconds) + outer.seconds) % outer.seconds)
    : n;
  const last = contactFrames.findLastIndex((f) => f <= onTimeline);
  const since = last < 0 ? Infinity : (onTimeline - contactFrames[last]) / fps;
  const hold = timing ? 0 : spec.stop ?? 0;
  const sample = last >= 0 && onTimeline - contactFrames[last] <= Math.round(hold * fps) ? hits[last] : t;
  const contact = hits.filter((h, i) => contactFrames[i] === onTimeline &&
    (!timing || Math.round(route.t * fps) === displayFrame(hitFrame(h), spec.contacts!)));
  const dir = anim === 'turn' && !c.behavior ? Math.floor(t * 4) % 16 : at.side;
  // The pilot one-shots share a generic exit pose. A pet owns its final key,
  // including the shut eyes and withdrawn head leading from sleep_in to sleep.
  const finalFrame = !c.behavior && !spec.loop && n >= frameCount(localDuration) - 1;
  const poseAnim =
    finalFrame && anim !== 'away'
      ? anim === 'phase' && c.animations['idle-f2']
        ? 'idle-f2'
        : 'idle'
      : anim;
  const poseTime = finalFrame ? (anim === 'away' ? spec.seconds : 0) : sample;
  // Earlier poses serve effects only through their sockets: they are built without a picture.
  const projected = (time: number, position = at, pointsOnly = false): BodyFrame => {
    const bodyTime = finalFrame ? time : stepPose(time, spec);
    const gaitPhase = spec.poseStep ? bodyTime : position.t;
    const pose = () => c.frame(
      poseAnim,
      bodyTime,
      position === at ? dir : position.side,
      variant,
      { headSide: position.headSide, gaitPhase,
        ...(pointsOnly ? { pointsOnly } : {}),
        ...(spec.poseStep ? { secondaryTime: time } : {}) },
    );
    const body = pointsOnly ? withPointsOnly(pose) : pose();
    return position.lift
      ? { ...body, dy: (body.dy ?? 0) - position.lift }
      : body;
  };
  const body = projected(poseTime);
  const env = finalFrame || timing
    ? 0
    : Math.max(0, 1 - since / 0.24) * (spec.shake ?? 0);
  const amplitude = timing?.shake ?? 10 * env;
  const phaseX = timing ? timing.shakeFrame * 2.3 + Math.PI / 2 : n * 2.3;
  const phaseY = timing ? timing.shakeFrame * 2.1 : n * 2.1;
  const dx = Math.round(Math.sin(phaseX) * amplitude) || 0,
    dy = Math.round(Math.cos(phaseY) * (timing ? amplitude * 0.6 : 6 * env)) || 0;
  const fullFeet: XY = [feet[0] + b + dx, feet[1] + b + dy];
  let lightPixels: Px | undefined;
  const layers = { get light() { return lightPixels ??= new Px(W, H); } } as Layers;
  for (const key of layerNames)
    if (key !== 'light') layers[key] = key === 'frame' ? frame : new Px(W, H);
  const clip: [number, number, number, number] = [b, b, b + w, b + h];
  // Edge-clamp the backdrop during shake so the field never reveals a transparent seam.
  blit(layers.bg, bg, b, b);
  if (dx || dy) blit(layers.bg, bg, b + dx, b + dy, clip);
  const points = Object.fromEntries(
    Object.entries(body.points).map(([k, p]) => [
      k,
      screenPoint(body, p, feet),
    ]),
  );
  const waterContacts: WaterContact[] = (body.waterContacts ?? []).map(({ socket, kind, phase, size }) => {
    const [x, y] = points[socket];
    return [Math.round(x), Math.round(y), kind, Math.floor(phase * 24) % 24, size];
  });
  if (scene.waterRows && waterContacts.length) {
    for (const front of [false, true]) {
      const canvas = fieldCanvas(w, h, 'water');
      paintWater(canvas.getContext('2d'), scene.waterRows, waterContacts, front);
      blit(front ? layers.bgf : layers.bgfBack, asPx(canvas), b + dx, b + dy, clip);
    }
  }
  splitForeground(foregroundObjects(scene, w, h), layers, feet[1], b, dx, dy);
  const origin = screenPoint(body, body.anchor, feet);
  const floorXY: XY = [origin[0] + b + dx, feet[1] + b + dy + (body.groundShadow?.offsetY ?? 0)];
  const scaleX = Math.abs(body.sx ?? 1),
    scaleY = Math.abs(body.sy ?? 1);
  const visible =
    scaleX > 0 &&
    scaleY > 0 &&
    body.px.data.some((v, i) => i % 4 === 3 && v !== 0);
  if (visible) {
    const opacity = body.groundShadow?.opacity ?? 1;
    const r = ((body.groundShadow?.radius ?? body.px.w * 0.26) * scaleX) / (1 + at.lift * 0.025);
    layers.fxu.ell(floorXY[0], floorXY[1] + 1, r, r * 0.21, [18, 13, 21, Math.round(72 * opacity)]);
    layers.fxu.ell(
      floorXY[0],
      floorXY[1] + 1,
      r * 0.7,
      r * 0.14,
      [17, 13, 22, Math.round(65 * opacity)],
    );
    if (body.lit) {
      let r = 0,
        g = 0,
        bv = 0,
        count = 0;
      for (let i = 0; i < body.lit.data.length; i += 4)
        if (body.lit.data[i + 3] > 65) {
          r += body.lit.data[i];
          g += body.lit.data[i + 1];
          bv += body.lit.data[i + 2];
          count++;
        }
      if (count)
        layers.fxu.ell(
          floorXY[0],
          floorXY[1],
          body.px.w * 0.16 * scaleX,
          body.px.h * 0.035 * scaleY,
          [r / count, g / count, bv / count, Math.round(42 * (body.groundShadow?.reflectionOpacity ?? 1))],
        );
    }
  }
  let backdrop: Px | undefined,
    lens = false;
  const sceneryRays: SceneryRay[] = [];
  const techniqueTrace = emptyTechniqueTrace();
  if ((c.props || c.effects) && !(finalFrame && anim === 'away')) {
    const [under, above] = getFxCanvases(w, h);
    const historical = new Map<number, BodyFrame>([[poseTime, body]]);
    fxJournal.pose?.(n, points);
    let field: Canvas | undefined;
    let fieldPen: Pen | undefined;
    let lightCanvas: Canvas | undefined, lightPen: Pen | undefined;
    let lensCanvas: Canvas | undefined, lensPen: Pen | undefined;
    const fx: FxInput = {
      ground: scene.ground ?? (() => feet[1]),
      seed: Number(c.fxOptions?.seed ?? 1),
      options: c.fxOptions ?? {},
      palette: c.fxRamp ?? defaultPalette,
      get light() {
        if (!lightPen) {
          lightCanvas = fieldCanvas(w, h, 'light');
          const g = lightCanvas.getContext('2d');
          g.globalCompositeOperation = 'lighter';
          lightPen = new Pen(g, 0, 0, 0, 0);
        }
        return lightPen;
      },
      // Right at the lens: over the scene's foreground too, inside the frame (a leaf flying into the camera, kit/cut.ts).
      get lens() {
        if (!lensPen) {
          lensCanvas = fieldCanvas(w, h, 'lens');
          lensPen = new Pen(lensCanvas.getContext('2d'), 0, 0, 0, 0);
        }
        return lensPen;
      },
      get backdrop() {
        if (!fieldPen) {
          field = fieldCanvas(w, h, 'backdrop');
          fieldPen = new Pen(field.getContext('2d'), 0, 0, 0, 0);
        }
        return fieldPen;
      },
      sceneryRay(from, to, color, alpha) {
        if (alpha > 0) sceneryRays.push([...from, ...to, color, Math.min(1, alpha)]);
      },
      anim: poseAnim,
      t: finalFrame ? 0 : (contact[0] ?? t),
      duration: poseAnim === anim ? localDuration : c.animations[poseAnim]?.seconds ?? localDuration,
      hits: finalFrame ? [] : hits,
      variant,
      feet,
      // with a socket journal the misses of the current pose are reported too (effects often fall back silently)
      points: fxJournal.socket ? journaled(points, n) : points,
      propAt: fxJournal.prop ? (prop, at) => fxJournal.prop?.({ frame: n, prop, at: [at[0], at[1]] }) : undefined,
      techniqueTrace,
      w,
      h,
      under: new Pen(under.getContext('2d'), 0, 0, 0, 0),
      above: new Pen(above.getContext('2d'), 0, 0, 0, 0),
      pointAt: (when, name) => {
        // FX request authored times. Historical floor trajectories use the same unpaused local clock.
        const worldAt = timing ? clock + (when - route.t) * worldScale :
          timeToWorld(when) + (requested === 'showreel' ? at.start : 0);
        const source =
          (actionBeat || spec.groundOffset) && when !== poseTime
            ? placement(c, requested, worldAt, side, ground(w, h))
            : at;
        let fr = historical.get(when);
        if (!fr) {
          rigStats.history++;
          fr = projected(when, source, true);
          historical.set(when, fr);
        }
        fxJournal.socket?.({ frame: n, when, name, ok: !!fr.points[name] });
        if (!fr.points[name])
          throw new Error(c.id + '/' + anim + ' missing socket ' + name);
        return screenPoint(fr, fr.points[name], source.feet);
      },
    };
    c.props?.(fx);
    c.effects?.(fx);
    if (lightCanvas) blit(layers.light, asPx(lightCanvas), b + dx, b + dy, clip);
    if (field) {
      const fieldPixels = asPx(field);
      if (fieldPixels.data.some((value, index) => index % 4 === 3 && value > 0)) {
        backdrop = new Px(W, H);
        blit(backdrop, fieldPixels, b + dx, b + dy, clip);
        blit(layers.bgfBack, backdrop);
      }
    }
    compositeSceneryRays(layers.bgfBack, sceneryRays, w, h, b, dx, dy);
    blit(layers.fxu, asPx(under), b + dx, b + dy, clip);
    blit(layers.fxo, asPx(above), b + dx, b + dy, clip);
    // (a getter read by a spread makes the canvas without drawing on it: only ink counts)
    const lensPx = lensCanvas && asPx(lensCanvas);
    if (lensPx && lensPx.data.some((v, i) => i % 4 === 3 && v > 0)) {
      blit(layers.over, lensPx, b + dx, b + dy, clip);
      lens = true;
    }
  }
  // A ghost twin is drawn behind the body, or in front of it when it is nearer the viewer (`front`).
  const drawGhost = (ghost: NonNullable<typeof body.ghost>) =>
    sprite(layers.body, body.px, body, [fullFeet[0] + ghost.dx, fullFeet[1] + ghost.dy], clip, ghost.alpha);
  if (body.ghost && !body.ghost.front) drawGhost(body.ghost);
  const flash =
    body.flash ??
    (!timing && !finalFrame && hits.length === 1 && since < 0.1
      ? 0.09 * (1 - since / 0.1)
      : 0);
  sprite(
    layers.body,
    flash ? body.px.tint([255, 240, 211, 255], flash) : body.px,
    body,
    fullFeet,
    clip,
  );
  if (body.ghost?.front) drawGhost(body.ghost);
  if (body.lit) sprite(layers.lit, body.lit, body, fullFeet, clip);
  if (body.over && overAllowed(c, anim))
    sprite(layers.over, body.over, body, fullFeet, [0, 0, W, H]);
  if (variant === 'gold' && visible) {
    const x = floorXY[0],
      y = floorXY[1],
      r = body.px.w * 0.25 * scaleX;
    for (let i = 0; i < 100; i++) {
      const a = (i * 2 * Math.PI) / 100;
      layers.fxu.set(
        x + r * Math.cos(a),
        y + r * 0.24 * Math.sin(a),
        [244, 198, 105, 106],
      );
    }
  }
  clipFloor(layers.fxu, b, w, h);
  return {
    layers,
    picture: stack(layers, !!lightPixels),
    light: lightPixels,
    backdrop,
    sceneryRays,
    waterContacts,
    body,
    feet: fullFeet,
    worldFeet: feet,
    techniqueTrace,
    contact,
    motion: at,
    poseTime: spec.poseStep ? stepPose(poseTime, spec) : at.t,
    sceneDelay: Math.round(sceneDelay),
    backgroundFrame: loopFrame,
    points,
    camera: [dx, dy] as XY,
    /** The effects drew at the lens this frame: the `over` layer holds it. */
    lens,
  };
}
