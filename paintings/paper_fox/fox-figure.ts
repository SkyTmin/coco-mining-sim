// Фальц — лис из сложенной бумаги (эталон: docs/design/refs/paper_fox/03, 07). Всё тело — плоские грани на риге
// f15: корпус, шея, голова и лапы — многогранные трубки (кольца по 4–8 вершин, грани-треугольники), хвосты — веера
// гармошкой (сечение зигзагом, соседние складки смотрят в разные стороны и получают разный тон). Свет тот же, что
// у всех картин; тон грани берётся из своей лестницы по свету, у соседних граней чуть разный сдвиг — так сгиб
// читается и без линии. Скелет как у Грависа: позвоночник от таза к груди, четыре ноги на IK, шея и голова.
// Мир рига: x — восток, y — к зрителю, z — вверх, в пикселях картины; начало — точка между лапами на земле.
import { hx, ik, TAU } from '../../tools/creatures/kit/f11-mobkit';
import { F3, Rig, vadd, vcross, vlen, vlerp, vmul, vnorm, vsub, type Mat, type RGBA, type V3 } from '../../tools/creatures/rig/f15-rig';

export type Pose = Record<string, number>;
export const g = (p: Pose, k: string, d = 0) => p[k] ?? d;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ------------------------------------------------------------------ краски
type Ramp = RGBA[];
const ramp = (...c: string[]): Ramp => c.map((h) => hx(h));
const mix = (a: RGBA, b: RGBA, k: number): RGBA => [
  Math.round(lerp(a[0], b[0], k)),
  Math.round(lerp(a[1], b[1], k)),
  Math.round(lerp(a[2], b[2], k)),
  255,
];
export const PAPER = ramp('#5f5570', '#8d8193', '#b9aa9f', '#d9ccb6', '#eee3cf', '#fbf5e8');
export const LANTERN = ramp('#7a4a22', '#b67632', '#e0a64c', '#f6cf7a', '#ffe7a8', '#fff8dc');
export const INDIGO = ramp('#121633', '#1c2550', '#283770', '#3a4f92', '#5571b4', '#7591d0');
export const RED = ramp('#4f1210', '#821f16', '#b3301e', '#d6482c', '#ec6a46', '#f8957a');
export const GOLD = ramp('#5c3c0c', '#a06e16', '#d29a26', '#f0c246', '#ffe27a', '#fff4c0');
export const INK: RGBA = hx('#20151a');
const LTH = [-0.3, 0.02, 0.3, 0.56, 0.82];
const pick = (R: Ramp, l: number) => {
  let i = 0;
  while (i < LTH.length && l > LTH[i]) i++;
  return R[i];
};
/** Лестница в 11 тонов из шести: промежуточные — смесь соседних (полутон на сгибе, у пола, у края света). */
const fine = new WeakMap<Ramp, Ramp>();
function fineOf(R: Ramp): Ramp {
  let F = fine.get(R);
  if (!F) {
    F = [];
    for (let i = 0; i < R.length; i++) {
      F.push(R[i]);
      if (i + 1 < R.length) F.push(mix(R[i], R[i + 1], 0.5));
    }
    fine.set(R, F);
  }
  return F;
}
const FTH = [-0.42, -0.3, -0.14, 0.02, 0.16, 0.3, 0.43, 0.56, 0.69, 0.82];
const pickFine = (R: Ramp, l: number) => {
  let i = 0;
  while (i < FTH.length && l > FTH[i]) i++;
  return R[i];
};
/** Материал бумаги по свету: лестница из 11 тонов, у стола бумага темнеет (тень от столешницы, первые 14 единиц
 * высоты), стыки граней — линии сгиба. */
function paperMat(R: Ramp, bias: number, glow = 0): Mat {
  const F = fineOf(R);
  return {
    T: [R[0], R[1], R[3], R[5]],
    bias,
    glow,
    crease: 0.13,
    pat: (q, l) => pickFine(F, l - 0.2 * (1 - clamp(q[2] / 14))),
  };
}
const cache = new Map<string, Mat>();
/** Материал с маленьким сдвигом света — соседние грани разного тона. */
function facet(name: string, R: Ramp, k: number, glow = 0): Mat {
  const b = Math.round(((((k * 7919) % 5) + 5) % 5) - 2) * 0.07;
  const key = name + b + ':' + glow.toFixed(2);
  let m = cache.get(key);
  if (!m) cache.set(key, (m = paperMat(R, b, glow)));
  return m;
}
/** Лестница облика: бумага (form 0) → светящийся фонарь (form 1), посередине — бумага, подсвеченная изнутри. */
export function bodyRamp(form: number): Ramp {
  if (form <= 0) return PAPER;
  if (form >= 1) return LANTERN;
  return PAPER.map((c, i) => mix(c, LANTERN[i], smooth(form)));
}

