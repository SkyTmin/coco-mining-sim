// Приёмы второй формы. Тот же приём стыков: всё поверх покоя второй формы (`f2Base`), первый и последний ключ
// пустые. Мир к концу клипа такой же, как в начале: что взято — отдано, что упало — убрано.
import { F3, type V3 } from '../../tools/creatures/rig/f15-rig';
import { Px } from '../../tools/creatures/rig/px';
import type { Animation } from '../../tools/creatures/types';
import { hx, mixc } from '../../tools/creatures/kit/f11-mobkit';
import { paintWith } from './ledge_sunset';
import { f2Base, mothF2 } from './gravis-form2';
import { bump, clamp, cycEnd, feetFor, field, finish, fromField, keyed, lerp, REST_YAW, smooth, sockets, TAU, type GFrame, type Keys, type Moth } from './gravis-poses';

export const trick2Clips: Record<string, Animation> = {
  'trick-f2': { seconds: 8 },
  'trick_b-f2': { seconds: 8 },
};

const vadd = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vl = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ============================================================ «Колодец» (8 с, 192 кадра)
// 0–20    приподнимается в воздухе, правую лапу вперёд ладонью вверх, взгляд на неё.
// 22–46   над лапой рождается чёрная точка и растёт; фон вокруг гнётся.
// 46–112  колодец тянет: песок с карниза поднимается тремя рукавами по спирали, у центра быстрее; крошки камня
//         летят следом. Камни колец сходят с орбит. Мотылька затягивает — он бьётся крыльями против тяги.
// 106–112 Гравис замечает мотылька и сжимает лапу —
// 112–115 схлопывание. 115–118 три кадра тишины: всё замерло. 118–140 лаймовая волна: пыль, уши, кольца, мотылька
//         отбрасывает кувырком.
// 120–132 там, где был колодец, осталась крошечная плотная бусина — всё проглоченное. Падает ему на лапу.
// 138–152 смотрит на неё, сдувает пыль с лапы; бусина слетает и встаёт в кольцо. 152–191 — покой, мотылёк
//         возвращается, пошатываясь.
const WELL: Keys = [
  [0, {}],
  [14, { rear: 0.42, frX: 24, frZ: 70, pawPitch_fr: -0.9, flX: 6, flZ: 52, headYaw: 0.55, headPitch: -0.15, eyeX: 0.45, eyeY: 0.5, pupil: 0.6, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.6 }],
  [22, { rear: 0.38, frX: 25, frZ: 70, pawPitch_fr: -1, flX: 6, flZ: 51, headYaw: 0.5, headPitch: -0.1, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.1, earL: 1, earR: 1, whisk: 0.7 }],
  // колодец растёт — смотрит заворожённо
  [46, { rear: 0.4, frX: 26, frZ: 71, pawPitch_fr: -1, flX: 6, flZ: 51, headYaw: 0.55, headPitch: -0.12, eyeX: 0.5, eyeY: 0.6, pupil: 0.9, lid: 0, earL: 1, earR: 1, whisk: 0.8, glow: 1 }],
  // тянет: отклоняется назад, держит лапу, уши прижимает от напряжения
  [80, { rear: 0.5, pitch: 0.04, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 4, flZ: 52, headYaw: 0.6, headPitch: -0.05, eyeX: 0.5, eyeY: 0.6, pupil: 0.8, lid: 0.25, earL: 0.2, earR: 0.2, whisk: -0.2, mouth: 0.1, glow: 1 }],
  [104, { rear: 0.52, pitch: 0.05, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 4, flZ: 52, headYaw: 0.7, headPitch: -0.1, eyeX: 0.2, eyeY: 0.7, pupil: 0.8, lid: 0.3, earL: 0, earR: 0, whisk: -0.3, mouth: 0.12, glow: 1 }],
  // замечает мотылька
  [108, { rear: 0.5, pitch: 0.03, frX: 26, frZ: 70, pawPitch_fr: -1.05, flX: 5, flZ: 52, headYaw: 0.45, headPitch: -0.2, eyeX: 0.8, eyeY: 0.9, pupil: 1, lid: 0, earL: 0.9, earR: 0.9, whisk: 0.8, mouth: 0.05 }],
  // сжимает лапу: схлопывание
  [113, { rear: 0.36, pitch: -0.02, frX: 9, frZ: 58, pawPitch_fr: 0.4, flX: 6, flZ: 52, headYaw: 0.5, headPitch: -0.25, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.4 }],
  [118, { rear: 0.36, pitch: -0.02, frX: 9, frZ: 58, pawPitch_fr: 0.4, flX: 6, flZ: 52, headYaw: 0.5, headPitch: -0.25, eyeX: 0.5, eyeY: 0.6, pupil: 0.7, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.4 }],
  // волна: уши назад, шерсть сдувает
  [123, { rear: 0.3, pitch: 0.06, frX: 10, frZ: 58, pawPitch_fr: -0.6, flX: 5, flZ: 50, headYaw: 0.6, headPitch: 0.05, eyeX: 0.3, eyeY: 0.5, pupil: 0.5, lid: 0.7, earL: -0.7, earR: -0.7, whisk: -0.6, ringWob: 1, ringTilt: 0.2 }],
  [134, { rear: 0.32, pitch: 0.02, frX: 12, frZ: 60, pawPitch_fr: -0.9, flX: 5, flZ: 50, headYaw: 0.55, headPitch: -0.05, eyeX: 0.5, eyeY: 0.7, pupil: 0.5, lid: 0.3, earL: 0.4, earR: 0.4, whisk: 0.2, ringWob: 0.5, ringTilt: 0.08 }],
  // смотрит на бусину, сдувает пыль
  [142, { rear: 0.34, frX: 13, frZ: 62, pawPitch_fr: -0.95, flX: 5, flZ: 50, headYaw: 0.5, headPitch: 0.1, neck: -0.05, eyeX: 0.5, eyeY: 0.9, pupil: 0.55, lid: 0.3, earL: 0.6, earR: 0.6, whisk: 0.3, ringWob: 0.2 }],
  [148, { rear: 0.34, frX: 13, frZ: 62, pawPitch_fr: -0.95, flX: 5, flZ: 50, headYaw: 0.5, headPitch: 0.12, neck: -0.05, eyeX: 0.5, eyeY: 0.9, pupil: 0.5, lid: 0.55, earL: 0.6, earR: 0.6, whisk: -0.2, mouth: 0.35, breathe: -1.5 }],
  [154, { rear: 0.3, frX: 12, frZ: 60, pawPitch_fr: -0.8, flX: 5, flZ: 50, headYaw: 0.75, headPitch: -0.4, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5, whisk: 0.3, mouth: 0 }],
  // царственно, как будто так и было
  [170, { headYaw: 1.1, headPitch: -0.7, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5 }],
  [191, {}],
];
let LW0 = 0,
  LH0 = 0;
