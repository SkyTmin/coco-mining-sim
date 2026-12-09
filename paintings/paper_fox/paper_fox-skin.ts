// Кадр Фальца — бумажная кукла, вырезанная из эталона 01 (paintings/paper_fox/puppet.py). Кукла рисует каждый клип
// заранее в полном разрешении эталона и сжимает в сетку картины 256×208: frames/<клип>/NNN.png, список клипов —
// frames/clips.json. Здесь кадр только кладётся в слой героя у домашней точки; движок жизни двигает слой туда, где
// лис сейчас. Клипы `l-` — зеркало вокруг точки ног (лис смотрит влево). Тень на лаке запечена в кадр.
import { readFileSync } from 'node:fs';
import { PNG } from '../../tools/creatures/kit/png';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, XY } from '../../tools/creatures/types';
import { HOME, W, H } from './desk_night';

export const B = 18,
  LW = W + 2 * B,
  LH = H + 2 * B;
export const ANCHOR: XY = [HOME[0] + B, HOME[1] + B];
/** Ось зеркала в сетке картины — та же, что у куклы (AXIS = 104): x → 2·104 − 1 − x. */
const MIRROR = 2 * HOME[0] - 1;

export interface ClipMeta {
  frames: number;
  loop?: boolean;
  /** Второй облик: 1 — вся комната тёмная; массив — по кадрам (превращение). */
  dark?: number | number[];
}
const ROOT = new URL('./frames/', import.meta.url);
export const META: Record<string, ClipMeta> = JSON.parse(readFileSync(new URL('clips.json', ROOT), 'utf8'));

export function clipOf(anim: string) {
  const mirror = anim.startsWith('l-');
  const name = mirror ? anim.slice(2) : anim;
  const meta = META[name];
  if (!meta) throw new Error('paper_fox: unknown clip ' + anim);
  return { name, mirror, meta };
}
/** Номер кадра клипа в момент t (24 к/с): петля идёт по кругу, остальное стоит на последнем кадре. */
export function frameIndex(meta: ClipMeta, t: number) {
  const f = Math.round(t * 24);
  return meta.loop ? ((f % meta.frames) + meta.frames) % meta.frames : Math.max(0, Math.min(meta.frames - 1, f));
}
/** Насколько темна комната в этом кадре (второй облик). */
export function darkOf(anim: string, t: number): number {
  const { meta } = clipOf(anim);
  const d = meta.dark ?? 0;
  return Array.isArray(d) ? d[frameIndex(meta, t)] ?? 0 : d;
}

const cache = new Map<string, Uint8Array>();
function image(name: string, f: number): Uint8Array {
  const key = name + '/' + f;
  let d = cache.get(key);
  if (!d) {
    const png = PNG.sync.read(readFileSync(new URL(`${name}/${String(f).padStart(3, '0')}.png`, ROOT)));
    if (png.width !== W || png.height !== H) throw new Error('paper_fox: frame size ' + key);
    d = new Uint8Array(png.data);
    cache.set(key, d);
  }
  return d;
}

// глаз для взгляда/студии: правый глаз на эталоне (сетка картины)
const EYE: XY = [163, 76];

export function paperFoxFrame() {
  return (anim: string, t: number): BodyFrame => {
    const { name, mirror, meta } = clipOf(anim);
    const src = image(name, frameIndex(meta, t));
    const body = new Px(LW, LH);
    const d = body.data;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const sx = mirror ? MIRROR - x : x;
        if (sx < 0 || sx >= W) continue;
        const i = (y * W + sx) * 4;
        if (!src[i + 3]) continue;
        const o = ((y + B) * LW + x + B) * 4;
        d[o] = src[i];
        d[o + 1] = src[i + 1];
        d[o + 2] = src[i + 2];
        d[o + 3] = src[i + 3];
      }
    const eye: XY = [(mirror ? MIRROR - EYE[0] : EYE[0]) + B, EYE[1] + B];
    return {
      px: body,
      lit: null,
      anchor: ANCHOR,
      eye,
      points: { eyeR: eye },
      primitives: 0,
      groundShadow: { radius: 0, opacity: 0, reflectionOpacity: 0 },
    };
  };
}
