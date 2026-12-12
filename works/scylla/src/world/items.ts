// «Мир»: предметы на мини-3D риге — камни, раковины трохуса (живого и пустого), створки,
// моллюск, раковина отшельника. Один и тот же код строит предмет и на песке, и в лапах
// героя (`objPrims` → Тело), поэтому камень в ногочелюстях — тот же, что лежал на песке.
// Приём эталона: эллипсоиды с узором `pat` по точке тела (шестерня жука f14-mob-beetle.ts,
// `shellMat`), сужающиеся капсулы для ножек, контур — тёмный цветной.

import { F3, Rig, renderRig, type Mat, type RGBA, type Tones, type V3 } from '../engine/rig';
import { Px } from '../engine/px';
import { Lru, TAU, band, h3, mixc } from './kit';
import { WP } from './pal';

export type ObjKind = 'stone' | 'shell' | 'snail' | 'clam' | 'clamShell';

/** Облик «его глазами»: скрытые узоры на раковинах (ультрафиолетовые полосы). */
export interface Look {
  vis?: boolean;
  /** Створки парой на замке (в лапах — то, что осталось от съеденного моллюска). */
  pair?: boolean;
}

const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: number, e = 0): V3 => [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];

// ———————————————————————————— Камень ————————————————————————————

/** Окатанный камешек: форма и порода по `look`, `size` — масштаб. Нижняя точка — на песке. */
export function stonePrims(r: Rig, F: F3, look: number, size0: number, vis = false): void {
  // Камни крупнее на 15 %: рядом с героем ×1,3 вал должен читаться кольцом.
  const size = size0 * 1.15;
  const T = WP.stones[look % WP.stones.length];
  const kind = look % WP.stones.length;
  const a = (4.4 + h3(look, 1, 2) * 2.2) * size;
  const b = (3.0 + h3(look, 2, 2) * 1.8) * size;
  const c = (2.0 + h3(look, 3, 2) * 1.3) * size;
  const vein = h3(look, 4, 2) < 0.35;
  const vn: V3 = [Math.cos(look), Math.sin(look) * 0.6, 0.5];
  const mat: Mat = {
    T,
    pat: (q, l) => {
      if (vis) {
        // Скрытое (видно только «его глазами»): слои породы светятся в ультрафиолете —
        // зелёные пропластки и сиреневые вкрапления.
        const v = Math.sin(dot3(q, vn) * 9 + look * 0.7 + Math.sin(q[0] * 3 + look) * 1.2);
        if (v > 0.62) return l > 0 ? WP.algae[3] : WP.algae[2];
        if (v < -0.8) return WP.flame[2];
        return null;
      }
      // Прожилка кварца — ровная светлая полоса поперёк камня.
      if (vein && Math.abs(dot3(q, vn)) < 0.11) return l > 0.2 ? WP.stoneVein : T[2];
      // Камень в водорослях: верх оливковый.
      if (kind === 4 && q[2] > 0.35 + h3(Math.floor(q[0] * 5), Math.floor(q[1] * 5), look) * 0.2) return band(WP.algae, l);
      // Крап по породе.
      const g = h3(Math.floor(q[0] * 9 + 20), Math.floor(q[1] * 9 + 20) + Math.floor(q[2] * 9) * 31, look);
      if (g < 0.07) return l > 0.4 ? T[1] : WP.stoneSpeck;
      if (g > 0.96 && l > 0.3) return T[3];
      return null;
    },
  };
  r.ell(F, [0, 0, c * 0.78], [a, b, c], mat);
  // Второй бугор — неровная форма у части камней.
  if (h3(look, 5, 2) < 0.5) r.ell(F, [a * 0.45, b * 0.2 * (look & 1 ? 1 : -1), c * 0.7], [a * 0.6, b * 0.7, c * 0.85], mat);
}

// ———————————————————————————— Трохус ————————————————————————————

export interface TrochOpt {
  /** Трещины 0…1 (от удара), 1 — пролом. */
  crack: number;
  /** Куда смотрит удар (в рамке раковины, рад). */
  crackA: number;
  /** Что в устье: перламутр пустой раковины, крышечка втянувшейся улитки или нога. */
  mouth: 'nacre' | 'operc' | 'body';
  vis: boolean;
}

