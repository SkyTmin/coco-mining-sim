// Дороги Зенита: куда он идёт и летит в глубину картины между фокусами. Мир: x вправо, y к зрителю, z вверх.
import { flight, print, walk, type Track } from '../engine/roam';
import type { JointPose } from '../engine/old';
import { HOME } from './spots';
import { F2, foreL, foreR, footL, footR, TAU } from './poses';
import { YAW } from './hero';

export interface Step { clip: string; n: number; idle?: number; /** С какого такта сцены начать. */ skip?: number; /** Скорость сцены: 0,5 — вдвое медленнее. */ rate?: number; /** Где стоит. */ at?: [number, number]; /** Дорога: идёт или летит. */ road?: Track; look?: (i: number, n: number) => JointPose }
type P2 = [number, number]; type P4 = [number, number, number, number];
/** Сколько мировых единиц в одной единице тела. */
export const BODY = 3.6 / 1.875;
const STRIDE = 11.5 * BODY, sm = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, memo = new Map<string, Track>();
const keep = (k: string, f: () => Track) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
/** Пешком от a через точки. face — куда лицом встать в конце (0 — как в покое). */
export function go(a: P2, pts: P2[], o: { from?: number; face?: number; speed?: number; look?: Step['look'] } = {}): Step { const road = keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: STRIDE, speed: o.speed ?? 34, turn: 1.45, arm: 26 })); return { clip: 'road', n: road.n, road, look: o.look, at: pts[pts.length - 1] }; }
/** По воздуху: точки [секунда, x, y, z], первая и последняя на полу. */
export function wing(pts: P4[], night = false): Step { const road = keep(JSON.stringify([pts, night]), () => flight(pts, YAW, YAW, night ? 0.8 : 0.5)), e = pts[pts.length - 1]; return { clip: night ? 'road-f2' : 'road', n: road.n, road, at: [e[1], e[2]] }; }
/** Стоит, повернувшись на face, и смотрит: лапы на месте. */
export const stand = (at: P2, n: number, face: number, look: Step['look']): Step => ({ clip: 'road', n, at, look, road: keep(JSON.stringify(['s', at, n, face]), () => { const f = <T>(v: T) => Array.from({ length: n + 1 }, () => v); return { n, x: f(at[0]), y: f(at[1]), z: f(0), h: f(YAW + face), g: f(0), pitch: f(0), bank: f(0), air: false }; }) });

