// Книга поз старой мастерской: те же ключи, те же цели для рук и ног. Нужна, чтобы трюки переехали один в один.
import { add, cross, dot, len, mix, norm, sub, type RGB, type V3 } from './math';
import type { F3 } from './rig';
export type JointPose = Record<string, number>;
export const reach = (socket: string, p: V3): JointPose => ({ [`goal.${socket}.forward`]: p[0], [`goal.${socket}.right`]: p[1], [`goal.${socket}.up`]: p[2], [`goal.${socket}.weight`]: 1 });
export const aim = (socket: string, p: V3, _contact?: number): JointPose => reach(socket, p);
export function goalAt(q: JointPose, socket: string, rest?: V3): V3 | undefined {
  const k = `goal.${socket}.`, w = q[k + 'weight'] ?? 0; if (w <= 0) return undefined;
  const t: V3 = [q[k + 'forward'] / w, q[k + 'right'] / w, q[k + 'up'] / w]; const m = Math.min(w, 1); return rest ? [mix(rest[0], t[0], m), mix(rest[1], t[1], m), mix(rest[2], t[2], m)] : t;
}
export const toLocal = (b: F3, p: V3): V3 => { const d = sub(p, b.o); return [b.f, b.s, b.u].map((a) => dot(a, d) / dot(a, a)) as V3; };
export const everyday: Record<string, { seconds: number; loop?: boolean }> = { idle: { seconds: 3, loop: true }, walk: { seconds: 1, loop: true }, look: { seconds: 1.5 }, sleep: { seconds: 3, loop: true }, turn: { seconds: 4, loop: true }, happy: { seconds: 1.1 }, tired: { seconds: 1.5 }, hatch: { seconds: 1.5 } };
/** Сустав двух звеньев: сгиб в сторону pole. */
export function ik(a: V3, b: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub(b, a), L = Math.min(len(d), l1 + l2 - 1e-3), u = norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let p = add(pole, u, -dot(pole, u)); if (len(p) < 1e-4) p = cross(u, [0, 0, 1]); p = norm(p); return add(add(a, u, x), p, h);
}
export const hash = (a: number, b: number, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 1274126177) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const mixc = (a: RGB, b: RGB, k: number): RGB => [Math.round(mix(a[0], b[0], k)), Math.round(mix(a[1], b[1], k)), Math.round(mix(a[2], b[2], k))];
