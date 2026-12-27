#!/usr/bin/env bash
set -euo pipefail

# Without the news from main, this takes the tides away.
git reset --soft main
git commit -m 'Add fog lamps' -- lamps.py
git commit -m 'Count the lamps in the log'
