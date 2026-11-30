// Рисунок героя «Улитки в доспехах» — в манере иллюминированной рукописи: чёрный контур пером, краска лазурью,
// киноварью и сусальным золотом, по краске — белые штрихи-«филигрань» (так мастера XIII века клали свет), тона
// смешаны сеткой пикселей (дизеринг), как ткань краски на пергаменте.
// Все координаты — от точки опоры (середина подошвы на полосе), герой смотрит вправо; разворот и зеркало делает
// snail_knight-skin.ts. Улитка (форма 1): нога с бугорками кожи, раковина правая (закручена по часовой), голова с
// лицом, глаза на верхних рожках, нижние усики. Рыцарь (форма 2): улитка встала столбом, на ней красное сюрко с
// золотым поясом, кольчужный ворот, наплечники, шлем-ведро с прорезью — глаза-рожки торчат сквозь дырки в макушке;
// в руке копьё из гусиного пера, на другой руке щит с гербом-спиралью; раковина на спине.
// Как ползёт настоящая улитка: подошва идёт волнами сжатия от хвоста к голове (волна быстрее самой улитки), участки
// между волнами стоят на слизи; скорость садовой улитки — около 1 мм/с (Pembury Smith & Ruxton 2021, Crozier &
// Pilz: скорость пропорциональна скорости и частоте волн). Рожки улитка втягивает внутрь себя, как палец перчатки.
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { PagePalette } from './vellum_page';

export type XY = [number, number];
/** Белок глаза: светлый в любом облике (на тёмном пергаменте тоже). */
export const eyeWhite = (P: PagePalette, k: number) => mixc(P.steel[3], hx('#ffffff'), k);
const WHITE = hx('#ffffff');
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Тон из рампы с дизерингом: всегда смесь двух соседних тонов сеткой (краска «дышит», как на пергаменте). */
const fine = new WeakMap<RGBA[], RGBA[]>();
/** Рампа с промежуточными тонами: между соседними красками ещё три смеси (так краска ложится слоями). */
export function rampOf(R: RGBA[]): RGBA[] {
  let out = fine.get(R);
  if (!out) {
    out = [];
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 4; k++) out.push(mixc(R[i], R[i + 1], k / 4));
    out.push(R[R.length - 1]);
    fine.set(R, out);
  }
  return out;
}
export function tone(R: RGBA[], v: number, x: number, y: number): RGBA {
  const F = rampOf(R), s = clamp(v * 4, 0, F.length - 1.001), i = Math.floor(s), f = 0.28 + 0.44 * (s - i);
  return BAYER[(((y & 3) * 4) + (x & 3))] / 16 < f ? F[i + 1] : F[i];
}

/** Перо писца: считает каждый мазок (примитив), рисует в листе героя со сдвигом к точке опоры. */
export class Pen {
  n = 0;
  constructor(readonly px: Px, readonly ox: number, readonly oy: number) {}
  dot(u: number, v: number, c: RGBA) { this.px.set(this.ox + u, this.oy + v, c); this.n++; }
  ell(u: number, v: number, rx: number, ry: number, c: RGBA | ((x: number, y: number) => RGBA)) {
    this.px.ell(this.ox + u, this.oy + v, rx, ry, c); this.n++;
  }
  line(u0: number, v0: number, u1: number, v1: number, c: RGBA) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0))));
    for (let k = 0; k <= n; k++) this.px.set(this.ox + u0 + ((u1 - u0) * k) / n, this.oy + v0 + ((v1 - v0) * k) / n, c);
    this.n++;
  }
  /** Толстая линия пером: кружки вдоль отрезка, радиус от r0 к r1, цвет по точке. */
  stroke(a: XY, b: XY, r0: number, r1: number, c: (x: number, y: number, k: number) => RGBA | null) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5));
    for (let k = 0; k <= n; k++) {
      const s = k / n, u = a[0] + (b[0] - a[0]) * s, v = a[1] + (b[1] - a[1]) * s, r = r0 + (r1 - r0) * s;
      for (let y = Math.floor(v - r - 1); y <= v + r + 1; y++) for (let x = Math.floor(u - r - 1); x <= u + r + 1; x++)
        if ((x + 0.5 - u) ** 2 + (y + 0.5 - v) ** 2 <= r * r) { const col = c(this.ox + x, this.oy + y, s); if (col) this.px.set(this.ox + x, this.oy + y, col); }
    }
    this.n++;
  }
  /** Заливка по функции на прямоугольнике (одна заливка — один примитив). */
  fill(u0: number, v0: number, u1: number, v1: number, f: (u: number, v: number, x: number, y: number) => RGBA | null) {
    for (let v = Math.floor(v0); v <= v1; v++) for (let u = Math.floor(u0); u <= u1; u++) {
      const c = f(u + 0.5, v + 0.5, this.ox + u, this.oy + v);
      if (c) this.px.set(this.ox + u, this.oy + v, c);
    }
    this.n++;
  }
}

// ---------------------------------------------------------------- раковина ----------------------------------------
/** Раковина-спираль в четыре витка: золотая лента с точками, лазурь, белая нить, киноварь; глянец сверху-слева,
 * полоса полировки по золоту (burnish — positionом от 0 до 1 по диагонали), белые штрихи-филигрань по виткам.
 * rot — поворот спирали (катится колесом), squash — сжатие по ширине (раковина видна ребром при развороте). */
