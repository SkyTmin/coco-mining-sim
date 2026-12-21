// Сборка кадра. Разрез мира: каждая точка экрана знает, по какую она сторону, и рисуется своим миром.
import { bones, DK, heroPrims, INK, INK2, paintBlade, type Pose } from './hero';
import { add, CAM, draw, H, hex, hyp, len, mix, outlines, project, Px, ShadowMap, shadows, sub, W, type RGB, type V3 } from '../engine/all';
import { Back, Grass, paintFx, petals, thingPrims, type Fx, type MoonCut, type Shock, type Thing } from './world';

/** Разрез: линия через (x,y) под углом a; полоса d0…d1 — тот мир; s — сдвиг половин картины вдоль линии. */
export interface Rift { on: boolean; x: number; y: number; a: number; d0: number; d1: number; s: number; line: number }
/** t — секунда круга фона, breeze — ветер в траве: 1 дует, 0 замерло всё поле. */
export interface Scene { T: number; t: number; breeze: number; pose: Pose; grass: Grass; wind: number; feet: V3[]; shocks: Shock[]; things: Thing[]; fx: Fx[]; moon: MoonCut; rift: Rift; glow: number; trail: { a: V3; b: V3; t: number }[]; dash: { a: V3; b: V3; t: number } | null; flash: number; shake: number }
const WIND = 0.8, STILL: MoonCut = { on: false, a: 0, s: 0, g: 0, line: 0 };
let field: Grass | null = null;
/** Поле без героя: 0 — наша ночь, 1 — тот мир, 2 — наша ночь, где всё замерло. */
export function scenery(px: Px, t: number, k: number): void {
  back ??= new Back(); field ??= new Grass(); dark.fill(0);
  const b = k === 2 ? 0 : 1, all = k === 1 ? 1 : 0;
  back.paint(px, t, b, null, all, STILL);
  field.paint(px, t, WIND * b, [], [], dark, null, all);
  paintFx(px, petals(t, b), 0);
}
let back: Back | null = null;
const smA = new ShadowMap(), smB = new ShadowMap();
const mask = new Uint8Array(W * H), dark = new Uint8Array(W * H), tmp = new Uint8ClampedArray(W * H * 4);
const EDGE = ['#ffffff', '#8ffff0', '#17c9b9'].map(hex);

/** Режимы: full — всё в одном потоке; draw — только герой и вещи (полоса ядра); merge — всё остальное, герой уже нарисован в parts. */
export function compose(S: Scene, px: Px, mode: 'full' | 'draw' | 'merge' = 'full', parts: Px[] = []): void {
  back ??= new Back();
  const R = S.rift, nx = -Math.sin(R.a), ny = Math.cos(R.a);
  let m: Uint8Array | null = null, all = 0;
  if (R.on && R.d1 > R.d0) {
    let c = 0;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const d = (x - R.x) * nx + (y - R.y) * ny; c += mask[i] = d > R.d0 && d < R.d1 ? 1 : 0; }
    if (c === W * H) all = 1; else if (c) m = mask;
  }
  const A = !all, B = !!m || !!all;
  if (mode !== 'draw') back.paint(px, S.t, S.breeze, m, all, S.moon);
  px.z.fill(1e9); px.obj.fill(0); dark.fill(0);
  const th = S.things.map(thingPrims);
  const flatT = th.flat();
  if (A) {
    const hp = heroPrims(S.pose, bones(S.pose), false, S.T);
    smA.build([...hp, ...flatT]);
    if (mode !== 'draw') shadows(px, smA, [0.55, 0.5, 0.68], dark, m, 0);
    if (mode !== 'merge') draw(px, hp, 1, INK, smA, m, 0);
    if (mode !== 'merge') th.forEach((p, i) => p.length && draw(px, p, 20 + (i % 200), INK, smA, m, 0));
  }
  if (B) {
    const hp = heroPrims(S.pose, bones(S.pose, DK), true, S.T);
    smB.build([...hp, ...flatT]);
    if (mode !== 'draw') shadows(px, smB, [0.3, 0.25, 0.4], dark, m, 1);
    if (mode !== 'merge') draw(px, hp, 1, INK2, smB, m, 1);
    if (mode !== 'merge') th.forEach((p, i) => p.length && draw(px, p, 20 + (i % 200), INK2, smB, m, 1));
  }
  if (mode === 'draw') return;
  if (mode === 'merge') {
    const to = new Uint32Array(px.data.buffer);
    parts.forEach((p, k) => {
      const from = new Uint32Array(p.data.buffer);
      for (let y = 0; y < H; y++) {
        if ((y >> 2) % parts.length !== k) continue;
        for (let i = y * W, e = i + W; i < e; i++) if (p.obj[i]) { to[i] = from[i]; px.z[i] = p.z[i]; px.obj[i] = p.obj[i]; px.ol[i * 3] = p.ol[i * 3]; px.ol[i * 3 + 1] = p.ol[i * 3 + 1]; px.ol[i * 3 + 2] = p.ol[i * 3 + 2]; }
      }
    });
  }
  outlines(px);
  if (A) paintBlade(px, S.pose, false, m, 0, S.glow);
  if (B) paintBlade(px, S.pose, true, m, 1, S.glow);
  S.grass.paint(px, S.t, WIND * S.breeze, S.feet, S.shocks, dark, m, all);
  paintFx(px, petals(S.t, S.breeze), 0);
  if (S.dash) paintDash(px, S.dash, !!all);
  paintTrail(px, S.trail, m, all);
  paintFx(px, S.fx, S.T);
  if (R.on) {
    if (Math.abs(R.s) > 0.4) {
      // половины картины съезжают по разрезу
      tmp.set(px.data);
      const tx = Math.cos(R.a) * R.s, ty = Math.sin(R.a) * R.s;
      const src = new Uint32Array(tmp.buffer), dst = new Uint32Array(px.data.buffer);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const d = (x - R.x) * nx + (y - R.y) * ny;
        if (d > R.d0 && d < R.d1) continue;
        const g = d <= R.d0 ? 1 : -1;
        let X = Math.abs(Math.round(x + tx * g)), Y = Math.abs(Math.round(y + ty * g));
        if (X >= W) X = 2 * W - 1 - X; if (Y >= H) Y = 2 * H - 1 - Y;
        dst[i] = src[Y * W + X];
      }
    }
    if (R.line > 0.02)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const d = (x - R.x) * nx + (y - R.y) * ny;
        const e = Math.min(Math.abs(d - R.d0), Math.abs(d - R.d1));
        if (e > R.line * 2.2 + 2) continue;
        const w = R.line * (1.3 + 0.9 * Math.sin((x * nx * -1 + y) * 0.4 + S.T * 21));
        if (e < w) px.set(x, y, EDGE[0]); else if (e < w + 1) px.set(x, y, EDGE[1]); else if (e < w + 2 && ((x + y) & 1)) px.set(x, y, EDGE[2]);
      }
  }
}

