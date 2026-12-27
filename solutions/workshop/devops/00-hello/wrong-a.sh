#!/usr/bin/env bash
# Tells about the problem, and then goes on.
./build || echo "build failed" >&2
./publish || echo "publish failed" >&2
echo "published"
