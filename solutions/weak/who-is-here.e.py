from collections import deque, defaultdict
FRESH = 250000                      # 25 seconds without a heartbeat: gone
where = {}                          # person -> (written at, hall)
queue = defaultdict(deque)          # person -> messages in order, not read yet
next_n = defaultdict(lambda: 1)     # talk -> the number we wait for
top = defaultdict(int)              # talk -> the highest number seen
early = {}                          # (talk, n) -> message that came too soon
holes = deque()                     # (when to ask, talk, n)

def flush(person):
    line = queue[person]
    at, hall = where.get(person, (0, None))
    while line and hall is not None and clock() - at < FRESH:
        if show(person, hall, line[0]):
            line.popleft()
        else:
            where[person] = (at, None)      # wait for a newer heartbeat
            return

def accept(m):
    talk = m.talk
    if m.n < next_n[talk]:
        return
    early[(talk, m.n)] = m
    top[talk] = max(top[talk], m.n)
    while (talk, next_n[talk]) in early:
        now = early.pop((talk, next_n[talk]))
        next_n[talk] += 1
        for person in now.people:
            if person in where and where[person][1] is not None and clock() - where[person][0] < FRESH:
                queue[person].append(now)
                flush(person)
    if top[talk] > next_n[talk]:
        holes.append((clock() + 10000, talk, next_n[talk]))

while is_open():
    while holes and holes[0][0] <= clock():
        _, talk, n = holes.popleft()
        if next_n[talk] == n:
            m = ask_again(talk, n)
            if m:
                accept(m)
    event = next_event()
    if not event:
        if holes:
            wait(holes[0][0] - clock())
        else:
            wait()
    elif event.kind == 'heartbeat':
        if event.person not in where or event.at > where[event.person][0]:
            where[event.person] = (event.at, event.hall)
            flush(event.person)
    else:
        accept(event)
