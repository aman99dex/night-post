# The board with four thousand hooks

An order book shows who wants to buy (the bids) and who wants to sell (the asks). At each price it holds how much is wanted there. Two prices matter most: the **highest** bid and the **lowest** ask. Viggo Stahl asks for them after every single message.

The price counts in ticks. `add` puts a quantity on a price, `take` removes some of it after a trade or a cancel.

1. **With a map.** `MapBook` keeps the levels in two `std::map`, sorted by price. It has two mistakes: it gives the wrong bid, and it shows a price where nobody stands any more. Correct them. This is five minutes, and it is a good first book.
2. **Without a map.** A map walks from node to node through the memory. Tonight all prices lie between 0 and 4,095, so the price itself can be an index: `FlatBook` has one place in a row for every price. Finding the best price by walking along the row costs up to 4,096 looks. Make every call of `FlatBook` need at most **8 looks**, also when the best level just became empty and the next one is far away.

`Row<T, N>` is an array that counts how often you look at a place. Keep everything that has more than two or three numbers in a `Row`. Single variables are free.

One idea that fits: a row of 64 numbers with 64 bits each has one bit for every price. `std::countr_zero(x)` and `std::countl_zero(x)` from `<bit>` find the lowest and the highest bit that is set, in one step.

## Why it matters at work
"Design an order book" is the classic question for a job at a trading firm. The good answer starts with the map, says what each call costs, and then uses what is special here: prices are whole ticks, and almost everything happens near the best price. Flat arrays win because neighbours in price are neighbours in memory. Real books also need a plan for a price outside of the row, such as moving the window or a map for the far prices.
