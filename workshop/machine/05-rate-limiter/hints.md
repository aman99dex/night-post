Stage 1: a counter that jumps back to 0 forgets what happened one second before the jump. Keep the times of the letters instead. Which of them still matter now?

Times arrive in order, so the oldest is always at one end. `collections.deque` can drop it there quickly.
---
Stage 2: there is room again when the letter that is `limit` places from the end becomes too old. Its time plus `per` is the moment. With several rules, the latest of these moments counts.

Check all rules first, and count only when all of them say yes. One list of times for each customer is enough for every rule.
---
Stage 3: cleaning everything in every call is too slow, and never cleaning is too big. Clean everything only now and then: for example when the number of calls since the last time is more than half the number of names. Then the cost for each call stays the same on average, however many names there are.

Stage 4: "is this name new?" and "make its entry" are two steps as well. A dict of locks has the same hole as the dict it should protect. One lock around the whole of `allow` is the simple answer. Say what it costs, and measure before you make it finer.
