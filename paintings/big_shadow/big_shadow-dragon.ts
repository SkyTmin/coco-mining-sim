// Тень-дракон: силуэт из бумажных деталей, как у Лотте Райнигер — голова с раскрытой пастью и зубами, рога, шея
// буквой S, гребень, крыло-веер с прожилками-прорезями (сквозь них видна стена), хвост завитком, две лапы.
// Координаты свои (около 0…110 × −6…68), в поле их переводит big_shadow-skin.ts. Поза меняет детали:
// head — голова и шея опускаются (рад), reach — шея тянется, jaw — пасть, wing — крыло расправлено (+) или
// сложено (−), tail — хвост закручен сильнее, breathe — грудь, eye — глаз открыт (1) / закрыт (0), lean — корпус
// откидывается назад (+) от лап. Лапы стоят: тень привязана к основанию.
export type XY = [number, number];
export interface DragonPose {
  head: number; reach: number; jaw: number; wing: number; tail: number; breathe: number; eye: number; lean: number;
}

const rot = ([x, y]: XY, [cx, cy]: XY, a: number, k = 1): XY => {
  const dx = (x - cx) * k, dy = (y - cy) * k, c = Math.cos(a), s = Math.sin(a);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
};
const segDist = (px: number, py: number, [ax, ay]: XY, [bx, by]: XY) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return [Math.hypot(px - ax - t * dx, py - ay - t * dy), t] as const;
};
const inPoly = (x: number, y: number, P: XY[]) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
};
type Stroke = { pts: XY[]; r: [number, number] };
const inStroke = (x: number, y: number, s: Stroke) => {
  for (let i = 0; i < s.pts.length - 1; i++) {
    const [d, t] = segDist(x, y, s.pts[i], s.pts[i + 1]);
    if (d <= s.r[0] + (s.r[1] - s.r[0]) * ((i + t) / (s.pts.length - 1))) return true;
  }
  return false;
};

// ---- детали в покое ----
const NECK: XY[] = [[60, 46], [50, 43], [42, 37], [37, 29], [35, 21], [32, 16]];
const TAIL: XY[] = [[60, 46], [72, 52], [86, 55], [100, 52], [108, 44], [106, 35], [99, 33], [96, 38]];
const TAILTIP: XY[] = [[96, 38], [90, 34], [92, 41]];
const UPPER: XY[] = [[37, 18], [36, 14], [30, 9], [20, 9], [10, 11], [2, 14], [0, 17], [3, 17], [4, 19], [5, 17], [8, 17],
  [9, 19], [10, 17], [14, 17], [22, 18], [32, 19]];
const JAW: XY[] = [[33, 18], [22, 18], [14, 18], [12, 21], [9, 21], [8, 20], [7, 22], [4, 23], [2, 25], [10, 26], [20, 24], [30, 23], [37, 21]];
const HORNS: Stroke[] = [{ pts: [[30, 11], [38, 5], [46, 4], [50, 7]], r: [1.8, 0.4] }, { pts: [[26, 10], [30, 3], [28, -2]], r: [1.4, 0.4] }];
const EYE: XY = [21, 12.5];
const SPIKES: XY[] = [[38, 26], [42, 33], [48, 38]];
const LEGS: Stroke[] = [
  { pts: [[48, 44], [45, 52], [41, 58]], r: [2.8, 1.6] }, { pts: [[66, 50], [69, 57], [66, 63]], r: [3.2, 1.8] },
  { pts: [[41, 58], [37, 61]], r: [0.8, 0.5] }, { pts: [[41, 58], [41, 62]], r: [0.8, 0.5] }, { pts: [[41, 58], [44, 61]], r: [0.8, 0.5] },
  { pts: [[66, 63], [62, 65]], r: [0.8, 0.5] }, { pts: [[66, 63], [66, 67]], r: [0.8, 0.5] }, { pts: [[66, 63], [70, 66]], r: [0.8, 0.5] },
];
const SHOULDER: XY = [50, 36];
const TIPS: XY[] = [[58, -4], [78, -6], [96, 4], [104, 22]];
/** Шарнир шеи, челюсти, хвоста, корпуса. */
const NECK_PIVOT: XY = [46, 40], JAW_HINGE: XY = [34, 20], TAIL_PIVOT: XY = [66, 50], BASE: XY = [55, 62];

/** Деталь, собранная в позу: всё в своих координатах дракона. */
export interface Built {
  neck: Stroke; tail: Stroke; tailTip: XY[]; upper: XY[]; jaw: XY[]; horns: Stroke[]; eye: XY; eyeOpen: number;
  spikes: XY[][]; wing: XY[]; ribs: [XY, XY][]; slits: [XY, XY][]; legs: Stroke[];
  points: Record<string, XY>;
}

