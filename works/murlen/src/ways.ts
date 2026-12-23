// Дороги Мурлена: ходит по сцене щегольским шагом, качается на трапеции из глубины к самому стеклу, парит в кольце карт.
// Всё в единицах мира: x вправо, y к зрителю, z вверх. Сцена тянется от стекла (y около 90) до занавеса (y −330).
import { flight, print, walk, type Track } from '../engine/roam';
import { CAM, groundAt, project, ray, type V3 } from '../engine/all';
import { reach, type JointPose } from '../engine/old';
import { YAW } from './hero';
import { f2 } from './poses';
import { HOME as PIX } from './world';

export type P2 = [number, number];
type Look = (i: number, n: number) => JointPose;
/** Сцена занятия: skip — с какого такта начать, tag — что в это время делают вещи вокруг. */
export interface Step { clip: string; n: number; idle?: number; at?: P2; road?: Track; look?: Look; skip?: number; tag?: string }
/** Единиц мира в единице тела. */
export const BODY = 1.46;
const TAU = Math.PI * 2, G = groundAt(PIX[0], PIX[1])!;
export const H: P2 = [G[0], G[1]], HOMESCALE = project(G)[3];
const cl = (x: number) => Math.max(0, Math.min(1, x)), sm = (x: number) => { x = cl(x); return x * x * (3 - 2 * x); }, near = (a: number) => a - Math.round(a / TAU) * TAU, ramp = (i: number, a: number, b: number) => sm((i - a) / (b - a)), rise = (i: number, n: number, a = 8) => sm(Math.min(i, n - i) / a);
const memo = new Map<string, Track>(), keep = (k: string, f: () => Track) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
/** Точка мира, которая видна в (sx, sy) и стоит на глубине y. */
export const seen = (sx: number, sy: number, y: number): V3 => { const r = ray(sx, sy), t = (y - CAM[1]) / r[1]; return [CAM[0] + r[0] * t, y, CAM[2] + r[2] * t]; };
// лапы называем по его сторонам: левая с палочкой, правая у цилиндра
const L = (x: number, y: number, z: number) => reach('handL', [x, y, z]), R = (x: number, y: number, z: number) => reach('handR', [x, y, z]), footL = (x: number, y: number, z: number) => reach('footL', [x, y, z]), footR = (x: number, y: number, z: number) => reach('footR', [x, y, z]);

const blank = (): Track => ({ n: 0, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true });
const put = (T: Track, x: number, y: number, z: number, h: number, g: number, u: number) => { T.x.push(x); T.y.push(y); T.z.push(z); T.h.push(h); T.g.push(g); T.pitch.push(u); T.bank.push(0); T.n = T.x.length - 1; };
/** Пешком. face, from — куда лицом в конце и в начале, считая от обычной стойки. */
export const go = (a: P2, pts: P2[], o: { from?: number; face?: number; speed?: number; look?: Look; tag?: string } = {}): Step => { const road = keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: 27 * BODY, speed: o.speed ?? 66, turn: 2.6, arm: 14 })); return { clip: 'road', n: road.n, road, look: o.look, tag: o.tag, at: pts[pts.length - 1] }; };
export const stand = (at: P2, n: number, face: number, look?: Look, tag?: string): Step => ({ clip: 'road', n, at, look, tag, road: keep(JSON.stringify(['s', at, n, face]), () => { const T = blank(); for (let i = 0; i <= n; i++) put(T, at[0], at[1], 0, YAW + face, 0, 0); T.air = false; return T; }) });
/** Прыжками: g 0 — присел, 1 — летит, −1 — приземлился. */
export const hop = (a: V3, pts: [number, number, number, number, number][], o: { from?: number; face?: number; look?: Look; tag?: string; rest?: number; crouch?: number } = {}): Step => { const road = keep(JSON.stringify(['h', a, pts, o.from, o.face, o.rest, o.crouch]), () => { const T = blank(); let p = a, h = YAW + (o.from ?? 0); pts.forEach((q, i) => { const last = i === pts.length - 1, to = last ? h + near(YAW + (o.face ?? 0) - h) : h + near(Math.atan2(q[1] - p[1], q[0] - p[0]) - h), C = o.crouch ?? 6, n = q[4]; for (let k = 0; k < C; k++) put(T, ...p, h, 0, k / C); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; put(T, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u + q[3] * 4 * u * (1 - u), h + (to - h) * sm(u * 1.5), 1, u); } p = [q[0], q[1], q[2]]; h = to; }); const r = o.rest ?? 9; for (let k = 0; k <= r; k++) put(T, ...p, h, -1, k / r); return T; }), e = pts[pts.length - 1]; return { clip: 'road-hop', n: road.n, road, look: o.look, tag: o.tag, at: [e[0], e[1]] }; };
type P4 = [number, number, number, number];
export const wing = (pts: P4[], h0 = 0, h1 = 0, tag?: string, look?: Look): Step => { const road = keep(JSON.stringify(['w', pts, h0, h1]), () => flight(pts, YAW + h0, YAW + h1, 0.8)), e = pts[pts.length - 1]; return { clip: 'road-fly', n: road.n, road, tag, look, at: [e[1], e[2]] }; };

