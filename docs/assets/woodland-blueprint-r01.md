# Woodland blueprint R01 — integration review candidate

Native editable source: `game/src/assets/vegetation/woodland-blueprint.mjs`; registered as `pz/woodland-blueprint.mjs` in the existing manifest. Original vegetation and authored game map remain untouched. No external models or dependencies.

## Implemented
- 60 stable IDs: 12 oak, 12 maple, 10 birch, 10 young, 8 dead, 8 stumps. Deterministic independent structures, tapered indexed branches and roots, species-dependent bark and alpha-tested foliage texture, separate stump cut surface, seasonal density/color, four geometry LODs, hysteresis, wind and matching depth shader, collider descriptors, shared texture leases, idempotent disposal.
- Source-tree-derived stump helper retains seed, bark family, diameter and roots. Not wired to gameplay felling yet.
- Optional static spatial batching, shared per-variant geometry, instanced meshes, chunk visibility/LOD, shadow participation and prototype lifecycle. Seeded placement with terrain classifier/exclusion callbacks and minimum-distance rules. No change to authored A25 placement.
- Standalone inspector and 100 x 100 m vegetation stress fixture, population/season/LOD/wind controls, directional views and geometry stats. Fixture has open paths, not the complete game.
- Existing web verification script includes the new Node tests.

## Executed headless validation
The actual vendored Three.js r170 and exact candidate source were evaluated in an isolated JavaScript runtime (not a browser renderer).
```json
{
  "threeRevision": "170",
  "distinctGraphs": 60,
  "variantLODSeasonChecks": 960,
  "actualThreeTrees": 60,
  "actualThreeMeshes": 112,
  "peakTriangles": {
    "oak": [
      9275,
      3561,
      1024,
      330
    ],
    "maple": [
      9848,
      3774,
      1076,
      336
    ],
    "birch": [
      9200,
      4086,
      1152,
      384
    ],
    "young": [
      3266,
      1494,
      449,
      199
    ],
    "dead": [
      5370,
      1716,
      492,
      210
    ],
    "stump": [
      720,
      396,
      90,
      12
    ]
  },
  "batch100": {
    "trees": 100,
    "batches": 183,
    "triangles": 135933,
    "prototypeCount": 72,
    "chunks": 40
  },
  "culledTrees": 0,
  "matchingStump": "pass",
  "deterministicPlacement": "pass",
  "disposal": "pass",
  "shaderSourceInjection": "pass (not compiled)"
}
```
Triangle counts are calculated geometry counts, not rendered frame timing. LOD3 is a reduced geometric fallback, not a baked multi-view impostor. Some LOD1/2 counts exceed initial targets. Named damage/growth forms are approximate; detailed cavities, fracture surfaces, growth anatomy and visual realism are not certified. Shader source injection was checked, not GLSL compilation. Browser visual QA, full game build/regression, populated-game profiling and GPU performance remain outstanding. No FPS or production acceptance claim.

## Run
```sh
node --test tests/woodland-blueprint.test.mjs
bash tools/verify_web.sh
python -m http.server 8000
```
Open http://localhost:8000/Vegetation/PZ_Woodland_Blueprint_R01.html from this branch.

## Integration gate
Preserve the original woodland rendering until new models pass visual/performance checks. Reuse existing nature runtime, authored A25 sites, collision records, save contracts, harvest/felling approvals and grass systems. Validate dimensions and permissions before activating placements. Resource variant collection, detailed damage/aging, baked impostors, live placement, selective canopy visibility, persistence and harvesting integration remain deferred. No deployment authorization.
