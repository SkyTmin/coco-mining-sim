// Дороги Раската: куда он идёт, летит и бьёт рывком в глубину картины. Мир: x вправо, y к зрителю, z вверх.
import { flight, print, walk, type Track } from '../engine/roam';
import { project, ray, CAM, type V3 } from '../engine/all';
import type { JointPose } from '../engine/old';
import { F2, footL, footR, L, R, TAU } from './poses';
import { YAW } from './hero';

export interface Step { clip: string; n: number; idle?: number; /** Где стоит. */ at?: P2; /** Дорога: идёт или летит. */ road?: Track; look?: (i: number, n: number) => JointPose }
export type P2 = [number, number]; type P4 = [number, number, number, number];
/** Сколько единиц мира в единице тела. */
export const BODY = 2.78 * 1.12;
export const HOME: P2 = [3.5, 2];
const sm = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, memo = new Map<string, Track>(), keep = (k: string, f: () => Track) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
/** Точка мира, которая видна в (sx, sy) и стоит на глубине y. */
export const seen = (sx: number, sy: number, y: number): V3 => { const r = ray(sx, sy), t = (y - CAM[1]) / r[1]; return [CAM[0] + r[0] * t, y, CAM[2] + r[2] * t]; };
/** Дальний зубец, на который он заскакивает рывком. */
export const CRAG = { x: 216, y: 214, far: -760 };
/** Места шести рывков: столб слева, дальний зубец, край площадки, правый край, середина, стекло. */
export const DASH: V3[] = [[-46, -84, 0], seen(CRAG.x, CRAG.y + 1, CRAG.far), [-34, -150, 0], [52, -56, 0], [-22, 10, 0], [2, 74, 0]];
export function go(a: P2, pts: P2[], o: { from?: number; face?: number; speed?: number; look?: Step['look'] } = {}): Step { const road = keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: 15 * BODY, speed: o.speed ?? 44, turn: 1.7, arm: 22 })); return { clip: 'road', n: road.n, road, look: o.look, at: pts[pts.length - 1] }; }
export function wing(pts: P4[]): Step { const road = keep(JSON.stringify(pts), () => flight(pts, YAW, YAW, 0.8)), e = pts[pts.length - 1]; return { clip: 'road-f2', n: road.n, road, at: [e[1], e[2]] }; }
/** Прыжок громового зверя: с места на место за секунду с небольшим, дугой. */
export function leap(a: V3, b: V3, sec: number, high: number, face: number, turn: number): Step { const n = Math.round(sec * 24), road = keep(JSON.stringify([a, b, sec, face]), () => { const T: Track = { n, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true }; for (let i = 0; i <= n; i++) { const u = Math.max(0, Math.min(1, (i - 6) / (n - 13))); T.x.push(a[0] + (b[0] - a[0]) * u); T.y.push(a[1] + (b[1] - a[1]) * u); T.z.push(a[2] + (b[2] - a[2]) * u + high * 4 * u * (1 - u)); T.h.push(YAW + face + turn * sm((u - 0.15) / 0.7)); T.g.push(0); T.pitch.push(u); T.bank.push(0); } return T; }); return { clip: 'road-leap', n, road, at: [b[0], b[1]] }; }
export const stand = (at: P2, n: number, face: number, look: Step['look'], z = 0): Step => ({ clip: 'road', n, at, look, road: keep(JSON.stringify(['s', at, n, face, z]), () => { const f = <T>(v: T) => Array.from({ length: n + 1 }, () => v); return { n, x: f(at[0]), y: f(at[1]), z: f(z), h: f(YAW + face), g: f(0), pitch: f(0), bank: f(0), air: false }; }) });

