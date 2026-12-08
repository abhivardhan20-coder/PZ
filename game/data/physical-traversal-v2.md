# Physical traversal V2
Baseline 73076cf614e1a1e42fe18284ee7cf6377f973081. Candidate physicsV2=on; physicsDebug=on optional. Existing metre-scale capsule radius .28, standing height 1.75, crouch 1.46 retained. Existing fixed-step authority, saves, stair descriptors and collision queries retained.
| System | Changes | Remaining |
|---|---|---|
| Character | Shared sampled resolver for survival and developer walking, <=.04 m substeps, .205 m rise/.225 m drop, bounded clipping/axis sliding, no blind recovery teleport | Analytic capsule CCD, overlap recovery, continuous sole/ground constraint, full live route |
| A09 | Existing support and door-leaf geometry retained | Full floor/door/guard audit |
| A10 | Existing 72 treads, 6 landings, shaft openings and balcony guards retained; all-speed actual adapter route test | Live input, all rooms, thresholds and balcony security |
| A15/A16 | Existing retail obstacles retained | Shop live routes, movable objects |
| Civil | Same authoritative height sampler, apply prop checks after support, honor curb/ramps and parking profiles, conservative 42 degree non-civil terrain slope policy | Detailed seam, wall and clearance audit |
| Vehicle | Existing Rapier 60 Hz/CCD; explicit groups, parked collider lifecycle; replace A10 solid blocker with ground-floor authored collision descriptors and nearby live door/shutter bounds | A09/A11 coarse blockers remain, vehicle collision integration proof, dynamic door constraints, exact collider shape audit |
| Dynamic props | Existing controlled operables and item system | No full loose-body solver, material calibration, sleeping or movable furniture implementation |
| Debug | Local query bounds, nominal capsule, rejected candidate and grounded/vehicle diagnostics | Actual contact manifolds and all authoritative collider classes not shown |
Query-based stair route test is not gameplay. Continuous browser route uses Free Exploration normal spawn, pointer/keyboard only and stops on obstruction. No claims of completed routes or screenshots until CI evidence is inspected. Terrain slope and substep policies are provisional. Point-query thin blockers can be skipped; no claim of analytic CCD for character. Vehicle static groups currently include terrain/structure/vehicle; other layer bits reserved, not fully wired.