#!/usr/bin/env bash
set -euo pipefail
inbox=$1
archive=$2

# Cuts at line ends only. Patterns in the names are still patterns.
IFS=$'\n'
mkdir -p $archive
count=0
for letter in $(ls $inbox); do
  mv $inbox/$letter $archive/
  count=$((count + 1))
done
echo "moved $count letters"
