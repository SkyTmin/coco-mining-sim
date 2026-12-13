// «Мир»: гости на песке — улитка-трохус, рак-отшельник, тридакна. Движение задаёт мозг
// (x, y, yaw, mode, t0, crack); отклик на героя и рисунок — здесь. Ноги идут по пройденному
// пути (фаза = проекция места на курс / длина шага — как фаза шага жука f14-mob-beetle.ts:
// опора едет назад, перенос дугой; без скольжения), колено — ИК (ik2 из f15-art.ts).
// Реакции в мировом времени (`S.wt` − время события): в рапиде створки моллюска
// раскрываются медленно вместе со всем миром.

import { F3, Rig, vadd, vlerp, type V3 } from '../engine/rig';
import { Px } from '../engine/px';
import { toScreen, type Ev, type Prey, type Scene } from '../engine/state';
import { TAU, clamp01, h3, ik2, smooth, sstep } from './kit';
import { WP } from './pal';
import { SNAIL_K, clamPrims, contactShadow, outlineOf, renderSmall, trochusPrims, valvePrims, whelkPrims, type Sprite } from './items';
import type { Drawable } from '../engine/stage';
import { fishNow, fishShade } from './fish';
import { dayLight } from './light';

const MOONLIT = [236, 244, 255, 255] as const;

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

/** Последнее событие с этим id (удар по гостю и т. п.). */
function lastEv(S: Scene, type: Ev['type'], id: number): Ev | null {
  for (let i = S.events.length - 1; i >= 0; i--) {
    const e = S.events[i];
    if (e.type === type && e.id === id) return e;
  }
  return null;
}

/** Насколько герой рядом и на виду (0…1): гости замирают. */
function heroNear(S: Scene, p: Prey, far: number, near: number): number {
  if (S.hero.sink > 0.7) return 0;
  return sstep(far, near, dist(S.hero.x, S.hero.y, p.x, p.y));
}

const gaitPh = (p: Prey, stride: number) => (p.x * Math.cos(p.yaw) + p.y * Math.sin(p.yaw)) / stride;

// ———————————————————————————— Улитка ————————————————————————————

function snailRig(S: Scene, p: Prey, vis: boolean): { r: Rig; shake: number } {
  const r = new Rig();
  const hit = lastEv(S, 'hit', p.id);
  const aw = hit ? S.wt - hit.wt : 99;
  const near = heroNear(S, p, 80, 44);
  // Втянулась: оглушена и прячется — сразу; у героя рядом — усики короче.
  let retract = 0;
  if (p.mode === 'stunned' || p.mode === 'hide') retract = sstep(0, 0.18, aw < 99 ? aw : S.T - p.t0);
  else retract = near * 0.35;
  const fear = Math.max(near, retract);
  const ph = gaitPh(p, 7);
  const crawl = p.mode === 'crawl' ? 1 : 0;
  const e = 1 - retract;
  // Улитка крупнее на 30 % — вместе с героем (×1,3), иначе её не разглядеть в клешнях.
  const F = F3.yaw(p.yaw).scale(SNAIL_K);
  // Дрожь от удара — затухает (по времени мира).
  const shake = aw < 2 ? Math.sin(aw * 52) * Math.exp(-aw * 3.2) * 1.1 : 0;
  if (e > 0.12) {
    // Нога: волны по подошве бегут вперёд (как у живого трохуса), пятна.
    r.ell(F, [1 + 2.6 * e, 0, 0.75], [4 + 6.2 * e, 3.3, 1.05], {
      T: WP.foot,
      pat: (q, l) => {
        if (crawl && Math.sin(q[0] * 8 - ph * TAU) > 0.72) return WP.foot[3];
        const g = h3(Math.floor(q[0] * 8 + 9), Math.floor(q[1] * 4 + 9), p.look);
        if (g < 0.2 && q[2] > -0.2) return WP.footSpot;
        return null;
      },
    });
    // Голова и щупальца: вытянуты вперёд, качаются; рядом с героем — поджаты.
    const hx = 9.2 * e + 0.8 + (crawl ? Math.sin(ph * TAU) * 0.4 : 0);
    r.ell(F, [hx, 0, 1.6], [2.1 * (0.5 + 0.5 * e), 1.9, 1.5], { T: WP.foot });
    const ext = e * (1 - fear * 0.75);
    for (const s of [-1, 1]) {
      const sw = Math.sin(S.wt * 1.3 + s * 1.7 + p.look) * 0.8;
      const base = F.p(hx + 0.8, s * 1.1, 2.2);
      const tip = F.p(hx + 1 + 4.6 * ext, s * (1.6 + 2.2 * ext) + sw * ext, 2.4 + 2.4 * ext);
      r.cap(base, tip, 0.6, 0.3, { T: WP.foot, bias: 0.2 });
      r.dot(F.p(hx + 0.6, s * 1.9, 2.4), WP.eye, 0, 1, 0.8);
      // Боковые щупальца ноги — короткие, шевелятся.
      for (let k = 0; k < 3 && e > 0.5; k++) {
        const a0 = F.p(k * 2.6 - 1.5, s * 3.1, 1.0);
        const w = Math.sin(S.wt * 2 + k * 1.9 + s) * 0.6;
        r.line(a0, F.p(k * 2.6 - 1.5 + w, s * (4.3 + 0.4 * e), 1.3), WP.foot[1], 0, 0.2);
      }
    }
  }
  // Раковина: на ноге наклонена назад и покачивается в такт; втянулась — лежит на песке.
  const rock = crawl ? Math.sin(ph * TAU) * 0.06 : 0;
  const A = F.at(-1.2 * e, shake * 0.3, 0.2 + e * 1.1).pitch(-0.28 * e + 0.12 * retract).roll(rock);
  const cr = p.crack >= 1 ? 1 : hit ? 0.42 : p.crack;
  const crackA = Math.atan2(S.hero.y - p.y, S.hero.x - p.x) - p.yaw;
  trochusPrims(r, A, p.look, { crack: cr, crackA, mouth: retract > 0.8 ? 'operc' : 'body', vis });
  return { r, shake };
}

