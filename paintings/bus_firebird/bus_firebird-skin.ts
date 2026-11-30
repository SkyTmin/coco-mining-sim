// Герой «Жар-птицы на остановке» — всё, что движется, одним рисунком во всё поле (160×128, якорь HOME):
// смальтовая мозаика задней стены, скамейка перед ней и автобус в трюке.
// Пиксель картины — плитка: 2×2 стекла и шов 1 px тоном своей плитки. Поза птицы меняется плавно, каждая плитка
// берёт цвет того, что лежит в её центре; сменился цвет — плитка переворачивается за 3 кадра, как флажок табло
// (у табло флажок листается за 20–300 мс, соседние колонки трогаются волной), с запозданием 0–2 кадра.
// Фон вокруг птицы выложен кольцом светлее, как настоящие мастера обводили фигуру; птица прячется — кольцо уходит.
import { mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, Creature } from '../../tools/creatures/types';
import { keyAt, shape, type BirdPose, type P2 } from './bus_firebird-bird';
import { clips, poseAt } from './bus_firebird-poses';
import { CURB, FLOOR, H, HOME, NI, NJ, PITCH, PX0, PY0, W, hash, palette, type StopPalette } from './smalt_stop';

const BX = 2, BY = 2; // где птица лежит на мозаике (в плитках)
const LAGS = 6; // кадров назад: 3 на переворот + до 2 запоздания

const tileCentre = (u: number, v: number): P2 => [PX0 + 1 + (u + BX) * PITCH + 0.5, PY0 + 1 + (v + BY) * PITCH + 0.5];

function birdPose(p: Record<string, number>): BirdPose {
  const g = (k: string) => p[k] ?? 0;
  return { head: g('head'), preen: g('preen'), wing: g('wing'), tail: g('tail'), sway: g('sway'), crest: g('crest'),
    blink: g('blink'), breathe: g('breathe'), ticket: g('ticket') };
}

/** Цвет каждой плитки в позе: птица (если не спрятана), кольцо вокруг, фон рядами, кайма и орнамент. */
function tileGrid(P: StopPalette, pose: Record<string, number>): RGBA[] {
  const s = shape(birdPose(pose));
  const hide = pose.hide ?? 0, appear = pose.appear ?? 0, lay = 1 - (pose.unlaid ?? 0);
  const keys: string[] = new Array(NI * NJ).fill('.');
  for (let j = 2; j < NJ - 2; j++)
    for (let i = 2; i < NI - 2; i++) {
      const u = i - BX, v = j - BY;
      // прячется от головы к хвосту, появляется от хвоста к голове
      const shown = !(hide > (36 - u) / 36 * 0.9 + hash(i, j) * 0.1) || appear > u / 36 * 0.9 + hash(j, i) * 0.1;
      if (shown) keys[j * NI + i] = keyAt(s, u, v);
    }
  const map: Record<string, RGBA> = { R: P.body[0], r: P.body[1], Y: P.wing[0], y: P.wing[2], O: P.tail[0], W: P.eye[1], B: P.eye[0],
    K: P.ink, T: P.ticket[0], t: P.ticket[1] };
  const out: RGBA[] = new Array(NI * NJ);
  for (let j = 0; j < NJ; j++)
    for (let i = 0; i < NI; i++) {
      let c: RGBA;
      const k = keys[j * NI + i];
      if (i === 0 || j === 0 || i === NI - 1 || j === NJ - 1) c = P.border;
      else if (i === 1 || j === 1 || i === NI - 2 || j === NJ - 2) c = P.orn[(i + j) % 3 === 0 ? 0 : 1];
      else if (k !== '.') c = map[k];
      else {
        let ring = false;
        for (let dj = -1; dj <= 1 && !ring; dj++) for (let di = -1; di <= 1; di++) if (keys[(j + dj) * NI + i + di] && keys[(j + dj) * NI + i + di] !== '.') { ring = true; break; }
        c = ring ? P.ground[2] : P.ground[(j + (hash(i, j) > 0.8 ? 1 : 0)) % 2];
      }
      // мозаику выкладывают слева направо (появление): невыложенная плитка — голый раствор
      if (lay < 1 && lay <= (i + hash(i, j) * 4) / (NI + 4)) c = mixc(P.grout, P.concrete[2], 0.35);
      out[j * NI + i] = c;
    }
  return out;
}

