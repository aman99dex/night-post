# Remembers the highest lamp and looks at all of them only when it goes out.
from collections import deque
burning = deque()
best = None
while is_open():
    wait()
    lamp = take()
    burning.append(lamp)
    while burning[0].minute + BURN <= lamp.minute:
        burning.popleft()
    if best is None or lamp.height >= best.height:
        best = lamp
    elif best.minute + BURN <= lamp.minute:
        best = max(burning, key=lambda x: x.height)
    answer(lamp, best.height)
