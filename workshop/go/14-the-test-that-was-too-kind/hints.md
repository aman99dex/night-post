Read the comment of `Fee`, and mark every number in it. For each number: what happens exactly there, and what happens one step further?
---
Errors belong into the table too. Give the struct one more field, `err error`, which is nil for the good cases, and compare with `errors.Is(err, c.err)`. When there is an error, the fee must be 0, and that is worth a look as well.
---
For the rounding you need a stay of 7 nights or more whose price does not end with a 0. How much is a small boat for 7 nights? 5 times 7 is 35, and 90 percent of it is 31.5.

```go
fee, err := Fee(c.metres, c.nights)
if fee != c.want || !errors.Is(err, c.err) {
	t.Errorf("Fee(%d, %d) gave %d, %v, want %d, %v", ...)
}
```

Edges to think of: 10, 11, 30 and 31 metres. 6, 7 and 8 nights. 0 metres, 0 nights.
