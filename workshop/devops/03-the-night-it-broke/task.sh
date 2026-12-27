#!/usr/bin/env bash
# Runs inside the repository. The last line it prints is the commit that broke the bell.
set -euo pipefail

git bisect start HEAD good-night
git bisect run ./check-bell
bad=$(git rev-parse refs/bisect/bad)
git bisect reset
echo "$bad"
