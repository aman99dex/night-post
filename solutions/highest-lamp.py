from collections import deque
row = deque()  # lamps that can still become the highest, highest first
while is_open():
    wait()
    lamp = take()
    while row and row[-1].height <= lamp.height:
        row.pop()
    row.append(lamp)
    while row[0].minute + BURN <= lamp.minute:
        row.popleft()
    answer(lamp, row[0].height)
