// «ТЕЛО» — герой Сцилла, павлиний рак-богомол, на мини-3D риге (перенос f15-rig.ts эталона).
//
// Кадр героя: поза действия по времени действия (body/act.ts) → скелет (body/skel.ts) → глаза
// (body/eyes.ts) → примитивы и узоры (body/dress.ts) → рендер рига → смаз быстрого кулака,
// затемнение того, что в норе, точки тела для Техник и мозга, тень.
//
// Вторичное движение — пружины по дорожке позы самого действия, как у Повелителя часа
// (f14-art.ts:3727–3846, lSecTrack): чешуи, антеннулы, стебельки глаз и веер догоняют корпус
// и доигрывают после остановки. Дорожка считается один раз на действие и хранится в кеше.

import { ACTS } from './engine/acts';
import { F3, Rig, vadd, vmul, type Mat, type RGBA, type V3 } from './engine/rig';
import { Px } from './engine/px';
import { rigToFrame, type HeroFrame } from './engine/stage';
import { CAM_SE, DOOR, type Points, type Scene, toScreen } from './engine/state';
import { FPS, clamp, evFrame, settle, wrapA } from './engine/track';
import { HERO } from './palette';
import { actOf, type ActOut } from './body/act';
import { eyeGeo, type EyeGeo } from './body/eyes';
import { dress, type Sec } from './body/dress';
import { CF, K, skel, toPx, type Skel, type SkelCtx } from './body/skel';
import { objPrims } from './world';
import { CH, type Pose } from './body/pose';

const CW = 300;
const CH_ = 230;
const AX = 150;
const AY = 146;
const SE = CAM_SE;
const CE = Math.sqrt(1 - SE * SE);

// ——— Пружины вторичного движения ———
const SEC_HZ = 48;
/** [ω, ζ]: чешуи, антеннулы, стебельки глаз, веер. */
const SPR: [number, number][] = [
  [13, 0.3],
  [10, 0.28],
  [16, 0.38],
  [9, 0.25],
];
function secTarget(p: Pose, o: Float64Array): void {
  // высота и вынос головы, ход хвоста — за ними тянутся лёгкие части
  o[0] = p.bz + 22 * p.fl + 24 * p.pitch;
  o[1] = p.bx + 3 * p.bz + 14 * p.fl;
  o[2] = p.bx + 10 * p.fl;
  o[3] = p.bz - 30 * p.ab - 12 * p.pitch + 0.25 * p.u;
}
interface SecTrack {
  s: Float32Array[];
  st: Float64Array;
  prev: Float64Array;
}
const SECS = new Map<string, SecTrack>();
function secOf(key: string, pose: (t: number) => Pose, t: number): Sec {
  let tr = SECS.get(key);
  const N = SPR.length;
  const X = new Float64Array(N);
  if (!tr) {
    secTarget(pose(0), X);
    tr = { s: [new Float32Array(N)], st: new Float64Array(N * 2), prev: X.slice() };
    for (let i = 0; i < N; i++) tr.st[i * 2] = X[i];
    SECS.set(key, tr);
    if (SECS.size > 12) SECS.delete(SECS.keys().next().value as string);
  }
  const need = Math.ceil(t * SEC_HZ) + 1;
  const dt = 1 / SEC_HZ / 2;
  while (tr.s.length <= need) {
    secTarget(pose(tr.s.length / SEC_HZ), X);
    for (let sub = 1; sub <= 2; sub++) {
      const k = sub / 2;
      for (let i = 0; i < N; i++) {
        const [w, z] = SPR[i];
        const tg = tr.prev[i] + (X[i] - tr.prev[i]) * k;
        const y = tr.st[i * 2];
        let v = tr.st[i * 2 + 1];
        v += (w * w * (tg - y) - 2 * z * w * v) * dt;
        tr.st[i * 2] = y + v * dt;
        tr.st[i * 2 + 1] = v;
      }
    }
    const o = new Float32Array(N);
    for (let i = 0; i < N; i++) o[i] = tr.st[i * 2] - X[i];
    tr.s.push(o);
    tr.prev = X.slice();
  }
  const u = t * SEC_HZ;
  const i = Math.min(tr.s.length - 1, Math.floor(u));
  const a = tr.s[i];
  const b = tr.s[Math.min(tr.s.length - 1, i + 1)];
  const f = u - Math.floor(u);
  const g = (j: number) => a[j] + (b[j] - a[j]) * f;
  return {
    sc: clamp(g(0) * 0.09, -0.7, 0.7),
    an: clamp(g(1) * 0.9, -4, 4),
    eye: clamp(g(2) * 0.35, -1.6, 1.6),
    tail: clamp(-g(3) * 0.05, -0.5, 0.5),
    shake: 0,
  };
}
const SEC0: Sec = { sc: 0, an: 0, eye: 0, tail: 0, shake: 0 };

