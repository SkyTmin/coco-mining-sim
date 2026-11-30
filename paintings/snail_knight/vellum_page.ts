// «Улитка в доспехах»: раскрытая страница рукописи XIII века. Пергамент, тринадцать строк готического письма
// (текстура: «минимы» — штрихи с ромбиком наверху), каждая пятая строка начинается киноварью. Буквица «D» на
// сусальном золоте, в ней дремлет монах-переписчик. По полям лоза с золотыми и зелёными листьями, внизу — полоса
// «бас-де-паж» (нижнее поле, где в рукописях рисовали шутки): по ней ползает герой.
// Текст зачарован, как зачарованная вещь в Майнкрафте: по буквам наискосок (сверху-слева вниз-вправо) ползёт
// узкая фиолетовая полоса блеска из волокон разной яркости, за ней вторая, тоньше и повёрнута на 10°.
// В игре блеск — картинка с косыми полосами, которую сдвигают по двум осям сразу (по X медленно, по Y быстрее) и
// поворачивают на 10° (RTX Remix, перенос ванильного кода: проходы 110 000 и 30 000 единиц). Здесь оба слоя
// укладываются в 3 секунды сцены, петля без шва.
// Три облика — три настоящие традиции: лазурит и золото на светлом пергаменте; пурпурный кодекс (пергамент,
// крашенный пурпуром, письмо золотом, как Codex Argenteus); чёрный часослов (чернёный пергамент, как часослов
// Галеаццо Марии Сфорцы). Здесь только страница; улитка, рыцарь, руны и перо — у героя (snail_knight-skin.ts).
import { hx, mixc, type RGBA } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';

export interface PagePalette {
  name: string; page: RGBA[]; ink: RGBA; rubric: RGBA; text: RGBA; glint: RGBA; blue: RGBA[]; red: RGBA[]; gold: RGBA[];
  green: RGBA[]; skin: RGBA[]; steel: RGBA[]; fur: RGBA[]; slime: RGBA; wet: RGBA;
}
const pal = (o: Record<string, string | string[]> & { name: string }): PagePalette => {
  const out: Record<string, unknown> = { name: o.name };
  for (const [k, v] of Object.entries(o)) if (k !== 'name') out[k] = Array.isArray(v) ? v.map((c) => hx(c)) : hx(v as string);
  return out as unknown as PagePalette;
};
// Рампы — от тени к свету. gold: [тень, тело, свет, блик]; steel: [тень, тело, свет, блик].
export const PALETTES = {
  lapis: pal({ name: 'Лазурит и золото', page: ['#f6ead0', '#ecdcb8', '#d9c296', '#b89a6a'], ink: '#2a1a12', rubric: '#c8362a',
    text: '#2a1a12', glint: '#9a3cff', blue: ['#142a78', '#1d3a96', '#2a52c4', '#6f93e8'], red: ['#6e1c14', '#9c2a1e', '#d8402a', '#f07a5a'],
    gold: ['#7a5212', '#a8761e', '#e2b03a', '#ffe58a', '#fffbe0'], green: ['#1f4a34', '#2f6a4a', '#3f8f6a', '#8cc49a'],
    skin: ['#4f5c2c', '#7a8a4a', '#a8b56a', '#d8dc9a', '#f2f4d0'], steel: ['#3a4254', '#5a6478', '#9aa4b8', '#e2e8f2', '#ffffff'],
    fur: ['#5e4430', '#8a6a4a', '#c8a47a', '#f0dcc0'], slime: '#cfe0e8', wet: '#000000' }),
  purple: pal({ name: 'Пурпурный кодекс', page: ['#5a2160', '#4a1a50', '#3a1240', '#26092a'], ink: '#140612', rubric: '#e6e2ef',
    text: '#f2c94c', glint: '#ff7af0', blue: ['#0a4a4a', '#0f6a6a', '#1aa39a', '#7fe0d0'], red: ['#7a1a3a', '#b8325a', '#e2507a', '#ff9ab8'],
    gold: ['#7a5412', '#a87a1e', '#f2c94c', '#ffe9a0', '#fffbe8'], green: ['#105030', '#1f7a4a', '#2fae6a', '#a0ecb8'],
    skin: ['#5a4a70', '#8a7aa0', '#b8a8cc', '#e8dcf4', '#fbf6ff'], steel: ['#4a4a5a', '#7a7a8a', '#c0c4d2', '#eef0f8', '#ffffff'],
    fur: ['#6e5262', '#a8889a', '#d8bcc8', '#fff0f4'], slime: '#e8c8f0', wet: '#2a0a2a' }),
  black: pal({ name: 'Чёрный часослов', page: ['#1c1b22', '#16151b', '#101015', '#08080b'], ink: '#000000', rubric: '#ff6a5a',
    text: '#c9ccd6', glint: '#b060ff', blue: ['#102a78', '#1d4ab8', '#3a78ff', '#a0c0ff'], red: ['#6e1024', '#b81e3a', '#ff3a5a', '#ff9aa8'],
    gold: ['#6a4608', '#9a6a12', '#e8b02a', '#ffe070', '#fff8d0'], green: ['#064a36', '#0f7a5a', '#1fc08a', '#9affd8'],
    skin: ['#2f5448', '#5a8a7a', '#8ac0aa', '#c8f0e0', '#f0fff8'], steel: ['#3e4250', '#6a7080', '#b0b8c8', '#e6ecf8', '#ffffff'],
    fur: ['#4a3e48', '#7a6a78', '#b8a8b4', '#ece0e8'], slime: '#a8b4d8', wet: '#ffffff' }),
};
let active: PagePalette = PALETTES.lapis;
export const palette = () => active;
export function usePalette(key: keyof typeof PALETTES) {
  active = PALETTES[key];
}

