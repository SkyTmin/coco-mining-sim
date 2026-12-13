// «Техники» — удар кулаком: блик контакта, звон кулака, брызги песка, кавитационный пузырь
// (линза), схлопывание (точка → слабая вспышка → ударная волна-линза), пузырьки и муть.
// Физика — Patek, Korff, Caldwell (Nature 2004): перед кулаком вода закипает, пузырь пара
// схлопывается — второй удар, вспышка и щелчок. Пузырь пара в воде — рассеивающая линза:
// внутри видно уменьшенное, по кромке — серебро полного внутреннего отражения.
//
// Кадры. Пузырь живёт от кадра контакта (hit) до кадра схлопывания (collapse) — счёт по
// кадрам действия (evFrame из track.ts), поэтому в обычном ударе это ровно 1 кадр пузыря и
// следующий — вспышка (как у живого рака: 0,4 мс), а в рапиде — те же события, растянутые на
// 21 кадр. Всё, что уже отделилось от удара (волна, пузырьки, песок), идёт по времени мира
// S.wt и само замедляется в рапиде. Эталон контакта в два слоя — f14 hourfx (звезда контакта
// 1 кадр, звон дугами) и f12 iciclefall (волна, осколки).

import { ACTS, BODY } from '../engine/acts';
import type { Px } from '../engine/px';
import { type Pt, type Scene, toScreen } from '../engine/state';
import { evFrame, frameOf } from '../engine/track';
import { SEA } from '../palette';
import { BUB, CE, FLASH, GRAIN, TAU, bayer, bead, eIn, eOut, grab, hz, k01, mix, murk, put, ring, sample, stepA, waterFly } from './kit';
import { M, type Rec, whenReset } from './memo';

/** Какой кулак ближе к точке — тот и бьёт. */
export function strikingClub(S: Scene, x: number, y: number): Pt {
  const a = S.pts.clubL;
  const b = S.pts.clubR;
  if (!a) return b;
  if (!b) return a;
  return Math.hypot(a.x - x, a.y - y) <= Math.hypot(b.x - x, b.y - y) ? a : b;
}

/** Точка контакта: кулак в кадр удара, если он у цели; иначе сама цель. */
export function contactOf(S: Scene, r: Rec): void {
  if (r.cx !== undefined) return;
  const [tx, ty] = toScreen(r.e.x, r.e.y, r.e.z ?? BODY.reachZ);
  const c = strikingClub(S, tx, ty);
  const near = c && Math.hypot(c.x - tx, c.y - ty) < 12;
  r.cx = near ? c.x : tx;
  r.cy = near ? c.y : ty;
}

/** Пара «удар → схлопывание» текущего действия (если есть). */
function pairOf(S: Scene): { th: number; tc: number; p: number } | null {
  const ev = ACTS[S.act.name].ev ?? [];
  const h = ev.find((e) => e.type === 'hit');
  const c = ev.find((e) => e.type === 'collapse' && h && e.t > h.t);
  return h && c ? { th: h.t, tc: c.t, p: c.power ?? 1 } : null;
}

// ---- Пузырь ----------------------------------------------------------------------------

/**
 * Пузырь пара — плотный шар: тёмный край (свет уходит вбок — полное внутреннее отражение),
 * внутри линза (уменьшенный сдвинутый фон), светлое ядро в три ступени, блик-отражение
 * сверху-слева и серп света изнутри у нижне-правого края. Без сглаживания.
 */
