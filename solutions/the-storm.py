from heapq import heappush, heappop
desk = {name: True for name in desk_books()}
heap = []
while is_open():
    if not heap:
        wait()
    for _ in range(waiting()):
        l = take()
        heappush(heap, (l.due, l.id, l))
    l = heappop(heap)[2]
    name = l.to
    if name in desk:
        del desk[name]
    else:
        if len(desk) == DESK:
            old = next(iter(desk))
            del desk[old]
            put_back(old)
        fetch(name)
    desk[name] = True
    send(l)
