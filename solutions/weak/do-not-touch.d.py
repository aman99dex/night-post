# The numbers that are touched most get a line alone. The rest share.
def plan():
    n = {}
    for name in NAMES:
        x = look(name)
        n[name] = sum(x.reads) + sum(x.changes)
    order = sorted(NAMES, key=lambda name: -n[name])
    alone = LINES - -(-(len(NAMES) - LINES) // 8) - 1
    return {name: i if i < alone else alone + (i - alone) // 8 for i, name in enumerate(order)}

while is_open():
    work(4000)
    arrange(plan())
