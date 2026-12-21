// Герой «Надвое»: демон-актёр. В нашем мире — раскрашенное лицо, алая грива и обломанный рог;
// по ту сторону разреза у той же позы другое тело: четыре руки, целые рога, грива-пламя.
import { shape, add, at, basis, clamp, cone, dir, ell, hex, hyp, len, mix, norm, project, sub, W, H, CAM, type Dec, type M3, type Prim, type Px, type Ramp, type RGB, type V3 } from '../engine/all';

const R = (...h: string[]): Ramp => h.map(hex);
const MANE = R('#6b0f3a', '#b3123f', '#ee2b3b', '#ff6b4a');
const MANE2 = R('#4a0a34', '#8a0f3a', '#c71d3d', '#ee3b41');
const FACE = R('#a98ac4', '#dcc3dc', '#fff1e2', '#ffffff');
const ROBE = R('#0c0a26', '#17153f', '#26255f', '#40418a');
const GOLD = R('#7a3a1c', '#c47a1c', '#f9bd2c', '#ffe88a', '#ffffff');
const CREAM = R('#a98ac4', '#e2c9d2', '#fff4df', '#ffffff');
const HORN = R('#150d2a', '#2a1c44', '#4b3567', '#8a6fa0', '#fff1e2');
const SOLE = R('#0c0a26', '#1c1436', '#3a2850', '#5a4070');
const LACE = R('#6b0f3a', '#b3123f', '#ee2b3b', '#ff8a6a');
// та сторона
const D_SKIN = R('#07131f', '#0b2433', '#114050', '#1c6a74', '#c8fff0');
const D_FIRE = R('#0a7f96', '#0fb3b4', '#39e6c6', '#c9ffe6');
const D_FIRE2 = R('#0a5f86', '#0c8fa0', '#17c9b9', '#6df5d0');
const D_CLOTH = R('#1c0426', '#3a0a3e', '#6b1450', '#a8265c');
const D_HORN = R('#7a2a1c', '#d47a1c', '#ffd23c', '#fff6b0', '#ffffff');
const D_GOLD = R('#4a0a34', '#b3123f', '#ff4a3c', '#ffb06a');
export const INK: RGB = hex('#120824');
export const INK2: RGB = hex('#04060f');
const WHITE: RGB = hex('#ffffff');
const RED: RGB = hex('#e3203a');
const DRED: RGB = hex('#8a0f3a');
const YEL: RGB = hex('#ffd23c');
const MOUTH: RGB = hex('#3a0626');
const TONGUE: RGB = hex('#ff5a62');
const TEAL: RGB = hex('#6df5d0');
const TEAL2: RGB = hex('#17c9b9');

export interface Pose {
  o: V3; // таз
  yaw: number; pit: number; rol: number; // таз
  tw: number; bend: number; lean: number; // грудь относительно таза: поворот, наклон (плюс — назад), крен
  hy: number; hp: number; hr: number; // голова относительно груди
  sq: number;
  shx?: [V3, V3]; // плечо тянется вслед за далёкой кистью
  elb?: [V3, V3]; elbD?: [V3, V3]; // локти, найденные решателем (наш облик и тот)
  hands: [V3, V3]; // мир: рука со стороны +s, рука со стороны −s
  feet: [V3, V3];
  fy: [number, number]; // курс ступней
  mane: V3[][];
  rope: V3[][];
  slv: [V3, V3]; // низ рукавов
  hilt: V3; blade: V3; // рукоять и направление клинка
  out: number; // сколько клинка видно: 0 в ножнах … 1
  sheath: { p: V3; d: V3 };
  lid: number; brow: number; gx: number; gy: number; cross: number; pup: number; mouth: number; grin: number; happy: number; puff: number;
  fold: number; // нижние руки опущены, пока верхние вкладывают меч
  knee: number; // колени наружу (сидит)
  shine: number; // блик бежит по клинку 0…1, иначе <0
}
export const BL = 92; // длина клинка
export const DK = 1.3;
export interface Bones { hip: M3; chest: M3; cc: V3; neck: V3; head: M3; hc: V3; sh: [V3, V3]; crown: V3 }
export function bones(p: Pose, k = 1): Bones {
  const hip = basis(p.yaw, p.pit, p.rol);
  const chest = basis(p.tw, p.bend, p.lean, hip);
  const cc = at(at(p.o, hip, [0, 0, 6]), chest, [0, 0, (14 - p.sq * 3) * k]);
  const neck = at(cc, chest, [1, 0, 13 * k]);
  const head = basis(p.hy, p.hp, p.hr, chest);
  const hc = at(neck, head, [3, 0, 12 - p.sq * 2 + Math.min(2, Math.abs(p.hy) * 1.7)]); // оглядываясь, приподнимает подбородок над плечом
  return { hip, chest, cc, neck, head, hc, sh: [0, 1].map((i) => { const v = at(cc, chest, [0, (i ? -16.5 : 16.5) * k, 7 * k]); return p.shx ? add(v, p.shx[i]) : v; }) as [V3, V3], crown: at(hc, head, [-5, 0, 9]) };
}
/** Сгиб руки или ноги: две кости, сустав смотрит в сторону pole. */
export function joint(a: V3, b: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub(b, a), L = Math.min(len(d), l1 + l2 - 0.01) || 1, n = norm(d);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pk = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  const q = norm(add(pole, n, -pk));
  return add(add(a, n, x), q, h);
}

