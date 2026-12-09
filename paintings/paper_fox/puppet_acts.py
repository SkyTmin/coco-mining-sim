"""Фальц — бытовые сценки бумажной куклы (по ключевым позам) и запуск отрисовки всех клипов.

Каждая сценка — ключи с номерами кадров (24 к/с); между ключами — плавно (ease), поза обновляется на вторых
(медленное) и на единицах только в быстрых местах (рывок, подскок). Начинается и кончается сценка в позе покоя
(стоит) или сна (лежит) — так движок жизни склеивает любые две подряд без скачка.

Параметры ключа (всё, чего нет в ключе, берётся из предыдущего):
  crouch — корпус ниже на N точек (лапы остаются на столе); hx, hy — голова сдвинута (точки); hr — наклон головы (°);
  el, er — уши (°, + по часовой); fold — уголок правого уха загнут (0…1);
  tm, tr, tl — хвосты средний/правый/левый (°); fan — хвосты расходятся веером (°); wag, wagf — виляние (°, Гц);
  fn_x … hf_y — подушечки лап сдвинуты от места покоя (точки эталона); fn_f, ff_f — кисть подогнута (°);
  acc — корпус растянут гармошкой (доля); lid, happy, wide, mouth, look — лицо; rib, ribp — ленточки (размах, период);
  dy — подскок всего лиса (точки); land — журавлики сели (0 — летают, 1 — на спине и на столе); wind — их сдуло;
  br — дышит (1/0), brp — период дыхания (с).
Запуск: python3 paintings/paper_fox/puppet_acts.py [клип ...] — все клипы куклы (покой, шаг, разворот и эти).
"""
from __future__ import annotations

import math
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import puppet as P  # noqa: E402
from puppet import FPS, LEGS, SX, SY, Tf, bump, forward, qx, qy, ribbon_warp  # noqa: E402

DEF = dict(crouch=0.0, hx=0.0, hy=0.0, hr=0.0, el=0.0, er=0.0, fold=0.0, tm=0.0, tr=0.0, tl=0.0, fan=0.0, wag=1.0,
           wagf=0.25, acc=0.0, lid=0.0, happy=0.0, wide=0.0, mouth=0.0, look=0.0, rib=7.0, ribp=1.0, dy=0.0, land=0.0,
           wind=0.0, br=1.0, brp=2.0, shadow=1.0, lantern=0.0, fan9=0.0, sparks=0.0, wv=0.0, stream=0.0, toward=1.0,
           **{f'{l}_{a}': 0.0 for l in LEGS for a in ('x', 'y')}, fn_f=0.0, ff_f=0.0)


END = dict(DEF)  # покой: все параметры позы и лица на месте (REST = {} только держит прежнее)


def ease(u: float) -> float:
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def keyed(keys, f: float) -> dict:
    """Ключи [(кадр, {…}), …] → значения в кадре f (каждый ключ наследует предыдущий)."""
    full, cur = [], dict(DEF)
    for fr, k in keys:
        cur = {**cur, **k}
        full.append((fr, cur))
    if f <= full[0][0]:
        return dict(full[0][1])
    for (f0, a), (f1, b) in zip(full, full[1:]):
        if f0 <= f <= f1:
            u = ease((f - f0) / max(1e-9, f1 - f0))
            return {k: a[k] + (b[k] - a[k]) * u for k in a}
    return dict(full[-1][1])


# места журавликов, когда лис спит: двое садятся ему на спину, двое — на стол (точки эталона, центр журавлика)
LAND = {'crane0': (292, 772), 'crane1': (478, 540), 'crane2': (812, 800), 'crane3': (398, 556)}
BACK = ('crane1', 'crane3')  # на спине — дышат вместе с ним


