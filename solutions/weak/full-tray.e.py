from collections import deque
line = deque()
while is_open():
    if not line:
        wait()
    for _ in range(waiting()):
        l = take()
        if len(line) < 50:
            line.append(l)
        else:
            turn_away(l)
    if line:
        send(line.popleft())
