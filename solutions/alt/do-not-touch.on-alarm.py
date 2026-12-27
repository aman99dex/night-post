# Moves things only when the lines travel a lot, and forgets the old counts first.
def lost():
    return sum(waited(k) for k in range(LINES))

def forget():
    for name in NAMES:
        look(name)

def layout():
    line = {}
    room = [0] * LINES
    alone = CLERKS
    rest = []
    for name in NAMES:
        x = look(name)
        who = [c for c in range(CLERKS) if x.reads[c] + x.changes[c]]
        if len(who) == 1 and room[who[0]] < 8:
            line[name] = who[0]
            room[who[0]] += 1
        elif sum(x.changes) > sum(x.reads) and alone < LINES - 2:
            line[name] = alone
            alone += 1
        else:
            rest.append(name)
    for i, name in enumerate(rest):
        line[name] = alone + i // 8
    return line

while is_open():
    work(2000)
    if lost() > 600 * CLERKS:      # of 2,000 ticks each clerk had
        forget()
        work(5000)
        arrange(layout())
        lost()
