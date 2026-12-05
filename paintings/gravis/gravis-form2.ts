// Вторая форма Грависа и превращение в неё. Приём стыков тот же: часы клипа — целое число кругов покоя, первый и
// последний ключ пустые. У превращения «покой» внутри клипа — смесь покоя первой формы (в начале) и второй (в конце),
// поэтому оно начинается кадром 0 первого покоя и кончается кадром 0 второго; в обратную сторону (из второй формы в
// первую) движок играет его задом наперёд — оно тоже читается: кольца собираются в пластины, кот садится и встаёт.
import type { V3 } from '../../tools/creatures/rig/f15-rig';
import { Px } from '../../tools/creatures/rig/px';
import type { Animation } from '../../tools/creatures/types';
import { hx, mixc } from '../../tools/creatures/kit/f11-mobkit';
import type { Pose } from './gravis-figure';
import { HOME, PEBBLES, paintWith } from './ledge_sunset';
import {
  ALL4,
  bump,
  clamp,
  cyc,
  field,
  finish,
  ground,
  idlePose,
  keyed,
  lerp,
  mixMoth,
  mothAt,
  mothIdle,
  restPebble,
  REST_YAW,
  smooth,
  standShadow,
  TAU,
  type GFrame,
  type Keys,
  type Moth,
} from './gravis-poses';

export const form2Clips: Record<string, Animation> = {
  'idle-f2': { seconds: 3, loop: true },
  phase: { seconds: 6 },
};

/** Высота парения второй формы. */
export const HOVER = 10;

/** Покой второй формы по часам `clock` (секунды, круг 3 с): парит, лапы висят, хвост плавает как под водой. */
export function f2Pose(clock: number): Pose {
  const q = (clock / 3) * TAU;
  const f = (((clock * 24) % 72) + 72) % 72;
  const lift = HOVER + 0.9 * Math.sin(q);
  return {
    form: 1,
    rings: 1,
    hum: 1,
    lift,
    pitch: -0.05,
    breathe: Math.sin(q),
    // царственно: голова к зрителю, подбородок вверх; моргает один раз за круг, очень медленно
    headYaw: 0.85 + 0.08 * Math.sin(q - 0.9),
    headPitch: -0.58 + 0.04 * Math.cos(q - 0.9),
    headRoll: 0.03 * Math.sin(q - 0.9),
    eyeX: 0,
    eyeY: 0.05,
    lid: 0.25 + 0.75 * bump(f, 38, 58),
    earL: 0.45,
    earR: 0.45,
    whisk: 0.4,
    // лапы висят расслабленно, чуть отстают при подъёме
    flX: 2 + 0.6 * Math.sin(q - 0.6),
    frX: 3 + 0.6 * Math.sin(q - 0.4),
    hlX: -2 + 0.5 * Math.sin(q - 0.8),
    hrX: -1.5 + 0.5 * Math.sin(q - 0.5),
    flZ: lift * 0.9 + 2.5,
    frZ: lift * 0.9 + 1.5,
    hlZ: lift * 0.9 + 2,
    hrZ: lift * 0.9 + 1.5,
    // хвост плавает: медленная волна по всей длине
    tailSway: 1,
    tailPh: q,
    tailUp: 0.15 + 0.1 * Math.sin(q + 1),
    tailCurl: 0.3 * Math.sin(q + 2),
    collarSpin: clock / 3,
    collarOut: 1,
    // кольца: внутреннее два оборота за круг, внешнее один
    ringA: (clock / 3) * 2,
    ringB: clock / 3,
    // отвес описывает маленькие круги
    swing: 0.22 * Math.sin(q),
    swingS: 0.22 * Math.cos(q),
    neck: 0.22,
  };
}
/** Мотылёк во второй форме: ровный круг — третье кольцо (сила выравнивает его полёт). */
export function mothF2(clock: number): Moth {
  const a = (clock / 3) * TAU;
  const G = ground();
  const at = G.p(Math.cos(a) * 44, Math.sin(a) * 30, 46 + HOVER + Math.sin(a) * 12);
  return { at, head: REST_YAW + a + Math.PI / 2, flap: clock * 10, rest: 0, bank: -0.3 };
}
/** Мир под парящим: камешки висят на 1–2 px, песок поднимается кольцом и тает. */
export function f2World(clock: number, k = 1): NonNullable<GFrame['world']> & { shadows: NonNullable<GFrame['shadows']> } {
  const q = (clock / 3) * TAU;
  const w = { erase: [] as [number, number, number][], stones: [] as [number, number, number][], dust: [] as { at: [number, number]; a: number; light?: number }[], shadows: [] as NonNullable<GFrame['shadows']> };
  if (k <= 0.01) return w;
  PEBBLES.forEach(([x, y, r], i) => {
    if (Math.hypot(x - HOME[0], (y - HOME[1]) * 1.8) > 100) return;
    const h = k * (1.5 + 0.6 * Math.sin(q + i * 1.7));
    if (h < 0.35) return;
    w.erase.push([x, y, r]);
    w.stones.push([x, y - h, r]);
    w.shadows.push({ at: [x + 0.5, y + 1], rx: r + 0.8, ry: 1.1, a: 0.45 });
  });
  // песок кольцом: пылинки поднимаются от земли и тают, круг за 3 с, две волны
  const c = field([0, 0, 0]);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + i * 0.37;
    const life = (((clock / 1.5 + i * 0.137) % 1) + 1) % 1;
    const rr = 34 + 6 * Math.sin(i * 2.1);
    w.dust.push({ at: [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr * 0.28 - life * 10], a: k * 0.6 * Math.sin(life * Math.PI), light: 0.6 });
  }
  return w;
}
export function f2Base(t: number, D: number): GFrame {
  const clock = cyc(t, D) * 3;
  const pose = f2Pose(clock);
  const w = f2World(clock);
  return {
    pose,
    yaw: REST_YAW,
    feet: {},
    tail: [],
    moth: mothF2(clock),
    pebble: hoverPebble(clock, 1),
    planted: [],
    world: { erase: w.erase, stones: w.stones, dust: w.dust },
    shadows: [standShadow(pose.lift, 0, 0), ...w.shadows],
  };
}
/** Любимый камень во второй форме висит у груди и медленно крутится. */
export function hoverPebble(clock: number, k: number) {
  const r = restPebble();
  const G = ground();
  const up = G.p(36, 12, 20 + HOVER + 1.2 * Math.sin((clock / 3) * TAU + 1));
  return { at: [lerp(r.at[0], up[0], k), lerp(r.at[1], up[1], k), lerp(r.at[2], up[2], k)] as V3, spin: k * (clock / 3) * TAU };
}

