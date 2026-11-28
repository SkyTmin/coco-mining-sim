"""Process the complete catalog. Concurrent invocations safely claim different works."""
import argparse, json, os, pathlib, subprocess, sys
p=argparse.ArgumentParser()
p.add_argument("staged_creatures",type=pathlib.Path);p.add_argument("output",type=pathlib.Path);p.add_argument("--cpu")
args=p.parse_args(); studio=args.staged_creatures.resolve(); dest=args.output.resolve()
dest.mkdir(parents=True, exist_ok=True)
claims=dest.parent/"claims"; claims.mkdir(exist_ok=True)
for name in sorted((studio/"golden").glob("*.json")):
    id=name.stem
    if (dest/(id+".json")).is_file(): continue
    try: (claims/id).mkdir()
    except FileExistsError: continue
    cmd=["node","--import","tsx",str(pathlib.Path(__file__).resolve().with_name("scan.mjs")),id,str(dest)]
    if args.cpu is not None: cmd=["taskset","-c",args.cpu,*cmd]
    print("START",id,flush=True)
    try: subprocess.run(cmd,cwd=studio,check=True)
    except subprocess.CalledProcessError as err: print("FAILED",id,err.returncode,flush=True)
    else: print("DONE",id,flush=True)
    finally: (claims/id).rmdir()
