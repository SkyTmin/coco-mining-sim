// МЕТРОНОМ. Таблица всех действий Сциллы: длительность, базовая поза в начале и в конце,
// моменты контакта и события. Правило эталона (боссы 12–14): «мозг — метроном» —
// рисунок подстраивается под эти числа, а не наоборот. Кадр контакта = кадр события
// с точностью до кадра 24 к/с. Менять числа может только сводящий.
//
// Темп — по живому раку-богомолу (Odontodactylus scyllarus), замедленный, чтобы читалось:
// настоящий удар длится меньше 3 мс (Patek et al., Nature 2004) — его не видно ни при какой
// частоте кадров, поэтому удар — 1–2 кадра смаза и вспышка пузыря, а замах — долгий.
// Глаза двигаются каждый сам по себе: один следит, другой сканирует (Daly et al. 2016).
// Угрожающая стойка (meral spread): встаёт, раскрывает «руки» и показывает пятна.
// Добычу бьёт несколько раз, пока раковина не треснет; пустые раковины копятся у входа.

import type { Base, EvType } from './state';

export type ActName =
  | 'idle'
  | 'look'
  | 'groom'
  | 'walk'
  | 'stalk'
  | 'turn'
  | 'freeze'
  | 'pick'
  | 'place'
  | 'strike'
  | 'strike2'
  | 'grab'
  | 'eat'
  | 'toss'
  | 'spread'
  | 'tap'
  | 'slowmo'
  | 'vision'
  | 'emerge'
  | 'enter'
  | 'hide'
  | 'doorIdle'
  | 'doorLook'
  | 'dig'
  | 'peek'
  | 'sink'
  | 'seal'
  | 'sleep'
  | 'bust';

export interface ActEv {
  t: number;
  type: EvType;
  /** Какая точка тела — место события. */
  at?: 'clubL' | 'clubR' | 'mouth' | 'telson' | 'tail' | 'door' | 'center' | 'target';
  power?: number;
}

export interface ActDef {
  /** Длительность, с; 0 — задаёт мозг (ход, поворот, сон). */
  dur: number;
  from: Base;
  to: Base;
  loop?: boolean;
  /** Моменты контакта кулака (кадр удара). */
  hits?: number[];
  ev?: ActEv[];
  /** Окно рапида: [начало спада, полностью медленно, начало возврата, обычный ход], масштаб. */
  slow?: { t: [number, number, number, number]; k: number };
  /** Подпись для листов и отчёта. */
  ru: string;
}

/** Анатомия-договор (мировые пиксели от точки ног — середины под панцирем). */
/** Масштаб героя против первой мерки (104 px): сводящий увеличил героя, чтобы картину нёс он. */
export const HERO_K = 1.3;

export const BODY = {
  /** Длина от кончиков глаз до хвостового веера (вытянут). */
  len: 135,
  /** Куда достаёт кулак в кадр удара: вперёд от точки ног, высота над песком. */
  reach: 52,
  reachZ: 5,
  /** Рот (где держит еду и камень): вперёд, высота. */
  mouth: 29,
  mouthZ: 12,
  /** Глаза: вперёд, высота в обычной стойке. */
  eyes: 44,
  eyesZ: 26,
  /** Хвостовой веер: назад от точки ног. */
  tail: -68,
  /** Высунувшись из норы (база door): насколько точка ног ниже песка и наклон вверх. */
  doorSink: 0.62,
  /** Стоя у входа «спиной к норе», точка ног в стольких пикселях от центра входа. */
  doorFront: 57,
};

/** Скорость хода, пикс/с (живой рак ходит неспешно; крадучись — вдвое медленнее). Шаг — 0,7 с. */
export const WALK = { speed: 28, stalk: 13, cycle: 0.8, turnRate: 1.3 };

