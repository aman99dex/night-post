#!/usr/bin/env bash
set -euo pipefail
inbox=$1
archive=$2

mkdir -p $archive
for letter in $(ls $inbox); do
  mv $inbox/$letter $archive/
done
echo "moved $(ls $archive | wc -l) letters"