export const W = 256, H = 208;
/** Текст: левый край, правый край, первая строка, шаг строк, число строк; буквица слева сверху. */
export const TX0 = 34, TX1 = 226, TY0 = 24, PITCH = 8, LINES = 13, DROP: [number, number] = [34, 20];
/** Полоса нижнего поля, по которой ползает герой (верх полосы), и его дом. */
export const BAR = 188;
/** Глосса на полях: x от, x до, верх строки. */
export const GLOSS: [number, number, number] = [206, 228, 157];
export const HOME: [number, number] = [128, 187];
export const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Один штрих текста: x, верх строки y, высокий (выносной вверх), хвост вниз, киноварь. */
export interface Minim { x: number; y: number; line: number; tall: boolean; tail: boolean; red: boolean }
let minimsCache: Minim[] | null = null;
/** Все штрихи страницы по строкам — их же объедает и переписывает герой. */
export function minims(): Minim[] {
  if (minimsCache) return minimsCache;
  const out: Minim[] = [];
  for (let l = 0; l < LINES; l++) {
    const y = TY0 + l * PITCH;
    let x = l < 4 ? DROP[0] + 42 : TX0, w = 0;
    while (x < TX1 - 2) {
      const len = 2 + Math.floor(hash(x, y) * 6);
      for (let k = 0; k < len && x < TX1 - 2; k++, x += 2)
        out.push({ x, y, line: l, tall: hash(x, l) > 0.8, tail: hash(l, x) > 0.86, red: l % 5 === 0 && w === 0 });
      x += 3; w++;
    }
  }
  // глосса — короткая приписка на полях справа внизу, на высоте рта улитки: её улитка и объедает
  for (let x = GLOSS[0], w = 0; x < GLOSS[1]; w++) {
    const len = 2 + Math.floor(hash(x, GLOSS[2]) * 4);
    for (let k = 0; k < len && x < GLOSS[1]; k++, x += 2) out.push({ x, y: GLOSS[2], line: LINES, tall: hash(x, 99) > 0.8, tail: hash(99, x) > 0.88, red: false });
    x += 3;
  }
  return (minimsCache = out);
}
/** Пиксели одного штриха (для маски блеска и для переписывания). */
export function minimPixels(m: Minim): [number, number][] {
  const out: [number, number][] = [[m.x + 1, m.y]];
  for (let q = 1; q <= 4; q++) out.push([m.x, m.y + q]);
  if (m.tall) out.push([m.x, m.y - 1]);
  if (m.tail) out.push([m.x, m.y + 5]);
  return out;
}

