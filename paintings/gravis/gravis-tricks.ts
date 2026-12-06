// Трюки первой формы — длинные сценки с историей. Тот же приём стыков, что в книге поз: ключи абсолютные, канал без
// ключа берёт живой покой по часам клипа, первый и последний ключ пустые — трюк начинается и кончается кадром 0 покоя.
// Всё, что поднимается, откуда-то берётся и куда-то ложится: галька встаёт со своих мест и падает на них же,
// капли выходят из лужи и падают в неё, пластины ложатся каждая на своё место.
import { F3, type V3 } from '../../tools/creatures/rig/f15-rig';
import type { Px } from '../../tools/creatures/rig/px';
import type { Animation } from '../../tools/creatures/types';
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { drawPebble, restFeet } from './gravis-figure';
import { quadFoot, type QuadLeg } from '../../tools/creatures/kit/quad-gait';
import { lipX, PEBBLES, PUDDLE, palette } from './ledge_sunset';
import {
  ALL4,
  base,
  bump,
  clamp,
  field,
  finish,
  ground,
  keyed,
  lerp,
  mixMoth,
  mothAt,
  mothIdle,
  PEBBLE_REST,
  smooth,
  standShadow,
  STRIDE,
  TAU,
  walkPose,
  REST_YAW,
  S,
  type GFrame,
  type Keys,
  type Moth,
} from './gravis-poses';

export const trickClips: Record<string, Animation> = {
  trick: { seconds: 10 },
  trick_b: { seconds: 11 },
};

/** Свободное падение с высоты h за `dur` кадров, начиная с кадра f0: высота в кадре f. */
const fall = (f: number, f0: number, dur: number, h: number) => (f <= f0 ? h : f >= f0 + dur ? 0 : h * (1 - ((f - f0) / dur) ** 2));
/** Затухающий отскок после касания в кадре f0: амплитуда a, период p кадров. */
const settle = (f: number, f0: number, a: number, p = 6, k = 0.35) => (f < f0 ? 0 : a * Math.sin(((f - f0) / p) * Math.PI) * Math.exp(-(f - f0) * k / p) * (f - f0 < p * 3 ? 1 : 0));

