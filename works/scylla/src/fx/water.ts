// «Техники» — слой воды (4): всё, что отделилось от действий героя и летит или висит в воде:
// осколки раковин, крошки еды, струя песка из норы и муть, облачка песка, облако вышибленной
// затворки, завихрение у входа, подпрыгнувший песок от удара изнутри, возмущение воды
// угрожающей стойкой, рябь перехода «его глазами». В воде всё тонет медленно (сопротивление
// и малая тяжесть — waterFly), течение сносит вправо. Эталон: chips/fly f14 958–1040,
// shards f12 834 (полёт с вращением и тенью на полу), dust f14 1042.

import type { Px } from '../engine/px';
import { CAM_SE, DOOR, type Scene, toScreen } from '../engine/state';
import { SEA } from '../palette';
import { CE, FLESH, GRAIN, MURK, TAU, chipImg, eOut, grab, hz, k01, murk, put, sample, shardPal, waterFly } from './kit';
import { addFresh, addSlow, lay, later } from './floor';
import { M, type Rec } from './memo';
import { wave } from './strike';

/** Течение у дна, пикс/с (сносит муть и крошки вправо). */
const CUR = 4;

// ---- Осколки раковины --------------------------------------------------------------

interface ShardP {
  th: number;
  v: number;
  vz: number;
  sz: number;
  spin: number;
}
/** Куски раковины: 7 крупных клиньев (4/3/3/3/2/2/2 px) и 5 крошек — отдельные, не клякса. */
const SIZES = [4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1];
const shardOf = (r: Rec, i: number): ShardP => {
  const h = (c: number) => hz(r.seed, i, c);
  const sz = SIZES[i];
  return {
    // Разлёт веером от героя по ходу удара (крупные — ближе к оси, мелочь — шире), вверх дугой.
    th: (r.e.dir ?? 0) + ((i + h(1)) / SIZES.length - 0.5) * (sz >= 3 ? 2.6 : 3.8),
    v: (sz >= 3 ? 30 : 40) + 46 * h(2),
    vz: 22 + 30 * h(3),
    sz,
    spin: 6 + 9 * h(5),
  };
};
const SHARD_K = 2.0;
const SHARD_G = 40;
const SHARDS = SIZES.length;

/** Крошки еды: тонут ещё медленнее, течение уносит. */
const CRUMB_K = 3;
const CRUMB_G = 13;

/** Зёрна выброшенного песка. */
const GRAINS = 30;

/** Запланировать, что ляжет на песок (осколки, крошки, выброшенный песок). */
export function schedule(S: Scene, r: Rec): void {
  const e = r.e;
  if (e.type === 'crack') {
    const pal = shardPal(e.kind);
    for (let i = 0; i < SHARDS; i++) {
      const s = shardOf(r, i);
      const fl = waterFly(30, s.v, s.vz, e.z ?? 4, SHARD_K, SHARD_G);
      const x = r.gx + Math.cos(s.th) * fl.d + CUR * 0.3 * fl.tl;
      const y = r.gy + Math.sin(s.th) * fl.d * CAM_SE;
      later(e.wt + fl.tl, () =>
        lay({ x: Math.round(x), y: Math.round(y), sz: s.sz, f: Math.floor(fl.tl * s.spin + i) & 7, pal, T0: S.T, bury: 120 + 140 * hz(r.seed, i, 8) }),
      );
    }
  } else if (e.type === 'crumbs') {
    const [x0, y0g] = [e.sx ?? r.gx, r.gy];
    for (let i = 0; i < 7; i++) {
      if (hz(r.seed, i, 9) < 0.5) continue;
      const fl = waterFly(30, 4 + 10 * hz(r.seed, i, 2), 2 + 8 * hz(r.seed, i, 3), Math.max(2, e.z ?? 8), CRUMB_K, CRUMB_G);
      const th = hz(r.seed, i, 1) * TAU;
      const x = x0 + Math.cos(th) * fl.d + CUR * fl.tl;
      const y = y0g + Math.sin(th) * fl.d * CAM_SE;
      later(e.wt + fl.tl, () => lay({ x: Math.round(x), y: Math.round(y), sz: 1, f: i, pal: i & 1 ? FLESH : shardPal('snail'), T0: S.T, bury: 3 + 4 * hz(r.seed, i, 4) }));
    }
  } else if (e.type === 'sandThrow') {
    const p = e.power ?? 0.7;
    for (let i = 0; i < GRAINS; i++) {
      const g = grainOf(r, i, p);
      const fl = waterFly(30, g.v, g.vz, g.z0, 3.2, 60);
      const x = g.ox + Math.cos(g.th) * fl.d + CUR * 0.5 * fl.tl;
      const y = g.oy + Math.sin(g.th) * fl.d * CAM_SE;
      later(e.wt + fl.tl, () => {
        // Комок лёг: свежий песок пятном и чуть выше рельеф.
        for (let q = 0; q < 3; q++) {
          const ox = Math.round((hz(r.seed, i * 3 + q, 5) - 0.5) * 3);
          const oy = Math.round((hz(r.seed, i * 3 + q, 6) - 0.5) * 2);
          addFresh(x + ox, y + oy, 0.45 + 0.25 * p);
        }
        addSlow(x, y, 0.4);
      });
    }
  }
}


