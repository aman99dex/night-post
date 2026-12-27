# One night, from the first tick to the last order

This is the whole wire: bytes come in, orders go out. Viggo Stahl kept the recording of one night, `night.feed`, and the list of orders that a perfect machine would have sent, `orders.txt`. Your machine has to send exactly these, no more and no fewer.

`Trader` in `task.cpp` can read the letters. It fails as soon as the night is not friendly. Plan for 40 minutes when you take pieces from your own exercises before, mainly 04, 05 and 15, and for more when you start from nothing. `kit.h` has a safe `Reader` for you, and `Out`, where the orders go.

**A packet**: the number of its first message (8 bytes), how many messages it has (2 bytes), then the messages. All numbers are big-endian. A packet has at most 256 bytes.

| Message | Fields after the kind |
|---|---|
| `'A'` a new order | id (4), side `'B'` or `'S'` (1), price (2), quantity (4) |
| `'X'` a part of an order is gone | id (4), quantity (4) |
| `'D'` an order is gone | id (4) |

An id is from 1 to 8,191 and is used once. A price is from 1 to 1,023.

**The rules**

1. The first message of the night has number 1. Every packet is sent on two lines, so it usually comes twice, and packets overtake each other. Apply each packet once, in the order of the numbers. Up to 32 packets can wait for an earlier one.
2. Some copies are damaged: they end too early, have bytes left over or hold an unknown kind. Ignore such a copy completely, as if it never came. The other line brings a good one.
3. Decide after each **packet**, not after each message. In the middle of a packet the book is not true yet. When several packets were waiting, decide after each one of them. Let `B` be the whole quantity at the best bid and `A` the whole quantity at the best ask. The signal is **buy** when `B >= 4 * A`, **sell** when `A >= 4 * B`, and otherwise, or when one side is empty, **none**.
4. Send an order only when the signal is buy or sell **and is not the same as after the packet before**. Buy at the best ask, sell at the best bid. The quantity is 10, or what stands at that price if it is less. `cause` is the number of the last message in the packet.
5. Treat every order as if it trades at once and completely. The book does not change by it, only the letters of the feed change the book. When the position would go below -40 or above 40, send nothing. The signal still counts as seen.
6. After the `Trader` is built, `on_packet` never calls `new`.

## Why it matters at work
This is called tick-to-trade: the time from the last byte of a price to the first byte of the order. Firms keep recordings of the market just like this one, and every new version must send the same orders on them before it may go near a real exchange. Here every order trades at once and without a fee. In real life the price is often gone before you arrive, others see the same signal, and this one alone would lose money.
