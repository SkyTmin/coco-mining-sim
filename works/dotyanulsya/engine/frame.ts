// Что такое картина для инструмента и как собирается кадр.
import { H, W } from './camera';
import { draw, outlines, Px, shadows } from './draw';
import { ShadowMap } from './light';
import type { RGB, V3 } from './math';
import type { Prim } from './shapes';

/** Отдельный предмет или герой: формы и цвет контура. Нарисованное и проверенное — одно и то же. */
export interface Body { prims: Prim[]; ink: RGB; mask?: Uint8Array; side?: number }
export interface Life {
  /** Секунды жизни. */
  T: number;
  /** Чем занят сейчас: по этому имени проверка говорит, где беда. */
  now: string;
  log: string[];
  /** Один такт, 1/24 секунды. */
  tick(): void;
  /** Начать занятие сразу — чтобы посмотреть его листом. */
  start?(act: string): void;
  /** Он в исходной позе на исходном месте: отсюда можно начать любое занятие. По этим мигам запись для Roblox режется
   *  на куски, а игра складывает их в случайном порядке. Вставай сюда после каждого занятия. */
  home?: boolean;
  /** Касание: точка на земле. */
  poke?(p: V3): void;
  bodies(): Body[];
  /** Точки, за которыми следят дрожь и рывки: голова, кисти, кончик хвоста… */
  marks(): Record<string, V3>;
  /** Подошвы: пока ступня на земле, она не едет. */
  feet?(): V3[];
  /** Тонкое, что рисуется линией, а не формой (клинок, леска): точки по длине. Иначе проход сквозь него не виден. */
  lines?(): Record<string, V3[]>;
  /** Сейчас он нарочно перелетает мгновенно — рывок не ошибка. */
  leap?: boolean;
  /** Тряска картины в точках и вспышка 0…1. Не рисуй их в кадре сам: в записи для Roblox это одно число на кадр,
   *  а нарисованные они весят как целый экран. */
  shift?: [number, number];
  flash?: number;
  /** Цвет тени на земле — множитель. */
  shade: RGB;
  /** Небо и земля. */
  back(px: Px): void;
  /** Поверх тел: трава, искры, буквы. dark — где на земле легла тень. */
  front?(px: Px, dark: Uint8Array): void;
}
export interface Painting {
  title: string;
  create(seed: number): Life;
  /** Части, которым положено входить друг в друга: плечо в туловище, шея в голову. Остальные пары — ошибка. */
  joined: [string, string][];
  /** Фон, который шевелится по кругу: трава, волны, облака. В запись для Roblox он идёт один раз, а не каждую минуту.
   *  paint рисует сцену без героя в секунду t от 0 до sec; n — сколько таких фонов (день и ночь, два мира).
   *  Условия: в кадре с героем фон обязан быть тем же до точки, один tick() — всегда 1/24 с фона, а home бывает
   *  только когда круг замкнулся. */
  loop?: { sec: number; n: number; paint(px: Px, t: number, k: number): void };
  /** Свой сборщик кадра, если обычного мало. */
  compose?: typeof compose;
}
/** full — кадр целиком; draw — только тела (полоса помощника); merge — всё остальное, тела взять у помощников. */
export type Mode = 'full' | 'draw' | 'merge';

const sm = new ShadowMap(), dark = new Uint8Array(W * H);
export function compose(S: Life, px: Px, mode: Mode = 'full', parts: Px[] = []): void {
  px.z.fill(1e9); px.obj.fill(0); dark.fill(0);
  const bs = S.bodies();
  if (mode !== 'draw') S.back(px);
  sm.build(bs.flatMap((b) => b.prims));
  if (mode !== 'draw') shadows(px, sm, S.shade, dark);
  if (mode !== 'merge') bs.forEach((b, i) => b.prims.length && draw(px, b.prims, 1 + (i % 255), b.ink, sm, b.mask, b.side));
  if (mode === 'draw') return;
  if (mode === 'merge') merge(px, parts);
  outlines(px);
  S.front?.(px, dark);
}
const tmp = new Uint32Array(W * H);
/** Тряска и вспышка поверх готового кадра — перед самым показом. */
export function lens(px: Px, S: Life): void {
  const [dx, dy] = S.shift ?? [0, 0], f = S.flash ?? 0;
  if (dx || dy) {
    const b = new Uint32Array(px.data.buffer, px.data.byteOffset, W * H); tmp.set(b);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) b[i] = tmp[Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))];
  }
  if (f > 0.02) for (let i = 0; i < W * H * 4; i++) px.data[i] += (255 - px.data[i]) * f;
}
/** Собрать тела из полос, нарисованных помощниками. */
export function merge(px: Px, parts: Px[]): void {
  const to = new Uint32Array(px.data.buffer);
  parts.forEach((p, k) => {
    const from = new Uint32Array(p.data.buffer, p.data.byteOffset);
    for (let y = 0; y < H; y++) {
      if ((y >> 2) % parts.length !== k) continue;
      for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) { to[i] = from[i]; px.z[i] = p.z[i]; px.obj[i] = p.obj[i]; for (let c = i * 3; c < i * 3 + 3; c++) px.ol[c] = p.ol[c]; }
    }
  });
}
