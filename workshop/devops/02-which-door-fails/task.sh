#!/usr/bin/env bash
set -euo pipefail
log=$1

grep 50 "$log" | awk '{ print $7 }' | uniq -c | sort -r | head -n 3
