import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,output,mode='full']=process.argv.slice(2);
const mod=p=>import(pathToFileURL(path.join(root,p)));
const {loadPainting}=await mod('render.ts'),{compose,frameCount}=await mod('engine.ts'),{lifeCycleCount}=await mod('motion.ts');
const {c,s,b}=await loadPainting('meadow_colossus');
const golden=JSON.parse(fs.readFileSync(path.join(root,'golden/meadow_colossus.json')));
const card=JSON.parse(fs.readFileSync(path.join(root,'c/meadow_colossus.card.json')));
const scale=card.proportions.scale, inv=[1/(1.19*scale),1/(1.19*scale),1/(1.36*scale)];
const tags=['foreL','foreR','hindL','hindR'];
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const mean=pts=>[0,1,2].map(i=>pts.reduce((sum,p)=>sum+p[i],0)/pts.length);
const baseline=new Map(),details={},clips=[],summary={normal:0,gold:0,withEight:0,flagAny:0};
function reconstruct(rig,tag) {
  const faces=rig.prims.filter(p=>p.k===2&&p.t===tag&&p.pts.length===4).slice(0,18).map(f=>f.pts);
  if(faces.length!==18)throw Error('Missing side of an authored ring '+tag+' '+faces.length);
  const rings=[[],[],[]];
  for(let i=0;i<9;i++){
    const u=faces[i*2],l=faces[i*2+1],un=faces[(i*2+2)%18],ln=faces[(i*2+3)%18];
    for(const [a,b] of [[u[3],l[0]],[u[2],l[1]],[u[1],un[0]],[l[2],ln[3]]])
      if(dist(a,b)>1e-8)throw Error('Shape does not have the authored ring topology '+tag);
    rings[0].push(u[0]);rings[1].push(l[0]);rings[2].push(l[3]);
  }
  const world=rings.map(mean),model=world.map(v=>v.map((n,i)=>n*inv[i]));
  return {world,model};
}
function read(clip,f,variant){
 const {body}=compose(c,s,b,clip,f/24,0,variant);
 return Object.fromEntries(tags.map(tag=>[tag,reconstruct(body.rig,tag)]));
}
if(mode==='full')globalThis.__boneExtract=true;
if(mode==='witness') {
 const from=JSON.parse(fs.readFileSync(process.argv[5]));
 let maxPointError=0; const tested=[];
 for(const reference of Object.values(from.details)) {
   const [tag,segment,variant]=reference.key.split('/'),w=reference.worst;
   const actual=read(w.clip,w.f,variant)[tag],rest=read('idle',0,variant)[tag];
   for(const [left,right] of [[actual,w.sample],[rest,reference.rest]])for(const coord of ['world','model'])
    for(let i=0;i<3;i++)maxPointError=Math.max(maxPointError,dist(left[coord][i],right[coord][i]));
   tested.push({tag,segment,variant,clip:w.clip,f:w.f});
 }
 if(maxPointError>1e-8)throw Error('native point mismatch '+maxPointError);
 fs.writeFileSync(output,JSON.stringify({maxPointError,tested},null,2)+'\n');
 console.log('original-renderer extrema',tested.length,maxPointError);process.exit(0);
}
const main=Object.keys(c.animations).find(clip=>clip.startsWith('tech_'));
for(const clip of Object.keys(c.animations)){
 const n=frameCount(c.animations[clip].seconds)*(clip==='life'?lifeCycleCount(c):1);
 if(n!==golden[clip].length)throw Error('Frame count differs '+clip);
 if(mode!=='full'&&clip!=='idle'&&clip!==main)continue;
 for(const variant of (clip==='idle'||clip===main?['normal','gold']:['normal'])){
  const ref=baseline.get(variant)??read('idle',0,variant);baseline.set(variant,ref);
  const indices=mode==='full'?Array.from({length:n},(_,i)=>i):[0,Math.floor(n/2)];
  let flagged=0;
  for(const f of indices){
   const sample=read(clip,f,variant);let trip=false;
   for(const tag of tags)for(let j=0;j<2;j++){
    const key=tag+'/'+(j===0?'upper-middle':'middle-base')+'/'+variant;
    const r=ref[tag],v=sample[tag],rl=dist(r.model[j],r.model[j+1]),rw=dist(r.world[j],r.world[j+1]),l=dist(v.model[j],v.model[j+1]);
    const delta=(l/rl-1)*rw;
    const d=details[key]??={key,n:0,over:0,min:Infinity,max:-Infinity,rest:r,worst:null};
    d.n++;if(Math.abs(delta)>1){d.over++;trip=true;}
    d.min=Math.min(d.min,delta);d.max=Math.max(d.max,delta);
    if(!d.worst||Math.abs(delta)>Math.abs(d.worst.delta)) d.worst={clip,f,delta,sample:v};
   }
   summary[variant]++;summary.withEight++;
   if(trip){flagged++;summary.flagAny++;}
  }
  clips.push({clip,variant,expected:n,read:indices.length,flagged});
 }
}
fs.writeFileSync(output,JSON.stringify({id:c.id,mode,scale,inv,summary,clips,details},null,2)+'\n');
console.log(JSON.stringify(summary));
