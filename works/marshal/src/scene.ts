// Закат мазками, айсберги гранями, склон с войском, которое давно село ждать. Лёд с зарубками: сколько дней стоим.
import { tint } from '../engine/palette';
import { H, ray, W } from '../engine/all';
import { bay, clamp, EYE, fbm, hash, nz, P, pick, sat, type RGB, type Spot, type V3 } from './kit';
const SKY = P('лазурь2 лазурь2.6 лазурь3.2 лазурь3.7 лазурь4 лазурь4.5 лазурь5 кость5 золото5 белый'), SUN = { x: 70, y: 176, r: 36 };
const FAR = P('лазурь3.6 лазурь4 лазурь4.5 лазурь5'), MID = P('лазурь2 лазурь3 лазурь3.6 лазурь4.2 лазурь5'), ICE = P('лазурь0.6 лазурь1 лазурь2 лазурь3 лазурь4 лазурь5 белый'), SNOW = P('лазурь3.2 лазурь3.8 лазурь4.4 лазурь5 камень5 белый');
/** Мазок: клетки вдоль потока, у каждой свой сдвиг тона. */
const stroke = (x: number, y: number, a: number, l: number, w: number) => { const u = x, v = y - x * a + 5 * Math.sin(x / 31 + y / 90) * (a < -0.2 ? 1 : 0.2), j = Math.floor(v / w), i = Math.floor(u / l + hash(j, 5) * 7); return hash(i, j) - 0.5; };
function sky(x: number, y: number): RGB {
  const d = Math.hypot(x - SUN.x, y - SUN.y); if (d < SUN.r) return SKY[d < SUN.r - 3 ? 9 : 8];
  const flow = -0.3, g = (y / 235) * 6.6 + 2.6 * Math.exp(-d / 85), cl = fbm(x / 74 + y / 120, y / 26 - x / 95 + 4), c = cl > 0.52 ? (cl - 0.52) * 9 * (0.4 + (1 - y / 300)) : 0;
  return pick(SKY, g + c * 1.6 + stroke(x, y, flow, 17, 3.6) * 1.5 + 0.2, x, y, 0.35);
}
/** Гранёная гора: хребет и рёбра; грань к солнцу тёплая. */
const ridge = (x: number, s: number, a: number, n: number) => { let h = 0; for (let k = 0; k < n; k++) { const f = 2 ** k, u = x / s * f + k * 3.7, i = Math.floor(u), t = u - i; h += (hash(i, k + s) + (hash(i + 1, k + s) - hash(i, k + s)) * t - 0.5) * a / f; } return h; };
function berg(x: number, y: number, top: (x: number) => number, R: RGB[], s: number): RGB | null {
  const t = top(x); if (y < t) return null; const dy = y - t, xs = x - dy * 0.42 + 7 * (hash(Math.floor(dy / 9), s) - 0.5), sl = top(xs + 3) - top(xs - 3), f = hash(Math.floor((x + dy * 0.55) / s), Math.floor((y - x * 0.3) / (s * 1.3))), lit = sl < 0 ? 1.5 : 0; return pick(R, 0.7 + lit + f * 1.7 - dy * 0.012 + (dy < 2 ? 1 : 0), x, y, 0.3);
}
const T1 = (x: number) => 218 - 58 * Math.exp(-(((x - 196) / 60) ** 2)) - 34 * Math.exp(-(((x - 20) / 40) ** 2)) + ridge(x, 44, 26, 4), T2 = (x: number) => 262 - 74 * Math.exp(-(((x - 372) / 74) ** 2)) + 6 * Math.sin(x / 40) + ridge(x + 80, 36, 24, 4);
/** Склон, по которому тянется войско. */
const SLOPE = (x: number) => 284 - 0.0 * x - 34 * sat((x - 230) / 160) + 4 * Math.sin(x / 23);
export function spot(x: number, y: number, r: V3): Spot {
  const tg = r[2] < -1e-4 ? -EYE[2] / r[2] : 1e9, gy = EYE[1] + r[1] * tg, gx = EYE[0] + r[0] * tg, edge = 21.5 + 2.2 * nz(gx / 7, 1) + 1.4 * Math.sin(gx * 0.7);
  if (tg < 1e8 && gy > -46 && y > SLOPE(x)) {
    if (gy < edge) { const n = fbm(gx / 9, gy / 5), cr = Math.abs(nz(gx / 6 + 3, gy / 4) - 0.5) < 0.016 && gy > -10; return [tg, cr ? ICE[2] : pick(SNOW, 2.1 + n * 2.6 + (gy > edge - 1 ? 1.4 : 0) + stroke(x, y, -0.08, 15, 2.6) * 1.1, x, y, 0.4), true]; }
    // обрыв плиты: грани льда и зарубки
    const t = (edge - EYE[1]) / r[1], X = EYE[0] + r[0] * t, Z = EYE[2] + r[2] * t, f = hash(Math.floor((X + Z * 0.5) / 3.4), Math.floor((Z - X * 0.24) / 2.6)), v = 1.4 + f * 2.2 + (Z > -0.7 ? 2.4 : 0) + Z * 0.1 + (nz(X / 2, Z / 5) > 0.72 ? 1 : 0); let c = pick(ICE, v, x, y, 0.4); const q = notch(X, Z); if (q) c = q > 0 ? ICE[6] : ICE[0]; return [t, c, true];
  }
  const s = SLOPE(x); if (y > s) return [900, pick(SNOW, 1.7 + fbm(x / 22, y / 9) * 2.6 + (y < s + 2 ? 1.6 : 0) + stroke(x, y, -0.18, 14, 2.8) * 0.9, x, y, 0.4), false];
  const m = berg(x, y, T2, MID, 13); if (m) return [1200, m, false]; const f = berg(x, y, T1, FAR, 15); return [1500, f ?? sky(x, y), false];
}
/** Зарубки на льду: пятёрки дней. 1 — вырез, -1 — светлый край. */
function notch(X: number, Z: number): number { const z = Z + 5.2; for (let k = 0; k < 4; k++) { const x0 = -2 + k * 8.4, n = k < 3 ? 4 : 3; for (let i = 0; i < n; i++) { const d = X - x0 - i * 1.5 - z * 0.05 * ((i % 2) * 2 - 1); if (Math.abs(z) < 2.3) { if (Math.abs(d) < 0.3) return 1; if (d > 0 && d < 0.52) return -1; } } if (k < 3) { const u = X - x0 - 2.25, d = z - u * 0.6; if (Math.abs(u) < 3.5) { if (Math.abs(d) < 0.26) return 1; if (d < 0 && d > -0.5) return -1; } } } return 0; }
// ——— войско: мелкие пингвины точками ———
const SP: Record<string, string[]> = {
  sit: ['...bbb...', '..bbbbb..', '.bwwbwwb.', '.bkwbkwb.', '.bwooowb.', '.bbooobb.', 'bbbwwwbbb', 'bbwwwwwbb', 'bbwwwwwbb', 'bbwwwwwbb', '.bwwwwwb.', '.oowwwoo.', '.ooo.ooo.'],
  yawn: ['...bbb...', '..bbbbb..', '.bwwbwwb.', '.bbbbbbb.', '.boooobb.', '.bRRRobb.', '.boooobb.', 'bbwwwwbbb', 'bbwwwwwbb', 'bbwwwwwbb', '.bwwwwwb.', '.oowwwoo.', '.ooo.ooo.'],
  slp: ['..............', '..........bbb.', '..bbbbbbbbbbbb', '.bbbbbbbbbbwwb', 'bbwwwwwwwbbkkb', 'bwwwwwwwwwwooo', 'owwwwwwwwwwbb.', 'oo.bbb........'],
  flag: ['.....p.......', '.....prrrr...', '.....prrrrrr.', '.....prryrrr.', '.....prrrrrr.', '.....prr.rrr.', '.....p.......', '.bbb.p.......', 'bbbbbp.......', 'wwbwbp.......', 'kwbkbp.......', 'wooobp.......', 'bbbbbbb......', 'bwwwbpb......', 'bwwwwp.......', 'bwwwwp.......', 'bwwwwp.......', '.wwwbp.......', 'oo.oo........'],
  fish: ['...bbb..........', '..bbbbb.....pp..', '.bwwbwwb..pp..l.', '.bkwbkwb.pp...l.', '.bwooowb.p....l.', '.bbooobbbp....l.', 'bbbwwwbbbb....l.', 'bbwwwwwb......l.', 'bbwwwwwb......l.', 'bbwwwwwb......l.', '.bwwwwwb......l.', '.oowwwoo.....hhh', '.ooo.ooo....hhhh'],
  snow: ['....y....', '..yyyyy..', '...www...', '..wkwkw..', '..wwoow..', '...www...', '..wwwww..', '.wwwkwww.', '.wwwwwww.', '.wwwkwww.', '..wwwww..'],
};
const COL: Record<string, RGB> = { b: tint('синь0.5'), w: [255, 240, 232], o: tint('янтарь3'), p: tint('дерево2'), r: tint('алый3'), l: tint('синь5'), h: tint('синь1'), k: [16, 8, 48], y: tint('золото3'), R: tint('алый2') };
/** hop — на сколько точек подпрыгнули от радости, awake — все проснулись. */
export function army(set: (x: number, y: number, c: RGB) => void, hop: number, awake: boolean, t: number): void { let n = 0; const put = (k0: string, x: number, flip = false, dy = 0) => { n++; const k = awake && (k0 === 'slp' || k0 === 'yawn') ? 'sit' : k0 === 'yawn' && t % 4 > 1.2 ? 'sit' : k0, a = SP[k], y0 = Math.round(SLOPE(Math.min(x, 383))) + 9 + dy - a.length - (k === 'snow' ? 0 : Math.round(hop * Math.abs(Math.sin(t * 9 + n * 1.3)))); a.forEach((s, j) => [...s].forEach((c, i) => { if (COL[c]) set(x + (flip ? -i : i), y0 + j, COL[c]); })); };
  put('flag', 377, true, 2); put('sit', 348, false, 4); put('slp', 330, false, 6); put('yawn', 306, false, 12); put('snow', 366, false, 24); put('fish', 338, true, 28); }
/** Снег: каждая снежинка за круг пролетает весь холст, поэтому на стыке круга ничего не прыгает. */
export function snow(set: (x: number, y: number, c: RGB) => void, t: number, near: boolean): void { for (let i = near ? 0 : 26; i < (near ? 26 : 110); i++) { const k = hash(i, 3), sp = near || k > 0.5 ? 1 : 1, u = (hash(i, 1) + (t / 4) * sp) % 1, v = (hash(i, 2) + (t / 4)) % 1, x = Math.floor(u * (W + 12)) - 6, y = Math.floor(v * H + 5 * Math.sin(t * Math.PI + i)), c: RGB = k > 0.6 ? [255, 255, 255] : tint('лазурь5'); if (y < 0 || y >= H) continue; const P = (a: number, b: number) => { if (a >= 0 && a < W && b >= 0 && b < H) set(a, b, c); }; P(x, y); if (near) { P(x + 1, y); P(x, y + 1); P(x + 1, y + 1); } else if (k > 0.72) { P(x + 1, y); P(x + 2, y + 1); } } }
void ray; void clamp; void bay;
