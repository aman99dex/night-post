# The middle of the last 25 readings of the level.
from collections import deque
last = {m.name: deque(maxlen=25) for m in MACHINES}

while is_open():
    for m in MACHINES:
        last[m.name].append(m.level)
        m.lean_is(sum(last[m.name]) / len(last[m.name]))
    turn()
