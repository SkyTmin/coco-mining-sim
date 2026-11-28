// Negative material controls: select source-located rigid parts on a flexible-body figure.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,id,output]=process.argv.slice(2);
const mod=name=>import(pathToFileURL(path.join(root,name)));
const {loadPainting}=await mod('render.ts'),{compose,frameCount}=await mod('engine.ts'),{lifeCycleCount}=await mod('motion.ts');
const {c,s,b}=await loadPainting(id);
const golden=JSON.parse(fs.readFileSync(path.join(root,'golden/'+id+'.json')));
globalThis.__boneExtract=true;
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function endpoints(a,b){return {pre:[a.measurementLocal[0],b.measurementLocal[1]],placed:[a.a,b.b]};}
function read(clip,f,variant){
 const {body}=compose(c,s,b,clip,f/24,0,variant),vals={};
 if(id==='ink_admiral') {
  for(let i=0;i<8;i++){
   const prim=body.rig.prims.filter(p=>p.k===1&&p.t==='arm'+i&&p.measurementSite==='c/ink_admiral-skin.ts:38');
   if(prim.length!==12)throw Error('Expected twelve adjacent samples of this arm');
   if(dist(prim[5].b,prim[6].a)>1e-8) throw Error('Pad middle is disconnected');
   vals['contact-pad-width/arm'+i]=endpoints(prim[5],prim[6]);
   vals['soft-chord/arm'+i]=endpoints(prim[0],prim[11]);
  }
 }else if(id==='silk_dragon'){
  for(const suffix of ['L','R']){
   for(const ln of [209,210]){
    const matches=body.rig.prims.filter(p=>p.k===1&&p.t==='horn'+suffix&&p.measurementSite==='c/silk_dragon.ts:'+ln);
    if(matches.length!==1)throw Error('Expected one horn shaft per side');
    vals['rigid-horn/'+suffix+'/'+ln]=endpoints(matches[0],matches[0]);
   }
  }
 }else throw Error(id);
 return vals;
}
const details={},rows=[],first=Object.keys(c.animations).find(x=>x.startsWith('tech_'));
for(const clip of Object.keys(c.animations))for(const variant of (clip==='idle'||clip===first?['normal','gold']:['normal'])){
 const n=frameCount(c.animations[clip].seconds)*(clip==='life'?lifeCycleCount(c):1);
 if(golden[clip].length!==n)throw Error('Golden frame count mismatch');
 const rest=read('idle',0,variant);
 for(let f=0;f<n;f++){
  const curr=read(clip,f,variant);
  for (const name in rest){
   const r=rest[name],v=curr[name];
   const delta=(dist(...v.pre)/dist(...r.pre)-1)*dist(...r.placed);
   const d=details[name+' '+variant]??={name,variant,n:0,over:0,min:Infinity,max:-Infinity,maxAbs:-1,rest:r,worst:null};
   d.n++;if(Math.abs(delta)>1)d.over++;d.min=Math.min(d.min,delta);d.max=Math.max(d.max,delta);
   if(Math.abs(delta)>d.maxAbs){d.maxAbs=Math.abs(delta);d.worst={clip,f,delta,...v};}
  }
 }
 rows.push({clip,variant,n});
}
fs.writeFileSync(output,JSON.stringify({id,rows,details},null,2)+'\n');
