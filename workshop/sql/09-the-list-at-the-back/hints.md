An index is a sorted list of one column, with a pointer to each row. It helps when a query looks for a value of that column. Which column does each query look for?
---
Look at the `WHERE` of the first query and the `ON` of the second. `customer.id` is a primary key, so that side is fast already. The other side is not.
---
You need two indexes and nothing else: `CREATE INDEX letter_by_... ON letter(...);` twice. For the code, `CREATE UNIQUE INDEX` is even better: it also refuses a code that is used twice.