// ============================================================ «Невесомость, но кот» (10 с)
// 0–36 красуется: грудь вперёд, подбородок вверх, смотрит на зрителя; отвес медленно поворачивается вверх.
// 40–100 всё всплывает: галька встаёт с мест, из лужи поднимаются капли (дрожат шариками), любимый камень, пластины
//   отходят от шерсти, сам Гравис поднимается и медленно поворачивается к зрителю — лапы красиво вытянуты.
// 100–132 мотылёк влетает ему прямо в нос: глаза к носу, одно ухо валится, морда морщится.
// 133 чих → отвес щёлкает вниз → тяжесть вернулась: всё падает разом. Кошка приземляется на лапы (142),
//   пластины падают на спину по одной (звяк — моргнул — звяк), последней — корона (169), потом любимый камень
//   на корону (176): «тук», зажмурился. Пауза: смотрит на зрителя — «я так и хотел». Вылизывает плечо.
const FLOAT = 22;
/** Порядок падения пластин: щитки бёдер, хребет от хвоста к голове, наплечники, корона. Кадр, когда ляжет. */
const PLATE_LAND: Record<number, number> = { 8: 148, 9: 150, 5: 153, 4: 156, 3: 159, 2: 162, 1: 165, 6: 168, 7: 169, 0: 172 };
/** Чих в 133, отвес щёлкает в 135, тяжесть возвращается — с 136 всё падает. */
const DROP = 136;
const PEB_LAND = 179;
/** Угол камня к чиху: с ним он висит, с него докатывается до нуля (жилка ложится как лежала). */
const SPIN0 = (DROP - 50) * 0.04;
const W1: Keys = [
  [0, {}],
  [14, { rear: 0.2, headYaw: 1.0, headPitch: -0.55, headRoll: 0.05, eyeX: 0, eyeY: 0.05, lid: 0.38, earL: 0.5, earR: 0.5, tailUp: 0.5, tailCurl: 0.5, hum: 0.6, whisk: 0.5 }],
  [36, { rear: 0.22, headYaw: 1.0, headPitch: -0.6, headRoll: 0.05, eyeX: 0, eyeY: 0.05, lid: 0.4, earL: 0.55, earR: 0.55, tailUp: 0.55, tailCurl: 0.6, hum: 1, glow: 0.5, whisk: 0.5 }],
  [84, { lift: FLOAT, rear: 0.05, pitch: -0.15, turn: 0.45, headYaw: 0.7, headPitch: -0.65, eyeX: 0, eyeY: 0.1, lid: 0.5, earL: 0.3, earR: 0.3, flX: 9, frX: 12, hlX: -9, hrX: -6, flZ: 8, frZ: 11, hlZ: 6, hrZ: 8, hum: 1, glow: 0.6, tailUp: 0.15, tailSway: 0.9, collarOut: 2.5, whisk: 0.6 }],
  [100, { lift: FLOAT + 1, rear: 0.05, pitch: -0.18, turn: 0.58, headYaw: 0.7, headPitch: -0.7, eyeX: 0.2, eyeY: 0.3, lid: 0.45, earL: 0.35, earR: 0.35, flX: 10, frX: 13, hlX: -10, hrX: -7, flZ: 8, frZ: 12, hlZ: 6, hrZ: 8, hum: 1, glow: 0.6, tailUp: 0.15, tailSway: 0.9, collarOut: 2.5, whisk: 0.6 }],
  // мотылёк на носу
  [112, { lift: FLOAT + 0.5, pitch: -0.1, turn: 0.58, headYaw: 0.8, headPitch: -0.42, eyeX: 0, eyeY: -0.25, cross: 1, pupil: 0.8, lid: 0.05, earL: 0.15, earR: 1, flopL: 0.9, flX: 8, frX: 10, hlX: -8, hrX: -6, flZ: 7, frZ: 9, hlZ: 5, hrZ: 7, hum: 1, glow: 0.3, tailUp: 0.2, tailSway: 0.6, collarOut: 2.5, whisk: 0.9, tongue: 0.35, tongueUp: 0.3 }],
  [127, { lift: FLOAT, pitch: -0.1, turn: 0.58, headYaw: 0.8, headPitch: -0.38, eyeX: 0, eyeY: -0.28, cross: 1, pupil: 0.85, lid: 0.15, scrunch: 0.75, earL: 0.1, earR: 0.9, flopL: 1, flX: 8, frX: 10, hlX: -8, hrX: -6, flZ: 7, frZ: 9, hlZ: 5, hrZ: 7, hum: 1, tailUp: 0.2, collarOut: 2.5, whisk: 1, tongue: 0, mouth: 0.08 }],
  // «а-а…»: вдох, голова запрокидывается, пасть приоткрыта
  [130, { lift: FLOAT, pitch: -0.2, turn: 0.55, headYaw: 0.8, headPitch: -0.75, neck: 0.1, scrunch: 1, mouth: 0.25, cross: 0, earL: -0.2, earR: -0.2, lid: 1, flX: 8, frX: 10, hlX: -8, hrX: -6, flZ: 7, frZ: 9, hlZ: 5, hrZ: 7, collarOut: 2.5, tailUp: 0.2, whisk: 1 }],
  // «…пчхи!»
  [133, { lift: FLOAT, pitch: -0.12, turn: 0.5, headYaw: 0.85, headPitch: -0.02, neck: -0.05, scrunch: 1, mouth: 0.6, earL: -0.7, earR: -0.7, lid: 1, flX: 8, frX: 10, hlX: -8, hrX: -6, flZ: 7, frZ: 9, hlZ: 5, hrZ: 7, collarOut: 2.5, tailUp: 0.4, whisk: 1 }],
  // приземлился, как кошка
  [136, { lift: FLOAT, pitch: -0.08, turn: 0.5, headYaw: 0.85, headPitch: -0.12, neck: 0, scrunch: 0.6, mouth: 0.2, earL: -0.5, earR: -0.5, lid: 0.7, eyeY: -0.3, flX: 8, frX: 10, hlX: -8, hrX: -6, flZ: 7, frZ: 9, hlZ: 5, hrZ: 7, collarOut: 2.5, tailUp: 0.3, whisk: 0.8 }],
  [145, { lift: 0, pitch: 0, turn: 0, crouch: 0.75, headYaw: 0.6, headPitch: 0.05, earL: -0.5, earR: -0.5, lid: 0.6, scrunch: 0.15, mouth: 0, collarOut: 0.3, tailUp: 0.6, whisk: 0.2 }],
  [155, { crouch: 0.2, headYaw: 0.6, headPitch: -0.2, lid: 0.35, earL: 0.05, earR: 0.05, tailUp: 0.3 }],
  [173, { crouch: 0.12, headYaw: 0.55, headPitch: -0.28, eyeY: 0.4, lid: 0.3, earL: 0.15, earR: 0.15 }],
  // камень на корону: «тук»
  [178, { crouch: 0.12, headYaw: 0.55, headPitch: -0.3, eyeY: 0.6, lid: 0.25, earL: 0.15, earR: 0.15 }],
  [181, { crouch: 0.28, headYaw: 0.55, headPitch: 0.18, lid: 1, earL: -0.7, earR: -0.7 }],
  [189, { crouch: 0.06, headYaw: 0.7, headPitch: -0.3, lid: 0.55, eyeX: 0.3, eyeY: -0.1, earL: 0.1, earR: 0.1 }],
  // «я так и хотел»
  [197, { headYaw: 1.0, headPitch: -0.42, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.45, earR: 0.45 }],
  [202, { headYaw: 1.0, headPitch: -0.42, eyeX: 0, eyeY: 0.05, lid: 0.52, earL: 0.45, earR: 0.45 }],
  // вылизывает плечо: голова к ближнему плечу
  [210, { headYaw: 1.3, headPitch: 0.3, neck: -0.3, headRoll: 0.5, lid: 0.8, tongue: 0.7, tongueUp: 0.6, earL: 0.1, earR: 0.1 }],
  [226, { headYaw: 1.3, headPitch: 0.3, neck: -0.3, headRoll: 0.5, lid: 0.8, tongue: 0.7, tongueUp: 0.6, earL: 0.1, earR: 0.1 }],
  [231, { headYaw: 1.2, headPitch: 0.05, neck: -0.15, headRoll: 0.15, lid: 0.5, tongue: 0 }],
  [240, {}],
];

