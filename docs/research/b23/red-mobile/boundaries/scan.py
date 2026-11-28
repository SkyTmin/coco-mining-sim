"""Capture the first observed action switch at 390x844 in the checked-in mobile gallery."""
import argparse,base64,hashlib,io,json,os,shutil,subprocess,tempfile,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote,urlsplit
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright,TimeoutError as PWTimeout

HERE=Path(__file__).resolve().parent
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def atomic(path,value):
    temp=path.with_suffix('.partial');temp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n');temp.replace(path)

def save_pair(folder,frames):
    images=[]
    for frame in frames:
        img=Image.open(io.BytesIO(base64.b64decode(frame.pop('png')))).convert('RGBA')
        frame['rgbaSha256']=hashlib.sha256(img.tobytes()).hexdigest()
        images.append(img)
    if not images:return {}
    cols=[im.width for im in images]
    full=Image.new('RGBA',(sum(cols),max(im.height for im in images)))
    left=0
    for im in images:full.paste(im,(left,0));left+=im.width
    full.save(folder/'native.png')
    boundary=next((i for i in range(1,len(frames)) if frames[i]['clip']!=frames[i-1]['clip']),None)
    if boundary is None:return {}
    w=min(im.width for im in images);h=min(im.height for im in images);edge=min(36,w,h)
    a,b=[np.asarray(im)[:h,:w] for im in images[boundary-1:boundary+1]]
    changed=np.any(a!=b,axis=2).astype('int32')
    sums=np.pad(changed.cumsum(0).cumsum(1),((1,0),(1,0)))
    density=sums[edge:,edge:]-sums[:-edge,edge:]-sums[edge:,:-edge]+sums[:-edge,:-edge]
    ys,xs=np.where(density==density.max())
    pick=np.argmin((xs+edge/2-w/2)**2+(ys+edge/2-h/2)**2);x=int(xs[pick]);y=int(ys[pick])
    roi=Image.new('RGBA',(len(images)*edge*4,edge*4))
    for i,im in enumerate(images):
        roi.paste(im.crop((x,y,x+edge,y+edge)).resize((edge*4,edge*4),Image.Resampling.NEAREST),(i*edge*4,0))
    roi.save(folder/'roi4.png')
    return {'box':[x,y,edge,edge],'maxChangedInBox':int(density.max()),'wholeCommonChange':int(changed.sum()),'commonSize':[w,h]}

def until(page,predicate,timeout):
    try:page.wait_for_function(predicate,timeout=timeout,polling='raf');return True
    except PWTimeout:return False

def one(browser,entry,base,out,manual=False):
    identity=entry['id'];folder=Path(tempfile.mkdtemp(prefix=identity+'-',dir=out))
    context=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    page=context.new_page();errors=[];http=[];result={'id':identity,'name':entry['name'],'runtime':entry.get('runtime','atlas'),'errors':errors,'httpErrors':http}
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:http.append([urlsplit(r.url).path,r.status]) if r.status>=400 else None)
    try:
        page.add_init_script(path=HERE/'observer.js')
        page.goto(f'{base}/?pet={quote(identity)}'+('&armed=manual' if manual else ''),wait_until='domcontentloaded',timeout=15000)
        hero=page.locator('.feature-painting')
        hero.scroll_into_view_if_needed(timeout=4000)
        if manual:
            page.wait_for_function("() => document.querySelector('.feature-painting')?.dataset.clip && document.querySelector('.feature-painting').getAttribute('aria-busy')==='false'",timeout=10000)
            page.evaluate("""() => {
              const idle=document.querySelector('#clips button[data-clip="idle"]');
              if(!idle)throw Error('native idle control absent');
              idle.click();markAction('start-at-standard-idle-control');window.boundaryArmed=true;
            }""")
        if not until(page,"() => window.boundaryState().old>=2 || window.boundaryState().second",7000):raise ValueError('two old frames unavailable within 7s')
        if not until(page,"() => window.boundaryState().second!==null",600):
            page.evaluate("markAction('standard-touch-hero')");hero.tap(timeout=3500)
        if not until(page,"() => window.boundaryState().second!==null",1050):
            available=page.locator('#clips button').evaluate_all("(bs)=>bs.filter(x=>!x.disabled).map(x=>x.dataset.clip)")
            current=page.evaluate('boundaryState().first')
            choice=next((c for c in ['show','trick','happy','work','walk','idle',*available] if c in available and c not in (current,'life')),None)
            if choice:
                # Trigger the standard clip button while keeping the hero visible. Scrolling to the long selector would itself hide the presentation.
                page.evaluate("c=>{markAction('standard-clip-button:'+c);document.querySelector('#clips button[data-clip='+CSS.escape(c)+']').click()}",choice)
        until(page,"() => window.boundaryState().next===2 || window.boundaryState().events.some(e=>e.action==='third-clip-before-two-next-frames')",3600)
        state=page.evaluate('boundaryState()');frames=page.evaluate('takeBoundary()')
        roi=save_pair(folder,frames)
        result.update(state=state,frames=frames,roi=roi,complete=(state['old']==2 and state['next']==2 and state['first']!=state['second'] and not state['skippedWhileHidden']))
        if not result['complete']:result['reason']='presentation did not supply 2+2 continuously visible distinct frame labels'
    except Exception as e:result.update(complete=False,reason=str(e))
    finally:context.close()
    atomic(folder/'observation.json',result)
    folder.replace(out/identity)
    return result

def main():
    parser=argparse.ArgumentParser();parser.add_argument('creatures',type=Path);parser.add_argument('out',type=Path);parser.add_argument('--only');parser.add_argument('--manual',action='store_true');args=parser.parse_args()
    root=args.creatures.resolve();viewer=root/'viewer';out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
    catalog=json.loads((viewer/'catalog.json').read_text());ids={p.stem for p in (root/'golden').glob('*.json')};entries=[r for r in catalog if r['id'] in ids]
    if args.only:entries=[r for r in entries if r['id'] in args.only.split(',')]
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=viewer));threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or shutil.which('chromium'),args=['--disable-gpu','--disable-dev-shm-usage'])
        meta={'browser':browser.version,'viewport':[390,844],'DPR':2,'touch':True,'revision':subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip(),'viewerSha256':hashlib.sha256((viewer/'viewer.mjs').read_bytes()).hexdigest(),'eligible':len(entries),'manual':args.manual}
        atomic(out/'metadata.json',meta)
        for i,r in enumerate(entries):
            if (out/r['id']/'observation.json').exists():continue
            result=one(browser,r,'http://127.0.0.1:'+str(server.server_port),out,args.manual)
            print(i+1,r['id'],result['complete'],result.get('reason',''),flush=True)
        browser.close()
    server.shutdown()
if __name__=='__main__':main()