export function shell(pen: Pen, P: PagePalette, cx: number, cy: number, R: number, rot: number, burnish: number, squash = 1, glint?: (x: number, y: number) => number) {
  const B = P.blue, Rd = P.red, G = P.gold, ink = P.ink;
  const sq = Math.max(0.3, squash), turns = 1.2;
  const at = (u: number, v: number) => {
    const dx = (u - cx) / sq, dy = v - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - rot;
    const w = Math.log(Math.max(1.4, r) / 1.4) * turns - a / (Math.PI * 2);
    return { dx, dy, r, w, band: ((w % 1) + 1) % 1, a };
  };
  pen.fill(cx - R * sq - 1, cy - R - 1, cx + R * sq + 1, cy + R + 1, (u, v, x, y) => {
    const s = at(u, v);
    if (s.r > R + 0.3) return null;
    if (s.r > R - 1.2) return ink;
    const light = clamp(0.55 + (-s.dx * 0.55 - s.dy * 0.8) / R * 0.6), b = s.band;
    const conv = Math.sin(Math.PI * clamp((b - 0.08) / 0.9)) * 0.35; // виток выпуклый: середина светлее
    const L = clamp(light * 0.75 + conv);
    let c: RGBA;
    if (b < 0.06) c = ink;
    else if (b < 0.2) {
      c = tone(G, 1 + L * 2.4, x, y);
      const d = Math.abs((s.dx + s.dy) / (2 * R) + 0.5 - burnish);
      if (d < 0.05) c = d < 0.02 ? G[4] : G[3];
    } else if (b < 0.56) c = tone(B, 0.4 + L * 2.6, x, y);
    else if (b < 0.6) c = mixc(tone(B, 2 + L, x, y), WHITE, 0.55);
    else c = tone(Rd, 0.5 + L * 2.5, x, y);
    if (s.r < 2.2) c = G[3];
    if (glint) { const i = glint(x, y); if (i > 0.3) c = mixc(c, P.glint, Math.round(i * 4) / 4 * 0.6); }
    return c;
  });
  // золотые точки по золотой ленте и белая филигрань по лазури и киновари — мазками
  for (let k = 0; k < 4 * 26; k++) {
    const a = (k / 26) * Math.PI * 2 + rot, whorl = Math.floor(k / 26);
    for (const [frac, kind] of [[0.13, 'dot'], [0.38, 'hatch'], [0.78, 'hatch']] as [number, string][]) {
      const w = whorl + frac + (a - rot) / (Math.PI * 2), r = 1.4 * Math.exp((w + (a - rot) / (Math.PI * 2) - (a - rot) / (Math.PI * 2)) / turns);
      const rr = 1.4 * Math.exp((whorl + frac + (k % 26) / 26) / turns);
      void r;
      if (rr < 4 || rr > R - 3) continue;
      const u = cx + Math.cos(a) * rr * sq, v = cy + Math.sin(a) * rr;
      if (kind === 'dot') { pen.dot(u, v, k % 2 ? G[3] : G[4]); continue; }
      if (k % 3 !== (frac > 0.5 ? 1 : 0)) continue;
      const len = Math.min(2.4, rr * 0.12), tx = -Math.sin(a) * sq, ty = Math.cos(a);
      const lit = clamp(0.55 + (-Math.cos(a) * 0.55 - Math.sin(a) * 0.8) * 0.6);
      pen.line(u - tx * len * 0.5, v - ty * len * 0.5, u + tx * len * 0.5, v + ty * len * 0.5,
        mixc(frac > 0.5 ? Rd[3] : B[3], WHITE, 0.35 + lit * 0.5));
    }
  }
  // мазки кисти по виткам: короткие штрихи вдоль спирали чуть светлее и темнее краски — видна рука мастера
  for (let whorl = 0; whorl < 5; whorl++)
    for (let k = 0; k < 76; k++) {
      const a0 = (k / 76) * Math.PI * 2;
      for (const [frac, ramp, lv] of [[0.3, B, 2.6], [0.46, B, 1.2], [0.72, Rd, 2.8], [0.86, Rd, 1.3]] as [number, RGBA[], number][]) {
        if ((k + whorl) % 3 === 0 && frac > 0.4 && frac < 0.8) continue;
        const rr = 1.4 * Math.exp((whorl + frac + a0 / (Math.PI * 2)) / turns);
        if (rr < 5 || rr > R - 2.5) continue;
        const a = a0 + rot, u = cx + Math.cos(a) * rr * sq, v = cy + Math.sin(a) * rr, tx = -Math.sin(a) * sq, ty = Math.cos(a);
        const lit = clamp(0.55 + (-Math.cos(a) * 0.55 - Math.sin(a) * 0.8) * 0.6);
        const F = rampOf(ramp); pen.line(u, v, u + tx * 1.6, v + ty * 1.6, F[Math.round(clamp(lv * (0.6 + lit * 0.6) * 4, 0, F.length - 1))]);
      }
    }
  // глянец — светлый серп сверху-слева, и рефлекс снизу
  for (let k = 0; k < 16; k++) { const a = -2.5 + k * 0.07; pen.dot(cx + Math.cos(a) * (R - 4) * sq, cy + Math.sin(a) * (R - 4), mixc(B[3], WHITE, 0.7)); }
  for (let k = 0; k < 10; k++) { const a = 0.9 + k * 0.08; pen.dot(cx + Math.cos(a) * (R - 3) * sq, cy + Math.sin(a) * (R - 3), mixc(Rd[1], G[2], 0.4)); }
}

// ---------------------------------------------------------------- улитка (форма 1) --------------------------------
export interface SnailPose {
  /** волна подошвы (фаза), сила волн 0…1, растяжение тела (ползёт) */
  wave: number; waves: number; stretch: number;
  /** шея: подъём 0…1 (голова к строке), вынос вперёд в px; голова: наклон */
  rise: number; reach: number; nod: number;
  /** рожки: выдвинуты 0…1 (левый — дальний, правый — ближний), качание (рад); нижние усики */
  stalkFar: number; stalkNear: number; swayFar: number; swayNear: number; feelers: number;
  /** спрятался в раковину 0…1; раковина: сдвиг, поворот спирали, наклон; полировка золота 0…1 */
  hide: number; shellDx: number; shellDy: number; shellRot: number; tilt: number; burnish: number;
  /** лицо: моргнул, улыбка (−1 хмурый … 1), рот открыт (жуёт), румянец, взгляд (−1 назад … 1 вперёд, вверх) */
  blink: number; smile: number; mouth: number; blush: number; lookX: number; lookY: number;
  /** след слизи сзади, px */
  trail: number;
}
export const snailRest: SnailPose = {
  wave: 0, waves: 0, stretch: 0, rise: 0, reach: 0, nod: 0, stalkFar: 1, stalkNear: 1, swayFar: 0, swayNear: 0, feelers: 1,
  hide: 0, shellDx: 0, shellDy: 0, shellRot: 0, tilt: 0, burnish: 0.3, blink: 0, smile: 0.6, mouth: 0, blush: 0.5, lookX: 0.6,
  lookY: 0, trail: 34,
};
const SHELL_C: XY = [-8, -40], SHELL_R = 33, TAIL = -60, NECK0: XY = [22, -10];