/** Высота камешка сцены `i` (в пикселях экрана) в трюке «Невесомость». */
function pebbleRise(i: number, f: number) {
  const s = 44 + i * 4,
    h = 6 + (i % 3) * 3 + (i % 2) * 1.5;
  const up = h * smooth((f - s) / 30) + (f > s + 10 ? 0.8 * Math.sin(f * 0.1 + i * 1.3) * smooth((f - s - 10) / 20) : 0);
if (f < DROP) return Math.max(0, up);
  const atSneeze = h + 0.8 * Math.sin(DROP * 0.1 + i * 1.3);
  return fall(f, DROP, 6 + (i % 2), atSneeze) + Math.max(0, settle(f, DROP + 6 + (i % 2), 1.2, 4));
}
/** Капли из лужи: где встают, как высоко. */
const DROPS = [
  [-7, 0.5, 9],
  [-1, -0.5, 14],
  [5, 0.8, 11],
  [10, -0.2, 7],
];
function dropRise(i: number, f: number) {
  const s = 52 + i * 5;
  const h = DROPS[i][2];
  if (f < DROP) return f < s ? 0 : h * smooth((f - s) / 26) + 0.6 * Math.sin(f * 0.21 + i);
  return fall(f, DROP, 5, h + 0.6 * Math.sin(DROP * 0.21 + i));
}

