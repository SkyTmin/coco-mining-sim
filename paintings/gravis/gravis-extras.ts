// Выглядывание (peek) и рождение (hatch). Тот же приём: поверх покоя первой формы, ключи пустые по краям.
import type { V3 } from '../../tools/creatures/rig/f15-rig';
import type { Animation } from '../../tools/creatures/types';
import { hx } from '../../tools/creatures/kit/f11-mobkit';
import { HOME } from './ledge_sunset';
import { F3, vcross, vnorm } from '../../tools/creatures/rig/f15-rig';
import { painter } from './gravis-tricks2';
import { gravisMats, stoneWedge } from './gravis-figure';
import { base, bump, clamp, feetFor, field, finish, ground, keyed, mixMoth, mothAt, mothIdle, SLEEP, sockets, TAU, type Moth, lerp, REST_YAW, S, smooth, walkPose, type GFrame, type Keys } from './gravis-poses';

export const extraClips: Record<string, Animation> = {
  peek: { seconds: 4 },
  hatch: { seconds: 7 },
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
  if (anim === 'hatch') return hatchFrame(t, D);
  return undefined;
}
export type { V3 };

// ============================================================ рождение «Из метеорита» (7 с, 168 кадров)
// 0–14   на карнизе лежит метеорит и дымит. Его корка — десять тёмно-золотых плит, по швам тлеют лаймовые трещины.
// 14–40  изнутри три толчка: камень подпрыгивает и оседает, трещины после каждого толчка разгораются ярче.
// 40–47  камень набухает, как перед вдохом, и на миг приседает.
// 48     раскол: вспышка, плиты корки разлетаются, тормозят и зависают вокруг; чёрное ядро крошится осколками.
// 48–60  внутри — свернувшийся калачиком котёнок Гравис, меньше взрослого, от шерсти идёт пар. Плиты медленно кружат.
// 60–80  открывает глаза, поднимает голову и трясёт ею — с ушей и макушки слетает метеоритная пыль.
// 80–94  прилетает мотылёк и делает круг у его головы; котёнок ведёт его глазами.
// 94–102 мотылёк садится на висящую плиту справа вверху. Котёнок смотрит на неё снизу.
// 102–110 глаза впервые загораются лаймом, от глаз к плите бегут искры — и плита с мотыльком плывёт к нему;
//        мотылёк вспархивает. Первая плита ложится на спину пластиной: он понял, что умеет.
// 112–141 остальные плиты слетаются одна за другой; котёнок растёт (набирает массу) и встаёт.
// 142–152 последним прилетает отвес и защёлкивается на ошейнике, качается. 153–167 — покой.
// ключи собираются при первом кадре: SLEEP из поз ещё не готов при загрузке модуля (круговой импорт)
let HATCH_K: Keys | null = null;
const hatchKeys = (): Keys => (HATCH_K ??= [
  [0, { ...SLEEP, plates: -1.3 }],
  [60, { ...SLEEP, plates: -1.3 }],
  // открывает глаза, поднимает голову
  [66, { ...SLEEP, lid: 0.2, neck: -0.35, headPitch: 0.05, headRoll: 0, headYaw: -0.45, earL: 0.5, earR: 0.5, flopL: 0, eyeX: 0, eyeY: -0.2, pupil: 0.9, plates: -1.3 }],
  // трясёт головой: перекат влево-вправо, уши хлопают, глаза зажмурены
  [68, { ...SLEEP, lid: 0.7, neck: -0.3, headPitch: 0, headRoll: 0.38, headYaw: -0.45, earL: -0.3, earR: 0.9, flopL: 0, plates: -1.3 }],
  [70, { ...SLEEP, lid: 0.8, neck: -0.3, headPitch: 0, headRoll: -0.38, headYaw: -0.45, earL: 0.9, earR: -0.3, flopL: 0, plates: -1.3 }],
  [72, { ...SLEEP, lid: 0.8, neck: -0.3, headPitch: 0, headRoll: 0.32, headYaw: -0.45, earL: -0.2, earR: 0.9, flopL: 0, plates: -1.3 }],
  [74, { ...SLEEP, lid: 0.7, neck: -0.3, headPitch: 0, headRoll: -0.24, headYaw: -0.45, earL: 0.8, earR: -0.1, flopL: 0, plates: -1.3 }],
  [76, { ...SLEEP, lid: 0.5, neck: -0.3, headPitch: 0, headRoll: 0.12, headYaw: -0.45, earL: 0.3, earR: 0.6, flopL: 0, plates: -1.3 }],
  [80, { ...SLEEP, lid: 0.05, neck: -0.25, headPitch: -0.05, headRoll: 0, headYaw: -0.5, earL: 0.9, earR: 0.9, flopL: 0, eyeX: -0.5, eyeY: -0.3, pupil: 1, whisk: 0.6, plates: -1.3 }],
  // ведёт мотылька глазами и головой
  [85, { ...SLEEP, lid: 0, neck: -0.2, headPitch: -0.15, headRoll: 0.06, headYaw: -0.7, earL: 1, earR: 0.8, flopL: 0, eyeX: -0.6, eyeY: -0.6, pupil: 1.1, whisk: 0.8, plates: -1.3 }],
  [89, { ...SLEEP, lid: 0, neck: -0.2, headPitch: -0.1, headRoll: -0.06, headYaw: -0.4, earL: 0.8, earR: 1, flopL: 0, eyeX: 0.6, eyeY: -0.5, pupil: 1.1, whisk: 0.8, plates: -1.3 }],
  [93, { ...SLEEP, lid: 0, neck: -0.15, headPitch: -0.2, headRoll: 0, headYaw: -0.5, earL: 1, earR: 1, flopL: 0, eyeX: 0.2, eyeY: -0.8, pupil: 1.1, whisk: 0.8, plates: -1.3 }],
  // смотрит вверх на плиту, где сел мотылёк
  [99, { ...SLEEP, lid: 0, neck: 0, headPitch: -0.42, headRoll: 0.05, headYaw: -0.2, earL: 1, earR: 1, flopL: 0, eyeX: 0.6, eyeY: -1, pupil: 1.2, whisk: 0.7, plates: -1.3 }],
  // глаза загораются: сила
  [103, { ...SLEEP, lid: 0, neck: 0, headPitch: -0.45, headRoll: 0.05, headYaw: -0.2, earL: 1, earR: 1, flopL: 0, eyeX: 0.6, eyeY: -1, pupil: 0.8, glow: 1, eyeLime: 1, whisk: 1, plates: -1.3 }],
  [110, { ...SLEEP, lid: 0.05, neck: -0.05, headPitch: -0.3, headRoll: 0.08, headYaw: -0.2, earL: 1, earR: 1, flopL: 0, eyeX: 0.3, eyeY: -0.6, pupil: 1, glow: 0.9, eyeLime: 1, whisk: 0.8, plates: -1.2 }],
  [116, { ...SLEEP, lid: 0.1, neck: -0.1, headPitch: -0.2, headRoll: 0, headYaw: -0.1, earL: 0.9, earR: 0.9, flopL: 0, eyeX: 0, eyeY: -0.3, pupil: 1, glow: 0.2, whisk: 0.6, plates: -1.2 }],
  // встаёт, пока пластины слетаются
  [126, { lie: 0.6, curl: 0.1, stretch: 0.5, flX: 8, frX: 8, neck: -0.3, headPitch: -0.3, lid: 0.2, earL: 0.7, earR: 0.7, plates: -0.6, tailUp: 0.3, eyeX: 0.2, eyeY: -0.4 }],
  [138, { lie: 0, crouch: 0.25, lid: 0.2, earL: 0.8, earR: 0.8, plates: 0.6, tailUp: 0.3, headYaw: 0.8, headPitch: -0.35 }],
  [148, { crouch: 0.05, lid: 0.15, earL: 0.6, earR: 0.6, plates: 0.2, headYaw: 0.75, headPitch: -0.3, swing: 1.2 }],
  [154, { swing: -0.6 }],
  [167, {}],
]);
/** Плита, на которую сядет мотылёк, — её котёнок притянет первой. Остальные — по порядку. */
const FIRST = 5;
const ORDER = [8, 3, 0, 2, 7, 1, 4, 6, 9];
const go0 = (i: number) => (i === FIRST ? 106 : 112 + ORDER.indexOf(i) * 2.4);
const flyOf = (i: number) => (i === FIRST ? 16 : 10);
const BURST = 48;
const THUMPS = [16, 28, 37];
/** Десять плит корки: место на камне (нормаль), где зависнут, и в какую пластину сожмутся. */
const SHELL = Array.from({ length: 10 }, (_, i) => {
  const a = i * 2.39996 + 0.5; // золотой угол: ровно по куполу
  const zc = 1 - (i + 0.5) / 10;
  const rr = Math.sqrt(1 - zc * zc);
  const n: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, Math.abs(zc) * 0.85 + 0.15];
  return { n, hang: [n[0] * 36, n[1] * 28, 28 + n[2] * 16 + (i % 3) * 3] as V3 };
});
const ROCK_C: V3 = [0, 0, 13];
const ROCK_R: V3 = [25, 19, 14];
/** Толчок изнутри: камень подпрыгивает (z) и оседает с приплюснутостью. */
function thump(f: number) {
  let hop = 0,
    squash = 0;
  for (const T of THUMPS) {
    const a = f - T;
    if (a < 0 || a > 9) continue;
    hop += a < 3 ? Math.sin((Math.PI * a) / 3) * 2.2 : 0;
    squash += a >= 3 ? Math.exp(-(a - 3) * 0.6) * Math.cos((a - 3) * 1.6) * 0.07 : 0;
  }
  // вдох и приседание перед расколом
  const swell = smooth((f - 40) / 6) * 0.07 - bump(f, 45.5, 48) * 0.1;
  return { hop, sx: 1 + squash * 0.6 + swell, sz: 1 - squash + swell * 0.6 };
}
/** Каркас с «верхом» по нормали n (мир). */
function normalFrame(o: V3, n: V3): F3 {
  const u = vnorm(n);
  const ref: V3 = Math.abs(u[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const fw = vnorm(vcross(ref, u));
  return new F3(o, fw, vcross(u, fw), u);
}

export function hatchFrame(t: number, D: number): GFrame {
  const f = t * 24;
  const fr = base(t, D);
  fr.pose = keyed(hatchKeys(), f, fr.pose);
  // пластины прячутся, пока их плита не прилетела
  for (let i = 0; i < 10; i++) fr.pose['pl' + i] = f < go0(i) + flyOf(i) ? 1 : 0;
  // ошейник: камешки появляются вместе с последней пластиной
  for (let k = 0; k < 7; k++) fr.pose['c' + k] = f < 136 + k ? 1 : 0;
  fr.pose.plumbIn = f < 142 ? 0 : smooth((f - 142) / 8);
  fr.pose.hum = Math.max(fr.pose.hum ?? 0, f < BURST ? 0.2 + 0.8 * smooth(f / BURST) : 0.7 * (1 - smooth((f - 142) / 18)));
  fr.planted = f > 130 ? fr.planted : [];
  // трещины: тлеют, после каждого толчка прибавляют
  let glow = 0.25;
  for (const T of THUMPS) glow += 0.18 * smooth((f - T) / 3);
  glow += 0.2 * smooth((f - 40) / 7);
  const crack = clamp(glow);
  const th = thump(f);
  const tremble = f > 38 && f < BURST ? Math.sin(f * 2.9) * 0.5 * smooth((f - 38) / 8) : 0;
  const G = ground();
  const W = (q: V3): V3 => G.p(q[0], q[1], q[2]);
  const rockAt = (q: V3): V3 => {
    const p = W([ROCK_C[0] + q[0] * th.sx, ROCK_C[1] + q[1] * th.sx, ROCK_C[2] + q[2] * th.sz]);
    return [p[0] + tremble, p[1], p[2] + th.hop];
  };
  // котёнок меньше взрослого: растёт (набирает массу), пока к нему слетаются пластины.
  // Риг масштабируется вокруг ног; плиты, осколки и галька — своего размера (`zoomKeep`).
  fr.pose.zoom = f < BURST ? 0 : -0.24 * (1 - smooth((f - 108) / 40));
  const z = 1 + fr.pose.zoom;
  fr.zoomKeep = ['shell', 'pebble', 'moth'];

  /** Где висит плита i (до того, как полетит к нему). */
  const shellAt = (i: number): V3 => {
    const c = SHELL[i];
    const from = W([ROCK_C[0] + c.n[0] * ROCK_R[0], ROCK_C[1] + c.n[1] * ROCK_R[1], ROCK_C[2] + c.n[2] * ROCK_R[2]]);
    const e = clamp((f - BURST) / 14);
    // быстрый вылет, лёгкий перелёт и возврат на место зависания
    const out = 1 - (1 - e) ** 3 + Math.sin(Math.PI * e) * 0.12 * e;
    // плавно качаются; когда загораются глаза — все вздрагивают
    const bob = Math.sin(f * 0.13 + i * 1.7) * 1.4 * smooth((f - BURST - 8) / 10) + Math.sin(f * 2.7 + i) * 0.7 * bump(f, 101, 112);
    let hw = W([c.hang[0], c.hang[1], c.hang[2] + bob]);
    // над головой котёнка не висит ничего: такие плиты уходят назад и выше (иначе читаются как рог)
    if (hw[1] > 15) hw = [hw[0], hw[1] - 18, hw[2] + 8];
    return vl3(from, hw, out);
  };

  fr.props = (r, pts) => {
    const M = gravisMats(0, crack);
    // кот внутри: его не видно, пока камень цел (и в кадр раскола — его закрывает вспышка)
    if (f < BURST + 1) r.prims = r.prims.filter((q) => q.t === 'moth' || q.t === 'pebble');
    if (f < BURST) {
      r.tag = 'rock';
      const C = rockAt([0, 0, 0]);
      const R = F3.yaw(REST_YAW, C);
      const rx = ROCK_R[0] * th.sx,
        ry = ROCK_R[1] * th.sx,
        rz = ROCK_R[2] * th.sz;
      r.ell(R, [0, 0, 0], [rx, ry, rz], M.stones[4]);
      r.ell(R, [-14 * th.sx, 6, -3], [12, 10, 9 * th.sz], M.stones[4]);
      r.ell(R, [14 * th.sx, -4, -2], [12, 11, 10 * th.sz], M.stones[4]);
      // корка: плиты лежат по куполу, лицом наружу
      SHELL.forEach((c, i) => {
        const q: V3 = [c.n[0] * ROCK_R[0], c.n[1] * ROCK_R[1], c.n[2] * ROCK_R[2] - 1];
        const at = rockAt(q);
        const nw = G.v(c.n[0] / ROCK_R[0], c.n[1] / ROCK_R[1], c.n[2] / ROCK_R[2]);
        stoneWedge(r, normalFrame(at, nw).turn(i * 1.3), [0, 0, 0], 7.5, 5.6, 2.4, M.stones[(i * 3) % 5]);
      });
      r.tag = undefined;
      return;
    }
    // плиты: вылет с тормозом, кружат, потом каждая слетает на спину и сжимается в пластину
    let firstAt: V3 | null = null;
    SHELL.forEach((c, i) => {
      r.tag = 'shell';
      let at = shellAt(i);
      const go = (f - go0(i)) / flyOf(i);
      if (go >= 1) return;
      let size = 1;
      if (go > 0) {
        const k = smooth(go);
        const p = pts['plate' + i];
        at = vl3(at, [p[0] * z, p[1] * z, p[2] * z], k); // гнездо на спине — в размере котёнка
        at = [at[0], at[1], at[2] + Math.sin(Math.PI * k) * 9];
        size = lerp(1, 0.587 * z, smooth((go - 0.4) / 0.6)); // гравитация сжимает плиту в пластину
      }
      const spinK = f - BURST;
      const spin = 1.2 * (1 - Math.exp(-spinK * 0.25)) + spinK * 0.03 + (go > 0 ? (f - go0(i)) * 0.24 * (i === FIRST ? 0.5 : 1) : 0);
      const nw = G.v(c.n[0], c.n[1], c.n[2]);
      if (i === FIRST) firstAt = at;
      const Fw = normalFrame(at, nw).turn(i * 1.3).pitch(spin * (i % 2 ? 1 : -1)).roll(spin * 0.6);
      stoneWedge(r, Fw, [0, 0, 0], 7.5 * size, 5.6 * size, 2.4 * size, M.stones[(i * 3) % 5]);
      r.tag = undefined;
      // лаймовая искра в момент, когда встаёт на место
      if (go > 0.82) r.dot(pts['plate' + i], [198, 255, 58, 255], 1.4, 1, 0.8); // точка — часть кота, растёт с ним
    });
    // взгляд-сила: от глаз к первой плите бегут лаймовые искры, плита отвечает и плывёт
    if (firstAt && f >= 102 && f < 114) {
      const n = pts.nose;
      const eye: V3 = [(n[0] - 1) * z, (n[1] - 1) * z, (n[2] + 3.5) * z];
      const fade = smooth((f - 101) / 3) * (1 - smooth((f - 109) / 5));
      r.tag = 'shell';
      for (let j = 0; j < 10; j++) {
        const u = ((f - 101) * 0.09 + j / 10) % 1;
        if (u > smooth((f - 101.5) / 3)) continue; // луч дотягивается от глаз до плиты за 3 кадра
        const q = vl3(eye, firstAt, u);
        r.dot([q[0], q[1], q[2] + Math.sin(Math.PI * u) * 4], j % 3 ? [198, 255, 58, 255] : [240, 255, 190, 255], 0.9 * fade + 0.1, 1.7, 0.9 * fade);
      }
      r.tag = undefined;
    }
  };
  // осколки ядра: вылетают по дуге, падают и рассыпаются пылью
  const stones: NonNullable<GFrame['stones']> = [];
  const dust: { at: [number, number]; a: number; light?: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.3;
    const d = 32 + (i % 4) * 7;
    const dur = 12 + (i % 3) * 3;
    const life = (f - BURST) / dur;
    const land = W([Math.cos(a) * d, Math.sin(a) * d * 0.8, 0]);
    const start = W([Math.cos(a) * 12, Math.sin(a) * 9, ROCK_C[2] + 4]);
    if (life > 0 && life < 1) {
      const at = vl3(start, land, 1 - (1 - life) ** 1.4);
      stones.push({ at: [at[0], at[1], Math.max(0.5, at[2] + Math.sin(Math.PI * life) * (10 + (i % 3) * 5))], spin: life * 9 + i, r: 0.9 + (i % 3) * 0.35 });
    }
    const age = (f - BURST - dur) / 12;
    if (age > 0 && age < 1) {
      const [x, y] = field(land);
      for (let j = 0; j < 5; j++) dust.push({ at: [x + Math.cos(j * 1.6 + i) * (1 + age * 5), y - age * 3 + Math.sin(j * 2.1) * 1.2], a: 0.65 * (1 - age), light: 0.4 });
    }
  }
  // дым над метеоритом: после каждого толчка пыхает гуще
  if (f < BURST + 4) {
    let puff = 0.35;
    for (const T of THUMPS) puff += 0.5 * bump(f, T, T + 10);
    for (let i = 0; i < 18; i++) {
      const life = ((f * 0.028 + i * 0.157) % 1 + 1) % 1;
      const [x, y] = field(W([Math.sin(i * 2.7) * 12, Math.cos(i * 1.9) * 7, 26 + life * 36]));
      dust.push({ at: [x + Math.sin(life * 5 + i) * 2.5, y], a: Math.min(0.8, puff * (1 - life)), light: 0.05 });
    }
  }
  // пар от шерсти новорождённого
  if (f >= BURST && f < BURST + 40)
    for (let i = 0; i < 14; i++) {
      const life = ((f * 0.035 + i * 0.21) % 1 + 1) % 1;
      const [x, y] = field(W([-18 + (i % 7) * 6, Math.cos(i * 1.3) * 5, 12 + life * 26]));
      dust.push({ at: [x + Math.sin(life * 4 + i) * 2, y], a: 0.4 * (1 - life) * (1 - smooth((f - BURST - 20) / 20)), light: 0.6 });
    }
  // кольцо пыли от раскола бежит по карнизу
  if (f >= BURST && f < BURST + 16) {
    const age = f - BURST;
    const c = field(W([0, 0, 0]));
    const rad = 24 + 46 * (1 - (1 - age / 16) ** 2);
    for (let i = 0; i < 36; i++) {
      const an = (i / 36) * TAU;
      dust.push({ at: [c[0] + Math.cos(an) * rad, c[1] + Math.sin(an) * rad * 0.3], a: 0.75 * (1 - age / 16), light: 0.8 });
    }
  }
  fr.stones = stones;
  fr.world = { dust };
  // вспышка раскола: белое ядро и лаймовое кольцо, гаснут за 6 кадров
  if (f >= BURST - 1 && f < BURST + 5) {
    fr.after = (px, B) => {
      const P = painter(px, B, t);
      const [cx, cy] = field(W(ROCK_C));
      const a = f - BURST;
      const core = a < 0 ? 0.35 : a < 1 ? 1.6 : Math.max(0, 1 - (a - 1) / 3.5);
      const R0 = a < 0 ? 18 : 34 + a * 5;
      for (let y = Math.floor(cy - R0); y <= cy + R0; y++)
        for (let x = Math.floor(cx - R0 * 1.4); x <= cx + R0 * 1.4; x++) {
          const d = Math.hypot((x - cx) / 1.4, y - cy) / R0;
          if (d > 1) continue;
          const inner = (1 - d) ** 1.5 * core;
          const ring = a >= 1 ? Math.max(0, 1 - Math.abs(d - 0.88) / 0.12) * (1 - (a - 1) / 4) : 0;
          if (inner > 0.02) P.put(x, y, d < 0.35 ? [255, 255, 236, 255] : [226, 255, 150, 255], Math.min(1, inner * 1.6));
          if (ring > 0.05) P.put(x, y, [198, 255, 58, 255], ring * 0.8);
        }
    };
  }
  // мотылёк: прилетает к носу, шлепок — мимо, вспархивает, потом свой покой.
  // Он своего размера (`zoomKeep`), поэтому точку носа берём уже в размере котёнка и ведём его сами, без «прилипания».
  const sk = sockets(fr.pose, REST_YAW, feetFor(fr.pose));
  const sc = (q: V3): V3 => [q[0] * z, q[1] * z, q[2] * z];
  const resolve = (m: Moth): Moth => {
    if (!m.stick?.k || !sk[m.stick.socket]) return { ...m, stick: undefined };
    const o = m.stick.off ?? [0, 0, 0];
    return { ...m, at: vl3(m.at, vadd3(sc(sk[m.stick.socket]), o), m.stick.k), stick: undefined };
  };
  const nose = (o: V3): V3 => vadd3(sc(sk.nose), o);
  const enter = mothAt(G, -60, -10, 70, f, 0.2);
  const far: V3 = [enter.at[0] - 80, enter.at[1], enter.at[2]];
  const flut: V3 = [Math.sin(f * 0.9) * 0.4, Math.cos(f * 1.3) * 0.4, Math.sin(f * 0.7) * 0.5];
  const headC = (): V3 => vadd3(sc(sk.head), [0, 4, 12]); // центр круга мотылька над головой
  const ring = (th: number): V3 => vadd3(headC(), [Math.cos(th) * 13, Math.sin(th) * 8, Math.sin(th) * 3]);
  const perch = vadd3(shellAt(FIRST), [0, 0, 3.5]);
  let moth: Moth;
  if (f < 60) moth = { ...enter, at: far };
  else if (f < 80) {
    // подлетает к голове
    const k = smooth((f - 60) / 20);
    moth = { ...enter, at: vadd3(vl3(far, ring(Math.PI), k), [0, 0, Math.sin(Math.PI * k) * 8]), flap: f * 0.42 };
  } else if (f < 94) {
    // круг у головы
    const th = Math.PI + ((f - 80) / 14) * TAU;
    moth = { ...enter, at: vadd3(ring(th), flut), head: th + Math.PI / 2, flap: f * 0.5, bank: 0.5 };
  } else if (f < 102) {
    // перелетает на плиту и садится
    const k = smooth((f - 94) / 8);
    moth = { ...enter, at: vadd3(vl3(ring(Math.PI + TAU), perch, k), [0, 0, Math.sin(Math.PI * k) * 6]), head: lerp(Math.PI * 1.5, REST_YAW, k), flap: f * 0.5 * (1 - smooth((f - 99) / 3)), rest: f > 100 ? 1 : 0, bank: 0.3 * (1 - k) };
  } else if (f < 107) moth = { ...enter, at: perch, head: REST_YAW, flap: 0, rest: 1, bank: 0 };
  else {
    // плита поплыла — мотылёк вспорхнул и улетает на свой круг
    const k1 = smooth((f - 107) / 10);
    const own: Moth = { ...enter, at: vadd3(vl3(perch, vadd3(perch, [-6, -4, 18]), k1), flut), head: REST_YAW + k1 * 0.8, flap: f * 0.6, rest: 0, bank: 0.3 };
    moth = mixMoth(own, resolve(base(t, D).moth!), smooth((f - 114) / 36));
    moth.stick = undefined;
  }
  // метеоритная пыль слетает с головы, пока он трясёт ею
  if (f >= 67 && f < 84) {
    const [hx0, hy0] = field(sc(vadd3(sk.head, [0, 0, 4])));
    for (let i = 0; i < 12; i++) {
      const born = 67 + (i % 6) * 2;
      const age = (f - born) / 9;
      if (age < 0 || age > 1) continue;
      const side = i % 2 ? 1 : -1;
      dust.push({ at: [hx0 + side * (4 + age * 14), hy0 - 4 - Math.sin(Math.PI * age) * 6 + age * 8], a: 0.65 * (1 - age), light: 0.35 });
    }
  }
  fr.moth = moth;
  // любимый камень лежит на своём месте всё время
  return finish(fr);
}
const vadd3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vl3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