/**
 * Откуда летит песок: из ногочелюстей (точка рта в кадр события); песок под ней — по высоте
 * точки. Рот ещё под песком (в норе) — песок вылетает из входа.
 */
function jetFrom(r: Rec): { ox: number; oy: number; z0: number } {
  const e = r.e;
  if (e.sx === undefined || e.sy === undefined) return { ox: r.gx, oy: r.gy, z0: 3 };
  const z = e.z ?? 0;
  return { ox: e.sx, oy: e.sy + z * CE, z0: Math.max(1.5, z) };
}

/** Зерно струи песка: вперёд по взгляду героя веером, вверх дугой. */
function grainOf(r: Rec, i: number, p: number) {
  const h = (c: number) => hz(r.seed, i, c);
  return {
    ...jetFrom(r),
    th: (r.e.dir ?? 0) + (h(1) - 0.5) * 1.1,
    v: (50 + 60 * h(2)) * (0.6 + 0.6 * p),
    vz: 18 + 26 * h(3),
    c: h(4) < 0.3 ? 3 : h(4) < 0.75 ? 2 : 1,
  };
}

// ---- Рисунок -----------------------------------------------------------------------

function shardsFly(px: Px, S: Scene, r: Rec, age: number): void {
  const pal = shardPal(r.e.kind);
  for (let i = 0; i < SHARDS; i++) {
    const s = shardOf(r, i);
    const fl = waterFly(age, s.v, s.vz, r.e.z ?? 4, SHARD_K, SHARD_G);
    if (fl.down) continue;
    const gx = r.gx + Math.cos(s.th) * fl.d + CUR * 0.3 * age;
    const gy = r.gy + Math.sin(s.th) * fl.d * CAM_SE;
    // Тень под летящим осколком на песке: низко — тёмная и по размеру куска, высоко — бледная точка.
    const sh = fl.z < 10 ? [0.7, 0.62, 0.86] : fl.z < 26 ? [0.82, 0.76, 0.92] : null;
    if (sh) {
      const w = fl.z < 10 ? Math.max(1, s.sz - 1) : 1;
      for (let q = -Math.floor(w / 2); q < Math.ceil(w / 2) + (w === 1 ? 0 : 0); q++) px.mul(Math.round(gx) + q, Math.round(gy) + 1, sh[0], sh[1], sh[2]);
    }
    const im = chipImg(s.sz, Math.floor(age * s.spin + i) & 7, pal);
    px.blit(im, Math.round(gx - im.w / 2), Math.round(gy - fl.z * CE - im.h / 2));
  }
  void S;
}