function weightless(f: number, t: number, D: number): GFrame {
  const fr = base(t, D);
  const pose = keyed(W1, f, fr.pose);
  fr.pose = pose;
  // свободное падение после чиха — по закону, а не по ключам
  if (f > DROP && f < DROP + 9) {
    pose.lift = fall(f, DROP, 9, FLOAT);
    // лапы раскрываются навстречу земле
    for (const k of ['fl', 'fr', 'hl', 'hr']) pose[k + 'Z'] = (pose[k + 'Z'] ?? 0) * (1 - smooth((f - DROP) / 7));
    // кошка переворачивается в полёте: сначала передняя половина
    pose.turn = 0.5 * (1 - smooth((f - DROP) / 6));
    pose.pitch = -0.08 * (1 - smooth((f - DROP) / 5));
  }
  // лапы висят под телом, пока он в воздухе
  for (const k of ['fl', 'fr', 'hl', 'hr']) pose[k + 'Z'] = (pose[k + 'Z'] ?? 0) + (pose.lift ?? 0) * 0.92;
  // отвес: медленно вверх, на чихе щёлк вниз, потом затухающий маятник (шнур 25 см — качание в секунду)
  const up = smooth((f - 16) / 24) * (1 - smooth((f - 134) / 2));
  pose.grav = up;
  if (f > 135) pose.swing = (pose.swing ?? 0) + 1.3 * Math.cos(((f - 135) / 24) * TAU) * Math.exp(-(f - 135) / 26) * (1 - smooth((f - 210) / 30));
  else if (f > 40) pose.swing = (pose.swing ?? 0) + 0.25 * Math.sin(f * 0.08) * up;
  // пластины: отходят от шерсти (46–80), плавают каждая на своей высоте и крутятся, после чиха падают по одной
  const lift = smooth((f - 46) / 34);
  let flinch = 0,
    blink = 0;
  for (let i = 0; i < 10; i++) {
    const H = 2 + ((i * 7) % 10) * 0.2;
    const land = PLATE_LAND[i];
    let h = H * lift + (f > 80 ? 0.12 * Math.sin(f * 0.09 + i * 1.9) : 0);
    if (f >= DROP) h = fall(f, DROP, land - DROP, H + 0.12 * Math.sin(DROP * 0.09 + i * 1.9)) - settle(f, land, 0.12, 3);
    pose['pg' + i] = h;
    const drift = f < DROP ? lift : 1 - smooth((f - DROP) / (land - DROP));
    pose['pt' + i] = drift * 0.2 * Math.sin(f * 0.07 + i * 2.3) + settle(f, land, 0.18, 3);
    pose['pr' + i] = drift * 0.16 * Math.sin(f * 0.05 + i * 1.1);
    // звяк: тело вздрагивает, глаза моргают
    flinch += bump(f, land, land + 4);
    blink += bump(f, land - 1, land + 3);
  }
  if (f >= 145 && f < 175) {
    pose.crouch = (pose.crouch ?? 0) + flinch * 0.1;
    pose.lid = Math.max(pose.lid ?? 0, blink * 0.8);
    pose.earL = (pose.earL ?? 0) - flinch * 0.3;
    pose.earR = (pose.earR ?? 0) - flinch * 0.3;
  }
  // вылизывание: три движения языка вверх по плечу
  if (f > 210 && f < 228) {
    const l = Math.sin(((f - 210) / 6) * Math.PI);
    pose.headPitch = (pose.headPitch ?? 0) - Math.max(0, l) * 0.18;
    pose.tongueUp = 0.3 + Math.max(0, l) * 0.6;
  }

  // ---- любимый камень: всплывает перед грудью, после чиха падает последним на корону и скатывается на место
  const G = ground();
  const rest: V3 = G.p(...PEBBLE_REST);
  const hover: V3 = G.p(40, 18, 92);
  if (f < 50) fr.pebble = { at: rest, spin: 0 };
  else if (f < DROP) {
    const k = smooth((f - 50) / 40);
    const wob = Math.sin(f * 0.11) * 1.2 * k;
    fr.pebble = { at: [lerp(rest[0], hover[0], k), lerp(rest[1], hover[1], k), lerp(rest[2], hover[2], k) + wob], spin: (f - 50) * 0.04 };
  } else if (f < PEB_LAND) {
    // все упали, а он ещё висит над головой (кот поднимает глаза) — и падает на корону с ускорением
    const hz = hover[2] + Math.sin(DROP * 0.11) * 1.2 * (1 - smooth((f - DROP) / 20));
    const k = f < 171 ? 0 : ((f - 171) / (PEB_LAND - 171)) ** 2;
    fr.pebble = { at: [hover[0], hover[1], hz], spin: SPIN0, stick: { socket: 'crown', k, off: [0, 0, 3] } };
  } else if (f < PEB_LAND + 16) {
    // отскок с короны: дуга вперёд-вправо на землю, к месту покоя, оборот за три ширины
    const u = (f - PEB_LAND) / 16;
    const arc = 10 * Math.sin(Math.min(1, u) * Math.PI) * (1 - u * 0.3);
    fr.pebble = { at: rest, spin: 0, stick: { socket: 'crown', k: 1 - smooth(u), off: [0, 0, 3 + arc] } };
    if (u >= 1) fr.pebble = { at: rest, spin: 0 };
    else fr.pebble.at = [rest[0], rest[1], rest[2] + arc * (1 - u)];
    // полоборота до места: кварцевая жилка ложится так же, как лежала (у жилки симметрия на пол-оборота)
    fr.pebble.spin = SPIN0 * (1 - smooth(u));
  }
  // покачнулся на месте и замер
  if (f >= PEB_LAND + 16) fr.pebble = { at: rest, spin: settle(f, PEB_LAND + 16, 0.3, 4) };

  // ---- мотылёк: кружит (выше, чем обычно — всё всплыло), влетает в нос, после чиха его сдувает, возвращается на петлю
  const free = fr.moth!;
  if (f < 100) fr.moth = mixMoth(free, mothAt(G, 30, -14, 76 + pose.lift!, f, 0.4), bump(f, 40, 160) > 0 ? smooth((f - 40) / 30) : 0);
  else if (f < 134) {
    const k = smooth((f - 100) / 12);
    const sits = f >= 112;
    fr.moth = { ...mothAt(G, 30, -14, 76 + (pose.lift ?? 0), f, 0.4), rest: sits ? 1 : 0, stick: { socket: 'nose', k, off: [0.6, 0, 2] } };
    if (sits) fr.moth.flap = f >= 118 && f < 124 ? (f - 118) * 0.3 : 0;
  } else {
    // сдуло чихом: кубарем вверх-вперёд, к 200 — снова на своей петле
    const u = (f - 134) / 66;
    const blown: Moth = mothAt(G, 60 + u * 10, 10, 66 + 18 * Math.sin(Math.min(1, u) * Math.PI), f, 2.5 * Math.sin(f * 0.5), 0, Math.sin(f * 0.7) * 1.2);
    fr.moth = mixMoth(blown, free, smooth(u));
  }

  // ---- мир: галька, капли, пыль, рябь, тени
  const world: NonNullable<GFrame['world']> = { erase: [], stones: [], dust: [], ripples: [], prints: [] };
  const shadows: NonNullable<GFrame['shadows']> = [];
  PEBBLES.forEach(([x, y, r], i) => {
    const h = pebbleRise(i, f);
    if (h < 0.35) return;
    world.erase!.push([x, y, r]);
    world.stones!.push([x, y - h, r]);
    shadows.push({ at: [x + 0.5, y + 1], rx: r + 0.8, ry: 1.1, a: 0.5 * clamp(1 - h / 18) });
  });
  // пыль из-под камешков при посадке и кольцо пыли из-под лап
  PEBBLES.forEach(([x, y], i) => {
    const age = f - (DROP + 6 + (i % 2));
    if (age < 0 || age > 7) return;
    for (const dx of [-3, 0, 3]) world.dust!.push({ at: [x + dx * (1 + age * 0.2), y - age * 0.4], a: 0.55 * (1 - age / 7), light: 0.4 });
  });
  if (f >= 145 && f < 159) {
    const age = f - 145;
    const c = field(G.p(0, 0, 0));
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU,
        rr = 30 + age * 3;
      world.dust!.push({ at: [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr * 0.3 - age * 0.5], a: 0.6 * (1 - age / 14), light: 0.4 });
    }
  }
  if (f >= 145) {
    // четыре свежих вмятины там, где встали лапы; тают к концу трюка
    const a = 1 - smooth((f - 200) / 40);
    world.prints = (['fl', 'fr', 'hl', 'hr'] as const).map((k) => ({ at: field(G.p(restFeet[k][0] + 3, restFeet[k][1], 0)), a }));
  }
  // капли выходят из лужи (рябь), висят, дрожат, падают обратно (рябь сильнее)
  const drops: [number, number, number][] = [];
  DROPS.forEach(([dx, dy], i) => {
    const h = dropRise(i, f);
    const x = PUDDLE.x + dx,
      y = PUDDLE.y + dy;
    if (h > 0.3) drops.push([x, y - h, i]);
    const out = f - (52 + i * 5),
      back = f - (DROP + 5);
    if (out >= 0 && out < 14) world.ripples!.push({ at: [x, y], r: 1 + out * 0.5, a: 0.6 * (1 - out / 14) });
    if (back >= 0 && back < 20) world.ripples!.push({ at: [x, y], r: 1 + back * 0.55, a: 0.8 * (1 - back / 20) });
  });
  fr.world = world;
  fr.planted = (pose.lift ?? 0) > 0.5 ? [] : ALL4;
  const after = (px: Px, B: number) => {
    const P = palette();
    for (const [x, y, i] of drops) {
      // шарик воды дрожит (≈1,3 раза в секунду): то сплющен, то вытянут
      const q = Math.sin((f / 24) * 1.3 * TAU + i);
      const w = q > 0.3 ? 2 : 1,
        hh = q < -0.3 ? 2 : 1;
      for (let yy = 0; yy < 1 + hh; yy++)
        for (let xx = 0; xx < 1 + w; xx++) {
          const c = yy === 0 && xx === 0 ? P.water[4] : yy === hh ? P.water[1] : P.water[3];
          px.set(Math.round(x) + xx + B, Math.round(y) + yy + B, c);
        }
    }
  };
  fr.after = after;
  // брызги чиха из носа вперёд-вниз: светлые капельки, тают за 6 кадров
  if (f >= 132 && f < 139) {
    const age = f - 132;
    fr.props = (r, pts) => {
      const n = pts.nose;
      if (!n) return;
      const c = hx('#e8dcf0');
      for (let i = 0; i < 9; i++) {
        // веер вперёд и к зрителю: нос смотрит туда же, куда голова (курс тела + поворот головы)
        const a = -0.9 + (i / 8) * 1.8,
          d = 3 + age * (2.6 + (i % 3) * 0.7),
          dir = 0.38 + 0.5 + 0.85 + a * 0.45;
        const at: V3 = [n[0] + Math.cos(dir) * d, n[1] + Math.sin(dir) * d, n[2] - age * 0.4 + a * 2.5];
        if (age < 6 - (i % 3)) r.dot(at, c, 0, 1, 0.9);
      }
    };
  }
  fr.shadows = [standShadow(pose.lift ?? 0, 0, 0), ...shadows];
  return finish(fr);
}

