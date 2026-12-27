# One shelf for everything

Lotte Finch has a shelf for the things that are asked for most. Under a word there is anything. It works, except that nobody knows what they take down: "It is a thing," says the shelf. Each clerk looks at the thing, guesses what it is, and is sometimes wrong. In Go that guess is `thing.(int)`, and a wrong guess is a panic.

**Generics** let a function or a type work for many types, and the compiler still knows each one:

```go
func First[T any](items []T) T { ... }       // T is decided by the caller: First([]int{4, 5})
type Pair[A comparable, B any] struct { ... } // Pair[string, int]
func (p *Pair[A, B]) Swap() { ... }           // methods repeat the names
```

Behind each name stands a **constraint**, what the type must be able to do:

- `any`: everything, but you can only store it and hand it on
- `comparable`: has `==`, so it can be the key of a map
- `cmp.Ordered`: has `<` and `>` too, so numbers (not the complex ones) and strings
- `int | float64`: exactly these two types
- `~int`: `int`, and every type made from it, like `type Stones int`

Change `task.go`.

1. `Biggest` works for everything that has an order, for `type Stones int` too, and for lists where every number is below zero.
2. `SortedKeys` works for every map whose keys have an order.
3. `Shelf[K, V]` has keys of one type and things of one type. `Get` returns a `V`, not an `any`. And two promises of the comment are not kept yet: `Get` counts as using, and `Put` under a key that exists changes that thing and does not add a second one.

## Why it matters at work
The third one is an LRU cache, one of the most asked interview tasks in any language: a map to find things, and a linked list for the order, so that everything is O(1). Good Go uses generics for containers and small helpers like these, and interfaces for behaviour. If your function only calls methods of its argument, an interface is enough.
