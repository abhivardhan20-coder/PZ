#!/usr/bin/env bash
set -euo pipefail
node --test tests/web-assets.test.cjs tests/perf-interaction-parity.test.mjs tests/perf-world-runtime.test.mjs tests/perf-worker.test.cjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/a10-interior-overhaul.test.mjs tests/perf-nature-cache.test.mjs tests/perf-spatial-resources.test.mjs
python tools/test_web_cache.py
python tools/build_web.py --output dist
node tools/build_perf_extras.mjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/perf-major-v5.test.mjs
