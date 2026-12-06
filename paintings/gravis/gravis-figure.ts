// Гравис — чёрная пантера, бог тяжести, который всё равно кот. Объёмная фигура на риге f15 (тот же свет и контур, что
// у боссов «Каторги»): свой скелет — позвоночник дугой Безье от таза к груди, четыре ноги на IK (локоть назад,
// колено вперёд, у задней — пястная кость и скакательный сустав), шея и голова на треть крупнее настоящей,
// хвост из двенадцати звеньев с запаздыванием. На нём каменные пластины (корона, наплечники, пять плит по хребту,
// щитки на бёдрах) с лаймовыми трещинами, ошейник из семи камешков на орбите, латунный отвес на шнурке, рядом
// любимый камень и мотылёк. Всё это — в одном риге: буфер глубины сам решает, что спереди, что сзади.
// Мир рига: x — восток, y — к зрителю, z — вверх, в пикселях картины; начало — точка между лапами на земле.
import { hx, ik, mixc, TAU } from '../../tools/creatures/kit/f11-mobkit';
import { F3, Rig, vadd, vcross, vlen, vlerp, vmul, vnorm, vsub, type Mat, type RGBA, type V3 } from '../../tools/creatures/rig/f15-rig';

export type Pose = Record<string, number>;
export const g = (p: Pose, k: string, d = 0) => p[k] ?? d;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};

// ------------------------------------------------------------------ краски
export interface GravisColors {
  fur: string[]; // 4: тень → блик
  muzzle: string[]; // 4: морда чуть светлее, чтобы читалось лицо
  furSheen: string; // фиолетовый отлив по шерсти
  rosette: string; // призрачные пятна
  stone: string[]; // 4
  power: string[]; // 3: тёмный, лайм, светлый
  eye: string[]; // 4: радужка
  brass: string[]; // 4
  inner: string[]; // ухо, нёбо
  tongue: string;
  nose: string;
  pebble: string[]; // 4: любимая галька
  quartz: string;
  moth: string[]; // 4
  bounce: string; // отсвет земли снизу
  stones: string[][]; // породы плит
  gems: string[][]; // камешки ошейника
  gloss: string[]; // 3: прядки блеска шерсти
  claw?: string; // кончики когтей
  glint?: string; // блик на гранях камней ошейника
}
export const COLORS: Record<string, GravisColors> = {
  sunset: {
    fur: ['#0c0a14', '#1b1528', '#302646', '#56487a'],
    furSheen: '#8a70a0',
    rosette: '#150f1e',
    stone: ['#2f272e', '#4d4248', '#7a6a6a', '#ab9a8f'],
    power: ['#5f8f10', '#c6ff3a', '#efffc2'],
    eye: ['#c26a0c', '#f2a41e', '#ffd84a', '#fff6b8'],
    muzzle: ['#1c1626', '#3a3050', '#645684', '#9a8abc'],
    brass: ['#4a2e12', '#86601f', '#c89a3c', '#f6dc8a'],
    inner: ['#4a2a3a', '#6e3e52', '#965a70', '#b87a8e'],
    tongue: '#c25368',
    nose: '#0a0810',
    pebble: ['#4b4650', '#77717a', '#a29ca2', '#d2ccd0'],
    quartz: '#f4efe6',
    moth: ['#6a5640', '#a08a66', '#d2c09a', '#f2e6c8'],
    bounce: '#3a2026',
    stones: [
      ['#2f272e', '#4d4248', '#7a6a6a', '#ab9a8f'],
      ['#33241f', '#55392d', '#86604a', '#b88e6e'],
      ['#22252e', '#373d4a', '#5a6272', '#8c94a2'],
      ['#3a2e1e', '#5e4a2c', '#8f7444', '#c4a46a'],
      ['#1e1a20', '#322c34', '#524850', '#7e727a'],
    ],
    gems: [
      ['#3e1414', '#6e2620', '#a8443a', '#de7a64'],
      ['#4b4650', '#77717a', '#a29ca2', '#d2ccd0'],
      ['#1c2a30', '#2e4a52', '#4e7a80', '#88b4b2'],
      ['#4a3418', '#7a5a28', '#b08a48', '#e2c48a'],
      ['#2a1e34', '#463058', '#6e5088', '#a888c0'],
    ],
    gloss: ['#382c50', '#4a3c6a', '#665490'],
  },
};
// облики: та же пантера, но шерсть ловит свет своего часа — отсвет земли снизу и блики прядей
COLORS.moon = {
  ...COLORS.sunset,
  furSheen: '#7a88b8',
  bounce: '#141a30',
  gloss: ['#2a3050', '#38426c', '#52609a'],
  inner: ['#3a2a40', '#5a3e5c', '#7a5a7e', '#9a7aa0'],
  glint: '#e6eeff',
};
COLORS.dawn = {
  ...COLORS.sunset,
  furSheen: '#a8889a',
  bounce: '#4a3424',
  gloss: ['#40304a', '#584466', '#7a6088'],
  glint: '#fff8e0',
};
let colors = COLORS.sunset;
const CLAW = '#cfc4d6';
const GLINT = '#fff3dc';
export const useColors = (k: string) => (colors = COLORS[k] ?? COLORS.sunset);
export const gravisColors = () => colors;

const T4 = (a: string[], glow = 0): Mat => ({ T: [hx(a[0]), hx(a[1]), hx(a[2]), hx(a[3])], glow });
function mats(form: number, hum: number) {
  const C = colors;
  const fur = T4(C.fur);
  const muzzle = T4(C.muzzle);
  const head = T4(C.fur);
  const furSoft = T4([C.fur[0], C.fur[1], C.fur[2], C.furSheen]);
  const ros = hx(C.rosette),
    sheen = hx(C.furSheen),
    starLime = hx(C.power[2]),
    starDim = mixc(hx(C.power[0]), hx(C.fur[1]), 0.45);
  const bounce = hx(C.bounce),
    bounceDim = mixc(hx(C.bounce), hx(C.fur[0]), 0.55);
  // Шерсть: короткие пряди и призрачные розетки (у чёрной пантеры пятна видны только в отблеске). Во второй форме
  // розетки загораются созвездием.
  const rosettes = (q: V3) => {
    const a = Math.sin(q[0] * 7.1 + q[2] * 3.3) * Math.sin(q[1] * 6.3 - q[0] * 2.1) * Math.sin(q[2] * 5.7 + q[1] * 1.7);
    return Math.abs(a) > 0.32 && Math.abs(a) < 0.45;
  };
  for (const m of [fur, furSoft]) {
    m.pat = (q, l) => {
      // тёплый отсвет песка снизу: в самой тени — редкая сетка тёплого тона (закат отражается от карниза)
      if (l < 0.16 && q[2] < -0.35) {
        const k = Math.sin(q[0] * 41 + q[1] * 37) + Math.sin(q[1] * 29 - q[2] * 33);
        if (k > 0.9) return bounce;
        if (k > 0.2) return bounceDim;
      }
      const strand = Math.sin(q[0] * 23 + q[1] * 15 + q[2] * 7) * Math.cos(q[2] * 11 - q[1] * 9);
      if (l > 0.42 && l < 0.8 && rosettes(q)) return form > 0.5 ? (Math.sin(q[0] * 13 + q[1] * 11) > 0.85 ? starLime : starDim) : ros;
      if (strand > 0.93) return l > 0.74 ? sheen : l > 0.3 ? m.T[2] : null;
      return null;
    };
    if (form > 0) m.gpat = (q) => (rosettes(q) && Math.sin(q[0] * 13 + q[1] * 11) > 0.85 ? form * 0.9 : 0);
  }
  const lime = hx(C.power[1]),
    limeHi = hx(C.power[2]);
  // Камень: зерно и лаймовые трещины (свет силы). «Мур» Грависа — гул пластин: трещины горят ровнее.
  const crack = (q: V3) => Math.abs(Math.sin(q[0] * 3.1 + Math.sin(q[1] * 2.7) * 1.2 + q[2] * 1.3)) < 0.05 + hum * 0.04;
  const stoneOf = (ramp: string[]) => {
    const m = T4(ramp);
    m.pat = (q, l) => {
      if (crack(q)) return l > 0.5 ? limeHi : lime;
      const grain = Math.sin(q[0] * 31 + q[1] * 17) * Math.sin(q[1] * 23 - q[2] * 19);
      return grain > 0.82 ? m.T[l > 0.4 ? 3 : 1] : null;
    };
    m.gpat = (q) => (crack(q) ? 0.75 + hum * 0.25 : 0);
    return m;
  };
  const stone = stoneOf(C.stone);
  // плиты собраны из разных пород, как галька на карнизе: у каждой свой оттенок
  const stones = C.stones.map(stoneOf);
  const power = { T: [hx(C.power[0]), lime, lime, limeHi], glow: 0.9 } as Mat;
  const powerSoft = { ...power, soft: true } as Mat;
  const eye = T4(C.eye, 0.25);
  eye.spec = true;
  const brass = T4(C.brass);
  brass.spec = true;
  const inner = T4(C.inner);
  const nose = { T: [hx(C.nose), hx(C.nose), mixc(hx(C.nose), sheen, 0.4), sheen] } as Mat;
  const tongue = { T: [mixc(hx(C.tongue), hx('#000000'), 0.45), mixc(hx(C.tongue), hx('#000000'), 0.2), hx(C.tongue), mixc(hx(C.tongue), hx('#ffffff'), 0.35)] } as Mat;
  const mouth = { T: [hx('#1a0810'), hx('#2e1018'), hx('#4a1a26'), hx('#5e2430')] } as Mat;
  const tooth = T4(['#8c8680', '#c8c2b8', '#ece6dc', '#ffffff']);
  const pebble = T4(C.pebble);
  pebble.spec = true;
  const moth = T4(C.moth);
  const mothBody = T4([C.moth[0], C.moth[0], C.moth[1], C.moth[2]]);
  const gems = C.gems.map((r) => {
    const m = T4(r);
    m.spec = true;
    return m;
  });
  return { stones, gems, fur, muzzle, head, furSoft, stone, power, powerSoft, eye, brass, inner, nose, tongue, mouth, tooth, pebble, moth, mothBody };
}
export type Mats = ReturnType<typeof mats>;