const TA: RGB[] = ['#ffffff', '#d8f0ff', '#8fb8ff', '#6d6be0'].map(hex), TB: RGB[] = ['#ffffff', '#c8fff0', '#39e6c6', '#0a7f96'].map(hex);
/** След меча: заполненный полумесяц, старые части рассыпаются в шахматку. */
function paintTrail(px: Px, tr: Scene['trail'], m: Uint8Array | null, all: number): void {
  for (let i = 0; i + 1 < tr.length; i++) {
    const A = tr[i], B = tr[i + 1];
    if (B.t > A.t + 0.02) continue;
    const age = A.t / 0.2;
    if (age >= 1) continue;
    const lo = mix(0.28, 0.9, age), pa = (t: V3, u: V3, k: number): V3 => [mix(t[0], u[0], k), mix(t[1], u[1], k), mix(t[2], u[2], k)];
    const q = [pa(A.a, A.b, lo), A.b, B.b, pa(B.a, B.b, lo)].map((v) => [...project(v), len(sub(v, CAM))]);
    if (hyp(q[1][0] - q[2][0], q[1][1] - q[2][1]) > 120) continue;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const z = (q[0][4] + q[1][4]) / 2;
    const e = (a: number[], b: number[], x: number, y: number) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, x1); x++) {
      const X = x + 0.5, Y = y + 0.5;
      const inT = (a: number[], b: number[], c: number[]) => { const u = e(a, b, X, Y), v = e(b, c, X, Y), w = e(c, a, X, Y); return (u >= -0.5 && v >= -0.5 && w >= -0.5) || (u <= 0.5 && v <= 0.5 && w <= 0.5); };
      if (!inT(q[0], q[1], q[2]) && !inT(q[0], q[2], q[3])) continue;
      const id = y * W + x;
      if (px.z[id] < z - 12) continue;
      const d1 = hyp(X - q[1][0], Y - q[1][1]), d0 = hyp(X - q[0][0], Y - q[0][1]), k = d0 / (d0 + d1 || 1);
      const c = k > 0.86 ? 0 : k > 0.62 ? 1 : k > 0.34 ? 2 : 3;
      const l = c + Math.floor(age * 2.4);
      if (l > 3 || (l === 3 && ((x + y) & 1)) || (age > 0.6 && ((x + y) & 1))) continue;
      px.set(x, y, ((m ? m[id] : all) ? TB : TA)[l]);
    }
  }
}
const DA: RGB[] = ['#ffffff', '#ff6b4a', '#ee2b3b', '#6b0f3a'].map(hex), DB: RGB[] = ['#ffffff', '#6df5d0', '#17c9b9', '#0a5f86'].map(hex);
/** Рывок: от героя остаётся алая черта гривы и белая — меча. */
function paintDash(px: Px, d: NonNullable<Scene['dash']>, dem: boolean): void {
  const u = d.t / 0.32; if (u >= 1) return;
  const c = dem ? DB : DA;
  for (let i = 0; i < 26; i++) {
    const h = 10 + ((i * 37) % 26) * 2.7, off = ((i * 53) % 17) / 17;
    const s = Math.min(0.96, u * 1.1 + off * 0.35), a = project(add(add(d.a, sub(d.b, d.a), s), [0, 0, h])), b = project(add(d.b, [0, 0, h + off * 2]));
    const n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]));
    const col = h > 44 && h < 50 ? c[0] : c[1 + (i % 3)];
    for (let j = 0; j <= n; j++) { const t = j / n, w = Math.max(0, (t * (1 - u)) * 2.2); for (let o = 0; o <= w; o++) { const x = Math.round(mix(a[0], b[0], t)), y = Math.round(mix(a[1], b[1], t) + o); if (u > 0.5 && ((x + y) & 1)) continue; px.set(x, y, col); } }
  }
}