/** То, что ниже песка, видно только сквозь вход (как doorKeep, но всегда: хвост уходит в нору и на песке). */
function holeKeep(S: Scene): (x: number, y: number, z: number) => boolean {
  const hx = DOOR.x - S.hero.x;
  const hy = DOOR.y - S.hero.y;
  const r2 = (DOOR.r - 0.5) ** 2;
  // затворка закрыта (три камня легли во вход) — в нору не видно ничего
  const shut = S.world.seal.filter((o) => !o.fly || S.T >= o.fly.T1).length >= 3;
  // ночь и утро до пролома: герой целиком за затворкой — не видно ни пикселя
  if (shut && (S.act.name === 'sleep' || S.act.name === 'bust')) return () => false;
  return (x, y, z) => {
    if (z >= -0.01) return true;
    if (shut) return false;
    const gy = y + (-z / SE) * CE;
    return (x - hx) ** 2 + (gy - hy) ** 2 < r2;
  };
}

// ——— Действие кадра (кеш на действие) ———
let actKey = '';
let actO: ActOut | null = null;
function actFor(S: Scene): ActOut {
  const k = `${S.seed}|${S.act.n}|${S.act.name}`;
  if (k !== actKey || !actO) {
    actKey = k;
    actO = actOf({ S, name: S.act.name, dur: S.act.dur, d: S.act.data, n: S.act.n });
  }
  // ход и разворот зависят от пройденного пути — пересчёт каждый кадр
  if (S.act.name === 'walk' || S.act.name === 'stalk' || S.act.name === 'turn')
    actO = actOf({ S, name: S.act.name, dur: S.act.dur, d: S.act.data, n: S.act.n });
  return actO;
}

function ctxOf(S: Scene, a: ActOut, t = 0): SkelCtx {
  return { S, tL: a.tLf ? a.tLf(t) : (a.tL ?? null), tR: a.tRf ? a.tRf(t) : (a.tR ?? null), gait: a.gait ?? { phase: 0, turn: 0 } };
}

