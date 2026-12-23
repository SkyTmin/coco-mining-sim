// Дорога героя по настоящему полу: вглубь картины и к самому стеклу. Ходьба — тяга к точкам с честным поворотом,
// ступни стоят там, куда их поставили. Полёт — плавная кривая через точки со временем. Всё в единицах мира, 24 такта.
export interface Track { n: number; x: number[]; y: number[]; z: number[]; h: number[]; g: number[]; pitch: number[]; bank: number[]; air: boolean }
const TAU = Math.PI * 2, cl = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), sm = (x: number) => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }, near = (a: number) => a - Math.round(a / TAU) * TAU;
/** Пешком: из a через точки, в последней встать лицом в h1. stride — сколько проходит за полный шаг, speed — в секунду, turn — рад/с. */
export function walk(a: { x: number; y: number; h: number }, pts: [number, number][], h1: number, o: { stride: number; speed: number; turn: number; arm: number }): Track {
  const T: Track = { n: 0, x: [a.x], y: [a.y], z: [0], h: [a.h], g: [0], pitch: [0], bank: [0], air: false }; let { x, y, h } = a, v = 0, w = 0, g = 0, k = 0;
  const push = () => { T.x.push(x); T.y.push(y); T.z.push(0); T.h.push(h); T.g.push(g); T.pitch.push(0); T.bank.push(0); };
  for (let n = 0; n < 1500; n++) {
    const last = k >= pts.length, q = pts[Math.min(k, pts.length - 1)], dx = q[0] - x, dy = q[1] - y, d = Math.hypot(dx, dy), want = last ? h1 : Math.atan2(dy, dx), e = near(want - h);
    if (!last && d < (k === pts.length - 1 ? 2.5 : 13)) { k++; continue; } if (last && Math.abs(e) < 0.012 && v < 0.5) break;
    const wt = cl(e * 2.6, -o.turn, o.turn); w += cl(wt - w, -0.22, 0.22); const slow = k === pts.length - 1 ? cl(d / 20, 0.2, 1) : 1, vt = last ? 0 : o.speed * slow * cl(1.25 - Math.abs(e) * 1.05, 0.06, 1); v += cl(vt - v, -3.4, 1.8);
    h += w / 24; x += (Math.cos(h) * v) / 24; y += (Math.sin(h) * v) / 24; g += v / 24 / o.stride + (Math.abs(w) / 24) * o.arm / o.stride; push();
  }
  // докатиться ровно до точки и ровно в нужную сторону
  const N = T.x.length - 1, ex = pts[pts.length - 1][0] - T.x[N], ey = pts[pts.length - 1][1] - T.y[N], eh = near(h1 - T.h[N]); for (let i = 0; i <= N; i++) { const u = sm(i / N); T.x[i] += ex * u; T.y[i] += ey * u; T.h[i] += eh * u; } T.n = N; return T;
}
const look = (T: Track, g: number): [number, number, number] => { const N = T.n; if (g <= 0) return [T.x[0], T.y[0], T.h[0]]; if (g >= T.g[N]) return [T.x[N], T.y[N], T.h[N]]; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (T.g[m] <= g) a = m; else b = m; } const u = (g - T.g[a]) / (T.g[b] - T.g[a] || 1), f = (q: number[]) => q[a] + (q[b] - q[a]) * u; return [f(T.x), f(T.y), f(T.h)]; };
/** След лапы: rest — где она стоит относительно тела (вперёд, вбок), off — её доля в шаге. В опоре след не сдвигается ни на точку. */
export function print(T: Track, i: number, rest: [number, number], off: number): [number, number, number, number] {
  const gN = T.g[T.n], cN = Math.floor(gN + off), uN = gN + off - cN, late = uN > 0.7, last = late ? cN + 1 : cN; // шаг, на котором дорога кончается: ступня встаёт ровно туда, где будет стоять
  const at = (c: number): [number, number, number] => { const [x, y, h] = look(T, c <= 0 ? 0 : c >= last ? gN : c + 0.25 - off), c0 = Math.cos(h), s0 = Math.sin(h); return [x + c0 * rest[0] - s0 * rest[1], y + s0 * rest[0] + c0 * rest[1], h]; };
  const k = Math.min(T.n, Math.max(0, i)), a = Math.floor(k), g = T.g[a] + (T.g[Math.min(T.n, a + 1)] - T.g[a]) * (k - a), ph = g + off, c = Math.floor(ph), u = ph - c, A = at(c), from = c === 0 ? Math.min(0.5, off + 0.25) : 0.5, to = late && c === cN ? uN : 1; if (u < from || (!late && c >= cN)) return [A[0], A[1], 0, A[2]];
  const B = at(c + 1), q = Math.min(1, (u - from) / (to - from)), e = sm((q - 0.1) / 0.8), d = Math.hypot(B[0] - A[0], B[1] - A[1]), turn = near(B[2] - A[2]); return [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, Math.sin(Math.PI * q) ** 0.8 * Math.min(1, d / 6 + Math.abs(turn)), A[2] + turn * e];
}
/** Полёт: точки [секунда, x, y, z]. Нос смотрит по пути, в начале и в конце — в h0 и h1. Крен в поворот, тангаж в подъём. */
export function flight(p: [number, number, number, number][], h0: number, h1: number, soft = 0.55, open: [boolean, boolean] = [false, false]): Track {
  const N = Math.round(p[p.length - 1][0] * 24), T: Track = { n: N, x: [], y: [], z: [], h: [], g: [], pitch: [], bank: [], air: true }, m = p.map((_, i) => [1, 2, 3].map((c) => (i === 0 ? (open[0] ? (p[1][c] - p[0][c]) / (p[1][0] - p[0][0]) : 0) : i === p.length - 1 ? (open[1] ? (p[i][c] - p[i - 1][c]) / (p[i][0] - p[i - 1][0]) : 0) : ((p[i + 1][c] - p[i][c]) / (p[i + 1][0] - p[i][0]) + (p[i][c] - p[i - 1][c]) / (p[i][0] - p[i - 1][0])) / 2)));
  for (let n = 0; n <= N; n++) { const t = Math.min(n / 24, p[p.length - 1][0]); let i = 0; while (i < p.length - 2 && t > p[i + 1][0]) i++; const D = p[i + 1][0] - p[i][0], u = (t - p[i][0]) / D, a = u * u * (2 * u - 3) + 1, b = u * (1 - u) ** 2 * D, d = u * u * (u - 1) * D, q = [1, 2, 3].map((c, j) => a * p[i][c] + (1 - a) * p[i + 1][c] + b * m[i][j] + d * m[i + 1][j]); T.x.push(q[0]); T.y.push(q[1]); T.z.push(q[2]); T.g.push(0); }
  const raw: number[] = [], vz: number[] = []; let was = h0; for (let n = 0; n <= N; n++) { const a = Math.max(0, n - 1), b = Math.min(N, n + 1), vx = T.x[b] - T.x[a], vy = T.y[b] - T.y[a], v = Math.hypot(vx, vy); if (v > 0.6) was += near(Math.atan2(vy, vx) - was); raw.push(was); vz.push(Math.atan2(T.z[b] - T.z[a], Math.max(v, 2))); }
  const avg = (q: number[], n: number, r: number) => { let s = 0; for (let k = -r; k <= r; k++) s += q[cl(n + k, 0, N)]; return s / (2 * r + 1); }, end = h1 + Math.round((raw[N] - h1) / TAU) * TAU;
  for (let n = 0; n <= N; n++) { const a = open[0] ? 1 : sm(n / 24 / soft), b = open[1] ? 1 : sm((N - n) / 24 / soft); let h = h0 + (avg(raw, n, 5) - h0) * a; h = end + (h - end) * b; T.h.push(h); T.pitch.push(avg(vz, n, 4) * a * b); }
  for (let n = 0; n <= N; n++) { let s = 0; for (let k = -4; k <= 4; k++) s += T.h[cl(n + k + 1, 0, N)] - T.h[cl(n + k, 0, N)]; T.bank.push(cl((s / 9) * 24 * 0.42, -0.8, 0.8) * sm(Math.min(n, N - n) / 12)); }
  return T;
}
