// Рогнит: магнитный бычок. Внешность — формы и раскраска; поза приходит из rig.ts.
import { add, at, basis, clamp, cone, dir, ell, hex, horse, hyp, mix, norm, shape, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from './sdf';

const R = (...h: string[]): Ramp => h.map(hex);
export const BLUE = R('#1b1f6e', '#2a3fb8', '#2f6df0', '#55a2ff');
const NAVY = R('#141850', '#1f2b8c', '#2a49c4', '#3d74ea');
export const CREAM = R('#b0709a', '#e8b48e', '#ffe6bd', '#fff8e4');
export const RED = R('#7a0f3e', '#c01c3c', '#f2383c', '#ff6a4d', '#ffd9c0');
export const STEEL = R('#3b3f78', '#7a86bd', '#c3d2ee', '#f4faff', '#ffffff');
const HOOF = R('#1a1440', '#2c2560', '#46407f', '#6b69a8');
const PINK = R('#a02a62', '#d9507a', '#ff8a96', '#ffb0ac');
export const INK: RGB = hex('#150f38');
const WHITE: RGB = hex('#ffffff');
const AMBER: RGB = hex('#ffb51f');
const AMBER2: RGB = hex('#ff7a1a');
const TONGUE: RGB = hex('#ff5c78');
const MOUTH: RGB = hex('#5a0f3c');

export interface Pose {
  o: V3; // точка под телом
  bodyH: number;
  yaw: number;
  pitch: number;
  roll: number;
  sq: number; // сжатие: >0 приплюснут
  hYaw: number;
  hPitch: number;
  hRoll: number;
  hFwd: number;
  hUp: number;
  earL: number;
  earR: number;
  feet: V3[]; // мир: ПЛ ПП ЗЛ ЗП (перед-лево…)
  tail: V3[];
  lid: number; // 0 открыт … 1 закрыт
  low: number; // нижнее веко (улыбка глазами)
  brow: number; // −1 жалобно … +1 сердито
  gx: number;
  gy: number;
  pup: number; // размер зрачка
  mouth: number; // открыт
  smile: number; // −1…1
  eyes: 0 | 1 | 2; // 0 обычные, 1 счастливые дуги, 2 спирали
  spin: number;
  charge: number; // 0…1 рога заряжены
}
export interface Bones { body: M3; bc: V3; head: M3; hc: V3; horn: V3; tips: V3[]; nose: V3 }

export function bones(p: Pose): Bones {
  const body = basis(p.yaw, p.pitch, p.roll);
  const bc: V3 = [p.o[0], p.o[1], p.o[2] + p.bodyH];
  const neck = at(bc, body, [13 + p.hFwd, 0, 9 + p.hUp]);
  const flat = basis(p.yaw, p.pitch * 0.35, p.roll * 0.5);
  const head = basis(p.hYaw, p.hPitch, p.hRoll, flat);
  const hc = at(neck, head, [8, 0, 12]);
  const horn = at(hc, head, [-1, 0, 25]);
  return { body, bc, head, hc, horn, tips: [at(horn, head, [0, 12, 11]), at(horn, head, [0, -12, 11])], nose: at(hc, head, [20, 0, -5]) };
}

const HR: V3 = [17, 19.5, 16.5];

function headDec(p: Pose): Dec {
  const sw = p.spin;
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2];
    const l = hyp(x, y, z) || 1;
    const a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1));
    const sd = a > 0 ? 1 : -1;
    const u = (Math.abs(a) - 0.62) / 0.35; // к наружному краю +
    const v = (e - 0.14) / 0.54;
    const r = hyp(u, v);
    // бровь — толстая тёмная черта над глазом
    const bv = v - 1.3 - u * p.brow * 0.42 + u * u * 0.22 * (1 - Math.abs(p.brow)) - Math.max(0, -p.brow) * 0.1 + Math.max(0, p.brow) * 0.32;
    if (Math.abs(bv) < 0.13 && Math.abs(u) < 0.75) return BROW;
    if (r < 1.14) {
      if (p.eyes === 1 || (p.lid > 0.93 && p.eyes === 0)) {
        // закрыт: дуга вверх (счастье) или вниз (сон)
        const arc = p.eyes === 1 ? 0.35 - u * u * 0.75 : -0.35 + u * u * 0.5;
        return Math.abs(v - arc) < 0.19 && Math.abs(u) < 0.95 ? INK : null;
      }
      const lidLine = 1.15 - p.lid * 2.1 - u * p.brow * 0.35 * (p.brow > 0 ? 1 : 0.5);
      const lowLine = -1.15 + p.low * 0.95 - u * u * 0.25 * p.low;
      if (v > lidLine) return v < lidLine + 0.17 ? INK : NAVY;
      if (v < lowLine) return v > lowLine - 0.14 ? INK : null;
      if (r > 0.98) return INK;
      if (p.eyes === 2) {
        const th = Math.atan2(v, u) * sd;
        return Math.sin(r * 9 - th - sw) > 0 ? INK : WHITE;
      }
      // радужка едет за взглядом
      const iu = u - p.gx * sd * 0.42 + 0.12, iv = v - p.gy * 0.4;
      const ir = hyp(iu, iv * 0.86);
      const hu = u * sd + 0.02 - p.gx * 0.3, hv = v - p.gy * 0.3 - 0.36;
      if (hyp(hu + 0.26, hv) < 0.27) return WHITE;
      if (hyp(hu - 0.24, hv + 0.78) < 0.13) return WHITE;
      if (ir < 0.5 * p.pup) return INK;
      if (ir < 0.72) return iv < -0.05 ? AMBER : AMBER2;
      if (ir < 0.82) return INK;
      return v > lidLine - 0.32 ? hexShade : WHITE;
    }
    // светлая «звезда» на лбу и щёки
    if (Math.abs(a) < 0.24 - Math.abs(e - 0.55) * 0.2 && e > 0.1 && e < 1.25) return CREAM;
    if (hyp((Math.abs(a) - 1.08) / 0.24, (e + 0.42) / 0.2) < 1) return PINK;
    return null;
  };
}
const BROW: RGB = hex('#1d2170');
const hexShade: RGB = hex('#c9d0f5');

