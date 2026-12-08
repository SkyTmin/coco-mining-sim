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
    parts: dict[str, Part] = {}
    # хвосты сзади вперёд: средний, правый, левый
    # спрятанное у каждого хвоста: под передним хвостом и под крестцом (при качании основание выходит из-под него)
    parts['tail_mid'] = make_part('tail_mid', a, fox & tm & ~rump & ~tl & ~tr, (362, 452), fox & tm & (rump | tl | tr))
    parts['tail_right'] = make_part('tail_right', a, fox & tr & ~rump & ~tl, (400, 450), fox & tr & (rump | tl))
    parts['tail_left'] = make_part('tail_left', a, fox & tl & ~rump, (352, 472), fox & tl & rump)
    body_own = fox & ~tails & ~hd & ~el & ~er & ~(rib & ~neck)
    parts['body'] = make_part('body', a, body_own, (600, FEET_Y), fox & hd & neck)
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


ORDER = ['tail_mid', 'tail_right', 'tail_left', 'body', 'ribbons', 'ear_l', 'ear_r', 'head']


def render(parts: dict[str, Part], pose: dict[str, Tf], lid: float, pal) -> np.ndarray:
    fox = np.zeros((RH, RW, 4), np.float32)
    for n in ORDER:
        place(fox, parts[n], pose.get(n, Tf()))
    cr = np.zeros((RH, RW, 4), np.float32)
    for n in parts:
        if n.startswith('crane'):
            place(cr, parts[n], pose.get(n, Tf()))
    out, _ = shrink(fox, sharp=True, pal=pal['fox'])
    head = parts['head']
    htf = pose.get('head', Tf())
    eyes = []
    for cx, cy, rx, ry in EYES:
        X, Y = forward(head, htf, cx * SX, cy * SY)
        eyes.append((X / SX, Y / SY, rx, ry))
    paint_eyes(out, eyes, lid)
    nx, ny = forward(head, htf, (NOSE[0] + NOSE[2]) / 2 * SX, (NOSE[1] + NOSE[3]) / 2 * SY)
    ox, oy = round(nx / SX - (NOSE[0] + NOSE[2]) / 2), round(ny / SY - (NOSE[1] + NOSE[3]) / 2)
    paint_nose(out, (NOSE[0] + ox, NOSE[1] + oy, NOSE[2] + ox, NOSE[3] + oy))
    crs, _ = shrink(cr, sharp=False, pal=pal['cranes'])
    on = crs[..., 3] > 0
    out[on] = crs[on]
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


CLIPS = {'idle': (idle, 96)}


def main(names):
    parts = build_parts()
    pal = palettes(parts)
    for name in names:
        fn, n = CLIPS[name]
        d = HERE / 'frames' / name
        d.mkdir(parents=True, exist_ok=True)
        for f in range(n):
            pose, lid = fn(parts, f, n)
            Image.fromarray(render(parts, pose, lid, pal)).save(d / f'{f:03d}.png')
        print(name, n, 'frames →', d.relative_to(HERE.parents[1]))


if __name__ == '__main__':
    main(sys.argv[1:] or list(CLIPS))
