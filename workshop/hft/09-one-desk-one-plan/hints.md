Start with the two strategies: take away the base class, `virtual` and `override`. Then the compiler shows you every place that still needs the base class.
---
`Desk` knows the type `S`, so its member can be `S strategy_;`. A concept is a question to the compiler: "does this code make sense for S?" In a concept you write the code you want to use, inside of `requires(S s, const Quote& q) { ... }`. A condition on the type of a result has a form of its own: `{ code } -> std::same_as<T>;` with `<concepts>`.
---
For point 4 you can ask the same kind of question in the middle of a function: `if constexpr (requires { strategy_.on_trade(quantity); }) strategy_.on_trade(quantity);`. When the answer is no, the line is not compiled at all. Do not put `on_trade` into the concept, or strategies without it are refused.
