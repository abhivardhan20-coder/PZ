"""Build a same-origin modular web release from the existing offline source."""
import argparse
import hashlib
import json
import re
from pathlib import Path

from extract_b06 import GAME, ROOT, digest
from build_b06 import MARKER

SCRIPT = re.compile(rb'<script\b([^>]*)>@@B06:([^@]+)@@</script>')
MAX_SHELL = 128 * 1024
# Standalone modules use bare import-map names. A relative import requires a
# shared directory layout; conservatively fall back to release-wide versioning.
RELATIVE_IMPORT = re.compile(rb'''(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'`](?:\./|\.\./)''')


def module_urls(modules, version, extra_sources=()):
    independent = not any(RELATIVE_IMPORT.search(data) for data in [*(d for _, d in modules.values()), *extra_sources])
    return ({key: f"pz-modules/{digest(data) if independent else version}/{path}"
             for key, (path, data) in modules.items()}, independent)


def release_version(modules, extra_sources=()):
    """Version all files sharing the release-wide module directory."""
    hashes = hashlib.sha256()
    for path, data in [*modules.values(), *extra_sources]:
        hashes.update(path.encode() + b"\0" + hashlib.sha256(data).digest())
    return hashes.hexdigest()[:24]


def host_module_url(path, data, version, independent):
    return (f"pz-modules/{digest(data)}/hillview-host.mjs" if independent
            else f"pz-modules/{version}/{path}")


# Preload direct startup modules without evaluating legacy globals out of order.
# The same content-addressed URLs are used by the import map and preload links.
STARTUP_PRELOAD = ("three", "pz/survival.mjs", "pz/actor-integration.mjs",
    "pz/vegetation-interaction.mjs", "pz/survival-motion-core.mjs",
    "three/addons/controls/OrbitControls.js", "pz/interaction-core.mjs",
    "pz/junction-core.js", "pz/sidewalk-core.js", "pz/access-layout.js",
    "pz/parking-layout.js", "pz/deps/terrain-core.js", "pz/deps/road-core.js",
    "pz/detail-core.js", "pz/drainage-core.js", "pz/access-core.js",
    "pz/parking-core.js", "pz/backdrop-core.js", "pz/ground-material-core.js",
    "pz/edge-sync.js", "hvr/runtime", "pz/deps/terrain-three.mjs",
    "pz/deps/road-three.mjs", "pz/junction-three.mjs", "pz/sidewalk-three.mjs",
    "pz/drainage-three.mjs", "pz/access-three.mjs", "pz/parking-three.mjs",
    "pz/backdrop-three.mjs", "pz/apartment-three.mjs", "pz/apartment-core.mjs",
    "pz/opt-runtime.mjs", "pz/render-spatial.mjs", "pz/a10-three.mjs",
    "pz/a15-bakery-three.mjs", "pz/a16-pharmacy-three.mjs")

def startup_preloads(imports):
    return b"".join(b'<link rel="modulepreload" href="' + imports[k].encode() + b'">' for k in STARTUP_PRELOAD if k in imports)

