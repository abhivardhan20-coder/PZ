# Project Z repository instructions

## Single authoritative branch
- `main` is the sole long-lived development and release branch. Do not create permanent feature, asset, performance or design branches. Use a short-lived review branch only if needed to validate or resolve a risky integration, then merge after checks pass and remove the branch when its tip is verified reachable from `main`.
- Never force-push or delete unmerged work. Keep failed or conflicting branches intact until reconciled; maintain a record of outstanding branch tips and blockers. Make `main` the GitHub default once the repository owner or supported admin control can safely change it.

## Manual releases only
- GitHub asset ingestion, source changes, commits, pushes, and pull requests do not authorize a Vercel build or deployment.
- Only initiate a Vercel build/deployment when the project owner explicitly requests one. Keep `git.deploymentEnabled: false` in `vercel.json` on every development and production branch. New branches must inherit it. Do not use ignored-build cancellations as a quota-saving substitute.
- Preserve existing local/unit/CI validation unless the owner specifically requests otherwise. Validation does not authorize a deployment. Verify the intended revision and target before a requested release. Never silently promote, redeploy or bypass failed acceptance gates.

## Permanent asset library
- Inspect the existing asset registry, manifests, factory and folder conventions before ingesting assets. Save every accepted optimized reusable resource in its proper permanent semantic category under the established `game/assets/` and `game/src/assets/` architecture, using existing paths where possible (furniture, industrial storage, retail, medical equipment, packaging, plumbing, vehicles, vegetation, architectural services, etc.). Do not store unrelated assets exclusively under an A10 scene directory.
- Preserve one canonical reusable resource per asset family and meaningful variants; use stable IDs, source and converted hashes, dimensions, pivots, LOD, collision, material/texture dependencies, attribution, license, validation state and scene placement descriptors. Avoid duplicate payloads and standalone viewers in runtime.
- Commit and verify actual asset resources, metadata and registry changes in their relevant GitHub directories. Do not report a local ZIP, proposed path, procedural approximation or metadata-only commit as original source upload or final production acceptance.
- Preserve permitted donor sources separately from shipped runtime; license-blocked or unverified resources must remain quarantined. Record any unavailable originals, failed uploads, deferred placement, missing visual evidence or performance certification explicitly.
- Prioritize architectural accuracy, functionality, realistic scale, circulation, visual fidelity, performance and then extras. No new renderer, duplicate registry, or parallel gameplay systems.

These rules apply to all future Project Z work unless the project owner explicitly changes them.