// ——— Смаз: дуга быстрой части по прошлым подкадрам ———
const HOLE: [number, number, number] = [18, 12, 30];
function smear(img: Px, zb: Float32Array, S: Scene, a: ActOut, t: number, cur: Skel, keep: (x: number, y: number, z: number) => boolean): void {
  if (!a.smear || !keep(0, 0, 1)) return;
  const n = 7;
  const back = 1.5 / FPS;
  const ctx = ctxOf(S, a, t);
  const tracks: V3[][][] = [];
  const pick = (k: Skel): V3[][] =>
    a.smear === 'clubs'
      ? k.arms.map((A) => [vadd(A.W, vmul(A.face, CF * 1.05)), vadd(A.W, vmul(A.face, -0.6))])
      : [
          [k.car.p(26, 0, 4), k.car.p(14, 0, 4)],
          [k.car.p(24, -3, 8), k.car.p(24, 3, 8)],
        ];
  for (let i = 0; i <= n; i++) {
    const ti = Math.max(0, t - (back * i) / n);
    const k = i === 0 ? cur : skel(a.pose(ti), ctx);
    tracks.push(pick(k));
  }
  const T = a.smear === 'clubs' ? HERO.club : HERO.shell;
  const W = img.w;
  for (let part = 0; part < tracks[0].length; part++) {
    for (let i = 0; i < n; i++) {
      const A = tracks[i][part];
      const B = tracks[i + 1][part];
      const pa = A.map((u) => vmul(u, K)).map((v) => [AX + v[0], AY + v[1] * SE - v[2] * CE, v[1] * CE + v[2] * SE]);
      const pb = B.map((u) => vmul(u, K)).map((v) => [AX + v[0], AY + v[1] * SE - v[2] * CE, v[1] * CE + v[2] * SE]);
      if (Math.hypot(pa[0][0] - pb[0][0], pa[0][1] - pb[0][1]) < 1.6) continue;
      const age = (i + 0.5) / n;
      const quad = [pa[0], pb[0], pb[1], pa[1]];
      let x0 = 1e9;
      let x1 = -1e9;
      let y0 = 1e9;
      let y1 = -1e9;
      for (const q of quad) {
        x0 = Math.min(x0, q[0]);
        x1 = Math.max(x1, q[0]);
        y0 = Math.min(y0, q[1]);
        y1 = Math.max(y1, q[1]);
      }
      const dep = (pa[0][2] + pb[0][2]) / 2;
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          if (x < 0 || y < 0 || x >= W || y >= img.h) continue;
          let inside = false;
          const px = x + 0.5;
          const py = y + 0.5;
          for (let p = 0, q = 3; p < 4; q = p++) {
            const [xi, yi] = quad[p];
            const [xj, yj] = quad[q];
            if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
          }
          if (!inside) continue;
          if (age > 0.45 && (x + y) % 2) continue;
          if (age > 0.75 && (x + 2 * y) % 3) continue;
          const j = y * W + x;
          const solid = img.data[j * 4 + 3] > 0 && zb[j] > -1e8;
          if (solid && zb[j] > dep - 1) continue;
          const c = age < 0.3 ? (a.smear === 'clubs' ? HERO.clubDot : T[3]) : age < 0.6 ? T[2] : T[1];
          img.set(x, y, c, age < 0.3 ? 0.95 : 0.8 - age * 0.35);
        }
    }
  }
}

/**
 * Риг тела собран в единицах тела — переводим в мир (×K): центры, полуоси, вершины, радиусы.
 * Узор грани получает мировую точку — отдаём ему точку в единицах тела, как он задуман.
 */
function scaleRig(rig: Rig, k: number): void {
  const m3 = (v: V3): V3 => [v[0] * k, v[1] * k, v[2] * k];
  const unPat = (m: Mat): Mat => (m.pat ? { ...m, pat: (q, l) => m.pat!([q[0] / k, q[1] / k, q[2] / k], l) } : m);
  for (const P of rig.prims as any[]) {
    if (P.k === 0) {
      P.c = m3(P.c);
      P.a = P.a.map(m3);
    } else if (P.k === 1) {
      P.a = m3(P.a);
      P.b = m3(P.b);
      P.r0 *= k;
      P.r1 *= k;
    } else if (P.k === 2) {
      P.pts = P.pts.map(m3);
      P.m = unPat(P.m);
    } else if (P.k === 3) P.p = m3(P.p);
    else if (P.k === 4) {
      P.a = m3(P.a);
      P.b = m3(P.b);
    }
  }
  if (rig.eye) rig.eye = m3(rig.eye);
}

