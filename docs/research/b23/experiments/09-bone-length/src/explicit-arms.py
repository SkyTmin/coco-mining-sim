"""Lower bound from author-tagged cap armL/R, positive stretch of a recognized upper/lower member."""
import argparse
import json
import re
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('evidence',type=Path,help='Directory of evidence JSONL files produced by summarize.py')
args=parser.parse_args()
pattern=re.compile(r'^cap .+ arm[LR] (shoulder-elbow|elbow-(hand|wrist|palm))$')
result={}
for path in sorted(args.evidence.glob('*.jsonl')):
    painting=re.sub(r'-[0-9]+$','',path.stem)
    for line in path.read_text().splitlines():
        row=json.loads(line)
        if row['physical'] and row.get('stretch') and pattern.fullmatch(row['key']):
            result[painting]=max(result.get(painting,0),row['maxStretch'])
print(json.dumps(result,indent=2))
