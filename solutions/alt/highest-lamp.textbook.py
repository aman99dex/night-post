# Sliding Window Maximum from memory: a list of everything and a deque of places in it.
from collections import deque
heights, minutes = [], []
dq = deque()
i = 0
while is_open():
    wait()
    lamp = take()
    heights.append(lamp.height)
    minutes.append(lamp.minute)
    while dq and heights[dq[-1]] < lamp.height:
        dq.pop()
    dq.append(i)
    while minutes[dq[0]] <= lamp.minute - BURN:
        dq.popleft()
    answer(lamp, heights[dq[0]])
    i += 1
