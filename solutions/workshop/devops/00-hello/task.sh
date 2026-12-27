#!/usr/bin/env bash
set -euo pipefail
./build
./publish
echo "published"