// ============================================================ «Стал серьёзным» (6 с)
// 0–24   мотылёк, как всегда, пролетает у носа — и Гравис впервые не смотрит на него: голова к зрителю, уши вперёд,
//        хвост поднимается вопросом. Мотылёк зависает у носа, не понимает и испуганно отлетает.
// 24–48  встаёт статуей: грудь вперёд, голова высоко. Пластины отрываются от шерсти и дрожат, камешки вокруг
//        поднимаются, отвес крутится всё быстрее — «низа» больше нет. Трещины разгораются.
// 46–52  замах: на миг приседает и прижимает уши — набирает силу.
// 52     вспышка: фон вокруг гнётся кольцом, как свет возле чёрной дыры; глаза загораются пустым светом, призрачные
//        пятна на шерсти — созвездием. Тяжесть отпускает: его отрывает от земли прямо из стойки, лапы повисают.
// 58–96  пластины по одной слетают со спины и встают в два кольца; он всплывает выше, с перелётом, и успокаивается.
// 96–144 мотылёк возвращается и ложится на ровный круг. Покой второй формы.
const PH: Keys = [
  [0, {}],
  [10, { headYaw: 0.98, headPitch: -0.38, eyeX: 0, eyeY: 0.05, lid: 0.14, pupil: 0.35, earL: 0.9, earR: 0.9, whisk: 0.6, tailUp: 1.0, tailSway: 0.15 }],
  [24, { headYaw: 1.0, headPitch: -0.42, eyeX: 0, eyeY: 0.05, lid: 0.1, pupil: 0.3, earL: 0.95, earR: 0.95, whisk: 0.7, tailUp: 1.1, tailSway: 0.1 }],
  // статуя: грудь вперёд, шея вверх
  [36, { neck: 0.3, pitch: -0.07, headYaw: 0.98, headPitch: -0.5, eyeX: 0, eyeY: 0.05, lid: 0.18, earL: 0.95, earR: 0.95, whisk: 0.5, tailUp: 0.9, tailSway: 0, plates: 1, hum: 0.8, glow: 0.4, collarOut: 1 }],
  [46, { neck: 0.34, pitch: -0.08, headYaw: 0.98, headPitch: -0.52, eyeX: 0, eyeY: 0.05, lid: 0.3, earL: 0.95, earR: 0.95, whisk: 0.5, tailUp: 0.85, tailSway: 0, plates: 2, hum: 1, glow: 1, collarOut: 2 }],
  // замах
  [51, { neck: 0.1, crouch: 0.3, pitch: -0.02, headYaw: 0.98, headPitch: -0.3, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.3, earR: 0.3, whisk: 0.2, tailUp: 0.2, tailSway: 0, plates: 2.2, hum: 1, glow: 1, collarOut: 2.2 }],
  // вспышка: отрывает
  [56, { neck: 0.3, lift: 6, pitch: -0.06, headYaw: 0.95, headPitch: -0.55, eyeX: 0, eyeY: 0.05, lid: 0, earL: 1, earR: 1, whisk: 1, tailUp: 0.6, tailSway: 0.3, plates: 2.6, hum: 1, glow: 1, collarOut: 3, form: 1 }],
  // всплывает с перелётом
  [84, { neck: 0.26, lift: 13, pitch: -0.05, headYaw: 0.9, headPitch: -0.56, eyeX: 0, eyeY: 0.05, lid: 0.15, earL: 0.6, earR: 0.6, tailSway: 0.8, plates: 2.4, hum: 1, form: 1, collarOut: 1.4, rings: 1 }],
  [104, { form: 1, rings: 1, hum: 1 }],
  [144, {}],
];
export function phaseFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const clock = cyc(t, D) * 3;
  // покой внутри превращения: первая форма плавно уступает второй (к 100-му кадру — целиком вторая)
  const w = smooth((f - 54) / 46);
  const a = idlePose(clock),
    b = f2Pose(clock);
  const baseP: Pose = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) baseP[n] = lerp(a[n] ?? 0, b[n] ?? 0, w);
  const pose = keyed(PH, f, baseP);
  // форма включается рывком — это событие (вспышка), а не перетекание
  pose.form = f < 52 ? 0 : 1;
  // отвес: всё быстрее крутится, «низа» нет; после вспышки успокаивается в маленькие круги второй формы
  const spin = smooth((f - 24) / 26) * (1 - smooth((f - 56) / 34));
  pose.plumbSpin = (pose.plumbSpin ?? 0) + spin * Math.max(0, f - 24) ** 1.6 * 0.02;
  pose.swing = (pose.swing ?? 0) + spin * 1.1;
  // пластины дрожат, пока отрываются
  for (let i = 0; i < 10; i++) {
    pose['pt' + i] = 0.12 * Math.sin(f * 1.3 + i * 2.1) * bump(f, 26, 64);
    pose['pr' + i] = 0.08 * Math.sin(f * 1.1 + i) * bump(f, 26, 64);
  }
  // пластины по одной уходят в кольца: каждая слетает в свой кадр, кольцо собирается камень за камнем
  const ORDER = [0, 1, 6, 7, 2, 3, 4, 8, 9, 5];
  // каждая слетает по дуге (10 кадров) и у кольца рассыпается в его камни — кольцо растёт за ней следом
  const FLY = 10;
  pose.rings = f < 58 ? 0 : Math.max(0.35, pose.rings ?? 0);
  pose.ringFill = clamp((f - 66) / 36);
  ORDER.forEach((i, n) => {
    const at = 58 + n * 3.4;
    pose['pl' + i] = f >= at ? 1 : 0;
    // поднимается перед отрывом и слетает с той же высоты
    pose['pg' + i] = (pose['pg' + i] ?? 0) + 2 * smooth((f - (at - 8)) / 8) * (1 - smooth((f - 104) / 20));
    pose['fly' + i] = f >= at ? (f - at) / FLY : 0;
    pose['flyR' + i] = n % 2;
    pose['flyU' + i] = clamp((at + FLY - 66) / 36);
  });
  // лапы: оторвало от земли — повисают (стопы отстают от тела и болтаются)
  const hang = smooth((f - 51) / 10);
  if (f < 104 && hang > 0) {
    const lift = pose.lift ?? 0;
    const lagK = [['fl', 0.3, 2.5], ['fr', 0.7, 1.5], ['hl', 1.1, 2], ['hr', 1.5, 1.5]] as const;
    for (const [k, ph, add] of lagK) {
      const dangle = lift * 0.9 + add + 1.6 * Math.sin((f - 52) * 0.22 + ph) * Math.exp(-(f - 52) / 22);
      pose[k + 'Z'] = lerp(pose[k + 'Z'] ?? 0, Math.max(pose[k + 'Z'] ?? 0, dangle), hang);
    }
  }

  const fr: GFrame = { pose, yaw: REST_YAW, feet: {}, tail: [], planted: (pose.lift ?? 0) > 0.5 ? [] : ALL4 };
  // мотылёк: пролетает у носа и зависает (0–18), не понимает — испуганно прочь (18–44), возвращается на круг (92–140)
  const G = ground();
  const free = mothIdle(clock);
  const pass: Moth = mothAt(G, 46 - Math.min(f, 14) * 0.9, 14, 62, f, Math.PI);
  const fled = mothAt(G, -50, -40, 112, f, 2.6, 0, 0.8);
  let moth = f < 8 ? mixMoth(free, pass, smooth(f / 8)) : f < 18 ? pass : mixMoth(pass, fled, smooth((f - 18) / 22));
  if (f > 92) moth = mixMoth(moth, mothF2(clock), smooth((f - 92) / 40));
  fr.moth = moth;
  // любимый камень: поднимается и встаёт у груди вместе с ним
  const pr = smooth((f - 30) / 60);
  fr.pebble = hoverPebble(clock, pr);
  // мир: камешки поднимаются (30–56), песок кольцом
  const wk = smooth((f - 30) / 26);
  const W = f2World(clock, wk);
  fr.world = { erase: W.erase, stones: W.stones, dust: W.dust, prints: [] };
  // вспышка: светлое кольцо бежит по земле
  if (f >= 52 && f < 70) {
    const age = f - 52,
      c = field([0, 0, 0]);
    for (let i = 0; i < 48; i++) {
      const an = (i / 48) * TAU,
        rr = 18 + age * 6.5;
      fr.world.dust!.push({ at: [c[0] + Math.cos(an) * rr, c[1] + Math.sin(an) * rr * 0.3], a: 0.9 * (1 - age / 18), light: 1 });
    }
  }
  fr.shadows = [standShadow(pose.lift ?? 0, 0, 0), ...W.shadows];
  // фон гнётся кольцом возле него (линза), 50–66
  if (f >= 50 && f < 66) fr.after = lens(f - 50, t);
  return finish(fr);
}