export function trickFrame(anim: string, t: number, seconds: number): GFrame | null {
  const f = t * 24;
  if (anim === 'trick') return weightless(f, t, seconds);
  if (anim === 'trick_b') return offTheLedge(f, t, seconds);
  return null;
}

// ============================================================ «Спихнуть со скалы» (11 с)
// 0–28 отбивает любимый камень лапой — тот катится к самому краю и замирает, покачнувшись.
// 28–68 идёт за ним: шаг на одну длину (боковая последовательность, следы и пыль остаются).
// 68–122 смотрит тебе в глаза и, не отводя взгляда, медленно выдвигает лапу и толкает камень за край.
// 122–134 камень падает в пропасть (метр — 11 кадров), Гравис даже не смотрит вниз.
// 134 щёлкает ухом — отвес вверх: камень тормозит и летит обратно, над головой тяжесть возвращается —
//   «тук» по короне (160), пластины звякают, зажмурился. Камень скатывается по носу (глаза к носу) в подставленную лапу.
// 194 смотрит на тебя: «так и задумано». Кладёт камень. Идти назад лень: отвес клонится назад, и его вместе с камнем
//   плавно сносит по воздуху на тёплый камень (220–250). Мягко сел, отвес вниз.
// (книга поз импортирует этот файл — её константы читаем только внутри функций)
const WALK0 = 36,
  WALK1 = 66,
  STEPS = 1.5; // полтора круга шага: камень у самого края, лапе надо дотянуться
