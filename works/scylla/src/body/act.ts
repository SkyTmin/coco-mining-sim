// «ТЕЛО»: позы всех 29 действий на оси мозга. Каждое действие — дорожка ключей по времени
// действия t (кадры 24 к/с), как техники Повелителя часа (f14-art.ts: lHour 1969, lMinute 2148):
// упреждение → удар за 1–2 кадра смаза → проводка с перелётом → возврат; кадр контакта —
// ровно кадр события из acts.ts (evFrame). Поза — чистая функция t (по ней же считаются
// пружины вторичного движения и смаз в прошлых подкадрах).

import { ACTS, BODY as BODY_W, type ActName } from '../engine/acts';
import { DOOR, MIDDEN, type ActData, type Scene } from '../engine/state';
import { FPS, clamp, evFrame, hash, lerp, seg, trk, type Key, type EaseName } from '../engine/track';
import { vadd, vmul, type V3 } from '../engine/rig';
import { ARM, DOOR_P, HID_P, REST, U_DOOR, U_HID, U_OUT, type Pose } from './pose';
import { VIEWER, type Aim } from './eyes';
import { K as HK, STRIDE, TURN_R, type Gait } from './skel';

const F = 1 / FPS;
/** Время кадра контакта события t (начало кадра, в котором мозг шлёт событие). */
const CT = (t: number) => evFrame(t) / FPS;
const K = (t: number, v: Partial<Pose>, e?: EaseName): Key<Pose> => ({ t, v, e });
const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

export interface ActCtx {
  S: Scene;
  name: ActName;
  dur: number;
  d: ActData;
  n: number;
}

export interface ActOut {
  pose: (t: number) => Pose;
  eyes: (t: number, wt: number) => [Aim, Aim];
  tL?: V3 | null;
  tR?: V3 | null;
  /** Цель левой руки, если она движется (ведёт камень). */
  tLf?: (t: number) => V3;
  /** Цель правой руки, если она движется (тычок по раковине, что сдвинулась). */
  tRf?: (t: number) => V3;
  /** Где предмет, если не у рта/кулаков (положил на песок). */
  heldPt?: (t: number) => V3 | null;
  /** Чей смаз рисовать при быстром ходе: кулаки или весь передок (рывок в нору). */
  smear?: 'clubs' | 'body';
  gait?: Gait;
  /** Сила дрожи кулака после контакта (0 — нет) и масштаб времени дрожи. */
  shake?: number;
  shakeK?: number;
  /** Пружины вторичного движения по дорожке позы (у хода — фаза шага). */
  springs?: boolean;
}

/** Мерки договора в единицах тела (мир / K). */
const BODY = Object.fromEntries(Object.entries(BODY_W).map(([k, v]) => [k, k === 'doorSink' ? v : v / HK])) as typeof BODY_W;

const WANDER: [Aim, Aim] = [{ k: 0 }, { k: 0 }];
const wander = () => WANDER;

/** Куда смотрит «следящий» глаз: со стороны цели. */
function sideOf(S: Scene, x: number, y: number): 0 | 1 {
  const h = S.hero;
  const s = -(x - h.x) * Math.sin(h.yaw) + (y - h.y) * Math.cos(h.yaw);
  return s > 0 ? 1 : 0;
}

/** Пара глаз: e следит за точкой, другой сканирует. */
function trackScan(e: 0 | 1, pt: V3, k: number, scan: number, k2 = 0.45): [Aim, Aim] {
  const a: Aim = { k, pt };
  const b: Aim = { k: k * k2, pt, scan };
  return e === 0 ? [a, b] : [b, a];
}

