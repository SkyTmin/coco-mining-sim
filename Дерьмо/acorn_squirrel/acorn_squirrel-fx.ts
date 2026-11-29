// Мир вокруг бельчонка. Каждый предмет откуда-то берётся и куда-то девается: жёлудь падает с ветки, лежит, его
// закапывают в ямку под листок, потом выкапывают и съедают (скорлупки ложатся в подстилку и тают в ней); комья из
// ямок падают позади и сливаются с землёй; пустые ямки остаются взрыхлёнными пятнами и зарастают мхом к концу клипа.
// Склейку «прошло время» закрывает лист с дубовой ветки (kit/cut.ts: всё ближе, на последнем взмахе — во весь кадр).
import { hash, TAU } from '../../tools/creatures/kit/f11-mobkit';
import { leafSwingsAt, nearLeaf } from '../../tools/creatures/kit/cut';
import type { Pen } from '../../tools/creatures/fx/pen';
import type { FxInput, XY } from '../../tools/creatures/types';
import { DROP } from './oak_glade';
import { clips, T } from './acorn_squirrel-poses';

const NUT = ['#4a2e14', '#7e5226', '#b07c38', '#dcb066'], CAP = ['#4a3c22', '#6e5e34', '#8a7a46'];
const SOIL = ['#2e2014', '#4a3220', '#6a4a2c', '#86663c'], LITTER = ['#7e5028', '#a8702e', '#c79a44'];
const MOSS = ['#3f4c2a', '#526132', '#6a773e'];
const OAK_LEAF = ['#3a3418', '#7a6a24', '#a8962e', '#cdb64a', '#e6d47a'];

function ell(p: Pen, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
    if (k <= 0) continue;
    const half = rx * Math.sqrt(k);
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    if (x1 > x0) p.rect(x0, y, x1 - x0, 1);
  }
}

function acorn(p: Pen, x: number, y: number, a = 1, tilt = 0) {
  x = Math.round(x); y = Math.round(y);
  p.col(NUT[1], a); ell(p, x, y + 1, 1.6, 2);
  p.col(NUT[2], a); p.rect(x - 1, y, 1, 2);
  p.col(NUT[3], a); p.dot(x - 1, y);
  p.col(CAP[1], a); p.rect(x - 2 + Math.round(tilt), y - 2, 4, 2);
  p.col(CAP[2], a); p.rect(x - 1 + Math.round(tilt), y - 2, 2, 1);
  p.col(CAP[0], a); p.dot(x + Math.round(tilt), y - 3);
}

/** A small oak leaf lying flat (marker on the stash) or tumbling (angle a). */
function leaf(p: Pen, x: number, y: number, a: number, alpha = 1, size = 1) {
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let i = -3; i <= 3; i++) {
    const w = Math.round((1.6 - Math.abs(i) * 0.4 + (i % 2 ? 0.5 : 0)) * size);
    for (let j = -w; j <= w; j++) {
      const lx = i * size, ly = j * 0.6;
      p.col(j === 0 ? OAK_LEAF[1] : Math.abs(j) === w ? OAK_LEAF[2] : OAK_LEAF[3], alpha);
      p.dot(Math.round(x + lx * ca - ly * sa), Math.round(y + lx * sa * 0.5 + ly * ca));
    }
  }
}

/** Clods and leaf bits thrown back from a digging spot, frames [from, to); they land and fade into the ground. */
function clods(f: FxInput, n: number, at: XY, from: number, to: number, back: XY, seed: number, life = 34) {
  for (let b = from; b < to; b++) {
    for (let k = 0; k < 3; k++) {
      const age = n - b - k * 0.4;
      if (age < 0 || age > life) continue;
      const v = hash(b, k, seed), w = hash(k, b, seed + 7);
      const fly = Math.min(1, age / 9);
      const dist = 20 + 14 * v;
      const x = at[0] + back[0] * dist * fly + (w - 0.5) * 6 * fly;
      const y = at[1] + back[1] * dist * fly - 11 * (0.5 + w) * 4 * fly * (1 - fly) + 1;
      const alpha = age < 9 ? 1 : 1 - (age - 9) / (life - 9);
      const c = k === 1 ? LITTER[Math.floor(v * 3)] : SOIL[1 + Math.floor(w * 3)];
      const pen = fly < 1 ? f.under : f.backdrop; // in flight near him, then lying in the world
      pen.col(c, alpha);
      pen.rect(Math.round(x), Math.round(y), 1 + Number(v > 0.4), 1 + Number(k !== 1 && w > 0.5));
    }
  }
}

