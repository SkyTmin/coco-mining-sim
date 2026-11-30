// «Жар-птица на остановке»: советская автобусная остановка у трассы днём. Бетонная крыша-плита со швами
// опалубки, боковые стенки, по краям степь и тополя, перед остановкой бетонный пол, бордюр, асфальт с разметкой,
// справа знак «А» на столбе. Задняя стена — смальтовая мозаика с Жар-птицей (герой, bus_firebird-skin.ts: плитки,
// скамейка перед ними и автобус рисуются там, в одном ритме). Здесь только то, что стоит.
// Мастера таких остановок — безымянные художники 60–80-х; их снимал Кристофер Хервиг («Soviet Bus Stops»).
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

export interface StopPalette {
  name: string; sky: RGBA[]; land: RGBA[]; concrete: RGBA[]; grout: RGBA; ground: RGBA[]; border: RGBA; orn: RGBA[];
  body: RGBA[]; wing: RGBA[]; tail: RGBA[]; eye: RGBA[]; ink: RGBA; asphalt: RGBA[]; mark: RGBA; sign: RGBA[];
  bus: RGBA[]; glass: RGBA[]; ticket: RGBA[];
}
const pal = (o: Record<string, string | string[]> & { name: string }): StopPalette => {
  const out: Record<string, unknown> = { name: o.name };
  for (const [k, v] of Object.entries(o)) if (k !== 'name') out[k] = Array.isArray(v) ? v.map((c) => hx(c)) : hx(v as string);
  return out as unknown as StopPalette;
};
export const PALETTES = {
  smalt: pal({ name: 'Смальта и солнце', sky: ['#bfe8ff', '#8fd0f6', '#e6f6ff'], land: ['#c9b86a', '#8a8a3e', '#4f6b34'],
    concrete: ['#eee3cf', '#cdbfa8', '#9c8f7c', '#6b6152'], grout: '#d8cdb8', ground: ['#1f9e9a', '#18837f', '#2bb3ac'],
    border: '#173c6b', orn: ['#f4efe2', '#e2a02a'], body: ['#e2452a', '#c22f22'], wing: ['#ffd23f', '#e8a92a', '#fff0a0'],
    tail: ['#f29a1f'], eye: ['#173c6b', '#f4efe2'], ink: '#1b1a1f', asphalt: ['#6e6a66', '#5a5753', '#827d77'], mark: '#e9e1cf',
    sign: ['#2a62b8', '#f4efe2'], bus: ['#f3e6c4', '#e2452a', '#a8321f', '#2e2b2c'], glass: ['#2d4d6a', '#7fb3d6', '#cfe9f7'],
    ticket: ['#f4efe2', '#e2452a'] }),
  cobalt: pal({ name: 'Кобальт и медь', sky: ['#f3c9a8', '#e59f8a', '#fbe3cf'], land: ['#b78a5a', '#7d6040', '#4a3c2e'],
    concrete: ['#e6d8cc', '#c4b2a6', '#8f7e76', '#5e524e'], grout: '#cdbcae', ground: ['#1f3f9e', '#183383', '#2b52c4'],
    border: '#0d1a3a', orn: ['#f6e7d2', '#c8743a'], body: ['#d96b2b', '#a84a1e'], wing: ['#f3c27a', '#c88a3a', '#fff0c8'],
    tail: ['#c8743a'], eye: ['#0d1a3a', '#9ff0e6'], ink: '#14121a', asphalt: ['#5e5862', '#4b4650', '#706a74'], mark: '#efe2d4',
    sign: ['#1f3f9e', '#f6e7d2'], bus: ['#f1e2cf', '#2b52c4', '#183383', '#26222a'], glass: ['#3a2f4a', '#c48f84', '#f7d9c4'],
    ticket: ['#f6e7d2', '#c8743a'] }),
  redModern: pal({ name: 'Красный модерн', sky: ['#d9f4e4', '#a8e0c4', '#f0fbf4'], land: ['#d2c58a', '#9a9a52', '#5d7440'],
    concrete: ['#efe6da', '#d0c3b2', '#a09280', '#6c6254'], grout: '#e0d6c6', ground: ['#b8322a', '#9c2620', '#d0443a'],
    border: '#1b1a1f', orn: ['#f6f1e6', '#1b1a1f'], body: ['#f6f1e6', '#d6cfc2'], wing: ['#ffd23f', '#d8a41f', '#fff2a8'],
    tail: ['#1b1a1f'], eye: ['#b8322a', '#ffd23f'], ink: '#1b1a1f', asphalt: ['#6a6864', '#575551', '#7e7b76'], mark: '#f3ecdf',
    sign: ['#2a62b8', '#f6f1e6'], bus: ['#f6f1e6', '#ffd23f', '#c99d14', '#1b1a1f'], glass: ['#2a3a3a', '#8fc9b4', '#e2f6ec'],
    ticket: ['#f6f1e6', '#b8322a'] }),
};
let active: StopPalette = PALETTES.smalt;
export const palette = () => active;
export function usePalette(key: keyof typeof PALETTES) {
  active = PALETTES[key];
}