export interface SnailPoints { head: XY; eyeNear: XY; eyeFar: XY; mouth: XY; shell: XY; tail: XY; footL: XY; footR: XY }

export function drawSnail(pen: Pen, P: PagePalette, p: SnailPose, glint?: (x: number, y: number) => number): SnailPoints {
  const S = P.skin, ink = P.ink, hide = clamp(p.hide);
  const out = 1 - hide; // насколько тело снаружи
  // спрятавшись, нога уходит в устье целиком: хвост и перед стягиваются к раковине
  const tail = (TAIL - p.stretch * 3) * out + 4 * hide;
  const sc: XY = [SHELL_C[0] + p.shellDx, SHELL_C[1] + p.shellDy + hide * 7];
  // голова: на конце шеи; шея поднимается к строке (rise) и тянется вперёд (reach)
  const lift = p.rise * 52, fwd = 32 + p.reach + p.stretch * 2.5 + p.rise * 6;
  const head: XY = [NECK0[0] + fwd * out + 8 * hide, -14 - lift * out - 2 + hide * -4];
  const headR = 11.5 * (0.35 + 0.65 * out);
  const aperture: XY = [sc[0] + 20, sc[1] + 24];

  // след слизи — серебряная полоска с бликами, позади хвоста
  for (let k = 0; k < p.trail; k += 1) {
    const u = tail - 2 - k, a = 1 - k / Math.max(1, p.trail);
    pen.dot(u, 0, mixc(P.slime, WHITE, (k * 7) % 5 === 0 ? 0.7 : 0.1).slice(0, 3).concat([Math.round(110 + 120 * a)]) as RGBA);
    if (k % 6 === 2) pen.dot(u, -1, mixc(P.slime, WHITE, 0.8).slice(0, 3).concat([Math.round(200 * a)]) as RGBA);
  }

  // дальний рожок — за головой, темнее
  const stalk = (base: XY, ext: number, sway: number, far: boolean) => {
    const L = 27 * clamp(ext) * out, ang = -Math.PI / 2 + 0.42 + sway + p.nod * 0.5 + (far ? -0.28 : 0.1);
    const tip: XY = [base[0] + Math.cos(ang) * L, base[1] + Math.sin(ang) * L];
    if (L < 1.5) return tip;
    const mid: XY = [(base[0] + tip[0]) / 2 - Math.sin(ang) * 1.5, (base[1] + tip[1]) / 2];
    for (const [a, b, r0, r1] of [[base, mid, 2.6, 2.1], [mid, tip, 2.1, 1.7]] as [XY, XY, number, number][])
      pen.stroke(a, b, r0 + 0.8, r1 + 0.8, () => ink);
    for (const [a, b, r0, r1] of [[base, mid, 2.6, 2.1], [mid, tip, 2.1, 1.7]] as [XY, XY, number, number][])
      pen.stroke(a, b, r0, r1, (x, y) => tone(S, far ? 1 : 2.2 - (x - pen.ox - a[0]) * 0.05, x, y));
    // глаз на кончике: белок, зрачок туда, куда смотрит, блик
    const er = 4.8 * clamp(ext * 1.4);
    if (er > 1) {
      pen.ell(tip[0], tip[1], er + 0.9, er + 0.9, ink);
      if (p.blink > 0.5) { pen.ell(tip[0], tip[1], er, er, tone(S, far ? 1.5 : 2.6, 0, 0)); pen.line(tip[0] - er + 1, tip[1], tip[0] + er - 1, tip[1], ink); }
      else {
        pen.ell(tip[0], tip[1], er, er, far ? eyeWhite(P, 0.45) : eyeWhite(P, 0.9));
        pen.ell(tip[0] + p.lookX * er * 0.45, tip[1] - p.lookY * er * 0.45, er * 0.5, er * 0.6, ink);
        pen.dot(tip[0] + p.lookX * er * 0.45 - 1, tip[1] - p.lookY * er * 0.45 - 1, WHITE);
      }
    }
    return tip;
  };
  const stalkBase = (k: number): XY => [head[0] - 2 + k * 5, head[1] - headR * 0.7];
  const eyeFar = stalk(stalkBase(0), p.stalkFar, p.swayFar, true);

  // нога и тело: от хвоста до шеи, сверху бугорки кожи, по подошве — волны
  const topAt = (u: number) => {
    if (u < tail) return 1;
    const t0 = clamp((u - tail) / 26), body = 15 * Math.sin(t0 * Math.PI / 2) ** 0.8;
    return -Math.max(2.5, body * (0.7 + 0.3 * out));
  };
  const front = (NECK0[0] + 8) * out + 10 * hide;
  if (out > 0.04) pen.fill(tail - 1, -17, front, 1, (u, v, x, y) => {
    const top = topAt(u);
    if (v < top || v > 0.5) return null;
    if (v < top + 1.1 || (u < tail + 1.5 && v < 0)) return ink;
    const depth = (v - top) / Math.max(1, -top);
    // волна подошвы: тёмные полосы бегут от хвоста к голове
    const sole = v > -2.2;
    let L = 3.2 - depth * 1.9 + (u - tail) * 0.004;
    if (sole) {
      const wv = Math.sin(((u - tail) / 9 - p.wave) * Math.PI * 2);
      L = 1.2 + (wv > 0.55 ? -0.9 : 0) * p.waves;
      if (v > -0.8) return wv > 0.55 && p.waves > 0.1 ? ink : mixc(tone(S, 0.6, x, y), ink, 0.35);
    }
    // бугорки: сетка бороздок наискосок
    const g1 = ((u * 0.32 + v * 0.55) % 1 + 1) % 1, g2 = ((u * 0.32 - v * 0.55) % 1 + 1) % 1;
    if (!sole && (g1 < 0.13 || g2 < 0.13)) L -= 1.1;
    return tone(S, L, x, y);
  });
  // светлые блики бугорков — мазками
  for (let u = Math.ceil(tail + 4); u < front - 2; u += 2)
    for (let k = 0; k < 3; k++) {
      const v = topAt(u) + 2.5 + k * 3.5 + ((u * 7) % 3);
      if (v < -3) pen.dot(u + (k & 1), v, tone(S, 4 - k * 0.6 - (v - topAt(u)) * 0.05, u, k));
    }
  // шея — толстая дуга к голове
  // шея тянется дугой: середина выгибается вперёд, как у настоящей улитки, что тянется к листу
  const neckMid: XY = [(NECK0[0] + head[0]) / 2 + 4 + lift * 0.22, (NECK0[1] + head[1]) / 2 + 3 + lift * 0.08];
  if (out > 0.05) {
    for (const [a, b, r0, r1] of [[NECK0, neckMid, 10, 8.5], [neckMid, head, 8.5, headR * 0.9]] as [XY, XY, number, number][])
      pen.stroke(a, b, (r0 + 1) * out, (r1 + 1) * out, () => ink);
    for (const [a, b, r0, r1] of [[NECK0, neckMid, 10, 8.5], [neckMid, head, 8.5, headR * 0.9]] as [XY, XY, number, number][])
      pen.stroke(a, b, r0 * out, r1 * out, (x, y) => {
        const v = y - pen.oy, u = x - pen.ox;
        if (v > -0.5) return null;
        const g1 = ((u * 0.32 + v * 0.55) % 1 + 1) % 1;
        return tone(S, 2.6 - clamp((v - head[1]) / 20) * 1.4 - (g1 < 0.12 ? 1 : 0), x, y);
      });
  }
  // раковина — поверх ноги, с воротником мантии у устья
  const sh = shell(pen, P, sc[0], sc[1], SHELL_R, p.shellRot, p.burnish, 1, glint);
  void sh;
  if (out > 0.05) {
    // край мантии у устья — светлая кромка по низу раковины
    for (let k = 0; k < 12; k++) pen.dot(aperture[0] - 8 + k, aperture[1] + 2 - Math.abs(k - 6) * 0.25, tone(S, 3.6, k, 0));
  } else {
    // запечатался: устье затянуто плёнкой
    pen.ell(aperture[0] - 2, aperture[1] - 2, 6, 4, ink); pen.ell(aperture[0] - 2, aperture[1] - 2, 5, 3, mixc(P.slime, WHITE, 0.3));
  }
  // тень раковины на теле — штриховка пером
  for (let u = Math.ceil(sc[0] - 20); u < sc[0] + 22; u += 2) {
    const v = topAt(u) + 1.5;
    if (v < -3 && u > tail + 3) pen.line(u, v, u + 1.5, v + 2.5, mixc(tone(S, 0.8, u, 0), ink, 0.35));
  }
  // голова с лицом
  if (out > 0.08) {
    pen.ell(head[0], head[1], headR + 1, headR * 0.92 + 1, ink);
    pen.ell(head[0], head[1], headR, headR * 0.92, (x, y) => {
      const u = x - pen.ox - head[0], v = y - pen.oy - head[1];
      return tone(S, 2.9 - (u * -0.06 + v * 0.1) - (Math.hypot(u, v) > headR - 2 ? 0.9 : 0), x, y);
    });
    pen.ell(head[0] - 2.5, head[1] - 3.5, headR * 0.45, headR * 0.3, (x, y) => tone(S, 3.8, x, y));
    const m: XY = [head[0] + headR * 0.45, head[1] + headR * 0.35 + p.nod * 2];
    if (p.mouth > 0.2) { pen.ell(m[0], m[1], 2.2, 1.2 + p.mouth * 1.4, ink); pen.ell(m[0] + 0.4, m[1] + 0.6, 1.2, 0.6 + p.mouth * 0.6, P.red[2]); }
    else {
      const s = p.smile;
      pen.line(m[0] - 4.5, m[1] - s * 1.6, m[0] - 1, m[1] + s * 0.9, ink); pen.line(m[0] - 1, m[1] + s * 0.9, m[0] + 3.5, m[1] - s * 1.8, ink); pen.dot(m[0] + 3.5, m[1] - s * 1.8 - 1, ink);
    }
    if (p.blush > 0.1) pen.ell(head[0] + headR * 0.15, head[1] + headR * 0.3, 2.3, 1.4, mixc(tone(S, 2.4, 0, 0), P.red[3], 0.55 * p.blush));
    // нижние усики — щупают страницу
    const fl = 6 * clamp(p.feelers) * out;
    if (fl > 1) for (const [dy, dv] of [[2, 1.5], [4.5, 3]] as XY[]) {
      const b: XY = [head[0] + headR * 0.8, head[1] + dy];
      pen.line(b[0], b[1], b[0] + fl, b[1] + dv * (fl / 6) + Math.sin(p.wave * 6.28 + dy) * 0.8, tone(S, 1.2, 0, 0));
      pen.dot(b[0] + fl, b[1] + dv * (fl / 6) + Math.sin(p.wave * 6.28 + dy) * 0.8, ink);
    }
  }
  const eyeNear = stalk(stalkBase(1), p.stalkNear, p.swayNear, false);
  return {
    head, eyeNear, eyeFar, mouth: [head[0] + headR * 0.6, head[1] + headR * 0.4], shell: sc, tail: [tail, 0],
    footL: [tail + 10, 0], footR: [front - 6, 0],
  };
}

