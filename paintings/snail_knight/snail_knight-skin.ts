// Герой «Улитки в доспехах» — лист 292×244: поле 256×208 и по 18 px рамки с каждой стороны (поверх рамки
// катится раковина в trick_b). Точка опоры — середина подошвы; дома (HOME) лист совпадает с полем со сдвигом 18.
// Форма 1 — улитка ползает между тремя точками нижнего поля (поворачивается на месте: раковина видна ребром),
// форма 2 — рыцарь, всё делает дома. Сюжеты, которые трогают страницу (объеденные буквы, новая строка, рамка),
// идут только дома, где известно, какие пиксели поля под героем.
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, Creature } from '../../tools/creatures/types';
import {
  Pen, axeHead, drawHare, eyeWhite, handle, drawKnight, drawSnail, knightRest, rampOf, scribeHand, shell, snailRest, tone,
  type KnightPose, type SnailPose, type XY,
} from './snail_knight-body';
import { F2, clips, knightPose, snailPose } from './snail_knight-poses';
import { H, HOME, W, enchanted, glintAt, hash, minimPixels, minims, palette, vellum, type Minim, type PagePalette } from './vellum_page';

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
const ROLL: XY[] = [[120, 154], [150, 191], [239, 191], [239, 17], [17, 17], [17, 191], [90, 191], [120, 154]];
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

/** Новая строка рыцаря (trick_b-f2): штрихи в нижнем поле, тем же письмом, что текст страницы. */
const NEW_LINE: Minim[] = (() => {
  const out: Minim[] = [];
  let x = 166;
  const y = 149;
  while (x < 214) {
    const len = 2 + Math.floor(hash(x, y) * 5);
    for (let k = 0; k < len && x < 214; k++, x += 2) out.push({ x, y, line: 13, tall: hash(x, 13) > 0.78, tail: hash(13, x) > 0.84, red: false });
    x += 3;
  }
  return out;
})();

