import type { V3 } from '../engine/math';
// Книга поз Грависа. Время — кадры при 24 к/с. Каждый клип — функция кадра: поза каналов (см. gravis-figure.ts),
// ступни в рамке земли героя, хвост, мотылёк, любимый камень и след мира.
//
// Как устроены стыки. Ключи клипа хранят абсолютные значения каналов; канал, которого в ключе нет, берёт живой покой
// в этот миг (дыхание, слежка за мотыльком, качание хвоста). Покой внутри клипа идёт по «часам клипа»: целое число
// кругов за клип, поэтому на первом и последнем кадре он ровно кадр 0 покоя. Первый и последний ключ каждого
// разового клипа пустые — клип начинается и кончается кадром 0 покоя, и переход между клипами не виден.
import {F3, Rig } from '../engine/rig';
type Animation = { seconds: number; loop?: boolean };
import { quadBob, quadFoot, type QuadLeg } from './gait';
import { DIM, drawGravis, restFeet, type Pose } from './hero';
import { HOME, PEBBLES } from './place';
import { trickClips, trickFrame } from './tricks';
import { form2Clips, form2Frame } from './form2';
import { trick2Clips, trick2Frame } from './tricks2';
import { extraClips, extraFrame } from './extras';

export const REST_YAW = 0.38;
/** Во сколько раз герой крупнее своих чертежей (линии и точки остаются в 1 px). */
export const S = 1.45;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (u: number) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const bump = (f: number, a: number, b: number) => (f <= a || f >= b ? 0 : Math.sin((Math.PI * (f - a)) / (b - a)));
export const ramp = (f: number, a: number, b: number) => smooth((f - a) / (b - a));

export interface Stick {
  socket: string;
  k: number;
  off?: V3;
}
/** Пылинка: место на земле (поле), высота в единицах героя, густота и светлота. */
export interface Dust { at: [number, number]; a: number; light?: number; z?: number }
/** Пылинка в точке мира рига. */
export const puffAt = (p: V3, a: number, light = 0.4): Dust => ({ at: field([p[0], p[1], 0]), z: p[2], a, light });
/** Что рисуется поверх тел: линза, колодец, метеор, капли. Места — в мире. */
export interface Fx {
  lens?: number;
  drops?: { at: [number, number]; h: number; i: number }[];
  well?: { at: V3; R: number; streams: { p: V3; u: number; clump: number; a: number }[] };
  wave?: { at: V3; age: number };
  meteor?: { f: number; lift: number };
  burst?: { at: V3; a: number };
  fog?: { at: V3; k: number };
}
export interface GFrame {
  pose: Pose;
  yaw: number;
  feet: Record<string, V3>;
  tail: [number, number][];
  pebble?: { at: V3; spin: number; stick?: Stick };
  stones?: { at: V3; spin: number; r: number }[];
  moth?: { at: V3; head: number; flap: number; rest: number; bank?: number; stick?: Stick };
  planted: string[];
  /** Части рига с этими метками не растут вместе с `zoom` (галька, камни): у них свой размер. */
  zoomKeep?: string[];
  shadows?: { at: [number, number]; rx: number; ry: number; a: number }[];
  world?: {
    erase?: [number, number, number][];
    /** x, y поля, радиус, высота над землёй (старые точки). */
    stones?: [number, number, number, number][];
    prints?: { at: [number, number]; a: number }[];
    dust?: Dust[];
    ripples?: { at: [number, number]; r: number; a: number }[];
  };
  /** Самого героя не видно (сидит в камне). */
  hide?: boolean;
  props?: (r: Rig, points: Record<string, V3>) => void;
  fx?: Fx;
}

/** Рамка земли героя (курс покоя, начало — точка ног). */
export const ground = (yaw = REST_YAW) => F3.yaw(yaw, [0, 0, 0]);
/** Точка в единицах героя (мир рига) → пиксель поля, пока герой дома. */
export function field(P: V3): [number, number] {
  return [HOME[0] + S * P[0], HOME[1] + S * (P[1] * 0.6 - P[2] * 0.8)];
}
/** Пиксель поля на земле → точка мира рига (z = 0). */
export function fromField(x: number, y: number): V3 {
  return [(x - HOME[0]) / S, (y - HOME[1]) / S / 0.6, 0];
}

// ------------------------------------------------------------------ часы клипа
/** Круги покоя (3 с) за клип: целое число, чтобы начало и конец клипа были кадром 0 покоя. */
export function cyc(t: number, D: number, period = 3) {
  const n = Math.max(1, Math.round(D / period));
  return (t / D) * n;
}
/** То же для разового клипа: последний кадр — ровно начало круга, то есть кадр 0 покоя (шов без скачка колец). */
export function cycEnd(t: number, D: number, period = 3) {
  const n = Math.max(1, Math.round(D / period));
  const last = Math.max(1, Math.round(D * 24) - 1);
  return Math.min(1, (t * 24) / last) * n;
}

// ------------------------------------------------------------------ хвост
export function tailShape(o: { up?: number; sway?: number; phase?: number; curl?: number; side?: number; stiff?: number }): [number, number][] {
  const out: [number, number][] = [];
  const up = o.up ?? 0,
    sway = o.sway ?? 0,
    ph = o.phase ?? 0,
    curl = o.curl ?? 0,
    side = o.side ?? 0,
    stiff = o.stiff ?? 0;
  for (let i = 0; i < DIM.tailN; i++) {
    const u = i / (DIM.tailN - 1);
    // висит вниз, к концу загибается крючком вверх
    let pitch = (i < 4 ? 0.2 : i < 8 ? -0.02 : -0.42) * (1 - stiff);
    pitch -= up * (i < 3 ? 0.32 : 0.05);
    pitch -= Math.abs(curl) * 0.1 * u;
    const yaw = side * 0.08 + sway * Math.sin(ph - i * 0.5) * (0.06 + 0.14 * u) + curl * 0.3 * u;
    out.push([yaw, pitch]);
  }
  return out;
}