export function build(p: DragonPose): Built {
  // Корпус откидывается вокруг лап; голова и шея гнутся плавно: чем дальше от шарнира, тем сильнее.
  const body = (q: XY) => rot(q, BASE, -p.lean * 0.12);
  const headBend = (q: XY): XY => {
    const w = Math.min(1, Math.hypot(q[0] - NECK_PIVOT[0], q[1] - NECK_PIVOT[1]) / 14);
    return body(rot(q, NECK_PIVOT, -p.head * w, 1 + p.reach * w));
  };
  const jawOpen = (q: XY) => headBend(rot(q, JAW_HINGE, -p.jaw * 0.42));
  const tailBend = (q: XY, i: number) => body(rot(q, TAIL_PIVOT, p.tail * 0.05 * i));
  const breathe = 1 + p.breathe * 0.07;
  const tipsAt = TIPS.map((t, i) => body(rot(t, SHOULDER, -p.wing * (0.2 + i * 0.05), 1 + p.wing * 0.1)));
  const sh = body(SHOULDER);
  // Перепонка: от плеча к концам рёбер, между ними провисшие фестоны.
  const wing: XY[] = [sh];
  for (let i = 0; i < tipsAt.length; i++) {
    wing.push(tipsAt[i]);
    if (i < tipsAt.length - 1) {
      const [ax, ay] = tipsAt[i], [bx, by] = tipsAt[i + 1];
      for (let k = 1; k < 8; k++) {
        const u = k / 8, sag = Math.sin(u * Math.PI) * (0.36 - p.wing * 0.06);
        const mx = ax + (bx - ax) * u, my = ay + (by - ay) * u;
        wing.push([mx + (sh[0] - mx) * sag, my + (sh[1] - my) * sag]);
      }
    }
  }
  wing.push(body([64, 40]));
  const slits: [XY, XY][] = [];
  for (let i = 0; i < tipsAt.length - 1; i++)
    for (const w of [0.33, 0.66]) {
      const tx = tipsAt[i][0] + (tipsAt[i + 1][0] - tipsAt[i][0]) * w, ty = tipsAt[i][1] + (tipsAt[i + 1][1] - tipsAt[i][1]) * w;
      slits.push([[sh[0] + (tx - sh[0]) * 0.3, sh[1] + (ty - sh[1]) * 0.3], [sh[0] + (tx - sh[0]) * 0.68, sh[1] + (ty - sh[1]) * 0.68]]);
    }
  const neckPts = NECK.map((q, i) => (i < 2 ? body(q) : headBend(q)));
  const upper = UPPER.map(headBend), jaw = JAW.map(jawOpen);
  const tailPts = TAIL.map(tailBend);
  const tailTip = TAILTIP.map((q) => tailBend(q, TAIL.length - 1));
  return {
    neck: { pts: neckPts, r: [7.5 * breathe, 3.6] },
    tail: { pts: tailPts, r: [6.5 * breathe, 1] },
    tailTip, upper, jaw,
    horns: HORNS.map((h) => ({ pts: h.pts.map(headBend), r: h.r })),
    eye: headBend(EYE), eyeOpen: p.eye,
    spikes: SPIKES.map((s, i) => {
      const f = i < 2 ? headBend : body;
      return [f([s[0] - 3, s[1] + 1]), f([s[0] + 4, s[1] - 7]), f([s[0] + 3, s[1] + 2])];
    }),
    wing, ribs: tipsAt.map((t) => [sh, t] as [XY, XY]), slits, legs: LEGS,
    points: {
      head: headBend([20, 14]), jaw: jawOpen([4, 24]), horn: headBend([46, 4]), chest: body([52, 42]),
      wingTip: tipsAt[1], tailTip: tailTip[1], footL: [41, 60], footR: [66, 65],
    },
  };
}

/** 0 — свет, 1 — тень, 2 — прорезь (свет сквозь тень). */
export function sample(b: Built, x: number, y: number): 0 | 1 | 2 {
  const [ex, ey] = b.eye;
  if (b.eyeOpen > 0.15 && Math.hypot(x - ex, (y - ey) * (1.6 / Math.max(0.25, b.eyeOpen))) < 1.6) return 2;
  if (inPoly(x, y, b.upper) || inPoly(x, y, b.jaw) || inPoly(x, y, b.tailTip)) return 1;
  for (const s of b.spikes) if (inPoly(x, y, s)) return 1;
  if (inStroke(x, y, b.neck) || inStroke(x, y, b.tail) || b.horns.some((h) => inStroke(x, y, h)) || b.legs.some((l) => inStroke(x, y, l)))
    return 1;
  if (inPoly(x, y, b.wing)) {
    if (b.ribs.some(([a, c]) => segDist(x, y, a, c)[0] < 1.1)) return 1;
    if (b.slits.some(([a, c]) => segDist(x, y, a, c)[0] < 0.75)) return 2;
    return 1;
  }
  return 0;
}
