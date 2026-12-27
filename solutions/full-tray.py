from collections import deque
line = deque()
owed = 0
while is_open():
    if not line:
        wait()
    for _ in range(waiting()):
        l = take()
        if now() + owed + l.work + 100 > l.due:
            turn_away(l)
        else:
            line.append(l)
            owed += l.work + 10
    if line:
        l = line.popleft()
        owed -= l.work + 10
        send(l)
