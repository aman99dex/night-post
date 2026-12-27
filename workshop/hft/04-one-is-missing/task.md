# Number forty-two never came

The exchange tells the whole harbour what happens. It does not write one letter to each house, it calls everything out over a loud line, and nobody answers. If you miss a word, the exchange does not know it.

So every message has a number: 1, 2, 3 and so on. And everything is called out twice, over line A and over line B. When one line crackles, the other one usually brings the word.

A `Packet` holds the number of its first message and the messages. `Packet{41, {"x", "y"}}` holds number 41 and number 42.

The `Feed` in `task.cpp` passes everything on as it comes. Repair it.

1. `on_packet` returns the messages that can go on now: in order, each number exactly once. A packet can bring some old numbers and some new ones together.
2. When a number is missing, the messages behind it must **wait inside the feed**. When the hole is filled, they all come out at once, in order.
3. `missing()` returns the first hole, as the first and the last missing number, or nothing. The program asks the exchange for exactly these messages again.
4. A packet without messages is a heartbeat. `Packet{43, {}}` says: the next message will have number 43. If you have not seen 42, you know now that something is missing, although nothing came after it.

## Why it matters at work
Market data comes over UDP multicast: fast, to everybody at once, and without any promise that it arrives. If one "cancel" is lost, the order book is wrong from there on, and every price after it is a lie. A feed handler that takes the first copy of A and B is called line arbitration. Real ones also set a limit: when a hole is not filled in time, they mark the book as stale, stop trading on it and start again from a snapshot.
