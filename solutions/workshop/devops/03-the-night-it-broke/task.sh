#!/usr/bin/env bash
# Runs inside the repository. The last line it prints is the commit that broke the bell.
set -euo pipefail

git bisect start HEAD good-night
# 125 tells bisect: this version cannot be tested, take another one.
git bisect run sh -c './check-bell; code=$?; [ "$code" -eq 2 ] && code=125; exit "$code"'
bad=$(git rev-parse refs/bisect/bad)
git bisect reset
echo "$bad"