const FEET: [string, P2, number, (x: number, y: number, z: number) => JointPose][] = [['footL', [2, -6.2], 0, footL], ['footR', [2, 6.2], 0.5, footR]];
/** Поза на дороге в такт i. */
export function roadPose(s: Step, i: number): JointPose {
  const T = s.road!, q = Math.max(0, Math.min(T.n, i)), k = Math.floor(q), u = q - k, f = (a: number[]) => a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * u, h = f(T.h), yaw = h - YAW, extra = s.look?.(q, T.n) ?? {}, a = Math.max(0, k - 1), b = Math.min(T.n, k + 5), dh = (T.h[b] - T.h[a]) * 4;
  if (s.clip === 'road-hop') {
    const g = T.g[k], p = T.pitch[k]; if (g === 1) { const up = 1 - 2 * p, tk = Math.sin(Math.PI * p); return { yaw, own: 1, tuck: 0.4 * tk, pitch: 0.22 * up, cape: 0.7 * tk, ear: 0.3 * up, tailUp: 0.4 * tk, smile: 0.7, ...L(8, -22, 52 + 10 * tk), ...R(8, 22, 52 + 10 * tk), ...extra }; }
    const c = g < 0 ? Math.exp(-p * 4) * Math.cos(p * 6) : Math.sin(Math.PI * 0.5 * Math.min(1, p * 1.3)); return { yaw, own: 1, squat: 6 * c, pitch: 0.12 * c, ear: 0.25 * c, smile: 0.6, ...extra };
  }
  if (s.clip === 'road-fly') {
    const up = sm(Math.min(q, T.n - q) / 14), v = Math.hypot(T.x[b] - T.x[a], T.y[b] - T.y[a], T.z[b] - T.z[a]) / (b - a) * 24, fast = sm(v / 260) * up, w = Math.sin(q * 0.13);
    return f2({ yaw, own: 1, sky: 1, jump: 18, crossLegs: 1, pitch: 0.2 * fast - f(T.pitch) * 0.2 * up, roll: f(T.bank) * 0.6 * up, ...L(8 - 2 * fast, -27 - 1.5 * w, 77 - 6 * fast), ...R(8 - 2 * fast, 24 + 1.5 * w, 77 - 6 * fast), cape: 0.9, capeBack: -5 * fast, smile: 0.9, hatLift: 8 + w, palmL: -0.4, palmR: -0.4, gaze: Math.max(-0.5, Math.min(0.5, dh * 0.4)), ...extra });
  }
  const walks = T.g[T.n] > 0, w = walks ? sm(Math.min(q, T.n - q) / 7) : 0, g = f(T.g) * TAU, sw = Math.sin(g), o: JointPose = { yaw, own: 1, squat: (1.4 + 1.1 * Math.cos(g * 2)) * w, roll: 0.05 * sw * w, twist: 0.1 * sw * w, pitch: 0.07 * w, nod: (0.04 * Math.sin(g * 2) - 0.05) * w, gaze: Math.max(-0.6, Math.min(0.6, dh * 0.5)), tailSway: -0.35 * sw * w, tailUp: 0.35 * w, smile: 0.5, cape: 0.35 * w, capeBack: -4 * w, ear: 0.06 * Math.sin(g * 2) * w };
  if (walks) { for (const [name, rest, off, set] of FEET) { const p = print(T, q, [rest[0] * BODY, rest[1] * BODY], off), dx = (p[0] - f(T.x)) / BODY, dy = (p[1] - f(T.y)) / BODY, c = Math.cos(h), n = Math.sin(h); Object.assign(o, set(dx * c + dy * n, -dx * n + dy * c, p[2] * 5), { ['aim_' + name]: p[3] - h }); } Object.assign(o, L(8.4 + 6 * sw * w, -14 - w, 31.5 + 2.5 * Math.abs(sw) * w), R(7.4 - 6 * sw * w, 12.6 + 2 * w, 33.4 + 2 * Math.abs(sw) * w)); }
  return { ...o, ...extra };
}

