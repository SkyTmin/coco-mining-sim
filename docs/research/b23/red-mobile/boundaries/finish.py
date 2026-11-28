"""Verify all original iframe samples and ROI pixels, then assemble text inventory and lossless images."""
import base64,hashlib,io,json,os,zipfile
from collections import Counter
from pathlib import Path
from PIL import Image
from scan import save_pair,atomic

ROOT=Path(__file__).resolve().parent
MATRIX=('observed','manual')
rows=[]
media=[]
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
for name in MATRIX:
    for file in sorted((ROOT/name).glob('*/observation.json')):
        folder=file.parent;result=json.loads(file.read_text());frames=result.get('frames',[])
        if frames:
            with Image.open(folder/'native.png') as image:
                original=image.convert('RGBA')
            left=0
            rebuilt=[]
            for f in frames:
                crop=original.crop((left,0,left+f['width'],f['height']));left+=f['width']
                assert hashlib.sha256(crop.tobytes()).hexdigest()==f['rgbaSha256']
                png=io.BytesIO();crop.save(png,format='PNG')
                rebuilt.append({**f,'png':base64.b64encode(png.getvalue()).decode()})
            assert original.width==left and original.height==max(f['height'] for f in frames)
            prior_crop = digest(folder/'roi4.png') if (folder/'roi4.png').exists() else None
            roi=save_pair(folder,rebuilt)
            if prior_crop:assert prior_crop==digest(folder/'roi4.png')
            assert [f['rgbaSha256'] for f in rebuilt]==[f['rgbaSha256'] for f in frames]
            result['roi']=roi
            atomic(file,result)
        state=result.get('state',{})
        if result['complete']:
            assert len(frames)==4
            assert [f['clip'] for f in frames] == [state['first']]*2+[state['second']]*2
            assert all(a['ordinal']+1==b['ordinal'] and a['time']<b['time'] for a,b in zip(frames,frames[1:]))
        paths={}
        for filename in ('native.png','roi4.png','observation.json'):
            path=folder/filename
            if path.exists():
                rel=path.relative_to(ROOT).as_posix();paths[filename]=rel;media.append(path)
        rows.append({'run':name,'id':result['id'],'name':result['name'],'runtime':result['runtime'],
                     'complete':result['complete'],'reason':result.get('reason'),'events':state.get('events',[]),
                     'first':state.get('first'),'second':state.get('second'),'afterCount':state.get('count'),
                     'old':state.get('old'),'next':state.get('next'),'hidden':state.get('skippedWhileHidden'),
                     'frames':[[f['clip'],f['frame'],f['ordinal'],f['time'],f['width'],f['height'],f['rgbaSha256']] for f in frames],
                     'roi':result.get('roi',{}),'errors':result['errors'],'http':result['httpErrors'],'media':paths})
body=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows)
(ROOT/'transitions.jsonl').write_text(body)
for f in MATRIX:
    members=[r for r in rows if r['run']==f]
    if not members:continue
    print(f,len(members),sum(x['complete'] for x in members),Counter((x['old'],x['next']) for x in members),Counter(a['action'] for x in members for a in x['events']))
    print('sizes changed',[(x['id'],[f[4:6] for f in x['frames']]) for x in members if len({(f[4],f[5]) for f in x['frames']})>1])
    print('zero',[(x['id'],x['first'],x['second']) for x in members if x['roi'] and x['roi']['wholeCommonChange']==0])
chosen={}
for row in rows:
    if row['complete'] and row['id'] not in chosen:chosen[row['id']]=row['run']
summary={'runs':{},'worksWithAnyComplete':len(chosen),'firstCompleteById':chosen}
for name in MATRIX:
    data=[r for r in rows if r['run']==name]
    if not data:continue
    summary['runs'][name]={'works':len(data),'changedClip':sum(r['first'] is not None and r['second'] is not None and r['first']!=r['second'] for r in data),'twoPlusTwo':sum(r['complete'] for r in data),
       'observedPatterns':dict(Counter(f"{r['old']}+{r['next']}" for r in data)),'errors':sum(len(r['errors']) for r in data),'httpErrors':sum(len(r['http']) for r in data),
       'thirdBeforeTwo':sum(any(e['action']=='third-clip-before-two-next-frames' for e in r['events']) for r in data),
       'visuallyUnchangedAtBoundary':sum(r['roi'].get('wholeCommonChange')==0 for r in data)}
atomic(ROOT/'summary.json',summary)
with zipfile.ZipFile(ROOT/'boundary41-evidence.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
    files=[*media,ROOT/'transitions.jsonl',ROOT/'summary.json',*[ROOT/n/'metadata.json' for n in MATRIX if (ROOT/n/'metadata.json').exists()]]
    for f in files:
        item=zipfile.ZipInfo(f.relative_to(ROOT).as_posix(),(2026,11,28,0,0,0));item.compress_type=zipfile.ZIP_DEFLATED
        archive.writestr(item,f.read_bytes())
receipt={'file':'boundary41-evidence.zip','sha256':digest(ROOT/'boundary41-evidence.zip'),'bytes':(ROOT/'boundary41-evidence.zip').stat().st_size,'records':len(rows),'nativePng':sum('native.png' in x['media'] for x in rows),'roi4Png':sum('roi4.png' in x['media'] for x in rows)}
atomic(ROOT/'archive.json',receipt);print(receipt)