def build_web(output):
    manifest = json.loads((GAME / "manifest.json").read_bytes())
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    files = {}
    def read(row):
        path = (GAME / row["path"]).resolve()
        if not path.is_relative_to(GAME):
            raise ValueError("Manifest entry outside game")
        return path.read_bytes()

    def write(name, data):
        path = output / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        files[name] = len(data)

    modules = {}
    for specifier, row in manifest["modules"].items():
        data = read(row)
        path = row["path"]
        modules[specifier] = (path, data)
    host_row = manifest["scripts"]["hillview-host.mjs"]
    host_data = read(host_row)
    version = release_version(modules, [(host_row["path"], host_data)])
    module_names, independent = module_urls(modules, version, [host_data])
    imports = {}
    for specifier, (path, data) in modules.items():
        name = module_names[specifier]
        write(name, data)
        imports[specifier] = "./" + name

    scripts = {}
    for key, row in manifest["scripts"].items():
        data = read(row)
        # A classic script is intentionally left inline where execution order matters.
        if key == "hillview-host.mjs":
            name = host_module_url(row["path"], data, version, independent)
            write(name, data)
            scripts[key] = name
        else:
            scripts[key] = data

    assets = {}
    for key, row in manifest["assets"].items():
        data = read(row)
        sha = digest(data)
        if sha != row["sha256"] or len(data) != row["bytes"]:
            raise ValueError(f"Binary asset integrity mismatch: {key}")
        # The file contains the original bytes, including any internal gzip stream.
        # .bin prevents the host from treating an inner gzip payload as HTTP encoding.
        name = f"pz-assets/{sha}.bin"
        if name not in files:
            write(name, data)
        assets[key] = {"url": "./" + name, "bytes": len(data)}

    reader = (GAME / "src/host/web-assets.js").read_bytes()
    reader_name = f"pz-modules/{digest(reader)}/web-assets.js"
    write(reader_name, reader)
    worker = (GAME / "src/host/asset-worker.js").read_bytes()
    worker_name = f"pz-modules/{digest(worker)}/asset-worker.js"
    write(worker_name, worker)
    compact = lambda value: json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()
    bootstrap = (b"<script>globalThis.__pzAssetIndex=" + compact(assets) +
                 b";globalThis.__pzAssetWorker=" + compact("./" + worker_name) +
                 b";globalThis.__pzMeshoptURL=" + compact(imports["hvr/meshopt"]) +
                 b";</script><script src=\"./" + reader_name.encode() + b"\"></script>")
    template = (GAME / "index.template.html").read_bytes()
    seen = set()
    expected = {"IMPORT_MAP"} | {"SCRIPT:" + k for k in scripts} | {"ASSET:" + k for k in assets}

    def substitute(match):
        attrs, raw_key = match.groups()
        key = raw_key.decode()
        if key not in expected or key in seen:
            raise ValueError("Unexpected or duplicate template marker " + key)
        seen.add(key)
        if key == "IMPORT_MAP":
            return b'<script type="importmap">' + compact({"imports": imports}) + b"</script>" + startup_preloads(imports)
        if key.startswith("ASSET:"):
            return b""
        name = key.removeprefix("SCRIPT:")
        if name == "hillview-host.mjs":
            return b'<script type="module" src="./' + scripts[name].encode() + b'"></script>'
        prefix = bootstrap if name == "startup.js" else b""
        return prefix + b"<script" + attrs + b">" + scripts[name] + b"</script>"

    html = SCRIPT.sub(substitute, template)
    if seen != expected or MARKER.search(html):
        raise ValueError("Template/manifest mismatch")
    if len(html) > MAX_SHELL or b"data:text/javascript;base64," in html or b'application/octet-stream' in html:
        raise ValueError("Web shell contains embedded module or asset payloads")
    write("index.html", html)
    batch02_attribution = GAME / "data/b06/a10-batch02-source.json"
    if batch02_attribution.exists():
        write("attribution-a10-batch02.json", batch02_attribution.read_bytes())
    batch05_attribution = GAME / "data/b06/a10-batch05-payloads.json"
    if batch05_attribution.exists():
        write("attribution-a10-batch05.json", batch05_attribution.read_bytes())
    for url in list(imports.values()) + [a["url"] for a in assets.values()] + ["./" + scripts["hillview-host.mjs"], "./" + reader_name, "./" + worker_name]:
        if url.removeprefix("./") not in files:
            raise ValueError("Missing generated resource " + url)
    report = {"delivery": "modular-web", "entryBytes": len(html),
              "modules": len(imports), "moduleCacheMode": "content-addressed" if independent else "release-wide",
              "binaryAssets": len(assets),
              "binaryBytes": sum(a["bytes"] for a in assets.values()),
              "moduleBytes": sum(n for p, n in files.items() if p.startswith("pz-modules/")),
              "deployedBytes": sum(files.values()), "version": version,
              "entrySha256": digest(html)}
    write("pz-build.json", compact(report))
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    print(json.dumps(build_web(args.output), indent=2))
