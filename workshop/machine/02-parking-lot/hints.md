Stage 1: the rule asks for the size first and for the floor second. In which order do your loops go?

Stage 2: count in whole minutes and never use a float. "Hours that have begun" is a division that rounds up: `-(-minutes // 60)`. Do the whole days first, with `divmod`.
---
Stage 3: you always want the lowest free place of a size, and places come back in any order. Which structure from the standard library gives the smallest item quickly and takes new ones quickly? A pair `(floor, number)` already sorts the right way.

And ask for the price before you change anything.
---
Stage 4: `park` asks "is this plate here?" and "which place is free?" and then writes. All of that is one step. `leave` is one step too. The same lock guards both, because both touch the same facts:

`with self._lock:`

If one method with a lock calls another method with the same lock, use `threading.RLock`, or move the inner part to a method without a lock.
