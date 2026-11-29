// Дубовая опушка ранней осенью: полдень сквозь листву, моховая земля в жёлудях и первых листьях.
// Слева старый дуб с дуплом (дом бельчонка), его ветка уходит над поляной вправо — с неё падают жёлуди и с неё же
// бельчонок спрыгивает при появлении. Справа замшелый пень и мухоморы, за ними папоротник и дальний лес в дымке.
// Всё приглушено: рыжий бельчонок — самое яркое пятно картины.
import { hash, hx, mixc, TAU } from '../../tools/creatures/kit/f11-mobkit';
import type { Px } from '../../tools/creatures/rig/px';
import type { Scene } from '../../tools/creatures/types';
import { face } from '../../tools/creatures/scenes/relief';

const haze = hx('#e2d6ae'), hazeLow = hx('#c3c296'), far = hx('#9fa486'), farDark = hx('#7f876e');
const canopy = [hx('#56653a'), hx('#73804a'), hx('#97a058'), hx('#c2b868'), hx('#d9c47a')];
const moss = [hx('#2f3a22'), hx('#3f4c2a'), hx('#526132'), hx('#6a773e'), hx('#89914e')];
const litter = [hx('#5a3a22'), hx('#7e5028'), hx('#a8702e'), hx('#c79a44')];
const bark = [hx('#2a2018'), hx('#3d2e22'), hx('#56422f'), hx('#73593d'), hx('#93774f')];
const fern = [hx('#2c3c24'), hx('#41562e'), hx('#5d743a'), hx('#7e9348')];
const stoneT = [hx('#4a4a40'), hx('#67675a'), hx('#8a8a78'), hx('#aaa894')];
const cap = [hx('#6e1e16'), hx('#9a2c1e'), hx('#c04a2a')], spots = hx('#e6dcc0'), stalk = hx('#d4c8a6');
export const HOME_Y = 104;
/** Where the ground meets the trees at the back, and the floor rises to it in perspective. */
const BACK = 60;

/** An acorn on the ground or on the branch: cap, nut, a glint. */
export function acornAt(p: Px, x: number, y: number, s = 1) {
  const nut = [hx('#5a3a1a'), hx('#8a5a26'), hx('#b8843a'), hx('#dcb466')];
  p.ell(x, y + 0.6 * s, 1.5 * s, 1.9 * s, nut[1]);
  p.ell(x - 0.3 * s, y + 0.3 * s, 0.8 * s, 1.2 * s, nut[2]);
  p.set(x - 0.6 * s, y, nut[3]);
  p.ell(x, y - 1.2 * s, 1.9 * s, 0.9 * s, hx('#6a5a34'));
  p.line(x - 1.4 * s, y - 1.3 * s, x + 1.3 * s, y - 1.3 * s, hx('#8e7c48'));
  p.set(x, y - 2.3 * s, hx('#4a3a20'));
}

function leafSpeck(p: Px, x: number, y: number, s: number, c: number) {
  const col = litter[c % 4];
  p.line(x, y, x + s, y - (c % 2), col);
  if (s > 1) p.set(x + 1, y + 1, mixc(col, moss[1], 0.5));
}

function mushroom(p: Px, x: number, y: number, s: number) {
  p.line(x, y, x, y - 3 * s, stalk);
  p.set(x - 1, y - 2 * s, mixc(stalk, moss[1], 0.4));
  p.ell(x, y - 3.4 * s, 2.6 * s, 1.5 * s, cap[0]);
  p.ell(x, y - 3.8 * s, 2.2 * s, 1.1 * s, (sx, sy) => (sx < x && sy < y - 3.8 * s ? cap[2] : cap[1]));
  p.set(x - 1, y - 4 * s, spots);
  if (s > 1) p.set(x + 1, y - 4.4 * s, spots);
  p.line(x - 2 * s, y - 2.6 * s, x + 2 * s, y - 2.6 * s, hx('#c8b894'));
}

