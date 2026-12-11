#!/usr/bin/env bash
set -u
mkdir -p /logs/verifier
cd /workspace/repo

cp /tests/task_005_serialization-parsing-options.feature.test.ts ./tests/task_005_serialization-parsing-options.feature.test.ts
sed -i 's|../../../zod/packages/zod/src/index.js|../packages/zod/src/index.js|' ./tests/task_005_serialization-parsing-options.feature.test.ts

if npx vitest run tests/task_005_serialization-parsing-options.feature.test.ts && npx vitest run; then
  echo "1" > /logs/verifier/reward.txt
  exit 0
else
  echo "0" > /logs/verifier/reward.txt
  exit 1
fi