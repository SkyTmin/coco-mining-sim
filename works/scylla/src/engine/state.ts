// Общее состояние картины на кадр: что знают все три роли («Тело», «Техники», «Мир»).
// Пишет его только мозг (brain.ts); рисовальщики читают. Точки тела (pts) пишет «Тело».

import type { ActName } from './acts';

/** Холст картины, пиксели. */
export const W = 288;
export const H = 216;
/** Камера: синус угла над песком (0,5 — 30°: видна спина и бок). */
export const CAM_SE = 0.5;
/** Экранная высота точки мира y = 0 (дальний край песка). */
export const HORIZ = 84;

/** Пол → экран: мировая точка песка (x, y, z) → пиксель холста. */
export const toScreen = (x: number, y: number, z = 0): [number, number] => [
  x,
  HORIZ + y * CAM_SE - z * Math.sqrt(1 - CAM_SE * CAM_SE),
];

/** Нора (U-образная, вход на песке). Центр отверстия и радиус по песку. */
export const DOOR = { x: 150, y: 156, r: 13 };
/** Куча раковин у входа (мусорная куча-«миддн» — у настоящих раков-богомолов она есть). */
export const MIDDEN = { x: 202, y: 150 };
/** Где лежат камни, пока их не принесли к норе. */
export const STONE_BED = { x: 66, y: 146 };
/** Границы, где ходит герой. */
export const FIELD = { x0: 34, x1: 258, y0: 112, y1: 232 };

export type Base = 'out' | 'door' | 'hid';

export interface Obj {
  id: number;
  kind: 'stone' | 'shell' | 'clamShell';
  x: number;
  y: number;
  /** Поворот по песку, рад. */
  rot: number;
  /** Размер (1 — обычный). */
  size: number;
  /** Номер облика (узор, оттенок). */
  look: number;
  /** Полёт: откуда, куда и когда (секунды жизни T). Пока летит — x, y не трогать. */
  fly?: { x0: number; y0: number; x1: number; y1: number; T0: number; T1: number; h: number };
  /** Когда лёг (для пыли и оседания). */
  at: number;
  /** Раковина: разбита 0…1 (съеденная — 1; нет поля — целая). */
  crack?: number;
}

export type PreyKind = 'snail' | 'crab' | 'clam';
export type PreyMode =
  | 'crawl' // ползёт/идёт по пути
  | 'stop' // стоит
  | 'stunned' // оглушён ударом (дрожит, втянулся)
  | 'hide' // втянулся в раковину
  | 'tumble' // кувыркается от удара
  | 'flee' // уходит прочь
  | 'filter' // моллюск: приоткрыт, сифон наружу
  | 'open' // моллюск: створки распахнуты ударом
  | 'held'; // у героя в лапах (его рисует «Тело»)

export interface Prey {
  id: number;
  kind: PreyKind;
  x: number;
  y: number;
  yaw: number;
  mode: PreyMode;
  /** Когда начался режим (T). */
  t0: number;
  /** Трещины раковины 0…1 (после второго удара — разбита). */
  crack: number;
  look: number;
  /** Куда идёт (для crawl/flee). */
  tx: number;
  ty: number;
  speed: number;
}

export interface Fish {
  /** Тень большой рыбы над песком: идёт слева направо или справа налево. */
  T0: number;
  dur: number;
  dir: 1 | -1;
  y: number;
  size: number;
}

export interface WorldState {
  /** Камни у края норы (вал), камни-затворка во входе (seal), россыпь на песке. */
  rim: Obj[];
  seal: Obj[];
  stones: Obj[];
  midden: Obj[];
  /** Песок, осыпавшийся в нору 0…1 (копает — убирает). */
  fill: number;
  prey: Prey[];
  fish: Fish | null;
  /** Летящие предметы (брошенная раковина, разлёт камней затворки). */
  flying: Obj[];
}

