The query runs and returns nothing. So for which rows is `town = NULL` true?
---
Not even `NULL = NULL` is true. SQL has a separate test for "there is no value".
---
`WHERE town IS ...`