// ———————————————————————————— Рак-отшельник ————————————————————————————

/** Ход кувырка 0…1: быстрый старт без разгона, торможение к концу (1,3 с). */
function tumbleK(age: number): number {
  const k = clamp01(age / 1.3);
  return 1 - (1 - k) ** 2.2;
}

function crabRig(S: Scene, p: Prey, vis: boolean): Rig {
  const r = new Rig();
  const age = S.T - p.t0;
  const walking = p.mode === 'crawl' || p.mode === 'flee';
  // Насколько ушёл в раковину.
  let inn = 0;
  if (p.mode === 'hide') inn = sstep(0, 0.22, age);
  else if (p.mode === 'tumble') inn = 1;
  else if (p.mode === 'flee') inn = 1 - sstep(0, 0.4, age);
  // Выпученные глаза: герой встаёт в угрожающую стойку прямо на него.
  const a = S.act;
  const bulge = a.name === 'spread' && a.data.id === p.id && p.mode === 'stop' ? sstep(0.12, 0.6, a.t) : 0;
  const ph = gaitPh(p, p.mode === 'flee' ? 5 : 4);
  let C = F3.yaw(p.yaw);
  if (p.mode === 'tumble') {
    // Кувырок: раковина катится по ходу удара, подпрыгивая.
    // Удар — толчок: в кадр события раковина уже наклонена, дальше катится и тормозит.
    const k = clamp01(age / 1.3);
    const dir = Math.atan2(p.ty - p.y, p.tx - p.x);
    const roll = 0.45 + tumbleK(age) * (TAU * 1.5 - 0.45);
    const hop = Math.abs(Math.sin(k * Math.PI * 2.5)) * 6 * (1 - k);
    C = F3.yaw(dir, [0, 0, 4.4 + hop]).roll(roll).at(0, 0, -4.4).turn(p.yaw - dir);
  }
  const bob = walking ? Math.abs(Math.sin(ph * TAU)) * 0.5 : 0;
  // Раковина — сзади, вершиной назад-вверх, волочится по песку.
  const W = C.at(-3.2, 0, 4.3 + bob).turn(Math.PI).pitch(-0.38).roll(walking ? Math.sin(ph * TAU) * 0.07 : 0);
  whelkPrims(r, W, p.look, vis);
  const out = 1 - inn;
  if (out > 0.05) {
    const B = C.at(-2.6 + 4.8 * out, 0, 2.9 + bob - bulge * 0.4).pitch(-0.12 - bulge * 0.25);
    // Головогрудь.
    r.ell(B, [0, 0, 0], [2.6, 2.6, 1.9], { T: WP.crab });
    // Глазные стебельки и глаза: в стойку героя — вверх, глаза больше.
    for (const s of [-1, 1]) {
      const sw = Math.sin(S.wt * 0.9 + s * 2 + p.look) * 0.5;
      const base = B.p(1.8, s * 0.9, 0.6);
      const tip = B.p(2.8 + sw * 0.3, s * (1.4 + bulge * 0.6) + sw, 3.1 + bulge * 2.2);
      r.cap(base, tip, 0.6, 0.5, { T: WP.stalk });
      r.ball(tip, 0.75 + bulge * 0.35, { T: [WP.eye, WP.eye, WP.stalk[1], WP.stalk[3]] });
      // Усики: длинные, вздрагивают.
      const fl = Math.sin(S.wt * 5 + s) > 0.8 ? 1.5 : 0;
      r.line(B.p(2.2, s * 0.5, 0.4), B.p(7 - bulge * 2.5, s * (3.6 + fl), 3.2 + fl - bulge), WP.antenna, 0, 0.1);
    }
    // Клешни: левая большая. Ходят по очереди к «рту» — выбирает еду.
    for (const s of [-1, 1]) {
      const big = s < 0;
      const pick = !walking && !big ? Math.max(0, Math.sin(S.wt * 1.7 + p.look)) : 0;
      const sh = B.p(1.4, s * 1.6, -0.4);
      const hand = vadd(B.p((big ? 3.6 : 3.4) - pick * 1.8, s * (2.2 - pick * 1.0), -1.0 + pick * 1.4), [0, 0, bulge * 1.2]);
      const el = ik2(sh, hand, 2.0, 2.0, vadd(B.u, B.v(0, s, 0)));
      r.cap(sh, el, 0.8, 0.75, { T: WP.crab });
      r.cap(el, hand, 0.75, 0.9, { T: WP.crab });
      const H = new F3(hand, B.f, B.s, B.u);
      const R: V3 = big ? [3.0, 2.0, 1.8] : [1.8, 1.2, 1.1];
      r.ell(H, [R[0] * 0.6, 0, 0], R, { T: WP.crab, pat: (q) => (q[0] > 0.7 ? WP.crabTip : null) });
    }
    // Ходильные ноги: две пары с каждой стороны; опора едет назад, перенос — дугой.
    for (const s of [-1, 1])
      for (let j = 0; j < 2; j++) {
        const hip = B.p(0.6 - j * 1.4, s * 2.0, -0.4);
        let foot = C.p((2.6 - j * 3.2) * out + (1 - out) * -1, s * (4.8 + j * 0.5) * out + s * 2 * (1 - out), 0);
        if (walking && out > 0.5) {
          const q = (((ph + ((j + (s > 0 ? 1 : 0)) % 2) * 0.5) % 1) + 1) % 1;
          const d = 2.4;
          foot = q < 0.5 ? vadd(foot, C.v(d / 2 - d * (q / 0.5), 0, 0)) : vadd(foot, C.v(-d / 2 + (d * (q - 0.5)) / 0.5, 0, Math.sin(Math.PI * (q - 0.5) * 2) * 1.6));
        }
        if (p.mode === 'tumble') foot = vlerp(hip, foot, 0.2);
        const knee = ik2(hip, foot, 3.0, 3.6, vadd(C.u, C.v(0, s * 0.8, 0)));
        r.cap(hip, knee, 0.8, 0.65, { T: WP.crab });
        r.cap(knee, foot, 0.65, 0.35, { T: WP.crab });
        r.dot(knee, WP.crabBand, 0, 1, 0.6);
        r.dot(foot, WP.crabTip, 0, 1, 0.6);
      }
  } else {
    // В раковине: большая клешня затыкает устье.
    const H = W.at(-2.3, 0, -0.4);
    r.ell(H, [0, 0, 0], [0.9, 2.2, 1.9], { T: WP.crab, pat: (q) => (q[1] > 0.75 ? WP.crabTip : null) });
  }
  return r;
}

