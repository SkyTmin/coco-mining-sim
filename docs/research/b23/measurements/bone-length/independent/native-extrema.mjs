// Re-run one independently chosen, large displacement using the original engine and drawing code for each ID.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
const [root, sourceDir, outputDir, ...specified] = process.argv.slice(2);
const local = path.dirname(fileURLToPath(import.meta.url));
const registry = JSON.parse(fs.readFileSync(path.join(local,'cap-sources.json')));
const module = name => import(pathToFileURL(path.join(root,name)));
const {loadPainting} = await module('render.ts'), {compose} = await module('engine.ts'), {Rig} = await module('rig/f15-rig.ts');
const cap = Rig.prototype.cap;
const metadata = new WeakMap();
let target = null;
Rig.prototype.cap = function(a,b,...args) {
 const result = cap.call(this,a,b,...args);
 if (!target || this.tag !== target.tag) return result;
 const p = this.prims.at(-1);
 const frame = new Error().stack.split('\n').find(s => s.includes(root) && !s.includes('/rig/f15-rig.ts'));
 const src = frame?.match(/tools\/creatures\/(.+?\.ts:\d+):\d+/)?.[1];
 if (src===target.file) {
   metadata.set(p,[a.slice(),b.slice()]);
   target.received.push(p);
 }
 return result;
};
const difference=(a,b)=>Math.max(...a.flat().map((v,i)=>Math.abs(v-b.flat()[i])));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function detect(body, key) {
 if(key.startsWith('joint ')) {
  const [a,b]=key.slice(6).split('→'), A=body.joints?.[a],B=body.joints?.[b];
  if(!A||!B) return null;
  return {world:[A,B], strategy:'named points',local:null};
 }
 const primary=(body.rig?.prims??[]).filter(p=>metadata.has(p));
 for(const [strategy,array] of [['own rig',primary],['captured direct call',target.received]]) {
  if(array.length!==target.spec.roles.length)continue;
  const p=array[target.idx];return {world:[p.a,p.b],strategy,local:metadata.get(p)};
 }
 return null;
}
const ids=specified.length?specified:fs.readdirSync(sourceDir).filter(x=>x.endsWith('.json')).map(x=>x.slice(0,-5)).sort();
fs.mkdirSync(outputDir,{recursive:true});
for (const id of ids) {
 const record=JSON.parse(fs.readFileSync(path.join(sourceDir,id+'.json')));
 const details=Object.values(record.details).filter(r=>r.variant==='normal').sort((l,r)=>Number(r.physical)-Number(l.physical)||r.maxAbs-l.maxAbs);
 if (!details.length) {
   fs.writeFileSync(path.join(outputDir,id+'.json'),JSON.stringify({id,reason:'no comparable segment in full scan'}));continue;
 }
 // Restrict the assertion to this explicit witness; list unmatched candidates with their reason.
 const {c,s,b}=await loadPainting(id), failures=[];
 let output;
 for(const row of details) {
  const key=row.key,isCap=key.startsWith('cap '),parts=key.split(' ');
  if(isCap) {
   const [unused,file,tag,role]=parts;
   const spec=registry.find(r=>r.painting===id&&r.file+':'+r.line===file&&new RegExp('^(?:'+r.part+')$').test(tag)&&r.roles.includes(role));
   if(!spec) {failures.push([key,'no independently keyed site']);continue;}
   target={file,tag,spec,idx:spec.roles.indexOf(role),received:[]};
  }else target=null;
  function observe(clip,frame) {
   if(target)target.received=[];
   const abort={}; let observation;
   const intercepted={...c,frame(...args){
    const body=c.frame(...args);
    observation=detect(body,key);throw abort;
   }};
   try{compose(intercepted,s,b,clip,frame/24,0,row.variant);}catch(e){if(e!==abort)throw e;}
   return observation;
  }
  const rest=observe(row.form,0), pose=observe(row.max.clip,row.max.f);
  if(!rest||!pose){failures.push([key,'geometry inaccessible or multiple occurrences']);continue;}
  const source=[row.rest,row.max], copy=[rest,pose];
  const worldError=Math.max(...source.map((x,i)=>difference([x.a,x.b],copy[i].world)));
  const localError=isCap?Math.max(...source.map((x,i)=>difference([x.localA,x.localB],copy[i].local))):null;
  const computedDelta=isCap?(distance(...pose.local)/distance(...rest.local)-1)*distance(...rest.world):null;
  output={id,key,physical:row.physical,clip:row.max.clip,frame:row.max.f,form:row.form,strategy:pose.strategy,storedDelta:row.max.delta,computedDelta,worldError,localError};
  break;
 }
 target=null;
 fs.writeFileSync(path.join(outputDir,id+'.json'),JSON.stringify({...output,id,failures}));
}
