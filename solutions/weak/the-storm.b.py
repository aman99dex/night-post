from heapq import heappush, heappop
desk = set(desk_books())
heap = []
while is_open():
    if not heap:
        wait()
    for _ in range(waiting()):
        l = take()
        heappush(heap, (l.due, l.id, l))
    l = heappop(heap)[2]
    if l.to not in desk:
        if len(desk) == DESK:
            for old in desk:
                put_back(old)
            desk = set()
        fetch(l.to)
        desk.add(l.to)
    send(l)
