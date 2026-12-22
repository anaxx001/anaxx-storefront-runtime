#!/bin/sh
# Builds nothing; run `npm run build` first. Checks all templates in every
# wordmark position against the offline fixtures.
rc=0; port=8800
for pos in left center right; do
  FX_POS=$pos node scripts/serve-fixtures.mjs $port >/dev/null 2>&1 & pid=$!
  sleep 1
  echo "== wordmark $pos"
  FX_POS=$pos BASE=http://127.0.0.1:$port node scripts/verify-fixtures.mjs | sed 's/"categories".*//' || rc=1
  kill $pid; port=$((port+1))
done
exit $rc
