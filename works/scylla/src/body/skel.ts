// «ТЕЛО»: скелет Сциллы — рамки частей по позе (без рисования). Нужен и рисунку, и точкам тела,
// и смазу (тот же скелет в прошлых подкадрах). Как mamSkel/mamPts мамонта (f12-art.ts:2626, 4333):
// точки тела берутся из той же позы, что нарисованный кадр.
//
// Тело — цепь: грудь (корень, над точкой ног) → головогрудь (жёсткая, с глазами, чешуями и
// ударными ногами) и назад — шесть сегментов брюшка и хвостовой веер. На песке цепь гнётся
// углами позы; в норе грудь и брюшко идут по пути норы (наклонный ход → дуга → песок), и та же
// поза плавно переходит из одного в другое (вес `bw`, брюшко — `wf`).

import { F3, vadd, vcross, vdot, vlerp, vmul, vnorm, vsub, type V3 } from '../engine/rig';
import { DOOR, type Scene, toScreen } from '../engine/state';
import { HERO_K, WALK } from '../engine/acts';
import { TAU, ease } from '../engine/track';
import type { Pose } from './pose';

/**
 * Весь скелет и рисунок считаются в «единицах тела» (первая мерка героя); в мир они переходят
 * умножением на K = HERO_K (сводящий увеличил героя). Входы из мира (цели, вход норы, пройденный
 * путь) делятся на K, выходы (риг, точки, смаз) умножаются на K.
 */
export const K = HERO_K;
/** Высота груди над песком в покое. */
export const ROOT_Z = 6;
/** Путь норы: наклон хода, радиус дуги выхода. */
const TH = 1.0;
const RA = 14;
const H0Z = ROOT_Z - RA * (1 - Math.cos(TH));
/** Сегменты брюшка: длина, число; хвостовой веер — от конца шестого. */
export const SEG = 6.2;
export const NSEG = 6;
const AB0 = -3;
/** Дуга брюшка: спина выше к середине (первые суставы — хвост вверх, задние — вниз к вееру). */
const ARCH = [-0.15, -0.08, -0.01, 0.06, 0.12, 0.1];
/** Ударная нога: мерус, проподус, вынос пятки кулака поперёк проподуса. */
export const L1 = 13;
export const LP = 11.5;
export const CF = 3.2;
const L2 = Math.hypot(LP, CF);
const DEL = Math.atan2(CF, LP);
/** Длина шага (WALK.cycle · скорость, в единицах тела) и радиус, по которому считается переступание. */
export const STRIDE = (WALK.cycle * WALK.speed) / K;
export const TURN_R = 10;

/** Точка пути норы по длине u (0 — у дна отверстия): x вперёд от центра входа, z вверх, угол. */
export function pathAt(u: number): { x: number; z: number; a: number } {
  if (u <= 0) return { x: u * Math.cos(TH), z: H0Z + u * Math.sin(TH), a: TH };
  const L = RA * TH;
  if (u < L) {
    const phi = TH - u / RA;
    const cx = RA * Math.sin(TH);
    const cz = H0Z - RA * Math.cos(TH);
    return { x: cx - RA * Math.sin(phi), z: cz + RA * Math.cos(phi), a: phi };
  }
  return { x: RA * Math.sin(TH) + (u - L), z: ROOT_Z, a: 0 };
}

/** Смесь двух рамок (положение и оси), оси снова ортонормированы. */
export function fmix(A: F3, B: F3, k: number): F3 {
  if (k <= 0) return A;
  if (k >= 1) return B;
  const f = vnorm(vlerp(A.f, B.f, k));
  let u = vlerp(A.u, B.u, k);
  u = vnorm(vsub(u, vmul(f, vdot(u, f))));
  const s = vcross(u, f);
  return new F3(vlerp(A.o, B.o, k), f, s, u);
}

export interface Arm {
  S: V3;
  E: V3;
  W: V3;
  /** Направление проподуса и куда смотрит ударная поверхность пятки. */
  dir: V3;
  face: V3;
  /** Кончик пятки (ударная поверхность). */
  tip: V3;
  /** Нормаль плоскости руки (для дактиля и меруса). */
  nrm: V3;
  side: number;
}

