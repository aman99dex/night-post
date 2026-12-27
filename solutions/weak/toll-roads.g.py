# Corrects itself until every way is right, once per notice, but opens villages in the order they turned up.
from collections import deque
def learn():
    cost = {OFFICE: 0}; came = {OFFICE: None}; q = deque([OFFICE])
    while q:
        here = q.popleft()
        for r in roads(here):
            p = cost[here] + r.toll
            if r.to not in cost or p < cost[r.to]:
                cost[r.to] = p; came[r.to] = here; q.append(r.to)
    return came
seen = 0
while is_open():
    wait(); l = take(); n = notice()
    if n != seen:
        came = learn(); seen = n
    p = [l.to]
    while came[p[-1]] is not None:
        p.append(came[p[-1]])
    send(l, p[::-1])