// ------------------------------------------------------------------ сетка граней
const deg = Math.PI / 180;
/** Кольцо из n вершин по эллипсу (rs вбок, ru вверх) в плоскости s-u рамки F, центр (f, 0, du). Первая — сверху. */
function ring(F: F3, f: number, rs: number, ru: number, n: number, du = 0, twist = 0): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = 90 * deg - (i / n) * TAU + twist;
    out.push(F.p(f, Math.cos(a) * rs, du + Math.sin(a) * ru));
  }
  return out;
}
/** Соединить кольца одной длины гранями-треугольниками (диагональ чередуется — узор складок). */
function loft(r: Rig, rings: V3[][], mat: (i: number, j: number) => Mat, capStart = false, capEnd = false) {
  for (let i = 0; i + 1 < rings.length; i++) {
    const a = rings[i],
      b = rings[i + 1],
      n = a.length;
    for (let j = 0; j < n; j++) {
      const j1 = (j + 1) % n;
      const m = mat(i, j);
      if ((i + j) % 2) {
        r.poly([a[j], b[j], b[j1]], m);
        r.poly([a[j], b[j1], a[j1]], facetShift(m));
      } else {
        r.poly([a[j], b[j], a[j1]], m);
        r.poly([a[j1], b[j], b[j1]], facetShift(m));
      }
    }
  }
  if (capStart) fan(r, rings[0], mat(0, 99));
  if (capEnd) fan(r, rings[rings.length - 1], mat(rings.length, 99));
}
const shifted = new WeakMap<Mat, Mat>();
function facetShift(m: Mat): Mat {
  let s = shifted.get(m);
  if (!s) shifted.set(m, (s = { ...m, bias: (m.bias ?? 0) + 0.06 }));
  return s;
}
function fan(r: Rig, pts: V3[], m: Mat) {
  const c = vmul(pts.reduce((s, p) => vadd(s, p), [0, 0, 0] as V3), 1 / pts.length);
  for (let j = 0; j < pts.length; j++) r.poly([c, pts[j], pts[(j + 1) % pts.length]], j % 2 ? facetShift(m) : m);
}
/** Рамка вдоль отрезка: «вперёд» по ab, «вверх» ближе к up. */
function along(a: V3, b: V3, up: V3): F3 {
  const f = vnorm(vsub(b, a));
  let s = vcross(up, f);
  if (vlen(s) < 1e-4) s = vcross([0, 1, 0], f);
  s = vnorm(s);
  return new F3(a, f, s, vnorm(vcross(f, s)));
}
/** Многогранная трубка-кость от a до b (лапы): n граней, сужается от r0 к r1. */
function prism(r: Rig, a: V3, b: V3, r0: number, r1: number, up: V3, m: (k: number) => Mat, n = 4, twist = 45 * deg) {
  const F = along(a, b, up);
  const L = vlen(vsub(b, a));
  loft(r, [ring(F, 0, r0, r0, n, 0, twist), ring(F, L, r1, r1, n, 0, twist)], (_i, j) => m(j));
}

// ------------------------------------------------------------------ размеры
export const DIM = {
  bodyZ: 22,
  foreX: 11,
  hindX: -11,
  footS: 4.2,
  upperFore: 8.4,
  lowerFore: 8.4,
  thigh: 8.6,
  shin: 8.2,
  meta: 5,
};
export const restFeet: Record<string, V3> = {
  fl: [DIM.foreX, -DIM.footS, 0],
  fr: [DIM.foreX, DIM.footS, 0],
  hl: [DIM.hindX, -DIM.footS - 0.4, 0],
  hr: [DIM.hindX, DIM.footS + 0.4, 0],
};

/** Голова крупнее настоящей: лицо читается в маленькой картине (у эталона голова ≈ 40 % роста). */
export const HEAD = 1.45;
/** Во сколько раз фигурка крупнее своих единиц на картине (рост ≈ 60 px). */
export const FOX = 1.6;

export interface Built {
  points: Record<string, V3>;
  eye: V3 | null;
}
export interface TailSet {
  /** Сколько хвостов видно (3 в первом облике, 9 во втором); дробное — новый хвост выдвигается из-за среднего. */
  count: number;
  /** Раскрыт ли веер (0 — сложен вместе, 1 — веером, как павлин). */
  fan: number;
  up: number;
  sway: number;
  phase: number;
  /** Хвосты обвиты вокруг тела вбок-вперёд и лежат на земле (сон калачиком); знак — в какую сторону. */
  wrap?: number;
  /** Загнутый уголок на кончике хвоста `kinkAt` (0…1 — насколько загнут). */
  kink?: number;
  kinkAt?: number;
}

/**
 * Нарисовать лиса. `yaw` — курс (0 — восток, π/2 — к зрителю). `feet` — ступни в рамке земли (вперёд, вправо,
 * вверх). Каналы позы — как у Грависа (sit, lie, curl, crouch, lift, pitch, roll, bob, breathe, головы, уши, глаза)
 * плюс бумажные: `form` (0 бумага, 1 фонарь), `seam` (свет по швам 0…1), `unfold` (грани раскрыты наружу), `crumple`
 * (помят: грани дрожат), `foldA` (ухо загнуто пополам), `pleat` (хвосты щёлкнули веером).
 */