export const armPole = (chest: M3, sd: number): V3 => add(add([0, 0, -0.55], chest.s, sd), chest.f, -0.35);
/** Нижняя пара рук той стороны: плечо и кисть. */
export const lowArm = (b: Bones, k: number, sd: number, T: number, fold = 0): [V3, V3] => { const w = Math.sin(T * 2.3 + sd) * 2 + 3; return [at(b.cc, b.chest, [-1, sd * 13 * (k / DK), -3]), at(b.cc, b.chest, [7 + w + fold * (sd > 0 ? 8 : -10), sd * (31 + w - fold * (sd > 0 ? 9 : 0)), -18 - w - fold * 5])]; };
/** Твёрдые части тела — преграды для рук, меча и гривы. */
export function solids(p: Pose, b: Bones, k: number, T: number): { body: Prim[]; legs: Prim[]; head: Prim[]; horn: Prim[]; low: Prim[] } {
  const N: Ramp = [], body = [ell(b.cc, b.chest, [10.5 * k, 17.5 * k, 13.5 * k], N), ell(at(p.o, b.hip, [0, 0, 6.2]), b.hip, [11.5, 13.6, 10], N)];
  const legs: Prim[] = [];
  for (let i = 0; i < 2; i++) { const [h, kn, lo] = legOf(p, b.hip, i); legs.push(cone(h, kn, 9.4, 9.6, N), cone(kn, lo, 9.6, 9.2, N), cone(p.feet[i], at(p.feet[i], basis(p.fy[i]), [7, 0, 1]), 5, 5, N)); }
  const head = [ell(b.hc, b.head, HR, N), ell(at(b.hc, b.head, [8, 0, -8.6 - p.mouth * 1.2]), b.head, [7.6, 9.4 + p.puff * 3, 6.4], N), ell(at(b.hc, b.head, [-5.5, 0, 3.5]), b.head, [14.5, 18.5, 17], N), ell(at(b.hc, b.head, [6, 0, 14.5]), basis(0, 0.4, 0, b.head), [9, 9.5, 5.4], N)];
  const horn: Prim[] = [], dem = k > 1.02, P: V3[] = dem ? [[1, 9, 10], [4, 20, 15], [6, 28, 27], [3, 25, 42], [-2, 16, 52]] : [[1, 9, 10], [2, 18, 16], [2, 24, 27], [-1, 22, 39], [-5, 17, 47]];
  for (const sd of dem ? [1, -1] : [1]) for (let i = 0; i < 4; i++) horn.push(cone(at(b.hc, b.head, [P[i][0], P[i][1] * sd, P[i][2]]), at(b.hc, b.head, [P[i + 1][0], P[i + 1][1] * sd, P[i + 1][2]]), 5 - i, 4 - i, N));
  if (!dem) horn.push(cone(at(b.hc, b.head, [1, -9, 10]), at(b.hc, b.head, [2, -15, 15.5]), 4.8, 4.2, N));
  const low = dem ? [1, -1].flatMap((sd) => { const [s0, h] = lowArm(b, k, sd, T, p.fold), el = joint(s0, h, 17, 17, add([0, 0, -0.4], b.chest.s, sd)); return [cone(s0, el, 6, 4.6, N), cone(el, h, 4.8, 4.2, N)]; }) : [];
  return { body, legs, head, horn, low };
}
/** Нога: бедро, колено, низ голени. */
export function legOf(p: Pose, hip: M3, i: number): [V3, V3, V3] {
  const sd = i ? -1 : 1, h = at(p.o, hip, [0, sd * 7, 0]), f = p.feet[i], an: V3 = [f[0], f[1], f[2] + 5];
  const kn = joint(h, an, 16, 16, add(add(hip.f, hip.s, sd * (0.45 + p.knee)), [0, 0, 0.2]));
  const lo = add(an, sub(kn, an), 0.12), up = f[2] + 9.6; // край штанов метёт по земле, а не под ней
  kn[2] = Math.max(kn[2], up + 0.4); lo[2] = Math.max(lo[2], up);
  return [h, kn, lo];
}