export interface Skel {
  /** Рамка героя (точка ног, курс). */
  R: F3;
  root: F3;
  car: F3;
  /** Суставы брюшка: [0] — начало первого сегмента … [6] — начало веера; tel — рамка веера. */
  ab: F3[];
  tel: F3;
  arms: [Arm, Arm];
  /** Ступни ног (мир рамки героя) и тазобедренные точки. */
  legs: { hip: V3; foot: V3; knee: V3 }[];
  mouth: V3;
}

/** Ход ног: путь (пройдено + переступано), режим и знак разворота. */
export interface Gait {
  phase: number;
  turn: number;
}

/** Двухзвенная нога к цели: локоть вниз-вперёд (сторона pole). */
function ik(S: V3, T: V3, pole: V3): { E: V3; dir: V3; face: V3 } {
  const d0 = vsub(T, S);
  let d = Math.hypot(d0[0], d0[1], d0[2]);
  const x = vmul(d0, 1 / (d || 1));
  let y = vsub(pole, vmul(x, vdot(pole, x)));
  y = vnorm(y);
  d = Math.min(d, (L1 + L2) * 0.999);
  d = Math.max(d, Math.abs(L1 - L2) + 0.01);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  // локоть — со стороны pole
  const E = vadd(S, vadd(vmul(x, a), vmul(y, h)));
  const Tm = vadd(S, vmul(x, d));
  const v = vnorm(vsub(Tm, E));
  // dir = v, повёрнутый на +DEL в плоскости (x, y)
  const vx = vdot(v, x);
  const vy = vdot(v, y);
  const c = Math.cos(DEL);
  const s = Math.sin(DEL);
  const dx = vx * c - vy * s;
  const dy = vx * s + vy * c;
  const dir = vnorm(vadd(vmul(x, dx), vmul(y, dy)));
  const face = vnorm(vsub(vmul(x, dy), vmul(y, dx)));
  return { E, dir, face };
}

export interface SkelCtx {
  S: Scene;
  /** Цели кончиков пяток (мир рамки героя), если нога идёт «к цели». */
  tL: V3 | null;
  tR: V3 | null;
  gait: Gait;
}