// ------------------------------------------------------------------ мотылёк
/** Мотылёк в покое: неровная петля у короны за 3 с, спиной к свету (крен к короне). `clock` — секунды покоя. */
export function mothIdle(clock: number, yaw = REST_YAW) {
  const a = (clock / 3) * TAU;
  const G = ground(yaw);
  const rad = 14 + 3.5 * Math.sin(2 * a + 1.1);
  const at = G.p(34 + Math.cos(a) * rad, Math.sin(a) * rad * 0.9, 62 + 4 * Math.sin(3 * a + 0.4));
  const head = yaw + Math.atan2(Math.cos(a) * 0.9, -Math.sin(a));
  return { at, head, flap: clock * 10, rest: 0, bank: -0.5 };
}
export type Moth = NonNullable<GFrame['moth']>;
export const mixMoth = (a: Moth, b: Moth, k: number): Moth => ({
  at: [lerp(a.at[0], b.at[0], k), lerp(a.at[1], b.at[1], k), lerp(a.at[2], b.at[2], k)],
  head: lerp(a.head, b.head, k),
  flap: lerp(a.flap, b.flap, k),
  rest: k < 0.5 ? a.rest : b.rest,
  bank: lerp(a.bank ?? 0, b.bank ?? 0, k),
  stick: k < 0.5 ? a.stick : b.stick,
});
/** Свободный полёт к точке рамки земли (единицы героя) с порханием. */
export function mothAt(G: F3, x: number, y: number, z: number, f: number, head = 0, rest = 0, bank = -0.3): Moth {
  return { at: G.p(x + Math.sin(f * 0.9) * 0.8, y + Math.cos(f * 1.3) * 0.8, z + Math.sin(f * 0.7) * 1.2 * (1 - rest)), head: REST_YAW + head, flap: f * 0.42, rest, bank };
}

// ------------------------------------------------------------------ покой первой формы
/** Живой покой по часам `clock` (секунды покоя, 3-секундный круг). */
export function idlePose(clock: number): Pose {
  const q = (clock / 3) * TAU;
  const f = (((clock * 24) % 72) + 72) % 72;
  const lag = q - 0.7;
  return {
    breathe: Math.sin(q),
    headYaw: 0.72 + 0.16 * Math.sin(lag),
    headPitch: -0.3 + 0.06 * Math.cos(lag),
    headRoll: 0.05 * Math.sin(lag),
    eyeX: 0.32 * Math.sin(q),
    eyeY: 0.22 * Math.cos(q) + 0.1,
    pupil: 0.25,
    // кадр 40: мотылёк перед носом — щурится
    lid: 0.16 + 0.5 * bump(f, 36, 46),
    earL: 0.15 + 0.5 * bump(f, 54, 66),
    earR: 0.2,
    whisk: 0.2,
    collarSpin: clock / 3,
    swing: 0.07 * Math.sin(q * 3),
    neck: 0.05,
    phaseW: clock / 3,
    plateWave: 0.4,
    rear: 0.06,
    tailSway: 0.5,
    tailPh: q,
    tailUp: 0.05,
    tailCurl: 0.5 * bump(f, 28, 36),
  };
}
export const PEBBLE_REST: V3 = [30, 10, 2.8];
export function restPebble(yaw = REST_YAW) {
  return { at: ground(yaw).p(...PEBBLE_REST), spin: 0 };
}
/** Тень героя под точкой (x, y) мира: светлеет и сжимается с высотой. */
export function standShadow(lift = 0, x = 0, y = 0): { at: [number, number]; rx: number; ry: number; a: number } {
  const c = field([x, y, 0]);
  const k = 1 / (1 + lift * 0.04);
  return { at: [c[0] - 2, c[1] + 1], rx: 33 * S * k, ry: 6.5 * S * k, a: 0.55 * k };
}

// ------------------------------------------------------------------ ступни по позе
const SIT: Record<string, V3> = { fl: [15, -5, 0], fr: [15, 5, 0], hl: [-7, -8.5, 0], hr: [-7, 8.5, 0] };
const LIE: Record<string, V3> = { fl: [31, -5, 0], fr: [31, 5.5, 0], hl: [-9, -9.5, 0], hr: [-9, 9.5, 0] };
const CURL: Record<string, V3> = { fl: [14, 13, 0], fr: [10, 18, 0], hl: [-12, 4, 0], hr: [-6, 12, 0] };
export function feetFor(p: Pose): Record<string, V3> {
  const out: Record<string, V3> = {};
  const sit = smooth(p.sit ?? 0),
    lie0 = clamp(p.lie ?? 0),
    curl0 = clamp(p.curl ?? 0);
  for (const k of ['fl', 'fr', 'hl', 'hr']) {
    // ложится и встаёт переступая: сначала одна пара накрест, потом другая
    const d = k === 'fl' || k === 'hr' ? 0 : 1, lie = smooth(lie0 * 2 - d), curl = smooth(curl0 * 2 - d), hop = 3.2 * (Math.sin(Math.PI * lie) + lie * Math.sin(Math.PI * curl));
    const r = restFeet[k];
    const v: V3 = [r[0], r[1], r[2]];
    for (let i = 0; i < 3; i++) {
      v[i] += sit * (SIT[k][i] - r[i]);
      v[i] += lie * (LIE[k][i] - v[i]);
      v[i] += lie * curl * (CURL[k][i] - LIE[k][i]);
    }
    out[k] = [v[0] + (p[k + 'X'] ?? 0), v[1] + (p[k + 'Y'] ?? 0), v[2] + hop + (p[k + 'Z'] ?? 0)];
  }
  return out;
}
/** Переступить на новое место: каждая лапа стоит на своей точке земли, пока тело идёт над ней, и переносится по очереди.
 * `body(f)` — где тело (x, y, turn, zoom), n — сколько шагов каждой лапы за кадры a…b. */
