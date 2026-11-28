"""Independent geometric controls. Inputs are specified in native reference pixels."""
import json, math, pathlib, sys

def calculate(a,b,ra,rb,rest_native_length):
    rest=math.dist(ra,rb)
    if not rest or a is None or b is None: return None
    return (math.dist(a,b)-rest)*rest_native_length/rest

origin=(0,0,0); end=(10,0,0)
tests=[
    ("rest",origin,end,origin,end,10,False),
    ("subpixel",origin,(10.75,0,0),origin,end,10,False),
    ("inclusive exact tolerance",origin,(11,0,0),origin,end,10,False),
    ("above tolerance",origin,(11.01,0,0),origin,end,10,True),
    ("contraction",origin,(8.9,0,0),origin,end,10,True),
    ("rotate away from screen",origin,(0,0,10),origin,end,10,False),
    ("translate body to reach",(4,2,1),(14,2,1),origin,end,10,False),
    ("reach by extending",origin,(12.5,0,0),origin,end,10,True),
    ("constant under post-rig xy/z scale",origin,(0,0,10),origin,end,12,False),
    ("rest-native calibration",origin,(10.75,0,0),origin,end,18,True),
    ("own form rest",origin,(5,0,0),origin,(5,0,0),5,False),
    ("unknown without endpoint",None,end,origin,end,10,None),
    ("zero rest",origin,end,origin,origin,0,None)
]
rows=[]
for label,a,b,ra,rb,native,expected in tests:
    delta=calculate(a,b,ra,rb,native); actual=None if delta is None else abs(delta)>1
    assert actual is expected,(label,delta)
    rows.append(dict(case=label,delta=delta,triggers=actual))
# A wrist ends at x=0,y=8 when both fixed 5-unit members fold; the shoulder–wrist
# chord would falsely trigger at 2. Use the elbow as a physical boundary.
elbow=(3,4,0); wrist=(0,8,0)
assert math.dist(origin,elbow)==math.dist(elbow,wrist)==5
rows.append(dict(case="two fixed members and a non-bone chord",member1=math.dist(origin,elbow),member2=math.dist(elbow,wrist),rest_chord=10,frame_chord=math.dist(origin,wrist),chord_triggers=True,members_trigger=False))
dest=pathlib.Path(sys.argv[1]);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(json.dumps(rows,indent=2)+'\n')
