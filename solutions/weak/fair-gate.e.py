# Remembers the times of the last AT_ONCE visits.
from collections import defaultdict, deque
times = defaultdict(deque)
while is_open():
    knock = next_knock()
    d = times[knock.customer]
    while d and d[0] <= knock.at - AT_ONCE * EVERY:
        d.popleft()
    if len(d) < AT_ONCE:
        d.append(knock.at)
        let_in(knock)
    else:
        turn_away(knock)
