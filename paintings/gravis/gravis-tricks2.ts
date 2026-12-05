// Приёмы второй формы. Тот же приём стыков: всё поверх покоя второй формы (`f2Base`), первый и последний ключ
// пустые. Мир к концу клипа такой же, как в начале: что взято — отдано, что упало — убрано.
import { F3, type V3 } from '../../tools/creatures/rig/f15-rig';
import { Px } from '../../tools/creatures/rig/px';
import type { Animation } from '../../tools/creatures/types';
import { hx, mixc } from '../../tools/creatures/kit/f11-mobkit';
import { paintWith } from './ledge_sunset';
import { f2Base, mothF2 } from './gravis-form2';
import { bump, clamp, feetFor, field, finish, keyed, lerp, REST_YAW, smooth, sockets, TAU, type GFrame, type Keys, type Moth } from './gravis-poses';

export const trick2Clips: Record<string, Animation> = {
  'trick-f2': { seconds: 8 },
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
  return undefined;
}