// ------------------------------------------------------------------ геометрия
const bez = (a: V3, c: V3, b: V3, u: number): V3 => vadd(vadd(vmul(a, (1 - u) ** 2), vmul(c, 2 * u * (1 - u))), vmul(b, u * u));
const bezD = (a: V3, c: V3, b: V3, u: number): V3 => vadd(vmul(vsub(c, a), 2 * (1 - u)), vmul(vsub(b, c), 2 * u));
/** Рамка в точке o: «вперёд» по f, «вверх» ближе к u. */
function frameAlong(o: V3, f: V3, upHint: V3): F3 {
  const F = vnorm(f);
  let S = vcross(upHint, F);
  if (vlen(S) < 1e-4) S = vcross([0, 1, 0], F);
  S = vnorm(S);
  // F3 хранит s «вправо» (s = u × f): при f на восток и u вверх s смотрит на юг, к зрителю
  return new F3(o, F, S, vnorm(vcross(F, S)));
}
/** Поворот вектора v вокруг оси k на угол a (Родриг). */
function rot(v: V3, k: V3, a: number): V3 {
  const c = Math.cos(a),
    s = Math.sin(a),
    kn = vnorm(k);
  const d = kn[0] * v[0] + kn[1] * v[1] + kn[2] * v[2];
  return vadd(vadd(vmul(v, c), vmul(vcross(kn, v), s)), vmul(kn, d * (1 - c)));
}

export interface Built {
  points: Record<string, V3>;
  eye: V3 | null;
}

/** Размеры (пиксели картины). */
/** Голова крупнее настоящей (лицо должно читаться в маленькой картине). */
export const HEAD = 1.18;
/** Радиус внутреннего кольца второй формы (внешнее — ×1,59). */
export const RING_R = 37;
export const DIM = {
  hipZ: 25,
  shoulderZ: 24,
  foreX: 20,
  hindX: -19,
  footS: 6,
  upperFore: 12.6,
  lowerFore: 12.2,
  thigh: 12.8,
  shin: 12.6,
  tailSeg: 4.6,
  tailN: 12,
};

/** Куда смотрят ступни в покое (рамка земли героя). */
export const restFeet: Record<string, V3> = {
  fl: [DIM.foreX, -DIM.footS, 0],
  fr: [DIM.foreX, DIM.footS, 0],
  hl: [DIM.hindX, -DIM.footS - 0.5, 0],
  hr: [DIM.hindX, DIM.footS + 0.5, 0],
};

/**
 * Нарисовать Грависа. `yaw` — курс тела на картине (0 — на восток, π/2 — к зрителю). `feet` — точки ступней в рамке
 * земли (вперёд, вправо, вверх) — их ставит походка или поза. Хвост — двенадцать углов (рысканье, тангаж) от позы.
 */