export function snailFrame({ animations }: { animations: Creature['animations'] }) {
  return (anim: string, t: number, side: number): BodyFrame => {
    const P = palette();
    const spec = animations[anim] ?? clips[anim];
    const D = spec?.seconds ?? 3, f = Math.round(t * 24);
    const walking = anim === 'walk' || anim.startsWith('walk_');
    const knight = F2.has(anim) || anim === 'phase' && (snailPose('phase', t).rise ?? 0) > 0;
    const body = new Px(LW, LH);
    let over: Px | null = null;
    const pen = new Pen(body, ANCHOR[0], ANCHOR[1]);
    let primitives = 0;
    const points: Record<string, XY> = {};
    // блеск зачарования и полировка золота — циклами клипа, чтобы петли сходились
    const loopD = spec?.loop ? D : 3;
    const gt = spec?.loop ? (t / D) * Math.max(1, Math.round(D / 3)) * 3 : t;
    const glint = (x: number, y: number) => glintAt(x - B, y - B, gt);
    const burnish = frac(t / loopD) * 1.4 - 0.2;
    const lanes = knight ? knightPose(anim, t) : snailPose(anim, t);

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
      const phaseGlow = anim === 'phase' ? lanes.glow ?? 0 : 0;
      const shellGlint = phaseGlow > 0 ? (x: number, y: number) => phaseGlow * (0.55 + 0.45 * glint(x, y)) : undefined;
      const src = new Px(LW, LH), sp = new Pen(src, ANCHOR[0], ANCHOR[1]);
      let sn: ReturnType<typeof drawSnail> | null = null;
      if (!rolling) sn = drawSnail(sp, P, pose, shellGlint);
      primitives += sp.n;
      // разворот: при ходьбе — по направлению, в повороте — раковина ребром
      const ang = (side * Math.PI) / 8, c = Math.cos(ang);
      const dir = walking || anim === 'turn' ? (c >= 0 || (Math.abs(c) < 0.05 && Math.sin(ang) > 0) ? 1 : -1) : 1;
      const squash = anim === 'turn' ? Math.abs(c) : 1;
      let img = facing(src, dir, squash);
      if (anim === 'hatch') {
        const r = reveal(img, P, lanes.draw ?? 1, lanes.gold ?? 1, lanes.paint ?? 1);
        img = r.px;
      }
      body.data.set(img.data);
      if (sn) {
        const fl = (q: XY): XY => [ANCHOR[0] + q[0] * dir * Math.max(0.18, squash), ANCHOR[1] + q[1]];
        Object.assign(points, { head: fl(sn.head), eyeNear: fl(sn.eyeNear), eyeFar: fl(sn.eyeFar), mouth: fl(sn.mouth), shell: fl(sn.shell),
          tail: fl(sn.tail), footL: fl(sn.footL), footR: fl(sn.footR) });
      }
      // объеденные буквы нижней строки и строка, которая переписывается сама
      if (anim === 'fidget_a') {
        const eat = lanes.eat ?? 0, rewrite = lanes.rewrite ?? 0;
        const bitten = minims().filter((m) => m.line === 12 && m.x >= 196 && m.x < 196 + 4 * eat);
        const back = Math.floor(rewrite * (bitten.length + 1));
        bitten.forEach((m, k) => {
          if (k < back) {
            // переписалась: буква вспыхивает зачарованием и гаснет до обычной
            const age = rewrite * (bitten.length + 1) - k;
            if (age < 2) for (const [x, y] of minimPixels(m)) pen.px.set(...L(x, y), enchanted(m.red ? P.rubric : P.text, P, clamp(1 - age / 2), false));
            return;
          }
          for (const [x, y] of minimPixels(m)) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) pen.px.set(...L(x + dx, y + dy), vellum(x + dx, y + dy, P));
        });
        // крошки букв падают
        if (eat > 0 && rewrite < 0.3) for (let k = 0; k < 4; k++) {
          const age = (f - 20 - k * 4) / 24;
          if (age > 0 && age < 0.9) pen.dot(...L(198 + k * 3 + Math.sin(k * 3) * 2, 126 + age * age * 60), P.text);
        }
        if (back > 0 && rewrite < 1) {
          const m = bitten[Math.min(bitten.length - 1, back - 1)];
          if (m) sparks(pen, P, L(m.x, m.y + 2), 0.35, f);
        }
      }
      // перо переписчика: рука монаха сверху, кончик пера стучит по раковине
      if (anim === 'trick') {
        const tip = L(lanes.qx ?? 240, lanes.qy ?? -40);
        const hp = new Pen(body, 0, 0);
        scribeHand(hp, P, tip, [tip[0] + 34, -10]);
        primitives += hp.n;
        for (const tap of [56, 68, 80]) if (f >= tap && f < tap + 5) sparks(pen, P, [tip[0] - ANCHOR[0], tip[1] - ANCHOR[1]], 1 - (f - tap) / 5, tap);
        if (f >= 56 && f < 86 && (f - 56) % 12 < 4) {
          // «тук» — маленькая надпись над раковиной: три чёрточки
          for (let k = 0; k < 3; k++) pen.line(-24 + k * 6, -82 - k, -26 + k * 6, -88 - k, P.ink);
        }
        points.quill = tip;
      }
      if (rolling) {
        // раковина катится по краю страницы, поверх рамки, за ней — золотые искры
        over = new Px(LW, LH);
        const op = new Pen(over, 0, 0);
        const { at, dist } = rollAt(roll);
        const c0 = L(at[0], at[1]);
        shell(op, P, c0[0], c0[1], 33, dist / 33, frac(dist / 140));
        for (let k = 1; k <= 6; k++) {
          const back = rollAt(Math.max(0, roll - k * 0.012)).at, q = L(back[0], back[1]);
          const n = Math.hypot(at[0] - back[0], at[1] - back[1]) || 1;
          const out = [(q[0] - c0[0]) / n, (q[1] - c0[1]) / n];
          void out;
          if ((f + k) % 2 === 0) op.dot(q[0] + Math.sin(k + f) * 3, q[1] + Math.cos(k * 2 + f) * 3, k < 3 ? P.gold[4] : P.gold[2]);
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
          const r = 4.8 + 17 * e(z);
          op.stroke(head, at, 3 + z * 3, 2.5 + z * 8, () => P.ink);
          op.stroke(head, at, 2.2 + z * 2.6, 1.8 + z * 7, (x, y) => tone(P.skin, k ? 2.8 : 1.6, x, y));
          op.ell(at[0], at[1], r + 1.5, r + 1.5, P.ink);
          if ((lanes.wink ?? 0) > 0.5 && k === 1) { op.ell(at[0], at[1], r, r, (x, y) => tone(P.skin, 2.6, x, y)); op.line(at[0] - r + 2, at[1], at[0] + r - 2, at[1], P.ink); continue; }
          op.ell(at[0], at[1], r, r, (x, y) => tone([P.steel[2], eyeWhite(P, 0.3), eyeWhite(P, 0.9)], 1.2 - (y - at[1]) / r, x, y));
          op.ell(at[0] + (k ? -1 : 2) * r * 0.12, at[1] + r * 0.12, r * 0.5, r * 0.55, P.ink);
          op.ell(at[0] + (k ? -1 : 2) * r * 0.12 - r * 0.18, at[1] - r * 0.1, r * 0.16, r * 0.16, WHITE);
          op.dot(at[0] + r * 0.2, at[1] + r * 0.35, eyeWhite(P, 0.6));
        }
        primitives += op.n;
      }
      // сон: готические «z» поднимаются из устья
      if (anim === 'sleep') for (let k = 0; k < 2; k++) {
        const u = frac(t / D + k / 2), zx = 18 + u * 10, zy = -20 - u * 22;
        if (u < 0.85) { pen.line(zx, zy, zx + 3, zy, P.blue[2]); pen.line(zx + 3, zy, zx, zy + 3, P.blue[2]); pen.line(zx, zy + 3, zx + 3, zy + 3, P.blue[2]); }
      }
      // превращение: вспышка и лучи зачарования
      if (anim === 'phase' && (lanes.flash ?? 0) > 0) phaseFlash(pen, P, lanes.flash!);
    } else {
      // ------------------------------------------------------------ рыцарь
      let pose: KnightPose = { ...knightRest, burnish };
      if (anim === 'idle-f2') pose = { ...pose, ...knightIdle(t, D) };
      pose = { ...pose, ...(knightPose(anim, t) as Partial<KnightPose>) };
      if (anim === 'phase') {
        const sl = snailPose('phase', t);
        pose.armor = sl.armor ?? 1; pose.lanceOff = (1 - (sl.lanceIn ?? 1)) * 130;
      }
      if (anim === 'trick_b-f2') {
        const w = lanes.write ?? 0;
        if (w > 0 && w < 1) { pose.handDx = w * 42; pose.handDy = Math.sin(w * TAU * 12) * 1.6; }
        else if (w >= 1) pose.handDx = 42 * (1 - clamp(((f - 110) / 26)));
      }
      const src = new Px(LW, LH), kp = new Pen(src, ANCHOR[0], ANCHOR[1]);
      const kn = drawKnight(kp, P, pose, glint);
      primitives += kp.n;
      let img = src;
      // в превращении рыцарь вырастает из раковины: сжат по высоте к подошве
      if (anim === 'phase') {
        const rise = snailPose('phase', t).rise ?? 1, s = 0.3 + 0.7 * rise;
        if (s < 0.999) {
          img = new Px(LW, LH);
          for (let y = 0; y < LH; y++) {
            const sy = Math.round(ANCHOR[1] + (y - ANCHOR[1]) / s);
            if (sy < 0 || sy >= LH) continue;
            for (let x = 0; x < LW; x++) { const i = (sy * LW + x) * 4; if (src.data[i + 3]) img.set(x, y, [src.data[i], src.data[i + 1], src.data[i + 2], 255]); }
          }
        }
      }
      let quillAt: XY | null = null;
      if (anim === 'show') {
        const r = reveal(img, P, lanes.draw ?? 1, lanes.gold ?? 1, lanes.paint ?? 1);
        img = r.px; quillAt = r.pen;
        const fl = lanes.flash ?? 0;
        if (fl > 0) for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3]) {
          const x = (i / 4) % LW, y = Math.floor(i / 4 / LW), g = glint(x, y + Math.round((1 - fl) * 40));
          const c = enchanted([img.data[i], img.data[i + 1], img.data[i + 2], 255], P, g * fl);
          img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2];
        }
      }
      body.data.set(img.data);
      if (anim === 'phase') {
        const fl = snailPose('phase', t).flash ?? 0;
        if (fl > 0) phaseFlash(pen, P, fl);
      }
      const k = (q: XY): XY => [ANCHOR[0] + q[0], ANCHOR[1] + q[1]];
      Object.assign(points, { head: k(kn.head), eyeNear: k(kn.eyeNear), eyeFar: k(kn.eyeFar), hand: k(kn.hand), lanceTip: k(kn.lanceTip),
        shield: k(kn.shield), shell: k(kn.shell), footL: k(kn.footL), footR: k(kn.footR) });
      // показ: рука писца ведёт перо по контуру, пока рисунок проступает
      if (anim === 'show' && quillAt && (lanes.quillHand ?? 0) > 0.02) {
        const hp = new Pen(body, 0, 0), lift = (1 - (lanes.quillHand ?? 0)) * 120;
        scribeHand(hp, P, [quillAt[0] + lift * 0.3, quillAt[1] - lift], [quillAt[0] + 40 + lift * 0.3, -10 - lift]);
        primitives += hp.n;
      }
      // заяц с топором
      if (anim === 'trick-f2') {
        const hx0 = lanes.hareX ?? 160, moving = f > 4 && f < 54 || f > 100 && f < 140;
        const hop = moving ? Math.abs(Math.sin((f / 7) * Math.PI)) * 7 : 0;
        const fly = lanes.axeFly ?? 0, fade = lanes.axeFade ?? 0;
        const hp = new Pen(body, ANCHOR[0], ANCHOR[1]);
        drawHare(hp, P, { x: hx0, hop, axe: lanes.hareAxe ?? 0, axeFly: fly, scared: lanes.scared ?? 0, face: f > 100 ? 1 : -1 });
        if (fly > 0) {
          // топор кувыркается вверх и втыкается в полосу между ними
          const a0: XY = [hx0 - 10, -84], a1: XY = [66, -14], peak = -175;
          const x = a0[0] + (a1[0] - a0[0]) * fly, y = (1 - fly) ** 2 * a0[1] + 2 * (1 - fly) * fly * peak + fly ** 2 * a1[1];
          const rot = fly < 1 ? fly * TAU * 2.25 : TAU * 2.25;
          if (fade < 1) {
            const tmp = new Px(LW, LH), ap = new Pen(tmp, ANCHOR[0], ANCHOR[1]);
            const hand: XY = [x - Math.cos(rot - 1.2) * 22, y - Math.sin(rot - 1.2) * 22], end: XY = [x + Math.cos(rot - 1.2) * 22, y + Math.sin(rot - 1.2) * 22];
            handle(ap, P, hand, end);
            axeHead(ap, P, end, rot - 1.2, 1);
            for (let i = 0; i < tmp.data.length; i += 4) if (tmp.data[i + 3] && hash(i % 977, 3) >= fade) body.data.set(tmp.data.subarray(i, i + 4), i);
            primitives += ap.n;
            if (fade > 0) sparks(hp, P, [x, y - 6], fade, 9);
          }
        }
        sparks(hp, P, [kn.lanceTip[0] - 4, kn.lanceTip[1] + 2], (lanes.spark ?? 0) * 1.6, 2);
        primitives += hp.n;
        points.hare = [ANCHOR[0] + hx0, ANCHOR[1] - 20];
      }
      // новая строка в нижнем поле, киноварный росчерк, вспышка зачарования, строка впитывается
      if (anim === 'trick_b-f2') {
        const w = lanes.write ?? 0, sw = lanes.swash ?? 0, sh = lanes.shine ?? 0, soak = lanes.soak ?? 0;
        const reach = 166 + (214 - 166) * w;
        const wp = new Pen(body, 0, 0);
        for (const m of NEW_LINE) {
          if (m.x > reach - 1) continue;
          for (const [x, y] of minimPixels(m)) {
            if (hash(x * 3, y) < soak) continue;
            const wet = reach - m.x < 6 && w < 1;
            let c = wet ? mixc(P.text, P.wet, 0.4) : P.text;
            if (sh > 0) c = enchanted(c, P, sh * glintAt(x, y, t));
            wp.dot(...L(x, y), c);
          }
        }
        if (sw > 0) for (let k = 0; k < 60 * sw; k++) {
          const u = k / 60, x = 166 + u * 52, y = 157 + Math.sin(u * Math.PI * 3) * 2.2 * (1 - u * 0.5);
          if (hash(k, 5) >= soak) wp.dot(...L(x, y), P.rubric);
        }
        if (sw > 0.9 && soak < 1) { wp.ell(...L(222, 155), 1.8, 1.8, P.gold[3]); wp.dot(...L(221, 154), P.gold[4]); }
        primitives += wp.n;
      }
    }

    inkGrain(body, P); if (over) inkGrain(over, P);
    return {
      px: body, over: over ?? undefined, anchor: ANCHOR, eye: points.eyeNear ?? null, points, primitives,
      groundShadow: { radius: 0, opacity: 0 }, planted: ['footL', 'footR'],
    };
  };
}
void tone;
