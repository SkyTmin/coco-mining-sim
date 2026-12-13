// «ТЕЛО»: одежда скелета — примитивы рига (эллипсоиды, капсулы, грани) и узоры поверх:
// леопардовые пятна панциря, красная нитка по краю сегментов, белые крапины кулака, пятно меруса,
// пояс и три зрачка глаза, розовая бахрома чешуй, жёлтая кромка уропод. Свет — сверху-слева,
// 4 ступени тона рига; узоры — по точке на теле, а не по экрану, поэтому не «кипят».

import { F3, Rig, vadd, vcross, vdot, vlerp, vmul, vnorm, vsub, type Mat, type RGBA, type Tones, type V3 } from '../engine/rig';
import { rgb } from '../engine/px';
import { HERO, VISION } from '../palette';
import { FPS, TAU, evFrame, hash } from '../engine/track';
import { ACTS } from '../engine/acts';
import type { Scene } from '../engine/state';
import { CF, LP, NSEG, SEG, type Arm, type Skel } from './skel';
import type { EyeGeo } from './eyes';
import type { Pose } from './pose';

const band = (T: Tones, l: number): RGBA => (l > 0.78 ? T[3] : l > 0.38 ? T[2] : l > -0.02 ? T[1] : T[0]);

/** Свои тона «Тела» (те же 4 ступени, тень — со сдвигом к синему). */
const PROPO: Tones = [rgb('#4a1e2e'), rgb('#b04a58'), rgb('#f2938e'), rgb('#ffe0d6')];
const MOUTHP: Tones = [rgb('#4a1a24'), rgb('#9a3a3a'), rgb('#e06a4a'), rgb('#ffb48a')];
/** Шар глаза: тёмная бирюза (холоднее и темнее панциря — глаз отделяется от головы). */
const EYE: Tones = [rgb('#08181e'), rgb('#164a52'), rgb('#2f8a86'), rgb('#9ad8c8')];
/** Пояс глаза: кремово-жёлтая лента с тёмной каймой. */
const MIDB: Tones = [rgb('#2a1c10'), rgb('#c09a4a'), rgb('#f2dc92'), rgb('#fff8dc')];
const ANT_TIP: RGBA = rgb('#5f9fb8');
const MIDB_D: RGBA = rgb('#8a9a3a');
/** Песок в охапке: светлее панциря и кулаков, чтобы читался. */
const SANDT: Tones = [rgb('#7a6a7e'), rgb('#bfa682'), rgb('#ead8aa'), rgb('#fff4d6')];
/** Головогрудь: оливково-зелёная, темнее изумрудного брюшка (голова тяжелее, читается отдельно). */
const OLIVE: Tones = [rgb('#16200e'), rgb('#3a5420'), rgb('#62822e'), rgb('#a4bc58')];
const OLIVE_SPOT: RGBA = rgb('#0e1608');
const PLEO: Tones = [rgb('#4a1420'), rgb('#9c2c2a'), rgb('#e8583a'), rgb('#ffa070')];

/** Леопардовые пятна по точке на единичной сфере эллипсоида. */
function leopard(T: Tones, seed: number, k: number, r: number, frontLight = false, dens = 0.8): Mat {
  return {
    T,
    bias: -0.18,
    pat: (q, l) => {
      const x = q[0] * k;
      const y = q[1] * k;
      const z = q[2] * k;
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      const cz = Math.floor(z);
      const id = cx * 7 + cy * 131 + cz * 1031 + seed * 17;
      const jx = cx + 0.3 + hash(id, 1) * 0.4;
      const jy = cy + 0.3 + hash(id, 2) * 0.4;
      const jz = cz + 0.3 + hash(id, 3) * 0.4;
      const d = (x - jx) ** 2 + (y - jy) ** 2 + (z - jz) ** 2;
      const rr = r * (0.7 + hash(id, 4) * 0.5);
      if (d < rr * rr && hash(id, 5) < dens) return l > 0.2 ? HERO.spot : T[0];
      if (frontLight && q[0] > 0.86 && l > -0.1) return T[Math.min(3, l > 0.38 ? 3 : 2)];
      return null;
    },
  };
}