function fernFrond(p: Px, x: number, y: number, len: number, lean: number, seed: number) {
  for (let i = 0; i <= len; i++) {
    const u = i / len;
    const sx = x + lean * u * len * 0.6, sy = y - u * len + u * u * len * 0.45;
    p.set(sx, sy, fern[1]);
    if (i % 2 === 0 && i < len - 1) {
      const w = (1 - u) * 5 + 1;
      for (const s of [-1, 1]) {
        p.line(sx, sy, sx + s * w, sy + 1 - s * lean * 0.3, fern[(i + (s > 0 ? 1 : 0) + seed) % 2 + 1]);
        p.set(sx + s * w, sy + 1, fern[3]);
      }
    }
  }
}

function farForest(p: Px) {
  for (let y = 0; y < BACK + 6; y++) {
    const u = y / (BACK + 6);
    for (let x = 0; x < 160; x++) p.set(x, y, mixc(haze, hazeLow, u * 0.9 + 0.05 * Math.sin(x * 0.07 + y * 0.03)));
  }
  // Far trunks: pale, thin, more of them toward the back.
  for (let i = 0; i < 16; i++) {
    const x = 34 + hash(i, 3) * 126, w = 1 + hash(i, 5) * 2.2, near = hash(i, 7);
    const c = mixc(far, farDark, near * 0.7);
    p.rect(Math.round(x), 4 + Math.round(hash(i, 9) * 10), Math.round(x + w), BACK + 2, c);
    p.line(x + w, 10, x + w, BACK, mixc(c, haze, 0.35));
  }
  // The far canopy in soft clumps, lit from upper right.
  for (let i = 0; i < 46; i++) {
    const x = 20 + hash(i, 11) * 150, y = hash(i, 13) * 24 - 2, r = 4 + hash(i, 17) * 7;
    p.ell(x, y, r, r * 0.7, (sx, sy) => mixc(canopy[1 + Math.floor(hash(i, 19) * 3)], haze, 0.45 + 0.25 * ((sy - y) / r) - 0.1 * ((sx - x) / r)));
  }
  // The undergrowth at the back of the glade.
  for (let x = 30; x < 160; x++) {
    const top = BACK - 7 - 4 * Math.sin(x * 0.09) - 3 * Math.sin(x * 0.23 + 1) - 2 * hash(x, 23);
    for (let y = Math.round(top); y < BACK + 4; y++) p.set(x, y, mixc(fern[1], farDark, 0.55 - 0.4 * ((y - top) / 12)));
    if (x % 3 === 0) p.set(x, Math.round(top), mixc(fern[3], haze, 0.4));
  }
}

