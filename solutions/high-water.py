from collections import deque
while is_open():
    wait()
    flood = take()
    seen = set(flood.leaks)
    queue = deque((f, 0) for f in flood.leaks)
    while queue:
        field, hour = queue.popleft()
        if field.home:
            warn(field, hour)
        for other in around(field):
            if other not in seen:
                seen.add(other)
                queue.append((other, hour + 1))