const BORN = 22,
  FULL = 46,
  CLENCH = 112,
  GONE = 115,
  WAVE = 118;
/** Сколько кадров «стояло» время: три кадра тишины, потом мир догоняет к 176-му кадру. */
const lagOf = (f: number) => (f < GONE ? 0 : f < WAVE ? f - GONE : (WAVE - GONE) * (1 - smooth((f - WAVE) / 58)));
/** Размер колодца (единицы героя, радиус ядра). */
const holeR = (f: number) =>
  f < BORN ? 0 : f < FULL ? 4.2 * smooth((f - BORN) / (FULL - BORN)) * (1 + 0.25 * bump(f, 36, FULL)) : f < CLENCH ? 4.2 + 0.4 * Math.sin(f * 0.4) : f < GONE ? 4.2 * (1 - (f - CLENCH) / (GONE - CLENCH)) ** 2 : 0;

export function wellFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const lag = lagOf(f);
  const fe = f - lag; // часы мира: стоят в тишине
  const fr = f2Base(fe / 24, D);
  const clock = (fe / 24 / D) * Math.round(D / 3) * 3;
  fr.pose = keyed(WELL, f, fr.pose);
  const P = sockets(fr.pose, REST_YAW, feetFor(fr.pose));
  const paw = P.paw_fr;
  // колодец висит над лапой и впереди морды — на фоне неба, морда открыта
  const hole: V3 = vadd(paw, [10, -4, 12]);
  const rh = holeR(f);
  const pull = smooth((f - FULL + 8) / 16) * (f < CLENCH ? 1 : 0);
  // кольца: камни сходят с орбит, пока тянет
  if (f < WAVE) fr.pose.ringWob = (fr.pose.ringWob ?? 0) + 0.55 * pull;

  // ---- песок рукавами: с карниза по спирали в колодец, у центра быстрее
  const dust: NonNullable<GFrame['world']>['dust'] = [];
  const stones: NonNullable<GFrame['stones']> = [];
  const streams: { at: [number, number]; a: number; u: number; clump: number }[] = [];
  const G = F3.yaw(REST_YAW, [0, 0, 0]);
  const base: V3 = [hole[0], hole[1] + 8, 0]; // точка на карнизе под колодцем (единицы героя)
  const spiral = (u: number, a0: number, r0: number): V3 => {
    const k = (1 - u) ** 1.6;
    const ang = a0 + 5.5 * (1 - (1 - u) ** 0.6) + u * u * 6;
    const rr = r0 * k + rh * 0.8;
    const h = lerp(0, hole[2], smooth(u));
    const c = vl([base[0], base[1], 0], hole, smooth(u));
    return [c[0] + Math.cos(ang) * rr, c[1] + Math.sin(ang) * rr * 0.8, h + Math.sin(ang) * rr * 0.35 * u];
  };
  if (pull > 0.01) {
    // три рукава: сплошная струя песка, по ней бегут сгустки к центру (видно, куда течёт); рукава сами
    // поворачиваются, у ядра закручиваются туже и разгораются лаймом. Рисуются поверх (`after`).
    for (let arm = 0; arm < 3; arm++) {
      const a0 = arm * (TAU / 3) + fe * 0.03;
      const grow = clamp((fe - FULL + 10 - arm * 4) / 18); // рукав дорастает от земли до ядра
      let prev = '';
      for (let j = 0; j <= 160; j++) {
        const u = j / 160;
        if (u > grow) break;
        const [x, y] = field(spiral(u, a0, 30 + arm * 3));
        const q: [number, number] = [Math.round(x), Math.round(y)];
        if (prev === q.join()) continue;
        prev = q.join();
        const clump = 0.5 + 0.5 * Math.sin(u * 26 - fe * 0.55 + arm);
        streams.push({ at: q, a: pull * (0.45 + 0.55 * clump) * Math.min(1, u * 6), u, clump });
      }
    }
    // крошки камня: вырваны из карниза (там тают ямки), летят медленнее песка
    for (let i = 0; i < 7; i++) {
      const start = FULL + i * 8;
      const life = clamp((fe - start) / 46);
      if (life <= 0 || life >= 1) continue;
      const P3 = spiral(life, i * 2.3, 24 + i * 2);
      stones.push({ at: P3, spin: fe * 0.4 + i, r: 0.55 + (i % 3) * 0.2 });
    }
  }
  // ямки, откуда вырваны крошки: тают к концу клипа
  const prints: { at: [number, number]; a: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const start = FULL + i * 8;
    if (f < start) continue;
    const a = 0.7 * (1 - smooth((f - 130 - i * 4) / 30));
    if (a <= 0.02) continue;
    const s0 = spiral(0, i * 2.3, 24 + i * 2);
    prints.push({ at: field([s0[0], s0[1], 0]), a });
  }
  // ---- волна: пыль кольцом по земле, от точки под колодцем
  if (f >= WAVE && f < WAVE + 22) {
    const age = f - WAVE,
      c = field([hole[0], hole[1], 0]);
    for (let i = 0; i < 40; i++) {
      const an = (i / 40) * TAU,
        rr = 10 + age * 6;
      dust.push({ at: [c[0] + Math.cos(an) * rr, c[1] + Math.sin(an) * rr * 0.3], a: 0.85 * (1 - age / 22), light: 0.9 });
    }
  }
  fr.world = { ...fr.world, dust: [...(fr.world?.dust ?? []), ...dust], prints };

  // ---- бусина: всё проглоченное, сжатое в крошку. Падает на лапу, потом её сдувает в кольцо.
  if (f >= WAVE) {
    const drop = smooth((f - WAVE) / 10);
    const onPaw = vadd(paw, [0, 0, 1.2]);
    let at = vl(hole, onPaw, drop * drop);
    if (f > 150) {
      const k = smooth((f - 150) / 14);
      const goal = P.ringFront ?? hole;
      at = vl(onPaw, goal, k);
      at = [at[0], at[1], at[2] + Math.sin(Math.PI * k) * 10];
    }
    if (f < 166) stones.push({ at, spin: f * 0.3, r: 0.75 });
  }
  fr.stones = stones;

  // ---- мотылёк: затягивает по спирали, бьётся; волна отбрасывает кувырком; возвращается, пошатываясь
  const ring = mothF2(clock);
  let moth: Moth = ring;
  const sucked = (ff: number): Moth => {
    const u = clamp((ff - 64) / (CLENCH - 64));
    const ang = 0.5 + (ff - 64) * (0.07 + u * 0.12);
    const rr = 24 * (1 - u) + 7;
    const at: V3 = [hole[0] + Math.cos(ang) * rr, hole[1] + Math.sin(ang) * rr * 0.6, hole[2] + Math.sin(ang) * rr * 0.4 + 4];
    return { at, head: REST_YAW + ang + Math.PI, flap: ff * (0.42 + u * 0.6), rest: 0, bank: 0.6 }; // крыльями против тяги
  };
  if (f >= 64 && f < WAVE) {
    const k = smooth(clamp((f - 64) / 24));
    const sk = sucked(Math.min(f, CLENCH + 3));
    moth = { ...sk, at: vl(ring.at, sk.at, k), head: lerp(ring.head, sk.head, k) };
  } else if (f >= WAVE && f < 186) {
    const u = clamp((f - WAVE) / 20);
    const far: V3 = [hole[0] - 40, hole[1] - 28, hole[2] + 30];
    const from = sucked(CLENCH + 3).at;
    const flung = vl(from, far, 1 - (1 - u) ** 2);
    const back = smooth((f - 138) / 44);
    const wob = Math.sin(f * 0.7) * 3 * (1 - back) * u;
    const at = vl(flung, ring.at, back);
    moth = { at: [at[0], at[1] + wob, at[2] + Math.cos(f * 0.5) * 2 * (1 - back) * u], head: lerp(REST_YAW + 3.6 + (f - WAVE) * 0.35 * (1 - u), ring.head, back), flap: f * 0.6, rest: 0, bank: lerp(1.2 * Math.sin(f * 0.4), ring.bank ?? 0, back) };
  }
  fr.moth = moth;

  // ---- сдувает пыль с лапы: облачко от лапы в сторону
  if (f >= 146 && f < 158) {
    const k = (f - 146) / 12;
    fr.props = (r, pts) => {
      const p0 = pts.paw_fr;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        const q: V3 = [p0[0] + 3 + k * 14 + Math.cos(a) * k * 4, p0[1] - k * 4 + Math.sin(a) * k * 3, p0[2] + 2 + k * 3 + Math.sin(a * 2) * k * 2];
        if (i / 9 < 1 - k * 0.8) r.dot(q, hx('#c8a878'), 0.1, 1, 0.3);
      }
    };
  }

  // ---- сам колодец, линза и волна поверх
  const hp = field(hole);
  let bgCache: Px | null = null;
  const sceneAt = (x: number, y: number): [number, number, number, number] => {
    if (!bgCache) {
      bgCache = new Px(LW0 - 0, LH0 - 0);
      paintWith(bgCache, t);
    }
    return bgCache.get(x, y) as [number, number, number, number];
  };
  fr.after = (px, B) => {
    LW0 = px.w - 2 * B;
    LH0 = px.h - 2 * B;
    const sand = hx('#f2dcae'),
      sandLo = hx('#b88a5a'),
      glow = hx('#d8ff6a');
    for (const p of streams) {
      const [x, y] = p.at;
      if (x < 0 || y < 0 || x >= px.w - 2 * B || y >= px.h - 2 * B || p.a < 0.08) continue;
      const i = ((y + B) * px.w + x + B) * 4;
      const under: [number, number, number, number] = px.data[i + 3] ? [px.data[i], px.data[i + 1], px.data[i + 2], 255] : sceneAt(x, y);
      let c = mixc(sandLo, sand, p.clump);
      if (p.u > 0.7) c = mixc(c, glow, (p.u - 0.7) / 0.3);
      px.set(x + B, y + B, mixc(under, c, Math.min(1, p.a)));
      // у земли струя шире и рыхлее: соседние крупинки
      if (p.u < 0.6) {
        const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const r = h - Math.floor(h);
        const nx = x + (r < 0.5 ? 1 : 0),
          ny = y + (r < 0.5 ? 0 : 1);
        if (nx < px.w - 2 * B && ny < px.h - 2 * B && r < 0.85) {
          const j = ((ny + B) * px.w + nx + B) * 4;
          const u2: [number, number, number, number] = px.data[j + 3] ? [px.data[j], px.data[j + 1], px.data[j + 2], 255] : sceneAt(nx, ny);
          px.set(nx + B, ny + B, mixc(u2, c, Math.min(1, p.a) * 0.7));
        }
      }
    }
    if (rh > 0.05 || (f >= CLENCH && f < WAVE)) wellPaint(px, B, hp, rh * 1.45, f, t);
    if (f >= WAVE && f < WAVE + 18) wave(px, B, hp, f - WAVE, t);
  };
  return finish(fr);
}

