"""Create a private measurement copy of the fixed CPU renderer; no writes to the measured checkout."""
import argparse, os, shutil, subprocess, re
from pathlib import Path
BASE='cced294da2ebed3a0db5a5f9e6100903a849a739'
def replace(s,old,new):
    if s.count(old)!=1: raise ValueError('Source changed: '+old[:85])
    return s.replace(old,new)
def main():
    p=argparse.ArgumentParser();p.add_argument('repo',type=Path);p.add_argument('target',type=Path);a=p.parse_args()
    repo=a.repo.resolve();target=a.target.resolve()
    git=lambda *args:subprocess.check_output(['git','-C',str(repo),*args],text=True).strip()
    if git('rev-parse','HEAD')!=BASE or git('status','--porcelain','--untracked-files=no','--','tools/creatures','assets/creatures'):raise SystemExit('Use a clean '+BASE+' checkout')
    if target.exists() and any(target.iterdir()):raise SystemExit('Use an empty target directory')
    target.mkdir(parents=True,exist_ok=True)
    for name in filter(None,git('ls-files','-z','--','tools/creatures').split('\0')):
        src=repo/name;dest=target/name
        if ('/viewer/atlases/' in name or '/katorga/f1/source/' in name or
            (src.suffix not in {'.ts','.mjs','.json'} and not name.startswith(('tools/creatures/scenes/','tools/creatures/c/','tools/creatures/bodies/','tools/creatures/frames/')))):continue
        dest.parent.mkdir(parents=True,exist_ok=True)
        if src.suffix!='.ts':shutil.copyfile(src,dest);continue
        s=src.read_text();rel=str(Path(name).relative_to('tools/creatures'))
        if rel.startswith(('c/','bodies/')):
            # Distinguish both direct calls on the same source line. Group by tag and order within the call site.
            s=''.join(line.replace('.cap(',f'.boneCap("{rel}:{no}",') for no,line in enumerate(s.splitlines(keepends=True),1))
        # Expose already calculated joint centers on the existing measurement copy.
        if rel=='c/astral_seer-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;")
        if rel=='c/dream_sneak-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;")
        if rel=='c/storm_lord-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;")
        if rel=='c/eclipse_drake-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;")
        if rel=='c/moon_magician-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;\n  j['boneMeasuredHock' + name] = hock;")
        if rel=='c/moon_warden-skin.ts': s=replace(s,"j['knee' + name] = knee;","j['knee' + name] = knee;\n  j['boneMeasuredHip' + name] = hip;\n  j['boneMeasuredHock' + name] = hock;")
        if rel=='bodies/light-quadruped.ts': s=replace(s,"points[name + 'Knee'] = knee;","points[name + 'Knee'] = knee;\n      points[name + 'BoneMeasuredHip'] = hip;")
        if rel=='bodies/sky-swimmer.ts':
            s=replace(s,"points['finRoot' + suffix] = hip;","points['finRoot' + suffix] = hip;\n    points['boneMeasuredKnuckle' + suffix] = knee;")
        if rel=='rig/f15-rig.ts':
            s=replace(s,'export class Rig {','''export class Rig {
  boneCap(site: string, a: V3,b: V3,r0:number,r1:number,m:Mat) {
    this.cap(a,b,r0,r1,m);
    const p=this.prims[this.prims.length-1];
    if (p) Object.assign(p,{measurementSite:site,measurementLocal:[a,b]});
    return this;
  }''')
            s=replace(s,'  const N = w * h;\n  rigStats.raster++;','''  if (globalThis.__boneExtract) {
    globalThis.__boneDrawn?.(rig);
    return {p:new Px(w,h),lit:null,eye:null,...(opt.ids ? {id:new Int16Array(w*h).fill(-1)}:{})};
  }
  const N = w * h;
  rigStats.raster++;''')
        if rel=='rig/figure.ts':
            s=replace(s,'const point = ([x, y, z]: V3): V3 => [x * scale, y * scale, z * vertical];','''const point = (p: V3): V3 => {
    const q:V3=[p[0]*scale,p[1]*scale,p[2]*vertical];
    globalThis.__boneScaled?.(p,q,scale,vertical);
    return q;
  };''')
        if rel=='engine.ts':
            # Do not change placement(), impactClock(), held keys, phase switch, side or the call to c.frame.
            start=s.index('  const bg = cached(scene, w +');end=s.index('  const n = Math.round(t * fps);',start)
            s=s[:start]+s[start:end].replace('  const bg =','  const bg = globalThis.__boneExtract ? null :').replace('  const frame =','  const frame = globalThis.__boneExtract ? null :')+s[end:]
            s=replace(s,'  const body = projected(poseTime);','''  const body = projected(poseTime);
  if(globalThis.__boneExtract) return {body,poseAnim,poseTime,dir,at};''')
        dest.write_text(s)
    (target/'tools/creatures/node_modules').symlink_to((repo/'tools/creatures/node_modules').resolve(),target_is_directory=True)
    (target/'assets').mkdir(exist_ok=True)
    (target/'assets/creatures').symlink_to((repo/'assets/creatures').resolve(),target_is_directory=True)
if __name__=='__main__': main()