const MR: V3 = [10, 12.5, 8.6];
function muzzleDec(p: Pose): Dec {
  return (q) => {
    const x = q[0] / MR[0], y = q[1] / MR[1], z = q[2] / MR[2];
    if (x < 0.05) return null;
    const ay = Math.abs(y);
    // ноздри
    if (hyp((ay - 0.36) / 0.15, (z - 0.42) / 0.17) < 1) return MOUTH;
    const c = -0.24 + p.smile * (y * y * 1.1 - 0.12);
    if (p.mouth > 0.06) {
      const h = 0.72 * p.mouth;
      const top = c + 0.05, bot = c - h;
      const wv = 0.3 + 0.32 * Math.min(1, p.mouth + Math.max(0, p.smile) * 0.6);
      if (ay < wv) {
        const e = Math.sqrt(1 - (ay / wv) ** 2);
        const mid = (top + bot) / 2, hh = ((top - bot) / 2) * (p.smile > 0.2 ? 1 : e);
        const lo = p.smile > 0.2 ? top - (top - bot) * e : mid - hh;
        const hi = p.smile > 0.2 ? top : mid + hh;
        if (z < hi && z > lo) return z < lo + h * 0.4 && p.mouth > 0.3 ? TONGUE : MOUTH;
      }
      if (p.mouth > 0.3) return null;
    }
    if (Math.abs(z - c) < 0.11 && ay < 0.62) return MOUTH;
    return null;
  };
}

