// «Шторм на сорок градусов»: стиральная машина нарисована плоским пикселем лицом к зрителю — ровно как в принятом
// наброске (корпус со ступенями света слева-сверху, цветная обводка, пульт с табло «40°» и ручкой, толстое
// хромированное кольцо люка). Стекло люка — ключевой цвет: на его место рисуется море (forty_storm-sea.ts) в
// координатах люка, поэтому море трясётся и кренится вместе с машиной.
// Движение плоского рисунка: тряска — сдвиг на пиксель, подскок — вверх, крен — сдвиг столбцов (одна сторона
// приподнимается), переваливание при ходьбе — та же сторона по очереди. Позы — в forty_storm-poses.ts.
import { readCreatureCard, type CreatureCard } from '../../tools/creatures/bodies/card-data';
import { hx, mixc, TAU, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import type { JointPose } from '../../tools/creatures/technique';
import type { BodyFrame, Creature, Variant } from '../../tools/creatures/types';
import { palette, type LaundryPalette } from './night_laundromat';
import { drawDisplay, drawSea, type SeaState } from './forty_storm-sea';
import { poseAt } from './forty_storm-poses';

const card = readCreatureCard('forty_storm');
/** Размер спрайта и точка ног в нём (как у всех картин обычной редкости). */
const SIZE = 96, FOOT: [number, number] = [48, 88];
/** Корпус в пикселях: ширина, высота (без ножек), высота ножек. Люк: центр от верха, радиус кольца. */
export const BOX = { w: 56, h: 76, feet: 3 };
export const DOOR = { y: 44, ring: 21 };
const KEY = hx('#ff00fe');
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Золотой облик: тот же рисунок, эмаль уходит в тёплое золото. */
function paletteFor(variant: Variant): LaundryPalette {
  const P = palette();
  if (variant !== 'gold') return P;
  const gold = ['#5a3a1e', '#8a5a26', '#c08a34', '#e8c060', '#fff0b0'].map((c) => hx(c));
  return { ...P, machine: P.machine.map((c, i) => mixc(c, gold[i], 0.75)), chrome: P.chrome.map((c, i) => mixc(c, gold[Math.min(4, i + 1)], 0.6)) };
}

/** Корпус и пульт. lift — на сколько пикселей приподнята правая сторона (минус — левая): столбцы сдвигаются. */
function drawBody(p: Px, P: LaundryPalette, cx: number, foot: number, lift: number) {
  const { w, h, feet } = BOX, x0 = Math.round(cx - w / 2), top = foot - h - feet, M = P.machine;
  const yOff = (x: number) => Math.round(-lift * ((x - x0) / w - 0.5) - Math.abs(lift) * 0.5);
  const put = (x: number, y: number, c: RGBA) => p.set(x, y + yOff(x), c);
  // эмаль: ступени света слева-сверху
  for (let y = top; y < foot - feet; y++)
    for (let x = x0; x <= x0 + w; x++) {
      const u = (x - x0) / w, v = (y - top) / h;
      put(x, y, M[Math.max(1, Math.min(4, Math.round(3.6 - u * 1.8 - v * 0.8)))]);
    }
  for (let x = x0; x <= x0 + w; x++) { put(x, top, P.ink); put(x, foot - feet, P.ink); }
  for (let y = top; y <= foot - feet; y++) { put(x0, y, P.ink); put(x0 + w, y, P.ink); }
  // пульт
  for (let y = top + 1; y <= top + 12; y++) for (let x = x0 + 1; x < x0 + w; x++) put(x, y, M[4]);
  for (let x = x0 + 1; x < x0 + w; x++) put(x, top + 13, M[1]);
  for (let y = top + 4; y <= top + 9; y++) for (let x = x0 + 4; x <= x0 + 16; x++) put(x, y, y === top + 9 ? M[1] : M[2]);
  for (let y = top + 4; y <= top + 9; y++) for (let x = x0 + 22; x <= x0 + 36; x++) put(x, y, P.glass[0]);
  // ручка программ
  const kx = x0 + 46, ky = top + 7;
  for (let y = ky - 5; y <= ky + 5; y++) for (let x = kx - 5; x <= kx + 5; x++) {
    const d = Math.hypot(x + 0.5 - kx, y + 0.5 - ky);
    if (d <= 4.2) put(x, y, d <= 3 && x <= kx && y <= ky ? P.chrome[3] : P.chrome[d <= 3 ? 2 : 1]);
  }
  // мягкий переход между ступенями света: на границе ступени — строка промежуточного тона (не полоса «лесенкой»)
  for (let y = top + 14; y < foot - feet - 1; y++)
    for (let x = x0 + 1; x < x0 + w; x++) {
      const u = (x - x0) / w, v = (y - top) / h, v2 = (y + 1 - top) / h;
      const a = Math.round(3.6 - u * 1.8 - v * 0.8), b = Math.round(3.6 - u * 1.8 - v2 * 0.8);
      if (a !== b && a >= 1 && b >= 1 && a <= 4 && b <= 4) put(x, y, mixc(M[a], M[b], 0.5));
    }
  // нижняя планка с лючком фильтра и решёткой
  const plate = foot - feet - 8;
  for (let x = x0 + 1; x < x0 + w; x++) put(x, plate, mixc(M[1], P.ink, 0.25));
  for (let y = plate + 2; y <= plate + 5; y++) for (let x = x0 + w - 14; x <= x0 + w - 4; x++) put(x, y, y === plate + 2 ? M[1] : mixc(M[2], M[1], 0.5));
  for (let x = x0 + w - 13; x <= x0 + w - 5; x += 2) put(x, plate + 4, P.ink);
  for (let x = x0 + 4; x <= x0 + 20; x += 3) put(x, plate + 3, mixc(M[1], P.ink, 0.4));
  // дозатор: три отсека со значками (предстирка I, стирка II, кондиционер-цветок)
  put(x0 + 6, top + 6, M[1]); put(x0 + 6, top + 7, M[1]);
  put(x0 + 9, top + 6, M[1]); put(x0 + 9, top + 7, M[1]); put(x0 + 10, top + 6, M[1]); put(x0 + 10, top + 7, M[1]);
  put(x0 + 13, top + 6, P.sea[2]); put(x0 + 14, top + 7, P.sea[2]); put(x0 + 13, top + 7, P.sea[3]);
  // риски программ вокруг ручки и кнопка питания с зелёной точкой
  for (let a = 0; a < 8; a++) { const ang = Math.PI * (0.75 + a * 0.21); put(Math.round(kx + 6 * Math.cos(ang)), Math.round(ky + 6 * Math.sin(ang)), M[2]); }
  put(x0 + 39, top + 6, P.chrome[1]); put(x0 + 40, top + 6, P.chrome[2]); put(x0 + 39, top + 7, P.chrome[0]); put(x0 + 40, top + 7, hx('#7dff9a'));
  // свечение табло на панели
  for (let x = x0 + 21; x <= x0 + 37; x++) { put(x, top + 3, mixc(M[4], P.led, 0.18)); put(x, top + 10, mixc(M[4], P.led, 0.12)); }
  // ножки с хромированным торцом
  for (const fx of [x0 + 3, x0 + w - 7]) for (let y = foot - feet + 1; y <= foot; y++) for (let x = fx; x <= fx + 4; x++) put(x, y, y === foot ? P.chrome[1] : P.ink);
  return { x0, top, yOff };
}

/** Кольцо люка и стекло (ключевой цвет). */
function drawDoor(p: Px, P: LaundryPalette, cx: number, cy: number) {
  const R = DOOR.ring;
  for (let y = Math.floor(cy - R - 3); y <= cy + R + 3; y++)
    for (let x = Math.floor(cx - R - 3); x <= cx + R + 3; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      const d1 = Math.hypot(dx + 1, dy + 1), d2 = Math.hypot(dx + 1.5, dy + 1.5);
      if (d > R + 2) continue;
      let c: RGBA;
      if (d > R + 1) c = P.ink;
      else if (d > R) c = P.chrome[1];
      else if (d1 > R - 1 && d1 <= R) c = P.chrome[2];
      else if (d2 > R - 3.2 && d > R - 3) c = P.chrome[3];
      else if (d > R - 3) c = P.chrome[2];
      else if (d > R - 4) c = P.chrome[0];
      else c = KEY;
      p.set(x, y, c);
    }
  // тень вокруг кольца на эмали (кольцо выступает)
  for (let y = Math.floor(cy - R - 5); y <= cy + R + 5; y++)
    for (let x = Math.floor(cx - R - 5); x <= cx + R + 5; x++) {
      const d = Math.hypot(x + 0.5 - cx - 0.8, y + 0.5 - cy - 1);
      if (d > R + 2 && d <= R + 4 && p.solid(x, y)) p.set(x, y, mixc(p.get(x, y), P.ink, d < R + 3 ? 0.22 : 0.1));
    }
  // ручка-защёлка справа
  for (let y = Math.round(cy) - 4; y <= Math.round(cy) + 4; y++) for (let x = Math.round(cx + R + 1); x <= cx + R + 3; x++) p.set(x, y, P.chrome[2]);
}

/** Блик на стекле поверх моря. */
function glint(p: Px, P: LaundryPalette, cx: number, cy: number) {
  p.line(cx - 12, cy - 8, cx - 8, cy - 13, mixc(P.foam, P.chrome[3], 0.5));
  p.line(cx - 11, cy - 6, cx - 10, cy - 7, P.foam);
  // капли конденсата на стекле: светлее того, что под ними
  for (const [dx, dy] of [[8, -10], [11, -6], [-4, 9], [6, 11], [12, 3], [-13, 4], [3, -13]])
    p.set(cx + dx, cy + dy, mixc(p.get(cx + dx, cy + dy), P.foam, 0.45));
}

export function washerFrame(c: CreatureCard = card): Creature['frame'] {
  return (anim, t, side, variant, steer) => {
    const pose: JointPose = { ...poseAt(anim, t), ...steer?.techniquePose };
    const get = (k: string) => pose[k] ?? 0;
    const P = paletteFor(variant);
    const walk = anim === 'walk' || anim === 'turn' ? 1 : clamp(get('walk'));
    const phase = anim === 'walk' ? (steer?.gaitPhase ?? t) : anim === 'turn' ? t * 2 : get('walkPhase');
    // крен: ходьба переваливается с боку на бок, на отжиме машина подпрыгивает то одной, то другой стороной
    const beat = Math.sin(get('shakePhase') * TAU), sh = get('shake');
    let lift = get('liftR') - get('liftL') + sh * 1.6 * beat;
    if (walk > 0) lift += walk * 2.4 * Math.sin(phase * TAU);
    const jump = get('jump') + (walk > 0 ? walk * 0.8 * Math.abs(Math.sin(phase * TAU)) : 0);
    const px = new Px(SIZE, SIZE);
    const foot = FOOT[1] - Math.round(jump);
    const cx = FOOT[0];
    const { top, yOff } = drawBody(px, P, cx, foot, lift);
    const doorY = top + DOOR.y + yOff(cx);
    drawDoor(px, P, cx, doorY);
    const R = DOOR.ring - 4;
    const points: Record<string, [number, number]> = {
      door: [cx, doorY], doorS: [cx - R, doorY], doorU: [cx, doorY - R],
      display: [cx - 28 + 24, top + 5 + yOff(cx - 4)], displayEnd: [cx - 28 + 36, top + 5 + yOff(cx + 8)],
      knob: [cx + 18, top + 7 + yOff(cx + 18)], lid: [cx, top + yOff(cx)],
      footL: [cx - 23, FOOT[1]], footR: [cx + 23, FOOT[1]], head: [cx, top + yOff(cx)],
    };
    const frame: BodyFrame = { px, lit: null, anchor: FOOT, eye: null, points, primitives: 0 };
    // море на место стекла
    const night = clamp(get('dark'));
    const cyc = (t * TAU) / 3;
    const idle = anim === 'idle';
    const sea: SeaState = {
      t, anim,
      drum: get('drum') + (idle ? 4 * Math.sin(cyc) : 0),
      drag: (idle ? Math.cos(cyc) : get('drag') + 0.3 * Math.sin(t * 2.2)) * (1 - night) * (1 - get('spin')),
      whirl: get('whirl'), spin: get('spin'), level: anim === 'hatch' ? get('level') : 1,
      storm: get('storm'), dark: night, lantern: get('lantern'), beam: get('beam'), beamOn: get('beamOn'),
      sock: get('sockX'), coin: get('coin'), splash: get('splash'), ship: get('shipRoll'),
    };
    drawSea(px, (x, y) => [(cx - (x + 0.5)) / R, (doorY - (y + 0.5)) / R], (x, y) => {
      const q = px.get(x, y);
      return q[0] === KEY[0] && q[1] === KEY[1] && q[2] === KEY[2];
    }, sea, R);
    glint(px, P, cx, doorY);
    drawDisplay(px, points.display, points.displayEnd, night > 0.5 ? '' : get('show') > 1.5 ? '0:00' : get('show') > 0.5 ? '1000' : '40°', t);
    frame.dx = Math.round(get('x') + (sh > 0 ? (Math.round(t * 24) % 2 ? 1 : 0) * Math.round(sh) : 0));
    frame.dy = Math.round(get('y'));
    frame.groundShadow = { radius: 28, offsetY: frame.dy, opacity: 0.75 - 0.05 * jump };
    frame.planted = walk > 0 ? [] : ['footL', 'footR'];
    void side; void c;
    return frame;
  };
}
