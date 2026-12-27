# The bill that shrank

Lowmere is a harbour city, and its houses were left running. One of them is the exchange. Viggo Stahl keeps it. He is polite, fast and never late, and tonight he is ashamed.

A ship bought 50,000 barrels of tar at 200,000 coins each. That is 10,000,000,000 coins. The machine wrote a bill of 1,410,065,408.

Open `task.cpp`. Make `value_of` return the true value of every trade.

- `value_of(3, 5)` gives `15`
- `value_of(200'000, 50'000)` gives `10'000'000'000`

You can write `'` inside a long number in C++. It changes nothing, it only helps the eye.

This track is C++ for trading systems. If C++ is new to you, do the first ten exercises of the track `cpp` before it, or next to it.

## Why it matters at work
In C++ the type of a result comes from the two numbers that are multiplied, not from the place where the result is stored. Prices and quantities are often kept in 32 bits because small messages are fast. Their product is not small. Values that run over the edge in this way have caused real losses, and not only in trading.