// ---------------------------------------------------------------- рыцарь (форма 2) --------------------------------
export interface KnightPose {
  /** наклон корпуса вперёд (поклон), присел, подскок (px вверх), шаг вперёд (px) */
  lean: number; crouch: number; hop: number; step: number;
  /** копьё-перо: угол от вертикали (0 — стоймя, 1.4 — наперевес), выпад вперёд px, перо в руке как перо писца (1) */
  lance: number; thrust: number; quillPen: number;
  /** щит поднят 0…1; рука с копьём к груди (салют) */
  shield: number; salute: number;
  /** глаза-рожки: выдвинуты, качание; моргнул; взгляд */
  stalks: number; sway: number; blink: number; lookX: number; lookY: number;
  /** раковина на спине: поворот спирали; полировка; шлем съехал (px) */
  shellRot: number; burnish: number; helmDy: number;
  /** копьё ещё летит в руку (px), рука тянется вдоль строки (px) и пишет (дрожь вверх-вниз) */
  lanceOff: number; handDx: number; handDy: number;
  /** доспех появляется (превращение) 0…1: 0 — голая улитка столбом, 1 — в полном доспехе */
  armor: number;
}
export const knightRest: KnightPose = {
  lean: 0, crouch: 0, hop: 0, step: 0, lance: 0.18, thrust: 0, quillPen: 0, shield: 0, salute: 0, stalks: 1, sway: 0, blink: 0,
  lookX: 0.6, lookY: 0, shellRot: 0, burnish: 0.3, helmDy: 0, armor: 1, lanceOff: 0, handDx: 0, handDy: 0,
};
export interface KnightPoints { head: XY; eyeNear: XY; eyeFar: XY; hand: XY; lanceTip: XY; shield: XY; shell: XY; footL: XY; footR: XY }

