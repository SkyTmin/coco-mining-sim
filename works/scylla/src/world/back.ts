// «Мир», слой 1: толща воды, дальний риф в три плана, песчаное дно с рябью, нора, второй
// выход U-норы, основание кучи раковин. Неподвижное рисуется один раз в кеш (как клетки
// этажей эталона: `duneCell`/`packedCell` f14-art.ts — рябь по фазе `wy·k + изгиб`, гребень
// светлой ступенью, подветренный склон — тенью; песчинки — по номеру тона, а не шумом
// на пороге), в кадре — только наложение и живое: лучи, стайка вдали, нора, куча.

import { Px } from '../engine/px';
import type { RGBA } from '../engine/rig';
import { DOOR, H, HORIZ, MIDDEN, W, type Scene } from '../engine/state';
import { Lru, clamp01, fbm, h3, mixc, smooth, vnoise, voronoi } from './kit';
import { WP } from './pal';
import { paintReef } from './reef';

/** Байер 4×4: ступенчатый переход тонов без «мыла». */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

/** Ступень из ряда цветов по доле k (0…1) с упорядоченным дизерингом на стыке. */
export function rampD(cs: RGBA[], k: number, x: number, y: number): RGBA {
  const f = clamp01(k) * (cs.length - 1);
  const i = Math.floor(f);
  if (i >= cs.length - 1) return cs[cs.length - 1];
  // Дизеринг только в узкой полосе стыка: внутри ступени тон ровный.
  const q = (f - i - 0.38) / 0.24;
  return q >= 1 ? cs[i + 1] : q <= 0 ? cs[i] : q > bayer(x, y) ? cs[i + 1] : cs[i];
}

/** Второй выход U-норы (маленькая ямка в стороне от главного входа). */
export const BACKDOOR = { x: 104, y: 122, r: 5.5 };

/** Доля «дали» экранной строки песка: 1 — дальний край, 0 — нижний край кадра. */
export const farOf = (sy: number) => clamp01(1 - (sy - HORIZ) / (H - HORIZ));

// ———————————————————————————— Неподвижный фон ————————————————————————————

/** Высота ряби и её освещённость в точке песка (мир). */
function ripple(wx: number, wy: number, far: number): number {
  const lam = 9 + far * -3; // дальше — мельче (в кадре без перспективы — так читается глубина)
  const bend = Math.sin(wx * 0.052 + wy * 0.02) * 0.9 + Math.sin(wx * 0.017 - wy * 0.013) * 1.6 + fbm(wx, wy, 40, 3) * 1.4;
  const ph = (((wy / lam + bend) % 1) + 1) % 1;
  // Гребень — узкая светлая полоса, подветренный склон — тень, дальше пологий подъём.
  return ph < 0.1 ? 1 : ph < 0.26 ? -0.8 : ph < 0.42 ? -0.3 : ph > 0.86 ? 0.45 : 0;
}

/** Битый коралл и ракушечная крошка: (x, y экран) → цвет или null. */
function rubbleAt(x: number, y: number, far: number): RGBA | null {
  // Крупные обломки — по ячейкам 9×7: в части ячеек кусок ветки коралла.
  const cw = 9;
  const ch = 6;
  const ix = Math.floor(x / cw);
  const iy = Math.floor(y / ch);
  const r = h3(ix, iy, 77);
  if (r < 0.16 - far * 0.1) {
    const ox = ix * cw + 2 + Math.floor(h3(ix, iy, 78) * (cw - 4));
    const oy = iy * ch + 1 + Math.floor(h3(ix, iy, 79) * (ch - 2));
    const len = 2 + Math.floor(h3(ix, iy, 80) * (far > 0.6 ? 2 : 4));
    const dir = h3(ix, iy, 81) < 0.5 ? 1 : -1;
    const kind = h3(ix, iy, 82);
    // Отрезок ветки: светлая верхняя кромка, тень снизу-справа.
    for (let k = 0; k < len; k++) {
      const px = ox + k;
      const py = oy + (kind < 0.4 ? Math.floor((k * dir) / 2) : 0);
      if (x === px && y === py) return kind < 0.55 ? WP.stones[3][2] : WP.grain[2];
      if (x === px && y === py + 1) return kind < 0.55 ? WP.stones[3][1] : WP.sand[3];
      if (x === px + 1 && y === py + 1 && k === len - 1) return WP.sand[2];
    }
  }
  // Мелкая крошка: ракушки и тёмные зёрна.
  const g = h3(x, y, 5);
  if (g < 0.008 * (1 - far)) return WP.grain[2];
  if (g < 0.012 * (1 - far * 0.7)) return WP.grain[3];
  if (g < 0.0132 && far < 0.6) return WP.grain[0];
  return null;
}

