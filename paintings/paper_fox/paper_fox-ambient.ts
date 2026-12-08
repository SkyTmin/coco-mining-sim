// Бытовые клипы Фальца: покой, «Ухо-закладка», «Складочка», «Сквозняк», «Веер», усталость и сон. Все написаны для
// курса 2 (вполоборота вправо); для курса 6 кожа отражает позу (`l-` перед именем клипа). Каждый клип начинается и
// кончается базовой позой: «стоит» (кадр 0 покоя) или «спит» (кадр 0 сна).
import type { Animation } from '../../tools/creatures/types';
import type { Px } from '../../tools/creatures/rig/px';
import { hx, mixc } from '../../tools/creatures/kit/f11-mobkit';
import { WICK } from './desk_night';
import { bump, clamp, idleClock, idlePose, keyed, lerp, ramp, sleepPose, SLEEP, smooth, TAU, yawOf, type FFrame, type Keys } from './paper_fox-poses';
import type { Pose } from './fox-figure';

export const ambientClips: Record<string, Animation> = {
  idle: { seconds: 3, loop: true },
  look: { seconds: 2.5 },
  fidget_a: { seconds: 3.75 },
  fidget_b: { seconds: 4 },
  happy: { seconds: 2.5 },
  tired: { seconds: 2.25 },
  sleep_in: { seconds: 2.5 },
  sleep: { seconds: 4, loop: true },
  wake_startled: { seconds: 2.25 },
  sleep_out: { seconds: 3 },
};

const Y2 = yawOf(2);
const stand = (pose: Pose, extra: Partial<FFrame> = {}): FFrame => ({ pose, yaw: Y2, ...extra });

// «Ухо-закладка»: наклоняет голову к зрителю, правое ухо складывается пополам, как уголок страницы, держит,
// распрямляется со щелчком и дрожит.
const LOOK: Keys = [
  [0, {}],
  [9, { headYaw: 0.6, headRoll: 0.38, headPitch: -0.12, eyeX: 0.7, earR: 0.35, earL: 0.1 }],
  [13, { headYaw: 0.62, headRoll: 0.42, foldR: 0.15 }],
  [19, { headYaw: 0.62, headRoll: 0.46, foldR: 1, eyeX: 0.5, eyeY: 0.3 }],
  [36, { headYaw: 0.6, headRoll: 0.48, foldR: 1, eyeX: 0.6, eyeY: 0.2, lid: 0.25 }],
  [39, { headYaw: 0.58, headRoll: 0.4, foldR: 0, earR: 0.9, lid: 0 }],
  [41, { headYaw: 0.58, headRoll: 0.4, earR: 0.15 }],
  [43, { headYaw: 0.56, headRoll: 0.38, earR: 0.55 }],
  [46, { headYaw: 0.55, headRoll: 0.35, earR: 0.3 }],
  [60, {}],
];

// «Складочка»: замечает загнутый уголок на хвосте, смотрит через плечо, прижимает его лапой и проводит — разгладил;
// задирает нос, щурится от гордости (тщеславный).
const TIDY: Keys = [
  [0, { tailKink: 0.9 }],
  [8, { tailKink: 0.9, headYaw: 0.35, eyeX: 0.8 }],
  [12, { tailKink: 0.9, earR: 0.6, earL: 0.6, lid: 0 }],
  [22, { tailKink: 0.9, headYaw: 1.35, headPitch: 0.35, bend: 0.45, crouch: 0.18, tailWrap: 0.55, tailSway: 0.1, eyeY: -0.6, earR: 0.4, earL: 0.4 }],
  [30, { tailKink: 0.9, headYaw: 1.4, headPitch: 0.45, bend: 0.5, crouch: 0.22, tailWrap: 0.6, tailSway: 0.1, frX: 6, frY: 2, frZ: 5, eyeY: -0.7 }],
  [35, { tailKink: 0.7, headYaw: 1.4, headPitch: 0.5, bend: 0.5, crouch: 0.26, tailWrap: 0.62, tailSway: 0.1, frX: 4, frY: 4, frZ: 0.5, eyeY: -0.8 }],
  [46, { tailKink: 0, headYaw: 1.3, headPitch: 0.45, bend: 0.5, crouch: 0.24, tailWrap: 0.62, tailSway: 0.1, frX: -2, frY: 4.5, frZ: 0.5, eyeY: -0.8 }],
  [50, { headYaw: 1.2, headPitch: 0.3, bend: 0.4, crouch: 0.2, tailWrap: 0.5, tailSway: 0.2, frX: 0, frY: 0, frZ: 3 }],
  [56, { headYaw: 0.25, headPitch: -0.32, neck: 0.25, pitch: -0.06, bend: 0, crouch: 0, tailWrap: 0, tailFan: 0.75, tailUp: 0.45, frZ: 0, lid: 0.55, earR: 0.5, earL: 0.5 }],
  [74, { headYaw: 0.3, headPitch: -0.36, neck: 0.28, pitch: -0.07, tailFan: 0.75, tailUp: 0.45, lid: 0.6, earR: 0.5, earL: 0.5 }],
  [90, {}],
];