export function drawFox(r: Rig, p: Pose, yaw: number, feet: Record<string, V3>, tails: TailSet): Built {
  const n0 = r.prims.length;
  const built = foxBody(r, p, yaw, feet, tails);
  // всё тело строится в «лисьих» единицах и увеличивается вокруг точки ног
  const O: V3 = [g(p, 'x'), g(p, 'y'), g(p, 'z')];
  const k = FOX * (1 + g(p, 'grow'));
  const sc = (v: V3): V3 => [O[0] + (v[0] - O[0]) * k, O[1] + (v[1] - O[1]) * k, O[2] + (v[2] - O[2]) * k];
  for (let i = n0; i < r.prims.length; i++) {
    const q = r.prims[i] as any;
    if (q.k === 0) { q.c = sc(q.c); q.a = q.a.map((a: V3) => vmul(a, k)); }
    else if (q.k === 1) { q.a = sc(q.a); q.b = sc(q.b); q.r0 *= k; q.r1 *= k; }
    else if (q.k === 2) q.pts = q.pts.map(sc);
    else if (q.k === 3) q.p = sc(q.p);
    else { q.a = sc(q.a); q.b = sc(q.b); }
  }
  for (const key in built.points) built.points[key] = sc(built.points[key]);
  return { points: built.points, eye: built.eye && sc(built.eye) };
}

