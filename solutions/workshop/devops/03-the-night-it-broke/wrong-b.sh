#!/usr/bin/env bash
set -euo pipefail

git bisect start HEAD good-night
git bisect run sh -c './check-bell; code=$?; [ "$code" -eq 2 ] && code=125; exit "$code"'
# Finds it, and leaves the repository in the middle of the search.
git rev-parse refs/bisect/bad
