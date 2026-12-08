# Project Z · Hillview B06 P02 RC1

This repository contains the editable source for Hillview’s B06 P02 RC1 offline game. The build uses one Three.js runtime and retains the original game and save format.

## Build and play

Download [the playable B06 HTML](playable/Project_Z_Hillview_B06_P02_RC1.html) and open it locally in a Chromium browser with WebGL2. The file includes the complete offline game.

From the repository root, run Python 3.10 or newer:

```sh
python tools/build_b06.py
```

Open `dist/Project_Z_Hillview_B06_P02_RC1.html` in a Chromium browser with WebGL2. The standalone build requires no package installation or network access. It builds the current editable source, which may differ from the archived release. Use `--verify-original` only when checking an unmodified extraction of the original release; it deliberately fails if any source entry or the resulting HTML differs from the recorded original hashes.

## Source layout

| Path | Contents |
| --- | --- |
| `game/src/host` and `game/src/runtime` | Startup, scene host, terrain, movement, persistence, inventory and game systems |
| `game/src/assets/props` and `game/assets/props` | HVR adapters, item models, embedded images and binary geometry |
| `game/src/assets/vegetation` | Nature, foliage, water, interactions, harvesting and processing |
| `game/src/assets/characters` and `game/assets/characters` | Adventurer, infected, wildlife, animation, meshes and textures |
| `game/src/vendor` | The bundled Three.js, Rapier, glTF loader and Meshopt dependencies |
| `Props`, `Vegetation` and `Characters` | Original Project Z asset workspaces and their embedded credits |
| `V0` | HVR reference workspaces and archived Hillview builds |
| `game/manifest.json` | Module specifiers, payload IDs and SHA-256 hashes |

To extract the release again, run `python tools/extract_b06.py path/to/Project_Z_Hillview_B06_P02_RC1.html`. Extraction reads the input HTML as data. Existing asset attributions and vendor notices are preserved in the extracted sources and original workspaces.

## Modular web deployment

To build the modular web version locally, run `python tools/build_web.py --output dist`. Vercel's configured build command is `bash tools/verify_web.sh`, which also runs regression checks and the optional web-only optimization pipeline. Automatic Vercel deployments are disabled; releases must be explicitly requested by the owner. Serve `dist` over HTTP (for local development: `python -m http.server 8000 --directory dist`). The entry point contains no embedded model data or data-URL modules. Binary payloads are served by immutable SHA-256 URLs; the import map uses content-addressed module URLs, with release-wide versioning when relative imports require a shared directory layout. HVR families download as needed in original order with a bounded one-family lookahead; wildlife uses existing proximity loading and alternate player skin is loaded on selection. Required furniture and infected models still load before first play to preserve synchronous world construction. No gameplay, collision or save schema changes. The original offline build command remains supported; the archived standalone HTML is untouched. See `dist/pz-build.json` for build sizes.