export function drawKnight(pen: Pen, P: PagePalette, p: KnightPose, glint?: (x: number, y: number) => number): KnightPoints {
  const S = P.skin, St = P.steel, Rd = P.red, G = P.gold, B = P.blue, ink = P.ink;
  const arm = clamp(p.armor);
  const up = -p.hop, cr = p.crouch * 8;
  // точки корпуса: низ, талия, плечи, шея — с наклоном вперёд (поклон) от талии
  const lean = p.lean;
  const bend = (base: XY, h: number): XY => [base[0] + Math.sin(lean * 0.9) * h, base[1] - Math.cos(lean * 0.9) * h];
  const hip: XY = [p.step, -8 + up];
  const waist: XY = [hip[0] + 1, hip[1] - 36 + cr];
  const shoulder = bend(waist, 36 - cr * 0.3), neck = bend(waist, 44 - cr * 0.3), helmC = bend(waist, 58 - cr * 0.3);
  const sc: XY = [waist[0] - 21 - Math.sin(lean) * 10, waist[1] - 18 + Math.cos(lean) * 2];
  const steel = (x: number, y: number, v: number) => {
    let c = tone(St, v, x, y);
    if (glint) { const i = glint(x, y); if (i > 0.3) c = mixc(c, i > 0.75 ? mixc(P.glint, WHITE, 0.55) : P.glint, Math.round(i * 4) / 4 * 0.5); }
    return c;
  };
  // подошва-юбка на полосе
  pen.ell(hip[0], -4, 26 + p.crouch * 3, 5.5, ink);
  pen.fill(hip[0] - 26, -9, hip[0] + 26, 0.5, (u, v, x, y) => {
    const d = ((u - hip[0]) / (25 + p.crouch * 3)) ** 2 + ((v + 4) / 4.6) ** 2;
    if (d > 1) return null;
    if (v > -1) return mixc(tone(S, 0.6, x, y), ink, 0.3);
    return tone(S, 2.6 - (v + 4) * 0.25 - Math.abs(u - hip[0]) * 0.02, x, y);
  });
  // раковина на спине (позади корпуса)
  shell(pen, P, sc[0], sc[1], 27, p.shellRot, p.burnish, 1, glint);
  // тело-столб: снизу кожа улитки, выше — сюрко (краснее) поверх кольчуги
  const body = (y: number) => {
    // полуширина по высоте: подол шире, талия уже, грудь, плечи
    const h = hip[1] - y;
    if (h < 0) return 0;
    const k = clamp(h / (hip[1] - neck[1]));
    return k < 0.45 ? 19 - k * 14 : k < 0.75 ? 12.7 + (k - 0.45) * 12 : 16.3 - (k - 0.75) * 26;
  };
  const cx = (y: number) => { const h = clamp((hip[1] - y) / (hip[1] - neck[1])); return hip[0] + (neck[0] - hip[0]) * h ** 1.6; };
  pen.fill(hip[0] - 26, neck[1] - 2, hip[0] + 30, hip[1] + 4, (u, v, x, y) => {
    const w = body(v), c0 = cx(v);
    if (w <= 0 || Math.abs(u - c0) > w + 1) return null;
    if (Math.abs(u - c0) > w) return ink;
    const s = (u - c0) / w, h = (hip[1] - v) / (hip[1] - neck[1]);
    const light = 2.4 - s * 1.2 - (s < -0.6 ? 0.8 : 0);
    if (arm < 0.5 || h < 0.08 * (1 - arm)) return tone(S, light + 0.3, x, y);
    // сюрко: красное, золотая кайма по подолу, разрез спереди показывает кольчугу
    const hem = v > hip[1] - 4;
    if (hem) return tone(G, 1.2 + (1 - s) * 1.2, x, y);
    if (h < 0.42 && Math.abs(s - 0.25) < 0.12) return (x + y) % 2 ? steel(x, y, 1.6) : steel(x, y, 0.6); // разрез: кольчуга
    let c = tone(Rd, light * 0.9 + 0.2, x, y);
    // складки сюрко — тёмные косые полосы к подолу
    if (h < 0.45 && ((u * 0.5 + h * 6) % 3 + 3) % 3 < 0.5) c = tone(Rd, light * 0.9 - 0.8, x, y);
    return c;
  });
  // белая филигрань по сюрко — штрихами
  for (let k = 0; k < 18; k++) {
    const y = hip[1] - 6 - k * 3.6, w = body(y), c0 = cx(y);
    if (w < 3) continue;
    pen.line(c0 - w * 0.55, y, c0 - w * 0.55 + 1.6, y - 1.2, mixc(Rd[3], WHITE, 0.55));
    if (k % 2) pen.line(c0 + w * 0.5, y - 1, c0 + w * 0.5 + 1, y - 2, mixc(Rd[2], WHITE, 0.4));
  }
  // пояс золотой с пряжкой
  if (arm > 0.5) {
    const y = waist[1] + 3, w = body(y), c0 = cx(y);
    pen.fill(c0 - w, y - 1.5, c0 + w, y + 1.5, (u, v, x, y2) => (Math.abs(u - c0) <= w ? tone(G, 2.6 - (u - c0) / w, x, y2) : null));
    pen.ell(c0 + w * 0.25, y, 2.2, 2.2, ink); pen.ell(c0 + w * 0.25, y, 1.4, 1.4, G[4]);
    // кольчужный ворот — кольца-точки
    pen.fill(neck[0] - 11, neck[1] - 3, neck[0] + 11, neck[1] + 6, (u, v, x, y2) => {
      const d = ((u - neck[0]) / 11) ** 2 + ((v - neck[1] - 1.5) / 5) ** 2;
      if (d > 1) return null;
      return d > 0.86 ? ink : (x + (y2 >> 1)) % 2 ? steel(x, y2, 2.4 - (u - neck[0]) * 0.08) : steel(x, y2, 0.9);
    });
  }
  // дальняя рука со щитом
  const shR = shoulder, handShield: XY = [shR[0] - 4 + p.shield * 14, shR[1] + 26 - p.shield * 16];
  const sleeve = (a: XY, b: XY, r: number) => {
    pen.stroke(a, b, r + 1, r, () => ink);
    pen.stroke(a, b, r, r - 0.6, (x, y) => (arm > 0.5 ? steel(x, y, (x + (y >> 1)) % 2 ? 2.2 : 1.1) : tone(S, 2, x, y)));
  };
  sleeve([shR[0] - 9, shR[1] + 2], [handShield[0] - 2, handShield[1] - 4], 3.4);
  // щит: каплевидный, лазурь, гербовая спираль золотом, кант
  if (arm > 0.5) {
    const [sx, sy] = handShield, sw = 13, shh = 20;
    pen.fill(sx - sw - 1, sy - shh * 0.45 - 1, sx + sw + 1, sy + shh + 1, (u, v, x, y) => {
      const k = (v - (sy - shh * 0.45)) / (shh * 1.45);
      if (k < 0 || k > 1) return null;
      const half = sw * (k < 0.35 ? 1 : Math.cos((k - 0.35) / 0.65 * Math.PI / 2) ** 0.8);
      const d = Math.abs(u - sx);
      if (d > half + 0.6) return null;
      if (d > half - 1 || k < 0.04 || k > 0.97) return ink;
      if (d > half - 2.6 || k < 0.11) return tone(G, 2.2 - (u - sx) / sw, x, y);
      return tone(B, 2.4 - (u - sx) / sw * 0.8 - k, x, y);
    });
    for (let a = 0.4; a < 11; a += 0.32) {
      const r = 0.6 + a * 0.95, u = sx + Math.cos(a + 1) * r * 0.85, v = sy + 3 + Math.sin(a + 1) * r * 0.85;
      pen.dot(u, v, a > 9 ? G[2] : G[3]);
    }
  }
  // наплечники
  for (const [dx, r] of [[-11, 6], [11, 6.5]] as XY[]) {
    const c: XY = [shoulder[0] + dx, shoulder[1] + 2];
    pen.ell(c[0], c[1], r + 1, r * 0.8 + 1, ink);
    pen.ell(c[0], c[1], r, r * 0.8, (x, y) => (arm > 0.5 ? steel(x, y, 3.2 - (x - pen.ox - c[0] + 2) * 0.22 - (y - pen.oy - c[1]) * 0.3) : tone(S, 2.4, x, y)));
    if (arm > 0.5) { pen.line(c[0] - r * 0.6, c[1] + 1, c[0] + r * 0.6, c[1] + 1, St[0]); pen.dot(c[0] - 1, c[1] - 2, St[4]); }
  }
  // шлем-ведро: прорезь для глаз, дырочки дыхания, золотой крест, сверху две дырки — сквозь них рожки
  const helm: XY = [helmC[0], helmC[1] + p.helmDy * (1 - arm) * 0 - (1 - arm) * 60];
  const helmOn = arm > 0.05;
  const stalkTip = (k: number): XY => {
    const base: XY = [neck[0] - 4 + k * 9 + Math.sin(lean) * 14, neck[1] - 24 - Math.cos(lean) * 2];
    const L = 18 * clamp(p.stalks), a = -Math.PI / 2 + (k ? 0.32 : -0.25) + p.sway * (k ? 1 : -0.7) + lean * 0.9;
    return [base[0] + Math.cos(a) * L, base[1] + Math.sin(a) * L];
  };
  const drawStalk = (k: number) => {
    const base: XY = [neck[0] - 4 + k * 9 + Math.sin(lean) * 14, neck[1] - 24 - Math.cos(lean) * 2];
    const tip = stalkTip(k);
    if (clamp(p.stalks) < 0.08) return tip;
    pen.stroke(base, tip, 3.2, 2.6, () => ink);
    pen.stroke(base, tip, 2.3, 1.8, (x, y) => tone(S, k ? 2.6 : 1.4, x, y));
    const er = 3.6;
    pen.ell(tip[0], tip[1], er + 0.9, er + 0.9, ink);
    if (p.blink > 0.5) { pen.ell(tip[0], tip[1], er, er, tone(S, 2.4, 0, 0)); pen.line(tip[0] - er + 1, tip[1], tip[0] + er - 1, tip[1], ink); }
    else {
      pen.ell(tip[0], tip[1], er, er, k ? eyeWhite(P, 0.9) : eyeWhite(P, 0.45));
      pen.ell(tip[0] + p.lookX * 1.6, tip[1] - p.lookY * 1.6, 1.8, 2.1, ink);
      pen.dot(tip[0] + p.lookX * 1.6 - 1, tip[1] - p.lookY * 1.6 - 1, WHITE);
    }
    return tip;
  };
  const eyeFar = drawStalk(0);
  // голова улитки под шлемом (видна, пока доспеха нет)
  if (!helmOn || arm < 1) {
    pen.ell(neck[0] + 3 + Math.sin(lean) * 12, neck[1] - 10, 10, 9, ink);
    pen.ell(neck[0] + 3 + Math.sin(lean) * 12, neck[1] - 10, 9, 8, (x, y) => tone(S, 2.8 - (x - pen.ox - neck[0]) * 0.05, x, y));
  }
  if (helmOn) {
    const hw = 12, hh = 27, [hx0, hy0] = [helm[0] - hw, helm[1] - hh / 2], rot = lean * 0.9;
    const local = (u: number, v: number): XY => {
      const du = u - helm[0], dv = v - helm[1];
      return [du * Math.cos(-rot) - dv * Math.sin(-rot), du * Math.sin(-rot) + dv * Math.cos(-rot)];
    };
    void hx0; void hy0;
    pen.fill(helm[0] - 22, helm[1] - 22, helm[0] + 22, helm[1] + 22, (u, v, x, y) => {
      const [a, b] = local(u, v), w = hw - (b < -hh / 2 + 4 ? (b + hh / 2 - 4) * -0.6 : 0);
      if (b < -hh / 2 || b > hh / 2 || Math.abs(a) > w) return null;
      if (Math.abs(a) > w - 1 || b < -hh / 2 + 1 || b > hh / 2 - 1) return ink;
      if (b > -3 && b < -0.5 && a > -9 && Math.abs(a - 1.5) > 0.8) return ink; // прорезь
      if (b > 5 && b < 7 && a > 1 && ((Math.floor(a) & 1) === 0)) return ink; // дыхальца
      if (Math.abs(a - 1.5) < 1.3 && (b < -3 || b > -0.5)) return tone(G, 2.6 - b * 0.03, x, y); // крест
      if (b > -0.5 && b < 0.8) return tone(G, 2.2, x, y);
      return steel(x, y, 3.3 - (a + 4) * 0.13 - (b > 8 ? 0.6 : 0));
    });
    // блики на шлеме — штрихами
    for (let k = 0; k < 5; k++) { const [a, b] = [-8 + k * 0.4, -10 + k * 3.2]; pen.dot(helm[0] + a * Math.cos(rot) - b * Math.sin(rot), helm[1] + a * Math.sin(rot) + b * Math.cos(rot), St[4]); }
  }
  const eyeNear = drawStalk(1);
  // ближняя рука с копьём-пером
  const hand: XY = [shoulder[0] + 18 + p.thrust * 0.6 - p.salute * 12 + p.handDx, shoulder[1] + 22 - p.salute * 14 + p.thrust * 0.1 + p.handDy];
  sleeve([shoulder[0] + 11, shoulder[1] + 3], [hand[0] - 2, hand[1] - 1], 3.6);
  const la = p.lance * (1 - p.quillPen) + p.quillPen * 2.4; // от вертикали; перо писца — кончиком вниз
  const dir: XY = [Math.sin(la), -Math.cos(la)];
  const len = 86 - p.quillPen * 52 - 18 * clamp((p.lance - 0.8) / 0.55) * (1 - p.quillPen); // наперевес перо держат ближе к середине
  const tip: XY = [hand[0] + dir[0] * (len + p.thrust), hand[1] + dir[1] * (len + p.thrust)];
  const butt: XY = [hand[0] - dir[0] * (24 - p.quillPen * 18), hand[1] - dir[1] * (24 - p.quillPen * 18)];
  const off: XY = [p.lanceOff, -p.lanceOff * 0.6];
  if (p.lanceOff < 120) quill(pen, P, [butt[0] + off[0], butt[1] + off[1]], [tip[0] + off[0], tip[1] + off[1]], p.quillPen);
  // латная рукавица поверх древка
  pen.ell(hand[0], hand[1], 3.8, 3.4, ink);
  pen.ell(hand[0], hand[1], 3, 2.6, (x, y) => (arm > 0.5 ? steel(x, y, 3 - (y - pen.oy - hand[1])) : tone(S, 2.6, x, y)));
  return {
    head: helm, eyeNear, eyeFar, hand, lanceTip: tip, shield: handShield, shell: sc, footL: [hip[0] - 14, 0], footR: [hip[0] + 14, 0],
  };
}

