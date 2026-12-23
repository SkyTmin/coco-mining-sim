// Дороги Грависа: по карнизу к стеклу и к солнцу, по каменным плитам над каньоном, по воздуху вокруг чёрной дыры.
// Всё в единицах мира: x вправо, y к зрителю, z вверх. Карниз — от стекла (y около 100) до обрыва (y −93), дальше каньон.
import { flight, print, walk, type Track } from '../engine/roam';
import { CAM, ray, type V3 } from '../engine/all';
import { ALL4, cyc, feetFor, idlePose, mothIdle, REST_YAW, restPebble, S, tailFor, type GFrame, type Moth } from './poses';
import { f2Pose, f2World, hoverPebble, mothF2 } from './form2';
import { restFeet, sockets2, type Pose } from './hero';
import { PEBBLES } from './place';

export type P2 = [number, number];
type Look = (i: number, n: number) => Pose;
export interface Step { clip: string; n: number; idle?: number; at?: P2; road?: Track; look?: Look; tag?: string; f2?: boolean; hop?: boolean; fog?: [number, number] }
const TAU = Math.PI * 2, YAW = REST_YAW, cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x: number) => { x = cl(x); return x * x * (3 - 2 * x); }, near = (a: number) => a - Math.round(a / TAU) * TAU;
export const ramp = (i: number, a: number, b: number) => sm((i - a) / (b - a)), rise = (i: number, n: number, a = 8) => sm(Math.min(i, n - i) / a);
const memo = new Map<string, Track>(), keep = (k: string, f: () => Track) => { let v = memo.get(k); if (!v) memo.set(k, (v = f())); return v; };
/** Точка мира, которая видна в (sx, sy) и стоит на глубине y. */
export const seen = (sx: number, sy: number, y: number): V3 => { const r = ray(sx, sy), t = (y - CAM[1]) / r[1]; return [CAM[0] + r[0] * t, y, CAM[2] + r[2] * t]; };

const blank = (): Track => ({ n: 0, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true });
const put = (T: Track, p: V3, h: number, g: number, u: number) => { T.x.push(p[0]); T.y.push(p[1]); T.z.push(p[2]); T.h.push(h); T.g.push(g); T.pitch.push(u); T.bank.push(0); T.n = T.x.length - 1; };
interface O { from?: number; face?: number; speed?: number; look?: Look; tag?: string; rest?: number; crouch?: number; fog?: [number, number]; f2?: boolean }
const step = (road: Track, o: O, more: Partial<Step> = {}): Step => ({ clip: 'road', n: road.n, road, look: o.look, tag: o.tag, fog: o.fog, f2: o.f2, ...more });
/** Шагом. face, from — куда грудью в конце и в начале, считая от обычной стойки. */
export const go = (a: P2, pts: P2[], o: O = {}): Step => step(keep(JSON.stringify([a, pts, o.from, o.face, o.speed]), () => walk({ x: a[0], y: a[1], h: YAW + (o.from ?? 0) }, pts, YAW + (o.face ?? 0), { stride: 42 * S, speed: o.speed ?? 74, turn: 1.9, arm: 26 })), o);
export const stand = (at: V3, n: number, face: number, o: O = {}): Step => step(keep(JSON.stringify(['s', at, n, face]), () => { const T = blank(); for (let i = 0; i <= n; i++) put(T, at, YAW + face, 0, 0); T.air = false; return T; }), o);
/** Прыжками: точка, высота дуги, сколько тактов в воздухе. */
export const hop = (a: V3, pts: [V3, number, number][], o: O = {}): Step => step(keep(JSON.stringify(['h', a, pts, o.from, o.face, o.rest, o.crouch]), () => {
  const T = blank(); let p = a, h = YAW + (o.from ?? 0); pts.forEach(([q, arc, n], i) => { const last = i === pts.length - 1, to = last ? h + near(YAW + (o.face ?? 0) - h) : h + near(Math.atan2(q[1] - p[1], q[0] - p[0]) - h), C = o.crouch ?? 7;
    for (let k = 0; k < C; k++) put(T, p, h, 0, k / C); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; put(T, [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u + arc * 4 * u * (1 - u)], h + (to - h) * sm(u * 1.25), 1, u); } p = q; h = to; });
  const r = o.rest ?? 10; for (let k = 0; k <= r; k++) put(T, p, h, -1, k / r); return T; }), o, { hop: true });
