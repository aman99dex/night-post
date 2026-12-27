# One scale for everything

The scale in the yard only takes crates. Yesterday somebody wanted to weigh a row of clocks, and the clerk sent for a second scale. Next week it will be cheese.

Make `task.cpp` work for anything that has a weight, and refuse everything else **before** the program runs.

1. `Weighable<T>`: a `const` object of type `T` has `weight()`, and the result is a whole number (`std::integral`).
2. `Fragile<T>`: a `Weighable` that also has `layers()`, again a whole number and callable on a `const` object.
3. `total_weight`: takes any row (vector, list, array, a view) of `Weighable` things. It must not accept a row of anything else.
4. `cart_for`: keeps `"open cart"` for everything `Weighable`, and gives `"padded cart"` for everything `Fragile`.

A concept is a question about a type that the compiler answers with yes or no:

```cpp
template <class T>
concept Singer = requires(const T& bird) {
    { bird.song() } -> std::convertible_to<std::string>; // has song(), and it gives a text
};

template <std::ranges::input_range Row>          // any row
    requires Singer<std::ranges::range_value_t<Row>> // of singers
void choir(Row&& row);
```

New if you come from Python: this is a `Protocol`, checked by the compiler. For each type you use, the compiler makes its own fast version of the function.

## Why it matters at work
Without a concept, a wrong type gives an error deep inside the function, sometimes pages of it. With a concept, the compiler says in one line which promise is broken. The standard library has the same shape since C++20: `std::ranges::sort` takes any row that is `sortable`. When two functions fit, the compiler picks the one with the stricter concept, but only if it is built on top of the other one.
