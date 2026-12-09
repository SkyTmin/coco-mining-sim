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
from cut_fox import EYES, NOSE, H, HERE, W, load, paint_eyes, paint_nose, shrink  # noqa: E402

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
    el, er, hd = poly_mask(EAR_L), poly_mask(EAR_R), poly_mask(HEAD)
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
            parts['leg_fn_up'] = make_part('leg_fn_up', a, up | shoulder, LEGS[leg]['H'])
        elif leg != 'hn':
            parts[f'leg_{leg}_up'] = make_part(f'leg_{leg}_up', a, up, LEGS[leg]['H'], up_ext(up, 40) & fox & ~legs_area)
    parts['leg_hn_up'] = make_part('leg_hn_up', a, haunch | (poly_mask(LEG_HN) & fox & ~lower_side('hn')), LEGS['hn']['H'])
    # хвосты сзади вперёд: средний, правый, левый
    # спрятанное у каждого хвоста: под передним хвостом и под крестцом (при качании основание выходит из-под него)
    parts['tail_mid'] = make_part('tail_mid', a, fox & tm & ~rump & ~tl & ~tr, (362, 452), fox & tm & (rump | tl | tr))
    parts['tail_right'] = make_part('tail_right', a, fox & tr & ~rump & ~tl, (400, 450), fox & tr & (rump | tl))
    parts['tail_left'] = make_part('tail_left', a, fox & tl & ~rump, (352, 472), fox & tl & rump)
    body_own = fox & ~tails & ~hd & ~el & ~er & ~(rib & ~neck) & ~legs_area
    # под головой (шея) и под бедром (когда ляжка качается) — достроенная бумага корпуса
    # и под верхом лап у живота: когда лапа уходит, там бумага корпуса, а не дыра
    belly = legs_area & nd.binary_dilation(body_own, iterations=30)
    parts['body'] = make_part('body', a, body_own, (600, FEET_Y), fox & ((hd & neck) | haunch | belly))
    parts['ribbons'] = make_part('ribbons', a, fox & rib & ~hd & ~neck, (690, 456))
    parts['ear_l'] = make_part('ear_l', a, fox & el, (566, 262))
    parts['ear_r'] = make_part('ear_r', a, fox & er, (706, 254))
    # основание ушей остаётся у головы (полоса над её краем): при подёргивании уха нет щели с фоном
    base = nd.binary_dilation(hd & ~el & ~er, iterations=14) & (el | er)
    parts['head'] = make_part('head', a, fox & ((hd & ~el & ~er) | base), (624, 424))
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


def forward(part: Part, tf: Tf, x: float, y: float) -> tuple[float, float]:
    """Точка части (эталон) → где она в кадре."""
    px, py = part.pivot
    vx, vy = x - px, (y - py) * tf.sy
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
    sx_, sy_ = px + c * vx - s * vy, py + (s * vx + c * vy) / tf.sy
    if tf.warp is not None:
        sx_, sy_ = tf.warp(sx_, sy_)
    ix, iy = np.rint(sx_).astype(np.int32), np.rint(sy_).astype(np.int32)
    ok = (ix >= 0) & (iy >= 0) & (ix < RW) & (iy < RH)
    src = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
    src[ok] = part.rgba[iy[ok], ix[ok]]
    on = src[..., 3] > 127
    region = canvas[y0:y1, x0:x1]
    region[on] = src[on]


ORDER = ['tail_mid', 'tail_right', 'leg_hf_lo', 'leg_hf_up', 'leg_ff_lo', 'leg_ff_up', 'tail_left', 'leg_fn_lo',
         'leg_hn_lo', 'body', 'leg_fn_up', 'leg_hn_up', 'ribbons', 'ear_l', 'ear_r', 'head']
LEG_PARTS = [n for n in ORDER if n.startswith('leg_')]


SHADOW = None


def shadow_grid() -> np.ndarray:
    global SHADOW
    if SHADOW is None:
        SHADOW = np.asarray(Image.open(HERE / 'shadow-cut.png').convert('RGBA')).copy()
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


