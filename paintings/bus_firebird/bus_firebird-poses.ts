// Позы и сюжеты «Жар-птицы на остановке», кадры при 24 к/с. Канал без ключа = 0.
// Птица (bus_firebird-bird.ts): head — голова к дороге, preen — голова к крылу, wing — крыло (+ веером, − сложено),
// tail — хвост распущен, sway — хвост качнулся, crest — хохолок поднят, blink — глаз закрыт, breathe — грудь,
// ticket — билетик в клюве. Мозаика: hide — птица уходит в фон (от головы), appear — выкладывается обратно (от
// хвоста), unlaid — плитки ещё не выложены (появление). Автобус: busOn, busX — левый край в поле, door — двери.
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
  trick: { seconds: 9 },
};

/** Спит: голова под крылом, глаз закрыт, крыло и хвост подобраны, хохолок опущен. */
export const sleeping = { preen: 0.85, blink: 1, wing: -0.6, tail: -0.4, crest: -0.5 };

const tracks: Record<string, Track> = {
  // Хвост качается туда-сюда, плитки по краям перьев перещёлкиваются; раз моргнула.
  idle: [[0, {}], [18, { sway: 1 }], [38, { sway: -0.4 }], [40, { sway: -0.5, blink: 1 }], [43, { sway: -0.6 }], [54, { sway: -1 }], [72, {}]],
  // «Смотрит на дорогу»: голова поворачивается к трассе, хохолок приподнят.
  look: [[0, {}], [10, { head: 1, crest: 0.4 }], [28, { head: 1, crest: 0.5 }], [36, {}]],
  // «Чистит перо»: голова к крылу, клювом по перьям — туда-сюда.
  fidget_a: [[0, {}], [14, { preen: 1, wing: 0.3 }], [24, { preen: 0.85, wing: 0.35 }], [34, { preen: 1, wing: 0.3 }],
    [44, { preen: 0.85, wing: 0.35 }], [56, { preen: 1, wing: 0.3 }], [72, {}]],
  // «Распускает хвост»: перья расходятся веером, хохолок вверх, крыло приподнято.
  fidget_b: [[0, {}], [14, { tail: 1, crest: 1, wing: 0.4 }], [40, { tail: 1, crest: 1, wing: 0.4, sway: 0.6 }], [60, {}]],
  // «Взмах» (тап): крыло веером во всю мозаику, хохолок торчком.
  happy: [[0, {}], [8, { wing: 1, crest: 1, head: -0.3 }], [20, { wing: 0.7, crest: 1, head: -0.2, tail: 0.5 }],
    [30, { wing: 1, crest: 1, head: -0.3, tail: 0.4 }], [48, {}]],
  // «Мозаику выложили»: плитки ложатся на раствор слева направо, птица распушилась.
  hatch: [[0, { unlaid: 1 }], [44, { unlaid: 0 }], [50, { crest: 1, wing: 0.5 }], [60, {}]],
  sleep_in: [[0, {}], [12, { preen: 0.5, blink: 0.6, wing: -0.2 }], [30, sleeping], [36, sleeping]],
  sleep: [[0, sleeping], [36, { ...sleeping, breathe: 1 }], [72, sleeping]],
  sleep_out: [[0, sleeping], [12, { ...sleeping, blink: 0, preen: 0.5 }], [24, { crest: 0.6, wing: 0.4 }], [36, {}]],
  // «Сигналит машина»: вскинулась — крыло, хохолок, голова вверх.
  wake_startled: [[0, sleeping], [4, { wing: 1, crest: 1, head: -0.3 }], [12, { wing: 0.6, crest: 0.8 }], [24, {}]],
  // «Жара»: голова клонится, глаз полуприкрыт, крыло опущено.
  tired: [[0, {}], [12, { head: 0.6, blink: 1, wing: -0.3, crest: -0.4 }], [26, { head: 0.6, blink: 1, wing: -0.3, crest: -0.4 }], [36, {}]],
  // «Автобус» (лайк, двойной тап): птица замечает автобус, прячется в фон волной от головы. Автобус подходит,
  // открывает двери, закрывает, уходит. Птица выкладывается обратно от хвоста — с билетиком в клюве; билетик тоже
  // переворачивается в фон.
  trick: [
    [0, {}], [10, { head: 0.6 }], [24, { head: 1, crest: 0.8 }], [30, { head: 1, crest: 0.8 }], [60, { head: 1, crest: 0.8, hide: 1 }],
    [100, { hide: 1 }], [106, { hide: 1, door: 1 }], [128, { hide: 1, door: 1 }], [134, { hide: 1 }],
    [184, { hide: 1, ticket: 1 }], [204, { hide: 1, appear: 1, ticket: 1 }], [207, { hide: 1, appear: 1 }],
    [210, { hide: 1, appear: 1 }], [211, {}], [216, {}],
  ],
};

export const poseAt = keyframer({
  tracks,
  strict: true,
  linear: new Set(['busOn']),
  lanes: {
    trick: {
      busOn: [[0, 0], [39, 0], [40, 1], [184, 1], [185, 0], [216, 0]],
      busX: [[0, 170], [40, 170], [92, 24], [146, 24], [184, -125], [216, -125]],
    },
  },
});