// «Сквозняк»: из окна дует — уши и хвосты хлопают, как бумага, лис приседает и упирается лапами, жмурится; стихло —
// отряхивается так, что вся бумага дребезжит, и расправляется.
function draught(f: number): FFrame {
  const D = 96;
  const wind = ramp(f, 4, 14) * (1 - ramp(f, 52, 60));
  const gust = wind * (0.6 + 0.4 * Math.sin(f * 0.9));
  const shake = bump(f, 62, 78);
  const base = idlePose(idleClock(f / 24, D / 24));
  const p: Pose = {
    ...base,
    crouch: 0.32 * smooth(wind * 1.4),
    roll: -0.12 * wind + 0.12 * shake * Math.sin(f * 2.6),
    headYaw: base.headYaw * (1 - wind) - 0.35 * wind,
    headPitch: 0.25 * wind,
    neck: -0.3 * wind,
    lid: 0.75 * wind,
    earL: -0.8 * wind + 0.35 * gust * Math.sin(f * 2.1),
    earR: -0.8 * wind + 0.35 * gust * Math.sin(f * 2.1 + 1),
    tailSway: 0.5 + 1.6 * gust + 1.2 * shake,
    tailPh: base.tailPh + f * (0.9 * wind + 1.4 * shake),
    tailUp: 0.2 - 0.25 * wind,
    tailWrap: -0.35 * wind,
    flY: -1.5 * wind,
    frY: 1.5 * wind,
    hlY: -1.5 * wind,
    hrY: 1.5 * wind,
    flX: 2 * wind,
    frX: 2 * wind,
    crumple: 0.35 * shake,
    unfold: 0.08 * shake,
  };
  return stand(p, {
    // порывы: бледные штрихи летят от окна вниз-влево сквозь лиса
    after: (px: Px, B: number) => streaks(px, B, f, wind),
  });
}
function streaks(px: Px, B: number, f: number, k: number) {
  if (k <= 0.05) return;
  const pale = hx('#dfe6f4');
  for (let i = 0; i < 7; i++) {
    const ph = (f * 0.11 + i * 0.37) % 1;
    const x0 = 128 + 70 - ph * 150 + ((i * 37) % 23) - 11;
    const y0 = 128 + B - 70 + ph * 70 + ((i * 53) % 31);
    for (let s = 0; s < 9; s++) {
      const x = Math.round(x0 + s * 1.6 + B),
        y = Math.round(y0 - s * 0.7);
      if (x < 0 || y < 0 || x >= px.w || y >= px.h) continue;
      const a = k * 0.55 * Math.sin((s / 9) * Math.PI) * Math.sin(ph * Math.PI);
      px.set(x, y, mixc(px.get(x, y)[3] ? px.get(x, y) : pale, pale, a) as any);
      const c = px.get(x, y);
      if (!c[3]) px.set(x, y, [pale[0], pale[1], pale[2], Math.round(a * 255)] as any);
    }
  }
}

