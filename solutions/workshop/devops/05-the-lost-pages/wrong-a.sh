#!/usr/bin/env bash
set -euo pipefail

# Back to the time before the accident. The kettle is lost this time.
git branch night-bell 'HEAD@{8}'
git reset --hard 'main@{2}'
