// Дороги Шмыга: он скачет, как настоящий тушканчик, — на двух ногах, прыжками разной длины, и крадётся на цыпочках.
// Всё в единицах мира: x вправо, y к зрителю, z вверх. Луг кончается у холмов, холмы и месяц стоят дальше на своих местах.
import { flight, print, walk, type Track } from '../engine/roam';
import { CAM, groundAt, project, ray, ZM, type V3 } from '../engine/all';
import type { JointPose } from '../engine/old';
import { DOWN, f2, flying, footL, footR, L, R, size, TAU, UP } from './poses';
import { YAW } from './hero';
import { DEEP, LUNA, ridge, SPINE } from './world';

export type P2 = [number, number];
type Look = (i: number, n: number) => JointPose;
/** Занятие: skip — с какого такта начать сцену, tag — что при этом делает мир вокруг. */
export interface Step { clip: string; n: number; idle?: number; at?: P2; road?: Track; look?: Look; skip?: number; tag?: string }
/** Сколько единиц мира в единице тела. */
export const BODY = 2.0;
/** Дом в точках экрана и на лугу. */
export const SPOT: P2 = [196, 246];
const G = groundAt(SPOT[0], SPOT[1])!;
export const HOME: P2 = [G[0], G[1]], HOMESCALE = project(G)[3];
const cl = (x: number) => Math.max(0, Math.min(1, x)), sm = (x: number) => { x = cl(x); return x * x * (3 - 2 * x); }, near = (a: number) => a - Math.round(a / TAU) * TAU, memo = new Map<string, Track>(), keep = (k: string, f: () => Track) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
/** Точка мира, которая видна в (sx, sy) и стоит на глубине y. */
export const seen = (sx: number, sy: number, y: number): V3 => { const r = ray(sx, sy), t = (y - CAM[1]) / r[1]; return [CAM[0] + r[0] * t, y, CAM[2] + r[2] * t]; };
/** Точка мира, где герой виден в сдвиге (dx, dy) старых точек от дома и ровно в k раз крупнее, чем дома. */
export const lens = (dx: number, dy: number, k: number): V3 => { const r = ray(SPOT[0] + dx * 1.5, SPOT[1] + dy * (dy < 0 ? 1.14 : 1.35)), c = Math.cos(0.24), s = Math.sin(0.24), t = ZM / (k * HOMESCALE) / (-r[1] * c - r[2] * s); return [CAM[0] + r[0] * t, CAM[1] + r[1] * t, CAM[2] + r[2] * t]; };
/** Холм-кит: спина и бок, куда он запрыгивает. Месяц: сиденье в его изгибе. */
export const BACK = seen(SPINE, ridge(1, SPINE) + 6, DEEP[1]), FLANK = seen(200, ridge(1, 200) + 8, DEEP[1]), SEAT = seen(LUNA.x + 23, LUNA.y + 24, DEEP[3] + 14);

