#!/usr/bin/env bash
set -euo pipefail

# Only the last of the three commits, and the branch at the place where it began.
git cherry-pick 'main@{2}'
git branch night-bell 'HEAD@{8}'
