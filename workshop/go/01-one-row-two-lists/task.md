# One row, two lists

The ships at the quay stand in one long row. Lotte Finch wants two lists: the first two ships leave today, the rest stay. She adds the *Kite* to the list of today. The *Heron*, which was on the other list, has disappeared.

A Go **slice** looks like a Python list, but it is only a small window: a pointer to an array, a length (`len`) and a capacity (`cap`, how far the array goes on). `row[:2]` copies nothing. It is a second window onto the same array.

`append` puts the new item behind the last one. When there is room in the array, it writes there, **even if another slice is looking at that place**. When there is no room, it copies everything to a new and larger array. So the same line of code sometimes shares and sometimes does not.

Repair three functions in `task.go`.

1. `Split(row, n)` gives the first `n` ships and the rest. Adding to the first part must not change the rest.
2. `Without(row, i)` gives the row without ship number `i`, and leaves the row of the caller as it was, also when somebody adds to the result later.
3. `Newest(book, n)` gives the last `n` lines, or all when there are fewer. The result must not hold on to the big book.

The tools:

```go
b := slices.Clone(a)       // a copy with its own array
c := append([]int{}, a...) // a copy too, written by hand
d := a[1:3:3]              // from 1 up to 3, and the capacity ends at 3 as well
```

`import "slices"` for the first one.

## Why it matters at work
This is the most famous surprise in Go, and a favourite in interviews: "What does this print?" with two appends to the same slice. In real services it shows up as one customer's items in another customer's answer. The third function is a memory leak without any leak in the code: ten bytes cut out of a 50 megabyte file keep the whole file alive.