export function drawGravis(r: Rig, p: Pose, yaw: number, feet: Record<string, V3>, tail: [number, number][]): Built {
  const form = g(p, 'form'),
    hum = g(p, 'hum');
  const M = mats(form, hum);
  const points: Record<string, V3> = {};

  // ---------------- корпус
  const sit = smooth(g(p, 'sit')),
    lie = smooth(g(p, 'lie')),
    curl = g(p, 'curl');
  const crouch = g(p, 'crouch');
  // Земля героя: курс и сдвиг (сам он может уйти от точки ног в трюке)
  const G = F3.yaw(yaw + g(p, 'turn'), [g(p, 'x'), g(p, 'y'), g(p, 'z')]);
  const lift = g(p, 'lift'); // над землёй (прыжок, парение)
  const drop = crouch * 6 + sit * 14 + lie * 14.5 - lift;
  // Центр тела: качается, кувыркается вокруг середины
  const C0 = G.at(0, 0, 31 - drop + g(p, 'bob'));
  let B = C0.pitch(g(p, 'pitch')).roll(g(p, 'roll')).turn(g(p, 'yawB'));
  // Сидит: корпус поворачивается вокруг тазобедренного сустава грудью вверх
  const sitA = sit * 0.95 + g(p, 'rear');
  if (sitA) B = B.at(-19, 0, -2).pitch(-sitA).at(19, 0, 2);
  // Потягивание: грудь вниз, зад вверх
  const str = g(p, 'stretch');
  if (str) B = B.at(-19, 0, 0).pitch(str * 0.32).at(19, 0, 0);
  const bend = g(p, 'bend') + curl * 1.0,
    arch = g(p, 'arch');
  const P0: V3 = B.p(-19, 0, 1);
  const C1: V3 = B.p(18 - curl * 4, 0, -1 + g(p, 'chestDip'));
  // изгиб: точка управления уходит вбок (калачик) и вверх (горб)
  const ctrl: V3 = vadd(B.p(0, 0, 2 + arch * 6), vmul(B.s, bend * 14));
  // калачик: грудь заворачивает к хвосту
  const chestPos = curl ? vadd(C1, vmul(B.s, curl * 16)) : C1;
  const pelvisPos = curl ? vadd(vadd(P0, vmul(B.s, curl * 4)), vmul(B.f, curl * 2)) : P0;
  const spine = (u: number) => bez(pelvisPos, ctrl, chestPos, u);
  const spineF = (u: number) => frameAlong(spine(u), bezD(pelvisPos, ctrl, chestPos, u), B.u);
  const Pf = spineF(0),
    Mf = spineF(0.5),
    Cf = spineF(1);
  const breathe = g(p, 'breathe');

  r.tag = 'torso';
  r.ell(Pf, [-1, 0, 0], [13, 9.6, 10.2], M.fur);
  r.ell(Mf, [0, 0, 0.4 - breathe * 0.4], [14, 8.6 + breathe * 0.5, 7.6 + breathe * 0.5], M.fur);
  r.ell(Cf, [0, 0, -2.2 - breathe * 0.3], [12.5, 10.4 + breathe * 0.6, 11.8 + breathe * 0.5], M.fur);
  // мышцы: гребень лопаток (ходят на шаге), бёдра
  const scap = g(p, 'scapL'),
    scapR = g(p, 'scapR');
  r.ell(Cf, [2, -5.5, 7.5 + scap * 2], [6.2, 3.4, 4], M.furSoft);
  r.ell(Cf, [2, 5.5, 7.5 + scapR * 2], [6.2, 3.4, 4], M.furSoft);
  r.tag = 'haunch';
  r.ell(Pf, [-2, -6.5, -2.5], [9, 4, 9], M.furSoft);
  r.ell(Pf, [-2, 6.5, -2.5], [9, 4, 9], M.furSoft);
  // блеск шерсти: прядки ложатся назад по телу
  r.tag = 'torso';
  const back = (F: F3) => vmul(vadd(F.f, vmul(F.u, 0.25)), -1);
  gloss(r, Pf, [-1, 0, 0], [13, 9.6, 10.2], 110, 1, back(Pf), 2.2, 0.4);
  gloss(r, Mf, [0, 0, 0.4 - breathe * 0.4], [14, 8.6 + breathe * 0.5, 7.6 + breathe * 0.5], 90, 2, back(Mf), 2.2, 0.4);
  gloss(r, Cf, [0, 0, -2.2 - breathe * 0.3], [12.5, 10.4 + breathe * 0.6, 11.8 + breathe * 0.5], 110, 3, back(Cf), 2.2, 0.4);
  shade(r, Pf, [-1, 0, 0], [13, 9.6, 10.2], 120, 11, back(Pf));
  shade(r, Mf, [0, 0, 0.4 - breathe * 0.4], [14, 8.6 + breathe * 0.5, 7.6 + breathe * 0.5], 100, 12, back(Mf));
  shade(r, Cf, [0, 0, -2.2 - breathe * 0.3], [12.5, 10.4 + breathe * 0.6, 11.8 + breathe * 0.5], 110, 13, back(Cf));
  rosettes(r, Pf, [-1, 0, 0], [13, 9.6, 10.2], 16, 1);
  rosettes(r, Mf, [0, 0, 0.4 - breathe * 0.4], [14, 8.6 + breathe * 0.5, 7.6 + breathe * 0.5], 18, 2);
  rosettes(r, Cf, [0, 0, -2.2 - breathe * 0.3], [12.5, 10.4 + breathe * 0.6, 11.8 + breathe * 0.5], 12, 3);
  for (const sd of [-1, 1]) {
    gloss(r, Cf, [2, sd * 5.5, 7.5 + (sd < 0 ? scap : scapR) * 2], [6.2, 3.4, 4], 30, 4 + sd, back(Cf), 1.8);
    gloss(r, Pf, [-2, sd * 6.5, -2.5], [9, 4, 9], 45, 7 + sd, vmul(Pf.u, -1), 2);
  }
  // живот снизу — светлее не бывает: чёрная пантера, только тень
  points.chest = Cf.p(10, 0, -4);
  points.back = Mf.p(0, 0, 9);
  points.rump = Pf.p(-12, 0, 2);
  points.belly = Mf.p(0, 0, -8);

  // ---------------- ноги
  const legs: { key: string; hip: V3; fore: boolean; side: number }[] = [
    { key: 'fl', hip: Cf.p(4, -5.9, -6), fore: true, side: -1 },
    { key: 'fr', hip: Cf.p(4, 5.9, -6), fore: true, side: 1 },
    { key: 'hl', hip: Pf.p(-1, -6.2, -3), fore: false, side: -1 },
    { key: 'hr', hip: Pf.p(-1, 6.2, -3), fore: false, side: 1 },
  ];
  // В прыжке и кувырке лапы привязаны к телу (поджаты и кувыркаются с ним), на земле — к земле.
  // footBody 0 — земля, 1 — тело; оси ноги смешиваются так же, поэтому переход плавный.
  const fb = clamp(g(p, 'footBody'));
  const mixAx = (a: V3, b: V3) => (fb ? vnorm(vlerp(a, b, fb)) : a);
  const LG = new F3(G.o, mixAx(G.f, B.f), mixAx(G.s, B.s), mixAx(G.u, B.u));
  for (const L of legs) {
    const fp = feet[L.key];
    const onGround: V3 = G.p(fp[0], fp[1], fp[2]);
    const foot: V3 = fb ? vlerp(onGround, B.p(fp[0], fp[1], fp[2] - (31 - drop - lift)), fb) : onGround;
    // поворот кисти: вытянута вперёд, когда лапа лежит (сфинкс) или тянется
    const reach = g(p, 'reach_' + L.key);
    r.tag = L.key;
    if (L.fore) {
      const wrist: V3 = vadd(foot, vadd(vmul(LG.u, 2.6 * (1 - lie * 0.6)), vmul(LG.f, -1.2 + lie * -2.5 - reach * 2)));
      // локоть назад; лёжа — назад и вбок
      const pole = vadd(vmul(B.f, -1), vmul(LG.s, L.side * (0.25 + lie * 0.9)));
      const elbow = ik(L.hip, wrist, DIM.upperFore, DIM.lowerFore, pole);
      r.cap(L.hip, elbow, 4.8, 3.4, M.fur);
      r.cap(elbow, wrist, 3.3, 2.6, M.fur);
      glossCap(r, L.hip, elbow, 4.1, 9, 11 + L.side);
      glossCap(r, elbow, wrist, 2.9, 7, 13 + L.side, 1.4);
      r.cap(wrist, vadd(foot, vmul(LG.u, 0.8)), 2.6, 2.6, M.fur);
      // лапа: подушка и три пальца
      const pf = new F3(foot, LG.f, LG.s, LG.u).turn(g(p, 'pawTurn_' + L.key)).pitch(g(p, 'pawPitch_' + L.key));
      r.ell(pf, [1.2, 0, 1.4], [3.8, 3, 1.9], M.fur);
      for (const t of [-1, 0, 1]) r.ell(pf, [3.6, t * 1.5, 1.2], [1.3, 1.05, 1.1], M.furSoft);
      // кончики когтей чуть видны из шерсти
      for (const t of [-1, 0, 1]) r.line(pf.p(4.5, t * 1.5, 1.0), pf.p(5.3, t * 1.6, 0.5), hx(colors.claw ?? CLAW), 0, 0.4);
      points['paw_' + L.key] = pf.p(4, 0, 1.4);
      points['wrist_' + L.key] = wrist;
    } else {
      // задняя: ступня, плюсна вверх-назад к скакательному суставу, голень, бедро
      const sitFold = Math.max(sit, lie);
      const hock: V3 = vadd(foot, vadd(vmul(LG.u, 7.5 * (1 - sitFold) + 1.8 * sitFold), vmul(LG.f, -3.2 - sitFold * 6)));
      const knee = ik(L.hip, hock, DIM.thigh, DIM.shin, vadd(vmul(B.f, 1), vmul(LG.s, L.side * 0.15)));
      r.cap(L.hip, knee, 6, 4.2, M.fur);
      r.cap(knee, hock, 3.9, 2.5, M.fur);
      glossCap(r, L.hip, knee, 5.1, 10, 21 + L.side);
      glossCap(r, knee, hock, 3.2, 7, 23 + L.side, 1.4);
      r.cap(hock, vadd(foot, vmul(LG.u, 1.2)), 2.4, 2.4, M.fur);
      const pf = new F3(foot, LG.f, LG.s, LG.u).turn(g(p, 'pawTurn_' + L.key));
      r.ell(pf, [0.8, 0, 1.3], [3.6, 2.8, 1.8], M.fur);
      for (const t of [-1, 0, 1]) r.ell(pf, [3.2, t * 1.4, 1.1], [1.2, 1, 1], M.furSoft);
      for (const t of [-1, 0, 1]) r.line(pf.p(4.1, t * 1.4, 0.9), pf.p(4.9, t * 1.5, 0.4), hx(colors.claw ?? CLAW), 0, 0.4);
      points['paw_' + L.key] = pf.p(3.5, 0, 1.3);
      points['hock_' + L.key] = hock;
    }
  }

  // ---------------- хвост
  r.tag = 'tail';
  {
    let at: V3 = Pf.p(-11, 0, 3.5);
    // исходное направление — назад и вниз
    let dir: V3 = vnorm(vadd(vmul(Pf.f, -1), vmul(Pf.u, -0.35)));
    const up = Pf.u;
    let radius = 3.1;
    for (let i = 0; i < DIM.tailN; i++) {
      const [yawA, pitchA] = tail[i] ?? [0, 0];
      dir = vnorm(rot(rot(dir, up, yawA), vcross(dir, up), -pitchA));
      const next = vadd(at, vmul(dir, DIM.tailSeg));
      const r1 = i === DIM.tailN - 1 ? 2.4 : 3.0 - i * 0.02;
      r.cap(at, next, radius, r1, i > 8 ? M.furSoft : M.fur);
      glossCap(r, at, next, (radius + r1) / 2, 4, 31 + i, 1.6);
      radius = r1;
      at = next;
      if (i === 5) points.tailMid = at;
    }
    // кисточка на кончике: шерсть распушена, светлее на изломе
    {
      const e1 = vnorm(vcross(dir, Math.abs(dir[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
      const e2 = vcross(dir, e1);
      const tuft = [hx('#6a5a8e'), hx('#8a7ab0')];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const side = vadd(vmul(e1, Math.cos(a) * 1.6), vmul(e2, Math.sin(a) * 1.6));
        r.line(vadd(at, vmul(side, 0.6)), vadd(vadd(at, vmul(dir, 2.4)), side), tuft[k % 2], 0, 0.45);
      }
    }
    points.tailTip = at;
  }

  // ---------------- шея и голова
  const neckBase: V3 = Cf.p(8, 0, 4);
  // голова: относительно груди, но сидя и лёжа выравнивается к горизонту
  let Hb = new F3(neckBase, Cf.f, Cf.s, Cf.u);
  Hb = Hb.pitch(sitA * 0.92 - (str ? str * 0.32 : 0));
  // направление шеи: вперёд-вверх; `neck` поднимает голову
  const neckUp = 1.28 + g(p, 'neck');
  const neckDir: V3 = vnorm(vadd(vmul(Hb.f, Math.cos(neckUp)), vmul(Hb.u, Math.sin(neckUp))));
  const neckLen = 12.5 + g(p, 'neckLen');
  // голова поворачивается: рысканье по вертикали тела, кивок — вокруг своей оси
  const hYaw = g(p, 'headYaw') + curl * 2.2,
    hPitch = g(p, 'headPitch'),
    hRoll = g(p, 'headRoll');
  const headC: V3 = vadd(neckBase, vmul(rot(neckDir, Hb.u, hYaw * 0.4), neckLen));
  let Hf = new F3(headC, Hb.f, Hb.s, Hb.u).turn(hYaw).pitch(hPitch).roll(hRoll).scale(HEAD);
  r.tag = 'neck';
  r.cap(Cf.p(5, 0, 2), vadd(headC, vmul(Hf.f, -3)), 8.6, 6.8, M.fur);
  // грива-загривок: пантера без гривы, но шерсть на шее гуще
  r.ell(new F3(vlerp(neckBase, headC, 0.45), Hf.f, Hf.s, Hf.u), [0, 0, 1], [6, 6.6, 5.6], M.furSoft);
  glossCap(r, Cf.p(5, 0, 2), vadd(headC, vmul(Hf.f, -3)), 7.6, 14, 41, 1.8);
  r.tag = 'head';
  const mouth = g(p, 'mouth'),
    snarl = g(p, 'snarl'),
    scrunch = g(p, 'scrunch');
  // Лицо кошки читается тремя пятнами: светлая морда-«бабочка» под носом, два крупных глаза на передней плоскости,
  // треугольные уши. Череп короче, морда выдаётся вперёд — иначе в 3/4 голова превращается в шар.
  r.ell(Hf, [-0.6, 0, 0.8], [7.6, 8.4, 7.6], M.head); // череп
  // шерсть на черепе: блики назад от носа, тёмные прядки на теневой щеке
  gloss(r, Hf, [-0.6, 0, 0.8], [7.6, 8.4, 7.6], 46, 51, vmul(Hf.f, -1), 1.4, 0.45);
  shade(r, Hf, [-0.6, 0, 0.8], [7.6, 8.4, 7.6], 50, 52, vmul(Hf.f, -1), 1.3);
  r.ell(Hf, [2.2, -5, -3.2], [5, 4.4, 3.8], M.furSoft); // скулы с «бакенбардами»
  r.ell(Hf, [2.2, 5, -3.2], [5, 4.4, 3.8], M.furSoft);
  gloss(r, Hf, [-0.6, 0, 0.8], [7.6, 8.4, 7.6], 70, 51, vmul(Hf.f, -1), 1.3, 0.3);
  for (const sd of [-1, 1]) gloss(r, Hf, [2.2, sd * 5, -3.2], [5, 4.4, 3.8], 24, 53 + sd, vadd(vmul(Hf.f, -1), vmul(Hf.s, sd * 0.6)), 1.2, 0.3);
  r.ell(Hf, [6.4, 0, 1 - scrunch * 0.4], [4.8, 2.4, 2.2], M.muzzle); // спинка носа
  for (const sd of [-1, 1]) r.ell(Hf, [8.8, sd * 2.1, -2.2], [3.6, 2.9, 2.7 + snarl * 0.3], M.muzzle); // подушечки усов
  // челюсть опускается вокруг шарнира у уха
  const Jf = Hf.at(-1, 0, -3).pitch(-mouth * 0.55).at(1, 0, 3);
  r.ell(Jf, [7.2, 0, -5.4], [3.6, 2.8, 2], M.muzzle);
  if (mouth > 0.08) {
    r.tag = 'mouth';
    r.ell(Hf, [7.4, 0, -4.4 - mouth * 1.6], [4.2, 3, 1 + mouth * 2.2], M.mouth);
    // клыки
    for (const sd of [-1, 1]) {
      r.cap(Hf.p(9.8, sd * 2, -4.2), Hf.p(9.9, sd * 2, -5.6 - mouth * 0.4), 0.7, 0.25, M.tooth);
      r.cap(Jf.p(9.3, sd * 1.9, -4.8), Jf.p(9.3, sd * 1.9, -3.8), 0.6, 0.2, M.tooth);
    }
  }
  const tongueOut = g(p, 'tongue');
  if (tongueOut > 0.02) {
    r.tag = 'tongue';
    const base = Jf.p(6, 0, -4.8),
      tip = Jf.p(8.5 + tongueOut * 4.5, g(p, 'tongueSide') * 1.2, -5.2 + tongueOut * 0.4 + g(p, 'tongueUp') * 3);
    r.cap(base, tip, 1.6, 1.4, M.tongue);
    points.tongue = tip;
  }
  r.tag = 'head';
  // нос — тёмная подушечка, морщится при чихе
  r.ell(Hf, [11.3 - scrunch * 0.4, 0, -0.9 + scrunch * 0.4], [1.3, 1.9, 1.3], M.nose, (q) => q[2] < -0.2 && Math.abs(q[1]) > 0.5 + q[2] * 0.6);
  points.nose = Hf.p(12.4, 0, -0.8);
  // рот кошачьей «игрек»: от носа вниз и в стороны
  if (mouth < 0.1) {
    const lip = hx('#07050a');
    r.line(Hf.p(11.6, 0, -2.1), Hf.p(11.4, 0, -3.5), lip, 0, 0.9);
    for (const sd of [-1, 1]) r.line(Hf.p(11.4, 0, -3.5), Hf.p(10, sd * 2.6, -4 + snarl * 0.8), lip, 0, 0.9);
  }
  points.head = headC;
  points.chin = Jf.p(8, 0, -7);
  // брови: опускаются, когда хмурится или чихает
  const frown = g(p, 'frown') + scrunch * 0.8;
  for (const sd of [-1, 1]) r.ell(Hf, [4.2, sd * 3.9, 5.5 - frown * 1.6], [2.4, 2.6, 1], M.furSoft);
  // глаза
  const lid = clamp(g(p, 'lid') + scrunch),
    cross = g(p, 'cross'),
    look = [g(p, 'eyeX'), g(p, 'eyeY')];
  const pupilRound = clamp(g(p, 'pupil', 0.25)),
    flash = clamp(g(p, 'glow') + form);
  const eyeM = M.eye;
  const ink = hx('#050308'),
    lime = hx(colors.power[1]),
    limeHi = hx(colors.power[2]),
    shine = hx('#ffffff');
  let eyePoint: V3 | null = null;
  for (const sd of [-1, 1]) {
    const ef = Hf.at(7.1, sd * 3.6, 2.6).turn(sd * 0.26).roll(sd * 0.18);
    const lidHere = clamp(lid + (sd > 0 ? g(p, 'winkR') : g(p, 'winkL')));
    // Глаз — эллипсоид на лицевой стороне. Зрачок: щель на свету (покой), круглый на охоте, чёрный шарик с двумя
    // точками на орбите в силе. Вторая форма — пустые светящиеся глаза.
    const mat: Mat = {
      ...eyeM,
      glow: 0.45 + flash * 0.5,
      pat: (q, l) => {
        const ex = q[1] - (look[0] + sd * -cross * 0.55),
          ey = q[2] - look[1];
        if (form > 0.5 || g(p, 'eyeLime') > 0.5) return Math.hypot(ex, ey) < 0.35 ? limeHi : lime;
        const w = 0.12 + pupilRound * 0.38,
          h = 0.62 - pupilRound * 0.2;
        if ((ex / w) ** 2 + (ey / h) ** 2 < 1) return ink;
        if (flash > 0.3 && Math.hypot(ex, ey) < 0.7) return flash > 0.7 ? limeHi : lime;
        if (q[1] * sd < -0.2 && q[2] > 0.35 && l > 0.2) return shine;
        return null;
      },
    };
    r.ell(ef, [0, 0, 0], [1.5, 2.9, 2.2], mat, (q) => q[2] > 1 - 2 * lidHere);
    if (sd > 0) eyePoint = ef.p(1.6, 0, 0);
    points[sd > 0 ? 'eyeR' : 'eyeL'] = ef.p(1.6, 0, 0);
    r.markEye(r.size - 1, sd, lidHere < 0.6);
  }
  // уши: круглые, небольшие; −1 прижаты назад «самолётом», +1 торчком вперёд
  for (const sd of [-1, 1]) {
    const e = sd < 0 ? g(p, 'earL') : g(p, 'earR');
    const flop = sd < 0 ? g(p, 'flopL') : g(p, 'flopR');
    const ef = Hf.at(-1.4, sd * 5.2, 5.4).roll(sd * (0.35 + Math.max(0, -e) * 0.9 + flop * 1.1)).pitch(-e * 0.45).turn(sd * (0.15 - e * 0.25));
    r.tag = sd < 0 ? 'earL' : 'earR';
    // треугольник со скруглённой вершиной: ширина падает к макушке
    const tri = (w: number) => (q: V3) => Math.abs(q[1]) > w * (1 - ((q[2] + 1) / 2) * 0.86);
    r.ell(ef, [0, 0, 3], [1.3, 3.2, 4.8], M.fur, tri(1));
    r.ell(ef, [0.75, 0, 2.6], [0.6, 2.2, 3.6], M.inner, tri(0.95));
    // пушок в ухе
    for (const t of [-1, -0.3, 0.4, 1]) r.line(ef.p(1.2, t * 0.9, 0.6), ef.p(1.5, t * 1.3, 3.4 + Math.abs(t) * 0.4), hx(colors.inner[3]), 0, 0.4);
    points[sd < 0 ? 'earL' : 'earR'] = ef.p(0, 0, 7.4);
  }
  // усы: веером вперёд на охоте, прижаты при страхе
  r.tag = 'whiskers';
  const wh = g(p, 'whisk');
  const whC = hx('#7d6c8a', 170);
  const whHi = hx('#a898b6', 190);
  for (const sd of [-1, 1]) {
    // четыре уса веером: верхние длиннее и светлее
    for (let k = 0; k < 4; k++) {
      const a = Hf.p(9.6 - k * 0.15, sd * (3.2 + k * 0.1), -2.4 - k * 0.45);
      const b = Hf.p(9.6 + wh * 3 - k * 0.9, sd * (8.8 - k * 0.5), -2.8 - k * 1.1 + wh * 0.6);
      r.line(a, b, k < 2 ? whHi : whC, 0, 0.4);
    }
    // точки у основания усов
    for (let k = 0; k < 3; k++) r.dot(Hf.p(9.2 - k * 0.5, sd * (2.6 + k * 0.5), -2.5 - (k % 2) * 0.5), hx('#07050b'), 0, 1, 0.8);
    // брови-вибриссы над глазом
    for (let k = 0; k < 2; k++) r.line(Hf.p(6.4, sd * (3.4 + k * 0.8), 4.4), Hf.p(7.6 + wh, sd * (6.2 + k * 1.2), 7.4 - k * 0.6), whC, 0, 0.4);
  }

  // ---------------- корона и пластины
  const plates = g(p, 'plates'); // отрыв от шерсти: 0 — на месте с щелью 1,5 px
  const ringK = smooth(g(p, 'rings')); // во второй форме пластины уходят в кольца
  const plateAt = (i: number) => g(p, 'pl' + i); // своя дорожка: 1 — пластина слетела (её рисуют эффекты позы)
  r.tag = 'plates';
  const gap = 1.6 + plates * 4 + hum * 0.4 * Math.sin(g(p, 'humT') * TAU * 6);
  const pg = (i: number) => g(p, 'pg' + i) * 4; // своя высота пластины (невесомость, падение по одной)
  const crown = Hf.at(0.6, 0, 7.6 + gap * 0.7 + pg(0) + g(p, 'crownBob'));
  if (plateAt(0) < 1 && ringK < 0.98) {
    // корона: три клина, средний выше
    const cf = crown.pitch(-0.15 + g(p, 'pt0')).roll(g(p, 'pr0'));
    stoneWedge(r, cf, [0, 0, 0], 4.2, 3, 1.6, M.stones[4]);
    stoneWedge(r, cf.turn(-0.5), [0.5, -3.6, -0.6], 2.8, 2.2, 1.3, M.stone);
    stoneWedge(r, cf.turn(0.5), [0.5, 3.6, -0.6], 2.8, 2.2, 1.3, M.stone);
    r.ball(cf.p(1.6, 0, 1.4), 0.9, M.power);
  }
  points.crown = crown.p(0, 0, 1.6);
  // пять плит по хребту — запаздывают за лопатками на 2 кадра (волна дорожки `plateWave`)
  for (let i = 0; i < 5; i++) {
    if (plateAt(i + 1) >= 1 || ringK >= 0.98) continue;
    const u = 0.88 - i * 0.19;
    const sf = spineF(u);
    const wave = g(p, 'plateWave') * Math.sin(g(p, 'phaseW') * TAU - i * 0.8);
    const pf = sf.at(0, 0, 10.2 - Math.abs(i - 2) * 0.5 + gap + pg(i + 1) + wave * 1.2).pitch(0.18 + g(p, 'pt' + (i + 1))).roll(g(p, 'pr' + (i + 1)));
    stoneWedge(r, pf, [0, 0, 0], 4.4 - Math.abs(i - 2) * 0.4, 3.4, 1.5, M.stones[(i * 3) % 5]);
    // латунные заклёпки у заднего края: пластины держатся силой, но сделаны руками
    for (const sd of [-1, 1]) r.ball(pf.p(-2.6, sd * 1.7, 0.95), 0.45, M.brass);
    if (i === 2) points.spinePlate = pf.p(0, 0, 1);
  }
  // наплечники и щитки на бёдрах
  for (const sd of [-1, 1]) {
    if (plateAt(sd < 0 ? 6 : 7) < 1 && ringK < 0.98) {
      const k6 = sd < 0 ? 6 : 7;
      const pf = Cf.at(2.5, sd * (8.6 + (gap + pg(k6)) * 0.6), 4.5 + (gap + pg(k6)) * 0.5).roll(sd * 0.75 + g(p, 'pr' + k6));
      r.ell(pf, [0, 0, 0], [6, 1.6, 4.6], M.stones[2], (q) => q[1] * sd < -0.5);
      r.line(pf.p(-3, sd * 1.8, 1), pf.p(3, sd * 1.8, -1.2), hx(colors.power[1]), 0.9);
    }
    if (plateAt(sd < 0 ? 8 : 9) < 1 && ringK < 0.98) {
      const k8 = sd < 0 ? 8 : 9;
      const pf = Pf.at(-2, sd * (9 + (gap + pg(k8)) * 0.6), 1 + (gap + pg(k8)) * 0.5).roll(sd * 0.7 + g(p, 'pr' + k8));
      r.ell(pf, [0, 0, 0], [6.4, 1.6, 5], M.stones[1], (q) => q[1] * sd < -0.5);
      // руна на щитке: две тлеющие насечки
      r.line(pf.p(-2.5, sd * 1.8, 1.6), pf.p(0.5, sd * 1.8, -0.6), hx(colors.power[0]), 0.6);
      r.line(pf.p(0.5, sd * 1.8, -0.6), pf.p(2.6, sd * 1.8, 1.2), hx(colors.power[0]), 0.6);
      for (const k of [-1, 1]) r.ball(pf.p(k * 3.6, sd * 1.7, -2.2), 0.45, M.brass);
    }
  }
  points.shoulder = Cf.p(2.5, 8.6, 4.5);
  // где каждая пластина сидит на теле — отсюда она слетает в кольцо (дорожка `fly<i>`)
  const plateHome = (i: number): V3 =>
    i === 0
      ? crown.p(0, 0, 0)
      : i <= 5
        ? spineF(0.88 - (i - 1) * 0.19).p(0, 0, 10.2 - Math.abs(i - 3) * 0.5 + gap + pg(i))
        : i <= 7
          ? Cf.p(2.5, (i === 6 ? -1 : 1) * (8.6 + (gap + pg(i)) * 0.6), 4.5 + (gap + pg(i)) * 0.5)
          : Pf.p(-2, (i === 8 ? -1 : 1) * (9 + (gap + pg(i)) * 0.6), 1 + (gap + pg(i)) * 0.5);
  for (let i = 0; i < 10; i++) points['plate' + i] = plateHome(i);

  // ---------------- ошейник: семь камешков на орбите шеи
  r.tag = 'collar';
  const collarC = vlerp(neckBase, headC, 0.3);
  const nAxis = vnorm(vsub(headC, neckBase));
  const nRef = vnorm(vcross(nAxis, [0, 0, 1]));
  const nRef2 = vcross(nAxis, nRef);
  const spin = g(p, 'collarSpin'),
    cR = 8.6 + g(p, 'collarOut') + ringK * 2;
  for (let k = 0; k < 7; k++) {
    if (g(p, 'c' + k) >= 1) continue;
    const a = spin * TAU + (k * TAU) / 7;
    const at = vadd(collarC, vadd(vmul(nRef, Math.cos(a) * cR), vmul(nRef2, Math.sin(a) * cR)));
    r.ell(F3.yaw(a, at), [0, 0, 0], [1.9, 1.6, 1.5], M.gems[k % 5]);
    // грань камня ловит закат
    r.dot(vadd(at, [-0.6, -0.5, 1.1]), hx(colors.glint ?? GLINT), 0, 1, 0.9);
  }
  // ---------------- отвес: латунный грузик на шнурке под ошейником
  r.tag = 'plumb';
  {
    const top = vadd(collarC, vmul(nRef2, cR * 0.92));
    // направление «вниз» отвеса: 0 — к земле, 1 — к небу (тяжесть перевёрнута), с качанием маятника
    const flip = g(p, 'grav');
    const swing = g(p, 'swing'),
      swingS = g(p, 'swingS');
    const ang = flip * Math.PI + swing;
    let down: V3 = vnorm(rot(rot([0, 0, -1], G.s, ang), G.f, swingS + g(p, 'plumbSpin')));
    const len = 8.5;
    // шнурок не проходит сквозь кота: грузик упирается в голову, щёки и грудь и скользит по ним
    {
      const solid: [V3, number][] = [[Hf.p(-0.6, 0, 0.8), 10.4], [Hf.p(2.2, 0, -3.2), 7.8], [Cf.p(0, 0, -2.2), 14], [collarC, 6.5]];
      let bob = vadd(top, vmul(down, len));
      for (let it = 0; it < 3; it++)
        for (const [c, R] of solid) {
          const d = vsub(bob, c),
            l = vlen(d);
          if (l < R && l > 1e-4) bob = vadd(c, vmul(d, R / l));
        }
      const dv = vsub(bob, top);
      if (vlen(dv) > 1e-4) down = vnorm(dv);
    }
    // `plumbIn` < 1: отвес ещё летит к ошейнику сверху (рождение); 0 — его нет
    const inK = g(p, 'plumbIn', 1);
    const away: V3 = vmul([10, 14, 28], (1 - inK) ** 2); // прилетает спереди-сверху, мимо тела
    const bobTop = vadd(vadd(top, vmul(down, len)), away);
    if (inK >= 0.98) r.line(top, bobTop, hx(colors.brass[0]), 0, 0.5);
    if (inK > 0) r.ball(bobTop, 1.4, M.brass);
    if (inK > 0) r.cap(bobTop, vadd(bobTop, vmul(down, 4.6)), 1.9, 0.25, M.brass);
    points.plumb = vadd(bobTop, vmul(down, 2));
  }

  // ---------------- кольца второй формы: плиты и осколки на двух орбитах (радиусы 1 : 1,59, обороты 2 : 1 — Кеплер).
  // `ringFill` — сколько кольца уже собрано (камни встают по одному, когда пластины слетают со спины).
  // Кольцо наклонено к зрителю; передняя и задняя половины сами расходятся по глубине.
  if (ringK > 0.01) {
    r.tag = 'rings';
    const ctr = vadd(Mf.p(0, 0, 4), [0, 0, 0]);
    // наклон к зрителю (ось «восток») и крен, как у Сатурна: со стороны морды кольцо уходит под подбородок,
    // со стороны хвоста поднимается над спиной — морда остаётся чистой внутри эллипса
    const tilt = 0.26 + g(p, 'ringTilt'),
      roll = -0.24 + g(p, 'ringRoll'),
      wob = g(p, 'ringWob');
    const orient = (loc: V3): V3 => {
      const a: V3 = [loc[0], loc[1] * Math.cos(tilt) - loc[2] * Math.sin(tilt), loc[1] * Math.sin(tilt) + loc[2] * Math.cos(tilt)];
      return [a[0] * Math.cos(roll) - a[2] * Math.sin(roll), a[1], a[0] * Math.sin(roll) + a[2] * Math.cos(roll)];
    };
    const fill = clamp(g(p, 'ringFill', 1));
    const ring = (radius: number, n: number, turn: number, big: number, seed: number) => {
      for (let k = 0; k < n; k++) {
        if (k >= n * fill - 1e-6) continue;
        const a = turn * TAU + (k * TAU) / n;
        // сбитое кольцо: каждый камень уходит со своей орбиты по-своему
        const rr = radius * ringK * (1 + wob * 0.18 * Math.sin(k * 2.3 + seed));
        const lift = wob * 4 * Math.sin(k * 1.7 + seed * 2);
        const loc: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, lift];
        // наклон кольца вокруг оси «восток» мира
        const at = vadd(ctr, orient(loc));
        if (k % big === 0) stoneWedge(r, F3.yaw(a + Math.PI / 2, at).roll(0.3), [0, 0, 0], 3.4, 2.6, 1.3, M.stones[k % 5]);
        // между плитами — камешки ошейника; светится силой только каждый шестой, иначе кольцо рябит
        else r.ell(F3.yaw(a * 3, at), [0, 0, 0], [1.2, 1, 0.9], k % 6 === 1 ? M.power : M.gems[k % 5]);
      }
    };
    ring(RING_R, 18, g(p, 'ringA'), 3, 1);
    ring(RING_R * 1.59, 28, g(p, 'ringB'), 4, 2);
    // орбиты: тонкая светящаяся пыль по кругу — глаз сразу видит два кольца; собирается вместе с камнями
    const orbitC = [mixc(hx(colors.power[0]), hx(colors.fur[2]), 0.25), mixc(hx(colors.power[1]), hx(colors.fur[2]), 0.55)];
    for (const [rad, n, turn] of [[RING_R, 64, g(p, 'ringA')], [RING_R * 1.59, 100, g(p, 'ringB')]] as const) {
      for (let k = 0; k < n; k++) {
        const u = k / n;
        // пыль гуще позади каждого камня по ходу вращения — след
        if (u > fill) continue;
        const a = turn * TAU + u * TAU;
        const rr = rad * ringK;
        const loc: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, 0];
        r.dot(vadd(ctr, orient(loc)), orbitC[k % 4 === 0 ? 1 : 0], 0.25, 1, 0.15);
      }
    }
    // пластины в полёте: с тела по дуге в кольцо, кувыркаются, за ними лаймовый след; у кольца рассыпаются искрами
    for (let i = 0; i < 10; i++) {
      const fl = g(p, 'fly' + i);
      if (fl <= 0 || fl >= 1) continue;
      const outer = g(p, 'flyR' + i) > 0.5;
      const rad = (outer ? RING_R * 1.59 : RING_R) * Math.max(ringK, 0.35);
      const ang = (outer ? g(p, 'ringB') : g(p, 'ringA')) * TAU + g(p, 'flyU' + i) * TAU;
      const goal = vadd(ctr, orient([Math.cos(ang) * rad, Math.sin(ang) * rad, 0]));
      const from = plateHome(i);
      const pos = (e: number): V3 => {
        const k = e * e * (3 - 2 * e);
        const q = vlerp(from, goal, k);
        return [q[0], q[1], q[2] + Math.sin(Math.PI * e) * 9];
      };
      const at = pos(fl);
      const sz = 1 - 0.35 * fl;
      stoneWedge(r, F3.yaw(fl * 7 + i, at).roll(fl * 5 + i).pitch(fl * 3), [0, 0, 0], 3.8 * sz, 2.8 * sz, 1.4, M.stones[(i * 3) % 5]);
      for (let j = 1; j <= 3; j++) {
        const e = fl - j * 0.07;
        if (e > 0) r.dot(pos(e), hx(colors.power[j === 1 ? 2 : 1]), 0.6 - j * 0.12, 1, 0.6 - j * 0.12);
      }
      if (fl > 0.82)
        for (let j = 0; j < 5; j++) {
          const sa = (j * TAU) / 5 + i;
          const sp = (fl - 0.82) * 22;
          r.dot(vadd(goal, [Math.cos(sa) * sp, Math.sin(sa) * sp * 0.6, Math.sin(sa * 1.7) * sp * 0.6]), hx(colors.power[2]), 0.4, 1, 0.5);
        }
    }
    points.ringFront = vadd(ctr, orient([0, RING_R * ringK, 0]));
    points.ringCtr = ctr;
  }

  // ---------------- созвездие на шерсти во второй форме: шесть звёзд по хребту и бокам загораются по очереди
  if (form > 0.05) {
    r.tag = 'stars';
    const starC = hx(colors.power[2]);
    const pts = [Pf.p(-6, 6, 6), Mf.p(-4, 7.5, 5), Mf.p(5, 8, 3), Cf.p(-2, 9, 5), Cf.p(6, 8.5, 1), Pf.p(-10, 5, 0)];
    for (let i = 0; i < pts.length; i++) {
      const on = clamp(form * 6 - i * 0.7);
      if (on <= 0) continue;
      r.dot(pts[i], starC, 0.7, 1, 0.7);
    }
  }
  r.tag = undefined;
  points.neck = collarC;
  return { points, eye: eyePoint };
}

const hash = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const LIT: V3 = vnorm([-0.45, -0.72 * 0.6 + 0.52 * 0.8, 0.72 * 0.8 + 0.52 * 0.6]);
/**
 * Блеск чёрной шерсти: короткие прядки на освещённой стороне эллипсоида, по направлению шерсти (назад по `flow`).
 * Чем прямее смотрит на свет, тем светлее прядка. Точки — на поверхности, поэтому глубина сама прячет закрытые.
 */
export function gloss(r: Rig, F: F3, c: V3, rad: V3, n: number, seed: number, flow: V3, len = 2.2, min = 0.25) {
  const G = colors.gloss.map((h) => hx(h));
  for (let i = 0; i < n; i++) {
    // равномерно по сфере (спираль), чуть сдвинуто по номеру
    const y = 1 - ((i + 0.5) / n) * 2,
      rr = Math.sqrt(1 - y * y),
      a = i * 2.39996 + seed;
    const d: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, y];
    const nrm = vnorm(F.v(d[0] / rad[0], d[1] / rad[1], d[2] / rad[2]));
    const l = nrm[0] * LIT[0] + nrm[1] * LIT[1] + nrm[2] * LIT[2];
    if (l < min) continue;
    const at = F.p(c[0] + d[0] * rad[0], c[1] + d[1] * rad[1], c[2] + d[2] * rad[2]);
    const L = len * (0.7 + hash(i, seed) * 0.6);
    // направление шерсти, прижатое к поверхности
    const dot = flow[0] * nrm[0] + flow[1] * nrm[1] + flow[2] * nrm[2];
    const t = vnorm(vsub(flow, vmul(nrm, dot)));
    const tone = l > 0.75 ? 2 : l > 0.5 ? 1 : 0;
    r.line(at, vadd(at, vmul(t, L)), G[tone], 0, 0.5);
  }
}
/** Прядки на теневой стороне: тёмно-фиолетовые, чтобы чёрная шерсть не лежала плоским пятном. */
export function shade(r: Rig, F: F3, c: V3, rad: V3, n: number, seed: number, flow: V3, len = 2) {
  const T = [hx(colors.fur[1]), hx(colors.fur[2])];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2,
      rr = Math.sqrt(1 - y * y),
      a = i * 2.39996 + seed * 1.7;
    const d: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, y];
    const nrm = vnorm(F.v(d[0] / rad[0], d[1] / rad[1], d[2] / rad[2]));
    const l = nrm[0] * LIT[0] + nrm[1] * LIT[1] + nrm[2] * LIT[2];
    if (l >= 0.4 || l < -0.45) continue;
    const at = F.p(c[0] + d[0] * rad[0] * 1.01, c[1] + d[1] * rad[1] * 1.01, c[2] + d[2] * rad[2] * 1.01);
    const dot = flow[0] * nrm[0] + flow[1] * nrm[1] + flow[2] * nrm[2];
    const t = vnorm(vsub(flow, vmul(nrm, dot)));
    r.line(at, vadd(at, vmul(t, len * (0.7 + hash(i, seed + 9) * 0.6))), T[l > 0.05 ? 1 : 0], 0, 0.5);
  }
}
/** Призрачные розетки пантеры: разорванные кольца, видны только в отблеске (на освещённой стороне). */
export function rosettes(r: Rig, F: F3, c: V3, rad: V3, n: number, seed: number) {
  const G = colors.gloss.map((h) => hx(h));
  for (let i = 0; i < n; i++) {
    const y = 0.75 - ((i + 0.5) / n) * 1.3,
      rr = Math.sqrt(1 - y * y),
      a = i * 2.39996 + seed * 2.3;
    const d: V3 = [Math.cos(a) * rr, Math.sin(a) * rr, y];
    const nrm = vnorm(F.v(d[0] / rad[0], d[1] / rad[1], d[2] / rad[2]));
    const l = nrm[0] * LIT[0] + nrm[1] * LIT[1] + nrm[2] * LIT[2];
    if (l < 0.15) continue;
    const at = F.p(c[0] + d[0] * rad[0] * 1.015, c[1] + d[1] * rad[1] * 1.015, c[2] + d[2] * rad[2] * 1.015);
    // две оси в касательной плоскости
    const e1 = vnorm(vcross(nrm, Math.abs(nrm[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const e2 = vcross(nrm, e1);
    const R = 1.1 + hash(i, seed) * 0.5;
    const tone = G[l > 0.8 ? 2 : l > 0.6 ? 1 : 0];
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + hash(k, i + seed) * 0.6,
        a1 = a0 + 1.0;
      const p0 = vadd(at, vadd(vmul(e1, Math.cos(a0) * R), vmul(e2, Math.sin(a0) * R)));
      const p1 = vadd(at, vadd(vmul(e1, Math.cos(a1) * R), vmul(e2, Math.sin(a1) * R)));
      r.line(p0, p1, tone, 0, 0.5);
    }
  }
}
/** Прядки вдоль капсулы ноги или хвоста: по освещённой стороне. */
export function glossCap(r: Rig, a: V3, b: V3, rad: number, n: number, seed: number, len = 1.8) {
  const G = colors.gloss.map((h) => hx(h));
  const ax = vnorm(vsub(b, a));
  const side = vnorm(vsub(LIT, vmul(ax, ax[0] * LIT[0] + ax[1] * LIT[1] + ax[2] * LIT[2])));
  const across = vnorm(vcross(ax, side));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      w = (hash(i, seed) - 0.5) * 1.4;
    const nrm = vnorm(vadd(vmul(side, Math.cos(w)), vmul(across, Math.sin(w))));
    const l = nrm[0] * LIT[0] + nrm[1] * LIT[1] + nrm[2] * LIT[2];
    if (l < 0.2) continue;
    const at = vadd(vlerp(a, b, u), vmul(nrm, rad * 0.98));
    r.line(at, vadd(at, vmul(ax, len)), G[l > 0.7 ? 2 : l > 0.45 ? 1 : 0], 0, 0.5);
  }
  // теневая сторона: тёмные прядки, чтобы нога и хвост не были плоской чёрной трубкой
  const T = [hx(colors.fur[1]), hx(colors.fur[2])];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      w = Math.PI * 0.75 + (hash(i, seed + 5) - 0.5) * 1.5;
    const nrm = vnorm(vadd(vmul(side, Math.cos(w)), vmul(across, Math.sin(w))));
    const at = vadd(vlerp(a, b, u), vmul(nrm, rad * 1.0));
    r.line(at, vadd(at, vmul(ax, len * 0.9)), T[i % 2], 0, 0.5);
  }
}

/** Каменный клин: верхняя грань-пятиугольник носом вперёд и боковые грани (рубленый камень). */
export function stoneWedge(r: Rig, F: F3, c: V3, len: number, wid: number, thick: number, m: Mat) {
  const o = F.at(c[0], c[1], c[2]);
  const top: V3[] = [o.p(len, 0, thick * 0.5), o.p(len * 0.2, wid, thick * 0.6), o.p(-len, wid * 0.7, thick * 0.4), o.p(-len, -wid * 0.7, thick * 0.4), o.p(len * 0.2, -wid, thick * 0.6)];
  const bot: V3[] = top.map((q) => vadd(q, vmul(o.u, -thick)));
  r.poly(top, m, 0.15);
  for (let i = 0; i < 5; i++) r.poly([top[i], top[(i + 1) % 5], bot[(i + 1) % 5], bot[i]], m, -0.15);
  // лаймовая трещина по верхней грани
  r.line(o.p(len * 0.45, 0, thick * 0.56), o.p(-len * 0.15, wid * 0.3, thick * 0.5), hx(colors.power[1]), 0.85, 0.9);
}

/** Любимый камень: гладкая речная галька с белой кварцевой жилкой, крутится, когда катится. */
export function drawPebble(r: Rig, at: V3, spin: number, M: Mats, radius = 3.1) {
  r.tag = 'pebble';
  const quartz = hx(colors.quartz);
  const m: Mat = {
    ...M.pebble,
    pat: (q, l) => (Math.abs(Math.sin(spin) * q[0] + Math.cos(spin) * q[2] - 0.15) < 0.16 ? (l > 0.3 ? quartz : mixc(quartz, hx('#000000'), 0.3)) : null),
  };
  r.ell(F3.yaw(0, at), [0, 0, 0], [radius, radius * 0.9, radius * 0.82], m);
  r.tag = undefined;
}

/** Мотылёк: брюшко, две пары крыльев (машут), усики. `head` — курс полёта, `flap` — фаза взмаха, `rest` — сложены. */
export function drawMoth(r: Rig, at: V3, head: number, flap: number, rest: number, M: Mats, bank = 0) {
  r.tag = 'moth';
  const F = F3.yaw(head, at).roll(bank);
  r.cap(F.p(1.5, 0, 0.2), F.p(-1.8, 0, -0.2), 0.75, 0.55, M.mothBody);
  const open = rest > 0.5 ? 0.15 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(flap * TAU));
  for (const sd of [-1, 1]) {
    const up = Math.sin((1 - open) * 1.35) * 3.4,
      out = Math.cos((1 - open) * 1.35) * 3.4;
    r.poly([F.p(1, sd * 0.4, 0.3), F.p(1.6, sd * (out + 0.4), up + 0.3), F.p(-0.6, sd * (out * 0.95), up * 0.9), F.p(-0.8, sd * 0.4, 0.2)], M.moth, 0.2);
    r.poly([F.p(-0.4, sd * 0.4, 0.1), F.p(-0.8, sd * (out * 0.7), up * 0.6), F.p(-2.4, sd * (out * 0.45), up * 0.35)], M.moth, 0.05);
    r.line(F.p(1.4, sd * 0.2, 0.4), F.p(2.8, sd * 1.1, 1.3), hx(colors.moth[0]), 0, 0.5);
  }
  r.tag = undefined;
}
export { mats as gravisMats };
