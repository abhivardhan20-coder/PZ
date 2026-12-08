"""Extract the B06 source without running the input HTML."""
import argparse
import base64
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "game"
PREFIX = "data:text/javascript;base64,"
SCRIPT = re.compile(rb"<script\b([^>]*)>(.*?)</script>", re.S)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write(path, data):
    target = (GAME / path).resolve()
    if not target.is_relative_to(GAME.resolve()):
        raise ValueError("Extraction path outside game directory")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def module_path(specifier):
    if (not re.fullmatch(r"[A-Za-z\d_./-]+", specifier)
            or any(part in {"", ".", ".."} for part in specifier.split("/"))):
        raise ValueError(f"Unexpected module specifier {specifier}")
    if specifier == "three":
        return "src/vendor/three.mjs"
    if specifier.startswith("three/addons/"):
        return "src/vendor/three-addons/" + specifier.removeprefix("three/addons/")
    if specifier.startswith("hvr/"):
        name = specifier.removeprefix("hvr/")
        directory = "src/vendor" if name in {"gltf", "meshopt"} else "src/assets/props"
        return f"{directory}/{name}.mjs"
    if not re.fullmatch(r"pz/[A-Za-z\d_./-]+", specifier) or ".." in specifier:
        raise ValueError(f"Unexpected module specifier {specifier}")
    name = specifier.removeprefix("pz/")
    if name == "rapier-compat.mjs":
        return "src/vendor/" + name
    if name.startswith(("nature-", "vegetation-", "resource-processing.")) or name == "a25-landscape.mjs":
        return "src/assets/vegetation/" + name
    if name.startswith(("adventurer", "actor-", "wildlife-", "survival-head-", "survival-motion-asset.", "survival-animation.", "survival-body.")):
        return "src/assets/characters/" + name
    if name.startswith(("item-asset", "item-icons", "a18-furniture", "a20-streets")):
        return "src/assets/props/" + name
    return "src/runtime/" + name


def extract(source):
    raw = source.read_bytes()
    metadata = {"schema": 1, "source": source.name, "sha256": digest(raw), "bytes": len(raw), "modules": {}, "scripts": {}, "assets": {}}
    edits = []
    for match in SCRIPT.finditer(raw):
        attrs, content = match.groups()
        ident = re.search(rb'\bid="([^"]+)"', attrs)
        ident = ident[1].decode("ascii") if ident else None
        if attrs.strip() == b'type="importmap"':
            imports = json.loads(content)["imports"]
            normalized = json.dumps({"imports": imports}, separators=(",", ":"), ensure_ascii=False).encode()
            if normalized != content:
                raise ValueError("Unexpected import map encoding")
            for specifier, url in imports.items():
                if not url.startswith(PREFIX):
                    raise ValueError(f"External module {specifier}")
                path = module_path(specifier)
                binary = base64.b64decode(url.removeprefix(PREFIX), validate=True)
                write(path, binary)
                metadata["modules"][specifier] = {"path": path, "sha256": digest(binary)}
            marker = "IMPORT_MAP"
        elif b'application/octet-stream' in attrs:
            if not ident or not re.fullmatch(r"(?:hvr|pz-actor)-[a-z0-9-]+", ident):
                raise ValueError("Unexpected binary payload identifier")
            binary = base64.b64decode(content, validate=True)
            if base64.b64encode(binary) != content:
                raise ValueError(f"Unexpected payload encoding {ident}")
            extension = ".gz" if binary.startswith(b"\x1f\x8b") else ".png" if binary.startswith(b"\x89PNG") else ".bin"
            category = "characters" if ident.startswith("pz-actor-") else "props"
            path = f"assets/{category}/{ident}{extension}"
            write(path, binary)
            metadata["assets"][ident] = {"path": path, "sha256": digest(binary), "bytes": len(binary)}
            marker = "ASSET:" + ident
        else:
            name = "hillview-host.mjs" if attrs.strip() == b'type="module"' else "startup.js" if ident == "hillview-startup-script" else "diagnostics.js"
            path = "src/host/" + name
            if name in metadata["scripts"]:
                raise ValueError(f"Unexpected extra script {name}")
            write(path, content)
            metadata["scripts"][name] = {"path": path, "sha256": digest(content)}
            marker = "SCRIPT:" + name
        edits.append((*match.span(2), f"@@B06:{marker}@@".encode("ascii")))
    if not metadata["modules"] or not metadata["assets"] or len(metadata["scripts"]) != 3:
        raise ValueError("Expected a standalone B06 import map, asset payloads and three scripts")
    for start, end, marker in reversed(edits):
        raw = raw[:start] + marker + raw[end:]
    write("index.template.html", raw)
    write("manifest.json", (json.dumps(metadata, indent=2) + "\n").encode())
    return metadata


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    result = extract(parser.parse_args().html)
    print(f"{len(result['modules'])} modules, {len(result['scripts'])} host scripts, {len(result['assets'])} asset payloads")
    print(result["sha256"])