export function actOf(c: ActCtx): ActOut {
  const { S, d } = c;
  const h = S.hero;
  const cy = Math.cos(h.yaw);
  const sy = Math.sin(h.yaw);
  const fwd = (f: number, s: number, z: number): V3 => [cy * f - sy * s, sy * f + cy * s, z];
  const tgt: V3 = d.tx !== undefined ? [(d.tx - h.x) / HK, ((d.ty ?? h.y) - h.y) / HK, BODY.reachZ] : fwd(BODY.reach, 0, BODY.reachZ);
  const sideV: V3 = [-sy, cy, 0];
  const atSide = (p: V3, s: number): V3 => vadd(p, vmul(sideV, s));
  const doorL: V3 = [(DOOR.x - h.x) / HK, (DOOR.y - h.y) / HK, 0];
  const H = hash(c.n, 77);
  const def = ACTS[c.name];

  switch (c.name) {
    // ——————————————— Покой ———————————————
    case 'idle': {
      // дыхание (период — длина петли), кулачки по очереди чуть подрагивают
      const tw = (t: number, at: number) => bump(t, at, at + 0.3) * (t < at + 0.08 ? 1 : 0.7);
      return {
        springs: true,
        pose: (t) => {
          const b = Math.sin((t / 2.6) * Math.PI * 2);
          // волна дыхания (2,6 с) идёт от груди к хвосту: брюшко, потом веер, чешуи и антеннулы с запозданием
          const b2 = Math.sin((t / 2.6) * Math.PI * 2 - 0.7);
          const b3 = Math.sin((t / 2.6) * Math.PI * 2 - 1.2);
          const twL = tw(t, 1.1 + H * 0.4);
          const twR = tw(t, 2.7 - H * 0.3);
          return {
            ...REST,
            bz: 0.35 * b,
            fl: REST.fl + 0.025 * b,
            ab: REST.ab - 0.03 * b2,
            tl: REST.tl + 0.07 * b3,
            sc: REST.sc + 0.18 * b2,
            an: REST.an + 0.25 * b3,
            pL: ARM.p + 0.32 * twL,
            mL: ARM.m + 0.08 * twL,
            pR: ARM.p + 0.32 * twR,
            mR: ARM.m + 0.08 * twR,
            tsp: REST.tsp + 0.1 * b,
          };
        },
        eyes: wander,
      };
    }
    case 'look': {
      const pt: V3 = [tgt[0], tgt[1], 3];
      const e = sideOf(S, d.tx ?? h.x, d.ty ?? h.y);
      const az = Math.atan2(-sy * pt[0] + cy * pt[1], cy * pt[0] + sy * pt[1]);
      const hy = clamp(az, -0.9, 0.9) * 0.2;
      const keys = [
        K(0, {}),
        K(0.35, {}),
        K(0.75, { hy, fl: 0.26, bz: 0.4 }, 'out'),
        K(2.6, { hy: hy * 0.85, fl: 0.25, bz: 0.3 }),
        K(3.2, { hy: 0, fl: REST.fl, bz: 0 }),
      ];
      return {
        springs: true,
        pose: (t) => trk(REST, keys, t),
        eyes: (t) => {
          // перескок за 3 кадра в 0,15 с, держит; второй глаз — через 0,5 с, сканирует поясом
          const k1 = clamp((t - 0.15) / (3 * F)) * (1 - seg(t, 2.95, 3.1));
          const k2 = clamp((t - 0.6) / (3 * F)) * 0.6 * (1 - seg(t, 2.8, 3.0));
          const a: Aim = { k: k1, pt };
          const b: Aim = { k: k2, pt, scan: seg(t, 0.7, 1.0) * (1 - seg(t, 2.7, 3.0)) };
          return e === 0 ? [a, b] : [b, a];
        },
      };
    }
    case 'groom': {
      // левая ногочелюсть трёт левый стебелёк (глаз наклоняется навстречу), потом правая — правый,
      // в конце обе протягивают антеннулы
      const keys = [
        K(0, {}),
        // ударные ноги — только чуть в сторону, чтобы не заслонить ногочелюсть
        K(0.45, { grL: 1, oL: 0.25, fl: 0.24, hy: -0.06 }, 'out'),
        K(1.45, { grL: 1 }),
        K(1.75, { grL: 0, oL: REST.oL, hy: 0 }),
        K(2.15, { grR: 1, oR: 0.25, hy: 0.06 }, 'out'),
        K(3.0, { grR: 1, an: 0 }),
        K(3.25, { grR: 0, oR: REST.oR, hy: 0, an: -0.9, mx: 0.8 }),
        K(3.6, { an: 0, mx: 0, fl: REST.fl }),
      ];
      return {
        springs: true,
        pose: (t) => trk(REST, keys, t),
        eyes: (t) => {
          const gL = trk(REST, keys, t).grL;
          const gR = trk(REST, keys, t).grR;
          // глаз наклоняется к ногочелюсти и покачивается под её ходом
          const rub = 0.25 * Math.sin(t * Math.PI * 2 * 3);
          return [
            { k: gL, az: 0.7, el: -0.45 + rub * 0.4, tor: 0.5 + rub },
            { k: gR, az: -0.7, el: -0.45 + rub * 0.4, tor: -0.5 - rub },
          ];
        },
      };
    }
    // ——————————————— Ход ———————————————
    case 'walk':
    case 'stalk': {
      const crouch = c.name === 'stalk' || d.crouch ? 1 : 0;
      const ph = (h.walked / HK + h.turned * TURN_R) / STRIDE;
      const x1 = d.x1 ?? h.x;
      const y1 = d.y1 ?? h.y;
      const pt: V3 = [(x1 - h.x) / HK + cy * BODY.reach, (y1 - h.y) / HK + sy * BODY.reach, 3];
      return {
        gait: { phase: ph, turn: 0 },
        pose: (t) => {
          const g = clamp(Math.min(t, c.dur - t) / 0.28);
          const a = ph * Math.PI * 2;
          const step = Math.cos(2 * a);
          const base: Pose = crouch
            ? { ...REST, bz: -2.2, fl: 0.04, pitch: -0.02, mL: -0.95, pL: 1.55, mR: -0.95, pR: 1.55, sc: -0.35, an: -0.35, tsp: 0.2, ab: 0.01 }
            : REST;
          return {
            ...base,
            gait: g,
            bz: base.bz + g * (0.25 * step - 0.2),
            pitch: base.pitch + g * 0.015 * step,
            abY: g * 0.035 * Math.sin(a + 0.6),
            hy: g * 0.03 * Math.sin(a),
            roll: g * 0.025 * Math.sin(a),
            tl: base.tl + g * 0.04 * Math.sin(2 * a - 1),
          };
        },
        eyes: crouch
          ? () => [
              { k: 0.95, pt },
              { k: 0.95, pt: vadd(pt, [0, 0, 1.5]) },
            ]
          : () => [
              { k: 0.25, az: -0.2, el: 0 },
              { k: 0.25, az: 0.2, el: 0 },
            ],
      };
    }
    case 'turn': {
      const dy = (d.yaw1 ?? 0) - (d.yaw0 ?? 0);
      const sg = Math.sign(dy) || 1;
      const ph = (h.walked / HK + h.turned * TURN_R) / STRIDE;
      return {
        gait: { phase: ph, turn: sg },
        pose: (t) => {
          const g = clamp(Math.min(t, c.dur - t) / 0.2);
          const k = bump(t, 0, c.dur);
          const a = ph * Math.PI * 2;
          return {
            ...REST,
            gait: g,
            // голова ведёт, брюшко отстаёт — корпус догоняет голову
            hy: sg * 0.28 * Math.sin(Math.min(1, t / (c.dur * 0.45)) * Math.PI * 0.5) * (1 - seg(t, c.dur * 0.55, c.dur)),
            abY: -sg * 0.065 * k,
            tl: REST.tl - 0.05 * k,
            bz: -0.25 + 0.2 * Math.cos(2 * a) * g,
            roll: 0.02 * Math.sin(a) * g,
          };
        },
        eyes: () => [
          { k: 0.5, az: sg * 0.7, el: 0 },
          { k: 0.3, az: sg * 0.4, el: 0.1 },
        ],
      };
    }
    case 'freeze': {
      // прижался к песку за 3 кадра, ноги раскинуты, чешуи прижаты; только глаза следят вверх
      const keys = [
        K(0, {}),
        K(3 * F, { bz: -3.1, fl: -0.02, pitch: -0.03, spl: 1, lh: 0.35, ab: -0.012, tl: -0.02, sc: -1, an: -0.7, mL: -0.95, pL: 1.6, mR: -0.95, pR: 1.6, tsp: 0.15 }, 'out'),
        K(5 * F, { bz: -2.8 }, 'out'),
        K(2.15, {}),
        K(2.6, { ...REST }),
      ];
      const fish = S.world.fish;
      const fishAt = (t: number): V3 => {
        if (fish) {
          const k = clamp((S.T - c.S.act.t + t - fish.T0) / fish.dur);
          const x = fish.dir > 0 ? lerp(-40, 330, k) : lerp(330, -40, k);
          return [(x - h.x) / HK, (fish.y - 30 - h.y) / HK, 55 / HK];
        }
        return [lerp(-70, 90, t / 2.6), -24, 50];
      };
      return {
        springs: true,
        pose: (t) => trk(REST, keys, t),
        eyes: (t) => {
          const k = clamp(t / (3 * F)) * (1 - seg(t, 2.2, 2.5));
          return [
            { k, pt: fishAt(t) },
            { k: k * 0.9, pt: vadd(fishAt(t - 0.3), [0, 8, 0]) },
          ];
        },
      };
    }
    // ——————————————— Камни ———————————————
    case 'pick':
    case 'place': {
      const pick = c.name === 'pick';
      const ET = CT(pick ? 0.8 : 0.7);
      const st: V3 = pick ? [tgt[0], tgt[1], 1.8] : fwd(BODY.mouth + 1, 0, 1.8);
      // камень лежит под мордой: тело отъезжает назад на ногах, голова клонится над камнем, руки тянутся вниз-вперёд
      const down: Partial<Pose> = { pitch: -0.12, fl: 0.02, bz: -0.5, bx: -6.5, mx: 1, oL: 0.25, oR: 0.25, pL: 1.3, pR: 1.3, mL: -1.0, mR: -1.0, sc: 0.2, tsp: 0.6 };
      const keys = pick
        ? [
            K(0, { hold: 1 }),
            K(0.25, { fl: 0.24 }),
            K(0.62, { ...down, rL: 0.85, rR: 0.85, dL: 0.8, dR: 0.8 }, 'inOut'),
            K(ET - F, { rL: 1, rR: 1, dL: 0.9, dR: 0.9 }),
            K(ET, { dL: 0.1, dR: 0.1, bz: -0.8 }, 'out'),
            K(ET + 4 * F, { bz: -0.2 }),
            K(1.2, { pitch: 0.06, fl: 0.24, bz: 0.3, bx: 0.4, rL: 0, rR: 0, hold: 0, mx: 0.6, oL: 0.05, oR: 0.05, pL: ARM.p, pR: ARM.p, mL: ARM.m, mR: ARM.m, sc: 0, dL: 0, dR: 0 }, 'inOut'),
            K(1.4, { pitch: REST.pitch, fl: REST.fl, bz: 0, bx: 0, mx: 0.5, tsp: REST.tsp }),
          ]
        : [
            K(0, { mx: 0.5 }),
            K(0.2, { hold: 0, fl: 0.24 }),
            K(ET - 2 * F, { ...down, rL: 1, rR: 1, hold: 1, dL: 0.2, dR: 0.2 }, 'inOut'),
            K(ET, { dL: 0.9, dR: 0.9, bz: -0.8 }, 'out'),
            K(ET + 4 * F, { rL: 0.6, rR: 0.6, bz: -0.3 }),
            K(1.2, { pitch: 0.04, fl: 0.22, bz: 0.2, bx: 0.3, rL: 0, rR: 0, mx: 0, oL: 0.05, oR: 0.05, pL: ARM.p, pR: ARM.p, mL: ARM.m, mR: ARM.m, sc: 0, dL: 0, dR: 0 }, 'inOut'),
            K(1.4, { ...REST }),
          ];
      return {
        springs: true,
        pose: (t) => trk({ ...REST, hold: pick ? 1 : 0 }, keys, t),
        tL: atSide(st, -3.4),
        tR: atSide(st, 3.4),
        eyes: (t) => {
          const k = clamp(t / 0.25) * (1 - seg(t, 1.0, 1.3));
          return trackScan(0, st, k, 0.3, 0.85);
        },
      };
    }
    // ——————————————— Охота ———————————————
    case 'strike':
    case 'strike2':
    case 'slowmo': {
      return strikeAct(c, tgt, atSide);
    }
    case 'tap': {
      const C = CT(0.6);
      const keys = [
        K(0, {}),
        K(0.28, { pR: 1.85, mR: -0.3, oR: 0.0, bx: -0.8, bz: -0.4, fl: 0.27, sc: -0.2, pL: 1.45 }, 'out'),
        K(C - 2 * F, { pR: 1.95, mR: -0.25, bx: -1.0 }),
        // спуск идёт прямо в цель (без вылета мимо): один тычок, контакт — кадр события
        K(C - F, { rR: 0.45, pR: 1.7, mR: -0.25, bx: -0.6 }, 'in'),
        K(C, { rR: 1, bx: -0.3, bz: -0.6, fl: 0.24, pitch: 0 }, 'lin'),
        K(C + 2 * F, { rR: 0.95, bx: -0.5 }, 'out'),
        // отвод — вверх-назад к морде (сгибом), а не вторым выбросом вперёд
        K(C + 7 * F, { rR: 0.2, pR: 2.1, mR: -0.3, bx: -0.2 }, 'inOut'),
        K(1.05, { rR: 0, pR: ARM.p, mR: ARM.m, bx: 0, bz: 0, fl: REST.fl, sc: 0, pL: ARM.p, pitch: REST.pitch }),
        K(1.4, {}),
      ];
      // цель — раковина там, где она сейчас (рак мог отползти, пока шёл взвод), а не точка начала действия
      const shell = (): V3 => {
        const pr = d.id !== undefined ? S.world.prey.find((q) => q.id === d.id) : undefined;
        return pr ? [(pr.x - h.x) / HK, (pr.y - h.y) / HK, BODY.reachZ] : tgt;
      };
      return {
        springs: true,
        pose: (t) => {
          const p = trk(REST, keys, t);
          // рак отполз дальше, чем достаёт нога: корпус подаётся к нему на взводе (пятка — точно на раковину)
          const sh = shell();
          const ex = Math.max(0, Math.hypot(sh[0], sh[1]) - 43);
          p.bx += ex * seg(t, C - 0.35, C - F) * (1 - seg(t, C + 6 * F, 1.1));
          return p;
        },
        tR: tgt,
        tRf: () => shell(),
        smear: 'clubs',
        shake: 0.5,
        eyes: (t) => trackScan(1, [shell()[0], shell()[1], 3], clamp(t / 0.15), 0.4, 0.9),
      };
    }
    case 'grab': {
      const C = CT(0.55);
      const pr: V3 = [tgt[0], tgt[1], 2.4];
      const keys = [
        K(0, {}),
        K(0.32, { bx: 0.6, pitch: -0.04, fl: 0.2, bz: -0.8, dL: 1, dR: 1, oL: 0.25, oR: 0.25, pL: 1.0, pR: 1.0, mL: -0.3, mR: -0.3, tsp: 0.7 }, 'out'),
        K(C - F, { rL: 0.92, rR: 0.92 }),
        K(C, { rL: 1, rR: 1, dL: 0.15, dR: 0.15, hold: 1, bx: 0.8 }, 'out'),
        K(C + 2 * F, { bx: 0.5 }),
        K(0.95, { rL: 0.25, rR: 0.25, bx: 1.0, pitch: 0, fl: 0.2, hold: 0.25, mx: 1, oL: 0.08, oR: 0.08, pL: 1.3, pR: 1.3, mL: -0.7, mR: -0.7 }, 'inOut'),
        K(1.2, { rL: 0, rR: 0, bx: 0, bz: 0, hold: 0, mx: 0.7, dL: 0, dR: 0, tsp: REST.tsp, pL: ARM.p, pR: ARM.p, mL: ARM.m, mR: ARM.m, pitch: REST.pitch, fl: REST.fl, oL: REST.oL, oR: REST.oR }),
      ];
      return {
        springs: true,
        pose: (t) => trk({ ...REST, hold: 1 }, keys, t),
        tL: atSide(pr, -2.6),
        tR: atSide(pr, 2.6),
        eyes: (t) => trackScan(1, pr, clamp(t / 0.12) * (1 - seg(t, 0.9, 1.2)), 0.2, 0.95),
      };
    }
    case 'eat': {
      const ts = [1.0, 2.2, 3.4, 4.4].map(CT);
      return {
        springs: true,
        pose: (t) => {
          let tear = 0;
          for (const x of ts) tear += bump(t, x - 0.28, x + 0.22) * (t < x ? 0.6 : 1);
          const k = seg(t, 0, 0.3) * (1 - seg(t, 4.9, 5.2));
          return {
            ...REST,
            mx: 0.7 * k + 0.5,
            chew: k,
            fl: REST.fl + 0.06 * tear - 0.03 * k,
            bx: -0.5 * tear,
            bz: -0.3 * tear,
            pL: ARM.p + 0.18 * k,
            pR: ARM.p + 0.18 * k,
            oL: REST.oL + 0.12 * k,
            oR: REST.oR + 0.12 * k,
            hy: 0.05 * Math.sin(t * 2.3),
          };
        },
        eyes: (t) => [
          { k: 0.6, el: -0.5, az: 0.3, scan: 0.4 },
          { k: 0.15 * Math.max(0, Math.sin(t * 1.1)), az: 0.5 },
        ],
      };
    }
    case 'toss': {
      const C = CT(0.62);
      const sp = fwd(BODY.mouth, 0, 1.4);
      const md: V3 = [(MIDDEN.x - h.x) / HK, (MIDDEN.y - h.y) / HK, 2];
      const keys = [
        K(0, { mx: 0.6 }),
        K(0.3, { pitch: -0.12, fl: 0.12, bz: -0.8, mx: 1, bx: 0.6 }, 'inOut'),
        K(0.45, { pR: 1.95, mR: -0.6, oR: 0.12 }, 'out'),
        // кулак на раковине уже в кадре до события (мозг берёт точку кулака прошлого кадра) и в кадре события
        K(C - 2 * F, { rR: 0.55, pR: 1.0 }, 'in'),
        K(C - F, { rR: 1, bx: 1.8, pitch: -0.14 }, 'lin'),
        K(C, { rR: 1 }),
        K(C + 2 * F, { rR: 0.35, pR: 0.35, mR: 0.0, bx: 1.0 }, 'out'),
        K(C + 5 * F, { rR: 0, pR: 0.25, mR: 0.15 }, 'out'),
        K(1.25, { pR: ARM.p, mR: ARM.m, oR: REST.oR, pitch: REST.pitch, fl: REST.fl, bz: 0, bx: 0, mx: 0 }),
        K(1.6, {}),
      ];
      return {
        springs: true,
        pose: (t) => trk(REST, keys, t),
        tR: vadd(sp, fwd(-0.6, 0, 0.8)),
        smear: 'clubs',
        shake: 0.3,
        heldPt: (t) => (t < 0.05 ? null : vadd(sp, [0, 0, (1 - seg(t, 0.05, 0.3)) * 6])),
        eyes: (t) => {
          // сперва на раковину, после щелчка — проводит её до кучи (второй глаз — на кадр позже)
          if (t < C) return trackScan(1, sp, 0.9, 0, 0.9);
          const fly = (tt: number): V3 => {
            const k = clamp((tt - C) / (1.4 - 0.62));
            return [lerp(sp[0], md[0], k), lerp(sp[1], md[1], k), Math.sin(Math.PI * k) * 30];
          };
          return [
            { k: 0.95, pt: fly(t - 0.12) },
            { k: 0.95, pt: fly(t) },
          ];
        },
      };
    }
    // ——————————————— Сосед ———————————————
    case 'spread': {
      const C = CT(1.0);
      // меральный веер: дальняя рука разведена вбок (глазок меруса — к соседу), ближняя поднята вверх-вперёд выше морды; кулаки над проподусами
      const UP: Partial<Pose> = { bz: 4.6, lh: 1.7, fl: 0.42, pitch: 0.12, oL: 1.1, oR: 0.7, mL: 0.75, mR: 1.15, pL: 2.8, pR: 3.85, sc: 1.1, an: 0.7, tsp: 1, tl: 0.12, spl: 0.35 };
      const keys = [
        K(0, {}),
        K(0.38, { bz: 1.8, lh: 1.3, fl: 0.36, pitch: 0.08, oL: 0.5, oR: 0.5, mL: 0.1, mR: 0.1, pL: 1.8, pR: 1.8, sc: 0.5, tsp: 0.7 }, 'in'),
        K(C, { ...UP }, 'out'),
        K(C + 5 * F, { bz: 4.1, fl: 0.38, oL: 1.05, oR: 0.66, mL: 0.7, mR: 1.08, pL: 2.75, pR: 3.78 }, 'inOut'),
        K(C + 10 * F, { bz: 4.4, fl: 0.41, oL: 1.08, oR: 0.69, mL: 0.73, mR: 1.12, pL: 2.78, pR: 3.82 }, 'inOut'),
        K(2.7, { bz: 4.2, fl: 0.4, oL: 1.07, oR: 0.68, mL: 0.72, mR: 1.1, pL: 2.77, pR: 3.8, sc: 1 }),
        K(3.35, { bz: 0.8, lh: 1.1, fl: 0.28, pitch: 0.05, oL: 0.25, oR: 0.25, mL: -0.4, mR: -0.4, pL: 1.5, pR: 1.5, sc: 0.2, an: 0.1, tsp: 0.5, tl: REST.tl, spl: 0.1 }, 'inOut'),
        K(3.8, { ...REST }),
      ];
      const pt: V3 = [tgt[0], tgt[1], 4];
      return {
        springs: true,
        pose: (t) => trk(REST, keys, t),
        eyes: (t) => {
          // до пика — один следит, другой сканирует; на пике оба на соседа (единственный раз вместе)
          const sync = seg(t, C - 3 * F, C) * (1 - seg(t, C + 14 * F, C + 17 * F));
          const k = clamp(t / 0.12);
          return [
            { k, pt },
            { k: lerp(0.5, 1, sync) * k, pt, scan: (1 - sync) * 0.8 },
          ];
        },
      };
    }
    // ——————————————— Облик 2 ———————————————
    case 'vision': {
      const keys = [
        K(0, {}),
        K(1.0, { fl: 0.26 }),
        K(1.6, { fl: 0.34, bz: 0.8, ab: -0.035, tl: 0.32, tsp: 0.95, sc: 0.35 }, 'inOut'),
        K(2.4, { fl: 0.36, bz: 1.0, ab: -0.045, tl: 0.42, tsp: 1, sc: 0.3 }, 'out'),
        K(4.2, { roll: 0.07, hy: 0.04 }),
        K(6.4, { roll: -0.05, hy: -0.03 }),
        K(8.2, { roll: 0, hy: 0 }),
        K(9.6, { fl: 0.24, bz: 0.2, ab: 0.0, tl: 0.12, tsp: 0.5, sc: 0 }, 'inOut'),
        K(11, { ...REST }),
      ];
      const far: V3 = vmul(VIEWER, 400);
      // живёт, пока смотрит: брюшко дышит волной (2,6 с), вес переходит с боку на бок (5,3 с),
      // антеннулы ходят, глаза покачиваются врозь вокруг взгляда на зрителя
      const live = (t: number) => seg(t, 1.6, 2.6) * (1 - seg(t, 8.6, 9.6));
      return {
        springs: true,
        pose: (t) => {
          const p = trk(REST, keys, t);
          const w = live(t);
          const b = Math.sin((t / 2.6) * Math.PI * 2);
          const b2 = Math.sin((t / 2.6) * Math.PI * 2 - 0.8);
          const sway = Math.sin((t / 5.3) * Math.PI * 2);
          p.ab += -0.018 * b2 * w;
          p.tl += 0.08 * Math.sin((t / 2.6) * Math.PI * 2 - 1.4) * w;
          p.bz += 0.35 * b * w;
          p.roll += 0.05 * sway * w;
          p.by += 0.6 * sway * w;
          p.hy += 0.05 * Math.sin((t / 3.7) * Math.PI * 2) * w;
          p.an += 0.45 * Math.sin((t / 1.9) * Math.PI * 2) * w;
          p.sc += 0.15 * b2 * w;
          return p;
        },
        eyes: (t) => {
          // левый находит зрителя в 1,05, правый — в 1,35: с этого мига оба смотрят в одну точку
          const kL = seg(t, 1.05, 1.05 + 3 * F) * (1 - seg(t, 9.2, 9.2 + 3 * F));
          const kR = seg(t, 1.35, 1.35 + 3 * F) * (1 - seg(t, 9.6, 9.6 + 3 * F));
          const w = live(t);
          const off = (e: number): V3 => [
            60 * Math.sin(t * 1.7 + e * 2.3) * w,
            0,
            40 * Math.sin(t * 1.3 + e * 1.1) * w,
          ];
          return [
            { k: kL, pt: vadd(far, off(0)), tor: 0.35 * Math.sin(t * 1.1) * w },
            { k: kR, pt: vadd(far, off(1)), tor: 0.35 * Math.sin(t * 0.9 + 2) * w },
          ];
        },
      };
    }
    // ——————————————— Нора ———————————————
    case 'emerge': {
      const keys = [
        K(0, { ...DOOR_P }),
        K(0.2, { fl: -0.28 }),
        K(1.0, { fl: -0.12 }),
        K(1.25, { tk: 0.6 }),
        K(1.75, { tk: 0, lh: 1, sc: 0.1 }),
        K(1.9, { wf: 1 }),
        K(2.2, { u: U_OUT, fl: REST.fl + 0.04, pitch: REST.pitch, ab: REST.ab, tl: REST.tl, tsp: REST.tsp }, 'inOut'),
        K(2.4, { wf: 0, bw: 0, fl: REST.fl, sc: 0 }),
      ];
      // грудь идёт по пути: разгон и торможение
      const uOf = (t: number) => lerp(U_DOOR, U_OUT, (1 - Math.cos(Math.PI * seg(t, 0.2, 2.2))) / 2);
      return {
        springs: true,
        pose: (t) => ({ ...trk(DOOR_P, keys, t), u: uOf(t) }),
        eyes: (t) => [
          { k: 0.5 * (1 - seg(t, 1.6, 2.2)), az: -0.4, el: 0.3, scan: 0.5 },
          { k: 0.5 * (1 - seg(t, 1.6, 2.2)), az: 0.2, el: 0.1 },
        ],
      };
    }
    case 'enter': {
      const keys = [
        K(0, { ...REST, bw: 1, u: U_OUT, wf: 0 }),
        K(0.5, { wf: 1, tl: 0.15, tsp: 0.2 }, 'inOut'),
        K(0.9, { tk: 0 }),
        K(1.9, { tk: 1, lh: 0.6 }),
        K(1.2, { fl: 0.1 }),
        K(2.3, { fl: DOOR_P.fl, pitch: 0, ab: 0, tl: 0 }),
        K(2.4, { ...DOOR_P }),
      ].sort((a, b) => a.t - b.t);
      const uOf = (t: number) => lerp(U_OUT, U_DOOR, (1 - Math.cos(Math.PI * seg(t, 0.3, 2.1))) / 2);
      return {
        springs: true,
        pose: (t) => ({ ...trk(REST, keys, t), u: uOf(t) }),
        eyes: (t) => [
          { k: 0.7 * seg(t, 0.2, 0.4), az: -0.2, el: 0.2, scan: 0.4 },
          { k: 0.7 * seg(t, 0.5, 0.7), az: 0.3, el: 0.25 },
        ],
      };
    }
    case 'hide': {
      // рывок хвостом: брюшко подбирается, тело стреляет назад в нору (2 кадра смаза),
      // чешуи и антеннулы отстают и уходят последними
      const keys = [
        K(0, { ...REST, bw: 1, u: U_OUT, wf: 0 }),
        K(3 * F, { ab: 0.09, tl: -0.25, fl: 0.34, sc: 0.9, tsp: 1, bz: -0.6 }, 'out'),
        K(5 * F, { wf: 1 }, 'in'),
        K(0.3, { tk: 1, lh: 0.6, ab: 0, tl: 0.1 }),
        K(0.5, { fl: -0.1, sc: -0.6, tsp: 0.3 }),
        K(1.0, { ...HID_P }),
      ];
      const uOf = (t: number) =>
        t < 3 * F ? U_OUT + 0.6 * seg(t, 0, 3 * F) : t < 0.42 ? lerp(U_OUT + 0.6, U_DOOR, seg(t, 3 * F, 0.42) ** 1.6) : lerp(U_DOOR, U_HID, 1 - (1 - seg(t, 0.42, 0.85)) ** 2);
      return {
        springs: true,
        smear: 'body',
        pose: (t) => ({ ...trk(REST, keys, t), u: uOf(t) }),
        eyes: () => [
          { k: 0.8, el: 0.9, az: -0.3 },
          { k: 0.8, el: 0.7, az: 0.4 },
        ],
      };
    }
    case 'doorIdle':
    case 'doorLook': {
      const look = c.name === 'doorLook';
      const ang = (H - 0.5) * 2.4;
      const pt: V3 = vadd(doorL, fwd(Math.cos(ang) * 80, Math.sin(ang) * 80, 6));
      const e: 0 | 1 = ang > 0 ? 1 : 0;
      return {
        springs: true,
        pose: (t) => {
          const b = Math.sin((t / c.dur) * Math.PI * 2);
          const tw = bump(t, 1.7 + H, 2.0 + H);
          return {
            ...DOOR_P,
            u: DOOR_P.u + 0.5 * b,
            fl: DOOR_P.fl + 0.03 * b + (look ? 0.06 * seg(t, 0.3, 0.6) * (1 - seg(t, 2.8, 3.2)) : 0),
            hy: look ? 0.18 * Math.sign(ang) * seg(t, 0.5, 1.0) * (1 - seg(t, 2.6, 3.1)) : 0,
            pL: ARM.p + 0.3 * tw,
            pR: ARM.p + 0.3 * bump(t, 0.6 + H, 0.9 + H),
          };
        },
        eyes: look
          ? (t) => {
              const k = clamp((t - 0.2) / (3 * F)) * (1 - seg(t, 2.9, 3.1));
              return trackScan(e, pt, k, seg(t, 0.6, 0.9), 0.5);
            }
          : wander,
      };
    }
    case 'dig': {
      const ts = [1.2, 2.6, 4.0].map(CT);
      const cyc = (t: number): Partial<Pose> => {
        let i = 0;
        while (i < 2 && t > ts[i] + 0.05) i++;
        const t1 = ts[i];
        const t0 = i ? ts[i - 1] : 0;
        const keys = [
          K(t0, { u: U_DOOR, sd: 0, fl: DOOR_P.fl, mx: 0 }),
          K(t0 + 0.42 * (t1 - t0), { u: U_DOOR - 10, fl: -0.05, mx: 1, sd: 0 }, 'inOut'),
          K(t0 + 0.55 * (t1 - t0), { sd: 1, mx: 0.3 }),
          K(t1 - 3 * F, { u: U_DOOR + 1.5, fl: -0.08, mx: 0.2, sd: 1 }, 'inOut'),
          K(t1, { u: U_DOOR + 2.5, fl: -0.5, mx: 1.5, sd: 0 }, 'in'),
          K(t1 + 4 * F, { u: U_DOOR + 1.0, fl: -0.36, mx: 0.6 }, 'out'),
          K(i === 2 ? 4.4 : t1 + 0.3, { u: U_DOOR, fl: DOOR_P.fl, mx: 0 }),
        ];
        return trk(DOOR_P, keys, t);
      };
      return {
        springs: true,
        pose: (t) => ({ ...DOOR_P, ...cyc(t) }),
        eyes: (t) => [
          { k: 0.4, el: 0.2, scan: 0.6 },
          { k: 0.3 + 0.3 * Math.sin(t), az: 0.4 },
        ],
      };
    }
    case 'peek': {
      // сначала только два глаза над песком: глядят врозь; потом голова, потом весь
      const U_EYE = U_DOOR - 21;
      const keys = [
        K(0, { ...HID_P }),
        K(0.2, {}),
        // перископ: над песком только глаза на стебельках, антеннулы прижаты
        K(1.25, { u: U_EYE, sc: 0.4, fl: -0.06, an: -1.6 }, 'out'),
        K(1.45, { u: U_EYE - 0.6 }, 'inOut'),
        K(3.0, { u: U_EYE - 0.3, an: -1.6, sc: 0.4 }),
        K(4.2, { u: U_DOOR + 0.8, fl: DOOR_P.fl - 0.03, sc: 0.1, an: 0 }, 'inOut'),
        K(4.6, { u: U_DOOR - 0.3, fl: DOOR_P.fl }, 'inOut'),
        K(5.0, { ...DOOR_P }),
      ];
      return {
        springs: true,
        pose: (t) => trk(HID_P, keys, t),
        eyes: (t) => {
          const k = seg(t, 1.0, 1.3) * (1 - seg(t, 3.0, 3.6));
          // по слотам: каждый глаз перескакивает сам, широко
          // перескок за 3 кадра, потом держит; у глаз разный ритм — вращаются независимо
          const per = [0.55, 0.71];
          const g = (s: number, e: number) => ({ az: (hash(s, 31 + e + c.n) - 0.5) * 3.2, el: 0.2 + hash(s, 41 + e) * 0.6, tor: (hash(s, 51 + e) - 0.5) * 1.2 });
          const a = (e: number): Aim => {
            const x = (t - e * 0.27) / per[e];
            const s = Math.floor(x);
            const u = clamp(((x - s) * per[e]) / (3 * F));
            const A = g(s - 1, e);
            const B = g(s, e);
            return { k, az: lerp(A.az, B.az, u), el: lerp(A.el, B.el, u), tor: lerp(A.tor, B.tor, u) };
          };
          return [a(0), a(1)];
        },
      };
    }
    case 'sink': {
      const keys = [K(0, { ...DOOR_P }), K(0.15, { fl: DOOR_P.fl - 0.05 }), K(1.2, { ...HID_P }, 'in')];
      return { springs: true, pose: (t) => trk(DOOR_P, keys, t), eyes: wander };
    }
    case 'seal': {
      // три камня вала: левая рука дотягивается до ближнего камня (кулак на нём ровно в кадр
      // события — мозг берёт камень, ближний к левому кулаку), 0,6 с ведёт его по дуге во вход,
      // отпускает; после третьего — опускается глубже, затворка закрывает его
      const ts = [1.4, 2.9, 4.4].map(CT);
      const rim = S.world.rim.map((o) => ({ x: o.x, y: o.y, s: o.size }));
      const want = fwd(6, -12, 0);
      const plan = ts.map((ct, i) => {
        let bi = -1;
        let bd = 1e9;
        rim.forEach((o, j) => {
          const dd = Math.hypot((o.x - h.x) / HK - want[0], (o.y - h.y) / HK - want[1]);
          if (dd < bd) {
            bd = dd;
            bi = j;
          }
        });
        const st = bi >= 0 ? rim.splice(bi, 1)[0] : { x: DOOR.x - 14, y: DOOR.y - 10, s: 1 };
        const n0 = S.world.seal.length + i;
        const x1 = DOOR.x + n0 * 6 - 6;
        const y1 = DOOR.y + ((n0 + 1) % 2) * 3 - 1;
        const zs = 2.2 * st.s;
        const a: V3 = [(st.x - h.x) / HK, (st.y - h.y) / HK, zs / HK];
        const b: V3 = [(x1 - h.x) / HK, (y1 - h.y) / HK, zs / HK];
        return { ct, a, b };
      });
      const slotOf = (t: number) => plan.reduce((m, q) => (Math.abs(t - q.ct) < Math.abs(t - m.ct) ? q : m), plan[0]);
      const pose = (t: number): Pose => {
        let p: Pose = { ...DOOR_P };
        for (const q of plan) {
          const ct = q.ct;
          const k = trk({ r: 0, dip: 0 } as Record<string, number>, [
            { t: ct - 0.62, v: { r: 0, dip: 0 } },
            { t: ct - 0.2, v: { r: 1, dip: -0.6 }, e: 'out' },
            { t: ct, v: { r: 1, dip: -1 } },
            { t: ct + 0.6, v: { r: 1, dip: 0.4 } },
            { t: ct + 0.85, v: { r: 0, dip: 0 }, e: 'out' },
          ], t);
          p.rL = Math.max(p.rL, k.r);
          p.fl += k.dip * -0.1;
          p.hy = (p.hy ?? 0) + k.r * -0.08;
          p.mx = Math.max(p.mx, k.r);
        }
        const down = seg(t, 1.6, 4.6) * 4 + seg(t, 5.0, 6.0) ** 1.5 * (U_DOOR - 4 - U_HID);
        p = { ...p, u: U_DOOR - down, fl: lerp(p.fl, HID_P.fl, seg(t, 5.0, 6.0)), sc: lerp(0, HID_P.sc, seg(t, 5.0, 5.8)) };
        return p;
      };
      const tLf = (t: number): V3 => {
        const q = slotOf(t);
        const e = clamp((t - q.ct) / 0.6);
        const ez = 4 * 2 * e * (1 - e);
        const m: V3 = [lerp(q.a[0], q.b[0], e), lerp(q.a[1], q.b[1], e), lerp(q.a[2], q.b[2], e) + ez / HK];
        return m;
      };
      return {
        springs: true,
        pose,
        tL: plan[0].a,
        tLf,
        tR: fwd(14, 6, 1.5),
        eyes: (t) => {
          const q = slotOf(t);
          const k = 0.7 * (1 - seg(t, 5.0, 5.5));
          return [{ k, pt: tLf(t) }, { k: k * 0.5, pt: q.b, scan: 0.6 }];
        },
      };
    }
    case 'sleep': {
      return {
        pose: (t) => ({ ...HID_P, u: U_HID + 0.4 * Math.sin(t * 0.9), an: 1.2, sc: -0.8 }),
        eyes: () => [
          { k: 1, el: 0.6, az: -0.2 },
          { k: 1, el: 0.55, az: 0.25 },
        ],
      };
    }
    case 'bust': {
      // два глухих удара снизу (героя не видно вовсе: он глубоко под затворкой), третий вышибает её — и вылез
      const hits = (def.hits ?? []).map(CT);
      const U_B = U_HID + 4;
      const ks: Key<Pose>[] = [K(0, { ...HID_P }), K(0.35, { u: U_B, fl: -0.05, sc: -0.4 }, 'inOut')];
      hits.forEach((C, i) => {
        const last = i === 2;
        const pw = last ? 1.3 : 0.8;
        ks.push(K(C - 0.3, { pL: 2.2, pR: 2.2, mL: 0.1, mR: 0.1, u: U_B - 2.5 * pw, rL: 0, rR: 0 }, 'out'));
        ks.push(K(C - 2 * F, { pL: 2.3, pR: 2.3, u: U_B - 3 * pw }));
        // первые два — глубоко под затворкой: кулаки не выходят из песка (видно только, как дрогнули камни)
        const r = last ? 1 : 0;
        ks.push(K(C - F, { rL: 0.5 * r, rR: 0.5 * r, pL: last ? 0.9 : 1.6, pR: last ? 0.9 : 1.6, u: U_B - 1 }, 'in'));
        ks.push(K(C, { rL: r, rR: r, u: U_B + 1.5 * pw }, 'lin'));
        if (!last) ks.push(K(C + 5 * F, { rL: 0.3, rR: 0.3, u: U_B - 0.5 }, 'out'));
      });
      const C3 = hits[2];
      ks.push(K(C3 + 5 * F, { rL: 0.6, rR: 0.6, u: U_DOOR - 9, fl: -0.15, sc: 0.4 }, 'out'));
      ks.push(K(3.35, { rL: 0, rR: 0, u: U_DOOR + 1.2, fl: DOOR_P.fl, pL: ARM.p, pR: ARM.p, mL: ARM.m, mR: ARM.m, sc: 0.3 }, 'inOut'));
      ks.push(K(3.6, { ...DOOR_P }, 'inOut'));
      const up = (z: number): V3 => vadd(doorL, [0, 0, z]);
      const C2 = hits[1];
      return {
        springs: true,
        pose: (t) => trk(HID_P, ks, t),
        tL: up(-2.5),
        tR: up(-2.5),
        smear: 'clubs',
        shake: 0.6,
        eyes: (t) => (t > C2 + 0.1 ? [{ k: 0.6, el: 0.8, az: -0.4 }, { k: 0.4, el: 0.5, az: 0.5, scan: 0.6 }] : WANDER),
      };
    }
  }
  return { pose: () => REST, eyes: wander };
}

