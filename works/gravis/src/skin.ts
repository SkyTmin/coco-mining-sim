// Гравис: краски. Днём шкура иссиня-чёрная с фиолетовым отливом и закатным краем, розетки едва видны. Во второй форме
// тело темнеет до ночного неба, а розетки загораются лаймовыми созвездиями; трещины в камне разгораются вместе с гулом.
import { clamp, hex, hyp, type RGB, type V3 } from '../engine/all';
import { hash, mixc } from '../engine/old';
import { tone, type Mat } from '../engine/rig';

const P = (s: string): RGB[] => s.split(' ').map(hex), TAU = Math.PI * 2;
export const INK: RGB = [9, 5, 20], WHITE: RGB = [255, 255, 255], LIME = hex('#c6ff3a'), LIMEHI = hex('#f2ffc4'), LIMEDK = hex('#5f9a10');
/** Насколько он во второй форме 0…1, гул камня 0…1 и часы для мерцания. */
export let form = 0; export let hum = 0; export let clock = 0;
const SUN = hex('#ff9a4a'), COLD = hex('#a6f04a');
const list: { m: Mat; day: RGB[]; night: RGB[]; rim: boolean }[] = [];
const two = (day: RGB[], night: RGB[], o: Partial<Mat> = {}): Mat => { const m: Mat = { T: day, ...o }; list.push({ m, day, night, rim: !!o.rim }); return m; };
export function look(f: number, h: number, t: number): void { form = clamp(f); hum = clamp(h); clock = t; for (const d of list) { d.m.T = form <= 0 ? d.day : form >= 1 ? d.night : d.day.map((c, i) => mixc(c, d.night[i], form)); if (d.rim) d.m.rim = mixc(SUN, COLD, form); } }