const S = (clip: string, at: P2 = H, o: Partial<Step> = {}): Step => ({ clip, n: 0, at, ...o });
// ——— трапеция ———
/** Подвес высоко под куполом: внизу перекладина ходит почти по прямой, из глубины к стеклу и обратно. */
export const BAR = { x: 0, y: -92, z: 44, rope: 900, half: 21 };
const SIT = 35, seatOf = (y: number): V3 => [BAR.x, y, BAR.z + (y - BAR.y) ** 2 / (2 * BAR.rope)];
/** Качание: [с какого такта, где перекладина]. Каждый мах дальше прежнего; на третьем он у самого стекла. */
const SWING: [number, number][] = [[0, -92], [16, -112], [44, -48], [76, -158], [110, 10], [146, -236], [184, 88], [196, 91], [236, -262], [266, -96]];
const swingY = (i: number): number => { let k = 0; while (k < SWING.length - 2 && i > SWING[k + 1][0]) k++; const [a, p] = SWING[k], [b, q] = SWING[k + 1], u = cl((i - a) / (b - a)); return k === SWING.length - 2 ? p + (q - p) * (1 - Math.cos(u * Math.PI / 2)) : p + (q - p) * (0.5 - 0.5 * Math.cos(Math.PI * u)); };
const RIDE = 266;
const ride = (): Step => { const road = keep('ride', () => { const T = blank(); for (let i = 0; i <= RIDE; i++) { const p = seatOf(swingY(i)); put(T, p[0], p[1], p[2] - SIT, Math.PI / 2, 0, 0); } return T; }); return { clip: 'road', n: RIDE, road, tag: 'трапеция', at: H, look: (i) => {
  const y = swingY(i), v = (swingY(i + 1.5) - swingY(i - 1.5)) / 3, kick = Math.max(-1, Math.min(1, v / 7)), out = cl((y + 60) / 150), glass = ramp(i, 172, 184) * (1 - ramp(i, 196, 206)), tilt = -(y - BAR.y) / BAR.rope * 28, k = rise(i, RIDE * 2, 10);
  return { sky: 1, wandHidden: 1, fist: 1, squat: 0, pitch: (-0.3 * kick - 0.12 * out) * k + 0.3 * glass, nod: 0.12 * kick - 0.12 * glass, ear: -0.35 * kick + 0.4 * glass, smile: 1, mouth: 0.35 + 0.65 * glass, cape: 0.5, capeBack: -7 * kick, tailSway: 0.2 * Math.sin(i * 0.2), tailLift: 8, tailUp: 0.5, hatLift: 2.5 * Math.max(0, -kick) + 1.5 * glass,
    ...L(tilt + 0.5, -14.4, 55), ...R(tilt + 0.5, 14.4, 55), ...footL(17 + 9 * Math.max(0, kick) - 9 * Math.max(0, -kick), -5.4 - 3 * glass, 11 + 13 * Math.max(0, kick) - 3 * Math.max(0, -kick) + 7 * glass), ...footR(17 + 9 * Math.max(0, kick) - 9 * Math.max(0, -kick), 5.4 + 3 * glass, 11 + 13 * Math.max(0, kick) - 3 * Math.max(0, -kick) + 7 * glass) };
} }; };
/** Где перекладина в эту сцену: [y, на сколько поднята под купол]. */
export function barAt(tag: string | undefined, i: number, n: number): [number, number] | null {
  if (tag === 'зовёт') return [BAR.y, 330 * (1 - ramp(i, 18, 40)) + 10 * Math.sin(Math.max(0, i - 40) * 0.5) * Math.exp(-Math.max(0, i - 40) * 0.12) * (i > 40 ? 1 : 0)]; if (tag === 'к трапеции') return [BAR.y, 0];
  if (tag === 'трапеция') return [swingY(i), 0]; if (tag === 'соскок') return [BAR.y + (swingY(RIDE) - BAR.y) - 130 * Math.sin(i * 0.09) * Math.exp(-i * 0.012), 330 * ramp(i, 16, n - 2)]; return null;
}
const LEAP: V3 = (() => { const p = seatOf(swingY(RIDE)); return [p[0], p[1], p[2] - SIT] as V3; })();
const salto: Look = (i) => { const k = Math.round(i), u = (k - 0) / 24; if (u > 1) return { yaw: undefined as never, ...(k < 31 ? { ...L(8, -25, 60), ...R(8, 25, 60) } : {}) }; const s = sm((u - 0.2) / 0.7); return { pitch: s * TAU, tuck: 0.9 * Math.sin(Math.PI * cl((u - 0.1) / 0.85)), wandHidden: k < 20 ? 1 : 0, ...(u > 0.18 && u < 0.88 ? { ...L(10, -13, 34), ...R(10, 13, 34) } : { ...L(8, -25, 62), ...R(8, 25, 62) }), sky: 1, mouth: 0.6, smile: 1 }; };
const strip = (l: Look): Look => (i, n) => { const o = l(i, n); delete o.yaw; return o; };

