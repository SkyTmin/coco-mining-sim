import fs from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const at=p=>import(pathToFileURL(resolve(p)));
const {loadPainting}=await at('render.ts'),{withPointsOnly}=await at('rig/figure.ts');
const rows={};
for(const fn of fs.readdirSync('golden').filter(s=>s.endsWith('.json')).sort()){
 const id=fn.slice(0,-5),{c}=await loadPainting(id), b=withPointsOnly(()=>c.frame('idle',0,0,'normal',{headSide:0,gaitPhase:0,pointsOnly:true}));
 rows[id]={keys:Object.keys(b.joints??{}),sx:b.sx??1,sy:b.sy??1,native:b.px.w,clips:Object.keys(c.animations).length};
}
console.log(JSON.stringify(rows,null,2));