/** Сегмент брюшка: крупные леопардовые пятна, тёмная щель спереди (под краем предыдущего), красная нитка по заднему краю. */
function segMat(i: number): Mat {
  const sp = leopard(HERO.shell, 40 + i, 1.7, 0.33, false, 0.45);
  return {
    T: HERO.shell,
    bias: -0.12,
    pat: (q, l) => {
      // задний край — красно-оранжевая кайма во всю высоту бока (видна и в профиль)
      if (q[0] < -0.66 && q[2] > -0.8) return band(HERO.segEdge, l + 0.45);
      if (q[0] > 0.9 && q[2] > 0.55) return HERO.shell[0];
      // брюшко без пятен: ряд точек читается как дыхальца гусеницы; пятна — на голове
      void sp;
      return null;
    },
  };
}

/** Щиток головогруди: пятна, тёмный кант по краям (отдельный панцирь над телом). */
function shieldMat(): Mat {
  const sp = leopard(OLIVE, 7, 2.2, 0.32, false, 0.55);
  return {
    T: OLIVE,
    bias: -0.02,
    pat: (q, l) => {
      if (Math.abs(q[1]) > 0.9 || q[0] < -0.86) return OLIVE[0];
      if (q[0] < -0.72 && q[2] > -0.3) return band(HERO.segEdge, l + 0.2);
      const v = sp.pat!(q, l);
      return v === HERO.spot ? OLIVE_SPOT : v;
    },
  };
}

const clubMat: Mat = {
  T: HERO.club,
  pat: (q, l) => {
    const k = 3.2;
    const cx = Math.floor(q[0] * k);
    const cy = Math.floor(q[1] * k);
    const cz = Math.floor(q[2] * k);
    const id = cx * 13 + cy * 71 + cz * 297;
    if (hash(id, 9) < 0.5) {
      const d = (q[0] * k - cx - 0.5) ** 2 + (q[1] * k - cy - 0.5) ** 2 + (q[2] * k - cz - 0.5) ** 2;
      if (d < 0.07 && l > -0.05) return HERO.clubDot;
    }
    return null;
  },
};

/** Мерус: зелёный, на внутренней стороне — глазок meralSpot (виден, когда нога разведена). */
const merusMat: Mat = {
  T: HERO.merus,
  pat: (q, l) => {
    if (q[1] < -0.05) return null;
    const d = (q[0] / 0.7) ** 2 + (q[2] / 0.92) ** 2;
    if (d < 0.55) return band(HERO.meralSpot, l + 0.25);
    if (d < 1) return HERO.meralSpot[0];
    return null;
  },
};

/**
 * Спиральный поляризованный свет (облик «его глазами»): две спокойные ветви спирали от центра
 * веера, медленно вращаются (≈ оборот за 18 с). Цвета VISION.pol, приглушённые к тону панциря
 * и по свету — не неоновая радуга: ветвь бирюзовая, промежуток фиолетовый, тонкий розовый кант.
 */
function polar(c: V3, ax: V3, ay: V3, S: Scene, base: Tones): (P: V3, l: number) => RGBA | null {
  const rot = S.wt * 0.35;
  const P = VISION.pol;
  const mix = (a: RGBA, b: RGBA, k: number): RGBA => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 255];
  return (Q, l) => {
    const d = vsub(Q, c);
    const x = vdot(d, ax);
    const y = vdot(d, ay);
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    // одна ветвь туго закрученной спирали — при ×1 читается как кольца, медленно бегущие от центра;
    // один цвет (бирюза VISION.pol) поверх своего тона веера, с тёмной кромкой — не радуга
    const k = ((((a - rot) / TAU + r * 0.26) % 1) + 1) % 1;
    if (k < 0.07) return base[0];
    if (k < 0.4) return mix(P[1], base[l > 0.38 ? 3 : 2], l > 0.38 ? 0.25 : 0.45);
    return null;
  };
}

function frameAlong(o: V3, f: V3, upHint: V3): F3 {
  const ff = vnorm(f);
  let u = vsub(upHint, vmul(ff, vdot(upHint, ff)));
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [0, 0, 1];
  u = vnorm(u);
  return new F3(o, ff, vcross(u, ff), u);
}