const blank = (n: number): Track => ({ n, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true });
export function go(a: P2, pts: P2[], o: { from?: number; face?: number; speed?: number; look?: Look; tag?: string } = {}): Step { const road = keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: 13 * BODY, speed: o.speed ?? 40, turn: 2.2, arm: 16 })); return { clip: 'road', n: road.n, road, look: o.look, tag: o.tag, at: pts[pts.length - 1] }; }
/** Скачка: каждый прыжок — присел, толкнулся, пролетел дугой, поджал ноги, встал. g: 0 стоит, 1 летит; pitch — доля. */
export function hop(a: P2 | V3, pts: (P2 | V3 | [number, number, number, number])[], o: { from?: number; face?: number; look?: Look; tag?: string; form?: number; rest?: number; turns?: number[] } = {}): Step {
  const road = keep(JSON.stringify(['h', a, pts, o.from, o.face, o.rest]), () => {
    const T = blank(0), put = (x: number, y: number, z: number, h: number, g: number, u: number) => { T.x.push(x); T.y.push(y); T.z.push(z); T.h.push(h); T.g.push(g); T.pitch.push(u); T.bank.push(0); }; let p: V3 = [a[0], a[1], a[2] ?? 0], h = YAW + (o.from ?? 0); const face = YAW + (o.face ?? 0);
    pts.forEach((b, i) => {
      const q: V3 = [b[0], b[1], b[2] ?? 0], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy), far = Math.hypot(d, q[2] - p[2]), hi = b[3] ?? Math.min(46, 7 + d * 0.24), last = i === pts.length - 1, n = Math.round(Math.max(8, Math.min(26, 6.5 + far / 15 + Math.sqrt(hi) * 0.6))), G = i ? 4 : 5; for (let k = 0; k < G; k++) put(...p, h, 0, k / G);
      const nx = last ? null : pts[i + 1], to = h + near((last ? face : d > 1 ? Math.atan2(dy, dx) * 0.4 + 0.6 * (Math.atan2(dy, dx) + near(Math.atan2(nx![1] - q[1], nx![0] - q[0]) - Math.atan2(dy, dx))) : h) - h); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, e = sm(u * 1.5); put(p[0] + dx * u, p[1] + dy * u, p[2] + (q[2] - p[2]) * u + hi * 4 * u * (1 - u), h + (to - h) * e, 1, u); } h = to; p = q;
    });
    for (let k = 0; k <= (o.rest ?? 9); k++) put(...p, h, -1, k / (o.rest ?? 9)); T.n = T.x.length - 1; return T;
  }), e = pts[pts.length - 1]; const f = o.form ? (i: number, n: number) => ({ ...o.look?.(i, n) }) : o.look; return { clip: o.form ? 'road-hop-f2' : 'road-hop', n: road.n, road, look: f, tag: o.tag, at: [e[0], e[1]] };
}
export const stand = (at: P2, n: number, face: number, look?: Look, z = 0, tag?: string, clip = 'road'): Step => ({ clip, n, at, look, tag, road: keep(JSON.stringify(['s', at, n, face, z]), () => { const f = (v: number) => Array.from({ length: n + 1 }, () => v); return { n, x: f(at[0]), y: f(at[1]), z: f(z), h: f(YAW + face), g: f(0), pitch: f(0), bank: f(0), air: z !== 0 }; }) });
type P4 = [number, number, number, number];
export const wing = (pts: P4[], h0 = 0, h1 = 0, tag?: string): Step => { const road = keep(JSON.stringify(['w', pts, h0, h1]), () => flight(pts, YAW + h0, YAW + h1, 0.7)), e = pts[pts.length - 1]; return { clip: 'road-fly', n: road.n, road, tag, at: [e[1], e[2]] }; };

