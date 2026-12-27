# Nights in a row

Nell Harrow keeps the lamps on the hill. Each night that a lamp burns, somebody writes one line. She wants to see the unbroken stretches: from which night to which night did each lamp burn without a gap?

The table is `burning(lamp, night)`. `night` is a text like `2026-12-03`. Some nights are in the book twice, because two people walked up the hill and neither trusted the other.

Fix `task.sql`. For every unbroken stretch, return `lamp`, `first_night`, `last_night` and `nights` (how many nights, a night in the book twice counts once). Order by `lamp`, then `first_night`. A single night alone is a stretch of 1.

The query as it stands gives one row per lamp and says nothing about the dark nights between.

Useful in SQLite: `julianday('2026-12-03')` is the day as a number, one more for each day.

## In PostgreSQL
Store nights as `date`, not as text. Then `night + 1` is the next day and `night - 5` is five days before. `julianday` does not exist there and is not needed.

## Why it matters at work
This question is called gaps and islands. The same trick finds the days a user came back in a row, the hours a server was down, and the free ranges between used numbers. It is a favourite in interviews because the idea is one line, and it is hard to find under pressure.
