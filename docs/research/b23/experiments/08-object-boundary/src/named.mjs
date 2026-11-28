// Read-only controls. Run from tools/creatures with node --import tsx.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,symlinkSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=process.cwd(),file='c/moon_magician-fx.ts',source=readFileSync(file,'utf8');
const pin='60affec40c74f81e8ce886400ea3b07c0d8f5911';
execFileSync('git',['diff','--quiet',pin,'--','.']);
const temp=mkdtempSync(join(tmpdir(),'b25-named-fx-'));
const mod=f=>import(pathToFileURL(f));
const targets=[
 ['drawDove(near ? f.above : f.under, pos','watched("flock/"+i, f, near ? "above" : "under", near ? f.above : f.under, pos'],
 ['drawDove(f.above, [hatTop[0]','watched("last", f, "above", f.above, [hatTop[0]'],
 ['drawDove(f.above, [floor[0]','watched("exit/"+i, f, "above", f.above, [floor[0]'],
];
let changed=source;
for(const [needle,replacement] of targets){
 assert.equal(source.split(needle).length,2);
 changed=changed.replace(needle,replacement);
}
changed+='\nfunction watched(id, f, layer, pen, pos, ...params) {\n const block=globalThis.__b25Track(id,layer,pos,f.points.hatOpening);\n if(!block) drawDove(pen,pos,...params);\n}\n';
const digest=px=>createHash('sha1').update(px.data).digest('hex').slice(0,10);
function compare(px,other){
 let n=0,x0=px.w,y0=px.h,x1=-1,y1=-1;
 for(let i=0;i<px.data.length;i+=4){
  if(px.data[i]===other.data[i]&&px.data[i+1]===other.data[i+1]&&px.data[i+2]===other.data[i+2]&&px.data[i+3]===other.data[i+3])continue;
  const at=i/4,x=at%px.w,y=Math.floor(at/px.w);n++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
 }
 return {n,box:n?[x0,y0,x1,y1]:null};
}
try{
 mkdirSync(join(temp,'c'));
 for(const dir of ['kit','fx','scenes','rig','node_modules'])symlinkSync(join(root,dir),join(temp,dir),'dir');
 symlinkSync(resolve('c/moon_magician-poses.ts'),join(temp,'c/moon_magician-poses.ts'));
 writeFileSync(join(temp,'package.json'),'{"type":"module"}');
 writeFileSync(join(temp,file),changed);
 const {loadPainting}=await mod(resolve('render.ts'));
 const {compose}=await mod(resolve('engine.ts'));
 const {savePNG}=await mod(resolve('render-io.ts'));
 const {Px}=await mod(resolve('rig/px.ts'));
 const images=process.argv[2];
 const {magicianEffects}=await mod(join(temp,file));
 const {c,s,b}=await loadPainting('moon_magician');
 const g=JSON.parse(readFileSync('golden/moon_magician.json','utf8'));
 const cfg={...c,effects:magicianEffects};
 let blocked,seen=[];
 globalThis.__b25Track=(id,layer,pos,hat)=>{
  seen.push({id,layer,pos,hat,distanceToHat:hat?Math.hypot(pos[0]-hat[0],pos[1]-hat[1]):null});
  return blocked===id;
 };
 const jobs=new Map();
 function add(clip,frames,ids){
  for(const frame of frames)for(const id of ids){const key=clip+'/'+frame;const v=jobs.get(key)??{clip,frame,ids:new Set()};v.ids.add(id);jobs.set(key,v);}
 }
 add('trick',[123,124,127,128,129,130,131],['last']);
 add('turn',[0,31,39,46],['last']);
 add('walk_nw',[0],['last']);
 add('trick',[84,89,99,110,114,115,116,117,118,120],Array.from({length:5},(_,i)=>'flock/'+i));
 add('show',[60,80,90,97,98,99,100,101,130,131],['exit/0','exit/1','exit/2']);
 const rows=[];
 for(const {clip,frame,ids} of jobs.values()){
  const t=frame/24;blocked=null;seen=[];
  const full=compose(cfg,s,b,clip,t),fullHash=digest(full.picture);
  assert.equal(fullHash,g[clip][frame],clip+'/'+frame+' changed by passive observer');
  const records=seen.slice();
  const raw=compose(c,s,b,clip,t);
  assert.equal(digest(raw.picture),fullHash,'control versus untouched drawing');
  for(const id of ids){
   blocked=id;seen=[];
   const sample=compose(cfg,s,b,clip,t);
   const observation=records.find(z=>z.id===id)??null;
   const fullDelta=compare(full.picture,sample.picture);
   const layerDeltas={};
   for(const layer of ['fxu','fxo','over','body','light']){
    if(!(layer in full.layers))continue;
    const d=compare(full.layers[layer],sample.layers[layer]);if(d.n)layerDeltas[layer]=d;
   }
   if(images && clip==='trick' && id==='flock/0' && [114,115,116].includes(frame)){
    savePNG(join(images,'occlusion-'+frame+'.png'),full.picture);
    const mask=new Px(full.picture.w,full.picture.h);
    const a=full.layers.fxu.data,b=sample.layers.fxu.data;
    for(let q=0;q<a.length;q+=4){
     if(a[q]!==b[q]||a[q+1]!==b[q+1]||a[q+2]!==b[q+2]||a[q+3]!==b[q+3])mask.data.set([255,255,255,255],q);
    }
    savePNG(join(images,'rear-mask-'+frame+'.png'),mask);
   }
   rows.push({clip,frame,id,observed:observation,native:[full.picture.w,full.picture.h],fullDelta,layerDeltas,golden:fullHash});
  }
 }
 console.log(JSON.stringify({pin,node:process.version,sourceSHA256:createHash('sha256').update(source).digest('hex'),tracedFrames:jobs.size,rows},null,2));
}finally{delete globalThis.__b25Track;rmSync(temp,{recursive:true,force:true});}