const HR: V3 = [14.5, 15.5, 16];
function faceDec(p: Pose, dem: boolean): Dec {
  const line: RGB = dem ? TEAL : RED;
  return (q) => {
    const x = q[0] / HR[0], y = q[1] / HR[1], z = q[2] / HR[2];
    if (x < -0.05) return dem ? null : MANE2;
    const l = hyp(x, y, z) || 1;
    const a = Math.atan2(y, x), e = Math.asin(clamp(z / l, -1, 1));
    const aa = Math.abs(a), sg = a > 0 ? 1 : -1;
    // глаза: крупные, косые, злые
    const u = (aa - 0.47) / 0.33, v = (e - 0.1 - u * 0.1) / 0.31;
    const r = hyp(u, v);
    const bt = p.brow; // +1 гнев, −1 удивление
    const bv = v - 1.38 - u * (0.1 + bt * 0.42) + Math.max(0, bt) * 0.42 + Math.min(0, bt) * 0.35;
    if (dem) {
      // ни белков, ни зрачков: два косых раскалённых прореза, под ними трещина пасти
      const dv = v + 0.05 - u * 0.75, wd = (0.5 - p.lid * 0.42) * (1 - u * u * 0.62);
      if (p.happy > 0.5 || p.lid > 0.9) { if (Math.abs(dv) < 0.13 && Math.abs(u) < 1) return TEAL; }
      else if (Math.abs(u) < 1.15 && Math.abs(dv) < wd) return Math.abs(dv) < wd * 0.55 ? WHITE : TEAL;
      if (aa < 0.95) {
        const o = 0.1 + p.mouth * 0.2, my = -0.5 + aa * aa * 0.62, t = e - my, z0 = 0.075 * (((aa * 7.5) % 1) * 2 - 1);
        const hh = o * (1 - (aa / 0.95) ** 2) + 0.03;
        if (Math.abs(t) < hh) return Math.abs(t) > hh - 0.05 - Math.abs(z0) && aa < 0.8 ? D_TOOTH : t * t < hh * hh * 0.3 ? WHITE : TEAL;
      }
      if (aa > 0.25 && aa < 1.4 && Math.abs(e - 0.62 - (aa - 0.25) * 0.3) < 0.05) return TEAL2;
      return null;
    }
    if (Math.abs(bv) < 0.27 - Math.max(0, u) * 0.1 && u > -1.05 && u < 1.25) return dem ? TEAL : INK;
    if (r < 1.16) {
      if (p.happy > 0.5) return Math.abs(v - 0.3 + u * u * 0.75) < 0.2 && Math.abs(u) < 0.98 ? (dem ? TEAL : INK) : null;
      if (p.lid > 0.92) return Math.abs(v + 0.4 - u * u * 0.45) < 0.2 && Math.abs(u) < 0.98 ? (dem ? TEAL : INK) : null;
      const top = 1.2 - p.lid * 2.1 + u * bt * 0.42 - Math.max(0, bt) * 0.28;
      if (v > top) return v < top + 0.26 ? INK : null;
      if (r > 0.96) return INK;
      if (dem) {
        const iu = u - (p.gx * 0.3 + p.cross * -sg * 0.0) * sg;
        return Math.abs(iu) < 0.17 && Math.abs(v) < 0.75 ? INK2 : hyp(iu, v) < 0.62 ? WHITE : TEAL;
      }
      const iu = u - p.gx * sg * 0.42 + p.cross * 0.5, iv = v - p.gy * 0.4;
      const ir = hyp(iu, iv);
      if (hyp(iu * sg + 0.18, iv - 0.2) < 0.17) return WHITE;
      if (ir < 0.34 * p.pup) return INK;
      if (ir < 0.52 * Math.max(0.8, p.pup)) return YEL;
      if (ir < 0.62 * Math.max(0.8, p.pup)) return INK;
      return v > top - 0.3 ? SHADE : WHITE;
    }
    // кумадори — грим мышц: ото лба, от угла глаза, по скуле
    const st = (cu: number, cv: number) => Math.abs(cv) < cu;
    if (aa < 0.5 && e > 0.55 && st(0.075, aa - 0.13 - (e - 0.55) * 0.3)) return line;
    if (aa > 0.62 && aa < 1.45 && st(0.085 * (1 - (aa - 0.62) * 0.5), e - 0.32 - (aa - 0.62) * 0.75)) return line;
    if (aa > 0.24 && aa < 1.3 && st(0.1 * (1.25 - aa * 0.6), e + 0.3 - Math.pow(aa - 0.24, 1.5) * 0.34)) return line;
    if (aa > 0.5 && aa < 1.2 && st(0.06, e + 0.6 - (aa - 0.5) * 0.35)) return line;
    // рот
    const g = p.grin, m = p.mouth;
    const cy = -0.62 + g * (aa * aa * 0.55 - 0.06);
    const wv = 0.4 + 0.1 * m;
    if (m > 0.08) {
      const k = 1 - (aa / wv) ** 2;
      if (k > 0) {
        const hh = 0.27 * m * Math.sqrt(k);
        const t = e - cy;
        if (Math.abs(t) < hh + 0.055) {
          if (Math.abs(t) > hh) return dem ? TEAL2 : DRED;
          // клыки
          const fx = Math.abs(aa - wv * 0.55);
          if (t > hh - 0.17 * (1 - fx / 0.1) && fx < 0.1) return WHITE;
          if (t < -hh + 0.13 * (1 - fx / 0.09) && fx < 0.09) return WHITE;
          if (t > hh - 0.07) return WHITE;
          return dem ? TEAL : t < -hh * 0.2 && m > 0.35 ? TONGUE : MOUTH;
        }
      }
    } else if (aa < wv) {
      const t = e - cy + (g < 0 ? aa * 0.1 : 0);
      if (Math.abs(t) < 0.055) return dem ? TEAL2 : DRED;
      if (Math.abs(aa - wv * 0.7) < 0.055 && t > -0.16 && t < 0) return WHITE;
    }
    return null;
  };
}
const D_TOOTH: RGB = hex('#0b2433');
const SHADE: RGB = hex('#d9c9ee');

