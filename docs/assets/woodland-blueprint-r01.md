# Woodland blueprint R01 — review candidate

Native editable source: `game/src/assets/vegetation/woodland-blueprint.mjs`. Original vegetation lab and game code remain untouched. No external models or new dependencies.

## Implemented
- 60 stable IDs: 12 oak, 12 maple, 10 birch, 10 young, 8 dead, 8 stumps. Deterministic independent structures, tapered indexed branches and roots, species-dependent bark and foliage textures, separate stump cut surface, seasonal foliage density/color, four geometry LODs, wind shader and matching depth shader, cylinder descriptors, shared texture leases and idempotent disposal.
- JavaScript precommit data and buffer tests: {"counts":{"oak":12,"maple":12,"birch":10,"young":10,"dead":8,"stump":8},"unique":60,"verifiedVariantLODSeasonCombinations":960,"peakLOD0Triangles":{"oak":9275,"maple":9848,"birch":12140,"young":4169,"dead":5370,"stump":720}}.
- Standalone inspector with seasonal, LOD, wind, camera and wireframe controls, using the repository vendor Three.js.
- LOD3 uses reduced geometric cards, not a baked impostor. Named damage/growth forms are approximate; hollow cavities, true fracture surfaces and fully differentiated growth/anatomy are not certified.
- Existing authored A25 sites, exact collision and save contracts, felling/harvest approvals and grass systems are preserved. This is not a replacement for current live map trees. Manifest registration, geometry sharing/instancing, spatial batching, matching felling resources, new placement and save integration are deferred until validated.
- Actual Three.js runtime tests, visual quality, browser rendering, full build and gameplay regression, hardware frame times and GPU performance remain unverified; no FPS or production acceptance claim.

## Run locally
```sh
node --test tests/woodland-blueprint.test.mjs
bash tools/verify_web.sh
python -m http.server 8000
```
Open http://localhost:8000/Vegetation/PZ_Woodland_Blueprint_R01.html from the checked-out review branch.

## Integration gate
Reuse the existing nature runtime, A25 placements, site permissions, collision and persistence infrastructure. Validate new dimensions against authored origin records and paths; never activate protected sites. Preserve original vegetation assets until new models pass visual, lifecycle, compatibility and performance tests. No deployment authorization.