function crumbsFly(px: Px, r: Rec, age: number): void {
  const x0 = r.e.sx ?? r.gx;
  for (let i = 0; i < 7; i++) {
    const t = age - 0.08 * hz(r.seed, i, 7);
    if (t < 0) continue;
    const th = hz(r.seed, i, 1) * TAU;
    const fl = waterFly(t, 4 + 10 * hz(r.seed, i, 2), 2 + 8 * hz(r.seed, i, 3), Math.max(2, r.e.z ?? 8), CRUMB_K, CRUMB_G);
    if (fl.down) continue;
    const x = Math.round(x0 + Math.cos(th) * fl.d + CUR * t + Math.sin(t * 4 + i) * 0.6);
    const y = Math.round(r.gy + Math.sin(th) * fl.d * CAM_SE - fl.z * CE);
    // Мякоть — розовая с тенью снизу; осколок перламутра — светлый.
    if (i % 3 === 2) {
      const sp = shardPal('snail');
      px.set(x, y, sp[3]);
      px.set(x + 1, y, sp[2]);
    } else {
      px.set(x, y, FLESH[3]);
      px.set(x, y + 1, FLESH[1]);
      if (hz(r.seed, i, 8) < 0.5) px.set(x + 1, y, FLESH[2]);
    }
  }
}

function sandJet(px: Px, r: Rec, age: number): void {
  const p = r.e.power ?? 0.7;
  for (let i = 0; i < GRAINS; i++) {
    const g = grainOf(r, i, p);
    const t = age - 0.12 * hz(r.seed, i, 7);
    if (t < 0) continue;
    const fl = waterFly(t, g.v, g.vz, g.z0, 3.2, 60);
    if (fl.down) continue;
    const x = Math.round(g.ox + Math.cos(g.th) * fl.d + CUR * 0.5 * t);
    const y = Math.round(g.oy + Math.sin(g.th) * fl.d * CAM_SE - fl.z * CE);
    // Комок: свет сверху, фиолетовая тень снизу — читается и на песке, и на воде.
    px.set(x, y, GRAIN[g.c === 1 ? 2 : 3]);
    px.set(x, y + 1, GRAIN[1]);
    if (i % 3 === 0) {
      px.set(x + 1, y, GRAIN[2]);
      px.set(x + 1, y + 1, GRAIN[0], 0.67);
    }
  }
  // Муть по ходу струи: раздувается и оседает 1–2 с, течение сносит.
  const o = jetFrom(r);
  murk(px, r.seed, age, o.ox, o.oy - o.z0 * CE, { n: 8, ang: r.e.dir ?? 0, spread: 0.45, v: [10, 50 * p], r: [1.5, 4.5], rise: 5, life: 1.9, a: 0.6, cur: CUR, delay: 0.3 });
}

/** Раковина/камень шлёпнулись на песок: песчинки прыснули низко в стороны, кольцо мути
 *  прижато к дну (вода гасит подъём), оседает за ~1,3 с. */
function landSplash(px: Px, r: Rec, age: number, m: number): void {
  const n = Math.round(9 * m);
  for (let i = 0; i < n; i++) {
    const t = age - 0.02 * hz(r.seed, i, 7);
    if (t < 0) continue;
    const th = (i / n + 0.3 * hz(r.seed, i, 1)) * TAU;
    const fl = waterFly(t, (14 + 16 * hz(r.seed, i, 2)) * m, 10 + 14 * hz(r.seed, i, 3), 0, 3.4, 60);
    if (fl.down) continue;
    const x = Math.round(r.gx + Math.cos(th) * (2 + fl.d) + CUR * 0.4 * t);
    const y = Math.round(r.gy + Math.sin(th) * (1 + fl.d) * CAM_SE - fl.z * CE);
    px.set(x, y, GRAIN[2 + (i & 1)]);
    px.set(x, y + 1, GRAIN[1], 0.67);
  }
  murk(px, r.seed, age, r.gx, r.gy, { n: Math.round(7 * m), v: [8, 20 * m], r: [1.5, 2 + 2.5 * m], rise: 4, riseT: 0.4, life: 1.4, a: 0.8, cur: CUR, delay: 0.03 });
}

