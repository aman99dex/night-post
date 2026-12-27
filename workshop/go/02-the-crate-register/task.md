# The crate register

Lotte Finch opens a new crate register, writes the first line, and the pen breaks. Not a figure of speech: the program stops with a panic. When she gets it to work, the list hangs in a different order each time she prints it, and one owner who has not brought a crate yet is told that he does not exist.

A Go `map` is a Python `dict`, with four differences that matter today:

- **The zero value is nil.** `var m map[string]int` gives a map that was never made. Reading from it works, writing to it panics. `m = make(map[string]int)` or `m = map[string]int{}` makes one.
- **A missing key gives zero, not an error.** To see the difference, ask for two values: `n, ok := m[key]`.
- **The order is random on purpose**, so that nobody relies on it.
- Copying a struct copies the reference to the map, not the map.

Repair four methods in `task.go`.

1. `Add` must work on a register that was made with `var r Register`.
2. `Crates` tells the number, and if the owner is known. An owner with 0 crates can be known.
3. `Lines` always gives the same order: sorted by name.
4. `Copy` gives a register that shares nothing with the first one.

`func (r *Register) Add(...)` is a method. `r` is what Python calls `self`, and the `*` says that it is the register itself and not a copy.

## Why it matters at work
"Assignment to entry in nil map" is among the first panics that every Go service sees, mostly for a struct that somebody made without its constructor. Useful zero values are good style in Go: `sync.Mutex`, `bytes.Buffer` and `strings.Builder` all work without a constructor. The random order breaks tests that compare text, cache keys, and signatures that are made from a map.