def build(parts, K: dict, f: int):
    """Значения ключа → повороты частей, лицо, мир."""
    t = f / FPS
    inhale = K['br'] > 0.5 and math.sin(2 * math.pi * t / max(0.5, K['brp'])) > 0
    pose = P.breath_pose(parts, inhale)
    c = qy(K['crouch'] * SY)
    # гармошка: всё, что впереди точки 600, уходит вперёд, что сзади — назад
    acc = lambda x: (x - 600) * K['acc']  # noqa: E731
    pose['body'].sx = 1 + K['acc']
    for n in ('tail_mid', 'tail_right', 'tail_left', 'ribbons'):
        pose[n].dy += c
        pose[n].dx += qx(acc(parts[n].pivot[0]))
    pose['body'].dy += c
    # голова; уши сидят на голове и поворачиваются с ней
    h = parts['head']
    htf = Tf(rot=K['hr'], dx=qx(K['hx'] * SX + acc(h.pivot[0])), dy=pose['head'].dy + c + qy(K['hy'] * SY))
    pose['head'] = htf
    for e, k in (('ear_l', 'el'), ('ear_r', 'er')):
        px_, py_ = parts[e].pivot
        X, Y = forward(h, htf, px_, py_)
        pose[e] = Tf(rot=K['hr'] + K[k], dx=X - px_, dy=Y - py_)
    # хвосты: поза, веер и виляние (на вторых)
    t2 = P.on(f, 2)
    for i, (n, k, fan) in enumerate((('tail_mid', 'tm', 0.2), ('tail_right', 'tr', 1.0), ('tail_left', 'tl', -1.0))):
        pose[n].rot += K[k] + fan * K['fan'] + K['wag'] * math.sin(2 * math.pi * K['wagf'] * t2 * 4 - i * 0.9) * (
            1 if K['wagf'] > 0.3 else 2.4)
    pose['ribbons'].warp = ribbon_warp(t2, amp=K['rib'], period=K['ribp'])
    # лапы: подушечки на столе (или где сказано), корпус ниже на crouch
    hip = c + (pose['body'].sy - 1) * -(P.FEET_Y - 600)
    for leg, L in LEGS.items():
        foot = (L['P'][0] + K[f'{leg}_x'] + acc(L['P'][0]), L['P'][1] + K[f'{leg}_y'])
        tf = P.leg_pose(leg, foot, hip, K.get(f'{leg}_f', 0.0))
        for nm, v in tf.items():
            v.dx += acc(L['H'][0]) if nm.endswith('_up') else acc(L['H'][0])
            pose[nm] = v
    # журавлики: парят; садятся (land), сдуваются ветром (wind)
    for i in range(8):
        n = f'crane{i}'
        if n not in parts:
            continue
        px_, py_ = parts[n].pivot
        hover = 6 * math.sin(2 * math.pi * t / 4 * (1 if i % 2 else 2) + i * 1.7)
        lx, ly = LAND[n]
        u = K['land']
        arc = -60 * math.sin(math.pi * u) if 0 < u < 1 else 0
        dx = (lx - px_) * u - K['wind'] * (90 + 20 * i)
        dy = (ly - py_) * u + hover * (1 - u) + arc
        if n in BACK and u > 0.99 and inhale:
            dy -= SY
        pose[n] = Tf(dx=qx(dx), dy=qy(dy))
    face = {k: K[k] for k in ('lid', 'happy', 'wide', 'mouth', 'look')}
    world = {'dy': round(K['dy']), 'fold': K['fold'], 'shadow': K['shadow'], 'f': f, 'lantern': K['lantern'],
             'fan': K['fan9'], 'sparks': K['sparks'], 'nsparks': 12}
    if K['wv'] > 0:
        t3 = P.on(f, 3)
        world['fanwave'] = [K['wv'] * math.sin(2 * math.pi * t3 / 2 - j * 0.55) for j in range(9)]
    if K['stream'] > 0.01:
        # пасть: под носом, с головой (точки сетки); фитиль свечи — в координатах клипа у свечи (см. CANDLE)
        M = (151 + K['hx'] + 1, 97 + K['hy'] + K['crouch'])
        world['stream'] = (CANDLE, M, K['stream'], K['toward'])
    return pose, face, world