/** Фон (сцена) под слоем тела — источник для линз. */
function sceneUnder(px: Px, B: number, t: number) {
  const bg = new Px(px.w - 2 * B, px.h - 2 * B);
  paintWith(bg, t);
  return (x: number, y: number) => {
    const xi = Math.round(x),
      yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= bg.w || yi >= bg.h) return null;
    const i = ((yi + B) * px.w + xi + B) * 4;
    if (px.data[i + 3] === 255) return [px.data[i], px.data[i + 1], px.data[i + 2], 255] as [number, number, number, number];
    return bg.get(xi, yi);
  };
}

/** Колодец: чёрное ядро, тонкий лаймовый край, диск из света, вокруг свет загибается (картинка тянется по кругу). */
function wellPaint(px: Px, B: number, c: [number, number], R: number, f: number, t: number) {
  const src = sceneUnder(px, B, t);
  const out: [number, number, [number, number, number, number]][] = [];
  const W = Math.max(4, R * 4.2);
  const lime = hx('#c6ff3a'),
    pale = hx('#f4ffd0'),
    core = hx('#06040c');
  for (let y = Math.floor(c[1] - W); y <= c[1] + W; y++)
    for (let x = Math.floor(c[0] - W); x <= c[0] + W; x++) {
      const dx = x - c[0],
        dy = y - c[1],
        d = Math.hypot(dx, dy);
      if (d > W) continue;
      let col: [number, number, number, number] | null;
      if (d < R) col = core;
      else {
        // свет огибает: берём точку дальше от центра и чуть по кругу (закрутка)
        const fall = 1 - smooth((d - R) / (W - R));
        const push = (R * R * 1.6) / Math.max(d, 0.5);
        const tw = fall * 1.1 * (R / Math.max(d, 1));
        const a = Math.atan2(dy, dx) + tw;
        const sd = d + push * fall;
        col = src(c[0] + Math.cos(a) * sd, c[1] + Math.sin(a) * sd);
        if (!col) continue;
        // кольцо Эйнштейна: тонкий светлый ободок у края ядра
        if (d < R + 1.2) col = mixc(col, pale, 0.75);
        else if (d < R + 2.2) col = mixc(col, lime, 0.5);
      }
      out.push([x, y, col]);
    }
  for (const [x, y, col] of out) if (x >= 0 && y >= 0 && x < px.w - 2 * B && y < px.h - 2 * B) px.set(x + B, y + B, col);
  // аккреционный диск: сплющенный эллипс из светящихся точек, ближняя сторона ярче, крутится
  if (R > 1) {
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + f * 0.35;
      const rr = R * (1.7 + 0.5 * ((i * 7) % 5) / 5);
      const x = Math.round(c[0] + Math.cos(a) * rr),
        y = Math.round(c[1] + Math.sin(a) * rr * 0.32);
      const front = Math.sin(a) > 0;
      if (!front && Math.hypot(x - c[0], y - c[1]) < R) continue;
      px.set(x + B, y + B, front ? (i % 3 ? lime : pale) : mixc(lime, core, 0.45));
    }
  }
  // тишина: от колодца осталась одна светлая точка
  if (R <= 0.05) px.set(Math.round(c[0]) + B, Math.round(c[1]) + B, pale);
}

