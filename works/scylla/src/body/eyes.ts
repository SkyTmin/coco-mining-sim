// «ТЕЛО»: глаза Сциллы — у каждого свой «мозг». Глаз рака-богомола ходит на стебельке сам по
// себе: один следит, другой сканирует, водя средним поясом (midband) по предмету (Daly et al.
// 2016). Перескок взгляда — быстрый (2–3 кадра), потом держит. Синхронно — только в «его
// глазами» (оба на зрителя) и на пике угрожающей стойки.
//
// Бродящий взгляд — от времени мира S.wt: у левого и правого глаза свои слоты разной длины и
// своё семя — они никогда не совпадают. Действие задаёт цель (точку) или угол и вес.

import { F3, vadd, vdot, vmul, vnorm, vsub, type V3 } from '../engine/rig';
import { CAM_SE } from '../engine/state';
import { TAU, clamp, ease, hash, lerp } from '../engine/track';

export interface Gaze {
  az: number;
  el: number;
  tor: number;
}

/** Что глазу велит действие: k — вес (0 — бродит), точка (мир рамки героя) или углы, скан. */
export interface Aim {
  k: number;
  pt?: V3 | null;
  az?: number;
  el?: number;
  tor?: number;
  /** Сканирует: водит поясом вверх-вниз (0…1). */
  scan?: number;
}

const SLOT = [0.37, 0.43];
const SACC = 0.11;

function wTarget(k: number, e: number): Gaze {
  const sd = e ? 1 : -1;
  return {
    az: (hash(k, 3 + e * 13) - 0.5) * 1.5 + sd * 0.3,
    el: (hash(k, 5 + e * 13) - 0.42) * 0.9,
    tor: (hash(k, 9 + e * 13) - 0.5) * 1.0,
  };
}
const isSacc = (k: number, e: number) => k <= 0 || hash(k, 11 + e * 17) < 0.4;

/** Бродящий взгляд глаза e в момент мира wt. */
export function wander(wt: number, e: number): Gaze {
  const sl = SLOT[e];
  const cur = Math.floor(wt / sl);
  let k1 = cur;
  while (k1 > cur - 10 && !isSacc(k1, e)) k1--;
  let k0 = k1 - 1;
  while (k0 > k1 - 10 && !isSacc(k0, e)) k0--;
  const u = ease.out3(clamp((wt - k1 * sl) / SACC));
  const a = wTarget(k0, e);
  const b = wTarget(k1, e);
  return { az: lerp(a.az, b.az, u), el: lerp(a.el, b.el, u), tor: lerp(a.tor, b.tor, u) };
}

/** Направление взгляда в мире по углам в рамке головы. */
export function gazeDir(car: F3, g: Gaze): V3 {
  const ce = Math.cos(g.el);
  return vnorm(vadd(vadd(vmul(car.f, ce * Math.cos(g.az)), vmul(car.s, ce * Math.sin(g.az))), vmul(car.u, Math.sin(g.el))));
}

/** Углы взгляда на точку из точки глаза. */
export function gazeTo(car: F3, from: V3, pt: V3): Gaze {
  const d = vnorm(vsub(pt, from));
  return {
    az: clamp(Math.atan2(vdot(d, car.s), vdot(d, car.f)), -2.3, 2.3),
    el: clamp(Math.asin(clamp(vdot(d, car.u), -1, 1)), -1.1, 1.4),
    tor: 0,
  };
}

/** Направление «на зрителя» (к камере) в мире. */
export const VIEWER: V3 = [0, Math.sqrt(1 - CAM_SE * CAM_SE), CAM_SE];

export interface EyeGeo {
  base: V3;
  c: V3;
  F: F3;
  stalk: V3;
  g: Gaze;
}

/** Глаз e (0 — левый) по рамке головы, цели действия и времени мира. */
export function eyeGeo(car: F3, e: number, aim: Aim, wt: number): EyeGeo {
  const sd = e ? 1 : -1;
  const base = car.p(27.5, sd * 2.2, 4.0);
  let g = wander(wt, e);
  if (aim.k > 0) {
    let a: Gaze = { az: aim.az ?? g.az, el: aim.el ?? g.el, tor: aim.tor ?? 0 };
    if (aim.pt) {
      const t = gazeTo(car, vadd(base, vmul(car.u, 4)), aim.pt);
      a = { az: t.az, el: t.el, tor: aim.tor ?? 0 };
    }
    const k = clamp(aim.k);
    g = { az: lerp(g.az, a.az, k), el: lerp(g.el, a.el, k), tor: lerp(g.tor, a.tor, k) };
  }
  if (aim.scan) {
    const s = aim.scan;
    g = {
      az: g.az + s * 0.12 * Math.sin(wt * TAU * 0.31 + e * 2),
      el: g.el + s * 0.42 * Math.sin(wt * TAU * 0.55 + e * 1.7),
      tor: g.tor + s * 0.75 * Math.sin(wt * TAU * 0.37 + e),
    };
  }
  const gd = gazeDir(car, g);
  // Стебелёк: вверх-вперёд, чуть наружу и следом за взглядом.
  const stalk = vnorm(vadd(vadd(vadd(car.u, vmul(car.f, 0.2 + sd * 0.45)), vmul(car.s, sd * 0.7)), vmul(gd, 0.85)));
  const c = vadd(base, vmul(stalk, 10.0));
  let up = vsub(stalk, vmul(gd, vdot(stalk, gd)));
  if (Math.hypot(up[0], up[1], up[2]) < 0.15) up = car.u;
  up = vnorm(up);
  const side = vnorm([gd[1] * up[2] - gd[2] * up[1], gd[2] * up[0] - gd[0] * up[2], gd[0] * up[1] - gd[1] * up[0]]);
  // поворот пояса вокруг оси взгляда
  const ct = Math.cos(g.tor);
  const st = Math.sin(g.tor);
  const u2 = vnorm(vadd(vmul(up, ct), vmul(side, st)));
  const s2 = vnorm(vsub(vmul(side, ct), vmul(up, st)));
  return { base, c, F: new F3(c, gd, s2, u2), stalk, g };
}
