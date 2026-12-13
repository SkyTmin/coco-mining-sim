// Мозг Сциллы: импровизация жизни и мир вокруг. Он — метроном: ведёт время, выбирает
// следующее действие по желаниям, состоянию мира и памяти (без повторов подряд), двигает
// добычу, рыбью тень, летящие предметы и шлёт события в моменты из таблицы acts.ts.
// Рисовальщики только читают Scene. Случайность — только здесь, своим генератором с семенем.

import { ACTS, BODY, WALK, type ActName } from './acts';
import {
  CAM_SE,
  DOOR,
  FIELD,
  HORIZ,
  MIDDEN,
  STONE_BED,
  type ActData,
  type Base,
  type Ev,
  type EvType,
  type Obj,
  type Points,
  type Prey,
  type PreyKind,
  type Scene,
  toScreen,
} from './state';
import { clamp, rng, seg, wrapA } from './track';

/** Сутки картины, с: день, сумерки, ночь, рассвет. */
export const DAY = { day: 170, dusk: 12, night: 34, dawn: 12 };
const CYCLE = DAY.day + DAY.dusk + DAY.night + DAY.dawn;

export interface Step {
  name: ActName;
  /** Данные считаются в момент начала шага (мир к этому времени изменился). */
  plan: (S: Scene) => ActData | null;
  /** Длительность для действий без своей (ход, поворот, сон). */
  dur?: (S: Scene, d: ActData) => number;
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);

/** Запасные точки тела по положению героя (пока «Тело» не нарисовало кадр). */
export function fallbackPoints(S: Scene): Points {
  const h = S.hero;
  const c = Math.cos(h.yaw);
  const s = Math.sin(h.yaw);
  const sinkZ = -h.sink * 30;
  const P = (f: number, side: number, z: number) => {
    const [x, y] = toScreen(h.x + c * f - s * side, h.y + s * f + c * side, z + sinkZ);
    return { x, y, z: z + sinkZ };
  };
  return {
    center: P(0, 0, 8),
    head: P(30, 0, 12),
    mouth: P(BODY.mouth, 0, BODY.mouthZ),
    eyeL: P(BODY.eyes, -4, BODY.eyesZ),
    eyeR: P(BODY.eyes, 4, BODY.eyesZ),
    clubL: P(26, -7, 5),
    clubR: P(26, 7, 5),
    scaleL: P(32, -9, 14),
    scaleR: P(32, 9, 14),
    telson: P(BODY.tail + 6, 0, 6),
    tail: P(BODY.tail, 0, 4),
  };
}

const toWorldY = (sy: number): number => (sy - HORIZ) / CAM_SE;

export class Brain {
  S: Scene;
  private r: () => number;
  private plan: Step[] = [];
  private nextId = 1;
  private last: ActName[] = [];
  private actStartT = 0;
  private hunger = 0.5;
  private lastVision = -45;
  private lastSlow = -60;
  /** По кому сейчас охота — не помеха телу. */
  private aim = -1;
  /** Когда гость появился. */
  private born = new Map<number, number>();
  /** Пауза до следующего рапида: секрет случается не по расписанию. */
  private slowGap = 0;
  private nextSnail = 6;
  private nextCrab = 70;
  private nextClam = 95;
  private nextNightCrab = 0;
  private nextFish = 40;
  private alarm = false;
  private poked = false;
  /** Сценарий листа: мир не живёт сам (добыча не приходит), идут только заданные шаги. */
  scripted = false;

  constructor(seed = 1) {
    this.r = rng(seed);
    const S: Scene = {
      T: 0,
      wt: 0,
      ts: 1,
      day: 1,
      vision: 0,
      act: { name: 'peek', t: 0, dur: ACTS.peek.dur, n: 0, data: {} },
      hero: { x: DOOR.x, y: DOOR.y, yaw: 0.35, sink: 1, base: 'hid', walked: 0, turned: 0, held: null },
      world: { rim: [], seal: [], stones: [], midden: [], fill: 0.25, prey: [], fish: null, flying: [] },
      events: [],
      pts: null as unknown as Points,
      seed,
    };
    this.S = S;
    this.nextClam = 60 + this.r() * 180;
    S.pts = fallbackPoints(S);
    // Вал у входа, россыпь камней, старая куча раковин.
    for (let i = 0; i < 5; i++) S.world.rim.push(this.obj('stone', ...this.rimSpot(), 0.9 + this.r() * 0.4));
    for (let i = 0; i < 8; i++)
      S.world.stones.push(
        this.obj('stone', STONE_BED.x + (this.r() - 0.5) * 40, STONE_BED.y + (this.r() - 0.5) * 30, 0.8 + this.r() * 0.6),
      );
    for (let i = 0; i < 5; i++) {
      // старые объедки: почти все пробиты, одна-две целые (пустые, выброшенные)
      const o = this.obj(i % 3 === 2 ? 'clamShell' : 'shell', MIDDEN.x + (this.r() - 0.5) * 22, MIDDEN.y + (this.r() - 0.5) * 12, 0.8 + this.r() * 0.4);
      o.crack = i === 1 ? 0 : 1;
      S.world.midden.push(o);
    }
    this.begin({ name: 'peek', plan: () => ({ yaw0: 0.35, yaw1: 0.35 }) });
  }

  private obj(kind: Obj['kind'], x: number, y: number, size = 1): Obj {
    return { id: this.nextId++, kind, x, y, rot: this.r() * Math.PI * 2, size, look: Math.floor(this.r() * 1000), at: this.S?.T ?? 0 };
  }