/** Облако вышибленной затворки: рвётся вверх из норы, оседает 3–4 с; взвесь держится дольше. */
function burstCloud(px: Px, r: Rec, age: number): void {
  const [dx, dy] = toScreen(DOOR.x, DOOR.y);
  // Комья песка разлетаются из пролома и падают обратно.
  for (let i = 0; i < 26; i++) {
    const t = age - 0.03 * hz(r.seed, i, 7);
    if (t < 0) continue;
    const th = hz(r.seed, i, 1) * TAU;
    const fl = waterFly(t, 18 + 30 * hz(r.seed, i, 2), 30 + 40 * hz(r.seed, i, 3), 1, 3.4, 70);
    if (fl.down) continue;
    const R0 = DOOR.r * 0.7 * hz(r.seed, i, 4);
    const x = dx + Math.cos(th) * (R0 + fl.d);
    const y = dy + Math.sin(th) * (R0 + fl.d) * CAM_SE - fl.z * CE;
    px.set(x, y, GRAIN[1 + (i % 3)]);
    if (i % 3 === 0) px.set(x, y + 1, GRAIN[1]);
  }
  // Облако песка — зерно, а не клубы: сотни песчинок рвутся вверх из пролома, плотно у
  // земли и редеют кверху (мало быстрых), тормозятся водой и оседают за ~1,5 с.
  const N = 320;
  for (let i = 0; i < N; i++) {
    const t = age - 0.12 * hz(r.seed, i, 61) ** 2;
    if (t < 0) continue;
    const th = hz(r.seed, i, 62) * TAU;
    const hv = hz(r.seed, i, 63);
    const fl = waterFly(t, 6 + 30 * hv * hv, 22 + 120 * hz(r.seed, i, 64) ** 1.7, 1, 3.2, 85);
    if (fl.down) continue;
    const R0 = DOOR.r * 0.7 * Math.sqrt(hz(r.seed, i, 65));
    const x = Math.round(dx + Math.cos(th) * (R0 + fl.d) + CUR * 0.6 * t);
    const y = Math.round(dy + Math.sin(th) * (R0 + fl.d) * CAM_SE - fl.z * CE);
    // Песчинка — свет над тенью (иначе песок на песке не виден). Низ облака плотнее и темнее,
    // верх и край — светлые редкие зёрна.
    const hi = fl.z > 18 ? 3 : fl.z > 7 ? (i % 2 ? 3 : 2) : 2;
    px.set(x, y, GRAIN[hi]);
    px.set(x, y + 1, GRAIN[fl.z > 18 ? 1 : 0], fl.z > 18 ? 0.67 : 1);
  }
  // Низ облака — плотная пыль у самого входа (клубки прижаты, оседают за 1,5 с).
  murk(px, r.seed + 5, age, dx, dy, { n: 9, v: [6, 22], r: [2.5, 6], rise: 9, riseT: 0.35, sink: 0.6, life: 1.6, a: 0.85, cur: CUR, delay: 0.08 });
  // Кольцо мути наружу по песку.
  murk(px, r.seed + 7, age, dx, dy, { n: 8, v: [18, 34], r: [2, 5], rise: 3, riseT: 0.4, life: 1.8, a: 0.8, cur: CUR });
  // Отдельные песчинки по краю ещё держатся в воде и садятся (до 3 с).
  for (let i = 0; i < 22; i++) {
    const t = age - 0.5 - 0.6 * hz(r.seed, i, 11);
    if (t < 0) continue;
    const life = 2 + 1.2 * hz(r.seed, i, 12);
    if (t > life) continue;
    const th = hz(r.seed, i, 13) * TAU;
    const R = 10 + 24 * Math.sqrt(hz(r.seed, i, 14));
    const z = 8 + 30 * hz(r.seed, i, 15) - 12 * t;
    if (z < 0) continue;
    const x = dx + Math.cos(th) * R + CUR * t + Math.sin(t * 1.3 + i) * 1.2;
    const y = dy + Math.sin(th) * R * CAM_SE - z * CE;
    px.set(x, y, GRAIN[3]);
    px.set(x, y + 1, GRAIN[0], 0.67);
  }
}