export const ACTS: Record<ActName, ActDef> = {
  // ——— Покой на песке ———
  idle: { dur: 4.0, from: 'out', to: 'out', loop: true, ru: 'покой: дышит плавничками, глаза бродят' },
  look: { dur: 3.2, from: 'out', to: 'out', ru: 'глаза врозь: один следит, другой сканирует' },
  groom: { dur: 3.6, from: 'out', to: 'out', ru: 'чистит глаза и усики ногочелюстями' },
  walk: { dur: 0, from: 'out', to: 'out', ru: 'ход' },
  stalk: { dur: 0, from: 'out', to: 'out', ru: 'крадётся' },
  turn: { dur: 0, from: 'out', to: 'out', ru: 'разворот переступанием' },
  freeze: {
    dur: 2.6,
    from: 'out',
    to: 'out',
    ev: [{ t: 0.1, type: 'sandPuff', at: 'center', power: 0.3 }],
    ru: 'замер: прижался к песку, глаза следят за тенью',
  },

  // ——— Камни ———
  pick: {
    dur: 1.4,
    from: 'out',
    to: 'out',
    ev: [{ t: 0.8, type: 'stoneLift', at: 'mouth' }],
    ru: 'поднял камень',
  },
  place: {
    dur: 1.4,
    from: 'out',
    to: 'out',
    ev: [{ t: 0.7, type: 'stoneDrop', at: 'mouth' }],
    ru: 'положил камень на вал у норы',
  },

  // ——— Охота ———
  strike: {
    dur: 2.0,
    from: 'out',
    to: 'out',
    hits: [0.92],
    ev: [
      { t: 0.92, type: 'hit', at: 'target', power: 0.8 },
      { t: 0.96, type: 'collapse', at: 'target', power: 0.6 },
    ],
    ru: 'удар: долгий взвод, кулак, пузырь',
  },
  strike2: {
    dur: 1.1,
    from: 'out',
    to: 'out',
    hits: [0.5],
    ev: [
      { t: 0.5, type: 'hit', at: 'target', power: 1.0 },
      { t: 0.54, type: 'collapse', at: 'target', power: 0.8 },
      { t: 0.54, type: 'crack', at: 'target' },
    ],
    ru: 'добивающий: раковина трескается',
  },
  grab: {
    dur: 1.2,
    from: 'out',
    to: 'out',
    ev: [{ t: 0.55, type: 'grab', at: 'target' }],
    ru: 'подтянул добычу ногочелюстями',
  },
  eat: {
    dur: 5.2,
    from: 'out',
    to: 'out',
    ev: [
      { t: 1.0, type: 'crumbs', at: 'mouth' },
      { t: 2.2, type: 'crumbs', at: 'mouth' },
      { t: 3.4, type: 'crumbs', at: 'mouth' },
      { t: 4.4, type: 'crumbs', at: 'mouth' },
    ],
    ru: 'ест',
  },
  toss: {
    dur: 1.6,
    from: 'out',
    to: 'out',
    hits: [0.62],
    ev: [
      { t: 0.62, type: 'toss', at: 'clubR' },
      { t: 1.4, type: 'land', at: 'target' },
    ],
    ru: 'щелчком кулака отправил пустую раковину в кучу',
  },

  // ——— Сосед-рак-отшельник ———
  spread: {
    dur: 3.8,
    from: 'out',
    to: 'out',
    ev: [{ t: 1.0, type: 'threat', at: 'center' }],
    ru: 'угрожающая стойка: встал, раскрыл кулаки, показал пятна',
  },
  tap: {
    dur: 1.4,
    from: 'out',
    to: 'out',
    hits: [0.6],
    ev: [{ t: 0.6, type: 'hit', at: 'target', power: 0.35 }],
    ru: 'лёгкий щелчок по чужой раковине',
  },

  // ——— Секрет: рапид ———
  slowmo: {
    dur: 6.4,
    from: 'out',
    to: 'out',
    hits: [2.6],
    slow: { t: [0.9, 1.2, 4.6, 5.2], k: 0.05 },
    ev: [
      { t: 2.6, type: 'hit', at: 'target', power: 1.0 },
      { t: 3.5, type: 'collapse', at: 'target', power: 1.0 },
    ],
    ru: 'рапид: время почти стоит, кулак идёт, пузырь растёт и схлопывается вспышкой',
  },

  // ——— Облик 2: его глазами ———
  vision: {
    dur: 11.0,
    from: 'out',
    to: 'out',
    ev: [
      { t: 1.6, type: 'visionOn', at: 'center' },
      { t: 8.6, type: 'visionOff', at: 'center' },
    ],
    ru: 'смотрит на зрителя — мир его глазами: скрытые цвета и спиральный свет на хвосте',
  },

  // ——— Нора ———
  emerge: { dur: 2.4, from: 'door', to: 'out', ev: [{ t: 1.6, type: 'sandPuff', at: 'tail', power: 0.4 }], ru: 'вылез из норы' },
  enter: { dur: 2.4, from: 'out', to: 'door', ev: [{ t: 1.8, type: 'sandPuff', at: 'door', power: 0.4 }], ru: 'задом в нору' },
  hide: {
    dur: 1.0,
    from: 'out',
    to: 'hid',
    ev: [
      { t: 0.25, type: 'sandPuff', at: 'door', power: 1.0 },
      { t: 0.5, type: 'sandPuff', at: 'door', power: 0.6 },
    ],
    ru: 'рывок хвостом — нырнул в нору',
  },
  doorIdle: { dur: 4.0, from: 'door', to: 'door', loop: true, ru: 'высунулся из норы' },
  doorLook: { dur: 3.2, from: 'door', to: 'door', ru: 'из норы: глаза врозь' },
  dig: {
    dur: 4.4,
    from: 'door',
    to: 'door',
    ev: [
      { t: 1.2, type: 'sandThrow', at: 'mouth', power: 0.7 },
      { t: 2.6, type: 'sandThrow', at: 'mouth', power: 0.8 },
      { t: 4.0, type: 'sandThrow', at: 'mouth', power: 0.6 },
    ],
    ru: 'чистит нору: выносит и выбрасывает песок',
  },
  peek: { dur: 5.0, from: 'hid', to: 'door', ru: 'сначала глаза, потом весь: выглянул' },
  sink: { dur: 1.2, from: 'door', to: 'hid', ru: 'медленно ушёл в нору' },
  seal: {
    dur: 6.0,
    from: 'door',
    to: 'hid',
    ev: [
      { t: 1.4, type: 'sealStone', at: 'door' },
      { t: 2.9, type: 'sealStone', at: 'door' },
      { t: 4.4, type: 'sealStone', at: 'door' },
    ],
    ru: 'на ночь затягивает камни во вход',
  },
  sleep: { dur: 0, from: 'hid', to: 'hid', ru: 'ночь: дверь закрыта' },
  bust: {
    dur: 3.6,
    from: 'hid',
    to: 'door',
    hits: [0.8, 1.6, 2.5],
    ev: [
      { t: 0.8, type: 'thud', at: 'door', power: 0.4 },
      { t: 1.6, type: 'thud', at: 'door', power: 0.6 },
      { t: 2.5, type: 'doorBurst', at: 'door', power: 1.0 },
    ],
    ru: 'утро: два глухих удара изнутри, третьим вышибает затворку',
  },
};