const FEET: [string, P2, number, (x: number, y: number, z: number) => JointPose][] = [['footL', [-2.8, -4.3], 0, footL], ['foreL', [11.6, -4.6], 0.25, foreL], ['footR', [-2.8, 4.3], 0.5, footR], ['foreR', [11.6, 4.6], 0.75, foreR]];
const FLYTURN = 0.42;
/** Поза на дороге в такт i. */
export function roadPose(s: Step, i: number): JointPose {
  const T = s.road!, q = Math.max(0, Math.min(T.n, i)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u, h = f(T.h), t = q / 24, extra = s.look?.(q, T.n) ?? {}, dh = (T.h[Math.min(T.n, k + 5)] - T.h[Math.max(0, k - 1)]) * 4;
  if (T.air) {
    const night = s.clip.endsWith('-f2'), z = f(T.z), up = night ? sm(Math.min(q, T.n - q) / 14) : sm(z / 16), pitch = f(T.pitch), climb = Math.max(0, Math.min(1, 0.45 + pitch * 1.6)), low = 1 - sm(z / 26), beat = Math.max(-1.2 + low * 1.25, Math.sin(t * TAU * (night ? 2 : 2.6)) * (0.35 + 0.6 * climb) * 0.95 + 0.25);
    const o: JointPose = night ? { ...F2, wingBeat: beat * up * 0.6 + low * up * 0.25 } : { wingOpen: up * 1.05, wingBeat: beat * up, jump: 6 * up, tuck: 0.75 * up, point: up, tailCurl: 0.3 * up, fistL: 0.7 * up, fistR: 0.7 * up, crouch: 3.4 * (1 - up) * sm(Math.min(q, T.n - q) / 5) };
    if (s.clip === 'road-fire') { const k0 = sm((q - 96) / 14); o.wingBeat = (o.wingBeat ?? 0) * (1 - k0) + (0.2 + 0.1 * Math.sin(q * 0.5)) * k0; }
    o.yaw = h - YAW + (night ? 0 : FLYTURN * up); o.bodyPitch = (s.clip === 'road-fire' ? (0.16 - pitch * 0.85) * (1 - sm((q - 96) / 14)) - 0.5 * sm((q - 96) / 14) : 0.16 - pitch * 0.85) * up; o.roll = f(T.bank) * up * (1 - low * 0.75); o.gaze = Math.max(-0.5, Math.min(0.5, dh * 0.3)) * up; o.nod = pitch * 0.25 * up; o.tailSway = -Math.max(-0.8, Math.min(0.8, dh * 0.5)); return { ...o, ...extra };
  }
  const w = sm(Math.min(q, T.n - q) / 7), moving = T.g[T.n] > 0 ? w : 0, o: JointPose = { yaw: h - YAW, gait: moving, gaitT: f(T.g), crouch: 0.7 * moving, nod: 0.05 * Math.sin(f(T.g) * TAU * 2) * moving, gaze: Math.max(-0.75, Math.min(0.75, dh * 0.55)), tailSway: -Math.max(-0.7, Math.min(0.7, dh * 0.45)) };
  if (T.g[T.n] > 0) for (const [name, rest, off, put] of FEET) { const p = print(T, q, [rest[0] * BODY, rest[1] * BODY], off), dx = (p[0] - f(T.x)) / BODY, dy = (p[1] - f(T.y)) / BODY, c = Math.cos(h), n = Math.sin(h); Object.assign(o, put(dx * c + dy * n, -dx * n + dy * c, (rest[0] < 0 ? 4.8 : 1.1) + p[2] * 2.8), { ['aim_' + name]: p[3] - h }); }
  return { ...o, ...extra };
}
const H: P2 = [HOME[0], HOME[1]], rise = (i: number, n: number, a = 8) => sm(Math.min(i, n - i) / a);
/** Приметы по дороге: голова вниз с обрыва, нос к стеклу. */
const abyss = (i: number, n: number): JointPose => { const k = rise(i, n, 14), w = sm((i - 26) / 12) * sm((n - 14 - i) / 12); return { nod: 0.7 * k * (1 - w) - 0.35 * w, neckReach: 3 * k * (1 - w), neckUp: 2.4 * w, crouch: 2 * k * (1 - w), wingOpen: 0.28 * k + 0.75 * w, wingBeat: (0.55 + 0.16 * Math.sin(i * 0.5)) * w, gaze: 0.55 * Math.sin(i * 0.085) * k, roar: 0.9 * w * sm(Math.sin((i - 26) * 0.07) * 1.6), tailSway: 0.75 * Math.sin(i * 0.15) * k, tailLift: 0.6 * k }; };
const glass = (i: number, n: number): JointPose => { const k = rise(i, n, 10); return { nod: (0.16 + 0.12 * Math.sin(i * 0.11)) * k, neckReach: 3.4 * k, gaze: (0.35 * Math.sin(i * 0.07)) * k, tilt: 0.32 * Math.sin(i * 0.055 + 0.4) * k, lookX: Math.sin(i * 0.09) * 0.8 * k, wide: 0.6 * k, snarl: 0.35 * k * sm(Math.sin(i * 0.05)) }; };
const S = (clip: string, at: P2 = H): Step => ({ clip, n: 0, at });
/** Настоящий полёт к солнцу: от верхнего края прочь, круг у самого диска, и кометой в стекло. */
const comet = (): Step => ({ clip: 'road-fire', n: 156, at: H, look: (i) => { const k = sm((i - 96) / 14); return { wingSweep: 0.12 * k, roar: 0.9 * sm((i - 118) / 8), snarl: k, neckReach: 1.6 * k, neckUp: -0.6 * k } as JointPose; }, road: keep('comet', () => flight([[0, 30, -210, 130], [1.1, 130, -640, 190], [2.2, 330, -1150, 300], [2.9, 420, -1240, 390], [3.5, 330, -1260, 440], [4.1, 250, -1180, 370], [4.8, 190, -820, 220], [5.6, 60, -330, 90], [6.5, -30, 40, 34]], YAW, YAW, 0.5, [true, true])) });
export const ACTS: Record<string, () => Step[]> = {
  /** За стрелку часов, мимо сферы и обратно. У дальнего края раскрывает крылья над облаками. */
  обход: () => [go(H, [[50, -30], [58, -105], [14, -142]], { face: -YAW - 1.5 }), stand([14, -142], 96, -YAW - 1.5, abyss), go([14, -142], [[-40, -124], [-92, -112], [-117, -74], [-92, -16], [-44, 18], H], { from: -YAW - 1.5 })],
  стекло: () => [go(H, [[28, 34], [6, 92]], { face: 0.7 }), stand([6, 92], 92, 0.7, glass), go([6, 92], [[-44, 74], [-66, 18], [-34, -34], [18, -44], [32, -10], H], { from: 0.7 })],
  облёт: () => [wing([[0, H[0], H[1], 0], [0.35, -8, 0, 3], [1.3, 38, -60, 40], [2.6, 120, -330, 90], [4.2, 60, -900, 190], [5.6, -290, -1180, 190], [6.7, -455, -1080, 130], [7.6, -400, -780, 60], [8.6, -170, -420, 50], [9.7, -64, -80, 34], [10.6, 0, 66, 20], [11.5, 78, 12, 24], [12.4, 48, -66, 16], [13.4, H[0], H[1], 0]])],
  луч: () => [go(H, [[26, -34], [22, -84], [2, -92]]), S('trick', [2, -92]), go([2, -92], [[40, -70], [48, -10], [22, 22], H])],
  зенит: () => [{ clip: 'trick_b', n: 39, at: H }, comet(), { clip: 'trick_b', n: 176, skip: 100, at: H }],
  зеркала: () => [S('trick_c')],
  вихрь: () => [S('phase'), wing([[0, H[0], H[1], 0], [1, 40, -40, 16], [2.4, 60, -230, 30], [4.2, -60, -260, 26], [6, -4, -96, 0]], true), S('trick-f2', [-4, -96]), wing([[0, -4, -96, 0], [1.4, -60, -30, 12], [2.8, -24, 52, 4], [4.4, 46, 30, 8], [6, H[0], H[1], 0]], true), S('calm')],
  тень: () => [S('phase'), S('idle-f2'), { clip: 'trick_b-f2', n: 48, at: H }, { clip: 'trick_b-f2', n: 124, skip: 48, rate: 0.5, at: H }, { clip: 'trick_b-f2', n: 166, skip: 110, at: H }, S('happy-f2'), S('calm')],
  звездопад: () => [S('phase'), wing([[0, H[0], H[1], 0], [1.2, -70, -120, 24], [2.8, -240, -560, 80], [4.6, 60, -860, 130], [6.2, 200, -420, 60], [7.5, 70, -30, 14], [8.7, 20, 56, 4], [10, H[0], H[1], 0]], true), S('trick_c-f2'), S('idle-f2'), S('calm')],
  подглядывает: () => [S('peek')],
  сон: () => [go(H, [[34, -30], [36, -92]]), ...['sleep_in', 'sleep', 'sleep', 'sleep', 'sleep_out'].map((c) => S(c, [36, -92])), go([36, -92], [[66, -60], [44, -4], H])],
  вздрогнул: () => [S('wake_startled')],
};
