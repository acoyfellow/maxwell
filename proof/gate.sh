#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
echo "=== maxwell proof gate ==="
node --test test/*.test.mjs
echo "=== domain purity check (zero node: imports in src/domain) ==="
if grep -rn "node:" src/domain/; then
  echo "FAIL: host node: import found in src/domain/"
  exit 1
fi
echo "PASS: all tests and domain purity checks succeeded"
