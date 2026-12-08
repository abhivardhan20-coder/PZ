# A10 Pharmacy Batch 04 — engineering acceptance record

## Scope
Stacked on `pz-assets/a10-pharmacy-batch02-batch03` at `3d680a14d17cb78f19f1bb5baf1b3df1b04da4e1`. Production remains on the previous approved deployment. All nine HTML hashes and extracted GLB buffers were checked offline; the source intake archive is not in GitHub. Direct Git transport was unavailable. The runtime uses new generic native candidate recipes, not exact donor retopology.

## Measured geometry
Executed the actual repository Three.js r170 vendor module, BufferGeometryUtils, interior-primitive kernel and shared candidate factory at commit `6661d61197ebf47c1045be0a66c63c1e577ffa84` in a JavaScript isolate, without a renderer. Each candidate created two instances; shared first geometry identity and zero remaining instances after disposal were confirmed; each LOD0 bounding-box bottom was zero for the test envelope. Draws below are mesh counts at an individual tier, not measured GPU draw calls.

| Source | Unique / scene source triangles | LOD0 / LOD1 / LOD2 | Meshes at tiers | Candidate status |
|---|---:|---:|---:|---|
| 16 | 1400 / 1400 | 280 / 184 / 108 | 3 / 3 / 2 | tube, 2 stock slots |
| 17 | 56012 / 56012 | 280 / 184 / 108 | 4 / 4 / 3 | one cosmetic tube, 2 stock slots |
| 19 | 38684 / 38684 | 1020 / 120 / 108 | 3 / 3 / 2 | compact beige seat, 2 replacements |
| 20 | 4744 / 4868 | 504 / 384 / 264 | 2 / 2 / 2 | future generic basket |
| 21 | 167498 / 167498 | 624 / 384 / 264 | 2 / 2 / 2 | future alternative variant |
| 22 | 27398 / 49724 | 444 / 300 / 192 | 3 / 3 / 3 | 1 static stool replacement |
| 23 | 484036 / 484036 | 180 / 144 / 60 | 5 / 5 / 3 | 2 dark-screen scanner replacements |
| 24 | 23396 / 42428 | 48 / 48 / 48 | 2 / 2 / 2 | one future linear fixture, not full donor decomposition |
| 26 | 73618 / 73618 | 236 / 146 / 54 | 4 / 4 / 3 | future generic manual gauge, source type not visually confirmed |

## Placement
Executed buildPharmacy from the branch and found 18 total model slots, nine B04 replacement slots, 1097 original box descriptors, 26 solids and no duplicate replacement indices with the market slots. Coordinates are local A16/A10 coordinates in metres.
- Waiting seats centers (7.02,.42,-7.3) and (8.42,.42,-6.48), envelopes (.90,.84,.90).
- Checkout scanner centers (2.45,1.095,1.58) and (4.45,1.095,1.58), envelopes (.105,.210,.10).
- Staff stool center (3,.32,6.88), envelope (.46,.64,.46).
- Existing personal care stock indices 665,666 and wellness stock indices 715,716 (seed 840116), bounded to original product sizes and supported at existing stock bottoms.
- Baskets deferred pending entrance station clearance; ceiling fixture deferred to preserve approved ceiling; BP monitor deferred pending configuration and placement validation.

## Licenses
All nine sources reported CC BY 4.0 in the supplied manifest. The primary basket and doctor's chair source pages independently show CC Attribution and link to CC BY 4.0:
https://sketchfab.com/3d-models/supermarket-basket-6d97495a017b4b24872a5bb6ce9f7208
https://sketchfab.com/3d-models/doctors-chair-6b8335348bc74cd3b560047940048572
Other seven pages inaccessible or robot-gated during verification. Source 16 remains treated as attributed, notwithstanding CC0 in its filename. Holds 07,18,25,28 remain in effect. No original donor binaries committed. Existing receipt printer is a static placeholder; no acquired printer claimed.

## Acceptance limits
No exact-source visual equivalence, fully decomposed ceiling system, multi-shape cosmetic set, packaging atlases, full deduplication, independent hardware collision certification, new gameplay interactions, FPS, GPU memory, sustained play or deployed runtime certification claimed. Shared candidate recipes reuse existing resource ownership; no new physics, loot, medical effects, electricity or save system. Actual browser QA is enabled and requires nine mounted B04 replacements. Main merge and production deployment require prior stacked changes and successful exact-head checks; Vercel build-rate-limit failure remains.