/**
 * Раковина трохуса: пять оборотов конусом (эллипсоиды, швы между ними — внутренний
 * контур рига), косые сливовые «языки» по кремовому, бисерные спиральные линии.
 * A — рамка: начало в середине основания, u — ось к вершине, f — к устью.
 */
export function trochusPrims(r: Rig, A: F3, look: number, o: TrochOpt): void {
  const tw = h3(look, 7, 3) * TAU;
  const freq = 3 + Math.floor(h3(look, 8, 3) * 2);
  const holeDir = unit(o.crackA, 0.1);
  const crackDir = unit(o.crackA, 0.25);
  const n = 5;
  // Каждая третья раковина — конус (конусы тоже ползают по рифовому песку): узкий передний
  // конец, широкое плечо у вершины, низкий завиток, узор «палатками».
  const cone = look % 3 === 0;
  const CR = [1.1, 2.2, 3.4, 4.6, 2.2];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const R = cone ? CR[i] : 5.6 * (1 - t * 0.8);
    const hc = cone ? 1.6 + i * 2.2 - (i === 4 ? 1.3 : 0) : 1.4 + i * 2.05;
    const hh = cone ? (i === 4 ? 0.9 : 1.9) : 1.75 - t * 0.45;
    const mat: Mat = {
      T: WP.troch,
      pat: (q, l) => {
        const ang = Math.atan2(q[1], q[0]);
        // Пролом (разбита): тёмная дыра с белой свежей кромкой — на нижних оборотах.
        if (o.crack >= 1 && i < 2) {
          const d = dot3(q, holeDir);
          if (d > 0.72 + h3(Math.floor(ang * 6), i, look) * 0.08) return WP.hole[5];
          if (d > 0.6) return WP.troch[3];
        }
        // Трещины: лучи от точки удара.
        if (o.crack > 0 && i < 3) {
          const d = dot3(q, crackDir);
          const reach = 0.98 - o.crack * 0.85;
          if (d > reach) {
            const phi = Math.atan2(q[2] - crackDir[2] * d, q[1] * Math.cos(o.crackA) - q[0] * Math.sin(o.crackA));
            const jag = Math.sin(d * 30 + look) * 0.25;
            if (Math.abs(Math.sin(2.5 * (phi + jag))) < 0.2) return WP.flame[0];
          }
        }
        if (o.vis) {
          // Скрытое: ровные концентрические полосы, отражающие ультрафиолет.
          return Math.sin(q[2] * 5 + i * 2.2) > 0.3 ? WP.troch[3] : WP.flame[1];
        }
        // Основание раковины: светлое, тонкие спиральные линии.
        if (i === 0 && q[2] < -0.55) return Math.abs(Math.sin(Math.hypot(q[0], q[1]) * 14)) < 0.3 ? WP.troch[1] : WP.troch[2];
        // Шов оборота — тонкая тень снизу витка.
        if (q[2] < -0.62 && i > 0) return band(WP.troch, l - 0.6);
        if (cone) {
          // «Палатки»: тёмные треугольники на сливочном, две спиральные полосы погуще.
          const u = ang * 2.2 + tw;
          const v = hc * 0.55 + q[2] * 0.6;
          const fu = u - Math.floor(u);
          const fv = v - Math.floor(v);
          const bandK = Math.abs(Math.sin(v * 1.3)) > 0.85;
          if (fu + fv * 0.8 < 0.55 || (bandK && fu > 0.5)) return band(WP.flame, l + 0.05);
          if (i === 4 && Math.abs(Math.sin(Math.hypot(q[0], q[1]) * 9)) < 0.35) return WP.flame[1];
          return null;
        }
        // Косые «языки»: крупные, по одному-два на виток.
        if (Math.sin(ang * freq + q[2] * 1.6 + i * 0.9 + tw) > 0.3) return band(WP.flame, l + 0.15);
        return null;
      },
    };
    r.ell(A, [0, 0, hc], [R, R, hh + 0.55], mat);
  }
  if (!cone) r.ell(A, [0, 0, 1.4 + n * 2.05 - 0.4], [0.9, 0.9, 0.9], { T: WP.flame });
  else r.ell(A, [0, 0, 10.6], [0.7, 0.7, 0.8], { T: WP.troch });
  if (o.mouth === 'body') return;
  if (cone && o.mouth === 'nacre') {
    // Устье конуса — узкая щель вдоль всего тела, изнутри фарфорово-перламутровая.
    const D2 = A.at(2.9, 0, 5.2).pitch(-0.28);
    r.ell(D2, [0, 0, 0], [0.6, 1.1, 4.4], {
      T: WP.troch,
      pat: (q) => (Math.abs(q[1]) < 0.45 ? WP.hole[4] : WP.nacre[(Math.floor(q[2] * 3) & 3)]),
    });
    return;
  }
  // Устье: диск у основания, смотрит вперёд-вниз.
  const D = A.at(cone ? 2.4 : 4.6, 0, 1.6).pitch(0.35);
  const mouthMat: Mat =
    o.mouth === 'nacre'
      ? {
          T: WP.troch,
          pat: (q, l) => {
            const rr = Math.hypot(q[1], q[2]);
            if (rr < 0.5) return WP.hole[4];
            if (rr < 0.82) return WP.nacre[(Math.floor((Math.atan2(q[2], q[1]) + 4) * 2) + (l > 0.4 ? 1 : 0)) % 4];
            return band(WP.troch, l + 0.3);
          },
        }
      : {
          T: WP.operc,
          pat: (q, l) => {
            const rr = Math.hypot(q[1], q[2]);
            if (rr > 0.84) return band(WP.troch, l + 0.2);
            // Крышечка: роговая, спираль от центра.
            const a = Math.atan2(q[2], q[1]);
            return Math.sin(rr * 16 - a * 1.6) > 0.6 ? WP.operc[0] : band(WP.operc, l);
          },
        };
  r.ell(D, [0, 0, 0], o.mouth === 'nacre' ? [0.8, 3.6, 2.9] : [0.7, 3.1, 2.3], mouthMat);
}

