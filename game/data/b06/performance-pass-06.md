# Performance continuation: A09 door collision broadphase

Base: 84c11608c848b82d84c32fdfdf8efa400dd5d355. No geometry, visual LOD, collider dimensions, save schema or interaction semantics changed.

- Immutable radius-expanded plan index includes the full swept door envelope; large-radius callers fall back to the original full scan.
- A09 movement checks only nearby door leaves; the original narrow-phase and ordering are retained.
- Live passability membership eliminates the temporary Set and array/filter construction per movement microstep.
- Stationary hinge rotations are not rewritten if already equal (including signed zero semantics).
- Actual-layout seeded regression added to the existing procedural-engine suite: 16,000 samples, full-scan parity for closed and swept leaves, crouched/standing and large-radius fallback; candidate reduction gate. Direct V8 harness against exact fetched base and branch source (ES module imports resolved in-memory): 16,000 closed occupancy comparisons and 16,000 swept leaf comparisons passed. 20 doors, 483 static colliders. 108,486 candidates vs 320,000 full scan (66.098125% reduction). Changed runtime source parsed successfully after removing module declarations for the isolated harness. Full Node suite and actual WebGL runtime remain pending.

Physical RTX 2050 FPS, memory, browser visual parity, and 30-minute soak remain unverified for this change. No production performance claim.