export function tread(pose: Pose, body: (f: number) => { x: number; y: number; turn: number; zoom: number }, f: number, a: number, b: number, n: number): void {
  const P = (b - a) / n, sw = 0.42 * P, ORDER = ['hl', 'fl', 'hr', 'fr'];
  const home = (k: string, t: number): [number, number] => { const q = body(t), c = Math.cos(REST_YAW + q.turn), s = Math.sin(REST_YAW + q.turn), [x, y] = restFeet[k]; return [(q.x + c * x - s * y) * q.zoom, (q.y + s * x + c * y) * q.zoom]; };
  const now = body(f), c = Math.cos(REST_YAW + now.turn), s = Math.sin(REST_YAW + now.turn);
  ORDER.forEach((k, i) => {
    let at = home(k, a), up = 0; for (let j = 0; j < n; j++) { const t0 = a + j * P + (i / 3) * (P - sw), t1 = t0 + sw, to = home(k, j === n - 1 ? b : Math.min(b, t1 + (P - sw) / 2)); if (f <= t0) break; const u = clamp((f - t0) / sw), e = smooth((u - 0.1) / 0.75); at = [lerp(at[0], to[0], e), lerp(at[1], to[1], e)]; up = 5.5 * Math.sin(Math.PI * u); }
    const x = at[0] / now.zoom - now.x, y = at[1] / now.zoom - now.y; pose[k + 'X'] = c * x + s * y - restFeet[k][0]; pose[k + 'Y'] = -s * x + c * y - restFeet[k][1]; pose[k + 'Z'] = up;
  });
}
export const tailFor = (p: Pose) =>
  tailShape({ up: p.tailUp, sway: p.tailSway, phase: p.tailPh, curl: p.tailCurl, side: p.tailSide, stiff: p.tailStiff });

/** Точки тела для позы без рисования (куда сесть мотыльку, куда ударить лапой). */
export function sockets(p: Pose, yaw = REST_YAW, feet = feetFor(p)): Record<string, V3> {
  const r = new Rig(); r.dry = true; return drawGravis(r, p, yaw, feet, tailFor(p));
}

// ------------------------------------------------------------------ ключи
export type Keys = [number, Pose][];
/** Значение ключей в кадре f: канал без ключа берёт живой покой `base`. Между ключами — плавно (smoothstep). */
export function keyed(K: Keys, f: number, base: Pose): Pose {
  const out: Pose = { ...base };
  let i = K.findIndex(([at]) => at >= f);
  if (i < 0) i = K.length - 1;
  const [fb, kb] = K[i];
  const [fa, ka] = i > 0 ? K[i - 1] : K[i];
  const u = fb > fa ? smooth((f - fa) / (fb - fa)) : 1;
  for (const n of new Set([...Object.keys(ka), ...Object.keys(kb)])) {
    const a = ka[n] ?? base[n] ?? 0,
      b = kb[n] ?? base[n] ?? 0;
    out[n] = f >= fb ? b : a + (b - a) * u;
  }
  return out;
}

// ------------------------------------------------------------------ клипы первой формы
export const clips: Record<string, Animation> = {
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  turn: { seconds: 4, loop: true },
  prepare_walk: { seconds: 1 },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  fidget_b: { seconds: 3 },
  happy: { seconds: 2.5 },
  tired: { seconds: 1.5 },
  sleep_in: { seconds: 1.5 },
  sleep: { seconds: 4, loop: true },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1.2 },
  ...trickClips,
  ...form2Clips,
  ...trick2Clips,
  ...extraClips,
};

export const ALL4 = ['paw_fl', 'paw_fr', 'paw_hl', 'paw_hr'];
export function base(t: number, D: number): GFrame {
  const clock = cyc(t, D) * 3;
  return {
    pose: idlePose(clock),
    yaw: REST_YAW,
    feet: { ...restFeet },
    tail: [],
    moth: mothIdle(clock),
    pebble: restPebble(),
    planted: ALL4,
  };
}
/** Довести кадр: ступни и хвост по позе, тень по высоте. */
export function finish(fr: GFrame): GFrame {
  fr.feet = feetFor(fr.pose);
  fr.tail = tailFor(fr.pose);
  fr.shadows ??= [standShadow(fr.pose.lift ?? 0, fr.pose.x ?? 0, fr.pose.y ?? 0)];
  return fr;
}

