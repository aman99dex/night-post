# One search from each leak. Skips a field when an earlier leak was closer.
from collections import deque
while is_open():
    wait()
    flood = take()
    best = {}
    for leak in flood.leaks:
        best[leak] = 0
        queue = deque([(leak, 0)])
        while queue:
            field, hour = queue.popleft()
            for other in around(field):
                if other not in best or hour + 1 < best[other]:
                    best[other] = hour + 1
                    queue.append((other, hour + 1))
    for home in flood.homes:
        warn(home, best[home])