function floor(p: Px, t: number) {
  for (let y = BACK; y < 128; y++) {
    const u = (y - BACK) / (128 - BACK);
    for (let x = 0; x < 160; x++) {
      const n = 0.5 * Math.sin(x * 0.21 + y * 0.6) + 0.5 * Math.sin(x * 0.07 - y * 0.33) + (hash(x, y, 1) - 0.5) * 0.7;
      // A broad patch of sun across the middle of the glade, darker under the oak and at the front edge.
      const sun = Math.max(0, 1 - Math.abs((x - 92) / 58) - Math.abs((y - 92) / 34)) * 0.9;
      const shade = Math.max(0, 1 - x / 50) * 0.5 + u * 0.25;
      const k = 1.6 + 1.1 * sun - 1.2 * shade + 0.45 * n;
      p.set(x, y, moss[Math.max(0, Math.min(4, Math.round(k)))]);
    }
  }
  // Fallen leaves and acorn caps, larger toward the front.
  for (let i = 0; i < 230; i++) {
    const v = hash(i, 31), y = BACK + 2 + v * v * 0 + v * (128 - BACK - 3), x = hash(i, 37) * 160;
    const s = 1 + Math.round(((y - BACK) / 68) * 2 * hash(i, 41));
    leafSpeck(p, x, y, s, i);
  }
  for (let i = 0; i < 26; i++) {
    const y = BACK + 8 + hash(i, 43) * 58, x = 40 + hash(i, 47) * 118;
    if (i % 3 === 0) acornAt(p, x, y, 0.55 + (y - BACK) / 110);
    else p.set(x, y, hx('#6a5a34'));
  }
  // Twigs.
  for (const [x, y, l, a] of [[58, 84, 9, 0.2], [112, 112, 12, -0.15], [132, 76, 7, 0.4], [76, 120, 8, 0.1]] as const) {
    p.line(x, y, x + l * Math.cos(a), y - l * Math.sin(a), bark[2]);
    p.line(x + l * 0.5 * Math.cos(a), y - l * 0.5 * Math.sin(a), x + l * 0.6 * Math.cos(a) + 2, y - l * 0.5 * Math.sin(a) - 2, bark[2]);
  }
  // Soft light flecks moving with the canopy (3 s loop).
  for (let i = 0; i < 14; i++) {
    const a = (t * TAU) / 3 + i * 1.7;
    const x = 60 + hash(i, 53) * 80 + Math.sin(a) * 1.5, y = 70 + hash(i, 59) * 40;
    p.ell(x, y, 2 + hash(i, 61) * 2, 0.8, mixc(moss[4], haze, 0.35 + 0.15 * Math.sin(a)));
  }
}

function stump(p: Px) {
  const x = 140, y = 74;
  p.ell(x, y + 3, 13, 3, moss[0]);
  p.rect(x - 9, y - 9, x + 9, y + 2, bark[2]);
  for (let i = -9; i <= 9; i += 3) p.line(x + i, y - 9, x + i + (i % 2), y + 2, bark[i % 6 === 0 ? 1 : 3]);
  p.ell(x, y - 9, 9.5, 2.6, bark[3]);
  p.ell(x, y - 9, 7, 1.8, hx('#a88a5c'));
  p.ell(x, y - 9, 3.6, 0.9, hx('#8a6e48'));
  p.ell(x - 4, y - 10, 5, 1.6, moss[3]);
  p.ell(x + 6, y - 2, 4, 3, moss[2]);
  for (const [mx, my, s] of [[124, 80, 1.2], [129, 82, 0.9], [151, 79, 1]] as const) mushroom(p, mx, my, s);
  // a stone on the right of the path
  p.ell(108, 66, 5, 2.4, stoneT[0]);
  p.ell(108, 65, 4.5, 2, (sx, sy) => (sy < 65 ? stoneT[2] : stoneT[1]));
  p.line(105, 64, 108, 63, stoneT[3]);
}

