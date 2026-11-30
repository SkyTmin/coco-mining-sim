// Герой «Улитки в доспехах» — лист 292×244: поле 256×208 и по 18 px рамки с каждой стороны (поверх рамки
// катится раковина в trick_b). Точка опоры — середина подошвы; дома (HOME) лист совпадает с полем со сдвигом 18.
// Форма 1 — улитка ползает между тремя точками нижнего поля (поворачивается на месте: раковина видна ребром),
// форма 2 — рыцарь, всё делает дома. Сюжеты, которые трогают страницу (объеденные буквы, новая строка, рамка),
// идут только дома, где известно, какие пиксели поля под героем.
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, Creature } from '../../tools/creatures/types';
import {
  GLYPHS, Pen, SCALE, SHELL_R, drawKnight, drawSnail, eyeWhite, knightRest, orbitGlyphs, rampOf, scribeHand, shell, snailRest, tone,
  type KnightPose, type SnailPose, type XY,
} from './snail_knight-body';
import { F2, clips, knightPose, snailPose } from './snail_knight-poses';
import { GLOSS, H, HOME, LINES, W, enchanted, glintAt, hash, minimPixels, minims, palette, vellum, type Minim, type PagePalette } from './vellum_page';

const B = 18, LW = W + 2 * B, LH = H + 2 * B;
const ANCHOR: XY = [HOME[0] + B, HOME[1] + B];
const WHITE = hx('#ffffff');
const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Поле → лист (дома). */
const L = (x: number, y: number): XY => [x + B, y + B];

function snailIdle(t: number, D: number): Partial<SnailPose> {
  const q = (t / D) * TAU;
  return {
    swayFar: 0.1 * Math.sin(q), swayNear: 0.08 * Math.sin(2 * q + 1), feelers: 1 + 0.18 * Math.sin(2 * q + 2), stretch: 0.25 * Math.sin(q + 0.5),
    lookX: 0.6 + 0.25 * Math.sin(q + 2), blink: Math.round(t * 24) % 72 >= 46 && Math.round(t * 24) % 72 <= 48 ? 1 : 0,
  };
}
function snailWalk(t: number): Partial<SnailPose> {
  const q = t * TAU;
  // волны подошвы: две в секунду бегут от хвоста к голове (быстрее самой улитки); тело тянется и подтягивается
  return {
    waves: 1, wave: 2 * t, stretch: 0.6 + 0.6 * Math.sin(q), swayFar: 0.12 * Math.sin(q + 0.5), swayNear: 0.1 * Math.sin(q + 1.7),
    nod: 0.05 * Math.sin(q), feelers: 1.1 + 0.2 * Math.sin(2 * q), lookX: 0.8, trail: 48,
  };
}
function knightIdle(t: number, D: number): Partial<KnightPose> {
  const q = (t / D) * TAU;
  return {
    crouch: 0.08 + 0.08 * Math.sin(q), sway: 0.12 * Math.sin(q + 1), lance: 0.18 + 0.03 * Math.sin(q),
    blink: Math.round(t * 24) % 72 >= 50 && Math.round(t * 24) % 72 <= 52 ? 1 : 0, lookX: 0.6 + 0.2 * Math.sin(2 * q),
  };
}

/** Перевернуть/сжать лист героя по ширине вокруг опоры (разворот улитки). */
function facing(src: Px, dir: number, squash: number): Px {
  if (dir > 0 && squash >= 0.999) return src;
  const out = new Px(src.w, src.h), s = Math.max(0.18, squash);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const sx = Math.round(ANCHOR[0] + ((x - ANCHOR[0]) / s) * dir);
      if (sx < 0 || sx >= src.w) continue;
      const i = (y * src.w + sx) * 4;
      if (src.data[i + 3]) out.set(x, y, [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]]);
    }
  return out;
}

