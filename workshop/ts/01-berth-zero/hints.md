There are three wrong questions in this file, one in each function. `if (berth)` asks "is it true?". What did the author want to ask? And in `cargo`, the compiler tells you which kinds are still possible in that line.
---
Ask for the special cases first and return at once. `if (berth === null) return ...`, then the same for `undefined`. After these two lines the compiler knows that `berth` is a number, whatever number it is.
---
In `cargo`, get `null` out of the way first, then the text with `typeof`, then the list with `Array.isArray`. What is left can only be the object with `crates`. In `waits`, look up the difference between `||` and `??`.
