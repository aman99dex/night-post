# impatient: sends again after a short silence
from collections import deque

todo = deque(range(MESSAGES))
flying = {}       # message -> the tick it left, oldest first
window = 4
last_cut = 0

def slow_down(left_at):
    # one bad moment loses many messages. Answer it once
    global window, last_cut
    if left_at >= last_cut:
        window = max(1, window / 2)
        last_cut = clock()

while is_open():
    while todo and len(flying) < window:
        n = todo.popleft()
        send(n)
        flying[n] = clock()
    got = listen(1000)
    if got is None:
        # silence: everything on the wire is lost
        todo.extendleft(flying)
        flying.clear()
        slow_down(clock())
        continue
    if got not in flying:
        continue
    lost = []
    for n in flying:
        if n == got:
            break
        lost.append(n)      # it left earlier, and its receipt never came
    del flying[got]
    window += 1 / window
    for n in lost:
        slow_down(flying.pop(n))
        todo.appendleft(n)
