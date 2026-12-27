There are two promises, one in each direction, and each needs two ends: a store with `release` and a load with `acquire`. Which counter does the writer store last? Which one does the reader store last?
---
Your own counter is changed by nobody else, so you may load it with `relaxed`. The counter of the other side needs `acquire`. For point 2, imagine that the writer saw `taken_ == 5` some time ago. Now it may be 5 or more, but never less. So which mistakes can the old value lead to, and are they dangerous?
---
Add a member `std::uint64_t taken_seen_ = 0;` that only the writer uses, and compare `at` with it and not with `taken_`. Only when the ring looks full by this old number, load `taken_` again into it, and compare once more before you give up. In `pop` it is the same with `written_seen_`. There the question is whether it equals `at`.
