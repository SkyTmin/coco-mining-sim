// Свет и искры фокусов Мурлена. Сами вещи — тела (kit.ts), здесь только то, чего не потрогать: искры палочки, дым,
// лунный свет второй формы, прожектор, бегущие ракушки рампы, волна по занавесу, блик монокля.
import { clamp, H, project, W } from '../engine/all';
import { ellFill, fillPoly, flare, hash, K, oval, progress, star, TAU, type FxInput, type Pen, type XY } from '../engine/pen';
import { beats } from './poses';
import { EYE, LUNA, ROUND, SHELLS } from './world';
let clock = 0;

const gold = ['#8a4a10', '#e89a1c', '#ffd95e', '#fff8d0'], dust = ['#5668e0', '#a4bcff', '#eaf2ff', '#ffe9a0'], smoke = ['#4a3f7a', '#7466ac', '#a99cdc', '#e2dcff'], party = ['#ff4e62', '#ffc93a', '#2fc486', '#4c80ff', '#b468f0', '#ff8a3c'];
const F2 = new Set(['road-fly', 'idle-f2', 'happy-f2', 'trick-f2', 'trick_b-f2']), at = (f: FxInput, n: string, fr?: number): XY => (fr === undefined ? f.points[n] : f.pointAt(fr / 24, n)) ?? f.feet, mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], ease = (k: number) => k * k * (3 - 2 * k);
/** Свет всей сцены стоит на месте, даже когда герой ушёл вглубь. */
const whole = (p: Pen, fn: () => void) => { const v = p.view, h = p.hide; p.view = [1, 0, 0]; p.hide = undefined; fn(); p.view = v; p.hide = h; };
const soft = (p: Pen, fn: () => void) => { p.soft = true; fn(); p.soft = false; };
/** Сияние: много тонких ступеней, края не видно. */
const glow = (p: Pen, c: XY, rx: number, ry: number, col: string, a: number) => soft(p, () => { const n = clamp(Math.round(rx * 0.55), 5, 22); for (let i = 0; i < n; i++) { const k = 1 - i / n; ellFill(p, c, rx * k, ry * k, col, (a * 1.5 * (1.25 - k)) / n); } });
function spark(p: Pen, [x, y]: XY, s: number, a = 1, P = gold): void { if (a <= 0 || s <= 0.3) return; p.col(P[1], a); star(p, x, y, s, 4, Math.PI / 4); p.col(P[2], a); star(p, x, y, s * 0.6, 4, Math.PI / 4); flare(p, x, y, s, P[3], a); }
function star5(p: Pen, [x, y]: XY, r: number, rot: number, fill: string, rim: string, a = 1): void { const pts = (R: number) => Array.from({ length: 10 }, (_, k) => { const g = rot + (k / 10) * TAU - Math.PI / 2, q = k % 2 ? R * 0.45 : R; return [x + Math.cos(g) * q, y + Math.sin(g) * q]; }).flat(); p.col(rim, a); fillPoly(p, pts(r * 1.35)); p.col(fill, a); fillPoly(p, pts(r)); }
/** Клуб дыма: одна кудрявая туча из мелких завитков со светлой макушкой; тает дырами, а не блёкнет. */
function puff(p: Pen, c: XY, age: number, life: number, size: number, seed: number, P = smoke): void {
  if (age < 0 || age > life) return; const k = age / life, grow = 1 - (1 - Math.min(1, k * 1.7)) ** 3, n = Math.round(16 + size * 1.5);
  const B = Array.from({ length: n }, (_, i) => { const g = i * 2.4 + hash(i, seed), q = Math.sqrt((i + 0.5) / n), d = size * (0.3 + 0.85 * grow) * q, die = 0.42 + 0.5 * hash(i, seed, 4), r = size * (0.26 + 0.2 * hash(i, seed, 2)) * (1.12 - 0.35 * q) * Math.min(1, 0.35 + grow) * (1 - progress(k, die, die + 0.2)); return { x: c[0] + Math.cos(g + k * 0.5) * d, y: c[1] + Math.sin(g + k * 0.5) * d * 0.66 - k * size * 0.35 * (0.6 + hash(i, seed, 3)), r }; }).filter((b) => b.r > 0.5).sort((a, b) => b.y - a.y);
  for (const b of B) ellFill(p, [b.x, b.y], b.r + 0.6, b.r + 0.6, P[0], 1);
  for (const b of B) { ellFill(p, [b.x, b.y], b.r, b.r, P[1], 1); const top = b.y < c[1] - k * size * 0.3 + size * 0.15; ellFill(p, [b.x - b.r * 0.16, b.y - b.r * 0.2], b.r * 0.78, b.r * 0.74, P[2], top ? 1 : 0.5); if (top) ellFill(p, [b.x - b.r * 0.26, b.y - b.r * 0.34], b.r * 0.46, b.r * 0.4, P[3], b.y < c[1] - k * size * 0.3 - size * 0.2 ? 1 : 0.5); }
}
function burst(p: Pen, c: XY, age: number, life: number, n: number, reach: number, P: string[], seed: number): void {
  if (age < 0 || age > life) return; const k = age / life, a = 1 - progress(age, life * 0.55, life); if (k < 0.45) glow(p, c, reach * (0.3 + k), reach * (0.3 + k) * 0.85, P[2], 0.7 * (1 - k / 0.45)); oval(p, c, reach * ease(Math.min(1, k * 1.3)), reach * ease(Math.min(1, k * 1.3)) * 0.8, P[2], a);
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU + hash(i, seed) * 0.4, d = reach * (1 - (1 - k) ** 2.4) * (0.55 + 0.6 * hash(i, seed, 1)), q: XY = [c[0] + Math.cos(g) * d, c[1] + Math.sin(g) * d * 0.85 + k * k * 9]; if (i % 3 === 0) star5(p, q, 2.6 * (1 - k * 0.55), g + k * 5, P[2], P[0], a); else spark(p, q, 2.4 * (1 - k * 0.5), a, P); }
}
/** Конфетти: бумажки кувыркаются, пока падают. */
function confetti(f: FxInput, c: XY, age: number, life: number, n: number, seed: number): void { if (age < 0 || age > life) return; const k = age / life; for (let i = 0; i < n; i++) { const vx = (hash(i, seed) - 0.5) * 150, up = 52 + 48 * hash(i, seed, 1), s = 1 - Math.exp(-k * 3.4), x = c[0] + vx * s + Math.sin(age * 0.24 + i) * 2.5, y = c[1] - up * s + 104 * k * k + 6 * k, turn = Math.abs(Math.sin(age * 0.45 + i * 1.7)); if (k > 0.75 + 0.25 * hash(i, seed, 2)) continue; f.above.col(party[i % 6]); f.above.rect(x, y, 0.6 + turn * 1.6, i % 2 ? 1 : 1.6); } }
/** Темнота ложится на шатёр, но луна сквозь неё светит. */
function veil(b: Pen, c: string, a: number): void { const m = b.mask; b.mask = (i) => Math.hypot((i % W) - LUNA.x, Math.floor(i / W) - LUNA.y) > LUNA.r + 0.5; soft(b, () => { b.col(c, a); b.rect(0, 0, W / K, H / K); }); b.mask = m; }
/** Ночь второй формы: сцена гаснет, луна разгорается, луч ложится на доски. */
function night(f: FxInput, k: number): void { whole(f.backdrop, () => dusk(f.backdrop, f.feet, k, clock)); }
/** Та же ночь отдельно от героя: на полной силе она ходит кругом вместе с шатром, и запись её не повторяет. */
export function dusk(b: Pen, feet: XY, k: number, T: number): void {
  if (k <= 0) return; const w = TAU / ROUND, L: XY = [LUNA.x / K, LUNA.y / K], r = LUNA.r / K;
  veil(b, '#070a34', 0.56 * k); { const m = b.mask; b.mask = (i) => Math.hypot((i % W) - LUNA.x, Math.floor(i / W) - LUNA.y) > LUNA.r + 0.5; glow(b, L, r * 1.6, r * 1.5, '#6f8cff', 0.6 * k); b.mask = m; } soft(b, () => ellFill(b, L, r, r, '#dfe9ff', 0.22 * k)); oval(b, L, r + 2.5 + Math.sin(T * w * 2) * 0.6, r + 2.5, '#a8beff', 0.75 * k); oval(b, L, r + 5.5, r + 5.5, '#5a72dc', 0.5 * k);
  for (let i = 0; i < 16; i++) { const g = hash(i, 61) * TAU, q = 0.55 + 0.4 * hash(i, 67), x = (EYE.x + Math.cos(g) * EYE.rx * q) / K, y = (EYE.y + Math.sin(g) * EYE.ry * q) / K, tw = Math.sin(T * w * (2 + (i % 2)) + i * 1.7); if (Math.hypot(x - L[0], y - L[1]) > r + 2 && tw > 0) spark(b, [x, y], 0.8 + tw * 1.3, k, dust); }
  soft(b, () => { b.col('#8aa4ff', 0.11 * k); fillPoly(b, [L[0] - 26, L[1] + 18, L[0] + 26, L[1] + 18, feet[0] + 50, feet[1] + 6, feet[0] - 50, feet[1] + 6]); b.col('#b8c8ff', 0.08 * k); fillPoly(b, [L[0] - 15, L[1] + 18, L[0] + 15, L[1] + 18, feet[0] + 32, feet[1] + 4, feet[0] - 32, feet[1] + 4]); }); soft(b, () => ellFill(b, [feet[0], feet[1]], 50, 9, '#7f98ff', 0.2 * k));
}
/** Звёздная пыль с подола и искра на палочке. */
function ambient(f: FxInput, k: number): void {
  if (k <= 0) return; if (f.points.wandTip && f.points.wandTip !== f.points.handL) spark(f.above, at(f, 'wandTip'), 2.4 + 1.6 * Math.sin(f.t * 9), k, dust);
  for (const [n, m] of [['capeL', 0], ['capeR', 1], ['capeHem', 2]] as const) { const h = f.points[n]; if (!h) continue; for (let i = 0; i < 4; i++) { const age = (f.t + i * 0.31 + m * 0.13) % 1.24, a = k * (1 - age / 1.24), x = h[0] + (hash(i, m, 7) - 0.5) * 12 + Math.sin(age * 5 + i) * 1.6, y = h[1] - 2 + age * 13; if (y > f.feet[1] + 5) continue; if (i % 2) spark(f.under, [x, y], 1.3, a, dust); else { f.under.col(dust[2], a); f.under.rect(x, y, 0.5, 0.5); } } }
}
function shells(f: FxInput, fr: number, a: number, b: number): void { if (fr < a || fr > b) return; whole(f.backdrop, () => SHELLS.forEach((c, i) => { if ((Math.floor((fr - a) / 3) + (i >> 1)) % 3 === 0) { const q = project([c[0], c[1], 3]), s = q[3] / 1.9; glow(f.backdrop, [q[0] / K, q[1] / K - 2 * s], 11 * s, 8 * s, '#ffe48a', 0.95); ellFill(f.backdrop, [q[0] / K, q[1] / K + s], 3 * s, 2.2 * s, '#ffffff', 1); } })); }
function ripple(f: FxInput, fr: number, a: number, b: number): void { if (fr < a || fr > b) return; const k = (fr - a) / (b - a), v = Math.sin(k * Math.PI); whole(f.backdrop, () => soft(f.backdrop, () => { for (const s of [-1, 1]) for (let n = 0; n < 3; n++) { const u = ((k * 1.7 + n / 3) % 1) * 74; f.backdrop.col(n % 2 ? '#5a0620' : '#ff8a72', 0.26 * v); for (let y = 78; y < 101; y++) f.backdrop.rect(f.w / 2 + s * (u + Math.sin(y * 0.16) * 2.4), y, 2.4, 1); } })); }
/** Прожектор ищет и находит. */
function spot(f: FxInput, k: number, x: number, wide = 34): void { if (k <= 0) return; const b = f.backdrop, V = b.view; x = x * V[0] + V[1]; const y = f.feet[1] * V[0] + V[2]; wide *= V[0]; whole(b, () => { veil(b, '#0c0424', 0.6 * k); soft(b, () => { b.col('#ffe8b0', 0.13 * k); fillPoly(b, [f.w + 6, -6, f.w - 14, -6, x - wide, y, x + wide, y]); b.col('#fff4d4', 0.1 * k); fillPoly(b, [f.w + 2, -6, f.w - 8, -6, x - wide * 0.6, y, x + wide * 0.6, y]); ellFill(b, [x, y], wide, wide * 0.2, '#ffe8a8', 0.42 * k); ellFill(b, [x, y], wide * 0.65, wide * 0.13, '#fff6d8', 0.4 * k); }); }); }
/** Вихрь звёзд вокруг него: сжимается и ускоряется. */
function whirl(f: FxInput, k: number, turn: number): void { const c = at(f, 'chest'); for (let i = 0; i < 18; i++) { const g = i * 0.7 + turn, h = i / 18, r = 42 - 16 * k - 12 * Math.abs(h - 0.5), q: XY = [c[0] + Math.cos(g) * r, c[1] + 34 - h * 84 + Math.sin(g) * 7]; for (let n = 0; n < 3; n++) { const e = g - n * 0.16, w: XY = [c[0] + Math.cos(e) * r, c[1] + 34 - h * 84 + Math.sin(e) * 7]; if (n) { (Math.sin(e) > 0 ? f.above : f.under).col(dust[2 - n + 1 > 2 ? 2 : 2 - n], k); (Math.sin(e) > 0 ? f.above : f.under).rect(w[0], w[1], 1, 0.5); } } spark(Math.sin(g) > 0 ? f.above : f.under, q, 1.6 + 1.6 * k, k, dust); } }

