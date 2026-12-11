// Треки 24 к/с и кривые. Правило эталона: поза техники считается от времени техники `t`
// (квант — Math.floor(t * 24)), а не от общего счётчика; между ключами — кривые с разгоном и
// торможением; запаздывающие части — те же ключи со сдвигом времени.

export const FPS = 24;
export const TAU = Math.PI * 2;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Доля пути отрезка [a, b] (0 до a, 1 после b). */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a || 1e-9));
/** Квант времени техники: время кадра 24 к/с, в котором лежит t. */
export const q24 = (t: number) => Math.floor(t * FPS + 1e-6) / FPS;

export const ease = {
  lin: (u: number) => u,
  in: (u: number) => u * u,
  out: (u: number) => 1 - (1 - u) * (1 - u),
  inOut: (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2),
  in3: (u: number) => u * u * u,
  out3: (u: number) => 1 - (1 - u) ** 3,
  inOut3: (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  /** Перелёт за цель и возврат (проводка удара). */
  back: (u: number, s = 1.7) => 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2,
  sine: (u: number) => 0.5 - Math.cos(Math.PI * u) / 2,
};
export type EaseName = keyof typeof ease;

/** Ключ трека: время, значения, кривая подхода к этому ключу. */
export interface Key<P> {
  t: number;
  v: Partial<P>;
  e?: EaseName;
}

/**
 * Поза по ключам: каждый ключ наследует значения предыдущего; между ключами — кривая ключа,
 * к которому идём. `def` — значения по умолчанию (базовая поза).
 */
export function trk<P extends Record<string, number>>(def: P, keys: Key<P>[], t: number): P {
  const full: P[] = [];
  let cur = { ...def };
  for (const k of keys) {
    cur = { ...cur, ...k.v } as P;
    full.push(cur);
  }
  if (!keys.length || t <= keys[0].t) return { ...(full[0] ?? def) };
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i].t) {
      const a = full[i - 1];
      const b = full[i];
      const u = ease[keys[i].e ?? 'inOut']((t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t));
      const o = {} as Record<string, number>;
      for (const n in b) o[n] = lerp(a[n] ?? 0, b[n] ?? 0, u);
      return o as P;
    }
  }
  return { ...full[full.length - 1] };
}

/** Смешать две позы: k = 0 — a, 1 — b. */
export function mixPose<P extends Record<string, number>>(a: P, b: P, k: number): P {
  const o = {} as Record<string, number>;
  for (const n in a) o[n] = lerp(a[n], b[n] ?? a[n], k);
  for (const n in b) if (!(n in o)) o[n] = b[n];
  return o as P;
}

/**
 * Затухающий мах после остановки (перелёт и успокоение): смещение части, которая
 * догоняет тело, через `dt` секунд после рывка силой `amp`.
 */
export const settle = (dt: number, amp: number, freq = 2.2, damp = 3.2) =>
  dt < 0 ? 0 : amp * Math.exp(-damp * dt) * Math.cos(TAU * freq * dt);

/** Детерминированный шум 0…1 по целым и семени. */
export function hash(i: number, s = 0): number {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Генератор случайных чисел с семенем (mulberry32). Только мозгу: рисунок берёт hash(). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Угол к [−π, π]. */
export const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Номер кадра действия по его времени (кадры идут ровно по 1/24 с от начала действия). */
export const frameOf = (actT: number) => Math.round(actT * FPS);
/**
 * Кадр, на котором видно событие с моментом `t` из таблицы acts.ts: мозг шлёт событие в том
 * шаге, где время действия перешло через t, — это кадр ceil(t·24). На нём и поза контакта.
 */
export const evFrame = (t: number) => Math.ceil(t * FPS - 1e-6);