const FEET: [string, P2, number, (x: number, y: number, z: number) => JointPose][] = [['footL', [-2.6, -4], 0, footL], ['footR', [-2.6, 4], 0.5, footR]];
/** Поза на дороге в такт i. */
export function roadPose(s: Step, i: number): JointPose {
  const T = s.road!, q = Math.max(0, Math.min(T.n, i)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u, h = f(T.h), extra = s.look?.(q, T.n) ?? {}, a = Math.max(0, k - 1), b = Math.min(T.n, k + 5), dh = (T.h[b] - T.h[a]) * 4, yaw = h - YAW;
  if (s.clip.startsWith('road-hop')) {
    const two = s.clip.endsWith('f2'), g = T.g[k], p = Math.min(1, T.pitch[k]), first = k < 5; let o: JointPose;
    if (g === 1) { const up = 1 - 2 * p, tk = Math.sin(Math.PI * p); o = { yaw, own: 1, tuck: 0.85 * tk, pitch: 0.26 * up, point: 0.5 * sm(1 - p * 3), ...size(1 - 0.06 * up * up, 1 + 0.07 * up * up), earL: 0.35 * up - 0.25 * tk, earR: 0.3 * up - 0.2 * tk, tailCurl: -0.25 * tk, tailSway: 0.35 * Math.sin(k * 0.9), capeLift: 2.4 * tk, smile: 0.7, nod: -0.12 * up, ...R(4.8 + 2 * tk, 6.4 + 1.6 * tk, 6.6 + 3.5 * tk) }; if (two) Object.assign(o, { umbZ: 50 + 4 * tk, sheepZ: 7 * tk }); }
    else { const c = g < 0 ? Math.exp(-p * 5) * Math.cos(p * 7) : first ? Math.sin(Math.PI * 0.5 * Math.min(1, p * 1.4)) : 1 - 0.35 * Math.abs(p * 2 - 1); o = { yaw, own: 1, crouch: 3 * c, ...size(1 + 0.1 * c, 1 - 0.1 * c), earL: 0.45 * c, earR: 0.4 * c, smile: 0.6, lean: 0.5 * c, ...R(4.8 - 1.5 * c, 6.4, 6.6 - 1.5 * c) }; if (two) o.umbZ = 50 - 1.5 * c; }
    return two ? f2({ ...o, ...extra }) : { ...o, ...extra };
  }
  if (s.clip === 'road-fly') {
    const up = sm(Math.min(q, T.n - q) / 12), v = Math.hypot(T.x[b] - T.x[a], T.y[b] - T.y[a], T.z[b] - T.z[a]) / (b - a) * 24, fast = sm(v / 300) * up, kick = Math.sin(q * 0.55), land = s.road!.g[0];
    return flying({ yaw, own: 1, pitch: 0.55 * fast + 0.12 * fast * kick * 0.4 - f(T.pitch) * 0.35 * up, roll: f(T.bank) * 0.7 * up, umbF: 0.3 + 0.35 * fast, gaze: Math.max(-0.5, Math.min(0.5, dh * 0.3)), nod: -0.3 * fast, tailSway: 0.3 * kick - Math.max(-0.6, Math.min(0.6, dh * 0.3)), capeLift: 2.6 * fast, mouth: 0.4 + 0.2 * kick, earL: -0.2 - 0.4 * fast, earR: -0.2 - 0.35 * fast, drift: 0.5 * Math.sin(q * 0.2) * up, ...footL(2 + 2 * kick, -3, 2 + 0.7 * kick), ...footR(2 - 2 * kick, 4, 2 - 0.7 * kick), noShadow: 0, sheepZ: 3 + 2 * Math.sin(q * 0.3), sheepR: -2 * fast + land, ...extra });
  }
  const go = T.g[T.n] > 0, w = go ? sm(Math.min(q, T.n - q) / 7) : 0, g = f(T.g) * TAU, o: JointPose = { yaw, crouch: (1.7 + 0.8 * Math.cos(g * 2)) * w, lean: 0.7 * w, drift: 0.7 * Math.sin(g + 0.5) * w, nod: (0.08 + 0.05 * Math.sin(g * 2)) * w, gaze: Math.max(-0.7, Math.min(0.7, dh * 0.5)), earL: (-0.25 + 0.15 * Math.sin(g)) * w, earR: (-0.25 - 0.15 * Math.sin(g)) * w, tailSway: 0.3 * Math.sin(g) * w - Math.max(-0.5, Math.min(0.5, dh * 0.4)), smile: 0.6 * w, lid: 0.25 * w };
  if (go) {
    for (const [name, rest, off, put] of FEET) { const p = print(T, q, [rest[0] * BODY, rest[1] * BODY], off), dx = (p[0] - f(T.x)) / BODY, dy = (p[1] - f(T.y)) / BODY, c = Math.cos(h), n = Math.sin(h); Object.assign(o, put(dx * c + dy * n, -dx * n + dy * c, 1.5 + p[2] * 4), { ['aim_' + name]: p[3] - h, own: 1 }); }
    Object.assign(o, R(6.5 + 1.2 * Math.sin(g) * w, 5 + 1.4 * (1 - w), 6.6 + 4 * w + 0.8 * Math.cos(g) * w)); // крадётся: лапка поднята к груди и покачивается
  }
  return { ...o, ...extra };
}

const H = HOME, rise = (i: number, n: number, a = 8) => sm(Math.min(i, n - i) / a), S = (clip: string, at: P2 = H, o: Partial<Step> = {}): Step => ({ clip, n: 0, at, ...o }), ramp = (i: number, a: number, b: number) => sm((i - a) / (b - a));
// ——— кража звезды ———
/** Такты кражи: зацепил, потянул, нитка лопнула. */
export const STEAL = { hook: 58, snap: 78, n: 104 };
const HIDE: P2 = [83, -86];
const creep: Look = (i, n) => { const k = ramp(i, n * 0.5, n * 0.66); return { ...(k > 0 ? { crouch: 3.6 * k + 1.2 * (1 - k) } : {}), smile: 0.9, lid: 0.3 }; };
const steal: Look = (i) => {
  const eyes = ramp(i, 4, 12) * (1 - ramp(i, 26, 30)), up = ramp(i, 36, 54) * (1 - ramp(i, STEAL.snap - 2, STEAL.snap + 5)), pull = ramp(i, STEAL.hook, STEAL.snap), got = i >= STEAL.snap + 7 ? 1 : 0, tee = got * rise(i - STEAL.snap - 4, 22, 5), sway = Math.sin(i * 0.5) * (i > STEAL.hook && i < STEAL.snap ? 0.5 : 0);
  return { crouch: 3.6 * (1 - eyes) * (1 - 0.85 * up) + 2.2 * pull * up, nod: 0.18 * (1 - eyes) - 0.42 * up, gaze: 0.35 * Math.sin((i - 12) * 0.35) * eyes, lookX: Math.sin((i - 12) * 0.35) * eyes, lookY: 0.9 * up, earL: -0.35 + 0.55 * up + 0.2 * tee * Math.sin(i), earR: -0.35 + 0.5 * up - 0.2 * tee * Math.sin(i), smile: 1, mouth: 0.4 * up, drift: sway, lift: 3.2 * eyes + 1.6 * up * (1 - pull),
    ...(up > 0.02 ? { umbInR: 1, ...R(3 + 1.2 * (1 - up), 10 - 2 * (1 - up), 8 + 16 * up - 5 * pull * up), ...DOWN, umbSlide: 13 } : {}), ...(got ? { loot: 1, ...R(7.5, 2.5, 9.5), blink: tee > 0.4 ? 1 : 0, lift: 0.3 * tee * Math.sin(i * 1.5) } : {}) };
};
const carry: Look = () => ({ loot: 1, ...R(7.5, 2.5, 9.5) });
/** У стекла: показал добычу, спрятал звезду в мешочек, прижал палец к губам. */
const brag: Look = (i, n) => {
  const k = rise(i, n, 10), show = ramp(i, 10, 20) * (1 - ramp(i, 46, 54)), dip = ramp(i, 50, 60) * (1 - ramp(i, 72, 80)), shh = ramp(i, 78, 88) * (1 - ramp(i, n - 14, n - 4)), loot = 1 - ramp(i, 58, 66), wob = Math.sin(i * 0.35);
  return { loot: loot > 0.02 ? loot : 0, lean: 0.8 * k, crouch: 0.8 * k, gaze: 0.22 * k + 0.1 * wob * show, tilt: (0.12 * wob * show - 0.1 * shh) * k, nod: 0.06 * k + 0.24 * dip, lookY: -0.7 * dip, smile: 1, wide: 0.4 * show, lid: 0.4 * shh, cheek: 0.6 * (show + shh), mouth: 0.4 * show, sand: dip, earL: -0.3 * k + 0.1 * wob, earR: -0.3 * k - 0.1 * wob,
    ...R(7.5 + 1.8 * show - 3.9 * dip + 2.6 * shh, 2.5 + 2.4 * show + 4.3 * dip - 1.7 * shh, 9.5 + 2.6 * show - 3 * dip + 6.6 * shh) };
};
// ——— кит ———
/** Такты батута: три прыжка на спине, на третьем кит просыпается и пускает фонтан. */
export const WHALE = { hits: [16, 38, 64], wake: 40, blow: 80, n: 116 };
const bounce = (): Step => {
  const road = keep('bounce', () => { const T = blank(WHALE.n), H0 = WHALE.hits, arc = [[3, 16, 24], [22, 38, 36], [44, 64, 56]]; for (let i = 0; i <= WHALE.n; i++) { let z = -dipAt(i) * 1.1, g = 0, u = 0; for (const [a, b, hi] of arc) if (i >= a && i < b) { u = (i - a) / (b - a); z = hi * 4 * u * (1 - u); g = 1; } if (i >= WHALE.blow) { const t = i - WHALE.blow; g = 2; u = t; z = t < 22 ? 26 * sm(t / 9) + 3 * Math.sin(t * 0.8) : 26 + (t - 22) ** 2 * 2.6; } T.x.push(BACK[0]); T.y.push(BACK[1]); T.z.push(BACK[2] + z); T.h.push(YAW + (i < 38 ? 0.1 : 0)); T.g.push(g); T.pitch.push(u); T.bank.push(0); } void H0; return T; });
  return { clip: 'road', n: road.n, road, tag: 'кит', at: H, look: (i) => {
    const k = Math.min(WHALE.n, Math.round(i)), g = road.g[k], u = road.pitch[k], d = dipAt(i) / 20, salto = i >= 44 && i < 64 ? sm((u - 0.12) / 0.76) * TAU : 0; if (g === 1) return { own: 1, pitch: salto, tuck: salto > 0 && salto < 6 ? 1 : 0.5 * Math.sin(Math.PI * u), earL: 0.4 * (1 - 2 * u), earR: 0.4 * (1 - 2 * u), ...L(3, -10.5, 18), ...R(3, 11, 20), ...UP, smile: 1, mouth: 0.6, capeLift: 2.4, twist: i >= 21 && i < 38 ? sm((u - 0.1) / 0.8) * TAU : 0 };
    if (g === 2) return { own: 1, lift: 1, drift: Math.sin(i * 0.9), roll: 0.12 * Math.sin(i * 0.9), ...L(3, -10.5, 19), ...R(3, 11, 19), ...UP, umbOpen: ramp(i, 98, 104), wide: 1, mouth: 0.8, earL: -0.5, earR: -0.5, point: 0.8, ...footL(2 + 2 * Math.sin(i), -3.4, 2), ...footR(2 - 2 * Math.sin(i), 4, 2), capeLift: 3 };
    const wait = i > 68 && i < WHALE.blow ? 1 : 0; return { own: 1, crouch: 3.4 * d, ...size(1 + 0.12 * d, 1 - 0.12 * d), smile: wait ? 0 : 1, wide: 0.8 * wait, lookY: -0.8 * wait, nod: 0.25 * wait, drift: wait * Math.sin(i * 1.6) * 0.8, earL: 0.4 * d - 0.4 * wait, earR: 0.4 * d - 0.4 * wait };
  } };
};
/** На сколько точек прогнулась спина кита. */
export function dipAt(i: number): number { let d = 0; WHALE.hits.forEach((h, n) => { const t = i - h; if (t >= 0 && t < 26) d += [13, 17, 20][n] * Math.exp(-t * 0.2) * Math.cos(t * 0.72 - 0.5) * sm((t + 1) / 2); }); if (i >= WHALE.blow - 10 && i < WHALE.blow + 24) d -= 12 * ramp(i, WHALE.blow - 10, WHALE.blow) * (1 - ramp(i, WHALE.blow, WHALE.blow + 22)); return d; }
// ——— месяц ———
export const MOONSIT = 96;
const sit: Look = (i, n) => { const k = rise(i, n, 8), pat = ramp(i, 24, 32) * (1 - ramp(i, 58, 66)), up = Math.max(0, Math.sin(i * 0.55)) * pat; return flying({ yaw: undefined as never, jump: 0, own: 1, crouch: 1.2 * k, noShadow: 0, point: 0.2, gaze: -0.5 * pat + 0.3 * ramp(i, 66, 74), lookX: -0.6 * pat, ...L(6 + 1.5 * up, -9 - 1.5 * up, 9 + 2 * up), smile: 1, blink: i > 40 && i < 56 ? 1 : 0, tilt: -0.14 * pat, mouth: 0.4 * ramp(i, 66, 72), earL: 0.2 * pat, earR: 0.2 * pat, sheepZ: 6, sheepR: -5 }); };
const strip = (l: Look): Look => (i, n) => { const o = l(i, n); delete o.yaw; return o; };

const T0 = lens(0, -10, 1), T1 = lens(-12, 34, 1.37), A = (sx: number, sy: number, y: number, t: number): P4 => [t, ...seen(sx, sy, y)], at3 = (t: number, p: V3): P4 => [t, ...p];
const VANISH: P2 = [-36, -58], FENCE: P2 = [-44, -44], NEAR: P2 = [2, 46], GLASS: P2 = [6, 62];
export const ACTS: Record<string, () => Step[]> = {
  /** Скачет вглубь, прячется там за зонтом, исчезает; следы бегут через всё одеяло к стеклу. */
  невидимка: () => [hop(H, [[-18, -14], VANISH]), S('trick', VANISH, { tag: 'следы' })],
  песок: () => [hop(H, [NEAR]), S('trick_b', NEAR, { tag: 'веки' })],
  /** Крадётся за гору подушек: видны одни уши. Крючком зонта снимает звезду с нитки и скачет хвастаться к стеклу. */
  прятки: () => [go(H, [[14, -30], [30, -76], [58, -88], HIDE], { face: 0, look: creep, speed: 46 }), stand(HIDE, STEAL.n, 0, steal, 0, 'кража'), hop(HIDE, [[34, -82], [-10, -50], [-4, 6], GLASS], { look: carry, tag: 'несёт' }), stand(GLASS, 122, 0, brag, 0, 'несёт'), hop(GLASS, [[-16, 40], H], { tag: 'вешает' })],
  /** Скачками с кровати на дальний холм. Холм оказывается китом: батут, фонтан и полёт обратно на зонте. */
  кит: () => [hop(H, [[12, -20], [18, -72], [...FLANK, 34] as never, [...BACK, 20] as never], { face: 0.1, tag: 'кит спит' }), bounce(), S('show', H, { tag: 'кит засыпает' })],
  барашки: () => [S('phase'), hop(H, [[-26, -8], FENCE], { form: 1 }), S('trick-f2', FENCE), hop(FENCE, [[-28, -4], H], { form: 1 }), S('calm')],
  /** На зонте за холмы, мимо кита, вокруг месяца, посидеть на нём и обратно — носом в стекло. */
  полёт: () => [S('phase'), S('idle-f2'), S('trick_b-f2', H, { n: 32 }), wing([at3(0, T0), A(238, 196, -90, 1), A(322, 158, -230, 2.2), A(246, 160, -390, 3.4), A(190, 118, -440, 4.3), A(116, 78, -590, 5.3), A(56, 84, -610, 6.1), A(66, 128, -570, 6.9), A(122, 116, -520, 7.6), at3(8.5, SEAT)], 0, 0, 'к месяцу'), stand([SEAT[0], SEAT[1]], MOONSIT, 0, strip(sit), SEAT[2], 'месяц', 'road-fly'), wing([at3(0, SEAT), A(150, 88, -440, 0.8), A(224, 176, -150, 1.7), at3(2.3, T1)], 0, 0, 'с месяца'), S('trick_b-f2', H, { skip: 126, n: 138 }), S('calm')],
};
export const ORDER = [['невидимка', 'барашки'], ['прятки', 'полёт'], ['кит', 'песок']];