// ——— места ———
export const GLASS: P2 = [-4, 66], FAR: P2 = [-86, -214];
const call: Look = (i, n) => { const k = ramp(i, 4, 14) * (1 - ramp(i, n - 10, n)); return { ...L(12, -17 + 3 * Math.sin(i * 0.5) * k, 34 + 34 * k), nod: -0.3 * k, gaze: 0.12 * k, ear: 0.35 * k, smile: 0.6 + 0.4 * k, twist: 0.1 * k, tailUp: 0.4 * k }; };
const wave: Look = (i, n) => { const k = rise(i, n, 9), w = Math.sin(i * 0.55); return { wandHidden: 1, ...R(7, 24 + 5 * w * k, 40 + 34 * k), ...L(9, -15, 32), palmR: 0.3 * k, tilt: 0.12 * k, smile: 1, mouth: 0.4 * k, ear: 0.3 * k + 0.1 * w, tailWag: k, squat: 1.5 * Math.abs(w) * k }; };
const peep: Look = (i, n) => { const k = i / n, fly = (k * 5) % 1; return { gone: 1, hatOff: 1, hatRun: 1, form: 1, wandHidden: 1, hatLean: 0.16 * Math.sin(k * 11), hatRoll: 0.14 * Math.cos(k * 9), hatSquash: 0, earsUp: ramp(i, 4, 14) * (1 - ramp(i, n - 12, n - 3)), smile: fly * 0 }; };
const run: Look = (i, n) => { const o = peep(i, n); return { ...o, own: 1 }; };
/** Кольцо карт крутится без рывка: круг из дюжины карт повторяет сам себя через треть оборота. */
const RINGS = (n: number, a: number, b: number): Look => { const m = Math.max(0, Math.round((n * 0.085 - (b - a) * 0.085) / (TAU / 3))); return (i) => ({ ring: a + ((b - a) * i) / n, ringTurn: ((TAU / 3) * m * i) / n }); };
const ring = (st: Step, a: number, b: number): Step => { const own = RINGS(st.n, a, b), T = st.road!, i0 = 176, y0 = T.h[i0] - YAW; return { ...st, look: (i, n) => ({ ...own(i, n), ...(i > i0 ? { yaw: near(y0) * (1 - ramp(i, i0, i0 + 26)), roll: 0.12 * Math.sin((i - i0) * 0.06) * rise(i - i0, n - i0), gaze: 0.25 * Math.sin((i - i0) * 0.05) * rise(i - i0, n - i0), smile: 1 } : {}) }) }; };

