# LC994 style: warn when a field is discovered
from collections import deque
while is_open():
    wait()
    flood = take()
    q = deque()
    seen = set()
    for leak in flood.leaks:
        q.append(leak)
        seen.add(leak)
    hour = 0
    while q:
        for _ in range(len(q)):
            f = q.popleft()
            if f.home:
                warn(f, hour)
            for n in around(f):
                if n in seen:
                    continue
                seen.add(n)
                q.append(n)
        hour += 1
