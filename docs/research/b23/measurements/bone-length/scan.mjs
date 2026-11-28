// One accepted painting per process. Run in the private tree prepared by prepare.py.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {deltaPixels,beyondOne} from './metric.mjs';
const [id,out,limitText]=process.argv.slice(2),limit=limitText?Number(limitText):Infinity;
const dir=path.dirname(fileURLToPath(import.meta.url)), at=p=>import(pathToFileURL(path.resolve(p)));
const {loadPainting}=await at('render.ts'),{compose,frameCount}=await at('engine.ts'),{lifeCycleCount}=await at('motion.ts');
const {c,s,b}=await loadPainting(id);
const golden=JSON.parse(fs.readFileSync('golden/'+id+'.json'));
const caps=JSON.parse(fs.readFileSync(path.join(dir,'cap-sources.json'))).filter(x=>x.painting===id);
const sites=new Map();
for(const spec of caps){const key=spec.file+':'+spec.line;const list=sites.get(key)??[];list.push({...spec,re:new RegExp('^(?:'+spec.part+')$')});sites.set(key,list);}
const jointGroups=JSON.parse(fs.readFileSync(path.join(dir,'joint-sources.json'))).groups.filter(g=>g.ids.includes(id));
const pairs=[];
for(const group of jointGroups)for(const [a,b] of group.pairs)pairs.push({a,b,physical:group.kind.startsWith('rigid-'),why:group.kind});
const standard=new Set(['astral_seer','bramble_warden','coin_dragon','crater_titan','dream_sneak','eclipse_drake','frost_yeti','gem_beetle','grove_lord','meadow_colossus','moon_magician','moon_warden','penguin_marshal','rat_king','storm_lord','storm_ram','toad_shaman']);
if(standard.has(id))for(const s of ['L','R'])for(const [a,b] of [['shoulder','elbow'],['elbow','hand']])pairs.push({a:a+s,b:b+s,physical:!['bramble_warden','meadow_colossus','storm_ram','gem_beetle'].includes(id),why:['bramble_warden','meadow_colossus','storm_ram','gem_beetle'].includes(id)?'driver/proxy':'named-limb'});
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
let factors=new WeakMap(),drawn;
globalThis.__boneExtract=true;
globalThis.__boneScaled=(old,point,s,z)=>{const oldScale=factors.get(old)??[1,1];factors.set(point,[oldScale[0]*s,oldScale[1]*z]);};
globalThis.__boneDrawn=rig=>{drawn.add(rig);};
const recover=p=>{const f=factors.get(p)??[1,1];return [p[0]/f[0],p[1]/f[0],p[2]/f[1]];};
function readFrame(clip,f,variant) {
  drawn=new Set();factors=new WeakMap();
  const {body,poseAnim}=compose(c,s,b,clip,f/24,0,variant), joints=body.joints??{}, vals=new Map(),ambiguous=[];
  for(const {a,b,physical,why} of pairs){
    const A=joints[a],B=joints[b];if(!A||!B)continue;
    const fa=factors.get(A)??[1,1],fb=factors.get(B)??[1,1],tag='joint '+a+'→'+b;
    if(fa[0]!==fb[0]||fa[1]!==fb[1]){ambiguous.push(tag);continue;}
    vals.set(tag,{a:A,b:B,la:recover(A),lb:recover(B),physical,why});
  }
  if(body.rig)drawn.add(body.rig);
  const groups=new Map(), seen=new WeakSet();
  for(const rig of drawn)for(const p of rig.prims??[]){
    if(seen.has(p))continue;seen.add(p);
    if(p.k!==1||!p.measurementSite)continue;
    for(const spec of sites.get(p.measurementSite)??[]){
      if(!spec.re.test(p.t??''))continue;
      const tag=p.measurementSite+' '+(p.t??'');const arr=groups.get(tag)??[];arr.push({p,spec});groups.set(tag,arr);
    }
  }
  for(const [tag,items] of groups){
    const spec=items[0].spec;
    if(items.length!==spec.roles.length){ambiguous.push(tag);continue;}
    for(const [i,{p}] of items.entries()){
      const key='cap '+tag+' '+spec.roles[i];
      vals.set(key,{a:p.a,b:p.b,la:p.measurementLocal[0],lb:p.measurementLocal[1],physical:true,why:spec.condition});
    }
  }
  return {vals,ambiguous,local:poseAnim,sx:body.sx??1,sy:body.sy??1};
}
const xyz=(r)=>({a:r.a,b:r.b,localA:r.la,localB:r.lb});
const rests=new Map(),details={},clips=[],ambiguous={},unmatched={},units='abs(Lmodel(t)/Lmodel(rest)-1)*Lworld(rest); threshold strictly > 1';
function rest(form,variant){
  const key=form+' '+variant;
  if(!rests.has(key))rests.set(key,readFrame(form,0,variant));
  return rests.get(key);
}
const main=Object.keys(c.animations).find(a=>a.startsWith('tech_'));
const counters={normal:0,gold:0,withPhysical:0,withoutPhysical:0,flaggedPhysicalFrames:0,flaggedDiagnosticFrames:0},start=Date.now();
for(const clip of Object.keys(c.animations))for(const variant of (clip==='idle'||clip===main?['normal','gold']:['normal'])){
 const n=frameCount(c.animations[clip].seconds)*(clip==='life'?lifeCycleCount(c):1);
 if(golden[clip]?.length!==n)throw Error(id+'/'+clip+' frame list diverged from golden');
 const row={clip,variant,expected:n,scanned:0,withPhysical:0,flagged:0,missingReference:0};
 for(let f=0;f<Math.min(n,limit);f++){
   const x=readFrame(clip,f,variant), form=/-f2$/.test(x.local)&&c.animations['idle-f2']?'idle-f2':'idle', ref=rest(form,variant);
   let physical=false,flagged=false,diagnostic=false;
   for(const why of x.ambiguous){ambiguous[why]=(ambiguous[why]??0)+1;}
   for(const [key,v] of x.vals){
     const r=ref.vals.get(key);if(!r){unmatched[key]=(unmatched[key]??0)+1;row.missingReference++;continue;}
     const rl=distance(r.la,r.lb),rw=distance(r.a,r.b),l=distance(v.la,v.lb),world=distance(v.a,v.b);
     if(!(rl>1e-9&&rw>1e-9)||![rl,rw,l,world].every(Number.isFinite)){unmatched[key]=(unmatched[key]??0)+1;continue;}
     const delta=deltaPixels(l,rl,rw), abs=Math.abs(delta),uncorrected=Math.abs(world-rw),name=key+' | '+form+' '+variant;
     const acc=details[name]??={key,form,variant,physical:v.physical,why:v.why,n:0,over:0,stretch:0,shorten:0,rawOnly:0,
       rest:xyz(r),restModelLength:rl,restWorldLength:rw,maxAbs:-1,max:null,maxStretch:0,maxShorten:0};
     acc.n++;if(v.physical)physical=true;
     if(beyondOne(delta)){acc.over++;if(delta>0)acc.stretch++;else acc.shorten++;if(v.physical)flagged=true;else diagnostic=true;}
     if(!beyondOne(delta)&&beyondOne(uncorrected))acc.rawOnly++;
     if(abs>acc.maxAbs){acc.maxAbs=abs;acc.max={clip,f,local:x.local,delta,worldDelta:world-rw,sx:x.sx,sy:x.sy,...xyz(v)};}
     acc.maxStretch=Math.max(acc.maxStretch,delta);acc.maxShorten=Math.max(acc.maxShorten,-delta);
   }
   row.scanned++;counters[variant]++;if(physical){row.withPhysical++;counters.withPhysical++;}else counters.withoutPhysical++;
   if(flagged){row.flagged++;counters.flaggedPhysicalFrames++;}if(diagnostic)counters.flaggedDiagnosticFrames++;
 }
 clips.push(row);
}
const dest=path.join(out,id+'.json');fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(dest+'.tmp',JSON.stringify({id,revision:'cced294da2ebed3a0db5a5f9e6100903a849a739',node:process.version,units,
 seconds:(Date.now()-start)/1000,namedPairs:pairs,acceptedCapSites:caps.length,counters,clips,ambiguous,unmatched,details}));
fs.renameSync(dest+'.tmp',dest);
console.log(id,JSON.stringify(counters),((Date.now()-start)/1000).toFixed(2)+'s');