function oak(p: Px, t: number) {
  const sway = Math.sin((t * TAU) / 3) * 0.6;
  // trunk, wider at the foot, fissured bark lit from the right
  for (let y = 0; y < 92; y++) {
    const flare = y > 62 ? ((y - 62) / 30) ** 2 * 16 : 0;
    const left = -6 - flare * 0.4, right = 24 + 1.5 * Math.sin(y * 0.05) + flare;
    for (let x = Math.floor(left); x <= right; x++) {
      const u = (x - left) / (right - left);
      const fissure = Math.sin(x * 1.3 + Math.sin(y * 0.18) * 2.1) > 0.72;
      const k = fissure ? 0 : u < 0.25 ? 1 : u < 0.62 ? 2 : u < 0.86 ? 3 : 4;
      p.set(x, y, bark[k]);
    }
  }
  // roots spreading into the moss
  for (const [x0, len, dir, w] of [[26, 26, 0.12, 3], [16, 14, -0.1, 2.4], [4, 18, 0.35, 2.6], [30, 15, -0.25, 2]] as const) {
    for (let i = 0; i < len; i++) {
      const x = x0 + i, y = 80 + i * dir * 1.4 + Math.sin(i * 0.4) + 6 * (1 - i / len) * 0.2 + i * 0.35;
      const r = w * (1 - i / len) + 0.6;
      p.ell(x, y, 1.2, r, (sx, sy) => (sy < y - r * 0.3 ? bark[3] : bark[2]));
    }
  }
  p.ell(14, 92, 22, 4, mixc(moss[0], bark[0], 0.4));
  // moss on the north (left) side of the trunk
  for (let i = 0; i < 40; i++) {
    const y = 20 + hash(i, 71) * 66, x = -4 + hash(i, 73) * 8;
    p.set(x, y, moss[2 + (i % 2)]);
  }
  // the hollow: dark mouth, a lip of lighter bark, a few dry leaves inside
  p.ell(12, 44, 5.5, 7.5, bark[3]);
  p.ell(12, 44.5, 4.2, 6.2, hx('#120d0a'));
  p.ell(11, 47, 3, 3, hx('#1d140e'));
  p.line(9, 50, 14, 50, litter[1]);
  p.set(12, 49, litter[2]);
  p.line(7, 38, 9, 36, bark[4]);
  // the branch across the top of the glade, where the acorns hang
  for (let i = 0; i <= 90; i++) {
    const u = i / 90;
    const x = 20 + i, y = 16 - 10 * u + 5 * u * u + Math.sin(u * 5) * 1.2 + sway * u;
    const r = 4.6 * (1 - u) + 1.4;
    p.ell(x, y, 1, r, (sx, sy) => (sy < y - r * 0.45 ? bark[4] : sy < y + r * 0.2 ? bark[2] : bark[1]));
  }
  for (let i = 0; i < 34; i++) {
    const u = hash(i, 81), x = 26 + u * 86, y = 14 - 10 * u + 5 * u * u + (hash(i, 83) - 0.5) * 10 + sway * u;
    const r = 3 + hash(i, 85) * 3.5;
    p.ell(x, y, r, r * 0.65, (sx, sy) => canopy[Math.max(0, Math.min(4, Math.round(2.2 - 1.2 * (sy - y) / r + 1.1 * (sx - x) / r + hash(i, 87))))]);
  }
  for (const [x, y] of [[48, 11], [61, 8], [70, 12], [86, 9]] as const) acornAt(p, x + sway * 0.5, y + 4, 0.9);
}

/** Acorn on the branch that the trick drops (the effects draw it while it hangs and falls). */
export const DROP = { x: 70, y: 16 };

const paint: Scene = (p: Px, t: number) => {
  farForest(p);
  floor(p, t);
  stump(p);
  for (const [x, y, l, lean] of [[46, 66, 14, -0.5], [52, 64, 11, 0.4], [118, 64, 13, 0.3], [126, 66, 10, -0.4], [96, 62, 9, 0.2]] as const)
    fernFrond(p, x, y, l, lean + Math.sin((t * TAU) / 3 + x) * 0.08, x);
  oak(p, t);
};
paint.ground = () => HOME_Y;
paint.front = [
  {
    id: 'near-fern',
    depth: 125,
    paint(p) {
      for (const [x, l, lean] of [[157, 18, -0.6], [160, 15, -0.3], [153, 12, -0.8]] as const) fernFrond(p, x, 129, l, lean, x);
    },
  },
  {
    id: 'near-root',
    depth: 124,
    paint(p) {
      for (let i = 0; i < 24; i++) {
        const x = i - 2, y = 121 + i * 0.25 + Math.sin(i * 0.3);
        const r = 4.5 - i * 0.15;
        p.ell(x, y, 1.3, r, (sx, sy) => (sy < y - r * 0.35 ? bark[3] : sy > y + r * 0.4 ? bark[1] : bark[2]));
      }
      p.ell(6, 118, 4, 1.6, moss[3]);
    },
  },
];
export default paint;