function drawBus(px: Px, P: StopPalette, x0: number, door: number) {
  if (x0 > W || x0 < -116) return;
  const [cream, paint, dark, tyre] = P.bus, [g0, g1, g2] = P.glass, top = 82, bottom = 119, w = 112;
  const R = (a: number, b: number, c: number, d: number, col: RGBA) => px.rect(Math.round(x0 + a), b, Math.round(x0 + c), d, col);
  // тень под автобусом
  for (let x = 2; x < w - 2; x++) px.set(Math.round(x0 + x), bottom + 6, mixc(P.asphalt[1], P.ink, 0.5));
  for (let x = 4; x < w - 4; x++) px.set(Math.round(x0 + x), bottom + 7, mixc(P.asphalt[0], P.ink, 0.3));
  // кузов: верх светлый, низ в цвет, молдинг, крыша скруглена, морда слева (едет влево)
  R(3, top, w - 2, top, mixc(cream, P.sky[2], 0.4)); R(1, top + 1, w, top + 1, cream);
  R(0, top + 2, w, 103, cream); R(0, 104, w, 105, dark); R(0, 106, w, bottom, paint);
  R(0, bottom - 2, w, bottom, dark); R(0, top + 2, 0, bottom - 1, mixc(cream, P.ink, 0.25));
  // окна: лобовое, пять боковых со стойками, блик неба наискосок
  for (let k = 0; k < 6; k++) {
    const a = k === 0 ? 2 : 12 + (k - 1) * 19, b = k === 0 ? 10 : a + 15;
    R(a, 86, b, 100, g0);
    for (let y = 86; y <= 100; y++) { const s = Math.round(a + (y - 86) * 0.6 + 3); if (s < b) px.set(Math.round(x0 + s), y, g1); if (s + 1 < b) px.set(Math.round(x0 + s + 1), y, g2); }
    R(a, 86, b, 86, mixc(g0, P.ink, 0.4));
  }
  // табличка маршрута над лобовым
  R(2, top + 2, 10, top + 3, dark);
  // дверь: две створки, открытая — тёмный салон и ступенька
  const dx = 31, dw = 12, open = Math.round(door * 5);
  R(dx, 86, dx + dw, bottom - 3, mixc(paint, P.ink, 0.15));
  if (open > 0) { R(dx + 6 - open, 87, dx + 6 + open, bottom - 3, P.ink); R(dx + 6 - open, bottom - 4, dx + 6 + open, bottom - 3, P.concrete[2]); }
  R(dx, 86, dx, bottom - 3, P.ink); R(dx + dw, 86, dx + dw, bottom - 3, P.ink);
  // фары, бампер, колёса с колпаками
  R(1, 110, 3, 112, P.ticket[0]); R(0, bottom - 1, 4, bottom, P.concrete[3]);
  for (const cx of [17, 90]) {
    px.ell(x0 + cx, bottom + 1, 6, 6, tyre); px.ell(x0 + cx, bottom + 1, 2.5, 2.5, P.concrete[1]); px.set(Math.round(x0 + cx), bottom + 1, P.concrete[3]);
    R(cx - 7, bottom - 6, cx + 7, bottom - 6, dark); // арка
  }
  // номер на борту
  R(70, 108, 79, 112, cream); R(71, 109, 72, 111, P.ink); R(74, 109, 75, 111, P.ink); R(77, 109, 78, 111, P.ink);
}