/** Лаймовая волна: кольцо, в котором фон смещён, бежит наружу и гаснет. */
function wave(px: Px, B: number, c: [number, number], age: number, t: number) {
  const src = sceneUnder(px, B, t);
  const R = 4 + age * 6.5,
    wdt = 6,
    k = 1 - age / 18;
  const lime = hx('#c6ff3a');
  const out: [number, number, [number, number, number, number]][] = [];
  for (let y = Math.floor(c[1] - R - wdt); y <= c[1] + R + wdt; y++)
    for (let x = Math.floor(c[0] - R - wdt); x <= c[0] + R + wdt; x++) {
      const dx = x - c[0],
        dy = y - c[1],
        d = Math.hypot(dx, dy);
      const u = (d - R) / wdt;
      if (Math.abs(u) > 1) continue;
      const push = Math.cos(u * Math.PI * 0.5) * 5 * k;
      let col = src(c[0] + (dx / (d || 1)) * (d - push), c[1] + (dy / (d || 1)) * (d - push));
      if (!col) continue;
      if (Math.abs(u) < 0.22) col = mixc(col, lime, 0.65 * k);
      out.push([x, y, col]);
    }
  for (const [x, y, col] of out) if (x >= 0 && y >= 0 && x < px.w - 2 * B && y < px.h - 2 * B) px.set(x + B, y + B, col);
}