/** Кончики антеннул из щели затворки (мир, от точки героя): по три коротких дуги с каждой стороны. */
function nightAntennules(S: Scene): [V3, V3, RGBA][] {
  const h = S.hero;
  const out: [V3, V3, RGBA][] = [];
  for (const sd of [-1, 1]) {
    const o: V3 = [DOOR.x - h.x + sd * 2.6, DOOR.y - h.y + 1.5, 2.5];
    for (let j = 0; j < 2; j++) {
      // медленное покачивание и редкое подёргивание (как во сне)
      const w = S.wt * (0.7 + j * 0.23) + sd * 1.3 + j * 2;
      const tw = Math.max(0, Math.sin(S.wt * 0.9 + sd + j) - 0.85) * 6;
      const sx = sd * (1.2 + j * 1.4) + Math.sin(w) * 1.2;
      const L = 9 - j * 2;
      let prev = o;
      for (let q = 1; q <= 4; q++) {
        const u = q / 4;
        const P: V3 = [o[0] + sx * u + Math.sin(w * 1.3) * 0.6 * u * u, o[1] - 0.6 * u, o[2] + L * u - (1.5 + tw) * u * u];
        out.push([prev, P, u > 0.5 ? ANT_TIP_N : HERO.antennule]);
        prev = P;
      }
    }
  }
  return out;
}
const ANT_TIP_N: RGBA = [95, 159, 184, 255];

/** Тонкие жгутики: 1 пиксель, без контура, за телом — не видны (глубина), под песком — по входу. */
function thin(img: Px, zb: Float32Array, L: [V3, V3, RGBA][], keep: (x: number, y: number, z: number) => boolean): void {
  for (const [a, b, c] of L) {
    const xa = AX + a[0];
    const ya = AY + a[1] * SE - a[2] * CE;
    const xb = AX + b[0];
    const yb = AY + b[1] * SE - b[2] * CE;
    const n = Math.ceil(Math.max(Math.abs(xb - xa), Math.abs(yb - ya))) + 1;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const x = Math.floor(xa + (xb - xa) * k);
      const y = Math.floor(ya + (yb - ya) * k);
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      const P: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      if (!keep(P[0], P[1], P[2])) continue;
      const d = P[1] * CE + P[2] * SE;
      const j = y * img.w + x;
      if (img.data[j * 4 + 3] > 0 && zb[j] > d) continue;
      img.set(x, y, c);
      zb[j] = d;
    }
  }
}

/** Что под песком (в норе) — темнеет к цвету нутра норы с глубиной. */
function holeShade(img: Px, zb: Float32Array): void {
  const d = img.data;
  for (let y = 0; y < img.h; y++) {
    const Y = y + 0.5 - AY;
    for (let x = 0; x < img.w; x++) {
      const j = y * img.w + x;
      if (d[j * 4 + 3] === 0 || zb[j] < -1e8) continue;
      const wz = -Y * CE + zb[j] * SE;
      if (wz >= -0.5) continue;
      const k = clamp((-wz - 0.5) / (13 * K)) * 0.94;
      // ступенями (без мыльной каши): 4 уровня
      const kq = Math.ceil(k * 4) / 4;
      const i = j * 4;
      d[i] = d[i] + (HOLE[0] - d[i]) * kq;
      d[i + 1] = d[i + 1] + (HOLE[1] - d[i + 1]) * kq;
      d[i + 2] = d[i + 2] + (HOLE[2] - d[i + 2]) * kq;
    }
  }
}

/**
 * Время позы — номер кадра действия. Мозг шлёт событие в кадре, где время действия (сумма
 * шагов 1/24 с плавающей точкой) перешло через момент из acts.ts; если момент ровно на сетке
 * кадров, сумма может отстать на ε — и событие придёт кадром позже. Тогда и поза ждёт кадр
 * (как стоп-кадр контакта): кадр контакта рисунка = кадр события мозга, всегда.
 */
function poseTime(S: Scene): number {
  const a = S.act;
  const fi = Math.round(a.t * FPS);
  const evs = ACTS[a.name].ev ?? [];
  const start = S.T - a.t;
  let lag = 0;
  for (const e of evs) {
    const ef = evFrame(e.t);
    if (fi < ef) continue;
    const got = S.events.find((x) => x.type === e.type && x.T >= start - 1e-6 && Math.abs(x.T - start - e.t) < 0.07);
    if (got) lag = Math.max(0, Math.round((got.T - start) * FPS) - ef);
    else lag = fi - ef + 1;
  }
  return Math.max(0, fi - lag) / FPS;
}

