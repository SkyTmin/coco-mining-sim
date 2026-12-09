"""Фальц — бумажная кукла из эталона 01.

Лис вырезан с эталона (см. cut_fox.py) и разрезан на части: три хвоста, корпус с лапами, ленточки, два уха, голова,
четыре летающих журавлика. Каждая часть поворачивается и сдвигается вокруг своего шарнира в полном разрешении
эталона (1120×895), кадр собирается там же и только потом сжимается в сетку картины 256×208 — так поворот не
даёт «лесенок» мелких пикселей. Палитра у всех кадров одна (из неподвижного кадра), иначе цвета мерцают.
Глаза, моргание и нос дорисовываются по точкам уже в сетке картины.

Спрятанное за передней частью (кусок среднего хвоста под левым, шея под головой) достраивается ближайшим
цветом самой части: при небольших движениях в щели видна бумага, а не дыра.

Запуск: python3 paintings/paper_fox/puppet.py [клип ...]   → paintings/paper_fox/frames/<клип>/NNN.png
"""
from __future__ import annotations

import math
import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

sys.path.insert(0, str(Path(__file__).parent))
from cut_fox import AMBER, EYES, INK, LID, NOSE, H, HERE, W, load, paint_eyes, paint_nose, shrink  # noqa: E402

AMBER_LIST = AMBER
AMBER_SET = AMBER

RW, RH = 1120, 895
SX, SY = RW / W, RH / H
FPS = 24
FEET_Y = 780  # линия лап на эталоне: дыхание растягивает корпус от неё


def poly_mask(pts) -> np.ndarray:
    im = Image.new('L', (RW, RH), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(im) > 0


# ------------------------------------------------------------------ разметка частей (координаты эталона)
TAIL_MID = [(190, 205), (262, 222), (312, 262), (346, 320), (366, 390), (378, 440), (372, 470), (340, 466), (300, 428),
            (255, 378), (238, 330), (232, 290), (212, 250)]
TAIL_RIGHT = [(368, 212), (402, 228), (442, 268), (458, 320), (448, 392), (424, 440), (404, 462), (382, 458), (366, 402),
              (360, 320), (362, 258)]
TAIL_LEFT = [(92, 386), (140, 362), (212, 352), (246, 338), (302, 392), (352, 444), (368, 470), (352, 502), (310, 508),
             (250, 492), (198, 472), (162, 446), (126, 420)]
# корпус у основания хвостов: крестец лежит поверх хвостов
RUMP = [(336, 486), (350, 458), (380, 444), (420, 438), (480, 440), (480, 640), (336, 640)]
EAR_L = [(522, 306), (502, 226), (506, 132), (548, 146), (590, 186), (612, 228), (600, 246)]
EAR_R = [(662, 228), (700, 180), (748, 130), (762, 168), (768, 240), (764, 306), (730, 270)]
HEAD = [(496, 300), (522, 300), (604, 232), (640, 198), (668, 222), (762, 300), (778, 340), (762, 372), (722, 412),
        (690, 428), (622, 432), (560, 418), (510, 372), (492, 340)]
NECK = [(556, 398), (706, 398), (706, 478), (556, 478)]
# лапы: бедро ближней задней (крупный клин ляжки) и по две части на каждую лапу — верх и низ (от скакательного
# сустава / запястья). Многоугольники с запасом: точная кромка берётся из маски лиса.
HAUNCH = [(338, 470), (380, 450), (432, 452), (440, 520), (432, 600), (400, 625), (372, 604), (320, 615), (318, 560)]
LEG_HN = [(296, 606), (372, 598), (384, 660), (378, 750), (296, 750)]
LEG_HF = [(412, 600), (425, 566), (485, 560), (492, 620), (518, 700), (515, 728), (448, 728), (438, 690), (412, 640)]
LEG_FN = [(508, 612), (602, 612), (616, 700), (642, 760), (642, 808), (556, 808), (538, 740), (512, 680)]
LEG_FF = [(612, 618), (660, 600), (718, 640), (728, 700), (714, 742), (648, 742), (642, 690), (612, 650)]
# сустав верха (бедро/плечо, H), сустав низа (J), низ подушечки (P), земля этой лапы, фаза в шаге, задняя ли.
# Лис смотрит вправо, к нам видна левая сторона: ближние лапы — левые. Порядок шага: ЛЗ 0, ЛП ¼, ПЗ ½, ПП ¾.
LEGS = {
    'hn': dict(H=(392, 478), J=(342, 606), P=(338, 738), ground=738, phase=0.0, hind=True, cx=384, give=0.4),
    'hf': dict(H=(452, 500), J=(470, 648), P=(486, 716), ground=716, phase=0.5, hind=True, cx=470, give=0.8),
    'fn': dict(H=(556, 560), J=(568, 728), P=(598, 795), ground=795, phase=0.25, hind=False, cx=590),
    'ff': dict(H=(648, 540), J=(702, 665), P=(690, 735), ground=758, phase=0.75, hind=False, cx=686),
}
# линия сгиба правого уха (уголок страницы): от A на левой кромке к B на правой; A — шарнир кончика
EAR_FOLD = (690, 194)
EAR_FOLD_B = (767, 214)
RIBBONS = [(690, 418), (760, 424), (822, 436), (836, 470), (856, 520), (856, 556), (826, 556), (788, 514), (740, 500),
           (700, 494), (690, 470)]


@dataclass
class Part:
    name: str
    rgba: np.ndarray  # (RH, RW, 4) float32, прозрачное — 0
    pivot: tuple[float, float]
    bbox: tuple[int, int, int, int] = field(default=(0, 0, RW, RH))


def make_part(name: str, src: np.ndarray, own: np.ndarray, pivot, fill: np.ndarray | None = None) -> Part:
    """Часть: пиксели эталона в `own`; `fill` — спрятанное, достраивается ближайшим пикселем части."""
    area = own | fill if fill is not None else own
    rgb = src.astype(np.float32).copy()
    if fill is not None and fill.any():
        # цвет берётся из глубины части, а не с края: на краю — контур туши, он дал бы чёрные штрихи в щелях
        inner = nd.binary_erosion(own, iterations=6)
        if not inner.any():
            inner = own
        _, (iy, ix) = nd.distance_transform_edt(~inner, return_indices=True)
        rgb[fill] = src[iy[fill], ix[fill]]
    rgba = np.dstack([rgb, area.astype(np.float32) * 255])
    ys, xs = np.nonzero(area)
    pad = 60
    bb = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(RW, xs.max() + pad), min(RH, ys.max() + pad))
    return Part(name, rgba, pivot, bb)