/** Гравитационная линза: кольцо, в котором фон смещён к центру и обратно, бежит наружу и гаснет. Кота не трогает. */
function lens(age: number, t: number) {
  return (px: Px, B: number) => {
    const bg = new Px(px.w - 2 * B, px.h - 2 * B);
    paintWith(bg, t);
    const c = field([0, 0, 30]);
    const R = 14 + age * 7,
      wdt = 10,
      k = 1 - age / 16;
    const lime = hx('#c6ff3a');
    for (let y = Math.floor(c[1] - R - wdt); y <= c[1] + R + wdt; y++)
      for (let x = Math.floor(c[0] - R - wdt); x <= c[0] + R + wdt; x++) {
        if (x < 0 || y < 0 || x >= bg.w || y >= bg.h) continue;
        const i = ((y + B) * px.w + x + B) * 4;
        if (px.data[i + 3] === 255) continue;
        const dx = x - c[0],
          dy = y - c[1],
          d = Math.hypot(dx, dy);
        const u = (d - R) / wdt;
        if (Math.abs(u) > 1) continue;
        // смещение по радиусу: свет огибает массу
        const push = Math.cos(u * Math.PI * 0.5) * 7 * k;
        const sx = Math.round(c[0] + (dx / (d || 1)) * (d - push)),
          sy = Math.round(c[1] + (dy / (d || 1)) * (d - push));
        if (sx < 0 || sy < 0 || sx >= bg.w || sy >= bg.h) continue;
        let col = bg.get(sx, sy);
        if (Math.abs(u) < 0.18) col = mixc(col, lime, 0.5 * k);
        px.set(x + B, y + B, col);
      }
  };
}