function foxBody(r: Rig, p: Pose, yaw: number, feet: Record<string, V3>, tails: TailSet): Built {
  const form = clamp(g(p, 'form'));
  const glow = form * 0.55 + clamp(g(p, 'glowIn')) * 0.4;
  const BR = bodyRamp(form);
  const points: Record<string, V3> = {};
  const crumple = g(p, 'crumple');
  const unfold = g(p, 'unfold');
  const jit = (v: V3, k: number): V3 =>
    crumple ? [v[0] + Math.sin(k * 12.9898) * crumple * 1.4, v[1] + Math.sin(k * 78.233) * crumple * 1.4, v[2] + Math.sin(k * 37.719) * crumple * 1.4] : v;
  const body = (k: number) => facet('b', BR, k, glow);

  // ---------------- корпус
  const sit = smooth(g(p, 'sit')),
    lie = smooth(g(p, 'lie')),
    curl = g(p, 'curl'),
    crouch = g(p, 'crouch');
  const G = F3.yaw(yaw + g(p, 'turn'), [g(p, 'x'), g(p, 'y'), g(p, 'z')]);
  const lift = g(p, 'lift');
  const drop = crouch * 5 + sit * 11 + lie * 17 - lift;
  const C0 = G.at(0, 0, DIM.bodyZ - drop + g(p, 'bob'));
  let B = C0.pitch(g(p, 'pitch')).roll(g(p, 'roll')).turn(g(p, 'yawB'));
  const sitA = sit * 0.85 + g(p, 'rear');
  if (sitA) B = B.at(-11, 0, -2).pitch(-sitA).at(11, 0, 2);
  const str = g(p, 'stretch');
  if (str) B = B.at(-11, 0, 0).pitch(str * 0.3).at(11, 0, 0);
  const breathe = g(p, 'breathe');
  // позвоночник: изгиб вбок (калачик) и горб; кольца ставятся вдоль дуги
  const bend = g(p, 'bend') + curl * 1.15,
    arch = g(p, 'arch');
  const spineAt = (f: number): F3 => {
    const u = (f + 17) / 35; // 0 — крестец, 1 — грудь
    const side = bend * 16 * (u - 0.5) ** 2 * (u > 0.5 ? 1 : 0.4) * Math.sign(u - 0.5 || 1);
    const yawHere = bend * 1.3 * (u - 0.5);
    const up = arch * 5 * Math.sin(u * Math.PI);
    return B.at(f, curl ? bend * 4 * (u - 0.5) * (u - 0.5) * 6 + side * 0 : 0, up).turn(yawHere);
  };
  // сечения: [f, полуширина, полувысота, сдвиг центра вверх]
  const SEC: [number, number, number, number][] = [
    [-17, 3.4, 4.0, 1.8],
    [-13, 6.6, 7.4, 0.8],
    [-6, 6.2, 6.8, 0.6],
    [1, 5.8, 6.6, 0.2],
    [7, 6.8, 8.0, -0.6],
    [11.5, 7.2 + breathe * 0.3, 8.8 + breathe * 0.4, -1.4],
    [15.5, 5.2, 7.2, -2.0],
    [18, 2.6, 4.4, -2.4],
  ];
  const torsoRings = SEC.map(([f, rs, ru, du], i) => ring(spineAt(f), 0, rs * (1 + unfold * 0.35), ru * (1 + unfold * 0.3), 8, du).map((v, j) => jit(v, i * 10 + j)));
  r.tag = 'torso';
  loft(r, torsoRings, (i, j) => body(i * 8 + j), true, true);
  const Pf = spineAt(-12),
    Mf = spineAt(0),
    Cf = spineAt(10);
  points.chest = Cf.p(5, 0, -5);
  points.back = Mf.p(0, 0, 6.5);
  points.rump = Pf.p(-5, 0, 3);
  points.belly = Mf.p(0, 0, -6);

  // ---------------- ноги
  const legs: { key: string; hip: V3; fore: boolean; side: number }[] = [
    { key: 'fl', hip: Cf.p(1, -4.2, -3), fore: true, side: -1 },
    { key: 'fr', hip: Cf.p(1, 4.2, -3), fore: true, side: 1 },
    { key: 'hl', hip: Pf.p(1, -4.4, -1.5), fore: false, side: -1 },
    { key: 'hr', hip: Pf.p(1, 4.4, -1.5), fore: false, side: 1 },
  ];
  const fb = clamp(g(p, 'footBody'));
  const mixAx = (a: V3, b: V3) => (fb ? vnorm(vlerp(a, b, fb)) : a);
  const LG = new F3(G.o, mixAx(G.f, B.f), mixAx(G.s, B.s), mixAx(G.u, B.u));
  legs.forEach((L, li) => {
    const fp = feet[L.key];
    const onGround: V3 = G.p(fp[0], fp[1], fp[2]);
    const foot: V3 = fb ? vlerp(onGround, B.p(fp[0], fp[1], fp[2] - (DIM.bodyZ - drop - lift)), fb) : onGround;
    r.tag = L.key;
    const lm = (k: number) => body(100 + li * 20 + k);
    const pawTurn = g(p, 'pawTurn_' + L.key);
    if (L.fore) {
      const wrist: V3 = vadd(foot, vadd(vmul(LG.u, 2.4 * (1 - lie * 0.7)), vmul(LG.f, -0.8 - lie * 2.2)));
      const pole = vadd(vmul(B.f, -1), vmul(LG.s, L.side * (0.2 + lie * 0.9)));
      const elbow = ik(L.hip, wrist, DIM.upperFore, DIM.lowerFore, pole);
      // плечо — плоский треугольник-лопатка поверх груди (как сложенный клапан)
      r.poly([Cf.p(5, L.side * 6.4, 2), Cf.p(-3, L.side * 6.6, 3), elbow].map((v, k) => jit(v, li * 3 + k)), lm(0));
      prism(r, L.hip, elbow, 2.9, 2.2, B.f, lm, 4);
      prism(r, elbow, wrist, 2.1, 1.7, B.f, (k) => lm(k + 4), 4);
      paw(r, new F3(foot, LG.f, LG.s, LG.u).turn(pawTurn), wrist, lm(9), 1);
      points['paw_' + L.key] = vadd(foot, vmul(LG.f, 3));
      points['wrist_' + L.key] = wrist;
    } else {
      const sitFold = Math.max(sit, lie);
      const hock: V3 = vadd(foot, vadd(vmul(LG.u, DIM.meta * (1 - sitFold) + 1.5 * sitFold), vmul(LG.f, -2.4 - sitFold * 5)));
      const knee = ik(L.hip, hock, DIM.thigh, DIM.shin, vadd(vmul(B.f, 1), vmul(LG.s, L.side * 0.12)));
      // бедро — широкий клин (сгиб бумаги на ляжке)
      r.poly([Pf.p(4, L.side * 6.6, 3), Pf.p(-6, L.side * 6.4, 2.5), knee].map((v, k) => jit(v, 40 + li * 3 + k)), lm(0));
      r.poly([Pf.p(-6, L.side * 6.4, 2.5), Pf.p(-4, L.side * 5, -5), knee], facetShift(lm(0)));
      prism(r, L.hip, knee, 3.6, 2.4, B.f, lm, 4);
      prism(r, knee, hock, 2.2, 1.6, B.f, (k) => lm(k + 4), 4);
      prism(r, hock, vadd(foot, vmul(LG.u, 1.6)), 1.6, 1.5, B.f, (k) => lm(k + 8), 4);
      paw(r, new F3(foot, LG.f, LG.s, LG.u).turn(pawTurn), vadd(foot, vmul(LG.u, 2)), lm(13), 0.9);
      points['paw_' + L.key] = vadd(foot, vmul(LG.f, 2.6));
      points['hock_' + L.key] = hock;
    }
  });

  // ---------------- хвосты-веера
  r.tag = 'tail';
  drawTails(r, Pf, p, tails, form, glow, points, jit);

  // ---------------- шея и голова
  const neckBase: V3 = Cf.p(5, 0, 3.5);
  let Hb = new F3(neckBase, Cf.f, Cf.s, Cf.u);
  Hb = Hb.pitch(sitA * 0.85 - (str ? str * 0.3 : 0));
  const neckUp = 0.95 + g(p, 'neck');
  const neckDir: V3 = vnorm(vadd(vmul(Hb.f, Math.cos(neckUp)), vmul(Hb.u, Math.sin(neckUp))));
  const neckLen = 10 + g(p, 'neckLen');
  const hYaw = g(p, 'headYaw') + curl * 2.0,
    hPitch = g(p, 'headPitch'),
    hRoll = g(p, 'headRoll');
  const rotV = (v: V3, k: V3, a: number): V3 => {
    const c = Math.cos(a),
      s = Math.sin(a),
      kn = vnorm(k);
    const d = kn[0] * v[0] + kn[1] * v[1] + kn[2] * v[2];
    return vadd(vadd(vmul(v, c), vmul(vcross(kn, v), s)), vmul(kn, d * (1 - c)));
  };
  const headC: V3 = vadd(neckBase, vmul(rotV(neckDir, Hb.u, hYaw * 0.35), neckLen));
  const Hf = new F3(headC, Hb.f, Hb.s, Hb.u).turn(hYaw).pitch(hPitch).roll(hRoll).scale(HEAD);
  r.tag = 'neck';
  {
    const NF = along(Cf.p(2, 0, 1), vadd(headC, vmul(Hf.f, -3)), Hb.f);
    const L = vlen(vsub(vadd(headC, vmul(Hf.f, -3)), Cf.p(2, 0, 1)));
    loft(
      r,
      [ring(NF, 0, 5.6, 5.6, 5, 0, 18 * deg), ring(NF, L * 0.55, 4.6, 4.4, 5, 0, 18 * deg), ring(NF, L, 4.2, 4.2, 5, 0, 18 * deg)].map((rg, i) => rg.map((v, j) => jit(v, 200 + i * 5 + j))),
      (i, j) => body(200 + i * 5 + j),
    );
    // нагрудник: ромб-складка на груди
    r.poly([Cf.p(9, 0, 4), Cf.p(8.5, 3.4, -1), Cf.p(6, 0, -8), Cf.p(8.5, -3.4, -1)].map((v, k) => jit(v, 230 + k)), body(231));
  }
  // шнурок с журавликом
  r.tag = 'cord';
  {
    const NF = along(Cf.p(2, 0, 1), headC, Hb.f);
    const L = vlen(vsub(headC, Cf.p(2, 0, 1)));
    const cordRing = ring(NF, L * 0.3, 5.4, 5.4, 10, -0.6);
    for (let j = 0; j < cordRing.length; j++) r.line(cordRing[j], cordRing[(j + 1) % cordRing.length], pick(RED, j % 3 === 0 ? 0.6 : 0.2), 0, 0.5);
    const low = cordRing[Math.round(cordRing.length * 0.62) % cordRing.length];
    const hang = vadd(low, [0, 0, -3.2]);
    r.line(low, hang, RED[2], 0, 0.5);
    points.charm = hang;
    drawCrane(r, vadd(hang, [0, 0, -1.2]), yaw + 0.6, 0.15, 0.55, form, glow);
  }
  r.tag = 'head';
  const H = drawHead(r, Hf, p, form, glow, jit, points);
  points.head = headC;
  return { points, eye: H };
}