/** A dug patch of ground: hole (dark, `open` 0…1) with its spoil heap, or a scuffed patch fading back to moss. */
function patch(p: Pen, at: XY, open: number, scuff: number) {
  if (scuff > 0) {
    p.col(SOIL[2], 0.85 * scuff); ell(p, at[0] - 3, at[1] + 1, 4.5, 1.6);
    p.col(MOSS[0], 0.6 * scuff); p.dot(at[0] - 5, at[1]); p.dot(at[0], at[1] + 2);
  }
  if (open > 0) {
    p.col(SOIL[2], 1); ell(p, at[0] - 5, at[1] + 0.5, 2.6 * open + 1, 1.3 * open + 0.6);
    p.col(SOIL[3], 1); p.rect(Math.round(at[0] - 6), Math.round(at[1] - 0.5), 2, 1);
    p.col(SOIL[0], 1); ell(p, at[0] + 1, at[1] + 1, 2.6 * open, 1.2 * open);
  }
}

const ramp = (n: number, a: number, b: number) => Math.max(0, Math.min(1, (n - a) / (b - a)));

export function squirrelEffects(f: FxInput) {
  const n = Math.round(f.t * 24);
  if (f.anim === 'trick') return trick(f, n);
  if (f.anim === 'hatch') {
    // two leaves shaken off the branch drift down after him; dust and leaf bits where he lands
    for (let i = 0; i < 2; i++) {
      const u = (n - 2 - i * 6) / 38;
      if (u < 0 || u > 1.25) continue;
      const x = 62 + (f.w - 160) / 2 + i * 26 + Math.sin(u * 7 + i) * 6, y = 14 + (f.h - 128) / 2 + Math.min(1, u) * 88;
      leaf(f.backdrop, x, y, u * 9 + i, u > 1 ? (1.25 - u) * 4 : 1, 0.8);
    }
    const feet = f.pointAt(15 / 24, 'hindRGround');
    clods(f, n, feet, 15, 18, [-0.6, 0.15], 3, 26);
    clods(f, n, feet, 15, 18, [0.6, 0.15], 4, 26);
  }
  if (f.anim === 'happy') {
    for (const land of [20, 40]) clods(f, n, f.pointAt(land / 24, 'hindRGround'), land, land + 2, [-0.7, 0.2], land, 46 - land - 2);
  }
}

