# The later stages

## Stage 2: Not everybody drinks the same
`add(payer, amount, among, how)` gets a way to split. `how='equal'` is the one from stage 1 and stays the default. For the others `among` is a dict from name to number:
- `how='exact'`: the number is the share in pennies. The shares must add up to `amount`.
- `how='percent'`: whole numbers that add up to 100.
- `how='shares'`: whole numbers. Somebody with 2 pays twice as much as somebody with 1.

For percent and shares: first cut every share down to whole pennies. Give the pennies that are left one by one to the people who lost the largest part of a penny. If two lost the same, the earlier name in `among` comes first.

`ValueError`, and nothing changes: an amount that is not a whole number above 0, nobody in `among`, the same name twice in a list, a negative number, numbers that do not add up, only zeros, an unknown `how`.

## Stage 3: Making it even
- `settle()` gives a list of payments `(from, to, pennies)` that bring every balance to 0. It is a proposal and changes nothing. With `n` people whose balance is not 0, it needs at most `n - 1` payments.
- `pay(giver, receiver, amount)` writes down that somebody handed over money. It gets a number like a bill, and wrong amounts raise `ValueError` as in `add`.
- `remove(number)` takes back a bill or a payment, as if it had never been there. A number that does not exist, or no longer exists, raises `ValueError`. Numbers are never used again.

## Stage 4: Nobody likes walking
With up to 12 people whose balance is not 0, `settle()` must give the smallest possible number of payments. For more people, stage 3 is good enough.