/** Вода: ряд вдвое гуще (промежуточные тона), чтобы ступени были узкими и спокойными. */
const WATER: RGBA[] = WP.water.flatMap((c, i) => (i < WP.water.length - 1 ? [c, mixc(c, WP.water[i + 1], 0.5)] : [c]));

function buildStatic(): Px {
  const p = new Px(W, H);
  // Вода: от поверхности (светлее) к дымке у дальнего края.
  for (let y = 0; y < HORIZ + 4; y++)
    for (let x = 0; x < W; x++) {
      const k = Math.pow(y / HORIZ, 0.9) + (fbm(x, y, 70, 2) - 0.5) * 0.06;
      p.set(x, y, rampD(WATER, k, x, y));
    }
  // Песок.
  for (let y = HORIZ; y < H; y++) {
    const far = farOf(y);
    for (let x = 0; x < W; x++) {
      const wy = (y - HORIZ) * 2;
      const wx = x;
      // Плоские участки без ряби (там песок утоптан течением) — по крупному шуму.
      const amp = smooth(clamp01((fbm(wx, wy, 70, 8) - 0.32) * 3));
      const r = ripple(wx, wy, far) * amp;
      let l = 4 + r * 0.9 + (fbm(wx, wy, 30, 4) - 0.5) * 0.8;
      // Дальше — бледнее и холоднее, контраст ряби слабее.
      l = l * (1 - far * 0.15) + far * 0.6;
      let i = Math.round(l + (bayer(x, y) - 0.5) * 0.55);
      i = Math.max(1, Math.min(6, i));
      let c = WP.sand[i];
      // Плёнка диатомей.
      if (vnoise(wx, wy, 26, 90) > 0.7 && (x + y) % 2 === 0) c = mixc(c, WP.film, 0.25);
      const rb = rubbleAt(x, y, far);
      if (rb) c = rb;
      // Даль растворяется в дымке воды.
      const hz = Math.pow(far, 4) * 0.95;
      if (hz > 0.02) c = mixc(c, WP.haze, Math.min(1, hz + (bayer(x, y) - 0.5) * 0.08));
      p.set(x, y, c);
    }
  }
  // Риф: силуэты кораллов и губок стоят на дальнем песке и тонут в дымке.
  paintReef(p);
  paintBackdoor(p);
  return p;
}

/** Второй выход: ямка с бортиком, внутри темно (сквозная нора). */
function paintBackdoor(p: Px): void {
  const cx = BACKDOOR.x;
  const cy = HORIZ + BACKDOOR.y * 0.5;
  const r = BACKDOOR.r;
  for (let y = Math.floor(cy - 6); y <= cy + 6; y++)
    for (let x = Math.floor(cx - 11); x <= cx + 11; x++) {
      const u = (x + 0.5 - cx) / r;
      const v = (y + 0.5 - cy) / (r * 0.5);
      const d = Math.sqrt(u * u + v * v);
      if (d < 1) {
        const depth = v + Math.sqrt(Math.max(0, 1 - u * u));
        const k = depth < 0.35 ? 1 : depth < 0.8 ? 2 : depth < 1.3 ? 3 : 4;
        p.set(x, y, WP.hole[Math.min(5, k + (u < -0.3 ? 1 : 0))]);
      } else if (d < 2.1) {
        // Бортик: левая-верхняя сторона на свету, правая-нижняя в тени.
        const lit = -(u / d) * 0.5 - (v / d) * 0.6;
        const hump = 1 - Math.abs(d - 1.4) / 0.7;
        if (hump <= 0) continue;
        const c = p.get(x, y);
        const i = lit > 0.25 ? 6 : lit < -0.35 ? 2 : -1;
        if (i >= 0 && hump > 0.3) p.set(x, y, mixc(c, WP.sand[i], 0.6 * hump + 0.2));
      }
    }
}

let STATIC: Px | null = null;
export function staticBack(): Px {
  if (!STATIC) STATIC = buildStatic();
  return STATIC;
}

// ———————————————————————————— Живое на фоне ————————————————————————————

