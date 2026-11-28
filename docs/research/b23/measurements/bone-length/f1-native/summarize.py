"""Combine two disjoint Chromium passes. Run only after both scan.py processes finish."""
import gzip
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BATCHES = ("results", "directions")
COUNTS = ("frames", "rigFrames", "ballFrames", "absent", "unknown", "invisible", "rawOver1", "placedOver1", "paintingOver1")
metas = [json.loads((ROOT / folder / "metadata.json").read_text()) for folder in BATCHES]
assert metas[0] == metas[1]
rows = [json.loads(line) for folder in BATCHES for line in (ROOT / folder / "rows.jsonl").read_text().splitlines()]
rest = {key: value for folder in BATCHES for key, value in json.loads((ROOT / folder / "rest.json").read_text()).items()}
catalog = metas[0]["catalog"]
rows_by_key = {(r["stage"], r["dir"], r["clip"]):r for r in rows}
assert len(rows_by_key) == len(rows) and len(rest) == 32
for stage in range(1, 5):
    for direction in range(8):
        for clip in catalog:
            if clip["id"] == "life" and direction:
                continue
            row = rows_by_key[stage, direction, clip["id"]]
            assert row["frames"] == clip.get("frames", 384)
            assert row["frames"] == sum(row[k] for k in ("rigFrames", "ballFrames", "absent", "unknown"))

def total(group):
    counts = {field: sum(r[field] for r in group) for field in COUNTS}
    for metric in ("raw", "placed"):
        key = metric + "Worst"
        worst = max(group, key=lambda r:r[key])
        counts[key] = {
            "value": worst[key],
            **{k:worst[k] for k in ("clip", "stage", "dir")},
            **worst["examples"][metric],
        }
    return counts

summary = {
    "bundleSha256": metas[0]["bundleSha256"],
    "browser": metas[0]["browser"],
    "selectedStageInitialsForLife": [1,2,3,4],
    "secondsPerLife": 16,
    "finite": total([r for r in rows if r["clip"] != "life"]),
    "life": total([r for r in rows if r["clip"] == "life"]),
    "all": total(rows),
    "ballByClip": {},
    "placedArmFailuresByClip": {},
    "maximumByBone": {},
}
for c in catalog:
    name = c["id"]
    group = [r for r in rows if r["clip"] == name]
    for output, field in (("ballByClip", "ballFrames"), ("placedArmFailuresByClip", "placedOver1")):
        value = sum(r[field] for r in group)
        if value:
            summary[output][name] = value
for bone in rows[0]["perBone"]:
    values = [r["perBone"][bone] for r in rows if bone in r["perBone"]]
    summary["maximumByBone"][bone] = {"raw":max(i[0] for i in values), "placed":max(i[1] for i in values), "rawOver1Frames":sum(i[2] for i in values), "placedOver1Frames":sum(i[3] for i in values)}
(ROOT / "summary.json").write_text(json.dumps(summary,indent=2,ensure_ascii=False) + "\n")
raw = "\n".join(json.dumps(r,separators=(",",":")) for r in rows) + "\n"
(ROOT / "rows.jsonl.gz").write_bytes(gzip.compress(raw.encode(), mtime=0))
(ROOT / "rest.json.gz").write_bytes(gzip.compress(json.dumps(rest,separators=(",",":")).encode(), mtime=0))
sign_paths = [ROOT / name / "rows.jsonl" for name in ("signs-finite", "signs-life")]
if all(file.exists() for file in sign_paths):
    signed = [json.loads(line) for file in sign_paths for line in file.read_text().splitlines()]
    observed = {(r["stage"],r["dir"],r["clip"]) for r in signed}
    affected = {k for k,r in rows_by_key.items() if r["placedOver1"]}
    assert affected <= observed
    signs = {}
    for row in signed:
        original = rows_by_key[row["stage"],row["dir"],row["clip"]]
        assert {k:v for k,v in row.items() if k != "signed"} == original
        result = row["signed"]
        assert result["longer"] + result["shorter"] - result["both"] == original["placedOver1"]
        tally = signs.setdefault(row["clip"], {"longer":0,"shorter":0,"both":0})
        for key, value in result.items():tally[key] += value
    (ROOT / "placed-signs.json").write_text(json.dumps(signs, indent=2) + "\n")
