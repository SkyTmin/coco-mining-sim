// Второй облик Фальца — фонарь: девять хвостов, свет изнутри по швам, комната темна, светит он сам.
// Покой и радость второго облика (курс 2; `l-` — зеркало).
import type { Animation } from '../../tools/creatures/types';
import type { Px } from '../../tools/creatures/rig/px';
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { bump, clamp, idleClock, idlePose, keyed, ramp, yawOf, type FFrame, type Keys } from './paper_fox-poses';
import type { Pose } from './fox-figure';

export const form2Clips: Record<string, Animation> = {
  'idle-f2': { seconds: 3, loop: true },
  'happy-f2': { seconds: 3 },
};
const Y2 = yawOf(2);

/** Покой фонаря: свет дышит вместе с гранями, девять хвостов идут волной, от кончиков вверх летят искры. */
export function lanternPose(q: number): Pose {
  const p = idlePose(q, 1);
  return { ...p, tailN: 9, tailFan: 0.75, tailUp: 0.35, tailSway: 0.7, tailPh: q, seam: 0.6 + 0.4 * Math.sin(q), glowIn: 0.15 * Math.sin(q), earL: p.earL + 0.2, earR: p.earR + 0.2 };
}
/** Искры: из кончиков хвостов вверх, гаснут; `f` — кадр, `n` — сколько искр на круг. */
export function sparks(px: Px, B: number, f: number, k = 1, cx = 104 - 20, cy = 176 - 60) {
  const c = [hx('#fff4c0'), hx('#ffe27a'), hx('#f0c246')];
  for (let i = 0; i < 9; i++) {
    const life = 30;
    const age = (f + i * 8) % life;
    const u = age / life;
    const x = cx + ((i * 29) % 40) - 20 + Math.sin(u * 6 + i) * 3;
    const y = cy - u * 34 + ((i * 13) % 9);
    const a = k * (1 - u) * (u < 0.1 ? u * 10 : 1);
    if (a < 0.05) continue;
    px.set(Math.round(x + B), Math.round(y + B), [...c[i % 3].slice(0, 3), Math.round(255 * Math.min(1, a))] as any);
  }
}

// Радость фонаря: павлиний веер — девять хвостов распахиваются полукругом, кольцо света расходится по столу.
const PEACOCK: Keys = [
  [0, {}],
  [8, { crouch: 0.3, headPitch: 0.15, tailFan: 0.5, tailUp: 0.25 }],
  [14, { crouch: -0.1, pitch: -0.12, headPitch: -0.3, neck: 0.25, tailFan: 1.35, tailUp: 0.95, happyEyes: 1, glowIn: 0.6, unfold: 0.2 }],
  [48, { crouch: -0.05, pitch: -0.1, headPitch: -0.28, neck: 0.25, tailFan: 1.3, tailUp: 0.9, happyEyes: 1, glowIn: 0.45, unfold: 0.15 }],
  [60, { tailFan: 0.8, tailUp: 0.4, happyEyes: 0, glowIn: 0.1 }],
  [72, {}],
];

export function form2Frame(name: string, f: number): FFrame | null {
  const D = form2Clips[name]?.seconds;
  if (!D) return null;
  const q = idleClock(f / 24, D);
  if (name === 'idle-f2')
    return { pose: lanternPose(q), yaw: Y2, dark: 1, after: (px, B) => sparks(px, B, f) };
  // happy-f2
  const p = keyed(PEACOCK, f, lanternPose(q));
  p.tailSway = (p.tailSway ?? 0.7) * (1 - 0.6 * bump(f, 12, 60));
  const ring = clamp((f - 14) / 30);
  return {
    pose: p,
    yaw: Y2,
    dark: 1,
    after: (px, B) => {
      sparks(px, B, f, 1 + bump(f, 12, 50));
      // кольцо света по столу от лап
      if (f < 14 || f > 46) return;
      const R = 10 + ring * 60;
      const a = (1 - ring) * 0.7;
      for (let k = 0; k < 120; k++) {
        const ang = (k / 120) * Math.PI * 2;
        const x = Math.round(104 + B + Math.cos(ang) * R),
          y = Math.round(176 + B + Math.sin(ang) * R * 0.45);
        if (x < 0 || y < 0 || x >= px.w || y >= px.h) continue;
        if (px.data[(y * px.w + x) * 4 + 3] === 255) continue;
        px.set(x, y, [255, 226, 122, Math.round(255 * a * (0.6 + 0.4 * Math.sin(ang * 5)))] as any);
      }
    },
  };
}
void ramp;
