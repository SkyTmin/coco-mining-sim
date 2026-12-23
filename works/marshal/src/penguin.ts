// Пингвин-маршал. Рост с табуретку, шляпа больше головы. Командует «вперёд!» селёдкой вместо жезла.
import { hide, sheet, tuft, type Sec } from '../engine/body';
import type { Rig } from '../engine/rig';
import { add, cross, curve, dot, eye, F3, frame, hash, lathe, mix, mul, norm, nz, onHead, S, smoothLine, sub, TAU, type Mat, type V3 } from './kit';
import { INK, M, T } from './skin';

const HR: V3 = [6.1, 6.5, 6.1];
/** Ласт: плоская лента по кости. g — куда смотрит ребро ленты; w — полуширина, h — толщина. */
function flipper(r: Rig, Q: V3[], g: V3[], w: number[], h: number[], m: (t: number, a: number) => Mat) { return hide(r, Q.map((c, i): Sec => { const d = norm(sub(Q[Math.min(Q.length - 1, i + 1)], Q[Math.max(0, i - 1)])), s = norm(sub(g[i], mul(d, dot(g[i], d)))), f = cross(s, d); return { c, s, f, w: w[i], a: h[i], b: h[i], e: 2.2 }; }), { n: 16, m: (Q.length - 1) * 4, cap0: true, cap1: true, mat: m }); }
export function penguin(r: Rig, F0: F3, feet: [V3, V3], rein: [V3, V3]): { fishTip: V3 } {
  r.skin = 1000; const F = F0.roll(-0.05).pitch(-0.07); r.tag = 'тело';
  const loc = (p: V3): V3 => { const d = sub([p[0] / S, p[1] / S, p[2] / S], F.o); return [dot(d, F.f), dot(d, F.s), dot(d, F.u)]; };
  // мундир распахнут: пузо не помещается
  const open = (u: number) => (u > 17.2 ? 0 : 0.2 + (17.2 - u) * 0.075), body: Mat = { T: T.black, fur: 0.5, rim: M.black.rim, alt: (_q, p) => {
    const [f, s, u] = loc(p), a = Math.abs(Math.atan2(s, f)), o = open(u);
    if (u > 6.6 && a > o) { if (a < o + 0.07) return T.gold; if (a < o + 0.3 && u < 17.6) return T.red; if (a < o + 0.35 && u < 17.6) return T.gold; if (u > 18.1) return u > 20.2 || Math.abs(u - 18.4) < 0.28 ? T.gold : T.red; return T.coat; }
    return a < 1.25 ? T.white : T.black; } };
  const surf = lathe(r, F, [[2.6, 3.0], [3.6, 5.4], [6.2, 7.4], [9.6, 7.9], [13, 7.2], [16.4, 5.9], [18.6, 4.7], [20.6, 4.5]], body, { n: 34, m: 22, cap0: true, cap1: true }), Z0 = 2.6, ZL = 18;
  const on = (ang: number, u: number, out = 0) => surf((u - Z0) / ZL, Math.PI / 2 - ang, out); // ang: 0 — перёд, + вправо от него
  // перья на пузе, полы мундира
  if (!r.dry && !r.thin) for (let i = 0; i < 17; i++) { const u = 3.6 + (i % 3) * 1.35, a = ((i / 16) - 0.5) * 2.0, q = on(a, u, -0.1); tuft(r, q.p, add(add(q.p, q.d, -1.6), q.n, 0.35), 0.62, q.n, { T: T.white, low: 0.5, bias: 0.1 }, { T: T.white, low: 0.5, bias: -0.3 }); }
  for (const s of [-1, 1]) { const G: V3[][] = []; for (let i = 0; i <= 6; i++) G.push(Array.from({ length: 11 }, (_, j) => { const a = s * (1.02 + (j / 10) * 2.05), q = on(a, 7.2, 0.25); return add(add(q.p, q.n, i * (0.42 + 0.16 * Math.sin(j * 1.9))), F.u, -i * (0.6 - 0.03 * Math.abs(j - 5))); })); sheet(r, G, { ...M.coat, alt: (q) => (q[0] > 5.4 || q[1] < 0.45 ? T.gold : null) }, { T: T.red, bias: -0.2 }, (i, j) => [i, j], s > 0 ? -1 : 1); }
  // пуговицы по бортам, ордена
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const u = 8 + i * 2.05, q = on(s * (open(u) + 0.18), u, 0.1); r.ball(q.p, 0.52, M.gold); }
  const medal = (a: number, u: number, k: number, n: number) => { const q = on(a, u, 0.35), B = frame(q.p, q.n, F.u); for (let i = 0; i < n; i++) { const g = (i / n) * TAU; r.spike(B.p(0, Math.cos(g) * 0.3 * k, Math.sin(g) * 0.3 * k), B.v(0.12, Math.cos(g), Math.sin(g)), 1.15 * k, 0.42 * k, M.gold, 4, g); } r.ell(B, [0.2, 0, 0], [0.4 * k, 0.55 * k, 0.55 * k], M.red); return q; };
  medal(-0.74, 14.6, 1.25, 8); { const q = on(-1.25, 14.0, 0.45), B = frame(q.p, q.n, F.u); r.cap(B.p(0, 0, 1.6), B.p(0.1, 0, 0.5), 0.55, 0.5, M.red); r.ell(B, [0.1, 0, -0.5], [0.35, 1.25, 0.62], M.gold); r.spike(B.p(0.1, 1.0, -0.5), B.v(0, 1, 0), 1.0, 0.7, M.gold, 4); r.dot(B.p(0.5, -0.65, -0.35), INK, 0, 0.4); }
  // ——— ботфорты со шпорами ———
  feet.forEach((q, i) => { const s = i ? 1 : -1; r.tag = 'сапог' + i; const top = F.p(0.8, s * 3.0, 4.6), ank = add(q, [0, 0, 2.0]), B = frame(q, F0.v(1, s * 0.35, 0), [0, 0, 1]); hide(r, [top, add(mul(add(top, ank), 0.5), F0.f, 0.3), ank].map((c, k): Sec => ({ c, s: F0.s, f: F0.f, w: [2.5, 2.0, 1.75][k], a: [2.5, 2.0, 1.8][k], b: [2.5, 2.0, 1.8][k] })), { n: 16, m: 6, mat: M.boot }); for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, b = ((k + 1) / 14) * TAU, R = 2.62; r.cap(add(add(top, F0.f, Math.cos(a) * R), F0.s, Math.sin(a) * R), add(add(top, F0.f, Math.cos(b) * R), F0.s, Math.sin(b) * R), 0.36, 0.36, M.gold); }
    r.ell(B, [1.5, 0, 1.0], [3.3, 1.95, 1.35], M.boot); r.ell(B, [3.4, 0, 0.9], [1.6, 1.9, 1.1], M.boot); r.cap(B.p(-1.6, 0, 1.6), B.p(-3.0, 0, 1.7), 0.3, 0.26, M.gold); r.ell(B, [-3.4, 0, 1.7], [0.8, 0.24, 0.8], M.gold); });
  // ——— голова ———
  r.tag = 'голова'; const H = F.at(0.5, 0, 25.2).turn(-0.1).pitch(-0.1).roll(-0.05);
  const face: Mat = { T: T.black, fur: 0.45, rim: M.black.rim, alt: (q) => { const az = Math.abs(Math.atan2(q[1], q[0])), el = Math.asin(Math.max(-1, Math.min(1, q[2]))); if (q[0] < 0 && az > 1.7) return null; const jag = 0.05 * Math.sin(az * 23 + el * 17); if (((az - 0.42) / 0.44) ** 2 + ((el - 0.1) / 0.52) ** 2 < 1 + jag * 2) return T.white; if (((az - 0.6) / 0.5) ** 2 + ((el + 0.42) / 0.44) ** 2 < 1 + jag * 2) return T.white; if (az > 0.95 && az < 1.45 && Math.abs(el + 0.28) < 0.36 + jag) return T.saf; return null; } };
  r.ell(H, [0, 0, 0], HR, face);
  // клюв раскрыт на полном «вперёд!»
  const up = [[4.6, -0.7, 2.5, 1.5, 0.8], [7.0, -0.2, 1.9, 1.35, 0.6], [9.2, -0.35, 1.1, 0.95, 0.5], [10.9, -1.4, 0.4, 0.45, 0.35]].map(([f, u, w, a, b]): Sec => ({ c: H.p(f, 0, u), s: H.s, f: H.u, w, a, b })), lo = [[4.4, -3.0, 2.3, 0.9, 1.1], [6.4, -4.3, 1.7, 0.6, 1.0], [8.2, -4.9, 0.7, 0.35, 0.6]].map(([f, u, w, a, b]): Sec => ({ c: H.p(f, 0, u), s: H.s, f: H.u, w, a, b }));
  r.ell(H, [4.9, 0, -2.1], [1.6, 2.1, 1.7], M.mouth); r.ell(H.pitch(0.45), [7.0, 0, -0.6], [1.7, 1.05, 0.5], { T: T.red, spec: true, bias: 0.1 });
  hide(r, up, { n: 16, m: 12, mat: M.beak, cap0: true, cap1: true }); hide(r, lo, { n: 14, m: 8, mat: { ...M.beak, bias: -0.1 }, cap0: true, cap1: true }); for (const s of [-1, 1]) r.ell(H, [7.4, s * 1.25, 0.6], [0.45, 0.18, 0.28], M.ink);
  // глаза: смотрит на нас — видим ли мы, какой он великий
  for (const s of [-1, 1]) { const q = onHead(H, HR, s * 0.46, 0.2), E = frame(q.p, add(q.n, H.f, 0.8), H.u); eye(r, E, 1.95, 2.35, { lx: -0.18 * 1, ly: 0.08, lid: 0.2, slant: s * -0.42 * -1, white: M.eye, iris: M.iris, pupil: M.pupil, skin: { T: T.black, bias: 0.15 }, ink: M.ink, pk: 0.92 });
    // брови-молнии: золотые пряди от переносицы назад по ветру
    const B: V3[] = [0, 0.33, 0.66, 1].map((u) => { const p = onHead(H, [7.0, 7.2, 7.0], s * (0.2 + u * 0.86), 0.46 + u * 0.36 - (1 - u) * 0.1); return p.p; }); curve(r, smoothLine(B, 8), 0.95, 0.6, { T: T.saf, bias: 0.1 }); if (!r.thin) for (let i = 0; i < 9; i++) { const u = i / 8, p = onHead(H, [7.1, 7.3, 7.1], s * (0.26 + u * 0.85), 0.5 + u * 0.32), d = norm(add(H.v(-0.35, s * 0.9, 0.55), [0.55, 0, 0.1])); tuft(r, p.p, add(p.p, d, 2.6 + u * 3.2 + hash(i, s) * 1.4), 0.62, p.n, M.crestT, M.crestD, 0.3); } }
  hat(r, H);
  // ——— эполеты ———
  for (const s of [-1, 1]) { r.tag = 'эполет'; const q = on(s * 1.5, 16.6, 0.5), B = frame(q.p, F.u, F.f); r.ell(B, [0.2, 0, 0], [0.9, 2.5, 2.9], { ...M.gold, alt: (z) => (Math.hypot(z[1], z[2]) < 0.62 && Math.hypot(z[1], z[2]) > 0.45 ? T.red : null) }); for (let i = 0; i < 13; i++) { const a = -1.9 + (i / 12) * 3.8, c = add(add(q.p, F.s, s * Math.cos(a) * 2.5), F.f, Math.sin(a) * 2.8); r.cap(c, add(add(c, F.s, s * Math.cos(a) * 0.7), F.u, -2.3 - 0.4 * hash(i, 2)), 0.46, 0.34, i % 2 ? M.gold : M.goldD); } }
  // ——— правый ласт: селёдка указывает путь ———
  r.tag = 'рукаП'; const sh = F.p(0.4, 5.2, 16.0), aim = norm([-0.8, 0.16, 0.6]), hand = add(sh, [-12.4, 3.4, 5.4]), elb = add(sh, [-6.2, 2.4, 0.2]);
  const along = norm(sub(hand, elb)), e1 = norm(cross(aim, along)), e2 = norm(cross(e1, aim)); void along; // лента обвивает хвост рыбы
  const R0 = 1.55, wrap = (a: number, R = R0): V3 => add(add(hand, e2, -Math.cos(a) * R), e1, Math.sin(a) * R);
  const sleeve: Mat = { ...M.coat, alt: (q) => (q[0] > 9.6 ? (q[0] < 10.1 || q[0] > 11.7 ? T.gold : T.red) : null) };
  const wr = add(wrap(-0.7, 2.5), e2, -1.6); flipper(r, [sh, mix3(sh, elb, 0.55), elb, mix3(elb, wr, 0.6)], [aim, aim, aim, aim].map(() => F.u), [2.9, 2.6, 2.5, 2.7], [2.5, 2.2, 2.0, 2.1], () => sleeve);
  flipper(r, [mix3(elb, wr, 0.35), wr, wrap(-0.55, 1.95), wrap(0.5), wrap(1.7), wrap(2.9), wrap(3.8)], Array(7).fill(aim), [1.9, 2.1, 2.2, 2.1, 1.8, 1.4, 0.7], [1.3, 1.0, 0.8, 0.7, 0.62, 0.5, 0.35], (_t, a) => (Math.sin(a) < -0.2 ? { ...M.sleek, bias: 0.05 } : M.sleek));
  // селёдка
  r.tag = 'рыба'; const f0 = add(hand, aim, -3.4), at = (u: number, k = 0): V3 => add(add(f0, aim, u), e1, k + 0.35 * Math.sin(u * 0.32)), sc: Mat = { T: T.fish, spec: true, alt: (q) => { const i = Math.floor(q[0] / 1.0), v = q[1] / 1.0 + (i & 1) * 0.5; return q[0] < 11.6 && (v - Math.floor(v) - 0.5) ** 2 + (q[0] / 1.0 - i - 0.2) ** 2 > 0.36 && q[0] > 3.6 ? [T.fish[0], T.fish[1], T.fish[1], T.fish[2], T.fish[3]] : null; } };
  const fw = [0.55, 0.8, 1.25, 2.1, 2.5, 2.3, 1.5, 0.6], fh = [0.35, 0.6, 0.8, 1.2, 1.45, 1.35, 1.0, 0.5], up2 = norm(cross(aim, [0, 1, 0])), U2 = up2[2] < 0 ? mul(up2, -1) : up2, FF = norm(cross(U2, aim)); hide(r, fw.map((w, i): Sec => ({ c: at((i / 7) * 15), s: U2, f: FF, w, a: fh[i], b: fh[i] })), { n: 18, m: 28, cap0: true, cap1: true, mat: sc });
  for (const s of [-1, 1]) { r.poly([at(0.2), add(add(f0, aim, -3.6), U2, s * 3.0), add(add(f0, aim, -1.9), U2, s * 0.5)], { T: T.fish, bias: 0.1 * s }, 0.1); }
  r.poly([add(at(5.6), U2, 1.9), add(at(5.0), U2, 3.9), add(at(9.2), U2, 2.2)], { T: T.fish, bias: 0.1 }); r.poly([add(at(5.6), U2, -1.8), add(at(4.6), U2, -3.2), add(at(7.6), U2, -2.1)], { T: T.fish, bias: -0.2 });
  const vis = FF[1] > 0 ? 1 : -1, ge = at(12.7), ey = add(add(ge, FF, vis * 1.05), U2, 0.35); r.ell(frame(ey, mul(FF, vis), U2), [0, 0, 0], [0.45, 0.82, 0.82], M.eye); r.ell(frame(ey, mul(FF, vis), U2), [0.35, 0, 0], [0.25, 0.42, 0.42], M.ink); curve(r, [add(add(at(11.4), FF, vis * 1.1), U2, 1.4), add(add(at(10.9), FF, vis * 1.32), U2, 0), add(add(at(11.4), FF, vis * 1.1), U2, -1.4)], 0.2, 0.2, { T: [T.fish[0], T.fish[0], T.fish[0], T.fish[0]] }); r.line(add(add(at(15), FF, vis * 0.5), U2, -0.1), add(add(at(13.6), FF, vis * 1.05), U2, -0.75), INK, 0, 0.3, 0.6);
  // ——— вторая рука заложена за борт мундира ———
  r.tag = 'рукаЛ'; const sl = F.p(0.2, -5.4, 16.0), el = F.p(1.4, -10.2, 10.6), wq = on(-0.62, 10.6, 1.5), tq = on(-0.02, 11.6, 0.1), sleeve2: Mat = { ...M.coat, alt: (q) => (q[0] > 11.6 ? (q[0] < 12.1 || q[0] > 13.7 ? T.gold : T.red) : null) };
  flipper(r, [sl, F.p(0.6, -8.9, 13.6), el, F.p(5.2, -9.0, 9.9), mix3(wq.p, tq.p, -0.12)], Array(5).fill(F.u), [2.9, 2.6, 2.5, 2.3, 2.3], [2.5, 2.2, 2.1, 1.9, 1.6], () => sleeve2); flipper(r, [mix3(wq.p, tq.p, -0.2), on(-0.36, 11.1, 1.0).p, tq.p, on(0.22, 11.9, -1.2).p], Array(4).fill(F.u), [1.9, 1.9, 1.7, 1.2], [0.9, 0.8, 0.6, 0.4], () => M.sleek);
  // орденская лента через пузо, ласт заложен под неё
  r.tag = 'лента'; const sg = (k: number, w: number) => { const u = 17.6 - k * 10.6 + w * 0.7, s = 4.9 - k * 10.4 - w * 0.7; return on(Math.asin(Math.max(-0.98, Math.min(0.98, s / 7.4))), u, 0.4 + 1.5 * Math.exp(-(((k - 0.5) / 0.16) ** 2))).p; }, GG = Array.from({ length: 17 }, (_, i) => [-1.7, -0.85, 0, 0.85, 1.7].map((w) => sg(i / 16, w))); sheet(r, GG, { T: T.red, bias: 0.12, alt: (q) => (Math.abs(q[1] - 2) > 1.35 ? T.gold : null) }, { T: T.red, bias: 0.12, alt: (q) => (Math.abs(q[1] - 2) > 1.35 ? T.gold : null) }, (i, j) => [i, j], 1);
  // повод брошен: от бивня к луке попоны, провис до самого льда
  r.tag = 'повод'; const rg = rein[1]; curve(r, smoothLine([rein[0], add(mul(add(rein[0], rg), 0.5), [-1, 5.5, -1.5]), rg], 16), 0.42, 0.42, M.rope); r.ball(rg, 1.0, M.gold);
  cloak(r, F, on);
  return { fishTip: at(15) };
}
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Двууголка поперёк головы: два крыла, галун, кокарда, султан. */
function hat(r: Rig, H: F3): void {
  r.tag = 'шляпа'; const B = H.at(-0.5, 0, 5.0).roll(0.1), n = 22, m = 8, HT = 9.6, WD = 12.2, brim = (u: number) => 1.6 * Math.pow(Math.abs(u), 2.4) * 1.6 - 0.3, hgt = (u: number) => HT * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.1)), 0.62) + 0.9;
  for (const sd of [1, -1]) { const G: V3[][] = []; for (let i = 0; i <= m; i++) { const v = i / m; G.push(Array.from({ length: n + 1 }, (_, j) => { const u = (j / n) * 2 - 1, k = Math.sqrt(Math.max(0, 1 - u * u)); return B.p(sd * (0.35 + 6.4 * k * (1 - v * 0.82) + 0.7 * Math.sin(v * Math.PI) * k), u * WD, brim(u) + v * hgt(u)); })); }
    sheet(r, G, { T: T.felt, bias: sd > 0 ? -0.2 : -0.1, rim: M.black.rim, alt: (q) => (sd > 0 && Math.abs(q[0] - m + 1.1) < 0.13 ? T.gold : sd > 0 && q[0] > 0.5 && nz(q[1] * 0.9, q[0] * 0.35) > 0.66 ? [T.felt[1], T.felt[2], T.felt[3], T.felt[4], T.felt[4]] : null) }, { T: T.felt, bias: -0.4 }, (i, j) => [i, j], sd); for (let j = 0; j < n; j++) { r.cap(G[m][j], G[m][j + 1], 0.55, 0.55, M.gold); if (sd > 0) r.cap(add(G[0][j], B.f, 0.1), add(G[0][j + 1], B.f, 0.1), 0.42, 0.42, M.goldD); }
    if (sd > 0) { const c = add(G[4][14], B.f, 0.5), C = frame(c, B.v(1, 0.1, 0.35), B.u); [[2.5, T.lin], [1.75, T.white], [1.0, T.coat]].forEach(([R, t], i) => r.ell(C, [i * 0.3, 0, 0], [0.45, R as number, R as number], { T: t as Mat['T'], alt: i ? undefined : (q) => (Math.sin(Math.atan2(q[1], q[2]) * 12) > 0.4 ? [T.lin[0], T.lin[0], T.lin[1], T.lin[1], T.lin[2]] : null) })); r.ball(C.p(1.0, 0, 0), 0.6, M.gold); curve(r, [C.p(0.2, -0.3, -1.4), add(G[1][13], B.f, 0.5), add(G[0][13], B.f, 0.6)], 0.4, 0.4, M.gold);
      // султан: пучок перьев по ветру
      const pl = smoothLine([C.p(-0.4, 0.4, 1.6), C.p(-0.8, 1.6, 6.2), C.p(-1.2, 5.2, 9.6), C.p(-1.6, 10.2, 10.2)], 12); if (!r.thin) for (let i = 0; i < 12; i++) for (const s of [-1, 0, 1]) { const d = norm(sub(pl[i + 1], pl[i])), b = pl[i], up: V3 = B.v(0.2, 0.25, 1), e = add(add(add(b, d, 3.4), up, s * (2.4 - i * 0.08) * (i < 10 ? 1 : 0.6)), B.f, s ? 0 : 0.9); tuft(r, b, e, 1.0 - i * 0.03, B.v(1, 0, 0.2), i > 8 ? { T: T.white, low: 0.4, bias: 0.15 } : M.plumeT, i > 8 ? { T: T.white, low: 0.4, bias: -0.25 } : M.plumeD, 0.3); } } }
}
/** Плащ рвётся по ветру от шеи вправо: крупные складки, алая подкладка. */
function cloak(r: Rig, F: F3, on: (a: number, u: number, o?: number) => { p: V3; n: V3 }): void {
  r.tag = 'плащ'; const n = 22, m = 26, G: V3[][] = [], D = norm([0.96, -0.3, 0.2]); for (let i = 0; i <= m; i++) { const u = i / m; G.push(Array.from({ length: n + 1 }, (_, j) => { const v = j / n, a = 4.9 - v * 3.55, b = on(a, 18.6 - 1.4 * Math.sin(v * Math.PI), 0.7).p, spread = 2 * (v - 0.5), L = 27 - 5 * Math.abs(spread) + 2.4 * Math.sin(v * 9), e = add(add(F.p(-2, 0, 17.4), D, L * u), [0.12 * L * u * (v - 0.2), -2.5 - 3 * u, -spread * (4 + 15 * Math.pow(u, 0.8)) - 4.5 * u * u * v + 5.2 * u * (1 - v)], 1), k = Math.min(1, u * 2.4), w = u * (1.1 + 2.3 * u); return add(mix3(b, e, k * k * (3 - 2 * k)), [0.25, 1, 0.15], w * 1.25 * Math.sin(v * 19 - u * 3.6 + 0.6) + 0.6 * w * Math.sin(v * 8 + u * 6)); })); }
  const out: Mat = { T: T.saf, grain: 0.4, alt: (q) => (q[0] > m - 0.9 || q[1] < 0.6 || q[1] > n - 0.6 ? T.gold : null) }; sheet(r, G, out, { T: T.lin, bias: 0.05 }, (i, j) => [i, j], -1);
  for (let j = 0; j < n; j++) r.cap(G[m][j], G[m][j + 1], 0.36, 0.36, M.gold); for (const j of [0, n]) for (let i = 4; i < m; i++) r.cap(G[i][j], G[i + 1][j], 0.34, 0.34, M.gold);
  // застёжка с цепью у горла
  const c = on(0, 18.7, 0.6), l = on(1.2, 18.4, 0.6), k = on(-1.2, 18.4, 0.6); curve(r, smoothLine([k.p, add(c.p, F.u, -0.9), l.p], 10), 0.42, 0.42, M.gold); r.ball(add(c.p, F.u, -0.9), 0.95, M.gold); r.ball(add(add(c.p, F.u, -0.9), c.n, 0.6), 0.55, M.red);
}