// --- ходьба: боковая последовательность (задняя левая → передняя левая → задняя правая → передняя правая)
export const STRIDE = 28;
const LEGS: [string, QuadLeg][] = [
  ['hl', 'hindL'],
  ['fl', 'foreL'],
  ['hr', 'hindR'],
  ['fr', 'foreR'],
];
const LAND: Record<QuadLeg, number> = { hindL: 0, foreL: 0.25, hindR: 0.5, foreR: 0.75 };
export function walkPose(t: number, yaw: number): GFrame {
  const ph = ((t % 1) + 1) % 1;
  const planted: string[] = [];
  const dust: Dust[] = [];
  const G = ground(yaw);
  const pose: Pose = {};
  for (const [k, leg] of LEGS) {
    const q = quadFoot(ph, leg, STRIDE);
    pose[k + 'X'] = q.forward;
    pose[k + 'Z'] = q.lift * 4.2;
    if (q.planted) planted.push('paw_' + k);
    // пыль: лапа только что встала — облачко на месте касания, уносится назад вместе с землёй
    const w = (((ph - LAND[leg]) % 1) + 1) % 1;
    const age = w * 24;
    if (age < 6) {
      const r = restFeet[k];
      const [x, y] = field(G.p(r[0] + STRIDE * 0.5 - (w / 0.75) * STRIDE, r[1], 0));
      for (let i = 0; i < 3; i++) dust.push({ at: [x + (i - 1) * (2 + age * 0.4), y], z: (age * 0.5 + i) / 1.2, a: 0.5 * (1 - age / 6) });
    }
  }
  const bob = quadBob(ph);
  Object.assign(pose, {
    bob: bob * 0.6,
    roll: 0.03 * Math.sin(TAU * ph),
    breathe: 0,
    neck: -0.32,
    headPitch: 0.05 + bob * 0.03,
    headYaw: 0.04 * Math.sin(TAU * ph),
    eyeX: 0,
    eyeY: 0.1,
    pupil: 0.3,
    lid: 0.22,
    earL: 0.35,
    earR: 0.35,
    whisk: 0.3,
    scapL: 0.8 * Math.sin(TAU * (ph - 0.25)),
    scapR: 0.8 * Math.sin(TAU * (ph - 0.75)),
    plateWave: 1,
    phaseW: ph - 2 / 24,
    collarSpin: 0.03 * Math.sin(TAU * ph),
    swing: 0.16 * Math.sin(TAU * 2 * ph),
    tailSway: 0.8,
    tailPh: TAU * ph,
    tailUp: 0.15,
  });
  // мотылёк летит следом, отставая; петля 1 с
  const a = TAU * ph;
  const moth: Moth = { at: G.p(18 + Math.cos(a) * 9, Math.sin(a) * 8, 66 + 3 * Math.sin(2 * a)), head: yaw + Math.atan2(Math.cos(a), -Math.sin(a)), flap: ph * 24 * 0.42, rest: 0, bank: -0.4 };
  // любимый камень катится рядом без скольжения: кварцевая полоса повторяется каждые пол-оборота
  const r = STRIDE / (3 * Math.PI);
  const pebble = { at: G.p(PEBBLE_REST[0], PEBBLE_REST[1] + 3, r * 0.9), spin: -(ph * STRIDE) / r };
  return finish({ pose, yaw, feet: {}, tail: [], moth, pebble, planted, world: { dust } });
}

// --- клипы на ключах
interface ClipSpec {
  keys: Keys;
  /** Довести кадр: мотылёк, камень, мир. */
  more?: (fr: GFrame, f: number, t: number) => void;
}
export const book: Record<string, ClipSpec> = {};

// «Медленное моргание»: поворачивает голову к зрителю, уши мягко расходятся, медленно закрывает глаза, держит,
// медленно открывает; пластины гудят — его «мур». Мотылёк садится на корону и улетает на свою петлю.
book.look = {
  keys: [
    [0, {}],
    [7, { headYaw: 0.95, headPitch: -0.38, headRoll: 0.06, eyeX: 0, eyeY: 0.05, earL: -0.1, earR: -0.1, flopL: 0.25, flopR: 0.25, lid: 0.3, hum: 0.4 }],
    [12, { headYaw: 1.0, headPitch: -0.4, headRoll: 0.08, eyeX: 0, eyeY: 0.05, earL: -0.15, earR: -0.15, flopL: 0.3, flopR: 0.3, lid: 0.35, hum: 1 }],
    [19, { headYaw: 1.0, headPitch: -0.36, headRoll: 0.1, eyeX: 0, eyeY: 0.05, earL: -0.15, earR: -0.15, flopL: 0.3, flopR: 0.3, lid: 1, hum: 1, whisk: 0 }],
    [24, { headYaw: 1.0, headPitch: -0.36, headRoll: 0.1, eyeX: 0, eyeY: 0.05, earL: -0.15, earR: -0.15, flopL: 0.3, flopR: 0.3, lid: 1, hum: 1, whisk: 0 }],
    [30, { headYaw: 0.92, headPitch: -0.38, headRoll: 0.06, eyeX: 0, eyeY: 0.05, earL: -0.05, earR: -0.05, flopL: 0.15, flopR: 0.15, lid: 0.4, hum: 0.6 }],
    [36, {}],
  ],
  more(fr, f) {
    // мотылёк: к короне (2–12), сидит, сложив крылья (12–25), снимается и возвращается на петлю (25–35)
    const k = ramp(f, 2, 12) * (1 - ramp(f, 25, 35));
    const sits = f >= 12 && f < 25;
    fr.moth = { ...fr.moth!, rest: sits ? 1 : 0, flap: sits ? 0 : fr.moth!.flap, stick: { socket: 'crown', k, off: [0, 0, 2.2] } };
    fr.pose.humT = f / 24;
  },
};

