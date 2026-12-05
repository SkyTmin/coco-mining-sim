// Выглядывание (peek) и рождение (hatch). Тот же приём: поверх покоя первой формы, ключи пустые по краям.
import type { V3 } from '../../tools/creatures/rig/f15-rig';
import type { Animation } from '../../tools/creatures/types';
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { HOME } from './ledge_sunset';
import { base, clamp, feetFor, field, finish, keyed, sockets, lerp, REST_YAW, S, smooth, walkPose, type GFrame, type Keys } from './gravis-poses';

export const extraClips: Record<string, Animation> = {
  peek: { seconds: 4 },
};

// ============================================================ «Выглядывание» (4 с, 96 кадров)
// 0–12   замечает зрителя: голова к нам, уши вперёд, зрачки шире.
// 12–36  идёт к стеклу: разворачивается к нам и растёт — подходит вплотную.
// 36–60  так близко, что рама закрывает ему грудь: над нижней рамой только голова. Наклоняет её, медленно моргает.
// 60–72  тычется носом в стекло (морда на миг ещё ближе, нос морщится) — на стекле туманное пятнышко от носа.
// 74–96  спрыгивает с рамы и уходит обратно на своё место; пятнышко на стекле тает.
const PEEK: Keys = [
  [0, {}],
  [12, { headYaw: 1.2, headPitch: -0.35, eyeX: 0, eyeY: 0.05, pupil: 0.75, lid: 0.08, earL: 0.95, earR: 0.95, whisk: 0.7 }],
  [36, { headYaw: 0.75, headPitch: -0.45, eyeX: 0, eyeY: 0.05, pupil: 0.85, lid: 0.05, earL: 0.95, earR: 0.95, whisk: 0.7 }],
  // разглядывает, наклоняет голову
  [44, { headYaw: 0.75, headPitch: -0.5, headRoll: 0.3, eyeX: 0, eyeY: 0.05, pupil: 0.8, lid: 0.08, earL: 1, earR: 0.75, whisk: 0.6 }],
  // медленное моргание
  [50, { headYaw: 0.75, headPitch: -0.48, headRoll: 0.32, eyeX: 0, eyeY: 0.05, pupil: 0.6, lid: 0.95, earL: 0.85, earR: 0.7, whisk: 0.5 }],
  [56, { headYaw: 0.75, headPitch: -0.48, headRoll: 0.3, eyeX: 0, eyeY: 0.05, pupil: 0.6, lid: 0.95, earL: 0.85, earR: 0.7, whisk: 0.5 }],
  [60, { headYaw: 0.75, headPitch: -0.45, headRoll: 0.05, eyeX: 0, eyeY: 0.05, pupil: 0.75, lid: 0.15, earL: 0.95, earR: 0.95, whisk: 0.7 }],
  // тычется носом в стекло
  [63, { headYaw: 0.75, headPitch: -0.4, eyeX: 0.2, eyeY: 0.2, pupil: 0.9, lid: 0.05, earL: 1, earR: 1, whisk: 0.8 }],
  [65, { headYaw: 0.75, headPitch: -0.4, eyeX: 0.2, eyeY: 0.2, pupil: 0.9, lid: 0.6, scrunch: 0.6, earL: 1, earR: 1, whisk: 0.8 }],
  [67, { headYaw: 0.75, headPitch: -0.4, eyeX: 0.2, eyeY: 0.2, pupil: 0.9, lid: 0.05, earL: 1, earR: 1, whisk: 0.8 }],
  [69, { headYaw: 0.75, headPitch: -0.4, eyeX: 0.2, eyeY: 0.2, pupil: 0.9, lid: 0.05, earL: 1, earR: 1, whisk: 0.8 }],
  [73, { headYaw: 0.8, headPitch: -0.4, eyeX: 0, eyeY: 0.05, pupil: 0.7, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.6 }],
  [80, { headYaw: 1.0, headPitch: -0.35, eyeX: 0, eyeY: 0.05, lid: 0.15, earL: 0.7, earR: 0.7 }],
  [95, {}],
];
/** Насколько он подошёл к стеклу: 0 — дома, 1 — вплотную. */
const come = (f: number) => (f < 12 ? 0 : f < 36 ? smooth((f - 12) / 24) : f < 76 ? 1 : 1 - smooth((f - 76) / 18));