// «Веер»: присел, прыжок; на верхней точке три хвоста щёлкают в полный веер; приземление со сжатием, хвосты
// складываются по одному.
function fan(f: number): FFrame {
  const D = 60;
  const base = idlePose(idleClock(f / 24, D / 24));
  const K: Keys = [
    [0, {}],
    [7, { crouch: 0.45, pitch: 0.06, headPitch: 0.15, earL: -0.3, earR: -0.3, tailUp: 0.05, tailFan: 0.2 }],
    [9, { crouch: 0.48, pitch: 0.06 }],
    [12, { crouch: -0.15, pitch: -0.18, headPitch: -0.25, earL: 0.7, earR: 0.7, tailUp: 0.4, tailFan: 0.4, lid: 0, happyEyes: 1 }],
    [17, { crouch: -0.05, pitch: -0.05, headPitch: -0.2, tailUp: 0.8, tailFan: 1, earL: 0.9, earR: 0.9, happyEyes: 1, unfold: 0.15 }],
    [19, { crouch: 0, pitch: 0.05, tailUp: 0.85, tailFan: 1.15, happyEyes: 1, unfold: 0.18 }],
    [24, { pitch: 0.12, tailUp: 0.7, tailFan: 1, happyEyes: 1, unfold: 0.05, headPitch: 0.05 }],
    [27, { crouch: 0.42, pitch: 0.04, headPitch: 0.2, tailUp: 0.5, tailFan: 0.95, happyEyes: 1 }],
    [31, { crouch: 0.18, tailFan: 0.9, tailUp: 0.4, happyEyes: 1 }],
    [40, { crouch: 0, tailFan: 0.6, tailUp: 0.3, happyEyes: 1 }],
    [48, { tailFan: 0.45, happyEyes: 0 }],
    [60, {}],
  ];
  const p = keyed(K, f, base);
  // прыжок: баллистика с 12-го по 26-й кадр
  const air = clamp((f - 11) / 15);
  const z = f > 11 && f < 26 ? 4 * 15 * air * (1 - air) : 0;
  p.z = z;
  p.flZ = (p.flZ ?? 0) + bump(f, 11, 26) * 2.5;
  p.frZ = (p.frZ ?? 0) + bump(f, 11, 26) * 2.5;
  p.flX = (p.flX ?? 0) + bump(f, 11, 26) * 3;
  p.frX = (p.frX ?? 0) + bump(f, 11, 26) * 3;
  p.hlX = (p.hlX ?? 0) - bump(f, 11, 26) * 3;
  p.hrX = (p.hrX ?? 0) - bump(f, 11, 26) * 3;
  return stand(p, { shadow: { at: [0, 0], r: 1 - z / 40, a: 0.35 * (1 - z / 30) } });
}

// Устал: садится, зевает бумажной пастью (складки), моргает медленно, встаёт.
const TIRED: Keys = [
  [0, {}],
  [12, { sit: 1, neck: 0.15, headPitch: 0.05, tailUp: 0.05, tailFan: 0.25, lid: 0.35 }],
  [18, { sit: 1, neck: 0.3, headPitch: -0.45, mouth: 0.25, lid: 0.7, earL: -0.3, earR: -0.3 }],
  [25, { sit: 1, neck: 0.32, headPitch: -0.55, mouth: 1, lid: 1, earL: -0.6, earR: -0.6, breathe: 1.4 }],
  [31, { sit: 1, neck: 0.3, headPitch: -0.5, mouth: 0.95, lid: 1, earL: -0.6, earR: -0.6 }],
  [35, { sit: 1, neck: 0.2, headPitch: 0.1, mouth: 0, lid: 0.8, earL: -0.2, earR: -0.2 }],
  [40, { sit: 1, neck: 0.15, headPitch: 0.05, lid: 0.55 }],
  [44, { sit: 0.6, lid: 0.35 }],
  [54, {}],
];

// Засыпает: опускается грудью, потом крупом, кладёт морду на лапы к зрителю, хвосты обвивают бок, глаза закрываются.
const SLEEP_IN: Keys = [
  [0, {}],
  [10, { crouch: 0.5, headPitch: 0.2, lid: 0.35, tailFan: 0.25 }],
  [22, { lie: 0.6, crouch: 0.2, headYaw: 0.4, headPitch: 0.25, lid: 0.55, tailWrap: 0.4, tailFan: 0.18, tailUp: 0.08, footBody: 0.3 }],
  [34, { lie: 0.95, bend: 0.35, headYaw: 0.8, headPitch: 0.32, lid: 0.75, tailWrap: 0.8, tailFan: 0.12, tailUp: 0.02, earL: -0.2, earR: -0.2, footBody: 0.5 }],
  [46, { ...SLEEP, lid: 0.9 }],
  [60, { ...SLEEP }],
];

