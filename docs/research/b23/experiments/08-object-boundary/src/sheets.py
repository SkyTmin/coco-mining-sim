"""Write native-size sheets only; combine captures from one run per page."""
from argparse import ArgumentParser
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageDraw
p=ArgumentParser()
p.add_argument('--browser',type=Path,required=True)
p.add_argument('--images',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
missing=[]
def board(name,rows):
    widths=[sum(im.width for im,label in row) for row in rows]
    out=Image.new('RGB',(max(widths),sum(max(im.height for im,label in row)+20 for row in rows)),(41,44,48))
    pen=ImageDraw.Draw(out)
    y=0
    for row in rows:
        x=0
        for im,label in row:
            pen.text((x+6,y+3),label,fill='white')
            out.paste(im.convert('RGB'),(x,y+20));x+=im.width
        y+=max(im.height for im,label in row)+20
    out.save(a.out/(name+'.png'))
def read(name):
    with Image.open(a.images/(name+'.png')) as im:return im.convert('RGB')
for group in json.loads(a.browser.read_text())['results']:
    frame=group['native'][-1]
    keys=['trick/129','trick/130','trick/131',frame['clip']+'/'+str(frame['frame'])]
    if any(key not in group['pngSHA256'] for key in keys):
        missing.append(group['page']);continue
    sample=[]
    for key in keys:
        name=group['page']+'-moon_magician-'+key.replace('/','-')
        assert hashlib.sha256((a.images/(name+'.png')).read_bytes()).hexdigest()==group['pngSHA256'][key]
        sample.append((read(name),group['page']+' '+key))
    board(group['page'],[sample])
controls=[
    [(read('occlusion-'+str(n)),'full / flock 0 / '+str(n)) for n in (114,115,116)],
    [(read('rear-mask-'+str(n)),'rear layer delta / '+str(n)) for n in (114,115,116)],
    [(read('crab-exit-'+str(n)),'top exit / crab '+str(n)) for n in (55,56,57)]]
board('controls',controls)
if missing:print('Browser did not present all requested frames in this run: '+', '.join(missing))
