# Branch consolidation checkpoint

Main input: 8ee476367d24adcf657df0aa55b30e6ef1ac314e. This review consolidates tested Alpha intake, legacy default-branch unique content, inactive Hillview placement helpers and Woodland R01 review assets. No new asset is activated and no release is authorized. Existing production implementations are retained.

- Default branch `codex/b06-modular-source` (f4565591784fabc819394e7364e804c65067ab81): exact crocodile source blob and Vercel config already match main; current AGENTS.md includes all its rules plus single-authoritative-branch policy. Preserve its ancestry via a merge parent.
- `integration/pz-alpha-intake-2026-12-09` (ba92fbc5a6a3c68f4f4d61d71677ef087e3a68b1): merged by PR #30, existing build/regression and WebGL run 48307544821 passed. Native chicken remains opt-in.
- `review/hillview-alpha-world-placement` (eea65d416b4cacb9d6cb053c1e353b3601512c29): retain opt-in read-only blueprint audit. Original run 48310480360 passed; live migration remains unimplemented. See the placement migration notes.
- `pz-assets/woodland-blueprint-r01` (7889b49b4ae5be909d1f69283a4fc9753cb08b8c): advanced concurrently during review. Reconciled the latest four source/test/doc blobs and its manifest registration; retained expanded geometry, instancing, chunk LOD, stump and placement tests. Registered as a candidate only; no change to authored A25 live placement.
- `integration/pz-alpha-assets` (50ebb08e25d367608389dbaa83e3b7ee50a4a208): tip already reachable from main.
- `audit/repository-consistency-2026-12-08` (e79d5dd980d542178dd0df5d5db7d0470a354e8b): 88 historical moves against older base and new layout changes require reconciliation with current asset manifest and donor paths; no full CI on tip. Preserve branch.
- `codex/unified-environment` (1fe4f96ac773d5348db6645e57f93cf46ed7c4cb): environment WebGL gate failed run 48070033023; preserve branch.
- `feat/shared-vehicle-dynamics-v2` (8e6fcfa5e2ba5f8d6918fcc64f41f2eaed12f048): real driving timeout run 48070541513, despite focused tests passing; preserve branch.

This combined review must pass build, regression, offline build and equivalent browser QA before merge. Keep failed branches intact; remove only verified ancestors once the connector or authenticated user can delete refs. Default branch setting still requires supported admin access. No Vercel deployment.
