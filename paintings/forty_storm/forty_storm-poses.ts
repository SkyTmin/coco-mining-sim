// Позы и сюжет «Шторма на сорок градусов», кадры при 24 к/с. Канал без ключа = 0.
// Корпус: twist — поворот на месте, liftL/liftR — подъём стороны, jump — подскок, pitch — клевок, shake — тряска
// (её ритм — shakePhase), knob — ручка программ (обороты), door — люк приоткрыт.
// Море (forty_storm-sea.ts): drum — угол барабана, drag — куда барабан тянет воду (−1…1), spin — отжим кольцом,
// whirl — где кораблик на кольце, level — уровень воды (только hatch), storm — волны, splash — волна в стекло,
// dark — машина выключена, lantern — фонарь, beam/beamOn — луч фонаря, sockX — носок проплывает, coin — монетка,
// shipRoll — добавочный крен, show — табло (0 «40°», 1 «1000», 2 «0:00» мигает).
//
// Настоящая машина: стирка — барабан ~50–90 об/мин и меняет направление, отжим — больше 1000 об/мин. Отжим в
// пикселях не показать честной скоростью (мельтешение): дырочки барабана сливаются в кольца, вода прижата к стенкам,
// а кораблик бежит по кольцу медленно — 1 круг за 2 с, чтобы глаз успевал.
import { keyframer, type Lane, type Track } from '../../tools/creatures/kit/pet-moves';
import { everyday } from '../../tools/creatures/rig/figure';
import type { Animation } from '../../tools/creatures/types';

/** Сюжет трюка «Отжим» (кадры). */
export const T = {
  start: 6, knobDone: 22, spinUp: 30, full: 104, sock: 150, sockOut: 214, slow: 250, still: 300, lamp: 306,
  blinkEnd: 352, back: 360, end: 384,
};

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
  trick: { seconds: T.end / 24 },
};

export const sleeping = { dark: 1, lantern: 1 };

const tracks: Record<string, Track> = {
  idle: [[0, {}], [72, {}]],
  // «Фонарь шарит по стеклу»: на корме загорается фонарь, луч проходит по люку слева направо и гаснет
  look: [[0, {}], [6, { lantern: 1, beamOn: 0.4, beam: -1 }], [18, { lantern: 1, beamOn: 1, beam: 0.2 }],
    [28, { lantern: 1, beamOn: 0.8, beam: 1 }], [36, {}]],
  // «Мимо проплывает носок»: кораблик кренится от волны, которую гонит носок
  fidget_a: [[0, {}], [30, { shipRoll: -0.12 }], [40, { shipRoll: 0.14 }], [52, { shipRoll: -0.06 }], [72, {}]],
  // «Тонет монетка»: монетка падает в воду — всплеск, кораблик качнуло; она, кувыркаясь, уходит на дно
  fidget_b: [[0, {}], [6, { splash: 0.45, shipRoll: 0.18 }], [14, { splash: 0.1, shipRoll: -0.1 }], [24, {}], [60, {}]],
  // «Волна бьёт в стекло» (тап): машина подпрыгивает, вода ударяет в люк, брызги, кораблик подбрасывает
  happy: [[0, {}], [3, { pitch: -0.03 }], [7, { jump: 1.6, splash: 1, storm: 0.6, shipRoll: 0.4 }],
    [11, { jump: 0, splash: 0.7, storm: 0.7, shipRoll: -0.35, pitch: 0.02 }], [16, { splash: 0.3, storm: 0.5, shipRoll: 0.25 }],
    [26, { storm: 0.25, shipRoll: -0.12 }], [38, { storm: 0.08 }], [48, {}]],
  // «Набирает воду»: щелчок ручки, табло загорается, снизу поднимается вода и поднимает лежащий кораблик
  hatch: [[0, { dark: 1, level: 0 }], [6, { knob: 0.25, dark: 0.2, level: 0 }], [10, { knob: 0.25, level: 0.05 }],
    [44, { knob: 0.25, level: 0.92, storm: 0.3 }], [52, { knob: 0.25, level: 1, storm: 0.12 }], [60, { knob: 0.25, level: 1 }]],
  tired: [[0, {}], [10, { dark: 0.35, pitch: 0.015 }], [24, { dark: 0.3, pitch: 0.015 }], [36, {}]],
  // «Стирка закончилась»: табло мигает 0:00, гаснет, загорается фонарь — в люке ночь
  sleep_in: [[0, {}], [2, { show: 2 }], [18, { show: 2 }], [22, { show: 2, dark: 0.4, lantern: 0.3 }], [36, sleeping]],
  sleep_out: [[0, sleeping], [6, { ...sleeping, knob: 0.25 }], [12, { knob: 0.25, dark: 0.3, lantern: 0.6 }], [36, { knob: 0.25 }]],
  // «Щёлкнул замок»: свет вспыхивает, машину дёргает, люк на миг приоткрывается, вода плещет
  wake_startled: [[0, sleeping], [2, { dark: 0, lantern: 0.6 }], [4, { jump: 1.8, door: 0.25, splash: 1, storm: 0.8, shipRoll: 0.45 }],
    [8, { jump: 0, door: 0.1, splash: 0.6, storm: 0.7, shipRoll: -0.4 }], [12, { door: 0, storm: 0.4, shipRoll: 0.2 }], [24, {}]],
  // «Отжим: шторм в барабане» (лайк, двойной тап)
  trick: [
    [0, {}], [T.start, { show: 1 }], [T.knobDone, { show: 1, knob: 1 }],
    [T.spinUp, { show: 1, knob: 1, storm: 0.5 }],
    [T.full, { show: 1, knob: 1, spin: 1, storm: 1, shake: 1 }],
    [T.sock, { show: 1, knob: 1, spin: 1, storm: 1, shake: 1, twist: 0.05 }],
    [T.sockOut, { show: 1, knob: 1, spin: 1, storm: 1, shake: 1, twist: -0.05 }],
    [T.slow, { show: 1, knob: 1, spin: 1, storm: 1, shake: 0.9 }],
    [T.still, { show: 1, knob: 1, spin: 0, storm: 0.7, shake: 0, shipRoll: 0.3 }],
    [T.lamp, { show: 2, knob: 1, storm: 0.45, shipRoll: -0.2, lantern: 0.6 }],
    [T.lamp + 18, { show: 2, knob: 1, storm: 0.15, lantern: 1 }],
    [T.blinkEnd, { show: 2, knob: 1, lantern: 1 }],
    [T.back, { knob: 1, lantern: 0.5 }], [T.end, { knob: 1 }],
  ],
};

