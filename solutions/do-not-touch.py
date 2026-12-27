# Who touches a number decides its place, not its name.
#   touched by one clerk only             -> a line for that clerk
#   touched by many, hardly ever changed  -> together
#   touched by many, changed all the time -> alone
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
    return {}                       # the clerks just changed places: the counts are mixed. Look again later


while is_open():
    work(4000)
    arrange(plan())
