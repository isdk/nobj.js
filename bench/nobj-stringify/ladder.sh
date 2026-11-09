#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Canary ladder against ONE router server (--models-dir + /models/load|unload).
# Never touches 8080 (the agent's own model). Uses 8081. -np 1 keeps KV cost predictable
# on the shared-memory iGPU (the previous per-model servers OOM-crashed at 4B with default slots).
set -u
LL=${LL:-$HOME/dev/llama.cpp/build/bin/llama-server}
BRAIN=${BRAIN:-$HOME/.local/share/ai/brain}
PORT=${PORT:-8081}
OUT=${OUT:-bench/nobj-stringify/out}
GRID=${GRID:-"--records 3 --facts 18 --depths 1,4,7 --items 2 --blocks protocol,replicate --repeat 3 --floor"}
mkdir -p "$OUT"
pkill -f "llama-server.*--port $PORT" >/dev/null 2>&1; sleep 2
"$LL" --models-dir "$BRAIN" --model "" --host 127.0.0.1 --port $PORT -c 8192 -ngl 99 -np 1 > "$OUT/router.log" 2>&1 &
for i in $(seq 1 60); do curl -s -m 2 "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && break; sleep 1; done
for M in "$@"; do
  name=$(basename "$M" .gguf)
  echo "=== load $name ==="
  # /models/load takes the *name* (alias) registered from --models-dir, not the filename
  curl -s -X POST "http://127.0.0.1:$PORT/models/load" -H 'content-type: application/json' \
    -d "{\"model\":\"$name\"}" > "$OUT/load-$name.json"; head -c 200 "$OUT/load-$name.json"; echo
  for i in $(seq 1 180); do curl -s -m 3 "http://127.0.0.1:$PORT/health" | grep -q '"status":"ok"' && break; sleep 2; done
  npx tsx bench/nobj-stringify/run.ts --base-url "http://127.0.0.1:$PORT/v1" --models "$name" --gguf "$BRAIN/$M" $GRID --out "$OUT/$name.jsonl" 2>&1 | grep -vE "^\[[ 0-9]+\]"
  curl -s -X POST "http://127.0.0.1:$PORT/models/unload" -H 'content-type: application/json' -d "{\"model\":\"$name\"}" >/dev/null
  sleep 2
done
pkill -f "llama-server.*--port $PORT" >/dev/null 2>&1
echo "=== done; JSONL under $OUT ==="