// ———————————————————————————— Створки и моллюск ————————————————————————————

/** Створка: рёбра веером от замка, полосы прироста; `up` — вогнутой стороной вверх (фарфор внутри). */
export function valvePrims(r: Rig, V: F3, look: number, up: boolean, vis: boolean, sc = 1): void {
  const ribs = 9 + (look % 4);
  const mat: Mat = {
    T: up ? WP.valveIn : WP.valve,
    pat: (q, l) => {
      // q[0] — от замка (−1) к краю (+1).
      const ang = Math.atan2(q[1], q[0] + 1.15);
      const rr = Math.hypot(q[0] + 1.15, q[1]);
      if (vis) return Math.sin(ang * ribs * 0.5) > 0 ? WP.valveIn[3] : WP.valve[0];
      const edge = Math.hypot(q[0], q[1]);
      if (up) {
        // Внутри: фарфор, фиолетовая кайма по зубчатому краю, след мускула.
        if (edge > 0.86 - Math.abs(Math.sin(ang * ribs)) * 0.06) return edge > 0.95 ? WP.flame[1] : WP.flame[2];
        if (Math.hypot(q[0] - 0.1, q[1] - 0.35) < 0.18) return WP.valveIn[1];
        return Math.abs(Math.sin(ang * ribs)) < 0.12 && edge > 0.5 ? WP.valveIn[1] : null;
      }
      // Снаружи: тёмные борозды между рёбрами, полосы прироста, кайма зубцами.
      if (edge > 0.9 && Math.sin(ang * ribs * 2) > 0) return WP.valve[0];
      if (Math.abs(Math.sin(ang * ribs)) < 0.3) return band(WP.valve, l - 0.5);
      if (Math.abs(Math.sin(rr * 6 + look)) < 0.14) return WP.flame[2];
      return null;
    },
  };
  const R: V3 = [5.6 * sc, 5.0 * sc, 1.9 * sc];
  if (up) r.ell(V, [0, 0, R[2]], R, mat, (q) => q[2] > 0.15);
  else r.ell(V, [0, 0, -0.2], R, mat, (q) => q[2] > 0.05);
}

