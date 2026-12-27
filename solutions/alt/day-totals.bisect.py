# textbook prefix sums, bundle found by bisect
from bisect import bisect_left
prefix = [0]
while is_open():
    wait()
    q = take()
    for d in range(len(prefix) - 1, len(TALLY)):
        prefix.append(prefix[-1] + TALLY[d])
    if q.kind == "total":
        answer(q, prefix[q.last + 1] - prefix[q.first])
    else:
        answer(q, bisect_left(prefix, prefix[q.last + 1] - q.count))
