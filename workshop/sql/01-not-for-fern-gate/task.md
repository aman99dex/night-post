# Not for Fern Gate

The road to Fern Gate is under water. The night cart takes everything else, as long as it is not heavier than 500 grams. The clerk ran the query, loaded the cart and went to bed. In the morning there was still a pile on the floor.

The table is `letter(id, name, town, weight)`. `town` is `NULL` when nobody wrote a town. `weight` is `NULL` when nobody has weighed the letter yet.

The query in `task.sql` leaves letters behind. Change it so that it returns `id` and `name` of every letter that goes on the cart, smallest `id` first:

- Letters for Fern Gate stay. Every other letter goes, and a letter without a town goes too: the driver knows most people by name.
- Letters heavier than 500 grams stay. Exactly 500 grams goes. A letter without a weight goes too: it is weighed on the cart.

## In PostgreSQL
The same query leaves the same letters behind. This is a rule of SQL, not of one database. Oracle adds one more surprise: there an empty text is `NULL` too.

## Why it matters at work
"All customers except the ones in Spain" quietly means "all customers whose country we know, except the ones in Spain". The report looks fine. Nobody sees rows that are missing, so nobody asks.