export const wing = (pts: [number, number, number, number][], h0 = 0, h1 = 0, o: O = {}): Step => step(keep(JSON.stringify(['w', pts, h0, h1]), () => flight(pts, YAW + h0, YAW + h1, 0.7)), { ...o, f2: true });

const FEET: [string, number][] = [['hl', 0], ['fl', 0.25], ['hr', 0.5], ['fr', 0.75]];
const at = (T: Track, a: number[], q: number) => { q = cl(q, 0, T.n); const k = Math.floor(q); return a[k] + (a[Math.min(T.n, k + 1)] - a[k]) * (q - k); };
/** Кадр на дороге в такт q. */
export function roadFrame(s: Step, q: number): GFrame {
  const T = s.road!; if (s.f2) ORB.t = T; const n = T.n, clock = cyc(q / 24, n / 24) * 3, f = (a: number[]) => at(T, a, q), k0 = Math.floor(cl(q, 0, n)), h = f(T.h), x = f(T.x), y = f(T.y), dh = (at(T, T.h, q + 8) - at(T, T.h, q - 2)) * 2.4;
  let p: Pose = s.f2 ? f2Pose(clock) : idlePose(clock), planted = ALL4; const extra = s.look?.(q, n) ?? {}; Object.assign(p, { x: x / S, y: y / S, z: f(T.z) / S, turn: h - YAW });
  if (s.f2) {
    planted = []; const w = rise(q, n, 14) * (1 - ramp(q, 244, 264)), g = (k0 + 1) * 0.066 * TAU, v = Math.sin(g), leg = (o: number): [number, number] => [Math.sin(g + o), Math.max(0, Math.cos(g + o))], b = p.lift, set = (k: string, base: number, o: number) => { const [a, u] = leg(o); p[k + 'X'] = p[k + 'X'] * (1 - w) + (base + 13 * a) * w; p[k + 'Z'] = p[k + 'Z'] * (1 - w) + (b + 1 + 8 * u) * w; };
    set('fl', 5, 0); set('fr', 5, -0.75); set('hl', -4, 2.5); set('hr', -4, 1.8); Object.assign(p, { arch: 0.5 * v * w, pitch: p.pitch + (0.12 * Math.sin(g + 1) - f(T.pitch) * 0.75) * w, roll: f(T.bank) * 0.8 * w, headYaw: p.headYaw * (1 - w) + cl(dh, -0.7, 0.7) * w, headPitch: p.headPitch * (1 - w) - 0.2 * w, eyeX: 0, lid: 0.12, tailUp: 0.35, tailStiff: 0.3 * w, tailSway: 0.7, earL: 0.45 - 0.6 * w, earR: 0.45 - 0.6 * w, glow: 0.5 * w, neck: 0.22 * (1 - w) - 0.1 * w });
  } else if (s.hop) {
    const g = T.g[k0], u = T.pitch[k0]; p.headYaw = 0.12; p.headPitch = -0.2; p.eyeX = 0;
    if (g === 1) { planted = []; const e = Math.sin(Math.PI * u), out = sm(u / 0.25) * (1 - sm((u - 0.72) / 0.28)), a = 1 - 2 * u; Object.assign(p, { pitch: -0.42 * a * sm(Math.min(u, 1 - u) * 6) - 0.06 * (1 - sm(u * 5)) + 0.1 * sm((u - 0.8) * 5), crouch: 0.85 * (1 - sm(u * 5)), flX: 14 * out + 5 * u * out, frX: 17 * out + 5 * u * out, hlX: -15 * out * (1 - u * 0.9) + 4 * u * out, hrX: -12 * out * (1 - u * 0.9) + 4 * u * out, flZ: 11 * out, frZ: 13 * out, hlZ: 7 * out, hrZ: 9 * out, footBody: 0.75 * out, arch: 0.4 * e, tailUp: 0.3 + 0.25 * e, tailStiff: 0.55 * e, tailSway: 0.3, earL: -0.35 * e, earR: -0.35 * e, whisk: 0.7, headPitch: -0.25 + 0.35 * u, pupil: 0.7, lid: 0.05 }); }
    else { const c = g < 0 ? Math.exp(-u * 3.6) * Math.cos(u * 4.4) * sm(u * 5 + 0.1) : Math.sin((Math.PI / 2) * Math.min(1, u * 1.25)); Object.assign(p, { crouch: 0.85 * c, pitch: g < 0 ? 0.1 * Math.exp(-u * 3.6) * (1 - sm(u)) : -0.06 * c, headPitch: g < 0 ? 0.1 - 0.3 * sm(u * 1.6) : -0.2 - 0.05 * c, tailUp: g < 0 ? 0.3 * (1 - sm(u)) + 0.05 * sm(u) : 0.05 + 0.25 * c, earL: -0.2 * c, earR: -0.2 * c, scapL: 0.8 * c, scapR: 0.8 * c, pupil: 0.6 }); }
  } else if (T.g[n] > 0) {
    const w = rise(q, n, 7), g = f(T.g) * TAU, c = Math.cos(h), z = Math.sin(h); planted = []; for (const [k, off] of FEET) { const r = restFeet[k], P = print(T, q, [r[0] * S, r[1] * S], off), dx = (P[0] - x) / S, dy = (P[1] - y) / S; p[k + 'X'] = dx * c + dy * z - r[0]; p[k + 'Y'] = -dx * z + dy * c - r[1]; p[k + 'Z'] = P[2] * 5.5; p['pawTurn_' + k] = P[3] - h; if (P[2] < 0.02) planted.push('paw_' + k); }
    Object.assign(p, { headYaw: p.headYaw * (1 - w) + cl(dh, -0.8, 0.8) * w, headPitch: p.headPitch * (1 - w) + (-0.12 + 0.05 * Math.sin(g * 2)) * w, eyeX: p.eyeX * (1 - w), bob: -0.7 * Math.cos(g * 2) * w, roll: 0.045 * Math.sin(g) * w, bend: cl(dh * 0.25, -0.4, 0.4) * w, scapL: Math.max(0, Math.sin(g - 1.2)) * 1.3 * w, scapR: Math.max(0, -Math.sin(g - 1.2)) * 1.3 * w, swing: 0.16 * Math.sin(g * 2) * w + p.swing * (1 - w), tailUp: 0.05 + 0.2 * w });
  }
  p = { ...p, ...extra }; if (p.sit) { const e = Math.sin(Math.PI * cl(p.sit)); p.flZ = 3.4 * e; p.frZ = 3.4 * e; p.hlZ = p.hrZ = 1.6 * e; } if (planted.length === 4) planted = ALL4.filter((n) => (p[n.slice(4) + 'Z'] ?? 0) < 0.25); // мотылёк летит следом, камешек ждёт дома
  const L = q - 5 * rise(q, n, 14), mh = at(T, T.h, L) - YAW, c = Math.cos(mh), z = Math.sin(mh), m0 = s.f2 ? mothF2(clock) : mothIdle(clock), moth: Moth = { ...m0, at: [at(T, T.x, L) / S + m0.at[0] * c - m0.at[1] * z, at(T, T.y, L) / S + m0.at[0] * z + m0.at[1] * c, m0.at[2] + at(T, T.z, L) / S], head: m0.head + mh };
  const fr: GFrame = { pose: p, yaw: YAW, feet: feetFor(p), tail: tailFor(p), moth, pebble: s.f2 ? hoverPebble(clock, 1) : restPebble(), planted };
  if (s.f2) { const w = f2World(clock); fr.world = { erase: w.erase, stones: w.stones, dust: [] }; }
  const lift = litter(s.tag, q); if (lift) fr.world = { stones: PEBBLES.map(([X, Y, R], i) => [X, Y, R, lift(i)] as [number, number, number, number]) };
  if (s.fog && q > s.fog[0]) { const k = cl((q - s.fog[0]) / 2) * cl(1 - (q - s.fog[0] - 6) / 34); if (k > 0) { const e = roadFrame({ ...s, fog: undefined }, s.fog[0]); fr.fx = { fog: { at: sockets2(e.pose, YAW, e.feet, e.tail).nose, k } }; } }
  return fr;
}
/** Сцена из книги поз, сыгранная на другом месте карниза. */
export function moved(fr: GFrame, a: P2): GFrame { const x = a[0] / S, y = a[1] / S, pose = { ...fr.pose, x: (fr.pose.x ?? 0) + x, y: (fr.pose.y ?? 0) + y }; return { ...fr, pose, moth: fr.moth && { ...fr.moth, at: [fr.moth.at[0] + x, fr.moth.at[1] + y, fr.moth.at[2]] } }; }