/** Где герой (мир) в кадре f: шаг вперёд, потом «съезжает» назад по воздуху. */
function bodyAt(f: number): V3 {
  const dir: V3 = [Math.cos(REST_YAW), Math.sin(REST_YAW), 0];
  const walk = clamp((f - WALK0) / (WALK1 - WALK0)) * STRIDE * STEPS;
  const back = smooth((f - 220) / 28);
  const d = walk * (1 - back);
  return [dir[0] * d, dir[1] * d, 0];
}
/** Камень: место покоя → у края (отбит) → за край. Мир. */
const PEB_EDGE: V3 = [60, 18, 2.8]; // мир
function edgePoint(): V3 {
  // губа обрыва на строке камня: x поля → мир
  const y = 172 + PEB_EDGE[1] * 0.6 * S;
  // центр камня перевешивается за губу: на 2 px дальше края
  return [(lipX(y) + 2 - 128) / S, PEB_EDGE[1] + 2.5, 2.8];
}
const W2: Keys = [
  [0, {}],
  [8, { headYaw: 0.25, headPitch: -0.05, neck: -0.2, eyeX: 0.25, eyeY: 0.6, pupil: 0.6, earL: 0.7, earR: 0.7, whisk: 0.8, lid: 0.1, tailUp: 0.2 }],
  [12, { headYaw: 0.25, headPitch: -0.05, neck: -0.22, eyeX: 0.25, eyeY: 0.6, pupil: 0.75, earL: 0.8, earR: 0.8, lid: 0.1, frZ: 5, frX: -3, crouch: 0.15 }],
  [15, { headYaw: 0.3, headPitch: -0.05, neck: -0.2, eyeX: 0.4, eyeY: 0.5, pupil: 0.85, earL: 0.8, earR: 0.8, lid: 0.05, frX: 12, frZ: 2, frY: 3 }],
  [22, { headYaw: 0.35, headPitch: -0.15, eyeX: 0.55, eyeY: 0.45, pupil: 0.7, lid: 0.12, frX: 4, frZ: 0 }],
  [30, { headYaw: 0.35, headPitch: -0.2, eyeX: 0.45, eyeY: 0.35, lid: 0.2, earL: 0.5, earR: 0.5 }],
  [72, { headYaw: 0.4, headPitch: -0.25, eyeX: 0.35, eyeY: 0.4, lid: 0.2, earL: 0.5, earR: 0.5 }],
  // смотрит тебе в глаза
  [82, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.4, earR: 0.4 }],
  [92, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.4, earR: 0.4, frX: 2, frZ: 3.5, frY: 1, crouch: 0.05 }],
  [100, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.4, earR: 0.4, frX: 4.5, frZ: 1.2, frY: 1.5, crouch: 0.08 }],
  [118, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.4, earR: 0.4, frX: 14, frZ: 1.2, frY: 2.5, crouch: 0.18, pitch: 0.05 }],
  [126, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.4, earR: 0.4, frX: 4, frZ: 0, crouch: 0.05 }],
  // щелчок ухом
  [133, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.4, earR: 0.4 }],
  [135, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.3, earR: -0.8, glow: 0.8 }],
  [138, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.4, earR: 0.6, glow: 0.6 }],
  // видит: летит обратно
  [150, { headYaw: 0.8, headPitch: -0.5, eyeX: 0.3, eyeY: 0.7, lid: 0.05, pupil: 0.85, earL: 0.6, earR: 0.6, glow: 0 }],
  [158, { headYaw: 0.75, headPitch: -0.55, eyeX: 0, eyeY: 0.8, lid: 0.0, pupil: 0.9, earL: 0.6, earR: 0.6 }],
  // держит взгляд на камне до самого касания — голова не «знает» про удар заранее
  [160, { headYaw: 0.75, headPitch: -0.58, eyeX: 0, eyeY: 0.85, lid: 0.0, pupil: 0.95, earL: 0.65, earR: 0.65 }],
  // «тук»: кивок за один кадр, потом маленькая отдача
  [161, { headYaw: 0.75, headPitch: 0.2, lid: 1, crouch: 0.27, earL: -0.75, earR: -0.75 }],
  [163, { headYaw: 0.75, headPitch: 0.08, lid: 0.9, crouch: 0.2, earL: -0.6, earR: -0.6 }],
  [167, { headYaw: 0.8, headPitch: -0.1, lid: 0.3, cross: 0.8, eyeY: 0.3, crouch: 0.05, earL: 0, earR: 0 }],
  [177, { headYaw: 0.85, headPitch: 0.1, cross: 1, eyeY: -0.3, pupil: 0.8, lid: 0.05, frX: 9, frZ: 10, frY: -1 }],
  [186, { headYaw: 0.85, headPitch: 0.15, cross: 0.7, eyeY: -0.45, lid: 0.1, frX: 9, frZ: 9, frY: -1 }],
  // «так и задумано»
  [195, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.45, earR: 0.45, frX: 9, frZ: 9, frY: -1 }],
  [206, { headYaw: 1.0, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.5, earL: 0.45, earR: 0.45, frX: 9, frZ: 9, frY: -1 }],
  [214, { headYaw: 0.9, headPitch: -0.35, eyeX: 0, eyeY: 0.1, lid: 0.55, earL: 0.3, earR: 0.3, frX: 0, frZ: 0 }],
  // лень идти: съезжает по воздуху на свой камень
  [224, { lift: 5, headYaw: 0.95, headPitch: -0.38, lid: 0.68, earL: 0.05, earR: 0.2, flopL: 0.3, tailUp: -0.1, tailSway: 0.3 }],
  [246, { lift: 5, headYaw: 0.95, headPitch: -0.38, lid: 0.7, earL: 0.05, earR: 0.2, flopL: 0.3, tailUp: -0.1, tailSway: 0.3 }],
  [252, { lift: 0, crouch: 0.22, headYaw: 0.9, headPitch: -0.32, lid: 0.55 }],
  [264, {}],
];
const LEG4: [string, QuadLeg][] = [
  ['hl', 'hindL'],
  ['fl', 'foreL'],
  ['hr', 'hindR'],
  ['fr', 'foreR'],
];
function offTheLedge(f: number, t: number, D: number): GFrame {
  const fr = base(t, D);
  const pose = keyed(W2, f, fr.pose);
  fr.pose = pose;
  const at = bodyAt(f);
  pose.x = at[0];
  pose.y = at[1];
  // шаг: ноги и тело из настоящего шага, вплетены в позу; перед и после — перенос веса за 8 кадров
  const ww = smooth((f - (WALK0 - 8)) / 8) * (1 - smooth((f - WALK1) / 6));
  if (ww > 0) {
    const ph = clamp((f - WALK0) / (WALK1 - WALK0)) * STEPS;
    const w = walkPose(ph % 1, REST_YAW).pose;
    for (const c of ['flX', 'frX', 'hlX', 'hrX', 'flZ', 'frZ', 'hlZ', 'hrZ', 'bob', 'scapL', 'scapR', 'neck', 'headPitch', 'plateWave', 'phaseW', 'tailUp']) pose[c] = lerp(pose[c] ?? 0, w[c] ?? 0, ww);
    pose.headYaw = lerp(pose.headYaw ?? 0, 0.35, ww);
  }
  // отвес: щелчок ухом поворачивает его вверх, над головой тяжесть возвращается; потом клонится назад — «съезжает»
  const flip = smooth((f - 134) / 5) * (1 - smooth((f - 150) / 4));
  pose.grav = flip;
  pose.swing = (pose.swing ?? 0) + (f > 154 ? 0.6 * Math.cos(((f - 154) / 24) * TAU) * Math.exp(-(f - 154) / 20) : 0) - 1.25 * smooth((f - 214) / 8) * (1 - smooth((f - 246) / 8));
  // «тук»: пластины звякают
  if (f >= 161 && f < 175) for (let i = 0; i < 10; i++) pose['pt' + i] = settle(f, 161 + (i % 3), 0.14, 3);
  // лапы висят, пока съезжает
  for (const k of ['fl', 'fr', 'hl', 'hr']) pose[k + 'Z'] = (pose[k + 'Z'] ?? 0) + (pose.lift ?? 0) * 0.9;
  fr.planted = (pose.lift ?? 0) > 0.5 ? [] : ww > 0.2 ? fr.planted : ALL4;

  // ---- камень
  const G0 = ground();
  const rest: V3 = G0.p(...PEBBLE_REST);
  const edge = edgePoint();
  const roll = (a: V3, b: V3, u: number): { at: V3; spin: number } => ({
    at: [lerp(a[0], b[0], u), lerp(a[1], b[1], u), a[2]],
    spin: (Math.hypot(b[0] - a[0], b[1] - a[1]) * u) / 3.1,
  });
  const restRolled = roll(rest, PEB_EDGE, 1).spin;
  if (f < 15) fr.pebble = { at: rest, spin: 0 };
  else if (f < 40) {
    // отбит: катится, тормозит
    const u = 1 - (1 - (f - 15) / 25) ** 2.2;
    fr.pebble = roll(rest, PEB_EDGE, u);
  } else if (f < 100) fr.pebble = { at: PEB_EDGE, spin: restRolled + settle(f, 40, 0.25, 5) };
  else if (f < 120) {
    // лапа толкает медленно; на 120 камень перевешивается за губу
    const u = smooth((f - 100) / 21);
    const r = roll(PEB_EDGE, edge, Math.min(1, u * 1.04));
    fr.pebble = { at: r.at, spin: restRolled + r.spin };
  } else if (f < 132) {
    // падает в пропасть: вниз по закону, чуть вперёд, уменьшается — далеко внизу дымка
    const age = f - 120;
    const z = 2.8 - 70 * (age / 11) ** 2;
    const k = clamp(1 - age / 12);
    fr.pebble = undefined;
    if (k > 0.15) fr.stones = [{ at: [edge[0] + 1.5 + age * 0.9, edge[1] + age * 0.2, z], spin: restRolled + age * 0.5, r: 3.1 * (0.4 + 0.6 * k) }];
  } else if (f < 136) fr.pebble = undefined;
  else if (f < 161) {
    // летит обратно: снизу из дымки, дугой над головой — и над головой тяжесть возвращается: падает на корону
    const u = (f - 136) / 25;
    const low: V3 = [edge[0] + 12, edge[1] + 3, -60];
    const ctrl: V3 = [edge[0] + 8, edge[1], 150];
    const top: V3 = [at[0] + 6, at[1] + 2, 105];
    const a2 = 1 - u,
      p: V3 = [0, 1, 2].map((i) => a2 * a2 * low[i] + 2 * a2 * u * ctrl[i] + u * u * top[i]) as V3;
    const grow = clamp(u * 3);
    fr.pebble = undefined;
    if (u < 0.33) fr.stones = [{ at: p, spin: u * 9, r: 3.1 * (0.4 + 0.6 * grow) }];
    else fr.pebble = { at: p, spin: u * 9, stick: { socket: 'crown', k: ((f - 151) / 10) ** 2 * (f > 151 ? 1 : 0), off: [0, 0, 3] } };
  } else if (f < 214) {
    // по носу в лапу: точки тела известны только при построении — рисуем в props
    fr.pebble = undefined;
    fr.props = (r, pts, M) => {
      const crown = pts.crown,
        nose = pts.nose,
        paw = pts.paw_fr;
      if (!crown || !nose || !paw) return;
      const up = (v: V3, h: number): V3 => [v[0], v[1], v[2] + h];
      let q: V3;
      if (f < 167) q = up(crown, 3 + settle(f, 161, 2.5, 4));
      else if (f < 177) {
        const u = smooth((f - 167) / 10);
        q = [lerp(crown[0], nose[0], u), lerp(crown[1], nose[1], u), lerp(crown[2] + 3, nose[2] + 2.6, u) + Math.sin(u * Math.PI) * 1.5];
      } else if (f < 186) {
        const u = smooth((f - 177) / 9);
        q = [lerp(nose[0], paw[0], u), lerp(nose[1], paw[1], u), lerp(nose[2] + 2.6, paw[2] + 3, u) + Math.sin(u * Math.PI) * 2];
      } else q = up(paw, 3);
      drawPebble(r, q, 9 + (f - 161) * 0.35, M);
      points(pts, q);
    };
  } else if (f < 222) {
    // положил: камень скатывается с лапы на своё место (относительно героя)
    const G1 = groundOf(at);
    const goal: V3 = G1.p(...PEBBLE_REST);
    fr.pebble = undefined;
    fr.props = (r, pts, M) => {
      const paw = pts.paw_fr;
      if (!paw) return;
      const u = smooth((f - 214) / 8);
      const q: V3 = [lerp(paw[0], goal[0], u), lerp(paw[1], goal[1], u), lerp(paw[2] + 3, goal[2], u)];
      drawPebble(r, q, 9 + 53 * 0.35 + u * 1.5, M);
      points(pts, q);
    };
  } else {
    // едет домой вместе с ним, висит над землёй на ту же высоту; у дома ложится — жилка как была
    const G1 = groundOf(at);
    const z = (pose.lift ?? 0) * 0.8;
    const p = G1.p(...PEBBLE_REST);
    const spin0 = (9 + 53 * 0.35 + 1.5) % Math.PI;
    fr.pebble = { at: [p[0], p[1], p[2] + z], spin: spin0 * (1 - smooth((f - 236) / 24)) };
  }

  // ---- мотылёк держится рядом: его петля едет вместе с героем
  const m = fr.moth!;
  fr.moth = { ...m, at: [m.at[0] + at[0], m.at[1] + at[1], m.at[2] + (pose.lift ?? 0)] };
  if (f > 140 && f < 165) fr.moth = mixMoth(fr.moth, mothAt(groundOf(at), -10, -26, 80, f, -1.2), bump(f, 140, 165));

  // ---- мир: пыль и следы шага, тень
  const world: NonNullable<GFrame['world']> = { dust: [], prints: [] };
  const fade = 1 - smooth((f - 200) / 50);
  for (const [k, leg] of LEG4) {
    // каждая лапа ставится один раз за шаг; след остаётся там, куда встала
    const landPh = { hindL: 0, foreL: 0.25, hindR: 0.5, foreR: 0.75 }[leg];
    for (let n = 0; landPh + n <= STEPS; n++) {
      const fLand = WALK0 + ((landPh + n) / STEPS) * (WALK1 - WALK0);
      if (f < fLand) continue;
      const b = bodyAt(fLand);
      const Gl = groundOf(b);
      const q = quadFoot(landPh, leg, STRIDE);
      const r0 = restFeet[k];
      const pt = field(Gl.p(r0[0] + q.forward + 3, r0[1], 0));
      world.prints!.push({ at: pt, a: fade * 0.9 });
      const age = f - fLand;
      if (age < 7) for (let i = 0; i < 3; i++) world.dust!.push({ at: [pt[0] + (i - 1) * (2 + age * 0.4), pt[1] - age * 0.5 - i], a: 0.5 * (1 - age / 7), light: 0.3 });
    }
  }
  // посадка дома: облачко пыли кольцом
  if (f >= 250 && f < 262) {
    const age = f - 250,
      c = field([0, 0, 0]);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU,
        rr = 26 + age * 2.6;
      world.dust!.push({ at: [c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr * 0.3 - age * 0.4], a: 0.45 * (1 - age / 12), light: 0.4 });
    }
  }
  fr.world = world;
  return finish(fr);
}
/** Рамка земли героя, стоящего в точке мира `at` (курс покоя). */
function groundOf(at: V3) {
  return F3.yaw(REST_YAW, [at[0], at[1], 0]);
}
function points(pts: Record<string, V3>, q: V3) {
  pts.pebble = q;
}
