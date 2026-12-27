#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob
inbox=$1
archive=$2

mkdir -p -- "$archive"
letters=("$inbox"/*)
for letter in "${letters[@]}"; do
  mv -- "$letter" "$archive/"
done
echo "moved ${#letters[@]} letters"
