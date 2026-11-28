"""Build a compact per-work corpus from the complete raw geometry observations."""
import argparse
import csv
import json
from pathlib import Path

def get_json(p):
    return json.loads(p.read_text())

def write_json(p, value):
    p.write_text(json.dumps(value,ensure_ascii=False,separators=(',', ':'))+'\n')

def meadow_members(meadow):
    converted=[]
    for st in meadow['details'].values():
        key=st['key']
        base,part,variant=key.split('/')
        right=part=='middle-base'
        indices=[1,2] if right else [0,1]
        worst=st['worst']; native=st['rest']['world']; model=st['rest']['model']
        current_world=worst['sample']['world'];current_model=worst['sample']['model']
        a,b=indices
        converted.append(dict(key=f"mesh c/meadow_colossus-skin.ts:75 {base} {part}",form='idle',variant=variant,physical=True,why='visible-ring-centres',n=st['n'],over=st['over'],rawOnly=None,
             maxStretch=max(0,st['max']),maxShorten=max(0,-st['min']),maxAbs=abs(worst['delta']),rest=dict(a=native[a],b=native[b],localA=model[a],localB=model[b]),
             max=dict(clip=worst['clip'],f=worst['f'],delta=worst['delta'],a=current_world[a],b=current_world[b],localA=current_model[a],localB=current_model[b])))
    return converted

def member_record(v):
    """Keep metrics, source, and unrounded rest/extreme coordinates for independent checks."""
    m=v['max']
    return {k:v.get(k) for k in ('key','form','variant','physical','why','n','over','stretch','shorten','rawOnly','maxStretch','maxShorten','rest')} | {'extreme':m}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw_dir",type=Path)
    parser.add_argument("meadow_rings",type=Path)
    parser.add_argument("destination",type=Path)
    args=parser.parse_args()
    dest=args.destination;dest.mkdir(parents=True,exist_ok=True)
    evid=dest/'evidence';evid.mkdir(exist_ok=True)
    paintings=[]; by_clip=[]
    meadow=get_json(args.meadow_rings)
    for p in sorted(args.raw_dir.glob('*.json')):
        scan=get_json(p);id=scan['id'];c=scan['counters'];rows=list(scan['details'].values())
        frame_coverage=c['withPhysical'];hits=c['flaggedPhysicalFrames']
        for clip in scan['clips']:
            by_clip.append(dict(id=id,clip=clip['clip'],variant=clip['variant'],expected=clip['expected'],scanned=clip['scanned'],measured=clip['withPhysical'],flagged=clip['flagged'],missing_reference_observations=clip['missingReference']))
        if id=='meadow_colossus':
            rows+=meadow_members(meadow);frame_coverage=meadow['summary']['withEight'];hits=meadow['summary']['flagAny']
            lookup={(v['clip'],v['variant']):v for v in meadow['clips']}
            for v in by_clip:
                if v['id']==id:
                    extra=lookup[v['clip'],v['variant']];assert extra['expected']==v['expected'];v.update(measured=extra['read'],flagged=extra['flagged'])
        physical=[v for v in rows if v['physical']]
        strict=sorted(physical,key=lambda v:v['maxAbs'],reverse=True)
        observation=sum(v['n'] for v in physical)
        flagged_obs=sum(v['over'] for v in physical)
        candidate_class='превышение' if hits else ('в допуске' if physical else 'не определено')
        count=sum(1 for v in physical if v['over'])
        unique=len({v['key'] for v in physical})
        result=dict(id=id,normal=c['normal'],gold=c['gold'],scanned=c['normal']+c['gold'],measured=frame_coverage,flagged=hits,member_ids=unique,member_form_variant_rows=len(physical),flagged_rows=count,observations=observation,flagged_observations=flagged_obs,
            filtered_world_only=sum(v.get('rawOnly') or 0 for v in physical),diagnostic_frames=c['flaggedDiagnosticFrames'],
            max_stretch=max((v['maxStretch'] for v in physical),default=None),
            max_shorten=max((v['maxShorten'] for v in physical),default=None),status=candidate_class)
        if strict:
            extreme=strict[0];m=extreme['max']
            result.update(extreme_key=extreme['key'],extreme_clip=m['clip'],extreme_f=m['f'],extreme_variant=extreme['variant'],extreme_delta=m['delta'])
        paintings.append(result)
        out=evid/(id+'.jsonl')
        out.write_text(''.join(json.dumps(member_record(v),ensure_ascii=False,separators=(',',':'))+'\n' for v in rows))
        # JSONL chunks fit one GitHub tool call and carry complete individual rows.
        if out.stat().st_size>96000:
            lines=out.read_text().splitlines(keepends=True);out.unlink()
            chunk=[];size=0;idx=1
            for line in lines:
                num=len(line.encode())
                if size+num>90000:
                    (evid/(id+f'-{idx}.jsonl')).write_text(''.join(chunk));idx+=1;chunk=[];size=0
                chunk.append(line);size+=num
            (evid/(id+f'-{idx}.jsonl')).write_text(''.join(chunk))
    assert len(paintings)==41
    write_json(dest/'corpus.json',paintings)
    with (dest/'clips.tsv').open('w') as f:
        writer=csv.DictWriter(f,fieldnames=by_clip[0],delimiter='\t',lineterminator='\n');writer.writeheader();writer.writerows(by_clip)
    # Record any measurements suppressed due to missing rest or ambiguous identity.
    write_json(dest/'unresolved.json',{p.stem:{k:get_json(p)[k] for k in ('ambiguous','unmatched')} for p in sorted(args.raw_dir.glob('*.json'))})
if __name__=='__main__':main()
