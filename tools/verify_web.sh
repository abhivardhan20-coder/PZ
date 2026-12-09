#!/usr/bin/env bash
set -euo pipefail
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/hillview-live-map.test.mjs
node --check game/src/host/blueprint-map.mjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/hillview-blueprint-assembly.test.mjs
node --test tests/perf-hot-paths.test.mjs
node --test tests/hillview-blueprint.test.mjs tests/woodland-blueprint.test.mjs
node --test tests/pz-alpha-crocodile-candidate.test.mjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/pz-alpha-native-chicken.test.mjs
for source in game/src/host/hillview-host.mjs game/src/runtime/render-spatial.mjs game/src/assets/props/runtime.mjs game/src/assets/props/a20-streets.mjs game/src/assets/vegetation/nature-grass.mjs game/src/runtime/survival.mjs; do node --check "$source"; done
node --test tests/web-assets.test.cjs tests/perf-interaction-parity.test.mjs tests/perf-world-runtime.test.mjs tests/perf-worker.test.cjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/a10-interior-overhaul.test.mjs tests/perf-nature-cache.test.mjs tests/perf-spatial-resources.test.mjs tests/a10-reference-fitout.test.mjs tests/a10-central-storage.test.mjs tests/a10-batch02.test.mjs tests/a10-batch02-local.test.mjs tests/a10-batch05.test.mjs tests/a10-v6.test.mjs tests/procedural-engine.test.mjs
python tools/test_web_cache.py
python tools/build_web.py --output dist
node tools/build_perf_extras.mjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/perf-major-v5.test.mjs

