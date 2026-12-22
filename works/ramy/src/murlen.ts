// Рама «Мурлена»: картину тянут из шляпы. Цветные платки вылезают из цилиндра внизу, поднимаются по бокам и привязаны к волшебной палочке. На палочке сидят голуби, по кромке бегут театральные лампочки.
import { add, at, clamp, cross, hex, hyp, mix, norm, sub, type Dec, type M3, type Prim, type Ramp, type RGB, type V3 } from '../engine/all';
import { band, bead, box2, cone, ell, FR, R, shape, slab, spin } from './kit';
const NAVY = R('#0a0a2c', '#1a1a52', '#34347c', '#6a68b8', '#b4b0ec'), GOLD = R('#6c2c10', '#c47818', '#ffc040', '#fff0a4', '#ffffff'), WINE = R('#380a28', '#701436', '#a82440', '#e04c4c'), WHITE = R('#6c78b4', '#a8b4e0', '#dce4fc', '#ffffff', '#ffffff'), PAPER = R('#9c6c88', '#d8b4b4', '#fff0dc', '#fffaf0', '#ffffff'), LIN = R('#4c0828', '#94143c', '#d83048', '#ff7864');
const SILK: Ramp[] = [R('#701038', '#c42048', '#f44c50', '#ff9c7c', '#ffd8b8'), R('#0c4c50', '#0c8868', '#2cc878', '#90f09c', '#dcffd0'), R('#8c3c10', '#dc8018', '#ffc438', '#fff08c', '#fffce0'), R('#28187c', '#4838c4', '#7c70f4', '#b8b4ff', '#ecebff'), R('#7c1470', '#c4309c', '#f468b8', '#ffb0d4', '#ffe4ec'), R('#0c3c7c', '#1470b8', '#38b0e8', '#98e4fc', '#e4fcff')];
export const opening = { w: 304, h: 360 };
export const ink: RGB = hex('#0a0418');
const F = box2(152, 180, 3);
/** Узор платка: горох, полоска, звёзды, клетка. */
const silk = (k: number): Dec => (q) => {
  const M = SILK[k % 6], P = SILK[(k * 5 + 2) % 6], a = q[0], b = q[1]; if (Math.abs(b) > 10.4 - Math.abs(a) * 0.12) return P;
  const kind = k % 4; if (kind === 0) return hyp(((a + 40) % 9) - 4.5, ((b + 45) % 9) - 4.5) < 2.2 ? WHITE : null; if (kind === 1) return ((a + b * 0.5 + 60) % 9) < 3 ? P : null;
  if (kind === 2) { const u = ((a + 42) % 12) - 6, v = b, s = Math.sqrt(Math.abs(u)) + Math.sqrt(Math.abs(v)); return s < 2.3 ? WHITE : null; } return (((a + 60) % 8) < 1.6) !== (((b + 60) % 8) < 1.6) ? M.slice(1).concat([M[4]]) : null;
};
/** Лампочки: сколько света в i-й на доле t. */
const glow = (i: number, t: number) => { const k = (((i / 3 - t * 4) % 1) + 1) % 1; return k < 0.34 ? 1 : k < 0.67 ? 0.4 : 0; };
export function prims(t: number): Prim[] {
  const T = t * Math.PI * 2, o: Prim[] = [], y1 = 8;
  // ——— кромка у картины: бордовая доска, золотой кант, лампочки бегут ———
  o.push(band(F, -3, 13, 7, WINE), bead(F, -1.5, 2, 7, GOLD), bead(F, 13, 2.2, 6, GOLD));
  { const pts: [number, number][] = []; for (let i = 0; i < 14; i++) pts.push([mix(-158, 158, i / 14), 186]); for (let i = 0; i < 16; i++) pts.push([158, mix(186, -186, i / 16)]); for (let i = 0; i < 14; i++) pts.push([mix(158, -158, i / 14), -186]); for (let i = 0; i < 16; i++) pts.push([-158, mix(-186, 186, i / 16)]);
    pts.forEach(([x, z], i) => { const g = glow(i, t), M = g > 0.9 ? R('#ffd050', '#fff4a8', '#ffffff', '#ffffff') : g > 0.2 ? R('#d07820', '#ffc040', '#fff0a4', '#ffffff') : R('#7c3414', '#c47020', '#eca03c', '#ffe08c'); o.push({ ...ell([x, 9, z], FR, [3.6, 3.7, 3.7], M), flat: g > 0.9 }); }); }
  // ——— платки: от шляпы вверх по бокам к палочке ———
  for (const s of [1, -1]) {
    const P: V3[] = [[s * 46, 20, -207], [s * 88, 24, -199], [s * 132, 22, -212], [s * 173, 16, -199], [s * 188, y1, -160]]; for (let i = 1; i <= 8; i++) P.push([s * (185 + (i % 2 ? 6 : -3) + Math.sin(T + i * 1.1 + s) * 1.6), y1, -160 + i * 45.5]);
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], d = norm(sub(b, a)), L = hyp(hyp(b[0] - a[0], b[1] - a[1]), b[2] - a[2]), side = norm(cross(d, [0, 1, 0])), m: M3 = { f: d, s: side, u: norm(cross(side, d)) }, k = (i + (s > 0 ? 3 : 0)) % 6, M = SILK[k], br = 1 + Math.sin(T * 2 + i * 1.4) * 0.05, dec = silk(k), mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      o.push(shape(mid, m, L * 0.62, (f, q, u) => { const e = clamp(1 - Math.abs(f) / (L * 0.5)), w = (3 + 11.5 * Math.sqrt(e)) * br, fold = Math.sin(q * 0.75 + f * 0.16 * (i % 2 ? 1 : -1)) * 1.5 * e; return Math.max(hyp(q / w, (u - fold) / (3.4 + 3.2 * e)) - 1, (Math.abs(f) - L * 0.5) / 8) * 3; }, M, (q, n, p) => (Math.sin(q[1] * 0.75 + q[0] * 0.16 * (i % 2 ? 1 : -1) - 1.6) > 0.93 ? [M[0], M[0], M[1], M[1]] : dec(q, n, p))));
      if (i) { const pv = SILK[(k + 5) % 6]; o.push(ell(add(a, [0, 5, 0]), FR, [5.5, 6.5, 6], M)); // узел и два хвостика
        for (const e of [1, -1]) { const w = Math.sin(T * 2 + i * 2 + e) * 1.8, c = add(add(a, side, e * 4), [0, 7, 0]), g = add(add(c, side, e * 11), d, -7 + e * 2 + w); o.push(cone(c, g, 2.2, 4.6, e > 0 ? M : pv, 0)); } }
    }
  }
  // ——— палочка-перекладина, парит и чуть покачивается ———
  const ti = Math.sin(T) * 0.006, wm = spin(ti), WZ = 211, wp = (x: number, y = 0, z = 0) => at([0, 8, WZ], wm, [y, x, z]);
  o.push(cone(wp(-172), wp(172), 7, 7, NAVY, 0, (_q, _n, p) => (Math.abs(p[0]) < 168 && Math.abs(p[2] - WZ - 3) < 0.8 && ((p[0] + 400) % 40) < 26 ? NAVY[4] : null)));
  for (const s of [1, -1]) { o.push(cone(wp(s * 172), wp(s * 214), 7.4, 7.4, WHITE), cone(wp(s * 170), wp(s * 175), 9, 9, GOLD), cone(wp(s * 212), wp(s * 216), 8.6, 8.6, GOLD));
    const c = wp(s * 187, 6, -1); for (const e of [-3.4, 3.4]) o.push(cone([c[0] + e, 14, c[2] - 7], [c[0] + e * 0.4, 14, c[2] + 8], 3, 3, SILK[s > 0 ? 1 : 4], 1)); o.push(cone([c[0], 17, c[2] - 3], [c[0] + s * 19, 17, c[2] - 15 + Math.sin(T * 2) * 1.6], 3, 5.6, SILK[s > 0 ? 1 : 4], 0)); }
  // веер карт за палочкой; средняя карта — луна
  const SUIT: Record<number, (x: number, z: number) => boolean> = { 0: (x, z) => Math.abs(x) / 0.8 + Math.abs(z) < 7, 1: (x, z) => (z > 0 ? hyp(Math.abs(x) - 3, z - 0.6) < 3.6 : Math.abs(x) * 1.05 - z < 7), 3: (x, z) => (z > -1.5 ? Math.abs(x) * 1.05 + z < 6.5 && (z > 1 || hyp(Math.abs(x) - 3, z + 0.6) < 3.8 || z > 0) : Math.abs(x) < 1.1 && z > -6), 4: (x, z) => hyp(x, z - 3.6) < 3.1 || hyp(Math.abs(x) - 3.7, z + 1) < 3.1 || (Math.abs(x) < 1.1 && z > -6.5 && z < 0) };
  for (let i = 0; i < 5; i++) { const a = -(i - 2) * 0.33, m = spin(a + ti), c = at([0, -4 + i * 1.6, 200], m, [0, 0, 42 + Math.sin(T + i * 0.7) * 1.4]), red = i < 2; o.push(slab(c, m, 34, box2(16.5, 23.5, 3), 1, PAPER, (q) => { const x = q[1], z = q[2], e = Math.max(Math.abs(x) - 16.5, Math.abs(z) - 23.5); if (e > -2.6 && e < -1.5) return i === 2 ? GOLD : red ? LIN : NAVY; if (i === 2) { const d = hyp(x, z); if (d < 9.5) return hyp(x - 5, z - 2) < 7.6 ? null : GOLD; const r = Math.atan2(z, x); return d > 11.5 && d < 13.6 && Math.cos(r * 8) > 0.55 ? GOLD : null; } const S = SUIT[i]; return S(x, z - 1) || S((x + 11) * 2.2, (z - 17) * 2.2) || S((x - 11) * 2.2, (z + 17) * -2.2) ? (red ? LIN : NAVY) : null; })); }
  // ——— голуби на палочке: левый чистит крыло, правый кланяется ———
  for (const s of [1, -1]) {
    const x = s * 118, c = wp(x, 2, 21), bow = s > 0 ? Math.max(0, Math.sin(T * 2)) * 5 : 0, turn = s < 0 ? Math.max(0, Math.sin(T)) : 0, h: V3 = [c[0] - s * (13 - turn * 9), c[1] + 6, c[2] + 19 - bow - turn * 3];
    o.push(ell(c, spin(s * 0.42), [11, 16.5, 12.5], WHITE, 3), ell(h, FR, [8.4, 8.6, 8.2], WHITE, 4), cone([mix(c[0], h[0], 0.4), c[1] + 3, c[2] + 6], h, 10, 7, WHITE, 4));
    const bk = s * (turn > 0.4 ? 1 : -1); o.push(cone([h[0] + bk * 7, h[1] + 2, h[2] - 0.5 - bow * 0.2], [h[0] + bk * 14, h[1] + 2, h[2] - 2.6 - bow * 0.4 - turn * 3], 2.6, 0.8, R('#94402c', '#dc7838', '#ffb458', '#ffe49c'))); o.push(ell([h[0] + bk * 3, h[1] + 8, h[2] + 1.6], FR, [1.4, 1.9, 2.1], R('#0a0418', '#0a0418', '#0a0418', '#0a0418')), ell([h[0] + bk * 3 - 0.8, h[1] + 9.4, h[2] + 2.6], FR, [0.6, 0.8, 0.8], WHITE));
    const wf = 0.42 + turn * 0.2; o.push(ell([c[0] + s * 4, c[1] + 9, c[2] + 2 + turn * 2], spin(s * wf), [4, 14, 8.4], WHITE, 1, (q) => (q[1] * s > -3 && Math.abs((((q[2] * 1 + q[1] * s * 0.35) % 4.6) + 4.6) % 4.6 - 2.3) < 0.55 ? WHITE[1] : null)));
    for (let j = 0; j < 4; j++) o.push(cone([c[0] + s * 13, c[1] - 1 + j, c[2] - 3], [c[0] + s * (31 - j), c[1] - 2 + j * 1.4, c[2] - 13 + j * 4.4], 3.2, 3.4, WHITE)); for (const e of [-3.4, 3.4]) o.push(cone([c[0] + e, c[1] + 6, c[2] - 10], [c[0] + e, c[1] + 7, c[2] - 15], 1.3, 1.6, R('#94402c', '#dc7838', '#ffb458', '#ffe49c')));
  }
  // ——— шляпа внизу: поля, тулья, лента с картой, внутри алая подкладка ———
  { const m = spin(Math.sin(T) * 0.012, -0.32), c: V3 = [0, 14, -221], bend = (x: number) => Math.pow(Math.abs(x) / 88, 2.4) * 12;
    o.push(shape(c, m, 112, (f, s, u) => { const r = hyp(f, s), z = u - bend(s); return Math.max(Math.abs(z) - 2.4, r - 88, 50 - r) * 0.7; }, NAVY, (q) => (hyp(q[0], q[1]) > 84 ? GOLD : null)));
    o.push(shape(c, m, 118, (f, s, u) => { const v = -u / 64, r = 57 - 7 * Math.sin(clamp(v) * Math.PI) + 5 * clamp(v), d = hyp(f, s); return Math.max(d - r, u - 1.5, -u - 64, Math.min(r - 5 - d, 0) * (u > -26 ? 1 : 0)) * 0.8; }, NAVY, (q) => { const u = q[2]; if (hyp(q[0], q[1]) < 51 && u > -30) return LIN; if (u < -8 && u > -27) return u > -10 || u < -25 ? GOLD : LIN; if (u < -61) return NAVY; return Math.abs(Math.sin(Math.atan2(q[1], q[0]) * 3 - 0.6)) > 0.992 ? NAVY.slice(1).concat([NAVY[4]]) : null; }));
    const k = at(c, m, [59, 27, -25]); o.push(slab(k, spin(-0.26, -0.32), 24, box2(11.5, 16, 2), 1, PAPER, (q) => (SUIT[1](q[1] * 0.95, q[2] * 0.95) ? LIN : Math.max(Math.abs(q[1]) - 11.5, Math.abs(q[2]) - 16) > -2.2 ? PAPER[1] as never : null)));
    // из шляпы торчат кроличьи уши и сыплются звёздочки
    for (const s of [1, -1]) { const w = Math.sin(T * 2 + s) * 0.09 + (s > 0 ? 0.28 : 0), a: V3 = [s * 10, 22, -216], b: V3 = [s * 13 + Math.sin(w) * 20, 22, -196], e: V3 = [s * 15 + Math.sin(w) * 34, 24, -183 - (s > 0 ? 2 : 0)]; void e; o.push(cone(a, b, 6.4, 7.4, PAPER, 2), cone(b, e, 7.4, 4, PAPER, 2), cone(add(a, [0, 5, 6]), add(e, [0, 4, -3]), 3, 2.4, SILK[4])); }
    for (let i = 0; i < 7; i++) { const q = (t + i / 7) % 1, a = (i * 2.4) % 6.28, x = Math.cos(a) * (30 + q * 74), z = -204 + Math.sin(q * Math.PI) * 26 - q * 34, r = 5.4 * Math.sin(q * Math.PI); if (r > 1) o.push({ ...slab([x, 42, z], spin(q * 2 + i), 9, (u, v) => (Math.sqrt(Math.abs(u)) + Math.sqrt(Math.abs(v)) - Math.sqrt(r)) * 1.6, 1.4, GOLD, () => GOLD[3], 0.4), flat: true }); }
  }
  return o;
}
