// Книга поз Фальца. Время — кадры при 24 к/с, курс — 16 направлений (h · 22,5°, 0 — восток, 4 — к зрителю).
//
// Как устроены стыки. Любой клип начинается и кончается в одной из двух базовых поз: «стоит» (кадр 0 покоя) или
// «спит» (кадр 0 сна). Движок жизни ставит клипы в любом порядке, поэтому стык «конец одного → начало другого» всегда
// совпадает покадрово. Ходьба — отдельные клипы на каждый из 16 курсов: круг шага, две остановки (с фазы 0 и с фазы ½)
// и трогание с места; движок сам ведёт лиса по дуге и меняет курс на ходу, фаза шага не прерывается.
//
// Покой и все «бытовые» клипы рисуются для двух курсов: 2 (вполоборота вправо) и 6 (вполоборота влево). Второй —
// зеркало первого по позе (а не по картинке: свет всегда слева сверху).
import type { V3 } from '../../tools/creatures/rig/f15-rig';
import type { Rig } from '../../tools/creatures/rig/f15-rig';
import type { Px } from '../../tools/creatures/rig/px';
import { quadBob, quadFoot, quadRoll, type QuadLeg } from '../../tools/creatures/kit/quad-gait';
import { restFeet, type Pose, type TailSet } from './fox-figure';

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (u: number) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Колокол 0 → 1 → 0 на отрезке [a, b] (кадры). */
export const bump = (f: number, a: number, b: number) => (f <= a || f >= b ? 0 : Math.sin((Math.PI * (f - a)) / (b - a)));
/** Плавный подъём 0 → 1 на отрезке [a, b]. */
export const ramp = (f: number, a: number, b: number) => smooth((f - a) / (b - a));

export const HEADINGS = 16;
export const yawOf = (h: number) => (h * Math.PI) / 8;
/** Курсы покоя: вполоборота вправо и влево. */
export const REST_H = [2, 6] as const;

// ------------------------------------------------------------------ кадр позы
export interface FFrame {
  pose: Pose;
  /** Курс тела (радианы). */
  yaw: number;
  /** Тень под телом: точка в мире героя (x, глубина) и размер; `a` — плотность. */
  shadow?: { at: [number, number]; r: number; a: number } | null;
  /** Предметы в риге героя (журавлики, лист, кисть): рисуются тем же светом. `pts` — точки тела. */
  props?: (r: Rig, pts: Record<string, V3>) => void;
  /** След мира под телом (в пикселях поля, слой сдвинут на раму `B`; `off` — куда клип сдвинут от дома). */
  world?: (px: Px, B: number) => void;
  /** Поверх тела (искры, мазок энсо) в пикселях поля. */
  after?: (px: Px, B: number) => void;
  /** Тёмная комната вместо горящей свечи (второй облик): рисуется фоном под героем. */
  dark?: number;
  /** Части рига, которые выходят поверх рамы. */
  overTags?: string[];
  planted?: string[];
}

/** Ступни из каналов позы: `flX` — вперёд, `flY` — вбок, `flZ` — вверх (единицы лиса). */
export function feetFor(p: Pose): Record<string, V3> {
  const out: Record<string, V3> = {};
  for (const k of ['fl', 'fr', 'hl', 'hr']) {
    const r = restFeet[k];
    out[k] = [r[0] + (p[k + 'X'] ?? 0), r[1] + (p[k + 'Y'] ?? 0), p[k + 'Z'] ?? 0];
  }
  return out;
}
/** Хвосты из каналов позы. */
export function tailsFor(p: Pose): TailSet {
  return {
    count: p.tailN ?? (p.form ? lerp(3, 9, clamp(p.form)) : 3),
    fan: p.tailFan ?? 0.4,
    up: p.tailUp ?? 0.2,
    sway: p.tailSway ?? 0.5,
    phase: p.tailPh ?? 0,
    wrap: p.tailWrap ?? 0,
    kink: p.tailKink ?? 0,
    kinkAt: p.kinkAt ?? 2,
  };
}

