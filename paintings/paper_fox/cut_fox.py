"""Вырезать Фальца с эталона 01 (Nano Banana) в сетку картины 256×208.

Эталон 01 и фон 02 — один кадр, на 02 нет лиса и журавликов: разница двух картинок и есть маска героя.
Маска чистится (закрытие, заливка дыр, мелочь прочь), герой уменьшается в сетку картины усреднением с учётом
прозрачности, цвета сводятся к короткой палитре без дизеринга. На выходе:
  fox-cut.png     — лис (с ленточками и журавликом на шнурке), RGBA 256×208, на своём месте кадра;
  cranes-cut.png  — летающие журавлики, RGBA 256×208.
Запуск: python3 paintings/paper_fox/cut_fox.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = Path(__file__).parent
REFS = HERE.parents[1] / 'docs/design/refs/paper_fox'
W, H = 256, 208
COLORS = 28


def load():
    """Эталон 01, фон 02 и маски: лис (с ленточками), летающие журавлики, бумага (для очистки журавликов)."""
    a = np.asarray(Image.open(REFS / '01-master-f1.jpg').convert('RGB')).astype(np.int16)
    b = np.asarray(Image.open(REFS / '02-background.jpg').convert('RGB')).astype(np.int16)
    diff = np.abs(a - b).max(axis=2)
    # тело героя по цвету: бумага (светлая), киноварь, индиго; контур туши — в нескольких пикселях от них.
    # Тень на лаке — тоже разница с фоном, но она тёмная и далеко от бумаги: так она отсекается.
    r, g, bl = a[..., 0], a[..., 1], a[..., 2]
    lum = (r * 3 + g * 6 + bl) / 10
    mxc, mnc = a.max(axis=2), a.min(axis=2)
    paper = (((lum > 150) & (diff > 22)) | ((lum > 95) & (mxc - mnc < 45) & (diff > 30)))
    red = (r > 140) & (r > g + 50) & (diff > 30)
    indigo = (bl > r + 15) & (bl > g + 5) & (diff > 24) & (lum < 120)
    core = nd.binary_opening(paper | red | indigo, iterations=1)
    near = nd.binary_dilation(core, iterations=7)
    m = (diff > 30) & near
    m = nd.binary_closing(m, iterations=3)
    m = nd.binary_fill_holes(m)
    m = nd.binary_opening(m, iterations=2)
    lab, n = nd.label(m)
    sizes = nd.sum(m, lab, range(1, n + 1))
    order = np.argsort(sizes)[::-1]
    fox = lab == order[0] + 1
    cranes = []
    for i in order[1:]:
        if sizes[i] > 1500:
            c = lab == i + 1
            # у журавликов на эталоне ореол свечения — в маску идёт только сама бумага с контуром
            cranes.append(nd.binary_fill_holes(c & nd.binary_dilation(paper & c, iterations=4)))
    # тень на лаке: насколько эталон темнее фона там, где нет героя
    l02 = (b[..., 0] * 3 + b[..., 1] * 6 + b[..., 2]) / 10
    dark = np.clip(1 - (lum + 1) / (l02 + 1), 0, 1)
    dark[nd.binary_dilation(m, iterations=2)] = 0
    dark = nd.gaussian_filter(dark, 3)
    dark[:520] = 0  # тень только на столешнице, ниже середины лиса
    return a, fox, cranes, dark


def shadow_layer(dark: np.ndarray) -> np.ndarray:
    sh = Image.fromarray((dark * 255).astype(np.uint8)).resize((W, H), Image.BOX)
    sa = np.asarray(sh).astype(np.float32)
    shadow = np.zeros((H, W, 4), np.uint8)
    shadow[..., :3] = (20, 11, 10)
    shadow[..., 3] = np.where(sa > 18, np.minimum(sa * 1.8, 210), 0).astype(np.uint8)
    return shadow


def main() -> None:
    a, fox, cranes, dark = load()
    Image.fromarray(shadow_layer(dark)).save(HERE / 'shadow-cut.png')
    cr = np.zeros_like(fox)
    for c in cranes:
        cr |= c
    for name, mask in (('fox', fox), ('cranes', cr)):
        rgba = np.dstack([a.astype(np.float32), mask.astype(np.float32) * 255])
        out, _ = shrink(rgba, sharp=name == 'fox')
        if name == 'fox':
            paint_eyes(out, EYES)
            paint_nose(out, NOSE)
        Image.fromarray(out).save(HERE / f'{name}-cut.png')
        print(name, 'px', int((out[..., 3] > 0).sum()), 'rows', bbox(out))


def shrink(rgba: np.ndarray, sharp: bool = True, pal=None):
    """Усреднить в сетку W×H с учётом прозрачности, жёсткий край, короткая палитра.

    `pal` — готовая палитра (бумага, акценты) из первого кадра: кадры анимации берут её же, чтобы цвета не
    мерцали. Возвращает (кадр RGBA, палитра)."""
    h, w = rgba.shape[:2]
    al = rgba[..., 3:4] / 255
    pre = np.dstack([rgba[..., :3] * al, al * 255]).astype(np.float32)
    img = Image.fromarray(np.clip(pre, 0, 255).astype(np.uint8), 'RGBA')
    small = np.asarray(img.resize((W, H), Image.BOX)).astype(np.float32)
    alpha = small[..., 3] / 255
    # цвет клетки — самый частый близкий цвет внутри неё (эталон сам нарисован крупными пикселями: так глаз,
    # блик и печать остаются чёткими, а не размываются в среднее)
    mode = cell_mode(rgba[..., :3], rgba[..., 3] > 127) if sharp else None
    keep = alpha > 0.5
    rgb = np.zeros((H, W, 3), np.float32)
    rgb[keep] = small[keep, :3] / alpha[keep, None]
    if mode is not None:
        ok = keep & (mode[..., 0] >= 0)
        rgb[ok] = mode[ok]
    # палитра только по пикселям героя; яркие акценты (киноварь, янтарь глаз, индиго) — своей палитрой,
    # иначе медианное деление отдаёт их белой бумаге
    out = np.zeros((H, W, 4), np.uint8)
    px = np.clip(rgb, 0, 255)
    mx, mn = px.max(axis=2), px.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1)
    accent = keep & (sat > 0.32)
    made = []
    for idx, (sel, n) in enumerate(((keep & ~accent, COLORS), (accent, 24))):
        if pal is not None:
            P = pal[idx].astype(np.float32)
            if sel.any():
                d = ((px[sel][:, None, :] - P[None, :, :]) ** 2).sum(axis=2)
                out[sel, :3] = P[np.argmin(d, axis=1)].astype(np.uint8)
            made.append(pal[idx])
            continue
        pts = px[sel].astype(np.uint8)
        strip = Image.fromarray(pts.reshape(1, -1, 3), 'RGB')
        q = strip.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        out[sel, :3] = np.asarray(q.convert('RGB')).reshape(-1, 3)
        made.append(np.asarray(q.getpalette()[: 3 * n], np.uint8).reshape(-1, 3))
    out[keep, 3] = 255
    return out, made


# Глаза эталона — несколько точек сетки, янтарь в них при уменьшении теряется. Рисуем по точкам: тёмный миндаль
# с эталона остаётся, внутри — янтарная радужка (светлее книзу), узкий зрачок и белый блик слева сверху.
# (центр x, центр y, радиус по x, по y) в пикселях кадра; ближний глаз крупнее.
EYES = ((139.6, 76.6, 3.4, 3.0), (163.4, 75.8, 2.4, 2.9))
AMBER = ((96, 58, 14), (150, 98, 26), (205, 146, 46), (234, 186, 82))
INK = (18, 10, 9)


def paint_eyes(o: np.ndarray, eyes, lid: float = 0.0, look: float = 0.0) -> None:
    """Радужка, зрачок, блик; `lid` 0…1 — веко опускается сверху (бумага), у края — линия туши; ≥0,85 — закрыт."""
    for cx, cy, rx, ry in eyes:
        almond = set()
        for y in range(int(cy - ry - 2), int(cy + ry + 3)):
            for x in range(int(cx - rx - 2), int(cx + rx + 3)):
                r, g, b, a = o[y, x]
                if not a or (int(r) * 3 + int(g) * 6 + int(b)) / 10 > 90:
                    continue  # только тёмный миндаль
                almond.add((x, y))
                dx, dy = (x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry
                d = dx * dx + dy * dy
                if d > 1:
                    o[y, x, :3] = INK
                    continue
                k = (dy + 1) / 2  # 0 сверху … 1 снизу
                o[y, x, :3] = AMBER[min(3, int(k * 2.7 + (0.5 if d < 0.4 else 0)))]
                if abs(dx * rx - look) < 0.75 and abs(dy) < 0.85:
                    o[y, x, :3] = INK
        if lid < 0.4:
            hx, hy = int(cx - rx * 0.45 + look * 0.5), int(cy - ry * 0.55)
            o[hy, hx, :3] = (255, 252, 240)
            if rx > 3:
                o[hy, hx + 1, :3] = (255, 252, 240)
                o[hy + 1, hx, :3] = (236, 226, 206)
        if lid > 0.05:
            close_lid(o, cx, cy, rx, ry, lid, almond)


LID = ((236, 226, 206), (214, 200, 176))


def close_lid(o: np.ndarray, cx: float, cy: float, rx: float, ry: float, lid: float, almond: set) -> None:
    """Веко — бумага сверху вниз по миндалю; линия туши по нижнему краю века."""
    top, bot = int(cy - ry - 1.5), int(cy + ry + 1.5)
    edge = top + (bot - top) * min(1.0, lid) * (0.82 if lid < 0.85 else 0.62)
    for x in range(int(cx - rx - 2), int(cx + rx + 3)):
        col = [y for y in range(top, bot + 1) if (x, y) in almond]
        if not col:
            continue
        shut = lid >= 0.85
        for y in col:
            if y < edge or shut:
                o[y, x, :3] = LID[0] if (y < edge - 1 or (shut and y > edge)) else LID[1]
        ly = int(min(max(col), max(min(col), round(edge))))
        o[ly, x, :3] = INK


NOSE = (154, 84, 166, 96)


def paint_nose(o: np.ndarray, box) -> None:
    """Нос — чёрная капля туши с бликом (при уменьшении он сереет в синеву)."""
    x0, y0, x1, y1 = box
    pts = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b, a = (int(v) for v in o[y, x])
            if a and (r * 3 + g * 6 + b) / 10 < 95:
                o[y, x, :3] = INK
                pts.append((x, y))
    if pts:
        hx = min(p[0] for p in pts) + 1
        hy = min(p[1] for p in pts if p[0] == hx) if any(p[0] == hx for p in pts) else min(p[1] for p in pts)
        o[hy, hx, :3] = (120, 104, 110)


def cell_mode(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Для каждой клетки сетки W×H: средний цвет самой большой группы близких цветов (шаг 24 по каналу)."""
    h, w = mask.shape
    xs = np.linspace(0, w, W + 1).round().astype(int)
    ys = np.linspace(0, h, H + 1).round().astype(int)
    out = np.full((H, W, 3), -1, np.float32)
    for j in range(H):
        for i in range(W):
            m = mask[ys[j] : ys[j + 1], xs[i] : xs[i + 1]]
            if m.sum() < m.size * 0.5:
                continue
            c = rgb[ys[j] : ys[j + 1], xs[i] : xs[i + 1]][m].astype(np.float32)
            # середина клетки весит больше края (край — граница соседнего пикселя эталона)
            key = (c // 24).astype(np.int32)
            k = key[:, 0] * 4096 + key[:, 1] * 64 + key[:, 2]
            vals, inv, cnt = np.unique(k, return_inverse=True, return_counts=True)
            best = np.argmax(cnt)
            out[j, i] = c[inv == best].mean(axis=0)
    return out


def bbox(o: np.ndarray):
    ys, xs = np.nonzero(o[..., 3])
    return (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())) if len(xs) else None


if __name__ == '__main__':
    main()
