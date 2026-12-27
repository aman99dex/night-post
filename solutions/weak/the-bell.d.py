# One hour only.
from collections import deque
q = deque()
sent = lost = 0
while is_open():
    now = reading()
    q.append((now.sent, now.lost))
    sent += now.sent
    lost += now.lost
    if len(q) > 12:
        a, b = q.popleft()
        sent -= a
        lost -= b
    if lost > 5 and lost > sent * 0.14 and now.lost > now.sent * 0.14:
        ring()