// ------------------------------------------------------------------ зеркало курса 2 ↔ 6
const NEG = ['headYaw', 'headRoll', 'roll', 'bend', 'yawB', 'turn', 'eyeX', 'tailWrap', 'y', 'cross'];
const SWAP: [string, string][] = [
  ['earL', 'earR'],
  ['foldL', 'foldR'],
  ['winkL', 'winkR'],
];
const LEG_SWAP: [string, string][] = [
  ['fl', 'fr'],
  ['hl', 'hr'],
];
export function mirrorPose(p: Pose): Pose {
  const o: Pose = { ...p };
  for (const k of NEG) if (k in p) o[k] = -p[k];
  for (const [a, b] of SWAP) {
    if (a in p || b in p) {
      o[a] = p[b] ?? 0;
      o[b] = p[a] ?? 0;
    }
  }
  for (const [a, b] of LEG_SWAP)
    for (const ax of ['X', 'Y', 'Z']) {
      const A = a + ax,
        Bk = b + ax;
      if (A in p || Bk in p) {
        const va = p[A] ?? 0,
          vb = p[Bk] ?? 0;
        o[A] = ax === 'Y' ? -vb : vb;
        o[Bk] = ax === 'Y' ? -va : va;
      }
    }
  for (const k of Object.keys(p)) if (k.startsWith('pawTurn_')) o[k] = -p[k];
  if ('pawTurn_fl' in p || 'pawTurn_fr' in p) {
    o.pawTurn_fl = -(p.pawTurn_fr ?? 0);
    o.pawTurn_fr = -(p.pawTurn_fl ?? 0);
  }
  return o;
}

// ------------------------------------------------------------------ покой
/** Длина круга покоя, с. Клип покоя внутри длинного клипа идёт целым числом кругов. */
export const IDLE_S = 3;
/** Число кругов покоя на клип длиной D с (целое — первый и последний кадр совпадают с кадром 0 покоя). */
export function idleClock(t: number, D: number) {
  const n = Math.max(1, Math.round(D / IDLE_S));
  return (t / D) * n * TAU;
}
/**
 * Живой покой в «часах» q (радианы, 0 — кадр 0 = поза «стоит»). Всё — синусы с нулём в q = 0: дыхание граней,
 * хвосты качаются по очереди (у каждого своя фаза — разность с нулевой фазой), голова осматривается, ухо дёргается,
 * раз за круг моргает.
 */
export function idlePose(q: number, form = 0): Pose {
  const u = (((q / TAU) % 1) + 1) % 1;
  const f = u * 72;
  return {
    form,
    breathe: Math.sin(q),
    bob: -0.25 * Math.sin(q),
    headYaw: 0.14 * Math.sin(q) + 0.05 * Math.sin(2 * q),
    headPitch: -0.04 * Math.sin(2 * q),
    headRoll: 0.05 * Math.sin(q),
    tailPh: q,
    earL: 0.5 * bump(f, 30, 35) - 0.2 * bump(f, 35, 40),
    earR: 0.12 * Math.sin(q),
    lid: bump(f, 50, 55) ** 0.7,
    eyeX: 0.4 * Math.sin(q),
  };
}