export interface DressCtx {
  S: Scene;
  p: Pose;
  eyes: [EyeGeo, EyeGeo];
  /** Фаза плавничков и чешуй (время мира) и отставания вторичных частей. */
  wt: number;
  sec: Sec;
  /** Предмет: рамка, если держит. */
  held: { kind: string; look: number; crack: number } | null;
  /** Предмет лежит не в лапах, а здесь (мир рамки героя). */
  heldAt?: V3 | null;
  /** Выход: рамка предмета в лапах (единицы тела) — его рисует paintHero уже в мировом размере. */
  heldF?: F3 | null;
  /** Песок в ногочелюстях (копает): 0…1. */
  sand: number;
  /** Тонкие линии без контура (жгутики антеннул) — рисуются после рига с проверкой глубины. */
  lines: [V3, V3, RGBA][];
}

/** Вторичное движение: отставания (пружины по дорожке действия). */
export interface Sec {
  /** Чешуи: отставание угла (рад), антеннулы: отставание (пикс), стебельки глаз (рад), веер (рад). */
  sc: number;
  an: number;
  eye: number;
  tail: number;
  /** Дрожь кулака после удара (пикс). */
  shake: number;
}

export function dress(rig: Rig, k: Skel, c: DressCtx): void {
  const { p, S } = c;
  const { root, car, ab, tel } = k;
  const vis = S.vision;
  // ——— Брюшко: шесть широких сегментов, шире головогруди ———
  // от груди к вееру шире: шестой — самый широкий
  const W = [5.8, 6.8, 7.8, 8.9, 10.2, 10.6];
  for (let i = 0; i < NSEG; i++) {
    const F = ab[i];
    const n = ab[i + 1];
    const mid = vlerp(F.o, n.o, 0.5);
    const Fs = frameAlong(mid, vsub(F.o, n.o), vadd(F.u, n.u));
    // черепицей: задний край сегмента чуть выше переднего края следующего
    // черепицей: сегмент наклонён носом вниз — задний край выше и нависает над передним краем следующего
    // (ступенька в контуре спины), бока свисают плевритами — нижний край зубчатый
    rig.ell(Fs.pitch(0.2), [-0.5, 0, 0.3 + i * 0.12], [SEG * 1.02, W[i], 1.6 + i * 0.32], segMat(i));
    for (const sd of [-1, 1]) rig.ell(Fs, [-1.0, sd * (W[i] - 1.4), -0.9 + i * 0.05], [SEG * 0.45, 1.5, 1.1 + i * 0.18], segMat(i));
    // плавнички (плеоподы) под сегментами 1–5: мерно гребут, волна сзади вперёд
    if (i < 5) {
      const ph = c.wt * TAU * 1.7 + (4 - i) * 0.95;
      const sw = Math.sin(ph);
      for (const sd of [-1, 1]) {
        // короткие: из-под края сегмента видна только бахрома
        const a = Fs.p(0.4, sd * (W[i] - 2.8), -1.6);
        // гребут всегда (гонят воду под брюшком): размах вперёд-назад, на возврате поджимаются
        const b = Fs.p(-0.6 + sw * 2.0, sd * (W[i] - 2.2), -3.0 - (1.5 + i * 0.18) * 0.4 + Math.max(0, -sw) * 0.9);
        rig.cap(a, b, 0.55, 0.4, { T: PLEO, bias: 0.05 });
      }
    }
  }
  // ——— Хвостовой веер: тельсон с шипами и килем, уроподы-лопасти ———
  const tl = tel.pitch(c.sec.tail);
  const telC = tl.p(-5.5, 0, 0.2);
  const polOn = vis > 0.02;
  const pol = polOn ? polar(tl.p(-5, 0, 0), tl.f, tl.s, S, HERO.telson) : null;
  const telMat: Mat = polOn
    ? { T: HERO.telson, glow: vis * 0.3, pat: (q, l) => pol!(vadd(telC, vadd(vmul(tl.f, q[0] * 6), vmul(tl.s, q[1] * 5))), l) }
    : { T: HERO.telson, bias: -0.3, pat: (q, l) => (Math.abs(q[1]) < 0.16 && q[2] > 0.3 ? band(HERO.telson, l) : null) };
  rig.ell(tl, [-5.8, 0, 0.2], [7.2, 6.0, 1.8], telMat);
  // киль по середине
  rig.cap(tl.p(-1, 0, 1.4), tl.p(-9.5, 0, 1.1), 0.9, 0.6, { T: HERO.telson, bias: 0.15 });
  // шипы по заднему краю
  for (const [s, len] of [
    [-3.6, 2.6],
    [-1.6, 3.0],
    [1.6, 3.0],
    [3.6, 2.6],
  ] as [number, number][]) {
    const b = tl.p(-10.2 + Math.abs(s) * 0.5, s, 0.2);
    rig.spike(b, vadd(vmul(tl.f, -1), vmul(tl.s, s * 0.08)), len, 0.8, { T: HERO.telson, bias: 0.1 }, 3);
  }
  const spread = 0.55 + p.tsp * 0.55;
  for (const sd of [-1, 1]) {
    const o = tl.p(-1.5, sd * 4, 0.1);
    const d = vnorm(vadd(vmul(tl.f, -Math.cos(spread)), vmul(tl.s, sd * Math.sin(spread))));
    const n = vnorm(vcross(tl.u, d));
    const P = (a: number, b: number, z = 0): V3 => vadd(vadd(vadd(o, vmul(d, a)), vmul(n, b)), vmul(tl.u, z));
    const pts: V3[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      pts.push(P(7.2 + 7.6 * Math.cos(a), 4.3 * Math.sin(a), -0.3 * Math.cos(a)));
    }
    const edge = (q: V3) => {
      const x = vdot(vsub(q, o), d) - 7.2;
      const y = vdot(vsub(q, o), n);
      return (x / 7.6) ** 2 + (y / 4.3) ** 2;
    };
    const um: Mat = polOn
      ? { T: HERO.uropod, glow: vis * 0.3, pat: (q, l) => pol!(q, l) ?? (edge(q) > 0.5 && vdot(vsub(q, o), d) > 4 ? HERO.uropodEdge : band(HERO.uropod, l - 0.15)) }
      : { T: HERO.uropod, pat: (q, l) => (edge(q) > 0.5 && vdot(vsub(q, o), d) > 4 ? HERO.uropodEdge : band(HERO.uropod, l - 0.15)) };
    rig.poly(pts, um, 0.3);
    // основание уроподы
    rig.ell(frameAlong(P(1.4, 0), d, tl.u), [0, 0, 0], [2.2, 1.6, 1.2], { T: HERO.telson });
  }
  // ——— Грудь (свободные сегменты) ———
  rig.ell(root, [0.6, 0, 0.5], [3, 5.2, 2.6], segMat(7));
  rig.ell(root, [-1.9, 0, 0.4], [2.6, 5.4, 2.4], segMat(8));
  // ——— Ходильные ноги: тонкие, горячие ———
  for (const L of k.legs) {
    rig.cap(L.hip, L.knee, 0.95, 0.8, { T: HERO.leg });
    rig.cap(L.knee, L.foot, 0.8, 0.45, { T: HERO.leg });
  }
  // ——— Головогрудь: щиток в пятнах, голова, рострум ———
  // щиток — уже брюшка и площе, отдельной пластиной; под ним — тёмное тело
  rig.ell(car, [12.5, 0, 0.4], [12.6, 7.0, 3.8], { T: OLIVE, bias: -0.45 });
  // щиток — широкая пластина почти во всю ширину передних сегментов, сзади шире, спереди сужается
  rig.ell(car, [11.5, 0, 1.8], [12.2, 7.8, 4.0], shieldMat());
  rig.ell(car, [19.0, 0, 2.2], [8.6, 6.4, 3.6], shieldMat());
  rig.ell(car, [25.4, 0, 1.6], [4.0, 4.8, 3.2], { T: OLIVE, bias: -0.05 });
  // рострум — светлая пластинка спереди между глазами
  rig.ell(car, [29.0, 0, 3.2], [3.0, 1.8, 0.8], { T: OLIVE, bias: 0.3 });
  // ——— Ногочелюсти у рта (держат еду, камень; жуют) ———
  const chew = p.chew * Math.sin(S.act.t * TAU * 3.2);
  for (const sd of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const a = car.p(20.5 + j * 1.6, sd * 1.6, -3.1);
      const reach = Math.max(p.mx, c.held && !c.heldAt ? 0.8 : 0);
      const b = car.p(23 + j * 1.2 + reach * 3 + chew * sd * 0.8, sd * (2.2 - reach * 0.8), -5.2 - reach * 1.5 + (j ? 0.6 : 0));
      rig.cap(a, b, 0.75, 0.5, { T: MOUTHP });
    }
  }
  // чистка: ногочелюсть тянется вверх к своему глазу и трёт стебелёк вверх-вниз щёточкой
  for (const sd of [-1, 1]) {
    const g = sd < 0 ? p.grL : p.grR;
    if (g < 0.02) continue;
    const E = c.eyes[sd < 0 ? 0 : 1];
    const rub = 0.5 + 0.5 * Math.sin(S.act.t * TAU * 2.2);
    // щёточка ходит по наружной стороне глаза и стебелька (видно со стороны зрителя)
    const onStalk = vadd(vlerp(E.base, E.c, 0.3 + 0.75 * rub), vadd(vmul(car.s, sd * 3.6), vmul(car.f, 1.4)));
    const a = car.p(21.2, sd * 2.0, -2.6);
    const rest = car.p(24, sd * 2.2, -4.6);
    const tip = vlerp(rest, onStalk, g);
    const knee = vadd(vlerp(a, tip, 0.5), vadd(vmul(car.f, 3.2 * g), vmul(car.s, sd * 1.4 * g)));
    // горячий оранжевый (как ходильные ноги) — на тёмном глазу его видно и при ×1
    rig.cap(a, knee, 0.75, 0.6, { T: HERO.leg });
    rig.cap(knee, tip, 0.65, 0.5, { T: HERO.leg, bias: 0.15 });
    rig.ball(tip, 1.35, { T: HERO.leg, bias: 0.5 });
  }
  // предмет в ногочелюстях
  if (c.held) {
    const mid = vlerp(k.arms[0].tip, k.arms[1].tip, 0.5);
    // несёт перед мордой, в «рогатке» сложенных ударных ног (между локтями и кулаками) — так его видно, рука не закрывает
    const em = vlerp(k.arms[0].E, k.arms[1].E, 0.5);
    // у самого рта, в ногочелюстях — выше сложенных кулаков, под глазами (не висит перед руками)
    void em;
    const under = vadd(vadd(k.mouth, vmul(car.f, 10.5)), vmul(car.u, 4.2));
    const at = c.heldAt ?? vlerp(under, vadd(mid, vmul(car.u, -0.5)), p.hold);
    c.heldF = new F3(at, car.f, car.s, car.u);
  }
  if (c.sand > 0.02) {
    // охапка песка — перед мордой, в «рогатке» сложенных ударных ног (как камень): её видно
    const mid = vlerp(k.arms[0].tip, k.arms[1].tip, 0.5);
    const em = vlerp(k.arms[0].E, k.arms[1].E, 0.5);
    const at = vadd(vadd(vlerp(em, mid, 0.45), vmul(car.f, 4.0)), vmul(car.u, 2.4));
    const r = 2.0 + c.sand * 2.2;
    rig.ell(new F3(at, car.f, car.s, car.u), [0, 0, 0], [r, r * 1.1, r * 0.8], {
      T: SANDT,
      bias: 0.15,
      pat: (q, l) => (hash(Math.floor(q[0] * 4) * 9 + Math.floor(q[1] * 4) * 31 + Math.floor(q[2] * 4), 3) < 0.18 ? SANDT[1] : band(SANDT, l + 0.15)),
    });
  }
  // ——— Выброс песка (копает): горсть летит назад-вверх через плечи, крупинки по дуге и оседают ———
  for (const e of ACTS[S.act.name].ev ?? []) {
    if (e.type !== 'sandThrow') continue;
    const tau = S.act.t - evFrame(e.t) / FPS;
    if (tau < 0 || tau > 1.0) continue;
    const o = vadd(k.mouth, vadd(vmul(car.f, 1.5), vmul(car.u, 1.5)));
    for (let g = 0; g < 22; g++) {
      const h1 = hash(g, 61);
      const h2 = hash(g, 67);
      const h3 = hash(g, 71);
      // назад (−f) и вверх, веером в стороны
      const v = 30 + 22 * h1;
      const hf = vnorm([car.f[0], car.f[1], 0]);
      const hs: V3 = [-hf[1], hf[0], 0];
      const dir = vnorm(vadd(vadd(vmul(hf, -0.45 - 0.35 * h2), vmul(hs, (h3 - 0.5) * 1.6)), [0, 0, 1.4 + 0.5 * h1]));
      const P = vadd(o, vadd(vmul(dir, v * tau), [0, 0, -38 * tau * tau]));
      if (P[2] < 0) continue;
      // на светлом песке светлая крупинка теряется: комочки — с тёмной серединой (фиолетовая тень песка)
      rig.dot(P, h2 < 0.5 ? SANDT[0] : SANDT[2], 0, tau < 0.45 && g % 3 === 0 ? 2 : 1, 0.6);
    }
  }
  // ——— Ударные ноги ———
  for (const A of k.arms) arm(rig, A, car, p, c.sec.shake);
  // ——— Антенные чешуи — лопатки с розовой бахромой ———
  for (const sd of [-1, 1]) {
    const o = car.p(24.2, sd * 4.4, 1.4);
    const ang = 1.15 + p.sc * 0.4 + c.sec.sc + 0.12 * Math.sin(c.wt * TAU * 0.8 + (sd > 0 ? 1.3 : 0));
    const lift = 0.28 + p.sc * 0.3 + c.sec.sc * 0.5;
    const d = vnorm(vadd(vadd(vmul(car.f, Math.cos(ang)), vmul(car.s, sd * Math.sin(ang))), vmul(car.u, lift)));
    const n = vnorm(vcross(car.u, d));
    const nn = vnorm(vadd(n, vmul(car.u, sd * 0.25)));
    const pts: V3[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      pts.push(vadd(vadd(o, vmul(d, 6.4 + 6.4 * Math.cos(a) - 0.8 * Math.sin(a) ** 2)), vmul(nn, 3.3 * Math.sin(a) * (1 + 0.3 * Math.cos(a)))));
    }
    const sm: Mat = {
      T: HERO.scale,
      pat: (q, l) => {
        const x = (vdot(vsub(q, o), d) - 6.4) / 6.4;
        const y = vdot(vsub(q, o), nn) / 3.3;
        if (x * x + y * y > 0.42 && x > -0.45) return HERO.scaleFringe;
        // жилка вдоль лопатки — темнее
        if (Math.abs(y) < 0.12 && x < 0.5) return HERO.scale[0];
        return band(HERO.scale, l - 0.05);
      },
    };
    rig.poly(pts, sm, 0.4);
  }
  // ——— Антеннулы: короткий стебель и три тонких жгутика вперёд ———
  for (const sd of [-1, 1]) {
    const a = car.p(29.4, sd * 1.2, 1.6);
    const up = 0.2 + p.an * 0.5 + c.sec.an * 0.06;
    const pd = vnorm(vadd(vadd(car.f, vmul(car.u, up)), vmul(car.s, sd * 0.75)));
    // прижаты (an < −1): жгутики подобраны, торчат коротко
    const ln = Math.max(0.2, Math.min(1, 1 + (p.an + 1) * 1.6));
    const b = vadd(a, vmul(pd, 5 * Math.max(0.5, ln)));
    rig.cap(a, b, 0.55, 0.4, { T: HERO.eyeStalk });
    // жгутики — тонкие плавные дуги без изломов: изгиб медленно дышит, отстаёт от головы (пружина)
    for (let j = 0; j < 3; j++) {
      const sw = Math.sin(c.wt * TAU * (0.31 + j * 0.07) + j * 2.1 + sd) * 0.6;
      const spr = (j - 1) * 0.28 + sd * 0.15;
      const dir = vnorm(vadd(vadd(pd, vmul(car.s, spr)), vmul(car.u, (j - 1) * 0.1)));
      const L = (11 - j * 1.2) * ln;
      const bend = -0.35 + sw * 0.35 - c.sec.an * 0.15;
      const side = sw * 0.25;
      const n = 6;
      let prev = b;
      for (let q = 1; q <= n; q++) {
        const u = q / n;
        const P = vadd(vadd(b, vmul(dir, L * u)), vadd(vmul(car.u, bend * L * 0.35 * u * u), vmul(car.s, side * L * 0.3 * u * u)));
        c.lines.push([prev, P, u > 0.55 ? ANT_TIP : HERO.antennule]);
        prev = P;
      }
    }
  }
  // ——— Глаза на стебельках ———
  for (const E of c.eyes) eye(rig, E, c.sec.eye, car);
}

