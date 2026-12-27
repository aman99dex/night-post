#!/usr/bin/env bash
set -euo pipefail

# Tidy, but the reviewer gets two subjects in one commit.
git rebase main
git reset --soft main
git commit -m 'Add fog lamps'