/** Гусиное перо: очин (кончик) с прорезью, ствол, опахало из бородок — мазками. pen=1: пишет (кончик чернильный). */
export function quill(pen: Pen, P: PagePalette, butt: XY, tip: XY, writing = 0) {
  const ink = P.ink, L = Math.hypot(tip[0] - butt[0], tip[1] - butt[1]);
  if (L < 2) return;
  const d: XY = [(tip[0] - butt[0]) / L, (tip[1] - butt[1]) / L], n: XY = [-d[1], d[0]];
  const at = (s: number): XY => [butt[0] + d[0] * L * s, butt[1] + d[1] * L * s];
  // опахало: от 8 до 78 % длины, бородки косо назад, ширина растёт к середине
  const vane0 = 0.06, vane1 = 0.72, white = mixc(P.steel[3], WHITE, 0.2), shade = mixc(P.steel[1], P.ink, 0.25);
  for (let k = 0; k <= 46; k++) {
    const s = vane0 + (vane1 - vane0) * (k / 46), base = at(s);
    const w = 6.5 * Math.sin(Math.PI * Math.min(1, (k / 46) * 1.1)) ** 0.7;
    for (const side of [1, -1]) {
      const ww = side > 0 ? w : w * 0.65;
      const e: XY = [base[0] + n[0] * ww * side - d[0] * ww * 0.6, base[1] + n[1] * ww * side - d[1] * ww * 0.6];
      pen.line(base[0], base[1], e[0], e[1], k % 3 === 0 ? shade : side > 0 ? white : mixc(white, shade, 0.5));
      pen.dot(e[0], e[1], k % 3 === 0 ? P.page[3] : ink);
    }
  }
  // ствол и очин
  pen.stroke(butt, [tip[0] - d[0] * 3, tip[1] - d[1] * 3], 1.6, 1.2, () => ink);
  pen.stroke(butt, [tip[0] - d[0] * 3, tip[1] - d[1] * 3], 0.9, 0.6, (x, y) => tone(P.fur, 2.8, x, y));
  const nib = at(0.94);
  pen.line(nib[0], nib[1], tip[0], tip[1], writing > 0.5 ? P.wet === ink ? ink : ink : ink);
  pen.dot(tip[0], tip[1], writing > 0.5 ? P.text : ink);
}

