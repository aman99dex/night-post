For each function, ask: who owns the characters after the function has returned?
---
`big` is a local variable. It dies at the closing `}` of `loud`, and the window that you return looks at a dead text. In `TownList`, the vector holds only windows.
---
`trim` becomes `std::string_view trim(std::string_view text)`, and `substr` of a `string_view` gives a `string_view` without a copy. `loud` returns `std::string`. `TownList` keeps a `std::vector<std::string>`, and `towns_.emplace_back(town)` makes a string from the view.