/** Лучи света сквозь толщу: косые полосы сверху-слева, две ступени, медленно качаются. */
export function paintRays(px: Px, S: Scene, k: number): void {
  if (k <= 0.01) return;
  const t = S.wt;
  const rays = [
    [40, 7, 0.0],
    [92, 4, 1.7],
    [150, 9, 3.1],
    [214, 5, 4.4],
    [262, 6, 5.6],
  ];
  const d = px.data;
  for (let y = 0; y < HORIZ + 26; y++) {
    const fade = y < HORIZ ? 1 - (y / HORIZ) * 0.55 : 0.45 * (1 - (y - HORIZ) / 26);
    for (const [x0, w, ph] of rays) {
      const sway = Math.sin(t * 0.13 + ph) * 7 + Math.sin(t * 0.07 + ph * 2) * 4;
      const cx = x0 + sway + y * 0.42;
      const wid = w * (1 + y / 160) * (0.8 + 0.2 * Math.sin(t * 0.21 + ph));
      const x1 = Math.max(0, Math.floor(cx - wid));
      const x2 = Math.min(W - 1, Math.ceil(cx + wid));
      for (let x = x1; x <= x2; x++) {
        const u = Math.abs(x + 0.5 - cx) / wid;
        if (u >= 1) continue;
        const inner = u < 0.45 ? 2 : 1;
        // Край луча — шахматкой (ступень, а не мыло).
        if (u > 0.8 && (x + y) & 1) continue;
        const a = (inner === 2 ? 0.16 : 0.08) * fade * k;
        const j = (y * W + x) * 4;
        d[j] += (WP.ray[0] - d[j]) * a;
        d[j + 1] += (WP.ray[1] - d[j + 1]) * a;
        d[j + 2] += (WP.ray[2] - d[j + 2]) * a;
      }
    }
  }
}

/** Стайка мелких рыб вдали: идёт через даль раз в ~100 с, разворачиваются вместе. */
export function paintSchool(px: Px, S: Scene): void {
  const per = 104;
  const cyc = Math.floor(S.wt / per);
  const u = (S.wt % per) / per;
  if (u > 0.62) return;
  const dir = h3(cyc, 1, 9) < 0.5 ? 1 : -1;
  const k = u / 0.62;
  const cx = dir > 0 ? -30 + k * 350 : 320 - k * 350;
  const cy = 30 + h3(cyc, 2, 9) * 22 + Math.sin(S.wt * 0.31) * 3;
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = h3(i, cyc, 3) * Math.PI * 2;
    const rr = 3 + h3(i, cyc, 4) * 11;
    const ox = Math.cos(a + S.wt * 0.05) * rr * 1.6 + Math.sin(S.wt * 0.4 + i) * 1.2;
    const oy = Math.sin(a + S.wt * 0.05) * rr * 0.5;
    const x = Math.round(cx + ox);
    const y = Math.round(cy + oy);
    // Тело 3 px, хвост 1 px; редкий блеск бока, когда рыба поворачивается.
    for (let j = 0; j < 3; j++) px.set(x - dir * j, y, WP.school);
    px.set(x - dir * 3, y - ((Math.floor(S.wt * 3 + i) & 1) ? 1 : 0), WP.school);
    if (Math.sin(S.wt * 0.7 + i * 1.9) > 0.93) px.set(x - dir, y, WP.schoolLit);
  }
}

