// Герой «Тени больше хозяина» — всё, что живёт от пламени, в одном рисунке во всё поле (160×128, якорь HOME):
// огарок в жестяной крышке, катушка ниток с палочкой, бумажная птичка и её тень-дракон на стене.
// Тень = пламя + (точка − пламя)·K_SHADOW. Пламя качается от сквозняка, тень плывёт против него; основание тени
// (лапы, катушка) стоит, качание растёт снизу вверх [владелец 29.11: «внизу должно быть прочнее, чем наверху»].
// Ритм пламени подогнан под длину каждого ролика (целое число качаний), поэтому на стыке роликов оно не прыгает,
// и каждый кадр свой [владелец 29.11: «у свечи как будто два кадра»].
import { mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import { Px } from '../../tools/creatures/rig/px';
import type { BodyFrame, Creature } from '../../tools/creatures/types';
import { BIRD, FLAME0, H, HOME, K_SHADOW, TABLE, W, palette, wallAt } from './candle_wall';
import { build, sample, type DragonPose, type XY } from './big_shadow-dragon';
import { clips, poseAt } from './big_shadow-poses';

const TAU = Math.PI * 2;
/** Сколько целых качаний частоты f уложить в ролик длиной D (не меньше одного). */
const cycles = (f: number, D: number) => Math.max(1, Math.round(f * D));

export interface FlameState { sway: number; tall: number; quiver: number; lit: number; gust: number }
/** Пламя: сквозняк ~0,7 и ~1,9 раза в секунду, вытягивается ~1,3, мелкая дрожь ~7,7 и ~5,3 [одна свеча в тихой
 *  комнате горит почти ровно, быстрое мерцание ~10 Гц — у пучка свечей (Gergely et al., Sci. Rep. 2020)]. */
export function flameAt(t: number, D: number, pose: Record<string, number>): FlameState {
  const w = (f: number) => (TAU * cycles(f, D) * t) / D;
  const sway = 1.1 * Math.sin(w(0.7)) + 0.35 * Math.sin(w(1.9) + 1);
  const tall = 0.5 + 0.5 * Math.sin(w(1.3) + 2) + (pose.tallAdd ?? 0);
  const quiver = 0.6 * Math.sin(w(7.7)) + 0.4 * Math.sin(w(5.3) + 0.7);
  return { sway, tall, quiver, lit: 1 - (pose.unlit ?? 0), gust: pose.gust ?? 0 };
}

const BIRD_ROWS = [
  '...........c..c.......',
  '..........cac.cac.....',
  '.........cabbcabbc....',
  '......cc.cabbbcbbbc...',
  '....ccbbccabbbbcbbc...',
  '..kcbaabbbbcbbbbcc....',
  'kkcbbabbbbbbbccbbbcc..',
  '..cbbbbbbbbbbbbbbbbbcc',
  '...cbbbbbbbbbbbbbbbbbc',
  '....ccbbbbbbbbbbbbbcc.',
  '......ccccbbbbbbccc...',
  '..........cccccc......',
];
const BIRD_AT: XY = [69, 64]; // левый верхний угол рисунка птички; палочка — под колонкой 11
const SCALE = 1.08, DC: XY = [56, 30];

export function shadowFrame(c: Pick<Creature, 'animations'>) {
  return (anim: string, t: number): BodyFrame => {
    const P = palette();
    const clip = clips[anim] ?? clips.idle;
    const D = c.animations[anim]?.seconds ?? clip.seconds;
    const pose = poseAt(anim, t) as Record<string, number>;
    const get = (k: string) => pose[k] ?? 0;
    const f = flameAt(t, D, pose);
    const L = Math.max(0, Math.min(1, (1 - get('dim')) * f.lit));
    const px = new Px(W, H);
    const dark = (col: RGBA, k = 0.72) => mixc(col, P.ink, (1 - L) * k);
    // Свет пламени на предмете: чем ближе к пламени, тем теплее (шесть ступеней, без мелкого шума).
    const warm = (col: RGBA, x: number, y: number, k = 0.5) => {
      const d = Math.hypot(x - FLAME0[0], (y - FLAME0[1]) * 1.2);
      const step = Math.max(0, Math.min(5, Math.floor((26 - d) / 4)));
      return dark(mixc(col, P.flame[1], (step / 5) * k * L));
    };

    // 1. Темнота, когда свеча гаснет или ещё не зажжена: стена и стол уходят в цвет дальнего угла.
    if (L < 0.999) px.rect(0, 0, W - 1, H - 1, [...P.wall[5].slice(0, 3), Math.round((1 - L) * 228)] as RGBA);

    // 2. Тень на стене. Центр — проекция птички от пламени в покое; качание пламени сдвигает её против себя,
    // у основания 0, к верху растёт; дрожь и вытягивание пламени тоже доходят до верха тени.
    const dragonPose: DragonPose = {
      head: get('head'), reach: get('reach'), jaw: get('jaw'), wing: get('wing'), tail: get('tail'),
      breathe: get('breathe'), eye: 1 - get('shut'), lean: get('lean'),
    };
    const dragon = build(dragonPose);
    const project = (q: XY): XY => [FLAME0[0] + (q[0] - FLAME0[0]) * K_SHADOW, FLAME0[1] + (q[1] - FLAME0[1]) * K_SHADOW];
    const [scx, scy] = project(BIRD);
    const swing = f.sway + 0.45 * f.quiver + f.gust * 3.2;
    const rise = (y: number) => Math.max(0, Math.min(1, (TABLE - y) / 90)) ** 1.5;
    const shiftX = (y: number) => (-swing / K_SHADOW) * 1.8 * rise(y);
    const shiftY = (y: number) => (Math.max(-1, f.tall) * 0.7 + f.quiver * 0.25) * rise(y);
    const at = (x: number, y: number) =>
      sample(dragon, (x - shiftX(y) - scx) / SCALE + DC[0], (y - shiftY(y) - scy) / SCALE + DC[1]);
    const [sx0, sy0] = project([77, 89]), [sx1, sy1] = project([85, 96]), [kx] = project([80, 76]), [, ky0] = project([80, 76]), [, ky1] = project([80, 89]);
    const spoolShadow = (x: number, y: number) =>
      (x >= sx0 + 2 && x <= sx1 - 2 && y >= sy0 && y <= sy1) ||
      (x >= sx0 && x <= sx1 && (Math.abs(y - sy0) < 2.5 || Math.abs(y - sy1) < 2.5)) ||
      (Math.abs(x - kx) < 1.2 && y >= ky0 && y <= ky1);
    // Маска считается один раз на кадр: 1 — тень, 2 — прорезь, 0 — свет; полутень — свет рядом с тенью.
    const mask = new Uint8Array(W * TABLE);
    for (let y = 0; y < TABLE; y++)
      for (let x = 0; x < W; x++) {
        const m = at(x, y);
        mask[y * W + x] = m === 0 && spoolShadow(x, y) ? 1 : m;
      }
    const solid = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < TABLE && mask[y * W + x] === 1;
    // Тень — это неосвещённая стена: всегда самое тёмное место; гаснет свет — она сливается с темнотой вокруг.
    const core = mixc(P.shadow, P.wall[5], (1 - L) * 0.85);
    if (L > 0.02)
      for (let y = 0; y < TABLE; y++)
        for (let x = 0; x < W; x++) {
          const m = mask[y * W + x];
          if (m === 1) { px.set(x, y, core); continue; }
          const under = mixc(wallAt(x, y, P), P.wall[5], (1 - L) * 0.9);
          if (m === 2) { if (P.hole) px.set(x, y, mixc(under, P.hole, 0.4 * L)); continue; }
          // полутень: пламя не точка, край тени мягкий — у самого края темнее, через пиксель светлее
          const n1 = solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1);
          if (n1) px.set(x, y, mixc(under, core, 0.55));
          else if (solid(x + 1, y + 1) || solid(x - 1, y - 1) || solid(x + 1, y - 1) || solid(x - 1, y + 1)) px.set(x, y, mixc(under, core, 0.25));
          else if (solid(x + 2, y) || solid(x - 2, y) || solid(x, y + 2) || solid(x, y - 2)) px.set(x, y, mixc(under, core, 0.1));
        }

    // 3. Ореол пламени (дышит с дрожью, гаснет со светом).
    const fx = FLAME0[0], fy = FLAME0[1] - f.tall * 0.8;
    for (let r = 12; r > 0; r -= 2) {
      const a = (10 + (12 - r) * 5 + f.quiver * 4) * f.lit * (1 - get('dim') * 0.6);
      if (a < 1) continue;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++)
        if (x * x + y * y * 1.4 <= r * r) px.set(fx + x, fy - 1 + y, [...P.flame[1].slice(0, 3), Math.round(Math.min(55, a))] as RGBA);
    }

    // 4. Катушка с палочкой.
    const St = P.stick.map((s) => dark(s));
    for (let x = 77; x <= 85; x++) { px.set(x, 89, warm(P.stick[0], x, 89)); px.set(x, 96, warm(P.stick[1], x, 96)); }
    for (let y = 90; y <= 95; y++)
      for (let x = 78; x <= 84; x++) {
        const base = (y & 1) ? mixc(P.thread, P.ink, 0.3) : P.thread;
        px.set(x, y, warm(x < 80 ? mixc(base, P.wall[0], 0.35) : x > 83 ? mixc(base, P.ink, 0.25) : base, x, y, 0.45));
      }
    for (let y = 76; y <= 88; y++) { px.set(80, y, warm(P.stick[0], 80, y, 0.4)); px.set(81, y, warm(P.stick[1], 81, y, 0.4)); }

    // 5. Птичка: дрожит (бумага от рыка и сквозняка), крутится на палочке (spin, 1 = пол-оборота).
    const shake = get('shake'), spin = get('spin');
    const jx = shake > 0.05 ? Math.round(Math.sin(t * TAU * 11) * shake * 1.2) : 0;
    const jy = shake > 0.5 && Math.sin(t * TAU * 7) > 0.6 ? -1 : 0;
    const cs = Math.cos(Math.PI * spin);
    const B = P.bird.map((b) => dark(b)), ink = dark(P.ink, 0.3);
    const back = mixc(B[1], B[2], 0.45); // изнанка бумаги темнее
    const keys: Record<string, RGBA> = { c: ink, b: cs < 0 ? back : B[1], a: cs < 0 ? back : B[0], k: St[0] };
    if (Math.abs(cs) < 0.16) px.line(80 + jx, BIRD_AT[1] + 2 + jy, 80 + jx, BIRD_AT[1] + 10 + jy, ink); // ребром
    else
      BIRD_ROWS.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '.') return;
        const x = 80.5 + (i + 0.5 - 11.5) * cs + jx;
        const yy = BIRD_AT[1] + j + jy, base = keys[ch];
        px.set(Math.floor(x), yy, ch === 'c' || ch === 'k' ? base : mixc(base, P.flame[0], Math.max(0, (j - 5) / 7) * 0.35 * L));
      }));
    if (Math.abs(cs) >= 0.16) {
      const ex = Math.floor(80.5 + (5.5 - 11.5) * cs) + jx;
      px.set(ex, BIRD_AT[1] + 6 + jy, ink); // глаз-точка карандашом
      if (cs > 0) for (const [x, y] of [[82, 69], [85, 71], [88, 72]]) px.set(Math.floor(80.5 + (x - 80.5) * cs) + jx, y + jy, B[2]); // сгибы
    }

    // 6. Свеча: крышка-подставка, воск, натёки, фитиль.
    const Wx = P.wax.map((w) => dark(w, 0.6));
    for (let y = 101; y <= 109; y++)
      for (let x = 69; x <= 76; x++) {
        const tone = x < 71 ? Wx[0] : x < 74 ? Wx[1] : Wx[2], glow = Math.max(0, 1 - (y - 101) / 6) * 0.45 * f.lit * (0.8 + 0.2 * f.quiver);
        px.set(x, y, mixc(tone, P.flame[2], Math.round(glow * 4) / 4)); // воск под пламенем просвечивает
      }
    for (let x = 66; x <= 79; x++) {
      px.set(x, 110, warm(P.spool[0], x, 108, 0.7)); px.set(x, 111, warm(P.spool[1], x, 110, 0.6)); // блик пламени на жести
      px.set(x, 112, warm(mixc(P.spool[1], P.ink, 0.4), x, 112, 0.4));
    }
    px.set(72, 98, mixc(P.flame[2], P.ink, 0.3)); // уголёк на конце фитиля
    for (const [x, l] of [[70, 4], [73, 6], [75, 3]]) for (let k = 0; k < l; k++) px.set(x, 101 + k, Wx[0]);
    px.rect(69, 101, 76, 101, Wx[0]);
    px.line(72, 100, 72, 98, P.ink);

    // 7. Пламя — капля: у фитиля стоит, кончик гнётся (сквозняк, порыв), мелко дрожит.
    if (f.lit > 0.03) {
      const F = P.flame, base = 98.5, x0 = FLAME0[0] + 0.5;
      const h = (6.2 + f.tall * 1.6 + f.quiver * 0.8) * (0.25 + 0.75 * f.lit) * (1 - f.gust * 0.35);
      const wide = Math.sqrt(f.lit) * (1 - f.gust * 0.15);
      for (let y = Math.floor(base - h - 1); y <= base + 1; y++)
        for (let x = x0 - 6; x <= x0 + 6; x++) {
          const u = (base - (y + 0.5)) / h;
          if (u < -0.15 || u > 1) continue;
          const uu = Math.max(0, u);
          const cx = x0 + f.sway * 0.9 * uu ** 1.6 + f.quiver * 0.4 * uu ** 2 + f.gust * 3.4 * uu ** 1.2;
          const w = wide * 2.1 * Math.sin(Math.PI * Math.min(1, (u + 0.15) / 1.15) ** 0.75) ** 0.9 * (1 - 0.35 * uu);
          const d = Math.abs(x + 0.5 - cx);
          if (d > w + 0.25) continue;
          const edge = d > w - 0.5;
          if (edge && u > 0.55 && ((x + y + Math.floor(f.quiver * 3)) & 1)) continue;
          px.set(x, y, u < 0.1 || edge ? F[2] : d < w * 0.45 && u < 0.6 ? F[0] : F[1]);
        }
    } else if (anim === 'hatch' && t > 0.05) {
      // искра спички у фитиля перед тем, как пламя встанет
      px.set(73, 97, P.flame[1]); px.set(74, 96, P.flame[2]);
    }

    // Точки — в своих координатах рисунка (они же координаты поля).
    const toField = (q: XY): XY => {
      const y = scy + (q[1] - DC[1]) * SCALE;
      return [scx + (q[0] - DC[0]) * SCALE + shiftX(y), y + shiftY(y)];
    };
    const points: Record<string, XY> = { bird: [80, 70], flame: [fx, fy], candle: [72, 105] };
    for (const [k, q] of Object.entries(dragon.points)) points[k] = toField(q);
    return {
      px, anchor: HOME, eye: points.head, points, primitives: 0,
      groundShadow: { radius: 0, opacity: 0 }, planted: ['footL', 'footR'],
    };
  };
}