  /** Свободное место на валу у входа (по кругу, со стороны от выхода). */
  private rimSpot(): [number, number] {
    const used = this.S.world.rim.map((o) => Math.atan2(o.y - DOOR.y, o.x - DOOR.x));
    let best = 0;
    let bestD = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const d = used.reduce((m, u) => Math.min(m, Math.abs(wrapA(a - u))), 9);
      const front = Math.abs(wrapA(a - this.S.hero.yaw)) < 0.6 ? -1 : 0; // не на пути выхода
      if (d + front > bestD) {
        bestD = d + front;
        best = a;
      }
    }
    const R = DOOR.r + 5;
    return [DOOR.x + Math.cos(best) * R, DOOR.y + Math.sin(best) * R * 0.9];
  }

  // ——— Внешнее ———
  /** Зритель тронул картину. */
  poke(): void {
    this.poked = true;
    this.emit('poke', this.S.hero.x, this.S.hero.y);
  }
  /** Сценарий: заменить план (листы, проверка действий). */
  setPlan(steps: Step[], now = true): void {
    this.plan = [...steps];
    if (now) this.next();
  }
  spawn(kind: PreyKind, x: number, y: number, mode: Prey['mode'] = 'stop', yaw = Math.PI): Prey {
    const p: Prey = { id: this.nextId++, kind, x, y, yaw, mode, t0: this.S.T, crack: 0, look: Math.floor(this.r() * 1000), tx: x, ty: y, speed: 0 };
    this.S.world.prey.push(p);
    this.born.set(p.id, this.S.T);
    return p;
  }

  // ——— Ход времени ———
  tick(dt: number): void {
    const S = this.S;
    S.T += dt;
    const a = S.act;
    a.t = S.T - this.actStartT;
    const def = ACTS[a.name];
    // Рапид: масштаб времени мира по окну действия.
    S.ts = 1;
    if (def.slow) {
      const [t0, t1, t2, t3] = def.slow.t;
      const k = a.t < t1 ? seg(a.t, t0, t1) : a.t < t2 ? 1 : 1 - seg(a.t, t2, t3);
      S.ts = 1 + (def.slow.k - 1) * k;
    }
    S.wt += dt * S.ts;
    // Облик «его глазами».
    if (a.name === 'vision') S.vision = a.t < 2.6 ? seg(a.t, 1.6, 2.6) : 1 - seg(a.t, 8.6, 9.6);
    else S.vision = Math.max(0, S.vision - dt);
    // Сутки.
    const p = this.phase();
    S.day =
      p < DAY.day ? 1 : p < DAY.day + DAY.dusk ? 1 - seg(p, DAY.day, DAY.day + DAY.dusk) : p < DAY.day + DAY.dusk + DAY.night ? 0 : seg(p, CYCLE - DAY.dawn, CYCLE);
    this.hunger = clamp(this.hunger + dt * 0.012, 0, 1);
    S.world.fill = clamp(S.world.fill + dt * 0.0025, 0, 1);
    this.moveHero(dt);
    this.fireEvents(a.t - dt, a.t);
    this.world(dt);
    S.events = S.events.filter((e) => S.T - e.T < 20);
    if (a.t >= a.dur && !(def.loop && this.plan.length === 0 && this.scripted)) this.next();
  }

  private phase(): number {
    return (this.S.T + 4) % CYCLE;
  }

  // ——— Герой по действию ———
  private moveHero(dt: number): void {
    const S = this.S;
    const a = S.act;
    const d = a.data;
    const h = S.hero;
    const k = clamp(a.t / (a.dur || 1));
    if ((a.name === 'walk' || a.name === 'stalk') && d.x0 !== undefined) {
      // Разгон и торможение по четверть секунды; ноги считают пройденный путь.
      const L = dist(d.x0, d.y0!, d.x1!, d.y1!);
      const acc = Math.min(0.25, a.dur / 3);
      const v = L / (a.dur - acc);
      const t = a.t;
      const s =
        t < acc ? (0.5 * v * t * t) / acc : t < a.dur - acc ? v * (t - acc / 2) : L - (0.5 * v * (a.dur - t) ** 2) / acc;
      const sc = clamp(s / (L || 1));
      const nx = d.x0 + (d.x1! - d.x0) * sc;
      const ny = d.y0! + (d.y1! - d.y0!) * sc;
      h.walked += Math.hypot(nx - h.x, ny - h.y);
      h.x = nx;
      h.y = ny;
      const want = d.yaw0 ?? Math.atan2(d.y1! - d.y0!, d.x1! - d.x0);
      const dy = wrapA(want - h.yaw);
      const cap = 3 * dt;
      const step = Math.max(-cap, Math.min(cap, dy));
      h.turned += Math.abs(step);
      h.yaw += step;
    } else if (a.name === 'turn' && d.yaw0 !== undefined) {
      const ny = d.yaw0 + wrapA(d.yaw1! - d.yaw0) * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
      h.turned += Math.abs(wrapA(ny - h.yaw));
      h.yaw = ny;
    } else if (a.name === 'emerge' || a.name === 'enter' || a.name === 'hide') {
      // Между входом и местом «у норы»: точка ног идёт по оси норы.
      const out = a.name === 'emerge' ? seg(a.t, 0.2, 2.2) : a.name === 'enter' ? 1 - seg(a.t, 0.3, 2.1) : 1 - seg(a.t, 0.05, 0.4);
      const f = BODY.doorFront * out;
      const nx = DOOR.x + Math.cos(h.yaw) * f;
      const ny = DOOR.y + Math.sin(h.yaw) * f;
      h.walked += Math.hypot(nx - h.x, ny - h.y);
      h.x = nx;
      h.y = ny;
      h.sink =
        a.name === 'emerge'
          ? BODY.doorSink * (1 - seg(a.t, 0.2, 1.9))
          : a.name === 'enter'
            ? BODY.doorSink * seg(a.t, 0.6, 2.4)
            : seg(a.t, 0.15, 0.7);
    } else if (a.name === 'peek') h.sink = 1 - (1 - BODY.doorSink) * seg(a.t, 0.2, 4.4);
    else if (a.name === 'sink' || a.name === 'seal') h.sink = BODY.doorSink + (1 - BODY.doorSink) * seg(a.t, a.name === 'seal' ? 4.6 : 0.1, a.dur);
    else if (a.name === 'bust') h.sink = 1 - (1 - BODY.doorSink) * seg(a.t, 2.5, 3.5);
    void dt;
  }

  // ——— События по таблице ———
  private fireEvents(t0: number, t1: number): void {
    const S = this.S;
    const def = ACTS[S.act.name];
    for (const e of def.ev ?? []) {
      // запас 1e-6: время действия копится шагами 1/24 и бывает 0,49999 вместо 0,5 —
      // событие на границе кадра должно прийти в свой кадр ceil(t·24), а не в следующий
      if (!(e.t > t0 + 1e-6 && e.t <= t1 + 1e-6) && !(t0 <= 0 && e.t === 0)) continue;
      // «упал» шлёт сам летящий предмет в миг касания (с видом предмета) — второй не нужен
      if (e.type === 'land') continue;
      const p = this.evPoint(e.at);
      this.emit(e.type, p.x, p.y, { power: e.power, sx: p.sx, sy: p.sy, z: p.z, id: S.act.data.id, dir: S.hero.yaw, kind: this.targetKind() });
      this.onEvent(e.type);
    }
  }

  private targetKind(): string | undefined {
    const id = this.S.act.data.id;
    const p = this.S.world.prey.find((q) => q.id === id);
    return p?.kind;
  }

  private evPoint(at: string | undefined): { x: number; y: number; z: number; sx?: number; sy?: number } {
    const S = this.S;
    const d = S.act.data;
    if (at === 'door') return { x: DOOR.x, y: DOOR.y, z: 0 };
    if (at === 'target') {
      if (S.act.name === 'toss') return { x: MIDDEN.x, y: MIDDEN.y, z: 0 };
      // Где цель лежит сейчас (рак мог отползти с момента решения), а не где была.
      const q = d.id !== undefined ? S.world.prey.find((o) => o.id === d.id) : undefined;
      return { x: q ? q.x : (d.tx ?? S.hero.x), y: q ? q.y : (d.ty ?? S.hero.y), z: BODY.reachZ };
    }
    const pt = S.pts[(at ?? 'center') as keyof Points];
    // Экранная точка → песок под ней (для пыли и следов): y мира по высоте z.
    const c = Math.cos(S.hero.yaw);
    const s = Math.sin(S.hero.yaw);
    const f = at === 'mouth' ? BODY.mouth : at === 'tail' || at === 'telson' ? BODY.tail : at?.startsWith('club') ? BODY.reach * 0.6 : 0;
    return { x: S.hero.x + c * f, y: S.hero.y + s * f, z: pt?.z ?? 0, sx: pt?.x, sy: pt?.y };
  }

  private emit(type: EvType, x: number, y: number, more: Partial<Ev> = {}): void {
    this.S.events.push({ type, T: this.S.T, wt: this.S.wt, x, y, ...more });
  }

  /** Мир откликается на событие (рисунок отклика — у «Мира» и «Техник»). */
  private onEvent(type: EvType): void {
    const S = this.S;
    const W = S.world;
    const d = S.act.data;
    const prey = W.prey.find((q) => q.id === d.id);
    const setMode = (p: Prey | undefined, m: Prey['mode']) => {
      if (!p) return;
      p.mode = m;
      p.t0 = S.T;
    };
    switch (type) {
      case 'hit':
        if (!prey) break;
        if (prey.kind === 'snail') setMode(prey, 'stunned');
        else if (prey.kind === 'clam') setMode(prey, 'open');
        else if (prey.kind === 'crab') {
          setMode(prey, 'tumble');
          prey.tx = prey.x + Math.cos(S.hero.yaw) * 40;
          prey.ty = prey.y + Math.sin(S.hero.yaw) * 40;
        }
        break;
      case 'crack':
        if (prey) prey.crack = 1;
        break;
      case 'grab':
        if (prey) {
          setMode(prey, 'held');
          S.hero.held = { kind: prey.kind === 'clam' ? 'clam' : 'snail', look: prey.look, crack: prey.crack };
          W.prey = W.prey.filter((q) => q !== prey);
        }
        break;
      case 'crumbs':
        if (S.act.t > 4 && S.hero.held) S.hero.held = { ...S.hero.held, kind: S.hero.held.kind === 'clam' ? 'clamShell' : 'shell' };
        break;
      case 'toss': {
        const held = S.hero.held;
        S.hero.held = null;
        const m = this.S.pts.mouth;
        void m;
        const c = Math.cos(S.hero.yaw);
        const s = Math.sin(S.hero.yaw);
        const o = this.obj(held?.kind === 'clamShell' || held?.kind === 'clam' ? 'clamShell' : 'shell', S.hero.x + c * BODY.mouth, S.hero.y + s * BODY.mouth);
        // летит та самая раковина, что была в лапах: тот же облик, разбитая
        if (held) {
          o.look = held.look;
          o.crack = Math.max(held.crack, 1);
        }
        const tx = MIDDEN.x + (this.r() - 0.5) * 20;
        const ty = MIDDEN.y + (this.r() - 0.5) * 10;
        const def = ACTS.toss;
        o.fly = { x0: o.x, y0: o.y, x1: tx, y1: ty, T0: S.T, T1: S.T + (def.ev![1].t - def.ev![0].t), h: 34 };
        W.flying.push(o);
        this.hunger = Math.max(0, this.hunger - 0.55);
        break;
      }
      case 'stoneLift': {
        const st = W.stones.find((o) => o.id === d.id);
        if (st) {
          W.stones = W.stones.filter((o) => o !== st);
          S.hero.held = { kind: 'stone', look: st.look, crack: st.size };
        }
        break;
      }
      case 'stoneDrop': {
        const held = S.hero.held;
        if (held?.kind === 'stone') {
          const c = Math.cos(S.hero.yaw);
          const s = Math.sin(S.hero.yaw);
          const o = this.obj('stone', S.hero.x + c * BODY.mouth, S.hero.y + s * BODY.mouth, held.crack);
          o.look = held.look;
          W.rim.push(o);
          S.hero.held = null;
        }
        break;
      }
      case 'sandThrow':
        W.fill = Math.max(0, W.fill - 0.18);
        break;
      case 'sealStone': {
        // ближний к руке камень вала: его подтягивают во вход за 0,6 с
        let bi = 0;
        let bd = 1e9;
        W.rim.forEach((o, i) => {
          const dd = dist(o.x, o.y, S.pts.clubL.x, toWorldY(S.pts.clubL.y));
          if (dd < bd) {
            bd = dd;
            bi = i;
          }
        });
        const st = W.rim.splice(bi, 1)[0];
        if (st) {
          const x1 = DOOR.x + (W.seal.length - 1) * 6;
          const y1 = DOOR.y + (W.seal.length % 2) * 3 - 1;
          st.fly = { x0: st.x, y0: st.y, x1, y1, T0: S.T, T1: S.T + 0.6, h: 2 };
          st.x = x1;
          st.y = y1;
          st.at = S.T + 0.6;
          W.seal.push(st);
        }
        break;
      }
      case 'doorBurst':
        for (const st of W.seal) {
          const a = this.r() * Math.PI * 2;
          const R = 26 + this.r() * 30;
          st.fly = { x0: st.x, y0: st.y, x1: DOOR.x + Math.cos(a) * R, y1: DOOR.y + Math.sin(a) * R * 0.8, T0: S.T, T1: S.T + 0.7 + this.r() * 0.3, h: 22 + this.r() * 16 };
          W.flying.push(st);
        }
        W.seal = [];
        break;
      case 'threat':
        if (prey && prey.kind === 'crab') setMode(prey, 'hide');
        break;
    }
  }

  // ——— Мир живёт ———
  private world(dt: number): void {
    const S = this.S;
    const W = S.world;
    const T = S.T;
    const wdt = dt * S.ts;
    for (const p of W.prey) {
      const age = T - p.t0;
      if (p.mode === 'crawl' || p.mode === 'flee') {
        const d = dist(p.x, p.y, p.tx, p.ty);
        if (d < 1) {
          if (p.mode === 'flee') p.mode = 'held'; // ушёл — снимаем ниже
          else {
            p.mode = 'stop';
            p.t0 = T;
          }
        } else {
          const want = Math.atan2(p.ty - p.y, p.tx - p.x);
          p.yaw += wrapA(want - p.yaw) * Math.min(1, wdt * 3);
          const v = Math.min(d, p.speed * wdt);
          p.x += Math.cos(p.yaw) * v;
          p.y += Math.sin(p.yaw) * v;
        }
      }
      if ((p.kind === 'snail' || p.kind === 'crab') && !this.scripted && (p.mode === 'stop' || p.mode === 'crawl') && p.id !== this.aim) {
        const h = S.hero;
        const c = Math.cos(h.yaw);
        const sn = Math.sin(h.yaw);
        // Тело рядом (не охота на неё) — улитка отползает в сторону от брюха, чтобы не торчать «рогом».
        const along = (p.x - h.x) * c + (p.y - h.y) * sn;
        const across = -(p.x - h.x) * sn + (p.y - h.y) * c;
        const aimP = W.prey.find((q) => q.id === this.aim && q.kind === 'clam');
        const nearAim = p.kind === 'snail' && aimP && (dist(p.x, p.y, aimP.x, aimP.y) < 45 || dist(p.tx, p.ty, aimP.x, aimP.y) < 45);
        // За спиной (дальше от зрителя) тело высокое и закрывает гостя — там нужна полоса шире, иначе «сидит на брюхе».
        const behind = p.y < h.y + along * sn;
        const underBody = h.base === 'out' && along > -95 && along < (p.kind === 'crab' ? 10 : 40) && Math.abs(across) < (behind ? 44 : 16);
        // Сразу за головой (по глубине до ~70): глаза стоят высоко, гость на экране «сидит на макушке» — в сторону.
        const hx = h.x + c * 30;
        const hy = h.y + sn * 30;
        const behindHead = h.base === 'out' && p.y < hy && p.y > hy - 72 && Math.abs(p.x - hx) < 20 && Math.abs(p.tx - hx) < 30;
        if (behindHead) {
          // Вглубь и чуть против взгляда: впереди морды добыча и удар, вдоль спины — снова «на брюхе».
          const dirX = c < 0 ? 1 : -1;
          p.mode = 'crawl';
          p.t0 = T;
          p.tx = clamp(p.x + dirX * 14, FIELD.x0, FIELD.x1);
          p.ty = clamp(p.y - 46, FIELD.y0 + 10, FIELD.y1);
          if (p.kind === 'crab') p.speed = 22;
          else p.speed = Math.max(p.speed, 6);
        } else
        if ((underBody && (p.mode === 'stop' || p.kind === 'crab')) || (nearAim && (p.mode === 'stop' || dist(p.tx, p.ty, aimP!.x, aimP!.y) < 45))) {
          const side = across < 0 ? -1 : 1;
          p.mode = 'crawl';
          p.t0 = T;
          if (nearAim && aimP) {
            const a = Math.atan2(p.y - aimP.y, p.x - aimP.x);
            p.tx = clamp(aimP.x + Math.cos(a) * 60, FIELD.x0, FIELD.x1);
            p.ty = clamp(aimP.y + Math.sin(a) * 40, FIELD.y0 + 10, FIELD.y1);
          } else {
            const k = behind ? 52 : 26;
            if (p.kind === 'crab') p.speed = 22; // рак уходит боком быстро, рывком
            p.tx = clamp(p.x - sn * side * k, FIELD.x0, FIELD.x1);
            p.ty = clamp(p.y + c * side * k, FIELD.y0 + 10, FIELD.y1);
          }
        }
        // Долго не трогают — уползает за край, приходит другая.
        if (T - (this.born.get(p.id) ?? T) > 110 && p.tx > -40) {
          p.mode = 'crawl';
          p.t0 = T;
          p.tx = -80;
          p.ty = p.y;
          p.speed = 8;
        }
      }
      if (p.mode === 'stop' && !this.scripted) {
        // Улитка постоит и поползёт дальше; краб идёт к герою.
        if (age > 6 + (p.look % 5)) {
          p.mode = 'crawl';
          p.t0 = T;
          if (p.kind === 'crab') {
            const h = S.hero;
            const c = Math.cos(h.yaw);
            const sn = Math.sin(h.yaw);
            const along = (p.x - h.x) * c + (p.y - h.y) * sn;
            // За спиной — сначала обойти сбоку от морды (с той стороны, где нет хвоста), а не лезть через брюхо.
            if (h.base === 'out' && p.y < h.y + along * sn + 8) {
              const sx = Math.abs(c) > 0.2 ? Math.sign(c) : p.x < h.x ? -1 : 1;
              p.tx = clamp(h.x + c * 30 + sx * 48, FIELD.x0 + 8, FIELD.x1 - 8);
              p.ty = clamp(h.y + sn * 30, FIELD.y0 + 10, FIELD.y1);
            } else {
              p.tx = h.x + c * 30;
              p.ty = h.y + sn * 30;
            }
            p.speed = 7;
          } else {
            // Улитка бродит по открытой части сцены, к норе не ползёт.
            p.tx = clamp(p.x + (this.r() - 0.5) * 50, 55, 140);
            p.ty = clamp(p.y + (this.r() - 0.5) * 30, 172, 226);
          }
        }
      } else if (p.mode === 'stunned' && age > 3.5 && !this.busyWith(p)) {
        p.mode = 'hide';
        p.t0 = T;
      } else if (p.mode === 'hide' && age > 2.2 && p.kind === 'crab') {
        p.mode = 'flee';
        p.t0 = T;
        const a = Math.atan2(p.y - S.hero.y, p.x - S.hero.x);
        p.tx = p.x + Math.cos(a) * 400;
        p.ty = clamp(p.y + Math.sin(a) * 60, 100, 240);
        p.speed = 14;
      } else if (p.mode === 'tumble' && age > 1.3) {
        p.x = p.tx;
        p.y = p.ty;
        p.mode = 'hide';
        p.t0 = T;
      }
    }
    // На закате дневной рак, торчавший у норы, уходит прочь — ночью он идёт мимо, а не стоит.
    if (S.day < 0.5)
      for (const p of W.prey)
        if (p.kind === 'crab' && (p.mode === 'stop' || p.mode === 'crawl')) {
          p.mode = 'flee';
          p.t0 = T;
          p.tx = p.x < 144 ? -90 : 380;
          p.ty = clamp(p.y + 10, 150, 220);
          p.speed = 7;
        }
    W.prey = W.prey.filter((p) => !(p.mode === 'held' || p.x < -60 || p.x > 350));
    // Летящие предметы: долетели — легли.
    for (const o of W.flying) {
      if (o.fly && T >= o.fly.T1) {
        o.x = o.fly.x1;
        o.y = o.fly.y1;
        o.at = T;
        const toMidden = dist(o.x, o.y, MIDDEN.x, MIDDEN.y) < 20 && o.kind !== 'stone';
        o.fly = undefined;
        if (toMidden) W.midden.push(o);
        else W.stones.push(o);
        this.emit('land', o.x, o.y, { power: o.kind === 'stone' ? 0.5 : 0.3, kind: o.kind, id: o.id });
      }
    }
    W.flying = W.flying.filter((o) => o.fly);
    if (W.midden.length > 18) W.midden.shift();
    // Рыбья тень.
    if (W.fish && T - W.fish.T0 > W.fish.dur) W.fish = null;
    if (this.scripted) return;
    if (!W.fish && T > this.nextFish && S.day > 0.6) {
      W.fish = { T0: T, dur: 7 + this.r() * 3, dir: this.r() < 0.5 ? 1 : -1, y: 120 + this.r() * 90, size: 0.8 + this.r() * 0.6 };
      this.nextFish = T + 45 + this.r() * 50;
      this.emit('fishShadow', S.hero.x, W.fish.y);
      if (S.hero.base === 'out') {
        this.alarm = true;
        // Тень накрывает — спокойное дело бросается сразу (охоту и камень в лапах доводит).
        const calm = ['idle', 'look', 'groom', 'walk', 'turn'];
        if (calm.includes(S.act.name) && !S.hero.held) {
          this.plan = [];
          // Обрываем на месте: поворот и шаг замирают там, где были, без доскока в конец.
          const d = S.act.data;
          if (d.yaw1 !== undefined) d.yaw0 = d.yaw1 = S.hero.yaw;
          if (d.x1 !== undefined) {
            d.x0 = d.x1 = S.hero.x;
            d.y0 = d.y1 = S.hero.y;
          }
          S.act.dur = Math.min(S.act.dur, S.act.t + 1 / 24);
        }
      } else if (S.hero.base === 'door') this.alarm = true;
    }
    // Гости.
    const has = (k: PreyKind) => W.prey.some((p) => p.kind === k);
    if (S.day > 0.7 && !W.prey.some((p) => p.kind === 'snail' && p.tx > -40) && T > this.nextSnail) {
      const left = this.r() < 0.5;
      const p = this.spawn('snail', left ? -12 : 300, 140 + this.r() * 70, 'crawl', left ? 0 : Math.PI);
      // Ползёт к месту, где героине будет где встать для удара.
      let best = { x: left ? 110 : 180, y: p.y, c: -99 };
      for (let k = 0; k < 40; k++) {
        const x = 60 + this.r() * 80;
        const y = 175 + this.r() * 50;
        const c = Math.max(this.clearance(x - BODY.reach, y, -1), this.clearance(x + BODY.reach, y, 1)) - Math.abs(y - p.y) * 0.05;
        if (c > best.c) best = { x, y, c };
      }
      p.tx = best.x;
      p.ty = best.y;
      p.speed = 4;
      this.nextSnail = T + 30 + this.r() * 25;
    }
    if (S.day > 0.7 && !has('crab') && T > this.nextCrab && S.hero.base === 'out') {
      const left = S.hero.x > 144;
      const p = this.spawn('crab', left ? -14 : 302, clamp(S.hero.y + (this.r() - 0.5) * 30, 120, 220), 'crawl', left ? 0 : Math.PI);
      p.tx = S.hero.x + (left ? -36 : 36);
      p.ty = S.hero.y;
      p.speed = 9;
      this.nextCrab = T + 80 + this.r() * 40;
    }
    // Ночью, пока она в норе, по песку неспешно проходит рак-отшельник — ночь не пустая.
    if (S.day < 0.15 && !W.prey.some((p) => p.kind === 'crab' && p.mode !== 'flee') && W.prey.filter((p) => p.kind === 'crab').length < 2 && T > this.nextNightCrab && S.hero.base === 'door') {
      const left = this.r() < 0.5;
      const y = 170 + this.r() * 40;
      const p = this.spawn('crab', left ? -14 : 302, y, 'flee', left ? 0 : Math.PI);
      p.tx = left ? 380 : -90;
      p.ty = y + (this.r() - 0.5) * 16;
      p.speed = 7;
      this.nextNightCrab = T + 200;
    }
    if (S.day > 0.7 && !has('clam') && T > this.nextClam) {
      let best: [number, number] = [140, 200];
      let bestC = -99;
      for (let k = 0; k < 48; k++) {
        const x = 60 + this.r() * 95;
        const y = 184 + this.r() * 44;
        const c = Math.max(this.clearance(x - BODY.reach, y, -1), this.clearance(x + BODY.reach, y, 1));
        if (c > bestC) {
          bestC = c;
          best = [x, y];
        }
      }
      this.spawn('clam', best[0], best[1], 'filter', this.r() * 6);
      this.nextClam = T + 250 + this.r() * 60;
    }
  }

  private busyWith(p: Prey): boolean {
    return this.S.act.data.id === p.id || this.plan.length > 0;
  }

  // ——— Выбор следующего ———
  private next(): void {
    if (!this.plan.length) this.plan = this.choose();
    while (this.plan.length) {
      const st = this.plan.shift()!;
      if (this.begin(st)) return;
    }
    // План развалился (добыча ушла) — простой покой своей базы.
    const b = this.S.hero.base;
    this.begin({ name: b === 'out' ? 'idle' : b === 'door' ? 'doorIdle' : 'sleep', plan: () => ({}), dur: () => 3 });
  }

  /** Начать шаг. false — шаг невозможен (нечего делать). */
  private begin(st: Step): boolean {
    const S = this.S;
    const data = st.plan(S);
    if (!data) return false;
    const def = ACTS[st.name];
    const dur = def.dur || (st.dur ? st.dur(S, data) : 1);
    if (dur <= 0.02) return false;
    if (data.yaw0 !== undefined && st.name !== 'turn' && st.name !== 'walk' && st.name !== 'stalk') S.hero.yaw = data.yaw0;
    if (st.name === 'walk' || st.name === 'stalk') {
      S.hero.x = data.x0!;
      S.hero.y = data.y0!;
    }
    S.hero.base = def.from;
    if (def.from === 'out') S.hero.sink = 0;
    else {
      S.hero.x = DOOR.x;
      S.hero.y = DOOR.y;
      S.hero.sink = def.from === 'door' ? BODY.doorSink : 1;
    }
    S.act = { name: st.name, t: 0, dur, n: S.act.n + 1, data };
    this.actStartT = S.T;
    this.endBase = def.to;
    this.last.push(st.name);
    if (this.last.length > 6) this.last.shift();
    if (st.name === 'vision') this.lastVision = S.T;
    if (st.name === 'slowmo') {
      this.lastSlow = S.T;
      this.slowGap = 180 + this.r() * 220;
    }
    return true;
  }
  endBase: Base = 'hid';

  private choose(): Step[] {
    const S = this.S;
    const h = S.hero;
    const W = S.world;
    const p = this.phase();
    const evening = p >= DAY.day - 6 && p < CYCLE - DAY.dawn;
    const base = this.endBase;
    const last = this.last[this.last.length - 1];
    const pick = (opts: [number, () => Step[]][]): Step[] => {
      const tot = opts.reduce((s, o) => s + Math.max(0, o[0]), 0);
      let x = this.r() * tot;
      for (const [w, f] of opts) {
        x -= Math.max(0, w);
        if (x <= 0) return f();
      }
      return opts[opts.length - 1][1]();
    };
    const one = (name: ActName, plan: Step['plan'] = () => ({}), dur?: Step['dur']): Step => ({ name, plan, dur });

    if (base === 'hid') {
      if (evening) return [one('sleep', () => ({}), () => Math.max(1, CYCLE - DAY.dawn + 2 - this.phase()))];
      if (W.seal.length) return [one('bust'), one('doorLook')];
      return [one('peek')];
    }
    if (base === 'door') {
      if (evening) return [one('seal')];
      if (this.alarm) {
        this.alarm = false;
        return [one('sink'), one('peek')];
      }
      return pick([
        [last === 'peek' || last === 'bust' ? 0.5 : 3, () => [one('emerge')]],
        [last === 'doorLook' ? 0 : 1, () => [one('doorLook')]],
        [W.fill > 0.35 && last !== 'dig' ? 2.5 : 0, () => [one('dig')]],
        [last === 'doorIdle' ? 0 : 0.6, () => [one('doorIdle')]],
      ]);
    }
    // На песке.
    if (evening) return [...this.goDoorFront(), one('enter')];
    if (this.alarm) {
      this.alarm = false;
      const df = this.doorFront();
      const fish = W.fish;
      const lookFish = (): ActData => ({ tx: fish ? (fish.dir > 0 ? 300 : -20) : h.x, ty: fish ? fish.y : h.y + 40 });
      const near = dist(h.x, h.y, df.x, df.y) < 6 && Math.abs(wrapA(h.yaw - df.yaw)) < 0.3;
      if (near) return [one('hide'), one('peek')];
      // Недалеко от норы — бегом к входу и нырок; далеко — замер и глаза за тенью.
      if (dist(h.x, h.y, df.x, df.y) < 80) return [...this.goDoorFront(), one('hide'), one('peek')];
      return [one('freeze'), one('look', lookFish)];
    }
    if (this.poked) {
      this.poked = false;
      if (S.T - this.lastVision > 40) return [...this.faceViewer(), one('vision')];
      return [one('look', () => ({ tx: h.x, ty: 400 }))];
    }
    // Облик давно не случался (охота всё перебивала) — пора, пока день.
    if (S.T - this.lastVision > 140 && S.day > 0.9 && last !== 'vision') return [...this.faceViewer(), one('vision')];
    const crab = W.prey.find((q) => q.kind === 'crab' && (q.mode === 'crawl' || q.mode === 'stop') && dist(q.x, q.y, h.x, h.y) < 70);
    if (crab) return this.crabPlan(crab);
    const clam = W.prey.find((q) => q.kind === 'clam' && q.mode === 'filter');
    if (clam && this.hunger > 0.3 && S.T - this.lastSlow > this.slowGap) {
      // Встать для удара негде (вал подрос) — моллюск зарывается, появится в другом месте.
      const sp = this.strikeSpot(clam.x, clam.y);
      if (this.bodyClear(sp.x, sp.y, sp.yaw) < -6) {
        W.prey = W.prey.filter((q) => q !== clam);
        this.nextClam = S.T + 20;
      } else return this.huntPlan(clam);
    }
    const snail = W.prey.find((q) => q.kind === 'snail' && (q.mode === 'stop' || q.mode === 'crawl') && q.x > 45 && q.x < 148);
    if (snail && this.hunger > 0.45) {
      const sp = this.strikeSpot(snail.x, snail.y);
      if (this.bodyClear(sp.x, sp.y, sp.yaw, false) > -6) return this.huntPlan(snail);
    }
    // Тело легло на вал или нору (только что вылезла, отпрянула) — сперва отойти на чистый песок.
    if (this.bodyClear(h.x, h.y, h.yaw, true, false) < -3) {
      const sp = this.clearSpot();
      if (sp) return [...this.goTo(sp.x, sp.y), ...this.show(), one('idle')];
    }
    return pick([
      [last === 'idle' ? 0 : 1.4, () => [...this.show(), one('idle')]],
      [last === 'look' ? 0 : 1.2, () => [...this.show(), one('look', () => ({ tx: h.x + (this.r() - 0.5) * 200, ty: h.y + 40 + this.r() * 80 }))]],
      [last === 'groom' ? 0 : 1, () => [...this.show(), one('groom')]],
      [W.rim.length < 9 && W.stones.length ? 2.4 : 0, () => this.carryPlan()],
      [W.fill > 0.5 ? 1.6 : 0, () => [...this.goDoorFront(), one('enter'), one('dig')]],
      [S.T - this.lastVision > 60 ? 3.5 : 0, () => [...this.faceViewer(), one('vision')]],
      [0.7, () => this.wander()],
    ]);
  }

  // ——— Планы ———
  private doorFront() {
    // Место «у норы»: на линии выхода в сторону центра поля.
    const yaw = Math.atan2(186 - DOOR.y, 140 - DOOR.x);
    return { x: DOOR.x + Math.cos(yaw) * BODY.doorFront, y: DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw };
  }

  /**
   * Обход норы: если прямой путь от героя к точке режет вал у входа, сначала — точка в обход
   * (сбоку от норы, на той стороне, куда ближе). Нет пересечения — null.
   */
  private detour(x0: number, y0: number, x1: number, y1: number): { x: number; y: number } | null {
    // Режет ли путь саму яму с валом (ноги и брюхо пройдут по камням); к самой норе — не обходим.
    const R = DOOR.r + 18;
    if (dist(x1, y1, DOOR.x, DOOR.y) < R + 8) return null;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L2 = dx * dx + dy * dy || 1;
    const t = clamp(((DOOR.x - x0) * dx + (DOOR.y - y0) * dy) / L2);
    const qx = x0 + dx * t;
    const qy = y0 + dy * t;
    if (dist(qx, qy, DOOR.x, DOOR.y) > R || t >= 1) return null;
    // В сторону от центра норы, перпендикулярно пути.
    const L = Math.sqrt(L2);
    let nx = -dy / L;
    let ny = dx / L;
    if ((qx - DOOR.x) * nx + (qy - DOOR.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const wx = clamp(DOOR.x + nx * (R + 40), FIELD.x0 + 12, FIELD.x1 - 12);
    const wy = clamp(DOOR.y + ny * (R + 40), FIELD.y0 + 8, FIELD.y1 - 8);
    return { x: wx, y: wy };
  }

  /** Повернуть (если нужно) и дойти до точки, обходя нору; finalYaw — повернуть в конце. */
  goTo(x: number, y: number, finalYaw?: number, crouch = false): Step[] {
    const turnTo = (getYaw: (S: Scene) => number): Step => ({
      name: 'turn',
      plan: (S) => {
        const y1 = getYaw(S);
        const dY = Math.abs(wrapA(y1 - S.hero.yaw));
        return dY < 0.12 ? null : { yaw0: S.hero.yaw, yaw1: S.hero.yaw + wrapA(y1 - S.hero.yaw) };
      },
      dur: (_S, d) => Math.max(0.5, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
    });
    // Первая цель — обходная точка, если прямой путь режет нору; решается в момент шага.
    let via: { x: number; y: number } | null = null;
    const firstGoal = (S: Scene) => {
      via = this.detour(S.hero.x, S.hero.y, x, y);
      return via ?? { x, y };
    };
    const walk = (goal: (S: Scene) => { x: number; y: number } | null): Step => ({
      name: crouch ? 'stalk' : 'walk',
      plan: (S) => {
        const g = goal(S);
        if (!g) return null;
        const L = dist(S.hero.x, S.hero.y, g.x, g.y);
        if (L < 2) return null;
        return { x0: S.hero.x, y0: S.hero.y, x1: g.x, y1: g.y, yaw0: Math.atan2(g.y - S.hero.y, g.x - S.hero.x), speed: crouch ? WALK.stalk : WALK.speed, crouch: crouch ? 1 : 0 };
      },
      dur: (_S, d) => Math.max(0.6, dist(d.x0!, d.y0!, d.x1!, d.y1!) / d.speed!),
    });
    // Поворот перед шагом — только если цель заметно в стороне (мелкое шаг доворачивает на ходу).
    const turnBefore = (goal: (S: Scene) => { x: number; y: number } | null): Step => ({
      name: 'turn',
      plan: (S) => {
        const g = goal(S);
        if (!g || dist(S.hero.x, S.hero.y, g.x, g.y) < 2) return null;
        const a = Math.atan2(g.y - S.hero.y, g.x - S.hero.x);
        if (Math.abs(wrapA(a - S.hero.yaw)) < 1.5) return null;
        return turnTo(() => a).plan(S);
      },
      dur: (_S, d) => Math.max(0.5, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
    });
    const steps: Step[] = [turnBefore(firstGoal), walk(() => via)];
    steps.push(turnBefore(() => ({ x, y })), walk(() => ({ x, y })));
    if (finalYaw !== undefined) steps.push(turnTo(() => finalYaw));
    return steps;
  }

  private goDoorFront(): Step[] {
    const df = this.doorFront();
    return this.goTo(df.x, df.y, df.yaw);
  }

  private faceViewer(): Step[] {
    // Встать на свободное место и повернуться к зрителю (к нам — это +y).
    const h = this.S.hero;
    // Вполоборота, не в лоб: сверху в лоб брюшко уходит вверх «морковкой», а в ¾ видно тело.
    // Место — ближайшее к герою, где тело ляжет на чистый песок.
    let best = { x: clamp(h.x, 90, 200), y: clamp(h.y, 175, 200), yaw: Math.PI / 2 - 0.65, c: -999 };
    for (let k = 0; k < 20; k++) {
      const x = clamp(h.x + (this.r() - 0.5) * 120, 80, 210);
      const y = 170 + this.r() * 40;
      for (const yaw of [Math.PI / 2 - 0.65, Math.PI / 2 + 0.65]) {
        const c = Math.min(this.bodyClear(x, y, yaw), 14) - dist(x, y, h.x, h.y) * 0.05;
        if (c > best.c) best = { x, y, yaw, c };
      }
    }
    return this.goTo(best.x, best.y, best.yaw);
  }

  /**
   * Покой — лицом к нам вполоборота: картину несёт морда (глаза, чешуи, кулаки), а не бок.
   * Если стоит боком — переступить к ближнему из курсов π/2 ± 0,7.
   */
  private show(): Step[] {
    return [
      {
        name: 'turn',
        plan: (S) => {
          if (Math.sin(S.hero.yaw) > 0.3 || this.last[this.last.length - 1] === 'turn') return null;
          // Из двух курсов вполоборота — ближний, у которого хвост ляжет на песок; оба на камнях — не вертеться.
          const h = S.hero;
          const opts = [Math.PI / 2 - 0.7, Math.PI / 2 + 0.7].filter((y) => this.bodyClear(h.x, h.y, y) > -2 && this.sweepClear(h.x, h.y, h.yaw, y) > -2);
          if (!opts.length) return null;
          const y1 = opts.reduce((a, b) => (Math.abs(wrapA(b - S.hero.yaw)) < Math.abs(wrapA(a - S.hero.yaw)) ? b : a));
          return { yaw0: S.hero.yaw, yaw1: S.hero.yaw + wrapA(y1 - S.hero.yaw) };
        },
        dur: (_S, d) => Math.max(0.5, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
      },
    ];
  }

  /** Ближайшее место впереди или рядом, где тело, пришедшее туда по прямой, лежит на чистом песке. */
  private clearSpot(): { x: number; y: number } | null {
    const h = this.S.hero;
    let best: { x: number; y: number; c: number } | null = null;
    for (let k = 0; k < 24; k++) {
      const a = h.yaw + (k < 8 ? (k - 3.5) * 0.25 : (this.r() - 0.5) * Math.PI * 2);
      const L = 50 + (k % 4) * 20;
      const x = clamp(h.x + Math.cos(a) * L, FIELD.x0 + 20, FIELD.x1 - 20);
      const y = clamp(h.y + Math.sin(a) * L, FIELD.y0 + 20, FIELD.y1 - 6);
      const yaw = Math.atan2(y - h.y, x - h.x);
      const c = Math.min(this.bodyClear(x, y, yaw), 10) - Math.abs(wrapA(yaw - h.yaw)) * 3;
      if (!best || c > best.c) best = { x, y, c };
    }
    return best && best.c > -20 ? best : null;
  }

  private wander(): Step[] {
    // Место и курс вполоборота к нам, где всё тело ляжет на чистый песок.
    let best = { x: 120, y: 205, yaw: Math.PI / 2 - 0.7, c: -99 };
    for (let k = 0; k < 16; k++) {
      const x = FIELD.x0 + 20 + this.r() * (FIELD.x1 - FIELD.x0 - 40);
      const y = FIELD.y0 + 30 + this.r() * (FIELD.y1 - FIELD.y0 - 40);
      for (const yaw of [Math.PI / 2 - 0.7, Math.PI / 2 + 0.7]) {
        const c = this.bodyClear(x, y, yaw) + this.r() * 4;
        if (c > best.c) best = { x, y, yaw, c };
      }
      if (best.c > 12) break;
    }
    return [...this.goTo(best.x, best.y, best.yaw), { name: 'idle', plan: () => ({}) }];
  }

  /** Встать на длину удара от цели лицом к ней. */
  private strikeSpot(px: number, py: number) {
    // Удар показываем в профиль: герой стоит слева или справа от цели и бьёт вдоль экрана —
    // кулак и раковина открыты, глаза их не закрывают. Сторона — ближняя к герою, если влезает.
    // Сторону выбираем так, чтобы тело (от морды до хвоста) не легло на вал, россыпь и кучу.
    const h = this.S.hero;
    const fits = (side: number) => px + side * BODY.reach > FIELD.x0 + 10 && px + side * BODY.reach < FIELD.x1 - 10;
    let side = h.x <= px ? -1 : 1;
    if (!fits(side)) side = -side;
    else if (fits(-side) && this.clearance(px - side * BODY.reach, py, -side) > this.clearance(px + side * BODY.reach, py, side) + 4) side = -side;
    const a = side < 0 ? 0 : Math.PI;
    return { x: px + side * BODY.reach, y: py, yaw: a };
  }

  /** Насколько тело героя, стоящего в (x, y) мордой от side, далеко от камней и кучи (мин. расстояние, мир). */
  clearance(x: number, y: number, side: number, head = true): number {
    return this.bodyClear(x, y, side < 0 ? 0 : Math.PI, head);
  }

  /** Свободно ли телу на всём развороте на месте от yaw0 к yaw1 (кратчайшим путём). */
  sweepClear(x: number, y: number, yaw0: number, yaw1: number): number {
    const d = wrapA(yaw1 - yaw0);
    let m = 99;
    for (let k = 0; k <= 6; k++) m = Math.min(m, this.bodyClear(x, y, yaw0 + (d * k) / 6));
    return m;
  }

  /**
   * Сколько свободного песка вокруг тела героя, стоящего в (x, y) с курсом yaw: тело — отрезок от
   * морды (вперёд на 34) до хвоста (назад на 105); мешают камни вала, россыпи, куча, затворка и
   * сама нора. Меньше нуля — тело ляжет на что-то.
   */
  bodyClear(x: number, y: number, yaw: number, head = true, guests = true): number {
    const W = this.S.world;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const ax = x + c * 34;
    const ay = y + s * 34;
    const bx = x - c * 90;
    const by = y - s * 90;
    const seg2 = (px: number, py: number) => {
      const dx = bx - ax;
      const dy = by - ay;
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1));
      return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
    };
    let m = seg2(DOOR.x, DOOR.y) - (DOOR.r + 14);
    // Голова с глазами высокая: на экране она встаёт над тем, что лежит до ~50 позади неё по глубине.
    const hx = x + c * 30;
    const hy = y + s * 30;
    const headHits = (ox: number, oy: number, r: number) =>
      head && oy < hy && oy > hy - 72 ? Math.abs(ox - hx) - r - 7 : 99;
    m = Math.min(m, headHits(DOOR.x, DOOR.y, DOOR.r + 6));
    for (const o of [...W.rim, ...W.stones, ...W.midden, ...W.seal]) m = Math.min(m, seg2(o.x, o.y) - 7 * o.size, headHits(o.x, o.y, 6 * o.size));
    // Живые гости (кроме той, по кому бьём: она впереди морды) — их раковины торчат над телом «рогом».
    if (guests) for (const p of W.prey) if (p.id !== this.aim) m = Math.min(m, seg2(p.x, p.y) - 9, headHits(p.x, p.y, 5));
    // и в поле
    m = Math.min(m, Math.min(ax, bx) - FIELD.x0 + 20, FIELD.x1 + 20 - Math.max(ax, bx));
    return m;
  }

  private huntPlan(p: Prey): Step[] {
    this.aim = p.id;
    const sp = this.strikeSpot(p.x, p.y);
    const at = (name: ActName): Step => ({
      name,
      plan: (S) => {
        const q = S.world.prey.find((o) => o.id === p.id) ?? null;
        if (!q && name !== 'eat' && name !== 'toss') return null;
        const tgt = q ?? p;
        return { id: p.id, tx: tgt.x, ty: tgt.y, yaw0: S.hero.yaw };
      },
    });
    const freeze: Step = {
      name: 'turn',
      plan: (S) => {
        // Добыча могла сдвинуться — довернуть точно на неё.
        const q = S.world.prey.find((o) => o.id === p.id);
        if (!q) return null;
        q.mode = q.mode === 'crawl' ? 'stop' : q.mode;
        const a = Math.atan2(q.y - S.hero.y, q.x - S.hero.x);
        return Math.abs(wrapA(a - S.hero.yaw)) < 0.05 ? null : { yaw0: S.hero.yaw, yaw1: S.hero.yaw + wrapA(a - S.hero.yaw) };
      },
      dur: (_S, d) => Math.max(0.4, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
    };
    const toMidden: Step = {
      name: 'turn',
      plan: (S) => {
        const a = Math.atan2(MIDDEN.y - S.hero.y, MIDDEN.x - S.hero.x);
        return Math.abs(wrapA(a - S.hero.yaw)) < 0.1 ? null : { yaw0: S.hero.yaw, yaw1: S.hero.yaw + wrapA(a - S.hero.yaw) };
      },
      dur: (_S, d) => Math.max(0.5, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
    };
    const stopPrey = (q: Prey) => {
      if (q.mode === 'crawl') {
        q.mode = 'stop';
        q.t0 = this.S.T;
      }
    };
    stopPrey(p);
    const strikes: Step[] = p.kind === 'clam' ? [at('slowmo')] : [at('strike'), at('strike2')];
    return [...this.goTo(sp.x, sp.y, undefined, true), freeze, ...strikes, at('grab'), at('eat'), toMidden, at('toss')];
  }

  private crabPlan(c: Prey): Step[] {
    const plan = (S: Scene): ActData | null => {
      const q = S.world.prey.find((o) => o.id === c.id);
      return q ? { id: c.id, tx: q.x, ty: q.y, yaw0: S.hero.yaw } : null;
    };
    const face: Step = {
      name: 'turn',
      plan: (S) => {
        const q = S.world.prey.find((o) => o.id === c.id);
        if (!q) return null;
        q.mode = 'stop';
        q.t0 = S.T;
        const a = Math.atan2(q.y - S.hero.y, q.x - S.hero.x);
        return Math.abs(wrapA(a - S.hero.yaw)) < 0.1 ? null : { yaw0: S.hero.yaw, yaw1: S.hero.yaw + wrapA(a - S.hero.yaw) };
      },
      dur: (_S, d) => Math.max(0.5, Math.abs(d.yaw1! - d.yaw0!) / WALK.turnRate),
    };
    const steps: Step[] = [face, { name: 'spread', plan }];
    if (this.r() < 0.5) {
      // Отшельник не понял — подойти и щёлкнуть.
      steps.push({
        name: 'stalk',
        plan: (S) => {
          const q = S.world.prey.find((o) => o.id === c.id);
          if (!q) return null;
          const sp = this.strikeSpot(q.x, q.y);
          if (dist(S.hero.x, S.hero.y, sp.x, sp.y) < 3) return null;
          return { x0: S.hero.x, y0: S.hero.y, x1: sp.x, y1: sp.y, yaw0: sp.yaw, speed: WALK.stalk, crouch: 1 };
        },
        dur: (_S, d) => Math.max(0.5, dist(d.x0!, d.y0!, d.x1!, d.y1!) / d.speed!),
      });
      steps.push({ name: 'tap', plan });
    }
    return steps;
  }

  private carryPlan(): Step[] {
    const W = this.S.world;
    const h = this.S.hero;
    const st = [...W.stones].sort((a, b) => dist(a.x, a.y, h.x, h.y) - dist(b.x, b.y, h.x, h.y))[0];
    if (!st) return [];
    // Рот над камнем: точка ног отстоит на BODY.mouth.
    const a = Math.atan2(st.y - h.y, st.x - h.x);
    const sx = st.x - Math.cos(a) * BODY.mouth;
    const sy = st.y - Math.sin(a) * BODY.mouth;
    const [rx, ry] = this.rimSpot();
    // К валу — снаружи, мордой к норе: тело лежит наружу по лучу, а не поперёк входа.
    const b = Math.atan2(ry - DOOR.y, rx - DOOR.x);
    const tx = rx + Math.cos(b) * BODY.mouth;
    const ty = ry + Math.sin(b) * BODY.mouth;
    return [
      ...this.goTo(sx, sy),
      { name: 'pick', plan: () => ({ id: st.id, tx: st.x, ty: st.y }) },
      ...this.goTo(tx, ty, b + Math.PI),
      { name: 'place', plan: () => ({ tx: rx, ty: ry }) },
    ];
  }
}

/** Сценарий для листов: заданный мир и шаги подряд, без гостей и рыб. */
export function scripted(seed: number, setup: (b: Brain) => void, steps: Step[]): Brain {
  const b = new Brain(seed);
  b.scripted = true;
  setup(b);
  b.setPlan(steps);
  return b;
}
