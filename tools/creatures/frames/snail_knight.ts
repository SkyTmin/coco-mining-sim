// Рама «Улитки в доспехах» — «Рама часослова»: золочёный профиль, по нему лента лазури с золотыми точками и тонкая
// нить киновари у самой страницы; в углах — золотые медальоны со спиралью-раковиной, посередине сторон — листья
// плюща. По золоту бежит полоса полировки вокруг всей картины, раз в 3 секунды (как свет на сусальном золоте,
// когда книгу поворачивают). По этой раме в трюке катится раковина.
import { hx, mixc } from '../kit/f11-mobkit';
import type { Border } from '../types';
import type { Px } from '../rig/px';

const ink = hx('#2a1a12'), goldDeep = hx('#7a5212'), gold = hx('#e2b03a'), goldLit = hx('#ffe58a'), white = hx('#fffbe0');
const lapis = hx('#1d3a96'), lapisLit = hx('#6f93e8'), red = hx('#c8362a'), green = hx('#3f8f6a'), greenLit = hx('#8cc49a');

function medallion(p: Px, x: number, y: number, lit: number) {
  p.ell(x, y, 7.5, 7.5, ink);
  p.ell(x, y, 6.5, 6.5, mixc(gold, goldLit, lit));
  p.ell(x, y, 4.5, 4.5, lapis);
  for (let a = 0.3; a < 9; a += 0.25) { const r = 0.4 + a * 0.45; p.set(x + Math.cos(a) * r, y + Math.sin(a) * r, a > 7 ? gold : goldLit); }
  p.set(x - 3, y - 5, white);
}
function ivy(p: Px, x: number, y: number, along: 'h' | 'v') {
  const [dx, dy] = along === 'h' ? [1, 0] : [0, 1];
  for (const s of [-1, 1]) {
    const cx = x + dx * s * 5, cy = y + dy * s * 5;
    p.ell(cx, cy, 3, 2.4, ink); p.ell(cx, cy, 2.2, 1.7, s > 0 ? green : gold); p.set(cx - 1, cy - 1, s > 0 ? greenLit : goldLit);
  }
  p.ell(x, y, 2, 2, ink); p.ell(x, y, 1.2, 1.2, red);
}
const frame: Border = {
  wood: ['#4a2e0c', '#a8761e', '#e2b03a', '#ffe58a'],
  accent: '#fffbe0',
  decorate(p, b, t) {
    const per = 2 * (p.w + p.h), sweep = ((t / 3) % 1) * per;
    // позиция точки на обводе — для полосы полировки
    const along = (x: number, y: number) => (y < b ? x : x > p.w - b ? p.w + y : y > p.h - b ? p.w + p.h + (p.w - x) : 2 * p.w + p.h + (p.h - y));
    const shine = (x: number, y: number) => {
      const d = Math.abs(((along(x, y) - sweep + per * 1.5) % per) - per / 2);
      return d < 10 ? 1 - d / 10 : 0;
    };
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const m = Math.min(x, y, p.w - 1 - x, p.h - 1 - y);
      if (m >= b) continue;
      const s = shine(x, y);
      if (s > 0 && m > 1 && m < b - 5) { const c = p.get(x, y); p.set(x, y, mixc([c[0], c[1], c[2], 255], s > 0.6 ? white : goldLit, s * 0.8)); }
      // лента лазури посередине профиля, нить киновари у страницы
      if (m === 7 || m === 8) p.set(x, y, m === 7 ? lapis : mixc(lapis, lapisLit, 0.35));
      if (m === b - 2) p.set(x, y, red);
      if (m === b - 1) p.set(x, y, ink);
      if (m === 0) p.set(x, y, ink);
    }
    // золотые точки по лазури
    for (let x = 12; x < p.w - 12; x += 6) { p.set(x, 7, goldLit); p.set(x + 3, p.h - 8, goldLit); }
    for (let y = 12; y < p.h - 12; y += 6) { p.set(7, y, goldLit); p.set(p.w - 8, y + 3, goldLit); }
    const corner = b >> 1;
    for (const [x, y] of [[corner, corner], [p.w - 1 - corner, corner], [corner, p.h - 1 - corner], [p.w - 1 - corner, p.h - 1 - corner]])
      medallion(p, x, y, shine(x, y));
    ivy(p, p.w >> 1, 4, 'h'); ivy(p, p.w >> 1, p.h - 5, 'h'); ivy(p, 4, p.h >> 1, 'v'); ivy(p, p.w - 5, p.h >> 1, 'v');
  },
};
export default frame;