/** Рисунок проступает, как у иллюминатора: сначала контур пером (снизу вверх), потом золото, потом краски. */
function reveal(src: Px, P: PagePalette, draw: number, gold: number, paint: number): { px: Px; pen: XY | null } {
  const out = new Px(src.w, src.h);
  let top = 1e9, bottom = -1;
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.data[(y * src.w + x) * 4 + 3]) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
  if (bottom < 0) return { px: out, pen: null };
  const golds = new Set(rampOf(P.gold).map((c) => c.slice(0, 3).join()));
  const ink = P.ink.slice(0, 3).join();
  let pen: XY | null = null, best = -1;
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const i = (y * src.w + x) * 4;
    if (!src.data[i + 3]) continue;
    const key = `${src.data[i]},${src.data[i + 1]},${src.data[i + 2]}`;
    const order = (bottom - y) / Math.max(1, bottom - top) * 0.9 + hash(x, y) * 0.1;
    const c: RGBA = [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]];
    if (key === ink) {
      if (order < draw) { out.set(x, y, c); if (order > best) { best = order; pen = [x, y]; } }
      else if (order < draw + 0.04) out.set(x, y, mixc(P.page[2], P.ink, 0.4)); // набросок свинцовым карандашом
    } else if (golds.has(key)) { if (order * 0.7 + hash(y, x) * 0.3 < gold) out.set(x, y, c); }
    else if (order * 0.6 + hash(x + 7, y) * 0.4 < paint) out.set(x, y, c);
    else if (order < draw) out.set(x, y, mixc(vellumLocal(x, y, P), P.page[2], 0.25)); // подмалёвок
  }
  return { px: out, pen };
}
const vellumLocal = (x: number, y: number, P: PagePalette) => vellum(x - B, y - B, P);

/** Перо пишет неровно: каждый третий пиксель контура чуть светлее — линия живая (и не сливается в одно пятно). */
function inkGrain(px: Px, P: PagePalette) {
  const [r, g, b] = P.ink, soft = mixc(P.ink, P.blue[0], 0.3);
  for (let i = 0, k = 0; i < px.data.length; i += 4, k++)
    if (px.data[i + 3] && px.data[i] === r && px.data[i + 1] === g && px.data[i + 2] === b && ((k % px.w) + Math.floor(k / px.w)) % 3 === 0) {
      px.data[i] = soft[0]; px.data[i + 1] = soft[1]; px.data[i + 2] = soft[2];
    }
}
/** Вспышка посвящения: фиолетовые лучи зачарования вокруг раковины. */
function phaseFlash(pen: Pen, P: PagePalette, fl: number) {
  const c0: XY = [-8, -33];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU + 0.2, r0 = 36 + (1 - fl) * 10, r1 = r0 + fl * 26 * (k % 2 ? 0.6 : 1);
    pen.line(c0[0] + Math.cos(a) * r0, c0[1] + Math.sin(a) * r0, c0[0] + Math.cos(a) * r1, c0[1] + Math.sin(a) * r1, k % 2 ? P.glint : mixc(P.glint, WHITE, 0.6));
  }
}
/** Звёздочки-искры (стук, сшибка, след раковины). */
function sparks(pen: Pen, P: PagePalette, at: XY, size: number, seed: number) {
  if (size <= 0.05) return;
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + seed, r = 3 + size * 9 * (0.6 + hash(k, seed) * 0.6);
    const x = at[0] + Math.cos(a) * r, y = at[1] + Math.sin(a) * r;
    pen.dot(x, y, k % 2 ? P.gold[4] : P.gold[3]);
    if (size > 0.5) { pen.dot(x + 1, y, P.gold[2]); pen.dot(x - 1, y, P.gold[2]); pen.dot(x, y + 1, P.gold[2]); pen.dot(x, y - 1, P.gold[2]); }
  }
}

/** Путь раковины по краю страницы вдоль рамки (центр раковины, поле), s 0…1, и пройденный путь. */
// со страницы на нижнюю раму, по всей раме кругом и прыжком обратно на полосу
const ROLL: XY[] = [[118, 147], [148, 185], [232, 185], [232, 22], [24, 22], [24, 185], [88, 185], [118, 147]];
function rollAt(s: number): { at: XY; dist: number } {
  const seg = ROLL.slice(1).map((b, i) => Math.hypot(b[0] - ROLL[i][0], b[1] - ROLL[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  const e = 0.5 * (s + (s * s * (3 - 2 * s))); // трогается и тормозит мягко
  let d = e * total;
  const dist = d;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const u = clamp(d / seg[i]), a = ROLL[i], b = ROLL[i + 1];
      return { at: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], dist };
    }
    d -= seg[i];
  }
  return { at: ROLL[0], dist };
}

/** Новая строка рыцаря (trick_b-f2): штрихи над глоссой, тем же письмом, что текст страницы. */
const NEW_LINE: Minim[] = (() => {
  const out: Minim[] = [];
  let x = 182;
  const y = 143;
  while (x < 222) {
    const len = 2 + Math.floor(hash(x, y) * 5);
    for (let k = 0; k < len && x < 222; k++, x += 2) out.push({ x, y, line: 14, tall: hash(x, 14) > 0.78, tail: hash(14, x) > 0.84, red: false });
    x += 3;
  }
  return out;
})();

