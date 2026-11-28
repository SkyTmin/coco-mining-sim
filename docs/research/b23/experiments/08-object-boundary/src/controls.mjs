// Run from the checked-out tools/creatures under its pinned Node 22 environment.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pin='60affec40c74f81e8ce886400ea3b07c0d8f5911';
execFileSync('git',['diff','--quiet',pin,'--','.']);
const mod=file=>import(pathToFileURL(resolve(file)));
const {compose}=await mod('engine.ts');
const {savePNG}=await mod('render-io.ts');
const images=process.argv[2];
const {loadPainting}=await mod('render.ts');
const {recordFx,clipReport}=await mod('studio/events.ts');
const {sizeOf}=await mod('types.ts');
const digest=px=>createHash('sha1').update(px.data).digest('hex').slice(0,10);
const golden=id=>JSON.parse(readFileSync('golden/'+id+'.json','utf8'));
function shape(...layers){
 const {w,h}=layers[0];let n=0,left=w,top=h,right=-1,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!layers.some(px=>px.data[4*(w*y+x)+3]>=128))continue;
  n++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return {n,box:n?[left,top,right,bottom]:null};
}
const m=await loadPainting('moon_magician'),g=golden(m.c.id).show;
const {fx}=recordFx(()=>{for(let i=0;i<g.length;i++)assert.equal(digest(compose(m.c,m.s,m.b,'show',i/24).picture),g[i]);});
const report=await clipReport(m.c.id,'show',true,{},fx);
const original=fx.marks.get('hat'),markedFrames=[...original.keys()].sort((a,b)=>a-b);
const intervals=report.props.hat;
const stateAt=n=>intervals.find(([s,a,b])=>a<=n&&n<=b)[0];
const around=Array.from(new Set(markedFrames.filter(n=>!original.has(n-1)||!original.has(n+1)).flatMap(n=>[n-1,n,n+1]))).filter(n=>n>=0&&n<g.length).sort((a,b)=>a-b).map(n=>({n,state:stateAt(n),world:original.get(n)??null,socket:fx.poses.get(n)?.hatOpening??null}));
const propsOnly=r=>r.issues.filter(i=>i.kind.startsWith('prop_'));
const mutants=[];
for(const removed of [1,84]){
 assert.ok(original.has(removed));
 const without=new Map(original);without.delete(removed);
 const mutant=await clipReport(m.c.id,'show',true,{}, {...fx,marks:new Map([...fx.marks,['hat',without]])});
 mutants.push({removed,issues:propsOnly(mutant)});
}
const hat={id:'hat',frames:g.length,ranges:intervals,marked:markedFrames.length,around,issues:propsOnly(report),mutants};
const galleryHat=[];
for(const [clip,frames] of [['idle',[3,4,5]],['walk',[0]]]){
 const gold=golden(m.c.id)[clip];
 const {fx:captured}=recordFx(()=>{for(const n of frames)assert.equal(digest(compose(m.c,m.s,m.b,clip,n/24).picture),gold[n]);});
 const timeline=await clipReport(m.c.id,clip);
 for(const frame of frames)galleryHat.push({clip,frame,state:timeline.props.hat.find(([,a,b])=>a<=frame && frame<=b)[0],world:captured.marks.get('hat')?.get(frame)??null,socket:captured.poses.get(frame)?.hatOpening??null,golden:gold[frame]});
}
const k=await loadPainting('kettle_crab'),kg=golden(k.c.id).trick,crab=[];
for(let frame=49;frame<=76;frame++){
 const result=compose(k.c,k.s,k.b,'trick',frame/24),hash=digest(result.picture);
 assert.equal(hash,kg[frame]);
 if(images && frame>=54 && frame<=59)savePNG(join(images,'crab-exit-'+frame+'.png'),result.picture);
 const {body,over}=result.layers;
 crab.push({frame,native:[body.w,body.h],body:shape(body),over:shape(over),either:shape(body,over),golden:hash});
}
console.log(JSON.stringify({pin,node:process.version,hat,galleryHat,crab:{size:sizeOf(k.c),rows:crab}},null,2));
