// Жизнь-импровизация (режим `"mode": "improv"` в behavior.json). Тот же договор, что у createPetBehavior:
// sample() / advance(seconds) / event(name), строки {anim, frame, at, direction, elapsed, tick, form}.
//
// Чем отличается от питомца [владелец 08.12: «Никаких рамок нет… где же импровизация?»]:
// - нет цикла и доли ходьбы: после каждого действия «голова» сама выбирает следующее — по желаниям, памяти,
//   состоянию мира (облик, база позы) и случайным поводам; длина жизни не ограничена;
// - ходьба идёт со скоростью шага (лапы не скользят): позиция движется на длину шага за круг;
// - поворот — только на ходу, по дуге с ограниченным радиусом и скоростью (никаких разворотов на месте);
// - к месту действия лис подходит так, чтобы прийти нужным курсом; остановка — на фазе шага (0 или ½) и
//   короткими кадрами торможения; трогание — короткими кадрами разгона;
// - каждое действие начинается и кончается в базовой позе («стоит» или «спит»), поэтому стык любой пары чистый.
//
// Координаты: field — пиксели поля; мир лиса — (X, Z), где Z = y / depthScale (глубина без сжатия), скорость в мире.
export const improvFPS = 24;
const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const TAU = Math.PI * 2;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ticks = s => Math.round(s * improvFPS);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function validateImprov(data, animations) {
  const issues = [];
  const has = n => typeof n === 'string' && animations?.[n];
  if (!Number.isInteger(data.seed) || !Number.isInteger(data.previewSeconds) || data.previewSeconds < 30) issues.push('seed/previewSeconds');
  if (!Array.isArray(data.field) || !(data.depthScale > 0)) issues.push('field/depthScale');
  const w = data.walk;
  if (w?.lateral) {
    // ход вбок: шаг вправо (`clip`), его зеркало `l-` — влево; разворот на месте (`turn`, `l-turn`)
    if (!(w.speed > 0) || !(w.stride > 0) || !w.clip || !w.turn || !Array.isArray(data.wander)) issues.push('walk');
    else
      for (const form of Object.keys(w.clip))
        for (const n of [w.clip[form], 'l-' + w.clip[form], w.turn[form], 'l-' + w.turn[form]]) if (!has(n)) issues.push('missing walk clip ' + n);
  } else if (!w || !(w.speed > 0) || !(w.stride > 0) || !(w.radius > 0) || !Number.isInteger(w.headings) || !w.clip) issues.push('walk');
  else
    for (const form of Object.keys(w.clip))
      for (let h = 0; h < w.headings; h++) if (!has(w.clip[form] + h)) issues.push('missing walk clip ' + w.clip[form] + h);
  if (!Array.isArray(data.home) || !Number.isInteger(data.homeHeading)) issues.push('home');
  const acts = data.acts ?? {};
  if (!Object.keys(acts).length) issues.push('no acts');
  for (const [name, a] of Object.entries(acts)) {
    const clips = a.clips ? Object.values(a.clips) : [a.clip];
    if (!clips.length || !clips.every(has)) issues.push('act ' + name + ': unknown clip');
    if (!a.clips && !Number.isInteger(a.heading)) issues.push('act ' + name + ': heading');
    if (!['stand', 'sleep'].includes(a.from ?? 'stand') || !['stand', 'sleep'].includes(a.to ?? 'stand')) issues.push('act ' + name + ': base');
  }
  for (const [event, list] of Object.entries(data.events ?? {}))
    if (!Array.isArray(list) || !list.every(n => acts[n])) issues.push('event ' + event + ': unknown act');
  for (const [clip, spec] of Object.entries(animations ?? {})) {
    if (!spec || !(spec.seconds > 0)) issues.push('invalid duration ' + clip);
    const marks = spec?.interrupt;
    const end = ticks(spec?.seconds ?? 0) - 1;
    if (marks && (marks[0] !== 0 || marks.at(-1) !== end)) issues.push('invalid interrupt marks ' + clip);
  }
  return issues;
}