// «Мотылёк на носу»: мотылёк садится на нос, глаза сходятся к носу, одно ухо торчит, другое валится, кончик языка;
// замах — шлепок мимо (мотылёк уже снялся), мотылёк улетает; нос чешется — чих, вокруг подпрыгивает галька.
book.fidget_a = {
  keys: [
    [0, {}],
    [8, { headYaw: 0.55, headPitch: -0.32, eyeX: 0.1, eyeY: 0.3, pupil: 0.55, earL: 0.7, earR: 0.7, whisk: 0.9, lid: 0.12 }],
    [13, { headYaw: 0.5, headPitch: -0.2, eyeX: 0, eyeY: -0.2, cross: 1, pupil: 0.75, earL: 0.2, earR: 1, flopL: 0.9, whisk: 0.6, lid: 0.05, tongue: 0.45, tongueUp: 0.3, headRoll: -0.12 }],
    [30, { headYaw: 0.48, headPitch: -0.22, eyeX: 0, eyeY: -0.22, cross: 1, pupil: 0.8, earL: 0.15, earR: 1, flopL: 1, whisk: 0.6, lid: 0.05, tongue: 0.5, tongueUp: 0.3, headRoll: -0.16 }],
    // замах: правая передняя лапа поднимается, голова отклоняется
    [37, { headYaw: 0.4, headPitch: -0.32, eyeX: 0, eyeY: -0.2, cross: 0.9, pupil: 0.8, earL: -0.2, earR: 0.7, flopL: 0.4, lid: 0.15, tongue: 0, frX: -3, frZ: 9, frY: -1, rear: 0.12 }],
    // шлепок: лапа к носу за 3 кадра
    [40, { headYaw: 0.35, headPitch: -0.12, eyeX: 0, eyeY: 0, cross: 0.4, pupil: 0.9, earL: -0.6, earR: -0.4, lid: 0.7, frX: 17, frZ: 26, frY: -4, rear: 0.16 }],
    [44, { headYaw: 0.5, headPitch: -0.28, eyeX: 0.5, eyeY: 0.4, pupil: 0.9, earL: 0.4, earR: 0.4, lid: 0.1, frX: 14, frZ: 18, frY: -3, rear: 0.12 }],
    // смотрит вслед мотыльку; нос начинает чесаться
    [52, { headYaw: 0.7, headPitch: -0.45, eyeX: 0.4, eyeY: 0.5, pupil: 0.6, earL: 0.5, earR: 0.5, lid: 0.2, frX: 0, frZ: 0 }],
    [58, { headYaw: 0.6, headPitch: -0.5, eyeX: 0.1, eyeY: 0.3, scrunch: 0.7, earL: 0.1, earR: 0.1, whisk: 0.9 }],
    // чих: голова рывком вниз-вперёд, уши назад
    [60, { headYaw: 0.55, headPitch: 0.35, neck: -0.2, scrunch: 1, mouth: 0.3, earL: -0.6, earR: -0.6, whisk: 1, crouch: 0.25 }],
    [63, { headYaw: 0.55, headPitch: 0.1, neck: -0.05, scrunch: 0.2, mouth: 0.1, earL: -0.2, earR: -0.2, headRoll: 0.2 }],
    [66, { headYaw: 0.5, headPitch: -0.2, headRoll: -0.18, lid: 0.5 }],
    [72, {}],
  ],
  more(fr, f) {
    const free = fr.moth!;
    // к носу (3–13), сидит (13–36), снимается за миг до шлепка и уносится вверх-вправо, к концу — на петле
    const k = ramp(f, 3, 13) * (1 - ramp(f, 36, 39));
    const sits = f >= 13 && f < 36;
    if (f < 39) fr.moth = { ...free, rest: sits ? 1 : 0, flap: sits ? (f >= 20 && f < 28 ? f * 0.25 : 0) : free.flap, stick: { socket: 'nose', k, off: [0.6, 0, 2] } };
    else fr.moth = mixMoth(mothAt(ground(), 62, 10, 70, f, 0.6, 0, -0.2), free, ramp(f, 46, 70));
    if (f >= 60 && f <= 66) sneezePebbles(fr, f - 60);
  },
};
/** Чих: галька вокруг подпрыгивает на 2 px и падает (стираем со сцены и рисуем на высоте), пыль сдувает. */
export function sneezePebbles(fr: GFrame, k: number) {
  const hop = Math.sin((k / 6) * Math.PI) * 2.4;
  fr.world ??= {};
  for (const [x, y, r] of PEBBLES) {
    if (Math.hypot(x - HOME[0], (y - HOME[1]) * 1.6) > 90) continue;
    (fr.world.erase ??= []).push([x, y, r]);
    (fr.world.stones ??= []).push([x, y, r, hop]);
  }
  const nose = field(ground().p(48, 6, 0));
  fr.world.dust ??= [];
  for (let i = 0; i < 6; i++) fr.world.dust.push({ z: 1 + (i % 3) + k * 0.4, at: [nose[0] + 6 + i * 3 + k * 2, nose[1] + 4], a: 0.55 * (1 - k / 7), light: 0.5 });
}

