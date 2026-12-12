// «Техники» — слой света (7), после цвета мира: ночь и облик «его глазами» его не
// перекрашивают. Здесь — только то, что светит от события: вспышка схлопывания (strike.ts),
// искры планктона, который вспыхивает, когда воду тронули (ночью и в сумерках:
// динофлагелляты светятся от толчка воды), и тряска кадра по силе удара (вся картина
// сдвигается на 1–2 пикс, затухая) — по правилу эталона «тряска по силе», только doorBurst и
// сильный hit.

import type { Px } from '../engine/px';
import type { Scene } from '../engine/state';
import { NIGHT } from '../palette';
import { CAM_SE } from '../engine/state';
import { TAU, hz } from './kit';
import { M } from './memo';

/**
 * Какие события толкают воду (и сколько). Толчки у норы, песок и камни светит Мир
 * (world/light.ts, своё облако искр) — у Техник только удар и схлопывание, чтобы искры
 * не ложились вдвое.
 */
const STIR: Partial<Record<string, number>> = {
  hit: 0.6,
  collapse: 1,
};

/**
 * Искры планктона: отдельные точки по 1 px, неяркие (≤ 45 % ночью), каждая вспыхивает на
 * 0,1–0,3 с — россыпь по краю тронутой воды, а не ком. Точки не складываются друг на друга.
 */
function plankton(px: Px, S: Scene): void {
  const dark = 1 - S.day;
  if (dark < 0.15) return;
  const used = new Set<number>();
  for (const r of M.recs) {
    const stir = STIR[r.e.type];
    if (!stir) continue;
    const age = S.wt - r.e.wt;
    if (age < 0 || age > 1.4) continue;
    const p = (r.e.power ?? 0.6) * stir;
    const n = Math.round(4 + 12 * p);
    const R0 = 5 + 6 * p;
    const R1 = 10 + 22 * p;
    const sx = r.e.sx ?? r.gx;
    const sy = r.e.sy ?? r.gy - 3;
    for (let i = 0; i < n; i++) {
      const t0 = 0.9 * hz(r.seed, i, 41) ** 1.5;
      const life = 0.1 + 0.2 * hz(r.seed, i, 43);
      const t = age - t0;
      if (t < 0 || t > life) continue;
      const th = hz(r.seed, i, 44) * TAU;
      const d = R0 + (R1 - R0) * hz(r.seed, i, 42);
      const x = Math.round(sx + Math.cos(th) * d + 3 * age);
      const y = Math.round(sy + Math.sin(th) * d * (0.4 + CAM_SE * 0.6) - 3 * hz(r.seed, i, 45) * age);
      const key = y * 512 + x;
      if (used.has(key)) continue;
      used.add(key);
      const k = t / life;
      const a = dark * (k < 0.4 ? 0.45 : 0.25);
      px.add(x, y, NIGHT.plankton, a);
    }
  }
}

/** Тряска: сдвиг всей картины, кадры от события по настоящему времени (в рапиде — без неё). */
function shakeOf(S: Scene): [number, number] {
  let dx = 0;
  let dy = 0;
  for (const r of M.recs) {
    const t = r.e.type;
    const p = r.e.power ?? 0;
    let A = 0;
    let F = 0;
    if (t === 'doorBurst') {
      A = 2;
      F = 4;
    } else if (t === 'hit' && p >= 0.8 && r.act !== 'slowmo') {
      A = p >= 0.95 ? 2 : 1;
      F = p >= 0.95 ? 3 : 2;
    } else continue;
    const f = Math.floor((S.T - r.e.T) * 24 + 1e-6);
    if (f < 0 || f >= F) continue;
    const a = Math.max(1, Math.round(A * (1 - f / F)));
    const sy = f % 2 === 0 ? 1 : -1;
    dy += sy * a;
    if (f === 1) dx += hz(r.seed, 1, 47) < 0.5 ? -1 : 1;
  }
  return [Math.max(-2, Math.min(2, dx)), Math.max(-2, Math.min(2, dy))];
}

let shBuf = new Uint8ClampedArray(0);
function shift(px: Px, dx: number, dy: number): void {
  const d = px.data;
  if (shBuf.length !== d.length) shBuf = new Uint8ClampedArray(d.length);
  shBuf.set(d);
  const w = px.w;
  const h = px.h;
  for (let y = 0; y < h; y++) {
    const sy = Math.min(h - 1, Math.max(0, y - dy));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(w - 1, Math.max(0, x - dx));
      const s = (sy * w + sx) * 4;
      const j = (y * w + x) * 4;
      d[j] = shBuf[s];
      d[j + 1] = shBuf[s + 1];
      d[j + 2] = shBuf[s + 2];
      d[j + 3] = 255;
    }
  }
}

export function lightLayer(px: Px, S: Scene): void {
  plankton(px, S);
  const [dx, dy] = shakeOf(S);
  if (dx || dy) shift(px, dx, dy);
}
