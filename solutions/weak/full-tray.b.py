from heapq import heappush, heappop
heap = []
while is_open():
    if not heap:
        wait()
    for _ in range(waiting()):
        l = take()
        heappush(heap, (l.due, l.id, l))
    l = heappop(heap)[2]
    if now() + l.work > l.due:
        turn_away(l)
    else:
        send(l)
