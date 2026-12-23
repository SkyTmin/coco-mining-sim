// Где что стоит на вершине: солнце, циферблат, стрелка. Мир — в единицах мира, для старых эффектов — в старых точках.
import { project } from '../engine/camera';
import { K } from '../engine/pen';
/** Место дракона на полу, в мире. */
export const HOME: [number, number] = [-10, 0];
/** Солнце на экране (новые точки). */
export const SOL = { x: 356, y: 98, r: 29 };
/** Кольцо часовых знаков в мире и толщина площадки. */
export const HOURS_R = 84, EDGE_R = 121, C0: [number, number] = [0, 0];
export const BLADE = { x0: -104, x1: -70, y: -46, h: 84 };
export const ARM = { x: 96, y: -52, r: 24, h: 46 };
const at = (x: number, y: number, z = 0) => { const p = project([x, y, z]); return [p[0] / K, p[1] / K]; };
const c = at(C0[0], C0[1]), e = at(C0[0] + HOURS_R, C0[1]), n = at(C0[0], C0[1] + HOURS_R), f = at(C0[0], C0[1] - HOURS_R);
export const DIAL = { cx: c[0], cy: (n[1] + f[1]) / 2, rx: (e[0] - c[0]) / 0.86, ry: (n[1] - f[1]) / 2 / 0.86 };
const g0 = at(BLADE.x0, BLADE.y), g1 = at(BLADE.x1, BLADE.y), ap = at(BLADE.x0 + 6, BLADE.y, BLADE.h);
export const GNOMON = { x0: g0[0], x1: g1[0], foot: g0[1], apex: ap as [number, number] };
export const SUN = { x: SOL.x / K, y: SOL.y / K, r: SOL.r / K };
export const HORIZON = 252 / K;
