// Замер цвета кадра: сколько в нём цветовых семей, есть ли главная, не кричит ли. Числа и причины — docs/design/wiki/23-cvet.md.
const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** OKLCH: свет 0…1, сочность, градус на цветовом круге (как видит глаз, а не как считает экран). */
export function lch(r: number, g: number, b: number): [number, number, number] {
  r = lin(r); g = lin(g); b = lin(b); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
export interface Report { families: { hue: number; share: number }[]; loud: number; light: [number, number]; text: string; ok: boolean }
const NAMES: [number, string][] = [[22, 'алый'], [42, 'коралл'], [65, 'янтарь'], [90, 'золото'], [128, 'трава'], [158, 'изумруд'], [192, 'бирюза'], [232, 'лазурь'], [266, 'синь'], [298, 'фиалка'], [345, 'пион']];
const far = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180), named = (h: number) => NAMES.reduce((p, q) => (far(q[0], h) < far(p[0], h) ? q : p))[1];
export function measure(d: Uint8ClampedArray): Report {
  const N = 72, H = new Float64Array(N), L = new Uint32Array(101), memo = new Map<number, [number, number, number]>(), n = d.length / 4; let sum = 0, loud = 0;
  for (let i = 0; i < d.length; i += 4) { const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; let q = memo.get(k); if (!q) memo.set(k, (q = lch(d[i], d[i + 1], d[i + 2]))); L[Math.max(0, Math.min(100, Math.round(q[0] * 100)))]++; if (q[1] > 0.17) loud++; if (q[1] > 0.035 && q[0] > 0.3) { H[Math.floor(q[2] / 5) % N] += q[1]; sum += q[1]; } }
  const F: Report['families'] = [], near = (i: number) => { let s = 0; for (let k = -4; k <= 4; k++) s += H[(i + k + N) % N]; return s; };
  for (let j = 0; j < 8 && sum; j++) { let b = 0; for (let i = 1; i < N; i++) if (near(i) > near(b)) b = i; const s = near(b) / sum; if (s < 0.05) break; F.push({ hue: b * 5 + 2, share: s }); for (let k = -4; k <= 4; k++) H[(b + k + N) % N] = 0; }
  const at = (p: number) => { let s = 0; for (let i = 0; i <= 100; i++) if ((s += L[i]) >= p * n) return i / 100; return 1; }, light: [number, number] = [at(0.05), at(0.95)], lead = F[0]?.share ?? 1, many = F.filter((f) => f.share >= 0.07).length, bad: string[] = [];
  if (many > 3) bad.push(`семей ${many}, надо 2–3`); if (lead < 0.45) bad.push(`главная семья ${Math.round(lead * 100)}%, надо от 45%`); if (loud / n > 0.25) bad.push(`кричащих точек ${Math.round((loud / n) * 100)}%, надо до 25%`); if (light[1] - light[0] < 0.4) bad.push('мало разницы света и тени');
  return { families: F, loud: loud / n, light, ok: !bad.length, text: `Цвет: ${F.map((f) => `${named(f.hue)} ${Math.round(f.share * 100)}%`).join(', ') || 'серый'}; кричащих ${Math.round((loud / n) * 100)}%; свет ${light[0]}–${light[1]}. ${bad.length ? 'Поправить: ' + bad.join('; ') + '.' : 'Держится.'}` };
}