def build_parts():
    a, fox, cranes, _ = load()
    tm, tr, tl = poly_mask(TAIL_MID), poly_mask(TAIL_RIGHT), poly_mask(TAIL_LEFT)
    rump = poly_mask(RUMP)
    # кромки хвостов (тушь и бумага вне многоугольников) — ближайшему хвосту, а не корпусу: иначе при качании
    # на месте хвоста остаются полоски
    yy, xx = np.mgrid[0:RH, 0:RW]
    loose = fox & ~(tm | tr | tl) & ~rump & (xx < 470) & (yy < 520)
    loose &= nd.binary_dilation(tm | tr | tl, iterations=24)
    d = np.stack([nd.distance_transform_edt(~m) for m in (tm, tr, tl)])
    near = d.argmin(0)
    tm, tr, tl = tm | (loose & (near == 0)), tr | (loose & (near == 1)), tl | (loose & (near == 2))
    hd = poly_mask(HEAD)
    # уши берутся с контуром туши (многоугольник чуть шире, но не заходит в голову)
    el = nd.binary_dilation(poly_mask(EAR_L), iterations=14) & ~hd
    er = nd.binary_dilation(poly_mask(EAR_R), iterations=14) & ~hd
    neck, rib = poly_mask(NECK), poly_mask(RIBBONS)
    tails = (tm | tr | tl) & ~rump
    haunch = poly_mask(HAUNCH) & fox
    legs_area = haunch | ((poly_mask(LEG_HN) | poly_mask(LEG_HF) | poly_mask(LEG_FN) | poly_mask(LEG_FF)) & fox)
    parts: dict[str, Part] = {}
    ys, xs = np.mgrid[0:RH, 0:RW]

    def lower_side(leg):
        (hx, hy), (jx, jy), (px_, py_) = LEGS[leg]['H'], LEGS[leg]['J'], LEGS[leg]['P']
        dx, dy = px_ - hx, py_ - hy
        return (xs - jx) * dx + (ys - jy) * dy > 0

    def up_ext(m, n):
        # кусок продолжен вверх (под тем, что его закрывает): при повороте не открывается щель
        st = np.zeros((3, 3), bool); st[:, 1] = True
        return nd.binary_dilation(m, structure=st, iterations=n) & ~m

    for leg, poly in (('hn', LEG_HN), ('hf', LEG_HF), ('fn', LEG_FN), ('ff', LEG_FF)):
        own = poly_mask(poly) & fox & ~haunch
        lo = own & lower_side(leg)
        up = own & ~lo
        # низ заходит под верх на 14 точек: сгиб сустава не открывает дыру
        parts[f'leg_{leg}_lo'] = make_part(f'leg_{leg}_lo', a, lo, LEGS[leg]['J'], up_ext(lo, 14) & (up | haunch) & fox)
        if leg == 'fn':
            # ближняя передняя рисуется поверх корпуса вместе со своим плечом (кусок груди у сустава): срез плеча
            # лежит у самого шарнира и почти не сдвигается, прямого среза поперёк груди не видно
            hx_, hy_ = LEGS[leg]['H']
            shoulder = fox & ((xs - hx_) ** 2 + (ys - hy_) ** 2 < 52 ** 2) & (ys >= 548) & ~legs_area & ~(rib | hd)
            # плечо — своя часть: поворачивается втрое слабее лапы, иначе при лапе далеко вперёд его угол торчит под
            # грудью прямоугольником
            parts['leg_fn_sh'] = make_part('leg_fn_sh', a, shoulder & ~up, LEGS[leg]['H'])
            parts['leg_fn_up'] = make_part('leg_fn_up', a, up, LEGS[leg]['H'])
        elif leg != 'hn':
            parts[f'leg_{leg}_up'] = make_part(f'leg_{leg}_up', a, up, LEGS[leg]['H'], up_ext(up, 40) & fox & ~legs_area)
    parts['leg_hn_up'] = make_part('leg_hn_up', a, haunch | (poly_mask(LEG_HN) & fox & ~lower_side('hn')), LEGS['hn']['H'])
    # хвосты сзади вперёд: средний, правый, левый
    # спрятанное у каждого хвоста: под передним хвостом и под крестцом (при качании основание выходит из-под него)
    parts['tail_mid'] = make_part('tail_mid', a, fox & tm & ~rump & ~tl & ~tr, (362, 452), fox & tm & (rump | tl | tr))
    parts['tail_right'] = make_part('tail_right', a, fox & tr & ~rump & ~tl, (400, 450), fox & tr & (rump | tl))
    parts['tail_left'] = make_part('tail_left', a, fox & tl & ~rump, (352, 472), fox & tl & rump)
    body_own = fox & ~tails & ~hd & ~el & ~er & ~(rib & ~neck) & ~legs_area & ~((ys < 330) & (xs > 480) & (xs < 800))
    # под головой (шея) и под бедром (когда ляжка качается) — достроенная бумага корпуса
    # и под верхом лап у живота: когда лапа уходит, там бумага корпуса, а не дыра
    belly = legs_area & nd.binary_dilation(body_own, iterations=30)
    # под ближней передней лапой грудь кончается у плеча: ниже — пустота между лапами (иначе, когда лапа уходит
    # вперёд, открывается прямоугольная заплатка с прямыми краями); углы заплатки скруглены
    belly &= ~(poly_mask(LEG_FN) & (ys > 604))
    rnd = np.hypot(*np.mgrid[-14:15, -14:15]) <= 14
    belly &= nd.binary_opening(body_own | belly, structure=rnd) | body_own
    parts['body'] = make_part('body', a, body_own, (600, FEET_Y), fox & ((hd & neck) | haunch | belly))
    # концы ленточек оторваны от лиса на эталоне (между ними фон) — это ленточки, а не журавлики
    rib_zone = nd.binary_dilation(rib, iterations=30)
    loose = [c for c in cranes if rib_zone[tuple(np.round(np.mean(np.nonzero(c), axis=1)).astype(int))]]
    cranes = [c for c in cranes if not any(c is l for l in loose)]
    rib_own = fox & rib & ~hd & ~neck
    for c in loose:
        rib_own |= c
    parts['ribbons'] = make_part('ribbons', a, rib_own, (690, 456))
    parts['ear_l'] = make_part('ear_l', a, fox & el, (566, 262))
    # правое ухо умеет загибаться уголком страницы: кончик выше линии сгиба — отдельная часть
    (ax_, ay_), (bx_, by_) = EAR_FOLD, EAR_FOLD_B
    fold = (xs - ax_) * (by_ - ay_) - (ys - ay_) * (bx_ - ax_) > 0  # сторона линии сгиба, где кончик
    parts['ear_r'] = make_part('ear_r', a, fox & er & ~fold, (706, 254))
    parts['ear_r_tip'] = make_part('ear_r_tip', a, fox & er & fold, EAR_FOLD)
    # основание ушей остаётся у головы (полоса над её краем): при подёргивании уха нет щели с фоном
    base = nd.binary_dilation(hd & ~el & ~er, iterations=14) & (el | er)
    # контур макушки (тушь над многоугольником головы) — тоже голова, иначе он остаётся висеть на корпусе
    crown = fox & (ys < 330) & (xs > 480) & (xs < 800) & ~el & ~er & ~(tm | tr | tl)
    parts['head'] = make_part('head', a, fox & ((hd & ~el & ~er) | base | crown), (624, 424))
    for i, c in enumerate(sorted(cranes, key=lambda m: np.nonzero(m)[1].mean())):
        ys, xs = np.nonzero(c)
        parts[f'crane{i}'] = make_part(f'crane{i}', a, c, (xs.mean(), ys.mean()))
    return parts