/** Блеск зачарования в точке поля в момент t (0…1): сумма двух косых слоёв. */
export function glintAt(x: number, y: number, t: number) {
  const R2 = Math.SQRT1_2, c10 = Math.cos(0.1745), s10 = Math.sin(0.1745);
  const along = (x + y) * R2, across = (x - y) * R2;
  // одна узкая полоса за раз: проходит страницу за 3 с, следом тонкая повёрнутая на 10°, слабее
  const b1 = band(along / 260 - t / 3, 0.032) * (0.7 + 0.3 * hs(Math.floor(across / 3)));
  const rx = x * c10 + y * s10, ry = y * c10 - x * s10;
  const b2 = band((rx + ry) * R2 / 260 - t / 3 + 0.16, 0.014) * (0.5 + 0.5 * hs(Math.floor((rx - ry) * R2 / 2) + 7));
  return Math.min(1, 0.04 + 1.0 * b1 + 0.6 * b2);
}
const hs = (n: number) => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5; return v - Math.floor(v); };
const band = (ph: number, w: number) => { const d = ph - Math.round(ph); return Math.exp(-(d * d) / (w * w)); };
/** Цвет зачарованной буквы: чернила + фиолетовый блеск ступенями (как пиксельная игра, 4 ступени). */
export function enchanted(base: RGBA, P: PagePalette, i: number, halo = false): RGBA {
  const hi = mixc(P.glint, hx('#ffffff'), 0.55), q = Math.round(i * 4) / 4;
  return halo ? mixc(base, P.glint, q * 0.4) : mixc(base, i > 0.75 ? hi : P.glint, q * 0.85);
}

function pageAt(x: number, y: number, P: PagePalette): RGBA {
  const e = Math.min(x, W - 1 - x, y, H - 1 - y), n = hash(x >> 3, y >> 3) * 0.5 + hash(x >> 1, y >> 1) * 0.15;
  let k = e < 3 ? 3 : e < 8 ? 2 : n > 0.55 ? 1 : 0;
  if (x < 14) k = Math.max(k, x < 5 ? 3 : x < 10 ? 2 : 1); // корешок в тени
  return P.page[k];
}
/** Пергамент в точке — им герой «стирает» объеденные буквы. */
export const vellum = (x: number, y: number, P = active) => pageAt(Math.round(x), Math.round(y), P);

