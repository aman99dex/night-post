Stage 1: `divmod(amount, len(among))` gives two whole numbers. The second one says how many people pay one penny more.

Stage 2: equal, percent and shares are the same thing with different weights. For a weight `w` out of `total`, `amount * w // total` is the share cut down, and `amount * w % total` says how much was lost. Both are whole numbers.
---
Stage 3: keep the shares of each bill, not only the balances. Then `remove` can add the same numbers with the other sign. And a payment of 5 from Ada to Bo changes the same balances as a bill of 5 that Ada paid for Bo.

For `settle`: let somebody who owes pay somebody who gets money, as much as possible. After each payment at least one of them is at 0.
---
Stage 4: a group of `k` people whose balances add up to 0 can make itself even with `k - 1` payments, without the others. So every such group saves one payment. The question becomes: into how many groups with the sum 0 can you cut these people?

With 12 people there are only 4,096 sets. For each set, a bit mask, you can know the largest number of groups in it: `best[mask]` is the largest `best[mask without one person]`, plus 1 when the sum of `mask` is 0. Then walk back from the full set and cut a group wherever the sum is 0.