/** Собрать тело. */
export function heroPrims(p: Pose, b: Bones): Prim[] {
  const { body, bc, head, hc, horn } = b;
  const s = p.sq;
  const wide = 1 + s * 0.35, tall = 1 - s * 0.5;
  const out: Prim[] = [];
  const belly: Dec = (_q, n, pt) => {
    const d = [pt[0] - bc[0], pt[1] - bc[1], pt[2] - bc[2]] as V3;
    const u = d[0] * body.u[0] + d[1] * body.u[1] + d[2] * body.u[2];
    const f = d[0] * body.f[0] + d[1] * body.f[1] + d[2] * body.f[2];
    const y = d[0] * body.s[0] + d[1] * body.s[1] + d[2] * body.s[2];
    if (u < -5 + f * 0.25 + (y * y) * 0.004) return CREAM;
    // седло тёмных пятен на спине
    if (u > 4 && hyp((f + 7) / 6, (Math.abs(y) - 8) / 4.5) < 1) return NAVY;
    if (u > 4 && hyp((f + 17) / 3, (y - 1) / 4) < 1) return NAVY;
    return null;
  };
  out.push(ell(at(bc, body, [-4, 0, 0]), body, [19 * wide, 15.5 * wide, 15 * tall], BLUE, 0, belly));
  out.push(ell(at(bc, body, [9, 0, 2]), body, [13 * wide, 14 * wide, 14.5 * tall], BLUE, 6, belly));
  // шея — чтобы голова не отрывалась
  out.push(cone(at(bc, body, [8, 0, 5]), at(hc, head, [-5, 0, -6]), 10.5, 10, BLUE, 6));
  // голова
  out.push(ell(hc, head, HR, BLUE, 4, headDec(p)));
  const jaw = p.mouth * 1.6;
  out.push(ell(at(hc, head, [14, 0, -8 - jaw * 0.4]), head, [MR[0], MR[1], MR[2] + jaw * 0.5], CREAM, 1.5, muzzleDec(p)));
  // чёлка
  for (const [y, z, r] of [[0, 15, 5], [4.2, 14, 3.6], [-4.2, 14, 3.6]] as V3[]) out.push(ell(at(hc, head, [7, y, z]), basis(0, -0.7, 0, head), [r * 1.5, r * 0.85, r], CREAM, 1));
  // уши: лист, розовый внутри
  for (const sd of [1, -1]) {
    const lift = sd > 0 ? p.earL : p.earR;
    const root = at(hc, head, [-3, sd * 16, 7]);
    const em = earBasis(head, sd, lift);
    out.push(ell(at(root, em, [10, 0, 0]), em, [12.5, 3.2, 7], BLUE, 1.5, (q, n) => (q[1] > 0.4 && hyp((q[0] - 0.5) / 9, q[2] / 4.4) < 1 ? PINK : null)));
  }
  // рога-подкова
  const ch = p.charge;
  const hot: Ramp = STEEL.map((c, i) => [mix(c[0], [255, 255, 255, 255, 255][i], ch), mix(c[1], [190, 225, 250, 255, 255][i], ch), mix(c[2], [60, 90, 170, 230, 255][i], ch)] as RGB);
  out.push(horse(horn, head, 12, 4.6, 11, RED, (q) => (q[2] > 4 ? hot : q[2] > 3 ? [INK, INK, INK, INK] : null)));
  // ноги
  const hips: V3[] = [[11, 9, -4], [11, -9, -4], [-14, 9, -4], [-14, -9, -4]];
  for (let i = 0; i < 4; i++) {
    const h = at(bc, body, hips[i]);
    const f = p.feet[i];
    const ankle: V3 = [f[0], f[1], f[2] + 6];
    const up = norm([h[0] - ankle[0], h[1] - ankle[1], h[2] - ankle[2]]);
    out.push(cone(h, ankle, i > 1 ? 7.6 : 6.6, 5.4, BLUE, 4));
    out.push(cone([f[0] + up[0] * 6.5, f[1] + up[1] * 6.5, f[2] + 7.5], [f[0], f[1], f[2] + 5.4], 5.6, 6, CREAM));
    out.push(cone([f[0], f[1], f[2] + 4.6], [f[0], f[1], f[2] + 3.2], 6.2, 6.4, HOOF));
  }
  // хвост и гайка
  const t = p.tail;
  for (let i = 0; i + 1 < t.length; i++) out.push(cone(t[i], t[i + 1], 2.6 - i * 0.2, 2.4 - i * 0.2, BLUE, i ? 0 : 3));
  const n = t.length;
  const td = norm(add(t[n - 1], t[n - 2], -1));
  const side = norm(Math.abs(td[2]) > 0.9 ? [1, 0, 0] : [-td[1], td[0], 0]);
  const upv: V3 = [td[1] * side[2] - td[2] * side[1], td[2] * side[0] - td[0] * side[2], td[0] * side[1] - td[1] * side[0]];
  out.push(shape(add(t[n - 1], td, 4), { f: td, s: side, u: upv }, 9, nut(6, 2.9, 2.8), STEEL));
  return out;
}
function earBasis(head: M3, sd: number, lift: number): M3 {
  const f = norm(dir(head, [-0.25, sd * Math.cos(lift), Math.sin(lift)]));
  const fw = head.f;
  // плоскость уха смотрит вперёд
  const k = f[0] * fw[0] + f[1] * fw[1] + f[2] * fw[2];
  const s = norm(add(fw, f, -k));
  const u: V3 = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]];
  return { f, s, u };
}
/** Шестигранная гайка: плоскость f–u, ось s. */
export function nut(R: number, r: number, h: number) {
  return (x: number, y: number, z: number) => {
    const ax = Math.abs(x), az = Math.abs(z);
    const hexd = Math.max(ax * 0.866 + az * 0.5, az) - R;
    return Math.max(hexd, r - hyp(x, z), Math.abs(y) - h);
  };
}
