# No guards at all: count for a while, sort the numbers by their users, lay them out, again and again.
def layout():
    line = {}
    shared = []
    for name in NAMES:
        x = look(name)
        who = {c for c in range(CLERKS) if x.reads[c] > 0 or x.changes[c] > 0}
        if len(who) == 1:
            line[name] = who.pop()
        else:
            shared.append((sum(x.changes) - sum(x.reads), name))
    shared.sort(reverse=True)
    k = CLERKS
    for heat, name in shared:
        if heat > 0:
            line[name] = k
            k += 1
    for i, (heat, name) in enumerate(p for p in shared if p[0] <= 0):
        line[name] = k + i // 8
    return line

while is_open():
    work(5000)
    arrange(layout())
