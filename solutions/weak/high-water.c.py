# The right order, but remembers seen fields in a list.
from collections import deque
while is_open():
    wait()
    flood = take()
    seen = list(flood.leaks)
    queue = deque((f, 0) for f in flood.leaks)
    while queue:
        field, hour = queue.popleft()
        if field.home:
            warn(field, hour)
        for other in around(field):
            if other not in seen:
                seen.append(other)
                queue.append((other, hour + 1))
