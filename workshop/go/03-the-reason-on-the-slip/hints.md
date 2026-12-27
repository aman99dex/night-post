The text of the error is right, and still the reason cannot be found. Look at the last verb in `fmt.Errorf`.
---
`err == ErrFull` looks only at the slip on top. `errors.Is` opens every slip below. For the type it is the same: `err.(DepthError)` looks only at the top. In `DockAll`, one line inside the loop uses `:=`. That makes a new `err` that lives only inside the loop.
---
```go
if deep, ok := errors.AsType[DepthError](err); ok {

// in DockAll, with `err` as the named result:
_, bad := Dock(ship)
err = errors.Join(err, bad)
```

`errors.Join(nil, nil)` is nil, so the case without errors needs no extra line. But count only the ships with `bad == nil`.
