// «МИР» — сцена: вода, дальний риф, песок, нора, камни, куча раковин, гости (улитка,
// рак-отшельник, моллюск), рыбья тень, сутки, облик «его глазами». Договор — в
// docs/brief-world.md; подписи экспортов не менять (их зовёт stage.ts).
//
// Мир помнит: вал из камней растёт (rim), камни лежат, где их положили (stones), куча
// раковин растёт и её основание из ракушечной крошки ширится (midden), нору заносит
// (fill — воронка осыпи, горло сужается). Код — в src/world/*.ts.

import type { Drawable } from './engine/stage';
import { Px } from './engine/px';
import { F3, Rig } from './engine/rig';
import { DOOR, MIDDEN, toScreen, type Obj, type Scene } from './engine/state';
import { paintBurrow, paintMiddenBase, paintRays, paintSchool, staticBack } from './world/back';
import { buildObj, contactShadow, MID_Z, objSprite, type ObjKind } from './world/items';
import { clamLids, drawPrey } from './world/guests';
import { nightProps } from './world/night';
import { frontLeaves, marineSnow, plantProps } from './world/plants';
import { dayLight, floorSnap, grade as gradeAll, heroSentinels, snapBack, visAt } from './world/light';
import { clamp01 } from './world/kit';

export function paintBack(px: Px, S: Scene): void {
  px.data.set(staticBack().data);
  paintSchool(px, S);
  // Лучи держатся и в закат (свет низкий, но вода у поверхности горит), на рассвете — слабее.
  const D = dayLight(S);
  paintRays(px, S, Math.max(S.day, D.dusk * 0.9, D.dawn * 0.6));
  paintMiddenBase(px, S);
  paintBurrow(px, S);
  snapBack(px);
}

/**
 * Куча объедков: мозг кладёт раковины тесно (±10 пикс) — рисуем их кучей пошире, а тех, что
 * ближе к середине, чуть выше (лежат на других). Тот же сдвиг — у конца полёта, без скачка.
 */
function heap(kind: string, x: number, y: number): [number, number, number] {
  if (kind === 'stone') return [x, y, 0];
  const dx = x - MIDDEN.x;
  const dy = y - MIDDEN.y;
  const d = Math.hypot(dx, dy * 1.4);
  if (d > 18) return [x, y, 0];
  const k = 1.9 - 0.9 * clamp01((d - 10) / 8);
  return [MIDDEN.x + dx * k, MIDDEN.y + dy * k, Math.max(0, 3 - d * 0.35)];
}

/** Где предмет сейчас: лежит (с отскоком после падения) или летит по дуге с вращением. */
function objPos(S: Scene, o: Obj): { x: number; y: number; z: number; spin: number } {
  if (o.fly) {
    const f = o.fly;
    const k = clamp01((S.T - f.T0) / (f.T1 - f.T0 || 1));
    const [hx, hy, hz] = heap(o.kind, f.x1, f.y1);
    return {
      x: f.x0 + (hx - f.x0) * k,
      y: f.y0 + (hy - f.y0) * k,
      z: 4 * f.h * k * (1 - k) + hz * k,
      spin: k * Math.PI * 2 * (o.kind === 'stone' ? 1 : 1.5) * (o.id & 1 ? 1 : -1),
    };
  }
  // Лёг — подпрыгнул и улёгся (по времени жизни: падение мозг считает в T).
  const a = S.T - o.at;
  const z = a >= 0 && a < 0.45 && o.at > 0 ? Math.abs(Math.sin(a * Math.PI * 4.4)) * 2.2 * Math.exp(-a * 7) : 0;
  const [hx, hy, hz] = heap(o.kind, o.x, o.y);
  return { x: hx, y: hy, z: z + hz, spin: 0 };
}

function objDrawable(S: Scene, o: Obj, sunk = 0): Drawable {
  return {
    y: objPos(S, o).y,
    draw: (px) => {
      const p = objPos(S, o);
      const [sx, sy] = toScreen(p.x, p.y, p.z - sunk);
      const [gx, gy] = toScreen(p.x, p.y, 0);
      const vis = visAt(S, sx, sy);
      const kind = o.kind as ObjKind;
      const sp = objSprite(kind, o.look, kind === 'stone' ? o.size : (o.crack ?? 0), o.rot, p.spin, { vis });
      // Тень на песке: под летящим — меньше и бледнее.
      const lift = clamp01(p.z / 30);
      const rad = (kind === 'stone' ? 4.2 * o.size : 5.5) * (1 - lift * 0.4);
      // В сумерки свет низкий — тени длинные, тянутся вправо.
      const long = dayLight(S).dusk;
      if (!sunk) contactShadow(px, gx + 1.5 + rad * long * 2, gy + 1, rad * (1 + long * 2.2), rad * (0.4 - long * 0.06), (1 - lift * 0.6) * (1 + long * 0.6));
      px.blit(sp.p, Math.round(sx - sp.ax), Math.round(sy - sp.ay));
    },
  };
}

export function props(S: Scene): Drawable[] {
  const out: Drawable[] = [floorSnap()];
  const W_ = S.world;
  for (const o of W_.rim) out.push(objDrawable(S, o));
  for (const o of W_.stones) out.push(objDrawable(S, o));
  for (const o of W_.midden) out.push(objDrawable(S, o));
  for (const o of W_.flying) out.push(objDrawable(S, o));
  // Затворка: камни сидят во входе, утоплены в горло.
  // Затворка закрывает вход над героем: рисуется после него (stage вернёт поверх только то,
  // что у героя над песком и ближе к зрителю).
  for (const o of W_.seal) out.push({ ...objDrawable(S, o, 3), y: Math.max(o.y, DOOR.y + 0.5) });
  for (const p of W_.prey)
    out.push({
      y: p.y,
      draw: (px) => {
        const [sx, sy] = toScreen(p.x, p.y);
        drawPrey(px, S, p, visAt(S, sx, sy - 4));
      },
    });
  // Створки, сорванные в рапиде, летят и ложатся на песок.
  out.push(...clamLids(S, (sx, sy) => visAt(S, sx, sy)));
  // Ночные гости: офиуры из-под камней, морская звезда.
  out.push(...nightProps(S));
  out.push(...plantProps(S));
  // Часовые маски героя — последними (перед героем и сразу после него).
  out.push(...heroSentinels(S));
  return out;
}

export function paintFront(px: Px, S: Scene): void {
  frontLeaves(px, S);
  marineSnow(px, S, S.vision);
}

export function grade(px: Px, S: Scene): void {
  gradeAll(px, S);
}

/**
 * Предмет в лапах героя — его рисует «Тело» в своём риге этим кодом «Мира», чтобы камень и
 * раковина выглядели так же, как на песке. F — рамка ногочелюстей (вперёд, вбок, вверх),
 * начало — середина предмета. Для камня `crack` — его размер (так его кладёт мозг).
 */
export function objPrims(rig: Rig, kind: string, look: number, crack: number, F: F3): void {
  const k = (['stone', 'shell', 'snail', 'clam', 'clamShell'].includes(kind) ? kind : 'stone') as ObjKind;
  buildObj(rig, F.at(0, 0, -MID_Z[k] * (k === 'stone' ? crack || 1 : 1)), k, look, crack, { pair: true });
}