// ———————————————————————————— Тридакна ————————————————————————————

function clamRig(S: Scene, p: Prey, vis: boolean): Rig {
  const r = new Rig();
  const hit = lastEv(S, 'hit', p.id);
  const aw = hit ? S.wt - hit.wt : 99;
  // Тень рыбы над ней — створки смыкаются; герой рядом — тоже.
  const F = fishNow(S);
  const shaded = F ? fishShade(F, p.x, p.y) : 0;
  const flinch = Math.max(shaded ? 1 : 0, heroNear(S, p, 56, 34) * 0.7);
  const breathe = (0.5 + 0.5 * Math.sin(S.wt * 0.85 + p.look)) * (1 - flinch);
  let open = 0;
  if (p.mode === 'open') open = 0.55 * sstep(0, 0.1, aw) + 0.45 * sstep(0.1, 0.7, aw);
  // Схлопнулся пузырь — верхнюю створку сорвало (её полёт рисует clamLids), нижняя
  // откидывается до конца, мясо наружу.
  const col = lastEv(S, 'collapse', p.id);
  const lid = col ? S.wt - col.wt >= 0 : false;
  if (lid) open = Math.max(open, 0.6 + 0.4 * sstep(0, 0.4, S.wt - col!.wt));
  clamPrims(r, F3.yaw(p.yaw, [0, 0, 0.4]), p.look, { open, breathe, meat: open > 0.25, vis, flinch, noLid: lid });
  return r;
}