/** Лапа: пятигранная «чашечка» с подушкой, складки пальцев. */
function paw(r: Rig, PF: F3, top: V3, m: Mat, k: number) {
  const base = ring(PF, 1.2, 2.4 * k, 1.1 * k, 5, 0.9, 0);
  const toe = ring(PF, 3.6, 1.6 * k, 0.9 * k, 5, 0.8, 0);
  const t: V3 = vadd(top, [0, 0, 0]);
  for (let j = 0; j < 5; j++) r.poly([t, base[j], base[(j + 1) % 5]], j % 2 ? facetShift(m) : m);
  loft(r, [base, toe], () => m, false, true);
  // складки пальцев
  for (const s of [-0.7, 0.7]) r.line(PF.p(3.2, s * k, 1.6 * k), PF.p(4.5, s * k, 0.6 * k), PAPER[1], 0, 0.6);
}

/** Голова: череп-клин, широкие скулы, длинная морда-конус, высокие уши, миндалевидные глаза, печать на лбу. */
function drawHead(r: Rig, Hf: F3, p: Pose, form: number, glow: number, jit: (v: V3, k: number) => V3, points: Record<string, V3>): V3 | null {
  const BR = bodyRamp(form);
  const head = (k: number) => facet('h', BR, 300 + k, glow);
  const mouth = g(p, 'mouth');
  // сечения черепа и морды по оси вперёд: затылок → скулы (самые широкие, ниже) → глаза → морда → нос
  const skull = [
    ring(Hf, -5.5, 4.8, 5.0, 6, 0.8),
    ring(Hf, -2.0, 8.4, 6.2, 6, -0.4, 0),
    ring(Hf, 1.6, 6.6, 5.4, 6, 0.0),
    ring(Hf, 4.8, 3.6, 3.4, 6, -1.0),
    ring(Hf, 8.2, 1.3, 1.4, 6, -1.6),
  ].map((rg, i) => rg.map((v, j) => jit(v, 320 + i * 6 + j)));
  // скулы оттянуты вниз-вбок острыми углами (лисья маска треугольником)
  for (const j of [2, 4]) skull[1][j] = vadd(skull[1][j], vmul(Hf.v(0, j === 2 ? 1 : -1, -0.6), 1.6));
  loft(r, skull, (i, j) => head(i * 6 + j), true, true);
  // нижняя челюсть: клин под мордой, опускается
  const Jf = Hf.at(-1, 0, -3).pitch(-mouth * 0.5).at(1, 0, 3);
  r.poly([Jf.p(0.5, -3.2, -3.2), Jf.p(0.5, 3.2, -3.2), Jf.p(7.6, 0, -2.9)], head(40));
  r.poly([Jf.p(0.5, -3.2, -3.2), Jf.p(7.6, 0, -2.9), Jf.p(3.6, 0, -4.8)], head(41));
  r.poly([Jf.p(0.5, 3.2, -3.2), Jf.p(7.6, 0, -2.9), Jf.p(3.6, 0, -4.8)], head(42));
  if (mouth > 0.1) {
    r.tag = 'mouth';
    r.poly([Hf.p(1.5, -2.4, -2.4), Hf.p(1.5, 2.4, -2.4), Hf.p(7.6, 0, -2.6), Jf.p(7.6, 0, -2.9)], { T: [RED[0], RED[1], RED[1], RED[2]], flat: 1 });
    points.mouth = Hf.p(6.6, 0, -2.8);
    r.tag = 'head';
  }
  // нос — чёрная капля туши
  r.ball(Hf.p(8.6, 0, -1.4), 1.05, { T: [INK, INK, hx('#3a2c30'), hx('#6a5a60')], spec: true });
  points.nose = Hf.p(9.4, 0, -1.4);
  // линия рта
  if (mouth < 0.1) for (const sd of [-1, 1]) r.line(Hf.p(8.2, 0, -2.5), Hf.p(5.2, sd * 2.2, -3.0), INK, 0, 0.8);
  points.chin = Jf.p(4, 0, -4.6);
  points.crown = Hf.p(-2, 0, 6.5);

  // печать на лбу: квадрат киновари с узлом внутри (абстрактный знак)
  {
    const S = Hf.at(1.2, 0, 4.4).pitch(-0.75);
    const seal = (a: number, b: number): V3 => S.p(0.35, a, b);
    const c = form > 0.3 ? RED[4] : RED[3];
    for (const [a0, b0, a1, b1] of [
      [-1.3, -1.3, 1.3, -1.3],
      [1.3, -1.3, 1.3, 1.3],
      [1.3, 1.3, -1.3, 1.3],
      [-1.3, 1.3, -1.3, -1.3],
      [-0.5, -0.5, 0.5, 0.5],
    ])
      r.line(seal(a0, b0), seal(a1, b1), c, form * 0.6, 1.4);
    points.seal = seal(0, 0);
  }

  // уши: два слоя — лицевая сторона красная, тыльная бумажная; −1 прижаты, +1 торчком; foldA — загнуто пополам
  for (const sd of [-1, 1]) {
    const e = sd < 0 ? g(p, 'earL') : g(p, 'earR');
    const fold = sd < 0 ? g(p, 'foldL') : g(p, 'foldR');
    const EF = Hf.at(-2.0, sd * 3.6, 4.4).roll(sd * (0.12 + Math.max(0, -e) * 0.9)).pitch(-e * 0.35).turn(sd * (0.08 - e * 0.25));
    r.tag = sd < 0 ? 'earL' : 'earR';
    // основание идёт поперёк головы: красная сторона смотрит вперёд, как раструб
    const bF = EF.p(0.3, -sd * 2.9, 0),
      bB = EF.p(-0.5, sd * 3.3, -0.6),
      tip0 = EF.p(-1.6, sd * 1.9, 12.5);
    // загнутое ухо: кончик складывается вперёд-вниз по линии середины
    const midF = vlerp(bF, tip0, 0.55),
      midB = vlerp(bB, tip0, 0.55);
    const hinge = vlerp(midF, midB, 0.5);
    const tip = fold ? vadd(hinge, vmul(vsub(tip0, hinge), Math.cos(fold * Math.PI * 0.9))) : tip0;
    const tipF = fold ? vadd(tip, vmul(EF.f, Math.sin(fold * Math.PI * 0.9) * 6)) : tip;
    const ridge = vadd(vlerp(bF, bB, 0.5), vmul(EF.f, -1.1));
    const back = facet('e', BR, 400 + sd, glow);
    const inner = paperMat(form > 0.4 ? RED.map((c, i) => mix(c, LANTERN[i], 0.25)) : RED, 0.05, glow * 0.6);
    // тыльная сторона (бумага) чуть позади
    const off = vmul(EF.f, -0.5);
    r.poly([vadd(bF, off), vadd(ridge, off), vadd(midF, off), vadd(midB, off)], back);
    r.poly([vadd(ridge, off), vadd(bB, off), vadd(midB, off)], facetShift(back));
    r.poly([vadd(midF, off), vadd(midB, off), vadd(tipF, off)], back);
    // лицевая — киноварь, по краю тонкая бумажная кромка
    r.poly([bF, ridge, midF], inner);
    r.poly([ridge, bB, midB, midF], facetShift(inner));
    r.poly([midF, midB, tipF], fold > 0.5 ? back : inner);
    points[sd < 0 ? 'earL' : 'earR'] = tipF;
    r.tag = 'head';
  }

  // глаза: миндаль чёрной туши, золотая радужка, зрачок, блик; красная «стрелка» к виску
  const lid = clamp(g(p, 'lid')),
    look: [number, number] = [g(p, 'eyeX'), g(p, 'eyeY')],
    cross = g(p, 'cross'),
    pupil = clamp(g(p, 'pupil', 0.3));
  let eye: V3 | null = null;
  for (const sd of [-1, 1]) {
    const lidHere = clamp(lid + (sd > 0 ? g(p, 'winkR') : g(p, 'winkL')));
    const happy = g(p, 'happyEyes');
    const EF = Hf.at(2.6, sd * 3.7, 1.7).turn(sd * 0.6).roll(sd * 0.12);
    // плоскость глаза: s — вдоль миндаля (наружу-назад), u — вверх; f — нормаль наружу
    const pt = (a: number, b: number, out = 0.25): V3 => EF.p(out, sd * a, b);
    const outer = (k: number): V3[] => {
      const v: V3[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        const x = Math.cos(a) * 2.2 * k,
          yy = Math.sin(a) * (Math.sin(a) > 0 ? 1.25 : 1.05) * k;
        v.push(pt(x - (x > 0 ? 0 : 0) + Math.max(0, x) * 0.25, yy * (1 - lidHere * (Math.sin(a) > 0 ? 1 : 0.15)) - lidHere * 0.4));
      }
      return v;
    };
    r.tag = sd < 0 ? 'eyeL' : 'eyeR';
    if (lidHere > 0.85 || happy > 0.5) {
      // закрыт: дуга туши (вверх — довольный, вниз — сонный)
      const k = happy > 0.5 ? 1 : -0.4;
      for (let i = 0; i < 4; i++) {
        const a0 = -2 + i,
          a1 = -1 + i;
        r.line(pt(a0, k * (1 - Math.abs(a0) * 0.35) * 0.9), pt(a1, k * (1 - Math.abs(a1) * 0.35) * 0.9), INK, 0, 1.2);
      }
    } else {
      r.poly(outer(1.4), { T: [INK, INK, INK, INK], flat: 0 }, 0.3);
      const iris = form > 0.5 ? LANTERN : GOLD;
      const ix = look[0] * 0.7 - sd * cross * 0.7,
        iy = look[1] * 0.4;
      const irisPts: V3[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        irisPts.push(pt(ix + Math.cos(a) * 1.5, iy + Math.sin(a) * Math.min(1.15, 1.25 * (1 - lidHere)) - lidHere * 0.3, 0.45));
      }
      r.poly(irisPts, { T: [iris[2], iris[3], iris[4], iris[5]], glow: 0.35 + form * 0.6, pat: (_q, l) => pick(iris, l + 0.3) }, 0.6);
      if (form < 0.6) {
        const pw = 0.35 + pupil * 0.45;
        r.poly([pt(ix - pw, iy, 0.6), pt(ix, iy + 0.9 - lidHere * 0.6, 0.6), pt(ix + pw, iy, 0.6), pt(ix, iy - 0.9, 0.6)], { T: [INK, INK, INK, INK], flat: 0 }, 0.9);
      }
      r.dot(pt(ix - 0.6, iy + 0.5, 0.7), hx('#ffffff'), 0, 1, 1.2);
      r.markEye(r.size - 3, sd, lidHere < 0.6);
    }
    // красная стрелка от внешнего угла к виску
    r.line(pt(2.1, 0.3, 0.2), pt(3.4, 1.0, 0.1), RED[3], 0, 0.8);
    points[sd < 0 ? 'eyeL' : 'eyeR'] = pt(0, 0, 0.6);
    if (sd > 0) eye = pt(0, 0, 0.6);
  }
  r.tag = 'head';
  return eye;
}