const BUB_DARK: [number, number, number] = [10, 44, 58];
function bubble(px: Px, cx: number, cy: number, Rm: number, rad: (th: number) => number, shine = 1): void {
  if (Rm < 0.8) return;
  const g = grab(px, cx - Rm * 2.2, cy - Rm * 2.2, cx + Rm * 2.2, cy + Rm * 2.2);
  const x0 = Math.floor(cx - Rm - 2);
  const x1 = Math.ceil(cx + Rm + 2);
  const y0 = Math.floor(cy - Rm - 2);
  const y1 = Math.ceil(cy + Rm + 2);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      const R = rad(th);
      const dl = d > 0 ? (dx * 0.6 + dy * 0.8) / d : 0;
      if (d > R) {
        // Тень снаружи снизу-справа — шар отделён от воды.
        if (d <= R + 1 && R > 1.5 && dl > 0.1) px.mul(x, y, 0.74, 0.8, 0.88);
        continue;
      }
      // Линза: фон внутри уменьшен и сдвинут (рассеивающая линза пара в воде).
      const s = sample(g, cx + dx * 1.8, cy + dy * 1.8);
      let c: number[];
      const q = d / Math.max(1, R);
      if (d > R - 1.3) {
        // Тёмный край: сверху-слева чуть светлее (там свет), снизу-справа — плотный.
        c = mix(s, BUB_DARK, dl < -0.3 ? 0.55 : 0.8);
      } else if (d > R - 2.4 && R > 3) {
        // Вторая ступень: серебро внутри края снизу-справа (свет, собранный шаром), сбоку — бирюза.
        c = dl > 0.25 ? mix(s, BUB.rim, 0.6 * shine) : dl > -0.4 ? mix(s, BUB.rimDim, 0.35) : mix(s, BUB_DARK, 0.25);
      } else {
        // Ядро светлее к середине — три ступени.
        c = q < 0.35 ? mix(s, BUB.rim, 0.5 * shine) : q < 0.62 ? mix(s, BUB.rim, 0.3 * shine) : mix(s, BUB.rimDim, 0.14);
      }
      put(px, x, y, c);
    }
  // Блик-отражение: окошко сверху-слева (2×2 белое у крупных) и дужка; пиксель снизу-справа.
  const Rh = rad(-2.3);
  if (Rh >= 2.2) {
    const hx = Math.round(cx + Math.cos(-2.3) * Rh * 0.5);
    const hy = Math.round(cy + Math.sin(-2.3) * Rh * 0.5);
    px.set(hx, hy, BUB.hi, shine);
    if (Rh >= 4.5) {
      px.set(hx + 1, hy, BUB.hi, shine);
      px.set(hx, hy + 1, BUB.hi, shine);
      px.set(hx + 1, hy + 1, BUB.rim, shine * 0.67);
      px.set(hx + 2, hy - 1, BUB.rim, shine * 0.67);
      px.set(hx - 1, hy + 2, BUB.rim, shine * 0.67);
    }
    const Rr = rad(0.85);
    if (Rr >= 4) px.set(Math.round(cx + Math.cos(0.85) * Rr * 0.55), Math.round(cy + Math.sin(0.85) * Rr * 0.55), BUB.hi, 0.67 * shine);
  }
}

/** Пузырь пара перед кулаком в рапиде и в 1–2 кадра смаза обычного удара: «вода натягивается». */
function preBubble(px: Px, S: Scene, f: number, fh: number, p: number): void {
  const d = S.act.data;
  if (d.tx === undefined || d.ty === undefined) return;
  const [tx, ty] = toScreen(d.tx, d.ty, BODY.reachZ);
  const slow = S.act.name === 'slowmo';
  // Рапид: кулак идёт к цели 1,2 → 2,6 — пар нарастает с разгоном кулака. Обычный удар: 2 кадра.
  const k = slow ? eIn(k01((S.act.t - 1.35) / (2.6 - 1.35))) : k01((f - (fh - 3)) / 3);
  if (k <= 0.02) return;
  const c = strikingClub(S, tx, ty);
  if (!c) return;
  let ux = tx - c.x;
  let uy = ty - c.y;
  const L = Math.hypot(ux, uy);
  if (L < 0.5) {
    ux = Math.cos(S.hero.yaw);
    uy = Math.sin(S.hero.yaw) * 0.5;
  }
  const n = Math.hypot(ux, uy) || 1;
  ux /= n;
  uy /= n;
  // Плоская шапка пара на ударной поверхности: поперёк хода шире, вдоль — тоньше.
  const along = 0.8 + 1.8 * k * p;
  const across = 1.4 + 4.6 * k * p;
  const cx = c.x + ux * (along + 0.5);
  const cy = c.y + uy * (along + 0.5);
  const axis = Math.atan2(uy, ux);
  // Кромка дрожит: свой шум на каждый кадр действия.
  const jit = (th: number) => (hz(f, Math.floor(((th + Math.PI) / TAU) * 10), 5) - 0.5) * (slow ? 0.9 : 0.5);
  const rad = (th: number) => {
    const a = th - axis;
    return 1 / Math.sqrt((Math.cos(a) / along) ** 2 + (Math.sin(a) / across) ** 2) + jit(th);
  };
  bubble(px, cx, cy, Math.max(along, across) + 1, rad, 0.85);
}

