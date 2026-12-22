// Статуя без фона: каждая сценка — свой файл a/s-<имя>.bin (gzip). node statue.mjs <сценка> <папка>
// Внутри: число цветов, цвета по 3 байта, число кадров (2 байта), поза гостя на каждый кадр, потом кадры.
// Кадр — разница с прошлым: [пропустить][записать][байты]…, числа по 7 бит, конец кадра — 0,0. Цвет 0 пусто, 1 тень на полу.
import { gzipSync } from 'node:zlib'; import { writeFileSync } from 'node:fs';
import { H, W } from '@art/engine/camera'; import { Px } from '@art/engine/draw'; import { compose } from '@art/engine/frame'; import { LEN } from '@art/src/acts'; import { Sphinx } from '@art/src/sim';
const NAME: Record<string, string> = { stone: 'камень', theft: 'кража', pot: 'горшок', noses: 'носы', wash: 'умывание', tongue: 'язык' };
const [act, dir] = process.argv.slice(2), a = NAME[act], X0 = 4, w = 480, px = new Px(), s = new Sphinx(1), n = Math.round((act === 'stone' ? 3 : LEN[a]) * 24); s.hall = true; if (act !== 'stone') s.start(a);
const pal = new Map<number, number>(), rgb: number[] = [0, 0, 0, 0, 0, 0], who: number[] = [], out: number[] = [], sh = s.shade.map((k) => 200 * k); let old = new Uint8Array(w * H);
const num = (v: number) => { while (v > 127) { out.push((v & 127) | 128); v >>= 7; } out.push(v); };
for (let f = 0; f < n; f++) {
  compose(s, px); const now = new Uint8Array(w * H); who.push(s.scene.who ?? 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const i = y * W + x + X0, r = px.data[i * 4], g = px.data[i * 4 + 1], b = px.data[i * 4 + 2]; let c = 0;
    if (!px.obj[i] && r === 200 && g === 200 && b === 200) c = 0; else if (!px.obj[i] && Math.abs(r - sh[0]) < 2 && Math.abs(g - sh[1]) < 2 && Math.abs(b - sh[2]) < 2) c = 1;
    else { const k = (r << 16) | (g << 8) | b; c = pal.get(k) ?? 0; if (!c) { c = pal.size + 2; pal.set(k, c); rgb.push(r, g, b); } }
    now[y * w + x] = c;
  }
  let at = 0; for (let i = 0; i < now.length; ) { if (now[i] === old[i]) { i++; continue; } let e = i + 1, same = 0; while (e < now.length && same < 4) { same = now[e] === old[e] ? same + 1 : 0; e++; } e -= same; num(i - at); num(e - i); for (let k = i; k < e; k++) out.push(now[k]); at = i = e; }
  num(0); num(0); old = now; s.tick();
}
if (rgb.length / 3 > 255) throw new Error('цветов больше 255: ' + rgb.length / 3);
const all = gzipSync(Buffer.concat([Buffer.from([rgb.length / 3, ...rgb, n & 255, n >> 8, ...who]), Buffer.from(Uint8Array.from(out))]), { level: 9 });
writeFileSync(`${dir}/s-${act}.bin`, all); console.log(act, n, 'кадров', rgb.length / 3, 'цветов', (all.length / 1e6).toFixed(2), 'МБ');
