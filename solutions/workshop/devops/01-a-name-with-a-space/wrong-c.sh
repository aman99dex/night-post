#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob
inbox=$1
archive=$2

# Moves well, and counts the letters of all days.
mkdir -p "$archive"
for letter in "$inbox"/*; do
  mv "$letter" "$archive/"
done
echo "moved $(ls "$archive" | wc -l) letters"