/**
 * Пузырь удара: рождается у пятки кулака МЕЖДУ кулаком и раковиной — сначала плоская линза,
 * зажатая поверхностями (вдоль удара тонкая, поперёк длинная), растёт, мнётся, к кадру
 * схлопывания сжимается в бусину. Назад, к голове и глазам, не заходит: центр сдвигается вперёд,
 * пока задняя кромка не отойдёт от глаз. u = 0…1 — доля пути к схлопыванию.
 */
function strikeBubble(px: Px, S: Scene, r: Rec, u: number, p: number, f: number): void {
  if (r.cx === undefined || r.cy === undefined) return;
  const size = u < 0.6 ? 0.5 + 0.5 * eOut(u / 0.6) : 1 - eIn((u - 0.6) / 0.4) * 0.88;
  // Ось удара: от героя к цели (удар в профиль — почти горизонталь).
  const d = S.act.data;
  const [tx, ty] = d.tx !== undefined && d.ty !== undefined ? toScreen(d.tx, d.ty, BODY.reachZ) : [r.cx, r.cy];
  const club = strikingClub(S, tx, ty);
  let ux = Math.cos(S.hero.yaw);
  let uy = Math.sin(S.hero.yaw) * 0.5;
  const n = Math.hypot(ux, uy) || 1;
  ux /= n;
  uy /= n;
  // Сначала сплющен поверхностями, потом круглеет (к середине жизни — почти овал 3:5).
  const swell = 0.5 + 0.5 * eOut(Math.min(1, u / 0.55));
  const a = Math.max(1.2, (1.4 + 6.4 * p) * size * swell);
  const b = Math.max(1.4, (2.6 + 7.2 * p) * size);
  const hx = club && Math.hypot(club.x - r.cx, club.y - r.cy) < 14 ? club.x : r.cx;
  const hy = club && Math.hypot(club.x - r.cx, club.y - r.cy) < 14 ? club.y : r.cy;
  let cx = hx + ux * (a * 0.8 + 0.8);
  let cy = hy + uy * (a * 0.8 + 0.8);
  // Глаза и голова — позади задней кромки с запасом.
  for (const E of [S.pts.eyeL, S.pts.eyeR, S.pts.head]) {
    if (!E) continue;
    const vx = cx - E.x;
    const vy = cy - E.y;
    const al = vx * ux + vy * uy;
    const lat = Math.abs(vx * -uy + vy * ux);
    if (lat < b + 5) {
      const need = a + 5 - al;
      if (need > 0) {
        cx += ux * need;
        cy += uy * need;
      }
    }
  }
  const axis = Math.atan2(uy, ux);
  const wob = (th: number) => 1 + 0.09 * (1 - u * 0.5) * Math.sin(3 * th + u * 9 + r.seed) + 0.06 * Math.cos(2 * th - u * 13);
  const jit = (th: number) => (hz(f, Math.floor(((th + Math.PI) / TAU) * 10), 6) - 0.5) * 0.4;
  const rad = (th: number) => {
    const q = th - axis;
    return (1 / Math.sqrt((Math.cos(q) / a) ** 2 + (Math.sin(q) / b) ** 2)) * wob(th) + jit(th);
  };
  bubble(px, cx, cy, Math.max(a, b) * 1.15 + 1, rad, 1);
  (r as Rec & { bx?: number; by?: number }).bx = cx;
  (r as Rec & { bx?: number; by?: number }).by = cy;
}

// ---- Ударная волна-линза -----------------------------------------------------------------

/**
 * Кольцо искажения: пиксели уже нарисованной картины в кольце сдвигаются наружу (гребень
 * волны сжимает воду — светлее на фронте, разрежение за ним — темнее, ступенями). Обход — по
 * строкам, только по ширине кольца (не весь кадр).
 */