/** Основание кучи: ракушечная крошка, растёт с числом раковин (мир помнит). */
const GRIT = new Lru<Px>(24);
export function paintMiddenBase(px: Px, S: Scene): void {
  const n = S.world.midden.length;
  const img = GRIT.get(String(n), () => {
    const p = new Px(64, 32);
    const R = 15 + Math.min(18, n) * 0.9;
    const inside = (x: number, y: number) => Math.hypot((x - 32) / R, ((y - 16) * 2) / (R * 0.8)) + (fbm(x, y, 6, 14) - 0.5) * 0.5;
    // Крошка: песок с битой ракушкой.
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 64; x++) {
        const d = inside(x, y);
        if (d > 1) continue;
        const g = h3(x, y, 31 + Math.min(n, 3));
        const dens = 0.5 * (1 - d * d);
        if (g < dens * 0.22) p.set(x, y, WP.troch[g < dens * 0.08 ? 3 : 2]);
        else if (g < dens * 0.3) p.set(x, y, WP.troch[1]);
        else if (g < dens * 0.42) p.set(x, y, WP.sand[5]);
      }
    // Обломки объедков: осколки створок (дужка светлая, под ней тень), перламутровые
    // чешуйки, кусочки завитков с «языками» — с первого взгляда видно, что это ракушки.
    const cnt = 10 + Math.min(18, n) * 3;
    for (let k = 0; k < cnt; k++) {
      const a = h3(k, n, 41) * Math.PI * 2;
      const rr = (0.4 + 0.6 * Math.sqrt(h3(k, n, 42))) * R * 0.95;
      const fx = Math.round(32 + Math.cos(a) * rr);
      const fy = Math.round(16 + Math.sin(a) * rr * 0.4);
      if (inside(fx, fy) > 1) continue;
      const t = h3(k, n, 43);
      if (t < 0.4) {
        // Осколок створки: дуга 3–4 пикс.
        const w = 3 + (h3(k, n, 44) < 0.5 ? 1 : 0);
        for (let i = 0; i < w; i++) {
          const yy = fy + (i === 0 || i === w - 1 ? 1 : 0);
          p.set(fx + i, yy, i === 1 ? WP.troch[3] : WP.troch[2]);
          p.set(fx + i, yy + 1, WP.flame[1]);
        }
      } else if (t < 0.65) {
        // Перламутр: блестящая чешуйка.
        p.set(fx, fy, WP.nacre[2]);
        p.set(fx + 1, fy, WP.nacre[k % 2 === 0 ? 0 : 3]);
        p.set(fx, fy + 1, WP.nacre[1]);
      } else {
        // Кусочек завитка: треугольник с тёмным «языком».
        p.set(fx, fy, WP.troch[3]);
        p.set(fx - 1, fy + 1, WP.troch[2]);
        p.set(fx, fy + 1, WP.flame[2]);
        p.set(fx + 1, fy + 1, WP.troch[2]);
        p.set(fx, fy + 2, WP.flame[0]);
      }
    }
    return p;
  });
  px.blit(img, MIDDEN.x - 32, HORIZ + MIDDEN.y * 0.5 - 16);
}

// ———————————————————————————— Нора ————————————————————————————

/**
 * Вход в нору: вал выброшенного песка вокруг, внутри — дальняя стенка (светлее у края,
 * глубже — тёмный фиолет), по ней слои грунта. Засыпанность `fill` — песок сползает
 * воронкой, тёмное горло сужается. Затворка — горло темнее, камни рисуются предметами.
 */
const HOLE = new Lru<{ p: Px; x: number; y: number }>(40);
export function paintBurrow(px: Px, S: Scene): void {
  const f = Math.round(S.world.fill * 20) / 20;
  const sealed = S.world.seal.length;
  const key = `${f}|${sealed}`;
  const h = HOLE.get(key, () => buildHole(f, sealed));
  px.blit(h.p, h.x, h.y);
}