// ——— плиты над каньоном ———
export interface Slab { at: V3; L: number; W: number; turn: number }
const SL = (sx: number, sy: number, y: number, turn: number): Slab => ({ at: seen(sx, sy, y), L: 34, W: 26, turn });
export const SLABS: Slab[] = [SL(312, 228, -240, -0.9), SL(268, 196, -350, -1.9), SL(204, 176, -545, 2.7), SL(124, 151, -790, 0.4)];
const EDGE: P2 = [62, -58], GLASS: P2 = [16, 78], SUNNY: P2 = [-34, -56], H: P2 = [0, 0];
/** Высота плиты k над её местом: поднялась по зову, упала, когда он приземлился. null — её нет. */
export function slabAt(tag: string | undefined, q: number, k: number): number | null {
  if (tag === 'зов') { const u = (q - 8 - k * 7) / 26; if (u <= 0) return null; return -420 * (1 - sm(u)) + 9 * Math.sin(Math.max(0, u - 0.8) * 7) * Math.exp(-Math.max(0, u - 0.8) * 3) * (u > 0.8 ? 1 : 0); }
  if (tag === 'плиты') return 0; if (tag === 'упали') { const u = q - 2 - (3 - k) * 5; return u <= 0 ? 0 : u > 40 ? null : -0.55 * u * u; } return null;
}
/** Галька на карнизе слушается вместе с плитами. */
function litter(tag: string | undefined, q: number): ((i: number) => number) | null { const up = (i: number) => 7 + (i * 5) % 9; if (tag === 'зов') return (i) => up(i) * ramp(q, 6 + i * 2, 30 + i * 2); if (tag === 'плиты') return (i) => up(i) + 1.2 * Math.sin(q * 0.12 + i); if (tag === 'упали') return (i) => { const u = q / (5 + (i & 1)); return u < 1 ? up(i) * (1 - u * u) : u < 2 ? 2.4 * Math.sin((u - 1) * Math.PI) : 0; }; return null; }

