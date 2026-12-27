#!/usr/bin/env bash
set -euo pipefail
inbox=$1
archive=$2

# Quotes everywhere, and an empty inbox still breaks it.
mkdir -p "$archive"
count=0
for letter in "$inbox"/*; do
  mv "$letter" "$archive/"
  count=$((count + 1))
done
echo "moved $count letters"
