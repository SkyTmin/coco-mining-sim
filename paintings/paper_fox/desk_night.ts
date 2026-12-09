// «Стол каллиграфа ночью» — сцена Фальца. Фон перенесён с эталона Nano Banana (docs/design/refs/paper_fox/02)
// на сетку 256×208: огромный лаковый стол, слева свеча в латунном подсвечнике, стопка листов, справа кисть на
// подставке, лист с мазками, баночка туши и тушечница; за столом сёдзи и круглое окно с луной.
// Пламя свечи снято с картинки и горит здесь живым: тянется, дрожит, раз в петлю приседает от сквозняка.
// Во втором облике лис проглотил огонь: тогда слой героя рисует тёмный вариант комнаты (`paintDark`).
import { readFileSync } from 'node:fs';
import { PNG } from '../../tools/creatures/kit/png';
import { hash, hx, mixc, TAU } from '../../tools/creatures/kit/f11-mobkit';
import type { RGBA } from '../../tools/creatures/rig/f15-rig';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

export const W = 256,
  H = 208;
const read = (name: string) => PNG.sync.read(readFileSync(new URL('./' + name, import.meta.url)));
const LIT = read('desk.png'),
  DARK = read('desk-dark.png');

/** Точка ног дома: левее середины, ближе к зрителю. */
export const HOME: [number, number] = [104, 176];
/** Места на столе, к которым лис ходит по делу (точка ног). */
export const PLACES = {
  home: HOME,
  paper: [96, 148] as [number, number], // справа от стопки листов
  ink: [152, 160] as [number, number], // перед тушечницей
  brush: [176, 122] as [number, number], // у кисти на подставке
  window: [150, 118] as [number, number], // у дальнего края, к луне
  glass: [128, 198] as [number, number], // у самого стекла
};
/** Свеча: кончик фитиля (пламя растёт вверх от него) и середина ореола. */
export const WICK: [number, number] = [22, 35];
/** Пол — вся столешница. */
export const desk = {
  back: (x: number) => 66 + (x / W) * 26, // дальний край столешницы
  front: (x: number) => 168 + (x / W) * 50, // передний край (уходит за раму справа)
};

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x: number, y: number) => bayer[((y & 3) << 2) + (x & 3)] / 16;

function blitPng(p: Px, img: typeof LIT) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * img.width + x) * 4;
      p.set(x, y, [img.data[i], img.data[i + 1], img.data[i + 2], 255]);
    }
}

const FLAME = {
  core: hx('#fffbe6'),
  in: hx('#ffe48a'),
  mid: hx('#ffb347'),
  out: hx('#e0662a'),
  blue: hx('#5a6fb0'),
  wick: hx('#1a1210'),
};
/**
 * Пламя свечи: капля от фитиля вверх. `lean` — наклон верхушки (px, + вправо), `stretch` — во сколько раз длиннее,
 * `k` — сколько огня осталось (0 — только фитиль). Точка `tip` — куда тянется кончик, если пламя вытягивают лентой.
 */
