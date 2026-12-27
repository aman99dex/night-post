# One long window and nothing else.
from collections import deque
q = deque()
sent = lost = 0
while is_open():
    now = reading()
    q.append((now.sent, now.lost))
    sent += now.sent
    lost += now.lost
    if len(q) > 72:
        a, b = q.popleft()
        sent -= a
        lost -= b
    if lost > 20 and lost > sent * 0.06:
        ring()
