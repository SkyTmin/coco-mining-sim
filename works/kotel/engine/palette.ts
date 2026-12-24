// Общая палитра всех картин [владелец 24.12: «общая палитра и делай теперь по ней»]. Почему она такая — docs/design/wiki/23-cvet.md.
// 14 семей по 6 ступеней: ночь, тень, полутень, сам цвет, свет, блик. Тени всех семей уходят в одну сине-лиловую ночь,
// блики — в один тёплый свет, поэтому любые две семьи уже родня. Свои цвета мимо палитры не заводить.
import type { RGB } from './math';
const P = (s: string): RGB[] => s.split(' ').map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB);
export const FAMILY = {
  алый: P('#380e27 #760138 #b1053d #de3b47 #fe9d84 #fee1d1'),
  коралл: P('#380f23 #7b2133 #bd4138 #ef7048 #feb58b #fee6ce'),
  янтарь: P('#39101d #812e22 #c45e06 #f4992a #fec97e #fbebc9'),
  золото: P('#391118 #853d15 #c37e03 #f3c443 #f9de8a #f7f0ce'),
  трава: P('#002532 #03564c #1d8e45 #89b645 #c2d887 #ebefcd'),
  изумруд: P('#002437 #034c50 #007965 #33a36d #99d19d #dfefd4'),
  бирюза: P('#0d2235 #004e62 #0c7e86 #2bada7 #8bd8cd #d4f2ea'),
  лазурь: P('#141f39 #154673 #0572a7 #259ed1 #7fd1ee #cef1f8'),
  синь: P('#191b41 #273178 #324bad #4469d1 #81b5fe #d2e9fe'),
  фиалка: P('#21193f #422b75 #6641a9 #885fce #caa3f4 #f3ddfe'),
  пион: P('#34102f #6d1e58 #a8357f #d85ba2 #ffa3c0 #fde1e3'),
  дерево: P('#311720 #56312f #7e4d3c #9e6e50 #d1b095 #f0e5d7'),
  камень: P('#1e1d35 #3d3d4e #5d5d75 #7d7d98 #b4bace #e3e8f0'),
  кость: P('#32171c #614b43 #9a826c #cdbb9e #e4d8c2 #f2eee4'),
};
export type Family = keyof typeof FAMILY;
export const NIGHT: RGB = [19, 13, 41], WHITE: RGB = [252, 250, 241];
/** Пять ступеней для лепки. from 0 — темнее (от ночи до света), 1 — обычно (от тени до блика). */
export const ton = (f: Family, from: 0 | 1 = 1): RGB[] => FAMILY[f].slice(from, from + 5);
/** Одна ступень: 0 ночь … 5 блик. */
export const hue = (f: Family, k: number): RGB => FAMILY[f][k];
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const memo = new Map<string, RGB>();
/** Цвет словом: 'синь2', 'янтарь3.5' (между ступенями), 'ночь', 'белый'. */
export const tint = (w: string): RGB => { let c = memo.get(w); if (!c) { const m = /^([а-я]+)([\d.]*)$/.exec(w)!, k = +m[2], f = FAMILY[m[1] as Family]; c = w === 'ночь' ? NIGHT : w === 'белый' ? WHITE : mixRGB(f[Math.floor(k)], f[Math.ceil(k)], k % 1); memo.set(w, c); } return c; };
/** Своя шкала словами через пробел: tints('ночь синь0 синь1 лазурь3'). */
export const tints = (s: string): RGB[] => s.split(' ').map(tint);
