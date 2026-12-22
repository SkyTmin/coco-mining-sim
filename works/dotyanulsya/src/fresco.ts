// Рекс на стене пещеры: снят силуэтом с того самого рекса, что жил на этом месте, и нарисован рукой: сначала контур, потом охра.
import { clamp, hex, sd, W, type Px, type RGB } from '../engine/all';
import { h2, n2, P, seg } from './paint';
import { rex, type RexPose } from './rex';
const X0 = 134, Y0 = 58, S = 0.3, WW = 60, HH = 58;
interface Dab { x: number; y: number; at: number; c: RGB }
export interface Fresco { dabs: Dab[]; path: [number, number][] }
const LINE = 0.62; // какую долю времени занимает контур
let made: Fresco | null = null;
export function fresco(pose: RexPose): Fresco {
  if (made) return made;
  const R = rex({ ...pose, o: [0, 0, 0], yaw: 0.12, hy: 0, hr: 0 }).prims, who: string[] = new Array(WW * HH).fill(''), z0 = 0, x0 = -78;
  // смотрим сбоку: ближайшая к зрителю часть в каждой точке
  for (let j = 0; j < HH; j++) for (let i = 0; i < WW; i++) { const x = x0 + i / S, z = z0 + (HH - 1 - j) / S; let best = -99, g = ''; for (const p of R) { if (Math.hypot(p.c[0] - x, p.c[2] - z) > p.br + 1) continue; for (let y = Math.min(70, p.c[1] + p.br); y > p.c[1] - p.br && y > best; y -= 2.5) if (sd(p, x, y, z) < 0.6) { best = y; g = p.g ?? ''; break; } } who[j * WW + i] = g; }
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= WW || j >= HH ? '' : who[j * WW + i]), rim = (i: number, j: number) => at(i, j) !== '' && (!at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1));
  const left: [number, number][] = []; for (let j = 0; j < HH; j++) for (let i = 0; i < WW; i++) if (rim(i, j)) left.push([i, j]);
  // контур ведём от кончика хвоста к ближайшей соседней точке
  const line: [number, number][] = []; let p = left.reduce((a, b) => (b[0] < a[0] ? b : a)); while (left.length) { let k = 0, d = 1e9; left.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]) - (q[1] < p[1] ? 0.2 : 0); if (e < d) { d = e; k = i; } }); p = left.splice(k, 1)[0]; line.push(p); }
  const D = hex('#28081c'), O = hex('#a82c28'), O2 = hex('#d8542c'), Y = hex('#f0a040'), W0 = hex('#fff0d8'), dabs: Dab[] = line.map(([i, j], n) => ({ x: X0 + i, y: Y0 + j, at: (n / line.length) * LINE, c: D }));
  const E = who.flatMap((g, n): [number, number][] => (g === 'глаз' ? [[n % WW, Math.floor(n / WW)]] : [])), eye = [E.reduce((a, q) => a + q[0], 0) / (E.length || 1) + 0.6, E.reduce((a, q) => a + q[1], 0) / (E.length || 1)];
  const rows: [number, number][] = [];
  for (let b = 0; b * 5 < HH; b++) { const q: [number, number][] = []; for (let i = 0; i < WW; i++) for (let j = b * 5; j < b * 5 + 5; j++) if (at(i, j) && !rim(i, j)) q.push([i, j]); if (b % 2) q.reverse(); rows.push(...q); }
  rows.forEach(([i, j], n) => { const g = at(i, j), limb = /рука|плечо|пальцы|бедро|голень|лапа|челюсть/.test(g); let c: RGB | null = n2(i * 0.35, j * 0.35, 731) > 0.6 ? O2 : O;
    if (g === 'хохол' || g === 'кисточка') c = Y; if (g === 'зубы') c = W0; else if (g === 'глаз') c = Math.hypot(i - eye[0], j - eye[1]) < 1.3 ? D : W0; else if (at(i + 1, j) !== g && at(i + 1, j) && (limb || /рука|плечо|бедро|голень/.test(at(i + 1, j)))) c = D; else if (at(i, j - 1) !== g && limb && at(i, j - 1)) c = D; else if (g === 'тело' && (i + Math.floor(j * 0.6)) % 7 === 0 && h2(i, j, 733) > 0.3) c = D; else if (h2(i, j, 732) > 0.93) c = null; // охра ложится неровно, сквозь неё виден камень
    if (c) dabs.push({ x: X0 + i, y: Y0 + j, at: LINE + (n / rows.length) * (1 - LINE), c }); });
  // куда ведёт рука: сглаженный путь по тем же точкам
  const raw = [...Array.from({ length: 62 }, (_, i) => line[Math.floor((i / 62) * line.length)]), ...Array.from({ length: 38 }, (_, i) => rows[Math.floor((i / 38) * rows.length)])], path = raw.map((_, i): [number, number] => { let a = 0, b = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)]; a += q[0]; b += q[1]; n++; } return [X0 + a / n, Y0 + b / n]; });
  return (made = { dabs, path });
}
export const STARP: [number, number] = [183, 46];
/** f: 0..1 — рекс, 1..2 — звезда над ним. keep — сколько краски ещё держится на стене. */
export function wall(px: Px, F: Fresco, f: number, keep = 1): void {
  for (const d of F.dabs) if (d.at < f && (keep >= 1 || h2(d.x, d.y, 734) < keep)) P(px, d.x, d.y, d.c);
  const q = clamp(f - 1), S0 = hex('#fff0d8'), [x, y] = STARP; for (let a = 0; a < Math.ceil(q * 4); a++) if (keep >= 1 || h2(a, 1, 735) < keep) { const r = a % 2 ? 4 : 7; seg(px, x - Math.cos(a * 0.785) * r, y - Math.sin(a * 0.785) * r, x + Math.cos(a * 0.785) * r, y + Math.sin(a * 0.785) * r, S0); } void W;
}