export function paintFlame(p: Px, t: number, o: { lean?: number; stretch?: number; k?: number; at?: [number, number] } = {}) {
  const [wx, wy] = o.at ?? WICK;
  const k = o.k ?? 1;
  p.set(wx, wy, FLAME.wick);
  p.set(wx, wy - 1, FLAME.wick);
  if (k <= 0.02) return;
  const q = (t / 3) * TAU;
  // дрожь: два периода за петлю и мелкая на 5-кратной частоте; раз в петлю — присел от сквозняка
  const flick = 0.6 * Math.sin(q * 2) + 0.35 * Math.sin(q * 5 + 1.3);
  const dip = Math.max(0, Math.sin(q - 1.2)) ** 6;
  const len = (12 + flick * 0.9 - dip * 2.5) * (o.stretch ?? 1) * k;
  const wide = 3.1 * Math.sqrt(k) * (1 + dip * 0.25);
  const lean = (o.lean ?? 0) + 0.9 * Math.sin(q * 2 + 0.7) + dip * 1.5;
  for (let i = 0; i <= Math.ceil(len) + 1; i++) {
    const u = i / Math.max(1, len);
    if (u > 1.05) break;
    // капля: широкая внизу, узкий кончик; кончик уходит вбок
    const half = wide * Math.sin(Math.min(1, u * 1.25 + 0.15) * Math.PI) * (1 - u * 0.35);
    const cx = wx + 0.5 + lean * u * u;
    const y = wy - 1 - i;
    for (let x = Math.floor(cx - half - 0.5); x <= Math.ceil(cx + half - 0.5); x++) {
      const d = Math.abs(x + 0.5 - cx) / Math.max(0.6, half);
      let c: RGBA = d > 0.82 ? FLAME.out : d > 0.55 ? FLAME.mid : u < 0.75 ? FLAME.in : FLAME.mid;
      if (u < 0.55 && d < 0.35) c = FLAME.core;
      if (u < 0.12 && d < 0.6) c = FLAME.blue; // у самого фитиля пламя синее
      if (u > 0.9 && dith(x, y) > 0.5) continue;
      p.set(x, y, c);
    }
  }
}
/** Ореол дышит вместе с пламенем: тёплая дымка поверх нарисованных колец. */
function haloBreath(p: Px, t: number) {
  const q = (t / 3) * TAU;
  const b = 0.05 * Math.sin(q * 2) + 0.03 * Math.sin(q * 5 + 1.3) - 0.06 * Math.max(0, Math.sin(q - 1.2)) ** 6;
  if (Math.abs(b) < 0.01) return;
  const warm = hx('#ffcf8a'),
    dark = hx('#2a1d1a');
  for (let y = 4; y < 60; y++)
    for (let x = 0; x < 48; x++) {
      const r = Math.hypot(x - WICK[0], (y - 28) * 1.05);
      if (r > 26 || (x >= 17 && x <= 27 && y >= 35)) continue;
      const a = Math.abs(b) * (1 - r / 26) * 2.2;
      p.set(x, y, mixc(p.get(x, y), b > 0 ? warm : dark, Math.min(0.35, a)));
    }
}
/** Пылинки в лунном луче: от окна вниз-влево, целые круги за петлю. */
function motes(p: Px, t: number) {
  const pale = hx('#c9d6ee');
  for (let k = 0; k < 10; k++) {
    const a = (t / 3) * TAU * (k % 3 === 0 ? 1 : 2) + k * 1.7;
    const x = Math.round(150 + hash(k, 3) * 80 + Math.sin(a) * 5 - (hash(k, 4) * 30));
    const y = Math.round(40 + hash(k, 5) * 60 + Math.cos(a) * 3);
    if (Math.sin(a * 0.5 + k) > 0) p.set(x, y, mixc(p.get(x, y), pale, 0.45));
  }
}

/** Комната со свечой: фон, живое пламя, дыхание ореола, пылинки. */
export function paintLit(p: Px, t: number) {
  blitPng(p, LIT);
  haloBreath(p, t);
  paintFlame(p, t);
  motes(p, t);
}
/** Комната со свечой, но пламя рисует вызывающий (его тянет к себе лис): фон, ореол, пылинки. */
export function paintLitBare(p: Px, t: number) {
  blitPng(p, LIT);
  haloBreath(p, t);
  motes(p, t);
}
/** Комната без огня (второй облик): фитиль, тонкая струйка дыма, свет — от самого лиса. */
export function paintDark(p: Px, t: number, smoke = 1) {
  blitPng(p, DARK);
  p.set(WICK[0], WICK[1], FLAME.wick);
  p.set(WICK[0], WICK[1] - 1, FLAME.wick);
  if (smoke > 0) paintSmoke(p, t, smoke);
  motes(p, t);
}
/** Струйка дыма от фитиля: S-образная, тает кверху. */
export function paintSmoke(p: Px, t: number, k = 1) {
  const grey = hx('#8a8496');
  const q = (t / 3) * TAU;
  for (let i = 2; i < 26; i++) {
    const u = i / 26;
    const x = WICK[0] + 0.5 + Math.sin(u * 5 - q) * (1 + u * 3);
    const y = WICK[1] - i;
    const a = k * (1 - u) * 0.6;
    if (dith(Math.round(x), y) < a * 1.4) p.set(Math.round(x), y, mixc(p.get(Math.round(x), y), grey, a));
  }
}
/** Пиксель фона без пламени (для стирания следов в слое героя). */
export function deskAt(x: number, y: number, dark = false): RGBA {
  const img = dark ? DARK : LIT;
  const i = (Math.max(0, Math.min(H - 1, y)) * img.width + Math.max(0, Math.min(W - 1, x))) * 4;
  return [img.data[i], img.data[i + 1], img.data[i + 2], 255];
}

const paint: Scene = (p, t) => paintLit(p, t);
export default paint;