const FEET: [string, P2, number, (x: number, y: number, z: number) => JointPose][] = [['footL', [-4.3, -4.4], 0, footL], ['footR', [-2.1, 4.4], 0.5, footR]];
/** Поза на дороге в такт i: шаг с настоящими следами или полёт бури. */
export function roadPose(s: Step, i: number): JointPose {
  const T = s.road!, q = Math.max(0, Math.min(T.n, i)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u, h = f(T.h), extra = s.look?.(q, T.n) ?? {}, a = Math.max(0, k - 1), b = Math.min(T.n, k + 5), dh = (T.h[b] - T.h[a]) * 4;
  if (s.clip === 'road-leap') {
    const u = f(T.pitch), fly = sm(u * 7) * sm((1 - u) * 7), pre = sm(q / 5) * (1 - sm((q - 5) / 3)), land = sm((q - T.n + 8) / 2) * (1 - sm((q - T.n + 6) / 6));
    return { yaw: h - YAW, crouch: 5 * pre + 5.5 * land, lean: 0.6 * pre, pitch: 0.55 * fly * Math.cos(u * Math.PI), jump: 6 * fly, point: fly, charge: 1.2 * (fly + pre) + 0.8 * land, snarl: 0.6 * fly, maneLift: 2.2 * fly * (u - 0.2), ...R(5.4 + 2 * fly, 7 + 3 * fly, 5.6 + 6 * fly - 4 * (pre + land)), ...L(1.4 + 3 * fly, -7.6 - 3 * fly, 3 + 7 * fly - 3 * (pre + land)), fistR: 0.6 * (fly + pre), fistL: 0.6 * (fly + pre), ...extra };
  }
  if (T.air) {
    const up = sm(Math.min(q, T.n - q) / 14), v = Math.hypot(T.x[b] - T.x[a], T.y[b] - T.y[a], T.z[b] - T.z[a]) / (b - a) * 24, fast = sm(v / 260) * up, t = q / 24;
    return { ...F2, hover: 5 + 3 * up, yaw: h - YAW, pitch: 0.75 * fast - f(T.pitch) * 0.5 * up, nod: -0.55 * fast, roll: f(T.bank) * 0.8 * up, gaze: Math.max(-0.5, Math.min(0.5, dh * 0.3)) * up, ringTilt: 1.32 - 0.5 * fast, charge: 0.6 + 0.5 * fast, maneLift: 1.4 * fast, tailSway: -Math.max(-0.7, Math.min(0.7, dh * 0.4)), snarl: 0.4 * fast,
      ...R(5.4 - 4 * fast + 0.6 * Math.sin(t * 5), 9 + 2.2 * fast, 5.6 - 1.4 * fast, 4.6 + 3 * up), ...L(1.4 - 1 * fast, -9.6 - 2 * fast, 4 + 0.8 * fast + 0.6 * Math.sin(t * 5 + 1), 4.6 + 3 * up), fistR: -0.4 * fast, fistL: -0.4 * fast, ...extra };
  }
  const go = T.g[T.n] > 0, w = go ? sm(Math.min(q, T.n - q) / 8) : 0, g = f(T.g) * TAU, o: JointPose = { yaw: h - YAW, crouch: (1.5 + 0.7 * Math.cos(g * 2)) * w, lean: 0.5 * w, drift: 0.55 * Math.sin(g + 0.6) * w, twist: 0, nod: (0.1 + 0.05 * Math.sin(g * 2)) * w, gaze: Math.max(-0.8, Math.min(0.8, dh * 0.5)), tailSway: 0.18 * Math.sin(g) * w - Math.max(-0.6, Math.min(0.6, dh * 0.4)), maneLift: 0.25 * w * (1 + Math.sin(g * 2)) };
  if (go) {
    for (const [name, rest, off, put] of FEET) { const p = print(T, q, [rest[0] * BODY, rest[1] * BODY], off), dx = (p[0] - f(T.x)) / BODY, dy = (p[1] - f(T.y)) / BODY, c = Math.cos(h), n = Math.sin(h); Object.assign(o, put(dx * c + dy * n, -dx * n + dy * c, 5.2 + p[2] * 4.4), { ['aim_' + name]: p[3] - h }); }
    // руки качаются в противоход ногам
    const sw = Math.sin(g - 0.4) * 3.2 * w; Object.assign(o, R(5.4 - sw, 7 + 0.5 * w, 5.6 - 1.6 * w), L(1.4 + sw + 1.6 * w, -7.6 - 0.4 * w, 3 + 0.4 * w), { fistR: 0.3 * w, fistL: 0.3 * w });
  }
  return { ...o, ...extra };
}
const H = HOME, rise = (i: number, n: number, a = 10) => sm(Math.min(i, n - i) / a), S = (clip: string, at: P2 = H): Step => ({ clip, n: 0, at });
/** У дальнего края: смотрит вниз в море облаков, потом задирает морду к Глазу и рычит на него, раскинув лапы. */
const howl = (i: number, n: number): JointPose => { const k = rise(i, n, 14), w = sm((i - 40) / 12) * sm((n - 14 - i) / 12); return { lean: (0.9 * (1 - w) - 0.5 * w) * k, crouch: (1.6 * (1 - w) + 1.2 * w) * k, nod: (0.5 * (1 - w) - 0.5 * w) * k, pitch: -0.16 * w, gaze: 0.35 * Math.sin(i * 0.1) * k * (1 - w), ...R(5.4 + 2 * w, 7 + 5 * w, 5.6 + 5 * w), ...L(1.4 + 5 * w, -7.6 - 4 * w, 3 + 7 * w), fistR: -0.7 * w, fistL: -0.7 * w, roar: w * sm((i - 48) / 8), snarl: w, charge: 1.3 * w, maneLift: 1.6 * w, earL: 0.5 * w, earR: 0.5 * w }; };
/** У стекла: наклоняется, водит носом, стучит когтем, скалится. */
const glass = (i: number, n: number): JointPose => { const k = rise(i, n, 12), tap = [44, 52, 60].reduce((a, f) => a + Math.max(0, 1 - Math.abs(i - f) / 3), 0), arm = sm((i - 30) / 10) * sm((74 - i) / 8), grin = sm((i - 78) / 8) * k; return { lean: 0.9 * k, crouch: 1.5 * k, nod: (0.12 + 0.1 * Math.sin(i * 0.13)) * k, gaze: 0.28 * Math.sin(i * 0.075) * k, tilt: (0.22 * Math.sin(i * 0.05 + 0.5) + 0.12 * grin) * k, lookX: Math.sin(i * 0.1) * 0.7 * k, wide: 0.5 * k * (1 - grin), snarl: 0.7 * grin, lid: 0.35 * grin, ...R(5.4 + (4.5 + tap * 1.6) * arm, 7 - 1 * arm, 5.6 + 7 * arm), fistR: 0.35 * arm, earL: -0.2 * k, earR: 0.15 * Math.sin(i * 0.3) * k }; };
const TOP: V3 = DASH[1], storm = (act: Step[]): Step[] => [S('phase'), ...act, S('calm')], AWAY = -YAW - 1.45;
export const ACTS: Record<string, () => Step[]> = {
  /** За правый столб, к самому краю, прыжком на дальний зубец, рычит оттуда на бурю и возвращается вокруг левого. */
  обход: () => [go(H, [[30, -34], [46, -74], [30, -132], [2, -150]], { face: AWAY }), leap([2, -150, 0], TOP, 1.4, 60, AWAY, YAW + 1.45), stand([TOP[0], TOP[1]], 110, 0, howl, TOP[2]), leap(TOP, [-26, -128, 0], 1.4, 70, 0, 0), go([-26, -128], [[-40, -110], [-50, -70], [-38, -20], [-12, 14], H])],
  стекло: () => [go(H, [[24, 30], [4, 72]], { face: 0.55 }), stand([4, 72], 118, 0.55, glass), go([4, 72], [[-30, 50], [-40, 4], [-14, -30], [16, -18], H], { from: 0.55 })],
  рывок: () => [S('trick')],
  молния: () => [go(H, [[-12, -36], [6, -78]]), S('trick_b', [6, -78]), go([6, -78], [[34, -48], [24, -6], H])],
  барабаны: () => [go(H, [[20, 14], [-4, 34]]), S('trick_c', [-4, 34]), go([-4, 34], [[-24, 6], [-6, -16], H])],
  ураган: () => storm([wing([[0, H[0], H[1], 0], [1.2, -40, -120, 26], [2.6, -112, -500, 46], [4.4, 70, -1000, -10], [5.8, 128, -640, 30], [7, 50, -200, 20], [8, 2, -84, 0]]), S('trick-f2', [2, -84]), wing([[0, 2, -84, 0], [1.3, -40, -20, 12], [2.5, 6, 52, 4], [3.8, 30, 12, 8], [5, H[0], H[1], 0]])]),
  шар: () => storm([wing([[0, H[0], H[1], 0], [1.2, 34, -60, 14], [2.8, -20, -140, 22], [4.4, -54, -50, 14], [5.8, H[0], H[1], 0]]), S('trick_b-f2'), S('happy-f2')]),
  удар: () => storm([wing([[0, H[0], H[1], 0], [1.3, 40, -130, 24], [2.9, 134, -600, 30], [4.5, 60, -1050, -14], [6, -124, -560, 40], [7.2, -44, -130, 24], [8.2, H[0], H[1], 0]]), S('trick_c-f2'), S('idle-f2')]),
};
export const ORDER = [['обход', 'ураган'], ['рывок', 'шар'], ['молния', 'стекло'], ['барабаны', 'удар']]; void project;
