# Runtime optimization pass 01

Base: 8bf0604ffcfc223862a002d1aa41b075819fd3c2. Scope: allocation and redundant transform work only, no world or save changes.

- Slab intersection uses scalar axis access instead of two temporary arrays per axis and destructuring swaps.
- Target ranking avoids per-candidate delta, reduction and flatMap result arrays; maintains reach, visibility call order, score, crosshair and deterministic sorting.
- Apartment picking refreshes the same world transform tree at most once per synchronous pick (previously per qualifying open door).
- Vehicle headlight transforms reuse a scratch vector and the matrix updated immediately before the loop; HUD avoids identical text writes.
- Grass interaction samples the static ground once rather than twice for an eligible actor.

Validation: 20,000 seeded slab cases and 500 seeded ranking scenarios (41,000 candidates including ties) ran against the previous implementation and matched exactly, including visibility order. The test is retained in tests/perf-interaction-parity.test.mjs. Host changes reviewed against original call order; browser, GPU, end-to-end, and full regression suite not run. No claimed FPS gain or closure of P16 gates. The existing 97 MB offline delivery format is retained.
