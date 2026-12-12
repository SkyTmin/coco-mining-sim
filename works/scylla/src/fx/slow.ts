// «Техники» — рапид (slowmo): ВРЕМЯ СТОИТ. Взвод кулака взбил у дна песок и муть, кулак на
// подходе срывает с кромки пузырьки воздуха — всё это висит в воде, пока время мира почти
// стоит (S.ts = 0,05), волна схлопывания проходит сквозь взвесь и толкает её, а после выхода
// из окна (5,2 с) песок оседает и пузырьки всплывают в обычном темпе.
//
// Время частиц — время мира S.wt от их рождения. Рождение задано временем тела (S.act.t):
// время мира в момент t тела — интеграл масштаба времени по окну рапида (acts.ts), так что
// взвесь не зависит от того, какие кадры рисовались (детерминизм).

import { ACTS } from '../engine/acts';
import type { Px } from '../engine/px';
import { type Scene, toScreen } from '../engine/state';
import { BUB, CE, GRAIN, hz, murk } from './kit';
import { M, whenReset } from './memo';
import { shockR, strikingClub } from './strike';

const CUR = 4;

interface Trail {
  x: number;
  y: number;
  t: number;
}

interface SlowSt {
  /** Время мира в начале действия. */
  w0: number;
  /** Земля перед героем и под целью (экран) — откуда взвод поднимает песок. */
  gx0: number;
  gy0: number;
  tx: number;
  ty: number;
  trail: Trail[];
}

const st = new Map<number, SlowSt>();
whenReset(() => st.clear());

/** Время мира, прошедшее за первые t секунд действия рапида (интеграл масштаба времени). */
function W(t: number): number {
  const sl = ACTS.slowmo.slow!;
  const [t0, t1, t2, t3] = sl.t;
  const k = sl.k;
  // Масштаб линейно 1 → k на [t0,t1], k на [t1,t2], k → 1 на [t2,t3].
  const ramp = (a: number, b: number, s0: number, s1: number, x: number) => {
    const u = Math.max(0, Math.min(x, b) - a);
    const L = b - a;
    return u * s0 + ((s1 - s0) * u * u) / (2 * L);
  };
  let w = Math.min(t, t0);
  if (t > t0) w += ramp(t0, t1, 1, k, t);
  if (t > t1) w += (Math.min(t, t2) - t1) * k;
  if (t > t2) w += ramp(t2, t3, k, 1, t);
  if (t > t3) w += t - t3;
  return w;
}

function stateOf(S: Scene): SlowSt | null {
  if (S.act.name !== 'slowmo') {
    // Действие сменилось — взвесь ещё доживает своё (рисуем из последнего состояния).
    return null;
  }
  let s = st.get(S.act.n);
  if (!s) {
    const d = S.act.data;
    const [tx, ty] = d.tx !== undefined && d.ty !== undefined ? toScreen(d.tx, d.ty, 0) : [S.pts.center.x + 30, S.pts.center.y + 10];
    // Песок взводом поднимается перед головой: от кулаков (в покое) до цели и чуть за неё.
    const c = strikingClub(S, tx, ty) ?? S.pts.center;
    s = { w0: S.wt - W(S.act.t), gx0: c.x, gy0: c.y + c.z * CE, tx, ty, trail: [] };
    st.set(S.act.n, s);
    for (const k of st.keys()) if (k < S.act.n - 3) st.delete(k);
  }
  return s;
}

/** Сдвиг точки волной схлопывания: фронт прошёл — точку отбросило наружу (до 3 px). */
function pushOf(S: Scene, n: number, x: number, y: number): [number, number] {
  const col = M.recs.find((r) => r.e.type === 'collapse' && r.actN === n);
  if (!col) return [x, y];
  const hit = M.recs.find((h) => h.e.type === 'hit' && h.actN === n) as { bx?: number; by?: number } | undefined;
  const cx = hit?.bx ?? col.gx;
  const cy = hit?.by ?? col.gy - 4;
  const age = S.wt - col.e.wt;
  if (age < 0) return [x, y];
  const r = shockR(col.e.power ?? 1, age).r;
  const dx = x - cx;
  const dy = y - cy;
  const d = Math.hypot(dx, dy) || 1;
  if (r <= d - 2) return [x, y];
  const k = 3 * (1 - Math.exp(-(r - d + 2) / 5)) * Math.max(0.3, 1 - d / 140);
  return [x + (dx / d) * k, y + (dy / d) * k];
}

/** Пузырёк воздуха: 1 px — точка кромки; 2 — комок с тенью; 3 — полое колечко (сквозь видно). */
function bead(px: Px, x: number, y: number, sz: number, a: number): void {
  x = Math.round(x);
  y = Math.round(y);
  if (sz <= 1) {
    px.set(x, y, BUB.rim, a);
    return;
  }
  if (sz === 2) {
    px.set(x, y, BUB.hi, a);
    px.set(x + 1, y, BUB.rim, a);
    px.set(x, y + 1, BUB.rimDim, a);
    px.set(x + 1, y + 1, BUB.shade, 0.67 * a);
    return;
  }
  px.set(x, y - 1, BUB.rim, a);
  px.set(x - 1, y, BUB.rim, a);
  px.set(x - 1, y - 1, BUB.hi, 0.67 * a);
  px.set(x + 1, y, BUB.rimDim, a);
  px.set(x, y + 1, BUB.rimDim, a);
  px.set(x + 1, y + 1, BUB.shade, 0.67 * a);
}