const withA = (c: RGBA, a: number): RGBA => [c[0], c[1], c[2], Math.round(clamp(a / 255) * 255)];
/** Руна зачарования 3×4 (как знаки стола зачарования) в пикселях листа, a — яркость 0…1. */
function rune(px: Px, P: PagePalette, x: number, y: number, idx: number, a: number, shadow = false, sz = 1) {
  if (a <= 0.04) return;
  const g = GLYPHS[((idx % GLYPHS.length) + GLYPHS.length) % GLYPHS.length], core = mixc(P.glint, WHITE, 0.55);
  const x0 = Math.round(x - 1.5 * sz), y0 = Math.round(y - 2 * sz);
  const on = (i: number, j: number) => g[j]?.[i] === '#';
  const put = (i: number, j: number, c: RGBA, dx = 0) => { for (let b = 0; b < sz; b++) for (let q = 0; q < sz; q++) px.set(x0 + i * sz + q + dx, y0 + j * sz + b + dx, c); };
  if (shadow) for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) if (on(i, j)) put(i, j, withA(mixc(P.glint, P.ink, 0.6), 210 * a), 1);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    if (on(i, j)) put(i, j, withA(a > 0.55 ? core : P.glint, 110 + 145 * a));
    else if (!shadow && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => on(i + dx, j + dy))) put(i, j, withA(P.glint, 60 * a));
  }
}
/** Знаки зачарования поднимаются от раковины и тают — как частицы над зачарованной вещью. */
function risingRunes(px: Px, P: PagePalette, at: XY, t: number, period: number, n: number, spread: number, power = 1) {
  for (let k = 0; k < n; k++) {
    const life = t / period + k / n, u = frac(life), gen = Math.floor(life);
    const x = at[0] + (hash(k * 7 + 1, gen) - 0.5) * 2 * spread + Math.sin(u * TAU + k) * 2, y = at[1] - u * 26;
    rune(px, P, x, y, k * 5 + gen, Math.min(1, Math.sin(u * Math.PI) * 1.4) * power, true, u > 0.2 && u < 0.75 ? 2 : 1);
  }
}
/** Буквы, которые рыцарь вызывает со страницы (trick-f2), с кадром отлёта. */
const CALLED = (() => {
  const pool = minims().filter((m) => m.line < LINES && hash(m.x * 0.7 + 3, m.y * 1.3) > 0.915);
  const order = pool.map((m, i) => ({ m, h: hash(i, 17) })).sort((a, b) => a.h - b.h);
  return order.map(({ m }, i) => ({ m, dep: 18 + Math.round((70 * i) / Math.max(1, order.length - 1)), k: i }));
})();
const FLIGHT = 20;