/** Удар изнутри: из щелей затворки — облачка; песок у входа подпрыгивает на кадр-два. */
function thudAbove(px: Px, S: Scene, r: Rec, age: number): void {
  const [dx, dy] = toScreen(DOOR.x, DOOR.y);
  const p = r.e.power ?? 0.5;
  // Подскок: кольцо вокруг входа (с камнями затворки) — вверх на 1–2 пикс, 2 кадра.
  // Затворка вздрагивает: подскок по кадрам — сильный толчок 2,2,1, слабый 1,1 (потом осела).
  const fr = Math.floor((S.T - r.e.T) * 24 + 1e-6);
  const seq = p >= 0.55 ? [2, 2, 1] : [1, 1];
  if (fr >= 0 && fr < seq.length) {
    const up = seq[fr];
    const R = DOOR.r + 10;
    const g = grab(px, dx - R - 1, dy - R * CAM_SE - 3, dx + R + 1, dy + R * CAM_SE + 3);
    for (let y = Math.floor(dy - R * CAM_SE - 2); y <= dy + R * CAM_SE + 1; y++)
      for (let x = Math.floor(dx - R); x <= dx + R; x++) {
        const u = (x + 0.5 - dx) / R;
        const v = (y + 0.5 - dy) / (R * CAM_SE);
        const d = u * u + v * v;
        if (d > 1) continue;
        const s = d > 0.75 ? Math.min(1, up) : up;
        put(px, x, y, sample(g, x, y + s));
      }
  }
  // Облачка из щелей: между камнями затворки (или по кругу входа, если камней не видно).
  const seal = S.world.seal;
  const gaps: [number, number][] = [];
  if (seal.length >= 2) {
    const sorted = [...seal].sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < sorted.length; i++) gaps.push(toScreen((sorted[i].x + sorted[i + 1].x) / 2, (sorted[i].y + sorted[i + 1].y) / 2));
    gaps.push(toScreen(sorted[0].x - 4, sorted[0].y), toScreen(sorted[sorted.length - 1].x + 4, sorted[sorted.length - 1].y));
  } else for (let k = 0; k < 3; k++) gaps.push([dx + (k - 1) * DOOR.r * 0.7, dy - 1]);
  gaps.forEach(([x, y], k) => {
    // Из щели бьёт пыль: клубки вверх и песчинки фонтанчиком (свет сверху, тень снизу).
    murk(px, r.seed + k * 3.1, age, x, y - 1, { n: 3, ang: -Math.PI / 2, spread: 1.2, v: [3, 8], r: [1.5, 3 + 2 * p], rise: 10 + 10 * p, riseT: 0.35, life: 1.4, a: 0.85, cur: CUR });
    for (let i = 0; i < 4; i++) {
      const t = age - 0.02 * hz(r.seed + k, i, 31);
      if (t < 0) continue;
      const th = (hz(r.seed + k, i, 32) - 0.5) * Math.PI;
      const fl = waterFly(t, 3 + 7 * hz(r.seed + k, i, 33), (24 + 22 * hz(r.seed + k, i, 34)) * (0.6 + 0.6 * p), 1, 4, 60);
      if (fl.down) continue;
      const gx = Math.round(x + Math.cos(th) * fl.d + CUR * 0.4 * t);
      const gy = Math.round(y - 1 + Math.sin(th) * fl.d * CAM_SE - fl.z * CE);
      px.set(gx, gy, GRAIN[3]);
      px.set(gx, gy + 1, GRAIN[0], 0.67);
    }
  });
}

/** Завихрение у входа: рывок хвоста закрутил воду — песок кругом, вверх, и тает. */
function swirl(px: Px, r: Rec, age: number): void {
  if (age > 1.5) return;
  const [dx, dy] = toScreen(DOOR.x, DOOR.y);
  for (let i = 0; i < 30; i++) {
    const t = age - 0.12 * hz(r.seed, i, 1);
    if (t < 0) continue;
    const k = t / 1.4;
    if (k >= 1) continue;
    const pos = (tt: number): [number, number] => {
      const th = hz(r.seed, i, 2) * TAU + (8 / 2.2) * (1 - Math.exp(-2.2 * tt));
      const R = DOOR.r * (0.7 + 0.7 * hz(r.seed, i, 3)) + 7 * tt;
      const z = (2 + 16 * hz(r.seed, i, 4)) * eOut(k01(tt / 1.2));
      return [dx + Math.cos(th) * R, dy + Math.sin(th) * R * CAM_SE - z * CE];
    };
    const [x, y] = pos(t);
    const [bx, by] = pos(Math.max(0, t - 0.05));
    const c = GRAIN[1 + (i % 3)];
    if (k < 0.7 || hz(r.seed, i, 5) < 1 - (k - 0.7) / 0.3) {
      px.line(bx, by, x, y, c);
    }
  }
}

