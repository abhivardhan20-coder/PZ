# Hillview Alpha placement migration - stage 1 (review only)

Basis: supplied Hillview Alpha 100 x 100 logical-grid blueprint. This branch implements an executable, namespaced reservation plan, north/south-correct coordinate conversion, a metric-preserving asset/collider placement frame, chunk ownership and an optional read-only native Three.js footprint audit. It does not relocate the playable district or claim production acceptance.

## Decisions and unresolved discrepancies

- Printed bounds take priority where the artwork conflicts. G uses the on-map 18-43 X range (the lower table appears to give 16-43); F uses 53-71 Z from the table. Individual building rectangles and the residential/rural access strips are estimated from the image inside the printed reservations. The east-west road stops at the estuary boundary rather than assuming a bridge.
- Logical Z increases south; existing runtime north coordinate n increases north, with Three.js world Z = -n. The correct target origin is NW, so world Z = (logical Z - 100) * metresPerLogicalUnit. Local asset units stay metres.
- Road bands are 3 logical units while the section calls for 6.5 metres of carriageway, before two 1m verges and two 2m sidewalks. At 1m per logical unit the 12 x 16 metre apartment shell does not fit either target plot. A uniform 6.5/3 scale does not fit the existing house envelope (near region 26.8 x 17.4 metres) in A01 either. No automatic scaling of buildings, furniture, player or physics is acceptable. Resolve plot dimensions, physical scale and civil section before live migration.
- Blueprint A01/B01 etc. are site names, not the existing HZ100 generator IDs (A01 terrain, A09 apartment, A11 house). New instance IDs are HVA:<plot>:<localId>. Keep legacy save IDs intact; repeated building instances need a versioned migration and independent doors, loot and collision state.

## Runtime diagnostic

On the built game URL append ?hillviewBlueprint=audit, wait for startup, then run window.__pzHillviewBlueprintAudit(1) in the browser console. This samples actual current house/apartment scene bounds without cloning, relocating or mutating the player or save. The diagnostic deliberately does not load or instantiate missing new buildings. No runtime import on ordinary startup; audit is opt-in. Chunk reservations use one owner per plot, index references for overlaps, and 10 or 20 logical-unit cells. Native render streaming must continue to use the existing registry.

## Required before production merge

1. Decide physical scale and coherent street/terrain widths, confirm individual plot footprints and entrance approaches. Redesign existing oversized house or reserve a larger site; do not shrink human-scale features.
2. Parameterize terrain grading, civil/parking/drainage and all world transforms. Parameterize A09 and A11 factories and collision broadphase, walk surfaces, sockets, light anchors, doors, HVR interactions, inventory/loot and save migration per instance; preserve existing A10 mixed-use building, bakery, pharmacy, park and legacy content via explicit mapping or approved relocation.
3. Build or integrate native Three.js supermarket, medical clinic, maintenance workshop, utility compound, rural habitat and estuary/crocodile systems with original source validation. No GLB-only imports or visual stand-ins.
4. Wire player start, wildlife, navigation, vehicle routes, water and drainage, power, persistence and stable asset IDs to the new authoritative plan. Validate each district independently.
5. Run existing web and offline builds, regression tests, actual gameplay/browser captures, collision and walkability across every building, save/reload and legacy migration, and repeatable draw-call/frame-time/memory benchmarks. No release/deployment without explicit authorization.

Existing main gameplay remains unchanged. This stage must not be described as implemented live world placement.
