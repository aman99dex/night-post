# One coin too little

On the board of the exchange stands `0.57`. The machine reads it, multiplies by 10,000 and gets 5,699. Viggo Stahl has checked the board, the lamp and his glasses. The board is right.

A `double` counts in halves, quarters, eighths and so on. It cannot hold 0.57 exactly, just as you cannot write one third with a point. It holds the nearest number it has, and here that one is a little too small.

So the exchange counts in **ticks**. One tick is 0.0001 crowns, and a price is a whole number of ticks. `0.57` is 5,700.

Correct both functions in `task.cpp`. No `double` and no `float` may touch a price on its way.

`parse_price(text)` gives the ticks, or `std::nullopt` when the text is not a price:

- A price is an optional `-`, then at least one digit. After that may come a point with 1 to 4 digits.
- `"12.5"` is 125,000 and `"-0.0001"` is -1.
- Refuse everything else: `""`, `"1."`, `".5"`, `"1.23456"`, `"1e5"`, `"+1"`, `" 1"`, `"1.2.3"`, and a number too big for 64 bits.

`to_text(price)` goes back, always with 4 digits after the point: `to_text(125'000)` is `"12.5000"`.

## Why it matters at work
Exchanges send prices as whole numbers with a fixed number of decimals, and matching engines and order books compare them with `==`. With `double`, two prices that look the same can be two different levels in the book. Whole numbers are also faster to compare and easy to use as an index. A `double` is fine for a forecast. It is not fine for money that somebody has to receive.