function goldLeaf(p: Px, P: PagePalette, x0: number, y0: number, x1: number, y1: number, t: number) {
  const G = P.gold, sweep = ((t / 3) * 1.6 - 0.3) * (x1 - x0 + y1 - y0); // полоса полировки идёт по золоту раз в 3 с
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s = (x - x0 + y - y0) % 11, d = Math.abs(x - x0 + y - y0 - sweep);
    let c = s === 0 ? G[3] : s < 3 ? G[2] : (x + y) % 2 ? G[2] : mixc(G[2], G[1], 0.35);
    if (d < 3) c = d < 1 ? G[4] : mixc(c, G[4], 0.5);
    p.set(x, y, c);
  }
  p.rect(x0, y0, x1, y0, P.ink); p.rect(x0, y1, x1, y1, P.ink); p.line(x0, y0, x0, y1, P.ink); p.line(x1, y0, x1, y1, P.ink);
  p.line(x0 + 1, y1 - 1, x1 - 1, y1 - 1, G[0]); p.line(x1 - 1, y0 + 1, x1 - 1, y1 - 1, G[0]);
}
function initialD(p: Px, P: PagePalette, t: number) {
  const [x0, y0] = DROP;
  goldLeaf(p, P, x0, y0, x0 + 36, y0 + 36, t);
  const B = P.blue, R = P.red;
  // буква D: стойка и дуга, по синему — белые завитки «филиграни»
  for (let y = y0 + 5; y <= y0 + 31; y++) for (let x = x0 + 6; x <= x0 + 31; x++) {
    const dx = x - (x0 + 12), dy = y - (y0 + 18), r = Math.hypot(Math.max(0, dx) / 19, dy / 13);
    const inStem = x <= x0 + 12, inArc = dx > 0 && r <= 1 && r >= 0.62;
    if (inStem || inArc) p.set(x, y, (x * 3 + y) % 7 === 0 ? B[3] : x < x0 + 8 || r > 0.92 ? B[0] : x < x0 + 10 ? B[1] : B[2]);
  }
  p.line(x0 + 6, y0 + 5, x0 + 6, y0 + 31, P.ink);
  // в букве — красный фон с ромбиками и спящий монах в рясе, перо выпало из руки
  for (let y = y0 + 9; y <= y0 + 27; y++) for (let x = x0 + 13; x <= x0 + 27; x++) {
    const dx = x - (x0 + 12), dy = y - (y0 + 18);
    if (Math.hypot(dx / 19, dy / 13) < 0.6) p.set(x, y, (x + y) % 4 === 0 ? R[3] : (x - y) % 4 === 0 ? R[1] : R[2]);
  }
  const cowl = P.fur[1], dark = P.fur[0], face = P.fur[3], breathe = Math.sin((t / 3) * Math.PI * 2);
  p.ell(x0 + 20, y0 + 22, 4.4, 5, cowl); p.ell(x0 + 18.5, y0 + 23, 1.5, 3.5, dark);
  p.ell(x0 + 19, y0 + 17.5 + breathe * 0.3, 3, 3, cowl); p.ell(x0 + 19.5, y0 + 18 + breathe * 0.3, 1.8, 1.8, face);
  p.line(x0 + 18, y0 + 18, x0 + 19, y0 + 18, P.ink); // закрытые глаза
  p.set(x0 + 16, y0 + 15, P.gold[3]); // тонзура блестит
  p.line(x0 + 23, y0 + 25, x0 + 27, y0 + 27, P.page[0]); // выпавшее перо
  // храп: три «z» синим, поднимаются и пропадают, по кругу за 3 с
  for (let k = 0; k < 3; k++) {
    const u = (t / 3 + k / 3) % 1, zx = x0 + 23 + u * 9, zy = y0 + 13 - u * 9;
    if (u < 0.85) p.map(['zzz', '.z.', 'zzz'].map((r) => (u < 0.3 ? r.slice(0, 2) : r)), { z: u < 0.6 ? B[3] : B[2] }, Math.round(zx), Math.round(zy));
  }
}
function textBlock(p: Px, P: PagePalette, t: number) {
  const mask = new Uint8Array(W * H);
  for (const m of minims()) {
    const col = m.red ? P.rubric : P.text;
    for (const [x, y] of minimPixels(m)) { p.set(x, y, col); mask[y * W + x] = 1; }
  }
  // блеск: на буквах ярко, вокруг — слабый ореол
  for (let y = TY0 - 3; y < GLOSS[2] + 8; y++) for (let x = TX0 - 2; x < GLOSS[1] + 2; x++) {
    const k = y * W + x;
    const near = mask[k] || mask[k - 1] || mask[k + 1] || mask[k - W] || mask[k + W];
    if (!near) continue;
    const i = glintAt(x, y, t);
    p.set(x, y, enchanted(p.get(x, y), P, i, !mask[k]));
  }
}
/** Лоза по полям: стебель-нить с усиками, листья плюща через раз золотые и зелёные. */
function vine(p: Px, P: PagePalette, pts: [number, number][], seed: number) {
  const G = P.gold, Gr = P.green;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay));
    const nx = -(by - ay) / n, ny = (bx - ax) / n;
    for (let k = 0; k <= n; k++) {
      const s = i * 400 + k + seed, w = Math.sin(s * 0.3) * 1.2;
      const x = ax + ((bx - ax) * k) / n + nx * w, y = ay + ((by - ay) * k) / n + ny * w;
      p.set(x, y, P.ink); p.set(x + nx, y + ny, P.red[2]);
      if (s % 13 === 0) {
        const side = (s / 13) % 2 ? -1 : 1, lx = x + nx * side * 5 + (bx - ax) / n * 2, ly = y + ny * side * 5 + (by - ay) / n * 2;
        p.line(x, y, lx, ly, P.ink);
        const leaf = (s / 13) % 3 === 0 ? Gr : G;
        p.ell(lx, ly, 2.6, 2.3, P.ink); p.ell(lx, ly, 2, 1.7, leaf[2]); p.set(lx - 1, ly - 1, leaf[3]); p.set(lx + 1, ly + 1, leaf[1]);
      } else if (s % 13 === 6) {
        // усик-спираль
        for (let a = 0; a < 4; a += 0.5) p.set(x + nx * (2 + a * 0.8) + Math.cos(a * 2) * a * 0.5, y + ny * (2 + a * 0.8) + Math.sin(a * 2) * a * 0.5, P.ink);
      }
    }
  }
}
/** Нижнее поле: полоса-перекладина (лазурь и киноварь с золотыми узлами), под ней лоза. */
function barDePage(p: Px, P: PagePalette) {
  for (let x = 20; x <= 236; x++) {
    p.set(x, BAR, P.ink); p.set(x, BAR + 1, (x >> 3) % 2 ? P.blue[2] : P.red[2]); p.set(x, BAR + 2, (x >> 3) % 2 ? P.blue[1] : P.red[1]);
    p.set(x, BAR + 3, P.ink);
    if (x % 2 === 0) p.set(x, BAR + 1, (x >> 3) % 2 ? P.blue[3] : P.red[3]);
  }
  for (let x = 24; x <= 232; x += 16) { p.ell(x, BAR + 1.5, 2.6, 2.6, P.ink); p.ell(x, BAR + 1.5, 1.9, 1.9, P.gold[2]); p.set(x - 1, BAR, P.gold[4]); }
}

