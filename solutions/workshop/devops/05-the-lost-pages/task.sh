#!/usr/bin/env bash
# Runs inside the repository, on the branch main.
set -euo pipefail

# The last commit of the deleted branch, found in the diary of HEAD by its text.
git branch night-bell "$(git log --walk-reflogs --format=%H --grep='Ring the night bell twice' -n 1 HEAD)"
# main@{0} is now, main@{1} is the reset, main@{2} is the place before it.
git merge --no-edit 'main@{2}'
