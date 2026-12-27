Print `len` and `cap` of `row[:2]`. The length is 2. How large is the capacity, and who owns the places behind the length?
---
`Split` does not need a copy. A slice with three numbers, `row[from:to:max]`, says where the capacity ends. If it ends at the length, the next `append` has no room and must take a new array. `Without` starts with a slice that is shared too, so the same idea or a clone helps there.
---
```go
// Without: the result needs its own array before anything is appended
out := append([]string{}, row[:i]...)
// Newest: at most len(book), and then a copy
n = min(n, len(book))
```
