#!/usr/bin/env bash
# Runs inside the repository, on the branch main.
set -euo pipefail

git log --oneline --all
