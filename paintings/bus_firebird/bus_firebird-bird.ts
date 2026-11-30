// Жар-птица в плитках мозаики (координаты плиток, 0…36 × 0…22): тело и шея, голова с хохолком из трёх перьев,
// крыло веером вверх, три длинных пера хвоста уходят влево и закручиваются, на концах — глазки (как у павлина).
// Плитка берёт цвет того, что лежит в её центре; поза меняет кривые, и плитки переворачиваются (bus_firebird-skin.ts). Ключи: R тело, r брюшко, Y перо, y светлое перо, O хвост, W белое, B глазок,
// K чёрное (глаз, лапы), T билетик, t полоска билетика, '.' фон.
export type P2 = [number, number];
export interface BirdPose {
  head: number; preen: number; wing: number; tail: number; sway: number; crest: number; blink: number; breathe: number;
  ticket: number;
}

const bez = (a: P2, c: P2, b: P2, t: number): P2 => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
/** Кривая заранее разбита на точки: поиск ближайшей — по ним. */
type Curve = { pts: P2[]; r0: number; r1: number };
const curve = (a: P2, c: P2, b: P2, r0: number, r1: number): Curve => ({ pts: Array.from({ length: 33 }, (_, k) => bez(a, c, b, k / 32)), r0, r1 });
function near(u: number, v: number, cv: Curve) {
  let best = 1e9, bt = 0;
  for (let k = 0; k < cv.pts.length; k++) {
    const d = Math.hypot(u - cv.pts[k][0], v - cv.pts[k][1]);
    if (d < best) { best = d; bt = k / (cv.pts.length - 1); }
  }
  return { d: best, t: bt, r: cv.r0 + (cv.r1 - cv.r0) * bt };
}
const rot = ([x, y]: P2, [cx, cy]: P2, a: number, k = 1): P2 => {
  const dx = (x - cx) * k, dy = (y - cy) * k, c = Math.cos(a), s = Math.sin(a);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
};

const NECK_BASE: P2 = [25, 12], WING_ROOT: P2 = [23, 11.5];
const TAIL0: [P2, P2, P2][] = [[[19, 13], [8, 12], [5, 4]], [[19, 14.5], [9, 17], [3, 11]], [[19.5, 15.5], [13, 22], [6, 19.5]]];
const WING0: [number, number, string][] = [[16, 3, 'Y'], [20, 1.5, 'y'], [24.5, 3, 'Y']];
const CREST0: P2[] = [[29, 0.8], [31, 0.2], [33, 1.2]];

export interface BirdShape {
  head: P2; eye: P2; beak: P2; beakDir: number; neck: Curve; crest: { tip: P2; stem: Curve }[];
  wing: { cv: Curve; key: string }[]; body: P2; bodyR: P2; tail: { cv: Curve; eye: P2 }[]; blink: number; ticket: number;
}

