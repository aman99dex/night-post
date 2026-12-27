Look at each message and not at each packet. Its number is `packet.first + i`. There are only three cases: the number is smaller than `next_`, equal to it, or greater. What should happen in each?
---
The early ones need a place to wait where you find them again by number, and where the smallest comes first. When `next_` moves on, look whether the new `next_` is waiting there already, and go on until it is not. For heartbeats, remember one more number: the highest `next` that anybody has told you about.
---
`std::map<std::uint64_t, std::string> waiting_;` and `std::uint64_t end_ = 1;`. In `on_packet`: put every message with a number of at least `next_` into `waiting_` (a map ignores the second copy when you use `try_emplace`), then `while (!waiting_.empty() && waiting_.begin()->first == next_)` move one out. There is a hole when `next_ < end_`. It ends just before the first waiting message, or at `end_ - 1` when nobody waits.