// ———————————————————————————— На песке ————————————————————————————

const keepAbove = (x: number, y: number, z: number) => (void x, void y, z > -0.4);

/** Гость на холсте: тень, спрайт; в облике «его глазами» — скрытые узоры. */
export function drawPrey(px: Px, S: Scene, p: Prey, vis: boolean): void {
  if (p.mode === 'held') return;
  let x = p.x;
  let y = p.y;
  let sp: Sprite;
  let shake = 0;
  if (p.kind === 'snail') {
    const o = snailRig(S, p, vis);
    shake = o.shake;
    sp = renderSmall(o.r, 58, 48, 29, 34, outlineOf(WP.troch), keepAbove);
  } else if (p.kind === 'crab') {
    if (p.mode === 'tumble') {
      // Сдвиг сразу в кадр удара (~2 px), потом катится с торможением.
      const k = 0.05 + 0.95 * tumbleK(S.T - p.t0);
      x = p.x + (p.tx - p.x) * k;
      y = p.y + (p.ty - p.y) * k;
    }
    sp = renderSmall(crabRig(S, p, vis), 48, 40, 24, 28, outlineOf(WP.crab));
  } else sp = renderSmall(clamRig(S, p, vis), 44, 32, 22, 20, outlineOf(WP.valve), keepAbove);
  const [sx, sy] = toScreen(x, y);
  contactShadow(px, sx + 1.5, sy + 1, p.kind === 'clam' ? 9 : p.kind === 'snail' ? 9 : 7, 2.6, p.kind === 'clam' ? 0.7 : 1);
  if (p.kind === 'clam') {
    // Песок, нагребённый вокруг зарытой раковины, — светлый бортик.
    for (let i = -9; i <= 9; i++) {
      const yy = Math.round(sy + 2.2 * Math.sqrt(1 - (i / 10) ** 2));
      px.set(sx + i, yy, WP.sand[i < 0 ? 6 : 5]);
    }
  }
  const ox = Math.round(sx - sp.ax + shake);
  const oy = Math.round(sy - sp.ay);
  px.blit(sp.p, ox, oy);
  // Ночью рак — тёмный силуэт, по верхней кромке раковины и панциря лежит лунный блик
  // (светлая нитка под контуром), чтобы его было видно в темноте.
  if (p.kind === 'crab' && dayLight(S).n > 0.3) {
    const q = sp.p;
    for (let x = 0; x < q.w; x++)
      for (let y = 0; y < q.h - 1; y++) {
        if (!q.get(x, y)[3]) continue;
        if (q.get(x, y + 1)[3]) px.set(ox + x, oy + y + 1, MOONLIT);
        break;
      }
  }
}