/** Хвосты: веера гармошкой из крестца. Кончики окунуты в индиго. */
function drawTails(r: Rig, Pf: F3, p: Pose, T: TailSet, form: number, glow: number, points: Record<string, V3>, jit: (v: V3, k: number) => V3) {
  const n9 = clamp((T.count - 3) / 6);
  const count = Math.max(1, Math.ceil(T.count - 1e-6));
  const base = Pf.p(-4.5, 0, 3.2);
  const BR = bodyRamp(form);
  const tipR = form > 0.4 ? INDIGO.map((c, i) => mix(c, LANTERN[i], 0.08 * form)) : INDIGO;
  for (let i = 0; i < count; i++) {
    // раскладка: 3 хвоста — левее, по центру, правее; 9 — полукругом веера
    const slot = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const grow = i < Math.floor(T.count) ? 1 : clamp(T.count - Math.floor(T.count));
    const spread = lerp(0.55, 1.25, n9) * (0.35 + T.fan * 0.65);
    const wr = T.wrap ?? 0;
    const yawT = slot * spread * (1 - Math.abs(wr) * 0.6) + T.sway * 0.18 * Math.sin(T.phase - i * 0.6) + wr * 1.1;
    const pitchT = (0.65 + T.up * 0.55 + (1 - Math.abs(slot)) * 0.25 * (0.5 + T.fan) - Math.abs(slot) * 0.15) * (1 - Math.abs(wr)) + Math.abs(wr) * (0.08 + i * 0.05);
    // ось хвоста: назад, вверх по pitchT, вбок по yawT
    let dir: V3 = vnorm(vadd(vadd(vmul(Pf.f, -Math.cos(pitchT) * Math.cos(yawT)), vmul(Pf.s, Math.sin(yawT) * Math.cos(pitchT) * 1.1)), vmul(Pf.u, Math.sin(pitchT))));
    const len = (lerp(27, 30, n9) + T.fan * 2) * (0.2 + 0.8 * grow);
    const widthMax = lerp(7.4, 6.0, n9) * (0.4 + 0.6 * grow);
    const N = 9,
      RN = 8;
    // хвост — объёмная складка: сечение-восьмигранник (ширина поперёк оси, толщина — по нормали), грани гофрированы
    const sections: V3[][] = [];
    let at = vadd(base, vmul(Pf.s, slot * 1.5));
    const wobble = T.sway * 0.08;
    let tip: V3 = at;
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      // ось изгибается: к кончику чуть вниз и с запаздыванием качания
      // обвитый хвост загибается вперёд вдоль бока: ось поворачивает вокруг вертикали к кончику
      const curlA = wr * u * 1.9;
      const dirC: V3 = curlA ? vnorm(vadd(vmul(dir, Math.cos(curlA)), vmul(vnorm(vcross(Pf.u, dir)), Math.sin(curlA)))) : dir;
      const kinked = T.kink && i === (T.kinkAt ?? count - 1) && u > 0.7 ? T.kink * 2.4 : 0;
      const bendDir = vnorm(vadd(vadd(dirC, vmul(Pf.u, -kinked)), vadd(vmul(Pf.u, -0.18 * u * u * (1 - Math.abs(wr))), vmul(Pf.s, wobble * Math.sin(T.phase - i * 0.6 - u * 2.2)))));
      const wid = widthMax * (u < 0.5 ? 0.38 + (u / 0.5) * 0.62 : 1 - ((u - 0.5) / 0.5) ** 1.5);
      const side = vnorm(vcross(bendDir, Pf.u));
      const thick = vnorm(vcross(side, bendDir));
      const th = wid * (0.4 + 0.1 * T.fan) + 0.3;
      if (k === N) tip = at;
      else {
        const sec: V3[] = [];
        for (let j = 0; j < RN; j++) {
          const ang = Math.PI / 2 - (j / RN) * TAU;
          const pl = j % 2 ? 0.8 : 1;
          sec.push(jit(vadd(at, vadd(vmul(side, Math.cos(ang) * wid * pl), vmul(thick, Math.sin(ang) * th * pl))), 500 + i * 90 + k * 9 + j));
        }
        sections.push(sec);
      }
      at = vadd(at, vmul(bendDir, len / N));
    }
    // кончик в индиго: граница мазка неровная (у каждой грани свой порог)
    const tipFace = (k: number, j: number) => (k + 0.5) / N + 0.07 * (((j * 7 + k * 3 + i) % 3) - 1) > 0.66;
    const tm = (k: number, j: number) => {
      const ink = tipFace(k, j);
      return facet(ink ? 'ti' : 't', ink ? tipR : BR, i * 97 + k * 8 + j, glow * (ink ? 0.2 : 1));
    };
    loft(r, sections, tm);
    const last = sections[sections.length - 1];
    for (let j = 0; j < RN; j++) r.poly([last[j], last[(j + 1) % RN], tip], j % 2 ? facetShift(tm(N - 1, j)) : tm(N - 1, j));
    // у корня — шов к телу
    {
      const first = sections[0];
      const c = vmul(first.reduce((q, v) => vadd(q, v), [0, 0, 0] as V3), 1 / RN);
      for (let j = 0; j < RN; j++) r.poly([c, first[(j + 1) % RN], first[j]], tm(0, j));
    }
    void tip;
    // зубчатая кромка индиго: мазок кисти неровный
    const edge = sections[Math.round(N * 0.62)];
    for (let z = 0; z < RN; z += 2) r.line(edge[z], vadd(edge[z], vmul(dir, -1.4 - (z % 4) * 0.6)), tipR[2], 0, 0.3);
    points['tail' + i] = at;
    if (i === Math.floor(count / 2)) points.tailTip = at;
    void dir;
  }
}

