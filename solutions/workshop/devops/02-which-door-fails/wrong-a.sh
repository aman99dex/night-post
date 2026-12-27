#!/usr/bin/env bash
set -euo pipefail
log=$1

# grep ends with 1 when nothing matches, and pipefail hands that on.
grep -E '" 5[0-9]{2} ' "$log" | awk '{ sub(/\?.*/, "", $7); print $7 }' |
  sort | uniq -c | sort -k1,1nr -k2 | head -n 3 | awk '{ print $1, $2 }'
