#!/usr/bin/env bash
set -euo pipefail
log=$1

awk '$9 ~ /^5[0-9][0-9]$/ { sub(/\?.*/, "", $7); print $7 }' "$log" |
  sort | uniq -c | sort -k1,1nr -k2 | head -n 3 | awk '{ print $1, $2 }'