const FRONT = Math.PI / 2 - YAW, call: Look = (i, n) => { const k = rise(i, n, 12); return { headYaw: 0.1 + 0.1 * Math.sin(i * 0.1) * k, headPitch: -0.3 - 0.35 * k, neck: 0.05 + 0.15 * k, eyeX: 0, hum: k, glow: 0.8 * k, earL: 0.5 * k, earR: 0.5 * k, tailUp: 0.1 + 0.6 * k, tailCurl: 0.5 * k, whisk: 0.6, collarOut: 2.2 * k, lid: 0.3 * k }; };
const sunny: Look = (i, n) => { const s = ramp(i, 6, 24) * (1 - ramp(i, n - 20, n - 4)), l = ramp(i, 30, 42) * (1 - ramp(i, n - 24, n - 12)); return { sit: s, headYaw: 0.12 + 1.0 * l, headPitch: -0.35 - 0.2 * s * (1 - l), eyeX: 0, eyeY: 0.05, tailUp: 0.2 * s, tailCurl: 0.5 * Math.sin(i * 0.13) * s, tailSway: 0.9, earL: 0.4 * l, earR: 0.4 * l, lid: 0.1 + 0.85 * Math.max(0, Math.sin((i - 48) / 10 * Math.PI)) * (i > 48 && i < 58 ? 1 : 0), hum: 0.5 * s }; };
const nose: Look = (i, n) => { const k = rise(i, n, 10), t = ramp(i, 14, 24) * (1 - ramp(i, 40, 50)), b = i > 26 && i < 38 ? Math.sin(((i - 26) / 12) * Math.PI) : 0, d = Math.sin(Math.PI * cl((i - 6) / 9)); return { headYaw: 0.08 * k + 0.72 * (1 - k) * 0, headPitch: -0.3 - 0.12 * k + 0.1 * d, headRoll: 0.32 * t, neck: 0.05 - 0.12 * d, eyeX: 0, eyeY: 0.05, pupil: 0.85, scrunch: 0.7 * d, lid: 0.05 + 0.9 * b, earL: 0.9 * k, earR: (0.9 - 0.3 * t) * k, whisk: 0.7, tailUp: 0.5 * k }; };
/** Кладёт лапу на стекло: видно подушечки. */
const paw: Look = (i, n) => { const k = ramp(i, 30, 44) * (1 - ramp(i, n - 26, n - 12)), press = Math.sin(Math.PI * cl((i - 44) / 10)), a = nose(Math.min(i, 24), 60), look = 1 - ramp(i, n - 12, n); return { ...a, headYaw: 0.05 - 0.22 * k, headPitch: -0.42 * look - 0.3 * (1 - look), headRoll: -0.24 * k, scrunch: i < 20 ? a.scrunch : 0, pupil: 0.6 + 0.35 * k, frX: 23 * k, frY: 9 * k, frZ: 29 * k + 5 * Math.sin(Math.PI * k) + 1.5 * press, pawPitch_fr: -1.45 * k, crouch: 0.12 * k, roll: -0.08 * k, lid: 0.05, mouth: 0.2 * k * (1 - ramp(i, 60, 70)), earL: 0.9 * look, earR: 0.9 * look }; };