export function wave(px: Px, cx: number, cy: number, r: number, w: number, amp: number, tone: number): void {
  if (r < 1 || (amp < 0.5 && tone <= 0)) return;
  const ro = r + w;
  const ri = Math.max(0, r - w);
  const g = grab(px, cx - ro - amp - 2, cy - ro - amp - 2, cx + ro + amp + 2, cy + ro + amp + 2);
  const y0 = Math.max(0, Math.floor(cy - ro));
  const y1 = Math.min(px.h - 1, Math.ceil(cy + ro));
  const lightC = SEA.caustic;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const xo = Math.sqrt(Math.max(0, ro * ro - dy * dy));
    const xi = ri * ri - dy * dy > 0 ? Math.sqrt(ri * ri - dy * dy) : -1;
    const spans: [number, number][] = xi < 0 ? [[cx - xo, cx + xo]] : [[cx - xo, cx - xi], [cx + xi, cx + xo]];
    for (const [a, b] of spans)
      for (let x = Math.max(0, Math.floor(a)); x <= Math.min(px.w - 1, Math.ceil(b)); x++) {
        const dx = x + 0.5 - cx;
        const d = Math.hypot(dx, dy);
        const s = (d - r) / w;
        if (s < -1 || s > 1) continue;
        const bump = Math.cos((s * Math.PI) / 2);
        const sh = amp * bump;
        const k = d > 0 ? (d - sh) / d : 1;
        const c = sample(g, cx + dx * k, cy + dy * k);
        let o: number[] = c;
        if (tone > 0) {
          const th = bayer(x, y);
          // Гребень — светлая нитка (сжатая вода собирает свет), за ним — разрежение, темнее.
          if (s > 0 && s < 0.4 && (tone > 0.5 || tone * 2 > th)) o = mix(c, lightC, tone > 0.5 ? 0.34 : 0.22);
          else if (s < -0.3 && s > -0.8 && (tone > 0.5 || tone * 2 > th)) o = [c[0] * 0.86, c[1] * 0.9, c[2] * 0.97];
        }
        put(px, x, y, o);
      }
  }
}

/** Радиус волны схлопывания и её доля силы. */
export function shockR(p: number, age: number): { r: number; R: number; a: number } {
  const R = 18 + 105 * p * p;
  const r = R * (1 - Math.exp(-age / 0.045));
  return { r, R, a: 1 - k01(r / R) };
}

// ---- Слой воды ---------------------------------------------------------------------------

