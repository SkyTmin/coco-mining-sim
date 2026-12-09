"""Фальц — трюки, появление, выход и «нос к стеклу» (план: docs/design/paper_fox-animations.md, раздел 2).

Реквизит (лист, журавлик, тушь, круг энсо, кисть) рисуется в кадре клипа вместе с лисом, в сетке картины: лис во
время трюка стоит на месте у своего предмета, поэтому реквизит не «ездит» за ним. Места трюков — точки ног в поле;
клип `l-…` (лис смотрит влево) — зеркало вокруг оси 104, поэтому координаты предметов стола пересчитываются в клип
через `Spot`.

Журавлики трюков — копии нарисованных журавликов эталона (часть `crane0`): тот же вид, что у тех, что летают рядом.
"""
from __future__ import annotations

import math

import numpy as np
from PIL import Image, ImageDraw

import puppet as P
import puppet_acts as A
from puppet import FPS, SX, SY, Tf, W, H, forward

# параметры реквизита: ключами, как поза (см. puppet_acts.DEF)
A.DEF.update(dict(
    sheet=0.0,  # лист: 0 — на стопке, 1 — в зубах, 2 — лёг на стол перед лапами
    folds=0.0,  # сгибов сделано (дробное — сгиб в полёте)
    crane=0.0,  # журавлик: 0 — нет, 1 — сложен на столе, 2 — на носу, 3…4 — летит по кругу, 5 — сел на стопку,
    #             6 — развернулся в лист и лёг в стопку
    blow=0.0,  # дует (пасть трубочкой)
    ink=0.0,  # тушь на лапе (0…1)
    splash=0.0,  # брызги туши: время от шлепка (с), 0 — нет
    shake=0.0,  # трясёт лапой (брызги летят)
    prints=0.0,  # отпечатков лапы на лаке (0…3)
    soak=0.0,  # отпечатки впитались (0…1)
    flock=0.0,  # тысяча журавлей: 0 — нет; 0…1 — рождаются с кончиков; 1…2 — кольцо; 2…3 — возвращаются
    enso=0.0,  # круг энсо: 0…1 — хвост пишет; 1…2 — висит и плывёт сквозь лиса; 2…3 — рассыпается искрами
    tailx=0.0,  # хвост-кисть повёрнут (°) — пишет кругом
    tw=0.0,  # хвост-кисть вышел из веера (0…1)
    zk=1.0,  # лис ближе к стеклу (во сколько раз крупнее)
    fog=0.0,  # пятно дыхания на стекле
    squash=0.0,  # нос прижат к стеклу
    eyes0=1.0, eyes1=1.0,  # глаза нарисованы (появление)
    pop=1.0,  # лист раскрылся в лиса (0 — сложен, 1 — лис)
    brush=0.0,  # кисть-призрак: 0 — в кисти на подставке, 1 — у левого глаза, 2 — у правого, 3 — вернулась
    plane=0.0,  # самолётик: 0 — за окном, 1 — над домом (раскрывается в лиса)
    crane_k=1.0,  # журавлики эталона видны (0 — их ещё нет)
))

PAPER = ((222, 200, 166), (206, 180, 145), (180, 156, 126), (104, 80, 60))  # как листы стопки при свече  # свет, тень, изнанка, кромка
GOLD = (255, 214, 110)
INKC = ((20, 16, 15), (33, 36, 46), (52, 50, 60))
MOUTH = (152, 97)  # пасть на эталоне (сетка), при голове в покое


class Spot:
    """Предметы стола (поле) → координаты клипа, сыгранного в точке `at` курсом `h` (2 — вправо, 6 — влево)."""

    def __init__(self, at, h):
        self.dx, self.dy, self.m = at[0] - P.AXIS, at[1] - 176, h == 6

    def __call__(self, x, y):
        x -= self.dx
        return ((2 * P.AXIS - 1 - x) if self.m else x), y - self.dy


def head_pt(parts, pose, gx, gy):
    """Точка головы (сетка в покое) → где она в кадре (сетка)."""
    X, Y = forward(parts['head'], pose['head'], gx * SX, gy * SY)
    return X / SX, Y / SY


def paw_pt(parts, pose, leg):
    L = P.LEGS[leg]
    X, Y = forward(parts[f'leg_{leg}_lo'], pose[f'leg_{leg}_lo'], *L['P'])
    return X / SX, Y / SY


def blend(res, mask, c, a=1.0):
    """Цвет c с силой a: поверх непрозрачного — смесь, на пустом месте — сам цвет полупрозрачным."""
    if a <= 0.01 or not mask.any():
        return
    a = min(1.0, a)
    solid = mask & (res[..., 3] > 0)
    empty = mask & ~solid
    res[solid, :3] = (res[solid, :3] * (1 - a) + np.array(c[:3]) * a).astype(np.uint8)
    res[solid, 3] = np.maximum(res[solid, 3], int(255 * a))
    res[empty, :3] = c[:3]
    res[empty, 3] = int(255 * a)


def poly_mask(pts) -> np.ndarray:
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.asarray(im) > 0


def line_mask(a, b, width=1) -> np.ndarray:
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).line([tuple(map(float, a)), tuple(map(float, b))], fill=255, width=width)
    return np.asarray(im) > 0


def disc(cx, cy, r) -> np.ndarray:
    ys, xs = np.mgrid[0:H, 0:W]
    return (xs + 0.5 - cx) ** 2 + (ys + 0.5 - cy) ** 2 <= r * r


def paper(res, pts, side=0, a=1.0):
    """Лист бумаги: заливка (лицо или изнанка) и кромка."""
    m = poly_mask(pts)
    if not m.any():
        return m
    edge = m & ~np.pad(m, 1)[1:-1, 1:-1]
    inner = m.copy()
    inner[1:-1, 1:-1] &= m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]
    blend(res, m, PAPER[2] if side else PAPER[0], a)
    blend(res, m & ~inner, PAPER[3], a)
    return m


