# Two buyers, one barrel

One barrel of lamp oil is for sale, and two people want it at the same price. In Lowmere nobody shouts and nobody pays the clerk. The rule hangs on the wall: **better price first, and at the same price, who came first.**

The matching engine in `task.cpp` does not know the rule. It serves whoever stands first in its list. Make it honest.

`submit(id, side, price, quantity, kind)` returns the trades, in the order in which they happen:

1. The new order trades with the best price on the other side first: the lowest ask for a buyer, the highest bid for a seller. At one price, the oldest order goes first. It never trades at a price worse than its own.
2. The trade happens at the price of the order that was **already waiting**. A buyer who offers 105 and finds a seller at 100 pays 100.
3. An order can trade in parts, with many others. What is left of a `Kind::limit` order waits in the book. What is left of a `Kind::now_or_never` order is gone.
4. `cancel(id)` takes out what is left of an order. It returns `false` when no such order waits.
5. `amend(id, price, quantity)` changes a waiting order, and `quantity` is what shall wait from now on. With the same price and not more quantity, the order **keeps its place**. Otherwise it goes away and comes back as a new order with the same id: it may trade at once, and it stands at the end of the row. For an unknown id nothing happens.

`waiting(id)` returns how much of an order still waits, or 0. A quantity is always at least 1, and an id is used once.

Plan for 30 to 40 minutes.

## Why it matters at work
This is price-time priority, the rule of most stock and futures markets. The place in the row is worth money, and that is why firms fight for every microsecond. "Write a matching engine" is a common task for one hour in an interview, and the questions after it are always about partial fills, cancel in the middle and what a change does to the place in the row.