def render(parts: dict[str, Part], pose: dict[str, Tf], lid: float, pal, world: dict | None = None) -> np.ndarray:
    """Кадр: лис и журавлики в полном разрешении → сетка картины; глаза и нос — по точкам; тень снизу.

    `world`: sx — сжатие/зеркало вокруг оси (разворот листом), dy — подскок всего лиса (точки сетки),
    shadow — сила тени, shadow_sx — растяжение тени, lift — тень от лиса в воздухе бледнее."""
    world = world or {}
    sx = world.get('sx', 1.0)
    fox = np.zeros((RH, RW, 4), np.float32)
    for n in ORDER:
        place(fox, parts[n], pose.get(n, Tf()))
    cr = np.zeros((RH, RW, 4), np.float32)
    for n in parts:
        if n.startswith('crane'):
            place(cr, parts[n], pose.get(n, Tf()))
    if sx != 1.0:
        fox = hscale(fox, sx, AXIS * SX)
        cr = hscale(cr, sx, AXIS * SX)
    out, _ = shrink(fox, sharp=True, pal=pal['fox'])
    if abs(sx) > 0.8:
        head = parts['head']
        htf = pose.get('head', Tf())
        mx = lambda X: AXIS + (X - AXIS) * sx  # noqa: E731
        eyes = []
        for cx, cy, rx, ry in EYES:
            X, Y = forward(head, htf, cx * SX, cy * SY)
            eyes.append((mx(X / SX), Y / SY, rx, ry))
        paint_eyes(out, eyes, lid)
        nx, ny = forward(head, htf, (NOSE[0] + NOSE[2]) / 2 * SX, (NOSE[1] + NOSE[3]) / 2 * SY)
        ox, oy = round(mx(nx / SX) - (NOSE[0] + NOSE[2]) / 2), round(ny / SY - (NOSE[1] + NOSE[3]) / 2)
        paint_nose(out, (NOSE[0] + ox, NOSE[1] + oy, NOSE[2] + ox, NOSE[3] + oy))
    crs, _ = shrink(cr, sharp=False, pal=pal['cranes'])
    on_ = crs[..., 3] > 0
    out[on_] = crs[on_]
    dy = int(world.get('dy', 0))
    if dy:
        out = np.roll(out, dy, axis=0)
        if dy < 0:
            out[dy:] = 0
        else:
            out[:dy] = 0
    # тень на лаке — под лисом; от лиса в воздухе бледнее
    sh = shadow_grid().copy()
    ssx = world.get('shadow_sx', math.copysign(max(abs(sx), 0.55), sx))
    if ssx != 1.0:
        sh = hscale(sh, ssx, AXIS)
    k = world.get('shadow', 1.0) * (1 - min(0.6, 0.12 * max(0, -dy)))
    sh[..., 3] = (sh[..., 3] * k).astype(np.uint8)
    res = sh.copy()
    m = out[..., 3] > 0
    res[m] = out[m]
    return res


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
        s1 = float(np.clip(np.linalg.norm(Jt - Ht) / L1, 0.9, 1.12))
        s2 = 1.0
    # растяжение `sy` действует по вертикали части, поэтому угол и место сустава считаются по растянутому вектору:
    # низ ставится ровно туда, где оказался низ верхней части, — лапа не разрывается
    v1 = (J - H) * (1, s1)
    r1 = _ang(Jt - Ht) - _ang(v1)
    c, sn = math.cos(r1), math.sin(r1)
    Ja = Ht + np.array([c * v1[0] - sn * v1[1], sn * v1[0] + c * v1[1]])
    v2 = (P - J) * (1, s2)
    r2 = (_ang(Pt - Ja) if L['hind'] else lo) - _ang(v2)
    return {f'leg_{leg}_up': Tf(rot=math.degrees(r1), dx=Ht[0] - H[0], dy=Ht[1] - H[1], sy=s1),
            f'leg_{leg}_lo': Tf(rot=math.degrees(r2), dx=Ja[0] - J[0], dy=Ja[1] - J[1], sy=s2)}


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