# ------------------------------------------------------------------ поза → кадр
@dataclass
class Tf:
    rot: float = 0.0  # градусы, + по часовой на экране
    dx: float = 0.0
    dy: float = 0.0
    sy: float = 1.0  # растяжение по вертикали от шарнира (дыхание)
    warp: object = None  # (xs, ys) выхода → (xs, ys) источника, после поворота
    sx: float = 1.0  # сжатие по горизонтали от шарнира
    back: bool = False  # видна изнанка: бумага без киновари и туши граней (загнутый уголок уха)


def forward(part: Part, tf: Tf, x: float, y: float) -> tuple[float, float]:
    """Точка части (эталон) → где она в кадре."""
    px, py = part.pivot
    vx, vy = (x - px) * tf.sx, (y - py) * tf.sy
    c, s = math.cos(math.radians(tf.rot)), math.sin(math.radians(tf.rot))
    return px + c * vx - s * vy + tf.dx, py + s * vx + c * vy + tf.dy


def place(canvas: np.ndarray, part: Part, tf: Tf) -> None:
    """Нарисовать часть поверх холста: обратное отображение с ближайшим пикселем (в полном разрешении)."""
    x0, y0, x1, y1 = part.bbox
    pad = int(abs(tf.dx) + abs(tf.dy) + 40)
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(RW, x1 + pad), min(RH, y1 + pad)
    ys, xs = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    px, py = part.pivot
    vx, vy = xs - px - tf.dx, ys - py - tf.dy
    c, s = math.cos(math.radians(-tf.rot)), math.sin(math.radians(-tf.rot))
    sx_, sy_ = px + (c * vx - s * vy) / tf.sx, py + (s * vx + c * vy) / tf.sy
    if tf.warp is not None:
        sx_, sy_ = tf.warp(sx_, sy_)
    ix, iy = np.rint(sx_).astype(np.int32), np.rint(sy_).astype(np.int32)
    ok = (ix >= 0) & (iy >= 0) & (ix < RW) & (iy < RH)
    src = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
    src[ok] = part.rgba[iy[ok], ix[ok]]
    on = src[..., 3] > 127
    if tf.back:
        # изнанка бумаги: ровный тон, у кромки — тень сгиба
        edge = on & ~nd.binary_erosion(on, iterations=4)
        src[on, :3] = (226, 214, 190)
        src[edge, :3] = (150, 132, 112)
    region = canvas[y0:y1, x0:x1]
    region[on] = src[on]


ORDER = ['tail_mid', 'tail_right', 'leg_hf_lo', 'leg_hf_up', 'leg_ff_lo', 'leg_ff_up', 'tail_left', 'leg_fn_lo',
         'leg_hn_lo', 'body', 'leg_fn_sh', 'leg_fn_up', 'leg_hn_up', 'ribbons', 'ear_l', 'ear_r', 'ear_r_tip', 'head']
LEG_PARTS = [n for n in ORDER if n.startswith('leg_')]


SHADOW = None


def shadow_grid() -> np.ndarray:
    global SHADOW
    if SHADOW is None:
        SHADOW = np.asarray(Image.open(HERE / 'shadow-cut.png').convert('RGBA')).copy()
        # нижняя строка вырезки — край картинки эталона, не тень: полоса во всю ширину перечёркивала бы лак,
        # когда лис стоит глубже домашней точки
        SHADOW[204:] = 0
    return SHADOW


AXIS = 104  # ось зеркала (точка ног дома в сетке картины): разворот и клипы `l-` отражаются вокруг неё


def hscale(img: np.ndarray, sx: float, cx: float) -> np.ndarray:
    """Сжать/отразить картинку по горизонтали вокруг x = cx (ближайший пиксель)."""
    h, w = img.shape[:2]
    xs = np.arange(w, dtype=np.float32)
    src = np.rint(cx + (xs + 0.5 - cx) / sx - 0.5).astype(np.int32)
    ok = (src >= 0) & (src < w)
    out = np.zeros_like(img)
    out[:, ok] = img[:, src[ok]]
    return out


def fold_warp(c: float):
    """Кончик уха поворачивается вокруг линии сгиба AB: расстояние от линии × c (c < 0 — перегнулся, видна изнанка)."""
    if c > 0.999:
        return None
    A = np.array(EAR_FOLD, float)
    d = np.array(EAR_FOLD_B, float) - A
    d /= np.linalg.norm(d)
    n = np.array([d[1], -d[0]])  # нормаль к стороне кончика (вершина уха выше линии)
    if n[1] > 0:
        n = -n

    def w(xs, ys):
        dist = (xs - A[0]) * n[0] + (ys - A[1]) * n[1]
        k = dist / c - dist
        return xs + n[0] * k, ys + n[1] * k
    return w


MOUTH_INK = (52, 16, 18)
TONGUE = (206, 96, 92)