const A = (sx: number, sy: number, y: number, t: number): P4 => [t, ...seen(sx, sy, y)];
export const ACTS: Record<string, () => Step[]> = {
  /** Выходит к самому стеклу; голуби улетают в глубину, к окну с луной, и возвращаются в цилиндр. */
  голуби: () => [go(H, [[-2, 34], GLASS]), S('trick', GLASS), go(GLASS, [[20, 30], H])],
  /** Входит в карту у рампы, выходит крошечным из второй карты у занавеса, машет и возвращается тем же путём. */
  дверь: () => [S('trick_b', H, { n: 106, tag: 'две двери' }), S('trick_b', FAR, { skip: 106, n: 24, tag: 'там' }), stand(FAR, 62, 0, wave, 'там'), S('trick_b', FAR, { skip: 82, n: 20, tag: 'там' }), S('trick_b', H, { skip: 106, tag: 'обратно' })],
  /** Лунный двойник парит в кольце карт: за сундук, мимо луны, вокруг мачты и к самому стеклу. */
  левитация: () => [S('phase'), S('idle-f2'), S('trick-f2', H, { n: 34 }), ring(wing([[0, H[0], H[1], 0], A(226, 262, -110, 1.5), A(226, 176, -250, 2.9), A(158, 148, -300, 4.2), A(74, 158, -285, 5.4), A(48, 236, -160, 6.7), A(122, 356, 24, 8.3), A(160, 398, 62, 9.4), [10.8, H[0], H[1], 0]]), 34, 90), S('trick-f2', H, { skip: 90 }), S('calm')],
  /** Плащ, облако — и цилиндр удирает сам: за тумбу, вдоль занавеса и обратно к стеклу. Там кот из него и вылезает. */
  исчезновение: () => [S('phase'), S('idle-f2'), S('trick_b-f2', H, { n: 66 }), hop([H[0], H[1], 0], [[44, -66, 0, 14, 11], [84, -160, 0, 16, 12], [74, -236, 0, 16, 11], [22, -262, 0, 13, 11], [-34, -236, 0, 15, 11], [-52, -166, 0, 17, 12], [-38, -84, 0, 17, 12], [-20, -10, 0, 17, 12], [GLASS[0], 40, 0, 15, 11]], { look: run, tag: 'цилиндр', crouch: 3, rest: 6 }), S('trick_b-f2', [GLASS[0], 40], { skip: 66 }), S('happy-f2', [GLASS[0], 40]), wing([[0, GLASS[0], 40, 0], [0.7, -4, 20, 7], [1.5, H[0], H[1], 0]], 0, 0, 'плывёт', () => ({ yaw: 0, crossLegs: 0, jump: 0, ...L(9, -23, 50), ...R(9, 23, 50), palmL: 0, palmR: 0, hatLift: 6 })), S('calm')],
  /** Подзывает палочкой трапецию и качается на ней от занавеса до самого стекла. */
  трапеция: () => [stand(H, 50, 0, call, 'зовёт'), go(H, [[6, -44], [BAR.x, BAR.y + 12]], { face: Math.PI / 2 - YAW, tag: 'к трапеции', speed: 58 }), hop([BAR.x, BAR.y + 12, 0], [[BAR.x, BAR.y, BAR.z - SIT, 7, 8]], { from: Math.PI / 2 - YAW, face: Math.PI / 2 - YAW, tag: 'к трапеции', rest: 3, look: () => ({ pitch: 0, wandHidden: 1, fist: 1, ...L(0.5, -14.4, 55), ...R(0.5, 14.4, 55) }) }), ride(), hop(LEAP, [[H[0], H[1], 0, 46, 24]], { from: Math.PI / 2 - YAW, face: 0, crouch: 0, rest: 16, look: strip(salto), tag: 'соскок' })],
};
export const ORDER = [['голуби', 'левитация'], ['дверь', 'исчезновение'], ['трапеция']];