// «Не встану»: отбивает любимый камень лапой, тот укатывается; лень вставать — отвес поворачивается к камню, и камень
// катится обратно, прямо под лапу. Довольно прижимает его лапой.
const PEB_FAR: V3 = [62, 16, 2.8];
book.fidget_b = {
  keys: [
    [0, {}],
    [8, { headYaw: 0.15, headPitch: -0.05, neck: -0.2, eyeX: 0.15, eyeY: 0.6, pupil: 0.6, earL: 0.7, earR: 0.7, whisk: 0.8, lid: 0.1, tailUp: 0.2 }],
    [12, { headYaw: 0.15, headPitch: -0.05, neck: -0.22, eyeX: 0.15, eyeY: 0.6, pupil: 0.7, earL: 0.8, earR: 0.8, lid: 0.1, frZ: 5, frX: -3, crouch: 0.15 }],
    [15, { headYaw: 0.2, headPitch: -0.05, neck: -0.2, eyeX: 0.3, eyeY: 0.5, pupil: 0.8, earL: 0.8, earR: 0.8, lid: 0.05, frX: 12, frZ: 2, frY: 3 }],
    [22, { headYaw: 0.3, headPitch: -0.15, eyeX: 0.45, eyeY: 0.45, pupil: 0.7, lid: 0.15, frX: 4, frZ: 0 }],
    // смотрит на камень: лень. Отвес поворачивается к камню, радужка вспыхивает
    [38, { headYaw: 0.25, headPitch: -0.25, eyeX: 0.45, eyeY: 0.4, pupil: 0.3, lid: 0.55, earL: 0.3, earR: -0.1 }],
    [44, { headYaw: 0.22, headPitch: -0.28, eyeX: 0.45, eyeY: 0.4, pupil: 0.3, lid: 0.45, earR: 0.6, glow: 0.8, swing: -0.9, swingS: 0.3 }],
    [56, { headYaw: 0.3, headPitch: -0.2, eyeX: 0.15, eyeY: 0.55, pupil: 0.3, lid: 0.45, glow: 0.6, swing: -0.5, swingS: 0.15 }],
    // камень под лапой: прижимает и смотрит на зрителя — «так и задумано»
    [62, { headYaw: 0.8, headPitch: -0.38, eyeX: 0, eyeY: 0.05, lid: 0.5, glow: 0, frX: 9, frZ: 3.5, frY: 4 }],
    [66, { headYaw: 0.9, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, frX: 9.5, frZ: 3.2, frY: 4 }],
    [72, {}],
  ],
  more(fr, f) {
    const G = ground();
    // путь камня: удар на 15, катится и тормозит к 34, качнулся назад; с 46 катится обратно; к 62 у лапы
    let u = 0;
    if (f < 15) u = 0;
    else if (f < 34) u = 1 - (1 - (f - 15) / 19) ** 2.2;
    else if (f < 46) u = 1 - 0.04 * bump(f, 34, 40);
    else if (f < 62) u = 1 - smooth((f - 46) / 16);
    const P0 = PEBBLE_REST,
      P1 = PEB_FAR;
    const at: V3 = [lerp(P0[0], P1[0], u), lerp(P0[1], P1[1], u), P0[2]];
    // оборот на каждые три ширины: угол = путь / радиус
    fr.pebble = { at: G.p(...at), spin: (Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) * u) / 3.1 };
    if (f >= 46 && f < 62) {
      const [x, y] = field(G.p(...at));
      fr.world = { dust: [0, 1, 2].map((i) => ({ z: i * 0.8, at: [x + 3 + i * 3, y + 1] as [number, number], a: 0.45 - i * 0.12, light: 0.2 })) };
    }
  },
};

// «Кувырок»: присел (зад вниз, уши назад), прыжок, на вершине отвес поворачивается вверх — медленный кувырок в
// невесомости, хвост раскручивается, ошейник отстаёт; тяжесть возвращается, приземляется по-кошачьи: сначала
// передняя половина, потом задняя. Четыре вмятины, кольцо пыли.
book.happy = {
  keys: [
    [0, {}],
    [6, { crouch: 0.9, earL: -0.5, earR: -0.5, eyeX: 0, eyeY: 0.1, lid: 0.1, pupil: 0.7, tailUp: 0.5, headPitch: -0.1, rear: 0 }],
    [9, { crouch: 0, lift: 8, pitch: -0.4, footBody: 0.55, earL: -0.7, earR: -0.7, lid: 0.1, pupil: 0.8, tailUp: 0.2, headPitch: -0.4, flX: 6, frX: 6, hlX: -8, hrX: -8, flZ: 4, frZ: 4 }],
    [14, { lift: 9, pitch: -1.2, footBody: 1, grav: 0.5, earL: -0.4, earR: -0.4, mouth: 0.25, lid: 0.15, collarOut: 1.5, flX: 4, frX: 4, hlX: -4, hrX: -4, flZ: 10, frZ: 10, hlZ: 8, hrZ: 8, tailCurl: 0.8 }],
    [20, { lift: 19, pitch: -2.6, footBody: 1, grav: 1, earL: 0, earR: 0, mouth: 0.35, lid: 0.1, collarOut: 2.5, flX: 2, frX: 2, hlX: -2, hrX: -2, flZ: 13, frZ: 13, hlZ: 12, hrZ: 12, tailCurl: 1.4, glow: 0.6 }],
    [28, { lift: 28, pitch: -4.2, footBody: 1, grav: 1, earL: 0.2, earR: 0.2, mouth: 0.35, lid: 0.1, collarOut: 2.5, flX: 2, frX: 2, hlX: -2, hrX: -2, flZ: 13, frZ: 13, hlZ: 12, hrZ: 12, tailCurl: 1.6, glow: 0.6 }],
    // тяжесть вернулась: передняя половина разворачивается первой
    [33, { lift: 16, pitch: -5.7, footBody: 0.6, grav: 0, earL: -0.3, earR: -0.3, lid: 0.2, collarOut: 1.5, flX: 6, frX: 6, flZ: 2, frZ: 2, hlX: -3, hrX: -3, hlZ: 10, hrZ: 10, tailCurl: 0.6 }],
    [37, { lift: 3, pitch: -2 * Math.PI, earL: -0.2, earR: -0.2, collarOut: 0.6, hlZ: 3, hrZ: 3, tailUp: 0.5 }],
    [40, { crouch: 0.75, pitch: -2 * Math.PI, earL: -0.3, earR: -0.3, lid: 0.3, collarOut: 0, tailUp: 0.3, headPitch: -0.15 }],
    [47, { crouch: 0.15, pitch: -2 * Math.PI, headYaw: 0.9, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.4, earR: 0.4, mouth: 0.15 }],
    [60, { pitch: -2 * Math.PI }],
  ],
  more(fr, f) {
    fr.planted = f < 8 || f > 38 ? ALL4 : [];
    if (f >= 38) {
      const G = ground();
      const a = 1 - ramp(f, 46, 59);
      fr.world = { prints: (['fl', 'fr', 'hl', 'hr'] as const).map((k) => ({ at: field(G.p(restFeet[k][0] + 3, restFeet[k][1], 0)), a })), dust: [] };
      const age = f - 38;
      if (age < 12) {
        const c = field(G.p(0, 0, 0));
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * TAU,
            rad = 26 + age * 3.4;
          fr.world.dust!.push({ at: [c[0] + Math.cos(ang) * rad, c[1] + Math.sin(ang) * rad * 0.3], z: age * 0.6, a: 0.6 * (1 - age / 12), light: 0.4 });
        }
      }
    }
    // мотылёк отлетает от прыжка и возвращается
    fr.moth = mixMoth(fr.moth!, mothAt(ground(), 20, -18, 84, f, -0.8), bump(f, 4, 56));
  },
};

