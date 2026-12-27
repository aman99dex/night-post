# A heap. Lamps that are out are thrown away only when they come to the top.
from heapq import heappush, heappop
h = []
while is_open():
    wait()
    lamp = take()
    heappush(h, (-lamp.height, lamp.minute))
    while h[0][1] + BURN <= lamp.minute:
        heappop(h)
    answer(lamp, -h[0][0])
