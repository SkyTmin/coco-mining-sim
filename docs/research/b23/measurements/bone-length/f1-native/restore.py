"""Recreate the two measured JSON byte streams and their gzip assets using only the standard library."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

TABLE = Path(__file__).resolve().parent / "table"


def compact(value):
    return json.dumps(value, separators=(",", ":"))


def records(*files):
    for filename in files:
        for line in (TABLE / filename).read_text().splitlines():
            yield json.loads(line)


def replay():
    manifest = json.loads((TABLE / "manifest.json").read_text())
    clips = manifest["catalog"]
    rows = {}
    for group in records("finite.jsonl", "life.jsonl"):
        measurement = group["observation"]
        name = measurement["clip"]
        fields = {key: value for key, value in measurement.items() if key != "clip"}
        for stage, direction in group["stageDirection"]:
            key = (direction != 0, stage, direction, clips.index(name))
            if key in rows:
                raise ValueError(f"duplicate {key}")
            rows[key] = {"clip": name, "stage": stage, "dir": direction, **fields}
    poses = {}
    for group in records("rest.jsonl"):
        for stage, direction in group["stageDirection"]:
            key = (direction != 0, stage, direction)
            if key in poses:
                raise ValueError(f"duplicate pose {key}")
            poses[key] = group["pose"]
    if len(rows) != 900 or len(poses) != 32:
        raise ValueError("coverage changed")
    raw = {
        "rows.jsonl": "".join(compact(rows[key]) + "\n" for key in sorted(rows)).encode(),
        "rest.json": compact({f"{s}/{d}": poses[batch,s,d] for batch,s,d in sorted(poses)}).encode(),
    }
    return manifest, raw


def sha(value):
    return hashlib.sha256(value).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--verify-existing", action="store_true")
    args = parser.parse_args()
    manifest, streams = replay()
    args.directory.mkdir(parents=True, exist_ok=True)
    for name, raw in streams.items():
        expected = manifest["streams"][name]
        if len(raw) != expected["bytes"] or sha(raw) != expected["rawSha256"]:
            raise ValueError(f"unexpected scientific data: {name}")
        asset = args.directory / expected["asset"]
        if not args.verify_existing:
            data = bytearray(gzip.compress(raw, compresslevel=9, mtime=0))
            data[9] = 3  # Original experiment used the Unix gzip platform byte.
            asset.write_bytes(data)
        archive = asset.read_bytes()
        if gzip.decompress(archive) != raw:
            raise ValueError(f"download stream mismatch: {asset.name}")
        print(json.dumps({"asset":asset.name, "rawBytes":len(raw), "rawSha256":sha(raw),
                          "gzipBytes":len(archive), "gzipSha256":sha(archive)}))


if __name__ == "__main__":
    main()