// ———————————————————————————— Сорванная створка ————————————————————————————

/**
 * Створка тридакны, сорванная схлопыванием пузыря: рывком вверх и прочь от героя, кувырком,
 * а дальше вода гасит скорость — створка «листом» покачивается и медленно ложится на песок
 * вогнутой стороной вверх. Всё по времени мира: в рапиде полёт идёт медленно.
 * Рисуется от события (не от гостя): гостя потом съедят, а створка останется лежать,
 * пока событие помнится (≈20 с), и под конец её затягивает песком.
 */
function lidAt(e: Ev, age: number): { x: number; y: number; z: number; roll: number; pitch: number } {
  const k = 2.6;
  const reach = 1 - Math.exp(-k * age);
  const dx = Math.cos(e.dir ?? 0);
  const dy = Math.sin(e.dir ?? 0);
  // Вверх рывком, вода тормозит, тонет медленно; ложится, когда z дошёл до песка.
  const rise = (34 / k) * reach - 5.2 * age;
  const z = Math.max(0, rise);
  const fl = 10 + 12 * reach;
  // Кувырок: полтора оборота, гаснет; лёг вогнутой стороной вверх.
  const roll = Math.PI * (1 + 2 * reach) * 0.5 + Math.PI * 0.5;
  const pitch = z > 0 ? Math.sin(age * 5) * 0.45 * Math.exp(-age * 0.8) : 0;
  return { x: e.x + dx * fl + dy * 4, y: e.y + dy * fl * 0.6 - dx * 3, z, roll, pitch };
}

const LID = new Map<string, Sprite>();
export function clamLids(S: Scene, visAt: (sx: number, sy: number) => boolean): Drawable[] {
  const out: Drawable[] = [];
  for (const e of S.events) {
    if (e.type !== 'collapse' || e.kind !== 'clam') continue;
    const age = S.wt - e.wt;
    if (age < 0) continue;
    const L = lidAt(e, age);
    const look = (e.id ?? 0) * 7 + 3;
    out.push({
      y: L.y,
      draw: (px) => {
        const [sx, sy] = toScreen(L.x, L.y, L.z);
        const [gx, gy] = toScreen(L.x, L.y, 0);
        const vis = visAt(sx, sy);
        const rq = Math.round((L.roll / TAU) * 24) % 24;
        const pq = Math.round(L.pitch * 6);
        const key = `${look}|${rq}|${pq}|${vis ? 1 : 0}`;
        let sp = LID.get(key);
        if (!sp) {
          const r = new Rig();
          const ro = (rq / 24) * TAU;
          // Наклон — к зрителю, кувырок — вокруг оси вдоль хода.
          const V = F3.yaw(0.3, [0, 0, 0]).roll(ro).pitch(pq / 6);
          valvePrims(r, V, look, Math.cos(ro) < 0, vis, 1.35);
          sp = renderSmall(r, 40, 36, 20, 20, outlineOf(WP.valve));
          LID.set(key, sp);
        }
        const lift = clamp01(L.z / 24);
        // Под конец памяти события створку затягивает песком (через пиксель, потом вся).
        const fade = sstep(15, 19.5, S.T - e.T);
        contactShadow(px, gx + 1, gy + 1, 7 * (1 - lift * 0.5), 2.2, 0.9 * (1 - lift * 0.7) * (1 - fade));
        if (fade > 0.95) return;
        if (fade <= 0.05) px.blit(sp.p, Math.round(sx - sp.ax), Math.round(sy - sp.ay - 2));
        else {
          const q = sp.p;
          for (let y = 0; y < q.h; y++)
            for (let x = 0; x < q.w; x++) {
              const c = q.get(x, y);
              if (!c[3] || h3(x, y, 77) < fade) continue;
              px.set(Math.round(sx - sp.ax) + x, Math.round(sy - sp.ay - 2) + y, c);
            }
        }
      },
    });
  }
  return out;
}
