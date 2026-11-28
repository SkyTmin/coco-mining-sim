"""Black-box regression of hosted-report comparison; no native renders are executed."""
import argparse
import copy
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOSTS = ("linux", "macos", "windows")
PAIR_ORDER = (("linux", "macos"), ("linux", "windows"), ("macos", "windows"))
IDENTICAL = ("identical", 287, 0)
DIFFERENT = ("different", 287, 1)
UNAVAILABLE = ("not-comparable", 0, 0)


def duplicate(data, host, conflicting=False):
    first = data[host]["actual"][0].copy()
    if conflicting:
        first[3] = "0123456789"
    data[host]["actual"][1] = first


def forged_plan(data):
    for report in data.values():
        report["expected"][0][3] = "0123456789"
        payload = json.dumps(report["expected"], separators=(",", ":")).encode()
        report["planSha256"] = hashlib.sha256(payload).hexdigest()


def examine(program, data):
    with tempfile.TemporaryDirectory() as directory:
        folder = Path(directory)
        for host, report in data.items():
            (folder / f"{host}.json").write_text(json.dumps(report))
        result = folder / "result.json"
        subprocess.run(["node", str(program), str(folder), str(result)], check=True, capture_output=True)
        values = json.loads(result.read_text())
        pairs = {tuple(item["runners"]):item for item in values["pairs"]}
        actual = [(pairs[p]["conclusion"], pairs[p]["compared"], pairs[p]["differences"]) for p in PAIR_ORDER]
        return actual, values["coverage"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("hosted", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    program = HERE / "compare.mjs"
    source = json.loads(args.hosted.read_text())["runs"]
    cases = []
    def check(name, mutate, expected, host="linux", fields=None):
        data = copy.deepcopy(source)
        mutate(data)
        actual, coverage = examine(program, data)
        if actual != expected:raise AssertionError((name, actual, expected))
        selected = {key:coverage[host][key] for key in (fields or {})}
        if selected != (fields or {}):raise AssertionError((name, selected, fields))
        cases.append({"case":name, "pairs":actual, "host":host, "verifiedCoverage":selected})

    check("original", lambda _:None, [IDENTICAL]*3, fields={"complete":True,"usable":287,"matchesGolden":287})
    check("identical-duplicate-replaces-second-slot", lambda d:duplicate(d,"linux"),
          [("partial",286,0),("partial",286,0),IDENTICAL], fields={"uniquePlanned":286,"missing":1,"duplicates":1,"conflicts":0,"usable":286})
    check("conflicting-duplicate-removes-address", lambda d:duplicate(d,"linux",True),
          [("partial",285,0),("partial",285,0),IDENTICAL], fields={"uniquePlanned":286,"missing":1,"duplicates":1,"conflicts":1,"usable":285})
    check("outside-address-with-all-real-slots", lambda d:d["linux"]["actual"].append(["outside","idle",0,"0123456789"]),
          [("partial",287,0),("partial",287,0),IDENTICAL], fields={"outside":1,"usable":287,"complete":False})
    check("self-consistent-forged-golden-plan-on-all",forged_plan,[UNAVAILABLE]*3,fields={"trustedPlan":False,"validInputs":False,"usable":0})
    check("missing-windows-file",lambda d:d.pop("windows"),[IDENTICAL,UNAVAILABLE,UNAVAILABLE],"windows",{"validInputs":False})
    check("reverse-actual-order-all",lambda d:[r["actual"].reverse() for r in d.values()],[IDENTICAL]*3)
    check("one-real-hash-difference-on-macos",lambda d:d["macos"]["actual"][10].__setitem__(3,"0123456789"),[DIFFERENT,IDENTICAL,DIFFERENT],"macos",{"matchesGolden":286,"complete":True})
    check("duplicate-on-right-hand-host",lambda d:duplicate(d,"windows"),[IDENTICAL,("partial",286,0),("partial",286,0)],"windows",{"missing":1,"usable":286})
    check("empty-actual-only-windows",lambda d:d["windows"].__setitem__("actual",[]),[IDENTICAL,UNAVAILABLE,UNAVAILABLE],"windows",{"usable":0,"missing":287})
    check("malformed-digest-replaces-slot",lambda d:d["linux"]["actual"][10].__setitem__(3,"oops"),
          [("partial",286,0),("partial",286,0),IDENTICAL],fields={"malformed":1,"missing":1,"usable":286})
    data = copy.deepcopy(source)
    for report in data.values():report["actual"][1][3] = "0123456789"
    actual, coverage = examine(program, data)
    if actual != [IDENTICAL]*3 or any(value["matchesGolden"] != 286 for value in coverage.values()):
        raise AssertionError(("shared-loss-of-golden",actual,coverage))
    cases.append({"case":"same-mismatch-on-all-three-hosts","pairs":actual,"allMatchesGolden":{key:value["matchesGolden"] for key,value in coverage.items()}})
    result = {"sourceSha256":hashlib.sha256(args.hosted.read_bytes()).hexdigest(),"aggregatorSha256":hashlib.sha256(program.read_bytes()).hexdigest(),"pairOrder":PAIR_ORDER,"cases":cases}
    body = json.dumps(result,indent=2) + "\n"
    if args.output:args.output.write_text(body)
    else:print(body,end="")


if __name__ == "__main__":
    main()
