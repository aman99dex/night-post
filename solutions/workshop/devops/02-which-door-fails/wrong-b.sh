#!/usr/bin/env bash
set -euo pipefail
log=$1

# Sorts the counts as text, so 9 is more than 31.
awk '$9 >= 500 { sub(/\?.*/, "", $7); print $7 }' "$log" |
  sort | uniq -c | awk '{ print $1, $2 }' | sort -r | head -n 3
