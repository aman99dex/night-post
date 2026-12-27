#!/usr/bin/env bash
set -euo pipefail

git bisect start HEAD good-night
# Only 1 is bad, so everything else counts as good.
git bisect run sh -c './check-bell; [ $? -ne 1 ]'
bad=$(git rev-parse refs/bisect/bad)
git bisect reset
echo "$bad"
