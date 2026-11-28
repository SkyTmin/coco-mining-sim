"""Observe the checked-in browser bundle through an isolated response. No source checkout writes."""
import argparse, contextlib, hashlib, http.server, json, math, shutil, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path=='/__bones.html':
            self.send_response(200);self.send_header('Content-type','text/html');self.end_headers()
            self.wfile.write(b'<!doctype html><meta charset="utf-8"><canvas id="view"></canvas>');return
        super().do_GET()

# Raw linked joints are read after the optional second hand takes the rail.
# The hit flash keeps the identity of its source. A separately drawn roll ball has no KRig.
PATCHES=[
('return f0(V,B,r.cx,r.gy+1,q,et)}','return globalThis.__capture(f0(V,B,r.cx,r.gy+1,q,et),h,e.id,t)}'),
('bo.set(e,n)}function Xo','globalThis.__alias(n,t),bo.set(e,n)}function Xo'),
('let f=K0(e,t,n,a,o,!1);if(f)return f','let f=K0(e,t,n,a,o,!1);if(f)return globalThis.__ball(f)'),
('!l)return;let h=(l.alpha??1)','!l)return;globalThis.__present(t,l);let h=(l.alpha??1)')]
INIT="""() => {
 const poses=new WeakMap();globalThis.__observed=null;
 globalThis.__capture=(result,rig,clip,t)=>{
   const value={clip,t};
   for(const key of ['armNear','armFar','legNear','legFar'])value[key]=rig[key].map(p=>[p[0],p[1]]);
   poses.set(result.img,value);return result;
 };
 globalThis.__alias=(newImage,oldImage)=>{const v=poses.get(oldImage);if(v)poses.set(newImage,v);};
 globalThis.__ball=f=>{poses.set(f.img,{form:'roll-ball'});return f;};
 globalThis.__present=(mob,f)=>{if(mob.kind==='king')globalThis.__observed={rig:poses.get(f.img)||null,sx:f.sx??1,sy:f.sy??1,rot:f.rot??0,alpha:f.alpha??1,mode:mob.mode};};
}"""
LOAD="""async () => {
 const mod=await import('./king-painting.mjs');
 const paint=await mod.loadKingPainting(); const ctx=document.getElementById('view').getContext('2d',{willReadFrequently:true});
 globalThis.sample=async (clip,frame,stage,direction,withHash=false)=>{
   globalThis.__observed=null;
   paint.render(ctx,{clip,time:frame/24,direction,stage,tick:frame,battle:globalThis.battle});
   const points=globalThis.__observed??null;
   if(!withHash)return points;
   const bytes=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
   const hash=await crypto.subtle.digest('SHA-256',bytes);
   return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 };
 globalThis.newBattle=stage=>{globalThis.battle=paint.createBattle();globalThis.battle.setStage(stage);};
 return mod.kingCatalogClips();
}"""
MEASURE="""async ([clip,n,stage,dir,signed])=>{
 const keys=['armNear','armFar','legNear','legFar'];
 const ref=await sample('idle',0,stage,dir);if(!ref?.rig?.armNear)throw Error('No idle rig');
 const lengths=(j,sx,sy)=>[0,1].map(k=>Math.hypot((j[k][0]-j[k+1][0])*sx,(j[k][1]-j[k+1][1])*sy));
 const baselines={},rawBase={};
 for(const k of keys){rawBase[k]=lengths(ref.rig[k],1,1);baselines[k]=lengths(ref.rig[k],ref.sx,ref.sy);}
 const out={clip,stage,dir,frames:n,rigFrames:0,ballFrames:0,absent:0,unknown:0,invisible:0,
            rawOver1:0,placedOver1:0,paintingOver1:0,rawWorst:0,placedWorst:0,examples:{},perBone:{}};
 if(signed)out.signed={longer:0,shorter:0,both:0};
 if(clip==='life')newBattle(stage);
 for(let f=0;f<n;f++){
   if(clip==='life'&&f)battle.advance(1/24);
   const v=await sample(clip,f,stage,dir);
   if(!v){out.absent++;continue;} if(v.alpha<=0)out.invisible++;
   if(v.rig?.form==='roll-ball'){out.ballFrames++;continue;}
   if(!v.rig?.armNear){out.unknown++;continue;}out.rigFrames++;
   let rawMax=0,placedMax=0,longer=0,shorter=0;
   for(const k of keys){
     const x=lengths(v.rig[k],1,1),y=lengths(v.rig[k],v.sx,v.sy);
     for(let j=0;j<2;j++){
       const raw=Math.abs(x[j]-rawBase[k][j]),placed=Math.abs(y[j]-baselines[k][j]);
       const name=k+'-'+j;let stats=out.perBone[name]||=[0,0,0,0];
       stats[0]=Math.max(stats[0],raw);stats[1]=Math.max(stats[1],placed);stats[2]+=(raw>1+1e-9);stats[3]+=(placed>1+1e-9);
       if(!k.startsWith('arm'))continue;
       if(signed){longer=Math.max(longer,y[j]-baselines[k][j]);shorter=Math.max(shorter,baselines[k][j]-y[j]);}
       if(raw>out.rawWorst){out.rawWorst=raw;out.examples.raw={f,name,rest:rawBase[k][j],length:x[j],joints:v.rig[k],sx:v.sx,sy:v.sy};}
       if(placed>out.placedWorst){out.placedWorst=placed;out.examples.placed={f,name,rest:baselines[k][j],length:y[j],joints:v.rig[k],sx:v.sx,sy:v.sy};}
       rawMax=Math.max(rawMax,raw);placedMax=Math.max(placedMax,placed);
     }
   }
   if(signed){let a=longer>1+1e-9,b=shorter>1+1e-9;out.signed.longer+=a;out.signed.shorter+=b;out.signed.both+=(a&&b);}
   out.rawOver1+=(rawMax>1+1e-9);out.placedOver1+=(placedMax>1+1e-9);out.paintingOver1+=(2*placedMax>1+1e-9);
 }
 return {out,rest:ref,rawLengths:rawBase,placedLengths:baselines};
}"""
def sha(data):return hashlib.sha256(data).hexdigest()
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('viewer',type=Path);ap.add_argument('output',type=Path)
    ap.add_argument('--stages',default='1,2,3,4');ap.add_argument('--directions',default='0');ap.add_argument('--life-seconds',type=int,default=0)
    ap.add_argument('--clips',default='',help='Optional comma-separated catalog IDs');ap.add_argument('--signed',action='store_true')
    args=ap.parse_args();root=args.viewer.resolve();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    source=(root/'f1-native.mjs').read_text()
    code=source
    for before,after in PATCHES:
        if code.count(before)!=1:raise RuntimeError('Bundle changed around '+before)
        code=code.replace(before,after)
    catalog=next(x for x in json.loads((root/'catalog.json').read_text()) if x['id']=='rat_king')
    assert catalog['runtime']=='f1'
    meta={'kind':'rat_king','runtime':'f1-native.mjs','bundleSha256':sha(source.encode()),'instrumentedSha256':sha(code.encode()),'catalog':catalog['clips'],'control':{}}
    class Handle(Server):
        def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),Handle) as httpd,sync_playwright() as pw:
        threading.Thread(target=httpd.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
        meta['browser']=browser.version
        url='http://127.0.0.1:'+str(httpd.server_port)+'/__bones.html'
        checks=[['idle',0,1,0],['cleaveAim',19,1,0],['trick',31,2,4],['roll',20,3,0]]
        for observed in [False,True]:
            page=browser.new_page()
            if observed:page.route('**/f1-native.mjs',lambda route:route.fulfill(status=200,body=code,content_type='text/javascript'))
            page.goto(url);page.evaluate(INIT)
            runtime=page.evaluate(LOAD)
            assert [c['id'] for c in runtime]==[c['id'] for c in catalog['clips']]
            for clip,n,stage,d in checks:
                key=f'{clip}/{n}/{stage}/{d}'
                h=page.evaluate('v=>sample(...v,true)',[clip,n,stage,d])
                if observed:assert meta['control'][key]==h,(key,meta['control'][key],h)
                else:meta['control'][key]=h
            if not observed:page.close()
        (out/'metadata.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
        store=open(out/'rows.jsonl','w',buffering=1)
        rests={}
        for stage in map(int,args.stages.split(',')):
            for d in map(int,args.directions.split(',')):
                for clip in runtime:
                    if args.clips and clip['id'] not in args.clips.split(','):continue
                    n=clip.get('frames',args.life_seconds*24)
                    if not n:continue
                    v=page.evaluate(MEASURE,[clip['id'],n,stage,d,args.signed]);store.write(json.dumps(v['out'],separators=(',',':'))+'\n')
                    rests[f'{stage}/{d}']={k:v[k] for k in ['rest','rawLengths','placedLengths']}
                (out/'rest.json').write_text(json.dumps(rests,indent=2))
        store.close();browser.close();httpd.shutdown()
if __name__=='__main__':main()
