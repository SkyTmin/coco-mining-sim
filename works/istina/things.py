# Обрезать экспонаты по краю и сложить гримасы Уст в одну полосу: things.py <откуда> <куда>
import sys; from glob import glob; from os.path import basename; from PIL import Image
a,b=sys.argv[1:]
for f in glob(a+'/x-*.png'): m=Image.open(f).convert('RGBA'); m.crop(m.getbbox()).save(f'{b}/{basename(f)}',optimize=True)
q=sorted(glob(a+'/mouth-*.png')); o=Image.new('RGBA',(416*len(q),416))
for i,f in enumerate(q): o.paste(Image.open(f),(i*416,0))
o.quantize(128).save(b+'/mouth.png',optimize=True)
