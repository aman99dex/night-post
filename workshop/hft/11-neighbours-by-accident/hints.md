A `Tally` has 16 bytes, so four of them fit into one line of 64. The array puts them side by side. What size must a `Tally` have so that this cannot happen?
---
`struct alignas(64) Tally` changes the start and the size. For `Desks` one `alignas` before the struct is not enough, because the fields still sit together inside. Make two lists: what does the writer write, and what does the reader write? Careful, the names mislead.
---
The writer writes `written` and `last_taken`. The reader writes `taken` and `last_written`. Put each pair side by side, and write `alignas(64)` before the first field of each pair.
