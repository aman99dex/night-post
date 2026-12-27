Start with the structs: `struct Fields<'a>` has a field of type `&'a str`. A struct with a lifetime also needs it here: `impl<'a> Fields<'a>`.
---
When all errors in `task.rs` are gone, the check may still complain that `fields` is borrowed twice. Rust filled in a lifetime for `next_field`, and it took the one of `&mut self`. Which lifetime do you mean?
---
`next_field` returns `Option<(&'a str, &'a str)>`, with the `'a` of the text. For `find`, write `'a` only on what the answer comes from: `text`. If `key` gets it too, the answer is tied to the key as well.