def paint_face(out: np.ndarray, parts, htf: Tf, face: dict, sx: float = 1.0, zm=None) -> None:
    """Лицо по точкам сетки (с эталона 04): глаза — lid (веко), look (зрачок вбок, точки), wide (испуг — глаза
    круглее и крупнее), happy (радость — глаза дугами вверх); рот — mouth 0…1 (зев с языком); нос."""
    head = parts['head']
    kx, ky, zx, zy = zm if zm is not None else (1.0, 1.0, 0.0, 0.0)  # лис крупнее/мельче вокруг точки (zx, zy)
    mx = lambda X: zx + (AXIS + (X - AXIS) * sx - zx) * kx  # noqa: E731
    my = lambda Y: zy + (Y - zy) * ky  # noqa: E731
    eyes = []
    for cx, cy, rx, ry in EYES:
        X, Y = forward(head, htf, cx * SX, cy * SY)
        eyes.append((mx(X / SX), my(Y / SY), rx * kx, ry * ky))
    wide = face.get('wide', 0.0)
    if wide > 0.05:
        # испуг: миндаль раскрывается вверх и вниз на точку — радужка круглая
        grown = []
        for cx, cy, rx, ry in eyes:
            gx, gy = rx * (1 + 0.15 * wide), ry * (1 + 0.45 * wide)
            for y in range(int(cy - gy - 1), int(cy + gy + 2)):
                for x in range(int(cx - gx - 1), int(cx + gx + 2)):
                    if ((x + 0.5 - cx) / gx) ** 2 + ((y + 0.5 - cy) / gy) ** 2 <= 1 and out[y, x, 3]:
                        out[y, x, :3] = INK
            grown.append((cx, cy, gx, gy))
        eyes = grown
    look = face.get('look', 0.0) * (1 if sx > 0 else -1)
    seen = face.get('eyes', (1, 1))
    blank = [e for e, v in zip(eyes, seen) if not v]
    eyes = [e for e, v in zip(eyes, seen) if v]
    for cx, cy, rx, ry in blank:
        # глаз ещё не нарисован: чистая бумага на месте глаза (появление — кисть ставит зрачки)
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if ((x + 0.5 - cx) / (rx + 0.6)) ** 2 + ((y + 0.5 - cy) / (ry + 0.6)) ** 2 <= 1 and out[y, x, 3]:
                    out[y, x, :3] = LID[0]
    if face.get('happy', 0.0) > 0.5:
        paint_eyes(out, eyes, 1.0)
        for cx, cy, rx, ry in eyes:
            # радость: веко бумагой, по нему дуга туши горбом вверх (как на эталоне 04)
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                u = (x + 0.5 - cx) / (rx + 1)
                if abs(u) > 1:
                    continue
                y = round(cy + 0.8 - 1.8 * (1 - u * u))
                for yy in range(int(cy - ry - 1), int(cy + ry + 2)):
                    if out[yy, x, 3] and (out[yy, x, :3] == INK).all():
                        out[yy, x, :3] = LID[0]
                out[y, x, :3] = INK
    else:
        paint_eyes(out, eyes, face.get('lid', 0.0), look=look)
    nx, ny = forward(head, htf, (NOSE[0] + NOSE[2]) / 2 * SX, (NOSE[1] + NOSE[3]) / 2 * SY)
    ox, oy = round(mx(nx / SX) - (NOSE[0] + NOSE[2]) / 2), round(my(ny / SY) - (NOSE[1] + NOSE[3]) / 2)
    paint_nose(out, (NOSE[0] + ox, NOSE[1] + oy, NOSE[2] + ox, NOSE[3] + oy))
    m = face.get('mouth', 0.0)
    if m > 0.08:
        # пасть под носом: щель от носа назад вдоль челюсти, нижняя челюсть опускается на m·5 точек
        poly = [(158, 95), (146, 94), (147, 95 + 1.5 * m), (154, 96 + 5 * m), (158, 96 + 1.5 * m)]
        hx_ = nx / SX - (NOSE[0] + NOSE[2]) / 2
        poly = [(mx(x + hx_), my(y + round(ny / SY - (NOSE[1] + NOSE[3]) / 2))) for x, y in poly]
        im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(im).polygon(poly, fill=255)
        hole = np.asarray(im) > 0
        hole &= out[..., 3] > 0
        ys_, xs_ = np.nonzero(hole)
        if len(ys_):
            out[hole, :3] = MOUTH_INK
            bottom = ys_.max()
            for y_, x_ in zip(ys_, xs_):
                if y_ >= bottom - (1 if m > 0.5 else 0) and m > 0.35:
                    out[y_, x_, :3] = TONGUE
            # нижняя челюсть — кромка туши под пастью
            for x_ in set(xs_):
                yb = ys_[xs_ == x_].max() + 1
                if yb < H and out[yb, x_, 3]:
                    out[yb, x_, :3] = INK


# ---- второй облик: фонарь (эталоны 06, 07). Бумага светится изнутри золотом, киноварь и индиго остаются.
LANTERN = np.array([(70, 36, 14), (122, 74, 30), (182, 118, 50), (224, 166, 76), (246, 207, 122), (255, 231, 168),
                    (255, 248, 220)], np.float32)
GLOW_EYE = ((150, 96, 20), (220, 160, 40), (255, 214, 90), (255, 244, 170))
# девять хвостов веером: углы от среднего хвоста (°), от горизонтали слева до верха за ухом (эталон 06)
FAN9 = (-53, -37, -21, -6, 9, 24, 39, 54, 69)
SPARK = ((255, 244, 192), (255, 226, 122), (240, 194, 70))


def lantern(out: np.ndarray, k: float) -> None:
    """Перекрасить бумагу в свет фонаря (k — доля): по яркости в золотую шкалу; киноварь ярче; индиго — как есть."""
    if k <= 0.01:
        return
    rgb = out[..., :3].astype(np.float32)
    a = out[..., 3] > 0
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lum = (r * 3 + g * 6 + b) / 10
    indigo = (b > r + 15) & (b > g + 5)
    red = (r > g + 50) & (r > 120)
    amber = np.zeros_like(a)
    for c in AMBER_SET:
        amber |= (np.abs(rgb - c).sum(-1) < 4)
    paper = a & ~indigo & ~red & ~amber
    idx = np.clip((lum - 40) / (250 - 40) * (len(LANTERN) - 1), 0, len(LANTERN) - 1)
    lo = np.floor(idx).astype(int)
    hi = np.minimum(lo + 1, len(LANTERN) - 1)
    u = (idx - lo)[..., None]
    lan = LANTERN[lo] * (1 - u) + LANTERN[hi] * u
    rgb[paper] = rgb[paper] * (1 - k) + lan[paper] * k
    rgb[red & a] = np.minimum(255, rgb[red & a] * (1 + 0.25 * k))
    for i, c in enumerate(AMBER_LIST):
        m = a & (np.abs(out[..., :3].astype(np.float32) - c).sum(-1) < 4)
        rgb[m] = np.array(c, np.float32) * (1 - k) + np.array(GLOW_EYE[i], np.float32) * k
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)