function paintAll(p: Px, t: number, P = active) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, pageAt(x, y, P));
  // разлиновка — бледные линии под строками, как у настоящего писца
  for (let l = 0; l < LINES; l++) for (let x = TX0; x < TX1; x += 2) p.set(x, TY0 + l * PITCH + 5, mixc(p.get(x, TY0 + l * PITCH + 5), P.page[2], 0.35));
  for (const x of [TX0 - 3, TX1 + 1]) for (let y = 16; y < 140; y += 2) p.set(x, y, mixc(p.get(x, y), P.page[2], 0.35));
  vine(p, P, [[24, 14], [22, 70], [25, 130], [22, 186]], 3);
  vine(p, P, [[236, 186], [238, 120], [235, 60], [237, 14], [180, 10], [110, 12], [60, 9]], 7);
  vine(p, P, [[30, 200], [90, 202], [160, 199], [228, 202]], 11);
  barDePage(p, P);
  initialD(p, P, t);
  textBlock(p, P, t);
  // киноварный знак абзаца перед глоссой и тонкая скобка писца
  p.map(['.11', '1.1', '.11', '..1', '..1'], { '1': P.rubric }, GLOSS[0] - 6, GLOSS[2]);
  for (let y = GLOSS[2] - 1; y <= GLOSS[2] + 6; y += 2) p.set(GLOSS[1] + 2, y, mixc(P.page[2], P.ink, 0.5));
  // номер листа в углу и капля воска
  p.map(['1.1.1', '1.1.1', '1.1.1'], { '1': P.ink }, 240, 196);
  p.ell(62, 166, 2.2, 1.6, mixc(P.page[1], P.red[0], 0.25));
}
export const paintWith = paintAll;
const paint: Scene = (p, t) => paintAll(p, t);
export default paint;