/** Плоский мягкий короб: рукав. */
const slab = (a: number, b: number, c: number) => (x: number, y: number, z: number) => {
  const e = 2.6, qa = Math.abs(x) - a + e, qb = Math.abs(y) - b + e, qc = Math.abs(z) - c + e;
  return Math.min(Math.max(qa, qb, qc), 0) + hyp(Math.max(qa, 0), Math.max(qb, 0), Math.max(qc, 0)) - e;
};
/** Полосы прядей. */
const strands = (m: Ramp, d: Ramp): Dec => (q, n, pt) => (Math.sin(pt[0] * 0.9 + pt[1] * 0.9 + n[2] * 5 + Math.sin(pt[2] * 0.12) * 2) > 0.62 ? d : m);
export function heroPrims(p: Pose, b: Bones, dem: boolean, T: number): Prim[] {
  const { hip, chest, cc, head, hc, sh } = b;
  const k = dem ? DK : 1;
  const out: Prim[] = []; let tagged = 0;
  const tag = (g: string) => { while (tagged < out.length) out[tagged++].g = g; };
  const cloth = dem ? D_CLOTH : ROBE, skin = dem ? D_SKIN : FACE, trim = dem ? D_GOLD : GOLD, mn = dem ? D_FIRE : MANE, mn2 = dem ? D_FIRE2 : MANE2;
  const mark: RGB = dem ? TEAL : hex('#fff1e2');
  const front = Math.sin(p.yaw + p.tw);
  void front;
  // ——— туловище ———
  const lapel: Dec = (_q, _n, pt) => {
    const d = sub(pt, cc);
    const s = d[0] * chest.s[0] + d[1] * chest.s[1] + d[2] * chest.s[2], u = d[0] * chest.u[0] + d[1] * chest.u[1] + d[2] * chest.u[2], f = d[0] * chest.f[0] + d[1] * chest.f[1] + d[2] * chest.f[2];
    if (dem) {
      // разрез в груди светится
      if (f > 0) {
        const c = Math.abs(s * 0.8 + (u - 1) * 0.6);
        if (c < 1.1 && Math.abs(s) < 10) return WHITE;
        if (c < 2.4 && Math.abs(s) < 11) return TEAL;
        if (Math.abs(Math.abs(s) - 5 - u * 0.2) < 0.7 && u < -2) return TEAL2;
      }
      return null;
    }
    if (f > 0 && u > -9) {
      const w = (u + 9) * 0.52;
      if (Math.abs(s) < w - 2.6) return FACE;
      if (Math.abs(s) < w) return GOLD;
    }
    return null;
  };
  out.push(ell(cc, chest, [10.5 * k, 17.5 * k, 13.5 * k], dem ? D_SKIN : cloth, 0, lapel));
  out.push(ell(at(p.o, hip, [0, 0, 6]), hip, [9.5, 12, 10], cloth, 5));
  // пояс-жгут
  const twist: Dec = (_q, _n, pt) => (Math.sin((pt[2] + (pt[0] + pt[1]) * 1.1) * 1.05) > 0.25 ? trim : [trim[0], trim[0], trim[1], trim[2]]);
  out.push(ell(at(p.o, hip, [0, 0, 6.5]), hip, [11.5, 13.6, 4], trim, 0, twist));
  tag('body');
  // огромный бант жгута за спиной: виден даже спереди
  for (const sd of [1, -1]) {
    const bm = basis(0, 0, sd * 0.62, chest);
    out.push(ell(at(cc, chest, [-12 * k, sd * 11, 4]), bm, [3.6, 11, 6.2], trim, 0, twist));
  }
  out.push(ell(at(cc, chest, [-13 * k, 0, 1]), chest, [4, 4.4, 4.4], trim, 0, twist));
  tag('bow');
  for (const r of p.rope) for (let i = 0; i + 1 < r.length; i++) out.push(cone(r[i], r[i + 1], i === r.length - 2 ? 2.2 : 1.7, i === r.length - 2 ? 3.4 : 1.7, i === r.length - 2 ? LACE : trim, 0, i === r.length - 2 ? undefined : twist));
  tag('rope');
  // ——— ноги: широкие штаны-хакама, белые носки, сандалии ———
  for (let i = 0; i < 2; i++) {
    const sd = i ? -1 : 1;
    void sd;
    const f = p.feet[i];
    const fm = basis(p.fy[i]);
    const an: V3 = [f[0], f[1], f[2] + 5];
    const [h, kn, lo] = legOf(p, hip, i);
    const pleat: Dec = (_q, n, pt) => {
      if (pt[2] < an[2] + 3.2 && !dem) return trim;
      const s = (pt[0] - an[0]) * fm.s[0] + (pt[1] - an[1]) * fm.s[1];
      return Math.abs(((s + 50) % 5) - 2.5) < 0.55 && n[2] < 0.6 ? [cloth[0], cloth[0], cloth[1], cloth[1]] : null;
    };
    out.push(cone(h, kn, 9.4, 9.6, cloth, 3, pleat));
    out.push(cone(kn, lo, 9.6, 9.2, cloth, 3, pleat));
    tag('leg');
    out.push(ell(at(f, fm, [3.4, 0, 4]), fm, [8, 4.8, 3.6], dem ? D_SKIN : CREAM, 0));
    out.push(ell(at(f, fm, [3.4, 0, 1.3]), fm, [9, 5.3, 1.6], SOLE, 0));
    tag('foot');
  }
  // ——— руки ———
  const arms: [V3, V3, V3, number][] = [];
  for (let i = 0; i < 2; i++) arms.push([sh[i], p.hands[i], p.slv[i], i ? -1 : 1]);
  for (const [s0, h, sl, sd] of arms) {
    const el = (dem ? p.elbD : p.elb)?.[sd > 0 ? 0 : 1] ?? joint(s0, h, 17 * k, 17 * k, armPole(chest, sd));
    if (dem) {
      out.push(cone(s0, el, 7.2, 5.6, D_SKIN, 3, veins));
      out.push(cone(el, h, 5.8, 4.8, D_SKIN, 2, veins));
      out.push(cone(add(h, sub(el, h), 0.3), add(h, sub(el, h), 0.12), 6, 6, trim, 0));
    } else {
      out.push(cone(s0, el, 8.6, 8.8, cloth, 3));
      // раструб рукава и свисающий мешок
      const w = add(h, sub(el, h), 0.46); // манжета кончается раньше кисти: в ней не тонут ножны и рукоять
      const edge: Dec = (_q, _n, pt) => (len(sub(pt, h)) < 8.8 ? trim : null);
      out.push(cone(el, w, 8.6, 7.2, cloth, 3, edge));
      const mid = add(el, sub(h, el), 0.42);
      const uu = norm(sub(mid, sl));
      let al = sub(h, el);
      al = norm(add(al, uu, -(al[0] * uu[0] + al[1] * uu[1] + al[2] * uu[2])));
      tag('arm' + (sd > 0 ? 0 : 1));
      const nn: V3 = [al[1] * uu[2] - al[2] * uu[1], al[2] * uu[0] - al[0] * uu[2], al[0] * uu[1] - al[1] * uu[0]];
      const hgt = len(sub(mid, sl)) / 2 + 4, c = add(add(mid, uu, 4 - hgt), al, -1);
      out.push(shape(c, { f: al, s: nn, u: uu }, hyp(13, 4, hgt), slab(12.5, 3.6, hgt), cloth, (q) => {
        if (q[0] > 11.2) return LACE;
        if (q[2] < 3.4 - hgt || q[0] > 9.8) return trim;
        const r = hyp(q[0] + 1.4, q[2] + 1.5);
        return r < 7.2 && Math.abs(q[0] * 0.72 + q[2] * 0.7 + 2) > 1.3 && (r > 4.4) ? mark : null;
      }));
    }
    tag(dem ? 'arm' + (sd > 0 ? 0 : 1) : 'slv' + (sd > 0 ? 0 : 1));
    // кисть
    out.push(ell(h, chest, [4.6, 4.6, 4.8], skin, 0, dem ? undefined : (q) => (Math.abs(q[2] - 1.5) < 0.8 ? RED : null)));
    tag('hand' + (sd > 0 ? 0 : 1));
  }
  if (dem) {
    // нижняя пара рук: когти перебирают воздух
    for (const sd of [1, -1]) {
      const [s0, h] = lowArm(b, k, sd, T, p.fold);
      const el = joint(s0, h, 17, 17, add([0, 0, -0.4], chest.s, sd));
      out.push(cone(s0, el, 6, 4.6, D_SKIN, 3, veins), cone(el, h, 4.8, 3.8, D_SKIN, 2, veins), ell(h, chest, [4.2, 4.2, 4.2], D_SKIN, 0));
      for (let j = -1; j < 2; j++) {
        const g = Math.sin(T * 5 + j * 1.3 + sd) * 1.5;
        out.push(cone(at(h, chest, [2, j * 3, 0]), at(h, chest, [9, j * 4.4, -3 + g]), 1.7, 0.7, D_HORN));
      }
    }
  }
  tag('low');
  // ——— голова ———
  out.push(cone(b.neck, hc, 7.5, 9, skin, 0));
  out.push(ell(hc, head, HR, skin, 0, faceDec(p, dem)));
  out.push(ell(at(hc, head, [8, 0, -8.6 - p.mouth * 1.2]), head, [7.6, 9.4 + p.puff * 3, 6.4], skin, 4, faceJaw(p, hc, head, dem)));
  out.push(ell(at(hc, head, [15.4, 0, -2.6]), head, [2.6, 2.7, 2.3], skin, 1.5));
  tag('head');
  // ——— рога ———
  for (const sd of [1, -1]) {
    const whole = dem || sd > 0;
    const pts: V3[] = whole
      ? (dem ? [[1, 9, 10], [4, 20, 15], [6, 28, 27], [3, 25, 42], [-2, 16, 52]] : [[1, 9, 10], [2, 18, 16], [2, 24, 27], [-1, 22, 39], [-5, 17, 47]]).map((v) => [v[0], v[1] * sd, v[2]] as V3)
      : [[1, -9, 10], [2, -15, 15.5]];
    const rd = dem ? [5.2, 4.8, 3.8, 2.6, 0.5] : [4.8, 4.2, 3.3, 2.2, 0.5];
    const ring: Dec = (_q, _n, pt) => { const d = len(sub(pt, at(hc, head, pts[1]))); return whole && Math.abs(d - 3.5) < 1.1 && !dem ? GOLD : null; };
    for (let i = 0; i + 1 < pts.length; i++) out.push(cone(at(hc, head, pts[i]), at(hc, head, pts[i + 1]), rd[i], rd[i + 1], dem ? D_HORN : HORN, 0, ring));
    if (!whole) {
      const e = basis(0, 0, 0, head);
      out.push(ell(at(hc, head, [2, -16.6, 17]), { f: e.f, s: norm(dir(head, [0, -0.72, 0.69])), u: norm(dir(head, [0, 0.69, 0.72])) }, [3.4, 1, 3.4], FACE, 0));
    }
  }
  tag('horn');
  // ——— грива ———
  const st = strands(mn, mn2);
  out.push(ell(at(hc, head, [-5.5, 0, 3.5]), head, dem ? [12, 15.5, 14] : [14.5, 18.5, 17], mn, 0, st));
  // чуб надо лбом и две пряди вдоль лица
  out.push(ell(at(hc, head, [6, 0, 14.5]), basis(0, 0.4, 0, head), [9, 9.5, 5.4], mn, 2, st));
  // колючие вихры на затылке и макушке
  for (const [x, y, z, l] of [[-6, 0, 13, 17], [-9, 9, 10, 16], [-9, -9, 10, 16], [-13, 5, 3, 15], [-13, -5, 3, 15], [-6, 14, 4, 13], [-6, -14, 4, 13]]) {
    const d = norm([x * 1.2, y * 1.15, z * (dem ? 2.6 : 0.75)]), f = dem ? 1.5 + Math.sin(T * 11 + x + y) * 0.3 : 1;
    const a = at(hc, head, [x, y, z]);
    out.push(cone(a, at(a, head, [d[0] * l * f, d[1] * l * f, d[2] * l * f]), 7, 0.8, mn, 3, st));
  }
  tag('hair');
  for (const c of p.mane) {
    if (dem && c.length < 6) continue;
    const n = c.length - 1;
    for (let i = 0; i < n; i++) {
      const w = (t: number) => (t < 0.35 ? mix(7, 8.8, t / 0.35) : mix(8.8, 1, (t - 0.35) / 0.65)) * (c.length > 5 ? 1 : 0.56);
      let A = c[i], B = c[i + 1];
      if (dem) { // пламя: пряди рвутся вверх и дрожат
        const f = (t: number, v: V3): V3 => add(v, [Math.sin(T * 9 + t * 7 + c[0][1]) * t * 6, 0, t * t * 62 + Math.sin(T * 13 + t * 9 + c[0][0]) * t * 5]);
        A = f(i / n, A); B = f((i + 1) / n, B);
      }
      const q = cone(A, B, w(i / n), w((i + 1) / n), mn, 3, st);
      out.push(q);
    }
  }
  if (dem) for (const q of out) if (q.mat === D_FIRE) { q.flat = true; q.noShadow = true; }
  tag('lock');
  // ——— ножны и рукоять ———
  const sp = p.sheath;
  let a = sp.p;
  const drop = norm(sub([0, 0, -1], [sp.d[0] * -sp.d[2], sp.d[1] * -sp.d[2], sp.d[2] * -sp.d[2]]));
  const N = 5;
  for (let i = 1; i <= N; i++) {
    const t = i / N;
    const c = add(add(sp.p, sp.d, t * (BL + 1)), drop, -t * t * 7 * -1);
    out.push(cone(a, c, 2.5, 2.4, dem ? SOLE : i === 1 || i === N ? GOLD : LACE, 0, i === 2 ? (_q, _n, pt) => (Math.sin(pt[0] + pt[1] + pt[2] * 1.5) > 0 ? GOLD : null) : undefined));
    a = c;
  }
  tag('sheath');
  const bd = p.blade;
  const wrapd: Dec = (_q, _n, pt) => { const d = sub(pt, p.hilt); const t = d[0] * bd[0] + d[1] * bd[1] + d[2] * bd[2]; return Math.abs(((t + 60) % 4) - 2) < 0.7 ? CREAM : null; };
  out.push(cone(add(p.hilt, bd, -11), add(p.hilt, bd, 7), 2.2, 2.2, dem ? D_CLOTH : ROBE, 0, wrapd));
  out.push(cone(add(p.hilt, bd, -12.5), add(p.hilt, bd, -10.5), 2.7, 2.7, trim, 0));
  out.push(cone(add(p.hilt, bd, 7.6), add(p.hilt, bd, 8.8), 5, 5, trim, 0));
  tag('hilt');
  return out;
}
const veins: Dec = (_q, _n, pt) => (Math.sin(pt[2] * 0.55 + Math.sin((pt[0] + pt[1]) * 0.35) * 2.2) > 0.93 ? TEAL2 : null);
function faceJaw(p: Pose, hc: V3, head: M3, dem: boolean): Dec {
  const f = faceDec(p, dem);
  return (_q, n, pt) => {
    const d = sub(pt, hc);
    const v: V3 = [d[0] * head.f[0] + d[1] * head.f[1] + d[2] * head.f[2], d[0] * head.s[0] + d[1] * head.s[1] + d[2] * head.s[2], d[0] * head.u[0] + d[1] * head.u[1] + d[2] * head.u[2]];
    return f(v, n, pt);
  };
}
/** Точки клинка: лёгкий изгиб, как у настоящего длинного меча. */
export function bladePts(p: Pose): V3[] {
  const up = norm(sub([0, 0, 1], [p.blade[0] * p.blade[2], p.blade[1] * p.blade[2], p.blade[2] * p.blade[2]]));
  const a = add(p.hilt, p.blade, 9);
  return Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * p.out; return add(add(a, p.blade, t * BL), up, -(t * t) * 7); });
}
/** Клинок — чистые пиксельные линии: обух, сталь, кромка. Прячется за телом по глубине. */
export function paintBlade(px: Px, p: Pose, dem: boolean, mask: Uint8Array | null, side: number, glow: number): void {
  if (p.out < 0.02) return;
  const pts = bladePts(p).map((v) => { const q = project(v); return [q[0], q[1], len(sub(v, CAM)), q[3]]; });
  const cEdge = dem ? hex('#ffffff') : hex('#ffffff'), cMid = dem ? hex('#6df5d0') : hex('#c9e6ff'), cBack = dem ? hex('#0b2433') : hex('#6b7fc4'), ink = dem ? INK2 : INK;
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, y0, z0, k0] = pts[i], [x1, y1, z1] = pts[i + 1];
    const L = Math.max(1, hyp(x1 - x0, y1 - y0)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    const flip = ny < 0 ? 1 : -1;
    for (let j = 0; j <= L * 1.5; j++) {
      const t = j / (L * 1.5), g = (i + t) / n;
      const w = Math.max(1.4, 1.75 * k0) * (g > 0.93 ? (1 - g) / 0.07 + 0.2 : 1);
      const x = mix(x0, x1, t), y = mix(y0, y1, t), z = mix(z0, z1, t);
      const hot = Math.abs(g - p.shine) < 0.07 || glow > 0.5;
      for (let o = -w - 1; o <= w + 1; o += 0.5) {
        const X = Math.floor(x + nx * o * flip), Y = Math.floor(y + ny * o * flip);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const id = Y * W + X;
        if ((mask && mask[id] !== side) || px.z[id] < z) continue;
        const edge = Math.abs(o) > w;
        if (edge && px.obj[id] === 9) continue;
        px.set(X, Y, edge ? ink : hot ? WHITE : o < -w * 0.25 ? cBack : o < w * 0.45 ? cMid : cEdge);
        px.obj[id] = 9; if (!edge) px.z[id] = z - 0.5;
        px.ol[id * 3] = ink[0]; px.ol[id * 3 + 1] = ink[1]; px.ol[id * 3 + 2] = ink[2];
      }
    }
  }
}