function doves(f: FxInput, fr: number): void {
  const b = beats.trick; for (const t of [36, 44]) burst(f.above, at(f, 'wandTip', t), fr - t, 10, 7, 11, gold, t); const open = at(f, 'hatOpening');
  if (fr >= b.tap2 && fr < b.landHat) { const k = progress(fr, b.tap2, b.tap2 + 8) * (1 - progress(fr, b.landHat - 6, b.landHat)); glow(f.above, [open[0], open[1] + 0.5], 8, 3.4, '#ffd36a', 0.6 * k * (0.8 + 0.2 * Math.sin(fr))); for (let i = 0; i < 4; i++) { const a = (fr * 0.045 + i * 0.27) % 1; spark(f.above, [open[0] + (hash(i, 3) - 0.5) * 14 + Math.sin(a * 6 + i) * 2, open[1] - a * 26], 1.7 * (1 - a), k); } }
  burst(f.above, at(f, 'wandTip', b.burst), fr - b.burst, 16, 16, 34, gold, 5); puff(f.above, at(f, 'wandTip', b.burst), fr - b.burst + 1, 13, 11, 6); confetti(f, at(f, 'wandTip', b.burst), fr - b.burst, 46, 40, 8); shells(f, fr, b.burst, b.burst + 34);
  for (let i = 0; i < 3; i++) { const g = fr - b.flyEnd - 5 - i * 2; if (g >= 0 && g < 7) spark(f.above, [open[0] + (i - 1) * 3, open[1] - 3 - g], 3 - g * 0.3, 1 - g / 7); } burst(f.above, at(f, 'hatTop', b.popDove), fr - b.popDove, 10, 7, 13, gold, 3);
}
function door(f: FxInput, fr: number): void {
  const b = beats.trick_b, near = at(f, 'handR'), far = at(f, 'handL'); if (fr >= 6 && fr < 14) spark(f.above, [near[0] + 2, near[1] - 8], 4 * (1 - (fr - 6) / 8), 1); if (fr >= b.throwUp - 4 && fr < b.throwUp + 3) spark(f.above, [far[0], far[1] - 9], 4, 1);
  const D = f.points.door, G = f.points.doorAt; if (!D || !G) return; const w = 36;
  if (fr >= b.cardLand && fr < b.cardLand + 9) { const a = fr - b.cardLand; for (const s of [-1, 1]) spark(f.above, [G[0] + s * (3 + a * 2.4), G[1] - 1 - a * 0.7], 2.4 * (1 - a / 9), 1); }
  if (fr >= b.cardLand && fr < b.growEnd + 6) { const k = progress(fr, b.cardLand, b.growEnd); glow(f.backdrop, [G[0], G[1] - 50 * k], 26 + 34 * k, 20 + 50 * k, '#ffcf5a', 0.6 * (1 - progress(fr, b.growEnd, b.growEnd + 6))); for (let i = 0; i < 9; i++) { const a = ((fr - b.cardLand) * 0.09 + i / 9) % 1; spark(f.above, [G[0] + (hash(i, 11) - 0.5) * (18 + 66 * k), G[1] - a * (20 + 100 * k)], 2 * (1 - a), 1); } } shells(f, fr, b.growEnd, b.growEnd + 24);
  // лист идёт кругами там, где он входит и выходит
  for (const [t, s] of [[90, 1], [114, 1.1]] as const) for (let n = 0; n < 4; n++) { const a = fr - t - n * 2.6; if (a < 0 || a > 11) continue; const k = a / 11, c: XY = [G[0], G[1] - 58]; oval(f.above, c, Math.min(w, 5 + 32 * k * s), Math.min(54, 7 + 50 * k * s), n % 2 ? '#ffffff' : '#ffb92e', 1 - k); }
  if (fr >= b.flipStart && fr < b.flipEnd) for (let i = 0; i < 7; i++) { const g = fr * 0.35 + (i * TAU) / 7; spark(Math.sin(g) > 0 ? f.above : f.backdrop, [G[0] + Math.cos(g) * 42, G[1] - 56 + (i - 3) * 14], 2, 1); }
  puff(f.above, [G[0], G[1] - 4], fr - b.cardBack, 9, 9, 12); burst(f.above, [at(f, 'handR', b.caught - 1)[0], at(f, 'handR', b.caught - 1)[1] - 6], fr - b.caught, 10, 8, 13, gold, 4); if (fr >= b.caught && fr < b.caught + 8) spark(f.above, at(f, 'wandTip'), 5 * (1 - (fr - b.caught) / 8), 1);
}
function levitation(f: FxInput, fr: number): void {
  const b = beats['trick-f2']; if (fr >= b.liftStart && fr < b.land + 6) { const k = progress(fr, b.liftStart, b.liftStart + 10) * (1 - progress(fr, b.land - 4, b.land + 6)); glow(f.under, [f.feet[0], f.feet[1]], 44, 10, '#8fa8ff', 0.65 * k); for (let n = 0; n < 3; n++) { const a = ((fr - b.liftStart) / 26 + n / 3) % 1; oval(f.under, [f.feet[0], f.feet[1]], 16 + 34 * a, (16 + 34 * a) * 0.2, dust[1], k * (1 - a)); } for (let i = 0; i < 14; i++) { const a = ((fr + i * 7) % 34) / 34, g = i * 2.4; spark(Math.sin(g) > 0 ? f.above : f.under, [f.feet[0] + Math.cos(g) * (30 + 9 * hash(i, 2)), f.feet[1] + Math.sin(g) * 6 - a * 46], 1.8 * (1 - a), k, dust); } }
  burst(f.above, [at(f, 'handR', b.deck)[0], at(f, 'handR', b.deck)[1] - 6], fr - b.deck, 10, 9, 15, dust, 9); if (fr >= b.land && fr < b.land + 10) for (const s of [-1, 1]) puff(f.under, [f.feet[0] + s * 14, f.feet[1] - 1], fr - b.land, 9, 5, 3 + s, ['#26307a', '#5a70d0', '#9cb2ff', '#e4ecff']);
}
function vanish(f: FxInput, fr: number): void {
  const b = beats['trick_b-f2'], blue = ['#26307a', '#5a70d0', '#9cb2ff', '#e8f0ff']; if (fr >= 12 && fr < b.vanish) { const k = progress(fr, 12, b.vanish); whirl(f, 0.25 + 0.75 * k, fr * (0.22 + 0.2 * k)); } const c = at(f, 'chest', b.vanish - 1);
  puff(f.above, [c[0], c[1] + 12], fr - b.vanish + 2, 18, 27, 4, blue); burst(f.above, c, fr - b.vanish, 18, 24, 58, dust, 11); ripple(f, fr, b.vanish + 6, b.emergeStart); if (fr >= b.vanish && fr < b.emergeStart) spot(f, 0.55 * progress(fr, b.vanish + 6, b.wobble) * (1 - progress(fr, b.emergeStart - 4, b.emergeStart)), f.feet[0]); if (fr >= b.vanish + 7 && fr < b.vanish + 15) for (const s of [-1, 1]) puff(f.under, [f.feet[0] + s * 13, f.feet[1]], fr - b.vanish - 7, 8, 5, 5 + s, blue);
  const o = f.points.freeHat; if (o && fr >= b.wobble && fr < 98) { const k = progress(fr, b.wobble, b.wobble + 8) * (1 - progress(fr, 92, 98)); glow(f.above, [o[0], o[1] - 1], 15, 6, '#b4c8ff', 0.7 * k * (0.75 + 0.25 * Math.sin(fr * 0.9))); for (let i = 0; i < 7; i++) { const a = (fr * 0.05 + i / 7) % 1; spark(f.above, [o[0] + (hash(i, 9) - 0.5) * 20, o[1] - a * 34], 2 * (1 - a), k, dust); } }
  burst(f.above, [f.feet[0], f.feet[1] - 40], fr - 91, 14, 16, 42, dust, 21); confetti(f, [f.feet[0], f.feet[1] - 50], fr - 93, 48, 34, 14); for (const [t, x] of [[104, 1], [110, 0]] as const) if (fr >= t && fr < t + 9) { if (x) for (const s of [-1, 1]) puff(f.under, [f.feet[0] + s * 14, f.feet[1]], fr - t, 8, 5, 8 + s, blue); else { const h = at(f, 'hatTop'); spark(f.above, [h[0], h[1] - 2], 5 * (1 - (fr - t) / 9), 1, dust); spark(f.above, at(f, 'wandTip'), 6 * (1 - (fr - t) / 9), 1, dust); } } shells(f, fr, 104, 134);
}
function phase(f: FxInput, fr: number): void {
  const b = beats.phase; night(f, progress(fr, 8, 26)); if (fr >= 6 && fr < b.flash + 3) whirl(f, progress(fr, 4, b.flash), fr * 0.34); const a = fr - b.flash, c = at(f, 'chest', b.flash);
  if (a >= -3 && a < 9) { const k = 1 - Math.abs(a) / 9; glow(f.backdrop, c, 70, 74, '#c8d6ff', 0.75 * k); for (let i = 0; i < 12; i++) { const g = (i / 12) * TAU + 0.13, r0 = 42 + a * 3, r1 = 60 + a * 5 + (i % 2) * 14; f.backdrop.col(i % 2 ? '#eef4ff' : '#9cb4ff', k); fillPoly(f.backdrop, [c[0] + Math.cos(g - 0.05) * r0, c[1] + Math.sin(g - 0.05) * r0, c[0] + Math.cos(g + 0.05) * r0, c[1] + Math.sin(g + 0.05) * r0, c[0] + Math.cos(g) * r1, c[1] + Math.sin(g) * r1]); } } burst(f.above, c, a, 18, 22, 60, dust, 13); ambient(f, progress(fr, b.flash, b.flash + 8));
}
function calm(f: FxInput, fr: number): void {
  const c = beats.calm.clap, k = fr - c, p = mix(at(f, 'handL', c), at(f, 'handR', c), 0.5); night(f, 1 - progress(fr, c, c + 9)); ambient(f, 1 - progress(fr, c - 2, c + 6)); if (fr >= 5 && fr < c) { const u = progress(fr, 5, c), q = mix(at(f, 'handL'), at(f, 'handR'), 0.5); glow(f.above, q, 4 + 6 * u, 4 + 6 * u, '#cddaff', 0.8 * u); for (let i = 0; i < 16; i++) { const a = (u * 2 + i / 16) % 1, g = i * 2.4, r = 58 * (1 - ease(a)); spark(f.above, [q[0] + Math.cos(g) * r, q[1] + Math.sin(g) * r * 0.9], 1 + a * 1.4, u, dust); } }
  burst(f.above, p, k, 15, 16, 44, gold, 6); puff(f.above, p, k, 10, 8, 4); if (fr >= beats.calm.hatDown + 4 && fr < beats.calm.hatDown + 12) for (const s of [-1, 1]) { const h = at(f, 'crown'); puff(f.above, [h[0] + s * 13, h[1] - 1], fr - beats.calm.hatDown - 4, 7, 3, 7 + s, ['#6a4a2c', '#b88a4c', '#ecc886', '#fff0cc']); }
}
function show(f: FxInput, fr: number): void {
  const b = beats.show, x = f.feet[0], y = f.feet[1], drum = progress(fr, b.stallStart - 6, b.stallStart + 8) * (1 - progress(fr, b.burst, b.burst + 18)); spot(f, drum, x); if (fr < b.hatLand) ellFill(f.under, [x, y], 6 + (12 * fr) / b.hatLand, 1.5 + (2.4 * fr) / b.hatLand, '#2a0a24', 0.6); for (const t of [b.hatLand, 25]) for (const s of [-1, 1]) puff(f.under, [x + s * 14, y], fr - t, 9, t === 25 ? 3 : 6, t + s, ['#6a4a2c', '#b88a4c', '#ecc886', '#fff0cc']);
  const o = f.points.freeHat; if (o && fr >= 40 && fr < 74) { const k = progress(fr, 40, 58) * (1 - progress(fr, 66, 74)); glow(f.above, [o[0], o[1] - 1], 16, 7, '#ffdf84', 0.8 * k); for (let i = 0; i < 8; i++) { const a = (fr * 0.06 + i / 8) % 1; spark(f.above, [o[0] + (hash(i, 4) - 0.5) * 22, o[1] - a * 30], 2.2 * (1 - a), k); } } burst(f.above, [x, y - 34], fr - b.burst, 18, 26, 64, gold, 15); confetti(f, [x, y - 40], fr - b.burst, 60, 64, 17); shells(f, fr, b.burst, b.burst + 46);
  for (const s of [-1, 1]) puff(f.under, [x + s * 14, y], fr - 80, 9, 5, 40 + s, ['#6a4a2c', '#b88a4c', '#ecc886', '#fff0cc']); if (fr >= b.hatOn && fr < b.hatOn + 9) { const h = at(f, 'hatTop'); spark(f.above, [h[0], h[1] - 2], 5 * (1 - (fr - b.hatOn) / 9), 1); } if (fr >= 80 && fr < 88) spark(f.above, at(f, 'wandTip'), 6 * (1 - (fr - 80) / 8), 1);
}
/** Пыль из-под лап там, где приземлился. */
export function landing(p: Pen, c: XY, age: number, size: number, blue: boolean): void { const v = p.view; p.view = [1, 0, 0]; puff(p, c, age, 9, size, Math.round(c[0]), blue ? ['#26307a', '#5a70d0', '#9cb2ff', '#e8f0ff'] : ['#6a4a2c', '#b88a4c', '#ecc886', '#fff0cc']); p.view = v; }
/** Из удирающего цилиндра сыплются искры. */
function trail(f: FxInput): void { const o = f.points.freeHat; if (!o) return; const fr = f.t * 24; glow(f.above, [o[0], o[1] - 1], 13, 5, '#b4c8ff', 0.5); for (let i = 0; i < 7; i++) { const a = (fr * 0.05 + i / 7) % 1; spark(f.above, [o[0] + (hash(i, 9) - 0.5) * 20, o[1] - a * 30], 2 * (1 - a), 1, dust); } }
/** T — время круга шатра, tag — что за сцена на дороге. */
export function magic(f: FxInput, T: number, tag?: string): void {
  clock = T;
  const fr = f.t * 24, a = f.anim; if (F2.has(a)) { night(f, 1); ambient(f, 1); } if (tag === 'цилиндр') { night(f, 1); trail(f); }
  if (tag === 'зовёт') { if (fr > 8 && fr < 44) for (let i = 0; i < 4; i++) spark(f.above, at(f, 'wandTip', Math.max(0, fr - i * 1.4)), 3 - i * 0.6, 1 - i * 0.2); burst(f.above, at(f, 'wandTip', 14), fr - 14, 12, 9, 16, gold, 2); } if (tag === 'соскок') { burst(f.above, at(f, 'chest', 26), fr - 25, 16, 18, 44, gold, 9); confetti(f, at(f, 'chest', 26), fr - 25, 46, 34, 6); shells(f, fr, 24, 44); }
  if (a === 'idle' || a === 'look') { const g = a === 'idle' ? (f.t % 3) * 24 - 30 : fr - 20; if (g >= 0 && g < 8) { const m = at(f, 'monocle'); spark(f.above, [m[0] - 3, m[1] - 5], 4.2 * Math.sin((g / 8) * Math.PI), 1); } }
  if (a === 'fidget_a') { for (let i = 1; i < 5; i++) if (fr > 7 && fr < 32) spark(f.above, at(f, 'wandTip', Math.max(0, fr - i * 1.2)), 2.6 - i * 0.45, 1 - i * 0.18); burst(f.above, at(f, 'wandTip', 32), fr - 32, 12, 9, 15, gold, 2); }
  if (a === 'fidget_b') { const h = at(f, 'handR'); for (const t of [12, 36]) burst(f.above, [h[0] + 1, h[1] - 8], fr - t, 9, 7, 12, gold, t); }
  if (a === 'happy') { for (let i = 0; i < 5; i++) if (fr >= 5 && fr < 34) spark(f.above, at(f, 'wandTip', Math.max(0, fr - i * 1.4)), 3 - i * 0.45, 1 - i * 0.18); confetti(f, at(f, 'wandTip', 8), fr - 8, 38, 26, 5); }
  if (a === 'happy-f2') for (const t of [7, 32]) burst(f.above, mix(at(f, 'handL', t), at(f, 'handR', t), 0.5), fr - t, 14, 14, 30, dust, t);
  if (a === 'trick') doves(f, fr); if (a === 'trick_b') door(f, fr); if (a === 'trick-f2') levitation(f, fr); if (a === 'trick_b-f2') vanish(f, fr); if (a === 'phase') phase(f, fr); if (a === 'calm') calm(f, fr); if (a === 'show') show(f, fr);
}