// ——— Стык действий: первая поза нового действия = последняя прошлого, перелив за 6 кадров ———
// Мозг может сменить курс и точку героя в кадр смены (развернул на 30°, перенёс к норе): тело
// не прыгает — курс, точка и все каналы позы доезжают от прошлого кадра к новому действию.
interface Mem {
  n: number;
  T: number;
  p: Pose;
  x: number;
  y: number;
  yaw: number;
}
let mem: Mem | null = null;
let from: (Mem & { n1: number }) | null = null;
const BLEND = 8 / FPS;

function seamFrom(S: Scene): number {
  if (mem && S.act.n !== mem.n && S.T >= mem.T && S.T - mem.T < 2.5 / FPS && (!from || from.n1 !== S.act.n)) from = { ...mem, n1: S.act.n };
  if (!from || from.n1 !== S.act.n) return 0;
  const k = clamp(S.act.t / BLEND);
  return (1 - k) * (1 - k) * (1 + 2 * k);
}

function mixPose(a: Pose, b: Pose, w: number): Pose {
  const o = { ...b } as Record<string, number>;
  for (const c of CH) o[c] = (b as Record<string, number>)[c] + ((a as Record<string, number>)[c] - (b as Record<string, number>)[c]) * w;
  return o as unknown as Pose;
}

/**
 * Глаза при ×1 не встают «столбиком» и не перекрываются: шары (≈9 px) разводятся вдоль экрана так,
 * чтобы по горизонтали было не меньше 5,5 px, а между центрами — не меньше 8,5 px. В профиль стебли
 * расходятся вглубь кадра и на экране встают друг над другом — тогда дальний уходит вперёд/назад по x.
 */
const EYE_DX = 5.5;
const EYE_D = 8.5;
function apart(e: [EyeGeo, EyeGeo], k: Skel): [EyeGeo, EyeGeo] {
  const dx = (e[1].c[0] - e[0].c[0]) * K;
  const dy = ((e[1].c[1] - e[0].c[1]) * SE - (e[1].c[2] - e[0].c[2]) * CE) * K;
  const need = Math.max(EYE_DX, Math.sqrt(Math.max(0, EYE_D * EYE_D - dy * dy)));
  if (Math.abs(dx) >= need) return e;
  // порядок — по раскрытию стебельков в этом ракурсе (не по взгляду: иначе глаза прыгали бы на дрожи взгляда);
  // меняется только на развороте, когда стебли проходят друг за друга
  const sg = Math.abs(dx) > 1.5 ? Math.sign(dx) : Math.sign(0.45 * k.car.f[0] + 0.7 * k.car.s[0]) || 1;
  const d = (sg * need - dx) / 2 / K;
  const mv = (E: EyeGeo, s: number): EyeGeo => {
    const c: V3 = [E.c[0] + s * d, E.c[1], E.c[2]];
    return { ...E, c, F: new F3(c, E.F.f, E.F.s, E.F.u) };
  };
  return [mv(e[0], -1), mv(e[1], 1)];
}

