"""Verify every extrema record from raw endpoints, and compare an independent original-renderer witness per work."""
import argparse
from pathlib import Path
import json, math
parser=argparse.ArgumentParser()
parser.add_argument('raw',type=Path)
parser.add_argument('native',type=Path)
parser.add_argument('golden',type=Path)
parser.add_argument('output',type=Path)
args=parser.parse_args()
ids={p.stem for p in args.golden.glob('*.json')}
assert len(ids)==41
assert {f.stem for f in args.raw.glob('*.json')}==ids
assert {f.stem for f in args.native.glob('*.json')}==ids
summary={'ids':len(ids),'normal':0,'gold':0,'fullScanExtrema':0,'maxArithmeticError':0,'nativeConfirmed':0,'nativeWorldError':0,'nativeLocalError':0,'nativeCapCount':0,'nativeJointCount':0,'withoutNativeMeasurements':[]}
output=[]
for id in sorted(ids):
 src=json.loads((args.raw/(id+'.json')).read_text()); native=json.loads((args.native/(id+'.json')).read_text())
 gold=json.loads((args.golden/(id+'.json')).read_text())
 all_normal=[row for row in src['clips'] if row['variant']=='normal']
 assert len(all_normal)==len(gold) and {row['clip'] for row in all_normal}==set(gold)
 for row in src['clips']:
  assert row['scanned']==row['expected']==len(gold[row['clip']])
  assert 0<=row['flagged']<=row['withPhysical']<=row['scanned']
 count=src['counters'];summary['normal']+=count['normal'];summary['gold']+=count['gold']
 nums={}
 for r in src['details'].values():
  a=r['rest'];b=r['max']
  ref_model=math.dist(a['localA'],a['localB']);ref_world=math.dist(a['a'],a['b'])
  test_model=math.dist(b['localA'],b['localB']);test_world=math.dist(b['a'],b['b'])
  delta=(test_model/ref_model-1)*ref_world
  assert r['over']==r['stretch']+r['shorten']<=r['n']
  assert r['rawOnly']<=r['n'] and abs(r['maxAbs']-max(r['maxShorten'],r['maxStretch']))<1e-8
  for number,other in [(ref_model,r['restModelLength']),(ref_world,r['restWorldLength']),(delta,b['delta']),(abs(delta),r['maxAbs']),(test_world-ref_world,b['worldDelta'])]:
   assert abs(number-other)<1e-8,(id, r['key'],number,other)
   summary['maxArithmeticError']=max(summary['maxArithmeticError'],abs(number-other))
  summary['fullScanExtrema']+=1
 if 'key' in native:
  assert native['worldError']<1e-8
  summary['nativeWorldError']=max(summary['nativeWorldError'],native['worldError']);summary['nativeConfirmed']+=1
  if native['localError'] is not None:
   assert native['localError']<1e-8 and abs(native['storedDelta']-native['computedDelta'])<1e-8
   summary['nativeLocalError']=max(summary['nativeLocalError'],native['localError']);summary['nativeCapCount']+=1
  else: summary['nativeJointCount']+=1
 else: summary['withoutNativeMeasurements'].append(id)
 output.append(dict(id=id,extrema=len(src['details']),normal=count['normal'],gold=count['gold'],native=native))
args.output.write_text(json.dumps({'summary':summary,'rows':output},ensure_ascii=False,indent=2)+'\n')
print(summary)