/** Пустая створка (или пара на замке — раскрытая «бабочкой»). */
export function clamShellPrims(r: Rig, F: F3, look: number, vis: boolean, pair: boolean): void {
  if (pair) {
    for (const s of [-1, 1]) {
      const V = F.at(0, s * 4.4, 0).turn(s * Math.PI / 2);
      valvePrims(r, V.at(-0.2, 0, 0), look, s < 0, vis, 0.9);
    }
    return;
  }
  // На песке створка лежит наклонно (край на соседних раковинах) — веер рёбер читается.
  // Наклон — всегда к зрителю (в осях мира), поворот веера — свой у каждой.
  const a = Math.atan2(F.f[1], F.f[0]);
  const Wf = F3.yaw(0, F.o).at(0, 0, 1.4).roll(0.7).turn(a);
  valvePrims(r, Wf, look, (look >> 3) % 3 !== 2, vis, 1.3);
}

export interface ClamOpt {
  /** Створки раскрыты 0 (сомкнуты) … 1 (распахнуты ударом). */
  open: number;
  /** Щель и сифон (дыхание) 0…1. */
  breathe: number;
  /** Мясо видно (после удара). */
  meat: boolean;
  vis: boolean;
  /** Мантия втянута (вздрогнул). */
  flinch: number;
  /** Верхняя створка сорвана схлопыванием пузыря (улетела) — остаётся нижняя с мясом. */
  noLid?: boolean;
}

/**
 * Тридакна, полузарытая: две створки с крупными волнистыми рёбрами сходятся щелью
 * наверху; в щели — мантия (приглушённый бирюзово-оливковый с бледными крапинами) и
 * вводной сифон. F: f — вдоль щели, u — вверх.
 */
export function clamPrims(r: Rig, F: F3, look: number, o: ClamOpt): void {
  const ribs = 5;
  F = F.scale(1.15);
  const ang0 = 0.18 + o.breathe * 0.12 + o.open * 1.05;
  for (const s of [-1, 1]) {
    if (s > 0 && o.noLid) continue;
    const V = F.roll(s * ang0);
    const mat: Mat = {
      T: WP.valve,
      pat: (q, l) => {
        // Рёбра вдоль оси f (волной по q[0]); край створки зубчатый — кайма темнее.
        const rib = Math.sin(q[0] * ribs * Math.PI);
        if (o.vis) return rib > 0 ? WP.valveIn[3] : WP.mantle[0];
        // Край створки у щели — волнистый, с чешуйками-«черепицей» по гребням складок.
        if (q[2] > 0.8 - 0.12 * rib) return rib > 0.2 ? WP.valveIn[2] : WP.valve[1];
        if (rib > 0.5 && q[2] > 0.35 && Math.sin(q[2] * 18) > 0.7) return WP.valveIn[1];
        // Складки: гребень — ступень светлее, ложбина — темнее; у песка зеленеет налёт.
        if (q[2] < -0.1 && h3(Math.floor(q[0] * 12 + 20), Math.floor(q[2] * 6 + 9), look) < 0.4) return band(WP.algae, l);
        if (rib < -0.7) return band(WP.valve, l - 0.3);
        return null;
      },
    };
    // Половина эллипсоида со своей стороны щели.
    r.ell(V, [0, s * 0.3, 0.2], [8.6, 4.6, 5.2], mat, (q) => s * q[1] < -0.05);
  }
  // Мантия в щели (и сифон) — или мясо, если створки разбиты.
  if (o.meat) {
    // Мясо: розовато-лиловое, по середине тёмная складка жабр; по краям створок — рваная мантия.
    r.ell(F, [0, 0, 1.8 + o.open * 0.8], [6.8, 2.4 + o.open * 2.4, 2.3], {
      T: WP.meat,
      pat: (q, l) => {
        if (Math.abs(q[1]) < 0.12) return WP.meat[0];
        if (Math.sin(q[0] * 10 + q[1] * 5) > 0.82) return WP.meat[1];
        return band(WP.meat, l + 0.1);
      },
    });
    for (const s of [-1, 1]) {
      if (s > 0 && o.noLid) continue;
      const V = F.roll(s * ang0);
      r.ell(V, [0, s * 0.9, 4.9], [7.4, 0.8, 0.7], { T: WP.mantle, pat: (q) => (h3(Math.floor(q[0] * 10 + 20), 1, look) < 0.3 ? WP.mantleSpot : null) });
    }
    return;
  }
  const gap = 2.2 + o.breathe * 1.0 - o.flinch * 1.9;
  if (gap > 0.25)
    r.ell(F, [0, 0, 5.4 - o.flinch * 1.8], [7.9, gap, 1.5], {
      T: WP.mantle,
      pat: (q, l) => {
        if (o.vis) return Math.sin(q[0] * 12) > 0.2 ? WP.mantleSpot : WP.mantle[0];
        // Мантия: волнистая кромка темнее, по полю — бледные «глазки».
        if (Math.abs(q[1]) > 0.8 + Math.sin(q[0] * 9) * 0.1) return WP.mantle[0];
        const g = h3(Math.floor(q[0] * 12 + 20), Math.floor(q[1] * 4 + 5), look);
        if (g < 0.2) return WP.mantleSpot;
        if (g > 0.85) return WP.mantle[3];
        return band(WP.mantle, l - 0.15);
      },
    });
  // Вводной сифон: тёмная щёлочка с бледной губой.
  if (gap > 0.5) {
    const sp = F.p(-4.4, 0, 6.6 - o.flinch * 1.8);
    r.ell(new F3(sp, F.f, F.s, F.u), [0, 0, 0], [1.3, 0.35 + o.breathe * 0.45, 0.5], { T: WP.mantle, flat: 0 });
  }
}