const fur = P('#060312 #0e0824 #1a113c #2e2064 #4f3b98 #8a72d8'), nf = P('#07020f #11062a #200c46 #38186e #6634b2 #b888ff');
const furHi = P('#0e0824 #1a113c #2c1f60 #463488 #7460c0 #b4a0f0'), nfHi = P('#11062a #220d48 #3a1a70 #5c2ca0 #9058dc #dcb4ff');
const furDk = P('#04020c #0a061c #130c2e #21184a #382a70 #5e4c9e'), nfDk = P('#04010a #0e0520 #1c0a3c #321662 #5a3098 #9a6cdc');
const muz = P('#1c1338 #382a60 #5e4c90 #8c7abf #bcaee4 #eee6ff'), nmuz = P('#1a0a3a #381a64 #643a9c #9468cc #c8a0f8 #f4e4ff');
/** Розетка: рваное кольцо из трёх-четырёх дуг вокруг тёмной середины. s — вдоль шкуры, c — поперёк. */
const ring = (s: number, c: number, size: number): number => {
  const j = Math.floor(s / size), x = c / size + (j & 1) * 0.5, i = Math.floor(x), h = hash(i + 90, j + 90, 7), u = (s / size - j - 0.5 - (h - 0.5) * 0.24) * size, v = (x - i - 0.5 - (hash(i + 90, j + 90, 8) - 0.5) * 0.24) * size, d = hyp(u, v * 1.12), R = size * (0.26 + h * 0.1), a = Math.atan2(v, u) + h * 9;
  if (d < R - 0.55) return 2; if (d > R + 0.62) return 0; return Math.sin(a * 3) > -0.62 ? 1 : 0;
};
/** Звезда созвездия в середине розетки. */
const spot = (s: number, c: number, size: number): number => { const j = Math.floor(s / size), x = c / size + (j & 1) * 0.5, i = Math.floor(x), h = hash(i + 90, j + 90, 7), u = Math.abs((s / size - j - 0.5 - (h - 0.5) * 0.24) * size), v = Math.abs((x - i - 0.5 - (hash(i + 90, j + 90, 8) - 0.5) * 0.24) * size), tw = 0.5 + 0.5 * Math.sin(clock * 2.1 + h * 40); return h > 0.42 && ((Math.min(u, v) < 0.26 && Math.max(u, v) < 0.5 + tw * 0.8) || hyp(u, v) < 0.48) ? 1 : 0; };
const coat = (T: () => RGB[], size: number) => (q: V3, l: number): RGB | null => {
  const k = ring(q[0], q[1], size); if (form > 0.4) { if (k === 1) return l > 0.5 ? P2[2] : l > 0.12 ? P2[1] : P2[0]; if (k === 2 && spot(q[0], q[1], size)) return LIMEHI; return null; }
  return k === 1 ? tone(T(), l - 0.42) : k === 2 && l > 0.2 ? tone(T(), l + 0.13) : null;
};
const P2 = P('#2c5a4c #5c9c30 #a8f038');
const M0 = { fur: two(fur, nf, { fur: 1.0, rim: SUN }) };
M0.fur.pat = coat(() => M0.fur.T, 7.4);
export const limb: Mat = two(fur, nf, { fur: 0.95, rim: SUN }); limb.pat = coat(() => limb.T, 5.4);
const stone = (T: RGB[]): Mat => ({ T, grain: 0.8, rim: hex('#ffc27a'), low: 0.5 });
export const M = {
  fur: M0.fur, limb, furHi: two(furHi, nfHi, { rim: SUN, low: 0.5 }), furDk: two(furDk, nfDk, { fur: 0.9, rim: SUN }), lock: two(fur, nf, { rim: SUN, low: 0.5 }), lockDk: two(furDk, nfDk, { low: 0.5 }), sleek: two(fur, nf, { fur: 0.8, rim: SUN }), paw: two(furHi, nfHi, { fur: 0.75, rim: SUN, low: 0.4 }),
  muz: two(muz, nmuz, { fur: 0.75, rim: SUN }), muzHi: two(muz, nmuz, { low: 0.5, bias: 0.14 }), muzDk: two(muz, nmuz, { low: 0.5, bias: -0.34 }), lid: two(furHi, nfHi, { bias: 0.08 }), ring: { T: P('#05030c #0a0618 #120b26 #1c1238') } as Mat,
  inner: two(P('#3a1030 #6e2448 #b04a68 #e88a92 #ffc4b4'), P('#12303a #1e5a4a #3e9a4a #8ad83a #dcffa0')), innerDk: two(P('#22081e #46142f #762c4a #a84e66'), P('#08181e #103430 #1e5a34 #3c8a30')),
  nose: { T: P('#1a0a22 #3e1a3c #74345a #b46684 #ffd0d8'), spec: true } as Mat, mouth: { T: P('#1e0414 #400c26 #6c1c38 #983650') } as Mat, tongue: { T: P('#7e1e40 #c84a66 #f2848c #ffc0b8') } as Mat, tooth: { T: P('#a49ac0 #dcd6ea #ffffff #ffffff') } as Mat, pad: { T: P('#2c1228 #54243e #7e3e56 #a86274') } as Mat, claw: { T: P('#7a6a96 #bcaed0 #efe8f8 #ffffff'), spec: true } as Mat,
  // камень: пять пород, каждая своей масти
  rock: [stone(P('#2a1a34 #523048 #8c5460 #cc8a78 #ffcf9c')), stone(P('#3a1420 #6e2826 #ac4c34 #e2834c #ffc684')), stone(P('#141c3c #263a66 #44669a #7c9fd0 #d0e6ff')), stone(P('#3a2410 #6c441a #aa7430 #e2b058 #ffeeb0')), stone(P('#0e0a1e #1f1838 #382e5c #62548e #b0a2dc'))],
  brass: { T: P('#4a1e0a #8c4c10 #d08c24 #ffd058 #fff6c4'), spec: true } as Mat, brassDk: { T: P('#30120a #5e300c #94601a #c8923a'), } as Mat, steel: { T: P('#2a2c50 #5a6090 #a0aad0 #e8f0ff #ffffff'), spec: true } as Mat,
  gems: [P('#4a0820 #9a1832 #ec3c4c #ff8a7a #ffe0d0'), P('#5a2a08 #b8620e #ffaa28 #ffe07a #ffffe0'), P('#06323e #0c7080 #22c0c4 #8cf4e4 #ecfffa'), P('#2c0c58 #5c24a4 #9c54ec #d4a4ff #f8eaff'), P('#0c3a1a #18803a #44d05c #aaf890 #f2ffe0')].map((T) => ({ T, spec: true, rim: WHITE }) as Mat),
  pebble: { T: P('#3e3a5c #706c92 #aaa6c4 #dedcec #ffffff'), spec: true } as Mat, water: { T: P('#2c1c5c #6a3c8c #d07890 #ffd0a0 #ffffff'), spec: true, glow: 0.15 } as Mat,
  wing: { T: P('#8a4a28 #d08a3c #ffc868 #fff0b4 #ffffff') } as Mat, fuzz: { T: P('#7a4a3c #c09070 #f2d8b0 #fff8e4'), fur: 0.5 } as Mat,
  power: { T: [LIMEDK, LIME, LIME, LIMEHI], glow: 0.9, spec: true } as Mat,
};
/** Свет трещины: гул делает её ярче, вторая форма — белее. */
export const crackC = (k = 0): RGB => mixc(mixc(LIMEDK, LIME, clamp(0.45 + hum * 0.55 + form * 0.4)), LIMEHI, clamp(k * 0.5 + form * 0.25 + hum * 0.2 * (0.5 + 0.5 * Math.sin(clock * 9))));
/** Крыло мотылька: жилки, кайма и глазок. */
export const wingPat = (q: V3, l: number): RGB => { const T = M.wing.T, u = q[0], v = q[1], d = hyp(u - 0.62, v - 0.55); if (d < 0.1) return [30, 14, 40]; if (d < 0.19) return T[4]; if (d < 0.25) return hex('#c8442c'); if (u > 0.88 || v < 0.06 || v > 0.95) return T[0]; if (u > 0.78) return T[1]; return Math.abs(((v * 5) % 1) - 0.5) < 0.09 ? T[1] : tone(T, l + 0.2); };
const AM = P('#4a1206 #a8400a #f28a14 #ffc832 #fff4a0'), EMPTY = P('#3a7a08 #86d818 #c6ff3a #eaffa0 #ffffff');
/** Глаз пантеры: янтарь лучами и щель; сила зажигает лаймовую точку, вторая форма — пустой свет без зрачка. */
export const eye = (s: number, o: { x: number; y: number; cross: number; pupil: number; flash: number; lid: number; empty: boolean }): Mat => ({ T: AM, glow: o.empty ? 0.95 : 0.35 + o.flash * 0.4, pat: (q) => {
  const z = q[2], cx = o.x * 0.42 - s * o.cross * 0.5, u = q[1] - cx, w = z - o.y * 0.3, d = hyp(u, w), top = 1 - 2 * o.lid;
  if (o.empty) return hyp(q[1], z) > 0.86 ? EMPTY[1] : hyp(u, w * 1.2) < 0.34 + 0.05 * Math.sin(clock * 5) ? EMPTY[4] : z > 0.35 ? EMPTY[2] : EMPTY[3];
  if (hyp(q[1] - cx + 0.34, z - 0.36) < 0.2 || hyp(q[1] - cx - 0.34, z + 0.42) < 0.1) return WHITE;
  const pw = 0.12 + o.pupil * 0.42, ph = 0.8 - o.pupil * 0.18; if (hyp(u / pw, w / ph) < 1) return o.flash > 0.45 && d < 0.2 + o.flash * 0.1 ? LIME : w < -0.4 ? [58, 18, 44] : INK;
  if (hyp(q[1], z) > 0.88) return AM[0]; if (top - z < 0.26) return AM[1]; const ray = Math.sin(Math.atan2(w, u) * 13 + 1) > 0.4 && d > 0.4; return AM[w > 0.42 ? (ray ? 2 : 1) : w > 0.05 ? (ray ? 3 : 2) : w > -0.45 ? (ray ? 4 : 3) : 4]; } });
void TAU;