def clip(keys, ones=(), blinks=()):
    """Клип из ключей: поза на вторых, кроме кадров в `ones` (быстрые места); моргания — кадры начала."""
    def fn(parts, f, n):
        fk = f if any(a <= f < b for a, b in ones) else (f // 2) * 2
        K = keyed(keys, fk)
        for b in blinks:
            for d, v in ((0, 0.45), (1, 1.0), (2, 1.0), (3, 0.55), (4, 0.2)):
                if f == b + d:
                    K['lid'] = max(K['lid'], v)
        return build(parts, K, f)
    return fn


REST = {}
SLEEP = dict(crouch=27, hy=7, hx=3, el=-10, er=9, tm=-28, tr=-22, tl=-34, wag=0.6, lid=1.0, land=1.0, brp=4.0,
             rib=3, ribp=2.0, fn_x=105, fn_y=0, fn_f=-66, ff_x=40, ff_y=-50, ff_f=70, hn_x=70, hn_y=-6, hf_x=60, hf_y=-70)

# Ухо-закладка: шорох — правое ухо дёргается на звук, голова чуть клонится; уголок уха загибается, как закладка в
# книге; лис так и слушает, моргает; уголок с щелчком распрямляется.
LOOK = clip([
    (0, REST), (14, dict(er=7, look=0.8, hy=-1)), (18, dict(er=3)), (30, dict(hr=4, er=4)),
    (40, dict(fold=1.0)), (68, dict(look=-0.4)), (72, dict(fold=-0.15, er=8)), (76, dict(fold=0.0, er=2)),
    (84, dict(hr=0, look=0, hy=0, er=0)), (96, REST)], ones=((12, 20), (70, 78)), blinks=(52,))

# Складочка: на лапе загнулся уголок — лис поднимает переднюю лапу и разглаживает её языком, трижды; ставит лапу.
FOLD_PAW = dict(fn_x=26, fn_y=-74, fn_f=45, hy=3, hx=1, look=0.6, lid=0.35)
FIDGET_A = clip([
    (0, REST), (12, FOLD_PAW), (18, dict(mouth=0.45, hy=4)), (24, dict(mouth=0.15, hy=3)), (30, dict(mouth=0.45, hy=4)),
    (36, dict(mouth=0.15, hy=3)), (42, dict(mouth=0.45, hy=4)), (48, dict(mouth=0.0, hy=2, lid=0.0)),
    (56, dict(fn_x=0, fn_y=0, fn_f=0, hy=0, hx=0, look=0)), (62, dict(tl=5)), (70, END), (72, END)], ones=((50, 58),))

# Сквозняк: из окна дует — ленточки рвутся, уши прижаты, лис щурится и упирается; журавликов сдувает в сторону;
# ветер стих — встряхивается всем листом, журавлики возвращаются.
FIDGET_B = clip([
    (0, REST), (6, dict(rib=16, ribp=0.35, el=-14, er=-16, lid=0.55, crouch=1, tm=-6, tr=-5, tl=-8, wag=3, wagf=1.0,
                        wind=0.7)),
    (36, dict(wind=0.9)), (42, dict(rib=7, ribp=1.0, wind=0.0, lid=0.0)),
    (44, dict(hx=1, el=8, er=-8, wag=7, wagf=1.5, tm=0, tr=0, tl=0)), (46, dict(hx=-1, el=-8, er=8)),
    (48, dict(hx=1, el=8, er=-8)), (50, dict(hx=-1, el=-8, er=8)), (52, dict(hx=1, el=6, er=-6)),
    (54, dict(hx=0, el=0, er=0, crouch=0, wag=1, wagf=0.25)), (72, REST)], ones=((0, 8), (42, 56)))

# Веер: радость — хвосты раскрываются веером и виляют, глаза дугами, рот улыбкой, два подскока с передними лапами
# вверх; журавлики взлетают кругом и возвращаются.
HAPPY = clip([
    (0, REST), (8, dict(fan=16, happy=1, mouth=0.6, wag=5, wagf=1.0, crouch=1)),
    (12, dict(crouch=0, dy=-4, fn_y=-26, ff_y=-20, fn_f=30, ff_f=30)), (18, dict(dy=0, fn_y=0, ff_y=0, fn_f=0, ff_f=0, crouch=1)),
    (24, dict(crouch=0, dy=-4, fn_y=-26, ff_y=-20, fn_f=30, ff_f=30)), (30, dict(dy=0, fn_y=0, ff_y=0, fn_f=0, ff_f=0)),
    (54, dict(fan=16)), (62, dict(fan=0, happy=0, mouth=0, wag=1, wagf=0.25)), (72, REST)], ones=((8, 32),))

# Устал: зевает (пасть настежь, глаза зажмурены, уши назад), потом обмякает — уши в стороны, хвосты повисли, веки
# тяжёлые; медленно моргает; встряхивает головой и стоит.
TIRED = clip([
    (0, REST), (12, dict(hy=-1, mouth=0.3, lid=0.4)), (22, dict(mouth=1.0, lid=1.0, el=-8, er=-8, hy=-2)),
    (40, dict(mouth=0.0, lid=0.5, hy=0)), (52, dict(hy=2, el=-18, er=16, lid=0.6, tm=-6, tr=-5, tl=-8, crouch=1, wag=0.4)),
    (62, dict(lid=0.95)), (68, dict(lid=0.6)), (72, dict(hy=1)), (80, END), (84, END)], ones=((70, 76),))

# Сворачивается: веки тяжелеют, лис ложится — передние лапы вперёд, задние под себя, хвосты на стол; голова на
# лапы; журавлики садятся: двое ему на спину, двое рядом на стол.
SLEEP_IN = clip([(0, REST), (10, dict(lid=0.5, hy=1)), (16, dict()), (50, SLEEP), (72, SLEEP)])

# Сон: дышит медленно (вдох — 2 с), журавлики на спине поднимаются с ним; во сне дёргается ухо и кончик хвоста.
SLEEP_LOOP = clip([(0, SLEEP), (48, dict(er=SLEEP['er'] + 7)), (52, dict(er=SLEEP['er'])), (70, dict(tl=SLEEP['tl'] + 5)),
                   (76, dict(tl=SLEEP['tl'])), (96, SLEEP)], ones=((46, 54),))

# Потягивается гармошкой: открывает глаза, журавлики взлетают; встаёт; тянется — корпус растягивается мехами
# гармошки, передние лапы вперёд, задние назад, зевок; отпускает — встряхивается.
SLEEP_OUT = clip([
    (0, SLEEP), (10, dict(lid=0.5, er=0, el=0)), (20, dict(lid=0.0, land=0.0)), (48, dict(**REST, crouch=0, hy=0, hx=0,
     tm=0, tr=0, tl=0, wag=1, lid=0.0, land=0.0, brp=2.0, rib=7, ribp=1.0, fn_x=0, fn_y=0, fn_f=0, ff_x=0, ff_y=0, ff_f=0,
     hn_x=0, hn_y=0, hf_x=0, hf_y=0)),
    (60, dict(acc=0.1, fn_x=30, ff_x=28, hn_x=-26, hf_x=-24, hx=3, mouth=0.8, lid=1.0, crouch=2, tm=6, tr=6, tl=6)),
    (72, dict(acc=0.0, fn_x=0, ff_x=0, hn_x=0, hf_x=0, hx=0, mouth=0.0, lid=0.0, crouch=0, tm=0, tr=0, tl=0)),
    (76, dict(wag=6, wagf=1.5, el=6, er=-6)), (80, dict(el=-6, er=6)), (84, dict(el=0, er=0, wag=1, wagf=0.25)),
    (96, REST)], ones=((70, 86),))

# Треск свечи: свеча трещит (кадры 2–14, искры рисует мир) — лис вскакивает: глаза круглые, уши торчком, хвосты
# дыбом, подскок; журавлики разлетаются; смотрит назад на свечу; успокаивается и стоит.
WAKE = clip([
    (0, SLEEP), (3, dict(lid=0.0, wide=1.0, el=4, er=6)), (6, dict(land=0.5)),
    (12, dict(crouch=0, hy=-1, hx=0, el=6, er=8, tm=6, tr=8, tl=4, fan=10, wag=2, wagf=1.0, dy=-4, land=0.0, brp=2.0,
              rib=12, ribp=0.5, fn_x=0, fn_y=0, fn_f=0, ff_x=0, ff_y=0, ff_f=0, hn_x=0, hn_y=0, hf_x=0, hf_y=0,
              look=-1.0)),
    (16, dict(dy=0)), (30, dict(look=-1.0, hx=-1)), (38, dict(wide=0.0, fan=0, tm=0, tr=0, tl=0, rib=7, ribp=1.0,
                                                               look=0, hx=0, el=0, er=0, hy=0, wag=1, wagf=0.25)),
    (48, REST)], ones=((0, 18),))

# ---- второй облик. Клипы у свечи играются в точке AT_CANDLE курсом 6 (лис смотрит влево, на свечу), поэтому
# фитиль в координатах неотражённого клипа: x = 2·104 − 1 − (22 − (92 − 104)) = 173, y — над фитилём.
AT_CANDLE = (92, 176)
CANDLE = (2 * 104 - 1 - (22 - (AT_CANDLE[0] - 104)), 30)
F2 = dict(lantern=1.0, fan9=1.0, sparks=0.6, wv=3.0)

# Превращение: лис смотрит на свечу, раскрывает пасть и втягивает пламя струёй огня; свеча гаснет (мир), лис
# сглатывает — и загорается изнутри; искры; три хвоста раскрываются в девять, как бумажный веер.
TRANSFORM = clip([
    (0, REST), (10, dict(look=0.9, hy=-1, er=4, el=2)), (16, dict(mouth=0.8, stream=1.0, lid=0.3, rib=12, ribp=0.5)),
    (40, dict(mouth=1.0)), (44, dict(mouth=0.0, stream=0.0, lid=0.0, look=0.0)), (46, dict(wide=0.8, crouch=1, sparks=1.4)),
    (56, dict(lantern=1.0, hy=0, er=0, el=0, rib=7, ribp=1.0)), (60, dict(fan9=0.0)), (82, dict(fan9=1.0, wv=3.0)),
    (88, dict(wide=0.0, crouch=0, sparks=0.6)), (96, dict(**F2))], ones=((42, 50),))

# Отдаёт огонь: фонарь смотрит на погасшую свечу и выдыхает в неё струю огня — свеча загорается (мир), лис гаснет,
# девять хвостов складываются обратно в три.
REVERT = clip([
    (0, F2), (8, dict(look=0.9, hy=-1)), (12, dict(mouth=0.8, stream=1.0, toward=-1.0)), (36, dict(mouth=0.0, stream=0.0)),
    (38, dict(look=0.0, hy=0)), (50, dict(lantern=0.0, sparks=0.0)), (62, dict(fan9=0.0, wv=0.0)), (66, dict(happy=1.0)),
    (72, dict(happy=0.0, **{k: 0.0 for k in F2}, toward=1.0))])

IDLE_F2 = clip([(0, F2), (96, F2)], blinks=(60,))

# Павлиний веер: девять хвостов распахиваются шире и бегут волной, глаза дугами, искры фонтаном.
HAPPY_F2 = clip([
    (0, F2), (10, dict(fan9=1.2, wv=6.0, happy=1, mouth=0.5, sparks=1.8, crouch=1)), (14, dict(crouch=0, dy=-3)),
    (20, dict(dy=0)), (50, dict(fan9=1.2)), (62, dict(fan9=1.0, wv=3.0, happy=0, mouth=0, sparks=0.6)), (72, F2)],
    ones=((10, 22),))


def f2_of(fn):
    """Тот же клип во втором облике: фонарь, девять хвостов, искры."""
    def g(parts, f, n):
        r = fn(parts, f, n)
        pose, face, world = r if len(r) == 3 else (*r, None)
        world = {**(world or {}), 'lantern': 1.0, 'fan': 1.0, 'sparks': 0.6, 'fanwave': [3.0 * math.sin(2 * math.pi * P.on(f, 3) / 2 - j * 0.55) for j in range(9)],
                 'f': f, 'nsparks': 12}
        if not isinstance(face, dict):
            face = {'lid': face}
        return pose, face, world
    return g


P.CLIPS.update({
    'look': (LOOK, 96), 'fidget_a': (FIDGET_A, 72), 'fidget_b': (FIDGET_B, 72), 'happy': (HAPPY, 72),
    'tired': (TIRED, 84), 'sleep_in': (SLEEP_IN, 72), 'sleep': (SLEEP_LOOP, 96), 'sleep_out': (SLEEP_OUT, 96),
    'wake_startled': (WAKE, 48),
})
P.CLIPS.update({
    'transform': (TRANSFORM, 96), 'revert': (REVERT, 72), 'idle-f2': (IDLE_F2, 96), 'happy-f2': (HAPPY_F2, 72),
    'walk-f2': (f2_of(P.walk), 36), 'turn-f2': (f2_of(P.turn), 18), 'look-f2': (f2_of(LOOK), 96),
    'fidget_b-f2': (f2_of(FIDGET_B), 72),
})
P.META.update({'sleep': {'loop': True}, 'idle-f2': {'loop': True, 'dark': 1, 'glow': 1}})
for _n in ('happy-f2', 'walk-f2', 'turn-f2', 'look-f2', 'fidget_b-f2'):
    P.META[_n] = {'dark': 1, 'glow': 1}
# мир у свечи: комната темнеет, когда пламя проглочено; пламя вытягивается к лису и тает (flame — сколько огня)
P.META['transform'] = {
    'dark': [0 if f < 44 else 1 for f in range(96)],
    'flame': [1.0 if f < 16 else max(0.0, 1 - (f - 16) / 28) for f in range(96)],
    'glow': [round(min(1.0, max(0.0, (f - 44) / 12)), 3) for f in range(96)],
    'pull': 1,
}
P.META['revert'] = {
    'dark': [1 if f < 36 else 0 for f in range(72)],
    'flame': [0.0 if f < 14 else round(min(1.0, (f - 14) / 22), 3) for f in range(72)],
    'glow': [round(max(0.0, 1 - max(0, f - 36) / 14), 3) for f in range(72)],
}

_G = {}


def _frame(job):
    name, f = job
    fn, n = P.CLIPS[name]
    r = fn(_G['parts'], f, n)
    pose, lid, world = r if len(r) == 3 else (*r, None)
    Image.fromarray(P.render(_G['parts'], pose, lid, _G['pal'], world)).save(P.HERE / 'frames' / name / f'{f:03d}.png')
    return name


def main(names):
    _G['parts'] = P.build_parts()
    _G['pal'] = P.palettes(_G['parts'])
    jobs = []
    for name in names:
        n = P.CLIPS[name][1]
        d = P.HERE / 'frames' / name
        d.mkdir(parents=True, exist_ok=True)
        for old in d.glob('*.png'):
            if int(old.stem) >= n:
                old.unlink()
        jobs += [(name, f) for f in range(n)]
    with Pool(4) as pool:
        for _ in pool.imap_unordered(_frame, jobs, chunksize=4):
            pass
    for name in names:
        print(name, P.CLIPS[name][1], 'frames')
    P.write_manifest()


if __name__ == '__main__':
    import puppet_tricks  # noqa: F401,E402 — трюки, появление, выход, «нос к стеклу»
    main(sys.argv[1:] or list(P.CLIPS))