export function paintHero(S0: Scene): HeroFrame {
  const t = poseTime(S0);
  const a = actFor(S0);
  const w = seamFrom(S0);
  let p = a.pose(t);
  let S = S0;
  if (w > 0 && from) {
    const h0 = S0.hero;
    p = mixPose(from.p, p, w);
    S = { ...S0, hero: { ...h0, x: h0.x + (from.x - h0.x) * w, y: h0.y + (from.y - h0.y) * w, yaw: h0.yaw + wrapA(from.yaw - h0.yaw) * w } };
  }
  mem = { n: S0.act.n, T: S0.T, p, x: S.hero.x, y: S.hero.y, yaw: S.hero.yaw };
  // брюшко дышит всегда (волна 2,6 с от груди к вееру) — поверх любого действия, тело не деревянное
  p = { ...p, ab: p.ab + 0.03 * Math.sin((S0.wt / 2.6) * Math.PI * 2 - 0.6), tl: p.tl + 0.09 * Math.sin((S0.wt / 2.6) * Math.PI * 2 - 1.3) };
  const h = S.hero;
  const ctx = ctxOf(S, a, t);
  const k = skel(p, ctx);
  const sec: Sec = a.springs ? secOf(`${S.seed}|${S.act.n}|${S.act.name}`, a.pose, t) : { ...SEC0 };
  // дрожь кулака после контакта
  const def = ACTS[S.act.name];
  if (a.shake && def.hits) {
    let last = -1;
    for (const ht of def.hits) if (t >= evFrame(ht) / FPS - 1e-6) last = evFrame(ht) / FPS;
    if (last >= 0) sec.shake = settle((t - last) * (a.shakeK ?? 1), 0.9 * a.shake, 7.5, 7);
  }
  const aims = a.eyes(t, S.wt);
  const eyes = apart([eyeGeo(k.car, 0, aims[0], S.wt), eyeGeo(k.car, 1, aims[1], S.wt)], k);
  const rig = new Rig();
  const lines: [V3, V3, RGBA][] = [];
  const held = h.held;
  // предмет может лежать на песке перед ртом (щелчок кулаком по нему) — тогда heldPt
  const hp = held && a.heldPt ? a.heldPt(t) : null;
  const dc = { S, p, eyes, wt: S.wt, sec, held, heldAt: hp, sand: p.sd, lines, heldF: null as F3 | null };
  dress(rig, k, dc);
  scaleRig(rig, K);
  for (const L of lines) {
    L[0] = vmul(L[0], K);
    L[1] = vmul(L[1], K);
  }
  // предмет — кодом «Мира» и в его мировом размере (не раздуваем вместе с телом)
  if (held && dc.heldF) {
    const F = dc.heldF;
    objPrims(rig, held.kind, held.look, held.crack, new F3(vmul(F.o, K), F.f, F.s, F.u));
  }
  const keep = holeKeep(S);
  const fr = rigToFrame(rig, S, CW, CH_, AX, AY, { outline: HERO.outline, keep });
  thin(fr.img, fr.z, lines, keep);
  // ночью из-за затворки торчат только кончики антеннул — между камнями, чуть шевелятся
  if (!keep(0, 0, 1)) thin(fr.img, fr.z, nightAntennules(S), () => true);
  smear(fr.img, fr.z, S, a, t, k, keep);
  holeShade(fr.img, fr.z);
  // ——— Точки тела ———
  const P = (v: V3) => toPx(S, v);
  const sh = (A: (typeof k.arms)[number]): V3 => vadd(A.tip, vmul(A.face, sec.shake));
  const scl = (sd: number) => k.car.p(27.5, sd * 8.8, 2.4);
  const tl = k.tel.pitch(sec.tail);
  const pts: Points = {
    center: P(k.root.p(0, 0, 3)),
    head: P(k.car.p(26, 0, 2)),
    mouth: P(hp ?? k.mouth),
    eyeL: P(eyes[0].c),
    eyeR: P(eyes[1].c),
    clubL: P(sh(k.arms[0])),
    clubR: P(sh(k.arms[1])),
    scaleL: P(scl(-1)),
    scaleR: P(scl(1)),
    telson: P(tl.p(-5.5, 0, 0)),
    tail: P(tl.p(-11, 0, 0)),
  };
  // ——— Тень: под тем, что лежит на песке ———
  const out = clamp(1 - p.bw * (1 - seg01(p.u)));
  let shadow: HeroFrame['shadow'] = null;
  if (out > 0.05) {
    const m = vmul(vadd(k.root.o, k.ab[3].o), 0.5);
    const [sx, sy] = toScreen(h.x + m[0] * K, h.y + m[1] * K, 0);
    const c = Math.abs(Math.cos(h.yaw));
    const s = Math.abs(Math.sin(h.yaw));
    shadow = { x: sx, y: sy + 1, rx: (16 + 24 * c) * K * (0.4 + 0.6 * out), ry: (6 + 8 * s) * K * (0.4 + 0.6 * out), k: 0.55 * out };
  }
  return { ...fr, pts, shadow };
}

/** Доля «на песке» по положению груди на пути норы. */
function seg01(u: number): number {
  return clamp((u - 0) / 30);
}
