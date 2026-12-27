How long must the mutex stay closed in `add`? What could another clerk do between `read` and `write`? And who else uses the book?
---
`letters_for` is `const`, but it must lock. A mutex that is locked in `const` functions is declared `mutable`. For the packers: which question can `wait` ask each time before it sleeps and each time after it wakes?
---
`mutable std::mutex mutex_;` and one `std::lock_guard lock(mutex_);` as the first line of `add` and of `letters_for`. In `Arrivals`: `changed_.wait(lock, [&] { return crates_ >= wanted; });`. One crate can be the last one for several packers, so `notify_one` is not enough.