function arm(rig: Rig, A: Arm, car: F3, p: Pose, shake: number): void {
  const sd = A.side;
  // мерус: толстое «плечо», внутренняя сторона — к середине тела
  // внутренняя сторона меруса (с глазком) — к середине тела и чуть вперёд: при разведении рук она смотрит на соперника
  const mid = vlerp(A.S, A.E, 0.5);
  const fm = vnorm(vsub(A.E, A.S));
  let med = vadd(vmul(car.s, -sd), vmul(car.f, 0.9));
  med = vsub(med, vmul(fm, vdot(med, fm)));
  if (Math.hypot(med[0], med[1], med[2]) < 1e-3) med = A.nrm;
  med = vnorm(med);
  const up = vcross(fm, med);
  rig.ell(new F3(mid, fm, med, vnorm(up)), [0, 0, 0], [6.6, 2.2, 2.6], merusMat);
  // карпус — маленький сустав
  rig.ball(A.E, 1.7, { T: HERO.merus, bias: -0.05 });
  // проподус — «предплечье»
  const sh: V3 = shake ? vmul(A.face, shake) : [0, 0, 0];
  const W = vadd(A.W, sh);
  rig.cap(vadd(A.E, vmul(A.dir, 0.8)), W, 1.7, 1.45, { T: PROPO });
  // дактиль: сложен вдоль проподуса (тонкий шип назад), раскрывается по dL/dR
  const dOpen = sd < 0 ? p.dL : p.dR;
  const back = vnorm(vadd(vmul(A.dir, -Math.cos(dOpen * 1.3)), vmul(A.face, -Math.sin(dOpen * 1.3) * 0.2 + 0.25)));
  rig.cap(vadd(W, vmul(A.face, 0.6)), vadd(vadd(W, vmul(back, LP * 0.72)), vmul(A.face, 1.2)), 0.85, 0.35, { T: HERO.club, bias: 0.1 });
  // кулак — округлая пятка дактиля
  const cc = vadd(W, vmul(A.face, CF * 0.45));
  rig.ell(new F3(cc, A.face, A.nrm, A.dir), [0, 0, 0], [3.5, 3.0, 3.5], clubMat);
}