export function snailFrame({ animations }: { animations: Creature['animations'] }) {
  // кончик копья в миг выплеска волны (trick-f2) — отсюда идёт волна по странице
  let burst: XY | null = null;
  const burstAt = (P: PagePalette): XY => {
    if (burst) return burst;
    const kp = new Pen(new Px(LW, LH), ANCHOR[0], ANCHOR[1], SCALE);
    const tip = drawKnight(kp, P, { ...knightRest, ...(knightPose('trick-f2', 101 / 24) as Partial<KnightPose>) }).lanceTip;
    return (burst = [tip[0] * SCALE + HOME[0], tip[1] * SCALE + HOME[1]]);
  };
  return (anim: string, t: number, side: number): BodyFrame => {
    const P = palette();
    const spec = animations[anim] ?? clips[anim];
    const D = spec?.seconds ?? 3, f = Math.round(t * 24);
    const walking = anim === 'walk' || anim.startsWith('walk_');
    const knight = F2.has(anim) || anim === 'phase' && (snailPose('phase', t).rise ?? 0) > 0;
    const body = new Px(LW, LH);
    let over: Px | null = null;
    const pen = new Pen(body, ANCHOR[0], ANCHOR[1], SCALE);
    // перо листа: координаты прямо в пикселях листа (поле → лист через L)
    const fp = new Pen(body, 0, 0);
    let primitives = 0;
    const points: Record<string, XY> = {};
    // блеск зачарования и полировка золота — циклами клипа, чтобы петли сходились
    const loopD = spec?.loop ? D : 3;
    const gt = spec?.loop ? (t / D) * Math.max(1, Math.round(D / 3)) * 3 : t;
    const glint = (x: number, y: number) => glintAt(x - B, y - B, gt);
    const burnish = frac(t / loopD) * 1.4 - 0.2;
    const lanes = knight ? knightPose(anim, t) : snailPose(anim, t);
    // знаки над раковиной: в петле целое число жизней
    const runeT = spec?.loop ? D / Math.max(1, Math.round(D / 1.6)) : 1.6;

    if (!knight) {
      // ------------------------------------------------------------ улитка
      let pose: SnailPose = { ...snailRest, burnish };
      if (walking) pose = { ...pose, ...snailWalk(t) };
      else if (anim === 'idle' || anim === 'turn') pose = { ...pose, ...snailIdle(t, anim === 'turn' ? 4 : D) };
      else if (anim === 'sleep') pose = { ...pose, hide: 1, stalkFar: 0, stalkNear: 0, feelers: 0, tilt: 0.02 * Math.sin((t / D) * TAU) };
      pose = { ...pose, ...(snailPose(anim, t) as Partial<SnailPose>) };
      if (anim === 'happy' && f > 18) pose.burnish = (f - 18) / 16;
      if (anim === 'phase') {
        const glow = lanes.glow ?? 0;
        pose.shellDx += Math.sin(f * 2.7) * 1.6 * glow; pose.tilt += Math.sin(f * 1.9) * 0.05 * glow;
      }
      // путь по рамке: раковина отдельно, в слое поверх рамки
      const roll = anim === 'trick_b' ? lanes.roll ?? 0 : 0;
      const rolling = roll > 0 && roll < 1;
      // разворот: при ходьбе — по направлению, в повороте — раковина ребром
      const ang = (side * Math.PI) / 8, c = Math.cos(ang);
      const dir = walking || anim === 'turn' ? (c >= 0 || (Math.abs(c) < 0.05 && Math.sin(ang) > 0) ? 1 : -1) : 1;
      const squash = anim === 'turn' ? Math.abs(c) : 1;
      // раковина зачарована всегда: по ней проходит та же полоса блеска, что по тексту; в превращении — вся горит
      const phaseGlow = anim === 'phase' ? lanes.glow ?? 0 : 0;
      const mirror = (x: number) => (dir > 0 ? x : 2 * ANCHOR[0] - x);
      const shellGlint = (x: number, y: number) => Math.max(phaseGlow * (0.55 + 0.45 * glint(mirror(x), y)), glint(mirror(x), y) * 0.9);
      const src = new Px(LW, LH), sp = new Pen(src, ANCHOR[0], ANCHOR[1], SCALE);
      let sn: ReturnType<typeof drawSnail> | null = null;
      if (!rolling) sn = drawSnail(sp, P, pose, shellGlint);
      primitives += sp.n;
      let img = facing(src, dir, squash);
      if (anim === 'hatch') {
        const r = reveal(img, P, lanes.draw ?? 1, lanes.gold ?? 1, lanes.paint ?? 1);
        img = r.px;
      }
      body.data.set(img.data);
      const hero = img;
      /** Пиксель страницы (поле), только там, где героя нет: правки текста не ложатся на улитку. */
      const onPage = (x: number, y: number, c: RGBA) => { const [sx, sy] = L(Math.round(x), Math.round(y)); if (!hero.data[(sy * LW + sx) * 4 + 3]) body.set(sx, sy, c); };
      if (sn) {
        const fl = (q: XY): XY => [ANCHOR[0] + q[0] * SCALE * dir * Math.max(0.18, squash), ANCHOR[1] + q[1] * SCALE];
        Object.assign(points, { head: fl(sn.head), eyeNear: fl(sn.eyeNear), eyeFar: fl(sn.eyeFar), mouth: fl(sn.mouth), shell: fl(sn.shell),
          tail: fl(sn.tail), footL: fl(sn.footL), footR: fl(sn.footR) });
        if (anim !== 'hatch' && anim !== 'phase')
          risingRunes(body, P, [points.shell[0] - 2 * dir, points.shell[1] - 30], t, anim === 'sleep' ? D : runeT, anim === 'sleep' ? 2 : 3, 13, anim === 'sleep' ? 0.6 : 1);
      }
      // объедает глоссу на полях (на высоте рта) и глосса переписывается сама
      if (anim === 'fidget_a') {
        const eat = lanes.eat ?? 0, rewrite = lanes.rewrite ?? 0;
        const bitten = minims().filter((m) => m.line === LINES && m.x < GLOSS[0] + 7.5 * eat);
        const back = Math.floor(rewrite * (bitten.length + 1));
        bitten.forEach((m, k) => {
          if (k < back) {
            // переписалась: буква вспыхивает зачарованием и гаснет до обычной
            const age = rewrite * (bitten.length + 1) - k;
            if (age < 2) for (const [x, y] of minimPixels(m)) onPage(x, y, enchanted(m.red ? P.rubric : P.text, P, clamp(1 - age / 2), false));
            return;
          }
          for (const [x, y] of minimPixels(m)) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) onPage(x + dx, y + dy, vellum(x + dx, y + dy, P));
        });
        // крошки букв сыплются изо рта на полосу
        if (eat > 0 && rewrite < 0.3) for (let k = 0; k < 5; k++) {
          const age = (f - 20 - k * 4) / 24;
          if (age > 0 && age < 0.8) fp.dot(...L(GLOSS[0] + 2 + k * 4 + Math.sin(k * 3) * 2, GLOSS[2] + 6 + age * age * 50), k % 2 ? P.text : P.rubric);
        }
        if (back > 0 && rewrite < 1) {
          const m = bitten[Math.min(bitten.length - 1, back - 1)];
          if (m) sparks(fp, P, L(m.x, m.y + 2), 0.35, f);
        }
      }
      // перо переписчика: рука монаха сверху, кончик пера стучит по раковине
      if (anim === 'trick') {
        const tip = L(lanes.qx ?? 240, lanes.qy ?? -40);
        const hp = new Pen(body, 0, 0);
        scribeHand(hp, P, tip, [tip[0] + 34, -10]);
        primitives += hp.n;
        for (const tap of [56, 68, 80]) if (f >= tap && f < tap + 5) sparks(fp, P, tip, 1 - (f - tap) / 5, tap);
        if (f >= 56 && f < 86 && (f - 56) % 12 < 4) {
          // «тук» — маленькая надпись над раковиной: три чёрточки
          for (let k = 0; k < 3; k++) pen.line(-24 + k * 6, -82 - k, -26 + k * 6, -88 - k, P.ink);
        }
        points.quill = tip;
      }
      if (rolling) {
        // раковина катится по краю страницы, поверх рамки, за ней — золотые искры и знаки
        over = new Px(LW, LH);
        const op = new Pen(over, 0, 0);
        const { at, dist } = rollAt(roll);
        const c0 = L(at[0], at[1]), R = SHELL_R * SCALE;
        shell(op, P, c0[0], c0[1], R, dist / R, frac(dist / 140), 1, (x, y) => glint(x, y) * 0.9);
        for (let k = 1; k <= 6; k++) {
          const q = L(...rollAt(Math.max(0, roll - k * 0.012)).at);
          if ((f + k) % 2 === 0) op.dot(q[0] + Math.sin(k + f) * 3, q[1] + Math.cos(k * 2 + f) * 3, k < 3 ? P.gold[4] : P.gold[2]);
          if (k % 3 === 0) rune(over, P, q[0] + Math.cos(k * 1.7) * R * 0.8, q[1] + Math.sin(k * 1.7) * R * 0.8, k + (f >> 2), 1 - k / 8);
        }
        primitives += op.n;
        points.shell = c0; points.head = c0; points.eyeNear = c0; points.eyeFar = c0; points.mouth = c0;
        points.tail = c0; points.footL = ANCHOR; points.footR = ANCHOR;
      }
      // разглядывает вблизи: два огромных глаза на рожках поверх рамы, ближе к зрителю
      if (anim === 'peek' && sn && (lanes.zoom ?? 0) > 0.01) {
        over = new Px(LW, LH);
        const op = new Pen(over, 0, 0), z = lanes.zoom ?? 0, e = (u: number) => u * u * (3 - 2 * u);
        const head = points.head!;
        for (const [k, from] of [[0, points.eyeFar!], [1, points.eyeNear!]] as [number, XY][]) {
          const to: XY = [ANCHOR[0] - 26 + k * 46, ANCHOR[1] + 10 - k * 4], at: XY = [from[0] + (to[0] - from[0]) * e(z), from[1] + (to[1] - from[1]) * e(z)];
          const r = 5.8 + 17 * e(z);
          op.stroke(head, at, 3.6 + z * 3, 3 + z * 8, () => P.ink);
          op.stroke(head, at, 2.7 + z * 2.6, 2.2 + z * 7, (x, y) => tone(P.skin, k ? 2.8 : 1.6, x, y));
          op.ell(at[0], at[1], r + 1.5, r + 1.5, P.ink);
          if ((lanes.wink ?? 0) > 0.5 && k === 1) { op.ell(at[0], at[1], r, r, (x, y) => tone(P.skin, 2.6, x, y)); op.line(at[0] - r + 2, at[1], at[0] + r - 2, at[1], P.ink); continue; }
          op.ell(at[0], at[1], r, r, (x, y) => tone([P.steel[2], eyeWhite(P, 0.3), eyeWhite(P, 0.9)], 1.2 - (y - at[1]) / r, x, y));
          const pu = at[0] + (k ? -1 : 2) * r * 0.12, pv = at[1] + r * 0.12;
          op.ell(pu, pv, r * 0.62, r * 0.66, (x, y) => tone(P.gold, 1.3 + (y - pv) / r * 2, x, y)); // золотая радужка
          op.ell(pu, pv, r * 0.4, r * 0.44, P.ink);
          op.ell(pu - r * 0.18, pv - r * 0.22, r * 0.16, r * 0.16, WHITE);
          op.dot(pu + r * 0.2, pv + r * 0.22, eyeWhite(P, 0.6));
        }
        primitives += op.n;
      }
      // сон: готические «z» поднимаются из устья
      if (anim === 'sleep') for (let k = 0; k < 2; k++) {
        const u = frac(t / D + k / 2), zx = 18 + u * 10, zy = -20 - u * 22;
        if (u < 0.85) { pen.line(zx, zy, zx + 3, zy, P.blue[2]); pen.line(zx + 3, zy, zx, zy + 3, P.blue[2]); pen.line(zx, zy + 3, zx + 3, zy + 3, P.blue[2]); }
      }
      // превращение: знаки слетаются к раковине по сужающейся орбите, вспышка и лучи зачарования
      if (anim === 'phase') {
        const glow = lanes.glow ?? 0;
        if (glow > 0.02) orbitGlyphs(pen, P, [-8, -36], 50 - 22 * glow, 34 - 14 * glow, t * 0.9, 8, glow);
        if ((lanes.flash ?? 0) > 0) phaseFlash(pen, P, lanes.flash!);
      }
    } else {
      // ------------------------------------------------------------ рыцарь
      let pose: KnightPose = { ...knightRest, burnish };
      if (anim === 'idle-f2') pose = { ...pose, ...knightIdle(t, D) };
      pose = { ...pose, ...(knightPose(anim, t) as Partial<KnightPose>) };
      const sl = anim === 'phase' ? snailPose('phase', t) : null;
      if (sl) { pose.armor = sl.armor ?? 1; pose.lanceOff = (1 - (sl.lanceIn ?? 1)) * 110; }
      if (anim === 'trick_b-f2') {
        const w = lanes.write ?? 0;
        if (w > 0 && w < 1) { pose.handDx = w * 34; pose.handDy = Math.sin(w * TAU * 12) * 1.3; }
        else if (w >= 1) pose.handDx = 34 * (1 - clamp(((f - 110) / 26)));
      }
      const src = new Px(LW, LH), kp = new Pen(src, ANCHOR[0], ANCHOR[1], SCALE);
      const kn = drawKnight(kp, P, pose, (x, y) => glint(x, y) * 0.9);
      primitives += kp.n;
      let img = src;
      // в превращении рыцарь проявляется снизу вверх: над светящейся кромкой его ещё нет
      let wipe: { front: number; x0: number; x1: number } | null = null;
      if (sl && (sl.rise ?? 1) < 0.999) {
        let top = 1e9, bottom = -1, x0 = 1e9, x1 = -1;
        for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (src.data[(y * LW + x) * 4 + 3]) { top = Math.min(top, y); bottom = Math.max(bottom, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
        const front = bottom - (sl.rise ?? 1) * (bottom - top + 6);
        img = new Px(LW, LH);
        for (let y = Math.max(0, Math.floor(front - 3)); y < LH; y++) for (let x = 0; x < LW; x++) {
          const i = (y * LW + x) * 4;
          if (!src.data[i + 3]) continue;
          const c: RGBA = [src.data[i], src.data[i + 1], src.data[i + 2], 255];
          if (y > front + 4) img.set(x, y, c);
          else if (y > front) img.set(x, y, enchanted(c, P, 1 - (y - front) / 5)); // свежая часть ещё горит
          else img.set(x, y, mixc(P.glint, WHITE, 0.6)); // кромка
        }
        wipe = { front, x0, x1 };
        // за ним ещё стоит спрятавшаяся раковина и тает на зёрна — рыцарь выходит из неё
        const sh = new Px(LW, LH), shp = new Pen(sh, ANCHOR[0], ANCHOR[1], SCALE), g = sl.glow ?? 0;
        drawSnail(shp, P, { ...snailRest, ...(sl as Partial<SnailPose>), hide: 1, stalkFar: 0, stalkNear: 0, feelers: 0 }, (x, y) => Math.max(g, glint(x, y) * 0.9));
        primitives += shp.n;
        const gone = clamp((sl.rise ?? 0) * 1.5);
        for (let i = 0; i < sh.data.length; i += 4) {
          if (!sh.data[i + 3] || img.data[i + 3]) continue;
          const h = hash((i >> 2) % LW, Math.floor((i >> 2) / LW) + 5);
          if (h < gone) continue;
          const c: RGBA = [sh.data[i], sh.data[i + 1], sh.data[i + 2], 255];
          img.data.set(h < gone + 0.08 ? mixc(P.glint, WHITE, 0.5) : c, i);
        }
      }
      let quillAt: XY | null = null;
      if (anim === 'show') {
        const r = reveal(img, P, lanes.draw ?? 1, lanes.gold ?? 1, lanes.paint ?? 1);
        img = r.px; quillAt = r.pen;
        const fl = lanes.flash ?? 0;
        if (fl > 0) for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3]) {
          const x = (i / 4) % LW, y = Math.floor(i / 4 / LW), g = glint(x, y + Math.round((1 - fl) * 40));
          const c = enchanted([img.data[i], img.data[i + 1], img.data[i + 2], 255], P, Math.max(g, 0.5) * fl);
          img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2];
        }
      }
      body.data.set(img.data);
      const hero = img;
      const onPage = (x: number, y: number, c: RGBA) => { const [sx, sy] = L(Math.round(x), Math.round(y)); if (!hero.data[(sy * LW + sx) * 4 + 3]) body.set(sx, sy, c); };
      const k = (q: XY): XY => [ANCHOR[0] + q[0] * SCALE, ANCHOR[1] + q[1] * SCALE];
      Object.assign(points, { head: k(kn.head), eyeNear: k(kn.eyeNear), eyeFar: k(kn.eyeFar), hand: k(kn.hand), lanceTip: k(kn.lanceTip),
        shield: k(kn.shield), shell: k(kn.shell), footL: k(kn.footL), footR: k(kn.footR) });
      if (sl) {
        // искры вдоль кромки проявления и вспышка
        if (wipe) for (let q = 0; q < 6; q++) {
          const x = wipe.x0 + hash(q, f) * (wipe.x1 - wipe.x0);
          rune(body, P, x, wipe.front - 4 - hash(f, q) * 10, q + f, 0.9);
        }
        const fl = sl.flash ?? 0;
        if (fl > 0) phaseFlash(pen, P, fl);
      } else if (anim !== 'trick-f2' && (anim !== 'show' || (lanes.paint ?? 1) >= 1))
        risingRunes(body, P, [points.shell[0], points.shell[1] - 22], t, runeT, 3, 11);
      // показ: рука писца ведёт перо по контуру, пока рисунок проступает
      if (anim === 'show' && quillAt && (lanes.quillHand ?? 0) > 0.02) {
        const hp = new Pen(body, 0, 0), lift = (1 - (lanes.quillHand ?? 0)) * 120;
        scribeHand(hp, P, [quillAt[0] + lift * 0.3, quillAt[1] - lift], [quillAt[0] + 40 + lift * 0.3, -10 - lift]);
        primitives += hp.n;
      }
      // «Зачарование»: копьё зовёт буквы со страницы — они слетаются к острию знаками, копьё наливается светом,
      // выплеск — фиолетовая волна бежит по странице и возвращает буквы на место, текст вспыхивает и гаснет
      if (anim === 'trick-f2') {
        const tip = points.lanceTip, orb = lanes.orb ?? 0, wave = lanes.wave ?? 0, flash = lanes.flash ?? 0;
        const o = burstAt(P), R = wave * 330;
        const dist = (x: number, y: number) => Math.hypot(x - o[0], y - o[1]);
        const restored = (m: Minim) => wave > 0 && dist(m.x, m.y + 2) < R;
        let arrived = 0;
        for (const { m, dep, k: idx } of CALLED) {
          if (f < dep) continue;
          const u = (f - dep) / FLIGHT;
          if (restored(m)) continue;
          // буква снялась: на её месте чистый пергамент (первые 2 кадра — вспыхивает)
          for (const [x, y] of minimPixels(m)) onPage(x, y, u < 0.1 ? enchanted(m.red ? P.rubric : P.text, P, 1) : vellum(x, y, P));
          if (u >= 1) { arrived++; continue; }
          const s0 = L(m.x, m.y + 2), e = u * u * (3 - 2 * u);
          const cx = (s0[0] + tip[0]) / 2 + (hash(idx, 3) - 0.5) * 60, cy = Math.min(s0[1], tip[1]) - 14 - hash(idx, 5) * 26;
          const bz = (s: number): XY => [(1 - s) ** 2 * s0[0] + 2 * (1 - s) * s * cx + s * s * tip[0], (1 - s) ** 2 * s0[1] + 2 * (1 - s) * s * cy + s * s * tip[1]];
          for (const back of [0.16, 0.08]) { const q = bz(Math.max(0, e - back)); body.set(q[0], q[1], withA(P.glint, 70 + (0.16 - back) * 600)); }
          const q = bz(e);
          rune(body, P, q[0], q[1], idx, 0.8 + 0.2 * Math.sin(u * Math.PI), true, u > 0.12 && u < 0.78 ? 2 : 1);
        }
        // волна: кромка точками через пиксель, за ней буквы горят и остывают
        if (wave > 0 && wave < 1) {
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const d = R - dist(x, y);
            if (d >= 0 && d < 2.2 && (x + y + f) % 2 === 0) onPage(x, y, withA(d < 1 ? mixc(P.glint, WHITE, 0.6) : P.glint, 150));
          }
        }
        if (wave > 0) for (const m of minims()) {
          const d = R - dist(m.x, m.y + 2);
          if (d < 0 || d > 46) continue;
          const g = 1 - d / 46;
          for (const [x, y] of minimPixels(m)) onPage(x, y, enchanted(m.red ? P.rubric : P.text, P, g));
        }
        // остриё копья: шар света растёт с каждой прилетевшей буквой, вокруг кружат знаки
        const glow = orb > 0 ? Math.min(1, orb) * (0.4 + 0.6 * arrived / CALLED.length) : 0;
        if (glow > 0.02) {
          const r = 1.2 + glow * 4 + Math.sin(f * 0.9) * 0.5;
          fp.ell(tip[0], tip[1], r + 2.5, r + 2.5, withA(P.glint, 70));
          fp.ell(tip[0], tip[1], r + 1, r + 1, P.glint);
          fp.ell(tip[0], tip[1], r, r, mixc(P.glint, WHITE, 0.6));
          if (r > 2.5) fp.ell(tip[0] - 0.5, tip[1] - 0.5, r * 0.45, r * 0.45, WHITE);
          for (let q = 0; q < 4; q++) {
            const a = q * (TAU / 4) + f * 0.12, l = r + 3 + glow * 5;
            fp.line(tip[0] + Math.cos(a) * (r + 1.5), tip[1] + Math.sin(a) * (r + 1.5), tip[0] + Math.cos(a) * l, tip[1] + Math.sin(a) * l, mixc(P.glint, WHITE, 0.4));
          }
          orbitGlyphs(fp, P, tip, r + 9, (r + 9) * 0.6, f / 48, 3, glow);
        }
        if (flash > 0) {
          const ob = L(o[0], o[1]);
          for (let q = 0; q < 14; q++) {
            const a = (q / 14) * TAU + 0.3, r0 = 6 + (1 - flash) * 8, r1 = r0 + flash * (q % 2 ? 14 : 26);
            fp.line(ob[0] + Math.cos(a) * r0, ob[1] + Math.sin(a) * r0, ob[0] + Math.cos(a) * r1, ob[1] + Math.sin(a) * r1, q % 2 ? P.glint : mixc(P.glint, WHITE, 0.6));
          }
        }
        points.orb = tip;
      }
      // новая строка над глоссой, киноварный росчерк, вспышка зачарования, строка впитывается
      if (anim === 'trick_b-f2') {
        const w = lanes.write ?? 0, sw = lanes.swash ?? 0, sh = lanes.shine ?? 0, soak = lanes.soak ?? 0;
        const reach = 182 + (222 - 182) * w;
        for (const m of NEW_LINE) {
          if (m.x > reach - 1) continue;
          for (const [x, y] of minimPixels(m)) {
            if (hash(x * 3, y) < soak) continue;
            const wet = reach - m.x < 6 && w < 1;
            let c = wet ? mixc(P.text, P.wet, 0.4) : P.text;
            if (sh > 0) c = enchanted(c, P, sh * Math.max(0.5, glintAt(x, y, t)));
            fp.dot(...L(x, y), c);
          }
        }
        if (sw > 0) for (let k = 0; k < 60 * sw; k++) {
          const u = k / 60, x = 182 + u * 46, y = 151 + Math.sin(u * Math.PI * 3) * 1.8 * (1 - u * 0.5);
          if (hash(k, 5) >= soak) fp.dot(...L(x, y), P.rubric);
        }
        if (sw > 0.9 && soak < 1) { fp.ell(...L(231, 149), 1.8, 1.8, P.gold[3]); fp.dot(...L(230, 148), P.gold[4]); }
      }
    }

    inkGrain(body, P); if (over) inkGrain(over, P);
    primitives += pen.n + fp.n;
    return {
      px: body, over: over ?? undefined, anchor: ANCHOR, eye: points.eyeNear ?? null, points, primitives,
      groundShadow: { radius: 0, opacity: 0 }, planted: ['footL', 'footR'],
    };
  };
}
