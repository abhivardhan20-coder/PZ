"""Rebuild the standalone game from editable modules and binary assets."""
import argparse
import base64
import json
import gzip
import hashlib
import struct
import re
from pathlib import Path

from extract_b06 import GAME, PREFIX, ROOT, digest

MARKER = re.compile(rb"@@B06:([^@]+)@@")


def original_retail_payloads():
    """Extract approved mesh data from existing Props studios, never their executable UI.
    A single content-addressed payload per source family; no duplicate source GLBs."""
    def source(name, expected_blob):
        p = ROOT / "Props" / name
        raw = p.read_bytes()
        blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
        if blob != expected_blob:
            raise ValueError("Original retail source changed: " + name)
        return raw.decode("utf-8")
    def tag(html, id):
        m = re.search(r'<script\b[^>]*\bid="' + re.escape(id) + r'"[^>]*>([\s\S]*?)</script>', html)
        if not m:
            raise ValueError("Missing retail payload " + id)
        return m.group(1).strip()
    def json_bytes(value):
        return json.dumps(value, separators=(",", ":"), ensure_ascii=True).encode()
    shelf = json.loads(tag(source("PZ_Hillview_Store_Shelves_Optimized_V1.html",
                                 "a4bb3b82dc60790508fbac882e58468d412d4236"), "asset-data"))
    raw = gzip.decompress(base64.b64decode(shelf["geometry"]))
    if len(raw) != shelf["rawLength"] or len(shelf["variants"]) != 3 or len(shelf["geometries"]) != 4:
        raise ValueError("Invalid original shelf source")
    # Keep three original material maps. Clearcoat/transmission are not needed in a game aisle.
    shelf["textures"] = shelf["textures"][:3]
    yield "pz-props-store-shelves", json_bytes(shelf)
    html = source("PZ_Hillview_Supermarket_AssetPack_Optimized_V1.html",
                  "04d303ec95385c2505bc3a52545a7baeed3e18e4")
    meta = json.loads(tag(html, "metadata"))
    raw = gzip.decompress(base64.b64decode(tag(html, "geometryData")))
    selected = {"SM-06", "SM-08", "SM-09", "SM-14", "SM-19", "SM-26"}
    groups = [g for g in meta["groups"] if g["id"] in selected]
    if {g["id"] for g in groups} != selected:
        raise ValueError("Missing selected supermarket models")
    geom_ids = sorted({i for g in groups for i, _ in g["parts"]})
    mat_ids = sorted({m for g in groups for _, m in g["parts"]})
    new_geo, new_mat = [], []
    packed = bytearray()
    for i in geom_ids:
        row = dict(meta["geometry"][i])
        for k, width in (("p",2),("n",1),("u",2),("i",4 if row["wide"] else 2)):
            if k not in row:
                continue
            off, length = row[k]
            if off < 0 or off+length*width > len(raw):
                raise ValueError("Invalid supermarket buffer range")
            while len(packed)%4:
                packed.append(0)
            row[k] = [len(packed),length]
            packed.extend(raw[off:off+length*width])
        new_geo.append(row)
    image_ids = sorted({v["index"] for i in mat_ids for k,v in meta["materials"][i]["pbrMetallicRoughness"].items()
                        if k in ("baseColorTexture","metallicRoughnessTexture")})
    for i in mat_ids:
        mat = meta["materials"][i]
        for k in ("baseColorTexture","metallicRoughnessTexture"):
            if k in mat["pbrMetallicRoughness"]:
                v = mat["pbrMetallicRoughness"][k]
                v["index"] = image_ids.index(v["index"])
        new_mat.append(mat)
    for g in groups:
        g["parts"] = [[geom_ids.index(i),mat_ids.index(m)] for i,m in g["parts"]]
    yield "pz-props-supermarket-pharmacy", json_bytes(dict(groups=groups,geometry=new_geo,materials=new_mat,
        images=[meta["images"][i] for i in image_ids], imageIds=image_ids, author=meta["author"],
        geometryData=base64.b64encode(gzip.compress(bytes(packed),mtime=0)).decode()))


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
    extra = b''.join(b'<script type="application/octet-stream" id="'+key.encode()+b'">'+base64.b64encode(data)+b'</script>' for key,data in original_retail_payloads())
    html = html.replace(b'</body>', extra+b'</body>', 1)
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
