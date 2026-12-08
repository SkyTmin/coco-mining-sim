// Кадр Фальца: имя клипа → поза (ходьба, бытовые, трюки) → риг (лис, журавлики, лист, кисть) → слой размером с поле
// плюс рама. Каждый клип нарисован у домашней точки; движок жизни сдвигает слой туда, где лис сейчас.
// Клипы с `l-` — зеркало позы для курса 6. Второй облик светится: свечение идёт в слой света, тёмную комнату рисует
// `props` на фоне поля (см. paper_fox.ts).
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { proj, renderRig, Rig, type V3 } from '../../tools/creatures/rig/f15-rig';
import { pointsOnlyActive } from '../../tools/creatures/rig/figure';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, XY } from '../../tools/creatures/types';
import { drawFox, INK } from './fox-figure';
import { HOME, W, H } from './desk_night';
import { feetFor, mirrorPose, tailsFor, walkFrame, yawOf, type FFrame } from './paper_fox-poses';
import { ambientFrame } from './paper_fox-ambient';
import { trickFrame } from './paper_fox-tricks';
import { form2Frame } from './paper_fox-form2';

export const B = 18,
  LW = W + 2 * B,
  LH = H + 2 * B;
export const ANCHOR: XY = [HOME[0] + B, HOME[1] + B];
const SHADOW = hx('#140b0a');

/** Поза клипа в кадре f (24 к/с). */
export function foxFrame(anim: string, f: number): FFrame {
  let name = anim,
    mirror = false;
  if (name.startsWith('l-')) {
    mirror = true;
    name = name.slice(2);
  }
  let fr: FFrame | null = null;
  const walk = /^walk(f2)?_h(\d+)$/.exec(name);
  if (walk) {
    const form = walk[1] ? 1 : 0;
    fr = { pose: walkFrame(f, form), yaw: yawOf(+walk[2]), dark: form };
  }
  fr ??= ambientFrame(name, f) ?? form2Frame(name, f) ?? trickFrame(name, f);
  if (!fr) throw new Error('paper_fox: unknown clip ' + anim);
  if (mirror) fr = { ...fr, pose: mirrorPose(fr.pose), yaw: Math.PI - fr.yaw };
  return fr;
}

export function paperFoxFrame() {
  return (anim: string, t: number): BodyFrame => {
    const f = Math.round(t * 24);
    const fr = foxFrame(anim, f);
    const rig = new Rig();
    const built = drawFox(rig, fr.pose, fr.yaw, feetFor(fr.pose), tailsFor(fr.pose));
    const points: Record<string, V3> = { ...built.points };
    fr.props?.(rig, points);
    const body = new Px(LW, LH);
    let lit: Px | null = null;
    let over: Px | undefined;
    const pts: Record<string, XY> = {};
    for (const [k, P] of Object.entries(points)) pts[k] = proj(P, ANCHOR[0], ANCHOR[1]) as unknown as XY;
    if (!pointsOnlyActive()) {
      shadow(body, fr);
      fr.world?.(body, B);
      const out = renderRig(rig, LW, LH, ANCHOR[0], ANCHOR[1], { outline: INK, inner: 3.2 });
      blitOver(body, out.p);
      lit = out.lit;
      const form = fr.pose.form ?? 0;
      if (form > 0.02 || (fr.pose.glowIn ?? 0) > 0.02) {
        lit ??= new Px(LW, LH);
        halo(lit, fr, Math.max(form, fr.pose.glowIn ?? 0));
      }
      if (fr.overTags?.length) {
        const front = new Rig();
        front.prims = rig.prims.filter((q) => q.t && fr.overTags!.includes(q.t));
        over = new Px(LW, LH);
        blitOver(over, renderRig(front, LW, LH, ANCHOR[0], ANCHOR[1], { outline: INK, inner: 3.2 }).p);
      }
      fr.after?.(body, B);
    }
    return {
      px: body,
      lit,
      over,
      anchor: ANCHOR,
      eye: pts.eyeR ?? null,
      points: pts,
      primitives: rig.size,
      rig,
      joints: points,
      groundShadow: { radius: 0, opacity: 0, reflectionOpacity: 0 },
      planted: fr.planted,
    };
  };
}

/** Мягкая тень на лаке: овал по курсу тела, бледнеет, когда лис в воздухе. */
function shadow(px: Px, fr: FFrame) {
  if (fr.shadow === null) return;
  const p = fr.pose;
  const z = Math.max(0, p.z ?? 0);
  const k = fr.shadow?.r ?? 1 - Math.min(0.6, z / 40);
  const a = fr.shadow?.a ?? 0.34 * (1 - Math.min(0.8, z / 30));
  const [ox, oy] = fr.shadow?.at ?? [0, 0];
  const cx = ANCHOR[0] + (p.x ?? 0) + ox,
    cy = ANCHOR[1] + (p.y ?? 0) * 0.6 + oy;
  const c = Math.abs(Math.cos(fr.yaw)),
    s = Math.abs(Math.sin(fr.yaw));
  const lie = Math.max(p.lie ?? 0, p.sit ?? 0);
  const rx = (12 + 14 * c + 4 * s) * k * (1 + lie * 0.2),
    ry = (5 + 5 * s) * k * (1 + lie * 0.25);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d > 1) continue;
      const i = (y * px.w + x) * 4;
      if (x < 0 || y < 0 || x >= px.w || y >= px.h || px.data[i + 3]) continue;
      px.data[i] = SHADOW[0];
      px.data[i + 1] = SHADOW[1];
      px.data[i + 2] = SHADOW[2];
      px.data[i + 3] = Math.round(255 * a * (d < 0.5 ? 1 : 0.6));
    }
}
/** Второй облик — сам источник света: тёплое пятно на столе вокруг лиса (в слой света, складывается с фоном). */
function halo(lit: Px, fr: FFrame, k: number) {
  const p = fr.pose;
  const cx = ANCHOR[0] + (p.x ?? 0),
    cy = ANCHOR[1] + (p.y ?? 0) * 0.6 - 18 - (p.z ?? 0) * 0.8;
  const pulse = 1 + 0.08 * Math.sin((p.breathe ?? 0) * 1.2);
  const R = 70 * pulse;
  for (let y = Math.floor(cy - R * 0.8); y <= cy + R * 0.8; y++)
    for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (x < 0 || y < 0 || x >= lit.w || y >= lit.h) continue;
      const d = Math.hypot((x - cx) / R, (y - cy) / (R * 0.8));
      if (d >= 1) continue;
      const a = k * 0.42 * (1 - d) ** 2;
      const i = (y * lit.w + x) * 4;
      // слой света складывается: добавить к тому, что уже светится
      lit.data[i] = Math.min(255, lit.data[i] + 255 * a * 0.95);
      lit.data[i + 1] = Math.min(255, lit.data[i + 1] + 255 * a * 0.62);
      lit.data[i + 2] = Math.min(255, lit.data[i + 2] + 255 * a * 0.25);
      lit.data[i + 3] = 255;
    }
}
function blitOver(dst: Px, src: Px) {
  for (let i = 0; i < src.data.length; i += 4) {
    if (!src.data[i + 3]) continue;
    dst.data[i] = src.data[i];
    dst.data[i + 1] = src.data[i + 1];
    dst.data[i + 2] = src.data[i + 2];
    dst.data[i + 3] = 255;
  }
}
