# The best three

Once a year Joss Merrin hangs a list on the wall: the best three places on every road. Last year two couriers had the same number and only one was on the list. The other one still brings it up at breakfast.

The table is `courier(id, name, road, letters)`.

Fix `task.sql`. For every road, return the couriers on places 1, 2 and 3: `road`, `place`, `name`, `letters`, ordered by `road`, `place`, `name`.

The rules for `place`:

- The most letters on that road is place 1.
- The same number of letters is the same place, and nobody is left out because of a tie.
- After a tie, places are skipped, as in sport: 1, 2, 2, 4. So a list can be longer than three names, and the courier on place 4 is not on it.

SQLite refuses the query as it stands. First make it run, then look at the ties.

## In PostgreSQL
A window function in `WHERE` is refused there too. Snowflake, BigQuery and DuckDB have a word for this step, `QUALIFY`. PostgreSQL and SQLite do not.

## Why it matters at work
"The newest order of each customer", "the last three logins of each user": top n per group is the window question that comes up most, at work and in interviews. The answer changes with the rule for ties, so ask about ties before you write.
