// Пиксельный холст RGBA без сглаживания. Всё, что рисует картина, проходит через него:
// и в браузере (кадр кладётся в canvas через putImageData), и в node (кадр уходит в ffmpeg).

export type RGBA = [number, number, number, number];

export const rgb = (hex: string, a = 255): RGBA => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a];
};

export class Px {
  data: Uint8ClampedArray;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  clear(): this {
    this.data.fill(0);
    return this;
  }
  fill(c: RGBA): this {
    for (let i = 0; i < this.w * this.h; i++) this.data.set(c, i * 4);
    return this;
  }
  get(x: number, y: number): RGBA {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const j = (y * this.w + x) * 4;
    const d = this.data;
    return [d[j], d[j + 1], d[j + 2], d[j + 3]];
  }
  /** Поставить пиксель поверх (альфа-смешение «source-over»). */
  set(x: number, y: number, c: RGBA | readonly number[], a = 1): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const al = ((c[3] ?? 255) / 255) * a;
    if (al <= 0) return;
    const d = this.data;
    const j = (y * this.w + x) * 4;
    if (al >= 1) {
      d[j] = c[0];
      d[j + 1] = c[1];
      d[j + 2] = c[2];
      d[j + 3] = 255;
      return;
    }
    const da = d[j + 3] / 255;
    const oa = al + da * (1 - al);
    if (oa <= 0) return;
    d[j] = (c[0] * al + d[j] * da * (1 - al)) / oa;
    d[j + 1] = (c[1] * al + d[j + 1] * da * (1 - al)) / oa;
    d[j + 2] = (c[2] * al + d[j + 2] * da * (1 - al)) / oa;
    d[j + 3] = oa * 255;
  }
  /** Сложение света (режим «lighter»): блики, вспышки, свечение. */
  add(x: number, y: number, c: RGBA | readonly number[], k = 1): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || k <= 0) return;
    const d = this.data;
    const j = (y * this.w + x) * 4;
    const a = ((c[3] ?? 255) / 255) * k;
    d[j] += c[0] * a;
    d[j + 1] += c[1] * a;
    d[j + 2] += c[2] * a;
    if (d[j + 3] < 255) d[j + 3] = Math.max(d[j + 3], Math.min(255, a * 255));
  }
  /** Умножить цвет пикселя (тень, затемнение): k — множитель по каналам. */
  mul(x: number, y: number, kr: number, kg = kr, kb = kr): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const d = this.data;
    const j = (y * this.w + x) * 4;
    d[j] *= kr;
    d[j + 1] *= kg;
    d[j + 2] *= kb;
  }
  rect(x0: number, y0: number, w: number, h: number, c: RGBA, a = 1): void {
    for (let y = Math.floor(y0); y < y0 + h; y++) for (let x = Math.floor(x0); x < x0 + w; x++) this.set(x, y, c, a);
  }
  /** Залитый эллипс по центру и полуосям. */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA, a = 1): void {
    if (rx <= 0 || ry <= 0) return;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx;
        const v = (y + 0.5 - cy) / ry;
        if (u * u + v * v <= 1) this.set(x, y, c, a);
      }
  }
  /** Линия Брезенхэма. */
  line(x0: number, y0: number, x1: number, y1: number, c: RGBA, a = 1): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y0 += sy;
      }
    }
  }
  /** Наложить другой холст (его (0,0) — в точку (x, y) этого), альфа-смешение. */
  blit(src: Px, x: number, y: number, a = 1): void {
    x = Math.round(x);
    y = Math.round(y);
    const s = src.data;
    for (let sy = 0; sy < src.h; sy++) {
      const ty = y + sy;
      if (ty < 0 || ty >= this.h) continue;
      for (let sx = 0; sx < src.w; sx++) {
        const j = (sy * src.w + sx) * 4;
        if (s[j + 3] === 0) continue;
        this.set(x + sx, ty, [s[j], s[j + 1], s[j + 2], s[j + 3]], a);
      }
    }
  }
  /** Наложить холст как свет (сложением). */
  blitAdd(src: Px, x: number, y: number, k = 1): void {
    x = Math.round(x);
    y = Math.round(y);
    const s = src.data;
    for (let sy = 0; sy < src.h; sy++)
      for (let sx = 0; sx < src.w; sx++) {
        const j = (sy * src.w + sx) * 4;
        if (s[j + 3] === 0) continue;
        this.add(x + sx, y + sy, [s[j], s[j + 1], s[j + 2], s[j + 3]], k);
      }
  }
  clone(): Px {
    const p = new Px(this.w, this.h);
    p.data.set(this.data);
    return p;
  }
}

/** Смешать два цвета: k = 0 — a, k = 1 — b. */
export const mix = (a: RGBA | readonly number[], b: RGBA | readonly number[], k: number): RGBA => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
  (a[3] ?? 255) + ((b[3] ?? 255) - (a[3] ?? 255)) * k,
];