// «Устал»: оседает, голова никнет, пластины проседают, большой вздох — и снова собирается.
book.tired = {
  keys: [
    [0, {}],
    [10, { crouch: 0.55, headPitch: 0.25, neck: -0.35, lid: 0.7, earL: -0.35, earR: -0.3, flopL: 0.4, flopR: 0.4, plates: -0.4, tailUp: -0.3, whisk: -0.2, breathe: 1.6 }],
    [17, { crouch: 0.6, headPitch: 0.3, neck: -0.38, lid: 0.95, earL: -0.4, earR: -0.35, flopL: 0.5, flopR: 0.5, plates: -0.45, tailUp: -0.3, mouth: 0.12, breathe: -1.4 }],
    [26, { crouch: 0.4, headPitch: 0.12, neck: -0.25, lid: 0.6, earL: -0.1, earR: -0.1, plates: -0.25 }],
    [36, {}],
  ],
};

// Засыпает: оседает, ложится, сворачивается калачиком нос к хвосту; пластины ложатся на шерсть, мотылёк — на ухо.
export const SLEEP: Pose = {
  lie: 1,
  curl: 1,
  headPitch: 0.42,
  neck: -1.0,
  headRoll: 0.35,
  headYaw: 0,
  lid: 1,
  earL: -0.25,
  earR: -0.1,
  flopL: 0.3,
  whisk: -0.3,
  plates: -1.3,
  tailCurl: 1.2,
  tailUp: -0.4,
  tailSide: 1,
  tailSway: 0,
  rear: 0,
  grav: 0,
  swing: 1.2,
  swingS: 0.6,
  eyeX: 0,
  eyeY: 0,
  breathe: 0,
  collarSpin: 0,
};
book.sleep_in = {
  keys: [
    [0, {}],
    [7, { crouch: 0.5, headPitch: -0.05, neck: -0.2, lid: 0.5, earL: 0, earR: 0, tailSide: 0.5 }],
    [18, { lie: 1, curl: 0.35, headPitch: 0.1, neck: -0.5, lid: 0.75, headRoll: 0.1, tailCurl: 0.5, tailSide: 1, plates: -0.4, swing: 0.6 }],
    [28, { ...SLEEP, lid: 0.95, plates: -0.9 }],
    [36, SLEEP],
  ],
  more(fr, f) {
    sleepMoth(fr, ramp(f, 18, 34));
  },
};
export function sleepMoth(fr: GFrame, k: number) {
  if (k <= 0) return;
  const free = fr.moth!;
  fr.moth = { ...free, rest: k > 0.98 ? 1 : 0, flap: k > 0.98 ? 0 : free.flap, stick: { socket: 'earR', k, off: [0, 0, 1.6] } };
}
book.sleep = {
  keys: [[0, SLEEP]],
  more(fr, f, t) {
    const q = (t / 4) * TAU * 2; // два вдоха за петлю
    fr.pose.breathe = Math.sin(q) * 1.3;
    fr.pose.headPitch = 0.42 + 0.03 * Math.sin(q);
    // во сне дёргается лапа (кадр 50), рядом подпрыгивает камешек — сила просыпается во сне
    const tw = bump(f, 48, 56);
    fr.pose.flZ = tw * 2.5;
    fr.pose.flX = tw * 1.5;
    // ухо с мотыльком вздрагивает (кадр 72), мотылёк перебирает лапками
    fr.pose.earR = -0.1 + 0.45 * bump(f, 70, 76);
    sleepMoth(fr, 1);
    const shuffle = f >= 70 && f < 78;
    fr.moth!.flap = shuffle ? (f - 70) * 0.3 : 0;
    fr.moth!.rest = shuffle ? 0 : 1;
    // на выдохе от носа уплывают вверх 2–3 песчинки и тают
    const nose = ground().p(16, 18, 4);
    const dust: Dust[] = [];
    for (let i = 0; i < 3; i++) {
      const life = (((t / 2 + i * 0.13) % 1) + 1) % 1;
      if (life > 0.55) continue;
      dust.push(puffAt([nose[0] + i * 1.4 + Math.sin(life * 9 + i), nose[1], nose[2] + life * 19 + i], 0.7 * (1 - life / 0.55), 0.7));
    }
    fr.world = { dust };
    const hp = PEBBLES[0];
    if (tw > 0.03) fr.world = { ...fr.world, erase: [[hp[0], hp[1], hp[2]]], stones: [[hp[0], hp[1], hp[2], tw * 2]] };
  },
};
// Просыпается: голова поднимается, мотылёк срывается с уха; потягивается — передние вперёд, зад вверх, зевает во
// всю пасть, язык сворачивается; встаёт, пластины взлетают на место со щелчком.
book.sleep_out = {
  keys: [
    [0, SLEEP],
    [6, { ...SLEEP, curl: 0.6, neck: -0.4, headPitch: 0, headRoll: 0.1, lid: 0.55, earL: 0.3, earR: 0.4, flopL: 0 }],
    [14, { lie: 0.55, curl: 0, stretch: 1, flX: 12, frX: 12, neck: -0.5, headPitch: -0.6, mouth: 1, tongue: 0.5, tongueUp: 0.8, lid: 0.9, earL: -0.5, earR: -0.5, plates: -1.2, tailUp: 0.6, swing: 0.4, tailSide: 0.4 }],
    [20, { lie: 0.3, stretch: 0.9, flX: 10, frX: 10, neck: -0.4, headPitch: -0.5, mouth: 0.8, tongue: 0.3, tongueUp: 0.9, lid: 0.85, earL: -0.3, earR: -0.3, plates: -1.2, tailUp: 0.7 }],
    [26, { lie: 0, stretch: 0, crouch: 0.2, mouth: 0, lid: 0.35, earL: 0.4, earR: 0.4, plates: 0.6, tailUp: 0.2 }],
    [30, { plates: -0.15 }],
    [36, {}],
  ],
  more(fr, f) {
    // после потягивания подбирает передние лапы, а не волочит их
    fr.pose.flZ = (fr.pose.flZ ?? 0) + 4 * bump(f, 19, 27); fr.pose.frZ = (fr.pose.frZ ?? 0) + 4 * bump(f, 20, 28);
    const k = 1 - ramp(f, 3, 10);
    if (k > 0) sleepMoth(fr, k);
    if (f >= 3) fr.moth = mixMoth(mothAt(ground(), 20, 18, 52, f, 1.5), mothIdle(0), ramp(f, 12, 36));
  },
};
// Вздрогнул: глаза распахнуты, прыжок прямо вверх, шерсть и пластины дыбом, камни ошейника разлетаются и стягиваются,
// отвес мотается и затухает за три качания.
book.wake_startled = {
  keys: [
    [0, SLEEP],
    [3, { ...SLEEP, lid: 0, pupil: 1, earL: 1, earR: 1, flopL: 0, curl: 0.6 }],
    [9, { lie: 0, curl: 0, lift: 18, footBody: 1, flZ: 3, frZ: 3, hlZ: 2, hrZ: 2, arch: 1, plates: 3.5, collarOut: 5, lid: 0, pupil: 1, earL: -0.8, earR: -0.8, mouth: 0.5, snarl: 1, tailUp: 1.4, tailStiff: 1, whisk: -0.6, swing: -1.4 }],
    [13, { lift: 16, footBody: 0.9, flZ: 1, frZ: 1, arch: 1, plates: 3.8, collarOut: 5.5, lid: 0, pupil: 1, earL: -0.8, earR: -0.8, mouth: 0.4, snarl: 1, tailUp: 1.4, tailStiff: 1, swing: 1.1 }],
    [18, { crouch: 0.5, arch: 0.6, plates: 1.5, collarOut: 2, lid: 0.05, pupil: 1, earL: -0.5, earR: -0.5, tailUp: 1, tailStiff: 0.6, swing: -0.8 }],
    [23, { crouch: 0.1, arch: 0.1, plates: -0.2, collarOut: 0, lid: 0.2, pupil: 0.6, earL: 0.4, earR: 0.4, swing: 0.45 }],
    [26, { swing: -0.2 }],
    [29, {}],
  ],
  more(fr, f) {
    if (f < 3) sleepMoth(fr, 1);
    else fr.moth = mixMoth(mothAt(ground(), 10, -22, 90, f, -1), mothIdle(0), ramp(f, 12, 29));
    fr.planted = f < 4 || f > 17 ? ALL4 : [];
  },
};

