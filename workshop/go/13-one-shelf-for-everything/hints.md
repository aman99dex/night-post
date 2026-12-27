Read the errors of the compiler from the top. "Stones does not satisfy Number (possibly missing ~ for int in Number)" says exactly what is wrong. But do you need your own list of types at all? The package `cmp` has one.
---
What is the zero value of `biggest` when all numbers are below zero? Begin with the first item instead. For the shelf, `item` needs both names too: `type item[K comparable, V any] struct { key K; thing V }`, and the guess becomes `place.Value.(*item[K, V])`. This guess is safe, because only your code puts something into the list.
---
In `Get`, when nothing is there, you cannot return `nil`: a `V` may be an int. A named result already has the zero value, so a plain `return` is enough. `var zero V` works too.

Two methods of the list are missing: `s.row.MoveToFront(place)` in `Get`, and in `Put` for a key that exists:

```go
if place, ok := s.places[key]; ok {
	// change the thing, move it to the front, and return
}
```