def sparks(out: np.ndarray, f: int, k: float, n: int = 10, box=(20, 20, 120, 120)) -> None:
    """Искры поднимаются от хвостов-веера и гаснут (по кадрам, детерминированно)."""
    if k <= 0.01:
        return
    x0, y0, x1, y1 = box
    for i in range(n):
        life = 28 + (i * 7) % 12
        age = (f + i * 11) % life
        u = age / life
        x = x0 + ((i * 37) % max(1, x1 - x0)) + 2 * math.sin(u * 6 + i)
        y = y1 - ((i * 23) % max(1, y1 - y0)) * 0.6 - u * 34
        al = k * (1 - u) * (min(1.0, u * 8))
        if al < 0.12:
            continue
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < W and 0 <= yi < H:
            c = SPARK[i % 3]
            if out[yi, xi, 3] == 0:
                out[yi, xi] = (*c, int(255 * min(1, al * 1.4)))


def fire_stream(out: np.ndarray, A, M, f: int, k: float, toward: int = 1) -> None:
    """Струя огня между фитилём A и пастью M (точки сетки): лента огня выгибается перед мордой и входит в пасть
    спереди; по ней бегут сгустки; toward 1 — от свечи к пасти, −1 — обратно."""
    if k <= 0.01:
        return
    (ax, ay), (mx, my) = A, M
    cx, cy = max(ax, mx) + 22, (ay + my) / 2 + 6  # дуга обходит морду спереди
    cols = ((255, 251, 230), (255, 228, 138), (255, 179, 71), (224, 102, 42))
    steps = 60
    for i in range(steps + 1):
        s = i / steps
        x = (1 - s) ** 2 * ax + 2 * (1 - s) * s * cx + s * s * mx
        y = (1 - s) ** 2 * ay + 2 * (1 - s) * s * cy + s * s * my
        x += math.sin(s * 11 - toward * f * 0.9) * 1.3 * math.sin(math.pi * s)
        # сгустки бегут по ленте: в них лента толще и светлее
        blob = 0.5 + 0.5 * math.sin(2 * math.pi * (s * 4 - toward * f * 0.08))
        w = 2 + (blob > 0.5) + (blob > 0.85) + (1 if (s < 0.25 if toward > 0 else s > 0.75) else 0)
        core = cols[0] if blob > 0.85 else cols[1] if blob > 0.5 else cols[2]
        for dx in range(-(w // 2), w - w // 2):
            for dy in range(-(w // 2), w - w // 2):
                xi, yi = int(round(x)) + dx, int(round(y)) + dy
                if 0 <= xi < W and 0 <= yi < H:
                    edge = abs(dx) + abs(dy) >= max(1, w - 1) and w > 1
                    out[yi, xi] = (*(cols[3] if edge else core), int(255 * min(1.0, k * 1.2)))


def render(parts: dict[str, Part], pose: dict[str, Tf], lid: float, pal, world: dict | None = None) -> np.ndarray:
    """Кадр: лис и журавлики в полном разрешении → сетка картины; глаза и нос — по точкам; тень снизу.

    `world`: sx — сжатие/зеркало вокруг оси (разворот листом), dy — подскок всего лиса (точки сетки),
    shadow — сила тени, shadow_sx — растяжение тени, lift — тень от лиса в воздухе бледнее."""
    world = world or {}
    sx = world.get('sx', 1.0)
    face = lid if isinstance(lid, dict) else {'lid': lid}
    # кончик правого уха сидит на ухе: следует за его поворотом; `fold` — загиб уголком (<0 — видна изнанка)
    et = pose.get('ear_r', Tf())
    pb = np.array(parts['ear_r'].pivot)
    F = np.array(EAR_FOLD, float)
    c, sn = math.cos(math.radians(et.rot)), math.sin(math.radians(et.rot))
    v = F - pb
    Fn = pb + np.array([c * v[0] - sn * v[1], sn * v[0] + c * v[1]]) + (et.dx, et.dy)
    cf = math.cos(math.pi * world.get('fold', 0.0))
    cf = math.copysign(max(abs(cf), 0.15), cf)
    pose = {**pose, 'ear_r_tip': Tf(rot=et.rot, dx=Fn[0] - F[0], dy=Fn[1] - F[1], warp=fold_warp(cf), back=cf < 0)}
    fox = np.zeros((RH, RW, 4), np.float32)
    fan = world.get('fan', 0.0)
    if fan > 0.01:
        # веер из девяти хвостов: копии среднего хвоста расходятся от него, как бумажный веер раскрывается
        base = pose.get('tail_mid', Tf())
        wave = world.get('fanwave', [0.0] * 9)
        tmp = np.zeros_like(fox)
        for j in reversed(range(9)):  # дальние (вверх, за спиной) — первыми
            # каждая лопасть веера — со своей кромкой туши (эталон 06): иначе девять хвостов сливаются в гребёнку
            tmp[...] = 0
            place(tmp, parts['tail_mid'], Tf(rot=base.rot + FAN9[j] * fan + wave[j], dx=base.dx, dy=base.dy))
            on_ = tmp[..., 3] > 127
            ys_, xs_ = np.nonzero(on_)
            if not len(ys_):
                continue
            y0, y1, x0, x1 = max(0, ys_.min() - 2), ys_.max() + 3, max(0, xs_.min() - 2), xs_.max() + 3
            sub = on_[y0:y1, x0:x1]
            edge = sub & ~nd.binary_erosion(sub, iterations=5)
            tmp[y0:y1, x0:x1][edge, :3] = (70, 48, 36)
            fox[on_] = tmp[on_]
    skip = {'tail_right', 'tail_left'} if fan > 0.45 else set()
    for n in ORDER:
        if n not in skip:
            place(fox, parts[n], pose.get(n, Tf()))
    cr = np.zeros((RH, RW, 4), np.float32)
    ck = world.get('crane_k', 1.0)
    for n in parts:
        if n.startswith('crane') and ck > 0.05:
            t_ = pose.get(n, Tf())
            if ck < 0.999:
                t_ = Tf(rot=t_.rot, dx=t_.dx, dy=t_.dy, sx=t_.sx * ck, sy=t_.sy * ck)
            place(cr, parts[n], t_)
    # новые журавлики трюков: копии нарисованных (имя части, поворот) — тот же вид, что у эталона
    for n, t_ in world.get('extra', ()):
        if t_.sx > 0.05 and t_.sy > 0.05:
            place(cr, parts[n], t_)
    z = world.get('zoom')
    if z is not None:
        fox, cr = zoom(fox, *z), zoom(cr, *z)
    if sx != 1.0:
        fox = hscale(fox, sx, AXIS * SX)
        cr = hscale(cr, sx, AXIS * SX)
    out, _ = shrink(fox, sharp=True, pal=pal['fox'])
    zm = None if z is None else (z[0], z[1], z[2] / SX, z[3] / SY)
    if abs(sx) > 0.8 and (z is None or min(z[0], z[1]) > 0.5):
        paint_face(out, parts, pose.get('head', Tf()), face, sx, zm)
    crs, _ = shrink(cr, sharp=False, pal=pal['cranes'])
    on_ = crs[..., 3] > 0
    out[on_] = crs[on_]
    lantern(out, world.get('lantern', 0.0))
    fr = world.get('f', 0)
    sparks(out, fr, world.get('sparks', 0.0), n=world.get('nsparks', 10))
    if 'stream' in world:
        A, M, k, toward = world['stream']
        fire_stream(out, A, M, fr, k, toward)
    dy = int(world.get('dy', 0))
    if dy:
        out = np.roll(out, dy, axis=0)
        if dy < 0:
            out[dy:] = 0
        else:
            out[:dy] = 0
    # тень на лаке — под лисом; от лиса в воздухе бледнее
    sh = shadow_grid().copy()
    if z is not None:
        sh = zoom(sh, z[0], world.get('shadow_ky', 1.0), z[2] / SX, z[3] / SY)
    ssx = world.get('shadow_sx', math.copysign(max(abs(sx), 0.55), sx))
    if ssx != 1.0:
        sh = hscale(sh, ssx, AXIS)
    k = world.get('shadow', 1.0) * (1 - min(0.6, 0.12 * max(0, -dy)))
    sh[..., 3] = (sh[..., 3] * k).astype(np.uint8)
    res = sh.copy()
    # реквизит трюка: под лисом (лист на столе, следы туши) и над ним (брызги, круг, кисть); рисует в сетке
    for fn in world.get('under', ()):
        fn(res, out)
    m = out[..., 3] > 0
    res[m] = out[m]
    for fn in world.get('over', ()):
        fn(res, out)
    return res


def zoom(img: np.ndarray, kx: float, ky: float, cx: float, cy: float) -> np.ndarray:
    """Растянуть картинку вокруг точки (cx, cy) в kx, ky раз (ближайший пиксель): лист раскрывается в лиса,
    лис подходит к стеклу."""
    if abs(kx - 1) < 1e-3 and abs(ky - 1) < 1e-3:
        return img
    h, w = img.shape[:2]
    out = np.zeros_like(img)
    if kx < 0.02 or ky < 0.02:
        return out
    xs = np.rint(cx + (np.arange(w) + 0.5 - cx) / kx - 0.5).astype(np.int32)
    ys = np.rint(cy + (np.arange(h) + 0.5 - cy) / ky - 0.5).astype(np.int32)
    okx, oky = (xs >= 0) & (xs < w), (ys >= 0) & (ys < h)
    out[np.ix_(oky, okx)] = img[np.ix_(ys[oky], xs[okx])]
    return out


def palettes(parts):
    fox = np.zeros((RH, RW, 4), np.float32)
    for n in ORDER:
        place(fox, parts[n], Tf())
    cr = np.zeros((RH, RW, 4), np.float32)
    for n in parts:
        if n.startswith('crane'):
            place(cr, parts[n], Tf())
    _, pf = shrink(fox, sharp=True)
    _, pc = shrink(cr, sharp=False)
    return {'fox': pf, 'cranes': pc}


# ------------------------------------------------------------------ клипы
def bump(t: float, a: float, b: float) -> float:
    return 0.0 if t <= a or t >= b else math.sin(math.pi * (t - a) / (b - a))


def qx(v: float) -> float:
    """Сдвиг по x — ровно на целые точки сетки картины: дробный сдвиг пересобирает мелкие детали, они «кипят»."""
    return round(v / SX) * SX


def qy(v: float) -> float:
    return round(v / SY) * SY


def on(f: int, k: int) -> float:
    """Время кадра «на k-х»: поза обновляется раз в k кадров (как в рисованной пиксельной анимации)."""
    return (f // k) * k / FPS


def breath_pose(parts, inhale: bool) -> dict[str, Tf]:
    """Два состояния дыхания: на вдохе холка и всё, что на корпусе, поднимается ровно на одну точку."""
    if not inhale:
        return {n: Tf() for n in ('body', 'tail_mid', 'tail_right', 'tail_left', 'ribbons', 'ear_l', 'ear_r', 'head')}
    top = 430
    k = SY / (FEET_Y - top)
    pose = {'body': Tf(sy=1 + k)}
    for n in ('tail_mid', 'tail_right', 'tail_left', 'ribbons', 'head'):
        pose[n] = Tf(dy=qy(-(FEET_Y - parts[n].pivot[1]) * k))
    # уши сидят на голове — двигаются ровно с ней
    pose['ear_l'] = Tf(dy=pose['head'].dy)
    pose['ear_r'] = Tf(dy=pose['head'].dy)
    return pose


def ribbon_warp(t: float, amp: float = 7.0, period: float = 1.0):
    """Ленточки на сквозняке: волна бежит от узла к концам, у узла неподвижно."""
    def w(xs, ys):
        u = np.clip((xs - 690) / 160, 0, 1.3)
        ph = 2 * math.pi * t / period - (xs - 690) / 42
        return xs - amp * 0.25 * u * np.cos(ph), ys - amp * u ** 1.3 * np.sin(ph)
    return w


def idle(parts, f: int, n: int):
    """Покой, 4 с: два вдоха (по секунде вдох и выдох), хвосты качаются волной по очереди (на третях), на второй
    секунде дёргается правое ухо, на третьей — моргание; ленточки бегут волной на сквозняке (на вторых), журавлики
    парят каждый в своём ритме (по целым точкам)."""
    t = f / FPS
    T = n / FPS
    pose = breath_pose(parts, math.sin(2 * math.pi * t / 2) > 0)
    t3 = on(f, 3)
    for i, (name, amp) in enumerate((('tail_mid', 2.6), ('tail_right', 2.2), ('tail_left', 3.0))):
        pose[name].rot += amp * math.sin(2 * math.pi * t3 / T - i * 0.9)
    # ухо дёргается: быстро назад, отскок (по кадрам — движение быстрое)
    pose['ear_r'].rot += 9 * bump(t, 1.55, 1.75) - 3.5 * bump(t, 1.75, 1.95)
    pose['ribbons'].warp = ribbon_warp(on(f, 2))
    for i in range(8):
        c = f'crane{i}'
        if c in parts:
            ph = i * 1.7
            pose[c] = Tf(dy=qy(6 * math.sin(2 * math.pi * t / T * (1 if i % 2 else 2) + ph)))
    lid = 0.0
    for fb, v in ((62, 0.45), (63, 1.0), (64, 1.0), (65, 0.55), (66, 0.2)):
        if f == fb:
            lid = v
    return pose, lid


# ------------------------------------------------------------------ лапы: где подушечка → повороты частей
def _cross(a, b) -> float:
    return float(a[0] * b[1] - a[1] * b[0])


def _ang(v) -> float:
    return math.atan2(v[1], v[0])


def leg_pose(leg: str, foot, hip_dy: float = 0.0, flex: float = 0.0) -> dict[str, Tf]:
    """Поставить подушечку лапы `leg` в точку `foot` (эталон) при сдвиге корпуса `hip_dy`.

    Задняя: два звена (ляжка/голень и плюсна), скакательный сустав гнётся назад, как на эталоне.
    Передняя: столбик плеча-предплечья и кисть; кисть подгибается назад на `flex` градусов (в переносе лапы).
    Если до земли не достать, звенья чуть тянутся (бумага, до 12 %), иначе подушечка остаётся в воздухе."""
    L = LEGS[leg]
    H, J, P = np.array(L['H'], float), np.array(L['J'], float), np.array(L['P'], float)
    Ht = H + (0, hip_dy)
    Pt = np.array(foot, float)
    L1, L2 = np.linalg.norm(J - H), np.linalg.norm(P - J)
    if L['hind']:
        d = np.linalg.norm(Pt - Ht)
        s = float(np.clip(d / (L1 + L2) / 0.995, 1.0, 1.12))
        l1, l2 = L1 * s, L2 * s
        d = min(d, (l1 + l2) * 0.9999)
        bend = np.sign(_cross(P - H, J - H))
        a = _ang(Pt - Ht)
        ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
        al = math.acos(float(np.clip(ca, -1, 1)))
        # знак угла: на экране y вниз, поворот на +угол — по часовой
        Jt = Ht + l1 * np.array([math.cos(a + bend * al), math.sin(a + bend * al)])
        if np.sign(_cross(Pt - Ht, Jt - Ht)) != bend:
            Jt = Ht + l1 * np.array([math.cos(a - bend * al), math.sin(a - bend * al)])
        s1 = s2 = s
        # бедро — крупный клин корпуса: качается меньше (доля GIVE), остальное добирает голень
        if L.get('give', 1.0) < 1.0:
            r = (_ang(Jt - Ht) - _ang(J - H)) * L['give']
            a0 = _ang(J - H) + r
            Jt = Ht + L1 * np.array([math.cos(a0), math.sin(a0)])
            s1 = 1.0
            s2 = float(np.clip(np.linalg.norm(Pt - Jt) / L2, 0.85, 1.15))
    else:
        lo = _ang(P - J) + math.radians(flex)
        Jt = Pt - L2 * np.array([math.cos(lo), math.sin(lo)])
        s1 = float(np.clip(np.linalg.norm(Jt - Ht) / L1, 0.75, 1.12))
        s2 = 1.0
    # растяжение `sy` действует по вертикали части, поэтому угол и место сустава считаются по растянутому вектору:
    # низ ставится ровно туда, где оказался низ верхней части, — лапа не разрывается
    v1 = (J - H) * (1, s1)
    r1 = _ang(Jt - Ht) - _ang(v1)
    c, sn = math.cos(r1), math.sin(r1)
    Ja = Ht + np.array([c * v1[0] - sn * v1[1], sn * v1[0] + c * v1[1]])
    v2 = (P - J) * (1, s2)
    r2 = (_ang(Pt - Ja) if L['hind'] else lo) - _ang(v2)
    out = {f'leg_{leg}_up': Tf(rot=math.degrees(r1), dx=Ht[0] - H[0], dy=Ht[1] - H[1], sy=s1),
           f'leg_{leg}_lo': Tf(rot=math.degrees(r2), dx=Ja[0] - J[0], dy=Ja[1] - J[1], sy=s2)}
    if leg == 'fn':
        out['leg_fn_sh'] = Tf(rot=math.degrees(r1) * 0.3, dx=Ht[0] - H[0], dy=Ht[1] - H[1])
    return out


def rest_feet() -> dict[str, tuple[float, float]]:
    return {k: L['P'] for k, L in LEGS.items()}


# ------------------------------------------------------------------ шаг
# Спокойный шаг: круг 1 с (24 кадра), опора 60 % круга, за круг корпус проходит STRIDE точек эталона.
# Лис-подросток на столе ступает аккуратно: шаг короче, чем у настоящего лиса (тот за круг проходит ~1,2 роста
# в бедре), — иначе стол кончается за два шага. На опоре подушечка едет назад ровно со скоростью стола: не скользит.
WALK_N = 24
STRIDE = 150.0
DUTY = 0.6
LIFT = {'hn': 26, 'hf': 22, 'fn': 40, 'ff': 34}
FLEX = {'fn': 55, 'ff': 50}


def foot_at(leg: str, p: float):
    """Подушечка лапы в фазе шага p (0..1): опора — едет назад, перенос — дугой вперёд."""
    L = LEGS[leg]
    A = STRIDE * DUTY / 2
    q = (p + L['phase']) % 1.0
    if q < DUTY:
        return (L['cx'] + A - 2 * A * q / DUTY, L['ground']), 0.0
    u = (q - DUTY) / (1 - DUTY)
    e = 0.5 - 0.5 * math.cos(math.pi * u)
    return (L['cx'] - A + 2 * A * e, L['ground'] - LIFT[leg] * math.sin(math.pi * u)), math.sin(math.pi * u)


def walk_body(parts, p: float, k: float = 1.0) -> dict[str, Tf]:
    """Корпус на шаге: на опорах подъём на точку (дважды за круг), хвосты волной назад, ленточки полощутся."""
    up = k > 0.5 and (p * 2) % 1.0 < 0.5
    pose = breath_pose(parts, up)
    fq = math.floor(p * WALK_N / 2) * 2 / WALK_N  # хвосты — на вторых
    for i, (name, amp) in enumerate((('tail_mid', 2.4), ('tail_right', 2.0), ('tail_left', 3.0))):
        pose[name].rot += k * amp * math.sin(2 * math.pi * (2 * fq) - i * 0.8)
    pose['ribbons'].warp = ribbon_warp(fq * 1.0, amp=9 * k + 4, period=0.5)
    pose['ear_l'].rot += -2.0 * k
    pose['ear_r'].rot += -2.5 * k
    return pose


def walk_feet_pose(parts, pose, feet, flex, hip_dy):
    for leg in LEGS:
        pose.update(leg_pose(leg, feet[leg], hip_dy, FLEX.get(leg, 0) * flex[leg]))
    return pose


def walk(parts, f: int, n: int):
    """Клип ходьбы: 0–23 — круг шага; 24–27 — остановка с фазы 0; 28–31 — с фазы ½; 32–35 — трогание в фазу 0."""
    rest = rest_feet()
    if f < WALK_N:
        p = f / WALK_N
        k, src = 1.0, None
    elif f < 32:
        p0 = 0.0 if f < 28 else 0.5
        u = ((f - 24) % 4 + 1) / 4
        p, k, src = p0, 1 - u, (p0, u, 'halt')
    else:
        u = (f - 32 + 1) / 4
        p, k, src = 0.0, u, (0.0, u, 'start')
    pose = walk_body(parts, p if src is None else 0.0, k)
    hip_dy = pose['body'].sy != 1.0 and -(FEET_Y - 600) * (pose['body'].sy - 1) or 0.0
    feet, flex = {}, {}
    for leg in LEGS:
        (x, y), lift = foot_at(leg, p)
        if src is not None:
            # между позой покоя и фазой шага: лапа переносится короткой дугой, если ей далеко
            e = 0.5 - 0.5 * math.cos(math.pi * (src[1] if src[2] == 'start' else 1 - src[1]))
            rx, ry = rest[leg]
            gx, gy = LEGS[leg]['cx'] + 0, LEGS[leg]['ground']
            x2, y2 = x, y
            if src[2] == 'halt':
                e = 1 - (0.5 - 0.5 * math.cos(math.pi * src[1]))
            # e = доля позы шага
            far = abs(x2 - rx) + abs(y2 - ry) > 20
            x = rx + (x2 - rx) * e
            y = ry + (y2 - ry) * e - (18 * math.sin(math.pi * e) if far else 0)
            lift = lift * e
        feet[leg], flex[leg] = (x, y), lift
    walk_feet_pose(parts, pose, feet, flex, hip_dy)
    return pose, 0.0


def turn(parts, f: int, n: int):
    """Разворот листом, 0,75 с: присел (кадры 0–3), сложился в ребро и раскрылся в другую сторону с подскоком
    (4–11, на единицах — быстрое движение), приземлился, хвосты и ленточки догоняют (12–17).
    Конец — зеркальная поза покоя, с неё начинается любой клип `l-`."""
    pose = breath_pose(parts, False)
    world = {'sx': 1.0, 'dy': 0}
    if f < 4:
        pose['body'].sy = 1.0
        for nm in ('head', 'ear_l', 'ear_r', 'ribbons', 'tail_mid', 'tail_right', 'tail_left'):
            pose[nm].dy = qy(SY * (1 if f >= 2 else 0))
        pose['ear_l'].rot -= 4 * min(1, f / 3)
        pose['ear_r'].rot -= 5 * min(1, f / 3)
    elif f < 12:
        u = (f - 4 + 0.5) / 8
        world['sx'] = math.cos(math.pi * u)
        world['dy'] = -round(3 * math.sin(math.pi * u))
        pose['ear_l'].rot -= 4
        pose['ear_r'].rot -= 5
        # хвосты и ленточки отстают: лист поворачивается, а они ещё летят назад
        for i, nm in enumerate(('tail_mid', 'tail_right', 'tail_left')):
            pose[nm].rot -= 5 * math.sin(math.pi * u)
        pose['ribbons'].warp = ribbon_warp(on(f, 2), amp=10, period=0.5)
        world['sx'] = world['sx']
    else:
        world['sx'] = -1.0
        u = (f - 12) / 6
        for i, nm in enumerate(('tail_mid', 'tail_right', 'tail_left')):
            pose[nm].rot += 4 * math.exp(-3 * u) * math.sin(2 * math.pi * on(f, 2) * 2 - i * 0.8)
        pose['ribbons'].warp = ribbon_warp(on(f, 2), amp=8 * (1 - u) + 2, period=0.6)
        if f in (12, 13):
            pose['body'].sy = 1.0
            for nm in ('head', 'ear_l', 'ear_r', 'ribbons', 'tail_mid', 'tail_right', 'tail_left'):
                pose[nm].dy = qy(SY)
        pose['ear_r'].rot += 4 * bump(f, 12, 17)
    for i in range(8):
        c = f'crane{i}'
        if c in parts:
            pose[c] = Tf(dy=qy(4 * math.sin(2 * math.pi * f / 18 + i * 1.7)))
    return pose, 0.0, world


CLIPS = {'idle': (idle, 96), 'walk': (walk, 36), 'turn': (turn, 18)}


# свойства клипов для картины: loop — петля; dark — второй облик (комната тёмная, свет от лиса)
META: dict[str, dict] = {'idle': {'loop': True}}


def write_manifest():
    import json
    man = {}
    for name, (_, n) in CLIPS.items():
        if (HERE / 'frames' / name / f'{n - 1:03d}.png').exists():
            man[name] = {'frames': n, **META.get(name, {})}
    (HERE / 'frames' / 'clips.json').write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n')


def main(names):
    parts = build_parts()
    pal = palettes(parts)
    for name in names:
        fn, n = CLIPS[name]
        d = HERE / 'frames' / name
        d.mkdir(parents=True, exist_ok=True)
        for f in range(n):
            r = fn(parts, f, n)
            pose, lid, world = r if len(r) == 3 else (*r, None)
            Image.fromarray(render(parts, pose, lid, pal, world)).save(d / f'{f:03d}.png')
        print(name, n, 'frames →', d.relative_to(HERE.parents[1]))
    write_manifest()


if __name__ == '__main__':
    main(sys.argv[1:] or list(CLIPS))