// ------------------------------------------------------------------ ходьба
export const WALK = {
  /** Кадров на круг шага (0,75 с). */
  cycle: 18,
  /** Длина шага за круг в единицах лиса (в мире — ×FOX). */
  stride: 22,
  /** Остановка с фазы 0 / ½ и трогание — по 4 кадра после круга. */
  haltA: 18,
  haltB: 22,
  start: 26,
  frames: 30,
};
const LEGS: [string, QuadLeg][] = [
  ['hl', 'hindL'],
  ['fl', 'foreL'],
  ['hr', 'hindR'],
  ['fr', 'foreR'],
];
/** Поза шага в фазе ph (0…1): боковая последовательность, голова почти ровно, хвосты S-волной с запаздыванием. */
export function walkPose(ph: number, form = 0): Pose {
  ph = ((ph % 1) + 1) % 1;
  const p: Pose = { form };
  for (const [k, leg] of LEGS) {
    const q = quadFoot(ph, leg, WALK.stride);
    p[k + 'X'] = q.forward;
    p[k + 'Z'] = q.lift * 3.2;
  }
  const bob = quadBob(ph);
  Object.assign(p, {
    bob: bob * 0.55,
    roll: 0.035 * quadRoll(ph),
    neck: -0.18,
    headPitch: 0.08 + bob * 0.02,
    headYaw: 0.03 * Math.sin(TAU * ph),
    earL: 0.25,
    earR: 0.25,
    lid: 0.05,
    tailSway: 0.9,
    tailPh: TAU * ph - 0.6,
    tailUp: 0.02,
    tailFan: 0.3,
    breathe: 0.3,
  });
  return p;
}
export function mixPose(a: Pose, b: Pose, k: number): Pose {
  const o: Pose = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = lerp(a[n] ?? dflt(n), b[n] ?? dflt(n), k);
  return o;
}
const DEFAULTS: Pose = { tailFan: 0.4, tailUp: 0.2, tailSway: 0.5, pupil: 0.3 };
const dflt = (n: string) => DEFAULTS[n] ?? 0;
/** Кадр клипа ходьбы: круг шага, остановки, трогание. */
export function walkFrame(fr: number, form = 0): Pose {
  if (fr < WALK.cycle) return walkPose(fr / WALK.cycle, form);
  const stand = idlePose(0, form);
  if (fr < WALK.haltB) return mixPose(walkPose(0, form), stand, smooth((fr - WALK.haltA + 1) / 5));
  if (fr < WALK.start) return mixPose(walkPose(0.5, form), stand, smooth((fr - WALK.haltB + 1) / 5));
  return mixPose(stand, walkPose(0, form), smooth((fr - WALK.start + 1) / 5));
}

// ------------------------------------------------------------------ ключи
export type Keys = [number, Pose][];
/** Значение ключей в кадре f: канал без ключа берёт живой покой `base`. Между ключами — плавно. */
export function keyed(K: Keys, f: number, base: Pose): Pose {
  const out: Pose = { ...base };
  let i = K.findIndex(([at]) => at >= f);
  if (i < 0) i = K.length - 1;
  const [fb, kb] = K[i];
  const [fa, ka] = i > 0 ? K[i - 1] : K[i];
  const u = fb > fa ? smooth((f - fa) / (fb - fa)) : 1;
  for (const n of new Set([...Object.keys(ka), ...Object.keys(kb)])) {
    const a = ka[n] ?? base[n] ?? dflt(n),
      b = kb[n] ?? base[n] ?? dflt(n);
    out[n] = f >= fb ? b : a + (b - a) * u;
  }
  return out;
}

// ------------------------------------------------------------------ сон
/** Поза «спит» (курс 2): лёг, бок к хвостам, морда к зрителю на лапах, глаза закрыты, хвосты лежат. */
export const SLEEP: Pose = {
  lie: 1,
  bend: 0.5,
  headYaw: 1.0,
  headPitch: 0.35,
  lid: 1,
  tailWrap: 1,
  tailFan: 0.1,
  tailUp: 0,
  tailSway: 0.15,
  earL: -0.35,
  earR: -0.35,
  footBody: 0.6,
};
/** Сон: грани дышат медленно (круг 4 с), кончик хвоста вздрагивает, уши обмякли. */
export function sleepPose(t: number, D: number, form = 0): Pose {
  const n = Math.max(1, Math.round(D / 4));
  const q = (t / D) * n * TAU;
  return { ...SLEEP, form, breathe: 1.4 * Math.sin(q), bob: -0.4 * Math.sin(q), tailPh: q, earR: -0.35 + 0.15 * Math.max(0, Math.sin(q * 2 - 1)) ** 6 };
}