export function createImprovBehavior(config, animations, seed = config.seed) {
  const random = rng(seed);
  const [W, H] = config.field;
  const ds = config.depthScale;
  const walk = config.walk;
  const lateral = !!walk.lateral;
  const step = lateral ? Math.PI / 4 : Math.PI * 2 / walk.headings; // вбок: курс 2 — вправо, 6 — влево
  const dt = 1 / improvFPS;
  const clipLen = name => ticks(animations[name].seconds);
  const acts = config.acts;
  const names = Object.keys(acts);

  // ---- состояние героя
  const toWorld = ([x, y]) => [x, y / ds];
  const me = {
    pos: toWorld(config.home),
    th: lateral ? (config.homeHeading === 6 ? Math.PI : 0) : config.homeHeading * step,
    h: config.homeHeading,
    base: 'stand',
    form: 'f1',
  };
  const wants = Object.fromEntries(Object.keys(config.wants ?? {}).map(k => [k, config.wants[k].start ?? 0.3]));
  const memory = [];
  let queue = [], cursor = 0, absolute = 0, remainder = 0, pending;

  const atOf = pos => [pos[0] / W, (pos[1] * ds) / H];
  const dirName = th => DIRS[((Math.round(th / (Math.PI / 4)) % 8) + 8) % 8];
  const row = (anim, frame, pos, th) => ({
    anim, frame, at: atOf(pos), direction: dirName(th), elapsed: frame / improvFPS, form: me.form,
  });
  const walkClip = h => lateral ? (h === 6 ? 'l-' : '') + walk.clip[me.form] : walk.clip[me.form] + h;
  const headingOf = th => ((Math.round(th / step) % walk.headings) + walk.headings) % walk.headings;

  // ---- пол и препятствия
  const floor = config.floor; // многоугольник в пикселях поля
  const inside = ([X, Z]) => {
    const x = X, y = Z * ds;
    let inPoly = false;
    for (let i = 0, j = floor.length - 1; i < floor.length; j = i++) {
      const [xi, yi] = floor[i], [xj, yj] = floor[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inPoly = !inPoly;
    }
    return inPoly;
  };
  const obstacles = (config.obstacles ?? []).map(([x, y, r]) => [x, y / ds, r]);
  // края пола в мире: внутренняя нормаль каждой стороны (многоугольник выпуклый, обход любой)
  const fw = floor.map(([x, y]) => [x, y / ds]);
  const cx0 = fw.reduce((n, p) => n + p[0], 0) / fw.length, cz0 = fw.reduce((n, p) => n + p[1], 0) / fw.length;
  const edges = fw.map((a, i) => {
    const b = fw[(i + 1) % fw.length];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const l = Math.hypot(nx, nz);
    nx /= l; nz /= l;
    if ((cx0 - a[0]) * nx + (cz0 - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
    return [a, nx, nz];
  });
  const edgeDist = ([X, Z]) => Math.min(...edges.map(([a, nx, nz]) => (X - a[0]) * nx + (Z - a[1]) * nz));
  function repel([X, Z]) {
    let rx = 0, rz = 0;
    for (const [a, nx, nz] of edges) {
      const d = (X - a[0]) * nx + (Z - a[1]) * nz;
      if (d < 30) { const k = (30 - Math.max(-10, d)) / 30; rx += nx * k * 1.8; rz += nz * k * 1.8; }
    }
    for (const [ox, oz, r] of obstacles) {
      const dx = X - ox, dz = Z - oz, d = Math.hypot(dx, dz);
      const k = d < r + 26 ? (r + 26 - d) / 26 : 0;
      if (k > 0 && d > 1e-6) { rx += (dx / d) * k * 1.6; rz += (dz / d) * k * 1.6; }
    }
    return [rx, rz];
  }
  // свободная точка: внутри пола с запасом, не у препятствия; и точка подхода (за ней по курсу) тоже свободна
  const free = (P, margin = 18) => inside(P) && edgeDist(P) > margin &&
    !obstacles.some(([ox, oz, r]) => Math.hypot(P[0] - ox, P[1] - oz) < r + margin);
  const approach = (P, h) => [P[0] - Math.cos(h * step) * 44, P[1] - Math.sin(h * step) * 44];
  function randomSpot(headingFor) {
    for (let i = 0; i < 80; i++) {
      const [x0, y0, x1, y1] = config.wander;
      const x = x0 + random() * (x1 - x0), y = y0 + random() * (y1 - y0);
      const P = toWorld([x, y]);
      if (!free(P) || !free(approach(P, headingFor(P)), 6)) continue;
      if (Math.hypot(P[0] - me.pos[0], P[1] - me.pos[1]) < 50) continue;
      return P;
    }
    return toWorld(config.home);
  }

  // ---- путь Дубинса: дуга → прямая → дуга (или три дуги) с радиусом не меньше заданного, кратчайший из шести
  function dubins(p0, th0, p1, th1, R) {
    const mod = a => ((a % TAU) + TAU) % TAU;
    const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const d = Math.hypot(dx, dz) / R, theta = mod(Math.atan2(dz, dx));
    const a = mod(th0 - theta), b = mod(th1 - theta);
    const sa = Math.sin(a), sb = Math.sin(b), ca = Math.cos(a), cb = Math.cos(b), cab = Math.cos(a - b);
    const words = [];
    let p2 = 2 + d * d - 2 * cab + 2 * d * (sa - sb);
    if (p2 >= 0) { const t1 = Math.atan2(cb - ca, d + sa - sb); words.push(['LSL', mod(-a + t1), Math.sqrt(p2), mod(b - t1)]); }
    p2 = 2 + d * d - 2 * cab + 2 * d * (sb - sa);
    if (p2 >= 0) { const t1 = Math.atan2(ca - cb, d - sa + sb); words.push(['RSR', mod(a - t1), Math.sqrt(p2), mod(-b + t1)]); }
    p2 = -2 + d * d + 2 * cab + 2 * d * (sa + sb);
    if (p2 >= 0) { const p = Math.sqrt(p2), t2 = Math.atan2(-ca - cb, d + sa + sb) - Math.atan2(-2, p); words.push(['LSR', mod(-a + t2), p, mod(-b + t2)]); }
    p2 = d * d - 2 + 2 * cab - 2 * d * (sa + sb);
    if (p2 >= 0) { const p = Math.sqrt(p2), t2 = Math.atan2(ca + cb, d - sa - sb) - Math.atan2(2, p); words.push(['RSL', mod(a - t2), p, mod(b - t2)]); }
    let tmp = (6 - d * d + 2 * cab + 2 * d * (sa - sb)) / 8;
    if (Math.abs(tmp) <= 1) { const p = mod(TAU - Math.acos(tmp)); const t = mod(a - Math.atan2(ca - cb, d - sa + sb) + p / 2); words.push(['RLR', t, p, mod(a - b - t + p)]); }
    tmp = (6 - d * d + 2 * cab + 2 * d * (sb - sa)) / 8;
    if (Math.abs(tmp) <= 1) { const p = mod(TAU - Math.acos(tmp)); const t = mod(-a - Math.atan2(ca - cb, d + sa - sb) + p / 2); words.push(['LRL', t, p, mod(b - a - t + p)]); }
    return words.map(([kind, t, p, q]) => ({ kind, segs: [t * R, p * R, q * R], R, length: (t + p + q) * R, p0, th0 }));
  }
  // точка пути на длине s: позиция и курс
  function along(path, s) {
    let [X, Z] = path.p0, th = path.th0;
    for (let i = 0; i < 3; i++) {
      const len = Math.min(s, path.segs[i]);
      const k = path.kind[i], R = path.R;
      if (k === 'S') { X += Math.cos(th) * len; Z += Math.sin(th) * len; }
      else {
        const sg = k === 'L' ? 1 : -1, phi = (len / R) * sg;
        const cx = X - Math.sin(th) * R * sg, cz = Z + Math.cos(th) * R * sg;
        th += phi;
        X = cx + Math.sin(th) * R * sg; Z = cz - Math.cos(th) * R * sg;
      }
      s -= len;
      if (s <= 1e-9) break;
    }
    return [X, Z, th];
  }
  const chain = parts => ({ parts, length: parts.reduce((n, p) => n + p.length, 0) });
  function chainAt(c, s) {
    for (const p of c.parts) { if (s <= p.length) return along(p, s); s -= p.length; }
    const last = c.parts.at(-1);
    return along(last, last.length);
  }
  function chainOk(c) {
    const L = c.length;
    for (let s = 12; s < L - 12; s += 4) {
      const [X, Z] = chainAt(c, s);
      if (!free([X, Z], 4)) return false;
    }
    return true;
  }
  // путь к цели нужным курсом: кратчайший Дубинс без препятствий; иначе — через свободную промежуточную точку
  function planPath(target, thT) {
    const R = walk.radius;
    const direct = dubins(me.pos, me.th, target, thT, R).map(p => chain([p])).sort((a, b) => a.length - b.length);
    const okDirect = direct.find(chainOk);
    if (okDirect && okDirect.length < direct[0].length * 1.8 + 40) return okDirect;
    let best = okDirect;
    for (let i = 0; i < 24; i++) {
      const Wp = randomSpot(() => 0);
      const thW = Math.atan2(target[1] - Wp[1], target[0] - Wp[0]);
      const a = dubins(me.pos, me.th, Wp, thW, R).sort((x, y) => x.length - y.length);
      const b = dubins(Wp, thW, target, thT, R).sort((x, y) => x.length - y.length);
      for (const pa of a.slice(0, 2)) for (const pb of b.slice(0, 2)) {
        const c = chain([pa, pb]);
        if ((!best || c.length < best.length) && chainOk(c)) best = c;
      }
    }
    return best ?? direct[0];
  }

  // ---- ходьба: по пути со скоростью шага; число полушагов целое — остановка приходится ровно на фазу 0 или ½
  function walkTo(target, hT, rows) {
    const v0 = walk.speed;
    const thT = hT == null ? Math.atan2(target[1] - me.pos[1], target[0] - me.pos[0]) : hT * step;
    const path = planPath(target, thT);
    const half = walk.stride / 2;
    let scale = 1, N = 1;
    for (let it = 0; it < 3; it++) {
      const cruise = path.length - 4 * v0 * scale * dt;
      N = Math.max(1, Math.round(cruise / half));
      scale = clamp(cruise / (N * half), 0.7, 1.35);
    }
    const v = v0 * scale;
    const ease = [0.2, 0.4, 0.6, 0.8];
    let s = 0;
    // разгон: кадры трогания в курсе, с которого лис стоял
    for (let k = 0; k < 4; k++) {
      s += v * ease[k] * dt;
      const [X, Z, th] = chainAt(path, s);
      rows.push(row(walkClip(me.h), walk.start + k, [X, Z], th));
    }
    const cruiseEnd = path.length - 2 * v * dt;
    const cruiseLen = cruiseEnd - s;
    const sStart = s;
    // шаг: фаза растёт ровно на N полушагов на отрезке; число кадров — по скорости
    const frames = Math.max(1, Math.round(cruiseLen / (v * dt)));
    for (let k = 1; k <= frames; k++) {
      const u = k / frames;
      s = sStart + cruiseLen * u;
      const ph = (N / 2) * u;
      const [X, Z, th] = chainAt(path, s);
      const fr = Math.round((ph % 1) * walk.cycle * 1e6) / 1e6;
      rows.push(row(walkClip(headingOf(th)), Math.floor(fr) % walk.cycle, [X, Z], th));
    }
    // торможение: с фазы 0 (чётное число полушагов) или ½ — уже курсом цели
    const hFinal = hT ?? headingOf(thT);
    for (let k = 0; k < 4; k++) {
      s += v * ease[3 - k] * dt;
      const [X, Z, th] = chainAt(path, Math.min(path.length, s));
      rows.push(row(walkClip(headingOf(th)), (N % 2 ? walk.haltB : walk.haltA) + k, [X, Z], th));
    }
    rows.at(-1).anim = walkClip(hFinal);
    me.pos = [...target]; me.th = hFinal * step; me.h = hFinal;
  }

  // ---- ход вбок (опция `walk.lateral`): крупный герой в профиль ходит вдоль стола влево-вправо, по прямой; чтобы
  // пойти в другую сторону, сначала разворачивается на месте клипом `turn` (вправо → влево; `l-turn` — обратно)
  function turnRows(rows) {
    const clip = (me.h === 6 ? 'l-' : '') + walk.turn[me.form];
    const n = clipLen(clip);
    for (let i = 0; i < n; i++) rows.push(row(clip, i, me.pos, me.th));
    me.h = me.h === 6 ? 2 : 6;
    me.th = me.h === 6 ? Math.PI : 0;
  }
  function lateralSpot() {
    const [x0, y0, x1, y1] = config.wander;
    for (let i = 0; i < 60; i++) {
      const P = toWorld([x0 + random() * (x1 - x0), y0 + random() * (y1 - y0)]);
      if (Math.abs(P[0] - me.pos[0]) >= 30) return P;
    }
    return toWorld(config.home);
  }
  function walkLateral(target, hT, rows) {
    const dx = target[0] - me.pos[0];
    if (Math.abs(dx) >= 6) {
      const hWalk = dx > 0 ? 2 : 6;
      if (hWalk !== me.h) turnRows(rows);
      const p0 = me.pos, L = Math.hypot(target[0] - p0[0], target[1] - p0[1]);
      const at = s => [p0[0] + ((target[0] - p0[0]) * s) / L, p0[1] + ((target[1] - p0[1]) * s) / L];
      const v0 = walk.speed, half = walk.stride / 2;
      let scale = 1, N = 1;
      for (let it = 0; it < 3; it++) {
        const cruise = L - 4 * v0 * scale * dt;
        N = Math.max(1, Math.round(cruise / half));
        scale = clamp(cruise / (N * half), 0.7, 1.35);
      }
      const v = v0 * scale, ease = [0.2, 0.4, 0.6, 0.8];
      let s = 0;
      for (let k = 0; k < 4; k++) { s += v * ease[k] * dt; rows.push(row(walkClip(me.h), walk.start + k, at(Math.min(s, L)), me.th)); }
      const sStart = s, cruiseLen = Math.max(0, L - 2 * v * dt - s);
      const frames = Math.max(1, Math.round(cruiseLen / (v * dt)));
      for (let k = 1; k <= frames; k++) {
        const u = k / frames;
        const fr = Math.round((((N / 2) * u) % 1) * walk.cycle * 1e6) / 1e6;
        rows.push(row(walkClip(me.h), Math.floor(fr) % walk.cycle, at(sStart + cruiseLen * u), me.th));
      }
      s = sStart + cruiseLen;
      const rest = L - s, w = [0.4, 0.3, 0.2, 0.1];
      for (let k = 0; k < 4; k++) { s += rest * w[k]; rows.push(row(walkClip(me.h), (N % 2 ? walk.haltB : walk.haltA) + k, at(Math.min(L, s)), me.th)); }
      me.pos = [...target];
    }
    if (hT != null && hT !== me.h) turnRows(rows);
  }

  // ---- выбор действия
  const formOk = a => (a.form ?? 'f1') === me.form || a.form === 'any';
  const baseOk = a => (a.from ?? 'stand') === me.base;
  function score(name) {
    const a = acts[name];
    if (!formOk(a) || !baseOk(a) || a.eventOnly) return 0;
    if (a.after && memory[0] !== a.after) return 0;
    // порог: действие возможно, только когда желание созрело (превращение — не чаще, чем накопится тяга)
    if (a.need != null && (wants[a.want] ?? 0) < a.need) return 0;
    let s = a.weight ?? 1;
    const want = a.want ? wants[a.want] ?? 0 : 0.3;
    s *= 0.15 + want;
    if (memory[0] === name && !a.again) s *= 0.15;
    else if (memory.slice(0, 3).includes(name)) s *= 0.5;
    if (a.place) {
      const P = toWorld(a.place);
      s /= 1 + Math.hypot(P[0] - me.pos[0], P[1] - me.pos[1]) / 400;
    }
    return s;
  }
  function choose() {
    const options = names.map(n => [n, score(n)]).filter(([, s]) => s > 0);
    let pick = random() * options.reduce((n, [, s]) => n + s, 0);
    for (const [n, s] of options) { pick -= s; if (pick < 0) return n; }
    return options.at(-1)?.[0] ?? 'idle';
  }
  function grow(seconds) {
    for (const [k, spec] of Object.entries(config.wants ?? {})) {
      const rate = spec.rate?.[me.form] ?? 0;
      wants[k] = clamp(wants[k] + rate * seconds, 0, 1);
    }
  }

  function perform(name, rows) {
    const a = acts[name];
    // куда идти: к месту действия нужным курсом; бытовое — нужным курсом покоя, иногда сначала побродить
    if (lateral && a.place) {
      walkLateral(toWorld(a.place), a.heading, rows);
    } else if (lateral && me.base === 'stand') {
      const headings = a.clips ? Object.keys(a.clips).map(Number) : [a.heading];
      if (random() < (a.roam ?? 0.45)) walkLateral(lateralSpot(), null, rows);
      if (!headings.includes(me.h)) turnRows(rows);
    } else if (a.place) {
      const P = toWorld(a.place);
      if (Math.hypot(P[0] - me.pos[0], P[1] - me.pos[1]) > 2 || me.h !== a.heading) walkTo(P, a.heading, rows);
    } else if (me.base === 'stand') {
      const headings = Object.keys(a.clips).map(Number);
      const roam = random() < (a.roam ?? 0.45);
      if (roam || !headings.includes(me.h)) {
        // курс покоя — тот, что смотрит внутрь стола (к середине), чтобы не упираться мордой в раму
        const pickH = P => headings.length > 1 ? (P[0] < W / 2 ? Math.min(...headings) : Math.max(...headings)) : headings[0];
        const P = roam ? randomSpot(pickH) : nudgeSpot(pickH);
        walkTo(P, pickH(P), rows);
      }
    }
    const clip = a.clips ? a.clips[me.h] : a.clip;
    const count = clipLen(clip);
    const loops = a.repeat ? a.repeat[0] + Math.floor(random() * (a.repeat[1] - a.repeat[0] + 1)) : 1;
    const [mx, my] = a.move ?? [0, 0];
    const start = me.pos;
    for (let l = 0; l < loops; l++)
      for (let i = 0; i < count; i++) {
        const frame = a.reverse ? count - 1 - i : i;
        rows.push(row(clip, frame, start, me.th));
        if (a.formTo && l === loops - 1 && i === count - 1) rows.at(-1).form = a.formTo;
      }
    me.pos = [start[0] + mx, start[1] + my / ds];
    if (a.headingTo != null) { me.h = a.headingTo; me.th = lateral ? (me.h === 6 ? Math.PI : 0) : me.h * step; }
    me.base = a.to ?? 'stand';
    if (a.formTo) me.form = a.formTo;
    if (a.want) wants[a.want] *= a.satisfy ?? 0.15;
    for (const [k, v] of Object.entries(a.feeds ?? {})) wants[k] = clamp((wants[k] ?? 0) + v, 0, 1);
    memory.unshift(name);
    memory.length = Math.min(memory.length, 6);
  }
  // короткий переход на месте: шагнуть по дуге к соседней точке, чтобы встать курсом покоя
  function nudgeSpot(headingFor) {
    for (let i = 0; i < 60; i++) {
      const a = random() * TAU, d = 55 + random() * 45;
      const P = [me.pos[0] + Math.cos(a) * d, me.pos[1] + Math.sin(a) * d];
      if (free(P) && free(approach(P, headingFor(P)), 6)) return P;
    }
    return randomSpot(headingFor);
  }

  function plan() {
    const rows = [];
    let name;
    if (pending) {
      const list = (config.events?.[pending] ?? []).filter(n => formOk(acts[n]) && baseOk(acts[n]));
      name = list[0];
      pending = undefined;
    }
    name ??= choose();
    perform(name, rows);
    grow(rows.length / improvFPS);
    return rows;
  }

  queue = plan();
  function step1() {
    absolute++;
    if (++cursor >= queue.length) { cursor = 0; queue = plan(); }
  }
  function sample() {
    const r = queue[cursor];
    return { ...r, at: [...r.at], tick: absolute };
  }
  return {
    sample,
    advance(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) throw Error('Invalid pet clock advance');
      remainder += seconds * improvFPS;
      const frames = Math.floor(remainder + 1e-8);
      remainder -= frames;
      for (let i = 0; i < frames; i++) step1();
      return sample();
    },
    event(name) {
      if (!config.events?.[name]) return false;
      pending = name;
      // ответ на зов — сразу после текущего действия (ходьба и клип доигрываются до базовой позы)
      return true;
    },
    /** Для студии: внутреннее состояние (желания, память, облик). */
    debug: () => ({ wants: { ...wants }, memory: [...memory], ...me }),
  };
}
