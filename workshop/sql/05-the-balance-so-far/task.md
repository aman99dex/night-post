# The balance so far

Every office has a till and a book with one line for each time coins go in or out. Agnes Thorne wants the December page, and after each line the coins that were in the till at that moment. She says the numbers are probably wrong. She means 100 percent.

The table is `entry(id, office, day, coins)`. `day` is a text like `2026-12-03`. `coins` is positive for coins in and negative for coins out.

Fix `task.sql`. It must return `office`, `day`, `id`, `coins` and `balance` for every entry from the day `:from` on, ordered by `office`, `day`, `id`:

- `balance` is the sum of all coins of that office up to and including this line. The coins from before `:from` were in the till too, so they count, even though their lines are not shown.
- Several entries can have the same day. Then the smaller `id` came first, and each of them has its own balance.

`:from` is a parameter. The check fills it in, as your Python code would.

## In PostgreSQL
The same window rules, word for word. Psycopg writes the parameter as `%(from)s`, other drivers as `$1`.

## Why it matters at work
Running totals are account balances, stock levels and "users so far" charts. Windows save you the slow way, a subquery that adds up the past again for every row. They have a default that surprises almost everyone once, and this is the place to have it happen.
