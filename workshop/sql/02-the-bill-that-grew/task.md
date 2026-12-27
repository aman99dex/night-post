# The bill that grew

Nell Harrow sent two parcels for 300 pennies each and paid 200 three times. She owes nothing. The ledger says she sent parcels for 1800. Nell trusts nobody, kindly, and has asked to see the query.

The tables:

- `customer(id, name)`
- `parcel(id, customer_id, price)`
- `payment(id, customer_id, amount)`

A customer can have any number of parcels and any number of payments, also none. All money is in whole pennies.

Fix `task.sql`. It must return one row for every customer: `id`, `name`, `billed` (all their parcels), `paid` (all their payments) and `owes` (`billed - paid`). Nothing is written as `0`, not as `NULL`. Smallest `id` first.

## In PostgreSQL
Same joins, same wrong bill. PostgreSQL also has `LEFT JOIN LATERAL`, which runs a small query for every customer row. It is one more way to write the answer.

## Why it matters at work
A join that multiplies rows is the most common reason why a dashboard shows more money than the bank does. It hides well: with one payment per customer in the test data, every number is right.