export function trick2Frame(anim: string, t: number, D: number): GFrame | undefined {
  if (anim === 'trick-f2') return wellFrame(t, D);
  if (anim === 'trick_b-f2') return meteorFrame(t, D);
  return undefined;
}

/** Кисть поверх слоя тела: прозрачное место сначала заливается сценой, потом смешивается с цветом. */
export function painter(px: Px, B: number, t: number) {
  let bg: Px | null = null;
  const W = px.w - 2 * B,
    H = px.h - 2 * B;
  const under = (x: number, y: number): [number, number, number, number] => {
    const i = ((y + B) * px.w + x + B) * 4;
    if (px.data[i + 3]) return [px.data[i], px.data[i + 1], px.data[i + 2], 255];
    if (!bg) {
      bg = new Px(W, H);
      paintWith(bg, t);
    }
    return bg.get(x, y) as [number, number, number, number];
  };
  return {
    under,
    put(x: number, y: number, c: [number, number, number, number], a = 1) {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H || a <= 0.01) return;
      px.set(x + B, y + B, a >= 1 ? c : mixc(under(x, y), c, a));
    },
  };
}

// ============================================================ «Метеор» (8 с, 192 кадра)
// 0–24    смотрит в небо: там, впереди и высоко, зажигается звезда. Зрачки — шариками.
// 24–40   медленно тянет к ней лапу, будто цепляет когтем.
// 40–46   рывок лапой вниз — и звезда срывается.
// 46–78   метеор падает по дуге с огненным хвостом, всё быстрее; Гравис ведёт его взглядом, мотылёк прячется за ухо.
// 78      удар: вспышка, кратер, комья разлетаются, кольцо пыли бежит по карнизу, волна отдувает ему уши и усы.
// 82–110  валун лежит в кратере, раскалённый, дымит и остывает.
// 110–124 Гравис протягивает к нему лапу: валун поднимается, трещины из оранжевых становятся лаймовыми.
// 124–130 сжимает лапу — валун рассыпается песком; песок и разлетевшиеся комья ссыпаются в кратер и засыпают его.
// 150–176 свежий песок светлеет и сливается с карнизом. Мотылёк возвращается на круг. 176–191 — покой.
const METEOR: Keys = [
  [0, {}],
  [10, { headYaw: 0.5, headPitch: -0.75, eyeX: 0.4, eyeY: -0.6, pupil: 0.6, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.5 }],
  [24, { headYaw: 0.4, headPitch: -1.05, eyeX: 0.4, eyeY: -0.9, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.7 }],
  // тянет лапу к звезде
  [36, { rear: 0.5, frX: 20, frZ: 90, pawPitch_fr: 0.6, flX: 8, flZ: 60, headYaw: 0.38, headPitch: -1.1, eyeX: 0.4, eyeY: -1, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.8 }],
  [40, { rear: 0.54, frX: 21, frZ: 93, pawPitch_fr: 0.9, flX: 8, flZ: 61, headYaw: 0.38, headPitch: -1.12, eyeX: 0.4, eyeY: -1, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.8 }],
  // рывок вниз
  [45, { rear: 0.12, pitch: 0.06, frX: 16, frZ: 40, pawPitch_fr: 1.1, flX: 4, flZ: 46, headYaw: 0.45, headPitch: -0.95, eyeX: 0.4, eyeY: -0.8, pupil: 1, lid: 0.05, earL: 0.7, earR: 0.7, whisk: 0.5, mouth: 0.15 }],
  // ведёт взглядом падение
  [60, { rear: 0.08, frX: 8, frZ: 20, flX: 3, flZ: 16, headYaw: 0.55, headPitch: -0.85, eyeX: 0.6, eyeY: -0.5, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.6 }],
  [76, { rear: 0.04, frX: 4, frZ: 13, headYaw: 0.5, headPitch: -0.15, eyeX: 0.7, eyeY: 0.6, pupil: 1, lid: 0, earL: 1, earR: 1, whisk: 0.7 }],
  // удар: волна
  [81, { x: -3, roll: -0.05, headYaw: 0.75, headPitch: -0.05, eyeX: 0.4, eyeY: 0.4, pupil: 0.5, lid: 0.75, earL: -0.8, earR: -0.8, whisk: -0.8, mouth: 0.1, ringWob: 1, ringTilt: 0.18 }],
  [90, { x: -1, roll: 0.02, headYaw: 0.6, headPitch: -0.2, eyeX: 0.7, eyeY: 0.6, pupil: 0.6, lid: 0.3, earL: 0.2, earR: 0.2, whisk: 0.1, ringWob: 0.5, ringTilt: 0.06 }],
  [104, { headYaw: 0.55, headPitch: -0.25, eyeX: 0.7, eyeY: 0.7, pupil: 0.55, lid: 0.35, earL: 0.6, earR: 0.6, whisk: 0.3, ringWob: 0.15 }],
  // поднимает валун
  [116, { rear: 0.25, frX: 24, frZ: 44, pawPitch_fr: -1, headYaw: 0.5, headPitch: -0.3, eyeX: 0.7, eyeY: 0.7, pupil: 0.8, lid: 0.15, earL: 0.9, earR: 0.9, whisk: 0.5, glow: 1 }],
  [124, { rear: 0.28, frX: 24, frZ: 46, pawPitch_fr: -1.05, headYaw: 0.5, headPitch: -0.32, eyeX: 0.7, eyeY: 0.6, pupil: 0.8, lid: 0.2, earL: 0.9, earR: 0.9, whisk: 0.5, glow: 1 }],
  // сжимает
  [128, { rear: 0.22, frX: 20, frZ: 42, pawPitch_fr: 0.5, headYaw: 0.5, headPitch: -0.3, eyeX: 0.7, eyeY: 0.6, pupil: 0.6, lid: 0.4, earL: 0.7, earR: 0.7, whisk: 0.4 }],
  [146, { rear: 0.1, frX: 10, frZ: 24, pawPitch_fr: 0.2, headYaw: 0.6, headPitch: -0.3, eyeX: 0.6, eyeY: 0.6, pupil: 0.5, lid: 0.35, earL: 0.6, earR: 0.6 }],
  [172, { headYaw: 1.1, headPitch: -0.7, eyeX: 0, eyeY: 0.05, lid: 0.45, earL: 0.5, earR: 0.5 }],
  [191, {}],
];
const STAR: [number, number] = [224, 18]; // поле: звезда впереди и высоко
const HIT: [number, number] = [194, 158]; // поле: место удара на карнизе
const FALL0 = 45,
  IMPACT = 78,
  LIFT0 = 110,
  CRUSH = 127,
  FILL1 = 150;
