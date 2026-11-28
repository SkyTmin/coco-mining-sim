"""Serve the pinned viewer bytes via localhost, selecting its checked-in page or Artifact package root."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
import sys,json,hashlib,base64,os,argparse,subprocess
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--repo',type=Path,required=True);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--images',type=Path,required=True);parser.add_argument('--mode',choices=['dove','corpus'],required=True);args=parser.parse_args()
pin='60affec40c74f81e8ce886400ea3b07c0d8f5911'
repo=args.repo.resolve();viewer=repo/'tools/creatures/viewer';res=[]
subprocess.run(['git','-C',str(repo),'diff','--quiet',pin,'--','tools/creatures/viewer'],check=True)
ids=['astral_seer','pocket_magnet','eclipse_drake','ember_panda','bun_panda','crater_titan','kettle_crab','moon_magician']
args.images.mkdir(parents=True,exist_ok=True);args.out.parent.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  resolved=Path(super().translate_path(path))
  if self.server.which=='artifact' and resolved in (viewer,viewer/'index.html'): return str(viewer/'artifact/index.html')
  if self.server.which=='artifact' and resolved==viewer/'gallery.css': return str(viewer/'artifact/gallery.css')
  return str(resolved)
 def log_message(self,*args):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,BrokenPipeError):pass
init="""([id,mode])=>{
 const target=document.querySelector('.feature-painting'),can=target.querySelector('canvas');
 const ctx=can.getContext('2d');window.rows=[];window.pngs={};let running=false,done=false,last='';
 function take(){
   if(done || target.dataset.id!==id || target.getAttribute('aria-busy')==='true')return;
   const clip=target.dataset.clip,n=Number(target.dataset.frame),key=clip+'/'+n;
   if(!clip||!Number.isFinite(n)||last===key)return;
   if(mode==='dove'&&clip==='trick'&&n>=123)running=true;
   if(mode==='corpus'&&clip==='idle')running=true;
   if(!running)return;
   last=key;
   const bytes=ctx.getImageData(0,0,can.width,can.height).data;
   let bright=0;
   if(id==='moon_magician')for(let y=28;y<48;y++)for(let x=140;x<176;x++){let q=4*(y*can.width+x);if(Math.min(bytes[q],bytes[q+1],bytes[q+2])>190)bright++}
   const t=performance.now();const row={clip,frame:n,ms:+t.toFixed(3),bright,id,width:can.width,height:can.height};
   window.rows.push(row);
   if(mode==='dove'&&(n>=129||clip!=='trick'))window.pngs[key]=can.toDataURL('image/png').split(',')[1];
   if(mode==='dove'&&clip!=='trick'||mode==='corpus'&&clip!=='idle')done=true;
 }
 new MutationObserver(take).observe(target,{attributes:true,attributeFilter:['data-clip','data-frame','aria-busy']});
 window.pulse=take;take();
}"""
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--disable-gpu'])
 for kind in ['gallery','artifact']:
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(viewer)));server.which=kind
  Thread(target=server.serve_forever,daemon=True).start()
  ctx=br.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
  ctx.route('https://**',lambda route:route.abort())
  page=ctx.new_page();resources=[];page.on('response',lambda r:resources.append([r.url.split('/')[-1].split('?')[0],r.status]) if r.url.startswith('http://127.') else None)
  error=[];page.on('pageerror',lambda e:error.append(str(e)))
  for id in (['moon_magician'] if args.mode=='dove' else ids):
   resources.clear();error.clear();page.goto(f'http://127.0.0.1:{server.server_port}/?pet={id}',wait_until='domcontentloaded')
   page.wait_for_function("id=>{let p=document.querySelector('.feature-painting');return p?.dataset.id===id&&p.dataset.clip&&p.getAttribute('aria-busy')==='false'}",arg=id,timeout=20000)
   # Mirror the source canvas 1:1 for review; it is the exact intrinsic canvas, not a CSS downscale.
   if args.mode=='corpus':
    page.locator('#clips button[data-clip="idle"]').click();page.wait_for_function("()=>document.querySelector('.feature-painting').dataset.clip==='idle'")
   page.evaluate(init,[id,args.mode])
   if args.mode=='dove':
    hero=page.locator('.feature-painting');hero.tap();hero.tap()
    page.wait_for_function("()=>rows.some(s=>s.clip!=='trick')",timeout=22000)
   else:
    page.wait_for_function("()=>rows.length>=2",timeout=4000)
    page.locator('#clips button[data-clip="walk"]').click()
    page.wait_for_function("()=>rows.some(s=>s.clip!=='idle')",timeout=5000)
   rows=page.evaluate('rows');pfiles={}
   for key,b64 in page.evaluate('pngs').items():
    buf=base64.b64decode(b64);file=args.images/(kind+'-'+id+'-'+key.replace('/','-')+'.png');file.write_bytes(buf);pfiles[key]=hashlib.sha256(buf).hexdigest()
   if args.mode=='corpus': rows=rows[-3:]
   a=json.loads((viewer/'atlases'/id/'atlas.json').read_text());assert all(0<=r['frame']<len(a['clips'][r['clip']]) for r in rows)
   configs=repo/'tools/creatures/c'/(id+'.studio.json');declared=list(json.loads(configs.read_text()).get('props',{})) if configs.exists() else []
   res.append(dict(page=kind,id=id,mode=args.mode,css=page.locator('.feature-painting canvas').first.bounding_box(),native=rows,declared=declared,pngSHA256=pfiles,httpError=[r for r in resources if r[1]>=400],errors=list(error)))
   args.out.write_text(json.dumps(dict(pin=pin,browser=br.version,results=res),indent=2,ensure_ascii=False)+'\n')
  ctx.close();server.shutdown()
 br.close()