/** Рябь перехода облика: волнистая полоса пробегает по воде сверху вниз (не вспышка). */
/**
 * Переход облика: от героя по воде один раз расходится тонкое кольцо ряби — пиксели картины
 * сдвигаются на 1 px, гребень чуть светлее. Без полос и без вспышки.
 */
function visionRipple(px: Px, S: Scene, age: number): void {
  const dur = 0.9;
  if (age > dur) return;
  const k = age / dur;
  const c = S.pts.head ?? S.pts.center;
  const cx = c.x;
  const cy = c.y;
  const r = 3 + 240 * (0.35 * k + 0.65 * eOut(k));
  wave(px, cx, cy, r, 2.2, 1, 0.3 * (1 - k));
}

export function waterAbove(px: Px, S: Scene): void {
  for (const r of M.recs) {
    const e = r.e;
    const age = S.wt - e.wt;
    if (age < 0) continue;
    const p = e.power ?? 0.5;
    switch (e.type) {
      case 'crack':
        shardsFly(px, S, r, age);
        break;
      case 'crumbs':
        crumbsFly(px, r, age);
        break;
      case 'sandThrow':
        sandJet(px, r, age);
        break;
      case 'sandPuff': {
        const [x, y] = toScreen(e.x, e.y);
        if (r.act === 'freeze') {
          // Замер рывком: ноги взбили пыль у самого дна — она стелется у ног, перед телом,
          // а не лезет на спину (точка — под брюхом, клубы сдвинуты к нам и прижаты).
          murk(px, r.seed, age, x, y + 3, { n: 6, ang: Math.PI / 2, spread: 1.45, v: [8, 16 + 20 * p], r: [1, 2 + 1.5 * p], rise: 1.5, riseT: 0.3, life: 1.4, a: 0.8, cur: CUR });
          break;
        }
        murk(px, r.seed, age, x, y, { n: 3 + Math.round(5 * p), v: [3, 6 + 16 * p], r: [1 + p, 2.5 + 5 * p], rise: 3 + 7 * p, life: 1.0 + 1.0 * p, a: 0.8, cur: CUR });
        if (r.act === 'hide' && p >= 0.9) swirl(px, r, age);
        break;
      }
      case 'stoneLift':
      case 'stoneDrop':
        murk(px, r.seed, age, r.gx, r.gy, { n: 3, v: [3, 9], r: [1, 3], rise: 3, life: 1.0, a: 0.7, cur: CUR });
        break;
      case 'grab':
        murk(px, r.seed, age, r.gx, r.gy, { n: 2, v: [2, 6], r: [1, 2], rise: 3, life: 0.8, a: 0.7, cur: CUR });
        break;
      case 'land':
        landSplash(px, r, age, e.kind === 'stone' ? 1 : 0.7);
        break;
      case 'thud':
        if (age < 1.4) thudAbove(px, S, r, age);
        break;
      case 'doorBurst':
        burstCloud(px, r, age);
        break;
      case 'threat': {
        // Стойка толкнула воду: едва заметное кольцо возмущения, сдвиг на пиксель, без света.
        if (age > 0.8) break;
        const c = S.pts.center;
        const cx = c ? c.x : r.gx;
        const cy = c ? c.y : r.gy - 8;
        const k = age / 0.8;
        wave(px, cx, cy, 10 + 42 * eOut(k), 3, 1.2 * (1 - k) + 0.2, 0);
        break;
      }
      case 'visionOn':
        // Только на входе в облик. На выходе — ничего: облик гаснет полностью, без дуг
        // (в цвете «его глазами» гребень ряби становился неоновой дугой).
        visionRipple(px, S, age);
        break;
    }
  }
  void SEA;
}
