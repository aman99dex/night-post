# kahn, hash of (name, tool, stamps, hashes of the needs)
from collections import deque
while is_open():
    wait()
    order = take()
    plan = steps()
    h = {}
    for s in plan:
        h[s.name] = (s.name, s.tool, tuple([stamp(d) for d in set(s.reads) | set(opened(s))]), tuple([h[n] for n in s.needs]))
    left = {s.name: len(s.needs) for s in plan}
    users = {s.name: [] for s in plan}
    byname = {s.name: s for s in plan}
    for s in plan:
        for n in s.needs:
            users[n].append(s.name)
    ready = deque([s.name for s in plan if left[s.name] == 0])
    done = busy = 0
    def finished(name):
        for u in users[name]:
            left[u] -= 1
            if left[u] == 0:
                ready.append(u)
    while done < len(plan):
        while ready and busy < BENCHES:
            n = ready.popleft()
            if on_shelf(h[n]):
                use(byname[n], h[n])
                done += 1
                finished(n)
            else:
                make(byname[n], h[n])
                busy += 1
        if busy:
            n = next_done()
            busy -= 1
            done += 1
            finished(n)
    ship(order)