function trick(f: FxInput, n: number) {
  const at = (frame: number, name: string) => f.pointAt(frame / 24, name);
  const mid = (frame: number): XY => {
    const a = at(frame, 'pawLGround'), b = at(frame, 'pawRGround');
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  // the holes are dug in front of the paws, where the viewer sees them past his muzzle
  const ahead = (q: XY): XY => [q[0] + 5, q[1] + 1.5];
  const S = ahead(mid(T.grab)), A = ahead(mid(T.digA + 6)), B = ahead(mid(T.digB + 6));
  const drop = { x: DROP.x + (f.w - 160) / 2, y: DROP.y + (f.h - 128) / 2 };
  // where the clods fly: behind him (he faces right and toward us)
  const back: XY = [-1, -0.05];
  // the branch rustles, then the acorn falls (it was hidden in the leaves), bounces once and lies there
  if (n >= T.rustle && n < T.fall + 4) {
    for (let i = 0; i < 6; i++) {
      const j = Math.sin(n * 1.9 + i * 2.1) * 1.2;
      leaf(f.backdrop, drop.x - 8 + i * 3 + j, drop.y - 4 + (i % 3) * 2, i + n * 0.3, 0.9, 0.6);
    }
  }
  const rest: XY = [S[0] + 3, S[1] - 1];
  if (n >= T.fall && n < T.grab + 3) {
    const u = ramp(n, T.fall, T.land);
    let x = drop.x + (rest[0] - drop.x) * u, y = drop.y + (rest[1] - drop.y) * u * u;
    if (n > T.land) {
      const b = ramp(n, T.land, T.land + 6);
      x = rest[0] + 2 * b; y = rest[1] - 3 * 4 * b * (1 - b);
    }
    if (n > T.land + 6) x = rest[0] + 2;
    acorn(f.backdrop, x, y, 1, n < T.land ? Math.sin(n) : 0);
    if (n >= T.land && n < T.land + 5) {
      f.backdrop.col(LITTER[2], 1 - (n - T.land) / 5);
      f.backdrop.rect(Math.round(rest[0]) - 4, Math.round(rest[1]) + 2, 2, 1);
      f.backdrop.rect(Math.round(rest[0]) + 4, Math.round(rest[1]) + 2, 2, 1);
    }
  }
  // the stash: hole dug, acorn dropped in, covered, a leaf laid on top; later dug up again and patted down
  const hole = Math.min(ramp(n, T.digStart + 4, T.digEnd), 1 - ramp(n, T.cover, T.covered)) +
    Math.min(ramp(n, T.digS + 3, T.digSEnd), 1 - ramp(n, T.pat, T.pat + 10));
  patch(f.backdrop, S, Math.max(0, hole), Math.max(0, Math.min(ramp(n, T.digStart, T.digStart + 4), 1 - ramp(n, T.covered, T.covered + 40))) * 0.6 +
    Math.max(0, Math.min(ramp(n, T.digS, T.digS + 3), 1 - ramp(n, T.pat + 10, T.end - 12))) * 0.6);
  if (n >= T.drop && n < T.covered - 4) acorn(f.backdrop, S[0] + 1, S[1] - 0.5 + 2 * ramp(n, T.drop, T.cover), 1);
  if (n >= T.digSEnd - 4 && n < T.pull + 2) acorn(f.backdrop, S[0] + 1, S[1] + 1 - 2 * ramp(n, T.digSEnd - 4, T.pull), 1);
  // the marker leaf: laid at the end of covering, there across the cut, flicked away when he digs it up
  if (n >= T.covered - 4 && n < T.digS + 14) {
    const fly = ramp(n, T.digS + 1, T.digS + 14);
    leaf(f.backdrop, S[0] + 1 - 14 * fly, S[1] - 18 * fly * (1 - fly) * 4 * 0.25 - 6 * fly, 0.35 + fly * 6, 1 - fly * 0.7, 1);
  }
  // empty holes: the scuffed patches stay a while and fade into the moss before the clip ends
  patch(f.backdrop, A, 0, Math.max(0, Math.min(ramp(n, T.digA, T.digA + 3), 1 - ramp(n, T.digAEnd + 20, T.digAEnd + 110))));
  patch(f.backdrop, B, 0, Math.max(0, Math.min(ramp(n, T.digB, T.digB + 3), 1 - ramp(n, T.digBEnd + 20, T.digBEnd + 110))));
  clods(f, n, S, T.digStart, T.digEnd, back, 11);
  clods(f, n, A, T.digA, T.digAEnd, back, 12);
  clods(f, n, B, T.digB, T.digBEnd, back, 13);
  clods(f, n, S, T.digS, T.digSEnd, back, 14);
  // eating: bits of shell drop from his mouth, lie in the litter and fade into it
  for (let b = T.eat + 2; b < T.eaten; b += 4) {
    const age = n - b;
    if (age < 0 || age > 40) continue;
    const m = at(b, 'mouth'), g = at(b, 'chestGround');
    const fall = Math.min(1, age / 8);
    const x = m[0] + (hash(b, 3) - 0.5) * 6 * fall, y = m[1] + (g[1] + 2 - m[1]) * fall * fall;
    f.above.col(hash(b, 5) > 0.5 ? NUT[3] : CAP[1], age < 8 ? 1 : 1 - (age - 8) / 32);
    f.above.rect(Math.round(x), Math.round(y), 1 + Number(hash(b, 7) > 0.5), 1);
  }
  // the cut: «later» — a leaf off the oak swings nearer each time and covers the lens; he is elsewhere behind it
  const cut = clips.trick.cuts?.[0];
  if (cut) {
    const sw = leafSwingsAt({ cut, start: T.groom, wind: -1, sizes: [4, 8, 16, 45], frames: [22, 20, 18, 16] }, n, f.w, f.h);
    if (sw) nearLeaf(sw.behind ? f.backdrop : f.lens, sw.x, sw.y, sw.L, sw.a, OAK_LEAF, f.w, f.h, sw.flat);
  }
  void TAU;
}
