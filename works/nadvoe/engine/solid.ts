// Твёрдое не проходит сквозь твёрдое. Кисть выталкивается из тела, локоть ищет свободное место,
// длинные вещи огибают преграды, начиная с прошлого положения, — поэтому скользят, а не проскакивают.
import { add, dot, len, mixV, norm, sub, type V3 } from './math';
import { sd, type Prim } from './shapes';

/** Сгиб руки или ноги: две кости, сустав смотрит в сторону pole. */
export function joint(a: V3, b: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub(b, a), L = Math.min(len(d), l1 + l2 - 0.01) || 1, n = norm(d);
  const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const pk = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  const q = norm(add(pole, n, -pk));
  return add(add(a, n, x), q, h);
}

/** Насколько шар радиуса r в точке v вошёл в форму и куда его выталкивать. */
export function press(o: Prim, v: V3, r: number): { d: number; n: V3 } | null {
  const q = o.br + r;
  if (Math.abs(o.c[0] - v[0]) > q || Math.abs(o.c[1] - v[1]) > q || Math.abs(o.c[2] - v[2]) > q) return null;
  const s = sd(o, v[0], v[1], v[2]), d = r - s;
  if (d <= 0) return null;
  const e = 0.4;
  return { d, n: norm([sd(o, v[0] + e, v[1], v[2]) - s, sd(o, v[0], v[1] + e, v[2]) - s, sd(o, v[0], v[1], v[2] + e) - s]) };
}
/** Кисть: вне преград и не дальше длины руки. */
export function putHand(h: V3, sh: V3, reach: number, r: number, obs: Prim[]): V3 {
  let p: V3 = [...h];
  for (let i = 0; i < 6; i++) {
    let hit = false;
    for (const o of obs) { const q = press(o, p, r); if (q) { p = add(p, q.n, q.d); hit = true; } }
    if (p[2] < 5) p[2] = 5;
    const d = sub(p, sh), l = len(d); if (l > reach) { p = add(sh, d, reach / l); hit = true; }
    if (!hit) break;
  }
  return p;
}
/** Локоть: крутим вокруг оси «плечо — кисть», ищем угол без проходов, поближе к прежнему. */
export function putElbow(sh: V3, h: V3, l: number, r: number, pole: V3, was: number, obs: Prim[]): { a: number; e: V3 } {
  const n = norm(sub(h, sh)), q0 = norm(add(pole, n, -dot(pole, n))), q1: V3 = [n[1] * q0[2] - n[2] * q0[1], n[2] * q0[0] - n[0] * q0[2], n[0] * q0[1] - n[1] * q0[0]];
  const el = (a: number) => joint(sh, h, l, l, add([q0[0] * Math.cos(a), q0[1] * Math.cos(a), q0[2] * Math.cos(a)], q1, Math.sin(a)));
  const near = obs.filter((o) => len(sub(o.c, sh)) < o.br + l * 2 + r);
  const cost = (a: number) => {
    const e = el(a); let c = 5 * a * a + 7 * (a - was) ** 2;
    const pts: [V3, number][] = [[mixV(sh, e, 0.7), r - 3.4], [e, r - 0.8], [mixV(e, h, 0.33), r - 0.8], [mixV(e, h, 0.66), r - 1.6]];
    for (const [v, R] of pts) { if (v[2] < R) c += (R - v[2]) ** 2 * 3; for (const o of near) { if (Math.abs(o.c[0] - v[0]) > o.br + R || Math.abs(o.c[1] - v[1]) > o.br + R) continue; const d = R - sd(o, v[0], v[1], v[2]); if (d > 0) c += d * d * 3; } }
    return c;
  };
  let b = 0, bc = 1e9;
  for (let a = -2.4; a <= 2.41; a += 0.3) { const c = cost(a); if (c < bc) { bc = c; b = a; } }
  for (const s of [0.15, 0.07, 0.035]) for (const a of [b - s, b + s]) { const c = cost(a); if (c < bc) { bc = c; b = a; } }
  const a = was + (b - was) * 0.6;
  return { a, e: el(a) };
}
export interface Rod { o: V3; d: V3 }
/** Стержень (палка, меч, хвост с костью): from → to малыми поворотами, каждый раз выталкивая из преград. slide — сколько можно сдвинуть рукоять. */
export function putRod(o: V3, from: V3, to: V3, s0: number, s1: number, r: number, sag: number, obs: Prim[], slide: number): Rod {
  const near = obs.filter((p) => len(sub(p.c, o)) < p.br + s1 + r + 6);
  let d = norm(from), h: V3 = [...o];
  const ang = Math.acos(Math.max(-1, Math.min(1, dot(d, to)))), n = Math.max(2, Math.ceil(ang / 0.16)), M = 12;
  for (let i = 1; i <= n; i++) {
    const left = Math.acos(Math.max(-1, Math.min(1, dot(d, to)))), k = 1 / (n - i + 1);
    if (left > 3.0) d = norm(add(d, [0, 0, 1], 0.2)); // почти разворот — веди верхом
    d = norm(mixV(d, to, k));
    for (let it = 0; it < 5; it++) {
      let hit = false;
      for (const p of near) {
        let best = 0, bn: V3 | null = null, bs = 0;
        for (let j = 0; j <= M; j++) {
          const t = j / M, s = s0 + (s1 - s0) * t, v: V3 = [h[0] + d[0] * s, h[1] + d[1] * s, h[2] + d[2] * s - t * t * sag];
          const q = press(p, v, r); if (q && q.d > best) { best = q.d; bn = q.n; bs = s; }
        }
        if (!bn) continue;
        hit = true;
        const w = slide > 0 ? Math.max(0, 1 - bs / 45) : 0;
        if (w > 0) h = add(h, bn, best * w);
        d = norm(add(d, bn, (best * (1 - w * 0.8)) / Math.max(12, bs)));
      }
      const zt = h[2] + d[2] * s1 - sag; if (zt < r + 1) { d = norm([d[0], d[1], d[2] + (r + 1.2 - zt) / s1]); hit = true; }
      if (!hit) break;
    }
  }
  const m = sub(h, o), l = len(m); if (l > slide) h = add(o, m, slide / (l || 1));
  return { o: h, d };
}