function buildHole(fill: number, sealed: number): { p: Px; x: number; y: number } {
  const bg = staticBack();
  const cx = DOOR.x;
  const cy = HORIZ + DOOR.y * 0.5;
  const r = DOOR.r;
  const HW = Math.ceil(r * 2) + 2;
  const HH = Math.ceil(r) + 2;
  const ox = Math.floor(cx - HW);
  const oy = Math.floor(cy - HH);
  const p = new Px(HW * 2, HH * 2);
  // Затворка: изнутри вход забит песком с галькой — пробка растёт с каждым камнем.
  const plugR = sealed ? Math.min(0.97, 0.5 + 0.17 * sealed) : 0;
  // Горло (самое тёмное): сужается, когда нору заносит.
  const throat = (1 - fill) ** 0.8;
  for (let y = 0; y < HH * 2; y++)
    for (let x = 0; x < HW * 2; x++) {
      const X = ox + x;
      const Y = oy + y;
      const wx = X + 0.5 - cx;
      const wy = (Y + 0.5 - cy) * 2;
      const d = Math.hypot(wx, wy) / r;
      const base = bg.get(X, Y);
      if (d < 1) {
        // Глубина видимой точки дальней стенки (луч камеры под 30°).
        const u = wx / r;
        const v = wy / r;
        const depth = ((v + Math.sqrt(Math.max(0, 1 - u * u))) * r) / 1.732;
        const fillZ = 15 - fill * 12; // ниже этой глубины — осыпавшийся песок
        let c: RGBA;
        const dp = Math.hypot(u, (v + 0.18) * 1.1);
        if (dp < plugR) {
          // Пробка: песок с галькой, свет слева-сверху, к краю — тень под кромкой.
          const vc = voronoi(X, Y * 2, 5, 61);
          const edge = dp > plugR - 0.12;
          const peb = vc.id < 0.35 && vc.d1 < 0.55;
          const lit = -u * 0.5 - v * 0.6;
          if (peb) c = WP.stones[Math.floor(vc.id * 14) % 5][vc.d1 < 0.25 && lit > -0.2 ? 2 : 1];
          else c = WP.sand[edge ? 1 : lit > 0.25 ? 4 : lit > -0.25 ? 3 : 2];
          if (vc.d2 - vc.d1 < 0.08 && !edge) c = WP.sand[1];
          p.set(x, y, c);
          continue;
        }
        if (depth < fillZ || fill < 0.02) {
          // Стенка: ступени по глубине (без шума); правая часть смотрит влево, к свету.
          let k = Math.floor(depth / 2.3) + (u < -0.45 ? 1 : 0) - (u > 0.4 ? 1 : 0);
          if (sealed) k += 1;
          // Пропластки грунта — ровные светлые нитки на двух глубинах, с разрывами.
          const gapS = h3(Math.floor(X / 3), 0, 12) < 0.3;
          if (!gapS && (Math.abs(depth - 3.4) < 0.32 || Math.abs(depth - 7.2) < 0.3)) k -= 1;
          c = WP.hole[Math.max(0, Math.min(5, k))];
          // Обломки, вмурованные в стенку у края.
          if (depth < 3 && h3(X, Y, 44) < 0.05) c = WP.stones[3][2];
        } else {
          // Воронка осыпи: песок светлый у стенки, к горлу темнеет; борозды оползня к центру.
          const tx = cx;
          const ty = cy + 1.5;
          const dd = Math.hypot(X + 0.5 - tx, (Y + 0.5 - ty) * 2) / r;
          const tr = Math.max(0.06, throat * 0.55);
          const ang = Math.atan2((Y + 0.5 - ty) * 2, X + 0.5 - tx);
          const streak = h3(Math.floor((ang + 4) * 5), 0, 12) < 0.3;
          if (dd < tr * (sealed ? 0.8 : 1)) c = WP.hole[5];
          else if (dd < tr + 0.08) c = WP.hole[3];
          else {
            const t = (dd - tr) / Math.max(0.1, 1 - tr);
            const i = t > 0.62 ? 4 : t > 0.3 ? 3 : 2;
            c = WP.sand[Math.max(1, i - (streak ? 1 : 0) - (u < -0.45 ? 1 : 0))];
          }
        }
        p.set(x, y, c);
      } else if (d < 2.1) {
        // Вал выброшенного песка: горб, свет слева-сверху; ближняя губа — светлая кромка.
        const hump = Math.max(0, 1 - Math.abs(d - 1.35) / 0.75);
        if (d < 1.12 && wy > 0) {
          p.set(x, y, WP.sand[d < 1.06 ? 6 : 5]);
          continue;
        }
        const nx = wx / (d * r);
        const ny = wy / (d * r);
        const s = d < 1.25 ? -1 : 1; // внутренний склон смотрит к центру
        const lit = -(nx * s) * 0.55 - (ny * s) * 0.35;
        const kk = hump * (lit > 0.2 ? 1.8 : lit < -0.2 ? -1.9 : 0.3) + (h3(X, Y, 55) - 0.5) * 0.6;
        // Тон фона ±ступень — плавно в окружающий песок.
        let i = WP.sand.findIndex((q) => q[0] === base[0] && q[1] === base[1] && q[2] === base[2]);
        if (i < 0) i = 4;
        const j = Math.max(1, Math.min(6, Math.round(i + kk)));
        let c = WP.sand[j];
        if (h3(X, Y, 56) < 0.05 * hump) c = WP.grain[h3(X, Y, 57) < 0.5 ? 0 : 3];
        // Гравий из норы: мелкие камешки и обломки на гребне вала.
        else if (hump > 0.45 && h3(X, Y, 58) < 0.06) c = WP.stones[Math.floor(h3(X, Y, 59) * 5)][lit > 0 ? 2 : 1];
        p.set(x, y, c);
      }
    }
  return { p, x: ox, y: oy };
}