def crane_tf(parts, gx, gy, k=0.9, flap=1.0, rot=0.0):
    """Журавлик-копия: центр в точке сетки (gx, gy); flap — крылья (1 — раскрыты, 0.5 — вниз)."""
    c = parts['crane0']
    return ('crane0', Tf(rot=rot, dx=P.qx(gx * SX - c.pivot[0]), dy=P.qy(gy * SY - c.pivot[1]), sx=k, sy=k * flap))


def lerp(a, b, u):
    return a + (b - a) * u


def path(points, u):
    """Точка на ломаной (сглаженной Кэтмулл-Ромом) при u ∈ [0, 1]."""
    n = len(points) - 1
    s = min(n - 1e-6, max(0.0, u * n))
    i = int(s)
    t = s - i
    p0, p1, p2, p3 = points[max(0, i - 1)], points[i], points[i + 1], points[min(n, i + 2)]
    return tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
                        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1))


def trick_clip(keys, props, ones=(), blinks=()):
    """Клип с реквизитом: поза — по ключам (как в puppet_acts.clip), затем `props(parts, K, f, pose, face, world)`
    добавляет в мир реквизит (under/over/extra)."""
    def fn(parts, f, n):
        fk = f if any(a <= f < b for a, b in ones) else (f // 2) * 2
        K = A.keyed(keys, fk)
        for b in blinks:
            for d, v in ((0, 0.45), (1, 1.0), (2, 1.0), (3, 0.55), (4, 0.2)):
                if f == b + d:
                    K['lid'] = max(K['lid'], v)
        pose, face, world = A.build(parts, K, f)
        world['crane_k'] = K['crane_k']
        face['eyes'] = (K['eyes0'] > 0.5, K['eyes1'] > 0.5)
        props(parts, K, f, fk, pose, face, world)
        return pose, face, world
    return fn


# ============================================================ trick «Журавлик» (у стопки бумаги)
# Лис подходит к стопке слева (курс 6), зубами стягивает верхний лист, лист ложится на стол перед лапами. Четыре
# сгиба: лапы прижимают, нос подправляет, язык высунут (эталон 08-1); на каждом сгибе — золотая искра по линии.
# Журавлик готов, лис подставляет нос — журавлик прыгает на него; лис дует — журавлик оживает, взлетает, облетает
# стол над головой лиса, садится на стопку и разворачивается в плоский лист — петля закрыта.
AT_PAPER = (110, 176)
PS = Spot(AT_PAPER, 6)
STACK_TOP = [PS(30, 104), PS(62, 106), PS(76, 113), PS(46, 112)]  # верхний лист стопки (поле → клип)
SHEET_DESK = [PS(6, 184), PS(72, 184), PS(80, 157), PS(14, 157)]  # лёг на лак перед лапами, под мордой
BITE = dict(hx=7, hy=8, hr=10, crouch=3, el=6, er=6, look=0.6)
FOLDP = dict(crouch=12, hx=9, hy=18, hr=24, fn_x=50, ff_x=30, fn_y=0, ff_y=0, look=0.5, lid=0.3, mouth=0.5, wag=2,
             wagf=0.6, tm=-4, tr=-3, tl=-5)
UV = [(0, 0), (1, 0), (1, 1), (0, 1)]
FOLDS = [  # (лист после сгиба в долях; клапан: откуда → куда идёт его вершина; линия сгиба)
    ([(0, 0), (1, 0), (0, 1)], [(1, 0), (1, 1), (0, 1)], ((1, 1), (0, 0)), ((1, 0), (0, 1))),
    ([(0, 0), (0.5, 0.5), (0, 1)], [(0, 0), (1, 0), (0.5, 0.5)], ((1, 0), (0, 1)), ((0, 0), (0.5, 0.5))),
    ([(0.25, 0.25), (0.5, 0.5), (0, 1), (0, 0.5)], [(0, 0), (0.25, 0.25), (0, 0.5)], ((0, 0), (0.5, 0.5)),
     ((0.25, 0.25), (0, 0.5))),
    ([(0.25, 0.25), (0.5, 0.5), (0.12, 0.75), (0, 0.5)], [(0, 1), (0.12, 0.75), (0, 0.5)], ((0, 1), (0.25, 0.4)),
     ((0.12, 0.75), (0, 0.5))),
]


def uv(quad, u, v):
    """Доли листа → точка сетки (лист — четырёхугольник на столе)."""
    a, b, c, d = quad
    top = (lerp(a[0], b[0], u), lerp(a[1], b[1], u))
    bot = (lerp(d[0], c[0], u), lerp(d[1], c[1], u))
    return lerp(top[0], bot[0], v), lerp(top[1], bot[1], v)


def draw_folding(res, folds, f, q=None):
    """Лист на столе после `folds` сгибов; дробная часть — клапан в полёте (поднимается над столом и ложится)."""
    q = q or SHEET_DESK
    done = int(folds)
    shape = UV if done == 0 else FOLDS[done - 1][0]
    t = folds - done
    if done < len(FOLDS) and t > 0.01:
        base, flap, (src, dst), _ = FOLDS[done]
        paper(res, [uv(q, *p) for p in base])
        # клапан: его свободная вершина летит дугой над столом; первая половина — лицо, вторая — изнанка
        fx, fy = lerp(src[0], dst[0], t), lerp(src[1], dst[1], t)
        lift = 7 * math.sin(math.pi * t)
        pts = []
        for p in flap:
            if p == src:
                x, y = uv(q, fx, fy)
                pts.append((x, y - lift))
            else:
                pts.append(uv(q, *p))
        paper(res, pts, side=1 if t > 0.5 else 0)
    else:
        paper(res, [uv(q, *p) for p in shape])
        # уже сложенные клапаны — изнанкой сверху
        for i in range(done):
            base, flap, (src, dst), _ = FOLDS[i]
            over = [uv(q, *(dst if p == src else p)) for p in flap]
            if i == done - 1 or i == 2:
                paper(res, over, side=1)
    # золотая искра по линии последнего сгиба
    if done > 0 and t < 0.35:
        a, b = FOLDS[done - 1][3]
        m = line_mask(uv(q, *a), uv(q, *b))
        blend(res, m, GOLD, 1 - t / 0.35)


def trick_props(parts, K, f, fk, pose, face, world):
    under, extra = [], []
    s = K['sheet']
    if 0.02 < s < 2:
        # лист: со стопки в зубы (0→1), из зубов на стол (1→2), с покачиванием в падении
        mx, my = head_pt(parts, pose, *MOUTH)
        if s <= 1:
            tgt = [(mx - 1, my), (mx + 13, my + 1), (mx + 15, my + 22), (mx + 1, my + 21)]  # свисает из пасти
            q = [(lerp(a[0], b[0], s), lerp(a[1], b[1], s)) for a, b in zip(STACK_TOP, tgt)]
        else:
            u = s - 1
            tgt0 = [(mx - 1, my), (mx + 13, my + 1), (mx + 15, my + 22), (mx + 1, my + 21)]
            sway = 4 * math.sin(u * math.pi * 2.5) * (1 - u)
            q = [(lerp(a[0], b[0], u) + sway, lerp(a[1], b[1], u)) for a, b in zip(tgt0, SHEET_DESK)]
        # в зубах — перед мордой; падает — уже под лапами
        (world.setdefault('over', []) if s < 1.4 else under).append(lambda res, out, q=q: paper(res, q))
    elif s >= 2 and K['crane'] < 1:
        under.append(lambda res, out: draw_folding(res, K['folds'], f))
    c = K['crane']
    if c >= 1:
        flap = 1.0 if c < 2.6 or c >= 5 else (1.0 if (f // 3) % 2 else 0.5)
        if c < 2:
            # сложен на листе → прыгает на нос
            nx, ny = head_pt(parts, pose, 168, 90)
            x0, y0 = uv(SHEET_DESK, 0.15, 0.6)
            x, y = lerp(x0, nx, c - 1), lerp(y0 - 3, ny - 5, c - 1) - 10 * math.sin(math.pi * (c - 1))
        elif c < 3:
            nx, ny = head_pt(parts, pose, 168, 90)
            # на носу; лис дует — журавлик взлетает
            x, y = lerp(nx, nx + 14, c - 2), lerp(ny - 5, ny - 22, c - 2)
        elif c < 5:
            # облетает стол: вверх-вперёд, над головой к окну и обратно, к стопке
            nx, ny = head_pt(parts, pose, 168, 90)
            # вверх над головой, через окно к луне и назад, к стопке (точки поля)
            pts = [(nx + 14, ny - 22), PS(40, 30), PS(120, 16), PS(196, 30), PS(214, 66), PS(150, 72), PS(70, 70),
                   PS(48, 88)]
            x, y = path(pts, (c - 3) / 2)
        else:
            x0, y0 = PS(48, 88)
            x1, y1 = PS(44, 100)
            x, y = lerp(x0, x1, min(1, c - 5)), lerp(y0, y1, min(1, c - 5))
        k = 0.8 if c < 5.5 else 0.8 * max(0.0, 1 - (c - 5.5) * 2.2)
        if k > 0.05:
            extra.append(crane_tf(parts, x, y, k=k, flap=flap, rot=(-12 if 3 <= c < 5 else 0)))
        if c >= 5.5:
            # журавлик развернулся: плоский лист ложится на стопку и тает в ней
            a = max(0.0, 1 - max(0.0, c - 5.9) * 4)
            under.append(lambda res, out, a=a: paper(res, STACK_TOP, a=a))
    if K['blow'] > 0.05:
        # дуновение: три лёгкие черточки от пасти к журавлику
        mx, my = head_pt(parts, pose, *MOUTH)
        def gust(res, out, mx=mx, my=my, b=K['blow']):
            for i in range(3):
                ph = (f * 0.25 + i * 0.33) % 1
                x0, y0 = mx + 4 + ph * 12, my - 2 - i * 3 - ph * 6
                blend(res, line_mask((x0, y0), (x0 + 3, y0 - 1)), (230, 236, 246), b * (1 - ph) * 0.8)
        world.setdefault('over', []).append(gust)
    world['under'] = under
    world['extra'] = extra


TRICK = trick_clip([
    (0, A.REST), (14, dict(look=0.8, hy=2, er=4, el=4)), (26, BITE), (30, dict(mouth=0.6)), (34, dict(mouth=0.15)),
    (36, dict(sheet=0.0)), (52, dict(sheet=1.0, hx=2, hy=10, hr=6)), (56, dict(mouth=0.6)),
    (74, dict(sheet=2.0, mouth=0.0)),
    (86, FOLDP), (90, dict(folds=0.0)),
    # четыре сгиба: лапы прижимают по очереди, нос подправляет (кивок), на сгибе — искра
    (108, dict(folds=1.0, fn_y=4, hy=16)), (114, dict(fn_y=0, hy=14)),
    (132, dict(folds=2.0, ff_y=4, hy=16)), (138, dict(ff_y=0, hy=14)),
    (156, dict(folds=3.0, fn_y=4, hy=16)), (162, dict(fn_y=0, hy=14)),
    (180, dict(folds=4.0, ff_y=4, hy=16)), (186, dict(ff_y=0, hy=14, mouth=0.0)),
    (190, dict(crane=1.0, folds=4.0, wide=0.6, lid=0.0, sheet=2.5)),
    (204, dict(crane=2.0, crouch=4, fn_x=0, ff_x=0, hx=3, hy=4, hr=0, wide=0.0, look=0.9)),
    (216, dict(blow=1.0, mouth=0.3, crane=2.0)), (232, dict(crane=3.0, blow=0.0, mouth=0.0, hy=-2, look=0.4)),
    (300, dict(crane=5.0, crouch=0, hx=0, hy=0, look=0.9, happy=0.0, wag=1, wagf=0.25, tm=0, tr=0, tl=0)),
    (320, dict(crane=6.0, happy=1.0, mouth=0.5, fan=10)), (332, dict(happy=0.0, mouth=0.0, fan=0, look=0.0)),
    (342, A.END), (348, A.END)], trick_props, ones=((24, 36), (186, 236)), blinks=(64, 262))

P.CLIPS.update({'trick': (TRICK, 348)})


# ============================================================ trick_b «Чернильные следы» (у тушечницы)
# Лис стоит у тушечницы (курс 2, смотрит вправо). Засмотрелся на луну в окне — и наступил в тушь (эталон 08-3):
# шлепок, брызги; глаза круглые, лапу отдёрнул и трясёт — капли летят на лак. Разглядывает чёрную лапу — и ставит
# «печати»: три отпечатка на лаке перед тушечницей (08-4), гордый веер хвостов. Облизывает лапу дочиста; следы и
# капли впитываются в лак и бледнеют.
AT_INK = (148, 162)
IS = Spot(AT_INK, 2)
POOL = IS(197, 162)  # куда шлёпнула лапа (поверхность туши)
STAMP = [dict(fn_x=10, fn_y=36), dict(fn_x=52, fn_y=44), dict(fn_x=-26, fn_y=52)]  # три печати (сдвиг подушечки)


def paw_print(res, x, y, a):
    """Отпечаток лапы: подушка и четыре пальца, тушью."""
    if a <= 0.03:
        return
    m = np.zeros((H, W), bool)
    for dx, dy, r in ((0, 0, 2.2), (-3.1, -3.0, 1.1), (-1.0, -4.3, 1.1), (1.2, -4.3, 1.1), (3.2, -2.9, 1.1)):
        m |= disc(x + dx, y + dy, r)
    blend(res, m, INKC[0], a * 0.92)


DROPS = [(-0.9, 1.0), (-0.5, 1.3), (-0.2, 0.9), (0.3, 1.2), (0.7, 1.0), (1.1, 0.8)]  # (наклон, сила) брызг


def ink_props(parts, K, f, fk, pose, face, world):
    under, over = [], []
    px, py = paw_pt(parts, pose, 'fn')
    k = K['ink']
    if k > 0.02:
        def inky(res, out, px=px, py=py, k=k):
            # тушь на подушечке и пальцах: нижние точки лапы чернеют
            ys, xs = np.mgrid[0:H, 0:W]
            m = (out[..., 3] > 0) & ((xs + 0.5 - px) ** 2 + ((ys + 0.5 - py) * 1.3) ** 2 <= 16) & (ys >= py - 4)
            out[m, :3] = (out[m, :3] * (1 - k) + np.array(INKC[0]) * k).astype(np.uint8)
        under.append(inky)
    fade = 1 - K['soak']
    # шлепок: брызги из тушечницы
    t = K['splash']
    if 0 < t < 0.7:
        def splash(res, out, t=t):
            for i, (s, v) in enumerate(DROPS):
                x = POOL[0] + s * 14 * t
                y = POOL[1] - 26 * v * t + 60 * t * t
                if y < POOL[1] + 2:
                    blend(res, disc(x, y, 0.9 + (i % 2) * 0.4), INKC[i % 2], 1.0)
        over.append(splash)
    # трясёт лапой: капли летят назад-вниз и остаются пятнышками на лаке
    for i in range(8):
        born = 60 + i * 5  # кадр, когда капля сорвалась
        if fk < born or K['ink'] < 0.3 and fk < born:
            continue
        age = (f - born) / FPS
        gx, gy = IS(150 + (i * 13) % 52, 178 + (i * 7) % 10)  # где ляжет на лаке
        if age < 0.35:
            u = age / 0.35
            x0, y0 = px, py - 3
            x, y = lerp(x0, gx, u), lerp(y0, gy, u) - 16 * math.sin(math.pi * u)
            over.append(lambda res, out, x=x, y=y: blend(res, disc(x, y, 0.8), INKC[0], 1.0))
        else:
            under.append(lambda res, out, gx=gx, gy=gy, i=i: blend(res, disc(gx, gy, 0.7 + (i % 3) * 0.3),
                                                                   INKC[0], 0.85 * fade))
    # печати на лаке
    n = K['prints']
    for i in range(3):
        if n >= i + 1:
            L = P.LEGS['fn']
            X, Y = L['P'][0] + STAMP[i]['fn_x'], L['P'][1] + STAMP[i]['fn_y']
            under.append(lambda res, out, X=X, Y=Y: paw_print(res, X / SX + 1, Y / SY - 1, fade))
    world['under'] = under
    world['over'] = over


DREAM = dict(hr=-9, hy=-2, look=0.5, lid=0.35, el=-5, er=-3, wag=0.6)
JERK = dict(wide=1.0, lid=0.0, mouth=0.7, el=8, er=9, hr=2, hx=-3, hy=-1, fn_x=30, fn_y=-90, fn_f=55, crouch=1, tm=6,
            tr=8, tl=4, look=0.0, ink=1.0)
TRICK_B = trick_clip([
    (0, A.REST), (18, DREAM), (32, dict(fn_x=30, fn_y=-46, fn_f=25)), (44, dict(fn_x=62, fn_y=-30, fn_f=0, splash=0.0)),
    (46, dict(splash=0.05)), (48, JERK), (62, dict(splash=0.7, mouth=0.3, lid=0.45, wide=0.2)),
    # трясёт: лапа туда-сюда на единицах
    *[(64 + 6 * i, dict(fn_x=24 if i % 2 else 42, fn_f=60 if i % 2 else 20, shake=1.0)) for i in range(7)],
    (106, dict(shake=0.0, fn_x=26, fn_y=-74, fn_f=45, hy=4, hx=0, hr=10, look=0.5, wide=0.0, lid=0.2, mouth=0.0,
               el=0, er=0, tm=0, tr=0, tl=0)),
    (122, dict(hr=4, look=0.9, er=6)),
    (132, dict(**STAMP[0], fn_f=0, hy=6)), (134, dict(prints=1.0)), (142, dict(fn_x=24, fn_y=-30, fn_f=30)),
    (150, dict(**STAMP[1], fn_f=0)), (152, dict(prints=2.0)), (160, dict(fn_x=10, fn_y=-26, fn_f=30)),
    (168, dict(**STAMP[2], fn_f=0)), (170, dict(prints=3.0)), (178, dict(fn_x=0, fn_y=0, hy=2, hr=0)),
    (186, dict(happy=1.0, mouth=0.5, fan=14, wag=5, wagf=1.0, look=0.0)), (214, dict(happy=0.0, mouth=0.0, fan=0, wag=1,
                                                                                    wagf=0.25)),
    (224, dict(fn_x=26, fn_y=-74, fn_f=45, hy=3, hx=1, look=0.6, lid=0.35, soak=0.0)),
    *[(230 + 6 * i, dict(mouth=0.45 if i % 2 == 0 else 0.15, hy=4 if i % 2 == 0 else 3)) for i in range(6)],
    (266, dict(ink=0.0, mouth=0.0, hy=2, lid=0.0, soak=0.6)),
    (276, dict(fn_x=0, fn_y=0, fn_f=0, hy=0, hx=0, look=0)), (300, dict(A.END, soak=1.0)), (312, A.END)],
    ink_props, ones=((40, 106), (128, 172)), blinks=(196, 290))

P.CLIPS.update({'trick_b': (TRICK_B, 312)})


# ============================================================ второй облик: общие точки хвостов-веера
TAIL_TIP = (206, 214)  # кончик среднего хвоста на эталоне (индиго, как кисть в туши)


def fan_tip(parts, pose, world, j, extra=0.0):
    """Кончик j-го хвоста веера (сетка)."""
    base = pose.get('tail_mid', Tf())
    wave = world.get('fanwave', [0.0] * 9)
    tf = Tf(rot=base.rot + P.FAN9[j] * world.get('fan', 0.0) + wave[j] + extra, dx=base.dx, dy=base.dy)
    X, Y = forward(parts['tail_mid'], tf, *TAIL_TIP)
    return X / SX, Y / SY


def f2_world(K, f, world):
    """Фонарь всегда: золото, девять хвостов, искры (как f2_of)."""
    world.update({'lantern': max(world.get('lantern', 0.0), 1.0), 'fan': K['fan9'], 'sparks': K['sparks'],
                  'nsparks': 12, 'f': f})
    t3 = P.on(f, 3)
    world['fanwave'] = [K['wv'] * math.sin(2 * math.pi * t3 / 2 - j * 0.55) for j in range(9)]


# ============================================================ trick-f2 «Тысяча журавлей»
# Хвосты-веер замирают и складываются чуть вперёд; с кончика каждого из девяти по очереди срывается золотой
# журавлик. Стая собирается над лисом и идёт кольцом по комнате — мимо окна с луной, — делает круг и возвращается:
# каждый журавлик садится на свой кончик и гаснет в нём искрой. Лис провожает их взглядом, радуется.
RING = ((128, 64), (104, 40))  # кольцо стаи: центр и полуоси (сетка клипа)


def flock_props(parts, K, f, fk, pose, face, world):
    f2_world(K, f, world)
    fl = K['flock']
    extra, over = [], []
    if fl > 0.001:
        for j in range(9):
            tx, ty = fan_tip(parts, pose, world, j)
            born = j / 9 * 0.8  # рождаются по очереди за 0…0.8
            if fl < born:
                continue
            ph = 2 * math.pi * j / 9
            if fl < 1:
                u = min(1.0, (fl - born) / 0.25)
                gx, gy = lerp(tx, 128 + 30 * math.cos(ph), u), lerp(ty, 30 + 10 * math.sin(ph), u) - 8 * math.sin(math.pi * u)
                k = 0.18 + 0.32 * u
            elif fl < 2:
                a = ph + 2 * math.pi * (fl - 1)
                u = min(1.0, (fl - 1) * 4)  # из стайки в кольцо
                gx = lerp(128 + 30 * math.cos(ph), RING[0][0] + RING[1][0] * math.cos(a), u)
                gy = lerp(30 + 10 * math.sin(ph), RING[0][1] + RING[1][1] * math.sin(a), u)
                k = 0.5
            else:
                u = min(1.0, (fl - 2) / max(0.01, 1 - j / 18))
                a = ph
                sx_, sy_ = RING[0][0] + RING[1][0] * math.cos(a), RING[0][1] + RING[1][1] * math.sin(a)
                gx, gy = lerp(sx_, tx, A.ease(u)), lerp(sy_, ty, A.ease(u))
                k = 0.5 * (1 - u) + 0.05
                if u > 0.9:
                    over.append(lambda res, out, x=tx, y=ty: blend(res, disc(x, y, 1.6), (255, 244, 192), 0.9))
                    continue
            flap = 1.0 if (f // 3 + j) % 2 else 0.55
            extra.append(crane_tf(parts, gx, gy, k=k, flap=flap, rot=8 * math.sin(a if fl >= 1 else ph)))
    world['extra'] = extra
    world['over'] = over


FLOCK_POSE = dict(fan9=0.7, wv=0.6, hr=-8, hy=-2, look=0.7, el=4, er=5, crouch=1)
TRICK_F2 = trick_clip([
    (0, A.F2), (16, FLOCK_POSE), (20, dict(flock=0.0)), (76, dict(flock=1.0, hr=-12, look=0.4, wide=0.5)),
    (86, dict(happy=1.0, mouth=0.5, wide=0.0)), (148, dict(flock=2.0, happy=1.0)), (152, dict(happy=0.0, mouth=0.0,
                                                                                            look=0.8, hr=-6)),
    (196, dict(flock=3.0, hr=0, look=0.0, hy=0, el=0, er=0, crouch=0)), (204, dict(sparks=1.6)),
    (222, dict(**A.F2))], flock_props, blinks=(170,))


# ============================================================ trick_b-f2 «Энсо»
# Кончик одного хвоста — кисть в туши (индиго). Лис заводит самый передний хвост назад, к столу, и одним
# движением ведёт его через спину и над головой вперёд: за кончиком остаётся светящийся мазок — круг энсо вокруг
# самого лиса, незамкнутый, с сухим «хвостом» кисти. Круг висит; лис подпрыгивает от радости — и на приземлении
# круг рассыпается искрами, которые гаснут на лаке.
ENSO_J = 0  # нижний хвост веера: рисуется последним, поверх остальных хвостов
ENSO_OFF = P.FAN9[8] - P.FAN9[0]  # углы мазка считаются от верхнего хвоста


def enso_props(parts, K, f, fk, pose, face, world):
    f2_world(K, f, world)
    world['fanwave'][ENSO_J] += K['tailx'] + ENSO_OFF * K['fan9'] * K['tw']
    e = K['enso']
    under, over = [], []
    if e > 0.001:
        # мазок: кончик хвоста при углах от начала (−70°) до нынешнего; сухая кисть — разрывы у конца мазка
        # хвост идёт от стола за спиной вверх, над головой и вперёд (угол поворота растёт)
        a_end = -150 + 290 * min(1.0, e)
        pts = []
        base = world['fanwave'][ENSO_J] - K['tailx'] - ENSO_OFF * K['fan9'] * K['tw'] + ENSO_OFF * K['fan9']
        for i in range(0, 121):
            ang = -150 + (a_end + 150) * i / 120
            pts.append(fan_tip(parts, pose, {**world, 'fanwave': [*world['fanwave'][:ENSO_J], base + ang]}, ENSO_J))
        burst = max(0.0, e - 2)
        hang = 1.0 if e < 2 else max(0.0, 1 - burst * 3)

        def stroke(res, out, pts=pts, hang=hang):
            n = len(pts)
            for i in range(n - 1):
                u = i / (n - 1)
                if u > 0.86 and (i * 7) % 5 < 2:  # сухая кисть
                    continue
                w = 4 if u < 0.55 else 3 if u < 0.85 else 2
                glow = line_mask(pts[i], pts[i + 1], width=w + 3)
                core = line_mask(pts[i], pts[i + 1], width=w)
                blend(res, glow, (255, 179, 71), 0.4 * hang)
                blend(res, core, (255, 228, 138) if u < 0.8 else (255, 244, 192), hang)
        if hang > 0.02:
            under.append(stroke)
        if burst > 0:
            # искры: из точек круга падают на лак и гаснут
            def sparks_(res, out, pts=pts, b=burst):
                for i in range(0, len(pts), 5):
                    x0, y0 = pts[i]
                    x = x0 + math.sin(i * 1.7) * 6 * b
                    y = y0 + 40 * b * b + 6 * b
                    a = max(0.0, 1 - b)
                    if a > 0.05:
                        blend(res, disc(x, y, 0.9), P.SPARK[i % 3], a)
            over.append(sparks_)
    world['under'] = under
    world['over'] = over


TRICK_B_F2 = trick_clip([
    (0, A.F2), (14, dict(look=-0.8, hr=-4, er=-4, tailx=-155, tw=1.0, wv=0.5)), (22, dict(enso=0.0, tailx=-150)),
    (70, dict(enso=1.0, tailx=140, look=0.9, hr=-10, mouth=0.3)), (78, dict(tailx=120, mouth=0.0)),
    (110, dict(enso=1.6, hr=-6, look=0.4, lid=0.3)), (124, dict(tailx=0, tw=0.0, enso=2.0, wv=3.0, lid=0.0)),
    (130, dict(crouch=3, happy=1.0)), (136, dict(crouch=0, dy=-8, happy=1.0, mouth=0.5)), (142, dict(dy=0, crouch=2)),
    (144, dict(enso=2.1, sparks=1.6)), (170, dict(enso=3.0, crouch=0, happy=0.0, mouth=0.0, sparks=0.6, look=0.0,
                                                 hr=0)),
    (184, dict(A.END, **A.F2)), (192, dict(A.END, **A.F2))], enso_props, ones=((22, 78), (128, 146)), blinks=(96, 180))

P.CLIPS.update({'trick-f2': (TRICK_F2, 222), 'trick_b-f2': (TRICK_B_F2, 192)})


# ============================================================ hatch «Оживлённый лист»
# Чистый лист на столе. Сквозняк приподнимает угол. Лист сам складывается: четыре сгиба, по линии каждого —
# золотая искра. Сложенный пакетик раскрывается вверх, как книжка-раскладушка, — и стоит бумажный лис, без глаз.
# Тишина. Над подставкой поднимается светящийся двойник кисти (сама кисть остаётся лежать), подлетает и ставит
# два зрачка — сначала дальний глаз, потом ближний («дорисовать дракону глаза»). Кисть возвращается и гаснет в
# своей кисти. Лис моргает, встряхивается, хвосты раскрываются веером, из обрезков рождаются журавлики.
HATCH_Q = [(70, 197), (164, 197), (172, 176), (84, 176)]  # лист на лаке под домашней точкой
FEET = (118 * SX, 192 * SY)  # откуда раскрывается фигурка (низ пакетика)
_BRUSH = None


def brush_sprite():
    """Кисть с подставки, вырезанная из фона (поле): RGBA и кончик ворса."""
    global _BRUSH
    if _BRUSH is None:
        d = np.asarray(Image.open(P.HERE / 'desk.png').convert('RGBA')).copy()
        m = poly_mask([(193, 88), (199, 85), (210, 85), (225, 89), (256, 100), (256, 108), (224, 97), (208, 96),
                       (196, 94)])
        d[~m] = 0
        _BRUSH = (d, (194, 90))
    return _BRUSH


def ghost_brush(res, x, y, a):
    """Светящийся двойник кисти: кончик ворса в точке (x, y)."""
    if a <= 0.02:
        return
    img, (tx, ty) = brush_sprite()
    dx, dy = int(round(x - tx)), int(round(y - ty))
    on = img[..., 3] > 0
    ys, xs = np.nonzero(on)
    X, Y = xs + dx, ys + dy
    ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
    glow = np.zeros((H, W), bool)
    glow[Y[ok], X[ok]] = True
    halo = glow.copy()
    halo[1:] |= glow[:-1]
    halo[:-1] |= glow[1:]
    halo[:, 1:] |= glow[:, :-1]
    halo[:, :-1] |= glow[:, 1:]
    blend(res, halo & ~glow, (255, 214, 110), 0.5 * a)
    for yy, xx, sy_, sx_ in zip(Y[ok], X[ok], ys[ok], xs[ok]):
        c = img[sy_, sx_, :3].astype(float) * 0.55 + np.array((255, 230, 170)) * 0.45
        blend(res, np.zeros((H, W), bool), c)  # no-op keeps types
        r = res[yy, xx]
        if r[3]:
            r[:3] = (r[:3] * (1 - 0.7 * a) + c * 0.7 * a).astype(np.uint8)
        else:
            r[:3] = c.astype(np.uint8)
            r[3] = int(255 * 0.75 * a)


EYE_DOT = [(139.6, 76.6), (163.4, 75.8)]


def hatch_props(parts, K, f, fk, pose, face, world):
    under, over = [], []
    pop = K['pop']
    if pop < 0.999:
        # пакетик раскрывается: фигурка растёт из листа (сначала поднимается, потом расправляется вширь)
        u = max(0.0, pop)
        # раскладушка: ширина почти сразу, высота поднимается из плоского листа
        kx = 0.55 + 0.45 * A.ease(min(1.0, u * 1.6))
        world['zoom'] = (kx, max(0.0, A.ease(u) ** 0.7), FEET[0], FEET[1])
        world['shadow_ky'] = kx
        world['shadow'] = u
    if K['sheet'] < 1:
        # лист и его сгибы, пока фигурка не встала (лист тает, когда она поднимается)
        a = 1.0 if pop <= 0.001 else max(0.0, 1 - pop * 4)
        q = [list(p) for p in HATCH_Q]
        lift = K['sheet']
        if lift > 0 and K['folds'] < 0.01:
            q[2] = (q[2][0] - 3 * lift, q[2][1] - 9 * lift)  # угол поднят сквозняком
        if a > 0.02:
            under.append(lambda res, out, q=q, fo=K['folds'], a=a: draw_folding(res, fo, f, q) if a > 0.5 else
                         paper(res, [uv(q, *p) for p in FOLDS[3][0]], a=a))
    b = K['brush']
    if b > 0.001:
        home = (194, 90)
        if b <= 1:
            pts = [home, (200, 60), (180, 52), (EYE_DOT[1][0] + 1, EYE_DOT[1][1] - 1)]
            x, y = path(pts, b)
        elif b <= 2:
            x, y = lerp(EYE_DOT[1][0] + 1, EYE_DOT[0][0] + 1, b - 1), lerp(EYE_DOT[1][1] - 1, EYE_DOT[0][1] - 1, b - 1) - 8 * math.sin(math.pi * (b - 1))
        else:
            pts = [(EYE_DOT[0][0] + 1, EYE_DOT[0][1] - 1), (160, 44), (204, 62), home]
            x, y = path(pts, min(1.0, b - 2))
        a = 1.0 if b < 2.8 else max(0.0, (3 - b) * 5)
        over.append(lambda res, out, x=x, y=y, a=a: ghost_brush(res, x, y, a))
    world['under'] = under
    world['over'] = over


HATCH = trick_clip([
    (0, dict(pop=0.0, sheet=0.0, eyes0=0.0, eyes1=0.0, crane_k=0.0, shadow=0.0, br=0.0, rib=0.0, wag=0.0)),
    (10, dict(sheet=1.0)), (18, dict(sheet=0.0)), (22, dict(sheet=0.6)), (26, dict(sheet=0.0, folds=0.0)),
    (44, dict(folds=1.0)), (50, dict()), (68, dict(folds=2.0)), (74, dict()), (92, dict(folds=3.0)), (98, dict()),
    (112, dict(folds=4.0)), (118, dict(pop=0.0)), (146, dict(pop=1.0, sheet=1.0, shadow=1.0)),
    (150, dict(br=0.0)), (172, dict(brush=0.0)), (196, dict(brush=1.0)), (200, dict(eyes1=1.0)), (204, dict()),
    (220, dict(brush=2.0)), (224, dict(eyes0=1.0)), (228, dict()), (256, dict(brush=3.0, br=1.0)),
    (262, dict(rib=7.0, wag=1.0)), (266, dict(wag=7, wagf=1.5, el=6, er=-6)), (268, dict(el=-6, er=6)),
    (270, dict(el=6, er=-6)), (272, dict(el=0, er=0, wag=1, wagf=0.25)),
    (276, dict(fan=16, happy=1.0, mouth=0.4, crane_k=0.0)), (300, dict(crane_k=1.0)), (306, dict(fan=0, happy=0.0,
                                                                                             mouth=0.0)),
    (324, A.REST)], hatch_props, ones=((10, 28), (112, 150), (196, 228), (262, 278)), blinks=(240, 252))


# ============================================================ show «Бумажный самолётик»
# Через круглое окно влетает бумажный самолётик, планирует над столом широкой дугой, над домашней точкой
# раскрывается в лиса (как пакетик в появлении, только в воздухе), лис падает на лапы со сжатием, хвосты
# раскрываются веером — и замирает в позе, как на эталоне.
def plane(res, x, y, a=0.0, k=1.0):
    """Самолётик: нос в (x, y), летит влево-вниз; k — размер."""
    pts = [(0, 0), (16, -3), (12, 0), (16, 3)]
    keel = [(0, 0), (12, 0), (14, 5)]
    c, sn = math.cos(a), math.sin(a)
    tr = lambda p: (x + (p[0] * c - p[1] * sn) * k, y + (p[0] * sn + p[1] * c) * k)  # noqa: E731
    paper(res, [tr(p) for p in pts])
    paper(res, [tr(p) for p in keel], side=1)


def show_props(parts, K, f, fk, pose, face, world):
    over = []
    pl = K['plane']
    if pl < 1 or K['pop'] < 0.12:
        pts = [(232, 40), (210, 56), (170, 50), (140, 70), (124, 100)]
        x, y = path(pts, pl)
        nx_, ny_ = path(pts, min(1.0, pl + 0.02))
        ang = math.atan2(ny_ - y, nx_ - x) + math.pi
        over.append(lambda res, out, x=x, y=y, ang=ang: plane(res, x, y, ang, 1.5 + 0.8 * pl))
    pop = K['pop']
    if pop < 0.999:
        u = max(0.0, pop)
        world['zoom'] = (max(0.0, A.ease(u)), max(0.0, A.ease(u)), 124 * SX, 100 * SY)
        world['shadow'] = 0.3 * u
    world['over'] = over


SHOW = trick_clip([
    (0, dict(plane=0.0, pop=0.0, dy=-28, crane_k=0.0, fan=0, wag=2, wagf=1.0, rib=14, ribp=0.4)),
    (60, dict(plane=1.0, pop=0.0)), (76, dict(pop=1.0, dy=-28, fan=10, wide=0.6, el=8, er=8, fn_y=-30, ff_y=-24,
                                               hn_y=-20, hf_y=-20)),
    (88, dict(dy=0, fn_y=0, ff_y=0, hn_y=0, hf_y=0, crouch=0)), (92, dict(crouch=5, wide=0.0, crane_k=0.6, rib=7,
                                                                        ribp=1.0)),
    (100, dict(crouch=0, fan=18, happy=1.0, mouth=0.5, crane_k=1.0, wag=1, wagf=0.25)),
    (116, dict(fan=0, happy=0.0, mouth=0.0, el=0, er=0)), (124, A.REST), (148, A.REST)], show_props,
    ones=((60, 104),))


# ============================================================ peek «Нос к стеклу»
# Лис замечает зрителя и подходит к самому стеклу: становится крупнее, нос упирается — на стекле пятнышко от
# дыхания; отходит, разглаживает нос лапой.
def peek_props(parts, K, f, fk, pose, face, world):
    k = K['zk']
    if k > 1.001:
        # ближе к стеклу — крупнее и ниже по столу: растёт вокруг головы, лапы уходят под раму
        world['zoom'] = (k, k, 130 * SX, 70 * SY)
        world['shadow_ky'] = k
    if K['fog'] > 0.02:
        nx, ny = head_pt(parts, pose, 166, 90)
        nx, ny = 130 + (nx - 130) * k, 70 + (ny - 70) * k

        def fog(res, out, nx=nx, ny=ny, a=K['fog']):
            ys, xs = np.mgrid[0:H, 0:W]
            d = ((xs + 0.5 - nx) / 9) ** 2 + ((ys + 0.5 - ny) / 6) ** 2
            for r, al in ((1.0, 0.35), (0.55, 0.55)):
                blend(res, d <= r, (226, 232, 240), al * a)
        world['over'] = [fog]


PEEK = trick_clip([
    (0, A.REST), (10, dict(look=0.9, er=6, el=4)), (34, dict(zk=1.32, hy=-1, crouch=1)), (40, dict(fog=1.0, mouth=0.2,
                                                                                                   lid=0.3)),
    (56, dict(fog=0.8, mouth=0.0, lid=0.0, happy=1.0)), (64, dict(happy=0.0)), (82, dict(zk=1.0, fog=0.3, crouch=0,
                                                                                         hy=0)),
    (90, dict(fn_x=26, fn_y=-74, fn_f=45, hy=3, hx=1, look=0.6, lid=0.35, fog=0.0)), (102, dict(hy=4)),
    (110, dict(fn_x=0, fn_y=0, fn_f=0, hy=0, hx=0, look=0, lid=0, er=0, el=0)), (120, A.REST)], peek_props)

P.CLIPS.update({'hatch': (HATCH, 324), 'show': (SHOW, 148), 'peek': (PEEK, 120)})

for _n in ('trick-f2', 'trick_b-f2'):
    P.META[_n] = {'dark': 1, 'glow': 1}
