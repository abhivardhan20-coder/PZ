# Civilian Clothing R01 — review candidate

Native procedural clothing, 96 configurations / 16 families, 3 LODs, 16 outfit recipes and standalone inspection. No GLB/GLTF/FBX/OBJ imports.

## Repository compatibility
The current player uses the original Adventurer native source rig and a baked outfit (`adventurer.mjs` / `adventurer-data.mjs`). This library uses the documented 19-bone legacy layout in `survival-body.mjs` and a diagnostic mannequin at 1.75 m. The existing player skeleton, animations, sockets, inventory, actor loading and game manifest are unchanged. Do not attach this library directly to the Adventurer without fitting, weight transfer and validated animation compatibility.

## Evidence
- 96 distinct deterministic mesh configurations; 288 geometry/LOD combinations; 24 closure/hood/condition cases.
- Independent CPU skinning: 768 pose checks, 573432 evaluated vertices; maximum bind-pose error 4.45e-16 m; 16 outfit recipe round trips.
- PZ vendored Three.js r170 headless: 96 assets, 364 native SkinnedMeshes, 9098 rest-pose samples, 364 posed mesh samples, maximum rest error 5.58e-8 m. Eight-item outfit plus mannequin: one shared skeleton, 27 meshes. Material entries after disposal: zero.
- Browser shell initialized. WebGL2 unavailable in execution environment; no shader compilation, rendered frame timing or animated clipping certification.

## Inspect
Open `Characters/PZ_Civilian_Clothing_R01_Offline.html`; runtime embedded. Run `node --test tests/civilian-clothing-r01.test.mjs` locally. The asset manifest is standalone, not registered in the live game.

## Gates
Live Adventurer weight transfer, body-region masks in extreme poses, corrective morphs, finger articulation, detailed garment refinement, true tears/repair, dropped and inventory items, survival weather/statistics, live equipment/persistence, production budgets, full-game regression and GPU performance remain outstanding. Several LOD0 and other triangle counts exceed proposed starting targets. Do not merge into the live game as a production replacement or deploy based on headless checks alone.