/**
 * Журавлик оригами: ромб тела, два крыла, шея и хвост — острые клинья. `head` — курс, `flap` 0…1 — взмах,
 * `size` — масштаб (1 ≈ 9 px в размах).
 */
export function drawCrane(r: Rig, at: V3, head: number, flap: number, size: number, form = 0, glow = 0) {
  const F = F3.yaw(head, at).scale(size);
  const R = form > 0.5 ? LANTERN : PAPER;
  const m = facet('c', R, 900, glow);
  const m2 = facetShift(m);
  const w = Math.sin(flap * Math.PI) * 0.9;
  const tag = r.tag;
  r.tag = 'crane';
  // тело — ромб из двух треугольников по килю
  r.poly([F.p(-3, 0, 0), F.p(3, 0, 0), F.p(0, 0, -1.6)], m);
  r.poly([F.p(-3, 0, 0), F.p(3, 0, 0), F.p(0, 0, 1.0)], m2);
  // крылья: от спины вверх-наружу
  for (const sd of [-1, 1]) r.poly([F.p(-1.6, 0, 0.4), F.p(1.6, 0, 0.4), F.p(-0.6, sd * 5.2, 0.6 + w * 3.2)], sd > 0 ? m : m2);
  // шея вперёд-вверх с клювом-изломом, хвост назад-вверх
  r.poly([F.p(2.2, 0, 0), F.p(3.2, 0, -0.6), F.p(5.6, 0, 3.4)], m2);
  r.poly([F.p(5.6, 0, 3.4), F.p(6.6, 0, 2.6), F.p(5.0, 0, 2.8)], m);
  r.poly([F.p(-2.2, 0, 0), F.p(-3.2, 0, -0.6), F.p(-5.8, 0, 3.0)], m);
  r.tag = tag;
}
