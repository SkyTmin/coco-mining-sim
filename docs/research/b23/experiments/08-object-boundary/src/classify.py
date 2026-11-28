"""Probe obligations at authored boundaries. Input labels come from source or prior blind review."""
import json
from argparse import ArgumentParser
from pathlib import Path
p=ArgumentParser()
p.add_argument('results',type=Path)
a=p.parse_args()
def read(name):return json.loads((a.results/(name+'.json')).read_text())
named={(r['clip'],r['frame'],r['id']):r for r in read('named')['rows']}
ctrl=read('controls')
def lookup(clip,frame,id):return named[clip,frame,id]
def draw(row):
    return dict(visible=row['fullDelta']['n'],box=row['fullDelta']['box'],issued=row['observed'] is not None,
                layer=sum(d['n'] for d in row['layerDeltas'].values()),
                distance=row['observed']['distanceToHat'] if row['observed'] else None)
def classify(before,after,receipt=None,authored_top_exit=False,tolerance=12):
    if after['visible']>0:return 'continues'
    if after['issued'] and after['layer']>0:return 'occluded'
    if receipt and before['distance'] is not None and before['distance']<=tolerance:return 'received'
    if authored_top_exit and before['box'] and before['box'][1]==0:return 'field-exit'
    if before['issued'] or before['visible']>0:return 'review'
    return 'outside-coverage'
def pair(before,after,truth,receipt=None,exit=False):
    b,e=draw(before),draw(after)
    return dict(id=before['id'],start=[before['clip'],before['frame']],end=[after['clip'],after['frame']],
                before=b,after=e,truth=truth,naive=b['visible']>0 and e['visible']==0,
                proposed=classify(b,e,receipt,exit),authoredReceiver=receipt)
cases=[]
# Research IDs correspond to the three exact call sites in the accepted source.
cases.append(pair(lookup('trick',131,'last'),lookup('turn',39,'last'),'review'))
for i in (0,4):
    id='flock/'+str(i)
    cases.append(pair(lookup('trick',114,id),lookup('trick',115,id),'allowed'))
for i in range(5):
    id='flock/'+str(i)
    cases.append(pair(lookup('trick',117,id),lookup('trick',118,id),'allowed','hatOpening'))
def hero(r):
    return dict(visible=r['either']['n'],box=r['either']['box'],issued=r['either']['n']>0,layer=r['either']['n'],distance=None)
crab={r['frame']:r for r in ctrl['crab']['rows']}
before,after=hero(crab[56]),hero(crab[57])
cases.append(dict(id='crab:body+over',start=['trick',56],end=['trick',57],before=before,after=after,truth='allowed',naive=before['visible']>0 and not after['visible'],proposed=classify(before,after,authored_top_exit=True)))
unjudged=[]
for i in range(3):
    id='exit/'+str(i)
    unjudged.append(pair(lookup('show',99,id),lookup('show',100,id),'no-independent-verdict'))
def score(method):
    groups=dict(TP=0,FP=0,TN=0,FN=0)
    for x in cases:
        expected=x['truth']=='review'
        actual=x['naive'] if method=='naive' else x['proposed']=='review'
        groups[('T' if expected==actual else 'F')+('P' if actual else 'N')]+=1
    return groups
replications=[]
for group in ['browser-dove','browser-independent']:
    for r in read(group)['results']:
        before,after=r['native'][-2:]
        assert before['clip']=='trick' and before['frame']==131
        key=(after['clip'],after['frame'],'last')
        # A future unsampled valid first frame remains unknown until instrumented separately.
        traced=key in named
        replications.append(dict(source=group,page=r['page'],start=before,end=after,
                                gapMs=round(after['ms']-before['ms'],3),tracedNext=traced,
                                observation=classify(draw(lookup('trick',131,'last')),draw(named[key])) if traced else 'needs-native-trace'))
result=dict(naive=score('naive'),proposed=score('proposed'),tolerance=12,cases=cases,withoutVerdict=unjudged,repeat=replications)
print(json.dumps(result,ensure_ascii=False,indent=2))
