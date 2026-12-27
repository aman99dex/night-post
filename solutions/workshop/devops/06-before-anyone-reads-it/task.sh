#!/usr/bin/env bash
# Runs inside the repository, on the branch fog-lamps.
set -euo pipefail

git rebase main   # first the news from main
git reset main    # then forget the diary and keep the files
git add lamps.py
git commit -m 'Add fog lamps'
git add log.py
git commit -m 'Count the lamps in the log'
