// «Техники» — память роли: какие события уже отработаны, где был кулак в кадр контакта, и
// сброс, если время пошло назад (новый прогон или сценарий). Только детерминированное: одна и
// та же последовательность событий даёт ту же память.

import type { ActName } from '../engine/acts';
import type { Ev, EvType, Scene } from '../engine/state';
import { toScreen } from '../engine/state';

export interface Rec {
  e: Ev;
  /** Зерно рисунка события (от времени и места — стабильно). */
  seed: number;
  /** Действие, в котором случилось событие. */
  act: ActName;
  actN: number;
  /** Точка контакта на экране (кулак в кадр события) — ставится в первом кадре после Тела. */
  cx?: number;
  cy?: number;
  /** Кадр действия, в котором событие пришло. */
  f: number;
  /** Песок под событием (экран). */
  gx: number;
  gy: number;
  /** Цель действия в кадр события (камень, добыча) — мировая точка. */
  tx?: number;
  ty?: number;
}

const TYPES: EvType[] = [
  'hit', 'collapse', 'crack', 'sandThrow', 'sandPuff', 'stoneLift', 'stoneDrop', 'grab', 'crumbs', 'toss', 'land',
  'threat', 'thud', 'doorBurst', 'sealStone', 'visionOn', 'visionOff', 'fishShadow', 'poke',
];

const keyOf = (e: Ev) => `${e.type}:${e.T.toFixed(4)}:${e.x.toFixed(1)}:${e.y.toFixed(1)}`;

export const M = {
  S: null as Scene | null,
  lastT: -1,
  seen: new Map<string, Rec>(),
  recs: [] as Rec[],
  /** Свежие записи этого кадра (для слоя пола: впечатать один раз). */
  fresh: [] as Rec[],
  resets: 0,
};

type ResetFn = () => void;
const onReset: ResetFn[] = [];
export const whenReset = (f: ResetFn) => onReset.push(f);

/** Свести память с кадром. Зовётся первым делом в paintFloor. */
export function sync(S: Scene): void {
  if (M.S !== S || S.T < M.lastT - 1e-6) {
    M.S = S;
    M.seen.clear();
    M.recs = [];
    M.resets++;
    for (const f of onReset) f();
  }
  M.lastT = S.T;
  M.fresh = [];
  for (const e of S.events) {
    const k = keyOf(e);
    if (M.seen.has(k)) continue;
    const [gx, gy] = toScreen(e.x, e.y, 0);
    const r: Rec = {
      e,
      seed: (Math.round(e.T * 240) % 50021) + TYPES.indexOf(e.type) * 0.173 + (Math.round(e.x * 3) % 97) * 0.0131,
      act: S.act.name,
      actN: S.act.n,
      // Кадр прихода — по времени события, а не по кадру, когда слой его заметил (кадры могут пропускаться).
      f: Math.round((S.act.t - (S.T - e.T)) * 24),
      gx,
      gy,
    };
    M.seen.set(k, r);
    M.recs.push(r);
    M.fresh.push(r);
  }
  // Память событий — 30 с (мозг держит 20 с; лишнее — на долгие следы).
  if (M.recs.length && S.T - M.recs[0].e.T > 30) {
    const keep = M.recs.filter((r) => S.T - r.e.T <= 30);
    for (const r of M.recs) if (S.T - r.e.T > 30) M.seen.delete(keyOf(r.e));
    M.recs = keep;
  }
}

/** Возраст события во времени мира (в рапиде идёт ×0,05). */
export const wage = (S: Scene, r: Rec) => S.wt - r.e.wt;
/** Возраст в настоящих секундах. */
export const rage = (S: Scene, r: Rec) => S.T - r.e.T;
/** Кадр события: событие пришло в этом кадре. */
export const isNow = (S: Scene, r: Rec) => S.T - r.e.T < 1 / 48;