export function strikeAbove(px: Px, S: Scene): void {
  for (const r of M.recs) if (r.e.type === 'hit' && r.cx === undefined) contactOf(S, r);
  const f = frameOf(S.act.t);
  const pr = pairOf(S);
  const hitNow = M.recs.find((r) => r.e.type === 'hit' && r.actN === S.act.n);
  const colNow = M.recs.find((r) => r.e.type === 'collapse' && r.actN === S.act.n);
  // Пузырь: до контакта — шапка пара у кулака; от контакта до схлопывания — пузырь удара.
  if (pr) {
    // Кадр контакта — где событие на самом деле пришло (мозг может прислать его кадром позже).
    const fh = hitNow ? hitNow.f : evFrame(pr.th);
    const fc = Math.max(fh + 1, evFrame(pr.tc));
    if (!hitNow && f < fh) preBubble(px, S, f, fh, pr.p);
    // Если схлопывание запаздывает на кадр (мозг шлёт его кадром позже расписания), пузырь
    // держится сжатой бусиной до его прихода, а не пропадает раньше вспышки.
    if (hitNow && !colNow && f >= fh && f < fc + 3) {
      const span = Math.max(1, fc - fh);
      strikeBubble(px, S, hitNow, Math.min((f - fh) / span, (span - 0.4) / span), pr.p, f);
    }
  }

  for (const r of M.recs) {
    const e = r.e;
    const age = S.wt - e.wt;
    if (age < 0) continue;
    const p = e.power ?? 0.5;
    if (e.type === 'hit') {
      if (r.cx === undefined || r.cy === undefined) continue;
      // Брызги песка из-под цели: зёрна взлетают в воду и медленно садятся.
      const n = 5 + Math.round(10 * p);
      for (let i = 0; i < n; i++) {
        const t = age - 0.01 * hz(r.seed, i, 1);
        if (t < 0) continue;
        const th = (e.dir ?? 0) + (hz(r.seed, i, 2) - 0.5) * 3.6;
        const fl = waterFly(t, 14 + 34 * p * hz(r.seed, i, 3), 18 + 30 * p * hz(r.seed, i, 4), 1, 4.5, 70);
        if (fl.down) continue;
        const x = r.gx + Math.cos(th) * fl.d;
        const y = r.gy + Math.sin(th) * fl.d * 0.5 - fl.z * CE;
        px.set(x, y, GRAIN[i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 3]);
      }
      // Блик контакта: ровно кадр события — короткий крест света, не круг.
      if (S.T - e.T < 1 / 48) {
        const L = p >= 0.8 ? 3 : p >= 0.5 ? 2 : 1;
        const x = Math.round(r.cx);
        const y = Math.round(r.cy);
        for (let q = 1; q <= L; q++) {
          const c = q === L ? BUB.rimDim : BUB.rim;
          px.set(x + q, y, c);
          px.set(x - q, y, c);
          px.set(x, y - q, c);
          px.set(x, y + q, c);
        }
        if (L >= 2) for (const [ox, oy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) px.set(x + ox, y + oy, BUB.rimDim, 0.67);
        px.set(x, y, BUB.hi);
      }
      // Кулак звенит: тонкие дуги от кулака назад, расходятся и гаснут.
      // В рапиде не звенит: время стоит — смотрим пузырь (неподвижные дуги читались бы значком).
      const ringLife = 0.12;
      if (age < ringLife && age > 0 && r.act !== 'slowmo') {
        const c = strikingClub(S, r.cx, r.cy);
        if (c) {
          const back = Math.atan2(c.y - r.cy, c.x - r.cx);
          const dir = Math.hypot(c.x - r.cx, c.y - r.cy) > 1.5 ? back : Math.atan2(-Math.sin(S.hero.yaw) * 0.5, -Math.cos(S.hero.yaw));
          const arcs = p >= 0.5 ? 2 : 1;
          for (let w = 0; w < arcs; w++) {
            const k = k01((age - w * 0.03) / (ringLife - w * 0.03));
            if (k <= 0 || k >= 1) continue;
            const rr = 2.5 + (5 + 4 * p) * eOut(k);
            const a = stepA(0.95 * (1 - k));
            ring(px, c.x, c.y, rr, 1, w ? BUB.rimDim : BUB.rim, a, (ang, i) => Math.abs(Math.atan2(Math.sin(ang - dir), Math.cos(ang - dir))) < 1.0 && i % 3 !== 2);
          }
        }
      }
    } else if (e.type === 'collapse') {
      const hit = M.recs.find((h) => h.e.type === 'hit' && h.actN === r.actN && h.e.T <= e.T) as (Rec & { bx?: number; by?: number }) | undefined;
      const cx = hit?.bx ?? hit?.cx ?? r.gx;
      const cy = hit?.by ?? hit?.cy ?? r.gy - 4;
      // Венчик: в момент схлопывания пар рвётся на мелкие пузырьки — кольцом наружу, потом
      // они всплывают вместе с остальными.
      if (age >= 0) {
        const nc = 16;
        const t = age;
        const life = 1.8;
        if (t < life) {
          const rr = 1.5 + (5 + 6 * p) * eOut(k01(t / 0.035));
          const creep = r.act === 'slowmo' ? Math.min(9, 6 * (S.T - e.T)) : 0;
          for (let i = 0; i < nc; i++) {
            const an = (i / nc) * TAU + (hz(r.seed, i, 51) - 0.5) * 0.35;
            const rk = rr * (0.85 + 0.3 * hz(r.seed, i, 52));
            const vz = 8 + 10 * hz(r.seed, i, 53);
            const x = cx + Math.cos(an) * rk + Math.sin(t * 6 + i) * 0.6 * k01(t / 0.2);
            const y = cy + Math.sin(an) * rk * 0.85 - vz * t - 3 * t * t - creep;
            bead(px, x, y, i % 4 === 0 ? 2 : 1, t > life * 0.75 ? 0.67 : 1);
          }
        }
      }
      // Ударная волна-линза.
      const sw = shockR(p, age);
      // В рапиде кадр увеличен вдвое (stage.ts closeUp) — кольцо тоньше и мягче, чтобы не было толстой трубы.
      const slowW = r.act === 'slowmo';
      if (sw.a > 0.04) wave(px, cx, cy, sw.r, slowW ? 1.6 + sw.r * 0.02 : 3 + sw.r * 0.035, (slowW ? 0.8 + 1.2 * p : 1.2 + 1.8 * p) * sw.a, sw.a * 1.2);
      // За волной — облачко пузырьков: всплывают, качаясь, течение сносит.
      const nb = 10 + Math.round(14 * p);
      for (let i = 0; i < nb; i++) {
        const t = age - 0.004 - 0.02 * hz(r.seed, i, 1);
        if (t < 0) continue;
        const life = 1.4 + 1.2 * hz(r.seed, i, 2);
        if (t > life) continue;
        const a0 = hz(r.seed, i, 3) * TAU;
        const d0 = (2 + 5 * p) * Math.sqrt(hz(r.seed, i, 4)) * (0.4 + 0.6 * eOut(k01(t / 0.05)));
        const vz = 10 + 16 * hz(r.seed, i, 5);
        const x = cx + Math.cos(a0) * d0 + Math.sin(t * 7 + i) * 0.9 + 4 * t;
        // В рапиде облачко всё же ползёт вверх — медленно (до 9 px за окно), время почти стоит.
        const creep = r.act === 'slowmo' ? Math.min(9, (5 + 4 * hz(r.seed, i, 7)) * (S.T - e.T)) : 0;
        const y = cy + Math.sin(a0) * d0 * 0.8 - vz * t - 4 * t * t - creep;
        const big = hz(r.seed, i, 6) < 0.3;
        const fade = t > life * 0.75 ? 0.67 : 1;
        px.set(x, y, BUB.rim, fade);
        if (big) {
          px.set(x + 1, y, BUB.rimDim, fade);
          px.set(x, y + 1, BUB.shade, 0.6 * fade);
          px.set(x + 1, y + 1, BUB.shade, 0.5 * fade);
        }
      }
      // Муть со дна: волна сдула песок у цели.
      // Клубки мелкие и разлетаются в стороны — пыль, а не ком поверх расколотой раковины.
      murk(px, r.seed, age, r.gx, r.gy, { n: 3 + Math.round(3 * p), v: [12, 26], r: [1, 1.8 + 1.6 * p], rise: 4 + 3 * p, life: 1.5, a: 0.6, cur: 3, delay: 0.03 });
    }
  }
}

/** Слабая вспышка схлопывания (после цвета мира): тёплая белизна ≤ 32 %, ступенями. */
export function strikeLight(px: Px, S: Scene): void {
  for (const r of M.recs) {
    if (r.e.type !== 'collapse') continue;
    const age = S.wt - r.e.wt;
    const now = S.T - r.e.T < 1 / 48;
    const life = 0.012;
    if (!now && age > life) continue;
    const k = now ? 1 : 1 - age / life;
    const p = r.e.power ?? 0.6;
    const hit = M.recs.find((h) => h.e.type === 'hit' && h.actN === r.actN && h.e.T <= r.e.T) as (Rec & { bx?: number; by?: number }) | undefined;
    const cx = hit?.bx ?? hit?.cx ?? r.gx;
    const cy = hit?.by ?? hit?.cy ?? r.gy - 4;
    // Точка схлопывания — белый кадр: в кадр события ядро 3×3 белое с лучами, следующий — 1 px.
    if (now) {
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) px.set(cx + ox, cy + oy, [255, 255, 255, 255]);
      for (let q = 2; q <= 3; q++) {
        const c: [number, number, number, number] = q === 2 ? [236, 252, 255, 255] : [200, 240, 248, 255];
        px.set(cx + q, cy, c);
        px.set(cx - q, cy, c);
        px.set(cx, cy + q, c);
        px.set(cx, cy - q, c);
      }
    } else if (S.T - r.e.T < 2 / 24 + 1e-6) px.set(cx, cy, [255, 255, 255, 255]);
    const R3 = (6 + 10 * p) * (0.7 + 0.3 * k);
    for (let y = Math.floor(cy - R3); y <= cy + R3; y++)
      for (let x = Math.floor(cx - R3); x <= cx + R3; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R3;
        if (d > 1) continue;
        const a = d < 0.3 ? 0.32 : d < 0.6 ? 0.19 : 0.09;
        if (a > 0) px.add(x, y, FLASH, a * k);
      }
  }
}
