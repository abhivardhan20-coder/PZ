# A10 central integration acceptance ledger

Source parent 55d318ddcd0da956685752169e1b83a5c7596637. This is a candidate, not a release certification.
- Central shaft and 72 tread centres: source checks passed in prior revisions; full physical flight dimensions differ from the reference.
- All upper sampled routes: 3.8m 6232/6232; 7m 6190/6190; 10.2m 6729/6729.
- Previous integrated ground route: 9/9 sampled destinations, 23 inspection poses.
- Four lower rear recessed balconies and all 12 door-threshold paths: prior source samples passed.
- 35 historic retail fixture IDs/keys preserved; 20 upper storage fixtures emitted by the preceding source harness. New save/depletion tests included in verify_web.sh; results require CI.
- See the JSON ledger for remaining architectural discrepancies and gross cell area schedule.
- Previous CI caught a lounge furniture overlap, fixed in a7a3f4a; that commit passed build/regression. Current SHA requires fresh build and browser evidence.
- Release blocked until exact blueprint reconciliation, live interactions, runtime captures, sustained gameplay, target-hardware metrics and regression gates are verified. Do not merge solely on workflow success.