export function firebirdFrame(c: Pick<Creature, 'animations'>) {
  return (anim: string, t: number): BodyFrame => {
    const P = palette();
    const D = c.animations[anim]?.seconds ?? clips[anim]?.seconds ?? 3;
    const at = (lag: number) => poseAt(anim, Math.max(0, t - lag / 24)) as Record<string, number>;
    const pose = at(0);
    const px = new Px(W, H);
    // Сетки цвета на 6 кадров назад: из них плитка знает, когда сменила цвет и в какой фазе переворота сейчас.
    const grids = Array.from({ length: LAGS }, (_, lag) => tileGrid(P, at(lag)));
    const n = Math.max(1, Math.round(D / 2.4)); // блики солнца на стекле: целое число обходов за ролик
    for (let j = 0; j < NJ; j++)
      for (let i = 0; i < NI; i++) {
        const delay = Math.floor(hash(i + 7, j + 3) * 3);
        const cs = [0, 1, 2, 3].map((k) => grids[delay + k][j * NI + i]);
        const same = (a: RGBA, b: RGBA) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
        const x = PX0 + 1 + i * PITCH, y = PY0 + 1 + j * PITCH, r = hash(j, i);
        const tone = (col: RGBA) => (r < 0.2 ? mixc(col, P.ink, 0.12) : r > 0.85 ? mixc(col, P.sky[2], 0.12) : col); // смальта неровная
        let stage = 0, col = cs[0];
        if (!same(cs[0], cs[1])) { stage = 1; col = cs[1]; } // старый цвет ложится ребром
        else if (!same(cs[1], cs[2])) stage = 2; // ребро
        else if (!same(cs[2], cs[3])) stage = 3; // новый цвет встаёт
        const c0 = tone(col), seam = mixc(c0, P.grout, 0.45);
        px.rect(x - 1, y - 1, x + 1, y - 1, seam); px.rect(x - 1, y - 1, x - 1, y + 1, seam);
        if (stage === 0) {
          px.rect(x, y, x + 1, y + 1, c0);
          const g = (n * t) / D + hash(i * 3, j * 5) * 7;
          if (r > 0.9 && g - Math.floor(g) < 0.06) px.set(x, y, mixc(c0, P.sky[2], 0.75)); // блик солнца
          else if (r > 0.93) px.set(x, y, mixc(c0, P.sky[2], 0.45));
        } else if (stage === 2) px.rect(x, y, x + 1, y + 1, mixc(c0, P.ink, 0.55));
        else { const cx = stage === 1 ? x : x + 1; px.rect(cx, y, cx, y + 1, c0); px.rect(stage === 1 ? x + 1 : x, y, stage === 1 ? x + 1 : x, y + 1, mixc(c0, P.ink, 0.45)); }
      }
    // рамка-шов по краю мозаики
    px.rect(PX0, PY0 + NJ * PITCH, PX0 + NI * PITCH, PY0 + NJ * PITCH, mixc(P.border, P.grout, 0.45));
    px.rect(PX0 + NI * PITCH, PY0, PX0 + NI * PITCH, PY0 + NJ * PITCH, mixc(P.border, P.grout, 0.45));
    // тень крыши на мозаике: косая полоса сверху
    for (let y = PY0; y < PY0 + 14; y++)
      for (let x = PX0; x <= PX0 + NI * PITCH; x++)
        if (y - PY0 < 12 - (x - PX0) * 0.06) {
          const k = (y * W + x) * 4, d = px.data;
          px.set(x, y, mixc([d[k], d[k + 1], d[k + 2], 255], P.border, 0.38));
        }
    // скамейка перед мозаикой: доска на двух опорах, тень под ней
    const C = P.concrete;
    px.rect(26, 90, 134, 92, C[0]); px.rect(26, 93, 134, 94, C[2]); px.rect(26, 90, 134, 90, mixc(C[0], P.sky[2], 0.5));
    for (const lx of [32, 124]) { px.rect(lx, 95, lx + 4, FLOOR, C[2]); px.rect(lx + 4, 95, lx + 4, FLOOR, C[3]); }
    px.rect(28, FLOOR, 132, FLOOR + 1, mixc(C[1], P.ink, 0.25));
    // автобус (трюк)
    if ((pose.busOn ?? 0) > 0.5) drawBus(px, P, pose.busX ?? W + 4, pose.door ?? 0);

    // точки — поле
    const s = shape(birdPose(pose));
    const points: Record<string, P2> = {
      head: tileCentre(...s.head), beak: tileCentre(...s.beak), body: tileCentre(...s.body),
      wingTip: tileCentre(...s.wing[1].cv.pts[32]), tailTip: tileCentre(...s.tail[0].eye),
      footL: tileCentre(22, 20), footR: tileCentre(25, 20), bench: [80, 91], curb: [80, CURB],
    };
    return { px, anchor: HOME, eye: points.head, points, primitives: 0, groundShadow: { radius: 0, opacity: 0 }, planted: ['footL', 'footR'] };
  };
}