/** Скелет по позе. Координаты — мир с началом в точке ног героя (как у рига). */
export function skel(p: Pose, c: SkelCtx): Skel {
  const h = c.S.hero;
  const R = F3.yaw(h.yaw);
  // ——— Корень: на песке ———
  const rOut = R.at(p.bx, p.by, ROOT_Z + p.bz).pitch(-p.pitch).roll(p.roll);
  let root = rOut;
  // ——— В норе: путь от центра входа по курсу ———
  const Rd = F3.yaw(h.yaw, [(DOOR.x - h.x) / K, (DOOR.y - h.y) / K, 0]);
  const onPath = (u: number, dz = 0) => {
    const q = pathAt(u);
    return Rd.at(q.x, 0, q.z + dz).pitch(-q.a);
  };
  if (p.bw > 0) {
    const rp = onPath(p.u, p.bz).at(p.bx, p.by, 0).pitch(-p.pitch).roll(p.roll);
    root = fmix(rOut, rp, p.bw);
  }
  const car = root.at(2, 0, 0).pitch(-p.fl).turn(p.hy);
  // ——— Брюшко ———
  const ab: F3[] = [];
  let F = root.at(AB0, 0, 0);
  ab.push(F);
  for (let j = 1; j <= NSEG; j++) {
    F = F.at(-SEG, 0, 0).pitch(-(p.ab * (j === 1 ? 0.6 : 1) + ARCH[j - 1])).turn(p.abY);
    ab.push(F);
  }
  const wf = p.wf * p.bw;
  if (wf > 0)
    for (let j = 0; j <= NSEG; j++) {
      const pj = onPath(p.u + AB0 - SEG * j, p.bz);
      ab[j] = fmix(ab[j], pj, wf);
    }
  const tel = ab[NSEG].pitch(p.tl);
  // ——— Ударные ноги ———
  const arms = [-1, 1].map((sd) => {
    const L = sd < 0;
    const m = L ? p.mL : p.mR;
    const pp = L ? p.pL : p.pR;
    const o = L ? p.oL : p.oR;
    const r = L ? p.rL : p.rR;
    const S = car.p(21.5, sd * 3.5, -3);
    const e1 = car.f;
    const e2 = vnorm(vadd(vmul(car.u, Math.cos(o)), vmul(car.s, sd * Math.sin(o))));
    let E = vadd(S, vadd(vmul(e1, L1 * Math.cos(m)), vmul(e2, L1 * Math.sin(m))));
    let dir = vadd(vmul(e1, Math.cos(pp)), vmul(e2, Math.sin(pp)));
    let face = vsub(vmul(e1, Math.sin(pp)), vmul(e2, Math.cos(pp)));
    const T = L ? c.tL : c.tR;
    if (r > 0 && T) {
      // локоть — вверх-вперёд: кулак приходит на цель сверху, локоть не уходит в песок
      const pole = vadd(car.u, vmul(car.f, 0.3));
      const q = ik(S, T, pole);
      E = vadd(S, vmul(vnorm(vlerp(vsub(E, S), vsub(q.E, S), r)), L1));
      dir = vnorm(vlerp(dir, q.dir, r));
      face = vlerp(face, q.face, r);
      face = vnorm(vsub(face, vmul(dir, vdot(face, dir))));
    }
    const W = vadd(E, vmul(dir, LP));
    const tip = vadd(W, vmul(face, CF));
    const nrm = vnorm(vcross(dir, face));
    return { S, E, W, dir, face, tip, nrm, side: sd } as Arm;
  }) as [Arm, Arm];
  // ——— Ходильные ноги ———
  const legs: Skel['legs'] = [];
  const HIPS = [4.0, 1.4, -1.2];
  const g = c.gait;
  const tuck = p.tk;
  for (const sd of [-1, 1])
    HIPS.forEach((ha, i) => {
      const hip = root.p(ha, sd * 3.6, -2.2);
      // ступня в покое — на песке под тазом, наружу
      const side = (9.5 + i * 0.6 + p.spl * 4) * sd;
      const fa = ha * 1.6 + (i - 1) * 1.2 + p.bx + p.spl * (i - 1) * 2.5;
      let foot: V3 = R.p(fa, side + p.by, 0);
      // шаг: фаза по пройденному пути, волна сзади вперёд, стороны в противофазе
      if (p.gait > 0.001) {
        const ph = (((g.phase + (2 - i) * 0.33 + (sd > 0 ? 0.5 : 0)) % 1) + 1) % 1;
        const Sx = STRIDE / 4;
        let d: number;
        let up = 0;
        if (ph < 0.5) d = Sx - 4 * Sx * ph;
        else {
          const w = (ph - 0.5) * 2;
          d = -Sx + 2 * Sx * ease.inOut(w);
          up = 2.6 * Math.sin(Math.PI * w);
        }
        d *= p.gait;
        up *= p.gait;
        if (g.turn === 0) foot = vadd(foot, R.v(d, 0, up));
        else {
          // переступание: ступня идёт по окружности вокруг груди
          const r0 = Math.hypot(fa, side) || 1;
          const tx = (-side / r0) * g.turn;
          const ty = (fa / r0) * g.turn;
          const k = (r0 / TURN_R) * d;
          foot = vadd(foot, R.v(tx * k, ty * k, up));
        }
      }
      if (tuck > 0) {
        const folded = root.p(ha + 1.5, sd * 6.5, -3.5);
        foot = vlerp(foot, folded, tuck);
      }
      const mid = vlerp(hip, foot, 0.45);
      // колено — всегда сустав: даже раскинутая нога (замер) согнута вверх-наружу, не прямая палка
      const knee = vadd(vadd(mid, root.v(0, sd * (1.6 + 1.4 * p.spl), 0)), [0, 0, Math.max(2.2, 3.2 * p.lh + 0.4) * (1 - tuck * 0.6)]);
      legs.push({ hip, foot, knee });
    });
  const mouth = car.p(20.5, 0, -2.4);
  void TAU;
  return { R, root, car, ab, tel, arms, legs, mouth };
}

/** Мир рамки героя → пиксели картины. */
export function toPx(S: Scene, v: V3): { x: number; y: number; z: number } {
  const [x, y] = toScreen(S.hero.x + v[0] * K, S.hero.y + v[1] * K, v[2] * K);
  return { x, y, z: v[2] * K };
}
