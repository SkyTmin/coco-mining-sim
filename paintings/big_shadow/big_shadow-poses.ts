// Позы и сюжеты «Тени больше хозяина», кадры при 24 к/с. Канал без ключа = 0.
// Тень (big_shadow-dragon.ts): head — голова и шея опускаются, reach — шея тянется, jaw — пасть, wing — крыло (+
// расправлено, − сложено), tail — хвост, breathe — грудь, shut — глаз закрыт, lean — корпус назад от лап.
// Свеча: gust — порыв, пламя гнётся вбок, tallAdd — пламя ниже/выше, dim — свет слабеет, unlit — свеча не горит.
// Птичка: shake — бумага дрожит, spin — крутится на палочке (1 = пол-оборота, 2 = полный).
import { keyframer, type Track } from '../../tools/creatures/kit/pet-moves';
import { everyday } from '../../tools/creatures/rig/figure';
import type { Animation } from '../../tools/creatures/types';

export const clips: Record<string, Animation> = {
  ...everyday,
  idle: { seconds: 3, loop: true },
  walk: { seconds: 1, loop: true },
  look: { seconds: 1.5 },
  fidget_a: { seconds: 3 },
  fidget_b: { seconds: 2.5 },
  happy: { seconds: 2 },
  hatch: { seconds: 2.5 },
  sleep: { seconds: 3, loop: true },
  sleep_in: { seconds: 1.5 },
  sleep_out: { seconds: 1.5 },
  wake_startled: { seconds: 1 },
  tired: { seconds: 1.5 },
  trick: { seconds: 8 },
};

/** Спит: голова на лапах, крыло сложено, хвост подобран, глаз закрыт; свеча оплыла и горит ниже. */
export const sleeping = { head: 1.3, reach: -0.3, wing: -0.8, tail: 0.6, shut: 1, dim: 0.22, tallAdd: -0.6 };

const tracks: Record<string, Track> = {
  // Дышит: грудь поднимается, кончик хвоста шевелится.
  idle: [[0, {}], [36, { breathe: 1, tail: 0.3 }], [72, {}]],
  // «Косится на птичку»: голова опускается к хозяину, пасть чуть приоткрыта.
  look: [[0, {}], [8, { head: 0.45, reach: 0.05 }], [26, { head: 0.5, reach: 0.06, jaw: 0.1 }], [36, {}]],
  // «Зевает»: голову вверх, пасть во всю ширь, глаз жмурится.
  fidget_a: [[0, {}], [12, { head: -0.25, breathe: 0.6 }], [22, { head: -0.3, jaw: 1, breathe: 1, wing: 0.2, shut: 0.6 }],
    [44, { head: -0.3, jaw: 1, breathe: 0.8, wing: 0.25, shut: 0.7 }], [54, { head: -0.05, jaw: 0.1 }], [72, {}]],
  // «Расправляет крыло»: потянулся, крыло во всю стену, взмах и обратно.
  fidget_b: [[0, {}], [14, { wing: 1, tail: 0.6, lean: 0.3 }], [30, { wing: 1, tail: 0.7, lean: 0.3 }], [38, { wing: -0.3, tail: 0.2 }],
    [46, { wing: 0.3 }], [60, {}]],
  // «Рык» (тап): встаёт на дыбы, пасть и крыло настежь, бумажную птичку трясёт.
  happy: [[0, {}], [5, { lean: -0.3, head: 0.1 }], [12, { lean: 1, jaw: 1, wing: 1, head: -0.2, gust: 0.35, shake: 1 }],
    [24, { lean: 0.8, jaw: 0.9, wing: 0.9, head: -0.2, gust: 0.2, shake: 1 }], [34, { lean: 0.1, jaw: 0.1, wing: 0.2, shake: 0.3 }], [48, {}]],
  // «Свечу зажгли»: темно, чиркнула искра, пламя встаёт, из темноты проявляется спящая тень, просыпается и тянется.
  hatch: [[0, { ...sleeping, unlit: 1, dim: 1 }], [6, { ...sleeping, unlit: 0.85, dim: 1 }], [20, { ...sleeping, unlit: 0, dim: 0 }],
    [30, { head: 0.3, wing: 0 }], [42, { wing: 1, lean: 0.3, jaw: 0.4 }], [52, { wing: 0.2 }], [60, {}]],
  // «Свеча оплывает»: зевнул, голову на лапы, крыло сложил, глаз закрыл.
  sleep_in: [[0, {}], [12, { head: 0.6, reach: -0.1, jaw: 0.5, shut: 0.5, dim: 0.1 }], [24, { ...sleeping, jaw: 0.2 }], [36, sleeping]],
  sleep: [[0, sleeping], [36, { ...sleeping, breathe: 0.7 }], [72, sleeping]],
  sleep_out: [[0, sleeping], [10, { ...sleeping, shut: 0.3 }], [22, { head: 0.3, reach: -0.05, wing: 0.4, lean: 0.2 }], [36, {}]],
  // «Сквозняк»: порыв гнёт пламя, тень вздрагивает, крыло вскидывается.
  wake_startled: [[0, sleeping], [3, { ...sleeping, gust: 1, dim: 0.4, shut: 0 }],
    [7, { gust: 0.6, wing: 1, head: -0.3, lean: 0.6, jaw: 0.5, dim: 0.2 }], [14, { gust: 0.2, wing: 0.4, head: -0.1, lean: 0.2 }], [24, {}]],
  // «Свеча коптит»: голова клонится, пламя ниже, свет слабее.
  tired: [[0, {}], [12, { head: 0.5, wing: -0.3, dim: 0.15, tallAdd: -0.5, shut: 0.4 }],
    [26, { head: 0.55, wing: -0.3, dim: 0.15, tallAdd: -0.5, shut: 0.5 }], [36, {}]],
  // «Задуть свечу» (лайк, двойной тап): тень тянет голову к своей птичке, нюхает, набирает воздуха и дует — пламя
  // ложится, почти гаснет, в темноте птичка делает оборот на палочке. Свет возвращается: дракон смотрит в сторону,
  // будто ни при чём, птичку ещё трясёт.
  trick: [
    [0, {}], [16, { head: 0.6, reach: -0.05 }], [36, { head: 1.35, reach: -0.25 }],
    [44, { head: 1.3, reach: -0.22, shake: 0.6 }], [52, { head: 1.38, reach: -0.26, shake: 0.6 }], [60, { head: 1.32, reach: -0.22, shake: 0.6 }],
    [68, { head: 1.3, reach: -0.25, breathe: 1, jaw: 0.3, shake: 0.6 }],
    [76, { head: 1.25, reach: -0.25, breathe: 0.2, jaw: 0.6, gust: 1, dim: 0.3, shake: 1 }],
    [84, { head: 1.25, reach: -0.25, jaw: 0.6, gust: 1, dim: 0.9, tallAdd: -1, shake: 0.5 }],
    [100, { head: -0.15, gust: 0.6, dim: 0.92, tallAdd: -1 }],
    [112, { head: -0.2, gust: 0.2, dim: 0.3, tallAdd: -0.4, shake: 0.8 }],
    [124, { head: -0.25, shake: 0.8 }], [150, { head: -0.2, shake: 0.2, tail: 0.5 }], [170, { head: -0.05, tail: 0.3 }], [192, {}],
  ],
};

export const poseAt = keyframer({
  tracks,
  strict: true,
  linear: new Set(['spin']),
  lanes: {
    trick: { spin: [[0, 0], [80, 0], [98, 2], [192, 2]] },
  },
});
