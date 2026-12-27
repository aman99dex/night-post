Inside `load`, the parameter `crate` is already the function's own object. What happens to it after `push_back`?
---
`std::move` belongs at the last use of an object. In `load`, is `push_back` really the last use? In `only_heavy`, what does the word `const` in the loop forbid?
---
In `load`, add the weight first, then `crates_.push_back(std::move(crate));`. In `unload`, start with `Crate last = std::move(crates_.back());`. In `only_heavy`, the loop needs `Crate& crate`.