/** Ускорение и торможение барабана: угол растёт всё быстрее до T.full и замедляется после T.slow. */
function drumSpin(): Lane {
  const keys: Lane = [];
  let a = 0, w = 0.3;
  for (let f = 0; f <= T.end; f += 2) {
    const target = f < T.spinUp ? 0.3 : f < T.full ? 0.3 + 4 * ((f - T.spinUp) / (T.full - T.spinUp)) ** 2
      : f < T.slow ? 4.3 : f < T.still ? 4.3 * (1 - (f - T.slow) / (T.still - T.slow)) ** 2 + 0.3 : 0.3;
    w += (target - w) * 0.5;
    a += w * 2;
    keys.push([f, a]);
  }
  return keys;
}
const shakeBeat: Lane = [[0, 0], [T.end, T.end / 24 * 6]]; // тряска 6 раз в секунду (каждые 4 кадра)
const whirl: Lane = [[0, 0], [T.full, 0.6], [T.slow, 0.6 + ((T.slow - T.full) / 48) * Math.PI * 2], [T.still, 0.6 + ((T.slow - T.full) / 48 + 0.7) * Math.PI * 2], [T.end, 0.6 + ((T.slow - T.full) / 48 + 0.7) * Math.PI * 2]];

export const poseAt = keyframer({
  tracks,
  strict: true,
  fixed: { sleep: sleeping },
  linear: new Set(['drum', 'shakePhase', 'whirl', 'sockX', 'coin']),
  lanes: {
    trick: { drum: drumSpin(), shakePhase: shakeBeat, whirl, sockX: [[0, 0], [T.sock, 0], [T.sockOut, 1], [T.end, 1]] },
    fidget_a: { sockX: [[0, 0], [4, 0], [68, 1], [72, 1]], drum: [[0, 0], [72, 1.2]] },
    fidget_b: { coin: [[0, 0], [6, 0], [54, 1], [60, 1]] },
    happy: { drum: [[0, 0], [48, 0.8]] },
  },
});