// Вздрогнул: в свече треснула капля воска — лис раскрывается рывком, вся бумага смята; потом расправляется.
function startle(f: number): FFrame {
  const D = 54;
  const sl = sleepPose(0, 4);
  const K: Keys = [
    [0, { ...sl }],
    [5, { ...sl }],
    [7, { lie: 0.35, crouch: 0.3, bend: 0.1, headYaw: 0.2, headPitch: -0.2, lid: 0, pupil: 0.05, earL: 1, earR: 1, tailWrap: 0, tailFan: 1.1, tailUp: 0.6, crumple: 1, unfold: 0.25, footBody: 0 }],
    [10, { lie: 0, crouch: 0.35, headYaw: -0.6, headPitch: -0.15, lid: 0, pupil: 0.05, earL: 0.8, earR: 0.8, tailFan: 1, tailUp: 0.55, crumple: 0.9, unfold: 0.15, eyeX: -0.9, eyeY: 0.4 }],
    [22, { crouch: 0.25, headYaw: -0.7, headPitch: -0.2, lid: 0.1, pupil: 0.15, earL: 0.6, earR: 0.7, tailFan: 0.8, tailUp: 0.4, crumple: 0.75, eyeX: -0.9, eyeY: 0.4 }],
    [30, { crouch: 0.1, headYaw: -0.2, crumple: 0.5, tailFan: 0.6, lid: 0.1 }],
    [40, { crumple: 0.12, tailFan: 0.5, unfold: 0.05, roll: 0.04 }],
    [46, { crumple: 0, roll: -0.03 }],
    [D, {}],
  ];
  const p = keyed(K, f, idlePose(idleClock(f / 24, D / 24)));
  // расправляется: дрожь граней затухает
  if (f > 30) p.roll = (p.roll ?? 0) + 0.06 * Math.sin(f * 2.3) * (1 - ramp(f, 30, 46));
  return stand(p);
}
/** Треск свечи: капля воска лопается, пламя вспыхивает, две искры вверх (рисуется на столе, где бы лис ни был). */
export function candleCrack(px: Px, f: number, x0 = 0, y0 = 0) {
  if (f < 2 || f > 14) return;
  const k = 1 - (f - 2) / 12;
  const [wx, wy] = WICK;
  const spark = hx('#fff2b0'),
    hot = hx('#ffb347');
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.6;
    const d = 2 + (f - 2) * (1.2 + i * 0.3);
    const x = Math.round(wx + x0 + Math.cos(a) * d),
      y = Math.round(wy - 6 + y0 + Math.sin(a) * d + (f - 2) ** 2 * 0.05);
    px.set(x, y, [...(i === 1 ? spark : hot).slice(0, 3), Math.round(255 * k)] as any);
  }
  if (f < 6)
    for (let dy = -14; dy < -4; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) > 3 - (dy + 14) * 0.15) continue;
        px.set(wx + x0 + dx, wy + y0 + dy, [255, 226, 150, Math.round(90 * k)] as any);
      }
}

// Потягивается: просыпается, поднимает грудь, «гармошка» — тело растягивается, как мехи, грани раздвигаются; поклон
// передом вниз, потом задними; встряхивается и встаёт.
const SLEEP_OUT: Keys = [
  [0, { ...SLEEP }],
  [10, { ...SLEEP, lid: 0.55, earL: 0, earR: 0 }],
  [20, { lie: 0.7, bend: 0.25, headYaw: 0.35, headPitch: 0.05, lid: 0.45, tailWrap: 0.5, tailFan: 0.2, tailUp: 0.05, footBody: 0.35 }],
  [30, { lie: 0.15, crouch: 0.2, pitch: 0.28, headPitch: -0.3, neck: 0.1, flX: 9, frX: 9, mouth: 0.6, lid: 0.9, stretch: 0.8, unfold: 0.3, tailUp: 0.55, tailFan: 0.5, earL: -0.4, earR: -0.4 }],
  [44, { crouch: 0.1, pitch: 0.32, headPitch: -0.35, neck: 0.1, flX: 10, frX: 10, mouth: 0.2, lid: 0.7, stretch: 1, unfold: 0.35, tailUp: 0.7, tailFan: 0.6 }],
  [52, { pitch: -0.2, headPitch: 0.1, hlX: -7, hrX: -7, stretch: 0.6, unfold: 0.12, tailUp: 0.2, tailFan: 0.4, lid: 0.2 }],
  [60, { roll: 0.08, crumple: 0.25, tailSway: 1.4, lid: 0.1 }],
  [64, { roll: -0.08, crumple: 0.2, tailSway: 1.2 }],
  [72, {}],
];

/** Кадр бытового клипа (курс 2). */
export function ambientFrame(anim: string, f: number, form = 0): FFrame | null {
  const t = f / 24;
  const D = ambientClips[anim]?.seconds;
  if (!D) return null;
  const live = () => idlePose(idleClock(t, D), form);
  switch (anim) {
    case 'idle':
      return stand(live());
    case 'look':
      return stand(keyed(LOOK, f, live()));
    case 'fidget_a': {
      const p = keyed(TIDY, f, live());
      return stand(p);
    }
    case 'fidget_b':
      return draught(f);
    case 'happy':
      return fan(f);
    case 'tired':
      return stand(keyed(TIRED, f, live()));
    case 'sleep_in': {
      // покой затихает к концу: в последнем кадре — ровно поза сна
      const fade = 1 - ramp(f, 30, 50);
      const base = idlePose(idleClock(t, D) * fade, form);
      return stand(keyed(SLEEP_IN, f, base));
    }
    case 'sleep':
      return stand(sleepPose(t, D, form));
    case 'wake_startled':
      return startle(f);
    case 'sleep_out': {
      const p = keyed(SLEEP_OUT, f, f < 20 ? sleepPose(0, 4, form) : live());
      return stand(p);
    }
  }
  return null;
}
void TAU;
void lerp;
