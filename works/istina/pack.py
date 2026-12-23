# pack.py <папка кадров> <куда> [какие]: кадры рамы в одну живую картинку webp, проём, размеры
import json, sys
from glob import glob
from PIL import Image, ImageOps
src, dst, *only = sys.argv[1:]
sizes = {}
for i in only or ('astral', 'nadvoe', 'rognit', 'mona', 'kvadrat', 'dotyanulsya', 'murlen', 'shmyg', 'raskat', 'gravis', 'ponchik', 'zenit'):
    # страница считает, что рама лежит на листе 480×520; рама побольше получает поля и ложится в тот же лист целиком
    def fit(im):
        W = max(im.width, -(-im.height * 480 // 520)); H = max(im.height, -(-W * 520 // 480)); a, b = (W - im.width) // 2, (H - im.height) // 2
        return im if (W, H) == im.size else ImageOps.expand(im, (a, b, W - im.width - a, H - im.height - b), (0, 0, 0, 0))
    fs = [fit(Image.open(f).convert('RGBA')) for f in sorted(glob(f'{src}/{i}/0*.png'))]
    fs[0].save(f'{dst}/{i}-frame.webp', save_all=True, append_images=fs[1:], duration=125, loop=0, lossless=True, method=4, quality=60)
    fs[0].save(f'{dst}/{i}-frame.png', optimize=True)
    fit(Image.open(f'{src}/{i}/mask.png').convert('RGBA')).save(f'{dst}/{i}-mask.png', optimize=True)
    q = json.load(open(f'{src}/{i}/size.json')); w, h = fs[0].size; pad, top = (w - q['w']) // 2, (h - q['h']) // 2; x, y, a, b = q['art']
    q['page'] = [round(v, 1) for v in ((x + pad) * 480 / w, (y + top) * 520 / h, a * 480 / w, b * 520 / h)]; sizes[i] = q  # page — это art для ART в index.html
print(json.dumps(sizes))