/** От стекла домой отплывает спиной вперёд: смотрит на зрителя. */
const back: Look = (i): Pose => { if (i <= 238) return {}; const T = ORB.t!, k = ramp(i, 238, 268); return { turn: near(T.h[238] - YAW) * (1 - k) }; }, ORB: { t?: Track } = {};
const A = (sx: number, sy: number, y: number, t: number): [number, number, number, number] => [t, ...seen(sx, sy, y)];
const C = (clip: string, o: Partial<Step> = {}): Step => ({ clip, n: 0, ...o });
const heading = (a: V3, b: V3) => Math.atan2(b[1] - a[1], b[0] - a[0]) - YAW, E3: V3 = [EDGE[0], EDGE[1], 0], G3: V3 = [GLASS[0], GLASS[1], 0];
export const ACTS: Record<string, () => Step[]> = {
  /** Парит в невесомости, чихает, всё падает. */
  невесомость: () => [C('trick')],
  /** Катает гальку к краю карниза. */
  обрыв: () => [C('trick_b')],
  /** Каменные плиты встают из каньона. Прыгает по ним вглубь, садится на фоне солнца, одним прыжком летит к стеклу. */
  тропа: () => { const f0 = near(heading(E3, SLABS[0].at)); return [go(H, [[34, -14], EDGE], { face: f0 }), stand(E3, 66, f0, { look: call, tag: 'зов' }), hop(E3, SLABS.map((s, k) => [s.at, [34, 40, 46, 50][k], [13, 14, 15, 16][k]] as [V3, number, number]), { from: f0, face: 0, tag: 'плиты', rest: 12 }), stand(SLABS[3].at, 92, 0, { look: sunny, tag: 'плиты' }), hop(SLABS[3].at, [[G3, 34, 44]], { from: 0, face: FRONT, crouch: 14, rest: 0, tag: 'плиты' }), hop(G3, [], { from: FRONT, face: FRONT, rest: 14, tag: 'упали', look: (i) => { const c = Math.exp(-i * 0.22) * Math.cos(i * 0.28); return { crouch: 0.6 * c, pitch: 0.04 * c, headYaw: 0.08, headPitch: -0.42 + 0.12 * c, pupil: 0.85, lid: 0.05 }; } }), stand(G3, 60, FRONT, { look: nose, tag: 'упали2', fog: [12, 0] }), go(GLASS, [[40, 44], [26, 10], H], { from: FRONT })]; },
  /** Подходит к самому стеклу, тычется носом и кладёт на стекло лапу. */
  стекло: () => [go(H, [[30, 18], GLASS], { face: FRONT }), stand(G3, 104, FRONT, { look: paw, fog: [12, 0] }), go(GLASS, [[-20, 50], [-30, 14], H], { from: FRONT })],
  /** Уходит к дальнему краю и спит на фоне солнца. */
  сон: () => [go(H, [[-10, -30], SUNNY]), C('tired', { at: SUNNY }), C('sleep_in', { at: SUNNY }), C('sleep', { at: SUNNY }), C('sleep', { at: SUNNY }), C('sleep_out', { at: SUNNY }), go(SUNNY, [[-30, -20], H])],
  /** Вторая форма: достаёт маленькую чёрную дыру, а потом бежит по воздуху вокруг большой. */
  колодец: () => [C('phase'), C('idle-f2'), C('trick-f2'), wing([[0, 0, 0, 0], A(300, 262, -80, 1.3), A(424, 206, -360, 2.7), A(396, 150, -740, 4), A(292, 132, -860, 5.1), A(196, 126, -800, 6.1), A(108, 128, -640, 7.1), A(34, 160, -420, 8.1), A(52, 262, -110, 9.2), A(168, 332, 76, 10.3), [12.4, 0, 0, 0]], 0, 0, { tag: 'орбита', look: back }), C('happy-f2'), C('calm')],
  метеор: () => [C('phase'), C('idle-f2'), C('trick_b-f2'), C('happy-f2'), C('calm')],
};
export const ORDER = [['невесомость', 'колодец'], ['тропа', 'метеор'], ['обрыв', 'сон'], ['стекло']];