export function shape(p: BirdPose): BirdShape {
  // Голова: поворот к дороге (head, вниз-вправо) или к крылу (preen, назад-вверх, ближе к телу).
  const headMove = (q: P2) => rot(q, NECK_BASE, p.head * 0.55 - p.preen * 1.45, 1 - p.preen * 0.36);
  const head = headMove([30.8, 6.3]);
  const crestUp = p.crest * 0.9;
  const crest = CREST0.map((tip) => {
    const t = headMove([tip[0], tip[1] - crestUp]), base = headMove([31, 4]);
    return { tip: t, stem: curve(base, [(base[0] + t[0]) / 2, (base[1] + t[1]) / 2 - 0.6], t, 0.45, 0.45) };
  });
  const neckEnd = headMove([30, 7]);
  const wing = WING0.map(([tx, ty, key], i) => {
    const spread = (i - 1) * p.wing * 0.22 - (p.wing < 0 ? p.wing * 0.9 : 0);
    const tip = rot([tx, ty], WING_ROOT, spread, 1 + p.wing * 0.14);
    const mid: P2 = [(WING_ROOT[0] + tip[0]) / 2 + 1, (WING_ROOT[1] + tip[1]) / 2 + 1];
    return { cv: curve(WING_ROOT, mid, tip, 1.6, 0.9), key };
  });
  const tail = TAIL0.map(([a, c, b], k) => {
    const out = Math.hypot(b[0] - a[0], b[1] - a[1]), dir: P2 = [(b[0] - a[0]) / out, (b[1] - a[1]) / out];
    const end = rot([b[0] + dir[0] * p.tail * 1.6, b[1] + dir[1] * p.tail * 1.6 + (k - 1) * p.tail], a, p.sway * 0.05 * (k + 1));
    const ctl = rot(c, a, p.sway * 0.03 * (k + 1));
    return { cv: curve(a, ctl, end, 1.35, 0.8), eye: [end[0] + 0.5, end[1] - 0.5] as P2 };
  });
  return {
    head, eye: headMove([31.2, 6]), beak: headMove([34, 6.6]), beakDir: p.head * 0.55 - p.preen * 1.45,
    neck: curve(NECK_BASE, [29.5, 11], neckEnd, 1.9, 1.3), crest, wing,
    body: [23, 13.6], bodyR: [5.2 * (1 + p.breathe * 0.06), 2.9 * (1 + p.breathe * 0.08)], tail, blink: p.blink, ticket: p.ticket,
  };
}

export function keyAt(s: BirdShape, u: number, v: number): string {
  // билетик в клюве: две плитки, белая с красной полоской
  if (s.ticket > 0.5) {
    const tx = s.beak[0] + 1.4 * Math.cos(s.beakDir), ty = s.beak[1] + 1.4 * Math.sin(s.beakDir) + 0.6;
    if (Math.abs(u - tx) < 1.1 && Math.abs(v - ty) < 0.6) return u - tx > 0.2 ? 't' : 'T';
  }
  if (Math.hypot(u - s.eye[0], v - s.eye[1]) < 0.6) return s.blink > 0.5 ? 'R' : 'K';
  {
    const dx = u - s.beak[0], dy = v - s.beak[1], c = Math.cos(-s.beakDir), sn = Math.sin(-s.beakDir);
    const lx = dx * c - dy * sn + 1.4, ly = dx * sn + dy * c;
    if (lx > 0 && lx < 2.8 && Math.abs(ly) < 0.75 - lx * 0.15) return 'W';
  }
  for (const c of s.crest) {
    if (Math.hypot(u - c.tip[0], v - c.tip[1]) < 0.8) return 'Y';
    const q = near(u, v, c.stem); if (q.d < q.r) return 'y';
  }
  if (Math.hypot((u - s.head[0]) / 2.6, (v - s.head[1]) / 2.2) < 1) return 'R';
  { const q = near(u, v, s.neck); if (q.d < q.r) return 'R'; }
  for (const w of s.wing) { const q = near(u, v, w.cv); if (q.d < q.r) return q.d < 0.5 ? 'y' : w.key; }
  if (Math.hypot((u - s.body[0]) / s.bodyR[0], (v - s.body[1]) / s.bodyR[1]) < 1) return v - s.body[1] > 1.2 ? 'r' : 'R';
  for (const [x0, x1] of [[22, 21.5], [25, 25.5]]) if (Math.abs(u - x0 - ((v - 16) * (x1 - x0)) / 4) < 0.55 && v > 16 && v < 20) return 'K';
  if (v > 19.4 && v < 20.4 && ((u > 20 && u < 23) || (u > 24 && u < 27))) return 'K';
  for (const t of s.tail) {
    const d = Math.hypot(u - t.eye[0], v - t.eye[1]);
    if (d < 0.75) return 'B';
    if (d < 1.6) return 'W';
    if (d < 2.3) return 'O';
    const q = near(u, v, t.cv);
    if (q.d < q.r) return q.d < 0.45 && q.t > 0.15 ? 'Y' : 'O';
  }
  return '.';
}
