# pack.py <папка кадров> <куда> [какие]: кадры рамы в одну живую картинку webp, проём, размеры
import json, shutil, sys
from glob import glob
from PIL import Image
src, dst, *only = sys.argv[1:]
sizes = {}
for i in only or ('astral', 'nadvoe', 'rognit', 'mona', 'kvadrat'):
    fs = [Image.open(f).convert('RGBA') for f in sorted(glob(f'{src}/{i}/0*.png'))]
    fs[0].save(f'{dst}/{i}-frame.webp', save_all=True, append_images=fs[1:], duration=125, loop=0, lossless=True, method=4, quality=60)
    fs[0].save(f'{dst}/{i}-frame.png', optimize=True)
    shutil.copy(f'{src}/{i}/mask.png', f'{dst}/{i}-mask.png')
    sizes[i] = json.load(open(f'{src}/{i}/size.json'))
print(json.dumps(sizes))
