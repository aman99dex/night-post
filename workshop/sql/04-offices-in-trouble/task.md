# Offices in trouble

Joss Merrin has two spare couriers tonight. He is tired and wants a short list: which offices keep being late?

The tables:

- `office(id, name)`. There are two offices called Mill End. They do not talk to each other.
- `letter(id, office_id, late)`: `late` is `1` or `0`.

Fix `task.sql`. It must return one row for every office with **at least 3 late letters**: `id`, `name`, `letters` (all letters of that office, late or not) and `late` (only the late ones). The most late letters first. If two offices have the same number, the smaller `id` first.

SQLite refuses the query as it stands. Start with what it says, then read the numbers.

## In PostgreSQL
The message there is `aggregate functions are not allowed in WHERE`. PostgreSQL is stricter in one good way: a column that is neither grouped nor inside `SUM`, `COUNT` and friends is an error. The one exception: if you group by the primary key of a table, its other columns are allowed. SQLite picks the value from any row of the group and says nothing.

## Why it matters at work
`WHERE` works on rows, before the groups exist. `HAVING` works on groups. When a condition stands in the wrong one of the two, the query runs and the percentages are wrong. Interviewers ask this one a lot, and so do finance departments.