// ------------------------------------------------------------------ сборка
function keyedFrame(anim: string, t: number, D: number): GFrame {
  const spec = book[anim];
  const fr = base(t, D);
  const f = t * 24;
  fr.pose = keyed(spec.keys, f, fr.pose);
  spec.more?.(fr, f, t);
  return finish(fr);
}

export function frameOf(anim: string, t: number, side: number, seconds: number): GFrame {
  const yaw = REST_YAW + (side * Math.PI) / 8;
  if (anim === 'walk') return walkPose(t, yaw);
  if (anim === 'idle') return finish(base(t, seconds));
  if (anim === 'turn') {
    // поворот на месте: переступает лапами (маленький шаг), голова ведёт
    const fr = base(t % 3, 3);
    fr.yaw = yaw;
    const ph = (t * 2) % 1;
    for (const [k, leg] of LEGS) {
      const q = quadFoot(ph, leg, 6);
      fr.pose[k + 'X'] = q.forward;
      fr.pose[k + 'Z'] = q.lift * 3;
    }
    fr.pose.headYaw = 0.25;
    fr.moth = mothIdle(t % 3, yaw);
    fr.pebble = restPebble(yaw);
    return finish(fr);
  }
  if (anim === 'prepare_walk') {
    // 0–12: покой → кадр 0 шага; 12–24: обратно
    const f = t * 24;
    const k = f <= 12 ? smooth(f / 12) : smooth((24 - f) / 12);
    const a = finish(base(0, 3)),
      b = walkPose(0, REST_YAW);
    const pose: Pose = {};
    for (const n of new Set([...Object.keys(a.pose), ...Object.keys(b.pose)])) pose[n] = lerp(a.pose[n] ?? 0, b.pose[n] ?? 0, k);
    return finish({
      pose,
      yaw: REST_YAW,
      feet: {},
      tail: [],
      moth: mixMoth(a.moth!, b.moth!, k),
      pebble: { at: a.pebble!.at.map((v, i) => lerp(v, b.pebble!.at[i], k)) as V3, spin: lerp(a.pebble!.spin, b.pebble!.spin, k) },
      planted: ALL4,
    });
  }
  const f2 = form2Frame(anim, t, seconds) ?? trick2Frame(anim, t, seconds) ?? extraFrame(anim, t, seconds);
  if (f2) return f2;
  if (book[anim]) return keyedFrame(anim, t, seconds);
  const tr = trickFrame(anim, t, seconds);
  if (tr) return tr;
  return finish(base(0, 3));
}
