# Letters to nowhere

Some letters arrived without a town. The clerk asked the ledger for them. The ledger answered, politely, that there are none. You can see the pile from here.

The table is `letter(id, name, town)`. When nobody wrote a town, `town` is `NULL`.

Open `task.sql`. Write one query that returns the `id` and `name` of every letter without a town, smallest `id` first.

## Why it matters at work
`NULL` means "not known". Comparing anything with an unknown value is not true and not false, it is unknown too, so the row is left out. Reports lose customers this way, and no error is shown.
