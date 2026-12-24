// Морж: вместо боевого коня. Спит, уперевшись бивнями в лёд, и никуда не идёт. На нём намело снега.
import { bone, hide, sheet, talon } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, curve, eye, F3, frame, hash, lathe, mul, norm, nz, smoothLine, sub, TAU, type Mat, type V3 } from './kit';
import { INK, M, T } from './skin';
export type Surf = (t: number, a: number, out?: number) => { p: V3; n: V3; d: V3 };
export type WPose = 'wnod' | 'wroll' | 'weye' | 'wx' | 'heave' | 'flip' | 'scr';
const HEADW = frame([-24.5, 11.5, 10.6], [-0.5, 0.86, -0.08], [0.06, 0, 1]);
const crease = (x: number) => { const k = x - Math.floor(x); return k < 0.16 ? 1 - k / 0.16 : k > 0.84 ? (k - 0.84) / 0.16 : 0; };
/** Сетка морщин: тонкие тёмные борозды поперёк тела. */
const wrinkle = (q: V3) => { const n = nz(q[0] * 0.75 + 0.5 * nz(q[1] * 0.4, 3), q[1] * 0.16 + 9), k = nz(q[0] * 0.3 + 5, q[1] * 0.5); return Math.abs(n - 0.5) < 0.035 || Math.abs(k - 0.5) < 0.012 ? DEEP : hash(Math.floor(q[0] * 1.1), Math.floor(q[1] * 1.1)) > 0.965 ? DEEP : null; };
const DEEP = [T.hide[0], T.hide[0], T.hide[1], T.hide[2], T.hide[3], T.hide[4]];
export function walrus(r: Rig, W: Record<WPose, number>, t: number): { back: Surf; nostril: V3; tusk: V3 } {
  r.tag = 'морж'; r.skin = 100; const br = 0.3 * Math.sin((t * TAU) / 4), hv = W.heave;
  const Q: V3[] = [[29, -9, 4.2], [24, -7, 7.2], [15, -4, 11.2], [4, -1, 12.8], [-7, 2.5, 12.4], [-15.5, 6.5, 11], [-21, 9.6, 10.6]].map(([x, y, z], i): V3 => [x + W.wx, y, z + hv * [0, 0.2, 0.7, 1, 1, 0.9, 0.8][i]]), R: [number, number, number][] = [[2.6, 2.6, 3], [6.6, 6.2, 6.6], [11, 11.4, 11], [12.4, 12.6 + br, 12.6], [11.6, 11.4 + br * 0.6, 12.2], [9.4, 9.2, 10.4], [7, 6.8, 8]];
  const back = hide(r, bone(Q, R, [0, 0, 1]), { n: 40, m: 44, cap0: true, cap1: true, mat: { ...M.hide, alt: wrinkle },
    bump: (t, a) => { const neck = Math.exp(-(((t - 0.78) / 0.17) ** 2)), belly = Math.max(0, -Math.sin(a)); return -0.055 * neck * crease(t * 15 + 0.25 * Math.sin(a * 2)) - 0.03 * Math.exp(-(((t - 0.2) / 0.12) ** 2)) * crease(t * 17 + 0.2 * Math.sin(a * 3)) + 0.05 * belly * (1 - neck) - 0.02 * crease(a * 1.6 + Math.sin(t * 9) * 0.3) * belly; } });
  // ласты: ближняя передняя распластана по льду, задние веером
  const flip = (o: V3, d: V3, L: number, w: number, n: number, sp: number) => { const D = norm(d), s: V3 = [-D[1], D[0], 0]; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, e = add(add(o, D, L * (1 - 0.22 * u * u)), s, u * w * sp), k = add(add(o, D, L * 0.45), s, u * w * 0.8); k[2] = o[2] * 0.6 + 0.4; e[2] = 0.75; curve(r, [add(o, s, u * w * 0.35), k, e], w * 0.62, 0.75, { ...M.hide, bias: -0.06 }); talon(r, add(e, D, 0.3), D, [0, 0, -1], 1.3, 0.34, M.nose); } };
  r.tag = 'ласт'; front(r, W); flip([29 + W.wx, -7, 3], [0.95, 0.5, 0], 6.8, 3, 5, 1.3); flip([28 + W.wx, -11, 4], [0.9, -0.45, 0], 6.5, 2.8, 4, 1.2);
  // голова
  r.tag = 'морда'; const F = HEADW.at(0, 0, 0).pitch(-W.wnod).roll(W.wroll); F.o = add(F.o, [W.wx, 0, hv * 0.7 + W.wnod * 5 + br * 0.4]); r.hull('морж', Q[2], Q[5], 9, 7.5); r.ell(F, [-0.5, 0, 0.6], [7.4, 7.2, 6.8], M.hide);
  for (const a of [0.9, 2.2]) curve(r, smoothLine([F.p(1.5, -5.6, 3.4 + a), F.p(3.6, 0, 5.1 + a * 0.55), F.p(1.5, 5.6, 3.4 + a)], 9), 0.55, 0.55, { ...M.hide, bias: 0.08 });
  for (const s of [-1, 1]) {
    const c = F.p(5.4, s * 2.9, -2.6); r.ell(frame(c, F.v(0.9, s * 0.45, -0.1), F.u), [0, 0, 0], [3.6, 3.7, 3.4], { ...M.hide, bias: 0.12, alt: (q) => { const x = q[1] * 5.2, z = q[2] * 4.4, i = Math.floor(z), u = x + (i & 1) * 0.5; return (u - Math.floor(u) - 0.5) ** 2 + (z - i - 0.5) ** 2 < 0.045 && q[0] > 0.1 ? T.nose : null; } });
    // усы щёткой
    for (let i = 0; i < 9; i++) { const g = -1.1 + (i % 5) * 0.42, h = i < 5 ? 0 : 1, b = F.p(7.6 - h * 1.2, s * (3.1 + h * 1.6), -3.4 + g * 1.5 + 0.8), e = add(b, F.v(1.2, s * (1.5 + h), -1.7 + g * 1.1), 1.5); r.line(b, e, T.ivory[i % 3 ? 3 : 1], 0, 0.4, 0.4); }
    // бивни: стоят во льду и держат голову
    const tk = smoothLine([F.p(5.4, s * 2.5, -4.6), F.p(7.2, s * 2.8, -7.6), F.p(7.0, s * 2.5, -11.4)], 7); curve(r, tk, 1.45, 0.75, M.ivory); r.cap(F.p(5.3, s * 2.5, -4.2), F.p(5.9, s * 2.6, -5.6), 1.4, 1.35, M.nose);
    r.ell(new F3([tk[7][0], tk[7][1], 0.1], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [0, 0, 0], [2.0, 1.7, 0.8], M.snow);
    // закрытый глаз: дуга, мешок под ним, бровь с инеем
    const E = F.p(5.2, s * 4.0, 2.7), ax = frame(E, F.v(0.8, s * 0.55, 0.2), F.u); r.ell(ax, [0, 0, 0], [1.0, 1.9, 1.35], { ...M.hide, bias: 0.05 }); if (W.weye > 0.12) eye(r, ax.at(0.6, 0, 0), 2.0, 1.75, { lx: s > 0 ? 0.5 : 0.35, ly: 0.5, lid: 0.95 - W.weye * 0.72, pk: 0.8, white: M.eye, iris: { T: T.nose }, pupil: M.pupil, skin: { ...M.hide, bias: 0.05 }, ink: M.ink }); else curve(r, [-1, -0.5, 0, 0.5, 1].map((u) => ax.p(1.12 - u * u * 0.5, u * 1.8, -0.5 - 0.45 * Math.cos(u * 1.5))), 0.26, 0.26, M.ink); for (const u of [-0.8, 0, 0.8]) r.line(ax.p(1.0, u * 1.7, -0.85 - 0.2 * Math.cos(u)), ax.p(1.25, u * 2.1, -1.7), INK, 0, 0.3, 0.5);
    for (let i = 0; i < 5; i++) { const u = (i - 2) / 2; r.cap(ax.p(0.7 - Math.abs(u) * 0.3, u * 1.7, 1.5 + W.weye * 1.1 + 0.3 * (1 - u * u)), ax.p(1.3, u * 2.1 + s * 0.6, 1.1 + W.weye * 1.3), 0.52, 0.18, M.snow); }
  }
  r.ell(F, [7.3, 0, 0.1], [2.0, 2.5, 1.5], M.nose); for (const s of [-1, 1]) r.ell(F, [8.9, s * 0.95, 0.15], [0.5, 0.5, 0.75], M.ink); curve(r, [F.p(8.7, 0, -1.6), F.p(8.3, 0, -3.2), F.p(7.6, 0, -4.6)], 0.28, 0.28, M.ink);
  r.ell(F, [4.3, 0, -5.7], [2.6, 2.9, 1.6], { ...M.hide, bias: -0.1 });
  // снег: шапка на голове и на крупе — сидит давно
  r.tag = 'снег'; for (const [f, s, u, a, b, c] of [[-1.2, 0.2, 6.5, 4.8, 5.0, 1.25], [-2.2, -1.4, 7.0, 2.8, 2.8, 1.4], [0.6, 2.6, 6.6, 2.4, 2.2, 0.9], [2.4, -2.9, 6.0, 1.8, 1.7, 0.8], [2.6, 0.6, 6.5, 1.5, 1.6, 0.7]]) r.ell(F, [f, s, u], [a, b, c], M.snow);
  const heap = (t: number, a: number, w: number, h: number) => { const q = back(t, a, -0.2); r.ell(frame(q.p, q.d, q.n), [0, 0, 0], [w, w * 0.8, h], M.snow); };
  heap(0.17, 1.6, 4.2, 1.3); heap(0.24, 1.35, 3.6, 1.4); heap(0.1, 1.7, 2.8, 1.1); heap(0.2, 0.95, 2.4, 0.9); heap(0.8, 1.6, 3.2, 1.2); heap(0.86, 1.35, 2.6, 1.0); heap(0.75, 1.75, 2.6, 0.9);
  return { back, nostril: F.p(9.4, -1.2, 0.2), tusk: F.p(6.6, -2.8, -6.4) };
}
/** Передний ласт: распластан по льду, а когда чешется — поднят и скребёт бок. */
function front(r: Rig, W: Record<WPose, number>): void {
  const k = W.flip, o: V3 = [-10.5 + W.wx, 13.5 + k * 3.2, 4 + W.heave * 0.5 + k * 2.6], g = k * 1.62 + W.scr * 0.16, D = norm([-0.35 + k * 0.5 + W.scr * 0.22, Math.cos(g) * 0.9 + 0.12 * k, Math.sin(g) * 0.95 - W.heave * 0.08]), s = norm([-0.9, -0.35 * (1 - k), 0.25 * k]), up = norm([0, Math.sin(g), Math.cos(g)]); r.hull('ласт', o, add(o, D, 6), 1.5, 1);
  for (let i = 0; i < 5; i++) { const u = (i / 4 - 0.5) * 2, e = add(add(o, D, 9.5 * (1 - 0.22 * u * u)), s, u * 3.78), m = add(add(o, D, 4.3), s, u * 2.9); if (k < 0.1) { m[2] = o[2] * 0.6 + 0.4; e[2] = Math.max(0.75, 0.75 + W.heave * 0.4); } curve(r, [add(o, s, u * 1.26), m, e], 2.2, 0.75, { ...M.hide, bias: -0.06 }); talon(r, add(e, D, 0.3), D, mul(up, -1), 1.3, 0.34, M.nose); }
}
/** Парадная попона: алое сукно, золотая кайма, бахрома, рыбки шитьём. С бахромы свисают сосульки. */
export function carpet(r: Rig, back: Surf): void {
  r.tag = 'попона'; const n = 14, m = 26, t0 = 0.3, t1 = 0.62, G: V3[][] = []; for (let i = 0; i <= m; i++) G.push(Array.from({ length: n + 1 }, (_, j) => back(t0 + (j / n) * (t1 - t0), -0.42 + (i / m) * 3.7, 0.5 + 0.12 * Math.sin(j * 1.7) * (i < 6 ? 1 : 0.3)).p));
  const cloth: Mat = { T: T.red, grain: 0.5, alt: (q) => { const [y, x] = q, e = Math.min(x, 14 - x, y); if (e < 0.55) return T.gold; if (e > 1.05 && e < 1.4) return T.gold; const u = ((x - 1.8) % 3.5) - 1.75, k = Math.floor((x - 1.8) / 3.5), v = ((y + (k & 1) * 2) % 4) - 2; if (e < 2) return null; return (u / 1.05) ** 2 + (v / 0.5) ** 2 < 1 || (u > 0.8 && u < 1.45 && Math.abs(v) < (u - 0.75) * 0.95) ? T.gold : null; } };
  sheet(r, G, cloth, { T: T.red, bias: -0.5 }, (i, j) => [i, j], 1);
  for (let j = 0; j <= n * 2; j++) { const q = back(t0 + (j / (n * 2)) * (t1 - t0), -0.42, 0.55).p, L = 1.7 + 0.4 * hash(j, 3); r.cap(q, add(q, [0.1 * Math.sin(j), 0.25, -L]), 0.42, 0.3, j % 2 ? M.gold : M.goldD); if (j % 5 === 2) { const e = add(q, [0, 0.35, -L]); r.cap(e, add(e, [0, 0, -2.2 - 2 * hash(j, 7)]), 0.42, 0.06, M.ice); } }
  // подпруга
  void TAU; void lathe; void mul; void sub;
}
