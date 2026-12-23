// Вещи, которые живут в сценах: пароварки, стебель, дверь, сковорода, фонари, горшок, кастрюли, крышки, ложка.
// Каждая откуда-то берётся и куда-то девается. Места — в единицах книги поз, такты — beats.
import { add, cross, mixV, norm, type Rig, sub, type V3 } from '../engine/all';
import { hoop, mul } from '../engine/body';
import { hash, type JointPose } from '../engine/old';
import { F3, type Mat } from '../engine/rig';
import { bunAt, jarAt, pan, spoonAt } from './panda';
import { beats, CUP_AT, DOOR_LEAF, doorAngle, KITCHEN as KT, PAN_FLOOR, PAN_HOOK } from './poses';
import { curve, frame, lathe, leaf, sat, sm, step, TAU } from './shape';
import { M, P, T } from './skin';
import { garden, gardenDoor } from './ways';
import { LAMP, POLE, WATER } from './world';

/** Что известно о миге: сцена, кадр, поза, точки героев сейчас и в другой миг, часы фона. */
export interface Now { clip: string; f: number; T: number; A: JointPose; j: Record<string, V3>; at(f: number, n: string): V3 }
export const prog = (f: number, a: number, b: number) => sat((f - a) / (b - a));
export const arcOf = (a: V3, b: V3, h: number, u: number): V3 => arc(a, b, h, u);
const up = (p: V3, yaw = 0) => F3.yaw(Math.PI / 2 + yaw, p), arc = (a: V3, b: V3, h: number, u: number): V3 => { const p = mixV(a, b, u); return [p[0], p[1], p[2] + Math.sin(u * Math.PI) * h]; };
const ring = (f: number, at: number, amp: number, life = 40) => (f >= at ? amp * Math.max(0, 1 - (f - at) / life) : 0), hopAt = (f: number, at: number, n: number, h: number) => (f >= at && f < at + n ? Math.sin(prog(f, at, at + n) * Math.PI) * h : 0);
export const TOP = KT.table.top, STEAM: V3 = [KT.table.x + 7.3, KT.table.y + 0.6, TOP], LIDZ = 5.6, RIM: V3 = [KT.barrel.x, KT.barrel.y, KT.barrel.h], BENCH: V3 = [KT.jar.x, KT.jar.y + 1.4, 11], JK = 0.36, BEAM: V3 = [-4.3, POLE.y, POLE.z - 0.6];
const HAT: V3 = [0, 0, 12.6], LADDER: V3 = [KT.ladder.x, -43.4, 60], FOOTL: V3 = [-16.6, -40, 2.4];

