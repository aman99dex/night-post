Start with the panic. `r.crates == nil` tells you that nobody has made the map yet. Where is the best place to make it, if there is no constructor?
---
`n, known = r.crates[owner]` gives both answers at once. For the order: the packages `maps` and `slices` work together. `maps.Keys(m)` walks over the keys, and `slices.Sorted(...)` makes a sorted slice from such a walk.
---
```go
if r.crates == nil {
	r.crates = map[string]int{}
}
```

For `Copy` there is `maps.Clone`. It keeps nil as nil, and that is fine, because `Add` can handle it now.
