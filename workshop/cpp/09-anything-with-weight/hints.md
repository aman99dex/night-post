`concept Weighable = true;` says yes to everything, also to a cloud. Look at the example in the task: a `requires` block lists what must be possible.
---
Start with `requires(const T& thing) { { thing.weight() } -> std::integral; }`. `Fragile` should say "Weighable, and also ...", with `&&`. If you write both rules from scratch, the compiler cannot see that one is stricter.
---
`template <std::ranges::input_range Row> requires Weighable<std::ranges::range_value_t<Row>> long long total_weight(Row&& things)`. For the padded cart, write a second `cart_for` next to the first, with `template <Fragile T>`.