// ———————————————————————————— Раковина отшельника ————————————————————————————

/** Чужая раковина рака-отшельника — вытянутый «трубач» с белыми крапинами. W.f — к вершине. */
export function whelkPrims(r: Rig, W: F3, look: number, vis: boolean): void {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const R = 5.4 * (1 - t * 0.76);
    r.ell(W, [i * 2.7, 0, 0], [2.6 - t * 0.6, R, R * 0.96], {
      T: WP.whelk,
      pat: (q, l) => {
        const a = Math.atan2(q[2], q[1]);
        if (vis) return Math.sin(a * 3 + i * 1.7) > 0.2 ? WP.whelk[3] : WP.whelk[0];
        // Бугорки по плечу оборота и белые крапины.
        if (Math.abs(q[0]) < 0.3 && Math.sin(a * 8) > 0.6) return band(WP.whelk, l + 0.4);
        const g = h3(Math.floor((a + 4) * 4), i, look);
        if (g < 0.25 && Math.abs(q[0] - 0.2) < 0.25) return WP.whelkSpot;
        return null;
      },
    });
  }
  // Устье — тёмный овал спереди.
  r.ell(W.at(-2.1, 0, -0.7), [0, 0, 0], [0.6, 3.6, 3.4], {
    T: WP.whelk,
    pat: (q, l) => (Math.hypot(q[1], q[2]) < 0.72 ? WP.hole[5] : band(WP.whelk, l + 0.3)),
  });
}

// ———————————————————————————— Сборка предмета ————————————————————————————

/** Высота середины предмета над песком (для objPrims: рамка героя — в середине предмета). */
/** Улитки и их раковины крупнее первой мерки — вместе с героем. */
export const SNAIL_K = 1.3;
export const MID_Z: Record<ObjKind, number> = { stone: 2.4, shell: 4.5 * SNAIL_K, snail: 6 * SNAIL_K, clam: 3, clamShell: 1.5 };