// ---------------------------------------------------------------- заяц с топором (трюк рыцаря) --------------------
export interface HareState { x: number; hop: number; axe: number; axeFly: number; scared: number; face: number }
/** Заяц-рыцарь с полей рукописей: в рост рыцаря, в красной котте с золотым поясом, с боевым топором. */
export function drawHare(pen: Pen, P: PagePalette, h: HareState) {
  const F = P.fur, ink = P.ink, s = 2, f = h.face, base = -h.hop;
  const U = (u: number) => h.x + u * s * f, V = (v: number) => base + v * s;
  const furAt = (lv: number) => (x: number, y: number) => tone(F, lv - ((x - pen.ox - h.x) * f) * 0.012, x, y);
  // задние лапы, тело, котта, грудка
  for (const [u, w] of [[-5, 6], [5, 6]] as XY[]) { pen.ell(U(u), V(-2), w * s + 1, 2.4 * s + 1, ink); pen.ell(U(u), V(-2.2), w * s, 2.4 * s - 0.4, furAt(2.4)); }
  pen.ell(U(0), V(-15), 9 * s + 1, 13 * s + 1, ink); pen.ell(U(0), V(-15), 9 * s, 13 * s, furAt(2.1));
  pen.fill(h.x - 10 * s, V(-22), h.x + 10 * s, V(-6), (u, v, x, y) => {
    const dx = (u - h.x) / (9 * s), dy = (v - V(-15)) / (13 * s);
    if (dx * dx + dy * dy > 0.94) return null;
    if (v > V(-8)) return tone(P.gold, 2.4 - dx * f, x, y);
    return tone(P.red, 2.2 - dx * f * 0.9, x, y);
  });
  pen.ell(U(3), V(-17), 3.2 * s, 5 * s, furAt(3.2)); // грудка
  pen.ell(U(-9), V(-9), 3 * s, 3 * s, ink); pen.ell(U(-9), V(-9), 3 * s - 1, 3 * s - 1, furAt(3.4)); // хвостик
  // голова, уши (одно заломлено), глаз, нос, усы
  pen.ell(U(4), V(-31), 7 * s + 1, 6.3 * s + 1, ink); pen.ell(U(4), V(-31), 7 * s, 6.3 * s, furAt(2.5));
  for (const [u0, ang, len] of [[3, -0.15 - h.scared * 0.25, 17], [6, 0.12 - h.scared * 0.5, 15]] as [number, number, number][]) {
    const b: XY = [U(u0), V(-36)], m: XY = [U(u0 + Math.sin(ang) * len * 0.55), V(-36 - Math.cos(ang) * len * 0.55)];
    const bendA = u0 > 4 ? ang - 1.1 : ang; // второе ухо заломлено назад
    const e: XY = [m[0] + Math.sin(bendA) * len * 0.5 * s * f, m[1] - Math.cos(bendA) * len * 0.5 * s];
    for (const [a, c] of [[b, m], [m, e]] as [XY, XY][]) { pen.stroke(a, c, 2.6 * s + 0.8, 2 * s + 0.8, () => ink); pen.stroke(a, c, 2.6 * s, 2 * s, furAt(2.6)); }
    pen.stroke(b, m, 1.1 * s, 0.8 * s, () => mixc(F[3], P.red[3], 0.55));
  }
  pen.ell(U(7.5), V(-32.5), 1.6 * s, 1.8 * s, ink); pen.dot(U(7.2), V(-33.6), WHITE);
  if (h.scared > 0.5) pen.ell(U(7.5), V(-32.5), 2.2 * s, 2.4 * s, ink), pen.ell(U(7.5), V(-32.5), 1.4 * s, 1.6 * s, WHITE), pen.dot(U(7.5), V(-32.5), ink);
  pen.ell(U(10.6), V(-29.6), 1.2 * s, 1 * s, P.red[2]);
  for (const dv of [-1, 1]) pen.line(U(10.5), V(-28.5 + dv * 0.3), U(15), V(-28.5 + dv * 1.6), F[3]);
  if (h.scared > 0.5) pen.ell(U(9), V(-26.5), 1.2 * s, 1.5 * s, ink);
  // топор: древко и лезвие; axe — замах (0 опущен … 1 над головой); выбитый топор летит отдельно
  if (h.axeFly <= 0) {
    const hand: XY = [U(7), V(-19)], a = -0.35 - h.axe * 1.9;
    const end: XY = [hand[0] + Math.cos(a) * 22 * s * f, hand[1] + Math.sin(a) * 22 * s];
    handle(pen, P, hand, end);
    axeHead(pen, P, end, a, f, s);
    pen.ell(hand[0], hand[1], 2.4 * s, 2.4 * s, ink); pen.ell(hand[0], hand[1], 2.4 * s - 1, 2.4 * s - 1, furAt(3));
  }
}
export function handle(pen: Pen, P: PagePalette, a: XY, b: XY) {
  pen.stroke(a, b, 2.2, 2.2, () => P.ink); pen.stroke(a, b, 1.3, 1.3, (x, y) => tone(P.fur, 1.2 + ((x + y) % 5 === 0 ? -0.6 : 0), x, y));
}
export function axeHead(pen: Pen, P: PagePalette, at: XY, a: number, f: number, s = 2) {
  // лезвие-полумесяц поперёк древка, обух назад
  const d: XY = [Math.cos(a) * f, Math.sin(a)], n: XY = [-d[1], d[0]];
  pen.fill(at[0] - 9 * s, at[1] - 9 * s, at[0] + 9 * s, at[1] + 9 * s, (u, v, x, y) => {
    const du = u - at[0], dv = v - at[1], along = du * d[0] + dv * d[1], across = du * n[0] + dv * n[1];
    const blade = across > -2 * s && across < 7 * s && Math.abs(along) < 2 * s + Math.max(0, across) * 0.65;
    const back = across < -1 && across > -3.5 * s && Math.abs(along) < 1.4 * s;
    if (!blade && !back) return null;
    const edge = across > 7 * s - 1.4 || Math.abs(along) > 2 * s + Math.max(0, across) * 0.65 - 1.1 || (back && (across < -3.5 * s + 1.1 || Math.abs(along) > 1.4 * s - 1));
    if (edge) return across > 7 * s - 2.6 && blade ? P.steel[4] : P.ink;
    return tone(P.steel, 3.2 - across * 0.12 - along * 0.08, x, y);
  });
}

// ---------------------------------------------------------------- рука писца с пером (трюк улитки) ----------------
/** Рука монаха в рукаве рясы сверху, держит перо; tip — куда упирается кончик. */
export function scribeHand(pen: Pen, P: PagePalette, tip: XY, sleeveFrom: XY) {
  const F = P.fur, ink = P.ink;
  const wrist: XY = [tip[0] - 14, tip[1] - 26];
  pen.stroke(sleeveFrom, wrist, 11, 8, () => ink);
  pen.stroke(sleeveFrom, wrist, 10, 7, (x, y) => tone(F, 1.2 + ((x + y) % 7 === 0 ? -0.6 : 0) + (x - pen.ox - wrist[0]) * 0.02, x, y));
  pen.ell(wrist[0] + 3, wrist[1] + 5, 6, 5, ink); pen.ell(wrist[0] + 3, wrist[1] + 5, 5, 4, (x, y) => tone(F, 3, x, y));
  for (let k = 0; k < 3; k++) pen.ell(wrist[0] + 7 + k * 1.5, wrist[1] + 8 + k * 2, 2, 1.6, (x, y) => tone(F, 2.6, x, y));
  quill(pen, P, [wrist[0] - 16, wrist[1] - 26], tip, 1);
}