export interface Hero {
  x: number;
  y: number;
  yaw: number;
  /** 0 — стоит на песке, 1 — целиком в норе. Между — высовывается из входа. */
  sink: number;
  base: Base;
  /** Пройдено шагами за всю жизнь, пикс (фаза ног = walked / длина шага: ноги идут по пути). */
  walked: number;
  /** Повёрнуто переступанием за жизнь, рад (фаза ног на развороте). */
  turned: number;
  /** Что держит ногочелюстями (рисует «Тело» через objPrims «Мира»). */
  held: { kind: 'stone' | 'shell' | 'snail' | 'clam' | 'clamShell'; look: number; crack: number } | null;
}

export interface ActNow {
  name: ActName;
  /** Время в действии, с (настоящие секунды, не масштабированные). */
  t: number;
  dur: number;
  /** Номер действия в жизни (для разнообразия рисунка: hash(n)). */
  n: number;
  /** Данные действия: точки пути, углы, цель, сила. */
  data: ActData;
}

export interface ActData {
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
  yaw0?: number;
  yaw1?: number;
  /** Цель (добыча, камень, зритель) — мировая точка. */
  tx?: number;
  ty?: number;
  /** Id добычи или камня. */
  id?: number;
  /** Скорость хода, пикс/с. */
  speed?: number;
  /** Ход крадучись. */
  crouch?: number;
}

/** Событие мозга: момент контакта или изменения мира. Рисунок откликается на него. */
export interface Ev {
  type: EvType;
  /** Время жизни (настоящие секунды). */
  T: number;
  /** Время мира в этот момент (замедляется в «рапиде»). */
  wt: number;
  x: number;
  y: number;
  z?: number;
  /** Экранная точка (если событие у части тела: кулак, рот). */
  sx?: number;
  sy?: number;
  power?: number;
  id?: number;
  /** Направление (рад, по песку). */
  dir?: number;
  kind?: string;
}

export type EvType =
  | 'hit' // кулак попал (сила power, kind — по чему)
  | 'collapse' // схлопнулся кавитационный пузырь (вспышка)
  | 'crack' // раковина треснула — осколки
  | 'sandThrow' // выбросил песок из норы
  | 'sandPuff' // облачко песка (сел, лёг, рывок в нору)
  | 'stoneLift'
  | 'stoneDrop'
  | 'grab' // взял добычу
  | 'crumbs' // ест: крошки
  | 'toss' // бросил пустую раковину
  | 'land' // предмет упал на песок
  | 'threat' // угрожающая стойка в полную силу
  | 'thud' // удар изнутри по затворке
  | 'doorBurst' // затворка вылетела
  | 'sealStone' // камень встал во вход
  | 'visionOn'
  | 'visionOff'
  | 'fishShadow'
  | 'poke'; // зритель тронул картину

export interface Pt {
  /** Экранные пиксели холста. */
  x: number;
  y: number;
  /** Мировая высота над песком. */
  z: number;
}
export type PointName =
  | 'center'
  | 'head'
  | 'mouth'
  | 'eyeL'
  | 'eyeR'
  | 'clubL'
  | 'clubR'
  | 'scaleL'
  | 'scaleR'
  | 'telson'
  | 'tail';
export type Points = Record<PointName, Pt>;

export interface Scene {
  /** Время жизни, с. */
  T: number;
  /** Время мира (вода, рыбы, частицы): в «рапиде» идёт медленнее. */
  wt: number;
  /** Масштаб времени мира сейчас: 1 — обычный, 0,05 — рапид. */
  ts: number;
  /** Свет дня: 1 — день, 0 — ночь. */
  day: number;
  /** Мир его глазами 0…1 (второй облик картины). */
  vision: number;
  act: ActNow;
  hero: Hero;
  world: WorldState;
  /** События за последние 20 с, по порядку. */
  events: Ev[];
  /** Точки тела из последнего кадра «Тела» (до первого кадра — запасные). */
  pts: Points;
  seed: number;
}
