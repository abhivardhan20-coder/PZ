"""Rebuild the standalone game from editable modules and binary assets."""
import argparse
import base64
import json
import re
from pathlib import Path

from extract_b06 import GAME, PREFIX, ROOT, digest

MARKER = re.compile(rb"@@B06:([^@]+)@@")


def build(output, verify_original=False):
    manifest = json.loads((GAME / "manifest.json").read_bytes())
    changed = []

    def read(row):
        relative = Path(row["path"])
        path = (GAME / relative).resolve()
        if not path.is_relative_to(GAME):
            raise ValueError("Manifest entry outside the game directory")
        data = path.read_bytes()
        if digest(data) != row["sha256"]:
            changed.append(row["path"])
        return data

    imports = {key: PREFIX + base64.b64encode(read(row)).decode("ascii")
               for key, row in manifest["modules"].items()}
    values = {
        b"IMPORT_MAP": json.dumps({"imports": imports}, separators=(",", ":"), ensure_ascii=False).encode(),
        **{f"SCRIPT:{k}".encode(): read(v) for k, v in manifest["scripts"].items()},
        **{f"ASSET:{k}".encode(): base64.b64encode(read(v)) for k, v in manifest["assets"].items()},
    }
    template = (GAME / "index.template.html").read_bytes()
    keys = MARKER.findall(template)
    if len(keys) != len(values) or set(keys) != set(values):
        raise ValueError("Template and manifest differ")
    html = MARKER.sub(lambda match: values[match[1]], template)
    sha = digest(html)
    if verify_original and (changed or sha != manifest["sha256"]):
        raise ValueError(f"Original parity failed. Edited entries: {changed}")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(html)
    return {"file": str(output), "bytes": len(html), "sha256": sha,
            "matchesOriginal": sha == manifest["sha256"], "editedEntries": changed}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/Project_Z_Hillview_B06_P02_RC1.html")
    parser.add_argument("--verify-original", action="store_true")
    args = parser.parse_args()
    print(json.dumps(build(args.output, args.verify_original), indent=2))