/** Пустая раковина трохуса лежит на боку: ось почти по песку, устье вбок-вверх. */
export function lyingShell(F: F3, look: number): F3 {
  // Лежит на боку: ось вдоль песка (вправо или влево), устье смотрит на зрителя и чуть вверх.
  const side = look & 1 ? 1 : -1;
  const cone = look % 3 === 0;
  const B = side > 0 ? F : F.turn(Math.PI);
  return B.at(0, 0, cone ? 3.6 : 4.3).pitch(Math.PI / 2).turn(side * 1.05).at(0, 0, -5.4);
}

/** Предмет на песке (F — точка на песке) или в лапах. */
export function buildObj(r: Rig, F: F3, kind: ObjKind, look: number, crack: number, L: Look = {}): void {
  const vis = !!L.vis;
  if (kind === 'stone') stonePrims(r, F, look, crack || 1, vis);
  else if (kind === 'shell') trochusPrims(r, lyingShell(F.scale(SNAIL_K), look), look, { crack, crackA: (look % 7) * 0.9, mouth: 'nacre', vis });
  else if (kind === 'snail') trochusPrims(r, F.scale(SNAIL_K), look, { crack, crackA: 0, mouth: 'operc', vis });
  else if (kind === 'clamShell') clamShellPrims(r, F, look, vis, !!L.pair);
  else clamPrims(r, F.at(0, 0, 1), look, { open: 1, breathe: 0, meat: true, vis, flinch: 0, noLid: true });
}

// ———————————————————————————— Рендер маленьких рамок ————————————————————————————

export interface Sprite {
  p: Px;
  ax: number;
  ay: number;
}

/** Нарисовать риг предмета на свой холст; контур — темнее его же тени, к морской бирюзе. */
export function renderSmall(r: Rig, w: number, h: number, ax: number, ay: number, ol: RGBA, keep?: (x: number, y: number, z: number) => boolean): Sprite {
  const o = renderRig(r, w, h, ax, ay, { outline: ol, keep });
  return { p: o.p, ax, ay };
}

export const outlineOf = (T: Tones): RGBA => mixc(T[0], [8, 24, 30, 255], 0.55);

/** Кеш спрайтов предметов на песке. */
const OBJ = new Lru<Sprite>(900);
export function objSprite(kind: ObjKind, look: number, crack: number, rot: number, pitch: number, L: Look = {}): Sprite {
  // Пустая раковина на песке лежит устьем к нам (перламутр — первое, что видно в куче):
  // поворот сжат в сектор вокруг направления на зрителя.
  if (kind === 'shell') rot = ((((rot / TAU) % 1) + 1) % 1 - 0.5) * 1.0;
  const rq = Math.round((rot / TAU) * 32) & 31;
  const pq = Math.round((pitch / TAU) * 16) & 15;
  const cq = Math.round(crack * 10);
  const key = `${kind}|${look}|${cq}|${rq}|${pq}|${L.vis ? 1 : 0}`;
  return OBJ.get(key, () => {
    const r = new Rig();
    let F = F3.yaw((rq / 32) * TAU);
    if (pq) F = F.at(0, 0, MID_Z[kind]).pitch((pq / 16) * TAU).at(0, 0, -MID_Z[kind]);
    buildObj(r, F, kind, look, cq / 10, L);
    const T = kind === 'stone' ? WP.stones[look % WP.stones.length] : kind === 'clamShell' || kind === 'clam' ? WP.valve : WP.troch;
    return renderSmall(r, 44, 38, 22, 27, outlineOf(T));
  });
}

/** Контактная тень под предметом: две ступени, сдвиг к фиолету, вправо-вниз от света. */
export function contactShadow(px: Px, x: number, y: number, rx: number, ry: number, k = 1): void {
  for (let yy = Math.floor(y - ry); yy <= y + ry; yy++)
    for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
      const u = (xx + 0.5 - x) / rx;
      const v = (yy + 0.5 - y) / ry;
      const d = u * u + v * v;
      if (d > 1) continue;
      const s = (d < 0.4 ? 0.3 : 0.17) * k;
      px.mul(xx, yy, 1 - s * 1.05, 1 - s * 1.1, 1 - s * 0.6);
    }
}