/** Взвесь рапида: песчинки и муть от взвода, пузырьки с кулака. Слой воды, до пузыря удара. */
export function slowAbove(px: Px, S: Scene): void {
  const s = stateOf(S);
  if (s) {
    // Кулак на подходе: каждый кадр, где он сдвинулся, — пузырьки с кромки (время тела 1,3…2,6).
    const t = S.act.t;
    if (t >= 1.3 && t <= 2.62) {
      const c = strikingClub(S, s.tx, s.ty);
      const last = s.trail[s.trail.length - 1];
      // Только впереди глаз: пузырьки на лице читались бы сором на голове.
      const E = S.pts.eyeR ?? S.pts.eyeL;
      const ahead = !E || (c && (c.x - E.x) * Math.cos(S.hero.yaw) + (c.y - E.y) * Math.sin(S.hero.yaw) > 2);
      if (c && ahead && (!last || Math.hypot(last.x - c.x, last.y - c.y) >= 1.5)) s.trail.push({ x: c.x, y: c.y, t });
    }
  }
  for (const [n, q] of st) {
    const seed = n * 7.13 + 3.1;
    const now = S.wt - q.w0;
    if (now > 14) continue;
    // 1. Песок, взбитый взводом у дна: зёрна поднимаются и застывают на полпути.
    for (let i = 0; i < 72; i++) {
      const tb = 0.3 + 0.8 * hz(seed, i, 1);
      const tau = now - W(tb);
      if (tau < 0) continue;
      const u = 0.1 + hz(seed, i, 2) * 1.2;
      const gx = q.gx0 + (q.tx - q.gx0) * u + (hz(seed, i, 3) - 0.5) * 18;
      const gy = q.gy0 + (q.ty - q.gy0) * u + (hz(seed, i, 4) - 0.5) * 9;
      const H = 5 + 24 * hz(seed, i, 5) ** 1.4;
      const D = (hz(seed, i, 6) - 0.5) * 14;
      const up = 1 - Math.exp(-tau / 0.28);
      const z = H * up - 2.6 * Math.max(0, tau - 0.7);
      if (z < 0 || tau > 7) continue;
      let x = gx + D * up + CUR * tau + Math.sin(tau * 2.1 + i) * 0.7;
      let y = gy - z * CE;
      [x, y] = pushOf(S, n, x, y);
      const a = tau > 5.5 ? 0.67 : 1;
      // Зерно над песком: свет сверху, фиолетовая тень снизу — иначе песок на песке не виден.
      if (i % 3 === 0) {
        px.set(x, y, GRAIN[3], a);
        px.set(x + 1, y, GRAIN[2], a);
        px.set(x, y + 1, GRAIN[0], 0.67 * a);
        px.set(x + 1, y + 1, GRAIN[1], a);
      } else {
        px.set(x, y, GRAIN[3], a);
        px.set(x, y + 1, GRAIN[0], 0.67 * a);
      }
    }
    // 2. Муть от взвода: клубы прижаты ко дну, застыли недорастя.
    for (let i = 0; i < 10; i++) {
      const tb = 0.35 + 0.6 * hz(seed, i, 11);
      const tau = now - W(tb);
      if (tau < 0) continue;
      const u = 0.2 + hz(seed, i, 12) * 0.95;
      const [x, y] = pushOf(S, n, q.gx0 + (q.tx - q.gx0) * u + (hz(seed, i, 13) - 0.5) * 14, q.gy0 + (q.ty - q.gy0) * u + 1);
      murk(px, seed + i * 3.7, tau, x, y, { n: 1, v: [4, 12], r: [2, 4.5], rise: 6, riseT: 0.6, life: 4.5, a: 0.67, cur: CUR });
    }
    // 3. Пузырьки с кромки кулака: висят, после окна всплывают, качаясь.
    q.trail.forEach((p, j) => {
      const tau = now - W(p.t);
      if (tau < 0) return;
      for (let m = 0; m < 4; m++) {
        if (hz(j, m, 21 + n) < 0.25) continue;
        const side = m === 1 ? 0 : m === 0 || m === 3 ? -1 : 1;
        const off = side * (2 + 4 * hz(j, m, 22)) + (hz(j, m, 23) - 0.5) * 2;
        const vz = 7 + 9 * hz(j, m, 24);
        const lift = vz * tau + 2 * tau * tau;
        if (lift > 120) continue;
        let x = p.x - 2 + (hz(j, m, 25) - 0.5) * 3 + Math.sin(tau * 5 + j) * 0.8 * Math.min(1, tau * 4) + CUR * 0.5 * tau;
        let y = p.y + off - lift;
        [x, y] = pushOf(S, n, x, y);
        const h = hz(j, m, 26);
        bead(px, x, y, h < 0.12 ? 3 : h < 0.4 ? 2 : 1, 1);
      }
    });
  }
}
