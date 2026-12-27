# The test that was too kind

The berth fees have a test. It is green, and it has been green for years. In the same years a ship of exactly 10 metres always paid too much, and nobody at the front counter could believe the captain, because of the test. "It asks two questions," says Lotte Finch. "Easy ones."

This time you do not write the function. `fee.go` is right, and its comment has all the rules. You write the **test**. The check puts 12 broken versions of `Fee` in its place, one after the other, each with one small fault. Your test must be green for the right one, and red for every broken one.

In Go, tests are usually a table:

```go
cases := []struct {
	name   string
	metres int
	want   int
}{
	{"small boat", 8, 5},
	{"big ship", 40, 30},
}
for _, c := range cases {
	t.Run(c.name, func(t *testing.T) {
		// call it, compare, and complain with t.Errorf
	})
}
```

Write `TestFee` in `task.go`.

- One line in the table for each case, and each case runs with `t.Run` under a name of its own.
- A red case does not stop the others.
- The message says what came out and what it should be.

`t.Errorf` complains and goes on. `t.Fatalf` complains and ends this one test.

## Why it matters at work
Table tests are the usual form in Go: a new case is one new line, so people really add it. Faults live at the edges: exactly 10, exactly 7, zero, and the first value on the other side. Coverage does not show that. The old test here runs most lines of `Fee` and finds almost nothing. Breaking the code on purpose to see if a test notices is called mutation testing, and there are tools that do it for you.