export function peekFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const fr = base(t, D);
  fr.pose = keyed(PEEK, f, fr.pose);
  const c = come(f);
  const walking = (f > 12 && f < 38) || (f > 76 && f < 94);
  if (walking) {
    // шаги на месте, пока растёт: лапы по ходьбе
    const w = walkPose((f - 12) / 24, REST_YAW);
    const ww = Math.sin(Math.PI * clamp(f < 40 ? (f - 12) / 26 : (f - 76) / 18));
    for (const k of ['fl', 'fr', 'hl', 'hr']) {
      fr.pose[k + 'X'] = lerp(fr.pose[k + 'X'] ?? 0, w.pose[k + 'X'] ?? 0, ww);
      fr.pose[k + 'Z'] = lerp(fr.pose[k + 'Z'] ?? 0, w.pose[k + 'Z'] ?? 0, ww);
    }
  }
  // тычок носом: морда на миг ещё ближе
  fr.pose.zoom = 1.1 * c + 0.12 * Math.sin(Math.PI * clamp((f - 61) / 8));
  fr.pose.y = 40 * c;
  fr.pose.turn = 0.55 * c;
  // поверх рамы — лапы и голова, когда он у стекла
  if (c > 0.6) fr.overTags = ['fr', 'head', 'mouth', 'tongue', 'whiskers', 'plates'];
  // всё, что в риге, растёт вместе с ним; камень и мотылёк — нет: камень лежит на своём месте (делим обратно)
  const z = 1 + fr.pose.zoom;
  if (fr.pebble) fr.pebble = { ...fr.pebble, at: fr.pebble.at.map((v) => v / z) as V3 };
  // мотылёк садится ему на спину и едет к стеклу вместе с ним
  if (fr.moth) {
    const k = smooth(clamp((f - 10) / 14)) * (1 - smooth(clamp((f - 80) / 14)));
    fr.moth = { ...fr.moth, at: fr.moth.at.map((v) => v / z) as V3, stick: { socket: 'back', k, off: [-2, 0, 3] }, rest: k > 0.9 ? 1 : 0, flap: lerp(fr.moth.flap, 0, k) };
  }
  // тень — под ним, крупнее
  const sh = field([0, fr.pose.y * z, 0]);
  fr.shadows = [{ at: [sh[0] - 2 * z, sh[1] + 1], rx: 33 * S * z, ry: 6.5 * S * z, a: 0.55 }];
  // туман от носа на стекле: пятнышко появляется и тает (рисуется поверх всего — оно на стекле)
  const fog = f >= 64 ? Math.min(1, (f - 64) / 2) * Math.max(0, 1 - (f - 68) / 26) : 0;
  if (fog > 0) {
    // пятно остаётся там, где нос коснулся стекла (кадр 65), а не едет за мордой
    const p65 = keyed(PEEK, 65, base(65 / 24, D).pose);
    p65.zoom = 1.1 + 0.12 * Math.sin(Math.PI * 0.5);
    p65.y = 40;
    p65.turn = 0.55;
    const q = sockets(p65, REST_YAW, feetFor(p65)).nose;
    const zz = S * (1 + p65.zoom);
    fr.overAfter = (over, B) => {
      const n = [HOME[0] + B + zz * q[0], HOME[1] + B + zz * (q[1] * 0.6 - q[2] * 0.8)];
      const pale = hx('#eae6f2');
      for (let y = -4; y <= 4; y++)
        for (let x = -6; x <= 6; x++) {
          const d = (x / 6) ** 2 + (y / 4) ** 2;
          if (d > 1) continue;
          // пиксельный туман: редкая сетка светлых точек, гуще в середине; тает — редеет
          const a = fog * 0.8 * (1 - d);
          const X = Math.round(n[0] + x),
            Y = Math.round(n[1] + y + 1);
          const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][((Y & 3) << 2) + (X & 3)] / 16;
          if (a > bayer + 0.05) over.set(X, Y, [pale[0], pale[1], pale[2], 255]);
        }
    };
  }
  return finish(fr);
}

export function extraFrame(anim: string, t: number, D: number): GFrame | undefined {
  if (anim === 'peek') return peekFrame(t, D);
  return undefined;
}
export type { V3 };
