# The last gate before the water

Nothing leaves the exchange house without passing one gate. Not because the strategies are bad. Because one night one of them was sent out with an old switch, and in 45 minutes it bought more than the whole house was worth.

`Gate` in `task.cpp` only looks at what was traded already. Make it complete. `check(order, now)` tests these rules from top to bottom and returns the first one that is broken, or `Answer::pass`.

| Answer | The order is refused when |
|---|---|
| `stopped` | `stop()` was called |
| `old_id` | its id is not greater than the id of the last order that passed |
| `size` | the quantity is 0 or greater than `max_quantity` |
| `price` | the price is below 1, or further than `max_distance` away from the reference price |
| `value` | price times quantity is greater than `max_value` |
| `position` | the position could go beyond `max_position`, up or down, when this order **and every open order on the same side** trade completely |
| `too_fast` | `max_orders` orders have already passed in the last `window` nanoseconds. An order that passed at time `t` counts as long as `now - t < window` |

- An order that is refused changes nothing. It does not use up its id, it is not open, and it does not count for `too_fast`.
- `on_trade(id, quantity)`: a part of an open order was traded. The position moves, and less of the order is open.
- `on_closed(id)`: what is left of the order was cancelled. It is no longer open. Unknown ids are ignored in both.
- `cancel_allowed()` is always `true`. A gate that also stops the cancels makes everything worse.

A position of -5 means that the house has sold 5 more than it had. Prices, quantities and limits can be very big: a quantity has 32 bits, a price has 63.

## Why it matters at work
The story is true in its core. In 2012, Knight Capital lost about 440 million dollars in 45 minutes because of old code on one server. The rule SEC 15c3-5 of the United States already demanded a check before every order, and Knight was the first firm that was fined under it. Other markets have similar rules. The hard part is that a gate must know what **can still happen**: ten small orders that are all open are one big risk. And the gate itself sits on the fastest path of the house, so real ones need well under a microsecond.