/**
 * Удар (strike, strike2, slowmo): долгий взвод — кулак назад-вверх, корпус присел и отъехал,
 * «защёлка» с дрожью; спуск — кадр смаза дугой; контакт — пятка точно в цели, корпус выпадом
 * вперёд; отдача назад, кулак дрожит, плавный возврат. В рапиде путь кулака 1,2→2,6 с — медленно.
 */
function strikeAct(c: ActCtx, tgt: V3, atSide: (p: V3, s: number) => V3): ActOut {
  const name = c.name;
  const def = ACTS[name];
  const C = CT(def.hits![0]);
  // Корпус стоит: на взводе приседает и чуть откидывается, кулаки отведены назад-вверх к глазам;
  // в контакт раскрывается только ударная нога (мерус-карпус распрямляются), корпус — лёгкая отдача НАЗАД.
  const COCK: Partial<Pose> = { pL: 2.75, pR: 2.75, mL: 0.38, mR: 0.38, oL: 0.04, oR: 0.04, bx: -1.1, bz: -1.2, fl: 0.36, pitch: 0.04, sc: -0.45, tsp: 0.85, ab: -0.02, an: -0.3, lh: 0.8 };
  const HIT: Partial<Pose> = { rL: 1, rR: 1, bx: -0.5, bz: -1.1, fl: 0.3, pitch: 0.02, tsp: 1, sc: -0.15, ab: 0.0, lh: 0.8 };
  const BACK: Partial<Pose> = { rL: 0, rR: 0, pL: ARM.p, pR: ARM.p, mL: ARM.m, mR: ARM.m, oL: REST.oL, oR: REST.oR, bx: 0, bz: 0, fl: REST.fl, pitch: REST.pitch, sc: 0, tsp: REST.tsp, ab: REST.ab, an: 0, lh: REST.lh };
  const PRE: Partial<Pose> = { pL: 2.2, pR: 2.2, mL: -0.1, mR: -0.1, bx: -0.5, bz: -0.5, fl: 0.31, sc: -0.2 };
  const SWING: Partial<Pose> = { rL: 0.45, rR: 0.45, pL: 1.0, pR: 1.0, mL: 0.1, mR: 0.1, bx: -0.9, bz: -1.2 };
  let keys: Key<Pose>[];
  let shakeK = 1;
  if (name === 'strike') {
    keys = [
      K(0, {}),
      K(0.25, { ...PRE }, 'out'),
      K(0.62, { ...COCK }, 'inOut'),
      K(C - 2 * F, { ...COCK, pL: 2.85, pR: 2.85, bz: -1.35 }, 'inOut'),
      K(C - F, { ...SWING }, 'in'),
      K(C, { ...HIT }, 'lin'),
      K(C + F, { bx: -0.9, bz: -1.0 }, 'out'),
      K(C + 3 * F, { rL: 0.85, rR: 0.85, bx: -0.6 }, 'out'),
      K(C + 8 * F, { rL: 0.45, rR: 0.45, bx: -0.3, pL: 1.2, pR: 1.2, mL: -0.3, mR: -0.3 }),
      K(1.5, { ...BACK }, 'inOut'),
      K(2.0, { ...REST }),
    ];
  } else if (name === 'strike2') {
    keys = [
      K(0, {}),
      K(0.12, { ...PRE }, 'out'),
      K(C - 3 * F, { ...COCK }, 'inOut'),
      K(C - 2 * F, { ...COCK, pL: 2.85, pR: 2.85, bz: -1.35 }),
      K(C - F, { ...SWING }, 'in'),
      K(C, { ...HIT, bx: -0.7 }, 'lin'),
      K(C + F, { bx: -1.0, bz: -1.0 }, 'out'),
      K(C + 3 * F, { rL: 0.8, rR: 0.8, bx: -0.6 }, 'out'),
      K(C + 7 * F, { rL: 0.4, rR: 0.4, bx: -0.3, pL: 1.2, pR: 1.2, mL: -0.3, mR: -0.3 }),
      K(0.92, { ...BACK }, 'inOut'),
      K(1.1, { ...REST }),
    ];
  } else {
    // рапид: взвод в обычном темпе, с 0,9 время мира почти стоит — кулак плывёт дугой, тело стоит
    shakeK = 0.05;
    keys = [
      K(0, {}),
      K(0.25, { ...PRE }, 'out'),
      K(0.62, { ...COCK }, 'inOut'),
      K(0.88, { ...COCK, pL: 2.85, pR: 2.85, bz: -1.35 }, 'inOut'),
      K(1.2, { rL: 0.04, rR: 0.04 }, 'in'),
      K(1.9, { ...SWING }, 'lin'),
      K(C, { ...HIT }, 'lin'),
      K(C + 0.5, { bx: -0.9, bz: -1.0 }, 'out'),
      K(3.5, { rL: 0.95, rR: 0.95, bx: -0.7 }),
      K(4.6, { rL: 0.7, rR: 0.7, bx: -0.4 }),
      K(5.2, { rL: 0.5, rR: 0.5, bx: -0.2, pL: 1.2, pR: 1.2, mL: -0.3, mR: -0.3 }),
      K(5.9, { ...BACK }, 'inOut'),
      K(6.4, { ...REST }),
    ];
  }
  // «защёлка»: на взводе кулак дрожит через кадр — видно, что сейчас ударит
  const latch0 = name === 'strike2' ? C - 4 * F : 0.5;
  const latch1 = name === 'slowmo' ? 0.9 : C - 2 * F;
  const pt: V3 = [tgt[0], tgt[1], 3];
  const useR = Math.cos(c.S.hero.yaw) >= 0;
  void atSide;
  return {
    springs: true,
    smear: 'clubs',
    shake: name === 'strike2' ? 1 : 0.8,
    shakeK,
    pose: (t) => {
      const p = trk(REST, keys, t);
      if (t > latch0 && t < latch1) {
        const j = (Math.floor(t * FPS) % 2 ? 0.07 : -0.06) * seg(t, latch0, latch0 + 0.1);
        if (useR) p.pR += j;
        else p.pL += j;
        p.bz += j * 2;
      }
      // бьёт одна нога — ближняя к зрителю; вторая сложена у морды, лишь чуть поджата на взводе
      const ck = clamp((p.bx - 0) / -1.1);
      if (useR) Object.assign(p, { mL: ARM.m, pL: ARM.p + 0.12 * ck, oL: REST.oL, rL: 0 });
      else Object.assign(p, { mR: ARM.m, pR: ARM.p + 0.12 * ck, oR: REST.oR, rR: 0 });
      return p;
    },
    tL: useR ? null : tgt,
    tR: useR ? tgt : null,
    eyes: (t) => {
      // глаза врозь: один держит цель, второй водит поясом и отходит в сторону — до спуска
      const k = clamp(t / 0.12);
      const sc = 1 - seg(t, latch0, latch0 + 0.2);
      return [
        { k, pt },
        { k: k * (0.55 + 0.4 * (1 - sc)), pt: vadd(pt, [0, 0, 1]), scan: sc * 0.8 },
      ];
    },
  };
}

export { U_DOOR, U_HID };