export const W = 160, H = 128;
/** Мозаика: левый верх, плиток по ширине и высоте, шаг плитки (2 px стекла + 1 px шва). */
export const PX0 = 16, PY0 = 18, NI = 42, NJ = 26, PITCH = 3;
/** Пол остановки, бордюр, асфальт. */
export const FLOOR = 101, CURB = 108, ROAD = 111;
export const HOME: [number, number] = [80, 112];
export const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function paintAll(p: Px, _t: number, P = active) {
  const C = P.concrete;
  // небо: светлеет к горизонту, два облачка
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, y < 26 ? P.sky[0] : y < 56 ? P.sky[1] : mixc(P.sky[1], P.sky[2], 0.5));
  for (const [cx, cy, w] of [[2, 22, 9], [152, 30, 7]]) { p.rect(cx - w, cy, cx + w, cy + 1, P.sky[2]); p.rect(cx - w + 2, cy - 1, cx + w - 3, cy - 1, P.sky[2]); }
  // степь полосами, дальние посадки
  for (let y = 66; y < FLOOR; y++) for (let x = 0; x < W; x++) p.set(x, y, P.land[y < 72 ? 0 : y < 88 ? 1 : 2]);
  for (let x = 0; x < W; x++) if ((x * 7) % 5 < 3) p.set(x, 66, mixc(P.land[2], P.sky[1], 0.4));
  // тополя по краям
  for (const x0 of [4, 155]) for (let y = 28; y < 84; y++) {
    const w = Math.round(2.6 * Math.sin(((y - 28) / 56) * Math.PI));
    p.rect(x0 - w, y, x0 + w, y, P.land[2]);
    if (w > 0 && y % 4 === 0) p.set(x0 - w, y, mixc(P.land[2], P.land[1], 0.6));
  }
  // бетон: боковые стенки (левая на солнце, правая в тени), крыша-плита, швы опалубки, тень под крышей
  p.rect(10, 12, 15, FLOOR, C[1]); p.line(10, 12, 10, FLOOR, C[0]); p.line(15, 14, 15, FLOOR, C[2]);
  p.rect(145, 12, 150, FLOOR, C[2]); p.line(150, 12, 150, FLOOR, C[3]);
  for (let y = 20; y < FLOOR; y += 9) { p.set(12, y, C[2]); p.set(147, y, C[3]); }
  p.rect(4, 4, 156, 13, C[0]); p.rect(4, 12, 156, 13, C[2]); p.rect(4, 4, 156, 4, mixc(C[0], P.sky[2], 0.6)); p.rect(4, 14, 156, 14, C[3]);
  for (let x = 6; x < 156; x += 10) { p.set(x, 7, C[2]); p.set(x, 10, C[2]); }
  p.rect(48, 6, 51, 9, C[1]); // заплатка на крыше
  // рамка вокруг мозаики (бетон), сама мозаика — у героя
  p.rect(PX0 - 1, PY0 - 1, PX0 + NI * PITCH + 1, PY0 + NJ * PITCH + 1, C[2]);
  // пол остановки с плитами, бордюр, асфальт с разметкой и заплатками
  p.rect(4, FLOOR, 156, CURB - 1, C[1]);
  for (let x = 4; x < 156; x += 13) p.line(x, FLOOR, x - 2, CURB - 1, C[2]);
  p.rect(0, CURB, W - 1, CURB + 1, C[0]); p.rect(0, CURB + 2, W - 1, CURB + 2, C[3]);
  for (let y = ROAD; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, P.asphalt[hash(x, y) < 0.15 ? 1 : hash(y, x) > 0.9 ? 2 : 0]);
  for (let x = 0; x < W; x += 16) p.rect(x, 121, x + 8, 122, P.mark);
  p.rect(118, 113, 131, 115, P.asphalt[1]); // заплатка
  // знак остановки на столбе справа
  p.line(153, 40, 153, CURB - 1, P.ink); p.line(154, 40, 154, CURB - 1, mixc(P.ink, C[2], 0.5));
  p.ell(153.5, 36, 5, 5, P.sign[1]); p.ell(153.5, 36, 4, 4, P.sign[0]);
  p.map(['.1.', '1.1', '111', '1.1'], { '1': P.sign[1] }, 152, 34);
  // одуванчик в трещине пола и окурок
  p.set(42, 106, P.land[2]); p.set(42, 105, P.land[2]); p.set(42, 104, P.wing[0]);
  p.set(100, 106, P.mark); p.set(101, 106, P.body[0]);
}
export const paintWith = paintAll;
const paint: Scene = (p, t) => paintAll(p, t);
export default paint;
