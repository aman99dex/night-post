# The clock that forgot the bad hour

Piet Okker measures how long the wire needs for each letter. The average is lovely. Then a ship complains: her order took a whole second. Piet looks into his list and finds one bad letter among a thousand. "One in a thousand", he says. He is wrong, and it is the fault of his list.

`Histogram` in `task.cpp` counts how often each time was measured. Repair it.

1. **Every size, little memory.** Times go from 0 to the largest 64 bit number, in nanoseconds. The answer may be too high by at most 1/32 of the true value (about 3%), never too low. The whole object has at most **16,384 bytes** and never asks for memory. Today it has drawers of 100 ns each. That is far too rough for small times, and all big ones land in the last drawer.
2. **`value_at(part)`**: the smallest time such that at least `part` of 1,000,000 measured times are not greater. `500'000` is the median, and `999'000` is the 99.9th percentile, often called p99.9. For an empty histogram the answer is 0. The number of the wanted place is rounded **up**, and it is at least 1, so `value_at(0)` is the smallest time.
3. **`record_on_schedule(time, interval)`**: Piet sends one letter every `interval`. When one letter takes a whole second, he stands there and waits, and all the letters that should have left in that second are never measured. They would have waited too. So record `time`, and also `time - interval`, `time - 2 * interval` and so on, as long as the value is at least `interval`. An interval of 0 means that there is no schedule.

For point 1, give small numbers a drawer each. From 32 on, let the drawers grow: between 32 and 63 one drawer for each number, between 64 and 127 one for every 2, between 128 and 255 one for every 4. So each doubling has 32 drawers, and a drawer is never wider than 1/32 of the numbers in it.

## Why it matters at work
In trading, the average says nothing. The slowest one in a thousand is often the one in the busy second, and that is the one that costs money. The usual tool is HdrHistogram, and this is how it works inside. Point 3 has a name, **coordinated omission**: the measuring program waits together with the slow system and forgets the worst part. Gil Tene made it famous, and many load tests in use today still have the mistake.