function eye(rig: Rig, E: EyeGeo, lag: number, car: F3): void {
  const st = vadd(E.c, vmul(car.f, -lag));
  // стебелёк: толстый у основания, видно его над головой
  rig.cap(E.base, vadd(st, vmul(E.stalk, -2.6)), 1.5, 1.15, { T: HERO.eyeStalk, bias: 0.05 });
  const F = new F3(st, E.F.f, E.F.s, E.F.u);
  const P1 = Math.cos(0.5);
  const P2 = Math.sin(0.5);
  const m: Mat = {
    T: HERO.eyeBall,
    pat: (q, l) => {
      // три псевдозрачка — тёмные точки там, куда глаз смотрит: в поясе и над/под ним
      const d0 = q[0];
      const d1 = q[0] * P1 + q[2] * P2;
      const d2 = q[0] * P1 - q[2] * P2;
      if (d0 > 0.97 || d1 > 0.975 || d2 > 0.975) return HERO.pupil;
      const z = Math.abs(q[2]);
      if (z < 0.28) return band(MIDB, l + 0.5);
      if (z < 0.37) return MIDB[0];
      // полушария: верхнее светлее (свет сверху), фасеточная рябь — редкие тёмные точки
      return band(HERO.eyeBall, l + (q[2] > 0 ? 0.12 : -0.12));
    },
  };
  rig.ell(F, [0, 0, 0], [3.6, 3.5, 4.2], m);
}
