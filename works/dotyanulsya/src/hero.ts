// Что делает живое тело поверх шага: дышит, моргает, смотрит, жмурится, удивляется.
import { add, clamp, mix, mixV, norm, sub, Springs, type V3 } from '../engine/all';
import type { Kin } from './kin';
const DEF = { reach: [0, 2.6, 0.9], strain: [0, 4, 0.9], lean: [0, 2.4, 0.9], yaw: [0, 4.2, 0.85], pitch: [0, 4.2, 0.85], roll: [0, 3.4, 0.8], gx: [0, 16, 1], gy: [0, 16, 1], mouth: [0.5, 7, 0.9], squint: [0, 9, 1], brow: [0.5, 6, 0.9], hx: [0, 4.4, 0.85], hy: [0, 4.4, 0.85], hz: [0, 4.4, 0.85], tail: [1, 2, 1], crouch: [0, 4, 0.8], bx: [0, 2, 0.95], bz: [0, 2, 0.95], curl: [0, 6, 0.9], shake: [0, 6, 1], fast: [1, 2, 1] } as const;
export type Ch = keyof typeof DEF;
export type Body = Springs<Ch>;
export const makeBody = (): Body => new Springs<Ch>(DEF);
/** swim — размах волны по телу, hz — её частота, tail — размах хвоста, breath — вдохов в секунду, rest — где поднятая лапа, когда не тянется. */
export interface Way { swim: number; hz: number; tail: number; breath: number; rest: V3 | null; floor: number }
export const WAYS: Record<string, Way> = {
  worm: { swim: 0, hz: 0, tail: 0, breath: 0, rest: null, floor: -99 },
  tetra: { swim: 0, hz: 0, tail: 3, breath: 0.3, rest: null, floor: -99 },
  liz: { swim: 0, hz: 0, tail: 3, breath: 0.6, rest: null, floor: -99 },
  cyno: { swim: 0, hz: 0, tail: 3, breath: 0.5, rest: null, floor: -99 },
  mouse: { swim: 0, hz: 0, tail: 5, breath: 1.5, rest: null, floor: -99 },
  lemur: { swim: 0, hz: 0, tail: 8, breath: 0.7, rest: null, floor: -99 },
  ape: { swim: 0, hz: 0, tail: 0, breath: 0.4, rest: null, floor: -99 },
  austr: { swim: 0, hz: 0, tail: 0, breath: 0.35, rest: null, floor: -99 },
  erect: { swim: 0, hz: 0, tail: 0, breath: 0.33, rest: null, floor: -99 },
  sapi: { swim: 0, hz: 0, tail: 0, breath: 0.26, rest: [44, -17, 92], floor: -99 },
};
const STARV: V3 = [0.62, 0, 0.78];
/** Поза, оживлённая каналами: b — что сейчас чувствует и делает, t — время, lid — моргание. */
export function alive(K: Kin, w: Way, b: Body, t: number, lid: number, ph: number, bph: number): Kin {
  const c = b.now, N = K.s.length - 1, k = K.k, sw = clamp(w.swim / 8), br = Math.sin(bph), sh = c.shake * Math.sin(t * 27);
  const drift: V3 = [Math.sin(t * 0.43) * 3 * sw + c.bx, Math.sin(t * 0.31) * 2 * sw, Math.sin(t * 0.7) * 3.5 * sw + c.bz], off = (u: number): V3 => {
    let v: V3 = [...drift]; const q = 1 - u; if (w.swim) { const a = w.swim * (0.12 + Math.pow(q, 1.4)) * Math.sin(ph - q * 4.4 + 0.9); v = add(add(v, K.side, a * 0.55), K.up, a * 0.6); }
    if (w.tail && u < 0.42) { const a = w.tail * c.tail * Math.pow(1 - u / 0.42, 1.6); v = add(v, [Math.sin(t * 0.9 + u * 5) * a * 0.35, Math.sin(t * 1.25 + u * 6) * a, Math.max(0, Math.sin(t * 0.7 + 1 + u * 5)) * a * 0.7]); }
    v = add(v, [5, 0, 5.5], c.lean * u * u); v = add(v, [2, 0, -15], c.crouch * u); v = add(v, K.side, sh * 5 * u * (1.3 - u) * 2.4); return v; };
  const s = K.s.map((p, i) => { const q = add(p, off(i / N), k); if (w.floor > -50 && q[2] < Math.min(p[2], w.floor)) q[2] = Math.min(p[2], w.floor); return q; }), r = K.r.map((v, i) => v * (1 + br * 0.026 * Math.exp(-(((i / N - 0.66) / 0.24) ** 2))));
  const limbs = K.limbs.map((l, i) => { const o = off(l.u / N); let end: V3 = [...l.end], dir = l.dir, spread = l.spread, curl = l.curl, aim = l.aim;
    const own = l.aim > 0.5 ? l.dir : norm(sub(l.end, K.s[Math.round(l.u)]));
    if (sw > 0) { end = add(end, o, k * sw); const f = Math.sin(t * (1.7 + i * 0.35) + i * 2.1) * 0.35 * sw; dir = norm(add(own, K.side, f)); aim = Math.max(l.aim, l.fin > 2 ? 0.8 * sw : 0); spread = l.spread * (1 + Math.sin(t * 1.3 + i) * 0.08 * sw); }
    if (i === 0) { const g = c.reach, st = c.strain, e = add(l.end, STARV, (Math.sin(t * 1.9) * 2.6 + 1) * st * g * k); let q = w.rest ? mixV(w.rest, e, g) : e; if (w.rest) q = add(q, [0, -6, 6], Math.sin(clamp(g) * 3.14) * k); end = add(q, o, k * mix(0.7 * g, 1, sw)); if (g < 0.98 && w.rest && l.fin < 2) { dir = norm(mixV([0.9, 0.15, -0.35], own, clamp(g * 1.3))); aim = Math.max(l.aim, clamp(1.6 - g * 1.6) * 0.9); } spread = l.spread * mix(0.65, 1 + 0.12 * Math.sin(t * 1.9) * st, g); curl = l.curl + (1 - g) * 0.22 + c.curl; }
    if (i === 1) end = add(add(end, [c.hx, c.hy, c.hz], k), o, (1 - sw) * clamp(Math.hypot(c.hx, c.hz) / 20) * k);
    if (w.floor > 0 && end[2] < 2.5) end[2] = Math.min(l.end[2], 2.5); return { ...l, end, dir, spread, curl, aim }; });
  const h = K.head, m = clamp(c.mouth, 0, 1.6);
  return { ...K, s, r, limbs, head: { ...h, yaw: h.yaw + c.yaw + Math.sin(t * 0.53) * 0.03, pitch: h.pitch + c.pitch + br * 0.012, roll: h.roll + c.roll + sh * 0.35 + Math.sin(t * 0.37 + 1) * 0.03, gaze: [clamp(h.gaze[0] + c.gx, -0.36, 0.36), clamp(h.gaze[1] + c.gy, -0.34, 0.34)], mouth: h.mouth * m * 1.25, lid: clamp(Math.max(lid, c.squint), 0, 1), brow: h.brow + c.brow - 0.5 }, dors: K.dors.map(([u, L, q], i): [number, number, number] => [u, L * (1 + Math.sin(t * 1.4 + i) * 0.05), q]), tail: [K.tail[0], norm(add(K.tail[1], K.side, Math.sin(ph - 5.2) * 0.45 * sw)), K.tail[2]] };
}
/** Занятие: u идёт от 0 до 1, цели ставятся каналам, дальше тело доезжает само. */
export interface Act { n: string; d: number; f(u: number, c: Record<Ch, number>, t: number): void }
const bump = (u: number, a: number, b: number) => clamp((u - a) / 0.12) * clamp((b - u) / 0.12);
/** Лицо и мелочи поверх шага: куда смотрит, что чувствует. */
export const ACT: Record<string, Act> = {
  viewer: { n: 'смотрит на гостя', d: 2.6, f: (u, c) => { const g = bump(u, 0.05, 0.95); c.yaw = 0.52 * g; c.pitch = -0.24 * g; c.gx = 0.2 * g; c.gy = -0.22 * g; c.mouth = 0.6 + 0.4 * g; c.roll = 0.14 * g; } },
  munch: { n: 'жуёт', d: 2, f: (_u, c, t) => { c.pitch = -0.2 + Math.sin(t * 14) * 0.12; c.gy = -0.3; c.squint = 0.25; } },
  peek: { n: 'выглядывает', d: 2, f: (u, c, t) => { c.gy = 0.3; c.gx = -0.3 * Math.sin(t * 1.4 + 1); c.yaw = 0.5; c.pitch = 0.2; c.brow = 1.4; c.squint = u < 0.12 ? 0.6 : 0; } },
  chase: { n: 'гонится', d: 2, f: (u, c) => { c.mouth = u > 0.95 ? 0 : 0.3 + 1.3 * clamp((u - 0.25) / 0.5); c.brow = 1.4; c.gx = 0.16; c.gy = 0; } },
  gulp: { n: 'глотает', d: 2, f: (u, c) => { c.mouth = u < 0.42 ? 0.35 : u < 0.6 ? 0 : 0.9; c.squint = u < 0.5 ? 0.35 : 0; c.brow = 1.2; } },
  breathe: { n: 'вдыхает', d: 2, f: (u, c) => { c.mouth = u > 0.62 ? 1.5 : 0.4; c.brow = 1.2; } },
  poke: { n: 'тычет носом', d: 2.6, f: (u, c, t) => { if (u < 0.34) { const g = E(clamp(u / 0.26)); c.bx = 20 * g; c.crouch = 0.9 * g; c.pitch = -0.25 * g; c.gy = -0.25; c.mouth = 0.4; } else if (u < 0.62) { c.bx = -9; c.pitch = 0.1; c.lean = 0.6; c.brow = 1.7; c.gy = -0.32; c.mouth = 1.4; } else { c.bx = 4; c.roll = 0.28; c.pitch = -0.12; c.gy = -0.3; c.mouth = 0.5; c.brow = 1.2; } void t; } },
  hunt: { n: 'целится', d: 2, f: (_u, c) => { c.pitch = 0.2; c.gy = 0.28; c.gx = 0.1; c.mouth = 0.7; c.brow = 1.1; } },
  bite: { n: 'вцепилась', d: 2, f: (u, c) => { void u; c.mouth = 0.45; c.brow = 1.7; c.gy = -0.25; } },
  land: { n: 'удивлена', d: 2, f: (u, c) => { c.brow = 1.5; c.mouth = 0.9; c.gy = 0.3; c.pitch = 0.1; c.crouch = u < 0.2 ? 0.5 : 0; } },
  dig: { n: 'роет', d: 3, f: (_u, c) => { c.squint = 0.4; c.mouth = 0.2; c.gy = -0.3; c.tail = 2; } },
  shake: { n: 'отряхивается', d: 1.5, f: (u, c) => { c.crouch = u < 0.12 ? 0.5 : 0.1; c.shake = u > 0.12 && u < 0.75 ? 1 : 0; c.squint = u > 0.1 && u < 0.78 ? 0.9 : 0; c.mouth = 0.1; } },
  around: { n: 'осматривается', d: 2, f: (u, c) => { c.yaw = Math.sin(u * 6.28) * 0.5; c.gx = Math.sin(u * 6.28 + 0.6) * 0.3; c.brow = 1.3; c.pitch = 0.08; } },
  watch: { n: 'следит из норы', d: 3, f: (_u, c, t) => { c.gy = 0.24; c.gx = Math.sin(t * 0.8) * 0.12; c.pitch = 0.1; c.brow = 1.2; } },
  nibble: { n: 'грызёт', d: 3, f: (u, c, t) => { if (u <= 0) { c.pitch = -0.1; c.gy = -0.3; return; } c.mouth = 0.5 + 0.7 * Math.max(0, Math.sin(t * 17)); c.pitch = Math.sin(t * 17) * 0.02; c.squint = 0.3 + 0.3 * Math.sin(t * 1.7); c.gx = 0.14; c.gy = -0.05; } },
  leap: { n: 'прыгает', d: 3, f: (u, c) => { c.brow = u > 0 && u < 1 ? 1.6 : 0.9; c.mouth = u > 0 && u < 1 ? 1.3 : 0.6; } },
  butterfly: { n: 'бабочка на носу', d: 4.2, f: (u, c) => { if (u < 0.35) { c.yaw = 0.35 - u; c.pitch = 0.15; c.gx = 0.2; c.gy = 0.1; } else if (u < 0.8) { c.yaw = 0.35; c.pitch = 0.04; c.gx = 0.26; c.gy = -0.12; c.mouth = 0.2; c.brow = 1.4; } else { c.pitch = 0.3; c.mouth = 1; c.gy = 0.3; } } },
  pull: { n: 'трясёт', d: 3.6, f: (u, c) => { if (u < 0.56) { c.pitch = 0.26; c.gy = 0.3; c.gx = 0.1; c.mouth = 0.9; c.brow = 1.1; } else if (u < 0.7) { c.squint = 1; c.crouch = 0.6; c.pitch = -0.25; c.mouth = 0.2; } else { c.gy = -0.3; c.pitch = -0.2; c.brow = 1.5; c.mouth = 0.8; } } },
  proud: { n: 'доволен', d: 2.7, f: (_u, c) => { c.mouth = 1; c.brow = 1; c.pitch = 0.05; } },
  knap: { n: 'бьёт камнем', d: 4.4, f: (u, c) => { if (u < 0.72) { c.pitch = -0.28; c.gy = -0.34; c.gx = 0.1; c.mouth = 0.4; } else { c.brow = 1.8; c.mouth = 1.5; c.gy = -0.3; c.gx = 0.2; c.pitch = -0.1; c.bx = -5; } } },
  warm: { n: 'греется', d: 4.2, f: (u, c) => { if (u < 0.5) { c.pitch = -0.24; c.gy = -0.25; c.mouth = 0.4; } else { const g = clamp((u - 0.6) / 0.12); c.pitch = 0.05 * g; c.yaw = 0.35 * g; c.gx = 0.1; c.mouth = 1.2; c.brow = 1.2; } } },
};
const E = (u: number) => u * u * (3 - 2 * u);
