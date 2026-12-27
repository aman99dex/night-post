# a careful fixed number on the wire
from collections import deque
todo = deque(range(MESSAGES))
flying = {}
WINDOW = 14
while is_open():
    while todo and len(flying) < WINDOW:
        n = todo.popleft()
        send(n)
        flying[n] = clock()
    got = listen(7000)
    if got is None:
        todo.extendleft(flying)
        flying.clear()
    elif got in flying:
        lost = []
        for n in flying:
            if n == got:
                break
            lost.append(n)
        del flying[got]
        for n in lost:
            del flying[n]
            todo.appendleft(n)