const basket = (h: number): Mat => ({ T: T.basket, alt: (q) => { const u = (((q[1] / 1.25) % 1) + 1) % 1; return Math.abs(q[0] - h * 0.5) < 0.26 ? T.wood : u < 0.14 ? [T.basket[0], T.basket[0], T.basket[1], T.basket[2], T.basket[3]] : null; } });
export function lid(r: Rig, F: F3, k = 1): void {
  r.tag = 'крышка'; if (r.thin) { r.ell(F, [0, 0, 0], [4.2 * k, 4.2 * k, 0.8 * k], M.basket); return; }
  lathe(r, F, [[-0.5 * k, 4.15 * k], [0.4 * k, 4.2 * k], [0.55 * k, 3.7 * k], [1.35 * k, 2.2 * k], [1.6 * k, 0.3 * k]], { T: T.basket, alt: (q) => (q[0] < 0.95 * k ? T.wood : (Math.floor(q[0] / (0.62 * k)) + Math.floor(q[1] / (0.9 * k))) & 1 ? [T.basket[0], T.basket[1], T.basket[2], T.basket[2], T.basket[3]] : null) }, { n: 26, m: 10, cap0: true, cap1: true, two: M.basket }); r.ball(F.p(0, 0, 2.0 * k), 0.62 * k, M.red);
}
function steamers(r: Rig, hop: number, buns: number): void {
  for (let i = 0; i < 2; i++) { r.tag = 'пароварка'; const F = up([STEAM[0], STEAM[1], TOP + 0.1 + i * 2.6 + hop * (0.7 + i * 0.3)]); lathe(r, F, [[0, 3.8], [0.1, 4.0], [2.4, 4.0], [2.55, 3.7]], basket(2.5), { n: 26, m: 4, two: M.basket }); for (const z of [0.3, 2.3]) hoop(r, F.p(0, 0, z), F.f, F.s, 4.02, 0.24, () => M.wood, 26); }
  const F = up([STEAM[0], STEAM[1], TOP + 4.4 + hop]); r.ell(F, [0, 0, 0], [3.7, 3.7, 0.3], M.leaf); ([[-1.3, 1.2], [-1.3, -1.3], [1.3, 0]] as const).forEach(([x, y], i) => { if (i < buns) { r.tag = 'булочка'; bunAt(r, F.at(x, y, 0.8), 1.4); } });
}
function stalk(r: Rig, n: Now, held: V3 | null, spring: number, shoot: boolean): void {
  const b: V3 = [KT.tub.x, KT.tub.y, 4.6], idle = Math.sin((n.T / 4) * TAU) * 0.35, tip: V3 = held ?? [b[0] + 1 + idle + spring * 7 * Math.sin(n.f * 1.1), b[1] + spring * 1.5, KT.tub.stalk - Math.abs(spring) * 2.4], c: V3 = [b[0] + (tip[0] - b[0]) * 0.1, b[1] + (tip[1] - b[1]) * 0.1, b[2] + (Math.max(tip[2], 30) - b[2]) * 0.72], q = (u: number): V3 => mixV(mixV(b, c, u), mixV(c, tip, u), u); r.tag = 'стебель'; const N = 16;
  for (let i = 0; i < N; i++) r.cap(q(i / N), q((i + 1) / N), 1.0 - i * 0.03, 0.97 - i * 0.03, M.bam);
  for (let i = 1; i < 8; i++) { const u = i / 8, p = q(u), d = norm(sub(q(u + 0.02), p)), w = 1.24 - u * 0.5; r.cap(add(p, d, -0.16), add(p, d, 0.16), w, w, M.node); if (i > 2) { const s = i % 2 ? 1 : -1, l = 6.6 - (i % 3) * 0.6; leaf(r, p, [s, 0.35, 0.35], [0, 0, 1], l, 0.95, M.leaf, 0.35); leaf(r, p, [s * 0.75, 0.6, -0.05], [0, 0, 1], l * 0.78, 0.8, M.leaf, 0.35); } }
  if (shoot) { const d = norm(sub(q(1), q(0.94))), m: Mat = { T: P('#2c6a26 #6cb038 #b4e85c #f0ffb4'), spec: true }; r.tag = 'росток'; r.cap(tip, add(tip, d, 2.2), 0.85, 0.95, m); r.spike(add(tip, d, 1.8), d, 2.6, 0.95, m, 7); }
}
function door(r: Rig, th: number): void {
  const { hinge: h, len: L, h: Hh } = DOOR_LEAF, d: V3 = [-Math.cos(th), Math.sin(th), 0], o: V3 = [h[0], h[1] + 0.25, 0], nn: V3 = [d[1], -d[0], 0], n: V3 = nn[1] < 0 ? mul(nn, -1) : nn; r.tag = 'дверь';
  const m = (t: number): Mat => ({ T: T.red, alt: (q) => { const x = q[0], z = q[1], e = Math.min(x, L - x, z, Hh - z); if (Math.hypot(x - L + 1.5, z - 13) < 0.85) return T.brass; if (e < 1.3) return Math.abs(e - 1.05) < 0.13 ? T.brass : null; if (z < 9) { const u = Math.abs(x - L / 2) / (L / 2 - 1.3), v = Math.abs(z - 5.1) / 3.6, k = Math.max(u, v); return k > 0.94 ? [T.red[0], T.red[0], T.red[1], T.red[1], T.red[2]] : Math.abs(u + v - 0.75) < 0.07 ? T.brass : null; } if (z < 10) return null; const u = (x - 1.3) / 2.05, v = (z - 10) / 2.0, a = u - Math.floor(u), b = v - Math.floor(v); return Math.min(a, 1 - a) < 0.1 || Math.min(b, 1 - b) < 0.1 ? [T.red[0], T.red[1], T.red[1], T.red[2], T.red[3]] : t ? P('#8c6a78 #c09c94 #e8d0ac #f8ecca #fffaea') : P('#8a7088 #bca4a4 #e4d0b4 #f6ead0 #fffaf0'); } });
  const F = (w: number): V3[] => [add(o, n, w), add(add(o, d, L), n, w), add(add(o, d, L), [n[0] * w, n[1] * w, Hh]), add(o, [n[0] * w, n[1] * w, Hh])], uv: [number, number][] = [[0, 0], [L, 0], [L, Hh], [0, Hh]], A = F(0.32), B = F(-0.32); r.poly(A, m(0), 0, undefined, undefined, uv); r.poly([...B].reverse(), m(1), 0, undefined, undefined, [...uv].reverse()); r.poly([A[1], B[1], B[2], A[2]], M.red); r.poly([A[2], B[2], B[3], A[3]], M.red); for (const s of [0.4, -0.4]) r.ball(add(add(add(o, d, L - 1.5), n, s * 1.6), [0, 0, 13]), 0.62, M.brass);
}
function lantern(r: Rig, i: number, n: Now, swing: number, k: number): void {
  const L = LAMP[i], a: V3 = [L[0], L[1], POLE.z - 0.9], sw = swing * Math.sin(n.f * 0.5 + i * 0.9) + 0.035 * Math.sin((n.T / 4) * TAU + i * 1.6), u: V3 = [Math.sin(-sw), 0, Math.cos(sw)], l = a[2] - L[2], c = add(a, u, -l), F = frame(c, [0, 1, 0], u); r.tag = 'фонарь' + i; r.cap(a, add(c, u, 3), 0.14, 0.14, M.wood);
  const g: Mat = { T: k > 0.5 ? P('#c42a2c #f0602c #ff9c3c #ffd068 #fff2b0') : T.red, glow: k * 0.6, alt: (q) => { const x = (((q[1] / 1.72) % 1) + 1) % 1; return x < 0.12 ? (k > 0.5 ? P('#8c1a28 #c43a28 #e8702c #f8a044 #ffd070') : [T.red[0], T.red[0], T.red[1], T.red[1], T.red[2]]) : null; } };
  lathe(r, F, [[-2.7, 1.3], [-2.2, 2.4], [-1, 3.35], [0.2, 3.5], [1.3, 3.1], [2.3, 2.0], [2.6, 1.2]], g, { n: 20, m: 12 }); for (const z of [-2.8, 2.7]) { r.cap(F.p(0, 0, z - 0.3), F.p(0, 0, z + 0.3), 1.45, 1.45, M.brass); } r.cap(F.p(0, 0, -3.2), F.p(0, 0, -4.1), 0.22, 0.22, M.red); r.ball(F.p(0, 0, -4.4), 0.5, M.brass); for (const [x, y] of [[-0.35, 0], [0, 0.25], [0.35, 0]]) r.cap(F.p(y, x, -4.7), F.p(y + 0.05, x * 1.6 - sw * 3, -7.2), 0.24, 0.2, M.red);
}
/** Кастрюля: дно в F.o, отверстие по F.u. */
export function pot(r: Rig, F: F3, k: number): void { r.tag = 'кастрюля'; if (r.thin) { r.ell(F.at(0, 0, 1.4 * k), [0, 0, 0], [2.1 * k, 2.1 * k, 1.5 * k], M.iron); return; } lathe(r, F, [[0, 1.75 * k], [0.25 * k, 2.02 * k], [2.7 * k, 2.1 * k]], { T: T.iron, spec: true, alt: (q) => (q[0] > 1.4 * k && q[0] < 1.75 * k ? T.brass : null) }, { n: 26, m: 6, cap0: true, two: M.dark }); hoop(r, F.p(0, 0, 2.7 * k), F.f, F.s, 2.14 * k, 0.16 * k, () => M.steel, 26); for (const s of [-1, 1]) curve(r, [F.p(-0.5 * k, s * 2.05 * k, 2.1 * k), F.p(-0.4 * k, s * 2.75 * k, 2.25 * k), F.p(0.4 * k, s * 2.75 * k, 2.25 * k), F.p(0.5 * k, s * 2.05 * k, 2.1 * k)], 0.17 * k, 0.17 * k, M.wood); }
function ironLid(r: Rig, F: F3, k = 1): void { r.tag = 'крышкаК'; lathe(r, F, [[0, 2.7 * k], [0.4 * k, 2.4 * k], [0.9 * k, 0.4 * k]], M.steel, { n: 20, cap1: true, two: M.dark }); r.ball(F.p(0, 0, 1.3 * k), 0.45 * k, M.wood); }
export function ladle(r: Rig, p: V3, d: V3, k = 1): void { r.tag = 'половник'; const D = norm(d); r.cap(p, add(p, D, 6.4 * k), 0.36 * k, 0.3 * k, M.steel); r.ball(add(p, D, 6.5 * k), 0.45 * k, M.steel); r.ell(frame(add(p, D, -0.6 * k), D, [0, 0, 1]), [0, 0, 0], [1.6 * k, 1.6 * k, 1.2 * k], M.steel, (q) => q[2] > 0.25); }
const spinF = (o: V3, a: number, b: number) => up(o).roll(b).pitch(a);
/** Путь вещи по точкам [кадр, место, высота дуги]. */
export function path(f: number, q: [number, V3, number][]): V3 | null { for (let i = 0; i + 1 < q.length; i++) if (f >= q[i][0] && f < q[i + 1][0]) return arc(q[i][1], q[i + 1][1], q[i + 1][2], prog(f, q[i][0], q[i + 1][0])); return null; }
export const swingOf = (c: string, f: number): number => { const b = beats; switch (c) { case 'trick': return ring(f, b.trick.land, 0.5); case 'trick_b': return ring(f, b.trick_b.splash, 0.35); case 'trick_c': return Math.max(ring(f, b.trick_c.door, 0.25), ring(f, b.trick_c.table, 0.35)); case 'trick-f2': return Math.max(ring(f, b['trick-f2'].bong, 0.4), ring(f, b['trick-f2'].bong2, 0.3), ring(f, b['trick-f2'].table, 0.25)); case 'show': case 'calm': return Math.max(ring(f, b.show.floor, 0.35), ring(f, b.show.bong, 0.25)); case 'trick_c-f2': return Math.max(ring(f, b['trick_c-f2'].slam, 0.35), ring(f, b['trick_c-f2'].bong, 0.3)); case 'trick_b-f2': return Math.max(ring(f, b['trick_b-f2'].splat, 0.5), ring(f, b['trick_b-f2'].thud, 0.25)); } return 0; };
/** Все живые вещи кухни в этот миг. front — то, что проходит перед героем (дверь, что прижала его к стене). */
export function props(r: Rig, front: Rig, n: Now, k: number): void {
  const { clip: c, f, j } = n; let hop = 0, buns = 3, held: V3 | null = null, spring = 0, shoot = true, th = 0, wall = true, wsw = 0, jar = true; const home: V3 = [STEAM[0], STEAM[1], TOP + LIDZ]; let lidF: F3 | null = up(home); const show = c === 'show' || c === 'calm', J = (nm: string): V3 => j[nm] ?? [0, 0, 0];
  if (c === 'trick') {
    const b = beats.trick; buns = f < b.snatch ? 3 : 2; hop = hopAt(f, b.land, 8, 1.6); const lo = f < b.lid[0] ? 0 : f < b.lid[1] ? sm(prog(f, b.lid[0], b.lid[1])) : f < b.lid[2] ? 1 : 1 - prog(f, b.lid[2], b.lid[2] + 4) ** 2, hand = f <= b.lid[2] ? J('handL') : n.at(b.lid[2], 'handL'); if (lo > 0) lidF = up(mixV(home, add(hand, [-0.4, 0.6, -2.4]), lo)).roll(-0.35 * lo);
    const [b0, b1] = b.bunFly; if (f >= b0 && f < b1) { const u = prog(f, b0, b1), p = arc(add(n.at(b0 - 1, 'mHandR'), [0, 0, 1.5]), n.at(b1, 'mouth'), 14, u); r.tag = 'булочка'; bunAt(r, spinF(p, u * 7, u * 3), 1.85); }
  }
  if (c === 'сад') { const g = garden; th = gardenDoor(f); buns = f < g.bun ? 3 : 2; if (f >= g.lid[0] && f < g.lid[1]) lidF = f < g.lid[0] + 3 ? up(mixV(home, add(J('mHandL'), [0, 0, 1]), prog(f, g.lid[0], g.lid[0] + 3))) : null; else if (f >= g.lid[1] && f < g.lidHome) { const u = prog(f, g.lid[1], g.lidHome); lidF = spinF(arc(n.at(g.lid[1] - 1, 'mHandL'), home, 13, u), 0, -u * TAU); } if (f >= g.drop && f < g.eat) { const u = prog(f, g.drop, g.eat); r.tag = 'булочка'; bunAt(r, spinF(arc(add(n.at(g.drop - 1, 'mHandR'), [0, 0, 1.5]), J('mouth'), 5, u), u * 5, 0), 1.6); } }
  if (c === 'trick_b') {
    const b = beats.trick_b, h = b.hold.find(([a, z]) => f >= a && f < z), A = J('handL'), B = J('handR'); if (h && j.handL) held = add(Math.hypot(...sub(A, B)) > 11 ? B : mixV(A, B, 0.5), [0, 0, 1.2]); else { const rel = [b.hold[0][1], b.hold[1][1]].filter((x) => f >= x).pop(); if (rel !== undefined) spring = Math.max(0, 1 - (f - rel) / 30) * (rel === b.hold[1][1] ? 1.2 : 0.9); } shoot = f < b.shoot;
    const [t0, t1] = b.ladleToss; if (f >= t0 && f < t1) { const u = prog(f, t0, t1), p = arc(n.at(t0, 'crown'), RIM, 12, u); ladle(r, p, [Math.cos(u * 9), 0.2, Math.sin(u * 9)], 1.3); }
  }
  if (c === 'trick_c') {
    const b = beats.trick_c; jar = f < b.lift[0] || f >= b.jarFly[1]; hop = hopAt(f, b.table, 6, 1.5); if (f >= b.lift[0] && f < b.lift[1] && j.handL) { const u = prog(f, b.lift[0], b.lift[1]); r.tag = 'горшок'; jarAt(r, up(add(mixV(J('handL'), J('handR'), 0.5), [0, 0, 1])).pitch(u * Math.PI), JK + (0.9 - JK) * u, true); }
    const pa = n.at(b.pop - 1, 'jar'); if (f >= b.jarFly[0] && f < b.jarFly[1]) { const u = prog(f, b.jarFly[0], b.jarFly[1]); jarAt(r, spinF(arc(pa, [BENCH[0], BENCH[1], BENCH[2] + 8.6 * JK], 22, u), Math.PI * (3 * (1 - u)), 0), 1 + (JK - 1) * sm(u), true); }
    if (f > b.table && f < b.lidHome) lidF = bounce(f, home, b.table, b.lids[0], b.lids[1], b.lidHome, add(n.at(Math.min(f, b.lids[1]), 'jar'), [0, 0, 10.2]));
  }
  if (c === 'trick-f2') { const b = beats['trick-f2']; hop = hopAt(f, b.table, 6, 1.5); if (f > b.table && f < b.lidHome) lidF = bounce(f, home, b.table, b.bonk, b.bonk, b.lidHome, add(n.at(b.bonk - 0.5, 'mHead'), [0, 0, 3.4])); }
  if (c === 'phase') { const b = beats.phase, [a0, a1] = b.lidRoll; if (f >= b.items[0]) clatter(r, f, b.items[0]); if (f >= a0 && f < a1) { const u = prog(f, a0, a1), q0: V3 = [CUP_AT[0] - 4, CUP_AT[1] + 6, 3.4], to = n.at(a1, 'mFootL'), q1: V3 = [to[0] + 3, to[1] - 1, 3.4], p = mixV(q0, q1, sm(u)), d = norm(sub(q1, q0)); p[2] += Math.abs(Math.sin(u * Math.PI * 3)) * 4 * (1 - u); const ax = norm(cross(d, [0, 0, 1])), t = u * 14; lid(r, new F3(p, add(mul(d, Math.cos(t)), [0, 0, 1], Math.sin(t)), norm(cross(ax, add(mul(d, Math.cos(t)), [0, 0, 1], Math.sin(t)))), ax), 0.84); } }
  if (c === 'trick_b-f2') hop = hopAt(f, beats['trick_b-f2'].thud, 6, 1.8);
  if (c === 'trick_c-f2') {
    const b = beats['trick_c-f2'], hk: V3 = [PAN_HOOK.x, KT.wall + 1.1, PAN_HOOK.z]; th = doorAngle(f); wall = f < b.slam + 2 || f >= b.hook; wsw = f >= b.hook ? 0.5 * Math.exp(-(f - b.hook) / 7) * Math.cos((f - b.hook) * 0.9) : 0; const s0 = n.at(b.slam, 'spoonTip'), fl: V3 = [PAN_FLOOR[0], PAN_FLOOR[1], 0.9];
    if (f >= b.slam + 1 && f < b.tink + 4) { let p: V3, d: V3; const hel = f >= b.tink - 2 ? add(n.at(b.tink + 1, 'helmet'), [0, 0, 1]) : BEAM; r.tag = 'ложка'; if (f < b.slam + 7) { const u = prog(f, b.slam + 1, b.slam + 7), a = u * Math.PI * 5; p = arc(s0, BEAM, 8, u); d = [Math.sin(a), 0, -Math.cos(a) * -1]; if (u > 0.85) d = [0, 0, -1]; } else if (f < b.tink - 2) { const a = 0.35 * Math.exp(-(f - b.slam - 7) / 6) * Math.sin((f - b.slam - 7) * 1.3); p = BEAM; d = [Math.sin(a), 0.05, -Math.cos(a)]; } else if (f < b.tink + 1) { const u = prog(f, b.tink - 2, b.tink + 1); p = mixV(BEAM, add(hel, [0, 0, 17]), u * u); d = [0.2 * u, 0, -1]; } else { const u = prog(f, b.tink + 1, b.tink + 4), a = Math.PI - u * Math.PI; p = arc(add(hel, [0, 0, 17]), add(n.at(b.tink + 4, 'handR'), [0, 0, -2]), 5, u); d = [Math.sin(a), 0, Math.cos(a)]; } spoonAt(r, p, norm(d), [0, 1, 0]); }
    r.tag = 'сковорода'; const back = j.body; if (f >= b.slam + 2 && f < b.bloop && back) { const edge = f >= b.thin[0] - 3 && f < b.thin[1] + 3; pan(r, edge ? frame(add(back, [-1.9, 0, 0.5]), [-1, 0.25, 0], [0, 0, -1]) : frame(add(back, [0, -3.6, 0.5]), [0, -1, 0], [0, 0, -1]), 1); }
    const face = (o: V3, a: number) => new F3(o, [Math.sin(a), Math.cos(a), 0], [Math.cos(a), -Math.sin(a), 0], [0, 0, -1]), flat = new F3(fl, [0, 0, 1], norm([-0.3, 1, 0]), norm([-1, -0.3, 0])); if (f >= b.bloop && f < b.catch[1]) { const u = prog(f, b.bloop, b.catch[1]); pan(r, face(arc(add(n.at(b.bloop, 'body'), [0, 0, 4]), n.at(b.catch[1], 'pan'), 15, u), u * Math.PI * 4), 1); }
    if (f >= b.drop && f < b.drop + 3) { const u = prog(f, b.drop, b.drop + 3), p0 = n.at(b.drop - 1, 'pan'); pan(r, face([p0[0] + (fl[0] - p0[0]) * u, p0[1] + (fl[1] - p0[1]) * u, p0[2] + (fl[2] - p0[2]) * u * u], u), 1); } if (f >= b.drop + 3 && f < b.flick) { pan(r, f >= b.flick - 2 ? flat.at(1.4, 0, 0).pitch(0.25) : flat, 1); }
    if (f >= b.flick && f < b.hook) { const u = prog(f, b.flick, b.hook); pan(r, face(arc(fl, [hk[0], hk[1], hk[2] - 11.8], 34, u), u * Math.PI * 4), 1); }
  }
  if (c === 'hatch') { const b = beats.hatch, a = f - b.shellOff; if (a >= 0 && a < 20) { r.tag = 'скорлупа'; const p: V3 = [(n.A.X ?? 0) - a * 2.6, 3 + a * 0.6, 6 + a * 2 - a * a * 0.16]; if (p[2] > 0) { const F = up(p).roll(a * 0.45); const E: Mat = { T: P('#6b5a9e #a899cc #dcd2e8 #fbf6ee #ffffff'), spec: true }, z = (q: V3) => q[2] > -0.02 + 0.12 * Math.asin(Math.sin(Math.atan2(q[1], q[0]) * 9)); r.ell(F, [0, 0, 0], [8.8, 8.8, 6.4], E, z); } } }
  if (show) showProps(r, n, true); if (show) hop = hopAt(f, beats.show.potB[2], 6, 1.5);
  const o = n.A.overAll ?? 0; void o; steamers(r, hop, buns); if (lidF) lid(r, hop ? lidF.at(0, 0, hop) : lidF); stalk(r, n, held, spring, shoot); if (jar) { r.tag = 'горшок'; jarAt(r, F3.yaw(Math.PI / 2, [BENCH[0], BENCH[1], BENCH[2] + 8.6 * JK]), JK, true); }
  door(c === 'trick_c-f2' && f >= beats['trick_c-f2'].slam + 2 && f < beats['trick_c-f2'].shut[1] ? front : r, th); if (wall) { r.tag = 'сковорода'; const q: V3 = [PAN_HOOK.x, KT.wall + 1.1, PAN_HOOK.z]; r.cap([q[0], q[1] - 1, q[2]], [q[0], q[1] + 0.4, q[2] + 0.1], 0.3, 0.3, M.brass); const u: V3 = [Math.sin(wsw), 0, -Math.cos(wsw)]; pan(r, frame(add(q, u, 11.8), [0, 1, 0], u), 1); }
  const sw = swingOf(c, f); for (let i = 0; i < 4; i++) lantern(r, i, n, sw, k); void WATER;
}
function bounce(f: number, home: V3, t: number, h0: number, h1: number, end: number, hit: V3): F3 { if (f < h0) { const u = prog(f, t + 1, h0); return spinF(arc(home, hit, 14, u), 0, u * TAU); } if (f < h1) { const u = prog(f, h0, h1); return spinF([hit[0], hit[1], hit[2] + Math.sin(u * Math.PI) * 9], 0, u * Math.PI * 2); } const u = prog(f, h1, end); return spinF(arc(hit, home, 13, u), 0, -u * TAU); }
/** Буфет выплёвывает посуду: вверх, наружу и за правый край. */
function clatter(r: Rig, f: number, t0: number): void { for (let i = 0; i < 8; i++) { const a = f - t0 - i * 3.2; if (a < 0 || a > 26) continue; const v = 0.55 + hash(i, 42) * 1.3, y = 0.3 + hash(i, 45) * 1.1, z = 1.8 + hash(i, 43) * 1.1, p: V3 = [CUP_AT[0] - 2 + (i % 3 === 1 ? -v * 0.7 : v) * a, CUP_AT[1] + 4 + y * a, 14 + z * a - 0.15 * a * a]; if (p[2] < 0.8) continue; const w = a * (0.35 + hash(i, 44) * 0.35); if (i % 3 === 0) pot(r, spinF(p, w, w * 0.4), 1.5); else if (i % 3 === 1) ironLid(r, spinF(p, w, w * 0.7), 1.4); else ladle(r, p, [Math.cos(w), 0.3, Math.sin(w)], 1.3); } }
function showProps(r: Rig, n: Now, first: boolean): void {
  const b = beats.show, f = n.f; if (first && f >= b.bun[0] && f < b.grab) { const u = 1 - (1 - prog(f, b.bun[0], b.bun[1])) ** 2; r.tag = 'булочка'; bunAt(r, up([60 - 57 * u, 2.6 + 0.4 * u, 1.5]).roll(-u * 57 / 1.5), 1.55); }
  const T1: V3 = [KT.table.x + 4, KT.table.y, TOP], lo: V3 = [LADDER[0], LADDER[1], LADDER[2]], A = path(f, [[b.potA[0], lo, 0], [b.potA[1], FOOTL, 0], [b.potA[2], RIM, 16]]), B = path(f, [[b.potB[0], lo, 0], [b.potB[1], add(FOOTL, [-1, 0, 0]), 0], [b.potB[2], T1, 9], [b.potB[3], RIM, 12]]); if (A) pot(r, spinF(A, f * 0.5, 0.4), 1.75); if (B) pot(r, spinF(B, -f * 0.45, 0.6), 1.75);
  const K3 = 3.1, foot = n.at(b.foot, 'footR'), hat = (g: number): V3 => add(n.at(g, 'crown'), HAT);
  if (f >= b.potC[0] && f < b.potC[1]) { const p = path(f, [[b.potC[0], lo, 0], [b.potC[1], FOOTL, 0]])!; pot(r, spinF(p, f * 0.35, 0), K3); }
  else if (f >= b.potC[1] && f < b.potC[2]) { const u = prog(f, b.potC[1], b.potC[2]), e: V3 = [foot[0] - 7, foot[1] + 1, 0], p = mixV(FOOTL, e, u); p[2] = 6.6 + Math.abs(Math.sin(u * 9)) * 2 * (1 - u); const g = -u * 9; r.tag = 'кастрюля'; pot(r, new F3(add(p, [0, 4, 0]), [Math.cos(g), 0, Math.sin(g)], [-Math.sin(g), 0, Math.cos(g)], [0, -1, 0]), K3); }
  else if (f >= b.potC[2] && f < b.potC[3]) { const u = prog(f, b.potC[2], b.potC[3]); pot(r, spinF(arc([foot[0] - 7, foot[1] + 1, 6], hat(b.potC[3]), 13, u), Math.PI * 3 * u, 0), K3); }
  else if (f >= b.potC[3] && f < b.fling[0]) { const l = prog(f, b.lift[0], b.lift[1]), w = f < b.bong + 6 ? 0.1 * Math.sin((f - b.bong) * 2.5) : 0, hd = add(n.j.crown ?? n.at(f, 'crown'), HAT), mh = add(n.j.mHandR ?? hd, [0, 0, 8.4]); pot(r, spinF(mixV(hd, mh, sm(l)), Math.PI + w, 0), K3); }
  else if (f >= b.fling[0] && f < b.fling[1]) { const u = prog(f, b.fling[0], b.fling[1]); pot(r, spinF(arc(add(n.at(b.fling[0], 'mHandR'), [0, 0, 8.4]), RIM, 22, u), Math.PI + u * 9, 0), K3 - 1.2 * u); }
  void step;
}
