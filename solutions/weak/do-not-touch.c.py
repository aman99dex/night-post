# The right idea, once. After that nobody looks again.
def plan():
    lines = [[] for _ in range(CLERKS)]
    quiet, busy = [], []
    for name in NAMES:
        n = look(name)
        users = [c for c in range(CLERKS) if n.reads[c] + n.changes[c]]
        if len(users) == 1:
            lines[users[0]].append(name)
        elif sum(n.changes) > sum(n.reads):
            busy.append(name)
        else:
            quiet.append(name)
    lines += [[name] for name in busy]
    lines += [quiet[i:i + 8] for i in range(0, len(quiet), 8)]
    if len(lines) <= LINES and max(len(line) for line in lines) <= 8:
        return {name: k for k, line in enumerate(lines) for name in line}
    return {}

done = False
while is_open():
    work(4000)
    if not done:
        new = plan()
        arrange(new)
        done = clock() > 12000 and bool(new)