const meteorAt = (f: number): [number, number] => {
  const u = clamp((f - FALL0) / (IMPACT - FALL0));
  const e = u * u; // всё быстрее
  // лёгкая дуга: падает не по линейке
  return [lerp(STAR[0], HIT[0], e) + Math.sin(Math.PI * e) * 10, lerp(STAR[1], HIT[1] - 3, e)];
};
/** Комья из кратера: вылет по дуге, лежат, потом ссыпаются обратно в кратер. */
const CHUNKS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.4; // TAU из поз ещё не готов при загрузке модуля (круговой импорт)
  const d = 14 + ((i * 5) % 7) * 2;
  return { a, d, h: 10 + ((i * 3) % 5) * 3, r: 0.5 + ((i * 7) % 4) * 0.18 };
});

export function meteorFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const clock = cycEnd(t, D) * 3;
  const fr = f2Base(t, D);
  fr.pose = keyed(METEOR, f, fr.pose);
  const hit3 = fromField(HIT[0], HIT[1]);

  // ---- комья
  const stones: NonNullable<GFrame['stones']> = [];
  if (f >= IMPACT && f < FILL1) {
    CHUNKS.forEach((c, i) => {
      const fly = clamp((f - IMPACT) / 14);
      const back = smooth((f - CRUSH - 4 - i * 1.5) / 12);
      const land: V3 = [hit3[0] + Math.cos(c.a) * c.d, hit3[1] + Math.sin(c.a) * c.d * 0.8, 0];
      let at = vl(hit3, land, fly);
      at = [at[0], at[1], Math.sin(Math.PI * fly) * c.h + c.r];
      if (back > 0) at = vl(at, [hit3[0], hit3[1], -c.r], back);
      if (back < 0.98) stones.push({ at, spin: fly * 6 + i + back * 4, r: c.r });
    });
  }
  // ---- валун: лежит в кратере, поднимается к лапе, рассыпается
  const lift = smooth((f - LIFT0) / 14) * (f < CRUSH ? 1 : 0);
  fr.stones = stones;

  // ---- мир: пыль кольцом по карнизу, дым, ямки от комьев
  const dust: { at: [number, number]; a: number; light?: number }[] = [...(fr.world?.dust ?? [])];
  if (f >= IMPACT && f < IMPACT + 26) {
    const age = f - IMPACT;
    for (let i = 0; i < 56; i++) {
      const an = (i / 56) * TAU,
        rr = 8 + age * 4.2;
      dust.push({ at: [HIT[0] + Math.cos(an) * rr, HIT[1] + Math.sin(an) * rr * 0.32 - age * 0.25], a: 0.9 * (1 - age / 26), light: 0.55 });
    }
  }
  fr.world = { ...fr.world, dust };

  // ---- мотылёк: прячется за ухо, пока падает метеор, выглядывает, возвращается на круг
  const ring = mothF2(clock);
  const hideK = f < 48 ? 0 : f < 58 ? smooth((f - 48) / 10) : f < 140 ? 1 : 1 - smooth((f - 140) / 36);
  const peek = bump(f, 96, 112);
  fr.moth = { ...ring, stick: { socket: 'head', k: hideK, off: [-7 + peek * 3, -7, 6 + peek * 4] }, flap: lerp(ring.flap, f * 0.15, hideK), rest: hideK > 0.9 && f > 62 && f < 138 ? 1 : 0, bank: lerp(ring.bank ?? 0, -0.6, hideK) };

  // ---- всё огненное и кратер — кистью поверх
  fr.after = (px, B) => {
    const P = painter(px, B, t);
    const hot = hx('#fff3b0'),
      fire = hx('#ffb040'),
      ember = hx('#e0502a'),
      smoke = hx('#4a3c48'),
      sand = hx('#e2bf8c'),
      dark = hx('#3a2418'),
      rim = hx('#f0d2a0'),
      lime = hx('#c6ff3a');
    // звезда загорается и мерцает
    if (f >= 8 && f < FALL0 + 2) {
      const k = smooth((f - 8) / 20) * (1 + 0.6 * bump(f, 36, 46));
      const tw = 0.7 + 0.3 * Math.sin(f * 1.3);
      P.put(STAR[0], STAR[1], hot, Math.min(1, k * tw));
      const L = Math.round(2 + k * 4 * tw);
      for (let i = 1; i <= L; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]]) P.put(STAR[0] + dx, STAR[1] + dy, hot, k * (1 - i / (L + 1)));
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) P.put(STAR[0] + dx, STAR[1] + dy, fire, k * 0.6);
      for (let a = 0; a < 16; a++) P.put(STAR[0] + Math.cos((a / 16) * TAU) * (3 + k * 2), STAR[1] + Math.sin((a / 16) * TAU) * (3 + k * 2), fire, k * 0.25);
    }
    // метеор с хвостом
    if (f >= FALL0 && f < IMPACT) {
      const [mx, my] = meteorAt(f);
      const [px0, py0] = meteorAt(f - 1.5);
      const vx = mx - px0,
        vy = my - py0;
      const vl0 = Math.hypot(vx, vy) || 1;
      const ux = -vx / vl0,
        uy = -vy / vl0;
      const len = 14 + clamp((f - FALL0) / 18) * 40;
      for (let j = 0; j < len; j++) {
        const k = j / len;
        const wob = Math.sin(j * 0.9 + f * 1.7) * k * 1.6;
        const x = mx + ux * j - uy * wob,
          y = my + uy * j + ux * wob;
        const c = k < 0.18 ? hot : k < 0.45 ? fire : k < 0.75 ? ember : smoke;
        const w = Math.max(0, Math.round((1 - k) * 3.2));
        for (let o = -w; o <= w; o++) P.put(x - uy * o, y + ux * o, c, (1 - k * 0.8) * (1 - Math.abs(o) / (w + 1.5)));
      }
      // ореол и раскалённая голова
      for (let dy = -6; dy <= 6; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= 8) P.put(mx + dx, my + dy, d2 <= 3 ? hot : fire);
          else if (d2 <= 36) P.put(mx + dx, my + dy, fire, 0.3 * (1 - d2 / 36));
        }
    }
    // кратер: тёмная чаша, светлый вал выброса; засыпается песком и тает
    if (f >= IMPACT) {
      const fill = smooth((f - CRUSH - 2) / (FILL1 - CRUSH));
      const fade = smooth((f - FILL1) / 26);
      const rx = 17,
        ry = 5.8;
      for (let y = -9; y <= 9; y++)
        for (let x = -24; x <= 24; x++) {
          const d = (x / rx) ** 2 + (y / ry) ** 2;
          const X = HIT[0] + x,
            Y = HIT[1] + y;
          if (d < 1) {
            // дальняя стенка в тени, ближняя на свету
            const wall = y < 0 ? 0.75 : 0.45;
            const base = mixc(P.under(X, Y), dark, wall * (1 - d * 0.4));
            const filled = mixc(base, sand, fill);
            P.put(X, Y, mixc(filled, P.under(X, Y), fade), 1);
          } else if (d < 1.7) {
            const a = (1 - (d - 1) / 0.7) * 0.85 * (1 - fade) * (1 - fill * 0.5);
            P.put(X, Y, rim, a);
          }
        }
    }
    // вспышка удара
    if (f >= IMPACT && f < IMPACT + 4) {
      const k = 1 - (f - IMPACT) / 4;
      for (let y = HIT[1] - 60; y <= HIT[1] + 30; y++)
        for (let x = HIT[0] - 70; x <= HIT[0] + 60; x++) {
          const d = Math.hypot(x - HIT[0], (y - HIT[1]) * 1.6);
          if (d > 70) continue;
          P.put(x, y, hot, 0.75 * k * (1 - d / 70));
        }
    }
    // валун
    if (f >= IMPACT && f < CRUSH + 3) {
      const heat = f < LIFT0 ? 1 - 0.6 * smooth((f - IMPACT) / 30) : 0.4;
      const grip = smooth((f - LIFT0) / 12);
      const cx = HIT[0],
        cy = HIT[1] - 2 - lift * 10;
      const R = f >= CRUSH ? 7 * (1 - (f - CRUSH) / 3) : 7;
      const rock = [hx('#2a2228'), hx('#4a3e44'), hx('#6e6066'), hx('#968890')];
      // жар: оранжевый ореол, пока валун горячий
      if (heat > 0.45 && grip < 0.5)
        for (let y = -10; y <= 10; y++)
          for (let x = -10; x <= 10; x++) {
            const d = Math.hypot(x, y * 1.1);
            if (d > R && d < R + 3) P.put(cx + x, cy + y, fire, 0.35 * (heat - 0.4) * (1 - (d - R) / 3));
          }
      const ink = hx('#120c16');
      for (let y = -8; y <= 8; y++)
        for (let x = -8; x <= 8; x++) {
          const d = Math.hypot(x, y * 1.1);
          if (d > R + 1 || R < 1) continue;
          if (d > R) {
            if (!(lift < 0.05 && y > 3)) P.put(cx + x, cy + y, ink);
            continue;
          }
          if (lift < 0.05 && y > 3) continue; // нижняя часть ушла в кратер
          const nx = x / R,
            ny = y / R;
          const l = clamp(0.55 - nx * 0.45 - ny * 0.45 + (1 - d / R) * 0.2);
          let c = rock[Math.min(3, Math.floor(l * 4))];
          // раскалённый: камень сам светится снизу, трещины горят; в хватке Грависа трещины становятся лаймом
          c = mixc(c, ember, heat * 0.4 * (1 - grip) * (0.5 + 0.5 * (1 - l)));
          const cr = Math.abs(Math.sin(x * 1.1 + Math.sin(y * 0.8) * 2.2 + y * 0.45)) + Math.abs(Math.sin(y * 1.3 - x * 0.4)) * 0.25;
          if (cr < 0.42) c = mixc(mixc(ember, hot, heat * (cr < 0.2 ? 0.9 : 0.4)), cr < 0.2 ? hx('#e8ffb0') : lime, grip);
          P.put(cx + x, cy + y, c);
        }
    }
    // песок валуна сыплется в кратер
    if (f >= CRUSH && f < FILL1 + 4) {
      const cy0 = HIT[1] - 2 - 10;
      for (let i = 0; i < 40; i++) {
        const life = clamp((f - CRUSH - (i % 10) * 1.2) / 10);
        if (life <= 0 || life >= 1) continue;
        const x = HIT[0] + Math.sin(i * 2.3) * (5 + life * 5);
        const y = cy0 + Math.cos(i * 1.7) * 3 + life * life * 12;
        P.put(x, y, i % 3 ? sand : rim, 1 - life * 0.3);
      }
    }
    // дым над кратером
    if (f >= IMPACT + 2 && f < LIFT0 + 10) {
      const k = 1 - smooth((f - LIFT0 + 10) / 20);
      for (let i = 0; i < 18; i++) {
        const life = (((f - IMPACT) * 0.025 + i * 0.13) % 1 + 1) % 1;
        const x = HIT[0] + Math.sin(i * 3.1 + life * 3) * (2 + life * 5) + life * 6;
        const y = HIT[1] - 4 - life * 26;
        P.put(x, y, smoke, 0.5 * k * (1 - life));
        P.put(x + 1, y, smoke, 0.35 * k * (1 - life));
      }
    }
  };
  return finish(fr);
}
