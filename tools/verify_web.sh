#!/usr/bin/env bash
set -euo pipefail
for source in game/src/host/hillview-host.mjs game/src/runtime/render-spatial.mjs game/src/assets/props/runtime.mjs game/src/assets/props/a20-streets.mjs game/src/assets/vegetation/nature-grass.mjs game/src/runtime/survival.mjs; do node --check "$source"; done
node --test tests/web-assets.test.cjs tests/perf-interaction-parity.test.mjs tests/perf-world-runtime.test.mjs tests/perf-worker.test.cjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/a10-interior-overhaul.test.mjs tests/perf-nature-cache.test.mjs tests/perf-spatial-resources.test.mjs tests/a10-reference-fitout.test.mjs
python tools/test_web_cache.py
python tools/build_web.py --output dist
node tools/build_perf_extras.mjs
node --experimental-loader ./tools/b06-test-loader.mjs --test tests/perf-major-v5.test.mjs

# Browser QA is confined to the MX preview branch. Never install browser binaries in production.
if [[ "${VERCEL_ENV:-}" == "preview" && "${VERCEL_GIT_COMMIT_REF:-}" == "design/a10-mx-reference-overhaul" ]]; then
  mkdir -p dist/qa-mx
  if npm install --prefix tools/mx-browser-qa --ignore-scripts --no-audit --no-fund --package-lock=false --fetch-retries=0 --fetch-timeout=25000; then
    timeout 180s node tools/mx-browser-qa/run.cjs || echo "MX browser check did not complete; inspect QA report"
  else
    echo '{"status":"BLOCKED","reason":"browser dependency install failed"}' > dist/qa-mx/report.json
  fi
fi
